// Reproduksi hotfix pintu (alat uji lokal; `cdp run pintu_repro.js` setelah setup.js, fase menu cukup).
// Uji collider murni dengan col.step berulang pada contoh pintu: T1 daun terbuka, T2 kusen, T3 sisi engsel, T4 celah,
// T5 tertutup, T6 los melintang daun. Jalan di main (daun tanpa collider) dan di branch (col.doorTick memadatkan daun).
// Keluaran: ringkasan per kategori contoh + per pintu.
const G = window.__G, col = G.col, homes = G.homes;
const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t <= 1 && u >= 0 && u <= 1; };
const rampH = (S, x, y) => Math.min(1, Math.max(0, ((x - S.ax) * S.ux + (y - S.ay) * S.uy) / S.len)) * S.h1;
const blocks = (P, x, y, ay) => { if (P.b === -1) return ay < 0.5; if (P.z0 > ay + 1.9 || P.h < ay + (P.floor !== undefined ? 0.45 : 0.35)) return false; if (P.stair && ay >= rampH(P.stair, x, y) - 0.45) return false; return true; };
// ruas melintasi poligon padat (bukan daun) yang kedua ujungnya di luar → jenis
function wallCross(x0, y0, x1, y1, ay) {
  let hit = null;
  col.near((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 0.5, (c) => {
    if (hit) return;
    for (const pi of c.p) {
      const P = col.polys[pi];
      if (P.leaf || P.b === -1 || !(P.h > -1e9) || Math.max(x0, x1) < P.x0 || Math.min(x0, x1) > P.x1 || Math.max(y0, y1) < P.y0 || Math.min(y0, y1) > P.y1) continue;
      if (!blocks(P, x0, y0, ay) || !blocks(P, x1, y1, ay) || pipF(x0, y0, P.pts) || pipF(x1, y1, P.pts)) continue;
      const a = P.pts, n = a.length >> 1;
      for (let i = 0, j = n - 1; i < n; j = i++) if (segX(x0, y0, x1, y1, a[2 * j], a[2 * j + 1], a[2 * i], a[2 * i + 1])) { hit = P.door ? 'pintu' : 'dinding'; return; }
    }
  });
  return hit;
}
const W = (D, u, v) => [D.x + D.ux * u + D.nx * v, D.y + D.uy * u + D.ny * v];
const UV = (D, x, y) => [(x - D.x) * D.ux + (y - D.y) * D.uy, (x - D.x) * D.nx + (y - D.y) * D.ny];
// geometri daun l (visual, interiors.js leafPose) pada sudut buka penuh: engsel (u,v), arah d, normal p (sisi kusen)
function leafGeo(D, l) {
  const hw = D.w / 2, hu = l === 0 ? -hw : hw, du = l === 0 ? 1 : -1, a = D.maxA, lw = D.w / D.leaves;
  return { hu, hv: D.T / 2, d: [du * Math.cos(a), D.dir * Math.sin(a)], p: [-du * Math.sin(a), D.dir * Math.cos(a)], lw };
}
// jalankan agen dari A ke B (koordinat dunia) dengan langkah L, r; catat: melintasi garis tengah daun, melintasi dinding, posisi akhir
function walk(D, A, B, L, r, leafSeg) {
  let x = A[0], y = A[1];
  const ay = D.z, len = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / len, dy = (B[1] - A[1]) / len;
  let leafX = false, wall = null;
  const n = Math.ceil((len + 0.6) / L);
  for (let k = 0; k < n; k++) {
    const rem = Math.hypot(B[0] - x, B[1] - y), s = Math.min(L, rem);
    if (s < 1e-4) break;
    const p = col.step(x, y, x + dx * s, y + dy * s, r, false, ay);
    if (leafSeg && segX(x, y, p.x, p.y, leafSeg[0], leafSeg[1], leafSeg[2], leafSeg[3])) leafX = true;
    const w = wallCross(x, y, p.x, p.y, ay); if (w && !wall) wall = w;
    x = p.x; y = p.y;
  }
  return { leafX, wall, end: [x, y] };
}
const opener = (D, side) => { const [x, y] = W(D, 0, side > 0 ? D.T + 1.0 : -1.0); return { pos: { x, y: D.z, z: -y } }; };
function openDir(D, dir) { // buka dengan arah dir (+1 ke dalam / −1 ke luar) bila diizinkan; padatkan daun (branch)
  if (D.open) col.setDoor(D, false, [], 0);
  col.setDoor(D, true, [], 0, opener(D, dir > 0 ? -1 : 1)); // pembuka di sisi berlawanan dengan arah ayun
  if (col.doorTick) col.doorTick([], 99);
  return D.dir;
}
const LS = [0.05, 0.15, 0.35], RS = [0.32, 0.35];
function testDoor(D) {
  const res = { id: D.id, b: D.b, bath: !!D.bath, z: +D.z.toFixed(2), w: +D.w.toFixed(2), leaves: D.leaves, swing: D.swing, maxA: +D.maxA.toFixed(2), arah: {} };
  const dirs = [];
  if (D.swing & 1) dirs.push(1);
  if (D.swing & 2) dirs.push(-1);
  for (const want of dirs) {
    const got = openDir(D, want);
    const R = { dir: got, maxA: +D.maxA.toFixed(2), T1: [0, 0], T2: [0, 0], T3: [0, 0], T4: [0, 0], T5: [0, 0], T6: [0, 0], T2b: 0, lewati: 0 };
    const hw = D.w / 2, T = D.T, inn = got > 0 ? 1 : -1; // sisi tempat daun berada: v > T (dalam) atau v < 0
    for (let l = 0; l < D.leaves; l++) {
      const g = leafGeo(D, l), r0 = (T / 2) / Math.max(0.2, Math.sin(D.maxA));
      const P = (s, o = 0) => W(D, g.hu + g.d[0] * s + g.p[0] * o, g.hv + g.d[1] * s + g.p[1] * o);
      const s0 = P(r0), s1 = P(g.lw), seg = [s0[0], s0[1], s1[0], s1[1]];
      for (const s of [0.3, g.lw / 2, g.lw - 0.15]) for (const side of [1, -1]) for (const L of LS) for (const r of RS) {
        const A = P(s, side * 1.0), B = P(s, -side * 1.0);
        if (col.blocked(A[0], A[1], r, D.z)) { R.lewati++; continue; }
        const w = walk(D, A, B, L, r, seg);
        R.T1[1]++; if (w.leafX) R.T1[0]++; // T1: tembus (main diharapkan 100 %)
      }
      // T6: los melintang daun di tengah, tinggi 1,2
      for (const side of [1, -1]) { const A = P(g.lw / 2, side * 0.8), B = P(g.lw / 2, -side * 0.8); R.T6[1]++; if (col.los(A[0], A[1], D.z + 1.2, B[0], B[1], D.z + 1.2)) R.T6[0]++; }
      // T3: dari balik daun (sisi kusen) menyusur dinding ke arah celah
      for (const L of LS) for (const r of RS) {
        const vv = inn > 0 ? T + 0.45 : -0.45, A = W(D, l === 0 ? -hw - 1.3 : hw + 1.3, vv), B = W(D, 0, vv);
        if (col.blocked(A[0], A[1], r, D.z)) { R.lewati++; continue; }
        const w = walk(D, A, B, L, r, null); R.T3[1]++; if (w.wall) R.T3[0]++;
      }
    }
    for (const L of LS) for (const r of RS) {
      // T2: dari luar ke dinding di u = ±(hw + 0,3), dan serong 60° lewat sudut kusen
      for (const su of [-1, 1]) {
        const A = W(D, su * (hw + 0.3), -1.2), B = W(D, su * (hw + 0.3), T + 1.2);
        if (!col.blocked(A[0], A[1], r, D.z)) { const w = walk(D, A, B, L, r, null); const [, ve] = UV(D, ...w.end); R.T2[1]++; if (w.wall) R.T2[0]++; if (ve > T + 0.05) R.T2b++; }
        const C = W(D, su * hw, T / 2), ang = Math.PI / 3, dU = -su * Math.cos(ang), dV = Math.sin(ang); // menuju sudut kusen dari luar-samping, menyerong ke dalam
        const A2 = W(D, su * hw - dU * 1.4, T / 2 - dV * 1.4), B2 = W(D, su * hw + dU * 1.4, T / 2 + dV * 1.4);
        if (!col.blocked(A2[0], A2[1], r, D.z)) { const w = walk(D, A2, B2, L, r, null); R.T2[1]++; if (w.wall) R.T2[0]++; }
      }
      // T4: celah lolos u = 0 dari v −1,2 ke T + 1,2 (dua arah)
      for (const sd of [1, -1]) {
        const A = W(D, 0, sd > 0 ? -1.2 : T + 1.2), B = W(D, 0, sd > 0 ? T + 1.2 : -1.2);
        if (col.blocked(A[0], A[1], r, D.z)) { R.lewati++; continue; }
        const w = walk(D, A, B, L, r, null), [, ve] = UV(D, ...w.end); R.T4[1]++;
        if (sd > 0 ? ve > T + 0.5 : ve < -0.5) R.T4[0]++;
      }
    }
    // T5: tertutup, T4 dari dua sisi → harus tertahan
    col.setDoor(D, false, [], 0);
    for (const L of LS) for (const r of RS) for (const sd of [1, -1]) {
      const A = W(D, 0, sd > 0 ? -1.2 : T + 1.2), B = W(D, 0, sd > 0 ? T + 1.2 : -1.2);
      if (col.blocked(A[0], A[1], r, D.z)) continue;
      const w = walk(D, A, B, L, r, null), [, ve] = UV(D, ...w.end); R.T5[1]++;
      if (sd > 0 ? ve > T / 2 : ve < T / 2) R.T5[0]++;
    }
    res.arah[got] = R;
  }
  // kembalikan ke keadaan awal
  col.setDoor(D, !!D.open0, [], 0); if (col.doorTick) col.doorTick([], 99);
  return res;
}
const doors = col.doors, pick = { dua: [], satu: [], sudut: [], kmDasar: [], kmAtas: [], r463: [] };
for (const D of doors) {
  if (D.b === 463 && !D.bath) pick.r463.push(D);
  if (D.bath) { (D.z > 1 ? pick.kmAtas : pick.kmDasar).push(D); continue; }
  if (D.maxA < 1.57) pick.sudut.push(D);
  else if (D.leaves === 2 && D.swing & 1) pick.dua.push(D);
  else if (D.w < 1.3) pick.satu.push(D);
}
const N = +(ARGS[0] || 4), out = { jumlah: { pintu: doors.length, sudutKurang: pick.sudut.length, r463: pick.r463.length, poligon: col.polys.length }, kategori: {}, contoh: [] };
const spread = (L, n) => L.length <= n ? L : Array.from({ length: n }, (_, k) => L[Math.floor((k + 0.5) * L.length / n)]);
for (const [k, L] of Object.entries(pick)) {
  const S = { pintu: 0, T1: [0, 0], T2: [0, 0], T3: [0, 0], T4: [0, 0], T5: [0, 0], T6: [0, 0] };
  for (const D of k === 'r463' ? L : spread(L, N)) {
    const r = testDoor(D); S.pintu++; out.contoh.push(r);
    for (const R of Object.values(r.arah)) for (const t of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']) { S[t][0] += R[t][0]; S[t][1] += R[t][1]; }
  }
  out.kategori[k] = S;
}
// A4: pintu kaca lobi menara (perabot glassdoor): T1 di tengah tiap kaca, T4 di tengah bukaan di antaranya
{
  const g = { kaca: 0, kacaTembus: 0, celah: 0, celahLolos: 0 };
  for (const H of homes.values()) {
    if (H.kind !== 'tower') continue;
    const gl = (H.furn || []).filter((f) => f.kind === 'glassdoor');
    for (const f of gl) {
      const c = Math.cos(f.rot), s = Math.sin(f.rot), nx = -s, ny = c; // normal kaca
      for (const sd of [1, -1]) { const A = [f.x + nx * sd * 1.0, f.y + ny * sd * 1.0], B = [f.x - nx * sd * 1.0, f.y - ny * sd * 1.0]; if (col.blocked(A[0], A[1], 0.35, 0)) continue; const Dm = { z: 0 }; const w = walk(Dm, A, B, 0.15, 0.35, [f.x - c * 0.47, f.y - s * 0.47, f.x + c * 0.47, f.y + s * 0.47]); g.kaca++; if (w.leafX) g.kacaTembus++; }
    }
    for (let i = 0; i + 1 < gl.length; i += 2) {
      const a = gl[i], b = gl[i + 1], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, gap = Math.hypot(a.x - b.x, a.y - b.y) - 0.95;
      if (gap < 2) continue;
      const nx = -Math.sin(a.rot), ny = Math.cos(a.rot);
      for (const sd of [1, -1]) { const A = [mx + nx * sd * 1.5, my + ny * sd * 1.5], B = [mx - nx * sd * 1.5, my - ny * sd * 1.5]; if (col.blocked(A[0], A[1], 0.35, 0)) continue; const w = walk({ z: 0 }, A, B, 0.15, 0.35, null); g.celah++; if (Math.hypot(w.end[0] - B[0], w.end[1] - B[1]) < 0.3) g.celahLolos++; }
    }
  }
  out.kaca = g;
}
out.contoh = out.contoh.map((r) => JSON.stringify(r));
return out;
