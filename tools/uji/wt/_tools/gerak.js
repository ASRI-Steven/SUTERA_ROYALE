// gerak.js — Kostum M3b §1.1: uji GERAK pegas/kain kostum dengan frame manual (dt tetap). Badan fungsi async untuk `cdp run`.
// Karakter dibangun di panggung lobi (seperti tembus_foto.js) dan dikendalikan sendiri: rig.pose(s, dt) + store.update()
// (langkah pegas) tiap frame, akar bergerak menurut skenario. Halaman harus di menu (lobi).
// ARGS:
//   metrik <skin> <varian> <skenario,…|all>            → metrik per skenario (tanpa render); metrik-lama = pembanding sebelum M3b-1
//   biaya  <skin> <varian>                             → ms/frame store.update() dengan vs tanpa rantai pegas
//   film   <skin> <varian> <skenario> <kamera> <i>     → maju ke frame film ke-i (tiap 4 frame 60 Hz = 15 fps), set kamera,
//                                                         tunggu render; lalu `cdp shot` dari luar. i = 0 → mulai ulang.
// Metrik: getar (RMS turunan kedua posisi ujung di ruang karakter, mm/frame², saat diam), tertinggal (jarak ujung → sasaran
// − slack, cm), tenang (dtk setelah berhenti mendadak sampai kecepatan ujung di ruang induk < 1 mm/frame), kedip (pergantian
// pemenang sasaran softmax per dtk per ruas saat lari tetap; ping-pong; sentakan sasaran/kain vs kaki), tembus (% verteks kain
// yang masuk kapsul paha/betis dibanding pose diam), NaN, panjang
// ruas menyimpang (%), lompatan ujung maks per frame (cm, stabilitas dt).
const [mode = 'metrik', skin = 'char_batik', variant = 'm1', scn = 'all', cam = 'samping', fi = '0'] = ARGS;
const THREE = await import('three');
const rig = await import('/map/rig.js');
const SK = await import('/game/skins.js');
const G = window.__G, lob = G.scene.getObjectByName('lobby');
const PI = Math.PI;
// ---------- panggung ----------
if (!window.__GK) {
  const st = document.createElement('style');
  st.textContent = '#menu,#hud,.h-fps,#lobby,.lb-top,.lb-nav,#end,[class^=h-]{display:none!important}';
  document.head.appendChild(st);
  const K = (window.__GK = { key: '', ch: null, cam: null });
  const m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh));
  K.spot = m0.position.clone(); K.yaw0 = m0.rotation.y;
  const camera = G.camera, la = camera.lookAt.bind(camera);
  camera.lookAt = function (...a) { const c = K.cam; if (c) { camera.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); } else la(...a); };
}
const K = window.__GK;
for (const o of lob.children) if (o !== (K.ch && K.ch.root) && o.children.some((c) => c.isSkinnedMesh)) o.visible = false;
async function build() {
  const key = skin + '|' + variant;
  if (K.key === key && K.ch) return;
  if (K.ch) { K.ch.cosTok = (K.ch.cosTok || 0) + 1; lob.remove(K.ch.root); }
  const BASE = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const so = SK.charOutfit(skin), look = { variant, hair: 0 };
  const ch = rig.buildCharacter({ ...BASE, ...(so ? so.outfit : {}) }, {}, look);
  ch.setGear('hair', true); ch.setGear('pack', false); ch.setGear('vest', 0); ch.setGear('helmet', 0); ch.setGear('gun_ar', true);
  lob.add(ch.root);
  const ok = await SK.equipCostume(ch, skin, look);
  K.ch = ch; K.key = key; K.cos = ok; K.in0 = null;
  // jari-jari kapsul kaki dari tubuh v3 varian ini (persentil 85 jarak verteks ke sumbu tulang)
  const base = rig.buildCharacter({}, {}, look), bm = base.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map);
  const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
  const piv = (b) => P3.pivots[b];
  const g = bm.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const caps = {};
  for (const [bn, child] of [['thighL', 'shinL'], ['shinL', 'footL'], ['thighR', 'shinR'], ['shinR', 'footR']]) {
    const bi = P3.bones.indexOf(bn), a = new THREE.Vector3(...piv(bn)), b = new THREE.Vector3(...piv(child)), ab = b.clone().sub(a), L2 = ab.lengthSq(), d = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      if (si.getX(i) !== bi || sw.getX(i) < 0.6) continue;
      v.set(pa.getX(i), pa.getY(i), pa.getZ(i));
      const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab) / L2));
      if (t < 0.15 || t > 0.85) continue;
      d.push(v.distanceTo(a.clone().addScaledVector(ab, t)));
    }
    d.sort((x, y) => x - y);
    caps[bn] = { child, r: d.length ? d[Math.floor(d.length * 0.85)] * 0.92 : 0.06, t0: bn.startsWith('thigh') ? 0.3 : 0.0, t1: bn.startsWith('thigh') ? 1.0 : 0.85 }; // paha: mulai di bawah selangkangan
  }
  K.caps = caps;
}
await build();
const ch = K.ch, R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
// metrik-lama: pembanding "sebelum" — pemecah pegas melihat rig tanpa keadaan udara (A = null → perilaku sebelum M3b-1:
// gravitasi penuh, ikut betis penuh, slack × 1). Hanya mengganti referensi rig di objek pegas milik alat ini.
if (ch.springs) ch.springs.rig = mode === 'metrik-lama' ? Object.create(R, { A: { value: null } }) : R;
// ---------- skenario: t (dtk) → { s, v: kecepatan akar dunia [x,y,z] m/dtk, yr: laju putar rad/dtk } ----------
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' };
const air = (t, chute) => ({ airT: chute ? 9 + t : 4 + t, chuteT: chute ? 3 + t : -1, airFwd: 0, airSide: 0, airDive: 0, airTurn: 0, airSpd: chute ? 12 : 52, lookYaw: 0, lookPitch: -0.2, airSeed: 0.5, landT: -1 });
const SC = {
  diam: { T: 3, at: () => ({ s: { ...A0 } }) },
  bidik: { T: 1.5, at: () => ({ s: { ...A0, aim: true } }) },
  polos: { T: 1.5, at: () => ({ s: { ...A0, armed: false, gunKind: null } }) },
  lari: { T: 3.6, stop: 2.6, at: (t) => (t < 0.5 ? { s: { ...A0 } } : t < 2.6 ? { s: { ...A0, speed: 6.6 }, v: [0, 0, 6.6] } : { s: { ...A0 } }) },
  jongkok: { T: 3, at: (t) => ({ s: { ...A0, crouch: t > 0.5 && t < 2.0 } }) },
  tiarap: { T: 3.2, at: (t) => ({ s: { ...A0, prone: true, speed: t > 0.8 ? 0.9 : 0 }, v: t > 0.8 ? [0, 0, 0.9] : null }) },
  terjun: { T: 3, y0: 400, at: (t) => ({ s: { ...A0, armed: false, freefall: true, ...air(t, false) }, v: [0, -50, 6] }) },
  payung: { T: 3, y0: 300, at: (t) => ({ s: { ...A0, armed: false, chute: true, chuteDrive: t < 1.5 ? 1 : -1, ...air(t, true) }, v: [0, t < 1.5 ? -5.5 : -3.5, t < 1.5 ? 11 : 4] }) },
  mendarat: { T: 3, y0: 2.2, at: (t, K) => (K.landAt == null ? { s: { ...A0, armed: false, chute: true, chuteDrive: -1, ...air(t, true) }, v: [0, -4.5, 3] } : { s: { ...A0, armed: false, landT: t - K.landAt < 1.35 ? t - K.landAt : -1, landKind: 2 }, v: [0, 0, t - K.landAt < 1.0 ? 3 * (1 - (t - K.landAt)) : 0] }) },
  putar: { T: 2.2, at: (t) => ({ s: { ...A0 }, yr: t > 0.3 ? 2 * PI : 0 }) },
  mobil: { T: 2.5, at: (t) => ({ s: { ...A0, armed: false, sit: t > 0.4 ? 'car' : null, steer: Math.sin(t * 2) } }) },
  dt: { T: 3.2, dts: (t) => (t < 1 ? 1 / 30 : t < 2 ? 1 / 144 : null), hitchAt: 2.2, at: (t) => ({ s: { ...A0, speed: 6.6 }, v: [0, 0, 6.6] }) },
};
// ---------- simulasi ----------
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _f = new THREE.Vector3();
function reset(sc) {
  const S = SC[sc];
  K.t = 0; K.frame = 0; K.landAt = null; K.sc = sc;
  ch.root.position.set(K.spot.x, S.y0 || 0, K.spot.z); ch.root.rotation.set(0, K.yaw0, 0);
  for (const k in R.m) if (typeof R.m[k] === 'number') R.m[k] = k === 'punchSide' ? 1 : 0;
  R.phase = 0; R.t = 0; R.cphase = 0; R.A = null;
  const s0 = S.at(0, K).s;
  for (let i = 0; i < 30; i++) R.pose(s0, 0.1);
  ch.root.updateMatrixWorld(true);
  if (ch.springs) for (const c of ch.springs.chains) c.live = false; // pegas mulai dari diam
  store.update();
}
function step(dt) {
  const S = SC[K.sc], st = S.at(K.t, K);
  const yaw = ch.root.rotation.y;
  if (st.v) { // kecepatan dalam ruang karakter (z = depan) → dunia
    const c = Math.cos(yaw), s = Math.sin(yaw);
    ch.root.position.x += (st.v[0] * c + st.v[2] * s) * dt; ch.root.position.z += (-st.v[0] * s + st.v[2] * c) * dt; ch.root.position.y += st.v[1] * dt;
  }
  if (K.sc === 'mendarat' && K.landAt == null && ch.root.position.y <= 0) { ch.root.position.y = 0; K.landAt = K.t; }
  if (st.yr) ch.root.rotation.y += st.yr * dt;
  R.pose(st.s, dt);
  ch.root.updateMatrixWorld(true);
  store.update();
  K.t += dt; K.frame++;
}
// ---------- metrik ----------
function chainTargets(c, out) { // sasaran tiap sendi (replika stepSprings, termasuk faktor udara) + pemenang softmax per ruas
  const e = c.bone.matrixWorld.elements, pos = c.pos, dir = c.dir, loc = c.loc;
  const A = ch.springs.rig.A, wa = A && A.on ? Math.max(0, Math.min(1, A.w)) : 0, fk = 1 - 0.85 * wa, sk = 1; // = rig.js AIR_FOLLOW (slack tidak dilonggarkan)
  let ox = 0, oy = 0, oz = 0;
  if (c.out) { const u = c.out; ox = e[0] * u[0] + e[4] * u[1] + e[8] * u[2]; oy = e[1] * u[0] + e[5] * u[1] + e[9] * u[2]; oz = e[2] * u[0] + e[6] * u[1] + e[10] * u[2]; }
  const floor = ch.root.matrixWorld.elements[13] + 0.025, win = [];
  for (let i = 1; i <= c.n; i++) {
    const q = i * 3, d = q - 3, L = c.len[i - 1], F = c.fol[i - 1];
    const ax = e[0] * dir[d] + e[4] * dir[d + 1] + e[8] * dir[d + 2], ay = e[1] * dir[d] + e[5] * dir[d + 1] + e[9] * dir[d + 2], az = e[2] * dir[d] + e[6] * dir[d + 1] + e[10] * dir[d + 2];
    const bx = pos[d], by = pos[d + 1], bz = pos[d + 2];
    let tx, ty, tz;
    if (i === 1) { tx = e[0] * loc[q] + e[4] * loc[q + 1] + e[8] * loc[q + 2] + e[12]; ty = e[1] * loc[q] + e[5] * loc[q + 1] + e[9] * loc[q + 2] + e[13]; tz = e[2] * loc[q] + e[6] * loc[q + 1] + e[10] * loc[q + 2] + e[14]; }
    else { tx = bx + ax * L; ty = by + ay * L; tz = bz + az * L; }
    let best = 1, bi = -1, wsum = 1;
    if (F.length && F[0].q !== undefined) { // pemecah berbagian-halus (M3b-1): pakai keadaan pemecah frame ini (f.q, f.px…)
      let Q = 0; for (const f of F) Q += f.q;
      const hq = Q > 1 ? 0 : 1 - Q, nq = Q > 1 ? 1 / Q : 1;
      let sx = tx * hq, sy = ty * hq, sz = tz * hq; best = hq; wsum = 1;
      F.forEach((f, k) => { const q = f.q * nq; sx += f.px * q; sy += f.py * q; sz += f.pz * q; if (q > best) { best = q; bi = k; } });
      tx = sx; ty = sy; tz = sz;
    } else if (F.length) {
      const s0 = tx * ox + ty * oy + tz * oz; let w = 1, sx = tx, sy = ty, sz = tz;
      for (let k = 0; k < F.length; k++) {
        const f = F[k], m = f.bone.matrixWorld.elements;
        const fx = m[0] * f.x + m[4] * f.y + m[8] * f.z + m[12], fy = m[1] * f.x + m[5] * f.y + m[9] * f.z + m[13], fz = m[2] * f.x + m[6] * f.y + m[10] * f.z + m[14];
        const gain = fx * ox + fy * oy + fz * oz - s0, wk = Math.exp(Math.max(-30, Math.min(30, (gain + f.bias) / 0.035))) * ((f.shin !== undefined ? f.shin : i > 1) ? fk : 1), pad = Math.max(0, Math.min(0.12, gain)) * 0.35;
        w += wk; sx += (fx + ox * pad) * wk; sy += (fy + oy * pad) * wk; sz += (fz + oz * pad) * wk;
        if (wk > best) { best = wk; bi = k; }
      }
      tx = sx / w; ty = sy / w; tz = sz / w; wsum = w;
    }
    if (ty < floor) ty = floor;
    { const ux = tx - bx, uy = ty - by, uz = tz - bz, mm = L / (Math.hypot(ux, uy, uz) || 1e-6); tx = bx + ux * mm; ty = by + uy * mm; tz = bz + uz * mm; }
    const lim = ((tx - bx) * ax + (ty - by) * ay + (tz - bz) * az) / L < c.cosL || ty < floor - 0.002; // di luar batas sudut / di bawah lantai: tidak terjangkau
    out.push([Math.hypot(pos[q] - tx, pos[q + 1] - ty, pos[q + 2] - tz) - c.slack * sk, lim, i, tx, ty, tz]);
    win.push(best / wsum > 0.6 ? bi : -9); // -9 = tidak tegas (campuran)
  }
  return win;
}
// verteks kain (bobot pegas > 0,3) dikuliti di CPU → % di dalam kapsul kaki
let CL = null;
function clothInfo() {
  if (CL) return CL;
  const g = body.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = [];
  for (let i = 0; i < pa.count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const j = k === 0 ? si.getX(i) : k === 1 ? si.getY(i) : k === 2 ? si.getZ(i) : si.getW(i); const ww = k === 0 ? sw.getX(i) : k === 1 ? sw.getY(i) : k === 2 ? sw.getZ(i) : sw.getW(i); if (j >= 19) w += ww; } if (w > 0.3) idx.push(i); }
  const P = new Float32Array(idx.length * 3), SI = new Uint16Array(idx.length * 4), SW = new Float32Array(idx.length * 4);
  idx.forEach((i, n) => { P[n * 3] = pa.getX(i); P[n * 3 + 1] = pa.getY(i); P[n * 3 + 2] = pa.getZ(i); for (let k = 0; k < 4; k++) { SI[n * 4 + k] = k === 0 ? si.getX(i) : k === 1 ? si.getY(i) : k === 2 ? si.getZ(i) : si.getW(i); SW[n * 4 + k] = k === 0 ? sw.getX(i) : k === 1 ? sw.getY(i) : k === 2 ? sw.getZ(i) : sw.getW(i); } });
  return (CL = { n: idx.length, P, SI, SW });
}
function penetration(rest) { // → bagian verteks kain di dalam kapsul kaki yang TIDAK di dalam saat pose diam (K.in0); rest = isi K.in0
  const C = clothInfo(); if (!C.n) return 0;
  const in0 = rest ? (K.in0 = new Uint8Array(C.n)) : K.in0;
  const data = store.data, segs = [];
  for (const bn in K.caps) { const c = K.caps[bn], a0 = new THREE.Vector3().setFromMatrixPosition(R.b[bn].matrixWorld), b0 = new THREE.Vector3().setFromMatrixPosition(R.b[c.child].matrixWorld); segs.push([a0.clone().lerp(b0, c.t0), a0.clone().lerp(b0, c.t1), c.r]); }
  let inside = 0; const p = new THREE.Vector3(), ab = new THREE.Vector3();
  for (let n = 0; n < C.n; n++) {
    const x = C.P[n * 3], y = C.P[n * 3 + 1], z = C.P[n * 3 + 2]; let ox = 0, oy = 0, oz = 0;
    for (let k = 0; k < 4; k++) { const w = C.SW[n * 4 + k]; if (!w) continue; const o = C.SI[n * 4 + k] * 16; ox += w * (data[o] * x + data[o + 4] * y + data[o + 8] * z + data[o + 12]); oy += w * (data[o + 1] * x + data[o + 5] * y + data[o + 9] * z + data[o + 13]); oz += w * (data[o + 2] * x + data[o + 6] * y + data[o + 10] * z + data[o + 14]); }
    p.set(ox, oy, oz);
    for (const [a, b, r] of segs) { ab.copy(b).sub(a); const t = p.clone().sub(a).dot(ab) / ab.lengthSq(); if (t < 0 || t > 1) continue; if (p.distanceTo(a.clone().addScaledVector(ab, t)) < r) { if (rest) in0[n] = 1; else if (!in0 || !in0[n]) inside++; break; } } // silinder terbuka (tanpa tutup bola)
  }
  return inside / C.n;
}
function runMetrics(sc) {
  const S = SC[sc];
  if (!K.in0 && ch.springs) { reset('diam'); for (let k = 0; k < 60; k++) step(1 / 60); penetration(true); } // kain di kapsul saat diam = bentuk aslinya
  reset(sc);
  const chains = ch.springs ? ch.springs.chains : [];
  const tips = chains.map(() => []), loc = chains.map(() => []), wins = chains.map(() => []);
  let nan = false, lenDev = 0, lagMax = -1, lagLim = -1, limN = 0, segN = 0, lagAt = null, jump = 0, pen = 0, penN = 0, maxPen = 0;
  const tgt = chains.map(() => []);
  const inv = new THREE.Matrix4(), v = new THREE.Vector3();
  let hitched = false;
  while (K.t < S.T) {
    let dt = (S.dts && S.dts(K.t)) || 1 / 60;
    if (S.hitchAt && !hitched && K.t >= S.hitchAt) { dt = 0.25; hitched = true; }
    const prevTips = chains.map((c) => [c.pos[c.n * 3], c.pos[c.n * 3 + 1], c.pos[c.n * 3 + 2]]);
    step(dt);
    inv.copy(ch.root.matrixWorld).invert();
    chains.forEach((c, ci) => {
      for (let i = 0; i < c.pos.length; i++) if (!Number.isFinite(c.pos[i])) nan = true;
      for (let i = 1; i <= c.n; i++) { const q = i * 3, d = q - 3; const l = Math.hypot(c.pos[q] - c.pos[d], c.pos[q + 1] - c.pos[d + 1], c.pos[q + 2] - c.pos[d + 2]); lenDev = Math.max(lenDev, Math.abs(l / c.len[i - 1] - 1)); }
      const tip = v.set(c.pos[c.n * 3], c.pos[c.n * 3 + 1], c.pos[c.n * 3 + 2]);
      const rv = (st) => Math.hypot(tip.x - st[0], tip.y - st[1], tip.z - st[2]);
      tips[ci].push(tip.clone().applyMatrix4(inv).toArray());
      loc[ci].push(tip.clone().applyMatrix4(_m.copy(c.bone.matrixWorld).invert()).toArray());
      // lompatan ujung relatif terhadap gerak akar (stabilitas)
      jump = Math.max(jump, rv(prevTips[ci]) - Math.hypot(...((S.at(K.t, K).v) || [0, 0, 0])) * dt);
      const lag = []; wins[ci].push(chainTargets(c, lag));
      const tf = [];
      for (const [x, lim, si, tx, ty, tz] of lag) {
        segN++; if (lim) { limN++; lagLim = Math.max(lagLim, x); } else if (x > lagMax) { lagMax = x; lagAt = { chain: c.name || ci, seg: si, t: +K.t.toFixed(2) }; }
        tf.push(v.set(tx, ty, tz).applyMatrix4(inv).toArray());
      }
      tgt[ci].push(tf);
    });
    if (K.frame % 3 === 0 && chains.length) { const q = penetration(); pen += q; penN++; maxPen = Math.max(maxPen, q); }
    if (sc === 'lari') { (K.legT = K.legT || []).push(['shinL', 'shinR', 'footL', 'footR'].map((bn) => v.setFromMatrixPosition(R.b[bn].matrixWorld).applyMatrix4(inv).toArray())); }
  }
  const out = { sc, frames: K.frame, nan, lenDevPct: +(lenDev * 100).toFixed(2), lagCm: +(lagMax * 100).toFixed(2), lagAt, lagLimCm: lagLim < 0 ? null : +(lagLim * 100).toFixed(2), limPct: +(100 * limN / Math.max(segN, 1)).toFixed(1), jumpCm: +(jump * 100).toFixed(1), penPct: +((penN ? pen / penN : 0) * 100).toFixed(2), penMaxPct: +(maxPen * 100).toFixed(2) };
  const fr = (t) => Math.round(t * 60);
  if (sc === 'lari' && K.legT) { const L = K.legT, a2 = []; for (let i = fr(1.2) + 1; i < fr(2.6) - 1 && i + 1 < L.length; i++) for (let k = 0; k < 4; k++) { const a = L[i - 1][k], b = L[i][k], c = L[i + 1][k]; a2.push(Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1], c[2] - 2 * b[2] + a[2]) * 1000); } a2.sort((x, y) => x - y); K.legJerk = +(a2.length ? a2[Math.floor(a2.length * 0.95)] : 0).toFixed(1); K.legT = null; }
  if (sc === 'diam') { // getar: RMS turunan kedua ujung (ruang karakter) setelah 1 dtk
    let mx = 0;
    for (const T of tips) { let s = 0, n = 0; for (let i = fr(1) + 1; i < T.length - 1; i++) { const a = T[i - 1], b = T[i], c = T[i + 1]; s += (c[0] - 2 * b[0] + a[0]) ** 2 + (c[1] - 2 * b[1] + a[1]) ** 2 + (c[2] - 2 * b[2] + a[2]) ** 2; n++; } mx = Math.max(mx, Math.sqrt(s / Math.max(n, 1)) * 1000); }
    out.jitterMm = +mx.toFixed(3);
  }
  if (sc === 'lari') { // tenang setelah berhenti; kedip saat lari tetap (1,2–2,6 dtk)
    let settle = 0;
    for (const T of loc) { let last = fr(S.stop); for (let i = fr(S.stop) + 1; i < T.length; i++) { const a = T[i - 1], b = T[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 0.001) last = i; } settle = Math.max(settle, (last - fr(S.stop)) / 60); }
    out.settleS = +settle.toFixed(2);
    let flick = 0;
    for (const W of wins) { // pergantian pemenang TEGAS (bagian > 60 % di kedua sisi pergantian), per ruas per detik
      const nseg = W[0] ? W[0].length : 0;
      for (let k = 0; k < nseg; k++) { let ch_ = 0, last = null; for (let i = fr(1.2); i < fr(2.6); i++) { const v = W[i][k]; if (v === -9) continue; if (last !== null && v !== last) ch_++; last = v; } flick = Math.max(flick, ch_ / 1.4); }
    }
    out.flickPerS = +flick.toFixed(2);
    let pp = 0; // ping-pong: pemenang A → B → A dengan B bertahan < 150 ms (kedip yang terlihat)
    for (const W of wins) {
      const nseg = W[0] ? W[0].length : 0;
      for (let k = 0; k < nseg; k++) {
        const runs = []; for (let i = fr(1.2); i < fr(2.6); i++) { const v = W[i][k]; if (v === -9) continue; if (runs.length && runs[runs.length - 1][0] === v) runs[runs.length - 1][2] = i; else runs.push([v, i, i]); }
        let n = 0; for (let r = 1; r < runs.length - 1; r++) if (runs[r - 1][0] === runs[r + 1][0] && runs[r][2] - runs[r][1] + 1 < 9) n++;
        pp = Math.max(pp, n / 1.4);
      }
    }
    out.pingPongPerS = +pp.toFixed(2);
    let jerk = 0, jat = null, jp = 0; // sentakan sasaran: maks |Δ² sasaran| (ruang karakter, mm/frame²) saat lari tetap; p95 semua
    const all = [];
    tgt.forEach((T, ci) => { for (let k = 0; T[0] && k < T[0].length; k++) for (let i = fr(1.2) + 1; i < fr(2.6) - 1; i++) { const a = T[i - 1][k], b = T[i][k], c = T[i + 1][k]; const j = Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1], c[2] - 2 * b[2] + a[2]) * 1000; all.push(j); if (j > jerk) { jerk = j; jat = { chain: ci, seg: k + 1, t: +(i / 60).toFixed(2), win: [wins[ci][i - 1][k], wins[ci][i][k], wins[ci][i + 1][k]] }; } } });
    all.sort((x, y) => x - y); jp = all.length ? all[Math.floor(all.length * 0.95)] : 0;
    out.targetJerkMm = +jerk.toFixed(1); out.targetJerkAt = jat; out.targetJerkP95 = +jp.toFixed(1);
    const cj = []; let cjm = 0, cjat = null; // sentakan KAIN (yang terlihat): |Δ² ujung rantai| ruang karakter, lari tetap
    tips.forEach((T, ci) => { for (let i = fr(1.2) + 1; i < fr(2.6) - 1; i++) { const a = T[i - 1], b = T[i], c = T[i + 1]; const j = Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1], c[2] - 2 * b[2] + a[2]) * 1000; cj.push(j); if (j > cjm) { cjm = j; cjat = { chain: ci, t: +(i / 60).toFixed(2) }; } } });
    cj.sort((x, y) => x - y);
    out.clothJerkMm = +cjm.toFixed(1); out.clothJerkAt = cjat; out.clothJerkP95 = +(cj.length ? cj[Math.floor(cj.length * 0.95)] : 0).toFixed(1);
    // pembanding: sentakan titik lutut & pergelangan kaki sendiri (gerak kaki alami)
    out.legJerkP95 = K.legJerk != null ? K.legJerk : null;
  }
  if (sc === 'terjun' && chains.length) { // bukaan: sudut terbesar rantai terhadap arah diam (derajat) & ujung depan naik (cm)
    let ang = 0;
    chains.forEach((c) => { const e = c.bone.matrixWorld.elements, dx = c.pos[3] - c.pos[0], dy = c.pos[4] - c.pos[1], dz = c.pos[5] - c.pos[2], l = Math.hypot(dx, dy, dz) || 1; const ax = e[0] * c.dir[0] + e[4] * c.dir[1] + e[8] * c.dir[2], ay = e[1] * c.dir[0] + e[5] * c.dir[1] + e[9] * c.dir[2], az = e[2] * c.dir[0] + e[6] * c.dir[1] + e[10] * c.dir[2]; ang = Math.max(ang, Math.acos(Math.max(-1, Math.min(1, (dx * ax + dy * ay + dz * az) / l))) * 180 / PI); });
    out.flareDeg = +ang.toFixed(1);
  }
  return out;
}
// ---------- mode ----------
if (mode === 'metrik' || mode === 'metrik-lama') {
  const list = scn === 'all' ? Object.keys(SC) : scn.split(',');
  const res = [];
  for (const sc of list) res.push(runMetrics(sc));
  reset('diam');
  return { skin, variant, costume: K.cos, chains: ch.springs ? ch.springs.chains.length : 0, caps: Object.fromEntries(Object.entries(K.caps).map(([k, v]) => [k, +v.r.toFixed(3)])), res };
}
if (mode === 'biaya') { // biaya pegas (+ genggam) per frame: store.update() dengan rantai vs tanpa rantai (rantai dikosongkan sementara)
  reset('lari');
  const N = 3000, s = SC.lari.at(1.0, K).s;
  const run = () => { const t0 = performance.now(); for (let k = 0; k < N; k++) { R.pose(s, 1 / 60); ch.root.updateMatrixWorld(true); store.update(); } return (performance.now() - t0) / N; };
  run(); const a = run(); // pemanasan JIT lalu ukur
  const keep = ch.springs ? ch.springs.chains : null;
  if (ch.springs) ch.springs.chains = [];
  run(); const b = run();
  if (ch.springs) ch.springs.chains = keep;
  const joints = keep ? keep.reduce((t, c) => t + c.n, 0) : 0;
  return { skin, variant, chains: keep ? keep.length : 0, joints, grip: !!ch.grip, msPerFrame: +a.toFixed(4), msNoSprings: +b.toFixed(4), springMs: +(a - b).toFixed(4) };
}
// film: frame ke-i (tiap 4 frame), kamera mengikuti akar
const i = +fi;
if (i === 0 || K.sc !== scn) { reset(scn); ch.setGear('gun_ar', !!SC[scn].at(0, K).s.armed); } // tanpa senjata: senjata disembunyikan seperti di game
const S = SC[scn];
while (K.frame < i * 4 && K.t < S.T) step((S.dts && S.dts(K.t)) || 1 / 60);
const VIEW = { depan: [0, 1.0, 3.0], depan34: [-1.9, 1.05, 2.4], samping: [-3.0, 1.0, 0.25], belakang: [0.4, 1.15, -3.0], atas: [-1.2, 3.2, 1.2], udara: [0.6, 3.2, -2.6], bawah: [0.5, -1.8, 1.2], puncak: [0.05, 3.4, -0.4], kaki: [0.3, 0.9, -3.2] }[cam] || [-3, 1, 0.25]; // udara: kamera terjun (belakang-atas)
const yaw = ch.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
const hp = new THREE.Vector3().setFromMatrixPosition(R.b.hips.matrixWorld); // sasaran kamera = pinggul (udara: badan mendatar)
const up = scn === 'tiarap' ? 0.05 : scn === 'mobil' ? -0.25 : scn === 'terjun' || scn === 'payung' ? -0.6 : 0; // tiarap: kamera tetap di atas tanah
K.cam = { p: new THREE.Vector3(hp.x + VIEW[0] * c + VIEW[2] * s, hp.y + VIEW[1] + up - 0.95, hp.z - VIEW[0] * s + VIEW[2] * c), t: hp.clone() };
await new Promise((r) => { let k = 0; const f = () => (++k >= 3 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
return { frame: K.frame, t: +K.t.toFixed(3), done: K.t >= S.T };
