package gamelive

import (
	"bytes"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
	"time"

	"senara-digital-twin/bff/internal/complaints"
	"senara-digital-twin/bff/internal/weather"
)

// ---------- data uji buatan (semua fiktif) ----------

type fakeSrc struct {
	items                 []complaints.Item
	configured, connected bool
}

func (f fakeSrc) Open() ([]complaints.Item, bool, bool) {
	out := make([]complaints.Item, len(f.items))
	copy(out, f.items)
	return out, f.configured, f.connected
}

type fakeWx struct{ s weather.Snapshot }

func (f fakeWx) Current() weather.Snapshot { return f.s }

var testNow = time.Date(2026, 11, 30, 14, 5, 10, 0, wib)

// Kotak sama dengan alsut-map.json (meta a5ce669), ditulis tetap supaya uji tidak bergantung berkas.
var testBox = &Box{Lat0: -6.241818, Lon0: 106.657194, Kx: 110660.081, Ky: 110540, XMin: -1316.3, YMin: -2593, XMax: 1316.3, YMax: 2593}

func p[T any](v T) *T { return &v }

var firstNames = []string{"Budiman", "Rahmawati", "Kusumadewi", "Wiryawan", "Hendrawan", "Sulistyowati", "Marpaung", "Situmorang"}
var types = []string{"Lampu PJU Padam Zeta", "Pipa Bocor Omega", "Kabel Listrik Menjuntai Theta", "Jalan Berlubang Kappa",
	"Sampah Menumpuk Sigma", "Pohon Tumbang Lambda", "Portal Rusak Keamanan Delta", "Kucing Liar Epsilon", "Retak Dinding Gamma", "", "Burung Gagak Omikron"}
var stages = []string{"BARU", "RESPON", "WO", "SELESAI", "DITOLAK"}

// makeItems: n item, dengan Summary berisi nama + nomor telepon palsu, Unit, No, catatan, klaster.
func makeItems(n int) []complaints.Item {
	out := make([]complaints.Item, 0, n)
	for i := 0; i < n; i++ {
		name := firstNames[i%len(firstNames)] + " " + firstNames[(i*3+1)%len(firstNames)]
		phone := fmt.Sprintf("0812%08d", 31415926+i*7919)
		lat := -6.241818 + (float64(i%37)-18)*0.00061 + float64(i)*0.0000013
		lng := 106.657194 + (float64(i%23)-11)*0.00047 - float64(i)*0.0000011
		if i%41 == 0 { // di luar kotak
			lat += 0.2
		}
		created := testNow.Add(-time.Duration(i*37) * time.Hour)
		it := complaints.Item{
			Key: fmt.Sprintf("DTL-%d", 9100000+i), Src: "DTL",
			ReqID: p(int64(8200000 + i)), HeaderID: p(int64(7300000 + i)), DetailID: p(int64(9100000 + i)),
			No:   p(fmt.Sprintf("CMP/ASR/2026/%06d", 450000+i)),
			Type: p(types[i%len(types)]), SLAHours: p(int64(24 + i%5*24)),
			Stage: stages[i%len(stages)], StatusHeader: p("OPENHDRX"), StatusDetail: p("PROGRESSDTLX"),
			WOStatus: p("WOSTATX"), WONo: p(fmt.Sprintf("WO/ASR/%07d", 610000+i)),
			Created: &created, Responded: p(created.Add(time.Hour)),
			Lat: p(lat), Lng: p(lng), LocSrc: p("APP"),
			Unit:        p(fmt.Sprintf("ASR-K%02d/B%03d", i%60, i)),
			Cluster:     p(fmt.Sprintf("Klaster Contohjaya %d", i%17)),
			Summary:     p(fmt.Sprintf("Bpk %s telp %s alamat rumah sebelah gerbang mohon segera ditangani", name, phone)),
			AssignGroup: p("Tim Perawatan Contohgrup"),
			RespondNote: p(fmt.Sprintf("Sudah dihubungi %s di %s, teknisi Paijotukang datang", name, phone)),
			WONote:      p("Penggantian komponen oleh vendor Ciptakaryaabadi"),
		}
		if i%53 == 0 { // tanpa koordinat
			it.Lat, it.Lng = nil, nil
		}
		if i%67 == 0 {
			it.Created = nil
		}
		out = append(out, it)
	}
	return out
}

func newTestHandler(items []complaints.Item, key []byte) *Handler {
	h := New(fakeSrc{items: items, configured: true, connected: true},
		fakeWx{weather.Snapshot{Sumber: "bmkg", Intensitas: 2, Desc: "Hujan Sedang", TP: 2.4,
			Berlaku: time.Date(2026, 11, 30, 13, 0, 0, 0, wib), Diambil: time.Date(2026, 11, 30, 14, 0, 2, 0, wib)}},
		testBox, key)
	h.now = func() time.Time { return testNow }
	return h
}

func serve(t *testing.T, h *Handler) (map[string]any, []byte) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/game/live", nil))
	if rec.Code != 200 {
		t.Fatalf("status %d", rec.Code)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Fatalf("Cache-Control %q", cc)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("Content-Type %q", ct)
	}
	body := rec.Body.Bytes()
	var m map[string]any
	if err := json.Unmarshal(body, &m); err != nil {
		t.Fatal(err)
	}
	return m, body
}

// ---------- aturan 1 + 7: kunci JSON ⊆ daftar putih ----------

var whitelist = map[string][]string{
	"":         {"v", "at", "cuaca", "kejadian"},
	"cuaca":    {"sumber", "intensitas", "desc", "tp", "berlaku", "diambil", "stale"},
	"kejadian": {"sumber", "total", "items"},
	"item":     {"k", "kat", "lat", "lng", "tahap", "umur", "telat"},
}

func keysOK(t *testing.T, level string, m map[string]any) {
	t.Helper()
	allowed := map[string]bool{}
	for _, k := range whitelist[level] {
		allowed[k] = true
	}
	for k := range m {
		if !allowed[k] {
			t.Errorf("kunci %q di tingkat %q tidak di daftar putih", k, level)
		}
	}
}

func items(t *testing.T, m map[string]any) []map[string]any {
	t.Helper()
	kj := m["kejadian"].(map[string]any)
	raw, ok := kj["items"].([]any)
	if !ok {
		t.Fatalf("items bukan larik: %#v", kj["items"])
	}
	out := make([]map[string]any, len(raw))
	for i, r := range raw {
		out[i] = r.(map[string]any)
	}
	return out
}

func TestRule1and7Whitelist(t *testing.T) {
	m, _ := serve(t, newTestHandler(makeItems(500), nil))
	keysOK(t, "", m)
	keysOK(t, "cuaca", m["cuaca"].(map[string]any))
	keysOK(t, "kejadian", m["kejadian"].(map[string]any))
	its := items(t, m)
	if len(its) == 0 {
		t.Fatal("tidak ada item")
	}
	for _, it := range its {
		keysOK(t, "item", it)
		if len(it) != 7 {
			t.Fatalf("item harus tepat 7 bidang: %v", it)
		}
		for _, k := range []string{"k", "kat", "tahap"} {
			if _, ok := it[k].(string); !ok {
				t.Fatalf("%s bukan string", k)
			}
		}
		for _, k := range []string{"lat", "lng", "umur"} {
			if _, ok := it[k].(float64); !ok {
				t.Fatalf("%s bukan angka", k)
			}
		}
		if _, ok := it["telat"].(bool); !ok {
			t.Fatal("telat bukan boolean")
		}
	}
}

// ---------- aturan 2 + 7: tidak ada potongan teks/ID/unit/nomor ----------

var wordRe = regexp.MustCompile(`[A-Za-z]{5,}`)
var digitRe = regexp.MustCompile(`[0-9]{6,}`)

func forbidden(items []complaints.Item) []string {
	set := map[string]bool{}
	add := func(s *string) {
		if s == nil || *s == "" {
			return
		}
		set[*s] = true
		for _, w := range wordRe.FindAllString(*s, -1) {
			set[w] = true
		}
		for _, d := range digitRe.FindAllString(*s, -1) {
			set[d] = true
		}
	}
	for i := range items {
		it := items[i]
		for _, s := range []*string{it.Summary, it.Unit, it.No, it.WONo, it.RespondNote, it.WONote, it.Cluster,
			it.AssignGroup, it.Type, it.StatusHeader, it.StatusDetail, it.WOStatus, it.LocSrc, &it.Key} {
			add(s)
		}
		for _, id := range []*int64{it.ReqID, it.HeaderID, it.DetailID} {
			if id != nil {
				set[fmt.Sprint(*id)] = true
			}
		}
	}
	// Kata yang memang boleh muncul (nilai kategori/tahap dari tabel game) tidak ada di data uji di atas;
	// pastikan tidak ada tabrakan yang membuat uji ini lemah.
	for _, ok := range []string{"lampu", "listrik", "jalan", "sampah", "pohon", "keamanan", "BARU", "RESPON"} {
		delete(set, ok)
	}
	out := make([]string, 0, len(set))
	for s := range set {
		out = append(out, s)
	}
	return out
}

func walkStrings(v any, f func(string)) {
	switch x := v.(type) {
	case string:
		f(x)
	case map[string]any:
		for k, e := range x {
			f(k)
			walkStrings(e, f)
		}
	case []any:
		for _, e := range x {
			walkStrings(e, f)
		}
	}
}

func TestRule2NoLeak500(t *testing.T) {
	in := makeItems(500)
	h := newTestHandler(in, []byte("kunci-uji-tetap-32-bita-xxxxxxxx"))
	m, body := serve(t, h)
	bad := forbidden(in)
	if len(bad) < 1000 {
		t.Fatalf("himpunan potongan terlarang terlalu kecil (%d): uji lemah", len(bad))
	}
	lower := strings.ToLower(string(body))
	for _, s := range bad {
		if bytes.Contains(body, []byte(s)) || (len(s) >= 5 && strings.Contains(lower, strings.ToLower(s)) && !isAllowedWord(strings.ToLower(s))) {
			t.Errorf("keluaran memuat potongan data masukan: %q", s)
		}
	}
	walkStrings(m, func(s string) {
		for _, b := range bad {
			if strings.Contains(s, b) {
				t.Errorf("nilai string %q memuat %q", s, b)
			}
		}
	})
	// Tanggal/jam keluhan tidak boleh ada: satu-satunya string waktu adalah at/berlaku/diambil tingkat atas.
	for _, it := range items(t, m) {
		for k, v := range it {
			if s, ok := v.(string); ok && regexp.MustCompile(`\d{4}-\d{2}-\d{2}`).MatchString(s) {
				t.Errorf("item.%s memuat tanggal: %q", k, s)
			}
		}
	}
	// ID numerik tidak boleh muncul sebagai angka.
	ids := map[float64]bool{}
	for _, it := range in {
		for _, id := range []*int64{it.ReqID, it.HeaderID, it.DetailID} {
			ids[float64(*id)] = true
		}
	}
	var walkNum func(v any)
	walkNum = func(v any) {
		switch x := v.(type) {
		case float64:
			if ids[x] {
				t.Errorf("ID baris %v muncul di keluaran", x)
			}
		case map[string]any:
			for _, e := range x {
				walkNum(e)
			}
		case []any:
			for _, e := range x {
				walkNum(e)
			}
		}
	}
	walkNum(m)
}

// isAllowedWord: kata di keluaran yang berasal dari tabel game, bukan data masukan.
func isAllowedWord(s string) bool {
	switch s {
	case "lampu", "listrik", "jalan", "sampah", "pohon", "keamanan", "respon", "kejadian", "intensitas", "berlaku",
		"diambil", "sumber", "townshipdb", "tidak-ada", "hujan", "sedang", "total", "items", "cuaca", "stale", "telat", "tahap":
		return true
	}
	return false
}

// ---------- aturan 3: kisi 0,0005° ----------

func TestRule3Grid(t *testing.T) {
	m, body := serve(t, newTestHandler(makeItems(500), nil))
	for _, it := range items(t, m) {
		for _, k := range []string{"lat", "lng"} {
			v := it[k].(float64)
			n := v * grid
			if math.Abs(n-math.Round(n)) > 1e-6 {
				t.Errorf("%s %v bukan kelipatan 0,0005", k, v)
			}
		}
	}
	// Teks JSON: paling banyak 4 desimal (tanpa ekor 0000000001 dari galat pembulatan).
	for _, mm := range regexp.MustCompile(`"(?:lat|lng)":(-?[0-9.e+-]+)`).FindAllSubmatch(body, -1) {
		s := string(mm[1])
		if i := strings.IndexByte(s, '.'); i >= 0 && len(s)-i-1 > 4 {
			t.Errorf("koordinat %s lebih dari 4 desimal", s)
		}
	}
	for _, v := range []float64{-6.241818, 106.657194, -6.24025, 106.65775, -6.2412499999, 0} {
		r := Round(v)
		if math.Abs(r-v) > 0.00025+1e-12 {
			t.Errorf("Round(%v) = %v terlalu jauh", v, r)
		}
	}
}

// ---------- aturan 4: kelompok umur + telat ----------

func TestRule4UmurTelat(t *testing.T) {
	cases := []struct {
		age  time.Duration
		want int
	}{
		{0, 0}, {23 * time.Hour, 0}, {24 * time.Hour, 1}, {6*24*time.Hour + 23*time.Hour, 1}, {7 * 24 * time.Hour, 2},
		{29 * 24 * time.Hour, 2}, {30 * 24 * time.Hour, 3}, {700 * 24 * time.Hour, 3},
	}
	for _, c := range cases {
		cr := testNow.Add(-c.age)
		if got := Umur(&cr, testNow); got != c.want {
			t.Errorf("umur %v → %d, ingin %d", c.age, got, c.want)
		}
	}
	if Umur(nil, testNow) != 3 {
		t.Error("tanpa tanggal harus 3")
	}
	cr1, cr2 := testNow.Add(-25*time.Hour), testNow.Add(-23*time.Hour)
	in := []complaints.Item{
		{Key: "DTL-1", Stage: "BARU", Lat: p(-6.2418), Lng: p(106.6572), SLAHours: p(int64(24)), Created: &cr1},
		{Key: "DTL-2", Stage: "WO", Lat: p(-6.2418), Lng: p(106.6572), SLAHours: p(int64(24)), Created: &cr2},
		{Key: "DTL-3", Stage: "RESPON", Lat: p(-6.2418), Lng: p(106.6572), Created: &cr1}, // tanpa SLA
	}
	r := newTestHandler(in, []byte("k")).Build()
	if len(r.Kejadian.Items) != 3 || !r.Kejadian.Items[0].Telat || r.Kejadian.Items[1].Telat || r.Kejadian.Items[2].Telat {
		t.Fatalf("telat salah / urutan telat dulu salah: %+v", r.Kejadian.Items)
	}
	if r.Kejadian.Items[0].Umur != 1 || r.Kejadian.Items[1].Umur != 0 {
		t.Fatalf("umur salah: %+v", r.Kejadian.Items)
	}
}

// ---------- aturan 5: k = 8 heksa HMAC, stabil per proses, berganti antarproses ----------

func TestRule5Key(t *testing.T) {
	in := makeItems(500)
	h1 := newTestHandler(in, nil)
	a, b := h1.Build(), h1.Build()
	if len(a.Kejadian.Items) != len(b.Kejadian.Items) {
		t.Fatal("jumlah berubah")
	}
	seen := map[string]bool{}
	for i, e := range a.Kejadian.Items {
		if len(e.K) != 8 {
			t.Fatalf("k %q bukan 8 heksa", e.K)
		}
		if _, err := hex.DecodeString(e.K); err != nil {
			t.Fatalf("k %q bukan heksa", e.K)
		}
		if b.Kejadian.Items[i].K != e.K {
			t.Fatal("k tidak stabil dalam satu proses")
		}
		seen[e.K] = true
	}
	if len(seen) != len(a.Kejadian.Items) {
		t.Fatalf("k bertabrakan: %d unik dari %d", len(seen), len(a.Kejadian.Items))
	}
	// "proses lain" = kunci acak lain → k lain
	h2 := newTestHandler(in, nil)
	same := 0
	other := map[string]bool{}
	for _, e := range h2.Build().Kejadian.Items {
		other[e.K] = true
	}
	for k := range seen {
		if other[k] {
			same++
		}
	}
	if same > 1 {
		t.Fatalf("%d k sama antarproses; harus berganti", same)
	}
	// bukan turunan polos dari ID (tanpa kunci)
	h0 := newTestHandler(in[:1], []byte{})
	if h0.k("DTL-9100000") == h1.k("DTL-9100000") {
		t.Fatal("k tidak bergantung kunci")
	}
}

// ---------- aturan 6: kategori dari tabel, "lain" dicatat ----------

func TestRule6Kat(t *testing.T) {
	cases := map[string]string{
		"Lampu PJU Padam": "lampu", "Penerangan Jalan": "lampu", "Pipa Air Bocor": "air", "Saluran Got Mampet": "air",
		"Genangan Banjir": "air", "MCB Turun": "listrik", "Korslet Listrik": "listrik", "Jalan Berlubang": "jalan",
		"Paving Rusak": "jalan", "Sampah Tidak Diangkut": "sampah", "Bau Menyengat": "sampah", "Pohon Tumbang": "pohon",
		"Rumput Taman Tinggi": "pohon", "Satpam Tidak Ada": "keamanan", "Parkir Liar": "keamanan", "Kucing Liar": "lain",
		"": "lain", "RETAK DINDING": "lain",
	}
	for in, want := range cases {
		if got := Kat(in); got != want {
			t.Errorf("Kat(%q) = %q, ingin %q", in, got, want)
		}
	}
	var buf bytes.Buffer
	log.SetOutput(&buf)
	defer func() { log.SetOutput(logDefault) }()
	h := newTestHandler(makeItems(500), nil)
	r := h.Build()
	h.Build() // tidak mencatat ulang bila daftar sama
	out := buf.String()
	if strings.Count(out, "jatuh ke kategori") != 1 || !strings.Contains(out, `"Kucing Liar Epsilon"=`) || !strings.Contains(out, `"Retak Dinding Gamma"=`) {
		t.Fatalf("log lain salah: %q", out)
	}
	valid := map[string]bool{"air": true, "lampu": true, "listrik": true, "jalan": true, "sampah": true, "pohon": true, "keamanan": true, "lain": true}
	for _, e := range r.Kejadian.Items {
		if !valid[e.Kat] {
			t.Fatalf("kat %q tidak sah", e.Kat)
		}
	}
}

var logDefault = log.Writer()

// ---------- saringan, batas, sumber ----------

func TestFiltersAndCap(t *testing.T) {
	in := makeItems(500)
	r := newTestHandler(in, nil).Build()
	want := 0
	for _, it := range in {
		if open[it.Stage] && it.Lat != nil && testBox.Inside(*it.Lat, *it.Lng) {
			want++
		}
	}
	if r.Kejadian.Sumber != "townshipdb" || r.Kejadian.Total != want {
		t.Fatalf("total %d, ingin %d (sumber %s)", r.Kejadian.Total, want, r.Kejadian.Sumber)
	}
	if want <= 200 || len(r.Kejadian.Items) != 200 {
		t.Fatalf("batas 200: %d item dari %d", len(r.Kejadian.Items), want)
	}
	for _, e := range r.Kejadian.Items {
		if !open[e.Tahap] {
			t.Fatalf("tahap tertutup lolos: %s", e.Tahap)
		}
		if !testBox.Inside(e.Lat, e.Lng) && !testBox.Inside(e.Lat+0.00025, e.Lng) && !testBox.Inside(e.Lat-0.00025, e.Lng) {
			t.Fatalf("di luar kotak: %v,%v", e.Lat, e.Lng)
		}
	}
	// telat dulu
	seenNotLate := false
	for _, e := range r.Kejadian.Items {
		if !e.Telat {
			seenNotLate = true
		} else if seenNotLate {
			t.Fatal("urutan: telat harus di depan")
		}
	}
	if r.Cuaca.Sumber != "bmkg" || r.Cuaca.Intensitas != 2 || r.Cuaca.Berlaku != "2026-11-30T13:00:00+07:00" || r.At != "2026-11-30T14:05:10+07:00" {
		t.Fatalf("cuaca/at salah: %+v %s", r.Cuaca, r.At)
	}
}

func TestNoDB(t *testing.T) {
	realHub := complaints.NewHub(nil, time.Second, time.Minute) // Hub asli dengan repo nil (DB_HOST kosong)
	for _, src := range []Source{nil, realHub, fakeSrc{configured: false}, fakeSrc{items: makeItems(10), configured: true, connected: false}} {
		h := New(src, fakeWx{weather.Snapshot{Sumber: weather.SourceNone}}, nil, nil)
		m, body := serve(t, h)
		kj := m["kejadian"].(map[string]any)
		if kj["sumber"] != "tidak-ada" || kj["total"].(float64) != 0 || !bytes.Contains(body, []byte(`"items":[]`)) {
			t.Fatalf("tanpa DB: %s", body)
		}
		c := m["cuaca"].(map[string]any)
		if c["sumber"] != "tidak-ada" || c["intensitas"].(float64) != 0 || c["desc"] != "" || c["berlaku"] != "" {
			t.Fatalf("cuaca tanpa BMKG: %s", body)
		}
		keysOK(t, "", m)
	}
	// weather nil juga aman
	r := New(nil, nil, nil, nil).Build()
	if r.Cuaca.Sumber != "tidak-ada" {
		t.Fatal(r.Cuaca)
	}
}

func TestLoadBox(t *testing.T) {
	b, err := LoadBox("../../../web")
	if err != nil {
		t.Fatal(err)
	}
	if math.Abs(b.XMax-1316.3) > 1e-9 || math.Abs(b.YMin+2593) > 1e-9 || b.Lat0 != -6.241818 || b.Kx != 110660.081 {
		t.Fatalf("kotak salah: %+v", b)
	}
	if !b.Inside(-6.241818, 106.657194) || b.Inside(-6.1, 106.657194) {
		t.Fatal("Inside salah")
	}
	if _, err := LoadBox("/tidak/ada"); err == nil {
		t.Fatal("ingin galat")
	}
}
