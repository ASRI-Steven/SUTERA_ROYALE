// salinan kb-bagian.js (G2 Pelayang): + DUMP piksel Lab per kamera|kelompok untuk analisis k-means luring
// kb-bagian.js — Kostum bundel §7/§8: kotak gelap & ciri siluet per bagian. Panggung kb-pose.js (panggil kb-pose.js <kostum> dulu),
// pose siaga beku. Dua kamera: lobi anggota (lobby.js aim('member'): jarak 4,0 m, tinggi 1,34, sasaran y 1,0, fov 34, 1280×720) dari
// depan / ¾ kiri / belakang, dan kamera laga orang ketiga (seperti kb-kamera.js). Per bagian (rentang segitiga costume.json detail):
// render warna penuh (adegan lobi) + render topeng (salinan geometri, grup: bagian putih, sisanya hitam, tanpa tone-map) →
// luas px, kepersegian (luas / kotak batas), k-means 2 di Lab → ΔL* dua pusat + porsi nada minor. Ukuran bagian (kotak batas diam,
// dua sisi terbesar) menentukan berlaku-tidaknya ambang kotak gelap (≥ 10×8 cm). ARGS: [bagian,… | ''=semua sesudah 'eye']
const [partsS = ''] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch || !P.ch.costume) return 'panggil kb-pose.js <kostum> dulu';
const ch = P.ch, R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const id = ch.costume.id, variant = ch.variant;
const CJ = await fetch(`/game/assets/costumes/${id}/costume.json`).then((r) => r.json());
const det = CJ.variants[variant].detail, keys = Object.keys(det), gB = body.geometry, NT = gB.index.count / 3, idx = gB.index.array, pa = gB.attributes.position;
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const ie = keys.indexOf('eye'), want = partsS ? partsS.split(',') : keys.slice(ie + 1);
const subs = (k) => k.split('+').filter((s) => s in det); // kelompok 'a+b+…' = satu benda (revisi G1: pikulan + angklung)
const dims = {}; for (const k of want) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const sk of subs(k)) for (let t = start[sk]; t < start[sk] + det[sk]; t++) for (let c = 0; c < 3; c++) { const v = idx[t * 3 + c]; const p = [pa.getX(v), pa.getY(v), pa.getZ(v)]; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); } } const d = hi.map((h, a) => h - lo[a]).sort((a, b) => b - a); dims[k] = d.map((x) => +(x * 100).toFixed(1)); }
// pose siaga beku
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' };
const frames = (m) => new Promise((r) => { let k = 0; const f = () => (++k >= m ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
P.stop = true; for (const k in R.m) if (typeof R.m[k] === 'number') R.m[k] = k === 'punchSide' ? 1 : 0;
R.phase = 0; R.t = 0; R.A = null; P.t = 0; P.freeze = null; P.fn = () => ({ ...A0 });
for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, k === 'gun_ar');
ch.root.position.set(P.spot.x, 0, P.spot.z); ch.root.rotation.set(0, P.yaw0, 0);
for (let i = 0; i < 30; i++) R.pose(P.fn(0), 0.1); ch.root.updateMatrixWorld(true);
if (ch.springs) for (const c of ch.springs.chains) c.live = false;
P.stop = false; await frames(110); P.stop = true;
// topeng: salinan geometri dengan grup per bagian
const g2 = gB.clone(), blk = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, side: THREE.DoubleSide }), wht = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide });
const m2 = new THREE.SkinnedMesh(g2, [blk, wht]); m2.skeleton = store; m2.frustumCulled = false; m2.boundingSphere = body.boundingSphere; m2.bindMatrix.copy(body.bindMatrix); m2.bindMatrixInverse.copy(body.bindMatrixInverse);
// warna: render ke kanvas (tone-map + sRGB seperti layar, tanpa postfx) lalu gl.readPixels di tugas yang sama; topeng: target render
const Rn = G.renderer, gl = Rn.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
if (W !== 1280 || H !== 720) { P.stop = false; return { err: 'layar ' + W + '×' + H + ': jalankan `cdp size 1280 720` dulu (kamera lobi anggota 1280×720)' }; }
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), A = new Uint8Array(W * H * 4), M = new Uint8Array(W * H * 4);
const lab = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const R0 = f(r), G0 = f(g), B0 = f(b);
  let x = (0.4124 * R0 + 0.3576 * G0 + 0.1805 * B0) / 0.95047, y = 0.2126 * R0 + 0.7152 * G0 + 0.0722 * B0, z = (0.0193 * R0 + 0.1192 * G0 + 0.9505 * B0) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); x = h(x); y = h(y); z = h(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
function km2(px) { // k-means 2 di Lab, inisialisasi kuantil L 25/75 %
  if (px.length < 2) return null; const s = px.slice().sort((a, b) => a[0] - b[0]); let C = [s[Math.floor(s.length * 0.25)].slice(), s[Math.floor(s.length * 0.75)].slice()], cnt = [0, 0];
  for (let it = 0; it < 20; it++) { const acc = [[0, 0, 0], [0, 0, 0]]; cnt = [0, 0]; for (const p of px) { const d0 = (p[0] - C[0][0]) ** 2 + (p[1] - C[0][1]) ** 2 + (p[2] - C[0][2]) ** 2, d1 = (p[0] - C[1][0]) ** 2 + (p[1] - C[1][1]) ** 2 + (p[2] - C[1][2]) ** 2, k = d1 < d0 ? 1 : 0; cnt[k]++; for (let a = 0; a < 3; a++) acc[k][a] += p[a]; } C = C.map((c, k) => (cnt[k] ? acc[k].map((v) => v / cnt[k]) : c)); }
  const n = cnt[0] + cnt[1]; return { dL: +Math.abs(C[0][0] - C[1][0]).toFixed(1), minor: +(100 * Math.min(cnt[0], cnt[1]) / n).toFixed(1), L: C.map((c) => +c[0].toFixed(0)) };
}
const cams = [];
{ const dx = Math.sin(P.yaw0), dz = Math.cos(P.yaw0);
  for (const [nm, az] of [['lobi-depan', 0], ['lobi-34kiri', -35], ['lobi-belakang', 180]]) cams.push({ nm, az, mk: () => { const c = new THREE.PerspectiveCamera(34, W / H, 0.1, 200); c.position.set(P.spot.x + dx * 4.0, 1.34, P.spot.z + dz * 4.0); c.lookAt(P.spot.x, 1.0, P.spot.z); return c; } });
  cams.push({ nm: 'laga', az: 0, mk: () => { const c = new THREE.PerspectiveCamera(75, W / H, 0.1, 200); c.rotation.order = 'YXZ'; const yaw = P.yaw0, fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)); c.position.set(P.spot.x, 1.6, P.spot.z).addScaledVector(fwd, -2.6).addScaledVector(right, 0.6); c.rotation.set(0, yaw + PI, 0); return c; } }); }
const own = new Set(); ch.root.traverse((o) => own.add(o));
const out = {}, DUMP = {};
try {
  for (const cv of cams) {
    ch.root.rotation.y = P.yaw0 + (cv.az * PI) / 180; ch.root.updateMatrixWorld(true);
    const cam = cv.mk(); cam.updateMatrixWorld(true); store.update();
    Rn.setRenderTarget(null); Rn.render(G.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, A); Rn.setRenderTarget(rt);
    // topeng: semua selain m2 disembunyikan
    const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible) { o.visible = false; hid.push(o); } });
    const bg = G.scene.background; G.scene.background = new THREE.Color(0x000000); ch.root.add(m2); ch.root.updateMatrixWorld(true); // adegan tidak memperbarui matriks dunia sendiri: anak baru wajib diperbarui
    for (const k of want) {
      g2.clearGroups(); { let c0 = 0; for (const sk of subs(k).sort((x, y) => start[x] - start[y])) { const a = start[sk] * 3, b = (start[sk] + det[sk]) * 3; if (a > c0) g2.addGroup(c0, a - c0, 0); g2.addGroup(a, b - a, 1); c0 = b; } if (c0 < NT * 3) g2.addGroup(c0, NT * 3 - c0, 0); }
      Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, M);
      let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const px = [];
      for (let p = 0; p < W * H; p++) { const q = p * 4; if (M[q] > 250 && M[q + 1] > 250 && M[q + 2] > 250) { n++; const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (n % 2 === 0) px.push(lab(A[q], A[q + 1], A[q + 2])); } }
      DUMP[cv.nm + '|' + k] = px.map((p) => p.map((v) => +v.toFixed(1))); const t = km2(px), sq = n ? +(n / ((x1 - x0 + 1) * (y1 - y0 + 1))).toFixed(2) : null;
      (out[k] ||= { ukuranCm: dims[k], besar: dims[k][0] >= 10 && dims[k][1] >= 8 })[cv.nm] = { px: n, persegi: sq, nada: t };
    }
    ch.root.remove(m2); for (const o of hid) o.visible = true; G.scene.background = bg; Rn.setRenderTarget(null);
  }
} finally { rt.dispose(); g2.dispose(); blk.dispose(); wht.dispose(); ch.root.rotation.y = P.yaw0; P.stop = false; }
// vonis kotak gelap: bagian besar, pada tampak lobi dengan luas ≥ 180 px: ΔL* ≥ 12 dan minor ≥ 15 % dan kepersegian ≤ 0,88
const kotak = [];
for (const [k, o] of Object.entries(out)) { if (!o.besar) continue; for (const nm of ['lobi-depan', 'lobi-34kiri', 'lobi-belakang']) { const r = o[nm]; if (!r || r.px < 180) continue; const bad = []; if (!r.nada || r.nada.dL < 12) bad.push('ΔL ' + (r.nada ? r.nada.dL : '-')); if (r.nada && r.nada.minor < 15) bad.push('minor ' + r.nada.minor + '%'); if (r.persegi > 0.88) bad.push('persegi ' + r.persegi); if (bad.length) kotak.push(k + '@' + nm + ': ' + bad.join(', ')); } }
return { DUMP, id, variant, layar: [W, H], bagian: out, kotakGelap: kotak, vonisKotak: kotak.length ? 'GAGAL' : 'LULUS' };
