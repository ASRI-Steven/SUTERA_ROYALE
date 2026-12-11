// gerbang dini A — char_piring (arahan G2 §2): topeng sintetis = tata letak piksel Maung (kain pinggul A-line, stagen, selempang
// bahu kiri, kaki telanjang) + perpanjangan sesamping sampai lutut (y 0,50) + dua piring bertumpuk serong di pinggang belakang (tampak
// belakang/laga: elips; samping: lajur miring) ; wilayah warna menurut tinggi dunia (lobi Y = 646,2 − 291,4·y, laga Y = 648,7 − 180,45·y).
// Model warna: ACES(albedo·E), E per pita 10 cm dari jas putih Merah Putih; kulit = piksel kulit apa adanya / #c68c66 × E × 0,55.
// Validasi: Maung dimodelkan dari warnanya sendiri → koreksi bias per pembanding & tampak (terukur − model).
// Pembanding: 12 kostum terkirim + Ranger + Layang (px $G3/beda-akhir-rev-layang/px). Pakai: node sim-piring.mjs <palet.json> [rinci]
import { view, lab, s2l, hexl, expo, km3, pal, render, VIEWS } from '../sim/lib.mjs';
import fs from 'node:fs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/beda-akhir-rev-layang/px';
const yOf = (V, Y) => (V === 'laga' ? (648.7 - Y) / 180.45 : (646.2 - Y) / 291.4);
const sc = (V) => (V === 'laga' ? 180.45 : 291.4), xc0 = (V) => (V === 'laga' ? 531.7 : 640);
const toY = (V, y) => Math.round(V === 'laga' ? 648.7 - y * 180.45 : 646.2 - y * 291.4);
const toX = (V, x) => Math.round(xc0(V) + (V === 'belakang' || V === 'laga' ? -x : x) * sc(V));
const light = {};
for (const V of VIEWS) { const v = view(`${PX}/merahputih.json`, V), a = hexl('#f2f0ea'), [x0, y0, x1, y1] = v.kotak; const B = Array.from({ length: 21 }, () => []);
  for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X += 2) { if (!v.inM(X, Y)) continue; const c = v.rgb(X, Y); if (!c) continue; const L = lab(...c);
    if (L[0] < 45 || Math.abs(L[1]) > 5 || L[2] > 12 || L[2] < -6) continue; B[Math.max(0, Math.min(20, Math.floor(yOf(V, Y) * 10)))].push(expo(a, c.map(s2l))); }
  for (let k = 0; k < 21; k++) if (B[k].length < 20) B[k] = B[k - 1] && B[k - 1].length ? B[k - 1] : (B[k + 1] || [1]);
  for (let k = 20; k >= 0; k--) if (!B[k] || B[k].length < 20) B[k] = B[k + 1]; light[V] = B; }
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const Eat = (V, y) => { const B = light[V][Math.max(0, Math.min(20, Math.floor(y * 10)))]; return B[Math.floor(rnd() * B.length)]; };
const pick = (c) => { if (typeof c === 'string') return c; let u = rnd(), t = 0; for (const [h, w] of c) { t += w; if (u < t) return h; } return c[c.length - 1][0]; };
const isSkin = (L) => L[1] > 6 && L[2] > 12 && L[0] > 30;
// selempang: garis bahu kiri (0,115; 1,52) → pinggul kanan (−0,17; 1,0), setengah lebar 6,2 cm, terpotong di bawah y 1,12
const sashD = (x, y) => { const ax = 0.115, ay = 1.52, bx = -0.17, by = 1.0, dx = bx - ax, dy = by - ay; return Math.abs((x - ax) * dy - (y - ay) * dx) / Math.hypot(dx, dy); };
// piring (lokal x: + kiri): A di belakang (kiri-atas), B di depannya (kanan-bawah); elips terlihat dari belakang
const PL = [{ x: 0.035, y: 1.175, rx: 0.095, ry: 0.085 }, { x: -0.03, y: 1.14, rx: 0.095, ry: 0.085 }];
function plate(x, y) { for (const k of [1, 0]) { const p = PL[k], u = (x - p.x) / p.rx, w = (y - p.y) / p.ry, r = Math.hypot(u, w); if (r <= 1) return r < 0.47 ? (rnd() < 0.72 ? 'kobalt' : 'porselen') : (r > 0.80 && r < 0.88 ? 'emasP' : 'porselen'); } return null; }
let C;
function regionPiring(V, x, y, L, inBody) {   // → nama warna
  const back = V === 'belakang' || V === 'laga', side = V === 'samping', front = V === 'depan', sk = L && isSkin(L);
  if (!inBody) return C.__ext ? C.__ext(V, x, y) : null;
  if (back && y > 1.055 && y < 1.27) { if (y < 1.10 && Math.abs(x) < 0.125) return 'ikat'; const p = plate(x, y); if (p) return p; }
  if (y > 1.58) {
    if (front) { if (y < 1.765 && Math.abs(x) < 0.085) return 'kulit'; if (y >= 1.765) return 'tutup'; return y > 1.70 ? 'tutup' : 'kulit'; }
    if (side) { if (y > 1.745) return 'tutup'; return sk ? 'kulit' : (y > 1.62 ? 'rambut' : 'kulit'); }
    if (y > 1.70) return 'tutup'; return y > 1.625 ? 'rambut' : 'kulit';
  }
  if (y > 1.52) return 'kulit';
  if (!side && y > 1.12 && sashD(x, y) < 0.062) return 'salempang';
  const arm = (Math.abs(x) > 0.175 && !side) || (sk && y < 1.45);
  if (y > 0.97) {
    if (arm) return y < 1.0 ? 'emas' : 'baju';
    if (front && y > 1.435 && y < 1.47 && Math.abs(x) < 0.10) return 'emas';
    if (back && y > 1.50) return 'emas';
    if (y <= 1.125) return 'cawek';
    return 'baju';
  }
  if ((Math.abs(x) > 0.175 && !side && y > 0.78) || (sk && y > 0.78)) return 'kulit';
  if (y >= 0.50) return 'songket';
  if (y >= 0.30) return 'celana';
  return 'kulit';
}
function regionMaung(V, x, y, L, inBody) {   // validasi: Maung dari warnanya sendiri (lihat costumes.py _maung)
  if (!inBody) return null;
  const back = V === 'belakang' || V === 'laga', side = V === 'samping', front = V === 'depan', sk = L && isSkin(L) && L[1] < 30;
  if (back && x < -0.04 && x > -0.20 && y > 0.98 && y < 1.08 && Math.abs(y - (0.99 + (x + 0.12) * -0.27)) < 0.02) return 'golok';
  if (y > 1.58) {
    if (front) { if (y < 1.765 && Math.abs(x) < 0.085) return 'kulit'; if (y > 1.765 && y < 1.80) return 'pita'; return y >= 1.80 ? 'iket' : 'kulit'; }
    if (y > 1.74 && y < 1.79) return 'pita'; if (y >= 1.79) return 'iket'; return sk ? 'kulit' : 'iket';
  }
  if (y > 1.52) return 'kulit';
  if (!side && y > 1.12 && sashD(x, y) < 0.062) return 'loreng';
  if (y > 0.97) {
    const arm = Math.abs(x) > 0.175 && !side;
    if (arm) { if (y > 1.31) return 'hitam'; if (y > 1.27) return 'loreng'; return 'kulit'; }
    if (sk) return 'kulit';
    if (y > 1.125) return 'hitam';
    if (y > 0.985) return 'stagen';
    return 'loreng';
  }
  if ((Math.abs(x) > 0.175 && !side && y > 0.78) || (sk && y > 0.78)) return 'kulit';
  if (y >= 0.60) return 'loreng';
  if (y >= 0.30) return 'pangsi';
  if (y >= 0.09 && y <= 0.21) return 'balut';
  return 'kulit';
}
const PALM = { iket: [['#15161a', 0.8], ['#3b2f26', 0.2]], pita: [['#dd5f14', 0.7], ['#121214', 0.3]], hitam: '#15161a', loreng: [['#dd5f14', 0.58], ['#a3400e', 0.18], ['#121214', 0.24]],
  stagen: [['#17181d', 0.8], ['#e3b23a', 0.06], ['#3a2416', 0.14]], pangsi: '#3a2012', balut: [['#1a1b20', 0.66], ['#3a3b42', 0.34]], golok: '#4a2f18', kulit: null };
const cmp = fs.readdirSync(PX).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
const PJ = Object.fromEntries(cmp.map((n2) => [n2, JSON.parse(fs.readFileSync(`${PX}/${n2}.json`)).views]));
const MASK = {}; for (const n2 of cmp) { MASK[n2] = {}; for (const V of VIEWS) { const v = PJ[n2][V], b = Buffer.from(v.bits, 'base64'); MASK[n2][V] = b; } }
const bit = (b, p) => (b[p >> 3] >> (p & 7)) & 1;
function sim(P, NAMA, regionFn, cols) {
  C = Object.assign({}, cols, P); seed = 12345;
  const out = { nama: NAMA, views: {} };
  for (const V of VIEWS) {
    const v = view(`${PX}/maung.json`, V), W = v.W, H = v.H, [x0, y0, x1, y1] = v.kotak; const px = []; const cnt = {};
    const M = new Uint8Array(W * H);
    const emit = (X, Y, x, y, L, inBody) => { const r = regionFn(V, x, y, L, inBody); if (!r) return; M[Y * W + X] = 1; if ((X + Y) % 3) return; cnt[r] = (cnt[r] || 0) + 1;
      if (r === 'kulit' || C[r] == null) { if (L && isSkin(L)) px.push(L); else px.push(lab(...render(hexl('#c68c66'), Eat(V, y) * 0.55))); return; }
      px.push(lab(...render(hexl(pick(C[r])), Eat(V, y)))); };
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { if (!v.inM(X, Y)) continue; const c = v.rgb(X, Y); if (!c) continue;
      const L = lab(...c), y = yOf(V, Y), xi = (X - xc0(V)) / sc(V), x = (V === 'belakang' || V === 'laga') ? -xi : xi; emit(X, Y, x, y, L, true); }
    if (regionFn === regionPiring) {   // di luar siluet Maung: sesamping 0,50–0,60 selebar baris y 0,61; piring (samping: lajur miring; belakang/laga: elips)
      const Y61 = toY(V, 0.61); let xa = W, xb = -1; for (let X = x0; X <= x1; X++) if (v.inM(X, Y61)) { xa = Math.min(xa, X); xb = Math.max(xb, X); }
      for (let Y = toY(V, 0.60); Y <= toY(V, 0.50); Y++) for (let X = xa; X <= xb; X++) { if (v.inM(X, Y) || M[Y * W + X]) continue; const y = yOf(V, Y); M[Y * W + X] = 1; if ((X + Y) % 3) continue; cnt.songket = (cnt.songket || 0) + 1; px.push(lab(...render(hexl(pick(C.songket)), Eat(V, y)))); }
      if (V === 'samping') { for (let y = 1.06; y <= 1.25; y += 1 / sc(V)) { const z = -0.135 - (y - 1.06) * 0.58; for (let dz = -0.012; dz <= 0.012; dz += 1 / sc(V)) { const X = Math.round(640 - (z + dz) * sc(V) - 8), Y = toY(V, y); if (X >= 0 && X < W && !v.inM(X, Y) && !M[Y * W + X]) { M[Y * W + X] = 1; if ((X + Y) % 3) continue; cnt.porselen = (cnt.porselen || 0) + 1; px.push(lab(...render(hexl(pick(rnd() < 0.15 ? C.emasP : C.porselen)), Eat(V, y)))); } } } }
      else if (V !== 'depan') for (let y = 1.05; y <= 1.27; y += 1 / sc(V)) for (let x = -0.13; x <= 0.14; x += 1 / sc(V)) { const X = toX(V, x), Y = toY(V, y); if (X < 0 || X >= W || Y < 0 || Y >= H || v.inM(X, Y) || M[Y * W + X]) continue; const p = (y < 1.10 && Math.abs(x) < 0.125) ? 'ikat' : plate(x, y); if (!p) continue; M[Y * W + X] = 1; if ((X + Y) % 3) continue; cnt[p] = (cnt[p] || 0) + 1; px.push(lab(...render(hexl(pick(C[p])), Eat(V, y)))); }
    }
    const P3 = km3(px); out.views[V] = { pal: P3, cnt, iou: {} };
    for (const n2 of cmp) { const b = MASK[n2][V]; let I = 0, U = 0; for (let p = 0; p < W * H; p++) { const a = M[p], c = bit(b, p); if (a & c) I++; if (a | c) U++; } out.views[V].iou[n2] = +(1 - I / U).toFixed(3); }
    out.views[V].dE = Object.fromEntries(cmp.map((n2) => [n2, +pal(P3, PJ[n2][V].pal).toFixed(2)]));
  }
  return out;
}
// koreksi bias: Maung dimodelkan → ΔE model vs terukur ke tiap pembanding
const vm = sim({}, 'v-maung', regionMaung, PALM); const corr = {};
for (const V of VIEWS) { corr[V] = {}; for (const c of cmp) corr[V][c] = c === 'maung' ? 0 : pal(PJ.maung[V].pal, PJ[c][V].pal) - vm.views[V].dE[c];
  corr[V].maung = cmp.filter((c) => c !== 'maung').reduce((t, c) => t + corr[V][c], 0) / (cmp.length - 1); }
const BASE = { baju: '#5a2a6e', emas: '#d6a446', songket: [['#7a1c2a', 0.70], ['#d6a446', 0.30]], salempang: [['#7a1c2a', 0.70], ['#d6a446', 0.30]], cawek: '#d6a446',
  tutup: [['#7a1c2a', 0.8], ['#d6a446', 0.2]], rambut: '#3d2e23', celana: '#17131a', porselen: '#f2efe8', kobalt: '#1f3a8a', emasP: '#d6a446', ikat: '#7a1c2a' };
const G = JSON.parse(fs.readFileSync(process.argv[2])); const rinci = process.argv[3] === 'rinci';
console.log('validasi Maung (model vs terukur, palet sendiri): ' + VIEWS.map((V) => `${V} ${pal(vm.views[V].pal, PJ.maung[V].pal).toFixed(1)}`).join(' · '));
console.log('koreksi bias (terukur − model, validasi Maung):'); for (const V of VIEWS) console.log('  ' + V.padEnd(8) + Object.entries(corr[V]).map(([c, x]) => `${c} ${x.toFixed(1)}`).join(' · '));
for (const [nama, P] of Object.entries(G)) {
  const o = sim(P, nama, regionPiring, BASE); let mn = 1e9, at = '', rows = [], mnAll = 1e9, atAll = '';
  for (const V of VIEWS) { const per = cmp.map((c) => [c, o.views[V].iou[c], o.views[V].dE[c] + corr[V][c]]).sort((a, b) => a[2] - b[2]);
    for (const [c, s, e] of per) { if (s < 0.125 && e < mn) { mn = e; at = `${c} ${V} (1−IoU ${s})`; } if (e < mnAll) { mnAll = e; atAll = `${c} ${V} (1−IoU ${s})`; } }
    rows.push(`   ${V.padEnd(8)} palet ${o.views[V].pal.map((p) => `L${p.c[0].toFixed(0)} a${p.c[1].toFixed(0)} b${p.c[2].toFixed(0)} w${p.w.toFixed(2)}`).join(' | ')}\n            ${per.map(([c, s, e]) => `${c} ${s.toFixed(3)}/${e.toFixed(1)}${s < 0.125 ? '*' : ''}`).join(' · ')}`); }
  console.log(`${nama.padEnd(16)} min ΔE terkoreksi (pasangan 1−IoU < 0,125): ${mn < 1e9 ? mn.toFixed(1) + ' — ' + at : 'tidak ada pasangan < 0,125'} · min semua pasangan ${mnAll.toFixed(1)} — ${atAll}`);
  if (rinci) console.log(rows.join('\n'));
}
