// kb-laga-foto.js — Kostum bundel §10: potret kamera laga orang ketiga (seperti kb-kamera.js: poros 1,6 m, mundur 2,6 m, geser kanan
// 0,6 m, fov 75) dengan latar lobi tampak, karakter panggung kb-pose.js apa adanya (pose & pegas berjalan). Render ke kanvas lalu
// gl.readPixels → jpeg dataURL (window.__KBL; diambil shell lewat cdp eval). ARGS: [pitch rad] [tanda=1 → kotak tengah 160×160]
const [pitchS = '0', markS = '1'] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch) return 'panggil kb-pose.js dulu';
const Rn = G.renderer, gl = Rn.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
const ch = P.ch, store = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map).skeleton;
const pitch = +pitchS, yaw = ch.root.rotation.y, p = ch.root.position;
const cam = new THREE.PerspectiveCamera(75, W / H, 0.1, 20000); cam.rotation.order = 'YXZ';
const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
cam.position.set(p.x, p.y + 1.6, p.z).addScaledVector(fwd, -2.6).addScaledVector(right, 0.6); cam.rotation.set(pitch, yaw + PI, 0); cam.updateMatrixWorld(true);
P.stop = true; store.update();
const A = new Uint8Array(W * H * 4); Rn.setRenderTarget(null); Rn.render(G.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, A); P.stop = false;
const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
for (let yy = 0; yy < H; yy++) im.data.set(A.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4);
x.putImageData(im, 0, 0);
if (markS === '1') { x.strokeStyle = '#ff0'; x.lineWidth = 1; x.strokeRect(W / 2 - 80, H / 2 - 80, 160, 160); x.beginPath(); x.moveTo(W / 2 - 6, H / 2); x.lineTo(W / 2 + 6, H / 2); x.moveTo(W / 2, H / 2 - 6); x.lineTo(W / 2, H / 2 + 6); x.stroke(); }
window.__KBL = c.toDataURL('image/jpeg', 0.88);
return { w: W, h: H, bytes: window.__KBL.length };
