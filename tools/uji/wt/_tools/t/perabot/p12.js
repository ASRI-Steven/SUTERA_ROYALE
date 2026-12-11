// P12: kinerja (§7). Jam nyata (P.real) di sekitar M.tick (≈ biaya pegang/dorong saat Terjangkit dibunuh & rekan diparkir)
// dan M.prompt (≈ bidik perabot tiap frame), ms CPU per frame (P.rec), draw call (renderer.info.render.calls), jumlah frame
// sampai interior selesai dibangun ulang saat pegang & letak (P.realClk: BUILD_MS berjalan nyata).
// Fase: a = sepi (Terjangkit dibunuh): diam membidik, memegang + dorong 3 dtk, 2 dtk sesudah letak.
//       b = gelombang hidup (Terjangkit tidak dibunuh, pemain kebal): dorong + letak, 2 dtk sesudahnya; nav.path pertama.
const P = window.__P, G = window.__G, H = G.homes.get(783), I = G.env.interiors, col = G.col, nav = G.bots.kit.nav;
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k);
const ph = ARGS[0] || 'a';
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
// jam nyata Chrome berbutir 0,1 ms: rata-rata (mean) atas banyak frame lebih tajam dari median untuk biaya < 0,1 ms
const st = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return { n: s.length, mean: +(s.reduce((p, q) => p + q, 0) / s.length).toFixed(4), med: +s[s.length >> 1].toFixed(3), p95: +s[Math.floor(s.length * 0.95)].toFixed(3), max: +s[s.length - 1].toFixed(3) }; };
let M = null;
const wrap = () => { // mode dibuat saat laga dimulai: bungkus setelah P.ronda()
  M = G.M;
  if (M.__w) return;
  const tk = M.tick, pr = M.prompt;
  M.__tk = []; M.__pr = [];
  M.tick = function (...a) { const t = P.real(); const r = tk.apply(this, a); M.__tk.push(P.real() - t); return r; };
  M.prompt = function (...a) { const t = P.real(); const r = pr.apply(this, a); M.__pr.push(P.real() - t); return r; };
  M.__w = true;
};
const calls = () => G.renderer.info.render.calls;
async function window_(n) { M.__tk.length = 0; M.__pr.length = 0; P.rec = []; const dc = []; for (let i = 0; i < n; i++) { await P.step(1); dc.push(calls()); } const r = { tick: st(M.__tk), prompt: st(M.__pr), frame: st(P.rec), calls: st(dc) }; P.rec = null; return r; }
const f = F('wardrobe');
const front = () => { const ux = Math.cos(f.rot), uy = Math.sin(f.rot), cx = f.x - ux * f.w / 2, cy = f.y - uy * f.w / 2; P.at(cx - ux * 1.0, cy - uy * 1.0, P.yawTo(cx - ux * 1.0, cy - uy * 1.0, f.x, f.y), -0.25); };
const recs = () => G.env.furniture.stats.recs;
if (ph === 'a') {
  await P.ronda();
  wrap();
  P.parkMates(); P.god = true; P.user = killZ;
  front(); await P.step(10);
  // kamera tetap (draw call sebanding): di sudut timur laut kamar tidur, memandang lemari
  P.cam = { x: -164.2, y: 803.2, h: 2.4, tx: f.x, ty: f.y, th: 1.0 };
  const out = {};
  out.diam = await window_(60); // membidik lemari, tidak memegang
  // tahan F: frame sampai pertukaran (P.realClk: BUILD_MS 1,5 ms nyata per frame)
  P.realClk = true;
  P.key('KeyF', true);
  let k = 0; const t0 = P.frames;
  for (; k < 40; k++) { await P.step(1); if (S().grab && S().grab.swap) break; }
  const swapF = P.frames - t0;
  await P.until(() => S().grab && S().grab.st === 'pegang', 30);
  P.realClk = false;
  out.tukar = { framesSejakTekan: swapF, catatan: 'permintaan bangun ulang pada 0,25 dtk (frame 8); pertukaran selesai di frame ini' };
  out.pegangDiam = await window_(30);
  P.key('KeyS', true); // tarik (dorong lemari ke selatan tertahan meja kerja; tarik ke utara bebas 1,8 m)
  out.dorong = await window_(90);
  P.key('KeyS', false); await P.step(2);
  // letak: frame sampai interior menggambar lemari lagi, lalu 2 dtk
  P.realClk = true;
  const r0 = recs(); P.key('KeyF', false);
  let lf = -1; for (let i = 0; i < 40; i++) { await P.step(1); if (!f.off && recs() <= r0 - 1) { lf = i + 1; break; } }
  P.realClk = false;
  out.letakFrame = lf;
  out.sesudahLetak = await window_(60);
  P.cam = { x: -164.2, y: 803.2, h: 2.4, tx: f.x, ty: f.y, th: 1.0 }; // kamera mengikuti lemari di tempat baru (draw call sebanding)
  out.moved = S().moved.has(f);
  out.errs = P.errs();
  return out;
}
if (ph === 'b') { // gelombang hidup: tunggu ≥ 12 Terjangkit hidup, lalu pegang + tarik 1 dtk + letak; 2 dtk sesudahnya
  wrap();
  P.user = null; P.cam = null;
  await P.until(() => S().state === 'gel' && P.zs().length >= 12, 30 * 90);
  const live = P.zs().length;
  // Terjangkit dipindah 35–45 m ke utara rumah (tetap hidup & mencari jalur), supaya pegangan tidak dibatalkan pukulan
  P.zs().forEach((z, i) => { const a = i / live * Math.PI - Math.PI / 2; z.pos.set(-168 + Math.sin(a) * 40, 0, -(806 + 35 + Math.cos(a) * 6)); z.vel.set(0, 0); Object.assign(z.ai, { nav: null, route: null, goal: null, losOk: false, mode: 'chase', stuckT: 0 }); z.bash = null; z.bashF = null; z.zGoal = null; });
  front(); await P.step(2);
  P.key('KeyF', true);
  await P.until(() => S().grab && S().grab.st === 'pegang', 40);
  const peg = !!(S().grab && S().grab.st === 'pegang');
  P.key('KeyS', true); const dor = await window_(30); P.key('KeyS', false); await P.step(1);
  // nav.path pertama sesudah letak (forget di grabEnd): jalur ruang tamu → kamar tidur
  P.key('KeyF', false);
  await P.step(1);
  const t = P.real(); const pth = nav.path(-168, 809, -165.5, 800.5, 9000, 0); const pathMs = P.real() - t;
  const sesudah = await window_(60);
  return { live, peg, dorong: dor, sesudahLetak: sesudah, pathPertamaMs: +pathMs.toFixed(3), path: !!pth, zsNow: P.zs().length, errs: P.errs() };
}
