// Package weather mengambil prakiraan cuaca BMKG per kelurahan (adm4) untuk game Sutera Royale.
//
// BFF memanggil BMKG paling sering tiap N menit (bawaan 10) dan menyimpan hasil terakhir di memori;
// game hanya membaca ringkasan lewat /api/game/live. Tanpa kode adm4 paket ini tidak pernah
// memanggil jaringan, dan Current() melapor sumber "tidak-ada".
//
// BELUM DIVERIFIKASI terhadap respons BMKG nyata (rancangan zona-banjir §3.2, §11): URL, bentuk JSON,
// kode cuaca, batas laju, dan syarat atribusi diambil dari ingatan. Pengurai sengaja toleran: bidang
// yang hilang dianggap nol, slot yang tak bisa dibaca dilewati.
package weather

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

// DefaultBaseURL: API terbuka "prakiraan cuaca" BMKG (dari ingatan, belum diverifikasi).
const DefaultBaseURL = "https://api.bmkg.go.id/publik/prakiraan-cuaca"

const (
	slotLen     = 3 * time.Hour // BMKG memberi prakiraan per 3 jam
	staleAfter  = 3 * time.Hour // umur hasil > 3 jam → stale
	goneAfter   = 6 * time.Hour // umur > 6 jam → tidak-ada
	maxBody     = 2 << 20
	SourceBMKG  = "bmkg"
	SourceNone  = "tidak-ada"
	httpTimeout = 8 * time.Second
)

// wib: jam lokal BMKG untuk Tangerang Selatan (tanpa bergantung tzdata).
var wib = time.FixedZone("WIB", 7*3600)

// Snapshot: ringkasan cuaca "sekarang" untuk game.
type Snapshot struct {
	Sumber     string    // "bmkg" | "tidak-ada"
	Intensitas int       // 0–3
	Desc       string    // deskripsi BMKG apa adanya; kosong bila tidak-ada
	TP         float64   // curah hujan mm per slot
	Berlaku    time.Time // awal slot prakiraan
	Diambil    time.Time // kapan BFF terakhir berhasil mengambil
	Stale      bool      // hasil berumur > 3 jam
}

// Slot satu baris prakiraan yang sudah diurai.
type Slot struct {
	Start time.Time
	Code  int
	Desc  string
	TP    float64
}

// Intensity memetakan kode cuaca BMKG + curah hujan (mm per 3 jam) ke intensitas game 0–3.
// Tabel kode (dari ingatan); yang dipakai klien adalah IntensityDesc di bawah.
//
//	kode < 60                 → 0 (cerah, berawan, kabut, asap)
//	60 (hujan ringan), 80 (hujan lokal) → 1
//	61 (hujan sedang)         → 2
//	63 (hujan lebat), 95, 97 (hujan petir) → 3
//	kode lain ≥ 60 yang tak dikenal → 1 (lebih aman menganggapnya hujan ringan)
//	tp ≥ 5 mm → minimal 2; tp ≥ 20 mm → 3
func Intensity(code int, tp float64) int {
	n := 0
	switch {
	case code < 60:
		n = 0
	case code == 60 || code == 80:
		n = 1
	case code == 61:
		n = 2
	case code == 63 || code == 95 || code == 97:
		n = 3
	default:
		n = 1
	}
	if tp >= 20 {
		n = 3
	} else if tp >= 5 && n < 2 {
		n = 2
	}
	return n
}

// IntensityDesc: seperti Intensity, tetapi deskripsi BMKG yang dikenal menentukan tingkat dasarnya.
// Alasan: respons nyata 9 Des 2026 (testdata/bmkg-nyata-2026-12-09.json) memberi kode 61 dengan
// deskripsi "Hujan Ringan", tidak cocok dengan tabel kode di atas (61 = sedang). Deskripsi yang
// tidak dikenal atau kosong → jatuh ke tabel kode. Aturan tp tetap berlaku.
func IntensityDesc(code int, desc string, tp float64) int {
	d := strings.ToLower(strings.TrimSpace(desc))
	n := -1
	switch {
	case d == "":
	case strings.Contains(d, "petir") || strings.Contains(d, "lebat"):
		n = 3
	case strings.Contains(d, "hujan sedang"):
		n = 2
	case strings.Contains(d, "hujan"):
		n = 1
	case strings.Contains(d, "cerah") || strings.Contains(d, "berawan") || strings.Contains(d, "kabut") ||
		strings.Contains(d, "asap") || strings.Contains(d, "udara kabur"):
		n = 0
	}
	if n < 0 {
		return Intensity(code, tp)
	}
	if tp >= 20 {
		n = 3
	} else if tp >= 5 && n < 2 {
		n = 2
	}
	return n
}

// Parse mengurai respons BMKG. Bentuk di bawah sudah dicocokkan dengan respons nyata 9 Des 2026
// (adm4 36.74.02.1001 = Pakulonan, Serpong Utara; 3 hari, slot 3 jam, hari pertama hanya sisa hari):
//
//	{ "lokasi": {...}, "data": [ { "lokasi": {...}, "cuaca": [ [ {slot}, ... ], [ ... ] ] } ] }
//
// dengan slot { "utc_datetime": "2026-11-30 06:00:00", "local_datetime": "2026-11-30 13:00:00",
// "datetime": "2026-11-30T06:00:00Z", "weather": 61, "weather_desc": "Hujan Sedang", "tp": 2.4, ... }.
// Toleran: "cuaca" boleh berupa larik datar, angka boleh berupa string, slot tanpa waktu dilewati.
func Parse(body []byte) ([]Slot, error) {
	var root struct {
		Data []struct {
			Cuaca json.RawMessage `json:"cuaca"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &root); err != nil {
		return nil, fmt.Errorf("respons BMKG bukan JSON yang dikenal: %w", err)
	}
	var out []Slot
	for _, d := range root.Data {
		var raws []json.RawMessage
		var nested [][]json.RawMessage
		if json.Unmarshal(d.Cuaca, &nested) == nil {
			for _, day := range nested {
				raws = append(raws, day...)
			}
		} else if json.Unmarshal(d.Cuaca, &raws) != nil {
			continue
		}
		for _, r := range raws {
			if s, ok := parseSlot(r); ok {
				out = append(out, s)
			}
		}
	}
	return out, nil
}

func parseSlot(r json.RawMessage) (Slot, bool) {
	var m map[string]any
	if json.Unmarshal(r, &m) != nil {
		return Slot{}, false
	}
	t, ok := slotTime(m)
	if !ok {
		return Slot{}, false
	}
	return Slot{Start: t, Code: int(num(m["weather"])), Desc: strings.TrimSpace(str(m["weather_desc"])), TP: num(m["tp"])}, true
}

func slotTime(m map[string]any) (time.Time, bool) {
	if s := str(m["utc_datetime"]); s != "" {
		if t, err := time.ParseInLocation("2006-01-02 15:04:05", s, time.UTC); err == nil {
			return t, true
		}
	}
	if s := str(m["datetime"]); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil {
			return t, true
		}
	}
	if s := str(m["local_datetime"]); s != "" {
		if t, err := time.ParseInLocation("2006-01-02 15:04:05", s, wib); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func str(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

func num(v any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case string:
		var f float64
		if _, err := fmt.Sscan(strings.TrimSpace(x), &f); err == nil {
			return f
		}
	}
	return 0
}

// Pick memilih slot yang memuat waktu t ("hujan sekarang" = slot prakiraan jam ini).
// Bila tidak ada yang memuat t, slot berikutnya yang mulai ≤ 3 jam lagi; selain itu tidak ada.
func Pick(slots []Slot, t time.Time) (Slot, bool) {
	var best Slot
	found := false
	for _, s := range slots {
		if !t.Before(s.Start) && t.Before(s.Start.Add(slotLen)) {
			if !found || s.Start.After(best.Start) {
				best, found = s, true
			}
		}
	}
	if found {
		return best, true
	}
	for _, s := range slots {
		if s.Start.After(t) && s.Start.Sub(t) <= slotLen && (!found || s.Start.Before(best.Start)) {
			best, found = s, true
		}
	}
	return best, found
}

// Client menyimpan prakiraan terakhir yang berhasil diambil.
type Client struct {
	base, adm4 string
	hc         *http.Client
	timeout    time.Duration
	now        func() time.Time

	mu      sync.Mutex
	slots   []Slot
	fetched time.Time
	lastErr string
}

// New membuat klien. adm4 kosong = tidak pernah memanggil jaringan. httpClient nil = klien bawaan.
func New(baseURL, adm4 string, httpClient *http.Client) *Client {
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	if httpClient == nil {
		httpClient = &http.Client{Timeout: httpTimeout}
	}
	return &Client{base: baseURL, adm4: strings.TrimSpace(adm4), hc: httpClient, timeout: httpTimeout, now: time.Now}
}

// Enabled: kode adm4 terisi.
func (c *Client) Enabled() bool { return c.adm4 != "" }

// Run mengambil prakiraan saat mulai lalu tiap every sampai ctx selesai. Tanpa adm4: langsung kembali.
func (c *Client) Run(ctx context.Context, every time.Duration) {
	if !c.Enabled() {
		return
	}
	if every <= 0 {
		every = 10 * time.Minute
	}
	if err := c.Fetch(ctx); err != nil {
		log.Printf("cuaca BMKG: %v", err)
	}
	tick := time.NewTicker(every)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			if err := c.Fetch(ctx); err != nil {
				log.Printf("cuaca BMKG: %v", err)
			}
		}
	}
}

// Fetch satu kali ambil. Galat apa pun hanya dicatat; hasil lama tetap dipakai sampai kedaluwarsa.
func (c *Client) Fetch(ctx context.Context) error {
	if !c.Enabled() {
		return nil
	}
	err := c.fetch(ctx)
	c.mu.Lock()
	if err != nil {
		c.lastErr = err.Error()
	} else {
		c.lastErr = ""
	}
	c.mu.Unlock()
	return err
}

func (c *Client) fetch(ctx context.Context) error {
	u, err := url.Parse(c.base)
	if err != nil {
		return fmt.Errorf("URL BMKG tidak valid: %w", err)
	}
	q := u.Query()
	q.Set("adm4", c.adm4)
	u.RawQuery = q.Encode()
	cctx, cancel := context.WithTimeout(ctx, c.timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(cctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	resp, err := c.hc.Do(req)
	if err != nil {
		return fmt.Errorf("ambil prakiraan: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, maxBody))
		return fmt.Errorf("BMKG menjawab %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxBody))
	if err != nil {
		return fmt.Errorf("baca respons: %w", err)
	}
	slots, err := Parse(body)
	if err != nil {
		return err
	}
	if len(slots) == 0 {
		return errors.New("respons BMKG tanpa slot prakiraan")
	}
	c.mu.Lock()
	c.slots, c.fetched = slots, c.now()
	c.mu.Unlock()
	return nil
}

// Current: cuaca untuk jam sekarang dari hasil terakhir.
func (c *Client) Current() Snapshot {
	c.mu.Lock()
	slots, fetched := c.slots, c.fetched
	c.mu.Unlock()
	now := c.now()
	none := Snapshot{Sumber: SourceNone}
	if fetched.IsZero() || now.Sub(fetched) > goneAfter {
		return none
	}
	s, ok := Pick(slots, now)
	if !ok {
		return none
	}
	return Snapshot{
		Sumber: SourceBMKG, Intensitas: IntensityDesc(s.Code, s.Desc, s.TP), Desc: s.Desc, TP: s.TP,
		Berlaku: s.Start.In(wib), Diambil: fetched.In(wib), Stale: now.Sub(fetched) > staleAfter,
	}
}
