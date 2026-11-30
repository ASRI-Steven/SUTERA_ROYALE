// Package gamelive menyajikan GET /api/game/live untuk game Sutera Royale: cuaca (BMKG) dan
// kejadian dari keluhan terbuka yang DISAMARKAN (rancangan zona-banjir §3.4–§3.5).
//
// Aturan privasi (keras):
//  1. Keluaran dibangun dari struct baru di paket ini; complaints.Item tidak pernah di-marshal ke sini.
//  2. Tidak ada teks keluhan/respons/WO, nomor keluhan/WO, ID baris, kode unit, klaster dari DB,
//     nama jenis keluhan asli, atau jam/tanggal keluhan.
//  3. lat/lng dibulatkan ke kisi 0,0005° (±55 m) di server.
//  4. umur = kelompok 0 (< 24 jam), 1 (< 7 hari), 2 (< 30 hari), 3 (lebih/tidak diketahui); telat = boolean.
//  5. k = 8 heksa HMAC-SHA256(kunci acak per proses, Item.Key): stabil selama proses hidup, tidak bisa
//     dihubungkan ke ID DB, berganti tiap BFF dinyalakan.
//  6. kat dipetakan dari nama jenis dengan tabel kata kunci; tak cocok → "lain" (jumlah per nama jenis
//     yang jatuh ke "lain" dicatat ke log untuk menyetel tabel; nama jenis bukan data pribadi).
//
// Game TIDAK boleh memanggil /api/complaints atau /api/stream (keduanya membawa Summary/Unit/No).
package gamelive

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"senara-digital-twin/bff/internal/complaints"
	"senara-digital-twin/bff/internal/weather"
)

const (
	maxItems = 200
	grid     = 2000.0 // 1 / 0,0005°
)

var wib = time.FixedZone("WIB", 7*3600)

// Response: satu-satunya bentuk keluaran /api/game/live. Tambah bidang = ubah daftar putih uji.
type Response struct {
	V        int      `json:"v"`
	At       string   `json:"at"`
	Cuaca    Cuaca    `json:"cuaca"`
	Kejadian Kejadian `json:"kejadian"`
}

type Cuaca struct {
	Sumber     string  `json:"sumber"`
	Intensitas int     `json:"intensitas"`
	Desc       string  `json:"desc"`
	TP         float64 `json:"tp"`
	Berlaku    string  `json:"berlaku"`
	Diambil    string  `json:"diambil"`
	Stale      bool    `json:"stale"`
}

type Kejadian struct {
	Sumber string  `json:"sumber"`
	Total  int     `json:"total"`
	Items  []Event `json:"items"`
}

// Event: satu kejadian tersamar. Hanya 7 bidang ini.
type Event struct {
	K     string  `json:"k"`
	Kat   string  `json:"kat"`
	Lat   float64 `json:"lat"`
	Lng   float64 `json:"lng"`
	Tahap string  `json:"tahap"`
	Umur  int     `json:"umur"`
	Telat bool    `json:"telat"`
}

// Source: pembaca data keluhan (complaints.Hub).
type Source interface {
	Open() (items []complaints.Item, configured, connected bool)
}

// Weather: pembaca cuaca (weather.Client).
type Weather interface {
	Current() weather.Snapshot
}

// Box: kotak kawasan dari web/data/alsut-map.json (meta.center, kx, ky, crop dalam desimeter).
type Box struct {
	Lat0, Lon0, Kx, Ky     float64
	XMin, YMin, XMax, YMax float64 // meter game
}

// Inside: titik lintang/bujur di dalam kotak kawasan.
func (b *Box) Inside(lat, lng float64) bool {
	x, y := (lng-b.Lon0)*b.Kx, (lat-b.Lat0)*b.Ky
	return x >= b.XMin && x <= b.XMax && y >= b.YMin && y <= b.YMax
}

// LoadBox membaca kotak dari <webDir>/data/alsut-map.json. Galat → nil (tanpa saringan kotak).
func LoadBox(webDir string) (*Box, error) {
	f, err := os.Open(filepath.Join(webDir, "data", "alsut-map.json"))
	if err != nil {
		return nil, err
	}
	defer f.Close()
	var m struct {
		Meta struct {
			Center []float64 `json:"center"`
			Kx     float64   `json:"kx"`
			Ky     float64   `json:"ky"`
			Unit   string    `json:"unit"`
			Crop   []float64 `json:"crop"`
		} `json:"meta"`
	}
	// Berkas peta besar; cukup baca "meta" (Decoder tetap mengurai seluruh berkas sekali saat mulai).
	if err := json.NewDecoder(f).Decode(&m); err != nil {
		return nil, err
	}
	mt := m.Meta
	if len(mt.Center) != 2 || len(mt.Crop) != 4 || mt.Kx == 0 || mt.Ky == 0 {
		return nil, fmt.Errorf("meta peta tidak lengkap")
	}
	s := 1.0
	if mt.Unit == "dm" {
		s = 0.1
	}
	return &Box{Lat0: mt.Center[0], Lon0: mt.Center[1], Kx: mt.Kx, Ky: mt.Ky,
		XMin: mt.Crop[0] * s, YMin: mt.Crop[1] * s, XMax: mt.Crop[2] * s, YMax: mt.Crop[3] * s}, nil
}

// katTable: kata kunci jenis keluhan → kategori game (urutan = prioritas). Tebakan; disetel dari
// daftar jenis nyata (sql/004_EXPORT_jenis_keluhan_read_only.sql, dijalankan Steven).
var katTable = []struct {
	kat  string
	keys []string
}{
	{"air", []string{"bocor", "pipa", "air", "saluran", "got", "drainase", "genang", "banjir"}},
	{"lampu", []string{"lampu", "pju", "penerangan"}},
	{"listrik", []string{"listrik", "mcb", "kabel", "korslet"}},
	{"jalan", []string{"jalan", "aspal", "lubang", "paving", "trotoar"}},
	{"sampah", []string{"sampah", "kebersihan", "bau"}},
	{"pohon", []string{"pohon", "taman", "rumput", "dahan"}},
	{"keamanan", []string{"keamanan", "satpam", "parkir", "portal"}},
}

// Kat memetakan nama jenis keluhan ke kategori game.
func Kat(typeName string) string {
	s := strings.ToLower(typeName)
	for _, e := range katTable {
		for _, k := range e.keys {
			if strings.Contains(s, k) {
				return e.kat
			}
		}
	}
	return "lain"
}

// Umur: kelompok umur keluhan.
func Umur(created *time.Time, now time.Time) int {
	if created == nil {
		return 3
	}
	d := now.Sub(*created)
	switch {
	case d < 24*time.Hour:
		return 0
	case d < 7*24*time.Hour:
		return 1
	case d < 30*24*time.Hour:
		return 2
	}
	return 3
}

// Round: bulatkan ke kisi 0,0005°. Hasil = n/2000 (double terdekat ke desimal yang sama).
func Round(v float64) float64 { return math.Round(v*grid) / grid }

var open = map[string]bool{"BARU": true, "RESPON": true, "WO": true}

// Handler: titik akhir /api/game/live.
type Handler struct {
	src Source
	wx  Weather
	box *Box
	key []byte
	now func() time.Time

	mu      sync.Mutex
	lainSig string
}

// New: key nil = 32 bita acak dari crypto/rand (per proses).
func New(src Source, wx Weather, box *Box, key []byte) *Handler {
	if key == nil {
		key = make([]byte, 32)
		if _, err := rand.Read(key); err != nil {
			panic("gamelive: tidak bisa membuat kunci acak: " + err.Error())
		}
	}
	return &Handler{src: src, wx: wx, box: box, key: key, now: time.Now}
}

func (h *Handler) k(itemKey string) string {
	m := hmac.New(sha256.New, h.key)
	m.Write([]byte(itemKey))
	return hex.EncodeToString(m.Sum(nil)[:4])
}

func fmtTime(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return t.In(wib).Format(time.RFC3339)
}

// Build menyusun respons dari keadaan sekarang.
func (h *Handler) Build() Response {
	now := h.now()
	r := Response{V: 1, At: fmtTime(now)}
	r.Cuaca = Cuaca{Sumber: weather.SourceNone}
	if h.wx != nil {
		s := h.wx.Current()
		if s.Sumber == weather.SourceBMKG {
			r.Cuaca = Cuaca{Sumber: s.Sumber, Intensitas: s.Intensitas, Desc: s.Desc, TP: s.TP,
				Berlaku: fmtTime(s.Berlaku), Diambil: fmtTime(s.Diambil), Stale: s.Stale}
		}
	}
	r.Kejadian = Kejadian{Sumber: "tidak-ada", Items: []Event{}}
	if h.src == nil {
		return r
	}
	items, configured, connected := h.src.Open()
	if !configured || !connected {
		return r
	}
	type cand struct {
		ev  Event
		cre time.Time
	}
	cands := make([]cand, 0, len(items))
	lain := map[string]int{}
	for i := range items {
		it := &items[i]
		if !open[it.Stage] || it.Lat == nil || it.Lng == nil {
			continue
		}
		lat, lng := *it.Lat, *it.Lng
		if math.IsNaN(lat) || math.IsNaN(lng) || math.IsInf(lat, 0) || math.IsInf(lng, 0) {
			continue
		}
		if h.box != nil && !h.box.Inside(lat, lng) {
			continue
		}
		typ := ""
		if it.Type != nil {
			typ = *it.Type
		}
		kat := Kat(typ)
		if kat == "lain" {
			lain[typ]++
		}
		telat := false
		if it.SLAHours != nil && *it.SLAHours > 0 && it.Created != nil {
			telat = now.Sub(*it.Created) > time.Duration(*it.SLAHours)*time.Hour
		}
		var cre time.Time
		if it.Created != nil {
			cre = *it.Created
		}
		cands = append(cands, cand{ev: Event{K: h.k(it.Key), Kat: kat, Lat: Round(lat), Lng: Round(lng),
			Tahap: it.Stage, Umur: Umur(it.Created, now), Telat: telat}, cre: cre})
	}
	// Utamakan yang telat, lalu yang terbaru; k sebagai pemutus seri supaya urutan stabil.
	sort.Slice(cands, func(i, j int) bool {
		a, b := cands[i], cands[j]
		if a.ev.Telat != b.ev.Telat {
			return a.ev.Telat
		}
		if !a.cre.Equal(b.cre) {
			return a.cre.After(b.cre)
		}
		return a.ev.K < b.ev.K
	})
	r.Kejadian.Sumber = "townshipdb"
	r.Kejadian.Total = len(cands)
	n := len(cands)
	if n > maxItems {
		n = maxItems
	}
	for _, c := range cands[:n] {
		r.Kejadian.Items = append(r.Kejadian.Items, c.ev)
	}
	h.logLain(lain)
	return r
}

// logLain mencatat nama jenis yang jatuh ke "lain" hanya bila daftarnya berubah (bukan tiap permintaan).
func (h *Handler) logLain(lain map[string]int) {
	if len(lain) == 0 {
		return
	}
	names := make([]string, 0, len(lain))
	for n := range lain {
		names = append(names, n)
	}
	sort.Strings(names)
	parts := make([]string, len(names))
	for i, n := range names {
		parts[i] = fmt.Sprintf("%q=%d", n, lain[n])
	}
	sig := strings.Join(parts, ", ")
	h.mu.Lock()
	changed := sig != h.lainSig
	h.lainSig = sig
	h.mu.Unlock()
	if changed {
		log.Printf("game live: jenis keluhan yang jatuh ke kategori \"lain\": %s", sig)
	}
}

// ServeHTTP: GET /api/game/live.
func (h *Handler) ServeHTTP(w http.ResponseWriter, _ *http.Request) {
	b, err := json.Marshal(h.Build())
	if err != nil {
		http.Error(w, "gagal menyusun data", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(b)
}
