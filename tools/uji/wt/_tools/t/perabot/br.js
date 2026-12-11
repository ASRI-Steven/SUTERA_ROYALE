// Asap BR (pola integ/asap.sh + §63): terjun dari pesawat, jatuh, parasut, mendarat, berjalan, menembak 30 peluru,
// zona maju beberapa fase. PERABOT_MODE=br perabot-uji.sh br.js
const P = window.__P, G = window.__G;
const out = {};
if (G.phase === 'menu') { G.startMatch(); await P.step(3); }
out.mode = G.M.id;
await P.until(() => G.flight && G.flight.t >= G.flight.open + 1, 30 * 120);
// terjun: F di pesawat
const me = G.me;
out.plane = me.state;
await P.tap('KeyF'); await P.sec(1);
out.jumped = me.state;
// jatuh bebas lalu parasut (F), pola asap.sh: mulai dari 520 m
me.pos.y = Math.min(me.pos.y, 520);
const y0 = me.pos.y; await P.sec(4); out.fall = { state: me.state, turun: Math.round(y0 - me.pos.y) };
await P.tap('KeyF'); await P.sec(2); out.chute = me.state;
me.pos.y = Math.min(me.pos.y, 8);
await P.until(() => me.state === 'ground', 30 * 30);
out.ground = { state: me.state, y: +me.pos.y.toFixed(2) };
// jalan 3 dtk
const p0 = me.pos.clone();
P.key('KeyW'); await P.sec(3); P.key('KeyW', false); await P.step(2);
out.walk = +me.pos.distanceTo(p0).toFixed(1);
// tembak: beri senjata bila belum ada
const W = G.player;
if (!me.weapons.some((w) => w)) {
  const mod = await import('/game/loot.js');
  mod.giveWeapon(me, 'ar'); me.ammo.r556 = 300; me.ammo.r762 = 300; me.ammo.r9 = 300;
  me.cur = -1; W.select(0, true); await P.sec(1.5);
}
const w = W.weapon && W.weapon(), mag0 = w && w.inst ? w.inst.mag : null;
W.st.firing = true; await P.sec(3); W.st.firing = false; await P.step(3);
out.fire = { kind: w && w.inst ? w.inst.kind : null, mag0, mag1: w && w.inst ? w.inst.mag : null };
// zona maju
const z = G.zone, ev = [];
for (let i = 0; i < 2400; i++) { const e = z.update(0.25); if (e) ev.push(e + '@' + z.phase); }
await P.sec(2);
out.zone = { phase: z.phase, r: Math.round(z.cur.r), ev: ev.slice(0, 6) };
out.phase = G.phase;
out.errs = P.errs();
out.lulus = out.ground.state === 'ground' && out.walk > 3 && out.errs.logs === 0 && out.errs.rafErr === 0;
return out;
