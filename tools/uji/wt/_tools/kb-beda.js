// kb-beda.js — Kostum bundel §7 uji beda (perluasan beda_kostum.sh): karakter panggung kb-pose.js (panggil kb-pose.js <skin> m1 diam
// dulu; tanpa senjata) dirender ke kanvas (tone-map + sRGB seperti layar) dua kali, latar hitam lalu putih (topeng = piksel yang
// sama di kedua render; warna kostum yang mirip latar tidak bolong) — kamera lobi anggota (4,0 m, tinggi
// 1,34, sasaran y 1,0, fov 34) tampak depan / samping (−90°) / belakang, dan kamera laga orang ketiga (fov 75, membelakangi kamera).
// Keluaran per tampak: topeng bit (base64, 1280×720), palet k-means 3 (Lab, bobot), jpeg kecil potongan karakter.
// Kanvas harus 1280×720 (cdp size). Pose dibekukan selama tangkapan.
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch) return { err: 'panggil kb-pose.js dulu' };
const ch = P.ch, store = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map).skeleton;
const Rn = G.renderer, gl = Rn.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
if (W !== 1280 || H !== 720) return { err: 'layar ' + W + '×' + H + ': cdp size 1280 720 dulu' };
const lab = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const R0 = f(r), G0 = f(g), B0 = f(b);
  let x = (0.4124 * R0 + 0.3576 * G0 + 0.1805 * B0) / 0.95047, y = 0.2126 * R0 + 0.7152 * G0 + 0.0722 * B0, z = (0.0193 * R0 + 0.1192 * G0 + 0.9505 * B0) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); x = h(x); y = h(y); z = h(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
function km3(px) {
  const s = px.slice().sort((a, b) => a[0] - b[0]); let C = [0.15, 0.5, 0.85].map((f) => s[Math.floor(f * (s.length - 1))].slice()), cnt = [0, 0, 0];
  for (let it = 0; it < 25; it++) { const acc = C.map(() => [0, 0, 0]); cnt = [0, 0, 0];
    for (const p of px) { let bi = 0, bd = 1e9; C.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = k; } }); acc[bi][0] += p[0]; acc[bi][1] += p[1]; acc[bi][2] += p[2]; cnt[bi]++; }
    C = C.map((c, k) => (cnt[k] ? acc[k].map((v) => v / cnt[k]) : c)); }
  const tot = cnt.reduce((a, b) => a + b, 0); return C.map((c, k) => ({ c: c.map((v) => +v.toFixed(1)), w: +(cnt[k] / tot).toFixed(4) }));
}
P.stop = true; P.cam = null;
for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, false);
const own = new Set(); ch.root.traverse((o) => own.add(o));
const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) { o.visible = false; hid.push(o); } });
const shadowOff = []; for (const o of ch.root.children) if (o.layers && o.layers.mask === 8 && o.visible) { o.visible = false; shadowOff.push(o); }
const bg = G.scene.background; G.scene.background = new THREE.Color(0x808080);
const A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), out = {};
const dx = Math.sin(P.yaw0), dz = Math.cos(P.yaw0);
const VIEWS = [['depan', 0, 'lobi'], ['samping', -90, 'lobi'], ['belakang', 180, 'lobi'], ['laga', 0, 'laga']];
try {
  for (const [nm, az, kind] of VIEWS) {
    let cam;
    if (kind === 'lobi') { ch.root.rotation.y = P.yaw0 + (az * PI) / 180; cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 200); cam.position.set(P.spot.x + dx * 4.0, 1.34, P.spot.z + dz * 4.0); cam.lookAt(P.spot.x, 1.0, P.spot.z); }
    else { ch.root.rotation.y = P.yaw0; cam = new THREE.PerspectiveCamera(75, W / H, 0.1, 200); cam.rotation.order = 'YXZ'; const yaw = P.yaw0, fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)); cam.position.set(P.spot.x, 1.6, P.spot.z).addScaledVector(fwd, -2.6).addScaledVector(right, 0.6); cam.rotation.set(0, yaw + PI, 0); }
    ch.root.updateMatrixWorld(true); cam.updateMatrixWorld(true); store.update();
    Rn.setRenderTarget(null); G.scene.background = new THREE.Color(0x000000); Rn.render(G.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, A);
    G.scene.background = new THREE.Color(0xffffff); Rn.render(G.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, B);
    const bits = new Uint8Array(Math.ceil(W * H / 8)), px = [];
    let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { // baris atas dulu (gl: bawah ke atas)
      const q = ((H - 1 - yy) * W + xx) * 4; if (Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2]) > 30) continue;
      const p = yy * W + xx; bits[p >> 3] |= 1 << (p & 7); n++; x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); if (n % 3 === 0) px.push(lab(A[q], A[q + 1], A[q + 2]));
    }
    let s = ''; for (let i = 0; i < bits.length; i += 0x8000) s += String.fromCharCode.apply(null, bits.subarray(i, i + 0x8000));
    // jpeg kecil: potongan kotak batas + tepi
    const cx0 = Math.max(0, x0 - 20), cy0 = Math.max(0, y0 - 20), cw = Math.min(W, x1 + 21) - cx0, chh = Math.min(H, y1 + 21) - cy0;
    const c = document.createElement('canvas'); c.width = cw; c.height = chh; const x = c.getContext('2d'), im = x.createImageData(cw, chh);
    for (let yy = 0; yy < chh; yy++) for (let xx = 0; xx < cw; xx++) { const q = ((H - 1 - (cy0 + yy)) * W + cx0 + xx) * 4, o = (yy * cw + xx) * 4; const bgk = Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2]) > 30; im.data[o] = bgk ? 128 : A[q]; im.data[o + 1] = bgk ? 128 : A[q + 1]; im.data[o + 2] = bgk ? 128 : A[q + 2]; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0);
    out[nm] = { w: W, h: H, px: n, kotak: [x0, y0, x1, y1], bits: btoa(s), pal: n > 30 ? km3(px) : null, jpg: c.toDataURL('image/jpeg', 0.85) };
  }
} finally { for (const o of hid) o.visible = true; for (const o of shadowOff) o.visible = true; G.scene.background = bg; ch.root.rotation.y = P.yaw0; P.stop = false; }
return { id: ch.costume ? ch.costume.id : 'v3', variant: ch.variant, views: out };
