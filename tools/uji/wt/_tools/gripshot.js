// Foto close-up pegangan di panggung lobi (agen kostum). ARGS: kind, view(front|left|right|under|top|full|rfront), pose(siaga|bidik|tiarap|jongkok|duduk|rl:<0..1>), variant
const [kind = 'ar', view = 'front', pose = 'siaga', variant = 'm1'] = ARGS;
const THREE = await import('three');
const rig = await import('/map/rig.js');
const G = window.__G, lob = G.scene.getObjectByName('lobby');
if (!window.__H) {
  const st = document.createElement('style'); st.textContent = '#menu,#hud,.h-fps,#lobby,.lb-top,.lb-nav{display:none!important}'; document.head.appendChild(st);
  window.__H = {};
  const cam = G.camera, la = cam.lookAt.bind(cam);
  cam.lookAt = function (...a) { if (window.__H.cam) { const c = window.__H.cam; cam.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); cam.fov = c.fov; if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); } else la(...a); };
}
const H = window.__H;
const m0 = H.m0 || (H.m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh)));
for (const o of lob.children) if (o !== H.cur && o.children.some((c) => c.isSkinnedMesh)) o.visible = false;
if (H.cur) lob.remove(H.cur);
const OUT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
const ch = rig.buildCharacter(OUT, {}, { variant, hair: 0 });
ch.setGear('hair', true); ch.setGear('gun_' + kind, true);
ch.root.position.copy(m0.position); ch.root.rotation.y = 0;
lob.add(ch.root); H.cur = ch.root;
const s = { speed: 0, armed: true, aim: pose === 'bidik', crouch: pose === 'jongkok', prone: pose === 'tiarap', sit: pose === 'duduk' ? 'car' : null, pitch: 0, moveYaw: 0, gunKind: kind };
if (pose.startsWith('rl')) s.reload = +pose.slice(2);
for (let i = 0; i < 60; i++) ch.rig.pose(s, 0.05);
ch.root.updateMatrixWorld(true);
H.pose = s; H.ch = ch;
if (!H.tick) { H.tick = 1; const loop = () => { if (H.ch) { H.ch.rig.pose(H.pose, 0); H.ch.root.updateMatrixWorld(true); } requestAnimationFrame(loop); }; loop(); }
const hl = new THREE.Vector3().setFromMatrixPosition(ch.rig.b.handL.matrixWorld);
const hr = new THREE.Vector3().setFromMatrixPosition(ch.rig.b.handR.matrixWorld);
const tgt = view === 'rfront' ? hr : hl;
const D = { front: [0.15, 0.1, 1.0], rfront: [-0.3, 0.1, 1.0], left: [1.0, 0.1, 0.1], right: [-1.0, 0.15, 0.2], under: [0.4, -0.8, 0.5], top: [0.2, 1, 0.3], full: [0.6, 0.2, 3.2], fside: [3.2, 0.2, 0.6], mid: [0.5, 0.15, 1.3] }[view];
const far = view === 'full' || view === 'fside', mid = view === 'mid';
H.cam = { p: tgt.clone().add(new THREE.Vector3(...D).multiplyScalar(far || mid ? 1 : 0.55)), t: mid ? new THREE.Vector3(m0.position.x, ch.root.position.y + 1.15, m0.position.z) : far ? new THREE.Vector3(m0.position.x, ch.root.position.y + (pose === 'tiarap' ? 0.3 : 1.0), m0.position.z) : tgt, fov: 34 };
await new Promise((r) => setTimeout(r, 300));
return 'ok';
