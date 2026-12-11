// lekuk_debug.js — replika rig.js pocketRaw untuk satu kostum/varian: hitungan filter & cakupan titik lekuk (kenapa null).
// ARGS: skin, varian. Mengembalikan jumlah verteks terpilih, segitiga lengkap, segitiga yang menutup titik, z terdepan, dan
// segitiga terdekat (jarak x-y ke titik) bila tidak ada yang menutup.
const [skin = 'char_ondel', variant = 'm1'] = ARGS;
const THREE = await import('three');
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const POCKET = [-0.148, 0.26, 0.057, -0.122, 0.263, 0.065];
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
await SK.equipCostume(ch, skin, look);
const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), geo = body.geometry;
const pa = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, ix = geo.index;
const pv = Array.isArray(P3.pivots) ? P3.pivots : P3.bones.flatMap((b) => P3.pivots[b]); // people3.json: {tulang: [x,y,z]} → datar seperti V3.pivots
const NB = P3.bones.length, ci = P3.bones.indexOf('chest') * 3, n = pa.count, sel = new Int32Array(n).fill(-1);
let m = 0, inBox = 0, rejJ = 0, rejB = 0;
for (let i = 0; i < n; i++) {
  const x = pa.getX(i) - pv[ci], y = pa.getY(i) - pv[ci + 1], z = pa.getZ(i) - pv[ci + 2];
  if (x < -0.34 || x > 0.04 || y < -0.06 || y > 0.42 || z < -0.08) continue;
  inBox++;
  if (si.getX(i) >= NB || si.getY(i) >= NB || si.getZ(i) >= NB || si.getW(i) >= NB) { rejJ++; continue; }
  let bi = si.getX(i), bw = sw.getX(i);
  if (sw.getY(i) > bw) { bi = si.getY(i); bw = sw.getY(i); }
  if (sw.getZ(i) > bw) { bi = si.getZ(i); bw = sw.getZ(i); }
  if (sw.getW(i) > bw) bi = si.getW(i);
  if (/^(fore|hand)|L$/.test(P3.bones[bi])) { rejB++; continue; }
  sel[i] = m++;
}
const W = new Float32Array(m * 3), r = new rig.Rig(), T = new THREE.Matrix4(), inv = new THREE.Matrix4(), K = P3.bones.map(() => new THREE.Matrix4());
const out = { verts: n, inBox, rejJoint: rejJ, rejBone: rejB, sel: m, pass: [] };
for (let pass = 0; pass < 2; pass++) {
  const s = { speed: 0, armed: true, aim: pass === 1, pitch: 0, moveYaw: 0, gunKind: 'ar' };
  for (let k = 0; k < 14; k++) r.pose(s, 0.1);
  r.root.updateMatrixWorld(true);
  inv.copy(r.b.chest.matrixWorld).invert();
  for (let k = 0; k < NB; k++) K[k].multiplyMatrices(inv, r.b[P3.bones[k]].matrixWorld).multiply(T.makeTranslation(-pv[k * 3], -pv[k * 3 + 1], -pv[k * 3 + 2]));
  for (let i = 0; i < n; i++) { const j = sel[i]; if (j < 0) continue; const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); let ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (!w) continue; const e = K[si.getComponent(i, c)].elements; ox += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); oy += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); oz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
    W[j * 3] = ox; W[j * 3 + 1] = oy; W[j * 3 + 2] = oz; }
  const px = POCKET[pass * 3], py = POCKET[pass * 3 + 1];
  let full = 0, cover = 0, zf = -Infinity, best = 1e9, bestT = null;
  for (let t = 0; t < ix.count; t += 3) {
    const a = sel[ix.getX(t)], b = sel[ix.getX(t + 1)], c = sel[ix.getX(t + 2)];
    if (a < 0 || b < 0 || c < 0) continue;
    full++;
    const ax = W[a * 3], ay = W[a * 3 + 1], bx = W[b * 3], by = W[b * 3 + 1], cx = W[c * 3], cy = W[c * 3 + 1];
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, dd = Math.hypot(mx - px, my - py);
    if (dd < best) { best = dd; bestT = [[ax, ay, W[a * 3 + 2]], [bx, by, W[b * 3 + 2]], [cx, cy, W[c * 3 + 2]]].map((q) => q.map((v) => +v.toFixed(3))); }
    if ((px < ax && px < bx && px < cx) || (px > ax && px > bx && px > cx) || (py < ay && py < by && py < cy) || (py > ay && py > by && py > cy)) continue;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (d === 0) continue;
    const l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, l2 = 1 - l0 - l1;
    if (l0 < 0 || l1 < 0 || l2 < 0) continue;
    cover++; zf = Math.max(zf, l0 * W[a * 3 + 2] + l1 * W[b * 3 + 2] + l2 * W[c * 3 + 2]);
  }
  out.pass.push({ full, cover, zf: +zf.toFixed(3), nearestCentroidCm: +(best * 100).toFixed(1), nearestTri: bestT });
}
return out;
