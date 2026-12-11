// Sutradara efek skin berbentuk (Skin v2): menerjemahkan kejadian game (tembak, isi ulang, cabut, periksa, kill, finisher)
// menjadi kartu berbentuk (game/shapefx.js + atlas game/fxshapes.js) menurut tema skin senjata yang dipakai pemain
// (GUN_SKINS[i].th.fx.id). Skin tanpa `fx` & bot: tidak ada apa-apa. Dua lapisan: `V` di adegan senjata orang pertama
// (menempel senjata), `W` di dunia (kartu yang lepas, dampak, finisher, etalase lobi).
// Setelan pemain "Efek skin" (localStorage royale.skinfx): penuh | ringkas | mati.
// main.js: createSkinFx({ scene, camera }) → lihat objek yang dikembalikan make(). Gagal dibuat → objek tanpa-kerja.
// Tema (THEMES): merak (M1) + garuda, magma, plasma, es, neon, songket, keris, petir, holo, mutiara (M2). Tiap tema:
// cells (sel atlas yang dipakai; dibangun saat tema dipasang/diperagakan), fire, fireWorld, impact, cue, equip, inspect,
// killGun, finisher, knock (+ cas = selongsong pengganti, brass = warna selongsong).
import * as THREE from 'three';
import { createFxAtlas } from './fxshapes.js';
import { createShapeLayer, PRESET as P, PRESETS } from './shapefx.js';

const D2R = Math.PI / 180, TAU = Math.PI * 2, VM_TAN = Math.tan(27 * D2R); // kamera senjata orang pertama: FOV 54°
export const SKINFX_LEVELS = ['mati', 'ringkas', 'penuh'];
const BILL = new Set(Object.keys(PRESETS).filter((n) => PRESETS[n][0] === 3).map((n) => P[n])); // preset billboard: kecepatan = gerak, bukan sumbu
const DARTS = new Set(Object.keys(PRESETS).filter((n) => PRESETS[n][0] === 1).map((n) => P[n])); // preset lesat
const NOOP_NAMES = ['attachVm', 'setThemes', 'setLight', 'setShade', 'setLevel', 'fire', 'cue', 'event', 'impact', 'kill', 'knock', 'show', 'demo', 'update', 'compile', 'warm'];

export function createSkinFx(o) {
  try { return make(o); }
  catch (e) {
    console.warn('Efek skin berbentuk dimatikan:', e.message);
    const n = { level: 2, stats: () => ({ vm: { alive: 0, peak: 0, emitted: 0 }, world: { alive: 0, peak: 0, emitted: 0 } }), hook: () => false, has: () => false, features: () => [], brass: () => null, themeName: () => null };
    for (const k of NOOP_NAMES) n[k] = () => {};
    return n;
  }
}

function make({ scene, camera }) {
  const atlas = createFxAtlas();
  const W = createShapeLayer({ max: 384, atlas, vm: false });
  scene.add(W.group);
  let V = null, vm = null, theme = null, level = 2, shots = 0, impacts = 0, casN = 0, LQ = 1, pendEquip = 0;
  try { const s = localStorage.getItem('royale.skinfx'), i = SKINFX_LEVELS.indexOf(s); if (i >= 0) level = i; } catch (e) { /* abaikan */ }
  const cell = {}; for (const n of atlas.names) cell[n] = atlas.cell(n);
  const pal = {}; for (const n of ['merak', 'emas', 'garuda', 'magma', 'abu', 'plasma', 'es', 'neon', 'songket', 'keris', 'petir', 'holoC', 'holoM', 'holoY', 'spektrum', 'mutiara', 'laut', 'senja', 'naga', 'mendung', 'kawung', 'wayang', 'ondel', 'marmer', 'kayon', 'maung', 'komodo', 'angklung', 'terumbu', 'rotan', 'phinisi', 'cendrawasih', 'ijen', 'belerang', 'piring', 'sasirangan', 'jepara', 'lilin', 'perak', 'kilap', 'layang', 'pita', 'rempah']) pal[n] = atlas.palRow(n);
  const HOLO = [pal.holoC, pal.holoM, pal.holoY];
  // jangkar senjata: A = orang pertama (diisi vm.anchors tiap frame), S = etalase lobi. a = "atas", b = "samping" di ruang
  // senjata, dipilih supaya bidang (a, b) menghadap kamera: A → sumbu layar (kipas selalu condong ke kanan-luar layar,
  // apa pun pose senjata), S → atas dunia × kanan kamera lobi. sp/sz = pengali laju/ukuran (etalase lebih pelan, ADS lebih
  // kecil), f0/f1 = rentang sudut kipas di senjata.
  const mk = () => ({ gun: new THREE.Matrix4(), muzzle: new THREE.Vector3(), port: new THREE.Vector3(), mag: new THREE.Vector3(), top: new THREE.Vector3(), mag0: new THREE.Vector3(), c: new THREE.Vector3(0, 0, 1), kind: 'ar', ads: 0, scoped: false, a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(1, 0, 0), ok: false, sp: 1, sz: 1, fw: 1, f0: 8, f1: 98, show: false });
  const A = mk(), S = mk();
  S.sp = 0.3; S.fw = 0.15; S.f0 = -45; S.f1 = 45; S.show = true;
  let showObj = null;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), cSun = new THREE.Color(0.55, 0.52, 0.46), cAmb = new THREE.Color(0.5, 0.52, 0.56);
  const ZERO = new THREE.Vector3();
  const rr = (L, a, b) => a + L.rand() * (b - a);
  const q = () => (level === 1 ? 0.5 : 1); // Ringkas: jumlah kartu setengah
  const cnt = (L, n) => { const x = n * q() * LQ, f = Math.floor(x); return f + (L.rand() < x - f ? 1 : 0); };
  const qn = (n, min = 1) => Math.max(min, Math.round(n * q() * LQ)); // jumlah terstruktur (bilah kipas, cincin kristal)
  const vmL = (L) => L === V;

  // ---------- kata kerja ruang senjata (jangkar 1) ----------
  // kipas bilah di titik p: sudut from..to (derajat dari R.a ke arah R.b), buka → tahan → (bilah genap menutup & larut, bilah
  // ganjil lepas melayang bila `rel`)
  function gunFan(L, R, p, shape, n, len, from, to, hold, preset, rel, gain, d0, flip, pl, asp = 0.5) {
    const out = preset === P.fanBig ? 0.7 : preset === P.fanFast ? 0.16 : 0.34;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, th = (from + (to - from) * u) * D2R, sn = Math.abs(u - 0.5) * 2, dl = d0 + sn * 0.07, ln = len * (1 - 0.14 * sn);
      const odd = rel && (i & 1);
      L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x * flip, R.a.y * flip, R.a.z * flip, 0, ln, asp, odd ? P.fanHold : preset, sn, pl, gain, 1, th, shape, odd ? hold - dl : hold + out - dl, dl);
      if (odd) { // lepas: kartu melayang mulai dari pose bilah saat itu
        const c = Math.cos(th), s = Math.sin(th), dx = (R.a.x * c * flip + R.b.x * s), dy = (R.a.y * c * flip + R.b.y * s), dz = (R.a.z * c * flip + R.b.z * s);
        L.emit(p.x, p.y, p.z, dx * rel, dy * rel + rel * 0.6, dz * rel, dx, dy, dz, 0, ln, asp, vmL(L) ? P.driftVm : P.rise, L.rand(), pl, gain, 1, -999, shape, vmL(L) ? 0.6 : 0.75, hold);
      }
    }
  }
  // kartu lepas dari titik p (ruang senjata) dengan kecepatan dasar (vx, vy, vz) ± sebar
  function gunShed(L, p, shape, n, size, vx, vy, vz, spread, preset, life, gain, delay, pl, asp = 0.5, step = 0.03) {
    for (let i = 0; i < n; i++) L.emit(p.x, p.y, p.z, vx + rr(L, -spread, spread), vy + rr(L, -spread, spread), vz + rr(L, -spread, spread), rr(L, -0.4, 0.4), 1, rr(L, -0.4, 0.4), rr(L, -0.6, 0.6), size * rr(L, 0.85, 1.15), asp, preset, L.rand(), pl, gain, 1, -999, shape, life * rr(L, 0.85, 1.1), delay + i * step);
  }
  // kilas billboard di titik p (boleh bergerak: v, ruang senjata)
  const pop = (L, p, shape, size, pl, gain, life, preset = P.pop, delay = 0, v = ZERO, asp = 1, ang = 0, an = 1) => L.emit(p.x, p.y, p.z, v.x, v.y, v.z, 0, 1, 0, ang, size, asp, preset, L.rand(), pl, gain, an, 0, shape, life, delay);
  // semburan dari titik p menjauhi pusat layar (kanan-atas layar) + sedikit ke depan laras
  function spray(L, R, p, shape, n, size, s0, s1, pl, preset, life, gain = 1, asp = 0.5, fwd = 0.6, delay = 0, step = 0.02) {
    for (let i = 0; i < n; i++) {
      const sp = rr(L, s0, s1) * R.sp, ph = rr(L, -0.2, 1.15), lx = Math.cos(ph), ly = Math.sin(ph), f = fwd * R.fw * rr(L, 0.6, 1.2);
      L.emit(p.x, p.y, p.z, (R.b.x * lx + R.a.x * ly) * sp, (R.b.y * lx + R.a.y * ly) * sp, (R.b.z * lx + R.a.z * ly - f) * sp, R.a.x, R.a.y, R.a.z, rr(L, 0, TAU), size * rr(L, 0.88, 1.12) * R.sz, asp, preset, L.rand(), pl, gain, 1, 0, shape, life, delay + i * step);
    }
  }
  // deret kartu sepanjang punggung senjata, popor → moncong, bergiliran. lift = angkat di atas laras (kartu billboard: ±½ ukuran)
  function gunRun(L, R, shape, n, size, pl, preset, life, step, gain = 1.2, asp = 0.5, aux = 0, d0 = 0, lift = 0.01, u0 = 0, u1 = 1) {
    for (let i = 0; i < n; i++) {
      const u = u0 + (u1 - u0) * (n > 1 ? i / (n - 1) : 0.5), z = R.top.z + 0.07 + (R.muzzle.z * 0.9 - R.top.z - 0.07) * u, y = R.top.y - 0.032 + (R.muzzle.y + 0.044 - R.top.y) * u + lift;
      const k = BILL.has(preset) || DARTS.has(preset) ? 0 : -1;
      L.emit(0, y, z, R.b.x * k, R.b.y * k, R.b.z * k - (DARTS.has(preset) ? 0.7 : 0), R.a.x, R.a.y, R.a.z, 0, size, asp, preset, 0.3 + 0.4 * L.rand(), pl, gain, 1, aux, shape, life, d0 + i * step);
    }
  }
  // kartu mengitari sumbu laras di z (radius rad, laju sudut w rad/dtk, laju maju vz, tumbuh radius dr)
  function gunOrbit(L, R, z, shape, n, size, rad, w, pl, preset, life, gain = 1.2, asp = 1, vz = 0, d0 = 0, dr = 0, step = 0) {
    for (let i = 0; i < n; i++) L.emit(0, R.muzzle.y, z, vz, w, dr, 0, 0, -1, i / n * TAU, size, asp, preset, L.rand(), pl, gain, 1, rad, shape, life, d0 + i * step);
  }
  // cap pada bidang (a, b) senjata di titik p: skala from → 1 (from > 1 = mengerut)
  const gunStamp = (L, R, p, shape, size, pl, gain, life, from = 0.2, delay = 0, preset = P.stamp, ang = 0) => L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, ang, size, 1, preset, 0, pl, gain, 1, from, shape, life, delay);
  // kartu tegak pada arah (dx, dy, dz) di titik p (lidah api, kristal, kilat)
  const gunUp = (L, p, dx, dy, dz, shape, size, pl, preset, life, gain = 1.4, asp = 0.5, delay = 0) => L.emit(p.x, p.y, p.z, 0, 0, 0, dx, dy, dz, 0, size, asp, preset, L.rand(), pl, gain, 1, 0, shape, life, delay);

  // ---------- kata kerja dunia (jangkar 0) ----------
  const stamp = (p, y, shape, size, pl, gain, life, preset = P.stamp, from = 0.2, delay = 0, ang = 0) => W.emit(p.x, p.y + y, p.z, 0, 0, 1, 1, 0, 0, ang, size, 1, preset, 0, pl, gain, 0, from, shape, life, delay);
  function burst(p, y, shape, n, s0, s1, h0, h1, u0, u1, pl, preset, life, gain = 1, floorY = -999, asp = 0.5, delay = 0, step = 0) {
    n = cnt(W, n);
    for (let i = 0; i < n; i++) { const a = W.rand() * TAU, sp = rr(W, h0, h1); W.emit(p.x, p.y + y, p.z, Math.cos(a) * sp, rr(W, u0, u1), Math.sin(a) * sp, rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), rr(W, -0.6, 0.6), rr(W, s0, s1), asp, preset, W.rand(), pl, gain, 0, floorY, shape, life * rr(W, 0.85, 1.1), delay + i * step); }
  }
  function helix(p, y, shape, n, r, vy, w, size, pl, preset, life, gain = 1.2, asp = 0.5, dr = 0, delay = 0, step = 0) {
    n = qn(n, 2);
    for (let i = 0; i < n; i++) W.emit(p.x, p.y + y, p.z, vy, w, dr, 0, 1, 0, i / n * TAU, size, asp, preset, W.rand(), pl, gain, 0, r, shape, life, delay + i * step);
  }
  function growRing(p, y, shape, n, r, h0, h1, lean, pl, preset, life, gain = 1, asp = 0.5, delay = 0, step = 0.04, a0 = 0) {
    n = qn(n, 3);
    for (let i = 0; i < n; i++) { const a = a0 + (i + rr(W, -0.2, 0.2)) / n * TAU, c = Math.cos(a), s = Math.sin(a); W.emit(p.x + c * r, p.y + y, p.z + s * r, 0, 0, 0, c * lean, 1, s * lean, 0, rr(W, h0, h1), asp, preset, W.rand(), pl, gain, 0, 0, shape, life, delay + i * step); }
  }
  const beam = (p, y, size, asp, pl, gain, life, delay = 0, shape = cell.pilar, preset = P.beam) => W.emit(p.x, p.y + y, p.z, 0, 0, 0, 0, 1, 0, 0, size, asp, preset, W.rand(), pl, gain, 0, 0, shape, life, delay);
  const wpop = (p, y, shape, size, pl, gain, life, preset = P.bloom, delay = 0, vy = 0, asp = 1, ang = 0) => W.emit(p.x, p.y + y, p.z, 0, vy, 0, 0, 1, 0, ang, size, asp, preset, W.rand(), pl, gain, 0, 0, shape, life, delay);
  // kipas berdiri di belakang korban (F = bingkai finisher): bilah th0..th1 derajat dari tegak ke arah samping F.s
  function wFan(F, ox, fwd, y, shape, pl, N, lmin, lmax, th0, th1, d0, hold, gain, rel, asp = 0.46, total = 1.9, stag = 0.33) {
    const px = F.cx + F.sx * ox - F.bx * fwd, pz = F.cz + F.sz * ox - F.bz * fwd;
    for (let i = 0; i < N; i++) {
      const u = N > 1 ? i / (N - 1) : 0.5, th = (th0 + (th1 - th0) * u) * D2R, sn = Math.abs(u * 2 - 1), dl = d0 + sn * stag, ln = lmin + (lmax - lmin) * (1 - sn * sn), odd = rel && (i & 1);
      W.emit(px, y, pz, F.sx, 0, F.sz, 0, 1, 0, 0, ln, asp, odd ? P.fanHold : P.fanBig, sn, pl, gain, 0, th, shape, odd ? hold - dl : total - dl, dl);
      if (odd && F.lod < 2) { const c = Math.cos(th), s = Math.sin(th); W.emit(px, y, pz, F.sx * s * 0.7, c * 0.5 + 0.9, F.sz * s * 0.7, F.sx * s, c, F.sz * s, 0, ln, asp, P.rise, W.rand(), pl, gain, 0, -999, shape, 0.75, hold); }
    }
  }
  // selongsong pengganti bawaan: tiap selongsong ke-`every` jadi kartu `shape` (ruang kamera, jangkar 0)
  function casing(L, p, i, T) {
    const c = T.cas;
    if (!c || i % c[4] !== c[4] - 1) return false;
    L.emit(p.x, p.y, p.z, rr(L, 1.2, 2.2), rr(L, 0.9, 1.7), rr(L, 0.1, 0.6), 0.3, 1, 0, 0, c[2], c[5] || 0.5, c[3], L.rand(), c[1], 1.2, 0, -999, c[0], 0.8);
    return true;
  }
  function knockDef(p, T) { const k = T.kn; stamp(p, 0.05, k[0], k[3] || 1.7, k[2], 1.4, 0.7); burst(p, 0.5, k[1], 4, 0.16, 0.22, 0.4, 1.6, 1.2, 2.4, k[2], k[4] || P.drop, 0.7, 1, p.y, k[5] || 0.5); }

  // ---------- tema ----------
  // R = jangkar senjata (A atau S), L = lapisan (V atau W). Semua ukuran meter di ruang senjata.
  // finisher(p, F, tier): p = kaki korban, F = { cx, cz (0,5 m di belakang korban), sx, sz (samping), bx, bz (menjauhi
  // pembunuh), lod }, tier 0/1/2 = kill beruntun 1–2 / 3–4 / ≥5.
  const THEMES = {
    // ===== Dadak Merak (legendaris) =====
    merak: {
      name: 'Dadak Merak', finisher: 'Dadak Merak', brass: '#58c7a4',
      cells: ['bulu_merak', 'bulu_kecil', 'mata_merak', 'cincin', 'garis', 'pilar'],
      cas: null, kn: null,
      fire(L, R, n) {
        const m = R.muzzle, ads = R.ads > 0.5;
        pop(L, m, cell.mata_merak, ads ? 0.05 : 0.1, pal.merak, 2.2, 0.1, P.pop, 0, ZERO, 1, L.rand() * TAU);
        if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
        spray(L, R, m, cell.bulu_merak, 1, R.show ? 0.2 : 0.16, 1.5, 2.3, pal.merak, P.dart, 0.46, 1, 0.5, 0.3); // satu bulu melesat ke kanan-atas layar
      },
      // bulu yang lepas ke dunia dari moncong (p, arah d): melambat lalu melayang turun berayun
      fireWorld(p, d, n, k, floorY, sp) {
        for (let i = 0; i < n; i++) {
          const s = rr(W, 2.6, 4.6) * sp;
          W.emit(p.x, p.y, p.z, d.x * s + rr(W, -0.9, 0.9) * sp, d.y * s + rr(W, 0.3, 1.3) * sp, d.z * s + rr(W, -0.9, 0.9) * sp, rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), rr(W, -0.5, 0.5), rr(W, 0.2, 0.26) * k, 0.5, P.drift, W.rand(), pal.merak, 0.9, 0, floorY, cell.bulu_merak, 1.4);
        }
      },
      impact(p, d, full) {
        W.emit(p.x - d.x * 0.04, p.y - d.y * 0.04, p.z - d.z * 0.04, 0, 0, 0, 0, 1, 0, W.rand() * TAU, 0.22, 1, P.bloom, 0, pal.merak, 1.6, 0, 0, cell.mata_merak, 0.37);
        if (!full) return;
        const n = cnt(W, 3);
        for (let i = 0; i < n; i++) W.emit(p.x - d.x * 0.05, p.y - d.y * 0.05, p.z - d.z * 0.05, -d.x * 1.6 + rr(W, -1.4, 1.4), rr(W, 0.8, 2.4), -d.z * 1.6 + rr(W, -1.4, 1.4), rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), 0, rr(W, 0.1, 0.14), 0.5, P.drop, W.rand(), pal.merak, 0.8, 0, -999, cell.bulu_kecil, 0.7);
      },
      casing(L, p, i) { // tiap selongsong ke-3 jadi bulu kecil berputar (ruang kamera, jangkar 0)
        if (i % 3 !== 2) return false;
        L.emit(p.x, p.y, p.z, rr(L, 1.2, 2.2), rr(L, 0.9, 1.7), rr(L, 0.1, 0.6), 0.3, 1, 0, 0, 0.05, 0.5, P.dropVm, L.rand(), pal.merak, 1, 0, -999, cell.bulu_kecil, 0.8);
        return true;
      },
      cue(L, R, ev, k) {
        if (ev === 'out') gunShed(L, R.mag, cell.bulu_kecil, cnt(L, 3 * k), 0.06, 0, -0.25, 0, 0.18, vmL(L) ? P.dropVm : P.drop, 0.6, 1, 0, pal.merak);
        else if (ev === 'in') { // dua kipas kecil mekar ke kiri-kanan lubang magasin (bukan lurus ke bawah: tertutup magasinnya sendiri)
          const nb = Math.max(2, cnt(L, 3 * k));
          gunFan(L, R, R.mag, cell.bulu_kecil, nb, 0.07, 50, 115, 0.3, P.fanFast, 0, 1.2, 0, -1, pal.merak); gunFan(L, R, R.mag, cell.bulu_kecil, nb, 0.07, -50, -115, 0.3, P.fanFast, 0, 1.2, 0, -1, pal.merak);
        } else if (ev === 'bolt') {
          spray(L, R, R.port, cell.bulu_merak, Math.max(1, cnt(L, 2 * k)), 0.085, 1.3, 2.0, pal.merak, P.dart, 0.4, 1, 0.5, 0.1, 0, 0.04);
          pop(L, R.port, cell.mata_merak, 0.045, pal.merak, 2, 0.12);
        }
      },
      equip(L, R) { gunFan(L, R, R.top, cell.bulu_merak, qn(7, 4), 0.105, R.f0, R.f1, 0.42, P.fanFast, 0, 1.2, 0, 1, pal.merak); },
      inspect(L, R) { // ombak 5 bulu sepanjang laras: rebah → tegak → rebah bergiliran; satu bulu kecil lepas
        gunRun(L, R, cell.bulu_merak, qn(5, 3), 0.11, pal.merak, P.wave, 0.62, 0.12, 1.1, 0.5, 0, 0.1, 0);
        gunShed(L, R.top, cell.bulu_kecil, 1, 0.06, 0.12, 0.1, 0, 0.05, vmL(L) ? P.driftVm : P.drift, 1.0, 1, 0.5, pal.merak);
      },
      // kill di senjata: kipas bulu merak di kanan-atas receiver (tiga tingkat), ADS: dua bulu menyembur di samping moncong
      killGun(L, R, tier, head) {
        if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.bulu_merak, 2, 0.07, 1.2, 1.8, pal.merak, P.dart, 0.45); return; }
        const N = qn([7, 9, 11][tier] + (head ? 2 : 0), 5), len = R.show ? [0.11, 0.12, 0.13][tier] : [0.085, 0.095, 0.105][tier];
        v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.025);
        gunFan(L, R, v3, cell.bulu_merak, N, len, R.f0, R.f1, 0.95, P.fan, 0.35, 1.3, 0.05, 1, pal.merak);
        if (tier === 2) gunFan(L, R, v3, cell.bulu_merak, qn(6, 3), len * 0.62, R.f0 + 8, R.f1 - 10, 0.95, P.fan, 0, 1.3, 0.12, 1, pal.merak);
        pop(L, v3, cell.mata_merak, 0.05 + 0.012 * tier, pal.merak, 2.4, 0.5, P.glint, 0.05);
      },
      // finisher "Dadak Merak": kipas raksasa berdiri 0,5 m di belakang korban
      finisher(p, F, tier) {
        const y0 = p.y + 0.35, c = v1.set(F.cx, p.y, F.cz);
        stamp(p, 0.05, cell.mata_merak, 3.2 + 0.4 * tier, pal.merak, 1.5, 1.7, P.stamp, 0.19);
        stamp(p, 0.06, cell.cincin, 3.6 + 0.6 * tier, pal.merak, 1.6, 1.0, P.ring, 0.1, 0.02);
        wFan(F, 0, 0, y0, cell.bulu_merak, pal.merak, qn([13, 17, 17][tier], 7), 1.9, 2.4, -80, 80, 0.05, 1.2, 1.3, true);
        if (tier >= 1) {
          wFan(F, 0, 0.06, y0, cell.bulu_merak, pal.merak, qn(7, 4), 1.0, 1.2, -62, 62, 0.16, 1.25, 1.5, true);
          if (F.lod < 2) for (let i = 0; i < qn(8); i++) { const a = (i / 7 * 2 - 1) * 1.1; W.emit(F.cx, y0 + 0.3, F.cz, F.sx * Math.sin(a) * 4, Math.cos(a) * 4 + 1, F.sz * Math.sin(a) * 4, 0, 1, 0, 0, 0.7, 0.2, P.streak, W.rand(), pal.emas, 2.4, 0, 0, cell.garis, 0.7, 0.42); }
        }
        if (tier >= 2) {
          wFan(F, -1.35, -0.05, y0, cell.bulu_merak, pal.merak, qn(7, 4), 1.1, 1.4, -55, 55, 0.22, 1.2, 1.3, true); wFan(F, 1.35, -0.05, y0, cell.bulu_merak, pal.merak, qn(7, 4), 1.1, 1.4, -55, 55, 0.22, 1.2, 1.3, true);
          beam(c, 0.1, 6, 0.16, pal.merak, 1.6, 1.5, 0.1);
        }
        if (F.lod === 0) for (let i = 0; i < cnt(W, 10); i++) W.emit(p.x + rr(W, -1.3, 1.3), p.y + rr(W, 1.6, 2.9), p.z + rr(W, -1.3, 1.3), rr(W, -0.5, 0.5), rr(W, -0.2, 0.6), rr(W, -0.5, 0.5), rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), 0, rr(W, 0.16, 0.22), 0.5, P.drift, W.rand(), pal.merak, 0.9, 0, p.y, cell.bulu_kecil, rr(W, 1.3, 1.9), 0.3 + i * 0.06);
      },
      knock(p) {
        stamp(p, 0.05, cell.mata_merak, 1.7, pal.merak, 1.4, 0.7);
        burst(p, 0.5, cell.bulu_kecil, 4, 0.16, 0.2, 0.3, 1.6, 1.2, 2.4, pal.merak, P.drop, 0.7, 0.9, p.y);
      },
    },
  };
  // tema M2 ditambahkan di bawah (satu blok per tema)
  // kartu yang lepas ke dunia dari moncong (p, arah d)
  function wShed(p, d, n, shape, s0, s1, pl, preset, life, k, floorY, sp, gain = 1, asp = 0.5, v0 = 2.6, v1 = 4.6, up0 = 0.3, up1 = 1.3) {
    for (let i = 0; i < n; i++) { const s = rr(W, v0, v1) * sp; W.emit(p.x, p.y, p.z, d.x * s + rr(W, -0.9, 0.9) * sp, d.y * s + rr(W, up0, up1) * sp, d.z * s + rr(W, -0.9, 0.9) * sp, rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), rr(W, -0.5, 0.5), rr(W, s0, s1) * k, asp, preset, W.rand(), pl, gain, 0, floorY, shape, life); }
  }
  // cap dampak billboard di titik kena + pentalan
  const hit = (p, d, shape, size, pl, gain, life, preset = P.bloom, delay = 0, asp = 1) => W.emit(p.x - d.x * 0.04, p.y - d.y * 0.04, p.z - d.z * 0.04, 0, 0, 0, 0, 1, 0, W.rand() * TAU, size, asp, preset, W.rand(), pl, gain, 0, 0, shape, life, delay);
  function ricochet(p, d, shape, n, s0, s1, pl, preset, life, gain = 1, asp = 0.5) {
    n = cnt(W, n);
    for (let i = 0; i < n; i++) W.emit(p.x - d.x * 0.05, p.y - d.y * 0.05, p.z - d.z * 0.05, -d.x * 1.6 + rr(W, -1.4, 1.4), rr(W, 0.8, 2.4), -d.z * 1.6 + rr(W, -1.4, 1.4), rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), 0, rr(W, s0, s1), asp, preset, W.rand(), pl, gain, 0, -999, shape, life);
  }
  const dropP = (L) => (vmL(L) ? P.dropVm : P.drop), driftP = (L) => (vmL(L) ? P.driftVm : P.drift);
  const VZ = new THREE.Vector3();

  // ===== Emas Garuda (legendaris): bulu elang emas & sepasang sayap (hanya sayap, bukan lambang) =====
  THEMES.garuda = {
    name: 'Emas Garuda', finisher: 'Sayap Garuda', brass: '#ffc64a',
    cells: ['bulu_elang', 'kilau4', 'cincin', 'pilar'], cas: null, kn: [cell.cincin, cell.bulu_elang, pal.garuda],
    wings(L, R, p, n, len, hold, preset, gain = 1.3, d0 = 0) { // sepasang sayap: dua kipas cermin
      gunFan(L, R, p, cell.bulu_elang, n, len, 28, 96, hold, preset, 0, gain, d0, 1, pal.garuda); gunFan(L, R, p, cell.bulu_elang, n, len * (R.show ? 1 : 0.8), -28, -96, hold, preset, 0, gain, d0, 1, pal.garuda);
    },
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.kilau4, ads ? 0.06 : 0.13, pal.emas, 2.6, 0.1, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.bulu_elang, 1, R.show ? 0.2 : 0.15, 2.0, 2.8, pal.garuda, P.dart, 0.42, 1.2, 0.5, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, Math.max(1, n - 1), cell.bulu_elang, 0.2, 0.26, pal.garuda, P.drift, 1.2, k, floorY, sp, 1.1); },
    impact(p, d, full) { hit(p, d, cell.kilau4, 0.26, pal.emas, 2, 0.35); if (full) ricochet(p, d, cell.bulu_elang, 3, 0.11, 0.15, pal.garuda, P.drop, 0.7); },
    cue(L, R, ev, k) {
      if (ev === 'out') gunShed(L, R.mag, cell.bulu_elang, cnt(L, 2 * k), 0.065, 0, -0.25, 0, 0.16, dropP(L), 0.6, 1, 0, pal.garuda);
      else if (ev === 'in') { gunFan(L, R, R.mag, cell.bulu_elang, 3, 0.065, 50, 110, 0.25, P.fanFast, 0, 1.3, 0, -1, pal.garuda); gunFan(L, R, R.mag, cell.bulu_elang, 3, 0.065, -50, -110, 0.25, P.fanFast, 0, 1.3, 0, -1, pal.garuda); pop(L, R.mag, cell.kilau4, 0.05, pal.emas, 2.4, 0.3, P.glint); }
      else if (ev === 'bolt') this.wings(L, R, R.top, 3, 0.07, 0.16, P.fanFast);
    },
    equip(L, R) { this.wings(L, R, R.top, 3, 0.12, 0.3, P.fanFast); pop(L, R.top, cell.kilau4, 0.07, pal.emas, 2.4, 0.4, P.glint, 0.1); },
    inspect(L, R) { this.wings(L, R, R.top, 3, 0.085, 1.5, P.fan, 1.1); gunShed(L, R.top, cell.bulu_elang, 1, 0.06, 0.12, 0.1, 0, 0.05, driftP(L), 1.0, 1, 0.7, pal.garuda); },
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.bulu_elang, 2, 0.07, 1.2, 1.8, pal.garuda, P.dart, 0.45); return; }
      const len = (R.show ? 0.125 : 0.1) + 0.012 * tier, p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03);
      this.wings(L, R, p, 3, len, 0.14, P.fanFast, 1.4);                       // kepakan pertama
      this.wings(L, R, p, qn(tier ? 4 : 3, 2), len, 0.75, P.fan, 1.4, 0.36);  // membentang & tahan
      if (tier >= 2) this.wings(L, R, p, 3, len * 0.7, 0.2, P.fanFast, 1.4, 1.0);
      if (tier >= 1) pop(L, p, cell.kilau4, 0.09 + 0.02 * tier, pal.emas, 2.8, 0.7, P.glint, 0.3);
      if (tier >= 2) gunStamp(L, R, p, cell.cincin, 0.22, pal.emas, 1.6, 0.6, 0.2, 0.4, P.ring);
      gunShed(L, p, cell.bulu_elang, qn(6, 3), 0.06, 0.1, 0.05, 0, 0.3, driftP(L), 0.8, 1, 1.2, pal.garuda);
    },
    // "Sayap Garuda": dua sayap membentang dari 1,3 m di atas tanah di belakang korban, mengepak, pecah jadi bulu berpilin
    finisher(p, F, tier) {
      const y0 = p.y + 1.25, N = qn(7, 4), c = v1.set(F.cx, p.y, F.cz);
      stamp(p, 0.05, cell.cincin, 3.4 + 0.5 * tier, pal.emas, 1.5, 1.0, P.ring, 0.1);
      stamp(p, 0.06, cell.kilau4, 2.6, pal.emas, 1.3, 1.5, P.stamp, 0.2, 0.05);
      wFan(F, -0.12, 0, y0, cell.bulu_elang, pal.garuda, N, 1.6, 2.6, -18, -112, 0.05, 1.25, 1.3, true, 0.42, 1.9, 0.25);
      wFan(F, 0.12, 0, y0, cell.bulu_elang, pal.garuda, N, 1.6, 2.6, 18, 112, 0.05, 1.25, 1.3, true, 0.42, 1.9, 0.25);
      if (tier >= 1) { wFan(F, -0.1, 0.07, y0 - 0.1, cell.bulu_elang, pal.emas, qn(5, 3), 0.9, 1.4, -30, -100, 0.2, 1.3, 1.5, false, 0.42); wFan(F, 0.1, 0.07, y0 - 0.1, cell.bulu_elang, pal.emas, qn(5, 3), 0.9, 1.4, 30, 100, 0.2, 1.3, 1.5, false, 0.42); beam(c, 0.1, 6, 0.16, pal.emas, 1.5, 1.4, 0.15); }
      if (tier >= 2) { wFan(F, -0.2, -0.08, y0 + 0.5, cell.bulu_elang, pal.garuda, qn(5, 3), 1.2, 1.8, -5, -60, 0.3, 1.2, 1.3, false, 0.42); wFan(F, 0.2, -0.08, y0 + 0.5, cell.bulu_elang, pal.garuda, qn(5, 3), 1.2, 1.8, 5, 60, 0.3, 1.2, 1.3, false, 0.42); }
      wpop(c, 2.4, cell.kilau4, 1.0 + 0.3 * tier, pal.emas, 2.6, 0.9, P.glint, 0.35);
      if (F.lod < 2) helix(p, 2.6, cell.bulu_elang, 16, 0.5, -1.5, 2.6, 0.34, pal.garuda, P.helix, 1.1, 1.1, 0.42, 0.6, 1.0, 0.02);
    },
  };

  // ===== Inti Magma (legendaris): lidah api, tetes lava, retakan membara, asap =====
  THEMES.magma = {
    name: 'Inti Magma', finisher: 'Letusan', brass: '#3a1c10',
    cells: ['lidah_api', 'tetes', 'retak', 'asap', 'serpih'], cas: [cell.serpih, pal.magma, 0.04, P.dropVm, 3, 1], kn: [cell.retak, cell.tetes, pal.magma, 1.8, P.flip, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5, m = R.muzzle;
      // lidah 1,5× (orang pertama dulu ×1: 25 px di pinggul AR); orang pertama: moncong > 0,9 m dari kamera (AR 1,15 · runduk
      // 1,47) diperbesar sebanding jarak supaya tinggi tampaknya setara SMG
      let k = 1.5;
      if (!R.show) { v2.copy(m).applyMatrix4(R.gun); k *= Math.max(1, -v2.z / 0.9); }
      gunUp(L, m, R.a.x + R.b.x * 0.3, R.a.y + R.b.y * 0.3, R.a.z + R.b.z * 0.3 + 0.5, cell.lidah_api, (ads ? 0.05 : 0.1) * k, pal.magma, P.tongue, 0.2, 1.5);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, m, cell.tetes, cnt(L, 3), R.show ? 0.07 : 0.05, 1.6, 2.6, pal.magma, P.flip, 0.5, 2, 1, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) {
      wShed(p, d, n, cell.tetes, 0.12, 0.17, pal.magma, P.drop, 0.8, k, floorY, sp, 2, 1, 4, 7, 0.6, 1.8);
      if (sp === 1 && W.rand() < 0.5) W.emit(p.x + d.x * rr(W, 2.5, 4), floorY + 0.04, p.z + d.z * rr(W, 2.5, 4), 0, 0, 1, 1, 0, 0, W.rand() * TAU, 0.45, 1, P.glow, 0, pal.magma, 1.6, 0, 0.4, cell.retak, 1.2, 0.55);
    },
    impact(p, d, full) { hit(p, d, cell.retak, 0.3, pal.magma, 2, 0.6, P.bloom); if (full) { ricochet(p, d, cell.tetes, 2, 0.1, 0.14, pal.magma, P.flip, 0.6, 2, 1); hit(p, d, cell.asap, 0.3, pal.abu, 0, 0.9, P.smoke, 0.1); } },
    cue(L, R, ev, k) {
      if (ev === 'out') { gunShed(L, R.mag, cell.tetes, cnt(L, 3 * k), 0.04, 0, -0.25, 0, 0.15, dropP(L), 0.6, 2, 0, pal.magma, 1); pop(L, R.mag, cell.asap, 0.08, pal.abu, 0, 0.8, P.smoke, 0.05, VZ.set(0, 0.08, 0)); }
      else if (ev === 'in') { for (const sg of [-1, 1]) for (let i = 0; i < 2; i++) gunUp(L, R.mag, R.b.x * sg * (0.5 + i), -0.6 + R.b.y * sg, R.b.z * sg, cell.lidah_api, 0.075, pal.magma, P.tongue, 0.35, 2, 0.5, i * 0.05); gunShed(L, R.mag, cell.serpih, cnt(L, 2 * k), 0.035, 0, -0.2, 0, 0.3, dropP(L), 0.6, 1.4, 0.05, pal.magma, 1); }
      else if (ev === 'bolt') { gunUp(L, R.port, R.b.x + R.a.x * 0.6, R.b.y + R.a.y * 0.6, R.b.z + R.a.z * 0.6, cell.lidah_api, 0.09, pal.magma, P.tongue, 0.3, 2.2); gunUp(L, R.port, R.b.x + R.a.x * 0.1, R.b.y + R.a.y * 0.1, R.b.z, cell.lidah_api, 0.06, pal.magma, P.tongue, 0.25, 2, 0.5, 0.04); }
    },
    equip(L, R) { gunRun(L, R, cell.lidah_api, qn(5, 3), 0.085, pal.magma, P.tongue, 0.5, 0.07, 1.5, 0.5); },
    inspect(L, R) { for (let i = 0; i < 4; i++) gunShed(L, R.muzzle, cell.tetes, 1, 0.045, 0, -0.1, 0, 0.02, dropP(L), 0.6, 2, 0.2 + i * 0.4, pal.magma, 1); pop(L, R.muzzle, cell.asap, 0.1, pal.abu, 0, 1.4, P.smoke, 0.3, VZ.set(0, 0.07, 0)); gunRun(L, R, cell.lidah_api, 3, 0.05, pal.magma, P.tongue, 1.6, 0.15, 1.6, 0.5); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.tetes, 3, 0.04, 1.2, 1.8, pal.magma, P.flip, 0.45, 2, 1); return; }
      gunRun(L, R, cell.lidah_api, qn(7, 3), (R.show ? 0.12 : 0.1275) + 0.02 * tier, pal.magma, P.tongue, tier === 2 ? 1.3 : 0.95, 0.05, 1.5, 0.5, 0, 0.05); // orang pertama 1,5×, +1 lidah
      v3.copy(R.top).addScaledVector(R.b, 0.02);
      spray(L, R, v3, cell.tetes, qn(8, 3), 0.04, 0.8, 1.6, pal.magma, P.flip, 0.6, 2, 1, 0.2, 0.15, 0.04);
      if (tier >= 1) spray(L, R, v3, cell.serpih, qn(4, 2), 0.04, 0.8, 1.4, pal.magma, P.flip, 0.6, 1.5, 1, 0.2, 0.3, 0.05);
      if (tier >= 2) gunRun(L, R, cell.lidah_api, 3, R.show ? 0.06 : 0.09, pal.magma, P.tongue, 1.1, 0.08, 2.4, 0.5, 0, 0.2, 0.05, 0.1, 0.5);
    },
    // "Letusan": retakan menyala di tanah, pancuran lidah api, bom lava melengkung, asap
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.retak, 3.6 + 0.5 * tier, pal.magma, 2, 2.0, P.glow, 0.3);
      const erupt = (t0, k) => {
        growRing(p, 0.3, cell.lidah_api, 5, 0.28, 1.5 * k, 3.0 * k, 0.16, pal.magma, P.tongue, 1.25, 1.25, 0.5, t0, 0.04);
        if (F.lod < 2) burst(p, 0.5, cell.tetes, 14 * k, 0.3, 0.45, 1.0, 3.2, 4.5, 8, pal.magma, P.flip, 1.3, 2.2, -999, 1, t0 + 0.08, 0.012);
      };
      erupt(0, 1);
      if (tier >= 1) burst(p, 0.5, cell.serpih, 8, 0.25, 0.4, 1.5, 3.5, 4, 7, pal.magma, P.flip, 1.2, 1.6, -999, 1, 0.1, 0.02);
      if (tier >= 2) erupt(0.6, 0.75);
      for (let i = 0; i < qn(6, 2); i++) W.emit(p.x + rr(W, -0.6, 0.6), p.y + 0.8, p.z + rr(W, -0.6, 0.6), rr(W, -0.3, 0.3), rr(W, 1.3, 2.2), rr(W, -0.3, 0.3), 0, 1, 0, W.rand() * TAU, rr(W, 1.0, 1.5), 1, P.smoke, W.rand(), pal.abu, 0, 0, 0, cell.asap, 1.7, 0.3 + i * 0.1);
    },
  };

  // ===== Reaktor Plasma (legendaris): cincin, segi enam, chevron, pelat holo, busur =====
  THEMES.plasma = {
    name: 'Reaktor Plasma', finisher: 'Terurai Terpindai', brass: '#bfeaff',
    cells: ['cincin', 'segi6', 'chevron', 'pelat', 'cabang', 'pilar'], cas: [cell.cincin, pal.plasma, 0.045, P.dropVm, 3, 1], kn: [cell.segi6, cell.pelat, pal.plasma, 1.8, P.drop, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5, m = R.muzzle, k = (ads ? 0.5 : 1) * (R.show ? 1.6 : 1);
      pop(L, m, cell.segi6, 0.1 * k, pal.plasma, 2.4, 0.11, P.pop);
      VZ.set(R.b.x * 0.25, R.a.y * 0.2, -1.1 * R.fw - 0.1).multiplyScalar(R.show ? 0.5 : 1);
      pop(L, m, cell.cincin, 0.085 * k, pal.plasma, 2, 0.3, P.bloom, 0, VZ); pop(L, m, cell.cincin, 0.13 * k, pal.plasma, 1.6, 0.36, P.bloom, 0.05, VZ);
    },
    fireWorld(p, d, n, k, floorY, sp) { W.emit(p.x, p.y, p.z, d.x * 9 * sp, d.y * 9 * sp, d.z * 9 * sp, 0, 1, 0, 0, 0.3 * k, 1, P.bloom, 0, pal.plasma, 1.8, 0, 0, cell.cincin, 0.65); if (W.rand() < 0.5) W.emit(p.x, p.y, p.z, d.x * 7 * sp, d.y * 7 * sp + 0.4, d.z * 7 * sp, 0, 1, 0, 0, 0.2 * k, 0.9, P.streak, 0, pal.plasma, 1.8, 0, 0, cell.chevron, 0.5); },
    impact(p, d, full) { hit(p, d, cell.segi6, 0.3, pal.plasma, 2, 0.35); hit(p, d, cell.segi6, 0.5, pal.plasma, 1.3, 0.4, P.bloom, 0.08); if (full) ricochet(p, d, cell.pelat, 3, 0.1, 0.14, pal.plasma, P.drop, 0.7, 1.4, 1); },
    cue(L, R, ev, k) {
      if (ev === 'out') for (let i = 0; i < cnt(L, 3 * k); i++) L.emit(R.mag.x, R.mag.y, R.mag.z, 0, -0.35, 0, 0, 1, 0, 0, 0.05, 1, P.streak, 0, pal.plasma, 1.8, 1, 0, cell.chevron, 0.45, i * 0.1);
      else if (ev === 'in') { gunStamp(L, R, R.mag, cell.segi6, 0.075, pal.plasma, 2, 0.45, 2.6); pop(L, R.mag, cell.cabang, 0.09, pal.plasma, 2.4, 0.3, P.flickPop, 0.1, ZERO, 0.5, 1.2); }
      else if (ev === 'bolt') gunRun(L, R, cell.cincin, qn(5, 3), 0.07, pal.plasma, P.pop, 0.14, 0.05, 2, 1, 0, 0, 0.02);
    },
    equip(L, R) { gunRun(L, R, cell.segi6, 3, 0.11, pal.plasma, P.glint, 0.5, 0.12, 2, 1, 0, 0, 0.05); },
    inspect(L, R) { gunOrbit(L, R, R.muzzle.z * 0.55, cell.pelat, qn(4, 2), 0.07, 0.085, 2.4, pal.plasma, P.orbit, 1.9, 1.6, 1); gunOrbit(L, R, R.muzzle.z * 0.8, cell.cincin, 1, 0.1, 0.0, 0, pal.plasma, P.orbit, 1.8, 1.6, 1); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.segi6, 0.07, pal.plasma, 2, 0.3, P.glint); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.05).addScaledVector(R.a, 0.03), k = R.show ? 1.35 : 1;
      for (let i = 0; i < 3; i++) gunStamp(L, R, p, cell.cincin, (0.1 + 0.04 * i + 0.02 * tier) * k, pal.plasma, 2, 0.55, 0.15, 0.05 + i * 0.12, P.ring);
      gunStamp(L, R, p, cell.segi6, 0.1 * k, pal.plasma, 2.4, 0.9, 0.3, 0.05);
      for (let i = 0; i < qn(6, 3); i++) pop(L, p, cell.cabang, 0.1 * k, pal.plasma, 2.6, 0.7, P.flickPop, 0.1, ZERO, 0.5, i * 1.05);
      if (tier >= 1) gunOrbit(L, R, R.muzzle.z * 0.6, cell.cincin, 3, 0.06, 0.07, 6, pal.plasma, P.orbit, 1.0, 1.8, 1, 0, 0.2);
      if (tier >= 2) gunUp(L, R.muzzle, 0, 0, -1, cell.pilar, 0.6, pal.plasma, P.beam, 0.8, 2.2, 0.06, 0.3);
    },
    // "Terurai terpindai": cincin heks memindai naik, pelat terangkat berpilin lalu mengerut ke satu titik, sinar tegak
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.segi6, 3.2 + 0.4 * tier, pal.plasma, 1.8, 1.5, P.stamp, 0.25);
      for (let i = 0; i < 6; i++) stamp(p, 0.15 + i * 0.41, cell.segi6, 1.9 - 0.08 * i, pal.plasma, 2, 0.34, P.stamp, 0.75, 0.05 + i * 0.1, 0.5);
      if (F.lod < 2) for (let i = 0; i < qn(24, 8); i++) { const u = i / 23; W.emit(p.x, p.y + 0.2 + u * 1.9, p.z, 0.9, 3.2, -0.75, 0, 1, 0, W.rand() * TAU, rr(W, 0.26, 0.36), 1, P.helixAdd, W.rand(), pal.plasma, 1.6, 0, rr(W, 0.75, 1.0), cell.pelat, 1.25 - u * 0.35, 0.08 + u * 0.55); }
      beam(p, 0.1, tier >= 2 ? 20 : 4.5, tier >= 2 ? 0.03 : 0.1, pal.plasma, 2.6, 0.45, 1.3);
      wpop(p, 2.3, cell.segi6, 0.9, pal.plasma, 2.6, 0.4, P.glint, 1.3);
      stamp(p, 0.07, cell.cincin, 4.2 + tier, pal.plasma, 1.8, 0.6, P.ring, 0.1, 1.3);
      if (tier >= 1) for (let i = 0; i < qn(6, 3); i++) wpop(p, 1.0 + rr(W, -0.5, 0.9), cell.cabang, 1.1, pal.plasma, 2.4, 0.5, P.flickPop, 0.9 + i * 0.05, 0, 0.5, W.rand() * TAU);
    },
  };

  // ===== Kristal Es (epik): serpih es, butir salju, gugus kristal, embun beku =====
  THEMES.es = {
    name: 'Kristal Es', finisher: 'Beku lalu Pecah', brass: '#bfeaff',
    cells: ['serpih_es', 'salju', 'kristal', 'embun', 'kilau4'], cas: [cell.serpih_es, pal.es, 0.05, P.dropVm, 2, 0.5], kn: [cell.embun, cell.serpih_es, pal.es, 1.8, P.flip, 0.5],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.salju, (ads ? 0.05 : 0.1) * (R.show ? 1.5 : 1), pal.es, 2, 0.14, P.spinPop, 0, ZERO, 1, L.rand());
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.serpih_es, 2, R.show ? 0.16 : 0.12, 2.0, 3.0, pal.es, P.dart, 0.4, 1.4, 0.5, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 1, cell.salju, 0.18, 0.24, pal.es, P.drift, 1.2, k, floorY, sp, 1.4, 1); },
    impact(p, d, full) { hit(p, d, cell.embun, 0.34, pal.es, 1.8, 0.6); if (full) ricochet(p, d, cell.serpih_es, 3, 0.12, 0.16, pal.es, P.flip, 0.7, 1.2); },
    cue(L, R, ev, k) {
      if (ev === 'out') gunShed(L, R.mag, cell.salju, cnt(L, 3 * k), 0.045, 0, -0.12, 0, 0.12, driftP(L), 0.8, 1.4, 0, pal.es, 1, 0.08);
      else if (ev === 'in') { gunStamp(L, R, R.mag, cell.embun, 0.13, pal.es, 1.8, 0.6, 0.25); gunStamp(L, R, R.mag, cell.embun, 0.09, pal.es, 1.8, 0.5, 0.25, 0.1, P.stamp, 0.5); }
      else if (ev === 'bolt') spray(L, R, R.port, cell.serpih_es, Math.max(1, cnt(L, 3 * k)), 0.06, 1.2, 2.0, pal.es, P.flip, 0.45, 1.4, 0.5, 0.1, 0, 0.04);
    },
    equip(L, R) { gunRun(L, R, cell.kristal, qn(5, 3), 0.075, pal.es, P.grow, 0.5, 0.05, 1.3, 0.5); v3.copy(R.top); spray(L, R, v3, cell.serpih_es, qn(5, 2), 0.045, 0.6, 1.3, pal.es, P.flip, 0.5, 1.4, 0.5, 0.2, 0.5, 0.01); },
    inspect(L, R) { gunOrbit(L, R, R.muzzle.z * 0.6, cell.salju, 3, 0.055, 0.075, 2.6, pal.es, P.orbit, 1.9, 1.5, 1); gunRun(L, R, cell.kristal, 3, 0.05, pal.es, P.grow, 1.6, 0.2, 1.2, 0.5); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.serpih_es, 3, 0.05, 1.2, 1.8, pal.es, P.flip, 0.45, 1.4); return; }
      const N = qn(7, 4), k = (R.show ? 1.3 : 1) * (1 + 0.18 * tier);
      for (let i = 0; i < N; i++) { const u = i / (N - 1), z = R.top.z + 0.07 + (R.muzzle.z * 0.8 - R.top.z - 0.07) * u, y = R.top.y - 0.032 + (R.muzzle.y + 0.044 - R.top.y) * u, hgt = (0.035 + 0.06 * Math.sin(Math.PI * (0.15 + 0.7 * u))) * k; // mahkota: tinggi di tengah
        L.emit(0, y, z, 0, 0, 0, R.a.x + R.b.x * 0.25, R.a.y + R.b.y * 0.25, R.a.z + (u - 0.5) * 0.5, 0, hgt, 0.5, P.grow, L.rand(), pal.es, 1.3, 1, 0, cell.kristal, 0.78, 0.05 + i * 0.04); }
      v3.copy(R.top).addScaledVector(R.b, 0.02);
      spray(L, R, v3, cell.serpih_es, qn(12, 4), 0.05, 0.8, 1.8, pal.es, P.flip, 0.55, 1.4, 0.5, 0.3, 0.82, 0.008);
      pop(L, v3, cell.kilau4, 0.1 * k, pal.es, 2.4, 0.3, P.glint, 0.8);
      if (tier >= 2) gunRun(L, R, cell.kristal, 4, 0.06 * k, pal.es, P.grow, 0.5, 0.05, 1.3, 0.5, 0, 0.9);
    },
    // "Beku lalu pecah": kristal tumbuh melingkar condong keluar + embun di tanah, kilau menyapu, pecah jadi serpih & salju
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.embun, 4 + 0.5 * tier, pal.es, 1.6, 1.7, P.glow, 0.2);
      growRing(p, 0, cell.kristal, 9, 0.7, 0.8, 1.9, 0.3, pal.es, P.grow, 1.15, 1.2, 0.5, 0, 0.04);
      if (tier >= 1) growRing(p, 0, cell.kristal, 6, 1.25, 0.5, 0.9, 0.45, pal.es, P.grow, 1.0, 1.2, 0.5, 0.2, 0.04, 0.5);
      if (tier >= 2) W.emit(F.cx, p.y, F.cz, 0, 0, 0, 0, 1, 0, 0, 3.0, 0.5, P.grow, 0, pal.es, 1.4, 0, 0, cell.kristal, 1.2, 0.15);
      for (let i = 0; i < 3; i++) wpop(p, 0.6 + i * 0.5, cell.kilau4, 0.7, pal.es, 2.6, 0.3, P.glint, 0.55 + i * 0.1);
      if (F.lod < 2) { burst(p, 0.9, cell.serpih_es, 24, 0.3, 0.5, 2, 5, 1.5, 5, pal.es, P.flip, 0.8, 1.4, -999, 0.5, 1.1, 0.004); burst(p, 1.4, cell.salju, 8, 0.2, 0.3, 0.4, 1.4, 0.2, 1.2, pal.es, P.drift, 1.1, 1.5, p.y, 1, 1.1, 0.02); }
    },
  };

  // ===== Neon Ungu (epik): segi enam, garis neon, glif data, kisi =====
  THEMES.neon = {
    name: 'Neon Ungu', finisher: 'Jadi Kisi', brass: '#b24dff',
    cells: ['segi6', 'garis', 'glif', 'kisi'], cas: null, kn: [cell.kisi, cell.glif, pal.neon, 1.8, P.drop, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.segi6, (ads ? 0.05 : 0.11) * (R.show ? 1.5 : 1), pal.neon, 2.4, 0.12, P.pop);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.garis, 3, R.show ? 0.2 : 0.15, 2.2, 3.4, pal.neon, P.streak, 0.3, 2.4, 0.22, 0.6);
    },
    fireWorld(p, d, n, k, floorY, sp) { for (let i = 0; i < 2; i++) W.emit(p.x, p.y, p.z, d.x * 12 * sp + rr(W, -1.5, 1.5) * sp, d.y * 12 * sp + rr(W, 0, 1.5) * sp, d.z * 12 * sp + rr(W, -1.5, 1.5) * sp, 0, 1, 0, 0, 0.5 * k, 0.16, P.streak, W.rand(), pal.neon, 2.4, 0, 0, cell.garis, 0.4, i * 0.03); if (W.rand() < 0.4) wShed(p, d, 1, cell.glif, 0.16, 0.2, pal.neon, P.bloom, 0.5, k, floorY, sp, 2, 1, 2, 3); },
    impact(p, d, full) { hit(p, d, cell.kisi, 0.36, pal.neon, 2.2, 0.28, P.flickPop); if (full) hit(p, d, cell.segi6, 0.22, pal.neon, 2, 0.3); },
    cue(L, R, ev, k) {
      if (ev === 'out') for (let i = 0; i < cnt(L, 4 * k); i++) pop(L, R.mag, cell.glif, 0.04, pal.neon, 2.2, 0.4, P.bloom, i * 0.08, VZ.set(rr(L, -0.05, 0.05), -0.3, 0));
      else if (ev === 'in') for (let i = 0; i < 3; i++) gunStamp(L, R, R.mag, cell.segi6, 0.05 + 0.03 * i, pal.neon, 2.2, 0.3, 1.9, i * 0.09);
      else if (ev === 'bolt') gunRun(L, R, cell.garis, qn(4, 2), 0.1, pal.neon, P.streak, 0.25, 0.04, 2.4, 0.22, 0, 0, 0.035); // di atas receiver (0,012 = di dalam receiver senjata tanpa optik)
    },
    equip(L, R) { gunRun(L, R, cell.kisi, qn(5, 3), 0.1, pal.neon, P.flickPop, 0.28, 0.07, 2.2, 1, 0, 0, 0.04); },
    inspect(L, R) { for (let k = 0; k < 3; k++) gunRun(L, R, cell.glif, 4, 0.045, pal.neon, P.bloom, 0.45, 0.1, 2.2, 1, 0, k * 0.5, 0.035); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.segi6, 0.07, pal.neon, 2, 0.3, P.glint); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03).addScaledVector(R.a, 0.03), k = R.show ? 1.35 : 1;
      for (let i = 0; i < 3; i++) gunStamp(L, R, p, cell.segi6, (0.06 + 0.026 * i + 0.011 * tier) * k, pal.neon, 2.2, tier ? 0.9 : 0.6, 0.25, 0.05 + i * 0.12); // cincin terbesar beruntun 5 ≤ 22 % tinggi layar (AR)
      gunFan(L, R, p, cell.garis, qn(7, 4), 0.1 * k, R.f0 - 10, R.f1 + 10, 0.3, P.fanFast, 0, 2.4, 0.1, 1, pal.neon, 0.2);
      if (tier >= 2) spray(L, R, p, cell.glif, qn(8, 4), 0.04, 0.5, 1.4, pal.neon, P.bloom, 0.6, 2.2, 1, 0.2, 0.3, 0.05);
    },
    // "Jadi kisi": segi enam membentuk kubah, menyala bergiliran, garis melesat ke atas
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.kisi, 3.4 + 0.4 * tier, pal.neon, 2, 1.5, P.glow, 0.3);
      const N = qn(12, 6), r = 1.1 + 0.1 * tier;
      for (let i = 0; i < N; i++) { // kubah: dua lingkar (bawah 7, atas 5), tiap heks menghadap keluar
        const top = i >= Math.ceil(N * 0.58), n1 = top ? N - Math.ceil(N * 0.58) : Math.ceil(N * 0.58), a = (top ? i - Math.ceil(N * 0.58) : i) / n1 * TAU + (top ? 0.4 : 0), el = top ? 0.95 : 0.35, c = Math.cos(a), s = Math.sin(a), ce = Math.cos(el), se = Math.sin(el);
        W.emit(p.x + c * ce * r, p.y + 0.35 + se * r * 1.25, p.z + s * ce * r, -s, 0, c, -c * se, ce, -s * se, 0, top ? 0.85 : 1.0, 1, P.glow, 0, pal.neon, 2.2, 0, 0.55, cell.segi6, 1.5 - i * 0.03, 0.05 + i * 0.045);
      }
      if (F.lod < 2) for (let i = 0; i < qn(16, 6); i++) { const a = W.rand() * TAU, rd = rr(W, 0.2, 1.0); W.emit(p.x + Math.cos(a) * rd, p.y + rr(W, 0.3, 1.2), p.z + Math.sin(a) * rd, 0, rr(W, 2.5, 5), 0, 0, 1, 0, 0, rr(W, 0.7, 1.1), 0.14, P.streak, W.rand(), pal.neon, 2.4, 0, 0, cell.garis, 0.8, 0.5 + i * 0.04); }
      if (tier >= 1) burst(p, 1.2, cell.glif, 10, 0.22, 0.3, 0.8, 2, 0.5, 2.5, pal.neon, P.bloom, 0.7, 2.2, -999, 1, 0.7, 0.03);
      if (tier >= 2) { stamp(p, 0.07, cell.segi6, 5.2, pal.neon, 2, 0.8, P.ring, 0.15, 0.9); beam(p, 0.1, 5, 0.1, pal.neon, 2, 0.8, 0.8); }
    },
  };

  // ===== Songket Emas (epik): benang emas, bintang delapan, ketupat tenun, kelopak =====
  THEMES.songket = {
    name: 'Songket Emas', finisher: 'Tenun Cahaya', brass: '#f2c25a',
    cells: ['benang', 'bintang8', 'ketupat', 'kelopak'], cas: null, kn: [cell.bintang8, cell.kelopak, pal.songket, 1.8, P.drop, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.bintang8, (ads ? 0.05 : 0.1) * (R.show ? 1.5 : 1), pal.songket, 1.8, 0.2, P.spinPop);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.benang, 2, R.show ? 0.24 : 0.18, 1.8, 2.8, pal.songket, P.ribbon, 0.45, 2, 0.25, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) { W.emit(p.x, p.y, p.z, d.x * 7 * sp + rr(W, -1, 1) * sp, d.y * 7 * sp + rr(W, 0.2, 1.4) * sp, d.z * 7 * sp + rr(W, -1, 1) * sp, 0, 1, 0, 0, 0.6 * k, 0.25, P.ribbon, W.rand(), pal.songket, 2, 0, 0, cell.benang, 0.7); wShed(p, d, 1, cell.kelopak, 0.16, 0.22, pal.songket, P.drift, 1.2, k, floorY, sp, 1, 1); },
    impact(p, d, full) { hit(p, d, cell.ketupat, 0.26, pal.songket, 1.6, 0.4, P.bloomC); if (full) { hit(p, d, cell.bintang8, 0.2, pal.songket, 2, 0.35, P.spinPop, 0.05); ricochet(p, d, cell.kelopak, 2, 0.1, 0.14, pal.songket, P.drop, 0.7, 1, 1); } },
    cue(L, R, ev, k) {
      if (ev === 'out') for (let i = 0; i < cnt(L, 2 * k); i++) L.emit(R.mag.x, R.mag.y, R.mag.z, rr(L, -0.1, 0.1), -0.45, 0, 0, 1, 0, 0, 0.12, 0.25, P.ribbon, L.rand(), pal.songket, 2, 1, 0, cell.benang, 0.6, i * 0.06);
      else if (ev === 'in') for (let i = 0; i < 4; i++) { VZ.copy(R.mag); VZ.z += (i - 1.5) * 0.035; pop(L, VZ, cell.ketupat, 0.045, pal.songket, 1.8, 0.5, P.bloomC, i * 0.06); }
      else if (ev === 'bolt') pop(L, R.port, cell.bintang8, 0.07, pal.songket, 2.2, 0.35, P.spinPop);
    },
    equip(L, R) { gunRun(L, R, cell.ketupat, qn(6, 3), 0.055, pal.songket, P.bloomC, 0.5, 0.06, 1.8, 1, 0, 0, 0.035); },
    inspect(L, R) { for (let i = 0; i < 3; i++) L.emit(0, R.top.y, R.top.z + 0.12, R.b.x * 0.02, 0.05 + 0.03 * i, 0.1, 0, 1, 0, 0, 0.16, 0.25, P.ribbon, L.rand(), pal.songket, 2, 1, 0, cell.benang, 1.6, i * 0.2); gunRun(L, R, cell.ketupat, 4, 0.04, pal.songket, P.bloomC, 0.6, 0.25, 1.8, 1, 0, 0.2, 0.03); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.bintang8, 0.07, pal.songket, 2, 0.3, P.spinPop); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03), k = R.show ? 1.35 : 1;
      for (let i = 0; i < qn(5, 3); i++) pop(L, p, cell.bintang8, (0.05 + 0.006 * i) * k, pal.songket, 2, 0.75, P.spinPop, 0.05 + i * 0.09, VZ.set(R.b.x * 0.05 * (i - 1) + R.a.x * 0.16, R.b.y * 0.05 * (i - 1) + R.a.y * 0.16, 0));
      gunOrbit(L, R, R.muzzle.z * 0.35, cell.benang, 2, 0.14, 0.045, 7, pal.songket, P.helixAdd, 0.9, 2, 0.25, -0.25, 0.05);
      if (tier >= 1) gunRun(L, R, cell.ketupat, qn(6, 3), 0.045 * k, pal.songket, P.bloomC, 0.7, 0.05, 1.8, 1, 0, 0.2, 0.03);
      if (tier >= 2) pop(L, p, cell.bintang8, 0.16 * k, pal.songket, 2.2, 0.8, P.spinPop, 0.45, VZ.set(R.a.x * 0.06, R.a.y * 0.06, 0));
    },
    // "Tenun cahaya": bintang delapan berputar di tanah, benang naik berpilin bertemu jadi bintang yang pecah jadi kelopak
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.bintang8, 3.0 + 0.4 * tier, pal.songket, 1.7, 1.8, P.ring, 0.25);
      helix(p, 0.3, cell.benang, 6 + 2 * tier, 1.0, 2.9, 4.2, 1.0, pal.songket, P.helixAdd, 1.05, 2.2, 0.22, -0.9, 0.05, 0.03);
      if (tier >= 1) growRing(p, 0.1, cell.ketupat, 8, 1.3, 0.5, 0.6, 0, pal.songket, P.grow, 1.2, 1.6, 1, 0.1, 0.05);
      wpop(p, 3.1, cell.bintang8, 1.2 + 0.3 * tier, pal.songket, 2.4, 0.6, P.spinPop, 0.85);
      if (F.lod < 2) { v2.set(p.x, p.y + 3.1, p.z); burst(v2, 0, cell.kelopak, 12 + 4 * tier, 0.26, 0.36, 0.8, 2.4, 0.2, 1.8, pal.songket, P.drift, 1.0, 1.2, p.y, 1, 1.1, 0.01); }
      if (tier >= 2) beam(p, 0.1, 5, 0.12, pal.emas, 1.6, 1.2, 0.3);
    },
  };

  // ===== Pamor Keris (epik): garis pamor, sulur asap tuah, cincin mendak. Tanpa gambar bilah. =====
  THEMES.keris = {
    name: 'Pamor Keris', finisher: 'Asap Tuah', brass: '#3c4650',
    cells: ['pamor', 'sulur', 'mendak', 'cincin', 'lidah_api'], cas: null, kn: [cell.mendak, cell.sulur, pal.keris, 1.6, P.rise, 0.5],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      gunUp(L, R.muzzle, R.a.x, R.a.y, R.a.z + 0.2, cell.sulur, (ads ? 0.05 : 0.11) * (R.show ? 1.5 : 1), pal.keris, P.tongue, 0.32, 2);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.pamor, 2, R.show ? 0.22 : 0.17, 1.8, 2.8, pal.keris, P.ribbon, 0.42, 2.2, 0.25, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) { W.emit(p.x + d.x * 0.6 * sp, p.y, p.z + d.z * 0.6 * sp, d.x * 1.5 * sp, 0.9 * sp + 0.2, d.z * 1.5 * sp, 0, 1, 0, 0, 0.4 * k, 0.5, P.tongue, W.rand(), pal.keris, 1.8, 0, 0, cell.sulur, 0.9); },
    impact(p, d, full) { hit(p, d, cell.cincin, 0.32, pal.keris, 1.8, 0.4); if (full) W.emit(p.x - d.x * 0.05, p.y, p.z - d.z * 0.05, 0, 0, 0, 0, 1, 0, 0, 0.4, 0.5, P.tongue, W.rand(), pal.keris, 1.8, 0, 0, cell.sulur, 0.8); },
    cue(L, R, ev, k) {
      if (ev === 'out') gunUp(L, R.mag, R.b.x * 0.3, -1, 0, cell.sulur, 0.1, pal.keris, P.tongue, 0.6, 2);
      else if (ev === 'in') { gunStamp(L, R, R.mag, cell.mendak, 0.07, pal.keris, 2, 0.5, 2.4); gunStamp(L, R, R.mag, cell.cincin, 0.1, pal.keris, 1.8, 0.4, 0.3, 0.2, P.ring); }
      else if (ev === 'bolt') gunRun(L, R, cell.pamor, qn(4, 2), 0.11, pal.keris, P.streak, 0.3, 0.05, 2.2, 0.25, 0, 0, 0.035);
    },
    equip(L, R) { gunOrbit(L, R, R.top.z + 0.05, cell.sulur, 3, 0.1, 0.055, 7, pal.keris, P.helixAdd, 0.7, 2, 0.5, R.muzzle.z * 0.75, 0, -0.05, 0.08); },
    inspect(L, R) { for (let i = 0; i < 2; i++) gunRun(L, R, cell.sulur, 2, 0.1, pal.keris, P.tongue, 1.5, 0.3, 1.8, 0.5, 0, i * 0.5, 0, 0.2 + i * 0.2, 0.8); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { gunUp(L, R.muzzle, R.b.x, 0.6, 0, cell.sulur, 0.07, pal.keris, P.tongue, 0.5, 2); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03), k = R.show ? 1.35 : 1;
      gunRun(L, R, cell.sulur, qn(5, 3), (0.1 + 0.02 * tier) * k, pal.keris, P.tongue, 1.0, 0.07, 2, 0.5, 0, 0.05);
      gunStamp(L, R, p, cell.mendak, 0.11 * k, pal.keris, 2.2, 0.95, 0.3, 0.05); gunStamp(L, R, p, cell.mendak, 0.16 * k, pal.keris, 1.6, 0.5, 0.5, 0.45, P.ring);
      if (tier >= 1) gunOrbit(L, R, R.top.z, cell.sulur, 3, 0.09, 0.05, 6, pal.keris, P.helixAdd, 0.9, 2, 0.5, R.muzzle.z * 0.6, 0.2, 0, 0.1);
      if (tier >= 2) gunUp(L, R.muzzle, R.a.x, R.a.y, R.a.z, cell.lidah_api, 0.12 * k, pal.keris, P.tongue, 1.0, 2.2, 0.5, 0.2);
    },
    // "Asap tuah": sulur naik berpilin mengelilingi korban, bertemu di 2,5 m jadi cincin pamor yang beriak mendatar
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.mendak, 2.6 + 0.4 * tier, pal.keris, 1.6, 1.6, P.ring, 0.3);
      helix(p, 0.2, cell.sulur, 10 + 2 * tier, 1.05, 2.3, 3.6, 1.05, pal.keris, P.helix, 1.15, 1.5, 0.5, -0.8, 0, 0.035); // potong (bukan aditif): tetap terbaca di depan dinding terang
      for (let i = 0; i < 2 + tier; i++) stamp(p, 2.55, cell.cincin, 3.4 + 0.8 * i, pal.keris, 2, 0.75, P.stamp, 0.1, 1.0 + i * 0.16);
      stamp(p, 2.57, cell.mendak, 1.5, pal.keris, 2.2, 0.8, P.stamp, 0.2, 0.95);
      if (F.lod < 2) for (let i = 0; i < qn(6, 2); i++) W.emit(p.x + rr(W, -0.5, 0.5), p.y + 2.4, p.z + rr(W, -0.5, 0.5), 0, 0.5, 0, 0, 1, 0, 0, rr(W, 0.7, 1.0), 0.5, P.tongue, W.rand(), pal.keris, 1.6, 0, 0, cell.sulur, 0.8, 1.05 + i * 0.05);
      if (tier >= 2) W.emit(p.x, p.y + 0.4, p.z, 0, 0, 0, 0, 1, 0, 0, 2.6, 0.5, P.tongue, 0, pal.keris, 1.8, 0, 0, cell.lidah_api, 1.3, 0.2);
    },
  };

  // ===== Badai Petir (epik): kilat, busur bercabang, awan badai =====
  // gugus awan badai: 3–5 gumpal kumulus bertumpuk [ox, oy (× s: kanan, atas), skala, asp, fz (× 0,12·s ke depan)] — besar di
  // tengah, dua mengapit lebih rendah, satu di puncak, satu di belakang-atas; geser depan-belakang (0,15 m pada s 1,25)
  // supaya tidak pipih. Billboard tanpa putar (bloomC), naik pelan vy. r/u/f = sumbu kanan/atas/depan (ruang jangkar `an`).
  const CLOUD = [[0, 0, 1, 1.3, 0], [-0.62, -0.16, 0.72, 1.25, 1], [0.64, -0.12, 0.76, 1.35, -1], [0.08, 0.42, 0.66, 1.2, 0.5], [-0.28, 0.26, 0.6, 1.25, -1]];
  function cloud(L, x, y, z, r, u, f, s, n, life, gain, dl, an, vy) {
    for (let i = 0; i < n; i++) {
      const c = CLOUD[i], o = c[0] * s, h = c[1] * s, d = c[4] * 0.12 * s;
      L.emit(x + r.x * o + u.x * h + f.x * d, y + r.y * o + u.y * h + f.y * d, z + r.z * o + u.z * h + f.z * d, u.x * vy, u.y * vy, u.z * vy, 0, 1, 0, 0, s * c[2], c[3], P.bloomC, L.rand(), pal.petir, gain, an, 0, cell.awan, life - i * 0.03, dl + i * 0.03);
    }
  }
  const UP = new THREE.Vector3(0, 1, 0), FR = new THREE.Vector3(), SD = new THREE.Vector3();
  THEMES.petir = {
    name: 'Badai Petir', finisher: 'Disambar', brass: '#8f9cff',
    cells: ['kilat', 'cabang', 'awan', 'cincin'], cas: [cell.cabang, pal.petir, 0.06, P.flickPop, 3, 0.5], kn: [cell.cincin, cell.cabang, pal.petir, 1.8, P.flip, 0.5],
    fire(L, R, n) {
      const ads = R.ads > 0.5, k = (ads ? 0.5 : 1) * (R.show ? 1.5 : 1);
      for (let i = 0; i < 2; i++) pop(L, R.muzzle, cell.kilat, rr(L, 0.1, 0.15) * k, pal.petir, 3, 0.16, P.flickPop, i * 0.03, ZERO, 0.5, rr(L, -2.2, 0.4));
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      pop(L, R.muzzle, cell.cabang, 0.16 * k, pal.petir, 2.6, 0.22, P.flickPop, 0.02, ZERO, 0.5, rr(L, -1.8, -0.4));
    },
    fireWorld(p, d, n, k, floorY, sp) { W.emit(p.x, p.y, p.z, 0, 0, 0, d.x + rr(W, -0.15, 0.15), d.y + rr(W, -0.05, 0.2) + (sp < 1 ? 0.8 : 0), d.z + rr(W, -0.15, 0.15), 0, rr(W, 0.5, 0.9) * k * (sp < 1 ? 0.5 : 1), 0.4, P.flick, W.rand(), pal.petir, 3, 0, 0, cell.cabang, 0.16); },
    impact(p, d, full) { const n = full ? 4 : 2; for (let i = 0; i < n; i++) hit(p, d, cell.cabang, 0.36, pal.petir, 2.8, 0.26, P.flickPop, i * 0.02, 0.5); hit(p, d, cell.cincin, 0.28, pal.petir, 1.6, 0.3); },
    cue(L, R, ev, k) {
      if (ev === 'out') for (let i = 0; i < 2; i++) pop(L, R.mag, cell.cabang, 0.09, pal.petir, 2.8, 0.3, P.flickPop, i * 0.05, ZERO, 0.5, Math.PI + rr(L, -0.6, 0.6));
      else if (ev === 'in') { VZ.copy(R.mag); VZ.y -= 0.04; for (let i = 0; i < 2; i++) gunUp(L, VZ, R.b.x * 0.2 * (i ? 1 : -1), 1, 0, cell.kilat, 0.1, pal.petir, P.flick, 0.3, 3, 0.5, i * 0.04); }
      else if (ev === 'bolt') pop(L, R.port, cell.cabang, 0.1, pal.petir, 2.8, 0.3, P.flickPop, 0, ZERO, 0.5, -1.2);
    },
    equip(L, R) { gunRun(L, R, cell.kilat, qn(3, 2), 0.13, pal.petir, P.flickPop, 0.3, 0.12, 3, 0.5, 0, 0, 0.05); gunRun(L, R, cell.cabang, 3, 0.1, pal.petir, P.flickPop, 0.3, 0.1, 2.6, 0.5, 0, 0.05, 0.03); },
    inspect(L, R) { VZ.copy(R.top); VZ.y += 0.06; cloud(L, VZ.x, VZ.y, VZ.z, R.b, R.a, R.c, 0.034, 4, 2.0, 0.6, 0, 1, 0.004); for (let i = 0; i < 3; i++) gunUp(L, R.top, rr(L, -0.15, 0.15), 1, rr(L, -0.2, 0.2), cell.kilat, 0.08, pal.petir, P.flick, 0.14, 3, 0.5, 0.5 + i * 0.5); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.cabang, 0.08, pal.petir, 2.6, 0.3, P.flickPop, 0, ZERO, 0.5, -1); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03), k = R.show ? 1.35 : 1, hgt = 0.11 * k;
      VZ.copy(p).addScaledVector(R.a, hgt + 0.02 * k);
      cloud(L, VZ.x, VZ.y, VZ.z, R.b, R.a, R.c, 0.042 * k, tier === 2 ? 5 : 4, tier === 2 ? 1.3 : 1.0, 0.6, 0, 1, 0.006 * k);
      for (let i = 0; i < 1 + 2 * Math.min(1, tier) ; i++) gunUp(L, p, R.a.x + rr(L, -0.2, 0.2), R.a.y, R.a.z + rr(L, -0.2, 0.2), cell.kilat, hgt, pal.petir, P.flick, 0.22, 3.2, 0.5, 0.3 + i * 0.25);
      gunRun(L, R, cell.cabang, qn(4, 2), 0.09 * k, pal.petir, P.flickPop, 0.3, 0.05, 2.8, 0.5, 0, 0.32, 0.03, 0.3, 1);
      if (tier >= 2) gunOrbit(L, R, R.muzzle.z * 0.5, cell.cabang, 4, 0.1, 0.05, 5, pal.petir, P.orbit, 1.2, 2.6, 0.5, 0, 0.3);
    },
    // "Disambar": gugus awan terbentuk 3 m di atas korban, kilat menyambar tiga kedip, cabang merayap di tanah
    finisher(p, F, tier) {
      const top = 3.0; // pusat gugus; puncaknya ±3,9 m, masih masuk bingkai kamera lobi
      cloud(W, p.x, p.y + top, p.z, SD.set(F.sx, 0, F.sz), UP, FR.set(-F.bx, 0, -F.bz), 1.25, tier ? 5 : 4, 1.6, 0.5, 0, 0, 0.12);
      const strike = (ox, oz, dl, sz = 0.42) => { W.emit(p.x + ox, p.y, p.z + oz, 0, 0, 0, rr(W, -0.06, 0.06), 1, rr(W, -0.06, 0.06), 0, top - 0.2, sz, P.flick, W.rand(), pal.petir, 3.4, 0, 0, cell.kilat, 0.5, dl); stamp(v2.set(p.x + ox, p.y, p.z + oz), 0.06, cell.cincin, 2.6, pal.petir, 2.4, 0.4, P.ring, 0.1, dl); };
      strike(0, 0, 0.4);
      if (tier >= 1) { strike(F.sx * 0.9, F.sz * 0.9, 0.62, 0.3); strike(-F.sx * 0.9, -F.sz * 0.9, 0.78, 0.3); }
      if (tier >= 2) strike(0, 0, 1.0, 0.5);
      wpop(p, 1.0, cell.cincin, 1.6, pal.petir, 3, 0.25, P.bloom, 0.4);
      for (let i = 0; i < qn(6, 3); i++) { const a = i / 6 * TAU + 0.3, c = Math.cos(a), s = Math.sin(a); W.emit(p.x + c * 0.25, p.y + 0.06, p.z + s * 0.25, s, 0, -c, c, 0, s, 0, rr(W, 1.3, 1.9), 0.5, P.flick, W.rand(), pal.petir, 2.8, 0, 0, cell.cabang, 0.55, 0.42); }
      if (F.lod < 2) burst(p, 0.4, cell.cabang, 6, 0.3, 0.45, 1.5, 3, 1, 3, pal.petir, P.flip, 0.5, 2.6, -999, 0.5, 0.42, 0.01);
    },
  };

  // ===== Holografik (epik): segitiga foil, bingkai C/M/Y, prisma, garis spektrum =====
  THEMES.holo = {
    name: 'Holografik', finisher: 'Glitch', brass: '#c8d8ff',
    cells: ['segitiga', 'garis', 'bingkai', 'prisma', 'cincin'], cas: [cell.segitiga, pal.spektrum, 0.045, P.dropVm, 3, 1], kn: [cell.cincin, cell.segitiga, pal.spektrum, 1.8, P.flip, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.prisma, (ads ? 0.05 : 0.11) * (R.show ? 1.5 : 1), pal.spektrum, 2, 0.12, P.pop);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.segitiga, 3, R.show ? 0.1 : 0.075, 1.6, 2.6, pal.spektrum, P.spinPop, 0.42, 1.8, 1, 0.4);
      spray(L, R, R.muzzle, cell.garis, 1, 0.16, 2.4, 3.2, HOLO[n % 3], P.streak, 0.3, 1.3, 0.22, 0.6);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 2, cell.segitiga, 0.16, 0.22, pal.spektrum, P.flip, 0.8, k, floorY, sp, 1.6, 1, 3, 5.5, 0.6, 1.8); },
    impact(p, d, full) { hit(p, d, cell.prisma, 0.3, pal.spektrum, 2, 0.4); if (full) ricochet(p, d, cell.segitiga, 3, 0.1, 0.14, pal.spektrum, P.flip, 0.6, 1.6, 1); },
    cue(L, R, ev, k) {
      if (ev === 'out') gunStamp(L, R, R.mag, cell.bingkai, 0.05, pal.holoC, 1.2, 0.4, 2.6);
      else if (ev === 'in') for (let i = 0; i < 3; i++) { VZ.copy(R.mag).addScaledVector(R.b, (i - 1) * 0.012); gunStamp(L, R, VZ, cell.bingkai, 0.1, HOLO[i], 1.2, 0.4, 0.5, i * 0.06, P.stamp); }
      else if (ev === 'bolt') gunRun(L, R, cell.garis, qn(5, 3), 0.1, pal.spektrum, P.streak, 0.25, 0.04, 2.2, 0.22, 0, 0, 0.035);
    },
    equip(L, R) { for (let i = 0; i < 3; i++) { VZ.copy(R.top).addScaledVector(R.b, 0.03); VZ.z -= 0.08; gunStamp(L, R, VZ, cell.bingkai, 0.16, HOLO[i], 1.2, 0.5, 2.4 - 0.5 * i, i * 0.07); } },
    inspect(L, R) { gunOrbit(L, R, R.muzzle.z * 0.6, cell.prisma, 3, 0.065, 0.08, 2.6, pal.spektrum, P.orbit, 1.9, 1.8, 1); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.prisma, 0.07, pal.spektrum, 2, 0.3, P.glint); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03), k = R.show ? 1.35 : 1, N = qn(7, 4), f0 = tier === 2 ? R.f0 - 60 : R.f0, f1 = tier === 2 ? R.f1 + 30 : R.f1;
      for (let j = 0; j <= Math.min(1, tier); j++) for (let i = 0; i < N; i++) { const u = i / (N - 1), th = (f0 + (f1 - f0) * u) * D2R; L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, 0, (0.11 - 0.035 * j) * k, 0.24, P.fan, Math.abs(u - 0.5) * 2, HOLO[(i + j) % 3], 1.3, 1, th, cell.garis, 0.9, 0.05 + j * 0.12 + i * 0.02); }
      spray(L, R, p, cell.segitiga, qn(5, 3), 0.05, 0.6, 1.4, pal.spektrum, P.spinPop, 0.6, 1.8, 1, 0.2, 0.2, 0.05);
      pop(L, p, cell.prisma, 0.08 * k, pal.spektrum, 2.2, 0.8, P.glint, 0.05);
    },
    // "Glitch": tiga bingkai C/M/Y bergetar, runtuh jadi satu garis mendatar, cincin spektrum, segitiga beterbangan
    finisher(p, F, tier) {
      stamp(p, 0.05, cell.cincin, 3.4 + 0.5 * tier, pal.spektrum, 1.8, 1.0, P.ring, 0.1, 0.72);
      for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.16; W.emit(p.x + F.sx * o, p.y + 0.1, p.z + F.sz * o, 0, 0, 0, F.sx * (i - 1) * 0.04, 1, F.sz * (i - 1) * 0.04, 0, 2.1 + 0.2 * tier, 0.9, P.flick, W.rand(), HOLO[i], 1.2, 0, 0, cell.bingkai, 0.72, i * 0.05); }
      for (let i = 0; i < 3; i++) W.emit(p.x - F.sx * 1.4, p.y + 1.05 + (i - 1) * 0.03, p.z - F.sz * 1.4, 0, 0, 0, F.sx, 0, F.sz, 0, 2.8 + 0.4 * tier, 0.05, P.beam, 0, HOLO[i], 1.5, 0, 0, cell.garis, 0.5, 0.7 + i * 0.03);
      if (F.lod < 2) burst(v2.set(p.x, p.y + 1.05, p.z), 0, cell.segitiga, 16 + 6 * tier, 0.24, 0.36, 1.5, 4, 0.5, 4, pal.spektrum, P.flip, 0.8, 1.8, -999, 1, 0.78, 0.004);
      if (tier >= 1) for (let i = 0; i < 3; i++) wpop(p, 1.1, cell.prisma, 0.9, pal.spektrum, 2.2, 0.5, P.flickPop, 0.2 + i * 0.15, 0, 1, 0);
      if (tier >= 2) { stamp(p, 0.07, cell.bingkai, 4.6, pal.holoM, 1.2, 0.9, P.stamp, 0.3, 0.8); beam(p, 0.1, 5, 0.1, pal.spektrum, 1.8, 0.8, 0.8); }
    },
  };

  // ===== Mutiara Laut (epik): kerang, gelembung, riak, ombak, butir mutiara =====
  THEMES.mutiara = {
    name: 'Mutiara Laut', finisher: 'Pusaran Mutiara', brass: '#f7d6e2',
    cells: ['kerang', 'gelembung', 'cincin2', 'ombak', 'butir'], cas: [cell.butir, pal.mutiara, 0.035, P.dropVm, 3, 1], kn: [cell.cincin2, cell.gelembung, pal.mutiara, 1.8, P.rise, 1],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.cincin2, (ads ? 0.05 : 0.11) * (R.show ? 1.5 : 1), pal.mutiara, 2, 0.2, P.bloom);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.gelembung, 2, R.show ? 0.1 : 0.07, 0.8, 1.5, pal.mutiara, P.bloom, 0.55, 1.6, 1, 0.3);
      if (!R.auto || (n & 3) === 0) spray(L, R, R.muzzle, cell.kerang, 1, R.show ? 0.1 : 0.075, 1.6, 2.4, pal.mutiara, P.flip, 0.5, 1, 1, 0.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 2, cell.gelembung, 0.16, 0.26, pal.mutiara, P.rise, 1.1, k, -999, sp, 1.6, 1, 2, 3.5, 0.2, 0.8); },
    impact(p, d, full) { hit(p, d, cell.cincin2, 0.3, pal.mutiara, 1.8, 0.4); hit(p, d, cell.cincin2, 0.5, pal.mutiara, 1.3, 0.45, P.bloom, 0.1); if (full) ricochet(p, d, cell.butir, 3, 0.07, 0.1, pal.mutiara, P.drop, 0.6, 1.4, 1); },
    cue(L, R, ev, k) {
      if (ev === 'out') gunShed(L, R.mag, cell.gelembung, cnt(L, 2 * k), 0.045, 0, 0.12, 0, 0.05, P.bloom, 0.7, 1.6, 0, pal.mutiara, 1, 0.1);
      else if (ev === 'in') { gunFan(L, R, R.mag, cell.kerang, 2, 0.07, 35, -35, 0.25, P.fanFast, 0, 1.2, 0, -1, pal.mutiara, 1); pop(L, R.mag, cell.butir, 0.035, pal.mutiara, 2.4, 0.4, P.glint, 0.1); }
      else if (ev === 'bolt') { gunStamp(L, R, R.port, cell.cincin2, 0.1, pal.mutiara, 1.8, 0.4, 0.2, 0, P.ring); }
    },
    equip(L, R) { gunFan(L, R, R.top, cell.kerang, 2, 0.1, -32, 32, 0.4, P.fanFast, 0, 1.2, 0, 1, pal.mutiara, 1); VZ.copy(R.top).addScaledVector(R.a, 0.05); pop(L, VZ, cell.butir, 0.05, pal.mutiara, 2.6, 0.5, P.glint, 0.15); },
    inspect(L, R) { gunOrbit(L, R, R.muzzle.z * 0.6, cell.gelembung, 3, 0.055, 0.08, 2.4, pal.mutiara, P.orbit, 1.9, 1.5, 1); },
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.gelembung, 2, 0.05, 0.8, 1.4, pal.mutiara, P.bloom, 0.5, 1.6, 1); return; }
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03), k = R.show ? 1.35 : 1;
      const shell = (q0, sz, dl) => { gunFan(L, R, q0, cell.kerang, 2, sz, -38, 38, 0.8, P.fan, 0, 1.3, dl, 1, pal.mutiara, 1);
        VZ.set(R.a.x * 0.12, R.a.y * 0.12, R.a.z * 0.12); pop(L, q0, cell.butir, sz * 0.42, pal.mutiara, 2.6, 0.55, P.bloom, dl + 0.2, VZ);
        v2.copy(q0).addScaledVector(R.a, 0.075); for (let i = 0; i < 3; i++) gunStamp(L, R, v2, cell.cincin2, sz * (0.9 + 0.45 * i), pal.mutiara, 1.8, 0.42, 0.2, dl + 0.72 + i * 0.09, P.ring); };
      shell(p, 0.09 * k, 0.05);
      if (tier >= 1) gunRun(L, R, cell.ombak, qn(4, 2), 0.035 * k, pal.laut, P.grow, 0.6, 0.08, 1.2, 2, 0, 0.2);
      if (tier >= 2) { shell(v1.copy(p).setZ(p.z - 0.09), 0.065 * k, 0.2); shell(v1.copy(p).setZ(p.z + 0.07), 0.065 * k, 0.32); }
    },
    // "Pusaran mutiara": riak di tanah, ombak melingkar naik lalu pecah, kerang membuka melepas mutiara cahaya
    finisher(p, F, tier) {
      for (let i = 0; i < 3; i++) stamp(p, 0.05, cell.cincin2, 4.4 + 0.4 * tier, pal.mutiara, 1.7, 0.9, P.ring, 0.1, i * 0.22);
      growRing(p, 0, cell.ombak, 6 + 2 * tier, 1.3, 0.7, 0.95, 0.15, pal.laut, P.grow, 1.0, 1.2, 1.8, 0.05, 0.04); // ombak toska melingkar (bukan pastel: dulu menyatu jadi gundukan pucat)
      const y = p.y + 1.6;
      wFan(F, 0, 0, y, cell.kerang, pal.mutiara, 2, 1.4 + 0.2 * tier, 1.4 + 0.2 * tier, -40, 40, 0.3, 1.2, 1.2, false, 1, 1.6, 0);
      W.emit(F.cx, y + 0.5, F.cz, 0, 2.6, 0, 0, 1, 0, 0, 0.55 + 0.1 * tier, 1, P.bloom, 0, pal.mutiara, 3, 0, 0, cell.butir, 1.2, 0.6);
      beam(v2.set(F.cx, p.y, F.cz), 2.0, 4.5, 0.1, pal.mutiara, 1.6, 0.9, 0.7);
      if (F.lod < 2) { burst(p, 0.6, cell.gelembung, 12 + 4 * tier, 0.2, 0.36, 0.3, 1.4, 1, 2.6, pal.mutiara, P.rise, 1.1, 1.6, -999, 1, 0.5, 0.03); burst(p, 1.0, cell.butir, 8, 0.1, 0.15, 1, 2.5, 2, 4, pal.mutiara, P.drop, 0.8, 1.6, -999, 1, 1.0, 0.01); }
      if (tier >= 2) helix(p, 0.3, cell.gelembung, 10, 1.6, 1.6, 3, 0.3, pal.mutiara, P.orbit, 1.4, 1.6, 1, 0, 0.2, 0.03);
    },
  };

  // ===== Kayon Blencong (legendaris, M3a): daun kerawang (tatah), percik ambar, siluet gunungan abstrak (tanpa gapura, hewan,
  // atau wajah; §4.5). Pahlawan = preset `hero` (tumbuh dari pangkal, ayun kiri-kanan dua kali, diam, larut dari pucuk) =====
  THEMES.kayon = {
    name: 'Kayon Blencong', finisher: 'Tancep Kayon', brass: '#d6a446',
    cells: ['tatah', 'gunungan', 'garis', 'kilau4', 'cincin', 'butir'], cas: [cell.tatah, pal.kayon, 0.05, P.dropVm, 3, 0.5], kn: [cell.tatah, cell.tatah, pal.kayon, 1.6, P.drift, 0.5],
    fire(L, R, n) {
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.05 : 0.1) * (R.show ? 1.5 : 1), pal.kayon, 2.6, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU); // pijar blencong
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.garis, 2, R.show ? 0.18 : 0.14, 2.2, 3.2, pal.kayon, P.streak, 0.26, 2.4, 0.22, 0.6); // percik ambar
      if (!R.auto || (n & 3) === 0) spray(L, R, R.muzzle, cell.tatah, 1, R.show ? 0.12 : 0.09, 1.4, 2.2, pal.kayon, P.flip, 0.55, 1.3, 0.5, 0.4); // satu daun tatah terlempar
    },
    fireWorld(p, d, n, k, floorY, sp) {
      wShed(p, d, 1, cell.tatah, 0.18, 0.24, pal.kayon, P.drift, 1.3, k, floorY, sp, 1.4);
      if (W.rand() < 0.5) W.emit(p.x, p.y, p.z, d.x * 10 * sp, d.y * 10 * sp + 0.5, d.z * 10 * sp, 0, 1, 0, 0, 0.4 * k, 0.16, P.streak, 0, pal.kayon, 2.4, 0, 0, cell.garis, 0.35);
    },
    impact(p, d, full) { hit(p, d, cell.tatah, 0.3, pal.kayon, 2.0, 0.42, P.bloom, 0, 0.5); if (full) ricochet(p, d, cell.garis, 3, 0.12, 0.18, pal.kayon, P.streak, 0.3, 2.2, 0.2); },
    cue(L, R, ev, k) { // ketukan kayu (bunyi) + kipas lima daun tatah
      if (ev === 'out') gunShed(L, R.mag, cell.tatah, cnt(L, 2 * k), 0.06, 0, -0.22, 0, 0.15, dropP(L), 0.6, 1.3, 0, pal.kayon, 0.5);
      else if (ev === 'in') { gunFan(L, R, R.mag, cell.tatah, 5, 0.07, -55, -165, 0.32, P.fanFast, 0, 1.4, 0, -1, pal.kayon); pop(L, R.mag, cell.kilau4, 0.05, pal.kayon, 2.4, 0.3, P.glint, 0.08); }
      else if (ev === 'bolt') { pop(L, R.port, cell.tatah, 0.07, pal.kayon, 2.0, 0.35, P.spinPop); spray(L, R, R.port, cell.garis, 2, 0.08, 1.2, 1.8, pal.kayon, P.streak, 0.25, 2.2, 0.22, 0.1, 0, 0.03); }
    },
    equip(L, R) { gunFan(L, R, R.top, cell.tatah, qn(5, 3), 0.1, R.f0, R.f1, 0.42, P.fanFast, 0, 1.4, 0, 1, pal.kayon); pop(L, R.top, cell.kilau4, 0.07, pal.kayon, 2.4, 0.4, P.glint, 0.1); },
    inspect(L, R) { // bayang daun kerawang berombak sepanjang laras + pijar blencong di atas receiver
      gunRun(L, R, cell.tatah, qn(5, 3), 0.1, pal.kayon, P.wave, 0.7, 0.13, 1.3, 0.5, 0, 0.1, 0);
      VZ.copy(R.top).addScaledVector(R.a, 0.04); pop(L, VZ, cell.kilau4, 0.06, pal.kayon, 2.6, 1.6, P.glint, 0.3);
    },
    // kill di senjata: bayang daun kerawang berkibar di atas receiver; beruntun ≥ 5: gunungan kecil tegak di atasnya
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.tatah, 2, 0.06, 1.2, 1.8, pal.kayon, P.flip, 0.45, 1.3); return; }
      const N = qn([5, 7, 9][tier] + (head && tier < 2 ? 2 : 0), 4), len = R.show ? [0.11, 0.12, 0.13][tier] : [0.085, 0.095, 0.105][tier];
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.025);
      gunFan(L, R, p, cell.tatah, N, len, R.f0, R.f1, 0.95, P.fan, 0.3, 1.4, 0.05, 1, pal.kayon);
      if (tier >= 1) gunFan(L, R, p, cell.tatah, qn(4, 2), len * 0.62, R.f0 + 10, R.f1 - 12, 0.95, P.fan, 0, 1.5, 0.12, 1, pal.kayon);
      if (tier >= 2) L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, 0, R.show ? 0.2 : 0.15, 0.5, P.hero, L.rand(), pal.kayon, 1.5, 1, 0, cell.gunungan, 1.5, 0.15);
      pop(L, p, cell.kilau4, 0.05 + 0.012 * tier, pal.kayon, 2.6, 0.5, P.glint, 0.05);
      spray(L, R, p, cell.garis, qn(4, 2), 0.08, 1.0, 1.8, pal.kayon, P.streak, 0.3, 2.4, 0.22, 0.2, 0.1, 0.03);
    },
    // "Tancep Kayon": gunungan 2,8 m tumbuh di belakang korban, berkibar kiri-kanan dua kali, ditancapkan (dentum kayu ±1,3 dtk),
    // larut dari pucuk jadi 12 daun tatah; pendar ambar blencong = dua cakram aditif di belakangnya (tampak di tepi & menembus
    // lubang tatahan). Beruntun ≥ 3: dua kayon pengapit 2 m.
    finisher(p, F, tier) {
      const kayon = (ox, back, size, dl, leaves) => {
        const x = F.cx + F.sx * ox + F.bx * back, z = F.cz + F.sz * ox + F.bz * back;
        // cahaya blencong di belakang: cakram ambar besar redup + cakram kecil terang di tengah badan (kelir yang disinari lampu)
        W.emit(x + F.bx * 0.35, p.y + size * 0.55, z + F.bz * 0.35, F.sx, 0, F.sz, 0, 1, 0, 0, size * 1.2, 1, P.glow, 0, pal.kayon, 0.9, 0, 0.6, cell.butir, 2.3 - dl, dl + 0.1);
        W.emit(x + F.bx * 0.3, p.y + size * 0.6, z + F.bz * 0.3, F.sx, 0, F.sz, 0, 1, 0, 0, size * 0.62, 1, P.glow, 0, pal.kayon, 1.5, 0, 0.6, cell.butir, 2.2 - dl, dl + 0.15);
        W.emit(x, p.y, z, F.sx, 0, F.sz, 0, 1, 0, 0, size, 0.5, P.hero, W.rand(), pal.kayon, 1.5, 0, 0, cell.gunungan, 2.4 - dl, dl);
        if (F.lod < 2) for (let i = 0, n = qn(leaves, 3); i < n; i++) {
          const u = n > 1 ? i / (n - 1) : 0.5, y = p.y + size * (0.42 + 0.52 * u), s = rr(W, -1, 1);
          W.emit(x + F.sx * s * size * 0.16, y, z + F.sz * s * size * 0.16, F.sx * s * 0.8 - F.bx * 0.3, rr(W, 0.1, 0.6), F.sz * s * 0.8 - F.bz * 0.3, rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), 0, rr(W, 0.24, 0.34) * size / 2.8, 0.5, P.drift, W.rand(), pal.kayon, 1.4, 0, p.y, cell.tatah, rr(W, 1.1, 1.5), dl + 1.78 + 0.46 * (0.7 - 0.52 * u)); // lepas saat garis larut (dari pucuk) melewati tingginya
        }
      };
      const dk = Math.max(1, Math.sqrt(dist2(p)) / 50); // siluet pahlawan ≥ 3,5 % tinggi layar sampai 60 m (aturan rancangan §1.1)
      kayon(0, 0, 2.8 * dk, 0.02, 12);
      if (tier >= 1) { kayon(-1.3 * dk, 0.3, 2.0 * dk, 0.16, 4); kayon(1.3 * dk, 0.3, 2.0 * dk, 0.2, 4); }
      stamp(v2.set(F.cx, p.y, F.cz), 0.05, cell.cincin, 2.2 + 0.5 * tier, pal.kayon, 1.6, 0.7, P.ring, 0.15, 1.3); // ditancapkan
      if (F.lod < 2) for (let i = 0; i < qn(4 + 2 * tier, 2); i++) { const a = rr(W, -1.2, 1.2); W.emit(F.cx, p.y + 0.08, F.cz, F.sx * Math.sin(a) * 2.5, Math.cos(a) * 2.2 + 0.6, F.sz * Math.sin(a) * 2.5, 0, 1, 0, 0, 0.36, 0.16, P.streak, 0, pal.kayon, 2.4, 0, 0, cell.garis, 0.4, 1.3 + i * 0.02); }
    },
  };

  // ===== Loreng Maung (epik, M3a): cakar tiga sabetan + jumbai bulu; jingga doff (kartu cakar berinti jingga-putih) =====
  // sabetan = kartu lesat `streak` (pengganti preset `slash`: NP penuh) yang bergerak pelan searah sabetan: "lap" masuk 0,04 dtk,
  // larut dari ujung. (x, y, z) = titik tengah sabetan, (ux, uy, uz) = arah satuan, sp = laju (m/dtk di ruang jangkar)
  const slash = (L, x, y, z, ux, uy, uz, size, gain, life, delay, an, sp, asp = 0.8) => L.emit(x + ux * size * 0.5, y + uy * size * 0.5, z + uz * size * 0.5, ux * sp, uy * sp, uz * sp, 0, 1, 0, 0, size, asp, P.streak, 0, pal.maung, gain, an, 0, cell.cakar, life, delay);
  const D1 = new THREE.Vector3(), D2 = new THREE.Vector3();
  THEMES.maung = {
    name: 'Loreng Maung', finisher: 'Terkam', brass: '#c98a3a',
    cells: ['cakar', 'jumbai', 'cincin'], cas: [cell.jumbai, pal.maung, 0.05, P.dropVm, 3, 0.25], kn: [cell.cakar, cell.jumbai, pal.maung, 1.8, P.drift, 0.25],
    fire(L, R, n) {
      const ads = R.ads > 0.5, k = (ads ? 0.5 : 1) * (R.show ? 1.5 : 1);
      pop(L, R.muzzle, cell.cakar, 0.09 * k, pal.maung, 2.2, 0.12, P.pop, 0, ZERO, 0.8, rr(L, -0.5, 0.5)); // kilas cakar di moncong
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.jumbai, 1, R.show ? 0.14 : 0.1, 1.6, 2.4, pal.maung, P.dart, 0.4, 1, 0.25, 0.4); // sejumput bulu melesat
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 1, cell.jumbai, 0.2, 0.26, pal.maung, P.drift, 1.2, k, floorY, sp, 1, 0.25); },
    impact(p, d, full) { hit(p, d, cell.cakar, 0.32, pal.maung, 1.8, 0.32, P.bloom, 0, 0.8); if (full) ricochet(p, d, cell.jumbai, 2, 0.12, 0.16, pal.maung, P.drop, 0.6, 1, 0.25); },
    cue(L, R, ev, k) { // sabetan kecil di lubang magasin
      const sp = vmL(L) ? 0.12 : 0.3, m = R.mag;
      D1.copy(R.b).sub(R.a).multiplyScalar(0.7071); D2.copy(R.b).add(R.a).multiplyScalar(-0.7071);
      if (ev === 'out') { slash(L, m.x, m.y, m.z, D1.x, D1.y, D1.z, 0.075, 2.2, 0.32, 0, 1, sp); gunShed(L, m, cell.jumbai, cnt(L, 2 * k), 0.05, 0, -0.2, 0, 0.12, dropP(L), 0.6, 1, 0.05, pal.maung, 0.25); }
      else if (ev === 'in') { slash(L, m.x, m.y, m.z, D1.x, D1.y, D1.z, 0.075, 2.2, 0.32, 0, 1, sp); slash(L, m.x, m.y, m.z, D2.x, D2.y, D2.z, 0.075, 2.2, 0.32, 0.08, 1, sp); }
      else if (ev === 'bolt') slash(L, R.port.x, R.port.y, R.port.z, R.b.x, R.b.y, R.b.z, 0.065, 2.2, 0.28, 0, 1, sp);
    },
    equip(L, R) {
      gunFan(L, R, R.top, cell.jumbai, qn(5, 3), 0.08, R.f0, R.f1, 0.4, P.fanFast, 0, 1.1, 0, 1, pal.maung, 0.25);
      D1.copy(R.b).add(R.a).multiplyScalar(0.7071); VZ.copy(R.top).addScaledVector(R.a, 0.04);
      slash(L, VZ.x, VZ.y, VZ.z, D1.x, D1.y, D1.z, 0.1, 2.2, 0.3, 0.15, 1, vmL(L) ? 0.12 : 0.3);
    },
    inspect(L, R) { // jumbai bulu berombak sepanjang laras + tiga sabetan tergores bergiliran di atas receiver
      gunRun(L, R, cell.jumbai, qn(5, 3), 0.07, pal.maung, P.wave, 0.7, 0.12, 1.1, 0.25, 0, 0.1, 0);
      D1.copy(R.b).sub(R.a).multiplyScalar(0.7071);
      for (let i = 0; i < 3; i++) { VZ.copy(R.top).addScaledVector(R.a, 0.035); VZ.z += (i - 1) * 0.07; slash(L, VZ.x, VZ.y, VZ.z, D1.x, D1.y, D1.z, 0.07, 2.0, 0.35, 0.5 + i * 0.35, 1, vmL(L) ? 0.08 : 0.2); }
    },
    // kill di senjata: sabetan cakar melintang di atas senjata; beruntun ≥ 3 menyilang, ≥ 5 + sabetan mendatar & jumbai
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.cakar, 0.07, pal.maung, 2.2, 0.3, P.glint, 0, ZERO, 0.8); return; }
      const k = R.show ? 1.35 : 1, sz = (0.12 + 0.015 * tier) * k, sp = vmL(L) ? 0.15 : 0.35;
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.03).addScaledVector(R.a, 0.05 * k);
      D1.copy(R.b).sub(R.a).multiplyScalar(0.7071); D2.copy(R.b).add(R.a).multiplyScalar(-0.7071);
      // sabetan aditif (kilat, "lap") + bekas cakar potong (bloomC, warna albedo) di bawahnya: aditif saja nyaris hilang di langit terang
      slash(L, p.x, p.y, p.z, D1.x, D1.y, D1.z, sz, 2.4, 0.38, 0.02, 1, sp); pop(L, p, cell.cakar, sz * 0.9, pal.maung, 0.5, 0.5, P.bloomC, 0.05, ZERO, 0.8, 2.356);
      if (tier >= 1) { slash(L, p.x, p.y, p.z, D2.x, D2.y, D2.z, sz, 2.4, 0.38, 0.14, 1, sp); pop(L, p, cell.cakar, sz * 0.9, pal.maung, 0.5, 0.5, P.bloomC, 0.17, ZERO, 0.8, -2.356); }
      if (tier >= 2) { slash(L, p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, sz * 1.2, 2.6, 0.42, 0.26, 1, sp); spray(L, R, p, cell.jumbai, qn(6, 3), 0.06, 0.8, 1.6, pal.maung, driftP(L), 0.8, 1, 0.25, 0.2, 0.3, 0.03); }
      gunShed(L, p, cell.jumbai, qn(3 + 2 * tier, 2), 0.055, 0.1, 0.05, 0, 0.3, driftP(L), 0.8, 1, 0.3, pal.maung, 0.25);
    },
    // "Terkam": dua sabetan cakar 2,4 m menyilang di 1,2 m (selang 0,12 dtk) di depan korban, inti jingga-putih; cincin di tanah;
    // 8 jumbai beterbangan. Beruntun ≥ 3: sabetan ketiga mendatar; ≥ 5: lebih besar + cincin kedua & jumbai tambahan.
    finisher(p, F, tier) {
      const dk = Math.max(1, Math.sqrt(dist2(p)) / 50), y = p.y + 1.2 * dk, x = p.x - F.bx * 0.35, z = p.z - F.bz * 0.35, sz = (2.4 + 0.3 * tier) * dk; // ≥ 3,5 % tinggi layar sampai 60 m
      slash(W, x, y, z, F.sx * 0.7071, -0.7071, F.sz * 0.7071, sz, 2.6, 0.5, 0.02, 0, 2.0);
      slash(W, x, y, z, -F.sx * 0.7071, -0.7071, -F.sz * 0.7071, sz, 2.6, 0.5, 0.14, 0, 2.0);
      VZ.set(x, y, z); wpop(VZ, 0, cell.cakar, sz * 0.85, pal.maung, 0.5, 0.7, P.bloomC, 0.06, 0, 0.8, 2.356); wpop(VZ, 0, cell.cakar, sz * 0.85, pal.maung, 0.5, 0.7, P.bloomC, 0.18, 0, 0.8, -2.356); // bekas cakar potong
      if (tier >= 1) slash(W, x, y + 0.1, z, F.sx, 0, F.sz, sz * 0.9, 2.6, 0.5, 0.26, 0, 2.0);
      stamp(p, 0.05, cell.cincin, 3.0 + 0.4 * tier, pal.maung, 1.6, 1.0, P.ring, 0.15, 0.08);
      if (tier >= 2) stamp(p, 0.06, cell.cincin, 4.4, pal.maung, 1.4, 0.9, P.ring, 0.1, 0.3);
      if (F.lod < 2) burst(p, 1.1, cell.jumbai, 8 + 4 * (tier >> 1), 0.3, 0.42, 0.8, 2.4, 0.5, 2.2, pal.maung, P.drift, 1.3, 1.1, p.y, 0.25, 0.12, 0.01);
    },
  };

  // ===== Bambu Angklung (epik, M3b): daun bambu, batang bambu berbuku, busur bunyi = cincin UTUH sebagai cap tegak lurus laras
  // yang membesar (P.ring; tanpa mekanisme potong → "sebagian" ditiadakan; mati saat ADS, ≤ 22 % tinggi layar) =====
  const bunyi = (L, p, size, gain, life, from, delay) => L.emit(p.x, p.y, p.z - 0.03, 1, 0, 0, 0, 1, 0, 0, size, 1, P.ring, 0, pal.angklung, gain, 1, from, cell.cincin, life, delay); // bidang (x, y) senjata ⟂ laras, 3 cm di depan moncong (tidak menyatu dengan nyala moncong)
  THEMES.angklung = {
    name: 'Bambu Angklung', finisher: 'Rumpun Bambu', brass: '#d9c24a',
    cells: ['daun_bambu', 'batang_bambu', 'cincin'], cas: [cell.daun_bambu, pal.angklung, 0.05, P.dropVm, 3, 0.4], kn: [cell.cincin, cell.daun_bambu, pal.angklung, 1.6, P.drift, 0.4],
    fire(L, R, n) { // busur bunyi di moncong (tiap tembakan; otomatis: selang satu) + satu daun terlempar
      const ads = R.ads > 0.5;
      if (!ads && (!R.auto || (n & 1) === 0)) bunyi(L, R.muzzle, R.show ? 0.18 : 0.1, 3.0, 0.6, 0.45, 0); // P.ring masuk 0,5 dtk: umur ≥ 0,6 supaya sempat membesar
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.daun_bambu, 1, R.show ? 0.14 : 0.1, 1.4, 2.2, pal.angklung, P.flip, 0.5, 1.1, 0.4, 0.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 1, cell.daun_bambu, 0.16, 0.22, pal.angklung, P.drift, 1.3, k, floorY, sp, 1, 0.4); },
    impact(p, d, full) { hit(p, d, cell.cincin, 0.26, pal.angklung, 1.8, 0.35); if (full) ricochet(p, d, cell.daun_bambu, 2, 0.1, 0.14, pal.angklung, P.drop, 0.6, 1, 0.4); },
    cue(L, R, ev, k) { // dua batang kecil beradu (kilas bersilang) lalu terpental berputar; kokang: daun dari lubang lontar
      const p = ev === 'bolt' ? R.port : R.mag, s = vmL(L) ? 0.055 : 0.07, sp = vmL(L) ? 0.5 : 1;
      pop(L, p, cell.batang_bambu, s, pal.angklung, 1.2, 0.28, P.bloomC, 0, ZERO, 0.35, 0.45);
      pop(L, p, cell.batang_bambu, s, pal.angklung, 1.2, 0.28, P.bloomC, 0.02, ZERO, 0.35, -0.45);
      if (ev !== 'bolt') gunShed(L, p, cell.batang_bambu, Math.max(1, cnt(L, 2 * k)), s * 0.8, 0, 0.15 * sp, 0, 0.25 * sp, P.flip, 0.5, 1.1, 0.12, pal.angklung, 0.35);
      else spray(L, R, p, cell.daun_bambu, 1, s, 0.8, 1.4, pal.angklung, P.flip, 0.45, 1, 0.4, 0.1);
    },
    equip(L, R) { gunFan(L, R, R.top, cell.daun_bambu, qn(5, 3), 0.085, R.f0, R.f1, 0.42, P.fanFast, 0, 1.1, 0, 1, pal.angklung, 0.4); bunyi(L, R.muzzle, R.show ? 0.18 : 0.1, 2.8, 0.6, 0.45, 0.12); },
    inspect(L, R) { // tabung bambu kecil naik-turun bergiliran sepanjang laras (angklung dikocok) + busur bunyi di moncong
      gunRun(L, R, cell.batang_bambu, qn(5, 3), 0.06, pal.angklung, P.wave, 0.7, 0.12, 1.1, 0.3, 0, 0.1, 0);
      bunyi(L, R.muzzle, R.show ? 0.16 : 0.09, 2.6, 0.6, 0.45, 0.8);
    },
    // kill di senjata: 3 batang bambu kecil tumbuh bergiliran di atas receiver (≥ 3: 4, ≥ 5: 5), lalu daun mekar (kipas cepat);
    // beruntun ≥ 3 + busur bunyi. ADS: dua daun menyembur di samping moncong
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.daun_bambu, 2, 0.06, 1.2, 1.8, pal.angklung, P.flip, 0.45, 1.1, 0.4); return; }
      const k = R.show ? 1.35 : 1, N = 3 + tier + (head && tier < 2 ? 1 : 0), p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.025);
      for (let i = 0; i < N; i++) {
        const u = N > 1 ? i / (N - 1) - 0.5 : 0;
        VZ.copy(p).addScaledVector(R.b, u * 0.05 * k); VZ.z += u * 0.06 * k;
        gunUp(L, VZ, R.a.x, R.a.y, R.a.z, cell.batang_bambu, (0.075 + 0.02 * (1 - Math.abs(u)) + 0.01 * tier) * k, pal.angklung, P.grow, 0.95, 1.2, 0.3, 0.04 + i * 0.07);
      }
      gunFan(L, R, VZ.copy(p).addScaledVector(R.a, 0.07 * k), cell.daun_bambu, qn(4 + tier, 3), 0.06 * k, R.f0, R.f1, 0.6, P.fanFast, 0.3, 1.1, 0.3, 1, pal.angklung, 0.4);
      if (tier >= 1) bunyi(L, R.muzzle, R.show ? 0.18 : 0.1, 2.8, 0.6, 0.45, 0.1);
    },
    // "Rumpun Bambu": 9 batang 1,8–3,2 m tumbuh melingkar r 0,9 m bergiliran (bergoyang), 18 daun berpilin turun, 3 busur bunyi
    // mendatar di tanah. Batang tertinggi (di belakang korban) dikali dk: ≥ 3,5 % tinggi layar sampai 60 m. LOD 2: 3 batang + 1 cincin
    finisher(p, F, tier) {
      const dk = Math.max(1, Math.sqrt(dist2(p)) / 50), far = F.lod >= 2, NS = far ? 3 : 9, a0 = Math.atan2(F.bz, F.bx);
      for (let i = 0; i < NS; i++) {
        const a = a0 + i / NS * TAU, c = Math.cos(a), s = Math.sin(a), h = i === 0 ? 3.2 * dk : 1.8 + 1.3 * ((i * 0.618) % 1) + 0.1 * tier;
        W.emit(p.x + c * 0.9, p.y, p.z + s * 0.9, 0, 0, 0, c * 0.08, 1, s * 0.08, 0, h, 0.16, P.grow, W.rand(), pal.angklung, 1.3, 0, 0, cell.batang_bambu, 2.0 - i * 0.03, 0.02 + i * 0.07);
      }
      if (!far) helix(p, 2.7, cell.daun_bambu, 18, 0.95, -1.1, 2.4, 0.3, pal.angklung, P.helix, 1.3, 1.1, 0.4, 0.15, 0.55, 0.025);
      for (let i = 0; i < (far ? 1 : 3); i++) stamp(p, 0.05, cell.cincin, 2.4 + 0.9 * i + 0.4 * tier, pal.angklung, 1.6, 0.8, P.ring, 0.15, 0.25 + i * 0.25);
    },
  };

  // ===== Terumbu Raja (legendaris, M3b): ikan karang + manta (siluet pahlawan), riak cincin2, gelembung. Ikan & manta: KEPALA DI
  // ATAS sel dan SEMUA geraknya mode 7 (`helix` / `orbit`: sumbu kartu = arah gerak, ujung atas memimpin). Jangan dart/streak/flip
  // (mode 1: pangkal memimpin → ikan mundur) atau drift (mode 0: arah acak) untuk ikan. Tanpa preset baru (NP penuh) =====
  const FD = new THREE.Vector3();
  function fishDart(L, R, p, n, size, s0, s1, life, gain, delay = 0) { // ikan melesat dari p menjauhi pusat layar (helix r 0–2 cm)
    for (let i = 0; i < n; i++) {
      const ph = rr(L, -0.2, 1.15), lx = Math.cos(ph), ly = Math.sin(ph), f = 0.6 * R.fw * rr(L, 0.6, 1.2);
      FD.set(R.b.x * lx + R.a.x * ly, R.b.y * lx + R.a.y * ly, R.b.z * lx + R.a.z * ly - f).normalize();
      L.emit(p.x, p.y, p.z, rr(L, s0, s1) * R.sp, rr(L, 3, 6) * (i & 1 ? -1 : 1), 0, FD.x, FD.y, FD.z, L.rand() * TAU, size * rr(L, 0.85, 1.15) * R.sz, 0.5, P.helix, L.rand(), pal.terumbu, gain, 1, rr(L, 0, 0.02), cell.ikan, life, delay + i * 0.03);
    }
  }
  // ikan mengitari titik p (ruang senjata) pada sumbu (ax, ay, az): orbit aditif, radius rad, laju sudut w (tanda = arah putar)
  const fishRing = (L, p, ax, ay, az, n, size, rad, w, life, gain, vz = 0, d0 = 0, step = 0.02) => { for (let i = 0; i < n; i++) L.emit(p.x, p.y, p.z, vz, w, 0, ax, ay, az, i / n * TAU, size, 0.5, P.orbit, L.rand(), pal.terumbu, gain, 1, rad, cell.ikan, life, d0 + i * step); };
  THEMES.terumbu = {
    name: 'Terumbu Raja', finisher: 'Pusaran Samudra', brass: '#19c9c0',
    cells: ['ikan', 'manta', 'cincin2', 'gelembung'], cas: [cell.gelembung, pal.terumbu, 0.035, P.dropVm, 3, 1], kn: [cell.cincin2, cell.gelembung, pal.terumbu, 1.8, P.rise, 1],
    fire(L, R, n) { // riak cincin2 di moncong + 3 ikan melesat; ADS: riak kecil + 1 ikan
      const ads = R.ads > 0.5;
      pop(L, R.muzzle, cell.cincin2, (ads ? 0.05 : 0.1) * (R.show ? 1.5 : 1), pal.terumbu, 2.2, 0.22, P.bloom);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      fishDart(L, R, R.muzzle, ads ? 1 : 3, R.show ? 0.13 : 0.085, 1.6, 2.6, 0.55, 1.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { // ikan lepas ke depan dari moncong dan berenang menjauh (helix r 3–8 cm)
      for (let i = 0; i < n; i++) { FD.set(d.x + rr(W, -0.25, 0.25), d.y + rr(W, 0.05, 0.3), d.z + rr(W, -0.25, 0.25)).normalize(); W.emit(p.x, p.y, p.z, rr(W, 2.2, 3.4) * sp, rr(W, 3, 5) * (i & 1 ? -1 : 1), 0, FD.x, FD.y, FD.z, W.rand() * TAU, rr(W, 0.16, 0.22) * k, 0.5, P.helix, W.rand(), pal.terumbu, 1.3, 0, rr(W, 0.03, 0.08), cell.ikan, 1.1); }
    },
    impact(p, d, full) { hit(p, d, cell.cincin2, 0.3, pal.terumbu, 1.8, 0.4); if (full) ricochet(p, d, cell.gelembung, 3, 0.06, 0.1, pal.terumbu, P.rise, 0.7, 1.5, 1); },
    cue(L, R, ev, k) { // isi ulang: ikan mengitari magasin (sumbu "atas" layar) + gelembung besar; kokang: gelembung + 1 ikan dari lubang lontar
      const s = vmL(L) ? 0.04 : 0.06;
      if (ev === 'bolt') { gunShed(L, R.port, cell.gelembung, 1, s, 0, 0.12, 0, 0.03, P.bloom, 0.6, 1.6, 0, pal.terumbu, 1); fishDart(L, R, R.port, 1, s * 1.4, 0.8, 1.2, 0.5, 1.3); return; }
      fishRing(L, R.mag, R.a.x, R.a.y, R.a.z, Math.max(2, cnt(L, 3 * k)), s * 1.2, vmL(L) ? 0.045 : 0.07, ev === 'out' ? 7 : -7, 0.6, 1.5, 0, 0, 0.03);
      if (ev === 'in') gunShed(L, R.mag, cell.gelembung, 1, s * 1.3, 0, 0.1, 0, 0.02, P.bloom, 0.8, 1.6, 0.08, pal.terumbu, 1);
    },
    equip(L, R) { const k = R.show ? 1.4 : 1; gunOrbit(L, R, R.muzzle.z * 0.5, cell.ikan, qn(4, 3), 0.05 * k, 0.05 * k, 6, pal.terumbu, P.orbit, 0.6, 1.4, 0.5, 0, 0, 0, 0.03); pop(L, R.top, cell.gelembung, 0.04 * k, pal.terumbu, 1.8, 0.5, P.bloom, 0.1); },
    inspect(L, R) { // kawanan kecil mengitari laras pelan + gelembung naik dari receiver
      const k = R.show ? 1.4 : 1;
      gunOrbit(L, R, R.muzzle.z * 0.6, cell.ikan, qn(5, 3), 0.05 * k, 0.07 * k, 3.5, pal.terumbu, P.orbit, 1.6, 1.4, 0.5, 0, 0.1, 0, 0.05);
      gunShed(L, R.top, cell.gelembung, qn(3, 2), 0.03 * k, 0, 0.1, 0, 0.03, P.bloom, 1.0, 1.6, 0.3, pal.terumbu, 1, 0.25);
    },
    // kill di senjata: kawanan ikan mengitari senjata (orbit); ≥ 3: kawanan kedua berlawanan arah; ≥ 5: + tiga riak di moncong
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { fishDart(L, R, R.muzzle, 2, 0.06, 1.2, 1.8, 0.5, 1.4); return; }
      const k = R.show ? 1.35 : 1, z = R.muzzle.z * 0.55, N = qn([6, 9, 12][tier] + (head ? 2 : 0), 4);
      gunOrbit(L, R, z, cell.ikan, N, 0.05 * k, 0.075 * k, 5.5, pal.terumbu, P.orbit, 1.0, 1.5, 0.5, -0.04, 0.02, 0.01, 0.02);
      if (tier >= 1) gunOrbit(L, R, z + 0.08, cell.ikan, qn(5, 3), 0.04 * k, 0.05 * k, -6.5, pal.terumbu, P.orbit, 0.9, 1.5, 0.5, 0.04, 0.12, 0, 0.02);
      if (tier >= 2) for (let i = 0; i < 3; i++) gunStamp(L, R, R.muzzle, cell.cincin2, (0.08 + 0.03 * i) * k, pal.terumbu, 2.0, 0.45, 0.2, 0.2 + i * 0.1, P.ring);
      pop(L, R.top, cell.gelembung, 0.04 * k, pal.terumbu, 1.8, 0.5, P.bloom, 0.05);
    },
    // "Pusaran Samudra": 36 ikan naik berpilin dua putaran sampai ±3,2 m; 3 riak di tanah; manta 3 m × dk meluncur naik setengah
    // putaran (helix r 1,6 m × dk) dan melintas di belakang korban (dilihat dari pembunuh) di tengah umurnya; beruntun ≥ 5: manta
    // kedua berlawanan arah, lebih tinggi. "Mengepak" hanya tekuk statis preset helix. LOD 2: manta + 1 riak saja
    finisher(p, F, tier) {
      // dk manta = max(1, d/42), bukan d/50 (rumus Kayon): siluet manta mengisi ±85 % kartu di orientasi apa pun, jadi d/50 hanya
      // memberi ±3,1–3,3 % tinggi layar di 60 m; d/42 → 3,6 % di frame puncak (aturan siluet pahlawan ≥ 3,5 % sampai 60 m)
      const dk = Math.max(1, Math.sqrt(dist2(p)) / 42), far = F.lod >= 2, am = Math.atan2(-F.bx, -F.bz), w = Math.PI / 1.8;
      const manta = (y, size, ww, dl, off, r) => W.emit(p.x, p.y + y, p.z, 2.6, ww, 0, 0, 1, 0, am - ww * 0.9 + off, size, 1, P.helix, W.rand(), pal.terumbu, 1.4, 0, r * dk, cell.manta, 1.8, dl);
      manta(0.6 * dk, 3 * dk, w, 0.15, 0, 1.6);
      if (tier >= 2) manta(1.3 * dk, 2.5 * dk, -w, 0.3, -1.0, 2.0); // berlawanan arah, di tengah umur 1 rad ke samping (tidak menumpuk)
      // 36 ikan: fase merata, laju naik berbeda (1,4–2,9 m/dtk → puncak 1,8–3,5 m) supaya pusaran bertingkat; tunda kecil (tunda ×
      // laju sudut ≪ 2π/36) supaya kawanan tetap mengelilingi korban, bukan menumpuk di satu busur
      if (!far) for (let i = 0, n = qn(36, 2); i < n; i++) W.emit(p.x, p.y + 0.3, p.z, 1.4 + 1.5 * ((i * 0.618) % 1), 7.85, 0.1, 0, 1, 0, i / n * TAU, 0.3, 0.5, P.helix, W.rand(), pal.terumbu, 1.4, 0, 1.1, cell.ikan, 1.6, 0.1 + i * 0.004);
      for (let i = 0; i < (far ? 1 : 3); i++) stamp(p, 0.05, cell.cincin2, 3.2 + 0.8 * i + 0.4 * tier, pal.terumbu, 1.6, 0.9, P.ring, 0.1, i * 0.22);
    },
  };

  // ===== Layar Phinisi (legendaris, M4): layar krem, tali rami, percik ombak berpalet laut; finisher = kapal phinisi tampak samping
  // (sel halaman 2). Penyetelan M4 (rancangan M5 §8 #5): empat tema M4 (phinisi, cendrawasih, ijen, piring) memakai px10 + capM5
  // seperti tema M5; pembantu lama ikOf (cap × clamp(jarak/12, 1, 4)) dan px6 (minimum jarak/75) sudah tidak dipakai dan dihapus =====
  // M5 (rancangan 2026-12-01 §1.1, §1.3): px10 = minimum jarak/46 m (≈ 10,2 px: shader shapefx menggambar penuh mulai 10 px;
  // kartu 6 px hanya ±1 % terlihat). capM5 = cap dampak dua lapis pada sel & sudut yang sama: lapis potong (terbaca di permukaan
  // terang) + lapis aditif 1,25× sedikit di depannya (terbaca di permukaan gelap); ukuran clamp(d/26, 0,36, 2,2) m = ±18 px dari
  // 9,4 m sampai 57 m. o = { aCell, aPal, aGain } lapis aditif lain (mis. kilau4). → jarak (m)
  const px10 = (s, d) => Math.max(s, d / 46);
  function capM5(p, d, sel, pl, o = null) {
    const dd = Math.sqrt(dist2(p)), s = Math.min(2.2, Math.max(0.36, dd / 26)), ang = W.rand() * TAU;
    W.emit(p.x - d.x * 0.04, p.y - d.y * 0.04, p.z - d.z * 0.04, 0, 0, 0, 0, 1, 0, ang, s, 1, P.bloomC, W.rand(), pl, 1.2, 0, 0, sel, 0.6);
    W.emit(p.x - d.x * 0.07, p.y - d.y * 0.07, p.z - d.z * 0.07, 0, 0, 0, 0, 1, 0, ang, s * 1.25, 1, P.bloom, W.rand(), o && o.aPal !== undefined ? o.aPal : pl, (o && o.aGain) || 2.4, 0, 0, o && o.aCell !== undefined ? o.aCell : sel, 0.3);
    return dd;
  }
  THEMES.phinisi = {
    name: 'Layar Phinisi', finisher: 'Layar Terkembang', brass: '#d8a83a',
    cells: ['phinisi', 'layar', 'tali', 'ombak', 'tetes', 'cincin2'], cas: [cell.layar, pal.phinisi, 0.045, P.dropVm, 3, 0.5], kn: [cell.cincin2, cell.layar, pal.phinisi, 1.8, P.drift, 0.5],
    fire(L, R, n) { // layar 9 cm mengembang di moncong + percik ombak 8 cm; otomatis: tiap tembakan ke-2 satu layar terlempar; ADS: layar 5 cm saja
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.layar, (ads ? 0.05 : 0.09) * s, pal.phinisi, 1.6, 0.14, P.bloomC, 0, ZERO, 0.5);
      if (ads) return;
      pop(L, R.muzzle, cell.ombak, 0.08 * s, pal.laut, 2.0, 0.2, P.bloom, 0.02, ZERO, 2);
      if (!R.auto || (n & 1)) spray(L, R, R.muzzle, cell.layar, 1, 0.1 * (R.show ? 1.3 : 1), 1.4, 2.2, pal.phinisi, P.flip, 0.55, 1.3, 0.5, 0.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, Math.min(2, Math.max(1, n)), cell.layar, 0.18, 0.24, pal.phinisi, P.drift, 1.3, k, floorY, sp, 1.3, 0.5); },
    impact(p, d, full) { const dd = capM5(p, d, cell.ombak, pal.laut); if (full) ricochet(p, d, cell.tetes, 2, px10(0.07, dd), px10(0.1, dd), pal.laut, P.flip, 0.6, 1.8, 1); },
    cue(L, R, ev, k) { // keluar: tali terulur (cap berputar membesar) + 2 tetes; masuk: tali ditarik kencang (mengerut) + layar kecil; kokang: layar 5 cm
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') { gunStamp(L, R, R.mag, cell.tali, 0.07 * s, pal.phinisi, 1.5, 0.55, 0.4, 0, P.ring); gunShed(L, R.mag, cell.tetes, cnt(L, 2 * k), 0.03 * s, 0, -0.2, 0, 0.12, dropP(L), 0.55, 1.6, 0.04, pal.laut, 1); }
      else if (ev === 'in') { gunStamp(L, R, R.mag, cell.tali, 0.06 * s, pal.phinisi, 1.5, 0.45, 1.6); pop(L, R.mag, cell.layar, 0.05 * s, pal.phinisi, 1.5, 0.35, P.bloomC, 0.08, ZERO, 0.5); }
      else if (ev === 'bolt') pop(L, R.port, cell.layar, 0.05 * s, pal.phinisi, 1.5, 0.35, P.bloomC, 0, ZERO, 0.5);
    },
    equip(L, R) { gunFan(L, R, R.top, cell.layar, qn(5, 3), 0.08, R.f0, R.f1, 0.42, P.fanFast, 0, 1.4, 0, 1, pal.phinisi); },
    inspect(L, R) { // lima layar naik-turun bergiliran sepanjang laras + percik di moncong
      gunRun(L, R, cell.layar, qn(5, 3), 0.08, pal.phinisi, P.wave, 0.7, 0.13, 1.3, 0.5, 0, 0.1, 0);
      pop(L, R.muzzle, cell.ombak, 0.06 * (R.show ? 1.4 : 1), pal.laut, 2.0, 0.3, P.bloom, 0.55, ZERO, 2);
    },
    // kill di senjata: layar tumbuh berurutan sepanjang receiver; ≥ 3: 7 layar + cap tali di moncong; ≥ 5: + siluet phinisi 5,6 cm selama 0,9 dtk
    // (14 cm / 1,5 dtk menutup tengah layar orang pertama; ukuran & lama mengikuti layangan)
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.layar, 2, 0.06, 1.2, 1.8, pal.phinisi, P.flip, 0.45, 1.3); return; }
      const k = R.show ? 1.35 : 1, N = qn((tier >= 1 ? 7 : 5) + (head && tier < 1 ? 1 : 0), 4);
      gunRun(L, R, cell.layar, N, (0.07 + 0.015 * tier) * k, pal.phinisi, P.grow, 0.95, 0.07, 1.3, 0.5, 0, 0, 0.01);
      if (tier >= 1) gunStamp(L, R, R.muzzle, cell.tali, 0.07 * k, pal.phinisi, 1.6, 0.6, 0.3, 0.1, P.ring);
      if (tier >= 2) { const p = v3.copy(R.top).addScaledVector(R.a, 0.02); L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, 0, (R.show ? 0.076 : 0.056), 1, P.hero, L.rand(), pal.phinisi, 1.5, 1, 0, cell.phinisi, 0.9, 0.15); }
      pop(L, R.muzzle, cell.ombak, 0.06 * k, pal.laut, 2.0, 0.35, P.bloom, 0.05, ZERO, 2);
    },
    // "Layar Terkembang" (2,2 dtk): riak + 8 ombak tumbuh melingkar r 1,3 m; phinisi 3,2 m × dk tumbuh 0,5 m di belakang korban
    // (ayun hero = menaiki ombak); t ±1,7 larut dari pucuk, 6 layar lepas melayang + tetes. ≥ 3: dua kapal pengapit 2 m × dk;
    // ≥ 5: riak kedua + 12 tetes. LOD 2: kapal + 1 riak. dk = max(1, d/42) (siluet kapal ±85 % kartu, seperti manta Terumbu)
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 42), rk = Math.max(1, dd / 36);
      const ship = (ox, back, size, dl, sails) => {
        const x = F.cx + F.sx * ox + F.bx * back, z = F.cz + F.sz * ox + F.bz * back;
        W.emit(x, p.y, z, F.sx, 0, F.sz, 0, 1, 0, 0, size, 1, P.hero, W.rand(), pal.phinisi, 1.4, 0, 0, cell.phinisi, 2.2 - dl, dl);
        if (!far) for (let i = 0, n = qn(sails, 2); i < n; i++) {
          const u = n > 1 ? i / (n - 1) : 0.5, y = p.y + size * (0.4 + 0.45 * u), s = rr(W, -1, 1);
          W.emit(x + F.sx * s * size * 0.25, y, z + F.sz * s * size * 0.25, F.sx * s * 0.8 - F.bx * 0.3, rr(W, 0.1, 0.6), F.sz * s * 0.8 - F.bz * 0.3, rr(W, -0.5, 0.5), 1, rr(W, -0.5, 0.5), 0, px10(rr(W, 0.26, 0.34) * size / 3.2, dd), 0.5, P.drift, W.rand(), pal.phinisi, 1.3, 0, p.y, cell.layar, rr(W, 1.0, 1.4), dl + 1.55 + 0.4 * (1 - u));
        }
      };
      stamp(p, 0.04, cell.cincin2, 2.6 + 0.4 * tier, pal.laut, 1.6, 0.9, P.ring, 0.15);
      if (!far) growRing(p, 0, cell.ombak, 8, 1.3 * rk, 0.5 * rk, 0.8 * rk, 0.25, pal.laut, P.grow, 1.1, 1.3, 2, 0, 0.03); // rk: ombak ≥ 6 px sampai 80 m
      ship(0, 0, 3.2 * dk, 0.1, 6);
      if (tier >= 1) { ship(-1.7 * dk, 0.4, 2.0 * dk, 0.22, 0); ship(1.7 * dk, 0.4, 2.0 * dk, 0.26, 0); }
      if (tier >= 2) stamp(p, 0.05, cell.cincin2, 3.8, pal.laut, 1.5, 0.9, P.ring, 0.15, 0.3);
      if (!far) burst(p, 0.5, cell.tetes, tier >= 2 ? 12 : 8, px10(0.1, dd), px10(0.14, dd), 0.6, 1.8, 1.5, 3.0, pal.laut, P.flip, 0.8, 1.6, p.y, 1, 1.6, 0.01);
    },
  };

  // ===== Cendrawasih (legendaris, M4): surai sisi melengkung (bulu_surai, sel halaman 2) + burung cendrawasih (siluet pahlawan,
  // KEPALA DI ATAS sel, gerak mode 7 `helix`), kilau zamrud (kilau4 berpalet `keris`: palet cendrawasih tidak punya hijau di
  // rentang B kilau4). Hanya burung hidup dan bulunya. Cermin tanpa preset baru: bilah kipas bersudut negatif dipancarkan dengan
  // sumbu samping terbalik (−b) dan sudut positif, sehingga gambar & tekuknya tercermin dan kedua sisi air mancur melengkung KELUAR =====
  function surai(L, R, p, n, len, from, to, hold, preset, rel, gain, d0, flip = 1) { // kipas surai di senjata/etalase (cermin di sisi negatif)
    const out = preset === P.fanFast ? 0.16 : 0.34;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, th0 = (from + (to - from) * u) * D2R, sg = th0 < 0 ? -1 : 1, th = Math.abs(th0), sn = Math.abs(u - 0.5) * 2, dl = d0 + sn * 0.07, ln = len * (1 - 0.14 * sn), odd = rel && (i & 1);
      const bx = R.b.x * sg, by = R.b.y * sg, bz = R.b.z * sg;
      L.emit(p.x, p.y, p.z, bx, by, bz, R.a.x * flip, R.a.y * flip, R.a.z * flip, 0, ln, 0.5, odd ? P.fanHold : preset, sn, pal.cendrawasih, gain, 1, th, cell.bulu_surai, odd ? hold - dl : hold + out - dl, dl);
      if (odd) { const c = Math.cos(th), s = Math.sin(th), dx = R.a.x * c * flip + bx * s, dy = R.a.y * c * flip + by * s, dz = R.a.z * c * flip + bz * s;
        L.emit(p.x, p.y, p.z, dx * rel, dy * rel + rel * 0.6, dz * rel, dx, dy, dz, 0, ln, 0.5, vmL(L) ? P.driftVm : P.rise, L.rand(), pal.cendrawasih, gain, 1, -999, cell.bulu_surai, vmL(L) ? 0.6 : 0.75, hold); }
    }
  }
  // air mancur surai di belakang korban (pola wFan): bilah −th…+th, sisi negatif dicerminkan; tengah tertinggi & muncul dulu
  function wSurai(F, ox, fwd, y, N, lmin, lmax, th1, d0, hold, gain, rel, total = 2.0, stag = 0.45) {
    const px = F.cx + F.sx * ox - F.bx * fwd, pz = F.cz + F.sz * ox - F.bz * fwd;
    for (let i = 0; i < N; i++) {
      const u = N > 1 ? i / (N - 1) : 0.5, th0 = (2 * u - 1) * th1 * D2R, sg = th0 < 0 ? -1 : 1, th = Math.abs(th0), sn = Math.abs(u * 2 - 1), dl = d0 + sn * stag, ln = lmin + (lmax - lmin) * (1 - sn * sn), odd = rel && (i & 1);
      W.emit(px, y, pz, F.sx * sg, 0, F.sz * sg, 0, 1, 0, 0, ln, 0.5, odd ? P.fanHold : P.fanBig, sn, pal.cendrawasih, gain, 0, th, cell.bulu_surai, odd ? hold - dl : total - dl, dl);
      if (odd && F.lod < 2) { const c = Math.cos(th), s = Math.sin(th) * sg; W.emit(px, y, pz, F.sx * s * 0.7, c * 0.5 + 0.9, F.sz * s * 0.7, F.sx * s, c, F.sz * s, 0, ln, 0.5, P.rise, W.rand(), pal.cendrawasih, gain, 0, -999, cell.bulu_surai, 0.75, hold); }
    }
  }
  THEMES.cendrawasih = {
    name: 'Cendrawasih', finisher: 'Tarian Cendrawasih', brass: '#ffd24a',
    cells: ['bulu_surai', 'cendrawasih', 'kilau4', 'cincin'], cas: [cell.bulu_surai, pal.cendrawasih, 0.05, P.dropVm, 3, 0.5], kn: [cell.cincin, cell.bulu_surai, pal.cendrawasih, 1.8, P.drift, 0.5],
    fire(L, R, n) { // kilau zamrud 5 cm di moncong + satu surai 12 cm terlempar melengkung; ADS: kilau 3 cm (+ kadang surai 7 cm)
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.03 : 0.05) * s, pal.keris, 2.4, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads ? L.rand() > 0.35 : R.auto && (n & 1)) return;
      spray(L, R, R.muzzle, cell.bulu_surai, 1, (ads ? 0.07 : 0.12) * (R.show ? 1.3 : 1), 0.9, 1.5, pal.cendrawasih, driftP(L), 0.45, 1.3, 0.5, 0.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, Math.min(2, Math.max(1, n)), cell.bulu_surai, 0.22, 0.3, pal.cendrawasih, P.drift, 1.5, k, floorY, sp, 1.3, 0.5); },
    impact(p, d, full) { const dd = capM5(p, d, cell.cendrawasih, pal.cendrawasih, { aCell: cell.kilau4, aPal: pal.keris }); if (full) ricochet(p, d, cell.bulu_surai, 2, px10(0.12, dd), px10(0.14, dd), pal.cendrawasih, P.drop, 0.7, 1.3, 0.5); },
    cue(L, R, ev, k) { // keluar: 2 surai menjuntai dari magasin; masuk: kipas 4 surai 6 cm (dua sisi, cermin); kokang: 1 surai + kilau zamrud
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') gunShed(L, R.mag, cell.bulu_surai, Math.max(1, cnt(L, 2 * k)), 0.06 * s, 0, -0.12, 0, 0.08, driftP(L), 0.7, 1.3, 0, pal.cendrawasih, 0.5, 0.05);
      else if (ev === 'in') { surai(L, R, R.mag, 2, 0.06 * s, 55, 110, 0.3, P.fanFast, 0, 1.3, 0, -1); surai(L, R, R.mag, 2, 0.06 * s, -55, -110, 0.3, P.fanFast, 0, 1.3, 0, -1); }
      else if (ev === 'bolt') { spray(L, R, R.port, cell.bulu_surai, 1, 0.06 * s, 0.8, 1.3, pal.cendrawasih, driftP(L), 0.45, 1.3, 0.5, 0.1); pop(L, R.port, cell.kilau4, 0.035 * s, pal.keris, 2.4, 0.2, P.glint); }
    },
    equip(L, R) { surai(L, R, R.top, qn(5, 3), 0.09, R.f0, R.f1, 0.42, P.fanFast, 0, 1.3, 0); },
    inspect(L, R) { // lima surai berombak sepanjang laras + tiga kilau zamrud mengorbit laras
      const k = R.show ? 1.4 : 1;
      gunRun(L, R, cell.bulu_surai, qn(5, 3), 0.09, pal.cendrawasih, P.wave, 0.7, 0.13, 1.3, 0.5, 0, 0.1, 0);
      gunOrbit(L, R, R.muzzle.z * 0.5, cell.kilau4, 3, 0.03 * k, 0.05 * k, 4, pal.keris, P.orbit, 1.4, 2.0, 1, 0, 0.2);
    },
    // kill di senjata: air mancur 7/9/11 surai 10–13 cm, bilah ganjil lepas melayang; ≥ 3: baris dalam 4 surai pendek;
    // ≥ 5: burung 12 cm naik berpilin dari receiver. ADS: dua surai menyembur di samping moncong
    killGun(L, R, tier, head) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.bulu_surai, 2, 0.07, 1.0, 1.6, pal.cendrawasih, driftP(L), 0.5, 1.3, 0.5); return; }
      const N = qn([7, 9, 11][tier] + (head && tier < 2 ? 2 : 0), 5), len = (R.show ? [0.13, 0.14, 0.15] : [0.08, 0.085, 0.09])[tier]; // di laga kipas ≤ 9 cm (tadinya 10–13 cm)
      const p = v3.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.025);
      surai(L, R, p, N, len, R.f0, R.f1, 0.95, P.fan, 0.3, 1.4, 0.05);
      if (tier >= 1) surai(L, R, p, qn(4, 2), len * 0.6, R.f0 + 10, R.f1 - 12, 0.95, P.fan, 0, 1.5, 0.12);
      if (tier >= 2) { const sz = R.show ? 0.17 : 0.056; L.emit(p.x, p.y, p.z, vmL(L) ? 0.16 : 0.3, 1.6, 0, R.a.x, R.a.y, R.a.z, 0, sz, 1, P.helix, L.rand(), pal.cendrawasih, 1.5, 1, 0.02, cell.cendrawasih, R.show ? 1.3 : 0.9, 0.2); } // di laga ≤ 5,6 cm, ≤ 0,9 dtk (aturan butir 3 §72)
      pop(L, p, cell.kilau4, 0.04 + 0.01 * tier, pal.keris, 2.6, 0.5, P.glint, 0.05);
    },
    // "Tarian Cendrawasih" (2,1 dtk): cincin emas di tanah; 14 surai 1,6–2,6 m (tertinggi × dk) menyembur dari belakang korban
    // −75° … +75° bergiliran dari tengah (sisi kiri dicerminkan → kedua sisi melengkung keluar = air mancur, bukan kipas rata);
    // t 0,3 burung 2,2 m × dk naik berpilin seperempat putaran sampai ±4 m (pola manta: kepala = arah gerak); t 1,2 bilah ganjil lepas
    // + 3 kilau zamrud. ≥ 3: kipas dalam 7 surai 1,2 m; ≥ 5: lingkar 8 surai `grow` condong keluar + burung kedua berlawanan arah.
    // LOD 2: 5 surai + burung. dk = max(1, d/42) (siluet surai/burung tidak mengisi penuh kartu; pola Phinisi/manta)
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 42), y0 = p.y + 0.3, am = Math.atan2(-F.bx, -F.bz), w = Math.PI / 2 / 1.8;
      const bird = (y, size, ww, dl, off, r) => W.emit(p.x, p.y + y, p.z, 2.8, ww, 0, 0, 1, 0, am - ww * 0.9 + off, size, 1, P.helix, W.rand(), pal.cendrawasih, 1.5, 0, r * dk, cell.cendrawasih, 1.8, dl);
      stamp(p, 0.05, cell.cincin, 3.0 + 0.4 * tier, pal.cendrawasih, 1.6, 1.0, P.ring, 0.15);
      wSurai(F, 0, 0, y0, far ? 5 : qn(14, 7), 1.6, 2.6 * dk, 75, 0.05, 1.2, 1.4, !far, 2.0, 0.45);
      bird(0.6 * dk, 2.2 * dk, w, 0.3, 0, 1.0);
      if (far) return;
      if (tier >= 1) wSurai(F, 0, 0.06, y0, qn(7, 4), 1.0, 1.2, 60, 0.15, 1.25, 1.5, false, 1.9, 0.3);
      if (tier >= 2) { growRing(p, 0, cell.bulu_surai, 8, 0.9, 1.1, 1.5, 0.45, pal.cendrawasih, P.grow, 1.6, 1.3, 0.5, 0.2, 0.04); bird(1.2 * dk, 1.8 * dk, -w, 0.45, -1.0, 1.4); }
      VZ.set(F.cx, p.y, F.cz); for (let i = 0; i < 3; i++) wpop(VZ, 1.0 + 0.55 * i, cell.kilau4, px10(0.32 + 0.06 * i, dd), pal.keris, 2.6, 0.6, P.glint, 1.2 + i * 0.08);
    },
  };

  // ===== Api Biru (epik, M4): api biru Ijen — lidah tipis (api_biru), kristal belerang (belerang), kerak retak berpalet belerang, asap
  // kekuningan. Ciri: api MENGALIR di tanah sepanjang retakan (pembeda dari pancuran Magma). Lidah aditif lemah di langit siang →
  // tiap finisher punya kartu potong (kristal + inti lidah) yang membentuk siluet =====
  const bLick = (L, p, dx, dy, dz, size, life, gain, delay = 0) => gunUp(L, p, dx, dy, dz, cell.api_biru, size, pal.ijen, P.tongue, life, gain, 0.5, delay);
  THEMES.ijen = {
    name: 'Api Biru', finisher: 'Kawah Biru', brass: '#e0b81e',
    cells: ['api_biru', 'belerang', 'retak', 'asap', 'cincin'], cas: [cell.belerang, pal.belerang, 0.04, P.dropVm, 3, 1], kn: [cell.retak, cell.belerang, pal.belerang, 1.8, P.flip, 1],
    fire(L, R, n) { // lidah biru 9 cm menjilat di moncong + 2 kristal 3 cm terpental; ADS: lidah 5 cm saja
      const ads = R.ads > 0.5, m = R.muzzle; let k = R.show ? 1.5 : 1;
      if (!R.show) { v2.copy(m).applyMatrix4(R.gun); k *= Math.max(1, -v2.z / 0.9); } // moncong jauh di orang pertama: tinggi tampak setara SMG (pola Magma)
      bLick(L, m, R.a.x + R.b.x * 0.3, R.a.y + R.b.y * 0.3, R.a.z + R.b.z * 0.3, (ads ? 0.05 : 0.09) * k, 0.22, 1.8);
      if (ads || (R.auto && (n & 1))) return;
      spray(L, R, m, cell.belerang, 2, R.show ? 0.045 : 0.03, 1.4, 2.4, pal.belerang, P.flip, 0.5, 1.2, 1, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) {
      wShed(p, d, 1, cell.belerang, 0.1, 0.14, pal.belerang, P.flip, 0.9, k, floorY, sp, 1.2, 1, 3, 5, 0.6, 1.6);
      if (W.rand() < 0.5) W.emit(p.x + d.x * 0.3, p.y + 0.1, p.z + d.z * 0.3, d.x * 0.5, 0.5, d.z * 0.5, 0, 1, 0, W.rand() * TAU, 0.3 * k, 1, P.smoke, W.rand(), pal.komodo, 0, 0, 0, cell.asap, 1.0);
    },
    impact(p, d, full) { const dd = capM5(p, d, cell.retak, pal.ijen); if (full) ricochet(p, d, cell.belerang, 2, px10(0.07, dd), px10(0.1, dd), pal.belerang, P.flip, 0.6, 1.4, 1); },
    cue(L, R, ev, k) { // keluar: asap pucat; masuk: 3 lidah biru dari lubang magasin bergiliran; kokang: 2 kristal + lidah kecil
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') pop(L, R.mag, cell.asap, 0.07 * s, pal.komodo, 0, 0.8, P.smoke, 0.05, VZ.set(0, 0.08, 0));
      else if (ev === 'in') { for (let i = 0; i < 3; i++) { const sg = i - 1; bLick(L, R.mag, R.b.x * sg * 0.8, -0.6 + R.b.y * sg * 0.8, R.b.z * sg * 0.8, 0.07 * s, 0.35, 2.0, i * 0.07); } }
      else if (ev === 'bolt') { gunShed(L, R.port, cell.belerang, 2, 0.03 * s, 0, 0.2, 0, 0.3, P.flip, 0.5, 1.2, 0, pal.belerang, 1); bLick(L, R.port, R.b.x + R.a.x * 0.6, R.b.y + R.a.y * 0.6, R.b.z + R.a.z * 0.6, 0.05 * s, 0.25, 2.0, 0.03); }
    },
    equip(L, R) { gunRun(L, R, cell.api_biru, qn(5, 3), 0.08, pal.ijen, P.tongue, 0.5, 0.07, 1.8, 0.5); },
    inspect(L, R) { // lidah berombak sepanjang laras + 3 kristal tumbuh di atas receiver + asap
      const k = R.show ? 1.4 : 1;
      gunRun(L, R, cell.api_biru, qn(4, 3), 0.06, pal.ijen, P.tongue, 1.5, 0.15, 1.8, 0.5);
      for (let i = 0; i < 3; i++) { VZ.copy(R.top); VZ.z += (i - 1) * 0.05; gunUp(L, VZ, R.a.x + R.b.x * (i - 1) * 0.4, R.a.y + R.b.y * (i - 1) * 0.4, R.a.z, cell.belerang, 0.045 * k, pal.belerang, P.grow, 1.3, 1.2, 1, 0.2 + i * 0.12); }
      pop(L, R.muzzle, cell.asap, 0.08 * k, pal.komodo, 0, 1.4, P.smoke, 0.5, VZ.set(0, 0.07, 0));
    },
    // kill di senjata: 5 lidah berurutan popor → moncong; ≥ 3: 7 lidah lebih tinggi + 3 kristal tumbuh; ≥ 5: lidah bertahan 1,2 dtk +
    // asap. ADS: 2 kristal
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.belerang, 2, 0.035, 1.2, 1.8, pal.belerang, P.flip, 0.45, 1.2, 1); return; }
      const k = R.show ? 1 : 1.25; // lidah api: di laga rata 10 cm dan ≤ 0,9 dtk supaya tidak menutup layar orang pertama (aturan butir 3 §72)
      gunRun(L, R, cell.api_biru, qn(tier >= 1 ? 7 : 5, 4), R.show ? 0.1 + 0.025 * tier : 0.1, pal.ijen, P.tongue, tier === 2 && R.show ? 1.2 : 0.9, 0.05, 2.0, 0.5, 0, 0.05);
      if (tier >= 1) for (let i = 0; i < 3; i++) { VZ.copy(R.top).addScaledVector(R.b, R.show ? 0 : 0.02); VZ.z += (i - 1) * 0.06; gunUp(L, VZ, R.a.x + R.b.x * (i - 1) * 0.35, R.a.y + R.b.y * (i - 1) * 0.35, R.a.z, cell.belerang, 0.05 * k, pal.belerang, P.grow, 0.95, 1.2, 1, 0.1 + i * 0.08); }
      if (tier >= 2) pop(L, R.muzzle, cell.asap, 0.1 * k, pal.komodo, 0, 1.4, P.smoke, 0.4, VZ.set(0, 0.07, 0));
    },
    // "Kawah Biru" (1,9 dtk): kerak retak r 1,8 m berpalet belerang (glow) + cincin; t 0,05: 7 lidah 1,2–2,8 m (tertinggi × dk) rapat
    // r 0,5 m + inti potong lidah utama + 3 kristal 0,5–0,9 m di pangkal tiga lidah utama (siluet di langit terang); t 0,2–0,6: 6 lidah
    // 0,5 m merambat keluar di tanah sepanjang tiga garis retakan; t 0,3: kristal terpental + 3 asap kekuningan. ≥ 3: 9 lidah +
    // rambatan kedua; ≥ 5: tiang api 4 m × dk + cincin kedua. LOD 2: lidah utama + kerak. dk = max(1, d/42)
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 42), a0 = Math.atan2(F.bz, F.bx);
      const lick = (x, z, hgt, life, delay, gain = 2.0) => W.emit(x, p.y, z, 0, 0, 0, 0, 1, 0, 0, hgt, 0.5, P.tongue, W.rand(), pal.ijen, gain, 0, 0, cell.api_biru, life, delay);
      stamp(p, 0.04, cell.retak, 3.6 + 0.4 * tier, pal.belerang, 1.4, 1.9, P.glow, 0.3);
      lick(F.cx, F.cz, 2.8 * dk, 1.7, 0.05, 2.4);
      W.emit(F.cx, p.y, F.cz, 0, 0, 0, 0, 1, 0, 0, 2.2 * dk, 0.5, P.grow, W.rand(), pal.ijen, 1.2, 0, 0, cell.api_biru, 1.6, 0.08); // inti potong (siluet)
      if (far) return;
      stamp(p, 0.06, cell.cincin, 3.0, pal.ijen, 1.6, 0.9, P.ring, 0.15);
      const NL = qn(tier >= 1 ? 8 : 6, 4);
      for (let i = 0; i < NL; i++) { const a = a0 + (i + 0.5) / NL * TAU, r = 0.5; lick(F.cx + Math.cos(a) * r, F.cz + Math.sin(a) * r, 1.2 + 0.9 * ((i * 0.618) % 1), 1.5, 0.05 + 0.03 * i); }
      for (let i = 0; i < 3; i++) { const a = a0 + i / 3 * TAU + 0.5; W.emit(F.cx + Math.cos(a) * 0.35, p.y, F.cz + Math.sin(a) * 0.35, 0, 0, 0, Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35, 0, px10(0.5 + 0.2 * i, dd), 1, P.grow, W.rand(), pal.belerang, 1.2, 0, 0, cell.belerang, 1.7, 0.08 + 0.05 * i); }
      // api merambat di tanah: tiga garis retakan memancar dari korban, lidah muncul makin jauh bergiliran
      const crawl = (d0, n) => { for (let j = 0; j < 3; j++) { const a = a0 + j / 3 * TAU + 1.0; for (let i = 0; i < n; i++) { const r = 0.9 + 0.6 * i; lick(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, px10(0.5, dd), 0.7, d0 + 0.2 * i); } } };
      crawl(0.2, 2); if (tier >= 1) crawl(0.55, 1);
      burst(p, 0.4, cell.belerang, tier >= 2 ? 6 : 8, px10(0.16, dd), px10(0.22, dd), 1.2, 2.8, 2, 4, pal.belerang, P.flip, 1.0, 1.2, p.y, 1, 0.3, 0.01);
      for (let i = 0; i < 3; i++) W.emit(p.x + rr(W, -0.5, 0.5), p.y + 0.8, p.z + rr(W, -0.5, 0.5), rr(W, -0.2, 0.2), rr(W, 0.9, 1.4), rr(W, -0.2, 0.2), 0, 1, 0, W.rand() * TAU, rr(W, 0.9, 1.2), 1, P.smoke, W.rand(), pal.komodo, 0, 0, 0, cell.asap, 1.5, 0.3 + i * 0.12);
      if (tier >= 2) { lick(F.cx, F.cz, 4 * dk, 1.2, 0.3, 2.6); stamp(p, 0.06, cell.cincin, 4.4, pal.ijen, 1.5, 0.9, P.ring, 0.1, 0.35); }
    },
  };

  // ===== Tari Piring (epik, M4): piring porselen berputar (sel piring, halaman 2), serpih porselen (serpih berpalet `mendung`: putih
  // + biru kobalt; palet piring di B serpih jatuh ke kobalt keruh), cincin emas (palet `emas`; cincin di B 0,3 = emas pada palet emas),
  // kilau putih-kobalt. Ciri: piring diputar MENGORBIT lalu satu piring agung pecah berderai =====
  THEMES.piring = {
    name: 'Tari Piring', finisher: 'Piring Pecah', brass: '#d8a83a',
    cells: ['piring', 'serpih', 'cincin', 'kilau4'], cas: [cell.serpih, pal.mendung, 0.035, P.dropVm, 3, 1], kn: [cell.cincin, cell.piring, pal.emas, 1.6, P.spinPop, 1],
    fire(L, R, n) { // piring kecil 5 cm berputar lepas dari moncong (kadang) + kilau; ADS: kilau 3 cm
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.03 : 0.045) * s, pal.piring, 2.2, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads || (R.auto && (n % 3))) return;
      spray(L, R, R.muzzle, cell.piring, 1, 0.05 * s, 0.9, 1.4, pal.piring, P.flip, 0.45, 1.3, 1, 0.5);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 1, cell.serpih, 0.08, 0.12, pal.mendung, P.flip, 0.9, k, floorY, sp, 1.2, 1); },
    impact(p, d, full) { const dd = capM5(p, d, cell.piring, pal.piring, { aCell: cell.kilau4 }); if (full) ricochet(p, d, cell.serpih, 3, px10(0.06, dd), px10(0.1, dd), pal.mendung, P.flip, 0.6, 1.3, 1); },
    cue(L, R, ev, k) { // keluar: dua piring kecil jatuh berputar; masuk: cincin emas + kilau; kokang: piring berputar di port
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') gunShed(L, R.mag, cell.piring, Math.max(1, cnt(L, 2 * k)), 0.045 * s, 0, -0.2, 0, 0.1, P.flip, 0.6, 1.3, 0, pal.piring, 1, 0.05);
      else if (ev === 'in') { pop(L, R.mag, cell.cincin, 0.07 * s, pal.emas, 1.8, 0.35, P.ring, 0); pop(L, R.mag, cell.kilau4, 0.04 * s, pal.piring, 2.4, 0.25, P.glint, 0.05); }
      else if (ev === 'bolt') pop(L, R.port, cell.piring, 0.05 * s, pal.piring, 1.4, 0.4, P.spinPop, 0.02, VZ.set(0, 0.15, 0));
    },
    equip(L, R) { gunOrbit(L, R, R.muzzle.z * 0.45, cell.piring, qn(4, 3), 0.065, 0.085, 6, pal.piring, P.orbit, 0.7, 1.4, 1); },
    inspect(L, R) { // tiga piring mengorbit laras (seperti penari memutar piring) + kilau di bibir
      const k = R.show ? 1.4 : 1;
      gunOrbit(L, R, R.muzzle.z * 0.5, cell.piring, 3, 0.07 * k, 0.095 * k, 4, pal.piring, P.orbit, 1.5, 1.4, 1, 0, 0.1);
      gunRun(L, R, cell.kilau4, qn(3, 2), 0.03 * k, pal.piring, P.glint, 0.4, 0.25, 2.0, 1, 0, 0.3);
    },
    // kill di senjata: 3/4/5 piring mengorbit laras; ≥ 3: cincin emas di moncong; ≥ 5: piring agung 10 cm pecah jadi serpih.
    // ADS: kilau + 2 serpih
    killGun(L, R, tier) {
      if (R.ads > 0.5) { pop(L, R.muzzle, cell.kilau4, 0.04, pal.piring, 2.4, 0.3, P.glint); spray(L, R, R.muzzle, cell.serpih, 2, 0.025, 1.0, 1.6, pal.mendung, P.flip, 0.45, 1.2, 1); return; }
      const k = R.show ? 1.3 : 1; // di laga piring ≤ 5,6 cm dan ≤ 0,9 dtk (aturan butir 3 §72)
      gunOrbit(L, R, R.muzzle.z * 0.5, cell.piring, qn(3 + tier, 3), R.show ? 0.075 * k : 0.056, 0.1 * k, 6 + tier, pal.piring, P.orbit, R.show ? 0.95 : 0.9, 1.4, 1, 0, 0.03);
      if (tier >= 1) pop(L, R.muzzle, cell.cincin, 0.09 * k, pal.emas, 1.8, 0.5, P.ring, 0.1);
      if (tier >= 2) { const p = v3.copy(R.top).addScaledVector(R.a, 0.06); pop(L, p, cell.piring, R.show ? 0.1 * k : 0.056, pal.piring, 1.4, 0.55, P.bloomC, 0.15); spray(L, R, p, cell.serpih, qn(6, 3), 0.025 * k, 0.8, 1.6, pal.mendung, P.flip, 0.6, 1.2, 1, 0.2, 0.68); }
    },
    // "Piring Pecah" (2,0 dtk): cincin emas; t 0–0,9: 6 piring 0,5 m (≥ 3: 5 + 5 berlawanan) berputar mengorbit korban di 1,2–1,8 m
    // (mode helix); t 0,25: piring agung 2,4 m × dk mekar (bloomC, kartu potong → terbaca di langit siang) di atas korban; t 0,95: pecah
    // → 18 serpih + cincin emas 6 m + 3 kilau. LOD 2: piring agung + cincin. dk = max(1, d/42)
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 42), ys = p.y + 1.35 * dk;
      stamp(p, 0.05, cell.cincin, 2.8, pal.emas, 1.6, 1.0, P.ring, 0.15);
      W.emit(F.cx, ys, F.cz, 0, 0, 0, 0, 1, 0, 0, 2.4 * dk, 1, P.bloomC, W.rand(), pal.piring, 1.3, 0, 0, cell.piring, 0.95, 0.25);
      VZ.set(F.cx, p.y, F.cz); wpop(VZ, 1.35 * dk, cell.cincin, 6, pal.emas, 1.8, 0.7, P.ring, 0.95);
      if (far) return;
      const orbit = (n, dir, y0, ph) => { for (let i = 0; i < n; i++) W.emit(F.cx, p.y + y0 + 0.12 * (i % 3), F.cz, 0.35, dir * 6.5, 0, 0, 1, 0, ph + i / n * TAU, px10(0.5, dd), 1, P.helix, W.rand(), pal.piring, 1.4, 0, 1.1, cell.piring, 0.9, 0.02 * i); };
      if (tier >= 1) { orbit(qn(5, 3), 1, 1.2, 0); orbit(qn(5, 3), -1, 1.5, 0.3); } else orbit(qn(6, 4), 1, 1.2, 0);
      burst(VZ.set(F.cx, p.y, F.cz), 1.35 * dk, cell.serpih, qn(18, 9), px10(0.14, dd), px10(0.26, dd), 1.4, 3.6, 2, 5, pal.mendung, P.flip, 1.0, 1.3, p.y, 1, 0.95, 0.004);
      for (let i = 0; i < 3; i++) wpop(VZ, 1.35 * dk + 0.4 * (i - 1), cell.kilau4, px10(0.4, dd), pal.piring, 2.4, 0.45, P.glint, 0.97 + 0.05 * i);
      if (tier >= 2) stamp(p, 0.07, cell.cincin, 4.4, pal.emas, 1.5, 0.9, P.ring, 0.1, 0.95);
    },
  };

  // ===== Ukir Jepara (epik, M5, rancangan 2026-12-01 §4.2): daun ukir berulir (ukir), serutan kayu (serutan), kilap lilin (cincin &
  // kilau4 berpalet lilin); finisher "Gebyok Mekar" = gerbang kayu berukir berlubang pintu (gebyok, sel halaman 2) di belakang korban,
  // korban terlihat di lubang pintunya. Hanya palet jepara + lilin (§1.4). Kartu kecil px10; kartu terbesar dk = max(1, d/39) =====
  THEMES.jepara = {
    name: 'Ukir Jepara', finisher: 'Gebyok Mekar', brass: '#d2a25c',
    cells: ['gebyok', 'ukir', 'serutan', 'cincin', 'kilau4'], cas: [cell.serutan, pal.jepara, 0.04, P.dropVm, 3, 1], kn: [cell.cincin, cell.serutan, pal.lilin, 1.8, P.flip, 1],
    fire(L, R, n) { // kilau lilin 4,5 cm di moncong + 1 serutan 4 cm terlempar; otomatis: tiap tembakan ke-3 satu daun ukir 8 cm melesat; ADS: kilau 3 cm
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.03 : 0.045) * s, pal.lilin, 2.2, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads) return;
      spray(L, R, R.muzzle, cell.serutan, 1, 0.04 * s, 1.2, 2.0, pal.jepara, P.flip, 0.45, 1.2, 1, 0.4);
      if (!R.auto || n % 3 === 0) spray(L, R, R.muzzle, cell.ukir, 1, 0.08 * (R.show ? 1.3 : 1), 1.4, 2.2, pal.jepara, P.dart, 0.4, 1.3, 0.5, 0.3);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, Math.min(2, Math.max(1, n)), cell.serutan, 0.14, 0.2, pal.jepara, P.drift, 1.2, k, floorY, sp, 1.2, 1); },
    impact(p, d, full) { const dd = capM5(p, d, cell.serutan, pal.jepara, { aPal: pal.lilin }); if (full) ricochet(p, d, cell.serutan, 2, px10(0.08, dd), px10(0.12, dd), pal.jepara, P.flip, 0.6, 1.3, 1); },
    cue(L, R, ev, k) { // keluar: 3 serutan jatuh dari magasin; masuk: daun ukir 7 cm tumbuh di magasin + kilau lilin; kokang: 2 serutan dari lubang lontar
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') gunShed(L, R.mag, cell.serutan, Math.max(1, cnt(L, 3 * k)), 0.03 * s, 0, -0.2, 0, 0.12, dropP(L), 0.6, 1.2, 0.03, pal.jepara, 1);
      else if (ev === 'in') { gunUp(L, R.mag, R.a.x, R.a.y, R.a.z, cell.ukir, 0.07 * s, pal.jepara, P.grow, 0.5, 1.3, 0.5); pop(L, R.mag, cell.kilau4, 0.035 * s, pal.lilin, 2.4, 0.25, P.glint, 0.12); }
      else if (ev === 'bolt') gunShed(L, R.port, cell.serutan, 2, 0.03 * s, 0, 0.25, 0, 0.3, P.flip, 0.5, 1.2, 0, pal.jepara, 1);
    },
    equip(L, R) { gunRun(L, R, cell.ukir, 3, 0.08, pal.jepara, P.grow, 0.7, 0.08, 1.3, 0.5, 0, 0, 0.01, 0.1, 0.6); },
    inspect(L, R) { // lima daun ukir naik-turun bergiliran sepanjang laras + satu serutan lepas dari moncong
      const k = R.show ? 1.4 : 1;
      gunRun(L, R, cell.ukir, qn(5, 3), 0.08, pal.jepara, P.wave, 0.7, 0.13, 1.3, 0.5, 0, 0.1, 0);
      spray(L, R, R.muzzle, cell.serutan, 1, 0.04 * k, 0.8, 1.3, pal.jepara, P.flip, 0.5, 1.2, 1, 0.3, 0.6);
    },
    // kill di senjata: 3/5/5 daun ukir 8–11 cm tumbuh berurutan pegangan → moncong, tiap daun melepas 1 serutan; ≥ 3: cincin lilin di
    // moncong; ≥ 5: gebyok 5,6 cm selama 0,9 dtk berdiri di atas receiver (12 cm / 1,5 dtk menutup tengah layar). ADS: 2 serutan ke samping moncong
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.serutan, 2, 0.035, 1.0, 1.6, pal.jepara, P.flip, 0.45, 1.2, 1); return; }
      const k = R.show ? 1.35 : 1, N = qn([3, 5, 5][tier], 3);
      gunRun(L, R, cell.ukir, N, (0.08 + 0.015 * tier) * k, pal.jepara, P.grow, 0.95, 0.07, 1.3, 0.5, 0, 0, 0.01);
      gunShed(L, R.top, cell.serutan, N, 0.03 * k, 0, 0.3, 0, 0.25, P.flip, 0.6, 1.2, 0.15, pal.jepara, 1, 0.07);
      if (tier >= 1) pop(L, R.muzzle, cell.cincin, 0.08 * k, pal.lilin, 1.8, 0.5, P.ring, 0.1);
      if (tier >= 2) { const p = v3.copy(R.top).addScaledVector(R.a, 0.02); L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, 0, R.show ? 0.076 : 0.056, 1, P.hero, L.rand(), pal.jepara, 1.4, 1, 0, cell.gebyok, 0.9, 0.15); }
    },
    // "Gebyok Mekar" (2,0 dtk): cincin lilin r 0,3 → 1,6 m; t 0,08 gebyok 3,0 m × dk tumbuh 0,5 m di belakang korban (hero; korban di
    // lubang pintu); t 0,35 lima daun ukir 1,0–1,4 m × dk tumbuh dari kaki & mahkota gerbang condong keluar (sedikit & lebar: bukan
    // kipas); t 0,5 sepuluh serutan naik berpilin (lewati bila lod ≥ 1); t 1,5 gerbang larut dari pucuk + 3 kilau lilin di mahkota.
    // ≥ 3: dua daun 1,8 m × dk mengapit; ≥ 5: gebyok kedua 2,0 m × dk 1,2 m di belakang + cincin kedua. LOD 2: gerbang + cincin
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 39);
      const at = (ox, back) => VZ.set(F.cx + F.sx * ox + F.bx * back, p.y, F.cz + F.sz * ox + F.bz * back);
      const gate = (ox, back, size, dl) => { const q = at(ox, back); W.emit(q.x, p.y, q.z, F.sx, 0, F.sz, 0, 1, 0, 0, size, 1, P.hero, W.rand(), pal.jepara, 1.3, 0, 0, cell.gebyok, 2.0 - dl, dl); };
      const leaf = (ox, y, lx, size, dl, life = 1.5) => { const q = at(ox, -0.05); W.emit(q.x, p.y + y, q.z, 0, 0, 0, F.sx * lx, 1, F.sz * lx, 0, size, 0.5, P.grow, W.rand(), pal.jepara, 1.3, 0, 0, cell.ukir, life, dl); };
      stamp(p, 0.04, cell.cincin, 3.2, pal.lilin, 1.6, 0.9, P.ring, 0.1);
      gate(0, 0, 3.0 * dk, 0.08);
      if (tier >= 2) { gate(0, 1.2, 2.0 * dk, 0.2); stamp(p, 0.05, cell.cincin, 4.4, pal.lilin, 1.5, 0.9, P.ring, 0.1, 0.3); }
      if (far) return;
      const G = 3.0 * dk; // kaki gerbang ±0,32 G, mahkota 0,62–0,94 G
      leaf(-0.33 * G, 0, -0.7, 1.0 * dk, 0.35); leaf(0.33 * G, 0, 0.7, 1.0 * dk, 0.4);
      leaf(-0.24 * G, 0.6 * G, -0.9, 1.2 * dk, 0.45); leaf(0.24 * G, 0.6 * G, 0.9, 1.2 * dk, 0.5); leaf(0, 0.86 * G, 0, 1.4 * dk, 0.55);
      if (tier >= 1) { leaf(-0.5 * G, 0, -0.25, 1.8 * dk, 0.3, 1.6); leaf(0.5 * G, 0, 0.25, 1.8 * dk, 0.33, 1.6); }
      if (F.lod < 1) helix(at(0, 0), 0.1, cell.serutan, 10, 0.9, 1.6, 6, 0.22, pal.jepara, P.helix, 1.2, 1.2, 1, 0, 0.5, 0.02);
      for (let i = 0; i < 3; i++) wpop(at((i - 1) * 0.22 * G, -0.1), 0.8 * G, cell.kilau4, px10(0.35, dd), pal.lilin, 2.4, 0.45, P.glint, 1.5 + 0.06 * i);
    },
  };

  // ===== Perak Filigri (epik, M5, rancangan 2026-12-01 §4.3): sulur kawat S (filigri), butir granulasi (butir), kilau dingin (kilau4
  // berpalet kilap); finisher "Kembang Renda" = bunga renda enam lobus berlubang (renda, sel halaman 2) di belakang korban, dirangka 6
  // sulur dari tanah. Hanya palet perak + kilap (§1.4). Cap dampak: lapis potong renda (cincin2 tak punya ramp gelap) + aditif kilau.
  // Kartu kecil px10; kartu terbesar dk = max(1, d/36) =====
  THEMES.perak = {
    name: 'Perak Filigri', finisher: 'Kembang Renda', brass: '#dfe6ee',
    cells: ['renda', 'filigri', 'butir', 'kilau4', 'cincin2'], cas: [cell.butir, pal.perak, 0.03, P.dropVm, 3, 1], kn: [cell.cincin2, cell.butir, pal.kilap, 1.8, P.flip, 1],
    fire(L, R, n) { // kilau dingin 5 cm di moncong + sulur 7 cm mekar lalu larut di samping moncong (otomatis: tiap ke-2); ADS: kilau 3 cm
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.03 : 0.05) * s, pal.kilap, 2.2, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads || (R.auto && (n & 1))) return;
      VZ.copy(R.muzzle).addScaledVector(R.a, 0.02 * s).addScaledVector(R.b, 0.03 * s);
      pop(L, VZ, cell.filigri, 0.07 * s, pal.perak, 1.0, 0.3, P.bloomC, 0, ZERO, 0.5, (L.rand() - 0.5) * 0.8);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 2, cell.butir, 0.08, 0.09, pal.perak, P.flip, 0.9, k, floorY, sp, 1.0, 1); wShed(p, d, 1, cell.filigri, 0.2, 0.22, pal.perak, P.drift, 1.3, k, floorY, sp, 1.0, 0.5); },
    impact(p, d, full) { const dd = capM5(p, d, cell.renda, pal.perak, { aCell: cell.kilau4, aPal: pal.kilap }); if (full) ricochet(p, d, cell.butir, 3, px10(0.06, dd), px10(0.09, dd), pal.perak, P.flip, 0.6, 1.0, 1); },
    cue(L, R, ev, k) { // keluar: 3 butir jatuh; masuk: sulur mengencang di magasin (cap aditif mengerut 1,6 → 1 + kartu potong 6 cm) + kilau; kokang: butir + kilau
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') gunShed(L, R.mag, cell.butir, Math.max(1, cnt(L, 3 * k)), 0.025 * s, 0, -0.2, 0, 0.12, dropP(L), 0.6, 1.0, 0.03, pal.perak, 1);
      else if (ev === 'in') { gunStamp(L, R, R.mag, cell.filigri, 0.07 * s, pal.kilap, 1.6, 0.45, 1.6); pop(L, R.mag, cell.filigri, 0.06 * s, pal.perak, 1.0, 0.4, P.bloomC, 0.12, ZERO, 0.5); pop(L, R.mag, cell.kilau4, 0.035 * s, pal.kilap, 2.4, 0.25, P.glint, 0.3); }
      else if (ev === 'bolt') { gunShed(L, R.port, cell.butir, 1, 0.025 * s, 0, 0.25, 0, 0.3, P.flip, 0.5, 1.0, 0, pal.perak, 1); pop(L, R.port, cell.kilau4, 0.035 * s, pal.kilap, 2.4, 0.2, P.glint); }
    },
    equip(L, R) { gunRun(L, R, cell.filigri, qn(4, 3), 0.07, pal.perak, P.grow, 0.7, 0.06, 1.0, 0.5, 0, 0, 0.01, 0.1, 0.6); },
    inspect(L, R) { // empat sulur berombak sepanjang laras + tiga kilau berkelip bergiliran
      const k = R.show ? 1.4 : 1;
      gunRun(L, R, cell.filigri, qn(4, 3), 0.07, pal.perak, P.wave, 0.7, 0.13, 1.0, 0.5, 0, 0.1, 0);
      gunRun(L, R, cell.kilau4, qn(3, 2), 0.03 * k, pal.kilap, P.glint, 0.4, 0.25, 2.0, 1, 0, 0.3);
    },
    // kill di senjata: 4/6/6 sulur 8–10 cm tumbuh berurutan sepanjang laras; ≥ 3: renda 9 cm mekar di moncong; ≥ 5: renda 13 cm di
    // atas receiver (potong) + 6 butir mengorbit. ADS: 2 butir
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.butir, 2, 0.025, 1.0, 1.6, pal.perak, P.flip, 0.45, 1.0, 1); return; }
      const k = R.show ? 1.35 : 1;
      gunRun(L, R, cell.filigri, qn([4, 6, 6][tier], 3), (0.08 + 0.01 * tier) * k, pal.perak, P.grow, 0.95, 0.06, 1.0, 0.5, 0, 0, 0.01);
      if (tier >= 1) pop(L, R.muzzle, cell.renda, 0.09 * k, pal.perak, 1.0, 0.7, P.bloomC, 0.15);
      if (tier >= 2) { const p = v3.copy(R.top).addScaledVector(R.a, 0.07); pop(L, p, cell.renda, (R.show ? 0.13 : 0.085), pal.perak, 1.0, 1.1, P.bloomC, 0.25); gunOrbit(L, R, R.muzzle.z * 0.5, cell.butir, qn(6, 3), 0.022 * k, 0.07 * k, 5, pal.perak, P.orbit, 1.1, 1.4, 1, 0, 0.3); }
    },
    // "Kembang Renda" (1,9 dtk): cincin kilap di tanah; t 0,05–0,45 enam sulur 1,0–1,5 m × dk tumbuh dari tanah melingkar r 1 m condong
    // ke dalam (rangka kubah); t 0,3 renda 2,8 m × dk mekar tegak 0,5 m di belakang korban, pusat 1,5 m × dk; t 0,6 & 0,9 kilau di lobus
    // bergiliran; t 1,4 renda habis + satu kilau besar di pusat. ≥ 3: renda kedua 1,6 m × dk di depan-bawah; ≥ 5: 12 butir berpilin +
    // cincin kedua r 3 m. LOD 2: renda + cincin
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 36), yc = p.y + 1.5 * dk;
      stamp(p, 0.04, cell.cincin2, 3.0, pal.kilap, 1.6, 0.9, P.ring, 0.12);
      W.emit(F.cx, yc, F.cz, 0, 0, 0, 0, 1, 0, 0, 2.8 * dk, 1, P.bloomC, W.rand(), pal.perak, 1.0, 0, 0, cell.renda, 1.1, 0.3);
      if (tier >= 2) stamp(p, 0.05, cell.cincin2, 6.0, pal.kilap, 1.5, 0.9, P.ring, 0.1, 0.3);
      if (far) return;
      growRing(p, 0, cell.filigri, 6, 1.0, 1.0 * dk, 1.5 * dk, -0.3, pal.perak, P.grow, 1.5, 1.0, 0.5, 0.05, 0.07);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const a = (2 * i + j) * TAU / 6 - Math.PI / 2, r = 0.82 * dk; VZ.set(F.cx + F.sx * Math.cos(a) * r, p.y, F.cz + F.sz * Math.cos(a) * r); wpop(VZ, 1.5 * dk - Math.sin(a) * r, cell.kilau4, px10(0.3, dd), pal.kilap, 2.2, 0.35, P.glint, 0.6 + 0.3 * j + 0.06 * i); }
      VZ.set(F.cx, p.y, F.cz); wpop(VZ, 1.5 * dk, cell.kilau4, 0.8 * dk, pal.kilap, 2.4, 0.5, P.glint, 1.4);
      if (tier >= 1) W.emit(F.cx - F.bx * 0.8, p.y + 0.9 * dk, F.cz - F.bz * 0.8, 0, 0, 0, 0, 1, 0, 0.5, 1.6 * dk, 1, P.bloomC, W.rand(), pal.perak, 1.0, 0, 0, cell.renda, 0.9, 0.5);
      if (tier >= 2 && F.lod < 1) helix(VZ.set(F.cx, p.y, F.cz), 0.2, cell.butir, 12, 1.2, 1.2, 5, px10(0.09, dd), pal.perak, P.helix, 1.3, 1.0, 1, 0, 0.35, 0.02);
    },
  };

  // ===== Layang-layang (epik, M5, rancangan 2026-12-01 §4.4): layangan tiga warna (layang, sel halaman 2, KEPALA DI ATAS) berekor pita
  // (ekor), kilas & ekor berpalet pita. Finisher "Naik Layangan" = layangan induk naik dari belakang korban + layangan kecil mengipas.
  // Hanya palet layang + pita (§1.4). Kartu kecil px10; layangan induk dk = max(1, d/34).
  // kite(): SATU kartu P.helix (potong) — ekor pita sudah dipanggang ke sel `layang` (layangan = 60 % atas sel, fxshapes.js), jadi
  // ekor tidak bisa lepas. size = tinggi layangan (kartu = size / 0,6); `tail` hanya menandai "berekor" (panjang ekor tetap ±0,67
  // tinggi layangan). Di dunia (anc 0) kartu diturunkan 0,4 tinggi kartu sepanjang sumbu n supaya layangan tetap di tempat lamanya
  // dan ekor menjuntai di bawahnya; di senjata (anc 1) dasar kartu tetap di punggung senjata (ekor keluar lebih dulu).
  // Hanyut = laju radius ke arah an. Laju sudut masih 0 (ayun belum dicoba lagi).
  function kite(L, x, y, z, nx, ny, nz, up, dr, an, size, tail, gain, life, dl, anc = 0) {
    const hc = size / 0.6, o = anc ? 0 : 0.4 * hc;
    L.emit(x - nx * o, y - ny * o, z - nz * o, up, 0, dr, nx, ny, nz, an, hc, 1, P.helix, L.rand(), pal.layang, gain, anc, 0, cell.layang, life, dl);
  }
  function gunKites(L, R, N, size, tail, up, life, step) { // N layangan naik dari punggung senjata, condong selang-seling kiri-kanan
    for (let i = 0; i < N; i++) { VZ.lerpVectors(R.top, R.muzzle, 0.1 + 0.7 * (N > 1 ? i / (N - 1) : 0.5)); const lean = (i & 1 ? 0.3 : -0.3); v2.copy(R.a).addScaledVector(R.b, lean).normalize();
      kite(L, VZ.x, VZ.y + 0.015, VZ.z, v2.x, v2.y, v2.z, up, 0, 0, size, tail, 1.2, life, step * i, 1); }
  }
  THEMES.layang = {
    name: 'Layang-layang', finisher: 'Naik Layangan', brass: '#ffd23a',
    cells: ['layang', 'ekor', 'kilau4', 'garis', 'cincin'], cas: [cell.ekor, pal.pita, 0.05, P.dropVm, 3, 0.25], kn: [cell.cincin, cell.ekor, pal.pita, 1.8, P.drop, 0.25],
    fire(L, R, n) { // kilas pita 4,5 cm + layangan 5 cm melesat dari moncong (otomatis: tiap ke-3); ADS: kilas 3 cm
      const ads = R.ads > 0.5, s = R.show ? 1.5 : 1;
      pop(L, R.muzzle, cell.kilau4, (ads ? 0.03 : 0.045) * s, pal.pita, 2.2, 0.12, P.pop, 0, ZERO, 1, L.rand() * TAU);
      if (ads || (R.auto && n % 3)) return;
      spray(L, R, R.muzzle, cell.layang, 1, 0.05 * s, 1.4, 2.2, pal.layang, P.dart, 0.4, 1.2, 1, 0.4);
    },
    fireWorld(p, d, n, k, floorY, sp) { wShed(p, d, 1, cell.layang, px10(0.2, Math.sqrt(dist2(p))), 0.22, pal.layang, P.rise, 1.4, k, floorY, sp, 1.2, 1); },
    impact(p, d, full) { const dd = capM5(p, d, cell.layang, pal.layang, { aCell: cell.kilau4, aPal: pal.pita }); if (full) ricochet(p, d, cell.ekor, 2, px10(0.2, dd), px10(0.22, dd), pal.pita, P.drop, 0.7, 1.2, 0.25); },
    cue(L, R, ev, k) { // keluar: ekor 9 cm menjuntai dari magasin; masuk: benang pita ditarik kencang ke magasin + layangan 4 cm muncul; kokang: layangan dari lubang lontar
      const s = vmL(L) ? 1 : 1.4;
      if (ev === 'out') gunShed(L, R.mag, cell.ekor, 1, 0.09 * s, 0, -0.15, 0, 0.05, dropP(L), 0.7, 1.2, 0, pal.pita, 0.25);
      else if (ev === 'in') { VZ.copy(R.mag).addScaledVector(R.a, 0.1 * s); pop(L, VZ, cell.garis, 0.1 * s, pal.pita, 2.2, 0.25, P.streak, 0, v2.copy(R.a).multiplyScalar(-0.5), 0.25); pop(L, R.mag, cell.layang, 0.04 * s, pal.layang, 1.2, 0.35, P.bloomC, 0.15); }
      else if (ev === 'bolt') gunShed(L, R.port, cell.layang, 1, 0.04 * s, 0, 0.25, 0, 0.3, P.flip, 0.5, 1.2, 0, pal.layang, 1);
    },
    equip(L, R) { gunKites(L, R, qn(3, 2), 0.06, 0, 0.12, 0.9, 0.06); },
    inspect(L, R) { // tiga layangan mengitari laras (helix tanpa laju maju = potong) + ekor berombak sepanjang laras
      const k = R.show ? 1.4 : 1;
      gunOrbit(L, R, R.muzzle.z * 0.5, cell.layang, 3, 0.06 * k, 0.08 * k, 4, pal.layang, P.helix, 1.5, 1.2, 1, 0, 0.1);
      gunRun(L, R, cell.ekor, qn(3, 2), 0.08, pal.pita, P.wave, 0.8, 0.15, 1.2, 0.25, 0, 0.1, 0);
    },
    // kill di senjata: 2/3/4 layangan 4–5,6 cm berekor 5 cm naik dari receiver; ≥ 3: 3 kilas pita; ≥ 5: layangan 13 cm (FP 7 cm) di atas
    // receiver (hero). ADS: 1 layangan 4 cm ke samping moncong
    killGun(L, R, tier) {
      if (R.ads > 0.5) { spray(L, R, R.muzzle, cell.layang, 1, 0.04, 1.0, 1.6, pal.layang, P.flip, 0.45, 1.2, 1); return; }
      const k = R.show ? 1.35 : 1;
      gunKites(L, R, qn([2, 3, 4][tier], 2), (0.04 + 0.008 * tier) * k, 0.05 * k, 0.08 * k, 0.9, 0.06);
      if (tier >= 1) gunRun(L, R, cell.kilau4, qn(3, 2), 0.035 * k, pal.pita, P.glint, 0.45, 0.12, 2.2, 1, 0, 0.25);
      if (tier >= 2) { const p = v3.copy(R.top).addScaledVector(R.a, 0.02); L.emit(p.x, p.y, p.z, R.b.x, R.b.y, R.b.z, R.a.x, R.a.y, R.a.z, 0, R.show ? 0.13 : 0.07, 1, P.hero, L.rand(), pal.layang, 1.3, 1, 0, cell.layang, 1.2, 0.15); }
    },
    // "Naik Layangan" (2,1 dtk): cincin pita di tanah; t 0,05 layangan induk 2,6 m × dk naik dari 1 m di belakang korban sampai pusatnya
    // ±4,5 m × dk sambil hanyut ke samping, berekor 2,6 m × dk; t 0,2–0,6 empat layangan 0,9 m (px10) berekor naik mengipas ke 3–6 m;
    // t ±1,6 larut dari kepala + 3 kilas pita. ≥ 3: tujuh layangan kecil; ≥ 5: layangan induk kedua 1,8 m × dk hanyut berlawanan +
    // cincin kedua. LOD 2: layangan induk + ekor + cincin. Ayun seperempat putaran (rancangan) diganti hanyut lurus: lihat kite()
    finisher(p, F, tier) {
      const far = F.lod >= 2, dd = Math.sqrt(dist2(p)), dk = Math.max(1, dd / 34), am = Math.atan2(-F.sx, -F.sz), H = 2.6 * dk, bx = F.cx + F.bx * 0.5, bz = F.cz + F.bz * 0.5;
      stamp(p, 0.04, cell.cincin, 3.0, pal.pita, 1.6, 0.9, P.ring, 0.15);
      kite(W, bx, p.y + 0.8 * dk, bz, 0, 1, 0, 1.9 * dk, 0.15 * dk, am, H, H, 1.3, 2.0, 0.05);
      if (tier >= 2) { kite(W, bx + F.bx * 0.7, p.y + 0.6 * dk, bz + F.bz * 0.7, 0, 1, 0, 1.6 * dk, 0.2 * dk, am + Math.PI, 1.8 * dk, 1.8 * dk, 1.3, 1.9, 0.25); stamp(p, 0.05, cell.cincin, 4.4, pal.pita, 1.5, 0.9, P.ring, 0.1, 0.3); }
      if (far) return;
      const N = qn(tier >= 1 ? 7 : 4, 2), s = px10(0.9, dd);
      for (let i = 0; i < N; i++) { const u = N > 1 ? i / (N - 1) : 0.5, side = u < 0.5 ? 0 : Math.PI, rise = 2.5 + 3 * ((i * 0.618) % 1);
        kite(W, F.cx, p.y + 0.5, F.cz, 0, 1, 0, rise / 1.25, 1.6 * Math.abs(u - 0.5) + 0.1, am + side, s, s, 1.2, 1.8, 0.2 + 0.4 * ((i * 0.381) % 1)); }
      VZ.set(bx, p.y, bz); for (let i = 0; i < 3; i++) wpop(VZ, (2.9 + 0.8 * i) * dk, cell.kilau4, px10(0.4, dd), pal.pita, 2.4, 0.45, P.glint, 1.6 + 0.06 * i);
    },
  };

  // ===== Dampak bertema 7 skin langka (lite): hanya cap di titik kena peluru pemain + kilas kecil berputar (tiap dampak ke-2
  // dalam 25 m); tanpa tembak, isi ulang, cabut/periksa, kill, finisher, dan tanpa tombol "Lihat efek" (has() = false).
  // Bentuk & palet dari data skin: GUN_SKINS th.fx = { id: 'dampak', shape: sel atlas, pal: palet, lite: true } =====
  // v: 2 (M5, rancangan 2026-12-01 §1.3) = cap dua lapis capM5 + 2 pentalan px10; tanpa v = resep lama (tidak berubah)
  const LITE = { cell: 0, pal: 0, v: 0 };
  THEMES.dampak = {
    name: 'Dampak bertema', lite: true, cells: [],
    impact(p, d, full) {
      if (LITE.v === 2) { const dd = capM5(p, d, LITE.cell, LITE.pal); if (full) ricochet(p, d, LITE.cell, 2, px10(0.08, dd), px10(0.12, dd), LITE.pal, P.flip, 0.6, 1.4, 1); return; }
      hit(p, d, LITE.cell, 0.28, LITE.pal, 2.0, 0.36); if (full) hit(p, d, LITE.cell, 0.15, LITE.pal, 2.0, 0.3, P.spinPop, 0.05); },
  };

  // titik kerja magasin: titik lubang magasin (dari weapons.js / lobi) ada DI DALAM magasin, jadi kartu potong di sana
  // tertutup magasin & receiver. Geser 3 cm ke arah kamera (R.c, ruang senjata) supaya kartunya lahir di depan magasin.
  const magOut = (R) => R.mag.copy(R.mag0).addScaledVector(R.c, 0.03);
  // orang pertama: selama animasi isi ulang lubang magasin turun ke tepi/bawah layar (di balik dok HUD), lubang lontar bisa
  // di sisi senjata yang membelakangi kamera → kartunya tak terlihat. Titik lontar dipindah ke sisi yang menghadap kamera lalu
  // 3 cm ke arah kamera (seperti magOut). Titik magasin digeser 1 cm per langkah ke arah titik lontar itu (maks. 6 langkah)
  // sampai NDC-nya masuk (y ≥ −0,55, |x| ≤ 0,8); masih di luar → titik lontar. (Garis magasin → atas receiver menembus badan
  // receiver: kartu potong di sana tertutup senjatanya sendiri.) Tanpa alokasi.
  const vN = new THREE.Vector3(), vD = new THREE.Vector3();
  const inView = (R, p, asp) => { vN.copy(p).applyMatrix4(R.gun); const z = -vN.z; return z > 0.02 && vN.y >= -0.55 * z * VM_TAN && Math.abs(vN.x) <= 0.8 * z * VM_TAN * asp; };
  function fitFp(R, asp) {
    if (R.c.x * R.port.x < 0) R.port.x = -R.port.x;
    R.port.addScaledVector(R.c, 0.03);
    if (inView(R, R.mag, asp)) return;
    vD.copy(R.port).sub(R.mag);
    const len = vD.length();
    if (len > 1e-4) { vD.multiplyScalar(0.01 / len); for (let i = 0; i < 6 && i * 0.01 < len; i++) { R.mag.add(vD); if (inView(R, R.mag, asp)) return; } }
    R.mag.copy(R.port);
  }
  // jangkar etalase: sumbu kipas dipilih supaya bidangnya menghadap kamera lobi
  function showRig() {
    if (!showObj) return null;
    showObj.updateWorldMatrix(true, false);
    S.gun.copy(showObj.matrixWorld);
    m1.extractRotation(S.gun);
    q1.setFromRotationMatrix(m1).invert();
    S.a.set(0, 1, 0).applyQuaternion(q1).normalize();
    S.b.setFromMatrixColumn(camera.matrixWorld, 0).applyQuaternion(q1).normalize();
    m1.copy(S.gun).invert(); S.c.copy(camera.position).applyMatrix4(m1).sub(S.mag0).normalize(); magOut(S);
    S.ads = 0; S.scoped = false; S.auto = false;
    return S;
  }
  const dist2 = (p) => { const dx = p.x - camera.position.x, dy = p.y - camera.position.y, dz = p.z - camera.position.z; return dx * dx + dy * dy + dz * dz; };
  const on = () => !!theme && level > 0;
  const full = () => on() && !theme.lite; // tema lite (dampak skin langka): hanya impact()
  const tierOf = (n) => (n >= 5 ? 2 : n >= 3 ? 1 : 0);
  const F = { cx: 0, cz: 0, sx: 1, sz: 0, bx: 0, bz: 1, lod: 0 };
  function finish(T, p, from, n, lod, bonus = false) {
    let bx = p.x - from.x, bz = p.z - from.z; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl; // arah menjauhi pembunuh
    F.bx = bx; F.bz = bz; F.sx = -bz; F.sz = bx; F.cx = p.x + bx * 0.5; F.cz = p.z + bz * 0.5; F.lod = lod;
    LQ = lod === 0 ? 1 : lod === 1 ? 0.6 : 0.3; // LOD jarak: kartu kecil dikurangi, siluet besar tetap
    try { T.finisher(p, F, Math.min(2, tierOf(n) + (bonus ? 1 : 0))); } finally { LQ = 1; } // bonus set lengkap (skins.js BUNDLES): +1 tingkat
  }

  const api = {
    get level() { return level; }, atlas, world: W, get vmLayer() { return V; },
    has: (fx) => !!(fx && THEMES[fx.id] && !fx.lite), // lite = hanya dampak: tanpa fitur & peragaan efek berbentuk
    setLevel(i) { level = Math.max(0, Math.min(2, i | 0)); try { localStorage.setItem('royale.skinfx', SKINFX_LEVELS[level]); } catch (e) { /* abaikan */ } if (!level) { W.clear(); if (V) V.clear(); } },
    // adegan senjata orang pertama: lapisan kedua yang menempel senjata
    attachVm(v) {
      if (vm === v) return;
      vm = v;
      if (!V) { V = createShapeLayer({ max: 96, atlas, vm: true }); V.rng = 777; V.setLight(cSun, cAmb); }
      v.scene.add(V.group);
    },
    // tema dari skin yang dipakai: gs = entri GUN_SKINS (atau null)
    setThemes(gs) {
      const fx = gs && gs.th && gs.th.fx; theme = fx && THEMES[fx.id] ? THEMES[fx.id] : null; shots = impacts = casN = 0; pendEquip = 0;
      if (theme && theme.lite) { LITE.cell = cell[fx.shape] ?? cell.kilau4; LITE.pal = pal[fx.pal] ?? pal.emas; LITE.v = fx.v | 0; atlas.need([cell[fx.shape] !== undefined ? fx.shape : 'kilau4']); }
      else if (theme) atlas.need(theme.cells);
    },
    brass: () => (full() ? theme.brass : null),
    setLight(L) { if (L && L.sun && L.sky) { cSun.copy(L.sun).multiplyScalar(0.55); cAmb.copy(L.sky).multiplyScalar(0.5).addScalar(0.18); W.setLight(cSun, cAmb); if (V) V.setLight(cSun, cAmb); } },
    setShade(k) { W.setShade(k); if (V) V.setShade(Math.max(0.25, k)); },
    // pemain menembak. fp = orang pertama (senjata tampil); muz = moncong dunia (orang ketiga), dir = arah tembak
    fire(agent, kind, fp, muz, dir, auto) {
      if (!full() || !agent || !agent.isPlayer) return;
      shots++;
      const ok = fp && V && A.ok;
      if (ok && A.scoped) return;
      if (ok) { A.auto = !!auto; A.sz = A.ads > 0.5 ? 0.6 : 1; theme.fire(V, A, shots); }
      const every = auto ? 2 : 1;
      if (shots % every) return;
      let k = 1;
      if (ok) { // moncong layar: titik ruang kamera senjata dikali rasio FOV supaya lahir tepat di moncong yang terlihat
        const kk = Math.tan(camera.fov * D2R / 2) / VM_TAN;
        v1.copy(A.muzzle).applyMatrix4(A.gun); v1.x *= kk; v1.y *= kk; v1.applyMatrix4(camera.matrixWorld);
        if (A.ads > 0.5) k = 0.6;
      } else if (muz) v1.copy(muz); else return;
      theme.fireWorld(v1, dir, ok && A.ads > 0.5 ? 1 : cnt(W, kind === 'shotgun' || kind === 'dbs' ? 4 : 2), k, agent.pos.y, 1);
    },
    // kejadian lini waktu isi ulang senjata orang pertama (weapons.js props.cue): keluar / masuk / kokang
    cue(agent, ck) {
      if (!full() || !V || !A.ok || A.scoped) return;
      const ev = ck === 'out' || ck === 'open' ? 'out' : ck === 'in' || ck === 'close' || ck === 'shell' ? 'in' : ck === 'bolt' || ck === 'pump' || ck === 'tap' ? 'bolt' : null;
      if (ev) { V.sizeK = 1.3; try { theme.cue(V, A, ev, ck === 'shell' || ck === 'tap' ? 0.5 : 1); } finally { V.sizeK = 1; } } // isi ulang di orang pertama: kartu 1,3×
      return ev;
    },
    // cabut / periksa (weapons.js SKIN.cue). Cabut: saat kejadian tiba senjata lama masih turun (jangkar belum ada), jadi
    // efeknya ditunda sampai senjata baru tampil (paling lama 0,9 dtk)
    event(agent, ev) {
      if (!full() || !V) return;
      if (ev === 'equip') { if (A.ok && !A.scoped) theme.equip(V, A); else pendEquip = 0.9; }
      else if (ev === 'inspect' && A.ok && !A.scoped) theme.inspect(V, A);
    },
    // kait weapons.js: selongsong (p = titik lontar ruang kamera) → true = diganti kartu bertema
    hook(ev, p) { if (ev !== 'casing' || !full() || !V) return false; return theme.casing ? theme.casing(V, p, casN++) : casing(V, p, casN++, theme); },
    // peluru pemain mengenai sesuatu di p (arah peluru d)
    impact(agent, p, d) {
      if (!on() || !agent || !agent.isPlayer) return;
      const d2 = dist2(p);
      if (d2 > 60 * 60) return;
      impacts++;
      theme.impact(p, d, d2 < 25 * 25 && (impacts & 1) === 0);
    },
    // pemain menyingkirkan korban: n = kill beruntun, byGun = dengan senjata api, bonus = set bundel lengkap dipakai
    kill(victim, n, head, byGun, bonus = false) {
      if (!full() || !byGun || !victim || !victim.pos) return;
      if (V && A.ok && !A.scoped) { A.sz = 1; theme.killGun(V, A, tierOf(n), head); }
      const d2 = dist2(victim.pos);
      finish(theme, victim.pos, camera.position, n, d2 < 25 * 25 ? 0 : d2 < 80 * 80 ? 1 : 2, bonus);
      return Math.sqrt(d2);
    },
    knock(victim) { if (full() && victim && victim.pos && dist2(victim.pos) < 80 * 80) { if (theme.knock) theme.knock(victim.pos); else knockDef(victim.pos, theme); } },
    // ---------- etalase lobi ----------
    // obj = grup senjata etalase (atau null), pts = { muzzle, port, mag, top } (Vector3 ruang senjata), fx = th.fx skin itu
    show(obj, pts, fx) {
      showObj = obj || null;
      S.ok = !!(obj && api.has(fx));
      S.theme = S.ok ? THEMES[fx.id] : null;
      W.setClear(obj ? 0 : 1); // etalase: tanpa zona bersih bidikan
      if (S.ok) { S.muzzle.copy(pts.muzzle); S.port.copy(pts.port); S.mag0.copy(pts.mag); S.mag.copy(pts.mag); S.top.copy(pts.top); atlas.need(S.theme.cells); }
      else W.clear();
    },
    // peragaan: what = 'fire' | 'out' | 'in' | 'bolt' | 'equip' | 'inspect' | 'kill' | 'finisher' (p = posisi, n = beruntun)
    demo(what, n = 1, p = null) {
      if (!S.ok || !S.theme || level === 0) return false;
      const T = S.theme, R = showRig();
      if (what === 'finisher') { finish(T, p, camera.position, n, 0); return true; }
      if (!R) return false;
      if (what === 'fire') { // kartu dunia lepas pelan ke atas-kamera supaya tetap di bingkai etalase
        T.fire(W, R, 0);
        v1.copy(R.muzzle).applyMatrix4(R.gun); v2.set(0, 0, -1).transformDirection(R.gun).multiplyScalar(0.45); v2.y += 0.5; v3.setFromMatrixColumn(camera.matrixWorld, 0); v2.addScaledVector(v3, 0.45);
        T.fireWorld(v1, v2, 1, 0.55 * R.gun.getMaxScaleOnAxis(), v1.y - 1.2, 0.22);
      } else if (what === 'kill') T.killGun(W, R, tierOf(n), false);
      else if (what === 'equip') T.equip(W, R);
      else if (what === 'inspect') T.inspect(W, R);
      else { // isi ulang di etalase: kartu 1,5× (bulu 6 cm di senjata selebar bingkai nyaris tak terlihat); titik lontar dipindah
        // ke sisi senjata yang menghadap kamera (lubang lontar asli bisa di sisi belakang)
        const px = R.port.x; if (R.c.x * px < 0) R.port.x = -px;
        W.sizeK = 1.5; try { T.cue(W, R, what, 1); } finally { W.sizeK = 1; R.port.x = px; }
      }
      return true;
    },
    themeName: (fx) => (fx && THEMES[fx.id] ? THEMES[fx.id] : null),
    update(dt) {
      if (V && vm) {
        A.ok = !!vm.anchors(A);
        if (A.ok) {
          V.setAnchor(1, A.gun);
          m1.extractRotation(A.gun); q1.setFromRotationMatrix(m1).invert(); // sumbu layar di ruang senjata
          A.a.set(0, 1, 0).applyQuaternion(q1); A.b.set(1, 0, 0).applyQuaternion(q1); A.c.set(0, 0, 1).applyQuaternion(q1);
          A.mag0.copy(A.mag); magOut(A); fitFp(A, vm.camera ? vm.camera.aspect : 16 / 9);
          if (pendEquip > 0 && theme && level > 0 && !A.scoped) { pendEquip = 0; A.sz = 1; theme.equip(V, A); }
        }
        if (pendEquip > 0) pendEquip -= dt;
        V.update(dt);
      }
      if (showObj && S.ok) { showObj.updateWorldMatrix(true, false); W.setAnchor(1, showObj.matrixWorld); }
      // sisa sel dibangun sedikit-sedikit di lobi, bukan saat bertanding. 5 ms: sel kini dicicil per langkah, jadi irisan ±5 ms
      // (dulu 3 ms dengan sel utuh → irisan rata-rata ±5 ms, puncak 12–15 ms); jumlah frame sampai siap ± sama
      if (!atlas.ready && !(V && A.ok)) atlas.buildSome(5);
      W.update(dt);
    },
    // atlas tema terpasang + program shader di muka (dipanggil saat memuat): kedua varian sasaran (HDR & layar)
    warm(renderer, rt) {
      atlas.need(THEMES.merak.cells);
      if (!renderer) return;
      try {
        renderer.initTexture(atlas.tex); renderer.initTexture(atlas.tex2); renderer.initTexture(atlas.pal);
        const s = new THREE.Scene(), g = W.group, par = g.parent;
        s.add(g); W.show(true);
        const prev = renderer.getRenderTarget();
        if (rt) { renderer.setRenderTarget(rt); renderer.compile(s, camera); }
        renderer.setRenderTarget(null); renderer.compile(s, camera);
        renderer.setRenderTarget(prev);
        W.show(false); if (par) par.add(g);
      } catch (e) { console.warn('Kompilasi efek skin gagal:', e.message); }
    },
    stats: () => ({ vm: V ? V.stats() : { alive: 0, peak: 0, emitted: 0 }, world: W.stats() }),
  };
  return api;
}
