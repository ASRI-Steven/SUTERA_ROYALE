// kobra-tukar.js — alat uji Senjata M4a (agen senjata-m4): ganti model badan satu senjata view-model (bawaan 'revolver') dengan
// node bernama sama dari GLB scratch (kobra-m4c.sh). GLB dikirim lebih dulu sebagai base64 ke window.__vu (cdp eval berpotongan).
// Bahan diambil dari mesh lama menurut nama bahan glTF (cadangan 'dark'). Hanya di halaman uji; berkas game tidak diubah.
//   cdp run kobra-tukar.js [node=revolver] [balik]
const [node = 'revolver', back = ''] = ARGS;
const G = window.__G;
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
let dst = null;
for (const g of G.player.vm.gunRoots()) g.traverse((o) => { if (!dst && o.name === node) dst = o; });
if (!dst) return 'node ' + node + ' tidak ada di view-model';
window.__ktOrig ||= {};
const meshesOf = (o) => { const L = []; o.traverse((m) => { if (m.isMesh) L.push(m); }); return L; };
if (back) {
  const orig = window.__ktOrig[node];
  if (!orig) return 'tidak ada yang dikembalikan';
  for (const m of meshesOf(dst)) m.parent.remove(m);
  for (const m of orig) dst.add(m);
  return 'dikembalikan';
}
const bin = Uint8Array.from(atob(window.__vu || ''), (c) => c.charCodeAt(0)).buffer;
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
const gltf = await new Promise((res, rej) => new GLTFLoader().setDRACOLoader(draco).parse(bin, '', res, rej));
const src = gltf.scene.getObjectByName(node);
if (!src) return 'node ' + node + ' tidak ada di GLB';
const old = meshesOf(dst);
window.__ktOrig[node] ||= old;
const mats = {};
for (const m of old) mats[(m.material.name || '').replace(/\.\d+$/, '')] = m.material;
for (const m of old) m.parent.remove(m);
const fresh = meshesOf(src);
let tris = 0;
for (const s of fresh) {
  const g = s.geometry;
  if (!g.attributes.vwx && g.attributes.uv) g.setAttribute('vwx', g.attributes.uv);
  const nm = (s.material && s.material.name || '').replace(/\.\d+$/, '');
  const m = new (s.constructor)(g, mats[nm] || mats.dark || old[0].material);
  m.position.copy(s.position); m.quaternion.copy(s.quaternion); m.scale.copy(s.scale);
  m.frustumCulled = false; m.updateMatrix(); m.matrixAutoUpdate = false;
  dst.add(m);
  tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
}
dst.updateMatrixWorld(true);
return { node, lama: old.length, baru: fresh.length, tris, bahan: fresh.map((s) => (s.material && s.material.name) || '?') };
