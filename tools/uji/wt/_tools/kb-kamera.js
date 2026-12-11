// kb-kamera.js — Kostum bundel §7/§8: kamera laga orang ketiga sungguhan (player.js placeCamera: poros akar + 1,6 m, mundur 2,6 m
// searah pandang, geser 0,6 m ke kanan, rotasi YXZ (pitch, yaw + π), FOV 75, 1280×720) pada karakter panggung kb-pose.js (panggil
// kb-pose.js <skin> dulu). Pose: diam (bersenjata), lari2, jongkok, bidik pitch +0,4 / −0,4. Latar disembunyikan (abu polos) →
// topeng karakter (termasuk senjata) → jarak px titik bidik (tengah layar) ke piksel karakter terdekat, piksel karakter di kotak
// tengah 160×160, tutupan layar (%). ARGS: [pose,…] [simpan=1 → window.__KBK gambar pose pertama]
const [posesS = 'siaga,lari2,jongkok,bidikA4,bidikB4', keepS = '0'] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch) return 'panggil kb-pose.js dulu';
const ch = P.ch, R = ch.rig, store = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map).skeleton;
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' };
const KP = { siaga: () => ({ ...A0 }), jongkok: () => ({ ...A0, crouch: true }), bidikA4: () => ({ ...A0, aim: true, pitch: 0.4 }), bidikB4: () => ({ ...A0, aim: true, pitch: -0.4 }), bidik: () => ({ ...A0, aim: true }) };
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
const W = 1280, H = 720, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), A = new Uint8Array(W * H * 4);
const Rn = G.renderer, cam = new THREE.PerspectiveCamera(75, W / H, 0.1, 200); cam.rotation.order = 'YXZ';
const own = new Set(); ch.root.traverse((o) => own.add(o));
const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) { o.visible = false; hid.push(o); } });
const shadowOff = []; for (const o of ch.root.children) if (o.layers && o.layers.mask === 8 && o.visible) { o.visible = false; shadowOff.push(o); }
const bg = G.scene.background; G.scene.background = new THREE.Color(0x808080);
const res = [];
try {
  for (const pn of posesS.split(',')) {
    await setPose(pn);
    const pitch = P.fn(0).pitch || 0, yaw = P.yaw0, p = ch.root.position;
    const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const pivot = new THREE.Vector3(p.x, p.y + 1.6, p.z);
    cam.position.copy(pivot).addScaledVector(fwd, -2.6).addScaledVector(right, 0.6); cam.rotation.set(pitch, yaw + PI, 0); cam.updateMatrixWorld(true);
    store.update();
    Rn.setRenderTarget(rt); Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, A); Rn.setRenderTarget(null);
    const b0 = [A[0], A[1], A[2]];
    let px = 0, box = 0, best = 1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = (y * W + x) * 4; if (Math.abs(A[q] - b0[0]) + Math.abs(A[q + 1] - b0[1]) + Math.abs(A[q + 2] - b0[2]) <= 12) continue;
      px++; const dx = x - W / 2, dy = y - H / 2; if (Math.abs(dx) < 80 && Math.abs(dy) < 80) box++; const d = Math.hypot(dx, dy); if (d < best) best = d;
    }
    res.push({ pose: pn, jarakPx: Math.round(best), kotakTengahPx: box, tutupanPct: +(100 * px / (W * H)).toFixed(2) });
    if (keepS === '1' && res.length === 1) {
      for (let y = H / 2 - 80; y < H / 2 + 80; y++) for (const x of [W / 2 - 80, W / 2 + 79]) { const q = (y * W + x) * 4; A[q] = 255; A[q + 1] = 255; A[q + 2] = 0; }
      for (let x = W / 2 - 80; x < W / 2 + 80; x++) for (const y of [H / 2 - 80, H / 2 + 79]) { const q = (y * W + x) * 4; A[q] = 255; A[q + 1] = 255; A[q + 2] = 0; }
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
      for (let yy = 0; yy < H; yy++) im.data.set(A.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4); x.putImageData(im, 0, 0); window.__KBK = c.toDataURL('image/jpeg', 0.85);
    }
  }
} finally { rt.dispose(); for (const o of hid) o.visible = true; for (const o of shadowOff) o.visible = true; G.scene.background = bg; P.stop = false; }
return { skin: ch.costume ? ch.costume.id : 'v3', variant: ch.variant, minJarakPx: Math.min(...res.map((r) => r.jarakPx)), maksKotakPx: Math.max(...res.map((r) => r.kotakTengahPx)), maksTutupanPct: Math.max(...res.map((r) => r.tutupanPct)), pose: res };
