// Skenario palang pintu (pengganti t/u6/palang.js; HANDOFF §60/§63). cdp run palang.js
//   Butuh __P (lib.js) dan laga Ronda baru (belum dimulai). Pemain di dalam rumah depan pintu utara.
//   Hasil: poin kurang ditolak, bergerak membatalkan, tahan 2,2 dtk memalang (+120, 500 → 400), pintu berpalang tak bisa
//   dibuka, lalu satu Pejalan mendobrak: pukulan ke-n saat bilah 1 jatuh (≤ 60), palang lepas (0), pintu jebol.
const P = window.__P, G = window.__G;
const out = { steps: [] };
const log = (k, v) => out.steps.push([k, v]);
await P.ronda();
const S = P.S(), D = P.door(0);
P.parkMates();
P.god = true;
const at = P.inner(D, 0.75);
P.at(at[0], at[1], P.yawTo(at[0], at[1], D.x, D.y));
await P.step(5);
log('prompt', G.M.prompt());
// 1) poin kurang
S.pts = 50;
P.key('KeyF'); await P.sec(0.6); P.key('KeyF', false); await P.step(2);
log('poinKurang', { bar: S.bars.get(D) || 0, pts: S.pts, open: D.open });
// 2) bergerak membatalkan
S.pts = 500;
P.key('KeyF'); await P.sec(0.6);
P.at(at[0] + D.ux * 0.8, at[1] + D.uy * 0.8); await P.sec(0.4);
const holdAfterMove = !!S.hold;
P.key('KeyF', false); await P.step(2);
log('gerakBatal', { hold: holdAfterMove, bar: S.bars.get(D) || 0, open: D.open });
if (D.open) { G.col.setDoor(D, false, null, G.now, null); await P.step(2); }
// 3) tahan 2,2 dtk
P.at(at[0], at[1], P.yawTo(at[0], at[1], D.x, D.y)); await P.step(2);
P.key('KeyF'); await P.sec(2.2); P.key('KeyF', false); await P.step(2);
log('palang', { bar: S.bars.get(D) || 0, pts: S.pts, barN: S.barN, open: D.open });
// 4) pintu berpalang tak bisa dibuka (ketuk F)
await P.tap('KeyF'); await P.step(3);
log('ketukBerpalang', { open: D.open });
// 5) gelombang: satu Pejalan di luar pintu utara, pemain di dalam
await P.until(() => S.state === 'gel', 30 * 12);
let z = null;
for (let i = 0; i < 300 && !z; i++) { await P.step(1); z = P.zs()[0] || null; }
S.spawned = 8 + 6 * S.wave; // kuota habis: tidak ada Terjangkit lain
if (!z) { out.err = 'tidak ada Terjangkit'; return out; }
for (const o of P.zs()) if (o !== z) { o.hp = 0; G.kill(o, null, null, 'body'); }
z.z = 'jalan';
const zo = [D.x - D.nx * 3, D.y - D.ny * 3];
z.pos.set(zo[0], 0, -zo[1]); z.vel.set(0, 0);
Object.assign(z.ai, { nav: null, route: null, goal: null, target: null, losOk: false, mode: 'chase', stuckT: 0 });
z.bash = null; z.zGoal = null; z.zw.d = Infinity; z.zw.t = G.now;
const ev = [];
let lastHits = 0, bar1 = -1, barOff = -1, broken = -1, t0 = G.now;
for (let i = 0; i < 30 * 90; i++) {
  await P.step(1);
  const h = S.hits.get(D) || 0;
  if (h !== lastHits) {
    lastHits = h;
    const b = S.bars.get(D) || 0;
    if (bar1 < 0 && b <= 60) bar1 = h;
    if (barOff < 0 && b <= 0) barOff = h;
    ev.push([h, b, S.doors.has(D) ? S.doors.get(D) : 60]);
  }
  if (S.broken.has(D)) { broken = h; break; }
  if (!z.alive) { out.err = 'Terjangkit mati'; break; }
}
log('dobrak', { bar1, barOff, broken, s: +(G.now - t0).toFixed(1), ev });
// 6) Terjangkit masuk
let inT = -1;
const t1 = G.now;
for (let i = 0; i < 30 * 15; i++) { await P.step(1); if (G.col.inBuilding(z.pos.x, -z.pos.z) === 783 && ((z.pos.x - D.x) * D.nx + (-z.pos.z - D.y) * D.ny) > D.T + 0.4) { inT = G.now - t1; break; } }
log('masuk', { s: +inT.toFixed(2) });
// 7) palang kedua (gelombang sama) ditolak — pintu jebol: tidak bisa dipalang lagi (holdable)
out.prompt = G.M.prompt();
out.sfx = { ...S.sfx };
out.errs = P.errs();
return out;
