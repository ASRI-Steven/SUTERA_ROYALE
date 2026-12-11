// polos_ukur.mjs <dengan.ppm> <tanpa.ppm> — Mutu kostum (rancangan §1.2): "tidak ada bidang polos > 15 % luas layar pada tangkapan badan
// penuh". Topeng karakter = piksel yang berbeda dari tangkapan tanpa karakter. Polos = blok 4×4 piksel yang simpangan baku luminansinya
// < 0,012 (0..1) DAN beda rata-rata dengan tetangganya kecil; komponen terhubung terbesar (blok) → % layar & % karakter.
import fs from 'node:fs';
const rd = (f) => { const b = fs.readFileSync(f); let i = 0, tok = []; while (tok.length < 4) { while (b[i] === 0x20 || b[i] === 0x0a || b[i] === 0x0d || b[i] === 0x09) i++; let s = ''; while (!(b[i] === 0x20 || b[i] === 0x0a || b[i] === 0x0d || b[i] === 0x09)) s += String.fromCharCode(b[i++]); tok.push(s); } i++; return { w: +tok[1], h: +tok[2], d: b.subarray(i) }; };
const A = rd(process.argv[2]), Bk = rd(process.argv[3]); const { w, h } = A;
const lum = (d, k) => (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
const SDMAX = +(process.env.POLOS_SD || 0.012);
const S = 4, bw = Math.floor(w / S), bh = Math.floor(h / S), N = bw * bh;
const isChar = new Uint8Array(N), plain = new Uint8Array(N), mean = new Float32Array(N);
let charBlocks = 0;
for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
  let s = 0, s2 = 0, diff = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = ((by * S + y) * w + bx * S + x) * 3; const l = lum(A.d, k); s += l; s2 += l * l; diff += Math.abs(A.d[k] - Bk.d[k]) + Math.abs(A.d[k + 1] - Bk.d[k + 1]) + Math.abs(A.d[k + 2] - Bk.d[k + 2]); }
  const n = S * S, m = s / n, sd = Math.sqrt(Math.max(0, s2 / n - m * m)), i = by * bw + bx;
  mean[i] = m; isChar[i] = diff / n > 24 ? 1 : 0; if (isChar[i]) charBlocks++;
  plain[i] = isChar[i] && sd < SDMAX ? 1 : 0;
}
// komponen terhubung blok polos (tetangga 4) dengan beda rata-rata < 0,03 (bidang seragam, bukan gradasi bertekstur)
const seen = new Uint8Array(N); let best = 0, bestAt = null;
for (let i = 0; i < N; i++) {
  if (!plain[i] || seen[i]) continue;
  const q = [i]; seen[i] = 1; let n = 0, sx = 0, sy = 0;
  while (q.length) { const j = q.pop(); n++; const x = j % bw, y = (j / bw) | 0; sx += x; sy += y;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue; const k = yy * bw + xx; if (plain[k] && !seen[k] && Math.abs(mean[k] - mean[j]) < 0.03) { seen[k] = 1; q.push(k); } } }
  if (n > best) { best = n; bestAt = [Math.round((sx / n) * S), Math.round((sy / n) * S)]; }
}
console.log(JSON.stringify({ layarPct: +(100 * best / N).toFixed(2), karakterPct: +(100 * best / Math.max(charBlocks, 1)).toFixed(1), karakterLayarPct: +(100 * charBlocks / N).toFixed(1), pusat: bestAt }));
