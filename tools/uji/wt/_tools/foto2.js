// foto karakter berkostum di panggung lobi: ARGS skin varian az(deg) dist ty rompi(0-3) ransel(0/1) senjata(kind|'') pose(siaga|bidik) camYoff
const [skin = 'char_garuda', variant = 'm1', azS = '90', distS = '2.6', tyS = '1.15', vestS = '0', packS = '0', kind = 'ar', pose = 'siaga', cyS = '0.16', fwdS = '0', sideS = '0', gripS = 'grip'] = ARGS;
// gripS = 'nogrip': pembanding tulang genggam kostum — bobot genggam rig dinolkan setelah tiap pose (alat saja, bukan kode game)
// fwd/side (m, ruang karakter): sasaran kamera digeser dari pusat karakter (mis. dekat tangan di senjata)
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js'), THREE = await import('three');
const G = window.__G, lob = G.scene.getObjectByName('lobby');
if (!window.__F2) {
  const st = document.createElement('style'); st.textContent = '#menu,#hud,.h-fps,#lobby,.lb-top,.lb-nav,#end,[class^=h-]{display:none!important}'; document.head.appendChild(st);
  const F = (window.__F2 = { ch: null, key: '', cam: null });
  const m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh)); F.spot = m0.position.clone(); F.yaw0 = m0.rotation.y;
  const cam = G.camera, la = cam.lookAt.bind(cam);
  cam.lookAt = function (...a) { const c = F.cam; if (c) { cam.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); } else la(...a); };
  const loop = () => { if (F.ch) { F.ch.rig.pose(F.pose, 1 / 60); if (F.nogrip) F.ch.rig.grip = 0; F.ch.root.updateMatrixWorld(true); } requestAnimationFrame(loop); }; loop();
}
const F = window.__F2;
for (const o of lob.children) if (o !== (F.ch && F.ch.root) && o.children.some((c) => c.isSkinnedMesh)) o.visible = false;
const key = [skin, variant, vestS, packS, kind].join('|');
if (F.key !== key) {
  if (F.ch) { F.ch.cosTok = (F.ch.cosTok || 0) + 1; lob.remove(F.ch.root); }
  const BASE = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const so = SK.charOutfit(skin), look = { variant, hair: 0 };
  const ch = rig.buildCharacter({ ...BASE, ...(so ? so.outfit : {}) }, {}, look);
  ch.setGear('hair', true); ch.setGear('pack', packS === '1'); ch.setGear('vest', +vestS); ch.setGear('helmet', 0);
  if (kind) ch.setGear('gun_' + kind, true);
  ch.root.position.copy(F.spot); lob.add(ch.root);
  await SK.equipCostume(ch, skin, look);
  F.ch = ch; F.key = key;
}
F.pose = { speed: 0, armed: !!kind, aim: pose === 'bidik', pitch: 0, moveYaw: 0, gunKind: kind || null }; F.nogrip = gripS === 'nogrip';
F.ch.root.rotation.y = F.yaw0 + (+azS * Math.PI) / 180;
const d = +distS, ty = +tyS, dx = Math.sin(F.yaw0), dz = Math.cos(F.yaw0);
const yw = F.ch.root.rotation.y, ox = Math.sin(yw) * +fwdS + Math.cos(yw) * +sideS, oz = Math.cos(yw) * +fwdS - Math.sin(yw) * +sideS;
F.cam = { p: new THREE.Vector3(F.spot.x + ox + dx * d, ty + +cyS, F.spot.z + oz + dz * d), t: new THREE.Vector3(F.spot.x + ox, ty, F.spot.z + oz) };
if (fwdS === 'hands') { // sasaran = titik tengah kedua tangan (setelah pose), kamera mundur d dari situ ke arah kamera biasa
  for (let i = 0; i < 40; i++) F.ch.rig.pose(F.pose, 1 / 30);
  F.ch.root.updateMatrixWorld(true);
  const a = new THREE.Vector3().setFromMatrixPosition(F.ch.rig.b.handL.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(F.ch.rig.b.handR.matrixWorld), m = a.add(b).multiplyScalar(0.5);
  F.cam = { p: new THREE.Vector3(m.x + dx * d, m.y + +cyS, m.z + dz * d), t: m };
}
for (let i = 0; i < 40; i++) F.ch.rig.pose(F.pose, 1 / 30);
await new Promise((r) => { let k = 0; const f = () => (++k >= 8 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
return { key, costume: F.ch.costume ? F.ch.costume.id : null };
