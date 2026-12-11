// layang-cat.js (G2 Pelayang, alat uji luring — bukan kode permainan): cat ulang texel layangan di atlas yang sedang dimuat
// (q = (x, y − ym) dari posisi diam, seperti costume_tex.layang) untuk mencoba palet/garis/sisi dalam TANPA build. ARGS: '<json>' | 'pulih'
// json: { warna:[4 hex], jahit, tepi, garis:[[c,m]×3], hw, yt, yb, pu, pl, jahit_w, tepi_w, dalam:{desat,krem,gelap} } (kunci kosong = bawaan)
// revisi: ym (tinggi terlebar, bawaan 1,58) dan base (kunci yang sama untuk atlas termuat bila bukan bawaan G2)
const [cfgS = '{}'] = ARGS;
const P = window.__KP, ch = P && P.ch; if (!ch) return 'panggil kb-pose.js dulu';
const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), map = body.material.map;
if (!window.__LYIMG) window.__LYIMG = map.image;
if (cfgS === 'pulih') { map.image = window.__LYIMG; map.needsUpdate = true; return 'pulih'; }
const DEF = { warna: ['#e8372c', '#ffd23a', '#1f5fd0', '#f4f1e8'], jahit: '#fff8e8', tepi: '#f2ead2', garis: [[0.08, 0.70], [-0.08, 0.05], [-0.25, -0.55]], hw: 0.30, yt: 0.30, yb: -0.48, pu: 1.05, pl: 1.2, jahit_w: 0.009, tepi_w: 0.014, dalam: { desat: 0.35, krem: 0.2, gelap: 1.0 } };
const RAW = JSON.parse(cfgS), YM = RAW.ym ?? 1.58; if (RAW.base) { Object.assign(DEF, RAW.base); DEF.dalam = { desat: 0.35, krem: 0.2, gelap: 1.0, ...(RAW.base.dalam || {}) }; }
const cfg = { ...DEF, ...RAW }; cfg.dalam = { ...DEF.dalam, ...(RAW.dalam || {}) };
const W = window.__LYIMG.width, H = window.__LYIMG.height;
if (!window.__LYO) { const c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(window.__LYIMG, 0, 0); window.__LYO = x.getImageData(0, 0, W, H); }
const O = window.__LYO.data;
if (!window.__LYQ) { // texel → q (rasterisasi segitiga layangan & layangan_dalam di ruang UV)
  const CJ = await fetch(`/game/assets/costumes/${ch.costume.id}/costume.json`).then((r) => r.json());
  const det = CJ.variants[ch.variant].detail, keys = Object.keys(det), g = body.geometry, NT = g.index.count / 3, idx = g.index.array, pa = g.attributes.position, uv = g.attributes.uv;
  const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
  const T = new Int32Array(W * H).fill(-1), QX = new Float32Array(W * H), QY = new Float32Array(W * H), IN = new Uint8Array(W * H);
  for (const [k, inner] of [['layangan', 0], ['layangan_dalam', 1]]) for (let t = start[k]; t < start[k] + det[k]; t++) {
    const v = [0, 1, 2].map((c) => idx[t * 3 + c]), U = v.map((i) => [uv.getX(i) * W, uv.getY(i) * H]), Q = v.map((i) => [pa.getX(i), pa.getY(i) - YM]);
    const x0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[0])))), x1 = Math.min(W - 1, Math.ceil(Math.max(...U.map((u) => u[0])))), y0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...U.map((u) => u[1]))));
    const d = (U[1][1] - U[2][1]) * (U[0][0] - U[2][0]) + (U[2][0] - U[1][0]) * (U[0][1] - U[2][1]); if (Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, a = ((U[1][1] - U[2][1]) * (px - U[2][0]) + (U[2][0] - U[1][0]) * (py - U[2][1])) / d, b = ((U[2][1] - U[0][1]) * (px - U[2][0]) + (U[0][0] - U[2][0]) * (py - U[2][1])) / d, c = 1 - a - b;
      if (a < -0.02 || b < -0.02 || c < -0.02) continue; const p = y * W + x; T[p] = 1; IN[p] = inner;
      QX[p] = a * Q[0][0] + b * Q[1][0] + c * Q[2][0]; QY[p] = a * Q[0][1] + b * Q[1][1] + c * Q[2][1]; }
  }
  const L = []; for (let p = 0; p < W * H; p++) if (T[p] > 0) L.push(p);
  window.__LYQ = { L: Int32Array.from(L), QX, QY, IN };
}
const { L, QX, QY, IN } = window.__LYQ;
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), l2s = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const hx = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], KR = hx('#efe6cf');
const bal = (c, dl) => { const g = (c[0] + c[1] + c[2]) / 3; return c.map((v, i) => (v + (g - v) * dl.desat + (KR[i] - (v + (g - v) * dl.desat)) * dl.krem) * dl.gelap); };
function ref(qx, qy, C) { // warna acuan texel (panel / jahitan / tepi), aturan keras tanpa penghalus
  const up = qy >= 0, f = up ? Math.min(1, Math.max(0, (C.yt - qy) / C.yt)) : Math.min(1, Math.max(0, (qy - C.yb) / -C.yb));
  const hwy = up ? C.hw * f ** C.pu : C.hw * f ** C.pl, dh = up ? (C.hw * C.pu * Math.max(f, 1e-3) ** (C.pu - 1)) / C.yt : (C.hw * C.pl * Math.max(f, 1e-3) ** (C.pl - 1)) / -C.yb;
  const de = (hwy - Math.abs(qx)) / Math.sqrt(1 + dh * dh); if (de < C.tepi_w) return C.tepi;
  let b = 0, dg = 9; for (const [c, m] of C.garis) { if (qy < c + m * qx) b++; dg = Math.min(dg, Math.abs(qy - c - m * qx) / Math.sqrt(1 + m * m)); }
  if (dg < C.jahit_w / 2) return C.jahit; return C.warna[Math.min(b, C.warna.length - 1)];
}
const c = new OffscreenCanvas(W, H), x = c.getContext('2d'), id = new ImageData(new Uint8ClampedArray(O), W, H), D = id.data;
let diff = 0;
for (const p of L) {
  const q = p * 4, t = [s2l(O[q] / 255), s2l(O[q + 1] / 255), s2l(O[q + 2] / 255)];
  let ro = hx(ref(QX[p], QY[p], DEF)), rn = hx(ref(QX[p], QY[p], cfg));
  if (IN[p]) { ro = bal(ro, DEF.dalam); rn = bal(rn, cfg.dalam); }
  const s = Math.min(1.6, Math.max(0.3, lum(t) / Math.max(lum(ro), 1e-4)));
  for (let i = 0; i < 3; i++) { const v = Math.round(255 * l2s(Math.min(1, rn[i] * s))); diff += Math.abs(v - O[q + i]); D[q + i] = v; }
}
x.putImageData(id, 0, 0); map.image = c; map.needsUpdate = true;
return { texel: L.length, dalam: L.filter((p) => IN[p]).length, rataBeda: +(diff / (3 * L.length)).toFixed(2) };
