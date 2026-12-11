// kaki-dada.js (alat G2 Pelayang): untuk tiap pose kb-kapsul.js → matriks dunia dada & pinggul (akar di 0) + ruas kapsul lengan/kaki
// (jari-jari = kb-kapsul.js) + pusat kepala. Dipakai merancang bentuk diam ekor pita (rantai bebas ikut dada, kendur ≈ 0).
// ARGS: skin varian. Halaman di menu (setup.js sudah jalan).
const [skin = 'char_layang', variant = 'm1'] = ARGS;
const THREE = await import('three'), rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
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
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
const look = { variant, hair: 0 };
const ch = rig.buildCharacter({}, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', false); ch.setGear('gun_ar', true);
const R = ch.rig, bm = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = bm.skeleton;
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
  CAPS.push({ name: bn, child, t0, t1, r: d.length ? d[Math.floor(d.length * 0.85)] * 0.92 : 0.05 });
}
const M0 = JSON.stringify(R.m), out = { caps: CAPS.map((c) => [c.name, +c.r.toFixed(4)]), piv: { chest: P3.pivots[bi('chest')], hips: P3.pivots[bi('hips')], head: P3.pivots[bi('head')] }, pose: {} };
for (const pn of Object.keys(KP)) {
  const fn = KP[pn];
  for (const k in R.m) delete R.m[k]; Object.assign(R.m, JSON.parse(M0)); R.phase = 0; R.t = 0; R.cphase = 0; R.A = null;
  const s0 = fn(0);
  for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, !!s0.armed && k === 'gun_ar');
  ch.root.position.set(0, s0.sit ? 0.45 : 0, 0); ch.root.rotation.set(0, 0, 0);
  for (let i = 0; i < 20; i++) R.pose(fn(0), 0.1);
  ch.root.updateMatrixWorld(true); store.update();
  let t = 0;
  if (pn.startsWith('lari')) {
    const tgt = (+pn.slice(4) * PI) / 4, md = (a) => ((a % (2 * PI)) + 2 * PI) % (2 * PI);
    for (; t < 1.4; t += 1 / 60) { R.pose(fn(t), 1 / 60); ch.root.updateMatrixWorld(true); store.update(); }
    let prev = md(R.phase - tgt), k = 0;
    while (k++ < 200) { R.pose(fn(t), 1 / 60); t += 1 / 60; ch.root.updateMatrixWorld(true); store.update(); const cur = md(R.phase - tgt); if (cur < prev) break; prev = cur; }
    R.phase = tgt; R.pose(fn(t), 0); ch.root.updateMatrixWorld(true); store.update();
  } else for (; t < 1.5; t += 1 / 30) { R.pose(fn(t), 1 / 30); ch.root.updateMatrixWorld(true); store.update(); }
  const inv = new THREE.Matrix4().copy(ch.root.matrixWorld).invert(), m = new THREE.Matrix4();
  const W = (bn) => Array.from(m.copy(inv).multiply(R.b[bn].matrixWorld).elements).map((x) => +x.toFixed(5));
  const P = (bn) => new THREE.Vector3().setFromMatrixPosition(R.b[bn].matrixWorld).applyMatrix4(inv);
  out.pose[pn] = { chest: W('chest'), hips: W('hips'), spine: W('spine'), segs: CAPS.map((c) => { const a = P(c.name), b = P(c.child); return [a.clone().lerp(b, c.t0).toArray().map((x) => +x.toFixed(4)), a.clone().lerp(b, c.t1).toArray().map((x) => +x.toFixed(4))]; }), rootY: ch.root.position.y };
}
ch.root.parent && ch.root.parent.remove(ch.root);
return out;
