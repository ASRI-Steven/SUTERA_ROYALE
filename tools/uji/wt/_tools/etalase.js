// Helper etalase toko (alat lokal, BUKAN bagian repo). Butuh vwaktu.js terpasang lebih dulu (window.__V).
//   cdp run etalase.js  → window.__E
// Semua akses lewat graf adegan (grup 'lobby') dan klik DOM; kode game tidak diubah.
//   __E.shop(tab)                 buka Toko (tab 'gun' | 'char')
//   __E.pick(id, kind)            pilih kartu skin + jenis senjata etalase, tunggu etalase tampil & kamera tenang
//   __E.pin(rad) / __E.unpin()    kunci sudut meja putar (rotation.y grup senjata etalase) lewat properti instans
//   __E.chars()                   akar karakter di panggung lobi [{ root, d = jarak datar ke S (m) }]
//   __E.state('A'|'B'|'C'|'D', n) A apa adanya · B anggota 0 disembunyikan · C efek skin Mati · D latar magenta, hanya etalase
//   __E.ui(on)                    sembunyikan/tampilkan seluruh UI lobi (panel, tag nama, FPS) untuk potret bersih
const G = window.__G, V = window.__V;
if (!V) return 'pasang vwaktu.js dulu';
const E = window.__E = {
  g() { return G.scene.getObjectByName('lobby'); },
  S() { return G.lobby.focus; },
  chars() {
    const S = this.S(), out = [];
    for (const o of this.g().children) if (o.children.some((c) => c.isSkinnedMesh)) out.push({ root: o, d: Math.hypot(o.position.x - S.x, o.position.z - S.z) });
    return out;
  },
  showRoot() { return this.g().children.find((o) => !o.children.some((c) => c.isSkinnedMesh) && o.position.y > 0.9); },
  hold() { const r = this.showRoot(); return r && r.children.length ? r.children[r.children.length - 1] : null; },
  member0() { const c = this.chars().find((x) => x.d < 0.05); return c ? c.root : null; },
  async click(sel) { const el = document.querySelector('#menu ' + sel); if (!el) return false; el.click(); await V.step(2); return true; },
  async shop(tab = 'gun') {
    const menu = document.getElementById('menu'), t = menu.querySelector('[data-ptitle]');
    if (!menu.classList.contains('lb-open') || !t || t.textContent !== 'Toko') await this.click('.lb-nav [data-go="toko"]'); // DOM panel lama tetap ada walau tertutup
    await this.click(`[data-tab="${tab}"]`);
    await V.step(30);
    return true;
  },
  async pick(id, kind) {
    const sel = document.querySelector(`#menu [data-skin="${id}"]`);
    if (!sel) return 'kartu tidak ada: ' + id;
    if (!sel.classList.contains('sel')) { sel.click(); await V.step(2); }
    if (kind) { const k = document.querySelector(`#menu [data-kind="${kind}"]`); if (k && k.getAttribute('aria-pressed') !== 'true') { k.click(); await V.step(2); } }
    const n = await V.until(() => { const h = this.hold(); return h && h.visible; }, 900);
    await V.step(150); // kamera & geser panel tenang (k = 1 − e^(−3,4·dt))
    return n;
  },
  pinA: null,
  pin(a) {
    const h = this.hold();
    if (!h) return false;
    const r = h.rotation;
    Object.defineProperty(r, 'y', { configurable: true, get() { return this._y; }, set(v) { const a = window.__E.pinA; this._y = a == null ? v : a; this._onChangeCallback(); } });
    this.pinA = a; r.y = a;
    return true;
  },
  unpin() { this.pinA = null; },
  _hidden: [], _bg: undefined, _lvl: null,
  color(r, g, b) { // THREE.Color tanpa import: konstruktor diambil dari material mana pun di adegan
    let C = null;
    G.scene.traverse((o) => { if (!C && o.material && o.material.color && o.material.color.isColor) C = o.material.color.constructor; });
    return new C(r, g, b);
  },
  async state(s, steps = 3) { // steps = frame yang dijalankan sesudahnya (0 = tidak ada)
    for (const [o, v] of this._hidden) o.visible = v; // pulihkan keadaan sebelumnya
    this._hidden.length = 0;
    if (this._bg !== undefined) { G.scene.background = this._bg; this._bg = undefined; }
    if (this._lvl != null) { G.sfx.setLevel(this._lvl); this._lvl = null; }
    const hide = (o) => { this._hidden.push([o, o.visible]); o.visible = false; };
    if (s === 'B') { const m = this.member0(); if (m) hide(m); }
    else if (s === 'C') { this._lvl = G.sfx.level; G.sfx.setLevel(0); }
    else if (s === 'D') {
      const g = this.g(), sr = this.showRoot();
      for (const o of G.scene.children) if (o !== g && !o.isLight && !o.isCamera) hide(o);
      for (const o of g.children) if (o !== sr) hide(o);
      this._bg = G.scene.background; // kabut dibiarkan (main.js menulis scene.fog.near tiap frame)
      G.scene.background = this.color(1, 0, 1);
    }
    if (steps) await V.step(steps);
    return s;
  },
  ui(on) {
    let st = document.getElementById('__e_ui');
    if (!on && !st) { st = document.createElement('style'); st.id = '__e_ui'; st.textContent = '#menu, #hud, .h-fps, [class^=h-] { visibility: hidden !important; }'; document.head.appendChild(st); }
    if (on && st) st.remove();
  },
};
return 'ok';
