// Ukur bots.draw (docs/rancangan/2026-12-03/anggaran-bots-draw.md §4.2–§4.6), waktu virtual lib.js (120 Hz), lokal saja.
//   cdp run ukur.js mulai <ronda|br> [warm] [meas] [x y fx fy]   → pasang pembungkus, mulai laga, tempatkan pemain
//   cdp run ukur.js maju [n=1200]                                → langkah n frame (dipanggil berulang sampai fase 'selesai')
//   cdp run ukur.js hasil                                        → drawRata/med/p95 + pencacah §4.3 (rata-rata per frame)
//   cdp run ukur.js beku [n=2000]                                → uji mikro beku §4.5 (draw berulang, keadaan tetap)
// Waktu: jam nyata P.real() (lib.js membekukan performance.now). Pencacah dihitung SETELAH draw (di luar jendela waktu).
const P = window.__P, G = window.__G;
const cmd = ARGS[0] || 'maju';
const real = P.real;
const B = G.bots;
const QUOTA10 = 8 + 6 * 10;

// pembungkus draw: sekali per muat (dipasang di menu → hitungan sendiri = drawN game)
if (!B.__bd) {
  const orig = B.draw;
  B.__orig = orig;
  B.__bd = { dn: 0 };
  B.draw = function (dt, now, cam, camera) {
    const U = window.__U;
    if (!U || U.phase !== 'meas') { orig.call(this, dt, now, cam, camera); B.__bd.dn++; return; }
    const pre = U.pre; for (let i = 0; i < B.bots.length; i++) pre[i] = B.bots[i].posed ? 1 : 0; // untuk bayangan rumus main
    const t0 = real();
    orig.call(this, dt, now, cam, camera);
    const t1 = real();
    B.__bd.dn++;
    U.count(t1 - t0, cam, camera);
  };
}
// keadaan kulit kerumunan (SkinStore terbesar di adegan) untuk sidik identitas
function crowdStore() {
  let st = null;
  G.scene.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && o.skeleton.data && o.skeleton.rows >= 50 && (!st || o.skeleton.rows > st.rows)) st = o.skeleton; });
  return st;
}
function band(de) { return de < 25 ? 0 : de < 60 ? 1 : de < 150 ? 2 : 3; }

if (cmd === 'mulai') {
  const mode = ARGS[1] || 'ronda';
  const warm = +(ARGS[2] || (mode === 'br' ? 7200 : 2400)), meas = +(ARGS[3] || 7200);
  const seed2 = +(localStorage.getItem('bd.seed') || 0);
  if (window.__seed && seed2) window.__seed(seed2 * 7919 + 17); // benih ulang tepat sebelum startMatch (lobi waktu nyata memakai acak)
  const st = crowdStore();
  const U = window.__U = {
    mode, warm, meas, f: 0, phase: 'pre', seed: seed2, k: 0, ph: 0x811c9dc5 | 0,
    t: new Float64Array(meas), live: new Int16Array(meas), hb: new Int32Array(Math.min(600, meas)), hpos: [],
    c: { drawn: 0, posed: 0, posedB: [0, 0, 0, 0], drawnB: [0, 0, 0, 0], off30: 0, posedOff30: 0, corpse: 0, posedCorpse: 0,
      zAlive: 0, zAliveB: [0, 0, 0, 0], zInF: 0, posedZ: 0, posedOther: 0, inF: 0, posedB1odd: 0, posedOffEvery: 0 },
    st, rowF: st ? st.data.length / st.rows : 0, pre: new Uint8Array(B.bots.length), mis: [0, 0],
  };
  // pencacah §4.3 (setelah draw; frustum crowd.begin frame ini masih berlaku)
  U.count = (ms, cam, camera) => {
    const k = U.k;
    if (k >= U.meas) return;
    U.t[k] = ms;
    const zK = camera && camera.isPerspectiveCamera ? Math.tan(camera.fov * Math.PI / 360) / 0.7 : 1;
    const c = U.c, crowd = B.crowd, dn = B.__bd.dn; // dn = drawN frame ini (sudah dinaikkan draw)
    let liveZ = 0, h = 0x811c9dc5 | 0, ph = U.ph;
    const u32 = k < U.hb.length && U.st ? new Uint32Array(U.st.data.buffer) : null;
    for (const b of B.bots) {
      if (b.drawn !== true) continue;
      const driving = b.state === 'drive', sc = b.look ? b.look.scale : 1;
      const rx = b.pos.x, rz = b.pos.z, ry = driving ? (b.sitY || 0) + 0.93 * (1 - sc) : b.pos.y;
      const dx = b.pos.x - cam.x, dy = b.pos.y - cam.y, dz = b.pos.z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), de = d * zK;
      const inF = d < 4 || crowd.inView(rx, ry, rz), posed = b.ai.poseT === 0, bd = band(de);
      const evM = de < 60 || (driving && de < 300) ? 1 : de < 150 ? 3 : 6, posM = !U.pre[b.i] || ((inF || d < 30) && b.deadT < 3 && (dn + b.i) % evM === 0);
      if (posed !== posM) U.mis[posed ? 1 : 0]++;
      c.drawn++; c.drawnB[bd]++; if (inF) c.inF++;
      if (!inF && d < 30) c.off30++;
      if (!b.alive) c.corpse++;
      if (b.z && b.alive) { liveZ++; c.zAliveB[bd]++; if (inF) c.zInF++; }
      if (posed) {
        c.posed++; c.posedB[bd]++; ph = Math.imul(ph ^ (b.i + 1), 16777619);
        if (!inF && d < 30) { c.posedOff30++; if ((dn + b.i) % 3 === 0) c.posedOffEvery++; } // C: yang tetap dipose (tiap 3)
        if (!b.alive) c.posedCorpse++;
        if (b.z) c.posedZ++; else c.posedOther++;
        if (bd === 1 && !driving && (dn + b.i) % 2 !== 0) c.posedB1odd++; // B: yang dilewati pita tiap 2
      }
      if (u32) { const o = b.i * U.rowF; for (let j = 0; j < 272; j++) h = Math.imul(h ^ u32[o + j], 16777619); }
    }
    if (u32) U.hb[k] = h;
    U.ph = Math.imul(ph ^ 0x5bd1e995, 16777619) | 0; // sidik himpunan bot yang dipose, berantai sepanjang ukur
    c.zAlive += liveZ;
    U.live[k] = G.M && G.M.st && G.M.st.live != null ? G.M.st.live : liveZ;
    U.k++;
  };
  // per frame setelah semua callback rAF (lib.js P.user)
  const me = G.me, W = G.player;
  let place = null, yaw = 0;
  const posHash = () => { let h = 0; for (const a of G.agents) { h = (Math.imul(h, 31) + Math.round(a.pos.x * 1e4)) | 0; h = (Math.imul(h, 31) + Math.round(a.pos.z * 1e4)) | 0; h = (Math.imul(h, 31) + (a.alive ? 1 : 0) + Math.round(a.hp || 0)) | 0; } return h; };
  U.posHash = posHash;
  P.user = () => {
    const S = G.M && G.M.st;
    // regu kebal (HP 100 tiap 6 frame) + pemain dilindungi
    if ((P.frames % 6) === 0) {
      const sq = G.mySquad ? G.mySquad.members : [me];
      for (const h of sq) if (h.alive && !h.down) h.hp = 100;
      me.protUntil = 1e9;
      if (place) { me.pos.set(place[0], me.pos.y, -place[1]); me.vel.set(0, 0); }
    }
    if (place) { W.st.yaw = yaw; W.st.pitch = -0.05; W.st.firing = false; }
    if (mode === 'ronda' && S) {
      if (S.state === 'siap' && S.wave < 9) S.wave = 9; // gelombang berikutnya = 10 → liveCap 48
      if (S.state === 'gel' && S.spawned > QUOTA10 - 12) S.spawned = QUOTA10 - 12; // gelombang 10 tidak habis selama ukur
    }
    if (U.phase === 'warm' || U.phase === 'meas') {
      U.f++;
      if (U.f % 120 === 0) U.hpos.push(posHash());
      // BR padat (pengganti "±60 bot dalam 120 m" §4.6): 5 dtk sebelum ukur lalu tiap 15 dtk, bot darat yang > 120 m
      // dipindah ke titik bebas acak berbenih 8–120 m dari pemain sampai 60 bot hidup di dalam 120 m (jarak seragam →
      // semua pita jarak terisi), jalur nav direset
      if (mode === 'br' && place && U.f >= U.warm - 600 && (U.f - (U.warm - 600)) % 1800 === 0) {
        const inR = (b) => Math.hypot(b.pos.x - place[0], -b.pos.z - place[1]) < 120;
        let k = B.bots.filter((b) => b.alive && b.state === 'ground' && inR(b)).length, mv = 0;
        for (const b of B.bots) {
          if (k >= 60) break;
          if (!b.alive || b.state !== 'ground' || b.down || inR(b)) continue;
          for (let tr = 0; tr < 40; tr++) {
            const r = 8 + Math.random() * 112, t = Math.random() * Math.PI * 2, x = place[0] + Math.cos(t) * r, y = place[1] + Math.sin(t) * r;
            if (G.col.inBuilding(x, y) >= 0 || G.col.blocked(x, y, 0.45)) continue;
            b.pos.set(x, 0, -y); b.vel.set(0, 0);
            const a = b.ai; a.nav = null; a.route = null; a.goal = null; a.target = null; a.losOk = false; a.cover = null; a.tac = null; a.stuckT = 0; a.anW = 0;
            k++; mv++; break;
          }
        }
        (U.moved ||= []).push([k, mv]);
      }
      if (U.phase === 'warm' && U.f >= U.warm) { U.phase = 'meas'; P.rec = []; }
      else if (U.phase === 'meas' && U.k >= U.meas) { U.phase = 'selesai'; U.rec = P.rec; P.rec = null; }
    }
  };
  if (G.phase === 'menu') { G.startMatch(); await P.step(3); }
  const pos = ARGS.length >= 8 ? ARGS.slice(4, 8).map(Number) : mode === 'br' ? [-588, 238, -588, 268] : [-166.7, 815.6, -166.7, 840];
  if (mode === 'ronda') {
    await P.until(() => G.M.st.state !== 'siap', 1200);
  } else {
    await P.step(30);
  }
  const f = G.col.findFree(pos[0], pos[1], 6, 0.5) || [pos[0], pos[1]];
  place = f; yaw = P.yawTo(f[0], f[1], pos[2], pos[3]);
  P.at(f[0], f[1], yaw);
  if (G.plane) G.plane.visible = false;
  G.refreshShadows(me.pos);
  U.phase = mode === 'ronda' ? 'pre' : 'warm';
  if (mode === 'ronda') { await P.until(() => G.M.st.state === 'gel', 1800); U.phase = 'warm'; }
  return { mode, phase: U.phase, state: G.M && G.M.st && G.M.st.state, wave: G.M && G.M.st && G.M.st.wave, at: f.map((v) => +v.toFixed(2)), yaw: +yaw.toFixed(3), cam: G.camera.position.toArray().map((v) => +v.toFixed(2)),
    step: G.gov.step, tier: G.post && G.post.tier.id, dpr: G.renderer.getPixelRatio(), size: [innerWidth, innerHeight], coi: crossOriginIsolated, seed: U.seed, seedOn: !!window.__seedOn, store: U.st ? [U.st.rows, U.rowF] : null, dn: B.__bd.dn };
}

if (cmd === 'maju') {
  const U = window.__U, n = +(ARGS[1] || 1200);
  const r0 = real();
  let i = 0;
  while (i < n && U.phase !== 'selesai') { await P.step(1); i++; }
  const S = G.M && G.M.st;
  return { phase: U.phase, f: U.f, k: U.k, i, s: +((real() - r0) / 1000).toFixed(1), live: S && S.live, state: S && S.state, wave: S && S.wave, killed: S && S.killed, ground: G.agents.filter((a) => a.alive && a.state === 'ground').length, errs: P.errs().logs + P.errs().rafErr, step: G.gov.step };
}

if (cmd === 'hasil') {
  const U = window.__U, n = U.k, t = Array.from(U.t.subarray(0, n)), s = t.slice().sort((a, b) => a - b);
  const mean = t.reduce((a, b) => a + b, 0) / n, q = (p) => s[Math.min(n - 1, Math.floor(n * p))];
  const per = (v) => +(v / n).toFixed(2), perA = (a) => a.map(per);
  const c = U.c;
  // resolusi jam terkecil yang teramati (selisih positif terkecil antar-nilai)
  let res = Infinity; for (let i = 1; i < s.length; i++) { const d = s[i] - s[i - 1]; if (d > 1e-9 && d < res) res = d; }
  let live44 = 0; for (let i = 0; i < n; i++) if (U.live[i] >= 44) live44++;
  const liveMean = U.live.subarray(0, n).reduce((a, b) => a + b, 0) / n;
  const out = {
    mode: U.mode, seed: U.seed, frames: n, drawRata: +mean.toFixed(4), drawMed: +q(0.5).toFixed(4), drawP95: +q(0.95).toFixed(4), drawMax: +s[n - 1].toFixed(3),
    resMs: +res.toFixed(5), live: +liveMean.toFixed(1), live44: +(live44 / n).toFixed(3),
    perFrame: { drawn: per(c.drawn), posed: per(c.posed), posedB: perA(c.posedB), drawnB: perA(c.drawnB), inF: per(c.inF), off30: per(c.off30), posedOff30: per(c.posedOff30), corpse: per(c.corpse), posedCorpse: per(c.posedCorpse),
      zAlive: per(c.zAlive), zAliveB: perA(c.zAliveB), zInF: per(c.zInF), posedZ: per(c.posedZ), posedOther: per(c.posedOther), skipB: per(c.posedB1odd), keepC: per(c.posedOffEvery) },
    usPerPosed: +(mean * 1000 / (c.posed / n)).toFixed(2), posedSum: c.posed, posedHash: U.ph, hposLast: U.hpos[U.hpos.length - 1],
    bedaMain: { lewat: U.mis[0], tambah: U.mis[1] }, // keputusan pose ≠ rumus main: lewat = main memose, cabang tidak
    blokDraw: Array.from({ length: Math.floor(n / 600) }, (_, i) => +(t.slice(i * 600, i * 600 + 600).reduce((a, b) => a + b, 0) / 600).toFixed(3)),
    blokFrame: U.rec ? Array.from({ length: Math.floor(U.rec.length / 600) }, (_, i) => +(U.rec.slice(i * 600, i * 600 + 600).reduce((a, b) => a + b, 0) / 600).toFixed(2)) : null,
    hb: Array.from(U.hb.subarray(0, Math.min(n, U.hb.length))), hpos: U.hpos, step: G.gov.step, tier: G.post && G.post.tier.id, dpr: G.renderer.getPixelRatio(), size: [innerWidth, innerHeight],
    errs: P.errs(), now: +G.now.toFixed(2), state: G.M && G.M.st && G.M.st.state, killed: G.M && G.M.st && G.M.st.killed, moved: U.moved,
  };
  return out;
}

if (cmd === 'beku') {
  const U = window.__U, N = +(ARGS[1] || 2000), cam = G.camera, dt = 1 / 120, now = G.now, orig = B.__orig;
  const dead = B.bots.filter((b) => b.drawn === true && !b.alive).map((b) => [b, b.deadT || 0]);
  const rst = () => { for (const [b, v] of dead) b.deadT = v; };
  // pola jatah pose (periode 6): 12 panggilan tanpa waktu, hitung yang dipose
  let posed = 0;
  for (let i = 0; i < 12; i++) { rst(); orig.call(B, dt, now, cam.position, cam); for (const b of B.bots) if (b.drawn === true && b.ai.poseT === 0) posed++; }
  let tot = 0, calls = 0;
  const blocks = [];
  while (calls < N) {
    rst();
    const m = Math.min(120, N - calls), t0 = real();
    for (let i = 0; i < m; i++) orig.call(B, dt, now, cam.position, cam);
    const d = real() - t0; tot += d; calls += m; blocks.push(+(d / m).toFixed(4));
  }
  rst();
  const sb = blocks.slice().sort((a, b) => a - b);
  return { calls, msPerCall: +(tot / calls).toFixed(4), medBlock: sb[sb.length >> 1], posedPerCall: +(posed / 12).toFixed(2), usPerPosed: +((tot / calls) * 1000 / (posed / 12)).toFixed(2), corpses: dead.length,
    drawn: B.bots.filter((b) => b.drawn === true).length, live: G.M && G.M.st && G.M.st.live };
}
return { err: 'perintah tidak dikenal ' + cmd };
