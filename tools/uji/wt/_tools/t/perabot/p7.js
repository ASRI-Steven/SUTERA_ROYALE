// P7: sekat dalam. Kamar tidur #783 disekat: celah ruang tamu↔kamar (sekat timur–barat) disumbat meja kerja, celah
// dapur↔kamar (sekat utara–selatan) disumbat rak — keduanya diletakkan alat uji (moveFurn + refresh + S.moved, HP jenis),
// sumbu w sejajar sekat. Kedua pintu luar dibuka. Pemain kebal di kamar tidur, tidak menembak; rekan diparkir.
// Gelombang berjalan biasa. Diukur per Terjangkit: menempel (≤ 0,55 m dari persegi, laju < 0,6, di dalam rumah) → pukulan
// pertama ke perabot itu; macet > 12 dtk di dalam rumah (ukuran laga.js); yang sampai ≤ 1,5 m dari pemain dibunuh.
// cdp run p7.js [detik=90]
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k), N = P.door(0), SD = P.door(1);
const SEC = +(ARGS[0] || 90);
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
const tp = async (f, x, y, rot) => { if (!f.p0) f.p0 = [f.x, f.y, f.rot]; f.x = x; f.y = y; f.rot = rot; const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); I.refresh(783); await P.step(2); };
// ruas (x0, y0)→(x1, y1) memotong persegi f diperlebar m? (sama dengan blocker ronda.js)
const segHit = (f, x0, y0, x1, y1, m) => {
  const c = Math.cos(f.rot), s = Math.sin(f.rot), hw = f.w / 2 + m, hd = f.d / 2 + m;
  const loc = (x, y) => { const dx = x - f.x, dy = y - f.y; return [dx * c + dy * s, dy * c - dx * s]; };
  const [ax, ay] = loc(x0, y0), [bx, by] = loc(x1, y1);
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-(bx - ax), ax + hw], [bx - ax, hw - ax], [-(by - ay), ay + hd], [by - ay, hd - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
};
const rd = (f, x, y) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), dx = x - f.x, dy = y - f.y, hd = f.d / 2; return Math.hypot(Math.max(Math.abs(dx * c + dy * s) - f.w / 2, 0), Math.max(Math.abs(dy * c - dx * s) - hd, 0)); };
await P.ronda();
P.parkMates(); P.god = true; P.user = killZ;
// kedua pintu luar dibuka dari dalam
for (const D of [N, SD]) { P.at(D.x + D.nx * 1.5, D.y + D.ny * 1.5); await P.step(1); col.setDoor(D, true, null, G.now, G.me); await P.step(12); }
// celah 1 (sekat ruang tamu–kamar, a (-173,35, 803,11) → b (-163,35, 804,01), celah 5,77–7,17 m): meja kerja di sisi kamar
const desk = F('desk'), shelf = F('shelf');
{
  const ax = -173.35, ay = 803.11, L = Math.hypot(10, 0.9), ux = 10 / L, uy = 0.9 / L, t = (5.77 + 7.17) / 2, cx = ax + ux * t, cy = ay + uy * t, nx = -uy, ny = ux; // n ke utara
  await tp(desk, cx - nx * (0.06 + desk.d / 2 + 0.02), cy - ny * (0.06 + desk.d / 2 + 0.02), Math.atan2(uy, ux));
}
// celah 2 (sekat dapur–kamar, a (-168,35, 803,56) → b (-167,6, 795,75), celah 1,61–3,01 m): rak di sisi kamar
{
  const ax = -168.35, ay = 803.56, dx = 0.75, dy = -7.81, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, t = (1.61 + 3.01) / 2, cx = ax + ux * t, cy = ay + uy * t, nx = -uy, ny = ux; // n ke timur
  await tp(shelf, cx + nx * (0.06 + shelf.d / 2 + 0.02), cy + ny * (0.06 + shelf.d / 2 + 0.02), shelf.rot);
}
for (const [f, hp] of [[desk, 60], [shelf, 70]]) { f.hp = hp; S().moved.add(f); }
const me = [-166.0, 800.5];
P.at(me[0], me[1], P.yawTo(me[0], me[1], -166.9, 803.7), 0);
await P.step(3);
const cells = { meNav: nav.blockedAt ? nav.blockedAt(me[0], me[1], 0) : null, pathN: !!nav.path(N.x + N.nx * 1.5, N.y + N.ny * 1.5, me[0], me[1], 9000, 0), pathS: !!nav.path(SD.x + SD.nx * 1.5, SD.y + SD.ny * 1.5, me[0], me[1], 9000, 0) };
// pemantau
const zk = new Map(), rows = [], hp0 = new Map([[desk, desk.hp], [shelf, shelf.hp]]);
let stuck = 0, killedNear = 0, insideMax = 0;
const stuckList = [];
const obs = [desk, shelf];
P.user = () => {
  const now = G.now;
  let n = 0;
  for (const z of G.agents) {
    if (!z.z) continue;
    if (!z.alive || z.state !== 'ground') { zk.delete(z); continue; }
    const x = z.pos.x, y = -z.pos.z, inH = col.inBuilding(x, y) === 783;
    if (inH) n++;
    let k = zk.get(z);
    if (!k) { k = { x, y, t: now, hit: false, press: new Map(), bashF: new Map(), first: new Map() }; zk.set(z, k); }
    for (const f of obs) {
      if (f.gone) continue;
      // menempel = syarat deteksi (§3.4, laju 1,0 = BLK_V ronda.js) terpenuhi ≥ 0,3 dtk berturut-turut (sentuhan satu frame
      // lalu lari tidak dihitung); sentuhan pertama dicatat terpisah (touch)
      const t = z.ai && z.ai.target, on = inH && t && rd(f, x, y) <= 0.55 && (z.moveSpeed || 0) < 1.0 && segHit(f, x, y, t.pos.x, -t.pos.z, 0.35);
      if (!k.touch) k.touch = new Map(), k.run = new Map();
      if (on && !k.touch.has(f)) k.touch.set(f, now);
      if (on) { if (!k.run.has(f)) k.run.set(f, now); } else k.run.delete(f);
      if (!k.press.has(f) && k.run.has(f) && now - k.run.get(f) >= 0.3 - 1e-6) k.press.set(f, k.run.get(f));
      if (k.press.has(f) && !k.first.has(f) && k.trace && k.trace.length < 60 && f === k.tf) k.trace.push([+(now - k.press.get(f)).toFixed(2), +rd(f, x, y).toFixed(2), +(z.moveSpeed || 0).toFixed(2), +(z.blkT || 0).toFixed(1), z.bashF ? 1 : 0, z.ai.nav ? z.ai.nav.kind : null, +(z.ai.stuckT || 0).toFixed(2)]);
      if (k.press.has(f) && !k.trace) { k.trace = []; k.tf = f; }
      if (z.bashF === f && !k.bashF.has(f)) k.bashF.set(f, now);
    }
    if (Math.hypot(x - me[0], y - me[1]) < 1.5) { G.kill(z, null, null, 'body'); killedNear++; zk.delete(z); continue; }
    // macet (laga.js): tidak berpindah 1,5 m selama 12 dtk, tidak mendobrak, sasaran > 2,5 m
    if (Math.hypot(x - k.x, y - k.y) > 1.5) { k.x = x; k.y = y; k.t = now; k.hit = false; }
    else if (z.bash || z.bashF) k.t = now;
    else if (inH && !k.hit && now - k.t > 12) { k.hit = true; stuck++; if (stuckList.length < 10) stuckList.push([+now.toFixed(1), +x.toFixed(1), +y.toFixed(1), z.z]); }
  }
  insideMax = Math.max(insideMax, n);
  // pukulan pertama per perabot per Terjangkit: HP turun saat Terjangkit itu memegang bashF ke perabot
  for (const f of obs) {
    const h = f.hp ?? 0;
    if (h < hp0.get(f) || (f.gone && hp0.get(f) > 0)) {
      for (const [z, k] of zk) if (z.bashF === f && !k.first.has(f)) { k.first.set(f, now); const p = k.press.get(f); rows.push({ f: f.kind, press: p !== undefined ? +(now - p).toFixed(2) : null, touch: k.touch && k.touch.has(f) ? +(now - k.touch.get(f)).toFixed(2) : null, bashF: k.bashF.has(f) ? +(now - k.bashF.get(f)).toFixed(2) : null, trace: k.tf === f ? k.trace.filter((r, i) => i % 3 === 0) : null }); }
      hp0.set(f, f.gone ? 0 : h);
    }
  }
};
const t0 = G.now;
const log = [];
for (let s = 0; s < SEC; s += 5) {
  await P.sec(5);
  log.push([s + 5, S().state, P.zs().length, desk.gone ? 'hancur' : desk.reyot ? 'reyot' : desk.hp, shelf.gone ? 'hancur' : shelf.reyot ? 'reyot' : shelf.hp]);
}
return {
  cells, rows, stuck, stuckList, killedNear, insideMax, relocated: S().relocated, plugHits: S().plugHits, furnBroken: S().furnBroken,
  desk: { hp: desk.hp, reyot: !!desk.reyot, gone: !!desk.gone, pos: [+desk.x.toFixed(2), +desk.y.toFixed(2)] }, shelf: { hp: shelf.hp, reyot: !!shelf.reyot, gone: !!shelf.gone, pos: [+shelf.x.toFixed(2), +shelf.y.toFixed(2)] },
  log, s: +(G.now - t0).toFixed(1), errs: P.errs(),
};
