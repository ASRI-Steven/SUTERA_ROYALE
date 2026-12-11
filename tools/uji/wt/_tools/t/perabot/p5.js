// P5 + P9 + P6: lapis dobrak satu Pejalan di pintu utara (palang 120 → daun 60 → ganjal lemari 150), lalu gelombang bersih
// (HP & reyot pulih, posisi tetap), lalu sofa didorong ke pintu utara yang jebol (ganjal sah) dan Pejalan berikutnya
// memukulnya sampai terdorong. Pintu selatan diganjal rak oleh alat uji (pose = plugTry) supaya tidak ada jalur nav lain.
// cdp run p5.js <fase>: a = siapkan (palang, ganjal lemari, ganjal rak selatan, ambil satu Pejalan); b..e = jalan sampai
// peristiwa berikut (potret di sela oleh shell; window.__R5 menyimpan keadaan). b: sampai pukulan 3, c: sampai jebol,
// d: sampai ganjal dipukul 4×, e: sampai roboh + 0,4 dtk, f: masuk + gelombang bersih (P9), g: sofa (P6).
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k), N = P.door(0), SD = P.door(1);
const HP = { wardrobe: 150, shelf: 70, fridge: 110, sofa: 110, table: 70, desk: 60 };
const ph = ARGS[0] || 'a';
const R = window.__R5 || (window.__R5 = { ev: [] });
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
const pose = (f) => [+f.x.toFixed(3), +f.y.toFixed(3), +f.rot.toFixed(4)];
const side = (a, D) => (a.pos.x - D.x) * D.nx + (-a.pos.z - D.y) * D.ny; // > 0 = di dalam (dari muka luar pintu)
const tp = async (f, x, y, rot) => { if (!f.p0) f.p0 = [f.x, f.y, f.rot]; f.x = x; f.y = y; f.rot = rot; const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); I.refresh(783); await P.step(2); };
const ext = (f, dx, dy) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), hd = f.d / 2 + (f.kind === 'table' ? 0.51 : 0); return Math.abs(dx * c + dy * s) * f.w / 2 + Math.abs(-dx * s + dy * c) * hd; };
const behind = (f, dx, dy, d = 0.9) => { const e = ext(f, dx, dy), x = f.x - dx * (e + d), y = f.y - dy * (e + d); P.at(x, y, P.yawTo(x, y, f.x, f.y), -0.2); };
async function grab(f, dx, dy) { behind(f, dx, dy); await P.step(2); P.key('KeyF', true); await P.until(() => S().grab && S().grab.st === 'pegang', 40); return !!(S().grab && S().grab.st === 'pegang'); }
async function drive(code, n, until = () => false) { const tok0 = S().sfx.tok; P.key(code, true); let k = 0; for (; k < n; k++) { await P.step(1); if (until() || S().sfx.tok > tok0) break; } P.key(code, false); await P.step(1); return k; }
const release = async () => { P.key('KeyF', false); await P.step(4); };
// satu Pejalan: tunggu gelombang & Terjangkit pertama, kuota dihabiskan, sisanya dibunuh, dipindah ke (x, y)
async function onePejalan(x, y) {
  P.user = null;
  await P.until(() => S().state === 'gel' && P.zs().length > 0, 30 * 60);
  const z = P.zs()[0];
  S().spawned = 8 + 6 * S().wave;
  for (const o of P.zs()) if (o !== z) G.kill(o, null, null, 'body');
  z.z = 'jalan'; z.hp = 90;
  z.pos.set(x, 0, -y); z.vel.set(0, 0);
  Object.assign(z.ai, { nav: null, route: null, goal: null, target: null, losOk: false, mode: 'chase', stuckT: 0 });
  z.bash = null; z.bashF = null; z.blkT = 0; z.zGoal = null; z.zw.d = Infinity; z.zw.t = G.now;
  return z;
}
// jalan sampai cond() (maks n frame), catat pukulan pintu utara & HP
async function run(cond, n) {
  const z = R.z;
  for (let i = 0; i < n; i++) {
    await P.step(1);
    const h = S().hits.get(N) || 0, f = F('wardrobe');
    if (h !== R.lastHits) {
      R.lastHits = h;
      const b = S().bars.get(N) || 0;
      if (R.bar1 < 0 && b <= 60) R.bar1 = h;
      if (R.barOff < 0 && b <= 0) R.barOff = h;
      if (R.broken < 0 && S().broken.has(N)) R.broken = h;
      R.ev.push([h, b, S().doors.has(N) ? S().doors.get(N) : 60, f.hp ?? 150]);
    }
    if (R.tembus < 0 && !f.plug && R.plugged) { R.tembus = h; R.tTembus = G.now; R.zAt = [+z.pos.x.toFixed(2), +(-z.pos.z).toFixed(2)]; }
    if (cond()) return i;
    if (!z.alive) { R.err = 'Pejalan mati'; return -1; }
  }
  return -2;
}
if (ph === 'a') {
  await P.ronda();
  P.parkMates(); P.god = true; P.user = killZ;
  // palang dari dalam
  S().pts = 600;
  const at = P.inner(N, 0.75);
  P.at(at[0], at[1], P.yawTo(at[0], at[1], N.x, N.y)); await P.step(3);
  P.key('KeyF', true); await P.sec(2.2); P.key('KeyF', false); await P.step(2);
  R.bar = S().bars.get(N) || 0;
  // lemari kamar tidur → ganjal pintu utara (dua pegangan, seperti P4)
  const f = F('wardrobe'), c = Math.cos(f.rot), s = Math.sin(f.rot), vx = -s, vy = c, ex = vx > 0 ? [vx, vy] : [-vx, -vy];
  await grab(f, -ex[0], -ex[1]); await drive('KeyS', Math.round(0.75 / 0.6 * 30)); await release();
  await grab(f, -c, -s); await drive('KeyW', 30 * 30, () => !!f.plug); await P.step(10); await release();
  R.plugged = f.plug === N; R.plugPose = pose(f);
  // rak → ganjal pintu selatan (alat uji; pose = plugTry: D + n·(T + d/2 + 0,03), sumbu w sejajar pintu)
  const r = F('shelf'), k = SD.T + r.d / 2 + 0.03;
  await tp(r, SD.x + SD.nx * k, SD.y + SD.ny * k, Math.atan2(-SD.nx, SD.ny));
  r.plug = SD; S().plugs.set(SD, r); S().plugN++; r.hp = HP.shelf; S().moved.add(r);
  // pemain di ruang tamu, 3,5 m di dalam pintu utara, 1,5 m ke timur
  const px = N.x + N.nx * 3.7 - N.ux * 1.5, py = N.y + N.ny * 3.7 - N.uy * 1.5;
  R.me = [px, py];
  P.at(px, py, P.yawTo(px, py, N.x, N.y), 0);
  await P.step(2);
  R.z = await onePejalan(N.x - N.nx * 3, N.y - N.ny * 3);
  P.at(px, py, P.yawTo(px, py, N.x, N.y), 0);
  Object.assign(R, { lastHits: 0, bar1: -1, barOff: -1, broken: -1, tembus: -1, t0: G.now, wave: S().wave });
  return { bar: R.bar, plugged: R.plugged, plugPose: R.plugPose, state: S().state, wave: S().wave, z: !!R.z, plugs: S().plugs.size, errs: P.errs() };
}
if (ph === 'b') { const k = await run(() => (S().hits.get(N) || 0) >= 3, 30 * 30); return { k, hits: S().hits.get(N), bar: S().bars.get(N), zBash: R.z.bash === N, zSide: +side(R.z, N).toFixed(2) }; }
if (ph === 'c') { const k = await run(() => S().broken.has(N), 30 * 40); return { k, hits: S().hits.get(N), broken: R.broken, zBash: R.z.bash === N, plug: F('wardrobe').plug === N }; }
if (ph === 'd') { const k = await run(() => (S().hits.get(N) || 0) >= R.broken + 4, 30 * 20); return { k, hits: S().hits.get(N), hp: F('wardrobe').hp, zBash: R.z.bash === N, prompt: G.M.prompt() }; }
if (ph === 'e') {
  const f = F('wardrobe'), p0 = pose(f);
  const k = await run(() => R.tembus >= 0, 30 * 30);
  R.slide = [];
  for (let i = 0; i < 12; i++) { await P.step(1); const rp = [...G.env.furniture.stats ? [G.env.furniture.stats.recs] : []]; R.slide.push([P.frames, !!f.fall, f.fall ? +f.fall.t.toFixed(2) : null, rp[0]]); }
  return { k, hits: S().hits.get(N), tembus: R.tembus, s: +(R.tTembus - R.t0).toFixed(1), p0, p1: pose(f), d: +Math.hypot(f.x - p0[0], f.y - p0[1]).toFixed(3), dIn: +((f.x - p0[0]) * N.nx + (f.y - p0[1]) * N.ny).toFixed(3), reyot: !!f.reyot, gone: !!f.gone, hp: f.hp, off: !!f.off, plugs: S().plugs.has(N), zBash: R.z.bash, zBashF: R.z.bashF ? R.z.bashF.kind : null, sfx: { roboh: S().sfx.roboh, patah: S().sfx.patah, jebol: S().sfx.jebol }, slide: R.slide, flash: (document.querySelector('.h-flash') || {}).textContent || null };
}
if (ph === 'f') { // masuk: lewat muka dalam + 0,4 m; sampai ≤ 2 m dari pemain. Lalu bunuh → gelombang bersih (P9)
  const z = R.z, t1 = G.now;
  let tin = -1, treach = -1;
  for (let i = 0; i < 30 * 15 && treach < 0; i++) {
    await P.step(1);
    if (tin < 0 && side(z, N) > N.T + 0.4) tin = G.now - t1;
    if (treach < 0 && Math.hypot(z.pos.x - R.me[0], -z.pos.z - R.me[1]) < 2) treach = G.now - t1;
  }
  const f = F('wardrobe'), pf = pose(f), hpBefore = f.hp, reyotBefore = !!f.reyot;
  G.kill(z, null, null, 'body');
  await P.until(() => S().state === 'jeda', 30 * 10);
  return { tin: +tin.toFixed(2), treach: +treach.toFixed(2), zBashF: z.bashF ? z.bashF.kind : null, sebelum: { hp: hpBefore, reyot: reyotBefore }, state: S().state, sesudah: { hp: f.hp, reyot: !!f.reyot, sama: JSON.stringify(pose(f)) === JSON.stringify(pf), pose: pose(f) }, rak: { hp: F('shelf').hp, plug: F('shelf').plug === SD } };
}
if (ph === 'g') { // P6: lemari reyot disingkirkan, sofa diletakkan 2,4 m di dalam pintu segaris (alat uji: sofa melintang
  // utara–selatan 2 m di sebelah dinding timur tidak bisa dipegang dari timur), lalu didorong sungguhan ke pintu yang jebol
  const w = F('wardrobe');
  await tp(w, -171.0, 808.2, w.rot); // ke barat ruang tamu (di luar jalur sofa)
  const f = F('sofa');
  await tp(f, N.x + N.nx * 2.4, N.y + N.ny * 2.4, f.rot);
  const g2 = await grab(f, -N.nx, -N.ny); // muka selatan, dorong ke utara (−n)
  const k2 = await drive('KeyW', 30 * 12, () => !!f.plug);
  await P.step(10);
  const plug = f.plug === N, pp = pose(f), why = S().grab && S().grab.why, rot = +(((f.rot - Math.atan2(-N.nx, N.ny)) * 180 / Math.PI) % 360).toFixed(2);
  await release();
  const out = { g2, k2, plug, why, rotDeg: rot, pose: pp, broken: S().broken.has(N), hp: f.hp, prompt: null };
  // pemain di dalam, Pejalan berikutnya dari utara
  P.at(R.me[0], R.me[1], P.yawTo(R.me[0], R.me[1], N.x, N.y), 0); await P.step(2);
  out.prompt = G.M.prompt();
  const z = await onePejalan(N.x - N.nx * 4, N.y - N.ny * 4);
  P.at(R.me[0], R.me[1], P.yawTo(R.me[0], R.me[1], N.x, N.y), 0);
  const h0 = S().plugHits, t0 = G.now;
  let cross = 0, first = -1, press = -1;
  for (let i = 0; i < 30 * 40 && f.plug; i++) {
    await P.step(1);
    if (press < 0 && z.bashF === f) press = G.now - t0;
    if (first < 0 && S().plugHits > h0) first = G.now - t0;
    if (side(z, N) > N.T + 0.03 + 0.85 + 0.2) cross++;
  }
  Object.assign(out, { hits: S().plugHits - h0, toppled: !f.plug, reyot: !!f.reyot, gone: !!f.gone, d: +Math.hypot(f.x - pp[0], f.y - pp[1]).toFixed(2), s: +(G.now - t0).toFixed(1), bashFAt: +press.toFixed(2), firstHit: +first.toFixed(2), crossFrames: cross, zBash: z.bash ? 'pintu' : null });
  out.errs = P.errs(); out.sfx = S().sfx;
  return out;
}
if (ph === 'z') return { R: { bar1: R.bar1, barOff: R.barOff, broken: R.broken, tembus: R.tembus, ev: R.ev }, errs: P.errs() };
