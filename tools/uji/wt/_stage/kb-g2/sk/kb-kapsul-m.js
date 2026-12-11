// kb-kapsul.js — Kostum bundel §7/§8: verteks bagian buatan kostum (rentang segitiga dari costume.json detail, dihitung dari ujung
// buffer seperti tempel_cek.js) vs kapsul lengan atas/bawah, paha, betis (jari-jari dari tubuh v3 varian itu: persentil 85 × 0,92,
// seperti gerak.js) + bola kepala r 0,105 (pusat ruang tulang kepala, y 1,74 diam) + bidang tanah, di semua pose kb-pose.
// Kedalaman = masuk lebih dalam daripada pose ikat (verteks yang sudah di dalam saat diam hanya dihitung tambahannya). Verteks yang
// tulang dominannya = tulang kapsul itu sendiri dilewati (menempel kaku). Pegas disimulasikan (1,5 dtk; lari: 1,4 dtk lalu fase K·π/4).
// ARGS: skin varian [bagian,… | ''=semua sesudah 'eye'] [pose,… | ''=semua]. Keluaran: maks per pose, per kelompok (darat/udara/
// kendaraan), tanah tiarap, 12 terburuk (bagian × anggota × pose). Murni CPU.
const [skin = 'char_garuda', variant = 'm1', partsS = '', posesS = ''] = ARGS;
const THREE = await import('three'), rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const CJ = await fetch(`/game/assets/costumes/${skin}/costume.json`).then((r) => r.json());
const BN = P3.bones, bi = (n) => BN.indexOf(n), PI = Math.PI;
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
KP.mendarat = (t) => (t < 1.2 ? KP.payung(t) : { ...A0, ...U, landT: t - 1.2, landKind: 0 }); // salinan uji butir 3 (scratchpad): payung → serap, berhenti di lt ≈ 0,27 (c = 0,8)
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
const GRP = (p) => (p === 'terjun' || p === 'payung' ? 'udara' : p === 'mobil' || p === 'motor' ? 'kendaraan' : 'darat');
const poses = posesS ? posesS.split(',') : Object.keys(KP);
// ---------- karakter + kostum ----------
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', false); ch.setGear('gun_ar', true);
if (so) await SK.equipCostume(ch, skin, look); else { const a = await rig.loadCostume(skin, variant); if (a) ch.setCostume(a); }
if (!ch.costume) return { err: 'kostum tidak terpasang' };
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const g = body.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array, NT = idx.length / 3;
const det = CJ.variants[variant].detail, keys = Object.keys(det);
if (CJ.variants[variant].tris[0] !== NT) return { err: 'LOD0 tidak cocok dengan costume.json', NT, json: CJ.variants[variant].tris[0] };
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const ie = keys.indexOf('eye'), want = partsS ? partsS.split(',') : keys.slice(ie + 1);
const miss = want.filter((k) => !(k in det)); if (miss.length) return { err: 'bagian tidak ada', miss, keys };
const vPart = new Map(); for (const k of want) for (let t = start[k]; t < start[k] + det[k]; t++) for (let c = 0; c < 3; c++) vPart.set(idx[t * 3 + c], k);
const V = [...vPart.keys()], NV = V.length;
const dom = new Int16Array(NV); V.forEach((v, n) => { let b = -1, w = 0; for (let k = 0; k < 4; k++) { const x = sw.getComponent(v, k); if (x > w) { w = x; b = si.getComponent(v, k); } } dom[n] = b; });
// ---------- kapsul dari tubuh v3 varian ini ----------
const base = rig.buildCharacter({}, {}, look), bm = base.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map);
const bg = bm.geometry, bpa = bg.attributes.position, bsi = bg.attributes.skinIndex, bsw = bg.attributes.skinWeight;
const piv = (b) => new THREE.Vector3(...P3.pivots[b]);
const CAPS = [];
for (const [bn, child, t0, t1] of [['armL', 'foreL', 0.25, 1], ['foreL', 'handL', 0, 0.9], ['armR', 'foreR', 0.25, 1], ['foreR', 'handR', 0, 0.9], ['thighL', 'shinL', 0.3, 1], ['shinL', 'footL', 0, 0.85], ['thighR', 'shinR', 0.3, 1], ['shinR', 'footR', 0, 0.85]]) {
  const b = bi(bn), a = piv(bn), c = piv(child), ab = c.clone().sub(a), L2 = ab.lengthSq(), d = [], v = new THREE.Vector3();
  for (let i = 0; i < bpa.count; i++) {
    if (bsi.getX(i) !== b || bsw.getX(i) < 0.6) continue;
    v.set(bpa.getX(i), bpa.getY(i), bpa.getZ(i)); const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab) / L2)); if (t < 0.15 || t > 0.85) continue;
    d.push(v.distanceTo(a.clone().addScaledVector(ab, t)));
  }
  d.sort((x, y) => x - y);
  CAPS.push({ name: bn, b, child: bi(child), t0, t1, r: d.length ? d[Math.floor(d.length * 0.85)] * 0.92 : 0.05 });
}
const HB = bi('head'), HOFF = [0, 1.74 - P3.pivots.head[1], 0.0], HR = 0.105;
// ---------- pengulitan CPU ----------
const PW = new Float32Array(NV * 3);
const skinV = () => { const D = store.data; for (let n = 0; n < NV; n++) { const i = V[n], x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]); }
  PW[n * 3] = ox; PW[n * 3 + 1] = oy; PW[n * 3 + 2] = oz; } };
const segs = () => CAPS.map((c) => { const a = new THREE.Vector3().setFromMatrixPosition(R.b[c.name].matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(R.b[BN[c.child]].matrixWorld); return [a.clone().lerp(b, c.t0), a.clone().lerp(b, c.t1)]; });
const headC = () => new THREE.Vector3(...HOFF).applyMatrix4(R.b.head.matrixWorld);
function depths(P, S, hc, gy) { // → Float32Array NV × (8 kapsul + kepala + tanah) kedalaman (m, ≥ 0)
  const out = new Float32Array(NV * 10), ab = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let n = 0; n < NV; n++) {
    p.set(P[n * 3], P[n * 3 + 1], P[n * 3 + 2]);
    for (let c = 0; c < 8; c++) {
      if (dom[n] === CAPS[c].b) continue;
      const [a, b] = S[c]; ab.copy(b).sub(a); const t = Math.max(0, Math.min(1, q.copy(p).sub(a).dot(ab) / ab.lengthSq()));
      const d = CAPS[c].r - p.distanceTo(q.copy(a).addScaledVector(ab, t)); if (d > 0) out[n * 10 + c] = d;
    }
    if (dom[n] !== HB) { const d = HR - p.distanceTo(hc); if (d > 0) out[n * 10 + 8] = d; }
    if (gy != null && p.y < gy) out[n * 10 + 9] = gy - p.y;
  }
  return out;
}
// pose ikat (tanpa pose): matriks kulit identitas → posisi = verteks diam; kapsul dari poros diam
for (let n = 0; n < NV; n++) { PW[n * 3] = pa.getX(V[n]); PW[n * 3 + 1] = pa.getY(V[n]); PW[n * 3 + 2] = pa.getZ(V[n]); }
const S0 = CAPS.map((c) => { const a = piv(c.name), b = piv(BN[c.child]); return [a.clone().lerp(b, c.t0), a.clone().lerp(b, c.t1)]; });
const D0 = depths(PW, S0, new THREE.Vector3(HOFF[0], P3.pivots.head[1] + HOFF[1], HOFF[2]), null);
const M0 = JSON.stringify(R.m);
const LIMB = CAPS.map((c) => c.name).concat(['kepala', 'tanah']);
const res = {}, worst = [];
for (const pn of poses) {
  const fn = KP[pn]; if (!fn) { res[pn] = 'pose tidak dikenal'; continue; }
  for (const k in R.m) delete R.m[k]; Object.assign(R.m, JSON.parse(M0)); R.phase = 0; R.t = 0; R.cphase = 0; R.A = null;
  const s0 = fn(0);
  for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, !!s0.armed && k === 'gun_ar');
  ch.root.position.set(0, s0.sit ? 0.45 : 0, 0); ch.root.rotation.set(0, 0, 0);
  for (let i = 0; i < 20; i++) R.pose(fn(0), 0.1);
  ch.root.updateMatrixWorld(true); store.update();
  if (ch.springs) for (const c of ch.springs.chains) c.live = false;
  let t = 0;
  if (pn.startsWith('lari')) {
    const tgt = (+pn.slice(4) * PI) / 4, md = (a) => ((a % (2 * PI)) + 2 * PI) % (2 * PI);
    for (; t < 1.4; t += 1 / 60) { R.pose(fn(t), 1 / 60); ch.root.updateMatrixWorld(true); store.update(); }
    let prev = md(R.phase - tgt), k = 0;
    while (k++ < 200) { R.pose(fn(t), 1 / 60); t += 1 / 60; ch.root.updateMatrixWorld(true); store.update(); const cur = md(R.phase - tgt); if (cur < prev) break; prev = cur; }
    R.phase = tgt; R.pose(fn(t), 0); ch.root.updateMatrixWorld(true); store.update();
  } else for (; t < 1.5; t += 1 / 30) { R.pose(fn(t), 1 / 30); ch.root.updateMatrixWorld(true); store.update(); }
  skinV();
  const gy = GRP(pn) === 'kendaraan' ? null : ch.root.position.y;
  const Dp = depths(PW, segs(), headC(), gy);
  const best = {}; let mx = 0, mxAt = null, gmx = 0, gAt = null;
  for (let n = 0; n < NV; n++) for (let c = 0; c < 10; c++) {
    const d = c === 9 ? Dp[n * 10 + c] : Dp[n * 10 + c] - D0[n * 10 + c]; if (d <= 0.0005) continue;
    if (c === 9) { if (d > gmx) { gmx = d; gAt = vPart.get(V[n]); } continue; }
    const key = vPart.get(V[n]) + '×' + LIMB[c]; if (!best[key] || d > best[key]) best[key] = d;
    if (d > mx) { mx = d; mxAt = key; }
  }
  res[pn] = { grp: GRP(pn), maksCm: +(mx * 100).toFixed(2), at: mxAt, tanahCm: +(gmx * 100).toFixed(2), tanahAt: gAt };
  for (const [k, d] of Object.entries(best)) worst.push([pn, k, +(d * 100).toFixed(2)]);
}
worst.sort((a, b) => b[2] - a[2]);
const grp = {}; for (const [pn, r] of Object.entries(res)) if (typeof r === 'object') { const G0 = (grp[r.grp] ||= { maksCm: 0, at: '' }); if (r.maksCm > G0.maksCm) { G0.maksCm = r.maksCm; G0.at = pn + ' ' + r.at; } }
const tiarap = Math.max(res.tiarap ? res.tiarap.tanahCm : 0, res.tumbang ? res.tumbang.tanahCm : 0);
const vonis = { darat: (grp.darat ? grp.darat.maksCm : 0) <= 1.5 ? 'LULUS' : 'GAGAL', udara: (grp.udara ? grp.udara.maksCm : 0) <= 3 ? 'LULUS' : 'GAGAL', kendaraan: (grp.kendaraan ? grp.kendaraan.maksCm : 0) <= 3 ? 'LULUS' : 'GAGAL', tanahTiarap: tiarap <= 2 ? 'LULUS' : 'GAGAL' };
return { skin, variant, bagian: want, verteks: NV, kapsul: Object.fromEntries(CAPS.map((c) => [c.name, +c.r.toFixed(3)])), kelompok: grp, tanahTiarapCm: tiarap, vonis, pose: res, terburuk: worst.slice(0, 12) };
