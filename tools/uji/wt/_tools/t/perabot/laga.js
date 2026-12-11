// Laga Ronda otomatis (pengganti mode-ronda-s/laga.js; HANDOFF §61): pemain diam di Pos Ronda, menembak Terjangkit
// terdekat yang terlihat (≤ 60 m); amunisi diisi alat uji; tanpa kebal. cdp run laga.js [maksFrame=12000] [setup.js?]
//   Dipanggil berulang sampai { done: true }: keadaan di window.__L. ARGS[1] = berkas tambahan yang sudah dimuat
//   sebagai window.__LAGA_PRE (fungsi async dipanggil sekali setelah kentongan pertama, mis. menggeser ganjal).
const P = window.__P, G = window.__G;
const MAXF = +(ARGS[0] || 12000);
let L = window.__L;
if (!L) {
  await P.ronda();
  const S = P.S();
  L = window.__L = { t0: G.now, frames: 0, ms: [], msHold: [], stuck: 0, stuckList: [], zk: new Map(), done: false, end: null, pre: null, inside: 0 };
  P.god = false;
  const post = [-165.5, 815];
  P.at(post[0] - 1.2, post[1] + 0.6, P.yawTo(post[0] - 1.2, post[1] + 0.6, -168, 804));
  if (window.__LAGA_AT) { const [x, y, fx, fy] = window.__LAGA_AT; P.at(x, y, P.yawTo(x, y, fx, fy)); } // varian: berdiri di tempat lain
  if (window.__LAGA_PRE) L.pre = await window.__LAGA_PRE();
  const W = G.player;
  P.user = () => {
    const me = G.me;
    if (!me.alive || me.down || G.phase !== 'play') { W.st.firing = false; return; }
    for (const k of Object.keys(me.ammo)) if (me.ammo[k] < 300) me.ammo[k] = 300;
    const ex = me.pos.x, ey = -me.pos.z, eh = me.pos.y + 1.55;
    let best = null, bd = 60;
    for (const z of G.agents) {
      if (!z.z || !z.alive || z.state !== 'ground') continue;
      const d = Math.hypot(z.pos.x - ex, -z.pos.z - ey);
      if (d >= bd) continue;
      if (!G.col.los(ex, ey, eh, z.pos.x, -z.pos.z, z.pos.y + 1.2)) continue;
      bd = d; best = z;
    }
    if (!best) { W.st.firing = false; return; }
    const dx = best.pos.x - ex, dy = -best.pos.z - ey, dh = best.pos.y + 1.15 - eh;
    W.st.yaw = Math.atan2(dx, -dy); W.st.pitch = Math.atan2(dh, Math.hypot(dx, dy));
    const w = W.weapon && W.weapon();
    if (w && w.inst && w.inst.mag === 0 && !W.st.reloadEnd) { P.key('KeyR'); P.key('KeyR', false); }
    W.st.firing = true;
  };
  P.rec = L.ms;
}
const S = P.S();
// macet di dalam rumah: Terjangkit hidup di #783 (lantai dasar), tidak berpindah 1,5 m selama 12 dtk, tidak mendobrak,
// dan sasaran terdekatnya > 2,5 m
const chk = () => {
  const now = G.now;
  let n = 0;
  for (const z of G.agents) {
    if (!z.z) continue;
    let k = L.zk.get(z);
    if (!z.alive || z.state !== 'ground') { if (k) L.zk.delete(z); continue; }
    const x = z.pos.x, y = -z.pos.z, inH = G.col.inBuilding(x, y) === 783;
    if (inH) n++;
    if (!k || Math.hypot(x - k.x, y - k.y) > 1.5) { L.zk.set(z, { x, y, t: now, hit: false }); continue; }
    const t = z.ai && z.ai.target, td = t ? Math.hypot(t.pos.x - x, -t.pos.z - y) : Infinity;
    if (z.bash || z.bashF || td < 2.5) { k.t = now; continue; }
    if (inH && !k.hit && now - k.t > 12) { k.hit = true; L.stuck++; if (L.stuckList.length < 12) L.stuckList.push([+now.toFixed(1), +x.toFixed(1), +y.toFixed(1), z.z]); }
  }
  L.inside = Math.max(L.inside, n);
};
let f = 0;
while (f < MAXF && G.phase === 'play') {
  await P.step(1);
  f++; L.frames++;
  if ((L.frames & 7) === 0) chk();
}
const ok = G.phase !== 'play';
if (ok && !L.end) {
  await new Promise((r) => setTimeout(r, 3500));
  const card = document.querySelector('.lb-end, #lbEnd, [data-end]');
  L.end = { phase: G.phase, wave: S.wave, cleared: S.cleared, win: S.win, title: card ? card.innerText.slice(0, 160) : null };
}
const sorted = L.ms.slice().sort((a, b) => a - b), q = (p) => +(sorted[Math.floor(sorted.length * p)] || 0).toFixed(2);
return {
  done: ok, frames: L.frames, gameS: +(G.now - L.t0).toFixed(1), state: S.state, wave: S.wave, cleared: S.cleared, killed: S.zKills,
  relocated: S.relocated, bashes: S.bashes, hits: [...S.hits.values()], broken: S.broken.size, barN: S.barN, mateKills: S.mateKills,
  stuck: L.stuck, stuckList: L.stuckList, insideMax: L.inside,
  ms: { n: sorted.length, med: q(0.5), p95: q(0.95), p99: q(0.99), max: +(sorted[sorted.length - 1] || 0).toFixed(1) },
  st: G.M.st.moved ? { moved: G.M.st.moved.size, plugs: G.M.st.plugs.size, plugN: G.M.st.plugN, plugHits: G.M.st.plugHits, furnBroken: G.M.st.furnBroken, pushM: G.M.st.pushM } : null,
  pre: L.pre, end: L.end, errs: P.errs(),
};
