// kapelet_diag.js — Kostum M3b-1 perbaikan ondel: siapa yang ditembus senjata & segitiga mana yang meregang. Badan fungsi async untuk
// `cdp run` (CPU, tanpa render). Karakter + kostum + senjata seperti tembus.js (pose 12 × 0,1 lalu store.update()).
// ARGS: [skin, varian, jenis, pose ('lobi' | 'lari0'…'lari7' | 'bidik'), batas regang (bawaan 3)]
// Keluaran: 20 titik senjata terdalam di dalam badan (verteks badan terdekat: posisi diam, tulang+bobot) + segitiga yang sisinya
// memanjang > batas × panjang diam (jumlah, contoh tulang).
const [skin = 'char_ondel', variant = 'f1', kind = 'dbs', pn = 'lobi', strS = '3'] = ARGS;
const THREE = await import('three');
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const BN = (j) => (j < P3.bones.length ? P3.bones[j] : j < 19 ? 'pal' + j : 'J' + j);
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 2); ch.setGear('pack', true); ch.setGear('helmet', 0);
await SK.equipCostume(ch, skin, look);
for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, k === 'gun_' + kind);
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const s = { speed: 0, armed: true, aim: pn.startsWith('bidik'), pitch: 0, moveYaw: 0, gunKind: kind };
if (pn.startsWith('lari')) s.speed = 6.6;
for (let i = 0; i < 12; i++) R.pose(s, 0.1);
if (pn.startsWith('lari')) { R.phase = (+pn.slice(4) * Math.PI) / 4; R.pose(s, 0); }
ch.root.updateMatrixWorld(true);
store.update();
const g = body.geometry, pa = g.attributes.position, na = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array;
const n = pa.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = store.data;
for (let i = 0; i < n; i++) {
  const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), nx = na.getX(i), ny = na.getY(i), nz = na.getZ(i);
  let ox = 0, oy = 0, oz = 0, mx = 0, my = 0, mz = 0;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]);
    mx += w * (D[o] * nx + D[o + 4] * ny + D[o + 8] * nz); my += w * (D[o + 1] * nx + D[o + 5] * ny + D[o + 9] * nz); mz += w * (D[o + 2] * nx + D[o + 6] * ny + D[o + 10] * nz); }
  const l = Math.hypot(mx, my, mz) || 1; P.set([ox, oy, oz], i * 3); N.set([mx / l, my / l, mz / l], i * 3);
}
const bones = (i) => [0, 1, 2, 3].map((k) => [BN(si.getComponent(i, k)), +sw.getComponent(i, k).toFixed(2)]).filter((q) => q[1] > 0.01);
// senjata: verteks geometri gun_<jenis> (≤ 600) di dunia
const gm = ch.parts['gun_' + kind][0]; gm.updateMatrixWorld(true);
const gp = gm.geometry.attributes.position, step = Math.max(1, Math.floor(gp.count / 600)), v = new THREE.Vector3(), hits = [];
const HL = P3.bones.indexOf('handL'), HR = P3.bones.indexOf('handR');
for (let i = 0; i < gp.count; i += step) {
  v.fromBufferAttribute(gp, i).applyMatrix4(gm.matrixWorld);
  let bd = 1e9, bi = -1;
  for (let j = 0; j < n; j++) { const dx = P[j * 3] - v.x, dy = P[j * 3 + 1] - v.y, dz = P[j * 3 + 2] - v.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = j; } }
  const sd = (v.x - P[bi * 3]) * N[bi * 3] + (v.y - P[bi * 3 + 1]) * N[bi * 3 + 1] + (v.z - P[bi * 3 + 2]) * N[bi * 3 + 2];
  const hand = [0, 1, 2, 3].some((k) => (si.getComponent(bi, k) === HL || si.getComponent(bi, k) === HR) && sw.getComponent(bi, k) > 0.5);
  if (sd < -0.004 && !hand && Math.sqrt(bd) < 0.12) hits.push({ depthCm: +(-sd * 100).toFixed(1), distCm: +(Math.sqrt(bd) * 100).toFixed(1), v: bi, rest: [pa.getX(bi), pa.getY(bi), pa.getZ(bi)].map((q) => +q.toFixed(3)), bones: bones(bi) });
}
hits.sort((a, b) => b.depthCm - a.depthCm);
// segitiga meregang
const lim = +strS, str = [], cnt = {};
for (let t = 0; t < idx.length; t += 3) {
  const a = idx[t], b = idx[t + 1], c = idx[t + 2];
  const rl = (i, j) => Math.hypot(pa.getX(i) - pa.getX(j), pa.getY(i) - pa.getY(j), pa.getZ(i) - pa.getZ(j)), wl = (i, j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
  const r = Math.max(wl(a, b) / Math.max(rl(a, b), 1e-4), wl(b, c) / Math.max(rl(b, c), 1e-4), wl(c, a) / Math.max(rl(c, a), 1e-4));
  if (r > lim && Math.max(wl(a, b), wl(b, c), wl(c, a)) > 0.03) {
    const key = [a, b, c].map((i) => bones(i).map((q) => q[0]).join('+')).sort().join(' | ');
    cnt[key] = (cnt[key] || 0) + 1;
    if (str.length < 12) str.push({ ratio: +r.toFixed(1), lenCm: +(Math.max(wl(a, b), wl(b, c), wl(c, a)) * 100).toFixed(1), rest: [a, b, c].map((i) => [pa.getX(i), pa.getY(i), pa.getZ(i)].map((q) => +q.toFixed(2))), bones: [a, b, c].map(bones) });
  }
}
const groups = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 8);
return { skin, variant, kind, pose: pn, nHits: hits.length, deepest: hits.slice(0, 14), stretched: Object.values(cnt).reduce((t, x) => t + x, 0), groups, samples: str.slice(0, 5) };
