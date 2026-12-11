// c7b-kaca.js — uji "tidak berubah" C7b (alat lokal, BUKAN bagian repo). Butuh c7b-uji.js (__C7B).
// ARGS[0]: 'kaca' (hanya mesh lens/glass VM digambar), 'belahan' (cahaya belahan VM dimatikan → NUM_HEMI_LIGHTS 0),
//          'etalase' (lobi: frame penuh tanpa view-model, material VM di adegan lobi ikut dibungkus), 'transisi' (gerbang per frame)
// → selisih mutlak maks/rata-rata (linear float untuk kaca/belahan; sRGB 8 bit untuk etalase) main vs C7 vs C7b
const G = window.__G, B = window.__C7B, V = window.__V, H = window.__H, THREE = await import('three');
const R = G.renderer, vm = G.player.vm, W = R.domElement.width, Hh = R.domElement.height;
const sec = ARGS[0] || 'kaca';
const rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.FloatType, depthBuffer: true, stencilBuffer: true });
const buf = () => new Float32Array(W * Hh * 4);
let CLR = [0x000000, 0];
function drawVm(out) { const prev = R.getRenderTarget(); R.setRenderTarget(rt); R.setClearColor(CLR[0], CLR[1]); R.clear(); R.render(vm.scene, vm.camera); R.render(vm.scene, vm.camera); R.readRenderTargetPixels(rt, 0, 0, W, Hh, out); R.setRenderTarget(prev); return out; }
function diffF(a, b) { let mx = 0, s = 0, n = 0, nz = 0; for (let i = 0; i < a.length; i += 4) { if (a[i + 3] === 0 && b[i + 3] === 0) continue; const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); mx = Math.max(mx, d); s += d; n++; if (d > 1e-6) nz++; } return { piksel: n, maks: +mx.toExponential(3), rata: n ? +(s / n).toExponential(3) : 0, beda: nz }; }
const out = { sec, cahaya: B.cahaya() };
if (sec === 'kaca' || sec === 'belahan') {
  const hid = [];
  let hemi = null;
  if (sec === 'kaca') CLR = [0x404040, 1]; // kaca bening/tembus: latar opak supaya piksel kaca terhitung (alfa 0 dilewati)
  if (sec === 'kaca') vm.scene.traverse((o) => { if (o.isMesh && o.visible && !/^(lens|glass)$/.test(((o.material && o.material.name) || '').replace(/\.\d+$/, ''))) { o.visible = false; hid.push(o); } });
  else { vm.scene.traverse((o) => { if (o.isHemisphereLight) hemi = o; }); hemi.visible = false; }
  try {
    let nLens = 0; vm.scene.traverse((o) => { if (o.isMesh && o.visible && /^(lens|glass)$/.test(((o.material && o.material.name) || '').replace(/\.\d+$/, ''))) nLens++; });
    const F = {};
    for (const v of ['main', 'c7', 'now']) { B.varian(v); F[v] = drawVm(buf()); }
    out.meshKaca = nLens;
    if (sec === 'kaca') { const c = 0x40 / 255, lin = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); let cov = 0; for (let i = 0; i < F.main.length; i += 4) if (Math.abs(F.main[i] - lin) > 1e-4 || Math.abs(F.main[i + 1] - lin) > 1e-4 || Math.abs(F.main[i + 2] - lin) > 1e-4) cov++; out.pikselKaca = cov; }
    out.c7_vs_main = diffF(F.main, F.c7); out.c7b_vs_main = diffF(F.main, F.now);
  } finally { for (const o of hid) o.visible = true; if (hemi) hemi.visible = true; B.varian('now'); }
} else if (sec === 'etalase') {
  // material VM di adegan lobi (etalase) ikut dibungkus supaya varian berlaku juga di sana
  const extra = new Set();
  G.scene.traverse((o) => { const m = o.material; if (m && !Array.isArray(m) && m.userData && m.userData.vm) extra.add(m); });
  const vmMats0 = B.vmMats;
  const all = () => { const s = vmMats0(); for (const m of extra) s.add(m); return s; };
  B.C.extra = extra.size;
  const shot = () => { R.setRenderTarget(null); G.post.render(G.scene, G.camera, null, { sunDir: G.R.sunDir, exposure: 1, under: false, time: V.t / 1000 }); const px = new Uint8Array(W * Hh * 4); R.getContext().readPixels(0, 0, W, Hh, R.getContext().RGBA, R.getContext().UNSIGNED_BYTE, px); return px; };
  const P = {};
  // varian lewat mode() dengan set material yang diperluas
  const mode = (v) => { const ms = all(); for (const m of ms) { if (!m.__c7bw) { const ob = m.onBeforeCompile, ok = m.customProgramCacheKey; m.onBeforeCompile = function (sh, r) { ob.call(this, sh, r); if (B.C.ganti != null && sh.fragmentShader.indexOf(B.NOW) >= 0) sh.fragmentShader = sh.fragmentShader.split(B.NOW).join(B.C.ganti); }; m.customProgramCacheKey = function () { return ok.call(this) + B.C.key; }; m.__c7bw = true; } } B.varian(v); for (const m of ms) m.needsUpdate = true; };
  for (const v of ['main', 'c7', 'now']) { mode(v); shot(); P[v] = shot(); }
  const d8 = (a, b) => { let s = 0, mx = 0, nz = 0; for (let i = 0; i < a.length; i += 4) { const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; s += d; if (d > mx) mx = d; if (d > 0) nz++; } return { rata: +(s / (a.length / 4)).toFixed(4), maks: +mx.toFixed(1), pikselBeda: nz }; };
  out.materialEtalase = extra.size; out.uSh = B.C.uSh ? B.C.uSh.value : null;
  out.c7_vs_main = d8(P.main, P.c7); out.c7b_vs_main = d8(P.main, P.now);
  mode('now');
} else if (sec === 'transisi') {
  const sun = B.titik(280.3, 1668, 30, 2, false)[0], sh = [280.3, 1668];
  await H.theme('gun_default'); await H.prep({ x: sun[0], y: sun[1], yaw: 0, pitch: -0.06 }); await H.gun('ar'); await V.step(150); H.hold();
  const rec = [], cek = new Set([0, 3, 6, 9, 12, 18, 24, 30, 45, 60, 90]);
  const one = (fase, i) => { const c = B.cahaya(); const r = { fase, f: i, ms: Math.round(i * 1000 / 60), keyK: c.keyK, gerbang: c.gerbang }; if (cek.has(i)) { const u = B.ukur({ reuseId: false }); r.dark = u.bahan.dark ? u.bahan.dark.med : null; r.poly = u.bahan.poly ? u.bahan.poly.med : null; } rec.push(r); };
  one('awal-matahari', 0);
  H.x = sh[0]; H.y = sh[1];
  for (let i = 1; i <= 90; i++) { await V.step(1); H.hold(); one('ke-teduh', i); }
  H.x = sun[0]; H.y = sun[1];
  for (let i = 1; i <= 90; i++) { await V.step(1); H.hold(); one('ke-matahari', i); }
  out.titikMatahari = sun; out.rec = rec;
}
rt.dispose();
return JSON.stringify(out);
