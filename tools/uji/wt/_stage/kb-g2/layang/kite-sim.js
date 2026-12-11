// layangan sintetis (gerbang dini, arahan G2 §3.2 E1): belah ketupat datar di punggung, kaku ke dada, untuk kb-kamera.js. Panggil kb-pose.js dulu.
// ARGS: '<json spek>' — {xc, yt, ym, yb, hwL, hwR, p (pangkat tepi bawah), z0 (z muka di y 1,30), tilt (derajat, atas ke belakang), busur: [lebar, tinggi, y]}
// spek kosong → hapus layangan sintetis
const [specS = '{}'] = ARGS;
const THREE = await import('three');
const P = window.__KP; if (!P || !P.ch) return 'panggil kb-pose.js dulu';
const chest = P.ch.rig.b.chest;
const old = chest.getObjectByName('sim_layang'); if (old) { chest.remove(old); old.traverse((o) => o.geometry && o.geometry.dispose()); }
const S = JSON.parse(specS); if (!S.yt) return 'dihapus';
const { xc = 0, yt, ym, yb, hwL, hwR, p = 1, z0 = -0.2, tilt = 8 } = S, tn = Math.tan((tilt * Math.PI) / 180);
const zAt = (y) => z0 - (y - 1.30) * tn;
const out = [];
const N = 24;
for (let i = 0; i <= N; i++) { const f = i / N, y = ym + (yt - ym) * f; out.push([xc - hwR * (1 - f), y]); }                    // kanan atas: (kanan, ym) → puncak
for (let i = 1; i <= N; i++) { const f = i / N, y = yt - (yt - ym) * f; out.push([xc + hwL * f, y]); }                        // kiri atas: puncak → (kiri, ym)
for (let i = 1; i <= N; i++) { const f = i / N, y = ym - (ym - yb) * f; out.push([xc + hwL * Math.pow(1 - f, p), y]); }        // kiri bawah
for (let i = 1; i < N; i++) { const f = i / N, y = yb + (ym - yb) * f; out.push([xc - hwR * Math.pow(f, p), y]); }             // kanan bawah
const c = [xc, ym], pos = [];
for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length]; for (const q of [c, a, b]) pos.push(q[0], q[1] - 1.28, zAt(q[1])); }
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
const grp = new THREE.Group(); grp.name = 'sim_layang';
grp.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd02020, side: THREE.DoubleSide })));
if (S.busur) { const [bw, bh, by] = S.busur, pts = []; for (let i = 0; i <= 20; i++) { const u = -1 + (2 * i) / 20; pts.push(new THREE.Vector3(xc + u * bw / 2, by + bh * (1 - u * u) - 1.28, zAt(by) - 0.01)); }
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.009, 6), new THREE.MeshBasicMaterial({ color: 0xc8a25a }))); }
chest.add(grp);
const xs = out.map((q) => q[0]); const band = (y0, y1) => { const s = out.filter((q) => q[1] >= y0 && q[1] <= y1).map((q) => Math.abs(q[0])); return s.length ? Math.max(...s).toFixed(3) : '-'; };
return { luas: +(0.5 * Math.abs(out.reduce((t, a, i) => { const b = out[(i + 1) % out.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0))).toFixed(4), xmin: Math.min(...xs).toFixed(3), xmax: Math.max(...xs).toFixed(3), absX_1_20_1_35: band(1.2, 1.35), zTop: zAt(yt).toFixed(3) };
