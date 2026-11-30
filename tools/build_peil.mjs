#!/usr/bin/env node
// Bake peil sintetis (tinggi tanah semu) untuk zona banjir (rancangan zona-banjir §2.2). Node ≥ 18, tanpa dependensi.
//
//   node tools/build_peil.mjs [web/data/alsut-map.json] [web/data/alsut-context.json] [web/data/alsut-peil.json]
//
// Peta game datar dan tidak punya data elevasi, jadi peil diturunkan dari jarak ke air terdekat:
//   dist  = jarak Euclid ke air (poligon air + saluran dengan setengah lebar ≥ 1,5 m) dari alsut-map.json DAN
//           alsut-context.json sampai 1.300 m di luar kotak batas; di dalam air = 0
//   derau = (vnoise(x/190, y/190)·0,65 + vnoise(x/71 + 9,3, y/71 − 4,1)·0,35)·2 − 1      (−1…1, gaya water.js)
//   E     = max(0, 5,0·(1 − exp(−dist/450)) + derau·0,75·min(1, dist/140))            (meter)
// Kisi 16 m menutupi kotak batas kawasan. Keluaran: { v, cell, x0, y0, nx, ny, max, sumber: 'sintetis', peta, q: 'u16cm',
// data: base64 Uint16 LE (E dalam cm, baris dari selatan) }. DEM nyata kelak cukup mengganti berkas ini (sumber: 'dem').
// Mencetak tabel persentil E (sel di dalam batas) dan bagian luas basah per muka air L.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MAP = process.argv[2] || path.join(here, '../web/data/alsut-map.json');
const CTX = process.argv[3] || path.join(here, '../web/data/alsut-context.json');
const OUT = process.argv[4] || path.join(here, '../web/data/alsut-peil.json');
const CELL = 16, PAD = 1300, HW_MIN = 1.5, M = 0.1;
const t0 = Date.now();

const h21 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const peilAt = (dist, x, y) => {
  const n = (vnoise(x / 190, y / 190) * 0.65 + vnoise(x / 71 + 9.3, y / 71 - 4.1) * 0.35) * 2 - 1;
  return Math.max(0, 5.0 * (1 - Math.exp(-dist / 450)) + n * 0.75 * Math.min(1, dist / 140));
};

const D = JSON.parse(fs.readFileSync(MAP, 'utf8'));
const C = fs.existsSync(CTX) ? JSON.parse(fs.readFileSync(CTX, 'utf8')) : null;
const ring = (flat) => { const p = new Float64Array(flat.length); for (let i = 0; i < flat.length; i++) p[i] = flat[i] * M; return p; };
const boundary = ring(D.boundary);
let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
for (let i = 0; i < boundary.length; i += 2) { bx0 = Math.min(bx0, boundary[i]); bx1 = Math.max(bx1, boundary[i]); by0 = Math.min(by0, boundary[i + 1]); by1 = Math.max(by1, boundary[i + 1]); }
const x0 = Math.floor(bx0 / CELL) * CELL, y0 = Math.floor(by0 / CELL) * CELL;
const nx = Math.ceil((bx1 - x0) / CELL) + 1, ny = Math.ceil((by1 - y0) / CELL) + 1;
const pip = (x, y, r) => { let ins = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[i], ay = r[i + 1], bx = r[j], by = r[j + 1]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) ins = !ins; } return ins; };
const bbOf = (r) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };
const near = (bb) => bb[2] >= x0 - PAD && bb[0] <= x0 + (nx - 1) * CELL + PAD && bb[3] >= y0 - PAD && bb[1] <= y0 + (ny - 1) * CELL + PAD;

// geometri air: poligon (isi = 0) dan segmen (tepi poligon + garis saluran dengan setengah lebar)
const polys = [], segs = []; // seg: ax, ay, bx, by, hw
const addPoly = (flat) => { const r = ring(flat), bb = bbOf(r); if (!near(bb)) return; polys.push({ r, bb }); for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) segs.push([r[j], r[j + 1], r[i], r[i + 1], 0]); };
const addWays = (W) => { if (!W) return; W.r.forEach((flat, k) => { const hw = (W.w[k] || 0) * M / 2; if (hw < HW_MIN) return; const r = ring(flat); if (!near(bbOf(r))) return; for (let i = 0; i + 3 < r.length; i += 2) segs.push([r[i], r[i + 1], r[i + 2], r[i + 3], hw]); }); };
for (const w of D.water || []) addPoly(w);
addWays(D.waterways);
if (C) { for (const w of C.water || []) addPoly(w); addWays(C.waterways); }

// jarak Euclid tepat ke segmen terdekat; ember 128 m supaya tidak O(simpul × segmen)
const B = 128, bkx0 = x0 - PAD, bky0 = y0 - PAD, bnx = Math.ceil(((nx - 1) * CELL + 2 * PAD) / B) + 1, bny = Math.ceil(((ny - 1) * CELL + 2 * PAD) / B) + 1;
const buckets = Array.from({ length: bnx * bny }, () => []);
segs.forEach((s, k) => {
  const pad = s[4];
  const i0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - pad - bkx0) / B)), i1 = Math.min(bnx - 1, Math.floor((Math.max(s[0], s[2]) + pad - bkx0) / B));
  const j0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - pad - bky0) / B)), j1 = Math.min(bny - 1, Math.floor((Math.max(s[1], s[3]) + pad - bky0) / B));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) buckets[j * bnx + i].push(k);
});
const segD = (px, py, s) => { const ex = s[2] - s[0], ey = s[3] - s[1], L = ex * ex + ey * ey, t = L > 0 ? Math.max(0, Math.min(1, ((px - s[0]) * ex + (py - s[1]) * ey) / L)) : 0; return Math.max(0, Math.hypot(px - s[0] - ex * t, py - s[1] - ey * t) - s[4]); };
function distAt(x, y) {
  for (const p of polys) if (x >= p.bb[0] && x <= p.bb[2] && y >= p.bb[1] && y <= p.bb[3] && pip(x, y, p.r)) return 0;
  const bi = Math.floor((x - bkx0) / B), bj = Math.floor((y - bky0) / B);
  let best = Infinity;
  for (let ring = 0; ring < Math.max(bnx, bny); ring++) {
    if (best < (ring - 1) * B) break; // ember di cincin ini lebih jauh dari yang sudah ditemukan
    for (let j = bj - ring; j <= bj + ring; j++) for (let i = bi - ring; i <= bi + ring; i++) {
      if (Math.max(Math.abs(i - bi), Math.abs(j - bj)) !== ring || i < 0 || j < 0 || i >= bnx || j >= bny) continue;
      for (const k of buckets[j * bnx + i]) { const d = segD(x, y, segs[k]); if (d < best) best = d; }
    }
  }
  return best;
}

const E = new Float32Array(nx * ny), q = new Uint16Array(nx * ny), dist = new Float32Array(nx * ny);
let max = 0;
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const x = x0 + i * CELL, y = y0 + j * CELL, k = j * nx + i;
  dist[k] = distAt(x, y);
  const cm = Math.round(peilAt(dist[k], x, y) * 100);
  q[k] = cm; E[k] = cm / 100; max = Math.max(max, E[k]);
}
const data = Buffer.from(q.buffer, q.byteOffset, q.byteLength).toString('base64');
const out = { v: 1, cell: CELL, x0, y0, nx, ny, max: +max.toFixed(2), sumber: 'sintetis', peta: D.meta.generated || '', q: 'u16cm', data };
const body = JSON.stringify(out);
fs.writeFileSync(OUT, body);

// ringkasan: sel di dalam batas
const inside = [];
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (pip(x0 + i * CELL, y0 + j * CELL, boundary)) inside.push(E[j * nx + i]);
const s = [...inside].sort((a, b) => a - b), P = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
console.log(`${path.relative(process.cwd(), OUT)}: ${nx} × ${ny} simpul, ${(body.length / 1024).toFixed(1)} KB, ${segs.length} segmen air, ${polys.length} poligon, ${((Date.now() - t0) / 1000).toFixed(1)} dtk`);
console.log(`E di ${inside.length} sel dalam batas: p5 ${P(0.05).toFixed(2)} · p10 ${P(0.1).toFixed(2)} · p25 ${P(0.25).toFixed(2)} · p50 ${P(0.5).toFixed(2)} · p75 ${P(0.75).toFixed(2)} · p90 ${P(0.9).toFixed(2)} · maks ${s[s.length - 1].toFixed(2)} m`);
for (const L of [0.6, 1.0, 1.4, 2.2, 3.0, 3.4, 4.2]) {
  const f = (t) => (100 * inside.filter((e) => L - e >= t).length / inside.length).toFixed(1);
  console.log(`L ${L.toFixed(1)}: basah > 0,15 m ${f(0.150001)} % · ≥ 0,5 m ${f(0.5)} % · ≥ 1,2 m ${f(1.2)} %`);
}
