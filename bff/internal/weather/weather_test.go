package weather

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"sync/atomic"
	"testing"
	"time"
)

// Semua uji memakai contoh BUATAN (testdata/prakiraan.json); belum diverifikasi terhadap BMKG nyata.

func sample(t *testing.T) []byte {
	t.Helper()
	b, err := os.ReadFile("testdata/prakiraan.json")
	if err != nil {
		t.Fatal(err)
	}
	return b
}

type fake struct {
	srv  *httptest.Server
	hits atomic.Int64
	adm4 atomic.Value
}

func newFake(t *testing.T, h func(w http.ResponseWriter, r *http.Request)) *fake {
	f := &fake{}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.hits.Add(1)
		f.adm4.Store(r.URL.Query().Get("adm4"))
		h(w, r)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func serveBody(b []byte) func(http.ResponseWriter, *http.Request) {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(b)
	}
}

func local(y int, m time.Month, d, h, min int) time.Time {
	return time.Date(y, m, d, h, min, 0, 0, wib)
}

func clientAt(f *fake, adm4 string, now *time.Time) *Client {
	c := New(f.srv.URL, adm4, f.srv.Client())
	c.now = func() time.Time { return *now }
	return c
}

func TestIntensityFromSample(t *testing.T) {
	f := newFake(t, serveBody(sample(t)))
	now := local(2026, 11, 30, 0, 30)
	c := clientAt(f, "36.74.00.0000", &now)
	if err := c.Fetch(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := f.adm4.Load(); got != "36.74.00.0000" {
		t.Fatalf("adm4 terkirim %v", got)
	}
	cases := []struct {
		name string
		at   time.Time
		want int
		desc string
	}{
		{"cerah", local(2026, 11, 30, 1, 0), 0, "Cerah"},
		{"cerah berawan", local(2026, 11, 30, 4, 10), 0, "Cerah Berawan"},
		{"berawan", local(2026, 11, 30, 7, 59), 0, "Berawan"},
		{"hujan ringan", local(2026, 11, 30, 10, 0), 1, "Hujan Ringan"},
		{"hujan sedang", local(2026, 11, 30, 14, 5), 2, "Hujan Sedang"},
		{"hujan lebat", local(2026, 11, 30, 16, 0), 3, "Hujan Lebat"},
		{"hujan petir 95", local(2026, 11, 30, 20, 59), 3, "Hujan Petir"},
		{"hujan lokal 80", local(2026, 12, 1, 1, 0), 1, "Hujan Lokal"},
		{"tp besar 6.5 mm menaikkan ringan → 2", local(2026, 12, 1, 4, 0), 2, "Hujan Ringan"},
		{"tp 24 mm menaikkan sedang → 3", local(2026, 12, 1, 7, 0), 3, "Hujan Sedang"},
		{"kabut", local(2026, 12, 1, 10, 0), 0, "Kabut"},
		{"hujan petir 97", local(2026, 12, 1, 13, 0), 3, "Hujan Petir"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			now = tc.at
			c.fetched = tc.at.Add(-5 * time.Minute) // hasil segar
			s := c.Current()
			if s.Sumber != SourceBMKG || s.Intensitas != tc.want || s.Desc != tc.desc || s.Stale {
				t.Fatalf("dapat %+v, ingin intensitas %d desc %q", s, tc.want, tc.desc)
			}
			if tc.at.Before(s.Berlaku) || !tc.at.Before(s.Berlaku.Add(3*time.Hour)) {
				t.Fatalf("slot %v tidak memuat %v", s.Berlaku, tc.at)
			}
		})
	}
	if f.hits.Load() != 1 {
		t.Fatalf("permintaan %d, ingin 1", f.hits.Load())
	}
}

func TestIntensityTable(t *testing.T) {
	cases := []struct {
		code int
		tp   float64
		want int
	}{
		{0, 0, 0}, {3, 0, 0}, {45, 0, 0}, {60, 0, 1}, {80, 0, 1}, {61, 0, 2}, {63, 0, 3}, {95, 0, 3}, {97, 0, 3},
		{65, 0, 1}, {60, 4.9, 1}, {60, 5, 2}, {61, 19.9, 2}, {61, 20, 3}, {0, 25, 3}, {3, 7, 2},
	}
	for _, tc := range cases {
		if got := Intensity(tc.code, tc.tp); got != tc.want {
			t.Errorf("Intensity(%d, %v) = %d, ingin %d", tc.code, tc.tp, got, tc.want)
		}
	}
}

func TestEmptyAndMissing(t *testing.T) {
	now := local(2026, 11, 30, 12, 0)
	// slot kosong
	f := newFake(t, serveBody([]byte(`{"data":[{"lokasi":{},"cuaca":[[]]}]}`)))
	c := clientAt(f, "x", &now)
	if err := c.Fetch(context.Background()); err == nil {
		t.Fatal("slot kosong harus galat")
	}
	if s := c.Current(); s.Sumber != SourceNone || s.Intensitas != 0 || s.Desc != "" {
		t.Fatalf("slot kosong: %+v", s)
	}
	// bidang hilang → nol; larik datar juga diterima
	f2 := newFake(t, serveBody([]byte(`{"data":[{"cuaca":[{"utc_datetime":"2026-11-30 04:00:00"},{"weather":"61","tp":"3.5"}]}]}`)))
	c2 := clientAt(f2, "x", &now)
	if err := c2.Fetch(context.Background()); err != nil {
		t.Fatal(err)
	}
	if s := c2.Current(); s.Sumber != SourceBMKG || s.Intensitas != 0 || s.TP != 0 || s.Desc != "" {
		t.Fatalf("bidang hilang: %+v", s)
	}
	// bukan JSON
	f3 := newFake(t, serveBody([]byte(`<html>maintenance</html>`)))
	c3 := clientAt(f3, "x", &now)
	if err := c3.Fetch(context.Background()); err == nil {
		t.Fatal("bukan JSON harus galat")
	}
	if s := c3.Current(); s.Sumber != SourceNone {
		t.Fatalf("bukan JSON: %+v", s)
	}
}

func TestServerErrorAndSlow(t *testing.T) {
	now := local(2026, 11, 30, 12, 0)
	f := newFake(t, func(w http.ResponseWriter, _ *http.Request) { http.Error(w, "boom", 500) })
	c := clientAt(f, "x", &now)
	if err := c.Fetch(context.Background()); err == nil {
		t.Fatal("500 harus galat")
	}
	if s := c.Current(); s.Sumber != SourceNone || s.Intensitas != 0 {
		t.Fatalf("500: %+v", s)
	}

	release := make(chan struct{})
	slow := newFake(t, func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-release:
		case <-r.Context().Done():
		case <-time.After(5 * time.Second):
		}
		serveBody(sample(t))(w, r)
	})
	defer close(release)
	cs := clientAt(slow, "x", &now)
	cs.timeout = 80 * time.Millisecond // batas waktu bawaan 8 dtk; di uji dipendekkan
	t0 := time.Now()
	err := cs.Fetch(context.Background())
	if err == nil {
		t.Fatal("server lambat harus galat")
	}
	if el := time.Since(t0); el > time.Second {
		t.Fatalf("batas waktu tidak ditaati: %v", el)
	}
	if s := cs.Current(); s.Sumber != SourceNone {
		t.Fatalf("lambat: %+v", s)
	}
	if New("", "x", nil).timeout != 8*time.Second || New("", "x", nil).hc.Timeout != 8*time.Second {
		t.Fatal("batas waktu bawaan bukan 8 dtk")
	}
}

func TestKeepLastGoodAndStale(t *testing.T) {
	fail := atomic.Bool{}
	body := sample(t)
	f := newFake(t, func(w http.ResponseWriter, r *http.Request) {
		if fail.Load() {
			http.Error(w, "boom", 503)
			return
		}
		serveBody(body)(w, r)
	})
	now := local(2026, 11, 30, 10, 0)
	c := clientAt(f, "x", &now)
	if err := c.Fetch(context.Background()); err != nil {
		t.Fatal(err)
	}
	fail.Store(true)
	now = local(2026, 11, 30, 11, 59)
	if err := c.Fetch(context.Background()); err == nil {
		t.Fatal("ingin galat")
	}
	s := c.Current()
	if s.Sumber != SourceBMKG || s.Stale || s.Intensitas != 1 { // 11.59 masih slot 09.00 (Hujan Ringan)
		t.Fatalf("hasil lama harus tetap dipakai: %+v", s)
	}
	now = local(2026, 11, 30, 13, 0).Add(1 * time.Second) // 3 jam + 1 dtk setelah diambil
	if s := c.Current(); s.Sumber != SourceBMKG || !s.Stale || s.Intensitas != 2 {
		t.Fatalf("umur > 3 jam harus stale: %+v", s)
	}
	now = local(2026, 11, 30, 16, 0).Add(1 * time.Second) // > 6 jam
	if s := c.Current(); s.Sumber != SourceNone || s.Stale {
		t.Fatalf("umur > 6 jam harus tidak-ada: %+v", s)
	}
}

func TestNoAdm4NoRequests(t *testing.T) {
	f := newFake(t, serveBody(sample(t)))
	now := local(2026, 11, 30, 12, 0)
	c := clientAt(f, "  ", &now)
	if c.Enabled() {
		t.Fatal("adm4 kosong harus mati")
	}
	if err := c.Fetch(context.Background()); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 150*time.Millisecond)
	defer cancel()
	done := make(chan struct{})
	go func() { c.Run(ctx, time.Millisecond); close(done) }()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run tanpa adm4 harus langsung kembali")
	}
	<-ctx.Done()
	if n := f.hits.Load(); n != 0 {
		t.Fatalf("adm4 kosong: %d permintaan keluar, ingin 0", n)
	}
	if s := c.Current(); s.Sumber != SourceNone {
		t.Fatalf("adm4 kosong: %+v", s)
	}
}

func TestRunPolls(t *testing.T) {
	f := newFake(t, serveBody(sample(t)))
	now := local(2026, 11, 30, 12, 0)
	c := clientAt(f, "x", &now)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() { c.Run(ctx, 20*time.Millisecond); close(done) }()
	time.Sleep(110 * time.Millisecond)
	cancel()
	<-done
	if n := f.hits.Load(); n < 3 {
		t.Fatalf("Run hanya %d kali", n)
	}
	if s := c.Current(); s.Sumber != SourceBMKG {
		t.Fatalf("%+v", s)
	}
}

// Respons nyata BMKG (9 Des 2026, adm4 36.74.02.1001 Pakulonan): bentuknya terurai dan kode 61
// berdeskripsi "Hujan Ringan" menjadi intensitas 1, bukan 2.
func TestParseResponsNyata(t *testing.T) {
	body, err := os.ReadFile("testdata/bmkg-nyata-2026-12-09.json")
	if err != nil {
		t.Fatal(err)
	}
	slots, err := Parse(body)
	if err != nil {
		t.Fatal(err)
	}
	if len(slots) != 20 {
		t.Fatalf("slot = %d, ingin 20", len(slots))
	}
	for i := 1; i < len(slots); i++ {
		if d := slots[i].Start.Sub(slots[i-1].Start); d != 3*time.Hour {
			t.Errorf("jarak slot %d = %v, ingin 3 jam", i, d)
		}
	}
	s := slots[0]
	if s.Code != 61 || s.Desc != "Hujan Ringan" || s.TP != 1.7 || !s.Start.Equal(time.Date(2026, 12, 9, 7, 0, 0, 0, time.UTC)) {
		t.Errorf("slot pertama = %+v", s)
	}
	if got := IntensityDesc(s.Code, s.Desc, s.TP); got != 1 {
		t.Errorf("IntensityDesc(61, Hujan Ringan, 1.7) = %d, ingin 1", got)
	}
}

func TestIntensityDesc(t *testing.T) {
	for _, tc := range []struct {
		code int
		desc string
		tp   float64
		want int
	}{
		{61, "Hujan Ringan", 1.7, 1}, {61, "Hujan Ringan", 6, 2}, {61, "Hujan Sedang", 0, 2}, {63, "Hujan Lebat", 0, 3},
		{95, "Hujan Petir", 0, 3}, {3, "Berawan", 0, 0}, {2, "Cerah Berawan", 0, 0}, {61, "", 0, 2}, {61, "???", 0, 2}, {3, "Berawan", 25, 3},
	} {
		if got := IntensityDesc(tc.code, tc.desc, tc.tp); got != tc.want {
			t.Errorf("IntensityDesc(%d, %q, %v) = %d, ingin %d", tc.code, tc.desc, tc.tp, got, tc.want)
		}
	}
}
