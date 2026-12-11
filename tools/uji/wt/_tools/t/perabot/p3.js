// P3: pegang & geser lemari #783 (ketuk F, tahan 0,4 dtk, W 3 dtk, W sampai terhalang, S, lepas). Terjangkit dibunuh begitu
// muncul (uji tanpa gangguan), rekan diparkir. cdp run p3.js [fase]: a = siapkan + jalankan semua; potret oleh shell di sela.
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, F = G.env.furniture;
const S = () => G.M.st, f = H.furn.find((o) => o.kind === 'wardrobe');
const ph = ARGS[0] || 'a';
const R = window.__R3 || (window.__R3 = {});
const pos = () => [+(f.x).toFixed(3), +(f.y).toFixed(3)];
const mePos = () => [+G.me.pos.x.toFixed(3), +(-G.me.pos.z).toFixed(3)];
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
if (ph === 'a') {
  await P.ronda();
  P.parkMates();
  P.user = killZ;
  P.god = true;
  // pemain 1,0 m di utara muka utara lemari, menghadap lemari
  const ux = Math.cos(f.rot), uy = Math.sin(f.rot), cx = f.x - ux * f.w / 2, cy = f.y - uy * f.w / 2;
  P.at(cx - ux * 1.0, cy - uy * 1.0, P.yawTo(cx - ux * 1.0, cy - uy * 1.0, f.x, f.y), -0.25);
  await P.step(5);
  R.pre = { f: pos(), me: mePos(), state: S().state, prompt: G.M.prompt(), lock: G.M.lock(), items: F.stats.items };
  // ketuk F (2 frame)
  const doors0 = G.col.doors.filter((D) => D.b === 783).map((D) => D.open);
  await P.tap('KeyF', 2);
  await P.step(3);
  R.tap = { grab: !!S().grab, off: !!f.off, doorsSame: JSON.stringify(G.col.doors.filter((D) => D.b === 783).map((D) => D.open)) === JSON.stringify(doors0), items: F.stats.items };
  // tahan F
  P.key('KeyF', true);
  const t0 = P.frames;
  await P.until(() => S().grab && S().grab.st === 'pegang', 60);
  R.hold = { frames: P.frames - t0, sec: +((P.frames - t0) / 30).toFixed(2), st: S().grab && S().grab.st, lock: G.M.lock(), prompt: G.M.prompt(), off: !!f.off, me: mePos(), items: F.stats.items, recs: F.stats.recs };
  return R;
}
if (ph === 'b') { // W 3 dtk
  const p0 = pos(), m0 = mePos();
  P.rec = [];
  P.key('KeyW', true);
  await P.sec(3);
  P.key('KeyW', false);
  await P.step(1);
  const p1 = pos();
  R.push = { d: +Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(3), me: +Math.hypot(mePos()[0] - m0[0], mePos()[1] - m0[1]).toFixed(3), f: p1, st: S().grab && S().grab.st, seret: S().sfx.seret, why: S().grab && S().grab.why };
  const ms = P.rec.slice().sort((a, b) => a - b); P.rec = null;
  R.push.ms = { med: +ms[ms.length >> 1].toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2), max: +ms[ms.length - 1].toFixed(2) };
  return R.push;
}
if (ph === 'c') { // W sampai terhalang
  const tok0 = S().sfx.tok, p0 = pos();
  P.key('KeyW', true);
  let k = 0; for (; k < 150; k++) { await P.step(1); if (S().sfx.tok > tok0) break; }
  const why = S().grab && S().grab.why, prompt = G.M.prompt();
  await P.sec(1.2); // tetap menekan: tok ≤ 1 per 0,5 dtk
  P.key('KeyW', false);
  await P.step(1);
  R.wall = { frames: k, moreD: +Math.hypot(pos()[0] - p0[0], pos()[1] - p0[1]).toFixed(3), why, prompt, tok: S().sfx.tok - tok0, f: pos() };
  return R.wall;
}
if (ph === 'd') { // S 1 dtk, lalu lepas F
  const p0 = pos();
  P.key('KeyS', true);
  await P.sec(1);
  P.key('KeyS', false);
  await P.step(1);
  R.pull = { d: +Math.hypot(pos()[0] - p0[0], pos()[1] - p0[1]).toFixed(3), f: pos() };
  let rec = null; const cm = F.commit; F.commit = (B) => { const r = cm(B); if (B && B.H === H) rec = r; return r; };
  P.key('KeyF', false);
  await P.step(4);
  F.commit = cm;
  let found = 0;
  if (rec) for (let o = 0; o < rec.n * 16; o += 16) if (Math.abs(rec.items[o + 4] - f.x) < 0.01 && Math.abs(rec.items[o + 6] + f.y) < 0.01) found++;
  R.drop = { grab: !!S().grab, moved: S().moved.has(f), hp: f.hp, off: !!f.off, f: pos(), pushM: +S().pushM.toFixed(3), lock: G.M.lock(), items: F.stats.items, recs: F.stats.recs, inRec: found, blockedNew: G.col.blocked(f.x, f.y, 0.3) };
  return R.drop;
}
if (ph === 'z') { R.errs = P.errs(); R.sfx = S().sfx; return R; }
