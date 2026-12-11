// Audit tata letak kawasan (alat uji lokal, bukan bagian repo): node audit-tataletak.mjs <web> [trees.js] [ex]
// <web> = folder web/ worktree. [trees.js] (opsional) = cleanTrees pengganti (mis. salinan versi lama untuk angka "sebelum").
// [ex] = 1 → cetak contoh koordinat. Mereproduksi angka bagian 1 rancangan .wt/_plans/tataletak.md (A1–A5) + statistik cleanTrees.
// Pintu = pintu asli planHomes (interiors.js); pohon = D.trees sesudah cleanTrees (daftar yang sama untuk render & collider).
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === "three" ? { url: "data:text/javascript,export const Color = class {};", shortCircuit: true } : n(s, c); }`));
const [web, treesP, exArg] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(web + '/data/alsut-map.json', 'utf8'));
const M = 0.1, B = D.buildings;
for (let i = 0; i < B.k.length; i++) if (B.k[i] === 5 && B.h[i] * M >= 12) B.k[i] = 2; // = buildWorld
const I = await import(web + '/map/interiors.js');
if (I.fitHouseHeights) I.fitHouseHeights(D);
const { cleanTrees } = await import(treesP ? 'file://' + treesP : web + '/map/trees.js');
const t0 = performance.now();
const stats = cleanTrees(D);
const cleanMs = Math.round(performance.now() - t0);
const homes = I.planHomes(D);
const out = { cleanTrees: { ms: cleanMs, ...stats } };
const SHOW = exArg === '1';

// ---------- indeks pohon & semak (sel 4 m)
const st = D.meta.treeStride || 4, T = D.trees, trees = [];
for (let i = 0; i + 1 < T.length; i += st) { const sp = T[i + 3] || 0; trees.push({ x: T[i] * M, y: T[i + 1] * M, k: T[i + 2], sp, r: sp === 1 ? 0.26 : sp === 2 ? 0.16 : 0.3 }); }
const S = D.shrubs || [], shrubs = [];
for (let i = 0; i + 2 < S.length; i += 3) shrubs.push({ x: S[i], y: S[i + 1], r: 0.4 });
const grid = (L, C = 4) => { const G = new Map(); L.forEach((p, k) => { const kk = Math.floor(p.x / C) * 100003 + Math.floor(p.y / C); (G.get(kk) || G.set(kk, []).get(kk)).push(k); }); return (x, y, r, f) => { for (let cx = Math.floor((x - r) / C); cx <= Math.floor((x + r) / C); cx++) for (let cy = Math.floor((y - r) / C); cy <= Math.floor((y + r) / C); cy++) for (const k of G.get(cx * 100003 + cy) || []) f(k, L[k]); }; };
const nearT = grid(trees), nearS = grid(shrubs);
out.jumlah = { pohon: trees.length, semak: shrubs.length };

// ---------- jalan (ruas per sel 30 m)
const SERV = new Set(['service', 'pedestrian']), MAINR = new Set(['motorway', 'motorway_link', 'trunk', 'primary', 'secondary', 'tertiary']);
const SIDEWALK = { trunk: 2.4, primary: 2.6, secondary: 2.4, tertiary: 2.0, unclassified: 1.4, residential: 1.4, living_street: 1.0 }; // = world.js
const segs = [], RG = new Map(), RC = 30;
D.roads.r.forEach((r, ri) => { const cls = D.classes[D.roads.c[ri]], w = D.roads.w[ri] * M; for (let j = 0; j + 3 < r.length; j += 2) { const s = { ax: r[j] * M, ay: r[j + 1] * M, bx: r[j + 2] * M, by: r[j + 3] * M, w, cls, ri }, k = segs.push(s) - 1, pad = w / 2 + 4; for (let cx = Math.floor((Math.min(s.ax, s.bx) - pad) / RC); cx <= Math.floor((Math.max(s.ax, s.bx) + pad) / RC); cx++) for (let cy = Math.floor((Math.min(s.ay, s.by) - pad) / RC); cy <= Math.floor((Math.max(s.ay, s.by) + pad) / RC); cy++) { const kk = cx * 100003 + cy; (RG.get(kk) || RG.set(kk, []).get(kk)).push(k); } } });
const segD = (s, x, y) => { const ex = s.bx - s.ax, ey = s.by - s.ay, L = ex * ex + ey * ey, t = L > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * ex + (y - s.ay) * ey) / L)) : 0; return Math.hypot(x - s.ax - ex * t, y - s.ay - ey * t) - s.w / 2; };
function road(x, y, pred = () => true) { let m = Infinity, s0 = null; for (const k of RG.get(Math.floor(x / RC) * 100003 + Math.floor(y / RC)) || []) { const s = segs[k]; if (!pred(s)) continue; const d = segD(s, x, y); if (d < m) { m = d; s0 = s; } } return { m, s: s0 }; }
const nonServ = (s) => !SERV.has(s.cls);

// ---------- gedung: tepi (untuk jarak dinding)
const edges = [], EG = new Map(), EC = 12;
B.r.forEach((r, bi) => { if (B.k[bi] === 5) return; const n = r.length >> 1; for (let a = 0, b = n - 1; a < n; b = a++) { const e = { ax: r[2 * b] * M, ay: r[2 * b + 1] * M, bx: r[2 * a] * M, by: r[2 * a + 1] * M, bi }; const k = edges.push(e) - 1; for (let cx = Math.floor(Math.min(e.ax, e.bx) / EC); cx <= Math.floor(Math.max(e.ax, e.bx) / EC); cx++) for (let cy = Math.floor(Math.min(e.ay, e.by) / EC); cy <= Math.floor(Math.max(e.ay, e.by) / EC); cy++) { const kk = cx * 100003 + cy; (EG.get(kk) || EG.set(kk, []).get(kk)).push(k); } } });
function wallDist(x, y, R = 3) { let m = R; for (let cx = Math.floor((x - R) / EC); cx <= Math.floor((x + R) / EC); cx++) for (let cy = Math.floor((y - R) / EC); cy <= Math.floor((y + R) / EC); cy++) for (const k of EG.get(cx * 100003 + cy) || []) { const e = edges[k]; m = Math.min(m, segD({ ...e, w: 0 }, x, y)); } return m; }
const pipF = (x, y, r) => { let k = false; for (let i = 0, n = r.length >> 1, j = n - 1; i < n; j = i++) { const xi = r[2 * i] * M, yi = r[2 * i + 1] * M, xj = r[2 * j] * M, yj = r[2 * j + 1] * M; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
function bldAt(x, y, self) { const seen = new Set(); for (const k of EG.get(Math.floor(x / EC) * 100003 + Math.floor(y / EC)) || []) { const bi = edges[k].bi; if (bi === self || seen.has(bi)) continue; seen.add(bi); if (pipF(x, y, B.r[bi])) return bi; } return -1; }
// tetangga pada jarak r: titik di dalam gedung lain atau ≤ r dari dindingnya
function bldNear(x, y, r, self) { if (bldAt(x, y, self) >= 0) return true; for (let cx = Math.floor((x - r) / EC); cx <= Math.floor((x + r) / EC); cx++) for (let cy = Math.floor((y - r) / EC); cy <= Math.floor((y + r) / EC); cy++) for (const k of EG.get(cx * 100003 + cy) || []) { const e = edges[k]; if (e.bi !== self && segD({ ...e, w: 0 }, x, y) < r) return true; } return false; }

// ---------- pintu
const doors = [];
for (const H of homes.values()) H.doors.forEach((d, j) => doors.push({ H, d, cls: H.kind ? 'lain' : j === 0 ? 'depan' : 'belakang' }));
out.pintu = { depan: doors.filter((o) => o.cls === 'depan').length, belakang: doors.filter((o) => o.cls === 'belakang').length, lain: doors.filter((o) => o.cls === 'lain').length };
// koordinat lokal pintu: u sepanjang sisi (0 di e.a), v keluar (e.nx menghadap ke dalam)
const loc = (d, x, y) => { const e = d.e, dx = x - e.a[0], dy = y - e.a[1]; return [dx * e.ux + dy * e.uy, -(dx * e.nx + dy * e.ny)]; };
const at = (d, u, v) => [d.e.a[0] + d.e.ux * u - d.e.nx * v, d.e.a[1] + d.e.uy * u - d.e.ny * v];
const ex = {};
const note = (k, s) => { if (SHOW) (ex[k] ||= []).length < 8 && ex[k].push(s); };
const f1 = (v) => v.toFixed(1);
function inCorr(o, list, near, depth) { // indeks benda yang batangnya di koridor pintu (lebar + 0,65 m tiap sisi, 0..depth m keluar)
  const d = o.d, [cx, cy] = at(d, (d.s0 + d.s1) / 2, depth / 2), R = (d.s1 - d.s0) / 2 + 0.65 + depth / 2 + 1, hits = [];
  near(cx, cy, R, (k, p) => { const [u, v] = loc(d, p.x, p.y); if (u >= d.s0 - 0.65 && u <= d.s1 + 0.65 && v >= 0 && v <= depth) hits.push(k); });
  return hits;
}
function inPorch(H, near, PM = 0.6) { // PM: batang ≤ PM m dari tepi lantai teras = tajuk/batang menembus teras (tiang & kanopi)
  if (!H.porch) return []; const P = H.porch, hits = []; const xs = P.pts.map((q) => q[0]), ys = P.pts.map((q) => q[1]); near((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 4, (k, p) => { if (pipF(p.x / M, p.y / M, P.pts.flatMap((q) => [q[0] / M, q[1] / M])) || ptPolyD(p.x, p.y, P.pts) < PM) hits.push(k); }); return hits; }
function ptPolyD(x, y, pts) { let m = Infinity; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) m = Math.min(m, segD({ ax: pts[j][0], ay: pts[j][1], bx: pts[i][0], by: pts[i][1], w: 0 }, x, y)); return m; }
// A1
{
  const r = {}, uniq = new Set(), uniq4 = new Set();
  for (const depth of [4, 6]) for (const cls of ['depan', 'belakang', 'lain']) {
    const set = new Set(); let nd = 0;
    for (const o of doors) if (o.cls === cls) { const h = inCorr(o, trees, nearT, depth); if (h.length) { nd++; h.forEach((k) => { set.add(k); (depth === 6 ? uniq : uniq4).add(k); }); if (depth === 4) note('koridor4' + cls, `#${o.H.i} (${f1(o.d.x)},${f1(o.d.y)})`); } }
    r[`koridor${depth}m_${cls}`] = [set.size, nd];
  }
  let np = 0; const ps = new Set();
  for (const H of homes.values()) { const h = inPorch(H, nearT); if (h.length) { np++; h.forEach((k) => { ps.add(k); uniq.add(k); uniq4.add(k); }); note('teras', `#${H.i} (${f1(H.doors[0].x)},${f1(H.doors[0].y)})`); } }
  r.teras = [ps.size, np];
  r.unikKoridor6atauTeras = uniq.size; r.unikKoridor4atauTeras = uniq4.size;
  const sc = new Set(), sp = new Set(), sc6 = new Set();
  for (const o of doors) { inCorr(o, shrubs, nearS, 4).forEach((k) => sc.add(k)); inCorr(o, shrubs, nearS, 6).forEach((k) => sc6.add(k)); }
  for (const H of homes.values()) inPorch(H, nearS).forEach((k) => sp.add(k));
  r.semakKoridor4m = sc.size; r.semakKoridor6m = sc6.size; r.semakTeras = sp.size;
  out.A1 = r;
}
// halaman depan: selebar fasad (sisi pintu depan), dari dinding sampai tepi aspal (maks 8 m)
{
  const set = new Set(); let nh = 0;
  for (const o of doors) if (o.cls === 'depan') {
    const d = o.d, e = d.e, [mx, my] = at(d, e.len / 2, 0); let lim = 8;
    for (let v = 0.25; v <= 8; v += 0.25) { const [x, y] = at(d, e.len / 2, v); if (road(x, y).m < 0) { lim = v; break; } }
    let got = 0; nearT(mx, my, e.len / 2 + 9, (k, p) => { const [u, v] = loc(d, p.x, p.y); if (u >= 0 && u <= e.len && v > 0 && v <= lim) { set.add(k); got = 1; } });
    nh += got;
  }
  out.halamanDepan = [set.size, nh];
}
// A2
{
  const r = { dinding: { lt1: 0, lt15: 0, lt22: 0, lebarLt3: 0 }, aspal: 0, trotoar: 0, trotoarJalanUmum: 0, simpang6: 0, simpang8: 0, simpangLokal6: 0 };
  // simpul berderajat ≥ 3 (titik ujung/tengah ruas yang dipakai ≥ 3 ruas)
  const deg = new Map(), K = (x, y) => Math.round(x * 2) + ',' + Math.round(y * 2), cls = new Map();
  D.roads.r.forEach((rr, ri) => { const c = D.classes[D.roads.c[ri]]; for (let j = 0; j + 1 < rr.length; j += 2) { const kk = K(rr[j] * M, rr[j + 1] * M), n = (j === 0 || j + 2 >= rr.length) ? 1 : 2; deg.set(kk, (deg.get(kk) || 0) + n); if (MAINR.has(c)) cls.set(kk, 1); } });
  const nodes = []; for (const [kk, n] of deg) if (n >= 3) { const [a, b] = kk.split(',').map(Number); nodes.push({ x: a / 2, y: b / 2, main: cls.has(kk) }); }
  const nearN = grid(nodes, 10);
  for (const t of trees) {
    const w = wallDist(t.x, t.y, 3.5);
    if (w < 1) r.dinding.lt1++; if (w < 1.5) r.dinding.lt15++; if (w < 2.2) { r.dinding.lt22++; note('dinding<2.2', `(${f1(t.x)},${f1(t.y)}) ${w.toFixed(2)}`); } if (t.sp === 0 && w < 3) r.dinding.lebarLt3++;
    const R = road(t.x, t.y, nonServ);
    if (R.m < 0) r.aspal++;
    else if (R.s && R.m < (SIDEWALK[R.s.cls] || 0)) { r.trotoar++; if (MAINR.has(R.s.cls)) r.trotoarJalanUmum++; }
    let d6 = 0, d8 = 0, l6 = 0; nearN(t.x, t.y, 8, (k, n) => { const d = Math.hypot(n.x - t.x, n.y - t.y); if (d <= 8) d8 = 1; if (d <= 6) { d6 = 1; if (!n.main) l6 = 1; } });
    r.simpang6 += d6; r.simpang8 += d8; r.simpangLokal6 += l6;
  }
  out.A2 = r;
}
// A3/A4: pintu tertutup ≤ 1,5 m di luar (badan 0,35 m di garis tengah pintu)
{
  const r = { pohon: { depan: 0, belakang: 0, lain: 0 }, semak: 0, gedung: { depan: 0, belakang: 0, lain: 0 } };
  for (const o of doors) {
    const d = o.d, u = (d.s0 + d.s1) / 2; let tr = false, bl = false;
    for (let v = 0.45; v <= 1.5 + 1e-6; v += 0.15) {
      const [x, y] = at(d, u, v);
      nearT(x, y, 1, (k, p) => { if (Math.hypot(p.x - x, p.y - y) < p.r + 0.35) tr = true; });
      if (!bl && bldNear(x, y, 0.35, o.H.i)) bl = true;
    }
    if (tr) { r.pohon[o.cls]++; note('pintuTertutupPohon', `#${o.H.i} (${f1(d.x)},${f1(d.y)})`); }
    if (bl) r.gedung[o.cls]++;
  }
  r.pohonTotal = r.pohon.depan + r.pohon.belakang + r.pohon.lain; r.gedungTotal = r.gedung.depan + r.gedung.belakang + r.gedung.lain;
  out.A3_A4 = r;
}
// A5: gedung menimpa aspal (non-servis) > 0,05 / 0,3 m; pintu depan di aspal
{
  const r = { gt005: 0, gt03: 0, pintuDepanDiAspal: 0 };
  B.r.forEach((rr, bi) => {
    if (B.k[bi] === 5) return; let worst = 0; const n = rr.length >> 1;
    for (let a = 0, b = n - 1; a < n; b = a++) { const ax = rr[2 * b] * M, ay = rr[2 * b + 1] * M, bx = rr[2 * a] * M, by = rr[2 * a + 1] * M, L = Math.hypot(bx - ax, by - ay); for (let s = 0; s <= L; s += 0.5) { const x = ax + (bx - ax) * s / (L || 1), y = ay + (by - ay) * s / (L || 1), R = road(x, y, nonServ); if (R.m < -worst) worst = -R.m; } }
    if (worst > 0.05) r.gt005++; if (worst > 0.3) r.gt03++;
  });
  for (const o of doors) if (o.cls === 'depan' && road(o.d.x, o.d.y).m < 0) r.pintuDepanDiAspal++;
  out.A5 = r;
}
// A6: gedung < 1,5 m dari air (peta); gedung context di air (poligon / pita sungai)
{
  const r = { petaKurang15: 0, contextDiAir: 0 };
  const wp = D.water.map((w) => { const p = []; for (let i = 0; i + 1 < w.length; i += 2) p.push([w[i] * M, w[i + 1] * M]); return p; });
  const wl = []; (D.waterways.r || []).forEach((w, i) => { for (let j = 0; j + 3 < w.length; j += 2) wl.push({ ax: w[j] * M, ay: w[j + 1] * M, bx: w[j + 2] * M, by: w[j + 3] * M, w: (D.waterways.w[i] || 60) * M }); });
  const polyD = (ring, x, y) => { let m = Infinity; const n = ring.length >> 1; for (let a = 0, b = n - 1; a < n; b = a++) m = Math.min(m, segD({ ax: ring[2 * b] * M, ay: ring[2 * b + 1] * M, bx: ring[2 * a] * M, by: ring[2 * a + 1] * M, w: 0 }, x, y)); return m; };
  const wetD = (x, y, extra) => { for (const p of wp) { if (pipF(x / M, y / M, p.flatMap((q) => [q[0] / M, q[1] / M]))) return -1; } let m = Infinity; for (const p of wp) for (let i = 0, j = p.length - 1; i < p.length; j = i++) m = Math.min(m, segD({ ax: p[j][0], ay: p[j][1], bx: p[i][0], by: p[i][1], w: 0 }, x, y)); for (const s of extra) m = Math.min(m, segD(s, x, y)); return m; };
  B.r.forEach((rr) => { const n = rr.length >> 1; if (n < 3) return; let m = Infinity; for (let a = 0; a < n; a++) m = Math.min(m, wetD(rr[2 * a] * M, rr[2 * a + 1] * M, wl)); if (m < 1.5) r.petaKurang15++; });
  try {
    const X = JSON.parse(fs.readFileSync(web + '/data/alsut-context.json', 'utf8'));
    const xp = X.water.map((w) => { const p = []; for (let i = 0; i + 1 < w.length; i += 2) p.push([w[i] * M, w[i + 1] * M]); return p; });
    wp.push(...xp);
    (X.waterways.r || []).forEach((w, i) => { for (let j = 0; j + 3 < w.length; j += 2) wl.push({ ax: w[j] * M, ay: w[j + 1] * M, bx: w[j + 2] * M, by: w[j + 3] * M, w: (X.waterways.w[i] || 60) * M }); });
    X.buildings.r.forEach((rr) => { const n = rr.length >> 1; for (let a = 0; a < n; a++) if (wetD(rr[2 * a] * M, rr[2 * a + 1] * M, wl) < 0) { r.contextDiAir++; return; } });
    r.contextGedung = X.buildings.r.length;
  } catch (e) { r.contextGagal = e.message; }
  out.A6 = r;
}
// A7: indeks stabil terhadap data mentah (../data/build/alsut-map.raw.json bila ada)
try {
  const RAW = JSON.parse(fs.readFileSync(web + '/../data/build/alsut-map.raw.json', 'utf8')), RB = RAW.buildings;
  const r = { jumlah: B.r.length, jumlahMentah: RB.r.length, tanpaFlagBeda: 0, geserMaks: 0, flag8: 0, flag16: 0, flag32: 0, jalan: D.roads.r.length, jalanMentah: RAW.roads.r.length, jalanAsBerubah: 0 };
  for (let i = 0; i < RB.r.length; i++) {
    const f = B.f[i];
    if (f & 8) r.flag8++; if (f & 16) r.flag16++; if (f & 32) r.flag32++;
    if (!(f & (8 | 16 | 32))) { if (JSON.stringify(B.r[i]) !== JSON.stringify(RB.r[i])) r.tanpaFlagBeda++; continue; }
    if (B.r[i].length < 6) continue;
    const c = (rr) => { let x = 0, y = 0; const n = rr.length >> 1; for (let a = 0; a < n; a++) { x += rr[2 * a]; y += rr[2 * a + 1]; } return [x / n * M, y / n * M]; };
    if (f & 32) { const a = c(B.r[i]), b = c(RB.r[i]); r.geserMaks = Math.max(r.geserMaks, +Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(2)); }
  }
  for (let i = 0; i < RAW.roads.r.length; i++) if (D.roads.c[i] !== RAW.roads.c[i] || (JSON.stringify(D.roads.r[i]) !== JSON.stringify(RAW.roads.r[i]) && D.classes[D.roads.c[i]] !== 'service')) r.jalanAsBerubah++;
  out.A7 = r;
} catch (e) { out.A7 = { gagal: e.message }; }
if (SHOW) out.contoh = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, v.join(' ')]));
console.log(JSON.stringify(out, null, 1));
