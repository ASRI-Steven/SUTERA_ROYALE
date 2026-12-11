// m4-perf.js — alat uji Senjata M4a (agen senjata-m4): ukur kasar beban adegan padat (rancangan §4.4). Berkas game tidak diubah.
//   cdp run m4-perf.js [jumlahBot=60] [senjata=pdw,burst,lmg] [frame=300]
// Pemain di trotoar uji menghadap selatan; N bot dipindah ke kipas di depan kamera (jarak 3–120 m), semua memegang senjata
// daftar (bergiliran). Lalu F4 → Ultra, 60 frame tunggu, ukur `frame` frame: draw call & segitiga per frame (semua pass,
// renderer.info tanpa reset otomatis), selang rAF (median, p90), ms pengatur kualitas, statistik kerumunan.
const [nS = '60', kindsS = 'pdw,burst,lmg', framesS = '300'] = ARGS;
const G = window.__G, T = window.__T;
const N = +nS, kinds = kindsS.split(','), NF = +framesS;
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const X0 = 270.3, Y0 = 1668.0;
if (G.phase === 'menu') await T.drop(X0, Y0, 0, -0.02, 0);
const me = G.me;
me.pos.set(X0, 0, -Y0); G.player.st.yaw = 0; G.player.st.pitch = -0.02; G.player.st.ads = false;
// F4 sampai Ultra manual (−1 → 0)
if (!window.__PERF) { window.__PERF = 1; document.dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code: 'F4', key: 'F4', bubbles: true })); }
let n = 0;
const place = () => {
  n = 0;
  for (const b of G.bots.bots) {
    if (n >= N) break;
    const t = n / Math.max(1, N - 1), d = 3 + 117 * t * t, lat = (n % 2 ? 1 : -1) * Math.min(0.45 * d, 30) * ((n * 0.618) % 1);
    b.state = 'ground'; b.grounded = true; b.alive = true; b.down = false; b.hp = 100;
    b.pos.set(X0 + lat, 0, -(Y0 - d)); if (b.vel) b.vel.set(0, 0);
    b.weapons[0] = { kind: kinds[n % kinds.length], mag: 30 }; b.cur = 0;
    n++;
  }
};
place();
await frames(60);
const R = G.renderer;
R.info.autoReset = false;
const calls = [], tris = [], dts = [];
let last = performance.now();
await new Promise((res) => {
  let k = 0;
  const f = (t) => {
    if (k > 0) { calls.push(R.info.render.calls); tris.push(R.info.render.triangles); dts.push(t - last); }
    last = t; R.info.reset();
    if (k % 30 === 0) place(); // bot tetap di tempatnya (AI menggesernya pelan)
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
const fpsEl = document.querySelector('.h-fps');
return { bots: n, tier: G.post ? G.post.tier.label : '-', calls: med(calls), tris: med(tris), dtMed: +med(dts).toFixed(2), dtP90: +p90(dts).toFixed(2), gov: fpsEl ? fpsEl.textContent : '', crowd: { gearTris: st.gearTris, bodyTris: st.tris }, gun, logs: (window.__LOGS || []).length };
