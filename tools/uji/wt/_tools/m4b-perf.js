// m4b-perf.js — alat uji Senjata M4b (agen senjata-m4, 26 Nov): salinan m4-perf.js + argumen mode kipas|alami. Berkas game
// tidak diubah.   cdp run m4b-perf.js [jumlahBot=100] [senjata=11 jenis] [frame=300] [mode=kipas|alami]
// kipas (= m4-perf.js): pemain di trotoar uji menghadap selatan; N bot dipindah ke kipas di depan kamera (3–120 m) dan
//   dikembalikan ke kipas tiap 30 frame.
// alami: bot TIDAK dipindah ke kipas dan tidak dikembalikan: tiap bot berdiri di titik mendarat rencananya sendiri
//   (bots.planJumps saat startMatch; Math.random diberi benih tetap selama startMatch supaya rencananya sama antar-muat),
//   lalu AI bebas. Pemain berdiri di titik mendarat terpadat (bot terbanyak dalam 130 m = jarak gambar senjata
//   kerumunan), menghadap pusat bot-bot itu. Butuh halaman segar (fase menu).
// Lalu F4 → Ultra, 60 frame tunggu, ukur `frame` frame: draw call & segitiga per frame (semua pass, renderer.info tanpa reset
// otomatis), selang rAF (median, p90), tingkat grafik sebelum/sesudah, statistik kerumunan & senjata per LOD.
const [nS = '100', kindsS = 'pistol,smg,ar,shotgun,dmr,sniper,lmg,revolver,burst,pdw,dbs', framesS = '300', mode = 'kipas'] = ARGS;
const G = window.__G, T = window.__T;
const N = +nS, kinds = kindsS.split(','), NF = +framesS;
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const X0 = 270.3, Y0 = 1668.0;
let PX = X0, PY = Y0, YAW = 0;
const arm = (b, n) => {
  b.state = 'ground'; b.grounded = true; b.alive = true; b.down = false; b.hp = 100;
  if (b.vel) b.vel.set(0, 0);
  b.weapons[0] = { kind: kinds[n % kinds.length], mag: 30 }; b.cur = 0;
};
let n = 0;
const place = () => { // kipas
  n = 0;
  for (const b of G.bots.bots) {
    if (n >= N) break;
    const t = n / Math.max(1, N - 1), d = 3 + 117 * t * t, lat = (n % 2 ? 1 : -1) * Math.min(0.45 * d, 30) * ((n * 0.618) % 1);
    arm(b, n);
    b.pos.set(X0 + lat, 0, -(Y0 - d));
    n++;
  }
};
if (mode === 'alami') {
  if (G.phase !== 'menu') return 'alami butuh halaman segar (fase menu)';
  const R0 = Math.random;
  let s = 20261126 >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { G.startMatch(); await frames(3); } finally { Math.random = R0; }
  const L = [];
  for (const b of G.bots.bots) {
    if (L.length >= N) break;
    const land = b.ai.land || b.ai.dropLand;
    if (!land) continue;
    arm(b, L.length);
    b.pos.set(land[0], 0, -land[1]);
    L.push(land);
  }
  n = L.length;
  let best = -1, bi = 0;
  L.forEach(([x, y], i) => { let c = 0; for (const [u, v] of L) if (Math.hypot(u - x, v - y) < 130) c++; if (c > best) { best = c; bi = i; } });
  let cx = 0, cy = 0, cn = 0;
  for (const [u, v] of L) if (Math.hypot(u - L[bi][0], v - L[bi][1]) < 130) { cx += u; cy += v; cn++; }
  PX = L[bi][0]; PY = L[bi][1]; cx /= cn; cy /= cn;
  YAW = Math.hypot(cx - PX, cy - PY) > 1 ? Math.atan2(cx - PX, -(cy - PY)) : 0; // maju = (sin yaw, cos yaw) di XZ three (Z = −y)
  await T.drop(PX, PY, YAW, -0.02, 0);
} else {
  if (G.phase === 'menu') await T.drop(X0, Y0, 0, -0.02, 0);
  place();
}
const me = G.me;
me.pos.set(PX, 0, -PY); G.player.st.yaw = YAW; G.player.st.pitch = -0.02; G.player.st.ads = false;
// F4 sampai Ultra manual (−1 → 0)
if (!window.__PERF) { window.__PERF = 1; document.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code: 'F4', key: 'F4', bubbles: true })); }
await frames(60);
const tier0 = G.post ? G.post.tier.label : '-';
const R = G.renderer;
R.info.autoReset = false;
const calls = [], tris = [], dts = [];
let last = performance.now();
await new Promise((res) => {
  let k = 0;
  const f = (t) => {
    if (k > 0) { calls.push(R.info.render.calls); tris.push(R.info.render.triangles); dts.push(t - last); }
    last = t; R.info.reset();
    if (mode !== 'alami' && k % 30 === 0) place(); // kipas: bot tetap di tempatnya (AI menggesernya pelan)
    if (++k > NF) return res();
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
R.info.autoReset = true;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const p90 = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * 0.9)]; };
const C = G.bots.crowd, st = C.stats();
const gun = C.gear.filter((g) => g.d.name.startsWith('gun_') && g.im.count > 0).map((g) => [g.d.name.slice(4) + (g.d.lod ? '/L2' : '/L1'), g.im.count, (g.d.geo.attributes.position.count / 3) | 0]);
const gunN = { L1: 0, L2: 0, trisL1: 0, trisL2: 0 };
for (const [nm, c, t] of gun) { const k = nm.endsWith('/L2') ? 'L2' : 'L1'; gunN[k] += c; gunN['tris' + k] += c * t; }
let d22 = 0, d130 = 0;
for (const b of G.bots.bots) if (b.alive && b.state === 'ground') { const d = Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z); if (d < 22) d22++; if (d < 130) d130++; }
const fpsEl = document.querySelector('.h-fps');
return { mode, bots: n, at: [+PX.toFixed(1), +PY.toFixed(1), +YAW.toFixed(2)], near: { d22, d130 }, tier: [tier0, G.post ? G.post.tier.label : '-'], calls: med(calls), callsMax: Math.max(...calls), tris: med(tris), trisMax: Math.max(...tris), dtMed: +med(dts).toFixed(2), dtP90: +p90(dts).toFixed(2), gov: fpsEl ? fpsEl.textContent : '', crowd: { gearTris: st.gearTris, bodyTris: st.tris }, gunN, gun, logs: (window.__LOGS || []).length };
