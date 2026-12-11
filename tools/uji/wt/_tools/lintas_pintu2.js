// Salinan lintas_pintu.js untuk Pintu-2 (27 Nov; alat uji lokal): `cdp run lintas_pintu2.js <detik> [hitch] [benih]` setelah setup.js
// (lintas_pintu2.sh menyiapkan halaman: benih + royale.diff 'hard' sejak dokumen dimuat). Jalan di main, hotfix, pintu2: hanya
// keadaan publik + pengait bila ada (col.leafYield, col.leafHit, D.lp, ai.leafGo, ai.leafFail).
// Tambahan dari lintas_pintu.js:
//  - benih (ARGS[2]): Math.random diganti PRNG berbenih tepat sebelum G.startMatch() (jalur pesawat, titik terjun); jarahan awal
//    dibuat saat halaman dimuat (main.js loot.scatter), jadi lintas_pintu2.sh memasang benih yang sama sejak dokumen dimuat.
//    sidik = jalur pesawat + jumlah & hash jarahan awal (harus sama antarvarian untuk benih yang sama);
//  - semua hitungan juga per 1 juta botFrames (perJuta);
//  - yield dirinci: sisi (busur/belakang), ujung buntu (uji W1/W2 Langkah 4), pembuka (ai.doorLast === D), mode, km;
//  - tutupDaun (tutup berhasil saat col.leafHit === D), kitar / kitarGagal / kitarPembuka (ai.leafGo, ai.leafFail);
//  - unstickDaun: unstick yang ≤ 2 dtk sebelumnya pusat botnya ≤ 0,45 m dari garis daun pintu terbuka (geometri visual);
//  - tindihDaun: episode pusat bot < 0,25 m dari garis daun pintu terbuka yang daunnya TIDAK padat; rincian yield (≤ 2 dtk
//    setelah yield), tunda (≤ 2 dtk setelah dibuka), lain — ukuran langsung "bot menembus daun";
//  - gantiCepat (pintu digerakkan lagi < 1,2 dtk), bukaUlang3 (dibuka ≤ 3 dtk setelah ditutup), lewat pembungkus col.setDoor;
//  - daunLuar (pintu rumah terbuka ber-dir −1 di akhir), pintuMacet episode + contoh (bot, pintu, mode).
// Pemain dibiarkan di pesawat → tidak terlihat/terdengar bot. hitch = 1: ±20 % frame diperlambat 45 ms.
const G = window.__G, secs = +(ARGS[0] || 60), hitch = +(ARGS[1] || 0), seed = ARGS[2] !== undefined && ARGS[2] !== '' ? +ARGS[2] : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mul32 = (s0) => { let s = s0 | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hrnd = mul32(424242); // hambatan: PRNG sendiri, tidak memakan aliran benih
const rnd0 = Math.random;
let sidik = null;
if (G.phase === 'menu') {
  if (seed !== null) Math.random = mul32(seed * 7919 + 17);
  G.startMatch();
  const f = G.flight, it = G.loot && G.loot.items;
  let h = 2166136261; const mix = (v) => { h = Math.imul(h ^ (v | 0), 16777619); };
  if (it) for (const q of it) { mix(Math.round(q.x * 100)); mix(Math.round(q.y * 100)); for (let k = 0; k < q.type.length; k++) mix(q.type.charCodeAt(k)); }
  sidik = { benih: seed, pesawat: f ? [f.A.map((v) => +v.toFixed(1)), f.B.map((v) => +v.toFixed(1))] : null, jarahan: it ? it.length : null, jarahanHash: (h >>> 0).toString(16) };
  await sleep(300);
}
const col = G.col, BM = G.bots, bots = BM.bots;
const { createNav } = await import('./game/nav.js');
const nav = createNav(col, null); // uji ujung buntu W1/W2 (sama dengan nav bot: pintu & daun diabaikan)
const lvOf = (b) => (b.pos.y > 4.5 ? b.pos.y : b.pos.y > 2 ? 3.3 : 0); // = bots.js lvOf (HOUSE.floor2 3,3)
const rampH = (S, x, y) => Math.min(1, Math.max(0, ((x - S.ax) * S.ux + (y - S.ay) * S.uy) / S.len)) * S.h1;
const blocks = (P, x, y, ay) => { if (P.b === -1) return ay < 0.5; if (P.z0 > ay + 1.9 || P.h < ay + (P.floor !== undefined ? 0.45 : 0.35)) return false; if (P.stair && ay >= rampH(P.stair, x, y) - 0.45) return false; return true; };
const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t < 1 && u >= 0 && u <= 1; };
const ptSeg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const polyD = (x, y, a) => { let b = 1e9; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) b = Math.min(b, ptSeg(x, y, a[2 * j], a[2 * j + 1], a[2 * i], a[2 * i + 1])); return b; };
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
const leafList = (D) => (Array.isArray(D.lp) ? D.lp : D.lp ? D.lp[D.dir] || [] : []);
const solidOf = (D) => leafList(D).some((i) => col.polys[i].h > -1e9);
// jarak titik ke garis tengah daun terbuka pintu D (visual, sudut penuh; = lintas_pintu.js)
const leafDist = (D, x, y) => { let best = 1e9; const hw = D.w / 2, lw = D.w / D.leaves, a = D.maxA; for (let l = 0; l < D.leaves; l++) { const hu = l ? hw : -hw, du = l ? -1 : 1; const hx = D.x + D.ux * hu + D.nx * D.T / 2, hy = D.y + D.uy * hu + D.ny * D.T / 2, dx = D.ux * du * Math.cos(a) + D.nx * D.dir * Math.sin(a), dy = D.uy * du * Math.cos(a) + D.ny * D.dir * Math.sin(a); const t = Math.max(0, Math.min(lw, (x - hx) * dx + (y - hy) * dy)); best = Math.min(best, Math.hypot(x - hx - dx * t, y - hy - dy * t)); } return best; };
// kisi pintu 4 m (tengah celah) untuk mencari daun terbuka di dekat bot
const DG = new Map(), dk = (cx, cy) => (cx + 4096) * 8192 + (cy + 4096);
for (const D of col.doors) { const k = dk(Math.floor(D.x / 4), Math.floor(D.y / 4)); (DG.get(k) || DG.set(k, []).get(k)).push(D); }
function nearLeaf(x, y, z) { // daun pintu terbuka terdekat (jarak garis visual) → [D, d]
  let bD = null, bd = 1e9;
  const cx = Math.floor(x / 4), cy = Math.floor(y / 4);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = DG.get(dk(cx + i, cy + j)); if (L) for (const D of L) { if (!D.open || Math.abs(z - D.z) > 1.2) continue; const d = leafDist(D, x, y); if (d < bd) { bd = d; bD = D; } } }
  return [bD, bd];
}
const prev = new Map(), wdAt = new Map(), inMD = new Set();
const ex = { tutupKarenaDaun: 0, tutupDaun: 0, yield: 0, yieldKm: 0, yieldRumah: 0, unstick: 0, unstickDaun: 0, macetDaun: 0, macetDaunEp: 0, macetRinci: {}, contohMacetDaun: [],
  tindihDaun: 0, tindihFrame: 0, tindihRinci: { yield: 0, tunda: 0, lain: 0 }, contohTindih: [], kitar: 0, kitarGagal: 0, kitarPembuka: 0, kitarDoorLast: 0,
  gantiCepat: 0, bukaUlang3: 0, dibuka: 0, ditutup: 0, pintuMacetEp: 0, contohPintuMacet: [],
  yieldRinci: { busur: 0, belakang: 0, buntu: 0, bisaKitar: 0, pembuka: 0, bukanPembuka: 0, pembukaAsli: 0, km: 0, rumah: 0, tanpaBot: 0, mode: {}, contoh: [] } };
const yD = new Map(), yT = new Map(), opT = new Map(), opBy = new Map(), lastMove = new Map(), lastClose = new Map();
const nearLeafT = new Map(), tdD = new Map(), pmD = new Map(), lgPrev = new Map(), lfPrev = new Map();
const oSet = col.setDoor, oYield = col.leafYield;
col.setDoor = function (D, open, agents, nowA, opener, ...r) {
  const was = D.open, t = G.now;
  const ok = oSet.call(this, D, open, agents, nowA, opener, ...r);
  if (ok && !open && was && col.leafHit === D) { ex.tutupKarenaDaun++; ex.tutupDaun++; }
  if (ok && !!was !== !!open) {
    const lm = lastMove.get(D); if (lm !== undefined && t - lm < 1.2) ex.gantiCepat++; lastMove.set(D, t);
    if (open) { const lc = lastClose.get(D); if (lc !== undefined && t - lc <= 3) ex.bukaUlang3++; opT.set(D, t); opBy.set(D, opener || null); ex.dibuka++; }
    else { lastClose.set(D, t); ex.ditutup++; }
  }
  return ok;
};
function yieldWho(D) { // bot yang memicu yield: leafT > 0,7 (leafBlock hotfix & pintu2 memanggil leafYield sebelum leafT dinolkan), terdekat
  let bb = null, bd = 3;
  for (const b of bots) { if (!b.alive || b.state !== 'ground' || !(b.ai.leafT > 0.7)) continue; const d = Math.hypot(b.pos.x - D.x, -b.pos.z - D.y); if (d < bd) { bd = d; bb = b; } }
  return bb;
}
function yieldClass(D) {
  const R = ex.yieldRinci, b = yieldWho(D);
  if (!b) { R.tanpaBot++; return; }
  const x = b.pos.x, y = -b.pos.z;
  let P = null, pd = 1e9;
  for (const i of leafList(D)) { const Q = col.polys[i], d = pipF(x, y, Q.pts) ? 0 : polyD(x, y, Q.pts); if (d < pd) { pd = d; P = Q; } }
  if (!P) { R.tanpaBot++; return; }
  const a = P.pts, ddx = a[2] - a[0], ddy = a[3] - a[1], L = Math.hypot(ddx, ddy), dx = ddx / L, dy = ddy / L, nnx = a[6] - a[0], nny = a[7] - a[1], nl = Math.hypot(nnx, nny), nx = nnx / nl, ny = nny / nl;
  const c1x = (a[2] + a[4]) / 2, c1y = (a[3] + a[5]) / 2, ob = (x - a[0]) * nx + (y - a[1]) * ny - 0.035, s = ob > 0 ? 1 : -1, z = b.pos.y, lv = lvOf(b);
  const W1x = c1x + (dx + nx * s) * 0.42, W1y = c1y + (dy + ny * s) * 0.42, W2x = c1x + (dx - nx * s) * 0.42, W2y = c1y + (dy - ny * s) * 0.42;
  const ok = !col.blocked(W1x, W1y, 0.3, z) && !col.blocked(W2x, W2y, 0.3, z) && nav.segFree(x, y, W1x, W1y, 0.2, lv) && nav.segFree(W1x, W1y, W2x, W2y, 0.25, lv);
  R[ob > 0 ? 'belakang' : 'busur']++; R[ok ? 'bisaKitar' : 'buntu']++; R[b.ai.doorLast === D ? 'pembuka' : 'bukanPembuka']++; if (opBy.get(D) === b) R.pembukaAsli++;
  R[D.bath ? 'km' : 'rumah']++; R.mode[b.ai.mode] = (R.mode[b.ai.mode] || 0) + 1;
  if (R.contoh.length < 12) R.contoh.push(`bot${b.i} D${D.id}${D.bath ? 'km' : ''} ${ob > 0 ? 'belakang' : 'busur'} ${ok ? 'bisaKitar' : 'buntu'} ${b.ai.mode}${b.ai.doorLast === D ? ' pembuka' : ''}`);
}
if (oYield) col.leafYield = function (D, ...a) { ex.yield++; if (D.bath) ex.yieldKm++; else ex.yieldRumah++; yD.set(D, (yD.get(D) || 0) + 1); if (D.open && solidOf(D)) yieldClass(D); const r = oYield.call(this, D, ...a); yT.set(D, G.now); return r; };
const out = { frames: 0, slow: 0, lintas: 0, jenis: {}, contoh: [], botFrames: 0, ms: 0, pintuMacet: 0 };
const win = new Map(); // bot → { x, y, t, reason }
let diamN = 0, diamAll = 0, diamWin = 0; const diamEx = [];
const reason = (b, now) => { const a = b.ai; return a.mode === 'fight' || a.mode === 'hold' || a.mode === 'revive' || a.mode === 'down' || a.mode === 'drive' || a.mode === 'ride' || b.healEnd || b.reviving || b.down || a.lift || now < a.idleT || (a.doorAt && now - a.doorAt < 3); };
const orig = BM.update;
BM.update = function (dt, now, ...rest) {
  if (hitch && hrnd() < 0.2) { const t = performance.now(); while (performance.now() - t < 45); out.slow++; }
  for (const b of bots) if (b.alive && b.state === 'ground') prev.set(b, [b.pos.x, -b.pos.z, b.pos.y]); else prev.delete(b);
  const r = orig.call(this, dt, now, ...rest);
  const t0 = performance.now();
  out.frames++;
  for (const b of bots) {
    const p = prev.get(b);
    if (!p || !b.alive || b.state !== 'ground') { win.delete(b); tdD.delete(b); pmD.delete(b); continue; }
    out.botFrames++;
    const x = b.pos.x, y = -b.pos.z, L = Math.hypot(x - p[0], y - p[1]);
    if (L > 1e-4 && L < 2) { const h = cross(p[0], p[1], x, y, p[2], b.pos.y); if (h) { out.lintas++; out.jenis[h.k] = (out.jenis[h.k] || 0) + 1; if (out.contoh.length < 12) out.contoh.push(`bot${b.i} ${h.k} #${h.b} (${p[0].toFixed(1)},${p[1].toFixed(1)})→(${x.toFixed(1)},${y.toFixed(1)}) z${p[2].toFixed(1)} ${b.ai.mode}`); } }
    // pintu tertutup macet (bingkai + episode)
    { let Dm = null; if (col.doorNear && b.ai.stuckT > 0.8) { const Dn = col.doorNear(x, y, b.pos.y, 1.2); if (Dn && !Dn.open) Dm = Dn; }
      if (Dm) { out.pintuMacet++; if (pmD.get(b) !== Dm) { pmD.set(b, Dm); ex.pintuMacetEp++; if (ex.contohPintuMacet.length < 10) ex.contohPintuMacet.push(`bot${b.i} D${Dm.id}${Dm.bath ? 'km' : ''} ${b.ai.mode} (${x.toFixed(1)},${y.toFixed(1)})`); } } else pmD.delete(b); }
    // daun terbuka terdekat: unstickDaun (≤ 0,45 m) dan tindihDaun (< 0,25 m, daun tidak padat)
    const [LD, ld] = nearLeaf(x, y, b.pos.y);
    if (ld <= 0.45) nearLeafT.set(b, now);
    { const tD = LD && ld < 0.25 && !solidOf(LD) ? LD : null, cur = tdD.get(b);
      if (tD) { ex.tindihFrame++; if (cur !== tD) { tdD.set(b, tD); ex.tindihDaun++; const yt = yT.get(tD), ot = opT.get(tD), k = yt !== undefined && now - yt <= 2 ? 'yield' : ot !== undefined && now - ot <= 2 ? 'tunda' : 'lain'; ex.tindihRinci[k]++; if (ex.contohTindih.length < 12) ex.contohTindih.push(`bot${b.i} D${tD.id}${tD.bath ? 'km' : ''} ${k} ${b.ai.mode}`); } }
      else if (cur) tdD.delete(b); }
    { const w0 = wdAt.get(b); if (w0 !== undefined && b.ai.wdAt !== w0) { ex.unstick++; const nt = nearLeafT.get(b); if (nt !== undefined && now - nt <= 2) ex.unstickDaun++; } wdAt.set(b, b.ai.wdAt); }
    { const lg = b.ai.leafGo || null; if (lg && lg !== lgPrev.get(b)) { ex.kitar++; if (opBy.get(lg.D) === b) ex.kitarPembuka++; if (b.ai.doorLast === lg.D) ex.kitarDoorLast++; } lgPrev.set(b, lg); }
    { const lf = b.ai.leafFail, ft = lf ? lf.t : undefined; if (ft !== undefined && ft !== lfPrev.get(b)) ex.kitarGagal++; lfPrev.set(b, ft); }
    { let md = false; if (b.ai.stuckT > 0.8) { const Dn = col.doorNear(x, y, b.pos.y, 2.6); if (Dn && Dn.open && leafDist(Dn, x, y) < 1.2) md = true; }
      if (md) { const ai = b.ai, kat = ai.leafGo ? 'kitar' : ai.leafFail && now - ai.leafFail.t < 3 ? 'gagalKitar' : ai.nav ? 'nav' : ai.mode === 'fight' ? 'tarungTanpaNav' : 'lain'; ex.macetRinci[kat] = (ex.macetRinci[kat] || 0) + 1;
        ex.macetDaun++; if (!inMD.has(b)) { inMD.add(b); ex.macetDaunEp++; if (ex.contohMacetDaun.length < 10) ex.contohMacetDaun.push(`bot${b.i} ${ai.mode}/${ai.tac || '-'} ${kat} nav:${ai.nav ? ai.nav.kind : '-'} leafT${(ai.leafT || 0).toFixed(2)} D${col.doorNear(x, y, b.pos.y, 2.6).id} (${x.toFixed(1)},${y.toFixed(1)}) z${b.pos.y.toFixed(1)}`); } } else inMD.delete(b); }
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
const lock = () => { if (G.flight) G.flight.close = 1e9; };
const iv = setInterval(lock, 50);
const tStart = performance.now();
let upd = 0, updN = 0; const u0 = BM.update; BM.update = function (...a) { const t = performance.now(); const r = u0.apply(this, a); upd += performance.now() - t; updN++; return r; };
await sleep(secs * 1000);
BM.update = orig; clearInterval(iv); col.setDoor = oSet; if (oYield) col.leafYield = oYield; Math.random = rnd0;
const alive = bots.filter((b) => b.alive).length;
const res = { ...ex, sidik, yieldPintu: yD.size, yieldTeratas: [...yD].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([D, n]) => `D${D.id}${D.bath ? 'km' : ''}#${D.b}×${n}`),
  daunPadat: col.doors.filter((D) => D.open && solidOf(D)).length, ghost: col.doors.filter((D) => D.ghost).length, pintuTerbuka: col.doors.filter((D) => D.open).length,
  pintuRumahTerbuka: col.doors.filter((D) => !D.bath && D.open).length, daunLuar: col.doors.filter((D) => !D.bath && D.open && D.dir === -1).length,
  pintuMacetFrame: out.pintuMacet, detik: Math.round((performance.now() - tStart) / 1000), frames: out.frames, fps: +(out.frames / secs).toFixed(1), lambat: out.slow, botHidup: alive, botFrames: out.botFrames, lintas: out.lintas, jenis: out.jenis, contoh: out.contoh,
  diam: { jendela: diamWin, diamSemua: diamAll, tanpaAlasan: diamN, persen: +(100 * diamN / Math.max(1, diamWin)).toFixed(2), contoh: diamEx },
  botsUpdateMs: +((upd - out.ms) / Math.max(1, updN)).toFixed(3), pengukurMs: +(out.ms / Math.max(1, out.frames)).toFixed(3) };
const PJ = ['yield', 'unstick', 'unstickDaun', 'macetDaun', 'macetDaunEp', 'tindihDaun', 'tindihFrame', 'tutupDaun', 'kitar', 'kitarGagal', 'kitarPembuka', 'gantiCepat', 'bukaUlang3', 'pintuMacetEp', 'pintuMacetFrame', 'lintas', 'dibuka', 'ditutup'];
res.perJuta = Object.fromEntries(PJ.map((k) => [k, +(res[k] * 1e6 / Math.max(1, res.botFrames)).toFixed(1)]));
return res;
