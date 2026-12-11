// cat-polos.js (G2 Penari Piring, alat uji luring): untuk GLB bangun STAGE=mesh (UV baru, atlas lama tidak cocok) — cat SELURUH atlas
// termuat per bagian (segitiga detail costume.json, rasterisasi UV GLB itu sendiri) dengan warna datar perkiraan; bagian berkunci 'songket'
// dicat kisi belah ketupat emas di atas marun (ruang texel). Nilai atlas = albedo linear × 0,5 (catatan costume.json). Hanya untuk melihat
// siluet & blok warna potongan kepala/punggung (bukan untuk angka). ARGS: '<json {bagian: hex | "songket"}>' (bagian lain: abu #808080)
const [cfgS = '{}'] = ARGS;
const P = window.__KP, ch = P && P.ch; if (!ch) return 'panggil kb-pose.js dulu';
const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), map = body.material.map;
const W = map.image.width, H = map.image.height, c = new OffscreenCanvas(W, H), x = c.getContext('2d');
const id = x.createImageData(W, H), D = id.data;
const CJ = await fetch(`/game/assets/costumes/${ch.costume.id}/costume.json?t=${Date.now()}`).then((r) => r.json());
const det = CJ.variants[ch.variant].detail, keys = Object.keys(det), g = body.geometry, NT = g.index.count / 3, idx = g.index.array, uv = g.attributes.uv;
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const s2l = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), l2s = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const hx = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
const enc = (lin) => lin.map((v) => Math.round(255 * l2s(Math.min(1, v * 0.5))));
const cfg = JSON.parse(cfgS), MAR = enc(hx('#8a1f2e')), GOLD = enc(hx('#d6a446'));
for (let p = 0; p < W * H; p++) { D[p * 4] = D[p * 4 + 1] = D[p * 4 + 2] = 55; D[p * 4 + 3] = 255; }
const res = {};
for (const part of keys) {
  const col = cfg[part] || '#808080', sk = col === 'songket', C = sk ? null : enc(hx(col)); let n = 0;
  for (let t = start[part]; t < start[part] + det[part]; t++) {
    const U = [0, 1, 2].map((cc) => { const i = idx[t * 3 + cc]; return [uv.getX(i) * W, uv.getY(i) * H]; });
    const d = (U[1][1] - U[2][1]) * (U[0][0] - U[2][0]) + (U[2][0] - U[1][0]) * (U[0][1] - U[2][1]); if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[0]))) - 1), x1 = Math.min(W - 1, Math.ceil(Math.max(...U.map((u) => u[0]))) + 1), y0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[1]))) - 1), y1 = Math.min(H - 1, Math.ceil(Math.max(...U.map((u) => u[1]))) + 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const px = xx + 0.5, py = yy + 0.5, a = ((U[1][1] - U[2][1]) * (px - U[2][0]) + (U[2][0] - U[1][0]) * (py - U[2][1])) / d, b = ((U[2][1] - U[0][1]) * (px - U[2][0]) + (U[0][0] - U[2][0]) * (py - U[2][1])) / d;
      if (a < -0.08 || b < -0.08 || 1 - a - b < -0.08) continue; const q = (yy * W + xx) * 4;
      let cc = C; if (sk) { const u = (xx + yy) % 18, v = ((xx - yy) % 18 + 18) % 18; cc = u < 4 || v < 4 || (u > 7 && u < 11 && v > 7 && v < 11) ? GOLD : MAR; }
      D[q] = cc[0]; D[q + 1] = cc[1]; D[q + 2] = cc[2]; n++; }
  }
  res[part] = n;
}
x.putImageData(id, 0, 0); map.image = c; map.needsUpdate = true;
return res;
