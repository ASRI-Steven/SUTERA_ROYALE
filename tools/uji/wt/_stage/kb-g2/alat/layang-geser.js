// layang-geser.js (G2 Pelayang revisi, alat uji luring — bukan kode permainan): pratinjau ukuran/tinggi layangan TANPA bangun. Mengubah posisi
// diam verteks bagian layangan (+ pita & titik pegasnya) di geometri aset kostum yang sudah termuat (rig.loadCostume, dipakai bersama semua
// karakter yang dibangun sesudahnya), lalu karakter berikutnya (kb-pose.js dst.) memakai bentuk baru. ARGS: '<json>' | 'pulih'
// json: { v: 'm1', yt: puncak baru, yb: ujung bawah baru, dz: geser z (m, − = mundur) }; skala s = (yt − yb)/(1,88 − 1,10) terhadap ujung bawah
// lama (x·s, yb + (y − 1,10)·s, zb + (z − zb)·s + dz, zb = −0,185); pelat dudukan tidak diubah.
const [cfgS = '{}'] = ARGS;
const rig = await import('/map/rig.js');
const cfg = { v: 'm1', yt: 1.88, yb: 1.10, dz: 0, ...(cfgS === 'pulih' ? {} : JSON.parse(cfgS)) };
const asset = await rig.loadCostume('char_layang', cfg.v); if (!asset) return 'aset tidak termuat';
const g = asset.lods[0], pa = g.attributes.position, idx = g.index.array, NT = g.index.count / 3;
const det = asset.meta.variants[cfg.v].detail, keys = Object.keys(det);
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const PARTS = ['layangan', 'layangan_dalam', 'layangan_rangka', 'layangan_busur', 'layangan_tali_busur', 'pita0', 'pita1', 'pita2'];
const K = '__LGO_' + cfg.v;
if (!window[K]) {
  const vs = new Set(); for (const k of PARTS) for (let t = start[k]; t < start[k] + det[k]; t++) for (let c = 0; c < 3; c++) vs.add(idx[t * 3 + c]);
  const V = Int32Array.from(vs), O = new Float32Array(V.length * 3);
  V.forEach((i, j) => { O[j * 3] = pa.getX(i); O[j * 3 + 1] = pa.getY(i); O[j * 3 + 2] = pa.getZ(i); });
  const SP = JSON.parse(JSON.stringify((asset.springs || []).filter((s) => /^pita/.test(s.name)).map((s) => s.pts)));
  window[K] = { V, O, SP };
}
const { V, O, SP } = window[K];
const s = (cfg.yt - cfg.yb) / (1.88 - 1.10), zb = -0.185;
const f = (x, y, z) => [x * s, cfg.yb + (y - 1.10) * s, zb + (z - zb) * s + cfg.dz];
for (let j = 0; j < V.length; j++) { const p = f(O[j * 3], O[j * 3 + 1], O[j * 3 + 2]); pa.setXYZ(V[j], p[0], p[1], p[2]); }
pa.needsUpdate = true;
let k = 0; for (const sp of asset.springs || []) if (/^pita/.test(sp.name)) { sp.pts = SP[k++].map((q) => f(q[0], q[1], q[2])); }
return { s: +s.toFixed(3), verts: V.length, yt: cfg.yt, yb: cfg.yb, dz: cfg.dz, hw: +(0.30 * s).toFixed(3), ym: +(cfg.yb + 0.48 * s).toFixed(3) };
