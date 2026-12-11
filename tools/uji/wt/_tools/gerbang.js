// Pembantu lembar gerbang visual skin senjata (alat lokal, BUKAN bagian repo). Dibuat Skin v2 M3a (25 Nov).
// Butuh vwaktu.js (__V), etalase.js (__E) untuk lobi, fpskin.js (__H) untuk pertandingan. Tiap metode menyiapkan SATU frame
// lalu berhenti (waktu beku); potret diambil pemanggil dengan `cdp shot`.
//   lobi:  await __GT.etalase(id, derajat)   etalase senjata di toko, meja putar dikunci di sudut itu, UI disembunyikan
//          await __GT.tangan(id)             anggota regu 0 memegang senapan ber-skin id (tab karakter, pratinjau baju bawaan)
//   pertandingan (orang pertama, setelah __H.prep):
//          await __GT.diam(id) · tembak(id, ads) · isi(id, 'out'|'in'|'bolt') · cabut(id) · periksa(id)
//          await __GT.kill(id, n, detik)         kill beruntun n (korban di belakang kamera: hanya efek di senjata), frame ke-detik
//          await __GT.finisher(id, n, jarak, detik)  korban di depan kamera sejauh `jarak`, frame ke-detik setelah kill ke-n
//          await __GT.tp(id, 'tembak'|'finisher')   orang ketiga dari belakang
//          await __GT.lod(id, jenis)            orang ketiga, karakter pemain memegang senjata jenis itu (model dunia LOD1)
const G = window.__G, V = window.__V;
const go = async (n) => { for (let i = 0; i < n; i++) { await V.step(1); if (window.__H && G.phase === 'play') window.__H.hold(); } };
const F = (s) => Math.round(s * 60);
const T = window.__GT = {
  async etalase(id, deg) {
    const E = window.__E;
    E.ui(true);
    if (this._shopId !== id) { await E.shop('gun'); await E.pick(id, 'ar'); this._shopId = id; }
    E.pin(deg * Math.PI / 180); E.ui(false); await V.step(8);
    return 'ok';
  },
  async tangan(id) { // regu di layar utama lobi (panel ditutup), skin senjata dipakai = id
    const E = window.__E, Pf = await import('/game/profile.js');
    E.unpin(); E.ui(true); this._shopId = null;
    Pf.profile.equipped.weapon = id;
    const home = document.querySelector('#menu .lb-nav [data-go="toko"]'); if (home) home.click(); await V.step(4); // tutup panel toko (klik lagi)
    if (document.getElementById('menu').classList.contains('lb-open')) { const x = document.querySelector('#menu [data-panel] header [data-go]'); if (x) x.click(); }
    await V.step(260); E.ui(false); await V.step(4);
    return 'ok';
  },
  async diam(id) { const H = window.__H; await H.theme(id); await H.gun('ar'); await go(60); return 'ok'; },
  async tembak(id, ads) {
    const H = window.__H, st = G.player.st; await H.theme(id); await H.gun('ar'); G.sfx.vmLayer.clear();
    if (ads) { st.ads = true; await go(32); }
    for (let i = 0; i < 2; i++) { st.firing = true; st.trigger = true; await go(1); st.firing = false; await go(i ? 3 : 7); }
    const r = G.sfx.stats(); if (ads) { this._ads = true; } return r.vm.alive;
  },
  async isi(id, ev) {
    const H = window.__H;
    if (ev === 'out' || !this._rl) { G.player.st.ads = false; await H.theme(id); await H.gun('ar', 0); G.sfx.vmLayer.clear(); H.cues.length = 0; await H.tap('KeyR'); this._rl = true; }
    const want = { out: 'out', in: 'in', bolt: 'bolt' }[ev], after = { out: 6, in: 9, bolt: 6 }[ev];
    for (let i = 0; i < 400; i++) { if (H.cues.some((c) => c.k === want)) break; await go(1); }
    await go(after);
    if (ev === 'bolt') this._rl = false;
    return 'ok';
  },
  async cabut(id) { const H = window.__H; G.player.st.ads = false; await H.theme(id); await H.gun('smg'); G.me.weapons[1] = { kind: 'ar', mag: 30 }; G.player.select(1, true); await go(34); return 'ok'; },
  async periksa(id) { const H = window.__H; await H.theme(id); await H.gun('ar'); G.player.vm.inspect(); await go(62); return 'ok'; },
  _foe() { return G.agents.find((b) => b.alive && !b.isPlayer && b.team !== G.me.team && !b.down); },
  _place(f, dist) { const cd = G.camera.getWorldDirection(G.camera.position.clone()); cd.y = 0; cd.normalize(); f.pos.set(G.me.pos.x + cd.x * dist, 0, G.me.pos.z + cd.z * dist); f.state = 'ground'; },
  async _streak(id, n, dist) { // n−1 kill di belakang kamera, jeda 2,2 dtk, lalu kill ke-n di `dist` (negatif = di belakang)
    const H = window.__H; await H.theme(id); await V.step(262, 50); H.hold(); await H.gun('ar'); G.sfx.vmLayer.clear(); G.sfx.world.clear();
    const w = G.player.weapon();
    for (let i = 0; i < n - 1; i++) { const f = this._foe(); this._place(f, -30); G.kill(f, G.me, w, 'body'); }
    if (n > 1) { await go(132); G.sfx.vmLayer.clear(); G.sfx.world.clear(); }
    const f = this._foe(); this._place(f, dist); G.kill(f, G.me, w, 'body');
    this._t = 0;
  },
  async kill(id, n, sec) { // frame berurutan untuk n yang sama: panggil dengan detik naik
    if (this._k !== id + n || sec <= this._t) { await this._streak(id, n, -30); this._k = id + n; }
    await go(F(sec - this._t)); this._t = sec; return 'ok';
  },
  async finisher(id, n, dist, sec) {
    if (this._f !== id + n + '@' + dist || sec <= this._t) { await this._streak(id, n, dist); this._f = id + n + '@' + dist; }
    await go(F(sec - this._t)); this._t = sec; return 'ok';
  },
  async tp(id, what) {
    const H = window.__H, st = G.player.st; if (window.__T) window.__T.cam = null;
    await H.theme(id); await H.gun('ar'); st.tpp = true; await go(40);
    if (what === 'tembak') { for (let i = 0; i < 2; i++) { st.firing = true; st.trigger = true; await go(1); st.firing = false; await go(i ? 3 : 7); } }
    else { this._f = null; await this._streak(id, 3, 9); await go(F(0.9)); }
    return 'ok';
  },
  async lod(id, kind) { // orang ketiga + kamera bebas di depan-kanan senjata yang dipegang karakter (model dunia LOD1)
    const H = window.__H, st = G.player.st, Tt = window.__T; Tt.cam = null; await H.theme(id); st.tpp = true; await H.gun(kind); await go(20); // arah kamera pemain, bukan kamera bebas sebelumnya
    const f = G.camera.getWorldDirection(G.camera.position.clone()); f.y = 0; f.normalize();
    const r = { x: -f.z, z: f.x }, P = G.me.pos, gx = P.x + f.x * 0.35, gz = P.z + f.z * 0.35, gy = 1.3;
    Tt.camAt(gx + r.x * 1.1 + f.x * 0.7, -(gz + r.z * 1.1 + f.z * 0.7), gy + 0.15, gx, -gz, gy);
    await go(12); return 'ok';
  },
  async fp() { if (window.__T) window.__T.cam = null; G.player.st.tpp = false; await go(20); return 'ok'; },
};
return 'ok';
