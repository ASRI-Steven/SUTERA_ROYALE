// Lembar kontak hotfix pintu (alat uji lokal; `cdp run pintu_lembar.js <id> <keluaran.jpg>` per gambar, setelah setup.js).
// Pintu id dibuka, daunnya dipadatkan, kamera bebas di dalam ruangan menghadap daun; garis merah = persegi collider daun
// (bawah 0,05 m dan atas 2,0 m di atas lantai pintu), garis hijau = garis engsel visual (leafPose) di tengah tebal daun.
const G = window.__G, T = window.__T, col = G.col, id = +ARGS[0];
const THREE = await import('three');
const D = col.doors[id];
if (window.__lembarGrp) { G.scene.remove(window.__lembarGrp); window.__lembarGrp = null; }
const W = (u, v) => [D.x + D.ux * u + D.nx * v, D.y + D.uy * u + D.ny * v];
if (G.phase === 'menu') { G.startMatch(); await T.frames(5); }
if (G.flight) G.flight.close = 1e9;
const side = D.bath ? -1 : 1; // pembuka di sisi berlawanan arah ayun
if (D.open) col.setDoor(D, false, [], G.now);
const op = W(0, D.swing & 1 ? -1 : D.T + 1);
col.setDoor(D, true, [], G.now, { pos: { x: op[0], y: D.z, z: -op[1] } });
// kamera di sisi daun, 2,2 m dari celah, setinggi 1,9 m, menoleh ke engsel daun 0
const dv = D.dir > 0 ? D.T + 2.3 : -2.3, cam = W(D.w * 0.15, dv), tgt = W(-D.w / 2 + 0.1, D.T / 2 + D.dir * 0.5);
await T.at(cam[0], cam[1], D.z + 1.9, tgt[0], tgt[1], D.z + 0.9, 30);
G.me.pos.set(cam[0], D.z, -cam[1]);
await T.frames(40);
col.doorTick([], 1e9);
const grp = new THREE.Group(), red = new THREE.LineBasicMaterial({ color: 0xff2020, depthTest: false }), grn = new THREE.LineBasicMaterial({ color: 0x20ff40, depthTest: false });
for (const i of (Array.isArray(D.lp) ? D.lp : D.lp[D.dir])) {
  const P = col.polys[i].pts;
  for (const hh of [0.05, 2.0]) { const v = []; for (let k = 0; k < 4; k++) v.push(new THREE.Vector3(P[2 * k], D.z + hh, -P[2 * k + 1])); const g = new THREE.BufferGeometry().setFromPoints(v); const L = new THREE.LineLoop(g, red); L.renderOrder = 999; grp.add(L); }
}
for (let l = 0; l < D.leaves; l++) { // garis tengah daun visual pada sudut penuh
  const hw = D.w / 2, hu = l ? hw : -hw, du = l ? -1 : 1, a = D.maxA, lw = D.w / D.leaves, P = (k) => W(hu + du * Math.cos(a) * k, D.T / 2 + D.dir * Math.sin(a) * k);
  const v = [P(0), P(lw)].map((p) => new THREE.Vector3(p[0], D.z + 1.0, -p[1])); const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), grn); L.renderOrder = 999; grp.add(L);
}
G.scene.add(grp);
let st = document.getElementById('__hidehud'); if (!st) { st = document.createElement('style'); st.id = '__hidehud'; st.textContent = '#hud, .h-fps, [class^=h-] { display: none !important; }'; document.head.appendChild(st); }
await T.frames(30);
const solid = (Array.isArray(D.lp) ? D.lp : D.lp[D.dir]).every((i) => col.polys[i].h > -1e9);
return { id, b: D.b, bath: !!D.bath, leaves: D.leaves, dir: D.dir, maxA: +D.maxA.toFixed(2), swing: D.swing, fit: D.fit, ghost: !!D.ghost, solid, t: +(D.t || 0).toFixed(2), ready: true, keepGroup: (window.__lembarGrp = grp) && 1 };
