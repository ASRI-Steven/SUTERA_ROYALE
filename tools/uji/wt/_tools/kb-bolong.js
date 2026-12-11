// kb-bolong.js — Kostum bundel §7/§8: lubang badan / isi lengan-kerah terlihat. Di panggung kb-pose.js (panggil kb-pose.js dulu):
// segitiga SEBELUM bagian buatan pertama (kulit + lapisan mhclo + mata, dari costume.json detail) digambar dua kali dari salinan
// geometri: FrontSide abu (penutup) + BackSide magenta; bagian buatan tetap dari mesh badan asli (drawRange sementara, DoubleSide
// seperti di game) → piksel magenta = muka dalam badan/lapisan yang terlihat.
// 8 azimut × pose {siaga, bidik, lari0, jongkok} (+ atas/bawah 35° pada siaga), 480×640, jarak 2,4 m, fov 50. Bahan dipulihkan.
// ARGS: [pose,…] [simpan=1 → window.__KBB gambar sudut terburuk]
const [posesS = 'siaga,bidik,lari0,jongkok', keepS = '0'] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch || !P.ch.costume) return 'panggil kb-pose.js <kostum> dulu';
const ch = P.ch, R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const id = ch.costume.id, variant = ch.variant;
const CJ = await fetch(`/game/assets/costumes/${id}/costume.json`).then((r) => r.json());
const det = CJ.variants[variant].detail, keys = Object.keys(det), NT = body.geometry.index.count / 3;
let acc = NT; const start = {}; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; }
const ie = keys.indexOf('eye'), tBody = ie >= 0 && ie + 1 < keys.length ? start[keys[ie + 1]] : NT;
const gB = body.geometry, dr0 = [gB.drawRange.start, gB.drawRange.count];
const g2 = gB.clone(); g2.setDrawRange(0, tBody * 3);
const mag = new THREE.MeshBasicMaterial({ color: 0xff00ff, side: THREE.BackSide }), cov = new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.9, side: THREE.FrontSide });
const mk = (m) => { const o = new THREE.SkinnedMesh(g2, m); o.skeleton = store; o.frustumCulled = false; o.boundingSphere = body.boundingSphere; o.bindMatrix.copy(body.bindMatrix); o.bindMatrixInverse.copy(body.bindMatrixInverse); return o; };
const m2 = mk(mag), m3 = mk(cov);
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' };
const KP = { siaga: () => ({ ...A0 }), bidik: () => ({ ...A0, aim: true }), jongkok: () => ({ ...A0, crouch: true }) };
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
const frames = (m) => new Promise((r) => { let k = 0; const f = () => (++k >= m ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
async function setPose(pn) {
  P.stop = true;
  for (const k in R.m) if (typeof R.m[k] === 'number') R.m[k] = k === 'punchSide' ? 1 : 0;
  R.phase = 0; R.t = 0; R.cphase = 0; R.A = null; P.t = 0; P.frozen = false;
  P.freeze = pn.startsWith('lari') ? (+pn.slice(4) * PI) / 4 : null; P.fn = KP[pn];
  for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, k === 'gun_ar');
  ch.root.position.set(P.spot.x, 0, P.spot.z); ch.root.rotation.set(0, P.yaw0, 0);
  for (let i = 0; i < 30; i++) R.pose(P.fn(0), 0.1);
  ch.root.updateMatrixWorld(true);
  if (ch.springs) for (const c of ch.springs.chains) c.live = false;
  P.stop = false; await frames(110);
  if (P.freeze != null) { let k = 0; while (!P.frozen && k++ < 120) await frames(1); }
  P.stop = true;
}
const W = 480, H = 640, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), A = new Uint8Array(W * H * 4);
const Rn = G.renderer, cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 50);
const own = new Set(); ch.root.traverse((o) => own.add(o));
const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) { o.visible = false; hid.push(o); } });
const bg = G.scene.background; G.scene.background = new THREE.Color(0x808080);
gB.setDrawRange(tBody * 3, Infinity);
ch.root.add(m2, m3);
const res = []; let worst = null;
try {
  for (const pn of posesS.split(',')) {
    await setPose(pn);
    const views = []; for (let a = 0; a < 8; a++) views.push([a * 45, 0]);
    if (pn === 'siaga') views.push([0, 35], [180, 35], [0, -35]);
    for (const [az, el] of views) {
      ch.root.rotation.y = P.yaw0 + (az * PI) / 180; ch.root.updateMatrixWorld(true);
      const dx = Math.sin(P.yaw0), dz = Math.cos(P.yaw0), e = (el * PI) / 180, ty = 0.95;
      cam.position.set(P.spot.x + dx * 2.4 * Math.cos(e), ty + 0.15 + 2.4 * Math.sin(e), P.spot.z + dz * 2.4 * Math.cos(e)); cam.lookAt(P.spot.x, ty, P.spot.z); cam.updateMatrixWorld(true);
      store.update();
      Rn.setRenderTarget(rt); Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, A); Rn.setRenderTarget(null);
      let px = 0; for (let p = 0; p < W * H; p++) { const q = p * 4; if (A[q] > 200 && A[q + 1] < 60 && A[q + 2] > 200) px++; }
      const r0 = { pose: pn, az, el, px }; res.push(r0);
      if (keepS === '1' && px && (!worst || px > worst.px)) {
        worst = r0; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
        for (let yy = 0; yy < H; yy++) im.data.set(A.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4); x.putImageData(im, 0, 0); window.__KBB = c.toDataURL('image/jpeg', 0.85);
      }
    }
  }
} finally {
  ch.root.remove(m2, m3); g2.dispose(); mag.dispose(); cov.dispose(); rt.dispose();
  gB.setDrawRange(dr0[0], dr0[1]);
  for (const o of hid) o.visible = true; G.scene.background = bg; ch.root.rotation.y = P.yaw0; P.stop = false;
}
const tot = res.reduce((t, r) => t + r.px, 0);
return { id, variant, segitigaBadan: tBody, sudut: res.length, total: tot, rata: +(tot / res.length).toFixed(1), maks: Math.max(...res.map((r) => r.px)), lebih150: res.filter((r) => r.px > 150), buruk: res.slice().sort((a, b) => b.px - a.px).slice(0, 6) };
