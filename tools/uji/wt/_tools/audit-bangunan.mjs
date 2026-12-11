// Audit bangunan & tabrakan (alat uji lokal, bukan bagian repo): node audit-bangunan.mjs <web> [three.module.js] [N]
// three.module.js (opsional) = salinan three r160 lokal → atap diaudit lewat world.js roofPlan (kalau diekspor).
// N = percobaan simulasi tembus per sel (bawaan 1500). Keluaran JSON per kategori (+ contoh indeks & koordinat).
// Kategori: pintu, tembus, atap, lantai, bukaan, pintuTerhalang. Semua dihitung dari geometri, bisa diulang setelah peta berubah.
import { register } from 'node:module';
import fs from 'node:fs';
const [web, threeP, NArg] = process.argv.slice(2);
const N = +(NArg || 1500);
const addons = 'data:text/javascript,' + encodeURIComponent('export const mergeGeometries=()=>null,mergeVertices=()=>null;export class GLTFLoader{};export class RGBELoader{};export class EXRLoader{};');
const threeUrl = threeP ? 'file://' + threeP : 'data:text/javascript,' + encodeURIComponent('export const Color = class {};');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "three") return { url: ${JSON.stringify(threeUrl)}, shortCircuit: true }; if (s.startsWith("three/addons/")) return { url: ${JSON.stringify(addons)}, shortCircuit: true }; return n(s, c); }`));
const D = JSON.parse(fs.readFileSync(web + '/data/alsut-map.json', 'utf8'));
const I = await import(web + '/map/interiors.js');
const { createCollider } = await import(web + '/map/collide.js');
let Wm = null;
if (threeP) { try { Wm = await import(web + '/map/world.js'); } catch (e) { console.error('world.js tidak dimuat:', e.message); } }
const M = 0.1, B = D.buildings;
// sama dengan buildWorld(opts.game): jenis 5 ≥ 12 m → menara; tinggi rumah disesuaikan rencana (bila fitHouseHeights ada)
for (let i = 0; i < B.k.length; i++) if (B.k[i] === 5 && B.h[i] * M >= 12) B.k[i] = 2;
if (I.fitHouseHeights) I.fitHouseHeights(D);
const t0 = Date.now();
const homes = I.planHomes(D), col = createCollider(D, () => true, homes);
const out = { waktuRencanaMs: Date.now() - t0 };
const pip = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const ctr = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const fmt = (i, x, y) => `#${i} (${x.toFixed(1)},${y.toFixed(1)})`;
const ex = (list, n = 8) => list.slice(0, n).join(' ');
let sd = 12345; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
const houses = [...homes.values()].filter((H) => !H.kind);
const doorPt = (d, v) => [d.e.a[0] + d.e.ux * (d.s0 + d.s1) / 2 + d.e.nx * v, d.e.a[1] + d.e.uy * (d.s0 + d.s1) / 2 + d.e.ny * v];

// ---------- pintu ----------
{
  const r = { pintuRumah: 0, tanpaPoligon: 0, tertutupTembus: 0, terbukaMenahan: 0, contoh: [] };
  const ex2 = [];
  for (const H of houses) for (const d of H.doors) {
    r.pintuRumah++;
    const Dd = col.doors && col.doors.find ? null : null; // diisi di bawah lewat doorNear
    const [cx, cy] = doorPt(d, 0.1), [ox, oy] = doorPt(d, -1.2), [ix, iy] = doorPt(d, 1.2);
    const D0 = col.doorNear ? col.doorNear(cx, cy, 0, 1.2) : null;
    if (!D0) { r.tanpaPoligon++; if (ex2.length < 8) ex2.push(fmt(H.i, cx, cy)); continue; }
    const L = Math.hypot(ix - ox, iy - oy), rayHit = (h) => col.ray(ox, oy, h, (ix - ox) / L, (iy - oy) / L, 0, L) < L - 0.05;
    col.setDoor(D0, false, [], 0);
    if (!rayHit(1.0) || !col.blocked(cx, cy, 0.3, 0)) { r.tertutupTembus++; if (ex2.length < 8) ex2.push('tutup-tembus ' + fmt(H.i, cx, cy)); }
    col.setDoor(D0, true, [], 0);
    if (rayHit(1.0)) { r.terbukaMenahan++; if (ex2.length < 8) ex2.push('buka-menahan ' + fmt(H.i, cx, cy)); }
    col.setDoor(D0, false, [], 0);
  }
  r.contoh = ex2.join(' ');
  out.pintu = r;
}

// ---------- tembus (simulasi gerak = kernel bot: col.step r 0,35 + floorAt) ----------
const rampH = (S, x, y) => Math.min(1, Math.max(0, ((x - S.ax) * S.ux + (y - S.ay) * S.uy) / S.len)) * S.h1;
const blocksAgent = (G, x, y, ay) => { if (G.b === -1) return ay < 0.5; if (G.z0 > ay + 1.9 || G.h < ay + (G.floor !== undefined ? 0.45 : 0.35)) return false; if (G.stair && ay >= rampH(G.stair, x, y) - 0.45) return false; return true; };
function segX(ax, ay, bx, by, cx, cy, dx, dy) { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t < 1 && u >= 0 && u <= 1; }
// ruas pusat (x0,y0)→(x1,y1) menembus poligon padat (kedua ujung di luar, ruas memotong sisinya) → jenis poligon, atau null
function crossKind(x0, y0, x1, y1, ay0, ay1) {
  let hit = null;
  col.near((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 0.5, (c) => {
    if (hit) return;
    for (const pi of c.p) {
      const G = col.polys[pi];
      if (G.b === -1 || G.h === -Infinity || Math.max(x0, x1) < G.x0 || Math.min(x0, x1) > G.x1 || Math.max(y0, y1) < G.y0 || Math.min(y0, y1) > G.y1) continue;
      if (!blocksAgent(G, x0, y0, ay0) || !blocksAgent(G, x1, y1, ay1)) continue;
      if (pipF(x0, y0, G.pts) || pipF(x1, y1, G.pts)) continue;
      const a = G.pts, n = a.length >> 1;
      for (let i = 0, j = n - 1; i < n; j = i++) if (segX(x0, y0, x1, y1, a[2 * j], a[2 * j + 1], a[2 * i], a[2 * i + 1])) { hit = G.door ? 'pintu' : G.stair ? 'tangga' : G.win || G.bw ? 'dinding' : 'sekat/lain'; return; }
    }
  });
  return hit;
}
{
  const cats = {
    rumah: houses.filter((H) => !H.up), rumah2: houses.filter((H) => H.up),
    ruko: [...homes.values()].filter((H) => H.kind === 'shop'), aula: [...homes.values()].filter((H) => H.kind === 'hall'), menara: [...homes.values()].filter((H) => H.kind === 'tower'),
  };
  const cells = [[1 / 60, 5.4], [0.033, 6.9], [0.05, 6.9]];
  const res = {}, exs = [], embEx = [];
  const tt = Date.now();
  for (const [name, list] of Object.entries(cats)) {
    if (!list.length) continue;
    for (const [dt, v] of cells) {
      let n = 0, lin = 0, emb = 0; const by = {};
      for (let t = 0; t < N; t++) {
        const H = list[Math.floor(rnd() * list.length)];
        const up = name === 'rumah2' && rnd() < 0.6, z = up ? H.up.floor : 0;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of H.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
        let x, y, ok = false;
        for (let k = 0; k < 20 && !ok; k++) { x = x0 + rnd() * (x1 - x0); y = y0 + rnd() * (y1 - y0); ok = pip(x, y, H.pts) && !col.blocked(x, y, 0.36, z) && Math.abs(col.floorAt(x, y, z) - z) < 0.2; }
        if (!ok) continue;
        n++;
        let ay = z, ang = rnd() * Math.PI * 2, bad = false;
        for (let s = 0; s < 3 / dt && !bad; s++) {
          if (rnd() < dt * 2) ang = rnd() * Math.PI * 2;
          const nx = x + Math.cos(ang) * v * dt, ny = y + Math.sin(ang) * v * dt, p = col.step(x, y, nx, ny, 0.35, false, ay);
          const fl = col.floorAt(p.x, p.y, ay), ay1 = fl >= ay - 0.45 ? fl : Math.max(fl, ay - 8 * dt);
          const k = crossKind(x, y, p.x, p.y, ay, ay1);
          if (k) { lin++; by[k] = (by[k] || 0) + 1; bad = true; if (exs.length < 12) exs.push(`${name} ${k} ${fmt(H.i, x, y)}→(${p.x.toFixed(1)},${p.y.toFixed(1)}) z${ay.toFixed(1)}`); }
          x = p.x; y = p.y; ay = ay1;
        }
        if (!bad && col.blocked(x, y, 0.2, ay)) { emb++; if (embEx.length < 10) { let w = ''; col.near(x, y, 1, (c) => { for (const pi of c.p) { const G = col.polys[pi]; if (!w && G.b !== -1 && blocksAgent(G, x, y, ay) && pipF(x, y, G.pts)) w = G.door ? 'pintu' : G.stair ? 'tangga' : G.win || G.bw ? 'dinding' : G.floor !== undefined ? 'lantai' : 'lain'; } }); embEx.push(`${name} ${w || 'dekat'} ${fmt(H.i, x, y)} z${ay.toFixed(2)}`); } }
      }
      res[`${name} dt${dt.toFixed(3)} v${v}`] = { n, lintas: lin, ...by, tertanam: emb };
    }
  }
  // dorong samping 1,2 m (kendaraan) + resolve tanpa penjaga, dan fitProne
  let push = 0, pushX = 0, prone = 0, proneX = 0;
  for (let t = 0; t < N * 2; t++) {
    const H = houses[Math.floor(rnd() * houses.length)], e = H.edges[Math.floor(rnd() * H.edges.length)], s = rnd() * e.len, v = 0.36 + rnd() * 0.3;
    const x = e.a[0] + e.ux * s + e.nx * v, y = e.a[1] + e.uy * s + e.ny * v;
    if (col.blocked(x, y, 0.35, 0)) continue;
    const L = 0.6 + rnd() * 0.6, ang = rnd() * Math.PI * 2;
    let q = col.resolve(x + Math.cos(ang) * L, y + Math.sin(ang) * L, 0.35, false, 0);
    if (col.guard) q = col.guard(x, y, q, 0);
    push++; if (crossKind(x, y, q.x, q.y, 0, 0)) pushX++;
    const f = col.fitProne(x, y, Math.cos(ang), Math.sin(ang), 0);
    prone++; if (crossKind(x, y, f.x, f.y, 0, 0)) proneX++;
  }
  res.dorong = { n: push, lintas: pushX };
  res.fitProne = { n: prone, lintas: proneX };
  out.tembus = { sel: res, contoh: exs.join(' | '), tertanam: embEx.join(' | '), ms: Date.now() - tt };
}

// ---------- atap ----------
if (Wm && Wm.roofPlan) {
  const r = { rumahTapak: 0, tanpaMiring: 0, insetPotong: 0, luasTidakCocok: 0, jenis: {}, contohDatar: [], contohLain: [] };
  for (let i = 0; i < B.r.length; i++) {
    if (B.k[i] > 3 || B.k[i] === 5) continue;
    const P = Wm.roofPlan(D, i, homes.get(i));
    if (!P) continue;
    r.jenis[P.type] = (r.jenis[P.type] || 0) + 1;
    if (P.house) { r.rumahTapak++; if (!['hip', 'pyramid', 'mansard'].includes(P.type)) { r.tanpaMiring++; if (r.contohDatar.length < 8) r.contohDatar.push(fmt(i, ...P.c)); } }
    if (P.selfX) { r.insetPotong++; if (r.contohLain.length < 8) r.contohLain.push('potong ' + fmt(i, ...P.c)); }
    if (P.capArea != null && Math.abs(P.capArea - P.area) > 0.02 * P.area) { r.luasTidakCocok++; if (r.contohLain.length < 8) r.contohLain.push('luas ' + fmt(i, ...P.c)); }
  }
  r.contohDatar = r.contohDatar.join(' '); r.contohLain = r.contohLain.join(' ');
  out.atap = r;
} else { // aturan main lama (world.js addBuilding sebelum roofPlan): miring hanya flag 2 atau cembung ≤ 8 titik < 450 m²
  const r = { aturan: 'main lama', rumahTapak: 0, tanpaMiring: 0, contohDatar: [] };
  const convex = (p) => { for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6) return false; } return true; };
  for (const H of houses) { r.rumahTapak++; const a = Math.abs(area(H.pts)); if (!((B.f[H.i] & 2) === 2 || (a < 450 && H.pts.length <= 8 && convex(H.pts)))) { r.tanpaMiring++; if (r.contohDatar.length < 8) r.contohDatar.push(fmt(H.i, ...ctr(H.pts))); } }
  r.contohDatar = r.contohDatar.join(' ');
  out.atap = r;
}

// ---------- lantai ----------
{
  const rows = I.houseWinRows || ((H) => { let k = 0; while (3.3 * k + 1.188 < H.h) k++; return k; }); // aturan shader main lama: baris kaca terlihat di bawah garis atap
  const r = { rumah: houses.length, lantaiAtas: 0, barisLebih: 0, fasadTinggi1Lantai: 0, kurangDari90: 0, contoh: [], contoh90: [] };
  const reach = (H) => { const lv = H.up.floor, G = 0.3, L = H.up.stair.land; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of H.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const nx = Math.ceil((x1 - x0) / G) + 1, ny = Math.ceil((y1 - y0) / G) + 1, st = new Int8Array(nx * ny); let free = 0, got = 0; const q = [];
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const x = x0 + a * G, y = y0 + b * G; if (pip(x, y, H.pts) && !col.blocked(x, y, 0.3, lv) && Math.abs(col.floorAt(x, y, lv) - lv) < 0.3) { st[b * nx + a] = 2; free++; } }
    const sx = Math.round((L[0] - x0) / G), sy = Math.round((L[1] - y0) / G);
    for (let rr = 0; rr <= 3 && !q.length; rr++) for (let dx = -rr; dx <= rr && !q.length; dx++) for (let dy = -rr; dy <= rr && !q.length; dy++) { const a = sx + dx, b = sy + dy; if (a >= 0 && b >= 0 && a < nx && b < ny && st[b * nx + a] === 2) { st[b * nx + a] = 1; q.push(a, b); got = 1; } }
    for (let h = 0; h < q.length; h += 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = q[h] + dx, b = q[h + 1] + dy; if (a < 0 || b < 0 || a >= nx || b >= ny || st[b * nx + a] !== 2) continue; st[b * nx + a] = 1; got++; q.push(a, b); }
    return free ? got / free : 0; };
  for (const H of houses) {
    const fl = H.up ? 2 : 1, rw = rows(H);
    if (H.up) r.lantaiAtas++;
    if (rw > fl) { r.barisLebih++; if (r.contoh.length < 8) r.contoh.push(fmt(H.i, ...ctr(H.pts)) + ` h${H.h.toFixed(1)} baris${rw}`); }
    if (!H.up && H.h > 4.6) r.fasadTinggi1Lantai++;
    if (H.up) { const f = reach(H); if (f < 0.9) { r.kurangDari90++; if (r.contoh90.length < 8) r.contoh90.push(`#${H.i} ${Math.round(f * 100)}%`); } }
  }
  r.contoh = r.contoh.join(' '); r.contoh90 = r.contoh90.join(' ');
  const sisa = [...homes.values()].filter((H) => (H.kind === 'shop' || H.kind === 'hall') && !H.up);
  r.sisaRukoAulaTanpaLantaiAtas = { ruko: sisa.filter((H) => H.kind === 'shop').length, aula: sisa.filter((H) => H.kind === 'hall').length };
  let tall0 = 0; for (let i = 0; i < B.r.length; i++) if (B.k[i] === 0 && B.h[i] * M >= 11 && !(homes.get(i) && homes.get(i).kind === 'hall')) tall0++;
  r.jenis0Tinggi = tall0;
  const hs = houses.map((H) => H.h).sort((a, b) => a - b);
  r.tinggiRumah = { min: +hs[0].toFixed(2), median: +hs[hs.length >> 1].toFixed(2), max: +hs[hs.length - 1].toFixed(2) };
  out.lantai = r;
}

// ---------- bukaan (ruko/aula/lobi selebar < 1,2 m) ----------
{
  const r = { bukaan: 0, sempit: 0, contoh: [] };
  for (const H of homes.values()) if (H.kind) for (const d of H.doors) { r.bukaan++; if (d.s1 - d.s0 < 1.2) { r.sempit++; if (r.contoh.length < 8) r.contoh.push(fmt(H.i, d.x, d.y) + ' ' + (d.s1 - d.s0).toFixed(2) + 'm'); } }
  r.contoh = r.contoh.join(' ');
  out.bukaan = r;
}

// ---------- pintu terhalang (sisi luar / dalam) ----------
{
  const r = { luar: 0, dalam: 0, contohLuar: [], contohDalam: [] };
  for (const H of houses) for (const d of H.doors) {
    const D0 = col.doorNear ? col.doorNear(...doorPt(d, 0.1), 0, 1.2) : null;
    if (D0) col.setDoor(D0, true, [], 0);
    const o = doorPt(d, -0.75), n = doorPt(d, 0.85);
    if (col.blocked(o[0], o[1], 0.3, 0)) { r.luar++; if (r.contohLuar.length < 6) r.contohLuar.push(fmt(H.i, ...o)); }
    if (col.blocked(n[0], n[1], 0.3, 0)) { r.dalam++; if (r.contohDalam.length < 6) r.contohDalam.push(fmt(H.i, ...n)); }
    if (D0) col.setDoor(D0, false, [], 0);
  }
  r.contohLuar = r.contohLuar.join(' '); r.contohDalam = r.contohDalam.join(' ');
  out.pintuTerhalang = r;
}
out.poligon = col.polys.length;
console.log(JSON.stringify(out, null, 1));
