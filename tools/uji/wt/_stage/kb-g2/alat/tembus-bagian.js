// tembus-bagian.js — salinan kb-tembus.js (alat diagnosa $G3, bukan _tools): opsi 'pts' juga mencatat bagian kostum segitiga terdekat (rentang detail costume.json) dan posisi dunia titik.
// G1c (8 Des): tiap kombinasi pegas kostum ditenangkan 45 × 1/30 dtk sesudah pose (cadangan kb-tembus.js.asli); tanpa itu Maung f2
// sniper/bidik 6,12 cm muncul hanya bila senjata/pose lain dihitung lebih dulu (rantai kain belum tenang).
// kb-tembus.js — Kostum bundel (rancangan 2026-12-04 §7): salinan tembus.js, LOOKS dinamis dari ARGS (char_* / nama pendek → kostum,
// rompi 2, ransel), pose bawaan 16 (tanpa tuck), pose tambahan serongK/serongN (badan serong ±0,5 rad) bila diminta. Sisanya = tembus.js.
// tembus.js — Kostum M3b §0.4: ukur senjata orang ketiga/lobi yang menembus badan. Badan fungsi async untuk `cdp run`.
// Murni CPU (tidak butuh frame GPU). Per kombinasi {tampilan × varian × senjata × pose}: bangun karakter (buildCharacter +
// kostum), pose 12 × rig.pose(st, 0.1), kuliti badan di CPU (matriks dari SkinStore.data, termasuk ruas pegas 19+),
// segitiga tangan (bobot terbesar handL/handR) tidak dihitung sebagai tembus. Titik contoh senjata: ≤ 300 verteks
// gun_<jenis> + 20 titik sumbu popor→moncong. Di dalam = paritas 6 setengah-sinar ±X/±Y/±Z (≥ 4 ganjil; mesh tidak tertutup
// rapat), per benda (badan, rompi, ransel). Kedalaman = jarak ke segitiga terdekat (bila terdekatnya tangan → kontak
// genggam, diabaikan).
// ARGS: [tampilan, varian, senjata, pose, opsi]  — daftar dipisah koma, '' / 'all' = semua.
//   tampilan: v3 vest1 vest2 vest3 malam batik garuda ondel kabut · varian: m1 f1 m2 f2 · pose: lihat POSES
//   opsi (koma): 'mats' = sertakan matriks dunia 17 tulang + senjata (Float64, base64) untuk pistol/revolver/smg (kriteria 8)
//                'rows' = sertakan baris per kombinasi (bawaan: hanya ringkasan per senjata×pose + terburuk)
// Keluaran: { n, ms, worst, byKind, byPose, rows?, mats? }
const T0 = performance.now();
const THREE = await import('three');
const rig = window.__RIGMOD || await import('/map/rig.js'); // __RIGMOD: salinan rig.js yang disetel (alat penyetel), bukan kode game
const SK = await import('/game/skins.js');
const J = await fetch('/game/assets/weapons/weapons.json').then((r) => r.json());
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const BONES = P3.bones;
const HANDL = BONES.indexOf('handL'), HANDR = BONES.indexOf('handR');
const pick = (s, all) => (!s || s === 'all' ? all : s.split(',').filter(Boolean));
const LOOKS0 = {
  v3: { skin: 'char_default', gear: { hair: true, vest: 0, pack: false } },
  vest1: { skin: 'char_default', gear: { hair: true, vest: 1, pack: true } },
  vest2: { skin: 'char_default', gear: { hair: true, vest: 2, pack: true } },
  vest3: { skin: 'char_default', gear: { hair: true, vest: 3, pack: true } },
};
// kb: tampilan lain dinamis dari ARGS — 'maung' / 'char_maung' → kostum char_maung, rompi 2, ransel (kostum menyembunyikannya bila hide*)
const LOOKS = new Proxy(LOOKS0, { get: (o, k) => (typeof k !== 'string' ? o[k] : o[k] || { skin: k.startsWith('char_') ? k : 'char_' + k, costume: true, gear: { hair: true, vest: 2, pack: true } }) });
const PI = Math.PI;
const POSES = { lobi: {} };
for (let i = 0; i < 8; i++) POSES['lari' + i] = { speed: 6.6, phase: (i * PI) / 4 };
Object.assign(POSES, {
  jongkok: { crouch: true },
  bidikB: { aim: true, pitch: -0.6 }, bidik: { aim: true, pitch: 0 }, bidikA: { aim: true, pitch: 0.6 },
  jbidik: { crouch: true, aim: true },
  tuck: { tuck: 1 },
  rl30: { reload: 0.3 }, rl60: { reload: 0.6 },
  serongK: { speed: 2.0, moveYaw: 0.5 }, serongN: { speed: 2.0, moveYaw: -0.5 }, // kb: badan serong ±0,5 rad (jalan menyamping), hanya bila diminta
});
const looks = pick(ARGS[0], Object.keys(LOOKS0)), variants = pick(ARGS[1], ['m1', 'f1', 'm2', 'f2']);
const kinds = pick(ARGS[2], J.weapons.map((w) => w.kind)), poses = pick(ARGS[3], Object.keys(POSES).filter((k) => k !== 'tuck' && !k.startsWith('serong')));
const opt = new Set(pick(ARGS[4], []));
const MATK = new Set(['pistol', 'revolver', 'smg']);

// ---------- geometri statis (sekali per geometri) ----------
const GC = new Map();
function geoInfo(g, skinned) {
  let I = GC.get(g);
  if (I) return I;
  const pa = g.attributes.position, n = pa.count, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = pa.getX(i); pos[i * 3 + 1] = pa.getY(i); pos[i * 3 + 2] = pa.getZ(i); }
  let idx;
  if (g.index) idx = Uint32Array.from(g.index.array); else { idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; }
  const nt = idx.length / 3, hand = new Uint8Array(nt), tbone = new Uint8Array(nt).fill(255);
  let si = null, sw = null;
  if (skinned) {
    const A = g.attributes.skinIndex, B = g.attributes.skinWeight;
    si = new Uint16Array(n * 4); sw = new Float32Array(n * 4);
    const gc = (Q, i, k) => (k === 0 ? Q.getX(i) : k === 1 ? Q.getY(i) : k === 2 ? Q.getZ(i) : Q.getW(i));
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { si[i * 4 + k] = gc(A, i, k); sw[i * 4 + k] = gc(B, i, k); }
    const acc = new Float32Array(64);
    for (let t = 0; t < nt; t++) {
      acc.fill(0);
      for (let c = 0; c < 3; c++) { const v = idx[t * 3 + c]; for (let k = 0; k < 4; k++) acc[si[v * 4 + k]] += sw[v * 4 + k]; }
      let bi = 0; for (let j = 1; j < 64; j++) if (acc[j] > acc[bi]) bi = j;
      hand[t] = bi === HANDL || bi === HANDR ? 1 : 0; tbone[t] = bi;
    }
  }
  I = { n, pos, idx, nt, hand, tbone, si, sw, wp: new Float32Array(n * 3) };
  GC.set(g, I);
  return I;
}
function skinWorld(I, data) { // posisi dunia = Σ w · (matriks kulit dari SkinStore.data) · p
  const P = I.pos, S = I.si, Wt = I.sw, out = I.wp;
  for (let i = 0; i < I.n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    let ox = 0, oy = 0, oz = 0;
    for (let k = 0; k < 4; k++) {
      const w = Wt[i * 4 + k];
      if (w === 0) continue;
      const o = S[i * 4 + k] * 16;
      ox += w * (data[o] * x + data[o + 4] * y + data[o + 8] * z + data[o + 12]);
      oy += w * (data[o + 1] * x + data[o + 5] * y + data[o + 9] * z + data[o + 13]);
      oz += w * (data[o + 2] * x + data[o + 6] * y + data[o + 10] * z + data[o + 14]);
    }
    out[i * 3] = ox; out[i * 3 + 1] = oy; out[i * 3 + 2] = oz;
  }
}
function rigidWorld(I, e) {
  const P = I.pos, out = I.wp;
  for (let i = 0; i < I.n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    out[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
}

// ---------- titik contoh senjata (ruang tulang gun, +Z depan) & popor ----------
const GUNPTS = new Map();
function gunPoints(kind, geo) {
  let G = GUNPTS.get(kind);
  if (G) return G;
  const pa = geo.attributes.position, seen = new Set(), U = [];
  let minZ = 1e9;
  for (let i = 0; i < pa.count; i++) minZ = Math.min(minZ, pa.getZ(i));
  let sy = 0, sn = 0, maxZ = -1e9;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    maxZ = Math.max(maxZ, z);
    if (z < minZ + 0.04) { sy += y; sn++; }
    const key = Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000);
    if (!seen.has(key)) { seen.add(key); U.push(x, y, z); }
  }
  const nu = U.length / 3, step = Math.max(1, Math.ceil(nu / 300)), pts = [];
  for (let i = 0; i < nu; i += step) pts.push(U[i * 3], U[i * 3 + 1], U[i * 3 + 2]);
  const w = J.weapons.find((q) => q.kind === kind), mz = w && w.muzzle ? [-w.muzzle[0], w.muzzle[1], -w.muzzle[2]] : [0, 0.08, maxZ];
  const butt = [0, sn ? sy / sn : 0, minZ];
  let px = 0, py0 = 1e9, py1 = -1e9;
  for (let i = 0; i < pa.count; i++) if (pa.getZ(i) < minZ + 0.02) { px = Math.max(px, Math.abs(pa.getX(i))); py0 = Math.min(py0, pa.getY(i)); py1 = Math.max(py1, pa.getY(i)); }
  const pad = []; // muka bantalan popor: 3 × 3 titik (sudut, tengah tepi, pusat)
  for (const fx of [-1, 0, 1]) for (const fy of [0, 0.5, 1]) pad.push(fx * px, py0 + (py1 - py0) * fy, minZ);
  for (let i = 0; i < 20; i++) { const u = i / 19; pts.push(0, butt[1] + (mz[1] - butt[1]) * u, butt[2] + (mz[2] - butt[2]) * u); }
  const guard = w ? [-w.guard[0], w.guard[1], -w.guard[2]] : null;
  G = { pts: new Float32Array(pts), n: pts.length / 3, butt, guard, len: -minZ, pad };
  GUNPTS.set(kind, G);
  return G;
}

// ---------- uji di dalam (paritas sinar sumbu, grid 2D) & jarak terdekat (grid 3D) ----------
const H2 = 0.01, H3 = 0.04;
function grid2(sol, a, lo, hi) { // sumbu sinar a (0 x, 1 y, 2 z); sel (u, v) = dua sumbu lain
  const u = a === 0 ? 1 : 0, v = a === 2 ? 1 : 2;
  const u0 = lo[u], v0 = lo[v], nu = Math.max(1, Math.ceil((hi[u] - u0) / H2)), nv = Math.max(1, Math.ceil((hi[v] - v0) / H2));
  const P = sol.wp, X = sol.idx, cnt = new Uint32Array(nu * nv + 1), tb = new Int32Array(sol.nt * 4);
  let m = 0;
  for (let t = 0; t < sol.nt; t++) {
    const i0 = X[t * 3] * 3, i1 = X[t * 3 + 1] * 3, i2 = X[t * 3 + 2] * 3;
    const a0 = P[i0 + u], a1 = P[i1 + u], a2 = P[i2 + u], b0 = P[i0 + v], b1 = P[i1 + v], b2 = P[i2 + v];
    const cu0 = Math.floor((Math.min(a0, a1, a2) - u0) / H2), cu1 = Math.floor((Math.max(a0, a1, a2) - u0) / H2);
    const cv0 = Math.floor((Math.min(b0, b1, b2) - v0) / H2), cv1 = Math.floor((Math.max(b0, b1, b2) - v0) / H2);
    if (cu1 < 0 || cv1 < 0 || cu0 >= nu || cv0 >= nv) { tb[t * 4] = -1; continue; }
    tb[t * 4] = Math.max(0, cu0); tb[t * 4 + 1] = Math.min(nu - 1, cu1); tb[t * 4 + 2] = Math.max(0, cv0); tb[t * 4 + 3] = Math.min(nv - 1, cv1);
    for (let i = tb[t * 4]; i <= tb[t * 4 + 1]; i++) for (let j = tb[t * 4 + 2]; j <= tb[t * 4 + 3]; j++) { cnt[i * nv + j + 1]++; m++; }
  }
  if (m > 2e7) throw new Error('grid2 terlalu besar: ' + m + ' (' + nu + 'x' + nv + ')');
  for (let c = 1; c <= nu * nv; c++) cnt[c] += cnt[c - 1];
  const fill = cnt.slice(0, nu * nv), list = new Uint32Array(m);
  for (let t = 0; t < sol.nt; t++) {
    if (tb[t * 4] < 0) continue;
    for (let i = tb[t * 4]; i <= tb[t * 4 + 1]; i++) for (let j = tb[t * 4 + 2]; j <= tb[t * 4 + 3]; j++) list[fill[i * nv + j]++] = t;
  }
  return { a, u, v, u0, v0, nu, nv, cnt, list };
}
// jumlah perpotongan setengah-sinar +sumbu dan −sumbu dari p → bit 0 = ganjil ke +, bit 1 = ganjil ke −
function crossings(sol, g, p) {
  const pu = p[g.u], pv = p[g.v], i = Math.floor((pu - g.u0) / H2), j = Math.floor((pv - g.v0) / H2);
  if (i < 0 || j < 0 || i >= g.nu || j >= g.nv) return 0;
  const c = i * g.nv + j, P = sol.wp, X = sol.idx, a = g.a, u = g.u, v = g.v;
  let up = 0, dn = 0;
  for (let q = g.cnt[c]; q < g.cnt[c + 1]; q++) {
    const t = g.list[q], i0 = X[t * 3] * 3, i1 = X[t * 3 + 1] * 3, i2 = X[t * 3 + 2] * 3;
    const ax = P[i0 + u], ay = P[i0 + v], bx = P[i1 + u], by = P[i1 + v], cx = P[i2 + u], cy = P[i2 + v];
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (d === 0) continue;
    const l0 = ((by - cy) * (pu - cx) + (cx - bx) * (pv - cy)) / d, l1 = ((cy - ay) * (pu - cx) + (ax - cx) * (pv - cy)) / d, l2 = 1 - l0 - l1;
    if (l0 < 0 || l1 < 0 || l2 < 0) continue;
    if (l0 * P[i0 + a] + l1 * P[i1 + a] + l2 * P[i2 + a] > p[a]) up++; else dn++;
  }
  return (up & 1) | ((dn & 1) << 1);
}
// di dalam benda: ≥ 4 dari 6 setengah-sinar (±X, ±Y, ±Z) memotong permukaan ganjil kali (mesh terbuka: tali ransel, kerah, rok)
function rays6(sol, p, partOf) { // diagnosa: semua perpotongan 6 setengah-sinar (brute force) → { '+x': [[cm, bagian], …], … }
  const P = sol.wp, X = sol.idx, out = {};
  for (let a = 0; a < 3; a++) {
    const u = a === 0 ? 1 : 0, v = a === 2 ? 1 : 2, nm = 'xyz'[a], up = [], dn = [];
    for (let t = 0; t < sol.nt; t++) {
      const i0 = X[t * 3] * 3, i1 = X[t * 3 + 1] * 3, i2 = X[t * 3 + 2] * 3;
      const ax = P[i0 + u], ay = P[i0 + v], bx = P[i1 + u], by = P[i1 + v], cx = P[i2 + u], cy = P[i2 + v];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (d === 0) continue;
      const pu = p[u], pv = p[v];
      const l0 = ((by - cy) * (pu - cx) + (cx - bx) * (pv - cy)) / d, l1 = ((cy - ay) * (pu - cx) + (ax - cx) * (pv - cy)) / d, l2 = 1 - l0 - l1;
      if (l0 < 0 || l1 < 0 || l2 < 0) continue;
      const h = l0 * P[i0 + a] + l1 * P[i1 + a] + l2 * P[i2 + a], e = [Math.round((h - p[a]) * 1000) / 10, partOf(t)];
      if (h > p[a]) up.push(e); else dn.push(e);
    }
    up.sort((q, w) => q[0] - w[0]); dn.sort((q, w) => w[0] - q[0]);
    out['+' + nm] = up; out['-' + nm] = dn;
  }
  return out;
}
function inside6(sol, G, p) { let v = 0; for (let a = 0; a < 3; a++) { const c = crossings(sol, G[a], p); v += (c & 1) + (c >> 1); } return v >= 4; }
function grid3(sol, lo, hi) {
  const nx = Math.max(1, Math.ceil((hi[0] - lo[0]) / H3)), ny = Math.max(1, Math.ceil((hi[1] - lo[1]) / H3)), nz = Math.max(1, Math.ceil((hi[2] - lo[2]) / H3));
  const P = sol.wp, X = sol.idx, N = nx * ny * nz, cnt = new Uint32Array(N + 1), tb = new Int32Array(sol.nt * 6);
  let m = 0;
  const cl = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let t = 0; t < sol.nt; t++) {
    const i0 = X[t * 3] * 3, i1 = X[t * 3 + 1] * 3, i2 = X[t * 3 + 2] * 3;
    let ok = true;
    for (let k = 0; k < 3; k++) {
      const mn = Math.min(P[i0 + k], P[i1 + k], P[i2 + k]), mx = Math.max(P[i0 + k], P[i1 + k], P[i2 + k]);
      if (mx < lo[k] || mn > hi[k]) { ok = false; break; }
      const n = k === 0 ? nx : k === 1 ? ny : nz;
      tb[t * 6 + k * 2] = cl(Math.floor((mn - lo[k]) / H3), n); tb[t * 6 + k * 2 + 1] = cl(Math.floor((mx - lo[k]) / H3), n);
    }
    if (!ok) { tb[t * 6] = -1; continue; }
    for (let i = tb[t * 6]; i <= tb[t * 6 + 1]; i++) for (let j = tb[t * 6 + 2]; j <= tb[t * 6 + 3]; j++) for (let k = tb[t * 6 + 4]; k <= tb[t * 6 + 5]; k++) { cnt[(i * ny + j) * nz + k + 1]++; m++; }
  }
  if (m > 2e7) throw new Error('grid3 terlalu besar: ' + m + ' (' + nx + 'x' + ny + 'x' + nz + ')');
  for (let c = 1; c <= N; c++) cnt[c] += cnt[c - 1];
  const fill = cnt.slice(0, N), list = new Uint32Array(m);
  for (let t = 0; t < sol.nt; t++) {
    if (tb[t * 6] < 0) continue;
    for (let i = tb[t * 6]; i <= tb[t * 6 + 1]; i++) for (let j = tb[t * 6 + 2]; j <= tb[t * 6 + 3]; j++) for (let k = tb[t * 6 + 4]; k <= tb[t * 6 + 5]; k++) list[fill[(i * ny + j) * nz + k]++] = t;
  }
  return { lo, nx, ny, nz, cnt, list, stamp: new Uint32Array(sol.nt), q: 0 };
}
const _c = new Float64Array(3);
function ptTri(p, P, i0, i1, i2) { // jarak² titik → segitiga (Ericson), titik terdekat di _c
  const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2], bx = P[i1], by = P[i1 + 1], bz = P[i1 + 2], cx = P[i2], cy = P[i2 + 1], cz = P[i2 + 2];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = p[0] - ax, apy = p[1] - ay, apz = p[2] - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let rx, ry, rz;
  if (d1 <= 0 && d2 <= 0) { rx = ax; ry = ay; rz = az; }
  else {
    const bpx = p[0] - bx, bpy = p[1] - by, bpz = p[2] - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { rx = bx; ry = by; rz = bz; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); rx = ax + abx * v; ry = ay + aby * v; rz = az + abz * v; }
      else {
        const cpx = p[0] - cx, cpy = p[1] - cy, cpz = p[2] - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { rx = cx; ry = cy; rz = cz; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); rx = ax + acx * w; ry = ay + acy * w; rz = az + acz * w; }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); rx = bx + (cx - bx) * w; ry = by + (cy - by) * w; rz = bz + (cz - bz) * w; }
            else { const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn; rx = ax + abx * v + acx * w; ry = ay + aby * v + acy * w; rz = az + abz * v + acz * w; }
          }
        }
      }
    }
  }
  _c[0] = rx; _c[1] = ry; _c[2] = rz;
  return (p[0] - rx) ** 2 + (p[1] - ry) ** 2 + (p[2] - rz) ** 2;
}
function nearest(sol, G, p, rmax) { // → { d (m), hand (0/1) } segitiga terdekat dalam rmax
  const P = sol.wp, X = sol.idx, st = G.stamp, q = ++G.q;
  const ci = Math.floor((p[0] - G.lo[0]) / H3), cj = Math.floor((p[1] - G.lo[1]) / H3), ck = Math.floor((p[2] - G.lo[2]) / H3);
  let best = rmax * rmax, bt = -1;
  const smax = Math.ceil(rmax / H3) + 1;
  for (let s = 0; s <= smax; s++) {
    for (let i = ci - s; i <= ci + s; i++) {
      if (i < 0 || i >= G.nx) continue;
      for (let j = cj - s; j <= cj + s; j++) {
        if (j < 0 || j >= G.ny) continue;
        for (let k = ck - s; k <= ck + s; k++) {
          if (k < 0 || k >= G.nz) continue;
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj), Math.abs(k - ck)) !== s) continue;
          const c = (i * G.ny + j) * G.nz + k;
          for (let r = G.cnt[c]; r < G.cnt[c + 1]; r++) {
            const t = G.list[r];
            if (st[t] === q) continue;
            st[t] = q;
            const d = ptTri(p, P, X[t * 3] * 3, X[t * 3 + 1] * 3, X[t * 3 + 2] * 3);
            if (d < best) { best = d; bt = t; }
          }
        }
      }
    }
    if (bt >= 0 && Math.sqrt(best) <= s * H3) break;
  }
  return bt < 0 ? { d: rmax, hand: 0, bone: 255, t: -1 } : { d: Math.sqrt(best), hand: sol.hand[bt], bone: sol.tbone[bt], t: bt };
}

// ---------- karakter per tampilan × varian ----------
const OUT0 = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
async function makeChar(lk, variant) {
  const L = LOOKS[lk], outfit = SK.charPalette(L.skin, OUT0);
  const ch = rig.buildCharacter(outfit, {}, { variant, hair: 0 });
  ch.setGear('hair', L.gear.hair); ch.setGear('vest', L.gear.vest); ch.setGear('pack', L.gear.pack); ch.setGear('helmet', 0);
  if (L.costume) {
    const asset = await rig.loadCostume(L.skin, variant);
    if (!asset) throw new Error('kostum ' + L.skin + ' ' + variant + ' gagal dimuat');
    ch.setCostume(asset);
  }
  const body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map);
  let partOf = () => '?';
  if (L.costume) { const CJ = await fetch(`/game/assets/costumes/${L.skin}/costume.json`).then((r) => r.json()); const det = CJ.variants[variant].detail, keys = Object.keys(det), NT = body.geometry.index.count / 3, st = [];
    let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; st.unshift([keys[i], acc]); }
    partOf = (t) => { let nm = '<' + t; for (const [k, s0] of st) if (t >= s0) nm = k; return nm; }; }
  return { ch, body, partOf };
}
const M0 = JSON.stringify(new rig.Rig().m);
function resetRig(r) { for (const k in r.m) delete r.m[k]; Object.assign(r.m, JSON.parse(M0)); r.phase = 0; r.t = 0; r.cphase = 0; r.A = null; }

const vA = new THREE.Vector3(), vB = new THREE.Vector3();
const PALM = [-0.025, -0.082, 0.015];
const rows = [], matBufs = [], PTS = [];
const p = new Float64Array(3);
const lo = [0, 0, 0], hi = [0, 0, 0], lo3 = [0, 0, 0], hi3 = [0, 0, 0];
let n = 0;
for (const lk of looks) for (const variant of variants) {
  const { ch, body, partOf } = await makeChar(lk, variant);
  const R = ch.rig, gunB = R.b.gun, store = body.skeleton;
  for (const kind of kinds) {
    for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, k === 'gun_' + kind);
    const gm = (ch.parts['gun_' + kind] || [])[0];
    if (!gm) continue;
    const GP = gunPoints(kind, gm.geometry);
    for (const pn of poses) {
      const P0 = POSES[pn], s = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: kind, ...P0 };
      delete s.phase;
      resetRig(R);
      for (let i = 0; i < 12; i++) R.pose(s, 0.1);
      for (let i = 0; i < 45; i++) { R.pose(s, 1 / 30); ch.root.updateMatrixWorld(true); store.update(); } // G1c (c): pegas kostum ditenangkan 1,5 dtk (dulu satu langkah → bentuk rantai bawaan kombinasi sebelumnya)
      if (P0.phase !== undefined) { R.phase = P0.phase; R.pose(s, 0); }
      ch.root.updateMatrixWorld(true);
      store.update(); // matriks kulit (+ pegas) ke store.data
      // benda: badan (berkulit) + perlengkapan kaku yang tampak (rompi, ransel)
      const sols = [];
      const bi = geoInfo(body.geometry, true);
      skinWorld(bi, store.data);
      sols.push(bi);
      for (const name of ['vest1', 'vest2', 'vest3', 'pack']) for (const o of ch.parts[name] || []) if (o.visible) { const gi = geoInfo(o.geometry, false); rigidWorld(gi, o.matrixWorld.elements); sols.push(gi); }
      // titik senjata (dunia) & kotak batasnya
      const e = gunB.matrixWorld.elements, NP = GP.n, wpts = new Float64Array(NP * 3);
      lo[0] = lo[1] = lo[2] = 1e9; hi[0] = hi[1] = hi[2] = -1e9;
      for (let i = 0; i < NP; i++) {
        const x = GP.pts[i * 3], y = GP.pts[i * 3 + 1], z = GP.pts[i * 3 + 2];
        for (let k = 0; k < 3; k++) { const w = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; wpts[i * 3 + k] = w; lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); }
      }
      const bx = GP.butt, bw = [0, 0, 0];
      for (let k = 0; k < 3; k++) bw[k] = e[k] * bx[0] + e[4 + k] * bx[1] + e[8 + k] * bx[2] + e[12 + k];
      for (let k = 0; k < 3; k++) { lo[k] -= 0.02; hi[k] += 0.02; lo3[k] = Math.min(lo[k], bw[k]) - 0.32; hi3[k] = Math.max(hi[k], bw[k]) + 0.32; }
      if (window.__TBDBG) console.log('tembus', lk, variant, kind, pn, 'lo', lo.map((v) => v.toFixed(2)).join(','), 'hi', hi.map((v) => v.toFixed(2)).join(','), 'nt', sols.map((S) => S.nt).join('/'));
      const G2 = sols.map((S) => [0, 1, 2].map((a) => grid2(S, a, lo, hi))), G3 = sols.map((S) => grid3(S, lo3, hi3));
      let depth = 0, inside = 0, handC = 0;
      for (let i = 0; i < NP; i++) {
        p[0] = wpts[i * 3]; p[1] = wpts[i * 3 + 1]; p[2] = wpts[i * 3 + 2];
        let dIn = 0, isIn = false, isHand = false;
        for (let si = 0; si < sols.length; si++) {
          const S = sols[si];
          if (!inside6(S, G2[si], p)) continue;
          const nr = nearest(S, G3[si], p, 0.3);
          if (nr.hand) { isHand = true; continue; }
          isIn = true; dIn = Math.max(dIn, nr.d);
          if (opt.has('rays') && si === 0) PTS.push(['rays', lk, variant, kind, pn, rays6(S, p, partOf)]); if (opt.has('pts')) PTS.push([lk, variant, kind, pn, si, +GP.pts[i * 3].toFixed(3), +GP.pts[i * 3 + 1].toFixed(3), +GP.pts[i * 3 + 2].toFixed(3), +(nr.d * 100).toFixed(2), nr.bone === 255 ? 'gear' : BONES[nr.bone] || ('spr' + nr.bone), si === 0 ? partOf(nr.t) : 'gear', +p[0].toFixed(3), +p[1].toFixed(3), +p[2].toFixed(3)]);
        }
        if (isIn) { inside++; depth = Math.max(depth, dIn); } else if (isHand) handC++;
      }
      // celah ujung popor → permukaan terdekat (negatif = di dalam)
      let gap = 1e9;
      { p[0] = bw[0]; p[1] = bw[1]; p[2] = bw[2];
        for (let si = 0; si < sols.length; si++) {
          const S = sols[si];
          const nr = nearest(S, G3[si], p, 0.3);
          const g = inside6(S, G2[si], p) ? -nr.d : nr.d;
          if (g < gap) gap = g;
        } }
      // celah muka bantalan popor: titik bantalan terdekat ke permukaan (negatif = di dalam) — "ujung popor" = muka bantalan
      let padGap = 1e9;
      for (let k = 0; k < GP.pad.length; k += 3) {
        const x = GP.pad[k], y = GP.pad[k + 1], z = GP.pad[k + 2];
        for (let c = 0; c < 3; c++) p[c] = e[c] * x + e[4 + c] * y + e[8 + c] * z + e[12 + c];
        for (let si = 0; si < sols.length; si++) {
          const S = sols[si], nr = nearest(S, G3[si], p, 0.3);
          if (nr.hand) continue;
          const g = inside6(S, G2[si], p) ? -nr.d : nr.d;
          if (g < padGap) padGap = g;
        }
      }
      // telapak → titik pegangan
      const D = GP.guard;
      vA.set(PALM[0], PALM[1], PALM[2]).applyMatrix4(R.b.handL.matrixWorld);
      const sl = R.m.slide || 0;
      vB.set(D[0], D[1], D[2] - sl).applyMatrix4(gunB.matrixWorld);
      const palmL = vA.distanceTo(vB);
      vB.set(D[0], D[1], D[2]).applyMatrix4(gunB.matrixWorld);
      const palmL0 = vA.distanceTo(vB);
      vA.set(-PALM[0], PALM[1], PALM[2]).applyMatrix4(R.b.handR.matrixWorld);
      vB.set(-0.026, 0.004, -0.01).applyMatrix4(gunB.matrixWorld);
      const palmR = vA.distanceTo(vB);
      // arah laras & kepala (yaw dunia) vs hadap akar
      const ry = ch.root.rotation.y;
      const wrapd = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / PI;
      const yaw = wrapd(Math.atan2(e[8], e[10]) - ry);
      const he = R.b.head.matrixWorld.elements, hyaw = wrapd(Math.atan2(he[8], he[10]) - ry);
      const r2 = (v, k = 100) => Math.round(v * k * 100) / 100;
      rows.push([lk, variant, kind, pn, r2(depth), inside / NP, r2(gap), r2(palmL), r2(palmR), Math.round(yaw * 100) / 100, Math.round(hyaw * 100) / 100, r2(palmL0), r2(sl), handC, r2(padGap)]);
      if (opt.has('mats') && MATK.has(kind)) {
        const buf = new Float64Array(18 * 16);
        BONES.forEach((bn, j) => buf.set(R.b[bn].matrixWorld.elements, j * 16));
        buf.set(gunB.matrixWorld.elements, 17 * 16);
        matBufs.push([lk + '|' + variant + '|' + kind + '|' + pn, buf]);
      }
      n++;
    }
  }
}
// ringkasan
const COL = ['look', 'var', 'kind', 'pose', 'depthMaxCm', 'insidePct', 'buttGapCm', 'palmLcm', 'palmRcm', 'yawDeg', 'headYawDeg', 'palmL0cm', 'slideCm', 'handContact', 'padGapCm'];
for (const r of rows) r[5] = Math.round(r[5] * 10000) / 100; // insidePct dalam %
const agg = (key) => {
  const M = {};
  for (const r of rows) {
    const k = key(r), a = (M[k] ||= { n: 0, depth: 0, inside: 0, gapMin: 1e9, gapMax: -1e9, palmL: 0, palmR: 0, yaw: 0, head: 0, slide: 0 });
    a.n++; a.depth = Math.max(a.depth, r[4]); a.inside = Math.max(a.inside, r[5]); a.gapMin = Math.min(a.gapMin, r[6]); a.gapMax = Math.max(a.gapMax, r[6]);
    a.padMin = Math.min(a.padMin, r[14]); a.padMax = Math.max(a.padMax, r[14]); a.palmL = Math.max(a.palmL, r[7]); a.palmR = Math.max(a.palmR, r[8]); a.yaw = Math.max(a.yaw, r[9]); a.head = Math.max(a.head, r[10]); a.slide = Math.max(a.slide, r[12]);
  }
  return M;
};
const worst = {};
for (const [i, nm] of [[4, 'depthMaxCm'], [5, 'insidePct'], [7, 'palmLcm'], [8, 'palmRcm'], [9, 'yawDeg'], [10, 'headYawDeg'], [12, 'slideCm']]) {
  let b = null; for (const r of rows) if (!b || r[i] > b[i]) b = r;
  if (b) worst[nm] = { v: b[i], at: b.slice(0, 4).join('/') };
}
{ let b = null, c = null; for (const r of rows) { if (!b || r[6] < b[6]) b = r; if (!c || r[6] > c[6]) c = r; } if (b) { worst.buttGapMinCm = { v: b[6], at: b.slice(0, 4).join('/') }; worst.buttGapMaxCm = { v: c[6], at: c.slice(0, 4).join('/') }; } }
{ let b = null, c = null; for (const r of rows) { if (!b || r[14] < b[14]) b = r; if (!c || r[14] > c[14]) c = r; } if (b) { worst.padGapMinCm = { v: b[14], at: b.slice(0, 4).join('/') }; worst.padGapMaxCm = { v: c[14], at: c.slice(0, 4).join('/') }; } }
const out = { n, ms: Math.round(performance.now() - T0), cols: COL, worst, byKind: agg((r) => r[2]), byPose: agg((r) => r[3]), byLook: agg((r) => r[0]) };
// baris & matriks TIDAK dikembalikan langsung (balasan CDP > ±5 MB memutus cdpd): disimpan di window.__TB, diambil per potong
// dengan tembus_ambil.mjs. opsi 'rows' tetap mengembalikan baris bila sedikit (≤ 400).
const keep = { cols: COL, rows, summary: out };
if (opt.has('mats')) {
  const all = new Float64Array(matBufs.length * 288);
  matBufs.forEach(([, b], i) => all.set(b, i * 288));
  const u8 = new Uint8Array(all.buffer);
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  keep.mats = { keys: matBufs.map((m) => m[0]), b64: btoa(s) };
}
window.__TB = JSON.stringify(keep);
out.stored = window.__TB.length;
if (opt.has('rows') && rows.length <= 400) out.rows = rows;
if (opt.has('pts')) out.pts = PTS.slice(0, 3000);
return out;
