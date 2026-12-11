// gerbang dini A — char_layang (arahan G2 §2): topeng sintetis = tata letak piksel Kabut (atasan & celana SYS casualsuit02, lengan
// panjang) ∪ layangan belah ketupat (belakang/laga: muka; depan: sisi dalam di luar badan; samping: tepi) ∪ ekor pita ∪ busur; wilayah
// warna menurut tinggi dunia (kamera lobi Y = 646,2 − 291,4·y, laga Y = 648,7 − 180,45·y, seperti ranger.mjs). Model warna: ACES(albedo·E),
// E per pita 10 cm dari jas putih Merah Putih; kulit = #c68c66 × E × 0,55. Validasi: Kabut dimodelkan dari warnanya sendiri → koreksi
// bias per pembanding & tampak (terukur − model). Pembanding: 13 kostum terkirim ($G3/beda-akhir/px, BARU=1 10 Des).
// Pakai: node sim-layang.mjs <palet.json> [rinci]
import { view, lab, s2l, hexl, expo, km3, pal, render, VIEWS } from '../sim/lib.mjs';
import fs from 'node:fs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/beda-akhir/px';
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
// layangan (lokal: x + = kiri karakter)
const K = { xc: 0.0, yt: 1.88, ym: 1.58, yb: 1.10, hw: 0.30, pu: 1.05, pl: 1.2 };
const kiteHW = (y) => (y >= K.ym ? K.hw * Math.pow(Math.max(0, (K.yt - y) / (K.yt - K.ym)), K.pu) : K.hw * Math.pow(Math.max(0, (y - K.yb) / (K.ym - K.yb)), K.pl));
const inKite = (x, y) => y <= K.yt && y >= K.yb && Math.abs(x - K.xc) <= kiteHW(y);
const LINES = [[0.14, 0.50], [-0.04, 0.62], [-0.24, 0.74]];   // (yl di sumbu, kemiringan dy/dx): "\" dilihat dari belakang, tak sejajar
const band = (x, y) => { const xl = x - K.xc, yl = y - K.ym; let b = 0; for (const [c, m] of LINES) if (yl < c + m * xl) b++; return b; };
const seam = (x, y) => { const xl = x - K.xc, yl = y - K.ym; for (const [c, m] of LINES) if (Math.abs(yl - c - m * xl) < 0.006) return true; return Math.abs(Math.abs(xl) - kiteHW(y)) < 0.012; };
const ribbonX = [-0.04, 0.0, 0.04], RIB_W = 0.018, RIB = { y0: 1.10, y1: [0.36, 0.33, 0.39] };
const inBow = (x, y) => { const xl = x - K.xc; if (Math.abs(xl) > 0.19) return false; const yb = K.yt - 0.035 + 0.08 * (1 - (xl / 0.19) ** 2); return Math.abs(y - yb) < 0.008 || (Math.abs(y - (K.yt - 0.035)) < 0.005); };
let C;
const isSkin = (L) => L[1] > 6 && L[2] > 12 && L[0] > 30;
function regionLayang(V, x, y, L, inBody) {   // → nama warna
  const back = V === 'belakang' || V === 'laga', side = V === 'samping', front = V === 'depan';
  if (back && inBow(x, y)) return 'busur';
  if (back && inKite(x, y)) return seam(x, y) ? 'jahit' : ['k0', 'k1', 'k2', 'k3'][band(x, y)];
  if (back && y < RIB.y0 && ribbonX.some((rx, i) => Math.abs(x - rx) < RIB_W && y > RIB.y1[i])) return 'pita' + ribbonX.findIndex((rx, i) => Math.abs(x - rx) < RIB_W && y > RIB.y1[i]);
  if (!inBody) { if (front && inKite(x, y)) return 'kdalam' + band(x, y); if (front && inBow(x, y)) return 'busur'; return null; }
  if (y > 1.80) return 'bandana';
  if (y > 1.72) { if (front && Math.abs(x) < 0.075 && y < 1.778) return (Math.abs(x) < 0.062 && Math.abs(y - 1.75) < 0.017) ? 'lensa' : 'bingkai';
    if (front && y < 1.725) return 'kulit'; return 'bandana'; }
  if (y > 1.58) { if (front || side) return (side && x < -0.02 && y > 1.62) ? 'bandana' : 'kulit';
    if (Math.abs(x) < 0.045 && y > 1.62) return 'bandana'; return y > 1.62 ? 'rambut' : 'kulit'; }
  if (y > 1.52) return front ? 'kulit' : (back ? 'kuning' : 'kulit');
  const arm = Math.abs(x) > 0.175 && !side;
  if (y > 0.97) {
    if (isSkin(L) && y < 1.02) return 'kulit';
    if (arm) return y > 1.36 ? 'kuning' : (y < 1.03 ? 'merah' : 'biru');
    if (y > 1.40 + 0.05 * (x / 0.2)) return 'kuning';
    if (front && y > 1.38 - 0.8 * (x + 0.05)) return 'merah';
    return 'biru';
  }
  if (isSkin(L) || (arm && y > 0.80)) return 'kulit';
  if (back && x > 0.11 && x < 0.17 && y > 0.86 && y < 0.965) return (x > 0.122 && x < 0.158) ? 'benang' : 'kayu';
  if (y >= 0.60) return (Math.abs(x) > 0.135 && !side && rnd() < 0.5) ? 'garis' : 'celana';
  if (y >= 0.10) return 'legging';
  return 'sepatu';
}
function regionKabut(V, x, y, L, inBody) {   // validasi: Kabut dari warnanya sendiri
  if (!inBody) return null;
  const front = V === 'depan', side = V === 'samping', arm = Math.abs(x) > 0.175 && !side;
  if (y > 1.55) { if (front && y < 1.72 && y > 1.58 && Math.abs(x) < 0.06) return y < 1.69 ? 'respirator' : 'kulit'; return 'tudung'; }
  if (front && y > 1.10 && y < 1.32 && Math.abs(x + 0.02 - (y - 1.1) * 0.5) < 0.02) return 'oranye';
  if (front && y > 1.13 && y < 1.27 && x > -0.13 && x < 0.0) return 'tas';
  if (y > 0.97) { if (arm && y < 1.06) return 'sarung'; if (y > 1.33 && Math.abs(x) > 0.11) return 'aksen'; return 'atas'; }
  if (arm && y > 0.80) return 'sarung';
  if (y > 0.10) { if (front && y > 0.41 && y < 0.61) return 'aksen'; return 'bawah'; }
  return 'sepatu';
}
const PALK = { tudung: '#3b3e43', respirator: '#2a2d31', oranye: '#ff6a13', tas: [['#50555c', 0.6], ['#1d1f22', 0.4]], sarung: '#3a3d42', aksen: '#3a3e44',
  atas: [['#a7abb0', 0.3], ['#7c8086', 0.3], ['#55595e', 0.2], ['#d0d3d5', 0.2]], bawah: [['#8e9297', 0.3], ['#6a6e73', 0.3], ['#46494e', 0.2], ['#b9bcbf', 0.2]], sepatu: '#2b2d31', kulit: null };
const cmp = fs.readdirSync(PX).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
const PJ = Object.fromEntries(cmp.map((n2) => [n2, JSON.parse(fs.readFileSync(`${PX}/${n2}.json`)).views]));
const MASK = {}; for (const n2 of cmp) { MASK[n2] = {}; for (const V of VIEWS) { const v = PJ[n2][V], b = Buffer.from(v.bits, 'base64'); MASK[n2][V] = b; } }
const bit = (b, p) => (b[p >> 3] >> (p & 7)) & 1;
function sim(P, NAMA, regionFn, cols) {
  C = Object.assign({}, cols, P); seed = 12345;
  const out = { nama: NAMA, views: {} };
  for (const V of VIEWS) {
    const v = view(`${PX}/kabut.json`, V), W = v.W, H = v.H, [x0, y0, x1, y1] = v.kotak; const px = []; const cnt = {};
    const M = new Uint8Array(W * H);
    const emit = (X, Y, x, y, L, inBody) => { const r = regionFn(V, x, y, L, inBody); if (!r) return; M[Y * W + X] = 1; if ((X + Y) % 3) return; cnt[r] = (cnt[r] || 0) + 1;
      if (r === 'kulit' || C[r] == null) { if (L && isSkin(L)) px.push(L); else px.push(lab(...render(hexl('#c68c66'), Eat(V, y) * 0.55))); return; }
      px.push(lab(...render(hexl(pick(C[r])), Eat(V, y)))); };
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { if (!v.inM(X, Y)) continue; const c = v.rgb(X, Y); if (!c) continue;
      const L = lab(...c), y = yOf(V, Y), xi = (X - xc0(V)) / sc(V), x = (V === 'belakang' || V === 'laga') ? -xi : xi; emit(X, Y, x, y, L, true); }
    if (regionFn === regionLayang) {   // di luar siluet Kabut: layangan, busur, pita (belakang/laga/depan); tepi layangan (samping)
      if (V === 'samping') { for (let y = K.yb; y <= K.yt + 0.05; y += 1 / sc(V)) { const z = -0.185 - (y - K.yb) * 0.1405 - 0.01; for (let dz = -0.006; dz <= 0.006; dz += 1 / sc(V)) { const X = Math.round(640 - (z + dz) * sc(V) - 8), Y = toY(V, y); if (X >= 0 && X < W && !v.inM(X, Y)) emit(X, Y, 0, y, null, false) || (M[Y * W + X] = 1); } } }
      else for (let y = 0.30; y <= 1.98; y += 1 / sc(V)) for (let x = -0.36; x <= 0.36; x += 1 / sc(V)) { const X = toX(V, x), Y = toY(V, y); if (X < 0 || X >= W || Y < 0 || Y >= H || v.inM(X, Y)) continue; emit(X, Y, x, y, null, false); }
    } else for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) if (v.inM(X, Y)) M[Y * W + X] = 1;
    const P3 = km3(px); out.views[V] = { pal: P3, cnt, iou: {} };
    for (const n2 of cmp) { const b = MASK[n2][V]; let I = 0, U = 0; for (let p = 0; p < W * H; p++) { const a = M[p], c = bit(b, p); if (a & c) I++; if (a | c) U++; } out.views[V].iou[n2] = +(1 - I / U).toFixed(3); }
    out.views[V].dE = Object.fromEntries(cmp.map((n2) => [n2, +pal(P3, PJ[n2][V].pal).toFixed(2)]));
  }
  return out;
}
// koreksi bias: Kabut dimodelkan → ΔE model vs terukur ke tiap pembanding
const vk = sim({}, 'v-kabut', regionKabut, PALK); const corr = {};
for (const V of VIEWS) { corr[V] = {}; for (const c of cmp) corr[V][c] = c === 'kabut' ? 0 : pal(PJ.kabut[V].pal, PJ[c][V].pal) - vk.views[V].dE[c];
  corr[V].kabut = cmp.filter((c) => c !== 'kabut').reduce((t, c) => t + corr[V][c], 0) / (cmp.length - 1); }
const BASE = { bandana: [['#cc2b2b', 0.82], ['#f2efe6', 0.18]], lensa: '#e0a030', bingkai: '#2a2c30', rambut: '#3d2e23', kuning: '#ffc83a', biru: '#1f5fd0', merah: '#e8372c',
  celana: '#d33a2c', garis: '#f2efe6', legging: '#1a2030', sepatu: '#e6e2d8', benang: '#f2efe6', kayu: '#b08a50',
  k0: '#e8372c', k1: '#ffd23a', k2: '#1f5fd0', k3: '#f4f1e8', jahit: '#fff8e8', kdalam0: '#f0a59c', kdalam1: '#fbe6a0', kdalam2: '#9ab4e8', kdalam3: '#f4f1e8',
  busur: '#c8a25a', pita0: '#ff8a1f', pita1: '#2fb35a', pita2: '#8a3fc8' };
const G = JSON.parse(fs.readFileSync(process.argv[2])); const rinci = process.argv[3] === 'rinci';
console.log('koreksi bias (terukur − model, validasi Kabut):'); for (const V of VIEWS) console.log('  ' + V.padEnd(8) + Object.entries(corr[V]).map(([c, x]) => `${c} ${x.toFixed(1)}`).join(' · '));
for (const [nama, P] of Object.entries(G)) {
  const o = sim(P, nama, regionLayang, BASE); let mn = 1e9, at = '', rows = [];
  for (const V of VIEWS) { const per = cmp.map((c) => [c, o.views[V].iou[c], o.views[V].dE[c] + corr[V][c]]).sort((a, b) => a[2] - b[2]);
    for (const [c, s, e] of per) if (s < 0.125 && e < mn) { mn = e; at = `${c} ${V} (1−IoU ${s})`; }
    rows.push(`   ${V.padEnd(8)} palet ${o.views[V].pal.map((p) => `L${p.c[0].toFixed(0)} a${p.c[1].toFixed(0)} b${p.c[2].toFixed(0)} w${p.w.toFixed(2)}`).join(' | ')}\n            ${per.map(([c, s, e]) => `${c} ${s.toFixed(3)}/${e.toFixed(1)}${s < 0.125 ? '*' : ''}`).join(' · ')}`); }
  console.log(`${nama.padEnd(16)} min ΔE terkoreksi (pasangan 1−IoU < 0,125): ${mn < 1e9 ? mn.toFixed(1) + ' — ' + at : 'tidak ada pasangan < 0,125'}`);
  if (rinci) console.log(rows.join('\n'));
}
