// Pegangan uji alur ronda-perabot (lokal, BUKAN bagian repo). cdp run lib.js [hz=30] [step=0]
// Salinan alur bots-draw (7 Des): jam virtual mulai dari dasar tetap 2^20 ms (bukan jam nyata + 1) supaya pembulatan
// dt = (t − lastT) / 1000 sama di tiap muat → laga berbenih deterministik (kentongan → gelombang tidak bergeser 1 frame).
//   Pasang sekali per muat halaman SETELAH game sampai di menu. Isi window.__P:
//   - waktu virtual (pola vwaktu.js): requestAnimationFrame & performance.now beku di antara langkah; tiap langkah
//     menjalankan frame game sekali (termasuk render). __P.step(n) → n frame berselang 1000/hz ms.
//     __P.rec = [] → ms CPU nyata per frame (callback rAF) dicatat; __P.real() = jam nyata.
//   - pengatur kualitas dimatikan (gov.tick active=false) dan tingkat dipaksa (HANDOFF §66).
//   - perangkap: window.__LOGS (serve) + __P.errs() (galat callback rAF).
//   - pembantu: key(code, down), tap(code), at(x, y, yaw), face(x, y), ronda(), mates(fn), z(), door(k), cnt
if (window.__P) return 'sudah terpasang';
const G = window.__G;
const HZ = +(ARGS[0] || 30), STEP = +(ARGS[1] || 0);
const realRaf = window.requestAnimationFrame.bind(window), realCancel = window.cancelAnimationFrame.bind(window), realNow = performance.now.bind(performance);
const P = { t: realNow(), q: [], ids: 1e7, dt: 1000 / HZ, frames: 0, errors: 0, rec: null, onFrame: null, real: realNow };
window.requestAnimationFrame = (cb) => { const id = ++P.ids; P.q.push({ id, cb }); return id; };
window.cancelAnimationFrame = (id) => { const i = P.q.findIndex((e) => e.id === id); if (i >= 0) P.q.splice(i, 1); else realCancel(id); };
// P.realClk: di dalam satu frame jam berjalan nyata (dibatasi 0,9 × selang frame, tetap monoton) — untuk loop berbatas waktu
// (interiors BUILD_MS 1,5 ms) saat mengukur jumlah frame; bawaan beku (loop berbatas antrean selesai dalam satu frame)
P.realClk = false; P.fr0 = realNow();
performance.now = () => (P.realClk ? P.t + Math.min(realNow() - P.fr0, P.dt * 0.9) : P.t);
await new Promise((r) => setTimeout(r, 150));
P.t = realNow() < 1048576 - 5000 ? 1048576 : Math.max(P.t, realNow()) + 1;
P.step = async (n = 1, dt = P.dt) => {
  for (let i = 0; i < n; i++) {
    P.t += dt;
    const cur = P.q; P.q = [];
    const r0 = realNow();
    P.fr0 = r0;
    for (const e of cur) { try { e.cb(P.t); } catch (err) { P.errors++; console.error(err); } }
    if (P.rec) P.rec.push(realNow() - r0);
    P.frames++;
    if (P.onFrame) { try { P.onFrame(); } catch (err) { P.errors++; console.error(err); } }
    if ((i & 7) === 7) await new Promise((r) => setTimeout(r, 0));
  }
  return P.t;
};
P.until = async (cond, n = 600) => { for (let i = 0; i < n; i++) { if (cond()) return i; await P.step(1); } return -1; };
P.sec = (s) => P.step(Math.round(s * HZ));
// pengatur kualitas mati, tingkat tetap
if (G.gov && !G.gov.__off) { const tk = G.gov.tick; G.gov.tick = (a, b) => tk(a, b, false); G.gov.__off = true; G.gov.force(STEP, 0); }
P.key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
P.tap = async (code, frames = 2) => { P.key(code, true); await P.step(frames); P.key(code, false); await P.step(1); };
P.at = (x, y, yaw = null, pitch = -0.05) => {
  const me = G.me;
  me.state = 'ground'; me.grounded = true; me.vy = 0; me.pos.set(x, 0, -y); me.vel.set(0, 0);
  G.player.st.floorY = 0;
  if (yaw !== null) { G.player.st.yaw = yaw; G.player.st.pitch = pitch; }
};
P.yawTo = (x0, y0, x1, y1) => Math.atan2(x1 - x0, -(y1 - y0));
P.face = (x, y) => { const me = G.me; G.player.st.yaw = P.yawTo(me.pos.x, -me.pos.z, x, y); };
P.errs = () => ({ logs: (window.__LOGS || []).length, rafErr: P.errors, list: (window.__LOGS || []).slice(-8) });
// mulai laga Ronda (localStorage royale.mode = ronda sebelum muat) dan lewati pembuka sampai kentongan
P.ronda = async () => {
  if (G.phase === 'menu') { G.startMatch(); await P.step(3); }
  await P.until(() => G.M && G.M.st && G.M.st.state !== 'siap', 400);
  return G.M.st.state;
};
P.S = () => G.M.st;
P.mates = () => G.agents.filter((a) => !a.isPlayer && a.i < 3);
P.zs = () => G.agents.filter((a) => a.z && a.alive && a.state === 'ground');
// rekan disingkirkan dari uji: otak kosong, dipindah ke barat arena, kebal
P.parkMates = (pos = [[-236, 806], [-236, 803], [-236, 800]]) => {
  P.mates().forEach((h, i) => {
    h.brain = (b) => { const a = b.ai; a.target = null; a.mode = 'roam'; a.goal = null; a.nav = null; a.route = null; a.losOk = false; a.tac = null; };
    h.pos.set(pos[i][0], 0, -pos[i][1]); h.vel.set(0, 0); h.hp = 1e6;
    const a = h.ai; a.target = null; a.mode = 'roam'; a.goal = null; a.nav = null; a.route = null; a.losOk = false;
  });
};
P.door = (k) => G.col.doors.find((D) => D.b === 783 && D.k === k); // 0 = utara, 1 = selatan
P.inner = (D, v) => [D.x + D.nx * (D.T + v), D.y + D.ny * (D.T + v)]; // titik v m di dalam muka dalam pintu
// pemain kebal (darah dipulihkan tiap frame) — hanya bila P.god
P.god = false;
const hook = () => { if (P.god && G.me.alive) G.me.hp = 100; };
const prevOn = P.onFrame;
P.onFrame = () => { hook(); if (P.user) P.user(); };
P.user = null;
// kamera bebas: P.cam = { x, y, h, tx, ty, th } (data) menimpa kamera pemain setelah player.update; null = kamera pemain
P.cam = null;
if (!G.player.__pwrap) {
  const PL = G.player, orig = PL.update;
  PL.update = function (dt, now) {
    const v = orig.call(this, dt, now), c = P.cam;
    if (!c) return v;
    const cam = G.camera, dx = c.tx - c.x, dz = -(c.ty - c.y), dy = c.th - c.h;
    cam.position.set(c.x, c.h, -c.y); cam.rotation.order = 'YXZ'; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz) + Math.PI, 0);
    return { fp: false, scoped: false };
  };
  PL.__pwrap = true;
}
// HUD disembunyikan untuk potret bersih (true) atau ditampilkan (false)
P.hud = (off) => {
  let el = document.getElementById('__phud');
  if (off && !el) { el = document.createElement('style'); el.id = '__phud'; el.textContent = '#hud, .h-fps, [class^=h-], .m-marks { visibility: hidden !important; }'; document.head.appendChild(el); }
  if (!off && el) el.remove();
};
window.__P = P;
return { ok: true, hz: HZ, step: G.gov ? G.gov.step : null };
