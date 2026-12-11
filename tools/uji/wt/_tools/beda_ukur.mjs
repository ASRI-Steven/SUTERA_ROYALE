// beda_ukur.mjs <dir px> id… — kostum.md §5.3: per pasangan kostum (1 − IoU) topeng siluet rata-rata depan + samping, dan ΔE palet
// = ΔE76 (Lab) antara 3 warna dominan (k-means k = 3, berbobot luas, piksel karakter depan + samping) — jarak simetris: rata-rata
// berbobot ΔE tiap pusat ke pusat terdekat di kostum lain, kedua arah dirata-rata. Gagal bila (1 − IoU) < 0,18 DAN ΔE < 22;
// target (1 − IoU) ≥ 0,12 dan ΔE ≥ 15. Topeng = beda dengan tangkapan tanpa karakter > 24 (jumlah |Δ| RGB).
import fs from 'node:fs';
const [dir, ...ids0] = process.argv.slice(2); const ids = ids0.join(' ').split(/\s+/).filter(Boolean);
const rd = (f) => { const b = fs.readFileSync(f); let i = 0, tok = []; while (tok.length < 4) { while ([0x20, 0x0a, 0x0d, 0x09].includes(b[i])) i++; let s = ''; while (![0x20, 0x0a, 0x0d, 0x09].includes(b[i])) s += String.fromCharCode(b[i++]); tok.push(s); } i++; return { w: +tok[1], h: +tok[2], d: b.subarray(i) }; };
const lab = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const R = f(r), G = f(g), B = f(b);
  let x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); x = h(x); y = h(y); z = h(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const M = {}, P = {};
for (const id of ids) {
  const n = id.replace('char_', ''); M[n] = []; const px = [];
  for (const az of ['0', '-90']) {
    const A = rd(`${dir}/${n}_${az}.ppm`), B = rd(`${dir}/${n}_${az}_bg.ppm`), m = new Uint8Array(A.w * A.h);
    for (let p = 0; p < A.w * A.h; p++) { const q = p * 3, d = Math.abs(A.d[q] - B.d[q]) + Math.abs(A.d[q + 1] - B.d[q + 1]) + Math.abs(A.d[q + 2] - B.d[q + 2]); if (d > 24) { m[p] = 1; if (p % 3 === 0) px.push(lab(A.d[q], A.d[q + 1], A.d[q + 2])); } }
    M[n].push(m);
  }
  // k-means k = 3 (inisialisasi kuantil kecerahan, 25 iterasi)
  const s = px.slice().sort((a, b) => a[0] - b[0]); let C = [0.15, 0.5, 0.85].map((f) => s[Math.floor(f * (s.length - 1))].slice()), cnt = [0, 0, 0];
  for (let it = 0; it < 25; it++) { const acc = C.map(() => [0, 0, 0]); cnt = [0, 0, 0];
    for (const p of px) { let bi = 0, bd = 1e9; C.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = k; } }); acc[bi][0] += p[0]; acc[bi][1] += p[1]; acc[bi][2] += p[2]; cnt[bi]++; }
    C = C.map((c, k) => (cnt[k] ? acc[k].map((v) => v / cnt[k]) : c)); }
  const tot = cnt.reduce((a, b) => a + b, 0); P[n] = C.map((c, k) => ({ c, w: cnt[k] / tot }));
}
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const pal = (A, B) => { const one = (X, Y) => X.reduce((t, x) => t + x.w * Math.min(...Y.map((y) => dE(x.c, y.c))), 0); return (one(A, B) + one(B, A)) / 2; };
const names = Object.keys(M), rows = [];
let fail = [], miss = [];
const L = ['UJI BEDA (kostum.md §5.3) — m1, depan + samping, tanpa senjata. Sel: (1 − IoU) / ΔE palet. GAGAL: (1−IoU) < 0,18 DAN ΔE < 22. Target: ≥ 0,12 dan ≥ 15.',
  'palet (Lab, bobot): ' + names.map((n) => n + ' ' + P[n].map((p) => `[${p.c.map((v) => v.toFixed(0)).join(',')}]${(p.w * 100).toFixed(0)}%`).join(' ')).join(' | '), '',
  ''.padEnd(11) + names.map((n) => n.slice(0, 10).padStart(12)).join('')];
for (const a of names) {
  let line = a.slice(0, 10).padEnd(11);
  for (const b of names) {
    if (a === b) { line += '—'.padStart(12); continue; }
    let iou = 0; for (let v = 0; v < 2; v++) { const x = M[a][v], y = M[b][v]; let I = 0, U = 0; for (let p = 0; p < x.length; p++) { if (x[p] && y[p]) I++; if (x[p] || y[p]) U++; } iou += I / U / 2; }
    const s = 1 - iou, e = pal(P[a], P[b]);
    line += `${s.toFixed(3)}/${e.toFixed(1)}`.padStart(12);
    if (a < b) { rows.push([a, b, s, e]); if (s < 0.18 && e < 22) fail.push(`${a}↔${b} ${s.toFixed(3)}/${e.toFixed(1)}`); if (s < 0.12 || e < 15) miss.push(`${a}↔${b} ${s.toFixed(3)}/${e.toFixed(1)}`); }
  }
  L.push(line);
}
rows.sort((p, q) => p[2] - q[2]); const re = rows.slice().sort((p, q) => p[3] - q[3]);
L.push('', 'terkecil (1−IoU): ' + rows.slice(0, 5).map((r) => `${r[0]}↔${r[1]} ${r[2].toFixed(3)}/${r[3].toFixed(1)}`).join(' · '),
  'terkecil ΔE: ' + re.slice(0, 5).map((r) => `${r[0]}↔${r[1]} ${r[2].toFixed(3)}/${r[3].toFixed(1)}`).join(' · '),
  'GAGAL (keduanya di bawah 0,18/22): ' + (fail.length ? fail.join(' · ') : 'tidak ada'),
  'di bawah target (0,12 atau 15): ' + (miss.length ? miss.join(' · ') : 'tidak ada'));
console.log(L.join('\n'));
