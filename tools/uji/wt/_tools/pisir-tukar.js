// pisir-tukar.js — alat uji Senjata M4 hotfix pisir (agen senjata-m4): tukar geometri satu node view-model (mis. dmr_buis_up)
// dengan node bernama sama dari GLB varian (pisir-varian-u.sh). GLB dikirim lebih dulu sebagai base64 ke window.__vu
// (beberapa `cdp eval` berpotongan). Hanya di halaman uji; berkas game tidak diubah.
//   cdp run pisir-tukar.js <node> [balik]     balik = kembalikan geometri asli
const [node = 'dmr_buis_up', back = ''] = ARGS;
const G = window.__G;
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
const dsts = [];
for (const g of G.player.vm.gunRoots()) g.traverse((o) => { if (o.name === node) dsts.push(o); });
if (!dsts.length) return 'node ' + node + ' tidak ada di view-model';
const meshes = (o) => { const L = []; o.traverse((m) => { if (m.isMesh) L.push(m); }); return L; };
window.__vuOrig ||= {};
if (back) {
  const orig = window.__vuOrig[node];
  if (!orig) return 'tidak ada yang dikembalikan';
  for (const d of dsts) meshes(d).forEach((m, i) => { if (orig[i]) m.geometry = orig[i]; });
  return 'dikembalikan';
}
const bin = Uint8Array.from(atob(window.__vu || ''), (c) => c.charCodeAt(0)).buffer;
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
const gltf = await new Promise((res, rej) => new GLTFLoader().setDRACOLoader(draco).parse(bin, '', res, rej));
const src = gltf.scene.getObjectByName(node);
if (!src) return 'node ' + node + ' tidak ada di GLB varian';
const sm = meshes(src);
window.__vuOrig[node] ||= meshes(dsts[0]).map((m) => m.geometry);
let n = 0;
for (const d of dsts) meshes(d).forEach((m, i) => {
  const s = sm[i];
  if (!s) return;
  const g = s.geometry;
  if (!g.attributes.vwx && g.attributes.uv) g.setAttribute('vwx', g.attributes.uv);
  m.geometry = g; n++;
});
return { node, diganti: n, srcMeshes: sm.length, tris: sm.reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3), 0) };
