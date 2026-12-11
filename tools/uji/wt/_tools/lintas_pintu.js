// Salinan lintas.js untuk hotfix pintu (+ jenis daun, tutupKarenaDaun, yield, macetDaun, unstick). Pengukur lintasan + bot diam (alat uji lokal; jalankan dengan `cdp run lintas.js <detik> [hitch]` setelah setup.js).
// - lintas: tiap frame, tiap bot `ground` di kedua ujung: ruas posisi lama → baru diuji terhadap poligon padat (dinding,
//   sekat, pintu tertutup, perabot) yang kedua ujungnya di luar poligon (pusat badan melompati benda padat).
// - diam (§33): bot hidup di darat yang berpindah < 2 m dalam jendela 10 dtk, tanpa alasan (bertarung, bertahan,
//   memulihkan, diobati, tumbang, lift, menganggur sebentar, baru membuka pintu).
// - hitch = 1: ±20 % frame diperlambat 45 ms (dt 0,05 sering terjadi, pengganti CPU throttle).
// Pemain dibiarkan di pesawat → tidak terlihat/terdengar bot.
const G = window.__G, secs = +(ARGS[0] || 60), hitch = +(ARGS[1] || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (G.phase === 'menu') { G.startMatch(); await sleep(300); }
const col = G.col, BM = G.bots, bots = BM.bots;
const rampH = (S, x, y) => Math.min(1, Math.max(0, ((x - S.ax) * S.ux + (y - S.ay) * S.uy) / S.len)) * S.h1;
const blocks = (P, x, y, ay) => { if (P.b === -1) return ay < 0.5; if (P.z0 > ay + 1.9 || P.h < ay + (P.floor !== undefined ? 0.45 : 0.35)) return false; if (P.stair && ay >= rampH(P.stair, x, y) - 0.45) return false; return true; };
const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t < 1 && u >= 0 && u <= 1; };
function cross(x0, y0, x1, y1, a0, a1) {
  let hit = null;
  col.near((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 0.5, (c) => {
    if (hit) return;
    for (const pi of c.p) {
      const P = col.polys[pi];
      if (P.b === -1 || !(P.h > -1e9) || Math.max(x0, x1) < P.x0 || Math.min(x0, x1) > P.x1 || Math.max(y0, y1) < P.y0 || Math.min(y0, y1) > P.y1) continue;
      if (!blocks(P, x0, y0, a0) || !blocks(P, x1, y1, a1) || pipF(x0, y0, P.pts) || pipF(x1, y1, P.pts)) continue;
      const a = P.pts, n = a.length >> 1;
      for (let i = 0, j = n - 1; i < n; j = i++) if (segX(x0, y0, x1, y1, a[2 * j], a[2 * j + 1], a[2 * i], a[2 * i + 1])) { hit = { b: P.b, k: P.leaf ? 'daun' : P.door ? 'pintu' : P.stair ? 'tangga' : P.win || P.bw ? 'dinding' : 'lain' }; return; }
    }
  });
  return hit;
}
const prev = new Map(), wdAt = new Map(), ex = { tutupKarenaDaun: 0, yield: 0, unstick: 0, macetDaun: 0, macetDaunEp: 0, contohMacetDaun: [] }, inMD = new Set();
const oSet = col.setDoor, oYield = col.leafYield;
col.setDoor = function (D, open, ...r) { const ok = oSet.call(this, D, open, ...r); if (ok && !open && D.open === 0 && col.leafHit === D) ex.tutupKarenaDaun++; return ok; };
const yD = new Map(); ex.yieldKm = 0; ex.yieldRumah = 0;
if (oYield) col.leafYield = function (D, ...a) { ex.yield++; if (D.bath) ex.yieldKm++; else ex.yieldRumah++; yD.set(D, (yD.get(D) || 0) + 1); return oYield.call(this, D, ...a); };
// jarak titik ke garis tengah daun terbuka pintu D (visual, sudut penuh)
const leafDist = (D, x, y) => { let best = 1e9; const hw = D.w / 2, lw = D.w / D.leaves, a = D.maxA; for (let l = 0; l < D.leaves; l++) { const hu = l ? hw : -hw, du = l ? -1 : 1; const hx = D.x + D.ux * hu + D.nx * D.T / 2, hy = D.y + D.uy * hu + D.ny * D.T / 2, dx = D.ux * du * Math.cos(a) + D.nx * D.dir * Math.sin(a), dy = D.uy * du * Math.cos(a) + D.ny * D.dir * Math.sin(a); const t = Math.max(0, Math.min(lw, (x - hx) * dx + (y - hy) * dy)); best = Math.min(best, Math.hypot(x - hx - dx * t, y - hy - dy * t)); } return best; };
const out = { frames: 0, slow: 0, lintas: 0, jenis: {}, contoh: [], botFrames: 0, ms: 0 };
const win = new Map(); // bot → { x, y, t, reason }
let diamN = 0, diamAll = 0, diamWin = 0; const diamEx = [];
const reason = (b, now) => { const a = b.ai; return a.mode === 'fight' || a.mode === 'hold' || a.mode === 'revive' || a.mode === 'down' || a.mode === 'drive' || a.mode === 'ride' || b.healEnd || b.reviving || b.down || a.lift || now < a.idleT || (a.doorAt && now - a.doorAt < 3); };
const orig = BM.update;
BM.update = function (dt, now, ...rest) {
  if (hitch && Math.random() < 0.2) { const t = performance.now(); while (performance.now() - t < 45); out.slow++; }
  for (const b of bots) if (b.alive && b.state === 'ground') prev.set(b, [b.pos.x, -b.pos.z, b.pos.y]); else prev.delete(b);
  const r = orig.call(this, dt, now, ...rest);
  const t0 = performance.now();
  out.frames++;
  for (const b of bots) {
    const p = prev.get(b);
    if (!p || !b.alive || b.state !== 'ground') { win.delete(b); continue; }
    out.botFrames++;
    const x = b.pos.x, y = -b.pos.z, L = Math.hypot(x - p[0], y - p[1]);
    if (L > 1e-4 && L < 2) { const h = cross(p[0], p[1], x, y, p[2], b.pos.y); if (h) { out.lintas++; out.jenis[h.k] = (out.jenis[h.k] || 0) + 1; if (out.contoh.length < 12) out.contoh.push(`bot${b.i} ${h.k} #${h.b} (${p[0].toFixed(1)},${p[1].toFixed(1)})→(${x.toFixed(1)},${y.toFixed(1)}) z${p[2].toFixed(1)} ${b.ai.mode}`); } }
    if (col.doorNear && b.ai.stuckT > 0.8) { const Dn = col.doorNear(x, y, b.pos.y, 1.2); if (Dn && !Dn.open) { out.pintuMacet = (out.pintuMacet || 0) + 1; } }
    { const w0 = wdAt.get(b); if (w0 !== undefined && b.ai.wdAt !== w0) ex.unstick++; wdAt.set(b, b.ai.wdAt); }
    { let md = false; if (b.ai.stuckT > 0.8) { const Dn = col.doorNear(x, y, b.pos.y, 2.6); if (Dn && Dn.open && leafDist(Dn, x, y) < 1.2) md = true; } if (md) { ex.macetDaun++; if (!inMD.has(b)) { inMD.add(b); ex.macetDaunEp++; if (ex.contohMacetDaun.length < 10) ex.contohMacetDaun.push(`bot${b.i} ${b.ai.mode} D${col.doorNear(x, y, b.pos.y, 2.6).id} (${x.toFixed(1)},${y.toFixed(1)}) z${b.pos.y.toFixed(1)}`); } } else inMD.delete(b); }
    let w = win.get(b);
    if (!w) { win.set(b, (w = { x, y, t: now, rs: false })); continue; }
    if (reason(b, now)) w.rs = true;
    if (now - w.t >= 10) {
      diamWin++;
      if (Math.hypot(x - w.x, y - w.y) < 2) { diamAll++; if (!w.rs) { diamN++; if (diamEx.length < 10) diamEx.push(`bot${b.i} ${b.ai.mode} (${x.toFixed(0)},${y.toFixed(0)}) z${b.pos.y.toFixed(1)}`); } }
      w.x = x; w.y = y; w.t = now; w.rs = false;
    }
  }
  out.ms += performance.now() - t0;
  return r;
};
// pemain tetap di pesawat (tidak terjun otomatis): kunci keadaannya tiap frame
const me = G.me, lock = () => { if (G.flight) G.flight.close = 1e9; };
const iv = setInterval(lock, 50);
const tStart = performance.now();
let upd = 0, updN = 0; const u0 = BM.update; BM.update = function (...a) { const t = performance.now(); const r = u0.apply(this, a); upd += performance.now() - t; updN++; return r; };
await sleep(secs * 1000);
BM.update = orig; clearInterval(iv); col.setDoor = oSet; if (oYield) col.leafYield = oYield;
const alive = bots.filter((b) => b.alive).length;
const solid = col.doors.filter((D) => D.lp && D.open && (Array.isArray(D.lp) ? D.lp : D.lp[D.dir] || []).some((i) => col.polys[i].h > -1e9)).length;
ex.yieldPintu = yD.size; ex.yieldTeratas = [...yD].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([D, n]) => `D${D.id}${D.bath ? 'km' : ''}#${D.b}×${n}`);
return { ...ex, daunPadat: solid, ghost: col.doors.filter((D) => D.ghost).length, pintuTerbuka: col.doors ? col.doors.filter((D) => D.open).length : null, pintuMacetFrame: out.pintuMacet || 0, detik: Math.round((performance.now() - tStart) / 1000), frames: out.frames, fps: +(out.frames / secs).toFixed(1), lambat: out.slow, botHidup: alive, botFrames: out.botFrames, lintas: out.lintas, jenis: out.jenis, contoh: out.contoh,
  diam: { jendela: diamWin, diamSemua: diamAll, tanpaAlasan: diamN, persen: +(100 * diamN / Math.max(1, diamWin)).toFixed(2), contoh: diamEx },
  botsUpdateMs: +((upd - out.ms) / Math.max(1, updN)).toFixed(3), pengukurMs: +(out.ms / Math.max(1, out.frames)).toFixed(3) };
