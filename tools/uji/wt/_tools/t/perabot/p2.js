// P2: nav.forget + interiors.refresh + f.off (langkah 2). Dijalankan per fase (potret di sela fase oleh shell):
//   a = laga Ronda, kamera di kamar tidur menghadap lemari · b = f.off + refresh (jam nyata, hitung frame) ·
//   c = geser lemari 1 m (moveFurn) + uji cache nav basi/forget + f.off=false + refresh · d = kembalikan + ringkasan
const P = window.__P, G = window.__G, col = G.col, H = G.homes.get(783), I = G.env.interiors, F = G.env.furniture;
const f = H.furn.find((o) => o.kind === 'wardrobe');
const ph = ARGS[0] || 'a';
const R = window.__R2 || (window.__R2 = {});
const watch = async (n, until) => { // jalankan frame sampai until() (maks n), catat stats.items per frame
  const items = [];
  let k = 0;
  for (; k < n; k++) { await P.step(1); items.push(F ? F.stats.items : -1); if (until()) break; }
  // kedip = item turun lalu naik lagi di dua frame berurutan
  let flick = 0;
  for (let i = 1; i + 1 < items.length; i++) if (items[i] < items[i - 1] && items[i + 1] > items[i]) flick++;
  return { frames: k + 1, items: [items[0], items[items.length - 1]], flick };
};
if (ph === 'a') {
  await P.ronda();
  P.parkMates();
  P.at(-170, 808, 0);
  P.cam = { x: -165.0, y: 800.6, h: 2.0, tx: -167.6, ty: 798.9, th: 0.9 };
  P.hud(true);
  await P.step(10);
  R.a = { open: I.openCount, items: F ? F.stats.items : null, recs: F ? F.stats.recs : null, has3d: F ? F.has('wardrobe') : null, f: [f.x, f.y, f.rot, f.pi] };
  return R.a;
}
if (ph === 'b') {
  // waktu bangun ulang interior #783: jam nyata dalam frame (BUILD_MS 1,5 ms berlaku)
  P.realClk = true;
  const up = I.update, ut = [];
  I.update = function (...a) { const t = P.real(); const v = up.apply(this, a); ut.push(P.real() - t); return v; };
  await P.step(5);
  let done = 0;
  const items0 = F.stats.items;
  f.off = true;
  const t0 = P.real();
  I.refresh(783, () => { done = P.frames; });
  const f0 = P.frames;
  const w = await watch(120, () => done > 0);
  I.update = up;
  R.b = { framesToDone: done ? done - f0 : -1, ...w, items0, items1: F.stats.items, wallMs: +(P.real() - t0).toFixed(1), updMs: ut.map((v) => +v.toFixed(2)) };
  P.realClk = false;
  return R.b;
}
if (ph === 'c') {
  const nav = G.bots.kit.nav;
  const x0 = f.x, y0 = f.y, ux = Math.cos(f.rot), uy = Math.sin(f.rot); // u = sumbu w (±selatan)
  // ruas timur→barat berakhir di tempat lama lemari (0,43 m dari muka sekat dapur), sampel terakhir di sel (-168, 799)
  const a = [x0 + 1.8, y0 + 0.2], b = [x0 - 0.06, y0 + 0.2];
  const cell = [-168, 799];
  const pre = { cellBlocked: nav.cellBlocked(cell[0], cell[1], 0), walkable: nav.walkable(a[0], a[1], b[0], b[1]) };
  // biji motif item 3D di pose asal (furniture.js pushItem: hash posisi); pose asal dicatat seperti mode (f.p0)
  const B0 = F.begin(H); B0.add({ ...f }, 0); const seed0 = B0.arr[13];
  f.p0 = [x0, y0, f.rot];
  // geser 1,5 m ke utara (−u), lalu kembalikan perabot ke gambar
  f.x = x0 - ux * 1.5; f.y = y0 - uy * 1.5;
  const B1 = F.begin(H); B1.add({ ...f, p0: null }, 0); const seedNaive = B1.arr[13];
  let rec = null; const cm = F.commit; F.commit = (B) => { const r = cm(B); if (B && B.H === H) rec = r; return r; };
  const bb = col.moveFurn(f);
  const stale = { cellBlocked: nav.cellBlocked(cell[0], cell[1], 0), walkable: nav.walkable(a[0], a[1], b[0], b[1]) };
  let t = P.real();
  nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1);
  const forgetMs = P.real() - t;
  t = P.real();
  const fresh = { cellBlocked: nav.cellBlocked(cell[0], cell[1], 0), walkable: nav.walkable(a[0], a[1], b[0], b[1]) };
  const firstMs = P.real() - t;
  const newCell = nav.cellBlocked(Math.floor(f.x), Math.floor(f.y), 0);
  t = P.real();
  const path = nav.path(-170.5, 807, -165.6, 797.3, 9000, 0); // ruang tamu → kamar tidur lewat celah sekat
  const pathMs = P.real() - t;
  P.realClk = true;
  let done = 0;
  f.off = false;
  I.refresh(783, () => { done = P.frames; });
  const f0 = P.frames;
  const w = await watch(120, () => done > 0);
  P.realClk = false;
  F.commit = cm;
  let seed1 = null, found = 0;
  if (rec) for (let o = 0; o < rec.n * 16; o += 16) if (Math.abs(rec.items[o + 4] - f.x) < 0.01 && Math.abs(rec.items[o + 6] + f.y) < 0.01) { seed1 = rec.items[o + 13]; found++; }
  R.c = { seed0, seedNaive, seed1, found, pre, stale, fresh, newCell, forgetMs: +forgetMs.toFixed(3), firstMs: +firstMs.toFixed(3), pathMs: +pathMs.toFixed(3), path: path ? path.length : null, framesToDone: done ? done - f0 : -1, ...w, items: F.stats.items };
  R.c.lulus = found === 1 && seed1 === seed0 && pre.cellBlocked && !pre.walkable && stale.cellBlocked && !stale.walkable && !fresh.cellBlocked && fresh.walkable && newCell;
  return R.c;
}
if (ph === 'd') {
  R.errs = P.errs();
  return R;
}
