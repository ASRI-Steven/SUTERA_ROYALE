// pisir-shot.js — alat uji Senjata M4 hotfix pisir (agen senjata-m4). Beri senjata, bidik (ADS), taruh manekin di garis bidik,
// lalu kembali: potret dengan `cdp shot <file>`. Tidak mengubah berkas game; semua lewat window.__G/__T (setup.js dulu).
//   cdp run pisir-shot.js <kind> <dist m> <tier ultra|hemat|-> <move 0|1> [scope 0|2|4|8] [hud 1|0]
//   cdp run pisir-shot.js stop        (lepas tombol jalan, bidik dilepas)
// Pemain: data (270,3; 1668,0), menghadap selatan sepanjang trotoar lurus (bebas ±120 m). Manekin = karakter rig berdiri
// menghadap pemain, dada (1,25 m) di tengah layar. move=1: berjalan mundur (S) sambil membidik; manekin ikut menjaga jarak.
const [kind = 'ar', distS = '25', tier = 'ultra', moveS = '0', scopeS = '0', hudS = '1'] = ARGS;
const G = window.__G, T = window.__T;
const THREE = await import('three');
const rig = await import('/map/rig.js');
const W = await import('/game/weapons.js');
const P = window.__P || (window.__P = { manual: -1, keys: new Set() });
const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const release = () => { for (const c of P.keys) key('keyup', c); P.keys.clear(); };
if (kind === 'stop') { release(); G.player.st.ads = false; P.follow = null; await frames(10); return 'stopped'; }
release();
// gaya HUD: tampil (bawaan) / sembunyi
if (!P.hudStyle) { P.hudStyle = document.createElement('style'); document.head.appendChild(P.hudStyle); }
P.hudStyle.textContent = hudS === '0' ? '#hud, .h-fps, [class^=h-] { display: none !important; }' : '';
// tingkat grafik manual lewat F4 (−1 otomatis → 0 Ultra … 4 Hemat → −1)
const want = { ultra: 0, hemat: 4 }[tier];
if (want !== undefined) {
  let guard = 0;
  while (P.manual !== want && guard++ < 8) { key('keydown', 'F4'); key('keyup', 'F4'); P.manual = P.manual >= 4 ? -1 : P.manual + 1; await frames(2); }
}
// pemain di titik uji
const X0 = 270.3, Y0 = 1668.0, YAW = 0;
G.player.st.ads = false;
await T.drop(X0, Y0, YAW, -0.02, 0);
const me = G.me;
me.vel && me.vel.set && me.vel.set(0, 0);
// senjata (tanpa aksesori kecuali scope diminta)
const def = W.WEAPONS[kind], slot = def.slot === 2 ? 2 : 0, scope = +scopeS;
me.weapons[0] = me.weapons[1] = me.weapons[2] = null;
me.weapons[slot] = { kind, mag: def.mag, ...(scope ? { att: { scope } } : {}) };
if (scope === 8) me.weapons[slot].zoom = 8;
me.ammo[def.ammo] = 300;
if (me.cur !== slot || G.player.vm.__lastKind !== kind) { me.cur = -1; G.player.select(slot, true); G.player.vm.__lastKind = kind; await sleep(900); }
// manekin (sekali), menghadap pemain
if (!P.man) {
  const OUT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const ch = rig.buildCharacter(OUT, {}, { variant: 'm1', hair: 0 });
  ch.setGear('hair', true); ch.setGear('gun_ar', true);
  ch.root.name = 'pisir_manekin';
  G.scene.add(ch.root);
  P.man = ch; P.pose = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' };
  for (let i = 0; i < 40; i++) ch.rig.pose(P.pose, 0.05);
  const loop = () => {
    if (P.man) {
      if (P.follow) { const f = P.follow, p = me.pos; P.man.root.position.set(p.x + f.fx * f.d, 0, p.z + f.fz * f.d); }
      P.man.rig.pose(P.pose, 0.016); P.man.root.updateMatrixWorld(true);
    }
    requestAnimationFrame(loop);
  };
  loop();
}
const dist = +distS, fx = Math.sin(YAW), fz = Math.cos(YAW);
P.follow = { fx, fz, d: dist };
P.man.root.position.set(me.pos.x + fx * dist, 0, me.pos.z + fz * dist);
P.man.root.rotation.y = YAW + Math.PI;
P.man.root.visible = true;
// bidik, lalu arahkan pitch ke dada manekin (1,25 m)
G.player.st.ads = true;
const o = { gun: new THREE.Matrix4(), muzzle: new THREE.Vector3(), port: new THREE.Vector3(), mag: new THREE.Vector3(), top: new THREE.Vector3() };
for (let i = 0; i < 90; i++) { await frames(2); if (G.player.vm.anchors(o) && o.ads > 0.995) break; }
await frames(6);
const cy = G.camera.position.y, CH = 1.25;
G.player.st.pitch = Math.atan2(CH - cy, dist);
if (moveS === '1') { key('keydown', 'KeyS'); P.keys.add('KeyS'); await sleep(700); }
await frames(20);
G.player.vm.anchors(o);
return { kind, dist, tier: G.post ? G.post.tier.label : 'tanpa post', manual: P.manual, pr: G.renderer.getPixelRatio(), fov: +G.camera.fov.toFixed(2), camY: +cy.toFixed(3), pitchDeg: +(G.player.st.pitch * 57.2958).toFixed(3), ads: +(o.ads || 0).toFixed(3), moving: +(me.moveSpeed || 0).toFixed(2), opticOn: G.player.vm.opticOn, logs: (window.__LOGS || []).length };
