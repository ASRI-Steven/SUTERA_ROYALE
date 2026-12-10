// Pengatur kualitas otomatis: menjaga frame tetap rata pada laju layar.
// Dipakai game/main.js; murni logika (tanpa DOM/WebGL) supaya bisa diuji dengan urutan waktu frame buatan.
//
// Sasaran = laju layar (mis. 120 Hz). Tiap 0,5 dtk dihitung porsi frame "telat" (selang > 1,5× selang sasaran):
// - telat > 10 % selama 1,5 dtk → turun satu langkah; langkah yang gagal baru dicoba lagi setelah jeda yang berlipat
//   tiap gagal (20 dtk → … → 2 menit),
// - mulus (telat ≤ 4 %) selama 10 dtk → naik satu langkah (sendat sesekali tidak mengulang hitungan),
// - layar ≥ 90 Hz dan di langkah `floor` pun masih telat → sasaran jadi setengah laju layar: frame digambar tiap dua
//   kali refresh (60 FPS rata, bukan 70–110 yang tersendat) dan kualitas boleh naik lagi; sesekali laju penuh dicoba
//   lagi (gagal dalam 6 dtk → kembali ke setengah laju, jeda percobaan berikutnya berlipat).
const HZ = [240, 165, 144, 120, 100, 90, 75, 60, 50];
const near = (ms) => HZ.find((h) => Math.abs(h - 1000 / ms) / h < 0.06);

// Selang refresh layar (ms) dari selang rAF: median kelompok selang terpendek (≤ 1,3 × persentil ke-10), 0 = sampel kurang.
// Persentil ke-10 saja condong ke bawah karena jitter (144 Hz: 6,5 ms = "153,8 Hz", tidak dikenal dan tidak pernah terkoreksi).
export function refreshMs(samples, min = 8) {
  if (samples.length < min) return 0;
  const s = Array.from(samples).sort((a, b) => a - b), lim = s[Math.floor(s.length * 0.1)] * 1.3;
  let k = 0;
  while (k < s.length && s[k] <= lim) k++;
  return s[k >> 1];
}

// n: jumlah langkah (0 = terbaik); floor: langkah terendah demi laju layar penuh; apply(i): terapkan langkah;
// changed(): simpan keadaan (langkah / setengah laju berubah); ri: selang layar hasil ukur awal (ms), 0 = belum tahu
// grace: detik pertama sejak tick pertama yang tidak dinilai (frame muat / kompilasi shader pertama); dihitung ulang
// setelah jeda > 1 dtk (frame pertama lobi bisa makan beberapa detik dan stempel rAF-nya basi; kembali dari tab lain)
export function createGovernor({ n, floor = n - 1, start = 0, half = false, ri = 0, grace = 0, apply = () => {}, changed = () => {} }) {
  const snap = (ms) => 1000 / (near(ms) || 1000 / ms);
  const g = { step: Math.max(0, Math.min(n - 1, start)), half, ri: ri > 3.5 && ri < 22 && near(ri) ? snap(ri) : 1000 / 60, bad: 0, good: 0, settle: 0, probeUntil: 0, halfBlocked: 0, halfBackoff: 30, lastDraw: -1e9, t0: null };
  const blocked = new Array(n).fill(0), backoff = new Array(n).fill(20), win = [];
  let acc = 0;
  const setStep = (i, tNow) => { g.step = i; g.settle = tNow + 1; g.bad = 0; g.good = 0; apply(i); changed(); };
  const setHalf = (v, tNow, settle = 1) => { g.half = v; g.settle = tNow + settle; g.bad = 0; g.good = 0; changed(); };
  return {
    get step() { return g.step; }, get half() { return g.half; }, get hz() { return 1000 / g.ri; },
    // true = lewati frame ini (setengah laju layar: frame genap tidak digambar)
    // berdasarkan waktu, bukan selang-seling per panggilan: frame yang molor lebih dari satu refresh tidak menggeser fase
    // (dulu: frame gambar 9–14 ms di layar 120 Hz → panggilan berikutnya jatuh 2 refresh kemudian dan dilewati → selang 25 ms = "telat")
    skip(tMs) { if (!g.half) return false; if (tMs - g.lastDraw < g.ri * 1.5) return true; g.lastDraw = tMs; return false; },
    // paksa langkah (pilihan manual / awal)
    force(i, tNow = 0) { g.half = false; g.probeUntil = 0; setStep(Math.max(0, Math.min(n - 1, i)), tNow); },
    // dtMs: selang sejak frame sebelumnya; tNow: detik; active: pengatur boleh mengubah kualitas (sedang main, tab terlihat)
    // → tiap ±0,5 dtk mengembalikan { fps, ms, late }, selain itu null
    tick(dtMs, tNow, active = true) {
      if (g.t0 === null) { g.t0 = tNow; g.settle = Math.max(g.settle, tNow + grace); }
      if (dtMs > 1000) g.settle = Math.max(g.settle, tNow + grace);
      if (!(dtMs > 0) || dtMs > 1000) return null;
      win.push(dtMs); acc += dtMs;
      if (acc < 500) return null;
      const cnt = win.length, fps = cnt * 1000 / acc, ms = acc / cnt;
      // selang layar = selang frame terpendek yang konsisten (refreshMs); hanya boleh mengecil
      const p10 = refreshMs(win) / (g.half ? 2 : 1);
      if (p10 > 3.5 && p10 < g.ri * 0.93 && near(p10)) g.ri = snap(p10); // hanya laju layar yang dikenal (jitter 7,6 ms di 120 Hz bukan 131,6 Hz)
      const target = g.ri * (g.half ? 2 : 1);
      let late = 0;
      for (const v of win) if (v > target * 1.5) late++;
      late /= cnt;
      const span = acc / 1000;
      win.length = 0; acc = 0;
      if (!active || tNow <= g.settle) { g.bad = 0; g.good = 0; return { fps, ms, late }; }
      if (late > 0.1) { g.bad += span; g.good = 0; } else { g.bad = Math.max(0, g.bad - span * 0.5); if (late <= 0.04) g.good += span; }
      if (g.bad >= 1.5) {
        if (tNow < g.probeUntil) { g.probeUntil = 0; setHalf(true, tNow); } // coba laju penuh gagal → kembali ke setengah laju
        else if (g.step < (g.half ? n - 1 : floor)) { blocked[g.step] = tNow + backoff[g.step]; backoff[g.step] = Math.min(120, backoff[g.step] * 2); setStep(g.step + 1, tNow); }
        else if (!g.half && g.ri < 11.5) { g.halfBlocked = tNow + g.halfBackoff; g.halfBackoff = Math.min(90, g.halfBackoff * 2); setHalf(true, tNow); }
        else if (g.step < n - 1) setStep(g.step + 1, tNow);
        else g.bad = 0;
      } else if (g.good >= 10) {
        g.good = 0;
        if (g.step > 0 && tNow > blocked[g.step - 1]) setStep(g.step - 1, tNow);
        else if (g.half && tNow > g.halfBlocked) { g.probeUntil = tNow + 6; g.halfBlocked = tNow + g.halfBackoff; g.halfBackoff = Math.min(90, g.halfBackoff * 2); setHalf(false, tNow, 0.5); }
      }
      return { fps, ms, late };
    },
  };
}
