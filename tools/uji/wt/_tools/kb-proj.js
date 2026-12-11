// kb-proj.js — Kostum bundel kb-buta.sh: koordinat layar (px, atas-kiri) titik kepala / dada / punggung karakter panggung kb-pose.js
// pada kamera yang sedang dipakai (G.camera, atau kamera laga bila ARGS[0] = 'laga' — sama dengan kb-laga-foto.js). Alat saja.
const [mode = 'lobi'] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
const ch = P.ch, R = ch.rig, Rn = G.renderer, gl = Rn.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
let cam = G.camera;
if (mode === 'laga') { const yaw = ch.root.rotation.y, p = ch.root.position; cam = new THREE.PerspectiveCamera(75, W / H, 0.1, 20000); cam.rotation.order = 'YXZ'; const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)); cam.position.set(p.x, p.y + 1.6, p.z).addScaledVector(fwd, -2.6).addScaledVector(right, 0.6); cam.rotation.set(0, yaw + PI, 0); }
cam.updateMatrixWorld(true);
const pr = (bone, off) => { const v = new THREE.Vector3(...off).applyMatrix4(R.b[bone].matrixWorld).project(cam); return [Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)]; };
const sc = (bone, off, d) => { const a = new THREE.Vector3(...off).applyMatrix4(R.b[bone].matrixWorld), b = a.clone().add(new THREE.Vector3(d, 0, 0)); const pa = a.project(cam), pb = b.project(cam); return Math.abs(pb.x - pa.x) / 2 * W; };
return { w: W, h: H, kepala: pr('head', [0, 0.1, 0]), dada: pr('chest', [0, 0.08, 0]), pinggul: pr('hips', [0, 0, 0]), pxPerM: Math.round(sc('chest', [0, 0, 0], 1)) };
