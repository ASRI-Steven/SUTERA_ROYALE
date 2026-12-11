// Catat panggilan combat.fire selama ARGS[0] frame (frame, indeks penembak, asal x/z, arah x) → bandingkan main vs cabang.
const G = window.__G, P = window.__P, n = +(ARGS[0] || 60), log = [];
const f = G.combat.fire;
G.combat.fire = function (b, o, d, ...r) { log.push([P.frames, G.agents.indexOf(b), +o.x.toFixed(3), +o.z.toFixed(3), +d.x.toFixed(4)]); return f.call(this, b, o, d, ...r); };
for (let i = 0; i < n; i++) await P.step(1);
G.combat.fire = f;
return { n: log.length, hpos: window.__U.posHash(), log: log.slice(0, 12) };
