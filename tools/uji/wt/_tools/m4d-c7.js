// m4d-c7.js — alat uji Senjata M4d C7 (27 Nov 2026). Alat lokal, BUKAN bagian repo; jangan disalin ke web/.
// Butuh setup.js (__T), vwaktu.js (__V), fpskin.js (__H). Kode game TIDAK diubah.
// Varian "lama" (shader HEAD 9d639f2) dibuat DI HALAMAN UJI: onBeforeCompile material view-model dibungkus, isi VM_FS_LIGHT
// sekarang (dibaca dari /game/weapons.js yang disajikan) diganti teks VM_FS_LIGHT HEAD, kunci program diberi akhiran '-lama'.
// Jadi sebelum | sesudah dibandingkan pada frame yang SAMA (waktu beku), tanpa derau antar-muat.
//   cdp run m4d-c7.js → window.__C7
//   __C7.titik(x, y, r, langkah, teduh)  titik luar gedung di sekitar (x, y): teduh = terhalang matahari (uji main.js:
//                                        col.ray ke matahari < 300 m), false = kena matahari. → [[x, y, jarak], …]
//   __C7.cahaya()                        keadaan cahaya VM: keyK, intensitas langit/tanah (hemi), envK, kamera kena matahari?
//   __C7.varian(lama)                    true = shader HEAD; false = kode sekarang
//   __C7.coba(teks, id)                  VM_FS_LIGHT diganti teks lain (kalibrasi di halaman uji saja; kunci program '-coba<id>')
//   __C7.albedo()                        keluaran shader = albedo linear (diffuseColor sesudah skin) → ukur() memberi topeng C7
//   __C7.ukur()                          adegan VM saja → target float linear: luminans per bahan (median, p10, p25, p75, n)
//                                        + kotak senjata (piksel, baris 0 = bawah) + kotak tangan
//   __C7.layar(t)                        satu post.render penuh ke kanvas (waktu t dtk) → Uint8Array RGBA (sRGB, baris 0 = bawah)
//   __C7.banding(kotak, t)               layar() lama vs baru (+ uji nol lama vs lama) → selisih mutlak rata-rata (/255) di kotak
//                                        senjata, di piksel senjata, dan di seluruh layar
//   __C7.tampil(lama, t)                 pasang varian lalu satu post.render (untuk `cdp shot`; waktu tetap beku)
const G = window.__G, V = window.__V;
if (!V) return 'pasang vwaktu.js dulu';
const THREE = await import('three');
const OLD = `
  { float vmAo = vWx.x, vmD = mix(1.0, vmAo, 0.5);
    reflectedLight.indirectDiffuse *= vmAo; reflectedLight.indirectSpecular *= mix(1.0, vmAo, 0.85);
    reflectedLight.directDiffuse *= vmD; reflectedLight.directSpecular *= vmD; }
`;
const src = await (await fetch('/game/weapons.js', { cache: 'no-store' })).text();
const TAG = 'const VM_FS_LIGHT = `', a0 = src.indexOf(TAG) + TAG.length, b0 = src.indexOf('`;', a0);
const NOW = src.slice(a0, b0);
// keadaan & daftar bungkus disimpan di window → memuat ulang alat ini di halaman yang sama tidak membungkus dua kali
const C = window.__C7C || (window.__C7C = { lama: false, ganti: null, key: '', miss: 0, hit: 0, wrapped: 0 });
Object.assign(C, { same: NOW === OLD, nowLen: NOW.length });
const ALB = '\n  gl_FragColor = vec4(diffuseColor.rgb, 1.0); return;\n';
const WR = window.__C7WR || (window.__C7WR = new WeakSet());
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
    if (C.ganti != null) { if (sh.fragmentShader.indexOf(NOW) < 0) C.miss++; else { sh.fragmentShader = sh.fragmentShader.split(NOW).join(C.ganti); C.hit++; } }
  };
  m.customProgramCacheKey = function () { return ok.call(this) + C.key; };
  WR.add(m); C.wrapped++;
}
function mode(ganti, key) {
  const ms = vmMats();
  for (const m of ms) wrap(m);
  C.ganti = ganti; C.key = key; C.lama = key === '-lama';
  for (const m of ms) m.needsUpdate = true;
  return { key, mats: ms.size, wrapped: C.wrapped, hit: C.hit, miss: C.miss, same: C.same };
}
const varian = (lama) => (lama ? mode(OLD, '-lama') : mode(null, ''));
const f4 = (v) => (Math.round(v * 10000) / 10000).toString();
function teks(k1, k2, p, norm) { // VM_FS_LIGHT calon untuk coba(); k1 isi belahan, k2 tepi fresnel, p pangkat fresnel, norm = warna (tanpa intensitas)
  const sky = norm ? 'vec3 vmSky = hemisphereLights[0].skyColor / vmSl, vmGnd = hemisphereLights[0].groundColor / vmSl;' : 'vec3 vmSky = hemisphereLights[0].skyColor, vmGnd = hemisphereLights[0].groundColor;';
  const sl = norm ? '      float vmSl = max(dot(hemisphereLights[0].skyColor, vec3(0.2126, 0.7152, 0.0722)), 1e-3);\n' : '';
  return '\n  { float vmAo = vWx.x, vmD = mix(1.0, vmAo, 0.5);\n#if NUM_HEMI_LIGHTS > 0 && !defined(VM_GLASS)\n    {\n' +
    '      float vmDk = 1.0 - smoothstep(0.03, 0.12, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));\n' + sl + '      ' + sky + '\n' +
    '      reflectedLight.indirectDiffuse += vmDk * ' + f4(k1) + ' * mix(vmGnd, vmSky, 0.5 + 0.5 * dot(geometryNormal, hemisphereLights[0].direction));\n' +
    '      reflectedLight.indirectSpecular += vmDk * ' + f4(k2) + ' * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), ' + p.toFixed(1) + ') * vmSky; }\n#endif\n' +
    '    reflectedLight.indirectDiffuse *= vmAo; reflectedLight.indirectSpecular *= mix(1.0, vmAo, 0.85);\n    reflectedLight.directDiffuse *= vmD; reflectedLight.directSpecular *= vmD; }\n';
}
const cobaV = (k1, k2, p, norm) => coba(teks(k1, k2, p, norm), '_' + k1 + '_' + k2 + '_' + p + (norm ? 'n' : ''));
const coba = (txt, id) => mode(txt, '-coba' + id);
const albedo = () => mode(NOW + ALB, '-alb');
// ---------- cahaya & titik teduh ----------
const sunHit = (x, y, h) => { const s = G.R.sunDir; return G.col.ray(x, y, h, s.x, -s.z, s.y, 300) < 300; };
function titik(x, y, r = 60, st = 2, teduh = true) {
  const out = [];
  for (let dx = -r; dx <= r; dx += st) for (let dy = -r; dy <= r; dy += st) {
    const px = x + dx, py = y + dy;
    if (G.col.inBuilding(px, py) >= 0) continue;
    let ok = true;
    for (const h of [1.3, 1.6, 1.9]) if (sunHit(px, py, h) !== teduh) { ok = false; break; } // seluruh rentang tinggi mata sama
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
  return { keyK: +(key.intensity / sunI).toFixed(3), keyI: +key.intensity.toFixed(3), hemiI: +hemi.intensity.toFixed(3),
    langitU: f(hemi.color, hemi.intensity), tanahU: f(hemi.groundColor, hemi.intensity), envK: env == null ? null : +env.toFixed(3),
    kamera: [+c.x.toFixed(1), +(-c.z).toFixed(1), +c.y.toFixed(2)], terhalang: sunHit(c.x, -c.z, c.y) };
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
    R.readRenderTargetPixels(t, 0, 0, t.width, t.height, out);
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
  let m = idMats.get(src.uuid);
  if (!m) {
    m = new THREE.MeshBasicMaterial();
    for (const k of ['side', 'transparent', 'depthWrite', 'depthTest', 'colorWrite', 'stencilWrite', 'stencilRef', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass', 'stencilWriteMask', 'stencilFuncMask']) m[k] = src[k];
    m.color.setRGB(id, 0, 1, THREE.LinearSRGBColorSpace);
    idMats.set(src.uuid, m);
  }
  return m;
}
function quant(arr, q) { if (!arr.length) return null; return arr[Math.min(arr.length - 1, Math.floor(q * (arr.length - 1) + 0.5))]; }
function ukur() {
  const vm = G.player.vm, R = G.renderer, W = R.domElement.width, H = R.domElement.height, L = G.sfx && G.sfx.vmLayer;
  targets(W, H);
  const lv = L ? L.group.visible : false;
  if (L) L.group.visible = false; // kartu efek skin VM tidak ikut diukur
  const sw = [];
  try {
    draw(rtB, vm.scene, vm.camera, fB);
    vm.scene.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material)) { let hand = false; for (let p = o; p; p = p.parent) if (/^fp_/.test(p.name || '')) hand = true; const id = idOf(o); sw.push([o, o.material, Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') ? o.onBeforeRender : null]); o.material = idMaterial(o.material, hand && !HAND.has(IDS[id]) ? 16 : id); o.onBeforeRender = NOP; } });
    draw(rtI, vm.scene, vm.camera, fI);
  } finally { for (const [o, m, ob] of sw) { o.material = m; if (ob) o.onBeforeRender = ob; else delete o.onBeforeRender; } if (L) L.group.visible = lv; }
  const per = {}, box = [W, H, -1, -1], hbox = [W, H, -1, -1];
  for (let p = 0, o = 0; p < W * H; p++, o += 4) {
    if (fI[o + 2] < 0.5) continue; // tidak ada mesh (kanal biru ID = 1)
    const id = Math.round(fI[o]), nm = IDS[id] || '?', x = p % W, y = (p / W) | 0;
    const l = 0.2126 * fB[o] + 0.7152 * fB[o + 1] + 0.0722 * fB[o + 2];
    (per[nm] || (per[nm] = [])).push(l);
    const bx = HAND.has(nm) ? hbox : id >= 1 && id <= 12 ? box : null; // kotak senjata = bahan senjata saja (dark … canister)
    if (bx) { if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y; }
  }
  const st = {};
  for (const k in per) { const a = per[k].sort((u, v) => u - v); st[k] = { n: a.length, p10: +quant(a, 0.1).toFixed(4), p25: +quant(a, 0.25).toFixed(4), med: +quant(a, 0.5).toFixed(4), p75: +quant(a, 0.75).toFixed(4) }; }
  const dp = (per.dark || []).concat(per.poly || []).sort((u, v) => u - v);
  let mk = 0, mn = 0, dk = 0; // topeng C7 = 1 − smoothstep(0,03; 0,12; L) atas piksel senjata (bermakna di mode albedo)
  for (const k in per) { if (HAND.has(k) || k === 'glass' || k === 'lens' || k === 'dot' || k === '?') continue; for (const l of per[k]) { const t = Math.min(1, Math.max(0, (l - 0.03) / 0.09)); mk += 1 - t * t * (3 - 2 * t); mn++; if (l < 0.12) dk++; } }
  return { W, H, bahan: st, darkPoly: dp.length ? +quant(dp, 0.5).toFixed(4) : null, kotak: box, kotakTangan: hbox, topeng: mn ? +(mk / mn).toFixed(3) : null, fraksiGelap: mn ? +(dk / mn).toFixed(3) : null, tidakDikenal: [...unknown] };
}
// ---------- layar penuh (post.render) ----------
function layar(t) {
  const R = G.renderer, gl = R.getContext(), vm = G.player.vm;
  R.setRenderTarget(null);
  G.post.render(G.scene, G.camera, vm, { sunDir: G.R.sunDir, exposure: 1, under: false, time: t, scope: vm.scopeMask });
  const W = R.domElement.width, H = R.domElement.height, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { W, H, px };
}
function tampil(lama, t) { varian(lama); layar(t); return layar(t).W; }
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
function gunMaskNow() { // 1 = piksel bahan senjata, 2 = tangan/lengan, dari pas ID terakhir
  if (!fI) return null;
  const n = fI.length / 4, m = new Uint8Array(n);
  for (let p = 0, o = 0; p < n; p++, o += 4) if (fI[o + 2] > 0.5) { const id = Math.round(fI[o]); if (id >= 1 && id <= 12) m[p] = 1; else if (id >= 13 && id <= 16) m[p] = 2; }
  return m;
}
function banding(box, t, pasangB = () => varian(false)) {
  const gm = gunMaskNow();
  varian(true); layar(t); const A = layar(t), A2 = layar(t);
  pasangB(); layar(t); const B = layar(t);
  return { nol: selisih(A, A2, box, gm), beda: selisih(A, B, box, gm), varian: { hit: C.hit, miss: C.miss } };
}
window.__C7 = { C, NOW, OLD, varian, coba, cobaV, teks, albedo, mode, titik, cahaya, ukur, layar, banding, tampil, lights, sunHit };
return { same: C.same, nowLen: NOW.length };
