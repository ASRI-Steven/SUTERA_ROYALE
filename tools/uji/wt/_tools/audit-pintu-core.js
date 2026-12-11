// Inti audit pintu (alat uji lokal, hotfix pintu 26 Nov). Dipakai audit-pintu.mjs (Node) dan pintu_audit_web.sh (browser,
// lewat cdp run). Tanpa export: dibungkus pemanggil. auditDoors(col, homes) → ringkasan + hasil per pintu (untuk dibanding main).
function auditDoors(col, homes, opt = {}) {
  const pipF = (x, y, a) => { let k = false; for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) { const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
  const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-12) return false; const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den; return t > 0 && t <= 1 && u >= 0 && u <= 1; };
  const rampH = (S, x, y) => Math.min(1, Math.max(0, ((x - S.ax) * S.ux + (y - S.ay) * S.uy) / S.len)) * S.h1;
  const blocks = (P, x, y, ay) => { if (P.b === -1) return ay < 0.5; if (P.z0 > ay + 1.9 || P.h < ay + (P.floor !== undefined ? 0.45 : 0.35)) return false; if (P.stair && ay >= rampH(P.stair, x, y) - 0.45) return false; return true; };
  const W = (D, u, v) => [D.x + D.ux * u + D.nx * v, D.y + D.uy * u + D.ny * v];
  const V = (D, x, y) => (x - D.x) * D.nx + (y - D.y) * D.ny;
  const leafSeg = (D, l) => { // garis tengah daun visual (leafPose) pada sudut penuh, dari muka dinding sampai ujung
    const hw = D.w / 2, hu = l === 0 ? -hw : hw, du = l === 0 ? 1 : -1, a = D.maxA, lw = D.w / D.leaves, c = Math.cos(a), s = Math.sin(a), r0 = (D.T / 2) / s;
    const P = (k, o) => W(D, hu + du * c * k - du * s * o, D.T / 2 + D.dir * s * k + D.dir * c * o);
    return { P, lw, r0 };
  };
  function walk(z, A, B, L, r, seg) {
    let x = A[0], y = A[1], hit = false;
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / len, dy = (B[1] - A[1]) / len, n = Math.ceil(len / L) + 2;
    for (let k = 0; k < n; k++) {
      const rem = Math.hypot(B[0] - x, B[1] - y), s = Math.min(L, rem);
      if (s < 1e-4) break;
      const p = col.step(x, y, x + dx * s, y + dy * s, r, false, z);
      if (seg && segX(x, y, p.x, p.y, seg[0], seg[1], seg[2], seg[3])) hit = true;
      x = p.x; y = p.y;
    }
    return { hit, x, y };
  }
  const opener = (D, dir) => { const [x, y] = W(D, 0, dir > 0 ? -1.0 : D.T + 1.0); return { pos: { x, y: D.z, z: -y } }; };
  const tick = () => { if (col.doorTick) col.doorTick([], 1e6); };
  const open = (D, dir) => { if (D.open) col.setDoor(D, false, [], 0); col.setDoor(D, true, [], 0, dir ? opener(D, dir) : null); };
  const byB = new Map();
  for (const D of col.doors) (byB.get(D.b) || byB.set(D.b, []).get(D.b)).push(D);
  const R = { pintu: col.doors.length, arahDiuji: 0, T1: { uji: 0, tembus: 0, lewati: 0, contoh: [] }, T4: { uji: 0, lolos: 0 }, T5: { uji: 0, tembus: 0, contoh: [] }, sekat: { uji: 0, lolos: 0 }, menimpa: { daun: 0, contoh: [] }, ghost: [], fit: { arahDicoret: 0, sudutDikurangi: 0, engselDibalik: 0 } };
  const per = {}; // id → { c: celah lolos (semua arah), s: [sekat lolos] }
  const t0 = Date.now();
  for (const [b, list] of byB) {
    for (const D of list) {
      const dirs = [];
      // buka sekali dulu supaya fitDoor (branch) menetapkan arah/sudut/engsel
      open(D, 0); tick();
      if (D.swing & 1) dirs.push(1);
      if (D.swing & 2) dirs.push(-1);
      let celah = true;
      for (const want of dirs) {
        R.arahDiuji++;
        // keadaan terburuk: semua pintu lain di rumah ini terbuka (arah bawaan), D terbuka ke arah want
        for (const o of list) if (o !== D) { open(o, 0); }
        open(D, want); tick();
        const z = D.z;
        if (!D.ghost) for (let l = 0; l < D.leaves; l++) {
          const g = leafSeg(D, l), a = g.P(g.r0, 0), e = g.P(g.lw, 0), seg = [a[0], a[1], e[0], e[1]];
          // daun menimpa benda padat: titik tiap 0,15 m di garis tengah persegi (o = 0,035) di dalam poligon padat lain
          let over = false;
          for (let k = g.r0 + 0.05; k <= g.lw - 0.02 && !over; k += 0.15) {
            const [x, y] = g.P(k, 0.035);
            col.near(x, y, 0.1, (c) => { if (over) return; for (const pi of c.p) { const P = col.polys[pi]; if (P.leaf === D || P.door === D || P.b === -1 || !(P.h > -1e9) || !blocks(P, x, y, z) || x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) continue; if (pipF(x, y, P.pts)) { over = true; return; } } });
          }
          if (over) { R.menimpa.daun++; if (R.menimpa.contoh.length < 12) R.menimpa.contoh.push(`D${D.id} #${D.b}${D.bath ? ' km' : ''} dir${D.dir}`); }
          for (const s of [0.3, g.lw / 2, g.lw - 0.15]) for (const side of [1, -1]) for (const L of [0.15, 0.35]) {
            const A = g.P(s, side * 1.0), B = g.P(s, -side * 1.0);
            if (col.blocked(A[0], A[1], 0.35, z)) { R.T1.lewati++; continue; }
            R.T1.uji++;
            if (walk(z, A, B, L, 0.35, seg).hit) { R.T1.tembus++; if (R.T1.contoh.length < 12) R.T1.contoh.push(`D${D.id} #${D.b} l${l} dir${D.dir} s${s.toFixed(2)} L${L}`); }
          }
        }
        // T4 celah lolos r 0,35 dua arah
        for (const sd of [1, -1]) {
          const A = W(D, 0, sd > 0 ? -1.2 : D.T + 1.2), B = W(D, 0, sd > 0 ? D.T + 1.2 : -1.2);
          R.T4.uji++;
          const w = walk(z, A, B, 0.15, 0.35, null), v = V(D, w.x, w.y);
          if (sd > 0 ? v > D.T + 0.5 : v < -0.5) R.T4.lolos++; else celah = false;
        }
        for (const o of list) if (o !== D) col.setDoor(o, !!o.open0, [], 0);
      }
      // T5 tertutup
      col.setDoor(D, false, [], 0);
      for (const sd of [1, -1]) {
        const A = W(D, 0, sd > 0 ? -1.2 : D.T + 1.2), B = W(D, 0, sd > 0 ? D.T + 1.2 : -1.2);
        if (col.blocked(A[0], A[1], 0.35, D.z)) continue;
        R.T5.uji++;
        const w = walk(D.z, A, B, 0.15, 0.35, null), v = V(D, w.x, w.y);
        if (sd > 0 ? v > D.T / 2 : v < D.T / 2) { R.T5.tembus++; if (R.T5.contoh.length < 8) R.T5.contoh.push(`D${D.id} #${D.b}`); }
      }
      col.setDoor(D, !!D.open0, [], 0); tick();
      per[D.id] = { c: celah ? 1 : 0 };
      if (D.ghost) R.ghost.push(`D${D.id} #${D.b}${D.bath ? ' km' : ''}`);
      if (D.fit > 1) { if (D.fit & 2) R.fit.arahDicoret++; if (D.fit & 4) R.fit.sudutDikurangi++; if (D.fit & 8) R.fit.engselDibalik++; }
    }
    // celah sekat tanpa daun (ambang sekat, bukan kamar mandi) dengan semua pintu rumah ini terbuka
    const H = homes.get(b);
    if (H) {
      for (const o of list) open(o, 0);
      tick();
      const sk = [];
      const parts = [[H.parts, 0], ...(H.up ? [[H.up.parts || H.parts, H.up.floor]] : [])];
      for (const [L, z] of parts) for (const p of L) {
        if (!(p.g1 > p.g0) || p.bd) continue;
        const ux = (p.b[0] - p.a[0]) / p.len, uy = (p.b[1] - p.a[1]) / p.len, nx = -uy, ny = ux, sm = (p.g0 + p.g1) / 2, mx = p.a[0] + ux * sm, my = p.a[1] + uy * sm;
        let ok = 1;
        for (const sd of [1, -1]) {
          const A = [mx - nx * sd * 1.0, my - ny * sd * 1.0], B = [mx + nx * sd * 1.0, my + ny * sd * 1.0];
          if (col.blocked(A[0], A[1], 0.35, z)) { ok = 2; continue; }
          R.sekat.uji++;
          const w = walk(z, A, B, 0.15, 0.35, null);
          if (Math.hypot(w.x - B[0], w.y - B[1]) < 0.25) R.sekat.lolos++; else ok = 0;
        }
        sk.push(ok);
      }
      for (const o of list) col.setDoor(o, !!o.open0, [], 0);
      tick();
      if (sk.length) per['s' + b] = sk;
    }
  }
  R.ms = Date.now() - t0;
  R.ghostN = R.ghost.length;
  R.T1.contoh = R.T1.contoh.join(' | '); R.T5.contoh = R.T5.contoh.join(' | '); R.menimpa.contoh = R.menimpa.contoh.join(' | ');
  const r463 = (byB.get(463) || []).map((D) => ({ id: D.id, bath: !!D.bath, swing: D.swing, maxA: +D.maxA.toFixed(2), leaves: D.leaves, fit: D.fit || 0, ghost: !!D.ghost }));
  R.r463 = r463;
  return { R, per };
}
