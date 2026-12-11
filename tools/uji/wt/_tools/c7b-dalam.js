// c7b-dalam.js — cari titik DALAM gedung (rumah yang bisa dimasuki) dekat (x, y) lalu pasang pemain di sana (alat lokal).
// ARGS: x, y, r (m). → { i, titik, inBuilding, keyK, gerbang } ; kamera orang pertama, waktu virtual
const G = window.__G, V = window.__V, H = window.__H, T = window.__T, B = window.__C7B;
const [x0 = '280', y0 = '1668', r = '120'] = ARGS;
let best = null;
for (const [i] of G.homes) {
  const b = T.bld(i), d = Math.hypot(b.cx - +x0, b.cy - +y0);
  if (d > +r) continue;
  const D = T.door(i, 0); if (!D) continue;
  const px = D.x - D.ox * 2.2, py = D.y - D.oy * 2.2; // 2,2 m ke dalam dari pintu
  if (G.col.inBuilding(px, py) !== i) continue;
  if (!best || d < best.d) best = { i, d, px, py, yaw: Math.atan2(-D.ox, D.oy) };
}
if (!best) return 'tidak ada';
await H.prep({ x: best.px, y: best.py, yaw: best.yaw, pitch: -0.06 });
await V.step(150); H.hold();
return JSON.stringify({ i: best.i, titik: [+best.px.toFixed(1), +best.py.toFixed(1)], inBuilding: G.col.inBuilding(best.px, best.py), cahaya: B.cahaya() });
