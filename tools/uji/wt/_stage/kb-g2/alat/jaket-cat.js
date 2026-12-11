// jaket-cat.js (G2 Pelayang, alat uji luring): ganti warna kuk jaket (texel kuning bagian male_casualsuit02) di atlas termuat → ARGS[0] hex
const [baru = '#1d2f63'] = ARGS;
const P = window.__KP, ch = P && P.ch; if (!ch) return 'panggil kb-pose.js dulu';
const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), map = body.material.map;
const W = map.image.width, H = map.image.height, c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(map.image, 0, 0);
const id = x.getImageData(0, 0, W, H), D = id.data;
const CJ = await fetch(`/game/assets/costumes/${ch.costume.id}/costume.json`).then((r) => r.json());
const det = CJ.variants[ch.variant].detail, keys = Object.keys(det), g = body.geometry, NT = g.index.count / 3, idx = g.index.array, uv = g.attributes.uv;
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const s2l = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), l2s = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const hx = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255)), lum = (q) => 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2];
const Y = hx('#ffc83a'), N = hx(baru), seen = new Uint8Array(W * H); let n = 0;
const k = 'male_casualsuit02';
for (let t = start[k]; t < start[k] + det[k]; t++) {
  const U = [0, 1, 2].map((cc) => { const i = idx[t * 3 + cc]; return [uv.getX(i) * W, uv.getY(i) * H]; });
  const x0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[0]))) - 2), x1 = Math.min(W - 1, Math.ceil(Math.max(...U.map((u) => u[0]))) + 2), y0 = Math.max(0, Math.floor(Math.min(...U.map((u) => u[1]))) - 2), y1 = Math.min(H - 1, Math.ceil(Math.max(...U.map((u) => u[1]))) + 2);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const p = yy * W + xx; if (seen[p]) continue; seen[p] = 1; const q = p * 4;
    const r = D[q] / 255, gg = D[q + 1] / 255, b = D[q + 2] / 255; if (!(r > 0.55 && gg > 0.35 && b < 0.45 && r - b > 0.35 && gg - b > 0.2)) continue;
    const tl = [s2l(r), s2l(gg), s2l(b)], s = Math.min(1.6, Math.max(0.3, lum(tl) / lum(Y)));
    for (let i = 0; i < 3; i++) D[q + i] = Math.round(255 * l2s(Math.min(1, N[i] * s))); n++; }
}
x.putImageData(id, 0, 0); map.image = c; map.needsUpdate = true; return { texel: n };
