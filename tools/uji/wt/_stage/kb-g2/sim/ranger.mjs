// gerbang dini A (arahan G2 §2): topeng sintetis Ranger (tata letak piksel Rimba, wilayah menurut tinggi dunia) + model ΔE:
// piksel = ACES(albedo · E), E dari jas putih Merah Putih per pita tinggi (cal.mjs); kulit = piksel kulit Rimba apa adanya.
// Pakai: node ranger.mjs '<json palet>' [nama] → palet k-means 3 per tampak + ΔE ke 12 pembanding (px G1c-2)
import { view, lab, s2l, hexl, expo, km3, pal, render, VIEWS } from './lib.mjs';
import fs from 'node:fs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-revisi/beda-akhir-1c2/px';
let C;
const BASE = () => ({ topi: '#8a7550', pita: '#3a2416', tengkuk: '#c9b98f', setangan: null, kemeja: '#b3a47c', sabuk: '#4a3020', celana: '#6b6b45',
  sisik: '#7a7a4a', sisik2: '#c9b45a', gaiter: '#9a8560', bot: '#3a281a', tongkat: '#b08a55', tali: '#3a2416', botol: '#5a6a3a', tutup: '#2a2a22' });
// cahaya: E per pita tinggi dunia (0,1 m) dari jas putih Merah Putih, per tampak
const yOf = (V, Y) => (V === 'laga' ? (648.7 - Y) / 180.45 : (646.2 - Y) / 291.4);
const sc = (V) => (V === 'laga' ? 180.45 : 291.4), xc = (V) => (V === 'laga' ? 531.7 : 640);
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
const tongkat = (x, y) => { // pita tongkat (lokal x: + kiri): pinggul kanan-bawah → atas bahu kiri, Ø 3,4 cm, cabang 12 cm di atas y 1,70
  const ax = -0.14, ay = 0.84, bx = 0.215, by = 1.78; const dx = bx - ax, dy = by - ay, t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  if (t < 0 || t > 1) return false; const px = ax + t * dx, py = ay + t * dy; if (Math.hypot(x - px, y - py) < 0.017) return true;
  if (y > 1.70 && y < 1.84) { for (const s of [-1, 1]) { const cx = 0.215 + s * 0.035 * (y - 1.70) / 0.12; if (Math.abs(x - cx) < 0.012) return true; } }
  return false; };
function region(V, x, y, L) {   // → nama warna atau 'kulit'
  const back = V === 'belakang' || V === 'laga', side = V === 'samping';
  if (y > 1.73) return isSkin(L) && y < 1.80 ? 'kulit' : 'topi';
  if (y > 1.70) return isSkin(L) ? 'kulit' : 'pita';
  if (back && !side && y > 1.50 && Math.abs(x) < 0.09) return 'tengkuk';
  if (C.setangan && y > 1.47 && y < 1.55 && Math.abs(x) < 0.08 && !side) return 'setangan';
  if (back && !side && tongkat(x, y)) return 'tongkat';
  if (!side && !back && y > 1.62 && tongkat(x, y)) return 'tongkat';
  if (back && !side && x > 0.11 && x < 0.18 && y > 0.86 && y < 1.04) return y > 1.0 ? 'tutup' : 'botol';
  if (isSkin(L)) { if (!side && x > 0.14 && y > 0.98 && y < 1.18) return (rnd() < 0.13 ? 'sisik2' : 'sisik'); return 'kulit'; }
  if (y >= 1.02) return (!side && x > 0.14 && y > 0.98 && y < 1.18) ? 'sisik' : 'kemeja';
  if (y >= 0.97) return Math.abs(x) > 0.16 && !side ? 'kulit' : 'sabuk';
  if (y >= 0.56) return (Math.abs(x) > 0.15 && !side && y < 0.98) ? 'kulit' : 'celana';
  const gt = C.gaiterAtas || 0.36;
  if (y >= 0.44) return 'kulit';
  if (y >= 0.22) return back ? (y > gt ? 'kulit' : 'gaiter') : (rnd() < 0.13 ? 'sisik2' : 'sisik');
  if (y >= 0.10) return 'gaiter';
  return 'bot';
}
const cmp = fs.readdirSync(PX).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
const PAL = Object.fromEntries(cmp.map((n2) => [n2, JSON.parse(fs.readFileSync(`${PX}/${n2}.json`)).views]));
export function sim(P, NAMA = 'x', cetak = true) {
C = Object.assign(BASE(), P); seed = 12345;
const out = { nama: NAMA, C, views: {} }; const rows = [];
for (const V of VIEWS) {
  const v = view(`${PX}/rimba.json`, V), [x0, y0, x1, y1] = v.kotak; const px = []; const cnt = {};
  let n = 0;
  for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { if (!v.inM(X, Y)) continue; n++; if (n % 3) continue; const c = v.rgb(X, Y); if (!c) continue;
    const L = lab(...c), y = yOf(V, Y), xi = (X - xc(V)) / sc(V), x = (V === 'belakang' || V === 'laga') ? -xi : xi;
    const r = region(V, x, y, L); cnt[r] = (cnt[r] || 0) + 1;
    if (r === 'kulit') { if (isSkin(L)) px.push(L); else px.push(lab(...render(hexl('#c68c66'), Eat(V, y) * 0.55))); continue; }
    px.push(lab(...render(hexl(pick(C[r])), Eat(V, y)))); }
  if (V !== 'samping' && V !== 'depan') {   // tongkat & cabang di luar siluet Rimba (atas bahu kiri) → piksel tambahan
    for (let y = 1.55; y < 1.84; y += 1 / sc(V)) for (let x = 0.15; x < 0.28; x += 1 / sc(V)) if (tongkat(x, y)) { const X = Math.round(xc(V) + ((V === 'belakang' || V === 'laga') ? -x : x) * sc(V)), Y = Math.round(V === 'laga' ? 648.7 - y * 180.45 : 646.2 - y * 291.4);
      if (!v.inM(X, Y) && (X + Y) % 3 === 0) { px.push(lab(...render(hexl(pick(C.tongkat)), Eat(V, y)))); cnt.tongkat_luar = (cnt.tongkat_luar || 0) + 1; } } }
  const P3 = km3(px); out.views[V] = { pal: P3, cnt };
  const d = cmp.map((n2) => [n2, pal(P3, PAL[n2][V].pal)]).sort((a, b) => a[1] - b[1]);
  rows.push(`${V.padEnd(8)} palet ${P3.map((p) => `L${p.c[0].toFixed(0)} a${p.c[1].toFixed(0)} b${p.c[2].toFixed(0)} w${p.w.toFixed(2)}`).join(' | ')}\n         ΔE: ${d.map(([a, b]) => `${a} ${b.toFixed(1)}`).join(' · ')}`);
  out.views[V].dE = Object.fromEntries(d.map(([a, b]) => [a, +b.toFixed(2)]));
}
if (cetak) console.log(`== ${NAMA} ${JSON.stringify(P)}\n` + rows.join('\n'));
return out; }
if (process.argv[1].endsWith('ranger.mjs')) { const o = sim(JSON.parse(process.argv[2] || '{}'), process.argv[3] || 'ranger');
  fs.mkdirSync('/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/sim/hasil', { recursive: true });
  fs.writeFileSync(`/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/sim/hasil/${o.nama}.json`, JSON.stringify(o)); }
