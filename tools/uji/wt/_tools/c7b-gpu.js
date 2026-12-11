// c7b-gpu.js — biaya kasar main | C7 | C7b pada frame beku (alat lokal, BUKAN bagian repo). Butuh c7b-uji.js (__C7B).
// ARGS[0] = n render per blok (bawaan 30), ARGS[1] = jumlah putaran blok (bawaan 3; urutan main, c7, now diulang).
// GPU: EXT_disjoint_timer_query_webgl2 (TIME_ELAPSED) untuk (a) satu frame penuh seperti game (post.render / jalur Hemat) dan
// (b) adegan view-model saja ke target sendiri. Dinding: frame penuh + readPixels 1 piksel (menunggu GPU), jam nyata.
const G = window.__G, B = window.__C7B, THREE = await import('three');
const R = G.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
if (!ext) return 'tanpa EXT_disjoint_timer_query_webgl2';
const rnow = () => Performance.prototype.now.call(performance), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const n = +(ARGS[0] || 30), rounds = +(ARGS[1] || 3), vm = G.player.vm, t = window.__V.t / 1000;
const rt = new THREE.WebGLRenderTarget(R.domElement.width, R.domElement.height, { depthBuffer: true, stencilBuffer: true, type: THREE.HalfFloatType });
const px = new Uint8Array(4);
function full() {
  R.setRenderTarget(null);
  if (G.post && G.post.tier.post) G.post.render(G.scene, G.camera, vm, { sunDir: G.R.sunDir, exposure: 1, under: false, time: t, scope: vm.scopeMask });
  else { R.render(G.scene, G.camera); R.autoClear = false; R.clear(false, true, true); R.render(vm.scene, vm.camera); R.autoClear = true; }
}
function vmOnly() { R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(vm.scene, vm.camera); R.setRenderTarget(null); }
async function gpu(fn) {
  const qs = [];
  for (let i = 0; i < n; i++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); fn(); gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); if ((i & 3) === 3) await sleep(0); }
  const out = [];
  for (const q of qs) {
    for (let k = 0; k < 400 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await sleep(2);
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) out.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(q);
  }
  return out;
}
function wall() { const out = []; for (let i = 0; i < n; i++) { const a = rnow(); full(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(rnow() - a); } return out; }
const S = { main: { full: [], vm: [], wall: [] }, c7: { full: [], vm: [], wall: [] }, now: { full: [], vm: [], wall: [] } };
for (let r = 0; r < rounds; r++) for (const v of ['main', 'c7', 'now']) {
  B.varian(v);
  for (let i = 0; i < 6; i++) { full(); vmOnly(); } // pemanasan (program sudah ada → tanpa kompilasi)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  S[v].full.push(...await gpu(full)); S[v].vm.push(...await gpu(vmOnly)); S[v].wall.push(...wall());
}
B.varian('now'); rt.dispose();
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(f * (s.length - 1) + 0.5))].toFixed(3) : null; };
const res = {};
for (const v in S) res[v] = { gpuFrame: { med: q(S[v].full, 0.5), p90: q(S[v].full, 0.9), n: S[v].full.length }, gpuVm: { med: q(S[v].vm, 0.5), p90: q(S[v].vm, 0.9), n: S[v].vm.length }, dinding: { med: q(S[v].wall, 0.5), p90: q(S[v].wall, 0.9), n: S[v].wall.length } };
return JSON.stringify({ cahaya: B.cahaya(), res });
