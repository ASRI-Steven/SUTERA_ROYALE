// tembus_foto.js — Kostum M3b §0.1: foto pratinjau toko (panggung lobi) dari azimut tertentu untuk lembar kontak tembus.
// Karakter dibangun persis seperti lobby.js build(0, skinId) saat pratinjau toko (palet skin, tanpa rompi/ransel/helm, aura,
// kostum bermodel ditunggu sampai terpasang), pose lobi { speed 0, armed, aim, gunKind }, meja putar dihentikan (rotasi
// diatur di sini). Kamera tetap di depan tempat anggota 0 (fov 34 = fov lobi). Panggil `cdp shot` sesudahnya.
// ARGS: skin, varian, jenis, azimut (derajat; 0 = menghadap kamera, + = berputar ke kiri karakter), pose (siaga|bidik),
//       jarak kamera (m), tinggi target (m)
const [skin = 'char_ondel', variant = 'm1', kind = 'ar', azS = '0', pose = 'siaga', distS = '2.3', tyS = '1.22'] = ARGS;
const rig = await import('/map/rig.js');
const SK = await import('/game/skins.js');
const THREE = await import('three');
const G = window.__G, lob = G.scene.getObjectByName('lobby');
if (!window.__TF) {
  const st = document.createElement('style');
  st.textContent = '#menu,#hud,.h-fps,#lobby,.lb-top,.lb-nav,#end,[class^=h-]{display:none!important}';
  document.head.appendChild(st);
  const F = (window.__TF = { key: '', ch: null, pose: null, cam: null });
  const m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh));
  F.spot = m0.position.clone(); F.yaw0 = m0.rotation.y;
  const cam = G.camera, la = cam.lookAt.bind(cam);
  cam.lookAt = function (...a) { const c = F.cam; if (c) { cam.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); } else la(...a); };
  const loop = () => { if (F.ch) { F.ch.rig.pose(F.pose, 0); F.ch.root.updateMatrixWorld(true); } requestAnimationFrame(loop); };
  loop();
}
const F = window.__TF;
for (const o of lob.children) if (o !== (F.ch && F.ch.root) && o.children.some((c) => c.isSkinnedMesh)) o.visible = false;
const key = skin + '|' + variant + '|' + kind;
let cos = null;
if (F.key !== key) {
  if (F.ch) { F.ch.cosTok = (F.ch.cosTok || 0) + 1; lob.remove(F.ch.root); F.ch = null; }
  const BASE = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const sk = SK.charOutfit(skin), look = { variant, hair: 0 };
  const ch = rig.buildCharacter({ ...BASE, ...(sk ? sk.outfit : {}) }, {}, look);
  ch.setGear('hair', true); ch.setGear('pack', false); ch.setGear('vest', 0); ch.setGear('helmet', 0);
  ch.setGear('gun_' + kind, true);
  const s = SK.skinById(skin);
  SK.setCharAura(ch, s && s.aura);
  ch.root.position.copy(F.spot);
  lob.add(ch.root);
  cos = await SK.equipCostume(ch, skin, look);
  F.ch = ch; F.key = key;
}
F.pose = { speed: 0, armed: true, aim: pose === 'bidik', pitch: 0, moveYaw: 0, gunKind: kind };
const R = F.ch.rig;
R.phase = 0; R.t = 0;
for (let i = 0; i < 12; i++) R.pose(F.pose, 0.1);
F.ch.root.rotation.y = F.yaw0 + (+azS * Math.PI) / 180;
F.ch.root.updateMatrixWorld(true);
const d = +distS, ty = +tyS, dx = Math.sin(F.yaw0), dz = Math.cos(F.yaw0);
F.cam = { p: new THREE.Vector3(F.spot.x + dx * d, ty + 0.16, F.spot.z + dz * d), t: new THREE.Vector3(F.spot.x, ty, F.spot.z) };
await new Promise((r) => { let k = 0; const f = () => (++k >= 4 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
return { key, costume: F.ch.costume ? F.ch.costume.id : null, cos };
