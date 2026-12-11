// Pembantu uji skin orang pertama di pertandingan (alat lokal, BUKAN bagian repo). Dibuat Skin v2 M2s (25 Nov).
// Butuh vwaktu.js (__V) lebih dulu; fxprobe.js (__P) untuk ukur. Semua lewat API modul game yang ada, kode game tidak diubah.
//   cdp run fpskin.js → window.__H
//   await __H.prep({ x, y, yaw, pitch })   mulai pertandingan, pemain di tanah, kebal, peluru penuh
//   await __H.gfx(tier)                    0 Ultra … 4 Hemat (lewat F4 seperti pemain)
//   await __H.theme(id)                    pakai skin senjata id di orang pertama (profile.equipped + applyEquipped)
//   await __H.gun(kind, mag)               senjata kind di slot 0, dicabut sampai tampil
//   __H.key(code, down)                    tombol sintetis; await __H.tap(code)
//   __H.cues                               catatan kejadian isi ulang/cabut/periksa: [{ t, k, ev, e0, e1 }] (sfx.cue & sfx.event
//                                          dibungkus; e0..e1 = nomor emisi lapisan VM → instans i = nomor % max)
//   __H.own(c)                             → fungsi only(kartu) untuk __P.vm: hanya kartu milik kejadian c
//   await __H.watch(n, fn)                 jalankan n frame; tiap frame fn(i) (boleh async)
const G = window.__G, V = window.__V;
if (!V) return 'pasang vwaktu.js dulu';
const S = await import('/game/skins.js'), Pf = await import('/game/profile.js'), Wp = await import('/game/weapons.js');
const sfx = G.sfx;
const H = window.__H = {
  cues: [], S, Pf, Wp,
  key(code, down = true) { dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); },
  async tap(code, hold = 2) { this.key(code, true); await V.step(hold); this.key(code, false); await V.step(1); },
  async prep({ x = 120, y = -260, yaw = 0, pitch = 0.04 } = {}) {
    if (G.phase === 'menu') { G.startMatch(); await V.step(4); }
    const me = G.me;
    me.state = 'ground'; me.grounded = true; me.alive = true; me.hp = 100; me.vy = 0; me.down = false;
    me.pos.set(x, 0, -y); me.vel.set(0, 0);
    Object.assign(G.player.st, { yaw, pitch, floorY: 0, tpp: false });
    if (G.plane) G.plane.visible = false;
    G.refreshShadows(me.pos);
    for (const k of Object.keys(me.ammo)) me.ammo[k] = 9999;
    for (const k of ['light', 'rifle', 'shell', 'magnum', 'sniper']) me.ammo[k] = 9999;
    if (window.__T) window.__T.god = true;
    await V.step(30);
    this.x = x; this.y = y; this.yaw = yaw; this.pitch = pitch;
    return { phase: G.phase, state: me.state };
  },
  hold() { const me = G.me; me.pos.set(this.x, 0, -this.y); me.vel.set(0, 0); G.player.st.yaw = this.yaw; G.player.st.pitch = this.pitch; },
  _man: -1,
  async gfx(tier) { // F4: Otomatis (−1) → Ultra (0) → Tinggi → Sedang → Rendah → Hemat (4) → Otomatis; satu muat halaman = mulai −1
    const n = ((tier - this._man) % 6 + 6) % 6;
    for (let i = 0; i < n; i++) { await this.tap('F4'); this._man = this._man >= 4 ? -1 : this._man + 1; }
    await V.step(4);
    return G.post.tier.id;
  },
  async theme(id) {
    Pf.profile.equipped.weapon = id;
    S.applyEquipped(null, G.player.vm);
    await V.step(3);
    return sfx.themeName && sfx.themeName((S.skinById(id).th || {}).fx) ? (S.skinById(id).th.fx.id) : null;
  },
  async gun(kind, mag = null) {
    const me = G.me, def = Wp.WEAPONS[kind];
    me.weapons[0] = { kind, mag: mag == null ? def.mag : mag };
    me.cur = -1; G.player.select(0, true);
    const A = { gun: null }; let n = 0;
    for (; n < 120; n++) { await V.step(1); this.hold(); if (G.player.vm.anchors && sfx.vmLayer && G.player.st.switchEnd < G.now) break; }
    await V.step(40); this.hold();
    return n;
  },
  own(c) { const L = sfx.vmLayer, M = L.max; return (k) => { for (let e = c.e0; e < c.e1; e++) if (e % M === k.i) return true; return false; }; },
  async watch(n, fn) { for (let i = 0; i < n; i++) { await V.step(1); this.hold(); if (fn) await fn(i); } },
};
if (!sfx.__wrapped) {
  const oc = sfx.cue, oe = sfx.event;
  const em = () => (sfx.vmLayer ? sfx.vmLayer.stats().emitted : 0); // e0..e1 = nomor emisi kejadian ini (indeks instans = nomor % max)
  sfx.cue = function (agent, ck) { const e0 = em(), ev = oc.call(this, agent, ck); window.__H.cues.push({ t: V.t, k: ck, ev, e0, e1: em() }); return ev; };
  sfx.event = function (agent, ev) { const e0 = em(), r = oe.call(this, agent, ev); window.__H.cues.push({ t: V.t, k: ev, ev, e0, e1: em() }); return r; };
  sfx.__wrapped = true;
}
return 'ok';
