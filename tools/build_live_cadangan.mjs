#!/usr/bin/env node
// Bake cadangan luring "Alam Sutera live" untuk game (rancangan zona-banjir §3.6). Node ≥ 18, tanpa dependensi.
//
//   node tools/build_live_cadangan.mjs [web/data/alsut-map.json] [web/data/alsut-live-cadangan.json]
//
// 24 kejadian FIKTIF di titik tengah ruas jalan, tersebar (pemilihan titik terjauh berbenih, jarak min ≥ 200 m), di dalam
// batas kawasan, bukan di/dekat air; kategori merata (8 × 3); cuaca intensitas 2. Tidak ada data nyata di berkas keluaran:
// bentuknya sama dengan GET /api/game/live (bff/internal/gamelive) dengan sumber "cadangan".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const IN = process.argv[2] || path.join(here, '../web/data/alsut-map.json');
const OUT = process.argv[3] || path.join(here, '../web/data/alsut-live-cadangan.json');
const N = 24, MIN_GAP = 200, WATER_PAD = 15, SEED = 20261130;
const KAT = ['air', 'lampu', 'listrik', 'jalan', 'sampah', 'pohon', 'keamanan', 'lain'];
const TAHAP = ['BARU', 'RESPON', 'WO'];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = rng(SEED);

const D = JSON.parse(fs.readFileSync(IN, 'utf8'));
const M = D.meta.unit === 'dm' ? 0.1 : 1;
const ring = (flat) => { const p = []; for (let i = 0; i + 1 < flat.length; i += 2) p.push([flat[i] * M, flat[i + 1] * M]); return p; };
const pip = (x, y, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0; return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
const lineD = (x, y, r, closed) => { let d = Infinity; for (let i = 0; i + 1 < r.length; i++) d = Math.min(d, segD(x, y, r[i], r[i + 1])); if (closed && r.length > 2) d = Math.min(d, segD(x, y, r[r.length - 1], r[0])); return d; };

const boundary = ring(D.boundary);
const water = (D.water || []).map(ring);
const ways = (D.waterways?.r || []).map((r, i) => ({ r: ring(r), hw: (D.waterways.w[i] || 0) * M / 2 }));
const wet = (x, y) => water.some((w) => pip(x, y, w) || lineD(x, y, w, true) < WATER_PAD) || ways.some((w) => lineD(x, y, w.r, false) < w.hw + WATER_PAD);

// titik tengah (menurut panjang) tiap ruas jalan
const cands = [];
for (const flat of D.roads.r) {
  const r = ring(flat); let len = 0; for (let i = 0; i + 1 < r.length; i++) len += Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
  if (len < 30) continue;
  let half = len / 2;
  for (let i = 0; i + 1 < r.length; i++) {
    const s = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    if (half <= s) { const t = s ? half / s : 0; const x = r[i][0] + (r[i + 1][0] - r[i][0]) * t, y = r[i][1] + (r[i + 1][1] - r[i][1]) * t; if (pip(x, y, boundary) && lineD(x, y, boundary, true) > 40 && !wet(x, y)) cands.push([x, y]); break; }
    half -= s;
  }
}
if (cands.length < N) throw new Error('calon titik terlalu sedikit: ' + cands.length);

// titik terjauh berbenih: titik pertama acak, lalu tiap kali calon dengan jarak minimum terbesar ke titik terpilih
const pick = [cands[Math.floor(rnd() * cands.length)]];
const md = cands.map((c) => Math.hypot(c[0] - pick[0][0], c[1] - pick[0][1]));
while (pick.length < N) {
  let bi = -1, bd = -1;
  for (let i = 0; i < cands.length; i++) if (md[i] > bd) { bd = md[i]; bi = i; }
  if (bd < MIN_GAP) throw new Error('tidak cukup titik berjarak ≥ ' + MIN_GAP + ' m');
  const c = cands[bi]; pick.push(c);
  for (let i = 0; i < cands.length; i++) md[i] = Math.min(md[i], Math.hypot(cands[i][0] - c[0], cands[i][1] - c[1]));
}

// kategori merata, diacak berbenih
const kats = []; for (let i = 0; i < N; i++) kats.push(KAT[i % KAT.length]);
for (let i = kats.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kats[i], kats[j]] = [kats[j], kats[i]]; }

const [lat0, lon0] = D.meta.center, kx = D.meta.kx, ky = D.meta.ky;
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const hex8 = () => { let s = ''; for (let i = 0; i < 8; i++) s += Math.floor(rnd() * 16).toString(16); return s; };
const items = pick.map(([x, y], i) => ({
  k: hex8(), kat: kats[i], lat: r6(lat0 + y / ky), lng: r6(lon0 + x / kx),
  tahap: TAHAP[Math.floor(rnd() * 3)], umur: Math.floor(rnd() * 4), telat: rnd() < 0.3,
}));

const out = {
  v: 1, at: '', catatan: 'Cadangan luring FIKTIF (tools/build_live_cadangan.mjs); bukan data nyata.', peta: D.meta.generated || '',
  cuaca: { sumber: 'cadangan', intensitas: 2, desc: 'Hujan Sedang', tp: 0, berlaku: '', diambil: '', stale: false },
  kejadian: { sumber: 'cadangan', total: N, items },
};
// satu kejadian per baris: kecil dan mudah dibaca di diff
const body = JSON.stringify({ ...out, kejadian: { ...out.kejadian, items: '§' } }).replace('"§"', '[\n' + items.map((e) => '  ' + JSON.stringify(e)).join(',\n') + '\n]') + '\n';
fs.writeFileSync(OUT, body);
let gap = Infinity; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) gap = Math.min(gap, Math.hypot(pick[i][0] - pick[j][0], pick[i][1] - pick[j][1]));
console.log(`${path.relative(process.cwd(), OUT)}: ${N} kejadian, ${body.length} B, calon ${cands.length}, jarak min ${gap.toFixed(0)} m`);
