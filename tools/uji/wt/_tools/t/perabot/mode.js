// P11: asap mode lain (Tarung Bebas / Gardu): mulai laga, jalan N detik dengan pemain menembak lawan terdekat yang
// terlihat (≤ 60 m; amunisi diisi alat uji), lalu laporkan fase, mode, kill, galat. cdp run mode.js [detik=60]
const P = window.__P, G = window.__G;
const SEC = +(ARGS[0] || 60);
if (G.phase === 'menu') { G.startMatch(); await P.step(3); }
const mode = G.M && G.M.id;
const W = G.player;
P.user = () => {
  const me = G.me;
  if (!me.alive || me.down || G.phase !== 'play') { W.st.firing = false; return; }
  for (const k of Object.keys(me.ammo)) if (me.ammo[k] < 300) me.ammo[k] = 300;
  const ex = me.pos.x, ey = -me.pos.z, eh = me.pos.y + 1.55;
  let best = null, bd = 60;
  for (const z of G.agents) {
    if (z === me || !z.alive || z.state !== 'ground' || z.down) continue;
    if (me.team !== undefined && z.team === me.team) continue;
    const d = Math.hypot(z.pos.x - ex, -z.pos.z - ey);
    if (d >= bd || !G.col.los(ex, ey, eh, z.pos.x, -z.pos.z, z.pos.y + 1.2)) continue;
    bd = d; best = z;
  }
  if (!best) { W.st.firing = false; return; }
  const dx = best.pos.x - ex, dy = -best.pos.z - ey, dh = best.pos.y + 1.15 - eh;
  W.st.yaw = Math.atan2(dx, -dy); W.st.pitch = Math.atan2(dh, Math.hypot(dx, dy));
  const w = W.weapon && W.weapon();
  if (w && w.inst && w.inst.mag === 0 && !W.st.reloadEnd) { P.key('KeyR'); P.key('KeyR', false); }
  W.st.firing = true;
};
P.rec = [];
const t0 = G.now, k0 = G.kills ? G.kills.length || 0 : 0;
await P.sec(SEC);
P.user = null; W.st.firing = false;
const ms = P.rec.slice().sort((a, b) => a - b); P.rec = null;
const st = G.M && G.M.st;
return {
  mode, modeId: G.modeId, phase: G.phase, s: +(G.now - t0).toFixed(1), alive: G.me.alive,
  kills: G.stat ? { kills: G.stat.kills, damage: Math.round(G.stat.damage || 0) } : null,
  st: st ? Object.fromEntries(Object.entries(st).filter(([k, v]) => typeof v !== 'object').slice(0, 12)) : null,
  ms: { med: +ms[ms.length >> 1].toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2) },
  errs: P.errs(),
};
