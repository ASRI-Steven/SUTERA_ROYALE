// tas_cek2.js — Kostum M3b-1 POLES (26 Nov): celah punggung tas dada kabut ↔ permukaan dada, jarak-bertanda ke SEGITIGA.
// Kenapa ada versi 2: tas_cek.js memilih "punggung tas" = verteks di kotak bernormal −z dan "dada" = verteks bernormal +z, lalu
// memasangkan verteks terdekat ≤ 3 cm & memproyeksikan ke normal verteks dada. Itu cukup untuk kotak lama (36 tris), tetapi pada tas
// superelips baru cincin D (bernormal −z, 2,5 cm di depan dada) ikut terhitung "punggung" dan dipasangkan dengan sisi dalam LENGAN kiri
// yang berayun saat lari (p95 palsu 2,5 cm), dan di payudara f1 verteks dada terdekat berada 2,4 cm di atas tepi tas sehingga proyeksi
// ke normalnya yang miring memberi celah negatif palsu. Versi 2 memakai susunan LOD0 kostum: potongan per bagian berurutan seperti
// costume.json variants.<v>.detail dan bagian buatan (BL) ada di ujung buffer indeks (costumes.py build_lods), jadi segitiga
// 'tas' + 'tas_tutup' diketahui pasti:
//  - punggung tas = verteks segitiga tas/tas_tutup bernormal −z (< −0,5) di kotak tas (cincin, gesper, tali tidak);
//  - permukaan dada = segitiga BUKAN bagian tas (indeks < awal 'tas') bernormal muka +z (> 0,3) di kotak lebar, yang ketiga
//    verteksnya tidak didominasi tulang lengan (armL/foreL/handL ≥ 0,5): jaket berbobot campuran dada+lengan tetap terhitung;
//  - celah = jarak bertanda verteks punggung → titik terdekat di segitiga dada (tanda = normal muka segitiga TERPOSE).
// Pose & pengulitan CPU sama dengan tas_cek.js. ARGS: [skin, varian, 'diag'?]. → min / median / p95 (cm) per pose + n.
const [skin = 'char_kabut', variant = 'm1', mode = ''] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const CJ = await fetch(`/game/assets/costumes/${skin}/costume.json`).then((r) => r.json());
const ARM = new Set(['armL', 'foreL', 'handL'].map((n) => P3.bones.indexOf(n)));
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', false); ch.setGear('gun_ar', true);
await SK.equipCostume(ch, skin, look);
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const g = body.geometry, pa = g.attributes.position, na = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array;
const NT = idx.length / 3, det = CJ.variants[variant].detail, keys = Object.keys(det);
if (CJ.variants[variant].tris[0] !== NT) return { err: 'LOD0 tidak cocok dengan costume.json', NT, json: CJ.variants[variant].tris[0] };
const ki = keys.indexOf('tas'); if (ki < 0) return { err: 'tidak ada bagian tas', keys };
const tail = keys.slice(ki).reduce((s, k) => s + det[k], 0), t0 = NT - tail, t1 = t0 + det.tas + (det.tas_tutup || 0); // [t0, t1) = tas + tutup
const X = (i) => pa.getX(i), Y = (i) => pa.getY(i), Z = (i) => pa.getZ(i);
const armW = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (ARM.has(si.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
const inBox = (i) => { const x = X(i), y = Y(i), z = Z(i); return x > -0.02 && x < 0.17 && y > 1.225 && y < 1.375 && z > 0.02; };
const backSet = new Set();
for (let t = t0; t < t1; t++) for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; if (inBox(v) && na.getZ(v) < -0.5) backSet.add(v); }
const back = [...backSet];
const tris = [];
for (let t = 0; t < t0; t++) {
  const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
  let ok = true; for (const v of [a, b, c]) { const x = X(v), y = Y(v), z = Z(v); if (!(x > -0.06 && x < 0.21 && y > 1.19 && y < 1.41 && z > -0.02 && z < 0.24) || armW(v) >= 0.5) { ok = false; break; } }
  if (!ok) continue;
  const ux = X(b) - X(a), uy = Y(b) - Y(a), uz = Z(b) - Z(a), vx = X(c) - X(a), vy = Y(c) - Y(a), vz = Z(c) - Z(a);
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  if (nz / l > 0.3) tris.push([a, b, c]);
}
// titik terdekat pada segitiga (Ericson, Real-Time Collision Detection 5.1.5)
function closest(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
}
function near(p, Pp) { // → [jarak bertanda, segitiga] ke segitiga dada terdekat (posisi Pp per verteks)
  let best = 1e9, sgn = 1, bt = null;
  for (const t of tris) {
    const [A, B, C] = t.map(Pp), q = closest(p, A, B, C), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (d < best) { best = d; bt = t; const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; sgn = Math.sign((uy * vz - uz * vy) * (p[0] - q[0]) + (uz * vx - ux * vz) * (p[1] - q[1]) + (ux * vy - uy * vx) * (p[2] - q[2])) || 1; }
  }
  return [best * sgn, bt];
}
const rest = (i) => [X(i), Y(i), Z(i)];
const stat = (gaps) => { gaps.sort((a, b) => a - b); return gaps.length ? { minCm: +(gaps[0] * 100).toFixed(2), medCm: +(gaps[gaps.length >> 1] * 100).toFixed(2), p95Cm: +(gaps[Math.floor(gaps.length * 0.95)] * 100).toFixed(2), n: gaps.length } : null; };
if (mode === 'diag') return back.map((i) => { const [d, t] = near(rest(i), rest); return { gapCm: +(d * 100).toFixed(2), p: rest(i).map((v) => +v.toFixed(3)), tri: t.map((v) => rest(v).map((u) => +u.toFixed(3))) }; }).sort((a, b) => a.gapCm - b.gapCm).slice(0, 8);
// pengulitan CPU (seperti tas_cek.js)
const used = new Set(back); for (const t of tris) for (const v of t) used.add(v);
const PP = new Map();
const skinAll = () => { const D = store.data; for (const i of used) { const x = X(i), y = Y(i), z = Z(i); let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]); }
  PP.set(i, [ox, oy, oz]); } };
const POSES = { diam: {}, jongkok: { crouch: true }, tiarap: { prone: true }, bidik: { aim: true } };
for (let k = 0; k < 8; k++) POSES['lari' + k] = { speed: 6.6, phase: (k * Math.PI) / 4 };
const out = { back: back.length, tris: tris.length, bagTris: [t0, t1], rest: stat(back.map((i) => near(rest(i), rest)[0])) };
for (const [pn, P0] of Object.entries(POSES)) {
  const s = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar', ...P0 }; delete s.phase;
  for (let i = 0; i < 14; i++) R.pose(s, 0.1);
  if (P0.phase !== undefined) { R.phase = P0.phase; R.pose(s, 0); }
  ch.root.updateMatrixWorld(true); store.update(); skinAll();
  const Pp = (i) => PP.get(i);
  out[pn] = stat(back.map((i) => near(Pp(i), Pp)[0]));
  if (mode === 'diagpose' && pn === 'diam') out.worstDiam = back.map((i) => { const [d, t] = near(Pp(i), Pp); return { gapCm: +(d * 100).toFixed(2), rest: rest(i).map((v) => +v.toFixed(3)), restGapCm: +(near(rest(i), rest)[0] * 100).toFixed(2), triArm: t.map((v) => +armW(v).toFixed(2)), triRest: t.map((v) => rest(v).map((u) => +u.toFixed(3))) }; }).sort((a, b) => a.gapCm - b.gapCm).slice(0, 8);
}
return out;
