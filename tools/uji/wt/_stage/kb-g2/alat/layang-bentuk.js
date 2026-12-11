// layang-bentuk.js (G2 Pelayang revisi, alat uji luring — bukan kode permainan): pratinjau BENTUK layangan baru tanpa bangun. Tiap verteks
// bagian layangan dipetakan dari bentuk lama (layangan(): yt 1,88, ym 1,58, yb 1,10, hw 0,30, pu 1,05, pl 1,2, z_bawah −0,185, miring 8°,
// cembung 0,018) ke bentuk baru lewat koordinat (u = x / setengah-lebar, t = posisi tinggi atas/bawah terlebar); jarak ke muka dalam
// dipertahankan; B = gembung layar (m, menjauh dari punggung, sin(π|u|)). Pita & titik pegasnya digeser sebesar ujung bawah.
// ARGS: '<json>' { v, yt, ym, yb, hw, pu, pl, zb, miring, cembung, B } (kunci kosong = lama). Geometri aset termuat dipakai bersama.
const [cfgS = '{}'] = ARGS;
const rig = await import('/map/rig.js');
const O_ = { yt: 1.88, ym: 1.58, yb: 1.10, hw: 0.30, pu: 1.05, pl: 1.2, zb: -0.185, miring: 8, cembung: 0.018, B: 0 };
const cfg = JSON.parse(cfgS), v = cfg.v || 'm1', N_ = { ...O_, ...cfg };
const asset = await rig.loadCostume('char_layang', v); if (!asset) return 'aset tidak termuat';
const g = asset.lods[0], pa = g.attributes.position, idx = g.index.array, NT = g.index.count / 3;
const det = asset.meta.variants[v].detail, keys = Object.keys(det);
const start = {}; { let acc = NT; for (let i = keys.length - 1; i >= 0; i--) { acc -= det[keys[i]]; start[keys[i]] = acc; } }
const K = '__LGB_' + v;
const ambil = (parts) => { const vs = new Set(); for (const k of parts) for (let t = start[k]; t < start[k] + det[k]; t++) for (let c = 0; c < 3; c++) vs.add(idx[t * 3 + c]); return Int32Array.from(vs); };
if (!window[K]) {
  const VK = ambil(['layangan', 'layangan_dalam', 'layangan_rangka', 'layangan_busur', 'layangan_tali_busur']), VP = ambil(['pita0', 'pita1', 'pita2']);
  const sim = (V) => { const O = new Float32Array(V.length * 3); V.forEach((i, j) => { O[j * 3] = pa.getX(i); O[j * 3 + 1] = pa.getY(i); O[j * 3 + 2] = pa.getZ(i); }); return O; };
  window[K] = { VK, OK: sim(VK), VP, OP: sim(VP), SP: JSON.parse(JSON.stringify((asset.springs || []).filter((s) => /^pita/.test(s.name)).map((s) => s.pts))) };
}
const { VK, OK, VP, OP, SP } = window[K];
const mk = (c) => {
  const tm = Math.tan(c.miring * Math.PI / 180);
  const hwy = (y) => c.hw * (y >= c.ym ? Math.min(1, Math.max(0, (c.yt - y) / (c.yt - c.ym))) ** c.pu : Math.min(1, Math.max(0, (y - c.yb) / (c.ym - c.yb))) ** c.pl);
  const zin = (x, y) => c.zb - (y - c.yb) * tm + c.cembung * Math.min(1, (x / c.hw) ** 2);
  return { hwy, zin };
};
const A = mk(O_), Bn = mk(N_);
const peta = (x, y, z) => {
  const t = y >= O_.ym ? (y - O_.ym) / (O_.yt - O_.ym) : (y - O_.ym) / (O_.ym - O_.yb);
  const u = x / Math.max(A.hwy(y), 1e-3), off = z - A.zin(x, y);
  const y2 = t >= 0 ? N_.ym + t * (N_.yt - N_.ym) : N_.ym + t * (N_.ym - N_.yb), h2 = Bn.hwy(y2), x2 = Math.max(-1.2, Math.min(1.2, u)) * h2;
  const gem = N_.B * Math.sin(Math.PI * Math.min(1, Math.abs(u))) * Math.sqrt(Math.max(0, h2 / N_.hw));
  return [x2, y2, Bn.zin(x2, y2) - gem + off];
};
for (let j = 0; j < VK.length; j++) { const p = peta(OK[j * 3], OK[j * 3 + 1], OK[j * 3 + 2]); pa.setXYZ(VK[j], p[0], p[1], p[2]); }
const r0 = [0, O_.yb, A.zin(0, O_.yb)], r1 = peta(r0[0], r0[1] + 1e-4, r0[2]), d = [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]];
for (let j = 0; j < VP.length; j++) pa.setXYZ(VP[j], OP[j * 3] + d[0], OP[j * 3 + 1] + d[1], OP[j * 3 + 2] + d[2]);
pa.needsUpdate = true;
let k = 0; for (const sp of asset.springs || []) if (/^pita/.test(sp.name)) sp.pts = SP[k++].map((q) => [q[0] + d[0], q[1] + d[1], q[2] + d[2]]);
const e10 = [1.2, 1.25, 1.3, 1.35].map((y) => [y, +Bn.hwy(y).toFixed(3), +Bn.zin(Bn.hwy(y), y).toFixed(3)]);
return { cfg: N_, geserPita: d.map((x) => +x.toFixed(3)), e10 };
