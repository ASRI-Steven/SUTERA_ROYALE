// gerbang dini A — char_gebyok (arahan G2 §2): topeng sintetis = tata letak piksel Kabut (setelan panjang polos + bot pendek, tanpa
// tonjolan punggung) ∪ pauldron kiri dua lapis (depan/belakang/laga: x 0,15–0,255 y 1,30–1,50) ∪ mahkota kerawang di atas panel
// punggung (belakang/laga: y 1,47–1,66 menyempit ke atas; samping: condong ke belakang −z 0,12 → 0,20) ∪ panel punggung 2,5 cm di
// tampak samping; wilayah warna per tinggi dunia (ikat kepala linen, jamang & visor jati, pelat dada jati berlis gelap + potongan
// popor, panel punggung, pauldron, pelat lengan bawah & betis, stagen, linen, sarung tangan, bot). Model warna: ACES(albedo·E),
// E per pita 10 cm dari jas putih Merah Putih; kulit = piksel kulit apa adanya / #c68c66 × E × 0,55. Koreksi bias: validasi Maung
// (sama dengan Piring). Pembanding: 15 = 12 terkirim + Ranger + Layang + Piring (px $G3/beda-akhir-piring/px).
// Pakai: node sim-gebyok.mjs <palet.json> [rinci] [gambar]
import { view, lab, s2l, l2s, hexl, expo, km3, pal, render, VIEWS } from '../sim/lib.mjs';
import fs from 'node:fs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/beda-akhir-piring/px';
const BASE_LAYOUT = process.env.LAYOUT || `${PX}/kabut.json`;   // LAYOUT = px nyata Gebyok (bangun STAGE=mesh, tekstur dummy) → topeng apa adanya
const NYATA = !!process.env.LAYOUT;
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
const isSkin = (L) => L[1] > 6 && L[2] > 12 && L[0] > 30 && !(NYATA && L === LG);
let LG = null;
const sashD = (x, y) => { const ax = 0.115, ay = 1.52, bx = -0.17, by = 1.0, dx = bx - ax, dy = by - ay; return Math.abs((x - ax) * dy - (y - ay) * dx) / Math.hypot(dx, dy); };
let C;
// mahkota: lebar setengah menurut tinggi (lengkung gunungan kecil, menyempit ke atas)
const crownHw = (y) => (y < 1.47 || y > 1.66) ? -1 : 0.13 - 0.42 * (y - 1.47) - 0.9 * Math.max(0, y - 1.60) ** 1.0;
// pelat dada: tepi atas 1,445 (tengah turun ke 1,425), potongan popor x < −0,07 di atas 1,36; lis 1,5 cm di tepi
function dada(x, y) {
  const top = 1.445 - 0.02 * Math.max(0, 1 - Math.abs(x) / 0.06), cut = x < -0.07 && y > 1.36;
  if (y < 1.10 || y > top || Math.abs(x) > 0.15 || cut) return null;
  const e = Math.min(y - 1.10, top - y, 0.15 - Math.abs(x), x < -0.07 ? y >= 1.36 ? 0 : 1.36 - y + (x + 0.07 < 0 ? 0 : 1) : 9, x > -0.07 || y < 1.36 ? 9 : 0);
  const dk = Math.min(y - 1.10, top - y, 0.15 - Math.abs(x), (x < -0.055 && y > 1.345) ? Math.min(Math.abs(y - 1.36), Math.abs(x + 0.07)) : 9);
  if ([[-0.12, 1.13], [0.12, 1.13], [0.12, 1.42], [-0.035, 1.42], [-0.12, 1.33], [0.0, 1.13]].some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 0.008)) return 'kuningan';
  return dk < 0.015 ? 'lis' : 'jati';
}
function punggung(x, y) {   // panel punggung (belakang/laga, x lokal +kiri)
  if (y < 1.08 || y > 1.47 || Math.abs(x) > 0.14) return null;
  const dk = Math.min(y - 1.08, 1.47 - y, 0.14 - Math.abs(x));
  if ([[-0.11, 1.11], [0.11, 1.11], [-0.11, 1.44], [0.11, 1.44]].some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 0.008)) return 'kuningan';
  return dk < 0.015 ? 'lis' : 'jati';
}
const pauldL = (x, y) => (x > 0.15 && x < 0.255 && y > 1.30 && y < 1.50 && !(y > 1.47 && x < 0.17));
function regionGebyok(V, x, y, L, inBody) {
  const back = V === 'belakang' || V === 'laga', side = V === 'samping', front = V === 'depan', sk = L && isSkin(L);
  if (!inBody) return null;
  if (back && crownHw(y) > 0 && Math.abs(x) < crownHw(y)) return 'kerawang';
  if (y > 1.58) {
    if (front) {
      if (y >= 1.775) return 'ikat';
      if (y >= 1.745) return Math.abs(x) < 0.08 ? 'jamang' : 'ikat';
      if (y >= 1.655 && Math.abs(x) < 0.088) { const ax = Math.abs(x); if (ax > 0.012 && ax < 0.052 && y > 1.672 && y < 1.694) return 'mata'; return 'visor'; }
      if (y >= 1.655) return 'ikat';
      return 'kulit';
    }
    if (side) {   // x = arah belakang (−z)
      if (y >= 1.745) return 'ikat';
      if (x < -0.02 && y >= 1.655) return y > 1.718 ? 'jamang' : 'visor';
      if (x > 0.0 && y >= 1.64) return 'ikat';
      if (x > 0.0) return 'rambut';
      return 'kulit';
    }
    if (y >= 1.64) return (Math.abs(x - 0.01) < 0.03 && y < 1.68) ? 'ekor' : 'ikat';
    return 'rambut';
  }
  if (back && y > 1.52 && y < 1.64 && Math.abs(x - 0.01) < 0.025) return 'ekor';
  if (y > 1.47) {
    if (!side && pauldL(x, y)) return 'jati';
    return (front || side) && Math.abs(x) < 0.06 ? 'kulit' : (back && Math.abs(x) < 0.06 ? 'kulit' : 'linen');
  }
  if (y > 0.975) {
    if (front) {
      if (pauldL(x, y)) return 'jati';
      const armF = Math.abs(x) > 0.175;
      if (armF) { if (sk || y < 1.0) return 'sarung'; return (y > 1.0 && y < 1.20) ? 'jati' : 'linen'; }
      const d = dada(x, y); if (d) return d;
      if (y <= 1.10) return 'sabuk';
      return 'linen';
    }
    if (side) {
      if (sk || (NYATA && y < 0.99 && y > 0.80 && x > -0.06 && x < 0.08)) return 'sarung';
      if (y > 1.30 && Math.abs(x) < 0.07) return 'jati';                     // pauldron kiri di bahu
      if (y > 1.0 && y < 1.20 && Math.abs(x) < 0.045) return 'jati';         // pelat lengan bawah
      if (y <= 1.10) return 'sabuk';
      if (x < -0.05 && y < 1.44) return 'jati';                               // tepi pelat dada
      if (x > 0.06 && y < 1.47 && y > 1.08) return 'jati';                    // tepi panel punggung
      return 'linen';
    }
    if (pauldL(x, y)) return 'jati';
    if (x < -0.15 && x > -0.23 && y > 1.38 && y < 1.48) return 'jati';       // pauldron kanan kecil (di belakang garis bahu)
    const armB = Math.abs(x) > 0.175;
    if (armB) { if (sk || y < 1.0) return 'sarung'; return (y > 1.0 && y < 1.20) ? 'jati' : 'linen'; }
    const p = punggung(x, y); if (p) return p;
    if (y <= 1.10) return 'sabuk';
    return 'linen';
  }
  if ((Math.abs(x) > 0.175 && !side && y > 0.78) || (sk && y > 0.78)) return 'sarung';
  if (y >= 0.45) return (y > 0.86 && y < 0.975 && Math.abs(x) < 0.03 && front) ? 'sabuk' : 'celana';   // ujung stagen
  if (y >= 0.26) return front ? 'jati' : side ? (x < 0.0 ? 'jati' : 'celana') : ((Math.abs(Math.abs(x) - 0.095) > 0.03) ? 'jati' : 'celana');
  if (y >= 0.13) return 'celana';
  return 'sepatu';
}
function regionMaung(V, x, y, L, inBody) {   // validasi: Maung dari warnanya sendiri (sama dengan sim-piring)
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
function sim(P, NAMA, regionFn, cols, layout, gambar) {
  C = Object.assign({}, cols, P); seed = 12345;
  const out = { nama: NAMA, views: {} };
  for (const V of VIEWS) {
    const v = view(layout, V), W = v.W, H = v.H, [x0, y0, x1, y1] = v.kotak; const px = []; const cnt = {};
    const M = new Uint8Array(W * H); const IMG = gambar ? Buffer.alloc(W * H * 3, 255) : null;
    const col = (r, y, L) => { if (r === 'kulit' || C[r] == null) { if (L && isSkin(L)) return null; return render(hexl('#c68c66'), Eat(V, y) * 0.55); }
      if (r === 'mata') return render(hexl('#c68c66'), Eat(V, y) * 0.30); return render(hexl(pick(C[r])), Eat(V, y)); };
    const emit = (X, Y, y, r, L, rgb) => { if (!r) return; M[Y * W + X] = 1; const c = col(r, y, L) || rgb; if (IMG) { const q = (Y * W + X) * 3; IMG[q] = c[0]; IMG[q + 1] = c[1]; IMG[q + 2] = c[2]; }
      if ((X + Y) % 3) return; cnt[r] = (cnt[r] || 0) + 1; px.push(L && (r === 'kulit') && isSkin(L) ? L : lab(...c)); };
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { if (!v.inM(X, Y)) continue; const c = v.rgb(X, Y); if (!c) continue;
      const L = lab(...c), y = yOf(V, Y), xi = (X - xc0(V)) / sc(V), x = (V === 'belakang' || V === 'laga') ? -xi : xi; emit(X, Y, y, regionFn(V, x, y, L, true), L, c); }
    if (regionFn === regionGebyok && !NYATA) {   // di luar siluet Kabut
      const add = (X, Y, r) => { if (X < 0 || X >= W || Y < 0 || Y >= H || v.inM(X, Y) || M[Y * W + X]) return; emit(X, Y, yOf(V, Y), r, null, null); };
      const s1 = 1 / sc(V);
      if (V === 'samping') {
        // tepi belakang siluet per baris → panel 2,5 cm di belakang punggung (y 1,08–1,47) + mahkota condong ke belakang (y 1,47–1,66)
        for (let y = 1.08; y <= 1.47; y += s1) { const Y = toY(V, y); let xb = -1; for (let X = x1; X >= x0; X--) if (v.inM(X, Y)) { xb = X; break; } if (xb < 0) continue;
          for (let d = 1; d <= Math.round(0.025 * sc(V)); d++) add(xb + d, Y, d > Math.round(0.017 * sc(V)) ? 'lis' : 'jati'); }
        const Yb = toY(V, 1.47); let xb0 = -1; for (let X = x1; X >= x0; X--) if (v.inM(X, Yb)) { xb0 = X; break; }
        for (let y = 1.47; y <= 1.66; y += s1) { const f = (y - 1.47) / 0.19, zc = xb0 + Math.round((0.012 + 0.075 * f) * sc(V)), hw = Math.round(0.009 * sc(V));
          for (let d = -hw; d <= hw; d++) add(zc + d, toY(V, y), 'kerawang'); }
      } else {
        for (let y = 1.30; y <= 1.50; y += s1) for (let x = 0.15; x <= 0.255; x += s1) if (pauldL(x, y)) add(toX(V, x), toY(V, y), 'jati');
        if (V !== 'depan') for (let y = 1.47; y <= 1.66; y += s1) { const hw = crownHw(y); for (let x = -hw; x <= hw; x += s1) add(toX(V, x), toY(V, y), 'kerawang'); }
      }
    }
    if (IMG) fs.writeFileSync(`${gambar}-${V}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), IMG]));
    const P3 = km3(px); out.views[V] = { pal: P3, cnt, iou: {} };
    for (const n2 of cmp) { const b = MASK[n2][V]; let I = 0, U = 0; for (let p = 0; p < W * H; p++) { const a = M[p], c = bit(b, p); if (a & c) I++; if (a | c) U++; } out.views[V].iou[n2] = +(1 - I / U).toFixed(3); }
    out.views[V].dE = Object.fromEntries(cmp.map((n2) => [n2, +pal(P3, PJ[n2][V].pal).toFixed(2)]));
  }
  return out;
}
const vm = sim({}, 'v-maung', regionMaung, PALM, `${PX}/maung.json`); const corr = {};
for (const V of VIEWS) { corr[V] = {}; for (const c of cmp) corr[V][c] = c === 'maung' ? 0 : pal(PJ.maung[V].pal, PJ[c][V].pal) - vm.views[V].dE[c];
  corr[V].maung = cmp.filter((c) => c !== 'maung').reduce((t, c) => t + corr[V][c], 0) / (cmp.length - 1); }
const JATI = [['#553017', 0.55], ['#8e4f26', 0.28], ['#d2a25c', 0.10], ['#1c0f07', 0.07]];
const BASE = { linen: '#d9cfb8', celana: '#d9cfb8', jati: JATI, visor: [['#553017', 0.45], ['#8e4f26', 0.25], ['#d2a25c', 0.08], ['#1c0f07', 0.22]], jamang: JATI,
  kerawang: [['#8e4f26', 0.45], ['#553017', 0.25], ['#1c0f07', 0.30]], lis: '#3d2311', kuningan: '#b8902f', sabuk: [['#5a3618', 0.8], ['#b8902f', 0.05], ['#3d2311', 0.15]],
  ikat: '#d9cfb8', ekor: '#d9cfb8', sarung: '#4a2f18', sepatu: '#2b1d12', rambut: '#3d2e23' };
const G = JSON.parse(fs.readFileSync(process.argv[2])); const rinci = process.argv.includes('rinci'); const gb = process.argv.includes('gambar');
console.log('validasi Maung (model vs terukur, palet sendiri): ' + VIEWS.map((V) => `${V} ${pal(vm.views[V].pal, PJ.maung[V].pal).toFixed(1)}`).join(' · '));
console.log('koreksi bias (terukur − model, validasi Maung):'); for (const V of VIEWS) console.log('  ' + V.padEnd(9) + Object.entries(corr[V]).map(([c, x]) => `${c} ${x.toFixed(1)}`).join(' · '));
for (const [nama, P] of Object.entries(G)) {
  const P2 = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, (typeof v === 'string' && v.startsWith('=')) ? BASE[v.slice(1)] : v]));
  const o = sim(P2, nama, regionGebyok, BASE, BASE_LAYOUT, gb ? `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/gebyok/dini/${nama}` : null);
  let mn = 1e9, at = '', rows = [], mnAll = 1e9, atAll = '';
  for (const V of VIEWS) { const per = cmp.map((c) => [c, o.views[V].iou[c], o.views[V].dE[c] + corr[V][c]]).sort((a, b) => a[2] - b[2]);
    for (const [c, s, e] of per) { if (s < 0.125 && e < mn) { mn = e; at = `${c} ${V} (1−IoU ${s})`; } if (e < mnAll) { mnAll = e; atAll = `${c} ${V} (1−IoU ${s})`; } }
    rows.push(`   ${V.padEnd(8)} palet ${o.views[V].pal.map((p) => `L${p.c[0].toFixed(0)} a${p.c[1].toFixed(0)} b${p.c[2].toFixed(0)} w${p.w.toFixed(2)}`).join(' | ')}\n            ${per.map(([c, s, e]) => `${c} ${s.toFixed(3)}/${e.toFixed(1)}${s < 0.125 ? '*' : ''}`).join(' · ')}`); }
  console.log(`${nama.padEnd(16)} min ΔE terkoreksi (pasangan 1−IoU < 0,125): ${mn < 1e9 ? mn.toFixed(1) + ' — ' + at : 'tidak ada pasangan < 0,125'} · min semua pasangan ${mnAll.toFixed(1)} — ${atAll}`);
  { const DM = { depan: 1.11, samping: 1.41, belakang: 1.11, laga: 1.02 }; let worst = 9, wat = '', gagal = [];
    for (const V of VIEWS) for (const c of cmp) { const s1 = o.views[V].iou[c], e = o.views[V].dE[c] + corr[V][c], D = s1 / 0.18 + e / 22, m = Math.min(D - DM[V], s1 < 0.12 ? (e - 11.8) / 22 : 9);
      if (m < worst) { worst = m; wat = `${c} ${V} (1−IoU ${s1}, ΔE ${e.toFixed(1)}, D ${D.toFixed(2)})`; } if (m < 0.2) gagal.push(`${c} ${V} ${m.toFixed(2)}`); }
    console.log(`${''.padEnd(16)} aturan nyata (D ≥ D min; 1−IoU < 0,12 → ΔE ≥ 11,8): sisa terkecil ${worst.toFixed(2)} (≈ ΔE ${(worst * 22).toFixed(1)}) — ${wat} · sisa < 0,20: ${gagal.join(', ') || 'tidak ada'}`); }
  if (rinci) console.log(rows.join('\n'));
}
