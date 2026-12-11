// ARGS: kind, withKind(0/1), view(front|left|right|under), aim(0/1)
const [kind='ar', withKind='1', view='front', aim='0'] = ARGS;
const THREE = await import('three');
const rig = await import('/map/rig.js');
const G = window.__G, lob = G.scene.getObjectByName('lobby');
if (!window.__H) {
  const st = document.createElement('style'); st.textContent = '#menu,#hud,.h-fps{display:none!important}'; document.head.appendChild(st);
  window.__H = { chars: {} };
  const cam = G.camera, la = cam.lookAt.bind(cam);
  cam.lookAt = function (...a) { if (window.__H.cam) { const c = window.__H.cam; cam.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); cam.fov = c.fov; cam.clearViewOffset && cam.view && cam.clearViewOffset(); cam.updateProjectionMatrix(); } else la(...a); };
}
const H = window.__H;
const m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh));
for (const o of lob.children) if (o !== H.cur) o.visible = false;
if (H.cur) { lob.remove(H.cur); }
const OUT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
const ch = rig.buildCharacter(OUT, {}, { variant: 'm1', hair: 0 });
ch.setGear('hair', true); ch.setGear('gun_' + kind, true);
ch.root.position.copy(m0.position); ch.root.position.x += 0; ch.root.rotation.y = 0;
lob.add(ch.root); H.cur = ch.root;
const pose = { speed: 0, armed: true, aim: aim === '1', pitch: 0, moveYaw: 0 };
if (withKind === '1') pose.gunKind = kind;
for (let i = 0; i < 40; i++) ch.rig.pose(pose, 0.05);
ch.root.updateMatrixWorld(true);
H.pose = pose; H.ch = ch;
if (!H.tick) { H.tick = 1; const loop = () => { if (H.ch) { H.ch.rig.pose(H.pose, 0.016); H.ch.root.updateMatrixWorld(true); } requestAnimationFrame(loop); }; loop(); }
const gp = new THREE.Vector3().setFromMatrixPosition(ch.rig.b.gun.matrixWorld);
const hl = new THREE.Vector3().setFromMatrixPosition(ch.rig.b.handL.matrixWorld);
const tgt = gp.clone().lerp(hl, 0.6);
const D = { front: [0.25, 0.15, 1.0], left: [1.0, 0.1, 0.25], right: [-1.0, 0.1, 0.3], under: [0.5, -0.7, 0.6], full: [0.6, 0.2, 3.2] }[view];
const dist = view === 'full' ? 1 : 0.95;
H.cam = { p: tgt.clone().add(new THREE.Vector3(...D).multiplyScalar(dist)), t: view === 'full' ? new THREE.Vector3(m0.position.x, 1.0, m0.position.z) : tgt, fov: 34 };
// ukur: jarak pergelangan kiri → titik guard GLB (dunia)
const W = await import('/game/weapons.js');
let guard = null; try { const r = await fetch('/game/assets/weapons/weapons.json').then((r) => r.json()); const w = r.weapons.find((x) => x.kind === kind); guard = w.guard; } catch (e) {}
const gw = guard ? new THREE.Vector3(-guard[0], guard[1], -guard[2]).applyMatrix4(ch.rig.b.gun.matrixWorld) : null;
// ujung tangan: handL bone local (0,-0.09,0)
const palm = new THREE.Vector3(0, -0.08, 0).applyMatrix4(ch.rig.b.handL.matrixWorld);
await new Promise((r) => setTimeout(r, 400));
return { kind, withKind, wristToGuard: gw ? +hl.distanceTo(gw).toFixed(3) : null, palmToGuard: gw ? +palm.distanceTo(gw).toFixed(3) : null };
