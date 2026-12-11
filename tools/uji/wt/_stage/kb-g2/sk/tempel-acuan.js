// tempel-acuan.js (salinan tempel-titik.js, revisi Zirah Gebyok 11 Des: acuan TEGAK — segitiga badan hanya dipakai bila titik terdekatnya
// berada di bawah verteks (sudut (p − q) ke normal segitiga ≤ 45°, atau jarak < 1 mm); kemeja yang dibuang cull_hidden di bawah pelat lebar
// meninggalkan lubang, dan tepi lubang miring 3–4 cm di samping memberi jarak bertanda palsu → verteks tanpa acuan tegak dalam 3 cm
// tidak dihitung, jumlahnya dilaporkan (nAcuanKosong)). Sisanya sama dengan tempel-titik.js (salinan tempel_cek.js + 8 verteks terburuk per pose; Zirah Gebyok G2) — Kostum M3b-2 §6: tas_cek2.js yang diparameterkan (tas_cek2.js tidak diubah). Celah bagian KAKU yang menempel
// (tabung Samudra di punggung, matras Rimba) ↔ permukaan badan, jarak bertanda ke SEGITIGA badan, pengulitan CPU, pose seperti tas_cek2.
// Bagian dikenali dari urutan costume.json variants.<v>.detail (bagian buatan di ujung buffer indeks LOD0, costumes.py build_lods).
// ARGS: [skin, varian, bagian (koma), sisi 'depan' | 'belakang']. Punggung bagian = verteks bagian bernormal menghadap badan
// (depan: n.z < −0,5 · belakang: n.z > 0,5); badan = segitiga BUKAN bagian itu, bernormal muka keluar (depan +z / belakang −z > 0,3),
// tidak didominasi lengan (≥ 0,5), di kotak bagian ± 6 cm. → min / median / p95 (cm) per pose + n.
const [skin = 'char_samudra', variant = 'm1', partsS = 'tabung', sideS = 'belakang', alasS = ''] = ARGS; // alas (revisi G1): bagian buatan penopang yang ikut dihitung badan (golok di luar epek → 'stagen,epek,jarik')
const sgn = sideS === 'belakang' ? -1 : 1;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const CJ = await fetch(`/game/assets/costumes/${skin}/costume.json`).then((r) => r.json());
const ARM = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map((n) => P3.bones.indexOf(n)));
const so = SK.charOutfit(skin), look = { variant, hair: 0 };
const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
ch.setGear('vest', 0); ch.setGear('pack', true); ch.setGear('gun_ar', true);
await SK.equipCostume(ch, skin, look);
const R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const g = body.geometry, pa = g.attributes.position, na = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array;
const NT = idx.length / 3, det = CJ.variants[variant].detail, keys = Object.keys(det);
if (CJ.variants[variant].tris[0] !== NT) return { err: 'LOD0 tidak cocok dengan costume.json', NT, json: CJ.variants[variant].tris[0] };
// awal tiap bagian dihitung dari UJUNG buffer (seperti tas_cek2): kunci detail ganda (atasan & celana setelan yang sama, mis. rimba
// male_casualsuit04 ×2) saling menimpa di costume.json, jadi hitungan dari depan bergeser (27 Nov: rimba matras terukur di segitiga lain)
const want = partsS.split(','), start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const inPart = new Uint8Array(NT); const miss = want.filter((k) => !(k in det)); if (miss.length) return { err: 'bagian tidak ada', miss, keys };
for (const k of want) for (let t = start[k]; t < start[k] + det[k]; t++) inPart[t] = 1;
const X = (i) => pa.getX(i), Y = (i) => pa.getY(i), Z = (i) => pa.getZ(i);
const armW = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (ARM.has(si.getComponent(i, k))) w += sw.getComponent(i, k); return w; };
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], backSet = new Set();
for (let t = 0; t < NT; t++) if (inPart[t]) for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; [X(v), Y(v), Z(v)].forEach((c, a) => { lo[a] = Math.min(lo[a], c); hi[a] = Math.max(hi[a], c); }); if (na.getZ(v) * sgn < -0.5) backSet.add(v); }
const back = [...backSet];
const box = (v) => X(v) > lo[0] - 0.06 && X(v) < hi[0] + 0.06 && Y(v) > lo[1] - 0.06 && Y(v) < hi[1] + 0.06 && Z(v) > lo[2] - 0.12 && Z(v) < hi[2] + 0.12;
const tris = [], inAlas = new Uint8Array(NT); for (const k of alasS.split(',').filter((k) => k in det)) for (let t = start[k]; t < start[k] + det[k]; t++) inAlas[t] = 1;
// badan = kulit + lapisan mhclo saja (segitiga sebelum bagian buatan pertama = kunci sesudah 'eye' di detail); bagian buatan lain (tali, sabuk,
// tabung) TIDAK dihitung badan — ukur pertama Samudra memasangkan pelat dengan sabuk BCD di luarnya (min −3 cm palsu)
const ie = keys.indexOf('eye'), tBody = ie >= 0 && ie + 1 < keys.length ? start[keys[ie + 1]] : NT;
for (let t = 0; t < NT; t++) {
  if (inPart[t] || (t >= tBody && !inAlas[t])) continue;
  const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
  if (![a, b, c].every((v) => box(v) && armW(v) < 0.5)) continue;
  const ux = X(b) - X(a), uy = Y(b) - Y(a), uz = Z(b) - Z(a), vx = X(c) - X(a), vy = Y(c) - Y(a), vz = Z(c) - Z(a);
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  if (sgn * nz / l > 0.3) tris.push([a, b, c]);
  else if (inAlas[t] && -sgn * nz / l > 0.3) tris.push([a, c, b]); // alas berlilitan terbalik (bahan DoubleSide): urutan dibalik supaya normal menghadap keluar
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
function near(p, Pp) { // → [jarak bertanda, segitiga] ke segitiga badan terdekat yang TEGAK di bawah p (posisi Pp per verteks); tanpa acuan → [NaN, null]
  let best = 1e9, sgn = 1, bt = null;
  for (const t of tris) {
    const [A, B, C] = t.map(Pp), q = closest(p, A, B, C), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (d >= best) continue;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
    const dn = (nx * (p[0] - q[0]) + ny * (p[1] - q[1]) + nz * (p[2] - q[2])) / nl;
    if (d > 0.001 && Math.abs(dn) < 0.7071 * d) continue;   // titik terdekat di samping (tepi lubang cull), bukan di bawah
    best = d; bt = t; sgn = Math.sign(dn) || 1;
  }
  return best > 0.03 ? [NaN, null] : [best * sgn, bt];
}
const rest = (i) => [X(i), Y(i), Z(i)];
const stat = (g0) => { const gaps = g0.filter((g) => !Number.isNaN(g)); gaps.sort((a, b) => a - b); return gaps.length ? { nAcuanKosong: g0.length - gaps.length, minCm: +(gaps[0] * 100).toFixed(2), medCm: +(gaps[gaps.length >> 1] * 100).toFixed(2), p95Cm: +(gaps[Math.floor(gaps.length * 0.95)] * 100).toFixed(2), n: gaps.length } : null; };
// pengulitan CPU (seperti tas_cek.js)
const used = new Set(back); for (const t of tris) for (const v of t) used.add(v);
const PP = new Map();
const skinAll = () => { const D = store.data; for (const i of used) { const x = X(i), y = Y(i), z = Z(i); let ox = 0, oy = 0, oz = 0;
  for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16;
    ox += w * (D[o] * x + D[o + 4] * y + D[o + 8] * z + D[o + 12]); oy += w * (D[o + 1] * x + D[o + 5] * y + D[o + 9] * z + D[o + 13]); oz += w * (D[o + 2] * x + D[o + 6] * y + D[o + 10] * z + D[o + 14]); }
  PP.set(i, [ox, oy, oz]); } };
const POSES = { diam: {}, jongkok: { crouch: true }, tiarap: { prone: true }, bidik: { aim: true } };
for (let k = 0; k < 8; k++) POSES['lari' + k] = { speed: 6.6, phase: (k * Math.PI) / 4 };
const out = { back: back.length, tris: tris.length, rest: stat(back.map((i) => near(rest(i), rest)[0])) };
out.restTitik = back.map((i) => [near(rest(i), rest)[0], i]).filter(([g]) => !Number.isNaN(g)).sort((x, y) => x[0] - y[0]).slice(0, 8).map(([g, i]) => [+(g * 100).toFixed(2), ...rest(i).map((c) => +c.toFixed(3))]);
for (const [pn, P0] of Object.entries(POSES)) {
  const s = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar', ...P0 }; delete s.phase;
  for (let i = 0; i < 14; i++) R.pose(s, 0.1);
  if (P0.phase !== undefined) { R.phase = P0.phase; R.pose(s, 0); }
  ch.root.updateMatrixWorld(true); store.update(); skinAll();
  const Pp = (i) => PP.get(i);
  out[pn] = stat(back.map((i) => near(Pp(i), Pp)[0]));
  if (pn === 'diam') out.diamJauh = back.map((i) => [near(Pp(i), Pp)[0], i]).filter(([g]) => !Number.isNaN(g)).sort((x, y) => y[0] - x[0]).slice(0, 14).map(([g, i]) => [+(g * 100).toFixed(1), ...rest(i).map((c) => +c.toFixed(3))]);
  if (pn === 'diam' || pn === 'bidik') out[pn + 'Titik'] = back.map((i) => [near(Pp(i), Pp)[0], i]).filter(([g]) => !Number.isNaN(g)).sort((x, y) => x[0] - y[0]).slice(0, 8).map(([g, i]) => [+(g * 100).toFixed(2), ...rest(i).map((c) => +c.toFixed(3))]);
}
return out;
