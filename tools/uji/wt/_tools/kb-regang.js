// kb-regang.js — Kostum bundel §7/§8: segitiga tertarik. Pengulitan CPU LOD0 tiap pose kb-pose (pegas disimulasikan seperti
// kb-kapsul.js) → rasio sisi terpanjang-relatif (panjang pose / panjang pose ikat, sisi diam ≥ 1 mm) per segitiga. Laporan per bagian
// (rentang dari costume.json detail): jumlah > 1,8× dan > 2,5×, rasio maks + pose. Segitiga dengan verteks berbobot pegas > 0,3
// (tulang ≥ 19) dilaporkan terpisah. Ambang §8: 0 segitiga non-pegas > 2,5×, ≤ 0,2 % > 1,8×. Murni CPU.
// ARGS: skin varian [pose,… | ''=semua]
const [skin = 'char_garuda', variant = 'm1', posesS = ''] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const CJ = await fetch(`/game/assets/costumes/${skin}/costume.json`).then((r) => r.json());
const PI = Math.PI;
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' }, U = { armed: false, gunKind: null };
const air = (t, chute) => ({ airT: chute ? 9 + t : 4 + t, chuteT: chute ? 3 + t : -1, airFwd: 0, airSide: 0, airDive: 0, airTurn: 0, airSpd: chute ? 12 : 52, lookYaw: 0, lookPitch: -0.2, airSeed: 0.5, landT: -1 });
const KP = {
  diam: () => ({ ...A0, ...U }), siaga: () => ({ ...A0 }), bidik: () => ({ ...A0, aim: true }),
  bidikA: () => ({ ...A0, aim: true, pitch: 0.6 }), bidikB: () => ({ ...A0, aim: true, pitch: -0.6 }),
  jongkok: () => ({ ...A0, crouch: true }), tiarap: () => ({ ...A0, prone: true }),
  terjun: (t) => ({ ...A0, ...U, freefall: true, ...air(t, false) }), payung: (t) => ({ ...A0, ...U, chute: true, chuteDrive: 0, ...air(t, true) }),
  mobil: () => ({ ...A0, ...U, sit: 'car', steer: 0.3 }), motor: () => ({ ...A0, ...U, sit: 'bike', steer: 0.3 }),
  tumbang: () => ({ ...A0, ...U, prone: true }), renang: () => ({ ...A0, ...U, swim: true, speed: 2.2 }),
};
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
const poses = posesS ? posesS.split(',') : Object.keys(KP);
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', false);
if (so) await SK.equipCostume(ch, skin, look); else { const a = await rig.loadCostume(skin, variant); if (a) ch.setCostume(a); }
if (!ch.costume) return { err: 'kostum tidak terpasang' };
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const g = body.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array, NT = idx.length / 3, NV = pa.count;
const det = CJ.variants[variant].detail, keys = Object.keys(det);
if (CJ.variants[variant].tris[0] !== NT) return { err: 'LOD0 tidak cocok', NT };
const tPart = new Array(NT); { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; for (let t = acc; t < acc + det[keys[i]]; t++) tPart[t] = keys[i]; } }
const X0 = new Float32Array(NV * 3); for (let i = 0; i < NV; i++) { X0[i * 3] = pa.getX(i); X0[i * 3 + 1] = pa.getY(i); X0[i * 3 + 2] = pa.getZ(i); }
const SI = new Uint16Array(NV * 4), SW = new Float32Array(NV * 4), spr = new Uint8Array(NV);
for (let i = 0; i < NV; i++) { let w = 0; for (let k = 0; k < 4; k++) { SI[i * 4 + k] = si.getComponent(i, k); SW[i * 4 + k] = sw.getComponent(i, k); if (SI[i * 4 + k] >= 19) w += SW[i * 4 + k]; } spr[i] = w > 0.3 ? 1 : 0; }
const len = (P, a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
const L0 = new Float32Array(NT * 3); for (let t = 0; t < NT; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; L0[t * 3] = len(X0, a, b); L0[t * 3 + 1] = len(X0, b, c); L0[t * 3 + 2] = len(X0, c, a); }
const PW = new Float32Array(NV * 3);
const skinAll = () => { const D = store.data; for (let i = 0; i < NV; i++) { const x = X0[i * 3], y = X0[i * 3 + 1], z = X0[i * 3 + 2]; let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k]; if (!w) continue; const o = SI[i * 4 + k] * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]); }
  PW[i * 3] = ox; PW[i * 3 + 1] = oy; PW[i * 3 + 2] = oz; } };
const M0 = JSON.stringify(R.m);
const worstT = new Float32Array(NT), worstP = new Array(NT);
for (const pn of poses) {
  const fn = KP[pn]; if (!fn) continue;
  for (const k in R.m) delete R.m[k]; Object.assign(R.m, JSON.parse(M0)); R.phase = 0; R.t = 0; R.cphase = 0; R.A = null;
  const s0 = fn(0); ch.root.position.set(0, s0.sit ? 0.45 : 0, 0); ch.root.rotation.set(0, 0, 0);
  for (let i = 0; i < 20; i++) R.pose(fn(0), 0.1);
  ch.root.updateMatrixWorld(true); store.update(); if (ch.springs) for (const c of ch.springs.chains) c.live = false;
  let t = 0;
  if (pn.startsWith('lari')) {
    const tgt = (+pn.slice(4) * PI) / 4, md = (a) => ((a % (2 * PI)) + 2 * PI) % (2 * PI);
    for (; t < 1.4; t += 1 / 60) { R.pose(fn(t), 1 / 60); ch.root.updateMatrixWorld(true); store.update(); }
    let prev = md(R.phase - tgt), k = 0;
    while (k++ < 200) { R.pose(fn(t), 1 / 60); t += 1 / 60; ch.root.updateMatrixWorld(true); store.update(); const cur = md(R.phase - tgt); if (cur < prev) break; prev = cur; }
    R.phase = tgt; R.pose(fn(t), 0); ch.root.updateMatrixWorld(true); store.update();
  } else for (; t < 1.5; t += 1 / 30) { R.pose(fn(t), 1 / 30); ch.root.updateMatrixWorld(true); store.update(); }
  skinAll();
  for (let q = 0; q < NT; q++) {
    const a = idx[q * 3], b = idx[q * 3 + 1], c = idx[q * 3 + 2]; let r = 0;
    const l = [len(PW, a, b), len(PW, b, c), len(PW, c, a)];
    for (let e = 0; e < 3; e++) if (L0[q * 3 + e] >= 0.001) r = Math.max(r, l[e] / L0[q * 3 + e]);
    if (r > worstT[q]) { worstT[q] = r; worstP[q] = pn; }
  }
}
const parts = {}, BASE = new Set(['head', 'hand', 'eye']); let n18 = 0, n25 = 0, nNon = 0, s18 = 0, s25 = 0, o18 = 0, o25 = 0, oN = 0; // BASE = tubuh v3 (bukan buatan kostum): dicatat, juga dipisah
for (let q = 0; q < NT; q++) {
  const isS = spr[idx[q * 3]] || spr[idx[q * 3 + 1]] || spr[idx[q * 3 + 2]], k = tPart[q] + (isS ? ' (pegas)' : ''), r = worstT[q];
  const o = (parts[k] ||= { n: 0, gt18: 0, gt25: 0, maks: 0, at: '' }); o.n++;
  if (r > 1.8) { o.gt18++; if (isS) s18++; else n18++; } if (r > 2.5) { o.gt25++; if (isS) s25++; else n25++; }
  if (r > o.maks) { o.maks = +r.toFixed(2); o.at = worstP[q]; }
  if (!isS) { nNon++; if (!BASE.has(tPart[q])) { oN++; if (r > 1.8) o18++; if (r > 2.5) o25++; } }
}
const pct18 = +(100 * n18 / Math.max(1, nNon)).toFixed(3);
return { skin, variant, segitiga: NT, nonPegas: nNon, gt25NonPegas: n25, gt18NonPegasPct: pct18, tanpaTubuhV3: { n: oN, gt25: o25, gt18Pct: +(100 * o18 / Math.max(1, oN)).toFixed(3) }, pegasGt18: s18, pegasGt25: s25,
  vonis: n25 === 0 && pct18 <= 0.2 ? 'LULUS' : 'GAGAL', bagian: Object.fromEntries(Object.entries(parts).filter(([, o]) => o.gt18 || o.maks > 1.5).sort((a, b) => b[1].maks - a[1].maks)) };
