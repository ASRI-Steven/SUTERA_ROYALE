// tas_cek.js — Kostum M3b-1 polesan: celah punggung tas dada kabut ↔ dada (jaket) pada pose diam, lari 8 fase, jongkok, tiarap.
// Verteks punggung tas = di kotak tas (pose diam) dengan normal menghadap badan (−z); verteks dada = di kotak, normal ke depan, dekat
// punggung tas. Dikuliti di CPU (store.data) setelah pose. ARGS: [skin, varian]. → celah min / median / maks (cm) per pose.
const [skin = 'char_kabut', variant = 'm1'] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', false); ch.setGear('gun_ar', true);
await SK.equipCostume(ch, skin, look);
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const g = body.geometry, pa = g.attributes.position, na = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
const inBox = (i) => { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); return x > -0.02 && x < 0.17 && y > 1.225 && y < 1.375 && z > 0.02; };
const back = [], chest = [];
for (let i = 0; i < pa.count; i++) { if (!inBox(i)) continue; const nz = na.getZ(i); if (nz < -0.5) back.push(i); else if (nz > 0.3) chest.push(i); }
// dada = verteks bernormal depan yang berada paling belakang di kolom (x,y)-nya (bukan muka depan tas): z < punggung tas terdekat + 2 mm
const zb = (x, y) => { let best = 1e9, z = 0; for (const j of back) { const d = Math.hypot(pa.getX(j) - x, pa.getY(j) - y); if (d < best) { best = d; z = pa.getZ(j); } } return best < 0.02 ? z : -1e9; };
const chest2 = chest.filter((i) => pa.getZ(i) < zb(pa.getX(i), pa.getY(i)) + 0.002);
const P = new Float32Array(pa.count * 3), N = new Float32Array(pa.count * 3);
const skinAll = () => { const D = store.data; for (const list of [back, chest2]) for (const i of list) {
  const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), nx = na.getX(i), ny = na.getY(i), nz = na.getZ(i); let ox = 0, oy = 0, oz = 0, mx = 0, my = 0, mz = 0;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]);
    mx += w * (D[o] * nx + D[o + 4] * ny + D[o + 8] * nz); my += w * (D[o + 1] * nx + D[o + 5] * ny + D[o + 9] * nz); mz += w * (D[o + 2] * nx + D[o + 6] * ny + D[o + 10] * nz); }
  const l = Math.hypot(mx, my, mz) || 1; P.set([ox, oy, oz], i * 3); N.set([mx / l, my / l, mz / l], i * 3); } };
const POSES = { diam: {}, jongkok: { crouch: true }, tiarap: { prone: true }, bidik: { aim: true } };
for (let k = 0; k < 8; k++) POSES['lari' + k] = { speed: 6.6, phase: (k * Math.PI) / 4 };
const out = { back: back.length, chest: chest2.length };
for (const [pn, P0] of Object.entries(POSES)) {
  const s = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar', ...P0 }; delete s.phase;
  for (let i = 0; i < 14; i++) R.pose(s, 0.1);
  if (P0.phase !== undefined) { R.phase = P0.phase; R.pose(s, 0); }
  ch.root.updateMatrixWorld(true); store.update(); skinAll();
  const gaps = [];
  for (const i of back) { let bd = 1e9, bj = -1; for (const j of chest2) { const d = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (d < bd) { bd = d; bj = j; } }
    if (bj < 0 || bd > 0.03 * 0.03) continue;
    gaps.push((P[i * 3] - P[bj * 3]) * N[bj * 3] + (P[i * 3 + 1] - P[bj * 3 + 1]) * N[bj * 3 + 1] + (P[i * 3 + 2] - P[bj * 3 + 2]) * N[bj * 3 + 2]); }
  gaps.sort((a, b) => a - b);
  out[pn] = gaps.length ? { minCm: +(gaps[0] * 100).toFixed(2), medCm: +(gaps[gaps.length >> 1] * 100).toFixed(2), p95Cm: +(gaps[Math.floor(gaps.length * 0.95)] * 100).toFixed(2), n: gaps.length } : null;
}
return out;
