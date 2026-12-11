// Probe efek skin berbentuk (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat Skin v2 M2s (25 Nov).
//   cdp run fxprobe.js   → window.__P (sekali per muat halaman; aman dipakai bersama vwaktu.js)
// Mengukur kartu yang BENAR-BENAR terlihat dengan menggambar ulang adegan ke target sendiri (kode game tidak diubah):
//   await __P.vm({ only, img, srgb })   adegan senjata orang pertama digambar dua kali (kartu VM tampil / disembunyikan),
//                                        selisihnya = piksel kartu yang tampak (sudah memperhitungkan senjata yang menutupi).
//                                        srgb = false: target RGBA8 linear, ambang 14/255 linear (ketat: sel aditif redup tidak
//                                        terhitung); srgb = true: target float, ambang 14/255 di ruang sRGB (≈ yang tampak di layar)
//   await __P.world({ only, img })       hanya lapisan dunia (G.sfx.world) dengan kamera dunia, tanpa adegan (kotak efek).
//     only(card) → true = kartu ini ikut digambar (lainnya disembunyikan sementara lewat t0 di buffer instans)
//     → { W, H, px, clear, blobs: [{ x0, y0, x1, y1, w, h, n, edge }] }  edge = menyentuh tepi layar (terpotong);
//       clear = piksel kartu dalam radius 5 % tinggi layar dari pusat (zona bidik); img = true → juga dataURL PNG topeng
//   __P.cards(layer)                     kartu hidup: { i, cell, preset, size, t, life, anchor, pal }
//   __P.pick(blobs, minH)                gumpal terbesar yang tidak terpotong tepi
//   __P.vmPixels(cards)                  { W, H, px } RGBA8 adegan senjata orang pertama (target linear; baris 0 = bawah)
//   __P.vmUniforms()                     uniform program material senjata VM (uSfG.value.w = −99 → sapuan cahaya mati)
const G = window.__G;
const THREE = await import('three');
const F = await import('/game/shapefx.js');
const PN = Object.keys(F.PRESETS);
const STRIDE = 24;
const sfx = G.sfx, atlas = sfx.atlas;
// nama sel dari kotak UV (instans menyimpan kotak, bukan indeks)
const rects = atlas.names.map((n, i) => { const r = atlas.rect(i, [0, 0, 0, 0]); return { n, r }; });
const cellOf = (o, b) => { let best = '?', bd = 1e9; for (const { n, r } of rects) { const d = Math.abs(r[0] - b[o + 20]) + Math.abs(r[1] - b[o + 21]) + Math.abs(r[2] - b[o + 22]) + Math.abs(r[3] - b[o + 23]); if (d < bd) { bd = d; best = n; } } return best; };
const bufOf = (L) => L.meshes[0].geometry.getAttribute('iA').data;
function cards(L) {
  if (!L) return [];
  const ib = bufOf(L), b = ib.array, T = L.time, out = [];
  for (let i = 0; i < L.max; i++) {
    const o = i * STRIDE, t0 = b[o + 3], life = b[o + 7];
    if (t0 > T || T >= t0 + life) continue;
    out.push({ i, cell: cellOf(o, b), preset: PN[Math.round(b[o + 14])], size: b[o + 12], asp: b[o + 13], t: T - t0, life, anchor: b[o + 18], pal: b[o + 16] });
  }
  return out;
}
let rt = null, px0 = null, px1 = null, rtF = null, pf0 = null, pf1 = null;
function target(W, H) {
  if (!rt || rt.width !== W || rt.height !== H) { if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, stencilBuffer: true }); px0 = new Uint8Array(W * H * 4); px1 = new Uint8Array(W * H * 4); }
  return rt;
}
// target float (HDR, presisi gelap) untuk ambang di ruang sRGB: sel redup aditif yang terlihat di layar ikut terhitung
function targetF(W, H) {
  if (!rtF || rtF.width !== W || rtF.height !== H) { if (rtF) rtF.dispose(); rtF = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, stencilBuffer: true, type: THREE.FloatType }); pf0 = new Float32Array(W * H * 4); pf1 = new Float32Array(W * H * 4); }
  return rtF;
}
const LUT = new Float32Array(4097); for (let i = 0; i <= 4096; i++) { const c = i / 4096; LUT[i] = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
const srgb = (v) => LUT[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096) | 0];
// sembunyikan sementara kartu yang tidak lolos `only` (t0 → 1e9), kembalikan fungsi pemulih
function isolate(L, only) {
  if (!only || !L) return () => {};
  const ib = bufOf(L), b = ib.array, T = L.time, saved = [];
  for (const c of cards(L)) if (!only(c)) { const o = c.i * STRIDE; saved.push([o + 3, b[o + 3]]); b[o + 3] = 1e9; }
  ib.needsUpdate = true;
  return () => { for (const [k, v] of saved) b[k] = v; ib.needsUpdate = true; };
}
function draw(scene, cam, W, H, out) {
  const R = G.renderer, prevRT = R.getRenderTarget(), prevAuto = R.autoClear, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
  const t = out instanceof Float32Array ? targetF(W, H) : target(W, H);
  R.setRenderTarget(t); R.setClearColor(0x000000, 0); R.autoClear = true;
  R.render(scene, cam);
  R.readRenderTargetPixels(t, 0, 0, W, H, out);
  R.setRenderTarget(prevRT); R.setClearColor(cc, ca); R.autoClear = prevAuto;
}
// gumpal 4-tetangga pada topeng (baris 0 = BAWAH layar seperti readPixels; dibalik saat melapor)
function blobs(mask, W, H) {
  const lab = new Int32Array(W * H), st = new Int32Array(W * H), out = [];
  let id = 0;
  for (let p = 0; p < W * H; p++) {
    if (!mask[p] || lab[p]) continue;
    id++; let sp = 0; st[sp++] = p; lab[p] = id;
    let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
    while (sp) {
      const q = st[--sp], x = q % W, y = (q / W) | 0; n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && mask[q - 1] && !lab[q - 1]) { lab[q - 1] = id; st[sp++] = q - 1; }
      if (x < W - 1 && mask[q + 1] && !lab[q + 1]) { lab[q + 1] = id; st[sp++] = q + 1; }
      if (y > 0 && mask[q - W] && !lab[q - W]) { lab[q - W] = id; st[sp++] = q - W; }
      if (y < H - 1 && mask[q + W] && !lab[q + W]) { lab[q + W] = id; st[sp++] = q + W; }
    }
    if (n < 6) continue;
    const top = H - 1 - y1, bot = H - 1 - y0;
    out.push({ x0, y0: top, x1, y1: bot, w: x1 - x0 + 1, h: bot - top + 1, n, edge: x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1 });
  }
  return out.sort((a, b) => b.n - a.n);
}
function summarize(mask, W, H, img) {
  let px = 0, clear = 0; const r2 = (0.05 * H) ** 2, cx = W / 2, cy = H / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!mask[y * W + x]) continue; px++; if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r2) clear++; }
  const res = { W, H, px, clear, blobs: blobs(mask, W, H).slice(0, 24) };
  if (img) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), id = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (H - 1 - y) * W + x, d = (y * W + x) * 4; const v = mask[s] ? 255 : 0; id.data[d] = id.data[d + 1] = id.data[d + 2] = v; id.data[d + 3] = 255; }
    g.putImageData(id, 0, 0); res.img = cv.toDataURL('image/png');
  }
  return res;
}
window.__P = {
  cards: (L) => cards(L === 'world' ? sfx.world : L === 'vm' ? sfx.vmLayer : L),
  vm({ only = null, img = false, thr = 14, srgb: inS = false } = {}) {
    const vm = G.player.vm, V = sfx.vmLayer, R = G.renderer, W = R.domElement.width, H = R.domElement.height;
    if (!V) return { W, H, px: 0, clear: 0, blobs: [] };
    if (inS) { targetF(W, H); }
    const a = inS ? pf0 : px0, b = inS ? pf1 : px1;
    const undo = isolate(V, only);
    const vis = V.group.visible;
    try {
      V.group.visible = true; draw(vm.scene, vm.camera, W, H, a || (inS ? pf0 : px0));
      V.group.visible = false; draw(vm.scene, vm.camera, W, H, b || (inS ? pf1 : px1));
    } finally { V.group.visible = vis; undo(); }
    const mask = new Uint8Array(W * H);
    if (inS) { const k = thr / 255; for (let p = 0, o = 0; p < W * H; p++, o += 4) mask[p] = Math.max(Math.abs(srgb(pf0[o]) - srgb(pf1[o])), Math.abs(srgb(pf0[o + 1]) - srgb(pf1[o + 1])), Math.abs(srgb(pf0[o + 2]) - srgb(pf1[o + 2]))) > k ? 1 : 0; }
    else for (let p = 0, o = 0; p < W * H; p++, o += 4) mask[p] = Math.max(Math.abs(px0[o] - px1[o]), Math.abs(px0[o + 1] - px1[o + 1]), Math.abs(px0[o + 2] - px1[o + 2]), Math.abs(px0[o + 3] - px1[o + 3])) > thr ? 1 : 0;
    return summarize(mask, W, H, img);
  },
  world({ only = null, img = false, thr = 10 } = {}) {
    const Wl = sfx.world, R = G.renderer, W = R.domElement.width, H = R.domElement.height;
    const undo = isolate(Wl, only), g = Wl.group, par = g.parent, s = new THREE.Scene();
    try { s.add(g); draw(s, G.camera, W, H, px0); } finally { if (par) par.add(g); undo(); }
    const mask = new Uint8Array(W * H);
    for (let p = 0, o = 0; p < W * H; p++, o += 4) mask[p] = Math.max(px0[o], px0[o + 1], px0[o + 2], px0[o + 3]) > thr ? 1 : 0;
    return summarize(mask, W, H, img);
  },
  pick(bl, minH = 0) { return (bl || []).filter((b) => !b.edge && b.h >= minH).sort((a, b) => b.h - a.h)[0] || null; },
  // piksel adegan senjata orang pertama (RGBA8, target linear tanpa tonemap; baris 0 = bawah), kartu VM tampil/tidak
  vmPixels(cards = false) {
    const vm = G.player.vm, V = sfx.vmLayer, R = G.renderer, W = R.domElement.width, H = R.domElement.height, vis = V ? V.group.visible : false;
    try { if (V) V.group.visible = !!cards; draw(vm.scene, vm.camera, W, H, px0); } finally { if (V) V.group.visible = vis; }
    return { W, H, px: px0.slice() };
  },
  // uniform bersama material senjata orang pertama (uSfG: x pendar, y panas, z kilat, w posisi sapuan) dari program terkompilasi
  vmUniforms() {
    let U = null;
    G.player.vm.scene.traverse((o) => { if (U || !o.isMesh || !o.material || Array.isArray(o.material) || !o.visible) return; const p = G.renderer.properties.get(o.material); if (p && p.uniforms && p.uniforms.uSfG) U = p.uniforms; });
    return U;
  },
};
return 'ok';
