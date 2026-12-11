// Uji masukan nyata hotfix pintu (alat uji lokal; `cdp run pintu_input.js` setelah setup.js).
// A3/E4: pemain di-drop 1,2 m di samping daun terbuka, tekan KeyW 120 frame menghadap daun (normal + hambatan 45 ms tiap frame);
// berdiri di busur lalu F buka (perpindahan paksa); T6 los melintang daun; A5: F buka → F tutup (h celah, D.t, daun).
const G = window.__G, T = window.__T, col = G.col;
const key = (code, down) => document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
const W = (D, u, v) => [D.x + D.ux * u + D.nx * v, D.y + D.uy * u + D.ny * v];
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t <= 1 && u >= 0 && u <= 1; };
const yawTo = (fx, fy) => Math.atan2(fx, -fy);
const leafP = (D, l) => { const hw = D.w / 2, hu = l === 0 ? -hw : hw, du = l === 0 ? 1 : -1, a = D.maxA, c = Math.cos(a), s = Math.sin(a), lw = D.w / D.leaves; return { P: (k, o) => W(D, hu + du * c * k - du * s * o, D.T / 2 + D.dir * s * k + D.dir * c * o), lw, r0: (D.T / 2) / s, p: [-du * s, D.dir * c] }; };
const solid = (D) => !!(D.lp && (Array.isArray(D.lp) ? D.lp : D.lp[D.dir] || []).some((i) => col.polys[i].h > -1e9));
if (G.phase === 'menu') { G.startMatch(); await T.frames(5); }
if (G.flight) G.flight.close = 1e9;
const me = G.me, out = { tekanW: [], busur: null, los: [], sinkron: null };
const BM = G.bots, bu = BM.update;
let hitch = false;
BM.update = function (...a) { if (hitch) { const t = performance.now(); while (performance.now() - t < 45); } return bu.apply(this, a); };
// pintu uji: 2 daun berayun ke dalam, 1 daun (bila ada), kamar mandi lantai dasar
const pickD = [col.doors.find((D) => !D.bath && D.leaves === 2 && D.swing === 3 && D.b !== 463), col.doors.find((D) => !D.bath && D.leaves === 1), col.doors.find((D) => D.bath && D.z < 1)].filter(Boolean);
for (const D of pickD) {
  for (const h of [false, true]) {
    if (D.open) col.setDoor(D, false, [], G.now);
    const far = W(D, 0, -8); col.setDoor(D, true, [], G.now, { pos: { x: far[0], y: D.z, z: -far[1] } }); // dibuka dari luar
    const g = leafP(D, 0), mid = g.P(g.lw / 2, 0), A = g.P(g.lw / 2, 1.2), seg = [...g.P(g.r0, 0), ...g.P(g.lw, 0)];
    hitch = h;
    await T.drop(A[0], A[1], yawTo(-g.p[0] * D.nx * 0 + (mid[0] - A[0]), mid[1] - A[1]), -0.05, D.z);
    await T.frames(20);
    const s0 = solid(D);
    let crossed = false, px = me.pos.x, py = -me.pos.z;
    key('KeyW', true);
    for (let f = 0; f < 120; f++) { G.player.st.yaw = yawTo(mid[0] - A[0], mid[1] - A[1]); await T.frames(1); const x = me.pos.x, y = -me.pos.z; if (segX(px, py, x, y, ...seg)) crossed = true; px = x; py = y; }
    key('KeyW', false);
    hitch = false;
    const v1 = (px - mid[0]) * g.p[0] * 0 + ((px - D.x) * (D.ux * g.p[0] + D.nx * g.p[1]) + (py - D.y) * (D.uy * g.p[0] + D.ny * g.p[1])) - ((mid[0] - D.x) * (D.ux * g.p[0] + D.nx * g.p[1]) + (mid[1] - D.y) * (D.uy * g.p[0] + D.ny * g.p[1]));
    out.tekanW.push({ D: D.id, bath: !!D.bath, leaves: D.leaves, hambatan: h, daunPadatAwal: s0, menyeberang: crossed, sisiAkhir: +v1.toFixed(2), jalan: +Math.hypot(px - A[0], py - A[1]).toFixed(2) });
    for (const side of [1, -1]) { const a = g.P(g.lw / 2, side * 0.8), b = g.P(g.lw / 2, -side * 0.8); out.los.push({ D: D.id, los: col.los(a[0], a[1], D.z + 1.2, b[0], b[1], D.z + 1.2) }); }
  }
}
// berdiri di busur lalu F buka: pintu kamar mandi (hanya berayun ke luar), pemain di luar, di dalam busur dekat ujung daun
{
  const D = pickD.find((d) => d.bath);
  if (D) {
    col.setDoor(D, false, [], G.now);
    const hw = D.w / 2, S = W(D, -hw + 0.2, -0.5), C = W(D, 0, D.T / 2);
    await T.drop(S[0], S[1], yawTo(C[0] - S[0], C[1] - S[1]), -0.05, D.z);
    await T.frames(10);
    const p0 = [me.pos.x, -me.pos.z];
    key('KeyF', true); await T.frames(2); key('KeyF', false);
    let maxD = 0; for (let f = 0; f < 60; f++) { await T.frames(1); maxD = Math.max(maxD, Math.hypot(me.pos.x - p0[0], -me.pos.z - p0[1])); }
    const busy = solid(D);
    // menyingkir 1,5 m ke luar → daun memadat
    me.pos.set(...(() => { const q = W(D, 0, -2.0); return [q[0], D.z, -q[1]]; })()); await T.frames(40);
    out.busur = { D: D.id, terbuka: D.open, pindahPaksaMaks: +maxD.toFixed(3), daunPadatSaatDiBusur: busy, daunPadatSetelahMenyingkir: solid(D) };
  }
}
// A5: F buka lalu F tutup
{
  const D = pickD[0];
  if (D.open) col.setDoor(D, false, [], G.now);
  const S = W(D, 0, -1.3), C = W(D, 0, D.T / 2);
  await T.drop(S[0], S[1], yawTo(C[0] - S[0], C[1] - S[1]), -0.05, D.z); await T.frames(10);
  key('KeyF', true); await T.frames(2); key('KeyF', false); await T.frames(40);
  const o1 = { open: D.open, celahH: col.polys[D.pi].h, t: +(D.t || 0).toFixed(2), daun: solid(D) };
  key('KeyF', true); await T.frames(2); key('KeyF', false); await T.frames(40);
  const o2 = { open: D.open, celahH: col.polys[D.pi].h, H2: D.H2, t: +(D.t || 0).toFixed(2), daun: solid(D) };
  out.sinkron = { D: D.id, setelahBuka: o1, setelahTutup: o2 };
}
BM.update = bu;
out.logs = (window.__LOGS || []).length;
return out;
