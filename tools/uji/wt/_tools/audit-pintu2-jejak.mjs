// Jejak Pintu-2 Langkah 0 (alat uji lokal, 27 Nov): node audit-pintu2-jejak.mjs <web> <three.module.js> <keluaran.json>
// (1) D8505: poligon padat ≤ 2,5 m dari pintu di kerangka pintu (u, v), lalu jalan T1 yang gagal (daun 1, arah +1, s 0,30,
//     langkah 0,35, r 0,35, dua sisi) diulang per potongan step(): sasaran, hasil resolve, crossed, guard, pipF titik awal
//     terhadap persegi daun. Tiruan step() dibandingkan dengan col.step asli (harus sama).
// (2) Enam regresi celah sekat (audit-pintu-c4): daun (pintu, rumah/km, arah) ≤ 0,40 m dari titik awal uji, dan jarak garis
//     tengah daun ke garis lorong celah.
import { register } from 'node:module';
import fs from 'node:fs';
const [web, threeP, outP] = process.argv.slice(2);
const addons = 'data:text/javascript,' + encodeURIComponent('export const mergeGeometries=()=>null,mergeVertices=()=>null;export class GLTFLoader{};export class RGBELoader{};export class EXRLoader{};');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "three") return { url: ${JSON.stringify('file://' + threeP)}, shortCircuit: true }; if (s.startsWith("three/addons/")) return { url: ${JSON.stringify(addons)}, shortCircuit: true }; return n(s, c); }`));
const Dm = JSON.parse(fs.readFileSync(web + '/data/alsut-map.json', 'utf8'));
const I = await import(web + '/map/interiors.js');
const { createCollider } = await import(web + '/map/collide.js');
const B = Dm.buildings;
for (let i = 0; i < B.k.length; i++) if (B.k[i] === 5 && B.h[i] * 0.1 >= 12) B.k[i] = 2;
if (I.fitHouseHeights) I.fitHouseHeights(Dm);
const homes = I.planHomes(Dm);
const col = createCollider(Dm, () => true, homes);
col.resetDoors();
const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t <= 1 && u >= 0 && u <= 1; };
const ptSeg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const segD = (a, b, c, d) => (segX(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]) ? 0 : Math.min(ptSeg(a[0], a[1], c[0], c[1], d[0], d[1]), ptSeg(b[0], b[1], c[0], c[1], d[0], d[1]), ptSeg(c[0], c[1], a[0], a[1], b[0], b[1]), ptSeg(d[0], d[1], a[0], a[1], b[0], b[1])));
const closest = (x, y, a) => { let best = Infinity; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) best = Math.min(best, ptSeg(x, y, a[2 * j], a[2 * j + 1], a[2 * i], a[2 * i + 1])); return best; };
const W = (D, u, v) => [D.x + D.ux * u + D.nx * v, D.y + D.uy * u + D.ny * v];
const UV = (D, x, y) => [+((x - D.x) * D.ux + (y - D.y) * D.uy).toFixed(4), +((x - D.x) * D.nx + (y - D.y) * D.ny).toFixed(4)];
const leafSeg = (D, l) => { const hw = D.w / 2, hu = l === 0 ? -hw : hw, du = l === 0 ? 1 : -1, a = D.maxA, lw = D.w / D.leaves, c = Math.cos(a), s = Math.sin(a), r0 = (D.T / 2) / s; const P = (k, o) => W(D, hu + du * c * k - du * s * o, D.T / 2 + D.dir * s * k + D.dir * c * o); return { P, lw, r0 }; };
const tick = () => { if (col.doorTick) col.doorTick([], 1e6); };
const opener = (D, dir) => { const [x, y] = W(D, 0, dir > 0 ? -1.0 : D.T + 1.0); return { pos: { x, y: D.z, z: -y } }; };
const open = (D, dir) => { if (D.open) col.setDoor(D, false, [], 0); col.setDoor(D, true, [], 0, dir ? opener(D, dir) : null); };
const byB = new Map();
for (const D of col.doors) (byB.get(D.b) || byB.set(D.b, []).get(D.b)).push(D);
const kind = (P) => (P.leaf ? `daun D${P.leaf.id} l${P.l}` : P.door ? `celah D${P.door.id}` : P.stair ? 'tangga' : P.floor !== undefined ? 'lantai' : P.b === -3 ? 'benda' : P.b === -1 ? 'air' : P.z0 >= 1.9 ? 'ambang/atas' : 'dinding/sekat/perabot');
const out = {};
// ---------- (1) D8505 ----------
{
  const D = col.doors[8505], list = byB.get(D.b);
  out.D8505 = { b: D.b, bath: !!D.bath, w: +D.w.toFixed(3), T: D.T, leaves: D.leaves, swing0: D.swing, maxA0: +D.maxA.toFixed(3), z: D.z };
  for (const o of list) if (o !== D) open(o, 0);
  open(D, 1); tick();
  out.D8505.setelahBuka = { dir: D.dir, swing: D.swing, maxA: +D.maxA.toFixed(3), fit: D.fit, ghost: !!D.ghost, padat: D.lp.map((i) => col.polys[i].h > -1e9) };
  out.D8505.pintuLainDiRumah = list.filter((o) => o !== D).map((o) => `D${o.id}${o.bath ? 'km' : ''} open${o.open} dir${o.dir} sw${o.swing} fit${o.fit}`);
  // poligon padat (h > −∞, blocksAgent di z pintu) ≤ 2,5 m dari tengah celah, di kerangka (u, v)
  const polys = [], seen = new Set(), cx = D.x + D.nx * D.T / 2, cy = D.y + D.ny * D.T / 2;
  col.near(cx, cy, 2.5, (c) => { for (const pi of c.p) { if (seen.has(pi)) continue; seen.add(pi); const P = col.polys[pi]; if (!(P.h > -1e9) || P.b === -1 || P.z0 > D.z + 1.9 || P.h < D.z + 0.35) continue; if (closest(cx, cy, P.pts) > 2.5 && !pipF(cx, cy, P.pts)) continue; const uv = []; for (let i = 0; i < P.pts.length; i += 2) uv.push(UV(D, P.pts[i], P.pts[i + 1])); polys.push({ pi, jenis: kind(P), b: P.b, z0: +P.z0.toFixed(2), h: +P.h.toFixed(2), uv }); } });
  out.D8505.poligon = polys;
  const lp = col.polys[D.lp[1]].pts, g = leafSeg(D, 1), seg = [...g.P(g.r0, 0), ...g.P(g.lw, 0)];
  out.D8505.daun1 = { uv: [0, 2, 4, 6].map((i) => UV(D, lp[i], lp[i + 1])), garisAudit: [UV(D, seg[0], seg[1]), UV(D, seg[2], seg[3])] };
  const r = 0.35, L = 0.35, z = D.z, s = 0.3;
  out.D8505.jalan = [];
  for (const side of [1, -1]) {
    const A = g.P(s, side * 1.0), Bp = g.P(s, -side * 1.0);
    const rec = { side, A: UV(D, ...A), B: UV(D, ...Bp), lewati: col.blocked(A[0], A[1], r, z), langkah: [], tembus: false, tiruanSama: true };
    if (rec.lewati) { out.D8505.jalan.push(rec); continue; }
    let x = A[0], y = A[1];
    const len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), dx = (Bp[0] - A[0]) / len, dy = (Bp[1] - A[1]) / len, nOut = Math.ceil(len / L) + 2;
    for (let k = 0; k < nOut; k++) {
      const rem = Math.hypot(Bp[0] - x, Bp[1] - y), st = Math.min(L, rem);
      if (st < 1e-4) break;
      const x1 = x + dx * st, y1 = y + dy * st;
      const real = col.step(x, y, x1, y1, r, false, z);
      // tiruan step() (collide.js :608): n potong, sasaran di garis ASAL, resolve, guard bila n > 1
      const Ls = Math.hypot(x1 - x, y1 - y), n = Ls > 0.15 ? Math.min(4, Math.ceil(Ls / 0.15)) : 1;
      let px = x, py = y;
      const pot = [];
      for (let j = 1; j <= n; j++) {
        const tx = x + (x1 - x) * j / n, ty = y + (y1 - y) * j / n;
        const p = col.resolve(tx, ty, r, false, z);
        const cr = col.crossed(px, py, p.x, p.y, z);
        const gq = n > 1 ? col.guard(px, py, p, z, r, false) : p;
        const lintasGaris = segX(px, py, gq.x, gq.y, ...seg);
        pot.push({ j, awal: UV(D, px, py), awalDiDaun: pipF(px, py, lp), sasaran: UV(D, tx, ty), sasaranDiDaun: pipF(tx, ty, lp), resolve: UV(D, p.x, p.y), resolveDiDaun: pipF(p.x, p.y, lp), crossed: cr, guard: UV(D, gq.x, gq.y), guardDiDaun: pipF(gq.x, gq.y, lp), lintasGarisDaun: lintasGaris });
        px = gq.x; py = gq.y;
      }
      const hit = segX(x, y, real.x, real.y, ...seg);
      if (Math.abs(px - real.x) > 1e-9 || Math.abs(py - real.y) > 1e-9) rec.tiruanSama = false;
      rec.langkah.push({ k, dari: UV(D, x, y), ke: UV(D, real.x, real.y), tembusGarisAudit: hit, potong: pot });
      if (hit) rec.tembus = true;
      x = real.x; y = real.y;
    }
    // butir "berhenti dan lapor": penyeberangan garis daun yang titik awal potongnya di LUAR persegi daun tetapi lolos crossed
    rec.lintasDariLuar = rec.langkah.flatMap((s2) => s2.potong).filter((p) => p.lintasGarisDaun && !p.awalDiDaun).length;
    out.D8505.jalan.push(rec);
  }
  col.setDoor(D, !!D.open0, [], 0);
  for (const o of list) col.setDoor(o, !!o.open0, [], 0);
  tick();
}
// ---------- (2) enam regresi celah sekat ----------
{
  const REG = [['s2342', 2], ['s2542', 2], ['s3230', 2], ['s3230', 7], ['s3507', 4], ['s5295', 0]];
  out.sekat = [];
  for (const [key, idx] of REG) {
    const b = +key.slice(1), H = homes.get(b), list = byB.get(b) || [];
    for (const o of list) open(o, 0);
    tick();
    const parts = [[H.parts, 0], ...(H.up ? [[H.up.parts || H.parts, H.up.floor]] : [])];
    let i = -1, hitP = null;
    for (const [Lp, z] of parts) for (const p of Lp) { if (!(p.g1 > p.g0) || p.bd) continue; i++; if (i === idx) hitP = [p, z]; }
    const [p, z] = hitP;
    const ux = (p.b[0] - p.a[0]) / p.len, uy = (p.b[1] - p.a[1]) / p.len, nx = -uy, ny = ux, sm = (p.g0 + p.g1) / 2, mx = p.a[0] + ux * sm, my = p.a[1] + uy * sm;
    const rec = { kunci: `${key}[${idx}]`, z, lebarCelah: +(p.g1 - p.g0).toFixed(3), tengah: [+mx.toFixed(2), +my.toFixed(2)], sisi: [] };
    for (const sd of [1, -1]) {
      const A = [mx - nx * sd * 1.0, my - ny * sd * 1.0], Bq = [mx + nx * sd * 1.0, my + ny * sd * 1.0];
      const s = { sd, terhalang: col.blocked(A[0], A[1], 0.35, z), daunDekat: [], lainDekat: [] };
      const seen = new Set();
      col.near(A[0], A[1], 1.5, (c) => {
        for (const pi of c.p) {
          if (seen.has(pi)) continue; seen.add(pi);
          const P = col.polys[pi];
          if (!(P.h > -1e9) || P.b === -1 || P.z0 > z + 1.9 || P.h < z + 0.35) continue;
          const dd = pipF(A[0], A[1], P.pts) ? 0 : closest(A[0], A[1], P.pts);
          if (dd > 0.4) continue;
          if (P.leaf) {
            const Dd = P.leaf, a = P.pts, c0 = [(a[0] + a[6]) / 2, (a[1] + a[7]) / 2], c1 = [(a[2] + a[4]) / 2, (a[3] + a[5]) / 2];
            s.daunDekat.push({ D: Dd.id, km: !!Dd.bath, l: P.l, dir: Dd.dir, swing: Dd.swing, maxA: +Dd.maxA.toFixed(2), fit: Dd.fit, jarakKeTitikAwal: +dd.toFixed(3), jarakGarisDaunKeLorong: +segD(c0, c1, A, Bq).toFixed(3), jarakGarisDaunKeLorong106: +segD(c0, c1, [mx - nx * 1.06, my - ny * 1.06], [mx + nx * 1.06, my + ny * 1.06]).toFixed(3) });
          } else s.lainDekat.push({ jenis: kind(P), jarak: +dd.toFixed(3) });
        }
        for (const ti of c.t) { const t = col.trees[ti], dd = Math.hypot(A[0] - t.x, A[1] - t.y) - t.r; if (dd < 0.4) s.lainDekat.push({ jenis: 'pohon', jarak: +dd.toFixed(3) }); }
      });
      rec.sisi.push(s);
    }
    for (const o of list) col.setDoor(o, !!o.open0, [], 0);
    tick();
    out.sekat.push(rec);
  }
}
fs.writeFileSync(outP, JSON.stringify(out, null, 1));
const brief = { D8505: { setelahBuka: out.D8505.setelahBuka, jalan: out.D8505.jalan.map((j) => ({ side: j.side, lewati: j.lewati, tembus: j.tembus, tiruanSama: j.tiruanSama, lintasDariLuar: j.lintasDariLuar })) }, sekat: out.sekat.map((r) => ({ k: r.kunci, sisi: r.sisi.map((s) => ({ sd: s.sd, terhalang: s.terhalang, daun: s.daunDekat.map((d) => `D${d.D}${d.km ? 'km' : ''} l${d.l} dir${d.dir} ${d.jarakKeTitikAwal}m lorong${d.jarakGarisDaunKeLorong}`), lain: s.lainDekat.map((q) => q.jenis + ' ' + q.jarak) })) })) };
console.log(JSON.stringify(brief, null, 1));
