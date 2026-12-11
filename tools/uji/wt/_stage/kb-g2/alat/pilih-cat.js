// pilih-cat.js (G2 Penari Piring, alat uji luring; turunan bagian-cat.js): cat ulang texel beberapa bagian di atlas termuat, HANYA texel
// yang rona-nya dekat warna lama (kromatisitas linear r/(r+g+b), g/(r+g+b) berjarak < ambang) → baru = warna_baru × (terang texel / terang
// warna_lama). Untuk kain dua nada (songket: marun diganti, emas tetap). ARGS: <bagian,bagian…> <hex lama> <hex baru> [ambang 0,10]
const [parts, lama, baru, amb = '0.10'] = ARGS;
const P = window.__KP, ch = P && P.ch; if (!ch) return 'panggil kb-pose.js dulu';
const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), map = body.material.map;
const W = map.image.width, H = map.image.height, c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(map.image, 0, 0);
const id = x.getImageData(0, 0, W, H), D = id.data;
const CJ = await fetch(`/game/assets/costumes/${ch.costume.id}/costume.json`).then((r) => r.json());
const det = CJ.variants[ch.variant].detail, keys = Object.keys(det), g = body.geometry, NT = g.index.count / 3, idx = g.index.array, uv = g.attributes.uv;
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const s2l = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), l2s = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const hx = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255)), lum = (q) => 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2];
const kr = (q) => { const s = q[0] + q[1] + q[2] + 1e-6; return [q[0] / s, q[1] / s]; };
const O = hx(lama), N = hx(baru), KO = kr(O), A = +amb, seen = new Uint8Array(W * H); const res = {};
for (const part of parts.split(',')) {
  if (!(part in det)) { res[part] = 'tidak ada'; continue; }
  let n = 0, m = 0;
  for (let t = start[part]; t < start[part] + det[part]; t++) {
    const U = [0, 1, 2].map((cc) => { const i = idx[t * 3 + cc]; return [uv.getX(i) * W, uv.getY(i) * H]; });
    const d = (U[1][1] - U[2][1]) * (U[0][0] - U[2][0]) + (U[2][0] - U[1][0]) * (U[0][1] - U[2][1]); if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[0]))) - 1), x1 = Math.min(W - 1, Math.ceil(Math.max(...U.map((u) => u[0]))) + 1), y0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[1]))) - 1), y1 = Math.min(H - 1, Math.ceil(Math.max(...U.map((u) => u[1]))) + 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const p = yy * W + xx; if (seen[p]) continue;
      const px = xx + 0.5, py = yy + 0.5, a = ((U[1][1] - U[2][1]) * (px - U[2][0]) + (U[2][0] - U[1][0]) * (py - U[2][1])) / d, b = ((U[2][1] - U[0][1]) * (px - U[2][0]) + (U[0][0] - U[2][0]) * (py - U[2][1])) / d;
      if (a < -0.08 || b < -0.08 || 1 - a - b < -0.08) continue; seen[p] = 1; const q = p * 4; m++;
      const tl = [s2l(D[q] / 255), s2l(D[q + 1] / 255), s2l(D[q + 2] / 255)], k = kr(tl);
      if (Math.hypot(k[0] - KO[0], k[1] - KO[1]) > A) continue;
      const s = Math.min(1.8, Math.max(0.2, lum(tl) / lum(O)));
      for (let i = 0; i < 3; i++) D[q + i] = Math.round(255 * l2s(Math.min(1, N[i] * s))); n++; }
  }
  res[part] = [n, m];
}
x.putImageData(id, 0, 0); map.image = c; map.needsUpdate = true; return res;
