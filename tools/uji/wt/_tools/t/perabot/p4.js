// P4: ganjal. Lemari dari kamar tidur ke pintu utara (dua pegangan: tarik ke timur 0,75 m, dorong ke utara lewat celah sekat),
// kulkas ke pintu selatan ("Terlalu kecil"), rak ke pintu selatan yang terbuka ("Tutup pintu dulu"), F di pintu terganjal
// dari luar (toast, tetap tertutup), RULES.door rekan (ditolak), bidik ganjal dari dalam dekat pintu = memegang (bukan palang),
// tarik keluar (S) lalu dorong lagi. Halaman segar: perabot-uji.sh p4.js. Potret: window.__P4shot (fase) dipanggil shell.
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k), N = P.door(0), SD = P.door(1);
const out = {};
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
let RULES = null;
{ const sr = G.bots.setRules; G.bots.setRules = (r) => { RULES = r; return sr(r); }; }
const tp = async (f, x, y, rot) => { if (!f.p0) f.p0 = [f.x, f.y, f.rot]; f.x = x; f.y = y; f.rot = rot; const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); I.refresh(783); await P.step(2); };
const ext = (f, dx, dy) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), hd = f.d / 2 + (f.kind === 'table' ? 0.51 : 0); return Math.abs(dx * c + dy * s) * f.w / 2 + Math.abs(-dx * s + dy * c) * hd; };
const behind = (f, dx, dy, d = 0.9) => { const e = ext(f, dx, dy), x = f.x - dx * (e + d), y = f.y - dy * (e + d); P.at(x, y, P.yawTo(x, y, f.x, f.y), -0.2); };
async function grab(f, dx, dy) { // pegang muka yang menghadap lawan (dx, dy) → dorong searah (dx, dy)
  behind(f, dx, dy); await P.step(2);
  P.key('KeyF', true);
  await P.until(() => S().grab && S().grab.st === 'pegang', 40);
  return !!(S().grab && S().grab.st === 'pegang');
}
async function drive(code, n, until = () => false) { const tok0 = S().sfx.tok; P.key(code, true); let k = 0; for (; k < n; k++) { await P.step(1); if (until() || S().sfx.tok > tok0) break; } P.key(code, false); await P.step(1); return k; }
const release = async () => { P.key('KeyF', false); await P.step(4); };
const pose = (f) => [+f.x.toFixed(3), +f.y.toFixed(3), +f.rot.toFixed(4)];
await P.ronda();
P.parkMates(); P.user = killZ; P.god = true;
// (a) kulkas ke pintu selatan (tertutup)
{
  const f = F('fridge'), D = SD;
  await tp(f, D.x + D.nx * 2.4 + D.ux * 0.35, D.y + D.ny * 2.4 + D.uy * 0.35, Math.atan2(-D.nx, D.ny));
  out.kulkas = { pegang: await grab(f, -D.nx, -D.ny) };
  await drive('KeyW', 120);
  Object.assign(out.kulkas, { why: S().grab && S().grab.why, prompt: G.M.prompt(), plug: !!f.plug });
  await release();
  await tp(f, -171.14, 802.72, -3.05);
}
// (b) rak ke pintu selatan yang terbuka (dibuka dari dalam)
{
  const f = F('shelf'), D = SD;
  P.at(D.x + D.nx * 1.5, D.y + D.ny * 1.5); await P.step(1);
  col.setDoor(D, true, null, G.now, G.me); await P.step(12);
  await tp(f, D.x + D.nx * 2.4 + D.ux * 0.35, D.y + D.ny * 2.4 + D.uy * 0.35, Math.atan2(-D.nx, D.ny));
  out.rakBuka = { open: D.open, pegang: await grab(f, -D.nx, -D.ny) };
  await drive('KeyW', 120);
  Object.assign(out.rakBuka, { why: S().grab && S().grab.why, prompt: G.M.prompt(), plug: !!f.plug });
  await release();
  P.at(D.x + D.nx * 1.5, D.y + D.ny * 1.5); await P.step(1);
  col.setDoor(D, false, G.agents, G.now, G.me); await P.step(12);
  out.rakBuka.closed = !D.open;
}
// (c) lemari dari kamar tidur ke pintu utara
{
  const f = F('wardrobe'), c = Math.cos(f.rot), s = Math.sin(f.rot), vx = -s, vy = c; // v = sumbu d (±timur)
  const ex = vx > 0 ? [vx, vy] : [-vx, -vy]; // arah timur
  out.lemari = { awal: pose(f) };
  out.lemari.g1 = await grab(f, -ex[0], -ex[1]); // pegang muka timur (dorong ke barat), tarik ke timur 0,75 m (lurus dengan celah sekat ruang tamu)
  await drive('KeyS', Math.round(0.75 / 0.6 * 30));
  await release();
  out.lemari.sesudahTarik = pose(f);
  const nx = -c, ny = -s; // ke utara (−u)
  out.lemari.g2 = await grab(f, nx, ny);
  window.__P4shot && window.__P4shot('dorong');
  const k = await drive('KeyW', 30 * 30, () => !!f.plug);
  await P.step(10); // luncur 0,25 dtk
  const R = col.polys[f.pi], want = Math.atan2(-N.nx, N.ny);
  let dr = f.rot - want; dr -= Math.round(dr / (2 * Math.PI)) * 2 * Math.PI;
  // jarak muka luar ganjal ke muka dalam pintu: titik terdekat persegi ke bidang v = T
  let vmin = Infinity; for (let j = 0; j < 8; j += 2) vmin = Math.min(vmin, (R.pts[j] - N.x) * N.nx + (R.pts[j + 1] - N.y) * N.ny);
  Object.assign(out.lemari, { frames: k, plug: f.plug === N, plugs: S().plugs.get(N) === f, plugN: S().plugN, sudutDeg: +(dr * 180 / Math.PI).toFixed(3), jarakMuka: +(vmin - N.T).toFixed(3), prompt: G.M.prompt(), akhir: pose(f), pushM: +S().pushM.toFixed(2), why: S().grab && S().grab.why });
  window.__P4shot && window.__P4shot('ganjal');
  await release();
  out.lemari.lepas = { grab: !!S().grab, moved: S().moved.has(f), plug: f.plug === N, hp: f.hp };
}
// (d) dari luar: F di pintu utara (ketuk) → toast, tetap tertutup; E (use) juga
{
  const ox = N.x - N.nx * 1.0, oy = N.y - N.ny * 1.0;
  P.at(ox, oy, P.yawTo(ox, oy, N.x, N.y), -0.1); await P.step(3);
  out.luar = { prompt: G.M.prompt(), aim: null };
  await P.tap('KeyF', 2); await P.step(3);
  out.luar.openF = N.open;
  await P.tap('KeyE', 2); await P.step(3);
  out.luar.openE = N.open;
  // tahan F dari luar = palang (syarat palang tidak berubah)
  S().pts = Math.max(S().pts, 200);
  P.key('KeyF', true); await P.sec(2.3); P.key('KeyF', false); await P.step(2);
  out.luar.bar = S().bars.get(N) || 0;
}
// (e) RULES.door rekan di pintu terganjal
{
  const m = P.mates()[0];
  m.pos.set(N.x - N.nx * 0.8, 0, -(N.y - N.ny * 0.8));
  out.rekan = { door: RULES ? RULES.door(m, N, G.now) : 'tanpa RULES', open: N.open };
  m.pos.set(-236, 0, -806);
}
// (f) dari dalam: bidik ganjal dekat pintu (dalam radius palang) → memegang, bukan palang; tarik keluar, dorong lagi
{
  const f = F('wardrobe');
  const ix = N.x + N.nx * 1.6, iy = N.y + N.ny * 1.6;
  P.at(ix, iy, P.yawTo(ix, iy, f.x, f.y), -0.2); await P.step(3);
  const dn = Math.hypot(ix - (N.x + N.nx * N.T / 2), iy - (N.y + N.ny * N.T / 2));
  out.dalam = { jarakPintu: +dn.toFixed(2), prompt: G.M.prompt() };
  const bar0 = S().bars.get(N) || 0, hold0 = S().hold;
  P.key('KeyF', true);
  await P.until(() => S().grab && S().grab.st === 'pegang', 40);
  Object.assign(out.dalam, { pegang: !!(S().grab && S().grab.st === 'pegang'), palang: !!S().hold || hold0 !== null, bar: (S().bars.get(N) || 0) === bar0, promptPegang: G.M.prompt() });
  // W pada ganjal: terkunci (tok), tetap ganjal
  await drive('KeyW', 30);
  out.dalam.wGanjal = { plug: f.plug === N, why: S().grab && S().grab.why, prompt: G.M.prompt() };
  // S: luncur keluar
  const p0 = pose(f);
  P.key('KeyS', true); await P.step(3); P.key('KeyS', false); await P.step(10);
  const inZ = (() => { const R = col.polys[f.pi]; let v = Infinity; for (let j = 0; j < 8; j += 2) v = Math.min(v, (R.pts[j] - N.x) * N.nx + (R.pts[j + 1] - N.y) * N.ny); return +(v - N.T).toFixed(2); })();
  out.dalam.tarik = { plug: !!f.plug, plugs: S().plugs.has(N), d: +Math.hypot(f.x - p0[0], f.y - p0[1]).toFixed(2), jarakMuka: inZ };
  window.__P4shot && window.__P4shot('tarik');
  // dorong lagi → ganjal lagi
  const kk = await drive('KeyW', 120, () => !!f.plug);
  out.dalam.lagi0 = { frames: kk, why: S().grab && S().grab.why, st: S().grab && S().grab.st, n: S().grab && [S().grab.nx, S().grab.ny], pose: pose(f), prompt: G.M.prompt() };
  await P.step(10);
  out.dalam.lagi = { plug: f.plug === N, plugN: S().plugN };
  await release();
}
out.pintuUtaraTertutup = !N.open;
out.sfx = { seret: S().sfx.seret, tok: S().sfx.tok };
out.errs = P.errs();
return out;
