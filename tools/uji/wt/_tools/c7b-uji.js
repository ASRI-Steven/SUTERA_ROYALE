// c7b-uji.js — alat uji Senjata C7b (4 Des 2026). Alat lokal, BUKAN bagian repo; jangan disalin ke web/.
// Salinan m4d-c7.js (C7, 27 Nov) yang diperluas. Butuh setup.js (__T), vwaktu.js (__V), fpskin.js (__H), c7b-c7teks.js
// (__C7TEKS / __MAINTEKS = teks VM_FS_LIGHT persis dari git 6bce7f0 / 98d54b6). Kode game TIDAK diubah.
// Varian dibuat DI HALAMAN UJI: onBeforeCompile material view-model dibungkus, VM_FS_LIGHT yang disajikan (NOW) diganti teks
// main atau C7, kunci program diberi akhiran → main | C7 | sekarang dibandingkan pada frame yang SAMA (waktu beku).
//   cdp run c7b-uji.js → window.__C7B
//   __C7B.varian(v)          'main' | 'c7' | 'now' (kode disajikan) | 'alb' (keluaran = albedo linear sesudah skin)
//   __C7B.coba(teks, id)     VM_FS_LIGHT diganti teks calon (kalibrasi; kunci '-coba<id>')
//   __C7B.cahaya()           keyK, gerbang uVmSh terakhir (dibaca saat adegan VM digambar), langit/tanah, kamera terhalang?
//   __C7B.ukur()             adegan VM saja → target float linear: luminans per bahan + kotak senjata (baris 0 = bawah)
//   __C7B.layar(t)           satu frame penuh (post.render; Hemat: jalur tanpa post seperti main.js) → piksel sRGB 8 bit
//   __C7B.banding(list, t)   layar() main vs tiap varian di list (+ uji nol main vs main) → selisih /255 + rona
//   __C7B.konfig(o)          satu potret: skin, senjata, pinggul/ADS → ukur per varian + banding
//   __C7B.tampil(v, t)       pasang varian lalu render (untuk cdp shot; waktu tetap beku)
const G = window.__G, V = window.__V, H = window.__H;
if (!V || !H) return 'pasang vwaktu.js + fpskin.js dulu';
if (!window.__C7TEKS) return 'pasang c7b-c7teks.js dulu';
const THREE = await import('three');
const MAIN = window.__MAINTEKS, C7 = window.__C7TEKS;
const src = await (await fetch('/game/weapons.js', { cache: 'no-store' })).text();
const TAG = 'const VM_FS_LIGHT = `', a0 = src.indexOf(TAG) + TAG.length, b0 = src.indexOf('`;', a0);
const NOW = src.slice(a0, b0);
const C = window.__C7BC || (window.__C7BC = { v: 'now', ganti: null, key: '', miss: 0, hit: 0, wrapped: 0, uSh: null, lastSh: null, paksaSh: null });
Object.assign(C, { nowIsC7: NOW === C7, nowIsMain: NOW === MAIN, nowLen: NOW.length, nowHasSh: NOW.indexOf('uVmSh') >= 0 });
const ALB = '\n  gl_FragColor = vec4(diffuseColor.rgb, 1.0); return;\n';
const WR = window.__C7BWR || (window.__C7BWR = new WeakSet());
function vmMats() {
  const out = new Set(), vm = G.player.vm;
  const visit = (o) => o.traverse((x) => { const m = x.material; if (m && !Array.isArray(m) && m.userData && m.userData.vm) out.add(m); });
  visit(vm.scene); for (const g of vm.gunRoots()) visit(g);
  return out;
}
function wrap(m) {
  if (WR.has(m)) return;
  const ob = m.onBeforeCompile, ok = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    ob.call(this, sh, r);
    if (sh.uniforms.uVmSh) C.uSh = sh.uniforms.uVmSh;
    if (C.ganti != null) { if (sh.fragmentShader.indexOf(NOW) < 0) C.miss++; else { sh.fragmentShader = sh.fragmentShader.split(NOW).join(C.ganti); C.hit++; } }
  };
  m.customProgramCacheKey = function () { return ok.call(this) + C.key; };
  WR.add(m); C.wrapped++;
}
// gerbang yang dipakai adegan VM (dibaca sesudah onBeforeRender adegan; paksaSh = nilai uji)
if (!G.player.vm.scene.__c7b) {
  const sc = G.player.vm.scene, ob = sc.onBeforeRender;
  sc.onBeforeRender = function (...a) { ob.apply(this, a); if (C.uSh) { if (C.paksaSh != null) C.uSh.value = C.paksaSh; C.lastSh = C.uSh.value; } };
  sc.__c7b = true;
}
function mode(ganti, key, v) {
  const ms = vmMats();
  for (const m of ms) wrap(m);
  C.ganti = ganti; C.key = key; C.v = v;
  for (const m of ms) m.needsUpdate = true;
  return { v, key, mats: ms.size, wrapped: C.wrapped, hit: C.hit, miss: C.miss };
}
function varian(v) {
  if (v === 'main') return mode(MAIN, '-main', v);
  if (v === 'c7') return mode(C7, '-c7', v);
  if (v === 'alb') return mode(NOW + ALB, '-alb', v);
  return mode(null, '', 'now');
}
const coba = (txt, id) => mode(txt, '-coba' + id, 'coba' + id);
// ---------- cahaya & titik teduh ----------
const sunHit = (x, y, h) => { const s = G.R.sunDir; return G.col.ray(x, y, h, s.x, -s.z, s.y, 300) < 300; };
function titik(x, y, r = 60, st = 2, teduh = true) {
  const out = [];
  for (let dx = -r; dx <= r; dx += st) for (let dy = -r; dy <= r; dy += st) {
    const px = x + dx, py = y + dy;
    if (G.col.inBuilding(px, py) >= 0) continue;
    let ok = true;
    for (const h of [1.3, 1.6, 1.9]) if (sunHit(px, py, h) !== teduh) { ok = false; break; }
    if (ok) out.push([px, py, +Math.hypot(dx, dy).toFixed(1)]);
  }
  return out.sort((p, q) => p[2] - q[2]).slice(0, 24);
}
function lights() {
  let hemi = null, key = null;
  G.player.vm.scene.traverse((o) => { if (o.isHemisphereLight && !hemi) hemi = o; if (o.isDirectionalLight && !key) key = o; });
  return { hemi, key };
}
function cahaya() {
  const { hemi, key } = lights(), c = G.camera.position, sunI = G.R ? G.R.sunIntensity : 2.2;
  let env = null;
  for (const m of vmMats()) if (m.userData.env0) { env = m.envMapIntensity / m.userData.env0; break; }
  const f = (col, k) => col.toArray().map((v) => +(v * k).toFixed(4));
  return { keyK: +(key.intensity / sunI).toFixed(4), hemiI: +hemi.intensity.toFixed(3), gerbang: C.lastSh == null ? null : +C.lastSh.toFixed(4),
    langitU: f(hemi.color, hemi.intensity), tanahU: f(hemi.groundColor, hemi.intensity), envK: env == null ? null : +env.toFixed(3),
    kamera: [+c.x.toFixed(1), +(-c.z).toFixed(1), +c.y.toFixed(2)], terhalang: sunHit(c.x, -c.z, c.y), tingkat: G.post ? G.post.tier.id : null,
    skala: G.renderer.getPixelRatio(), W: G.renderer.domElement.width, H: G.renderer.domElement.height };
}
// ---------- ukur: adegan VM saja, target float ----------
const IDS = ['?', 'dark', 'poly', 'metal', 'steel', 'grip', 'rubber', 'olive', 'yellow', 'red', 'wood', 'gold', 'canister', 'glove', 'sleeve', 'cuff', 'skin', 'glass', 'lens', 'dot'];
const HAND = new Set(['glove', 'sleeve', 'cuff', 'skin']);
let rtB = null, rtI = null, fB = null, fI = null;
function targets(W, H) {
  if (rtB && rtB.width === W && rtB.height === H) return;
  if (rtB) { rtB.dispose(); rtI.dispose(); }
  const o = { type: THREE.FloatType, depthBuffer: true, stencilBuffer: true };
  rtB = new THREE.WebGLRenderTarget(W, H, o); rtI = new THREE.WebGLRenderTarget(W, H, o);
  fB = new Float32Array(W * H * 4); fI = new Float32Array(W * H * 4);
}
function draw(t, scene, cam, out) {
  const R = G.renderer, prev = R.getRenderTarget(), ac = R.autoClear, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
  try {
    R.setRenderTarget(t); R.setClearColor(0x000000, 0); R.autoClear = true;
    R.render(scene, cam);
    if (out) R.readRenderTargetPixels(t, 0, 0, t.width, t.height, out);
  } finally { R.setRenderTarget(prev); R.setClearColor(cc, ca); R.autoClear = ac; }
}
const idMats = new Map(), unknown = new Set(), NOP = () => {};
function idOf(o) {
  const m = o.material, nm = ((m && m.name) || '').replace(/\.\d+$/, '');
  let id = IDS.indexOf(nm);
  if (id < 0) { id = 0; unknown.add(nm || (m && m.type) || '?'); }
  return id;
}
function idMaterial(src, id) {
  let m = idMats.get(src.uuid + ':' + id);
  if (!m) {
    m = new THREE.MeshBasicMaterial();
    for (const k of ['side', 'transparent', 'depthWrite', 'depthTest', 'colorWrite', 'stencilWrite', 'stencilRef', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass', 'stencilWriteMask', 'stencilFuncMask']) m[k] = src[k];
    m.color.setRGB(id, 0, 1, THREE.LinearSRGBColorSpace);
    idMats.set(src.uuid + ':' + id, m);
  }
  return m;
}
function quant(arr, q) { if (!arr.length) return null; return arr[Math.min(arr.length - 1, Math.floor(q * (arr.length - 1) + 0.5))]; }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function idPass() {
  const vm = G.player.vm, R = G.renderer, W = R.domElement.width, H = R.domElement.height, L = G.sfx && G.sfx.vmLayer;
  targets(W, H);
  const lv = L ? L.group.visible : false;
  if (L) L.group.visible = false;
  const sw = [];
  try {
    vm.scene.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material)) { let hand = false; for (let p = o; p; p = p.parent) if (/^fp_/.test(p.name || '')) hand = true; const id = idOf(o); sw.push([o, o.material, Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') ? o.onBeforeRender : null]); o.material = idMaterial(o.material, hand && !HAND.has(IDS[id]) ? 16 : id); o.onBeforeRender = NOP; } });
    draw(rtI, vm.scene, vm.camera, fI);
  } finally { for (const [o, m, ob] of sw) { o.material = m; if (ob) o.onBeforeRender = ob; else delete o.onBeforeRender; } if (L) L.group.visible = lv; }
}
// mk: ambang topeng (lo, hi) untuk ringkasan albedo
function ukur(opts = {}) {
  const vm = G.player.vm, R = G.renderer, W = R.domElement.width, H = R.domElement.height, L = G.sfx && G.sfx.vmLayer;
  targets(W, H);
  const lv = L ? L.group.visible : false;
  if (L) L.group.visible = false; // kartu efek skin VM tidak ikut diukur
  try { draw(rtB, vm.scene, vm.camera, null); draw(rtB, vm.scene, vm.camera, fB); } finally { if (L) L.group.visible = lv; }
  if (!opts.reuseId) idPass();
  if (opts.simpan) lastF[opts.simpan] = fB.slice();
  const per = {}, perM = {}, box = [W, H, -1, -1], hbox = [W, H, -1, -1];
  for (let p = 0, o = 0; p < W * H; p++, o += 4) {
    if (fI[o + 2] < 0.5) continue;
    const id = Math.round(fI[o]), nm = IDS[id] || '?', x = p % W, y = (p / W) | 0;
    const l = 0.2126 * fB[o] + 0.7152 * fB[o + 1] + 0.0722 * fB[o + 2], mx = Math.max(fB[o], fB[o + 1], fB[o + 2]);
    (per[nm] || (per[nm] = [])).push(l); (perM[nm] || (perM[nm] = [])).push(mx);
    const bx = HAND.has(nm) ? hbox : id >= 1 && id <= 12 ? box : null;
    if (bx) { if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y; }
  }
  const st = {};
  for (const k in per) { const a = per[k].sort((u, v) => u - v), b = perM[k].sort((u, v) => u - v); st[k] = { n: a.length, p10: +quant(a, 0.1).toFixed(4), p25: +quant(a, 0.25).toFixed(4), med: +quant(a, 0.5).toFixed(4), p75: +quant(a, 0.75).toFixed(4), maxMed: +quant(b, 0.5).toFixed(4) }; }
  const dp = (per.dark || []).concat(per.poly || []).sort((u, v) => u - v);
  // topeng (bermakna di mode albedo): rata-rata atas piksel bahan senjata; lum = C7 (0,03; 0,12), max = C7b (lo, hi)
  const lo = opts.lo || 0.03, hi = opts.hi || 0.12;
  let mL = 0, mM = 0, mn = 0;
  for (const k in per) { if (HAND.has(k) || k === 'glass' || k === 'lens' || k === 'dot' || k === '?') continue; for (let i = 0; i < per[k].length; i++) { mL += 1 - sm(0.03, 0.12, per[k][i]); mn++; } for (const v of perM[k]) mM += 1 - sm(lo, hi, v); }
  return { W, H, bahan: st, darkPoly: dp.length ? +quant(dp, 0.5).toFixed(4) : null, kotak: box, kotakTangan: hbox, topengLum: mn ? +(mL / mn).toFixed(3) : null, topengMax: mn ? +(mM / mn).toFixed(3) : null, tidakDikenal: [...unknown] };
}
// ---------- layar penuh ----------
function layar(t) {
  const R = G.renderer, gl = R.getContext(), vm = G.player.vm, post = G.post;
  R.setRenderTarget(null);
  if (post && post.tier.post) post.render(G.scene, G.camera, vm, { sunDir: G.R.sunDir, exposure: 1, under: false, time: t, scope: vm.scopeMask });
  else { // Hemat: sama dengan main.js (tanpa post)
    R.render(G.scene, G.camera);
    R.autoClear = false; R.clear(false, true, true); R.render(vm.scene, vm.camera); R.autoClear = true;
  }
  const W = R.domElement.width, H = R.domElement.height, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { W, H, px };
}
function tampil(v, t) { varian(v); layar(t); return layar(t).W; }
function hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 0) { if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; } return [h, mx ? d / mx : 0, mx / 255]; }
function selisih(A, B, box, mask) { // mask: 1 = bahan senjata, 2 = tangan/lengan (pas ID terakhir)
  const { W, H } = A; let s = 0, n = 0, sf = 0, nf = 0, sg = 0, ng = 0, sh = 0, nh = 0, mx = 0, big = 0, sbh = 0, nbh = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, d = (Math.abs(A.px[o] - B.px[o]) + Math.abs(A.px[o + 1] - B.px[o + 1]) + Math.abs(A.px[o + 2] - B.px[o + 2])) / 3;
    const k = mask ? mask[y * W + x] : 0;
    sf += d; nf++;
    if (box && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]) { s += d; n++; if (d > mx) mx = d; if (d > 8) big++; if (k !== 2) { sbh += d; nbh++; } }
    if (k === 1) { sg += d; ng++; } else if (k === 2) { sh += d; nh++; }
  }
  const f = (a, b) => (b ? +(a / b).toFixed(3) : null);
  return { kotak: f(s, n), kotakTanpaTangan: f(sbh, nbh), senjata: f(sg, ng), tangan: f(sh, nh), layar: f(sf, nf), maks: +mx.toFixed(1), lebih8: n ? +(big / n * 100).toFixed(2) : null };
}
// rona: piksel senjata di kotak yang berwarna di main (S ≥ 0,35, V ≥ 0,10, HSV dari sRGB 8 bit) → |Δhue| varian − main
// (derajat, melingkar) + merah (hue main ≤ 30° atau ≥ 330°): rata-rata melingkar hue main vs varian, saturasi, keluar = porsi
// piksel merah yang di varian tidak lagi merah (hue di luar ±30° atau S < 0,2)
function rona(A, B, box, mask) {
  const { W } = A, dh = [], dr = [];
  let nr = 0, keluar = 0, cA = 0, sA_ = 0, cB = 0, sB_ = 0, satA = 0, satB = 0;
  for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= box[2]; x++) {
    if (!mask || mask[y * W + x] !== 1) continue;
    const o = (y * W + x) * 4, a = hsv(A.px[o], A.px[o + 1], A.px[o + 2]);
    if (a[1] < 0.35 || a[2] < 0.1) continue;
    const b = hsv(B.px[o], B.px[o + 1], B.px[o + 2]);
    let d = Math.abs(b[0] - a[0]); if (d > 180) d = 360 - d;
    dh.push(d);
    if (a[0] <= 30 || a[0] >= 330) {
      nr++; dr.push(d);
      const ra = a[0] * Math.PI / 180, rb = b[0] * Math.PI / 180;
      cA += Math.cos(ra); sA_ += Math.sin(ra); cB += Math.cos(rb); sB_ += Math.sin(rb); satA += a[1]; satB += b[1];
      if (!((b[0] <= 30 || b[0] >= 330) && b[1] >= 0.2)) keluar++;
    }
  }
  dh.sort((u, v) => u - v); dr.sort((u, v) => u - v);
  const ang = (s, c) => { let h = Math.atan2(s, c) * 180 / Math.PI; if (h < 0) h += 360; return +h.toFixed(1); };
  return { n: dh.length, med: dh.length ? +quant(dh, 0.5).toFixed(2) : null, p90: dh.length ? +quant(dh, 0.9).toFixed(2) : null, lebih10: dh.length ? +(dh.filter((d) => d > 10).length / dh.length * 100).toFixed(2) : null,
    merah: nr ? { n: nr, hueMain: ang(sA_, cA), hueVarian: ang(sB_, cB), medDh: +quant(dr, 0.5).toFixed(2), p90Dh: +quant(dr, 0.9).toFixed(2), satMain: +(satA / nr).toFixed(3), satVarian: +(satB / nr).toFixed(3), keluar: +(keluar / nr * 100).toFixed(2) } : null };
}
function gunMaskNow() { // 1 = piksel bahan senjata, 2 = tangan/lengan, 3 = kaca/lensa, dari pas ID terakhir
  if (!fI) return null;
  const n = fI.length / 4, m = new Uint8Array(n);
  for (let p = 0, o = 0; p < n; p++, o += 4) if (fI[o + 2] > 0.5) { const id = Math.round(fI[o]); if (id >= 1 && id <= 12) m[p] = 1; else if (id >= 13 && id <= 16) m[p] = 2; else if (id === 17 || id === 18) m[p] = 3; }
  return m;
}
const last = { A: null, B: {} }, lastF = {};
// rona di ruang LINEAR (target float ukur(), sebelum tonemap): piksel bahan (mask 1 = senjata, 2 = tangan) yang berkroma di
// varian acuan (S linear ≥ 0,35, luminans ≥ 1e-4 → piksel gelap tetap punya rona) → |Δhue| varian − acuan (derajat) +
// merah (hue acuan ≤ 30° atau ≥ 330°): hue rata-rata melingkar, saturasi, keluar = porsi yang tidak lagi merah (di luar ±30° atau S < 0,2)
function hsvF(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 0) { if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; } return [h, mx > 0 ? d / mx : 0, 0.2126 * r + 0.7152 * g + 0.0722 * b]; }
function ronaF(va, vb, which = 1) {
  const A = lastF[va], Bf = lastF[vb], m = gunMaskNow();
  if (!A || !Bf || !m) return null;
  const dh = [], dr = [];
  let nr = 0, keluar = 0, cA = 0, sA_ = 0, cB = 0, sB_ = 0, satA = 0, satB = 0, lA = 0, lB = 0;
  for (let p = 0, o = 0; p < m.length; p++, o += 4) {
    if (m[p] !== which) continue;
    const a = hsvF(A[o], A[o + 1], A[o + 2]);
    if (a[1] < 0.35 || a[2] < 1e-4) continue;
    const b = hsvF(Bf[o], Bf[o + 1], Bf[o + 2]);
    let d = Math.abs(b[0] - a[0]); if (d > 180) d = 360 - d;
    dh.push(d);
    if (a[0] <= 30 || a[0] >= 330) {
      nr++; dr.push(d);
      const ra = a[0] * Math.PI / 180, rb = b[0] * Math.PI / 180;
      cA += Math.cos(ra); sA_ += Math.sin(ra); cB += Math.cos(rb); sB_ += Math.sin(rb); satA += a[1]; satB += b[1]; lA += a[2]; lB += b[2];
      if (!((b[0] <= 30 || b[0] >= 330) && b[1] >= 0.2)) keluar++;
    }
  }
  dh.sort((u, v) => u - v); dr.sort((u, v) => u - v);
  const ang = (s, c) => { let h = Math.atan2(s, c) * 180 / Math.PI; if (h < 0) h += 360; return +h.toFixed(1); };
  return { n: dh.length, med: dh.length ? +quant(dh, 0.5).toFixed(2) : null, p90: dh.length ? +quant(dh, 0.9).toFixed(2) : null, lebih10: dh.length ? +(dh.filter((d) => d > 10).length / dh.length * 100).toFixed(2) : null,
    merah: nr ? { n: nr, hueAcuan: ang(sA_, cA), hueVarian: ang(sB_, cB), medDh: +quant(dr, 0.5).toFixed(2), p90Dh: +quant(dr, 0.9).toFixed(2), satAcuan: +(satA / nr).toFixed(3), satVarian: +(satB / nr).toFixed(3), lumAcuan: +(lA / nr).toFixed(4), lumVarian: +(lB / nr).toFixed(4), keluar: +(keluar / nr * 100).toFixed(2) } : null };
}
function banding(box, t, list = ['c7', 'now']) {
  const gm = gunMaskNow();
  varian('main'); layar(t); const A = layar(t), A2 = layar(t);
  const out = { nol: selisih(A, A2, box, gm) };
  last.A = A; last.B = {};
  for (const v of list) { if (v.startsWith('coba:')) { const [, id] = v.split(':'); coba(window.__C7B.calon[id], id); } else varian(v); layar(t); const B = layar(t); last.B[v] = B; out[v] = { ...selisih(A, B, box, gm), rona: rona(A, B, box, gm) }; }
  varian('now');
  return out;
}
// kotak senjata di koordinat CSS layar (y dari atas), untuk memotong tangkapan layar
function kotakCss(box, pad = 0.06) {
  const R = G.renderer, W = R.domElement.width, H = R.domElement.height, cw = R.domElement.clientWidth, ch = R.domElement.clientHeight, sx = cw / W, sy = ch / H;
  const bw = box[2] - box[0], bh = box[3] - box[1], px = bw * pad, py = bh * pad;
  const x0 = Math.max(0, box[0] - px), x1 = Math.min(W - 1, box[2] + px), y0 = Math.max(0, H - 1 - (box[3] + py)), y1 = Math.min(H - 1, H - 1 - (box[1] - py));
  return [Math.round(x0 * sx), Math.round(y0 * sy), Math.round((x1 - x0) * sx), Math.round((y1 - y0) * sy)];
}
// satu potret: skin & senjata dipasang, pinggul/ADS, ukur tiap varian + banding. ukurList = varian yang diukur luminansnya
async function konfig({ kind = 'ar', skin = 'gun_default', ads = false, list = ['c7', 'now'], ukurList = null, settle = 0 } = {}) {
  await H.theme(skin);
  await H.gun(kind);
  G.player.st.ads = !!ads;
  await H.watch(ads ? 60 : 12 + settle);
  const t = V.t / 1000, u = {};
  for (const v of ukurList || ['main', ...list]) { if (v.startsWith('coba:')) { const [, id] = v.split(':'); coba(window.__C7B.calon[id], id); } else varian(v); u[v] = ukur({ reuseId: v !== (ukurList || ['main'])[0], simpan: v }); }
  varian('now');
  const box = u[Object.keys(u)[0]].kotak;
  const b = banding(box, t, list);
  const ring = (r) => ({ darkPoly: r.darkPoly, dark: r.bahan.dark ? r.bahan.dark.med : null, poly: r.bahan.poly ? r.bahan.poly.med : null, grip: r.bahan.grip ? r.bahan.grip.med : null, glove: r.bahan.glove ? r.bahan.glove.med : null, wood: r.bahan.wood ? r.bahan.wood.med : null });
  const uu = {}; for (const k in u) uu[k] = ring(u[k]);
  const rf = {}; const ks = Object.keys(u); for (const k of ks.slice(1)) rf[k] = { senjata: ronaF(ks[0], k, 1), tangan: ronaF(ks[0], k, 2) };
  return { kind, skin, ads: G.player.st.ads, cahaya: cahaya(), kotak: box, kotakCss: kotakCss(box), lum: uu, ronaLin: rf, beda: b, varian: { hit: C.hit, miss: C.miss }, logs: (window.__LOGS || []).length };
}
window.__C7B = Object.assign(window.__C7B || { calon: {} }, { C, NOW, MAIN, C7, lastF, ronaF, varian, coba, mode, titik, cahaya, ukur, idPass, layar, banding, tampil, lights, sunHit, selisih, rona, gunMaskNow, kotakCss, konfig, last, vmMats });
return { nowIsC7: C.nowIsC7, nowIsMain: C.nowIsMain, nowLen: NOW.length, nowHasSh: C.nowHasSh };
