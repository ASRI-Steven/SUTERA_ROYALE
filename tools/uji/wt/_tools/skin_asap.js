// Uji asap Skin v2 M3b (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat 27 Nov 2026.
// Butuh vwaktu.js (__V), etalase.js (__E), fpskin.js (__H), gerbang.js (__GT). Galat konsol dibaca terpisah: `cdp logs`.
//   cdp run skin_asap.js toko <id...>   (fase menu) Toko → Senjata: tiap kartu id dibuka; bila ada "Lihat efek", keempat
//                                        tombol diklik (Kill & Finisher sampai beruntun 5); lalu tab Bundel (jumlah kartu)
//   cdp run skin_asap.js laga <id>      orang pertama: 30 peluru, isi ulang, cabut, periksa, kill 1/3/5 (+ finisher korban 6 m);
//                                        KeyV orang ketiga: 10 peluru + kill; grafis Hemat: 10 peluru + kill; efek Mati: 10 peluru +
//                                        kill (emitted tidak naik); kembali Ultra & Penuh
//   cdp run skin_asap.js bot            bot menembak 500× (combat.fire) + 20 kill bot oleh bot: Δemitted harus 0
const G = window.__G, V = window.__V;
const [mode, ...ids] = ARGS;
const out = { mode };
const go = async (n) => { for (let i = 0; i < n; i++) { await V.step(1); if (window.__H && G.phase === 'play') window.__H.hold(); } };
const E = () => { const s = G.sfx.stats(); return { vm: s.vm.emitted, dunia: s.world.emitted }; };
const dE = (a) => { const b = E(); return { vm: b.vm - a.vm, dunia: b.dunia - a.dunia }; };
if (mode === 'toko') {
  const Em = window.__E; Em.ui(true);
  await Em.shop('gun');
  out.kartu = {};
  for (const id of ids) {
    const r = await Em.pick(id, 'ar');
    const btns = [...document.querySelectorAll('#menu [data-fxdemo]')].map((b) => b.dataset.fxdemo);
    const rec = { pick: r, lihatEfek: btns, killfx: !!document.querySelector('#menu [data-killfx]'), emitted: {} };
    const e0 = E();
    for (const k of btns) {
      const reps = k === 'kill' || k === 'finisher' ? 5 : 1;
      for (let i = 0; i < reps; i++) { const b = document.querySelector(`#menu [data-fxdemo="${k}"]`); if (b) b.click(); await go(k === 'finisher' ? 170 : 90); }
    }
    rec.emitted = dE(e0);
    const kol = [...document.querySelectorAll('#menu .lb-col')].map((c) => c.querySelector('h4') && c.querySelector('h4').textContent);
    rec.koleksi = kol;
    out.kartu[id] = rec;
  }
  await Em.click('[data-tab="set"]'); await go(20);
  out.bundel = { tab: !!document.querySelector('#menu [data-tab="set"]'), kartu: document.querySelectorAll('#menu [data-set]').length, ids: [...document.querySelectorAll('#menu [data-set]')].map((b) => b.dataset.set) };
  await Em.click('[data-tab="gun"]'); await go(10);
  return out;
}
const H = window.__H, GT = window.__GT, st = G.player.st;
if (G.phase !== 'play') await H.prep({ x: 120, y: -260, yaw: 0, pitch: 0.04 });
const shoot = async (n, gap = 4) => { for (let i = 0; i < n; i++) { st.firing = true; st.trigger = true; await go(1); st.firing = false; st.trigger = false; await go(gap); } };
async function killN(n, dist) { // n kill beruntun (n − 1 di belakang kamera), kill terakhir di dist m depan kamera
  await V.step(262, 50); H.hold();
  const w = G.player.weapon();
  for (let i = 0; i < n - 1; i++) { const f = GT._foe(); GT._place(f, -30); G.kill(f, G.me, w, 'body'); await go(3); }
  const f = GT._foe(); GT._place(f, dist); G.kill(f, G.me, w, 'body'); await go(150);
}
if (mode === 'laga') {
  const id = ids[0]; await H.gfx(0);
  Object.assign(st, { tpp: false, ads: false }); if (window.__T) window.__T.cam = null;
  await H.theme(id); await H.gun('ar', 30); await go(20);
  let e = E(); await shoot(30, 5); out.tembak30 = dE(e);                                   // 30 peluru (isi ulang otomatis bila habis)
  e = E(); H.cues.length = 0; await H.tap('KeyR'); await go(200); out.isiUlang = { ...dE(e), cue: H.cues.map((c) => c.k).join(',') };
  e = E(); await GT.cabut(id); out.cabut = dE(e);
  e = E(); await GT.periksa(id); out.periksa = dE(e);
  for (const n of [1, 3, 5]) { await H.gun('ar'); e = E(); await killN(n, 6); out['kill' + n] = dE(e); }
  st.tpp = true; await go(30); e = E(); await shoot(10, 5); await killN(1, 8); out.orangKetiga = { ...dE(e), vmHidup: G.sfx.stats().vm.alive };
  st.tpp = false; await go(10);
  await H.gfx(4); e = E(); await shoot(10, 5); await killN(1, 6); out.hemat = { ...dE(e), tier: G.post.tier.id };
  await H.gfx(0);
  const lv = G.sfx.level; G.sfx.setLevel(0); e = E(); await shoot(10, 5); await killN(1, 6); out.mati = dE(e); G.sfx.setLevel(lv);
  out.peak = { vm: G.sfx.stats().vm.peak, dunia: G.sfx.stats().world.peak };
  return out;
}
if (mode === 'bot') {
  const Wp = await import('/game/weapons.js'), w = { def: Wp.WEAPONS.ar, kind: 'ar' };
  const bots = G.agents.filter((b) => !b.isPlayer && b.alive).slice(0, 10), e = E();
  for (let i = 0; i < 500; i++) {
    const b = bots[i % bots.length], o = b.pos.clone(); o.y += 1.4;
    const d = G.camera.getWorldDirection(o.clone()).set(Math.sin(i), -0.05, Math.cos(i)).normalize();
    G.combat.fire(b, o, d, w, 1.5);
    if ((i & 15) === 15) await go(1);
  }
  for (let i = 0; i < 20; i++) { const s = bots[i % bots.length], f = G.agents.find((x) => x.alive && !x.isPlayer && x !== s && x.team !== s.team && !x.down); if (f) G.kill(f, s, w, 'body'); await go(2); }
  await go(30);
  out.bot = { ...dE(e), penembak: bots.length };
  return out;
}
return 'mode tidak dikenal';
