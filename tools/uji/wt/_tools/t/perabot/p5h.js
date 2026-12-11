// P5h: ganjal hancur. Rak mengganjal pintu selatan, lemari mengganjal pintu utara (keduanya alat uji, pose = plugTry) →
// tidak ada jalur nav, Pejalan dari selatan mendobrak pintu selatan (daun 60 → rak 70). Pemain kebal MEMEGANG rak dari
// dalam (tahan F) sehingga luncuran terhalang badannya → rak hancur: pegangan lepas, collider mati, tidak digambar,
// S.furnBroken 1, bunyi jebol; Pejalan lalu masuk. Halaman segar: perabot-uji.sh p5h.js
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k), N = P.door(0), SD = P.door(1);
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
const tp = async (f, x, y, rot) => { if (!f.p0) f.p0 = [f.x, f.y, f.rot]; f.x = x; f.y = y; f.rot = rot; const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); I.refresh(783); await P.step(2); };
const plug = async (f, D, hp) => { const k = D.T + f.d / 2 + 0.03; await tp(f, D.x + D.nx * k, D.y + D.ny * k, Math.atan2(-D.nx, D.ny)); f.plug = D; S().plugs.set(D, f); S().plugN++; f.hp = hp; S().moved.add(f); };
const side = (a, D) => (a.pos.x - D.x) * D.nx + (-a.pos.z - D.y) * D.ny;
const out = {};
await P.ronda();
P.parkMates(); P.god = true; P.user = killZ;
const r = F('shelf'), w = F('wardrobe');
await plug(w, N, 150);
await plug(r, SD, 70);
out.path = !!nav.path(SD.x - SD.nx * 3, SD.y - SD.ny * 3, SD.x + SD.nx * 2, SD.y + SD.ny * 2, 9000, 0);
// pemain di dalam, 1,3 m dari muka luar pintu selatan, menghadap rak → tahan F (pegang)
const gx = SD.x + SD.nx * 1.4, gy = SD.y + SD.ny * 1.4;
P.at(gx, gy, P.yawTo(gx, gy, r.x, r.y), -0.2); await P.step(2);
out.prompt = G.M.prompt();
P.key('KeyF', true);
await P.until(() => S().grab && S().grab.st === 'pegang', 40);
out.pegang = !!(S().grab && S().grab.st === 'pegang');
out.promptPegang = G.M.prompt();
// satu Pejalan 3 m di luar pintu selatan
P.user = null;
await P.until(() => S().state === 'gel' && P.zs().length > 0, 30 * 60);
const z = P.zs()[0];
S().spawned = 8 + 6 * S().wave;
for (const o of P.zs()) if (o !== z) G.kill(o, null, null, 'body');
z.z = 'jalan'; z.hp = 90;
z.pos.set(SD.x - SD.nx * 3, 0, -(SD.y - SD.ny * 3)); z.vel.set(0, 0);
Object.assign(z.ai, { nav: null, route: null, goal: null, target: null, losOk: false, mode: 'chase', stuckT: 0 });
z.bash = null; z.bashF = null; z.blkT = 0; z.zGoal = null; z.zw.d = Infinity; z.zw.t = G.now;
const t0 = G.now, ev = [];
let lastH = 0, grabLost = -1, hurt = 0;
const md = G.M.damage;
for (let i = 0; i < 30 * 40 && !r.gone && !r.reyot; i++) {
  await P.step(1);
  if (!z.alive) { out.err = 'Pejalan mati'; break; }
  const h = S().hits.get(SD) || 0;
  if (h !== lastH) { lastH = h; ev.push([h, S().doors.has(SD) ? S().doors.get(SD) : 60, r.hp, !!S().grab]); }
  if (grabLost < 0 && !S().grab) grabLost = h;
}
await P.step(4);
out.dobrak = { hits: lastH, grabLostAt: grabLost, gone: !!r.gone, reyot: !!r.reyot, off: !!r.off, solid: col.polys[r.pi].h > 0, furnBroken: S().furnBroken, plugs: S().plugs.has(SD), s: +(G.now - t0).toFixed(1), ev };
out.sfx = { jebol: S().sfx.jebol, roboh: S().sfx.roboh };
// digambar? cari item di rekaman perabot rumah (lewat commit berikutnya: refresh paksa)
let rec = null; const FU = G.env.furniture, cm = FU.commit; FU.commit = (B) => { const x = cm(B); if (B && B.H === H) rec = x; return x; };
I.refresh(783); await P.step(3); FU.commit = cm;
let found = 0; if (rec) for (let o = 0; o < rec.n * 16; o += 16) if (Math.abs(rec.items[o + 4] - r.x) < 0.05 && Math.abs(rec.items[o + 6] + r.y) < 0.05) found++;
out.digambar = found;
// Pejalan masuk: pemain mundur 4 m ke dalam dapur
P.key('KeyF', false); await P.step(2);
out.zMode = [z.ai.mode, z.ai.tac, +Math.hypot(z.pos.x - G.me.pos.x, z.pos.z - G.me.pos.z).toFixed(2), +side(z, SD).toFixed(2)];
{ const x = SD.x + SD.nx * 4.5 - SD.ux * 1.0, y = SD.y + SD.ny * 4.5 - SD.uy * 1.0; P.at(x, y, P.yawTo(x, y, SD.x, SD.y), 0); }
let tin = -1; const t1 = G.now;
for (let i = 0; i < 30 * 10; i++) { await P.step(1); if (side(z, SD) > SD.T + 0.6) { tin = G.now - t1; break; } }
out.masuk = +tin.toFixed(2);
out.aim = null;
out.errs = P.errs();
return out;
