// P8: larangan — keadaan siap & lantai 2 (tanpa prompt / tanpa pegang), tangga, menimpa rekan, zona ambang tanpa syarat
// (kulkas ke pintu selatan), keluar pintu (rak ke pintu utara yang terbuka). Perabot dipindah alat uji (moveFurn + refresh)
// untuk menyiapkan tiap kasus. Halaman segar (perabot-uji.sh p8.js).
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k);
const out = {};
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
// letakkan perabot f di (x, y, rot) (alat uji), pemain d m di belakang muka yang menghadap arah dorong (dx, dy)
const tp = async (f, x, y, rot) => { if (!f.p0) f.p0 = [f.x, f.y, f.rot]; f.x = x; f.y = y; f.rot = rot; const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1); I.refresh(783); await P.step(2); };
const behind = (f, dx, dy, d = 1.0) => { // pemain di belakang perabot (lawan arah dorong), menghadap pusatnya
  const c = Math.cos(f.rot), s = Math.sin(f.rot), hd = f.d / 2 + (f.kind === 'table' ? 0.51 : 0);
  const e = Math.abs(dx * c + dy * s) * f.w / 2 + Math.abs(-dx * s + dy * c) * hd, x = f.x - dx * (e + d), y = f.y - dy * (e + d);
  P.at(x, y, P.yawTo(x, y, f.x, f.y), -0.2);
};
// tahan F sampai memegang, lalu W sampai terhalang (maks n frame) → { pegang, d, why, prompt }
async function pushTill(f, n = 240) {
  P.key('KeyF', true);
  await P.until(() => S().grab && S().grab.st === 'pegang', 40);
  const ok = !!(S().grab && S().grab.st === 'pegang'), x0 = f.x, y0 = f.y, tok0 = S().sfx.tok;
  P.key('KeyW', true);
  let k = 0; for (; k < n; k++) { await P.step(1); if (S().sfx.tok > tok0) break; }
  const r = { pegang: ok, d: +Math.hypot(f.x - x0, f.y - y0).toFixed(2), why: S().grab && S().grab.why, prompt: G.M.prompt(), frames: k };
  P.key('KeyW', false); P.key('KeyF', false);
  await P.step(4);
  return r;
}
// (1) keadaan siap
G.startMatch(); await P.step(3);
{
  const f = F('wardrobe');
  behind(f, -Math.cos(f.rot), -Math.sin(f.rot)); // di selatan lemari, menghadap utara
  await P.step(2);
  P.key('KeyF', true); await P.step(15); P.key('KeyF', false); await P.step(2);
  out.siap = { state: S().state, prompt: G.M.prompt(), grab: !!S().grab, off: !!f.off };
}
await P.until(() => S().state !== 'siap', 400);
P.parkMates(); P.user = killZ; P.god = true;
// (2) lantai 2: di atas kamar tidur, menghadap tempat lemari di bawah
{
  const f = F('wardrobe');
  P.at(-166.2, 799.1, P.yawTo(-166.2, 799.1, f.x, f.y), -0.3);
  G.me.pos.y = 3.3; G.player.st.floorY = 3.3;
  await P.step(3);
  const y = G.me.pos.y;
  P.key('KeyF', true); await P.step(15); P.key('KeyF', false); await P.step(2);
  out.lantai2 = { y: +y.toFixed(2), prompt: G.M.prompt(), grab: !!S().grab, off: !!f.off };
  P.at(-166.2, 799.1); G.me.pos.y = 0; await P.step(2);
}
// (3) tangga: kulkas di ruang tamu, didorong ke barat menuju tangga
{
  const f = F('fridge');
  await tp(f, -170.9, 807.4, -0.09);
  behind(f, -0.995, -0.09);
  await P.step(2);
  out.tangga = { ...(await pushTill(f)), f: [+f.x.toFixed(2), +f.y.toFixed(2)] };
}
// (4) menimpa rekan: lemari didorong ke utara (dari selatannya), rekan berdiri 0,8 m di depan ujung utaranya
{
  const f = F('wardrobe'), m = P.mates()[0], ux = Math.cos(f.rot), uy = Math.sin(f.rot);
  m.pos.set(f.x - ux * 1.4, 0, -(f.y - uy * 1.4)); m.vel.set(0, 0);
  behind(f, -ux, -uy);
  await P.step(2);
  out.rekan = { ...(await pushTill(f)), gap: +(Math.hypot(m.pos.x - f.x, -m.pos.z - f.y) - 0.6).toFixed(2) };
  m.pos.set(-236, 0, -806);
}
// (5) zona ambang tanpa syarat: kulkas (0,7 m < 0,9) didorong ke pintu selatan dari 2,2 m di dalamnya
{
  const f = F('fridge'), D = P.door(1), x = D.x + D.nx * 2.4 + D.ux * 0.35, y = D.y + D.ny * 2.4 + D.uy * 0.35; // 0,35 m ke timur: tempat pemain bebas dari kursi meja makan
  await tp(f, x, y, Math.atan2(-D.nx, D.ny));
  behind(f, -D.nx, -D.ny);
  await P.step(2);
  out.ambangKulkas = { ...(await pushTill(f)), sisa: +(Math.hypot(f.x - D.x, f.y - D.y) - D.T - 0.35).toFixed(2) };
}
// (6) keluar pintu: pintu utara dibuka dari dalam (daun ke luar), rak didorong ke celahnya
{
  const f = F('shelf'), D = P.door(0);
  P.at(D.x + D.nx * 1.5, D.y + D.ny * 1.5);
  await P.step(1);
  col.setDoor(D, true, null, G.now, G.me);
  await P.step(12);
  await tp(f, D.x + D.nx * 2.6, D.y + D.ny * 2.6, Math.atan2(-D.nx, D.ny));
  behind(f, -D.nx, -D.ny);
  await P.step(2);
  out.keluar = { ...(await pushTill(f)), open: D.open, dir: D.dir, sisa: +(Math.hypot(f.x - D.x, f.y - D.y) - D.T - 0.18).toFixed(2), inB: col.inBuilding(f.x, f.y) };
}
out.errs = P.errs();
return out;
