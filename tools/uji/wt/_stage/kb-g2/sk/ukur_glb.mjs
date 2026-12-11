// ukur amplop dari GLB kostum tanpa Blender (Node): per varian → E2 puncak, E1, E3, |X| maks bagian buatan, kotak batas bagian terpilih,
// E6 tepi topi dari sumbu kepala, E7 pusat botol. Pakai: node ukur_glb.mjs <folder kostum> <varian,…>
import fs from 'node:fs';
const [D, VS] = process.argv.slice(2);
const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`));
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
for (const v of VS.split(',')) {
  const b = fs.readFileSync(`${D}/${v}.glb`); const n = b.readUInt32LE(12); const J = JSON.parse(b.slice(20, 20 + n).toString()); const o = 20 + n; const bl = b.readUInt32LE(o); const B = b.slice(o + 8, o + 8 + bl);
  const acc = (i) => { const x = J.accessors[i], vw = J.bufferViews[x.bufferView], off = (vw.byteOffset || 0) + (x.byteOffset || 0), T = CT[x.componentType], k = NC[x.type], st = vw.byteStride || 0, es = T.BYTES_PER_ELEMENT;
    const out = new Array(x.count); for (let j = 0; j < x.count; j++) { const base = off + (st && st !== es * k ? j * st : j * es * k); const row = []; for (let c = 0; c < k; c++) { const p = base + c * es; row.push(T === Float32Array ? B.readFloatLE(p) : T === Uint16Array ? B.readUInt16LE(p) : T === Uint32Array ? B.readUInt32LE(p) : T === Int16Array ? B.readInt16LE(p) : T === Int8Array ? B.readInt8(p) : B.readUInt8(p)); } out[j] = row; } return out; };
  const pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
  const det = cj.variants[v].detail, keys = Object.keys(det), parts = {}; let k = 0;
  for (const nm of keys) { const s = new Set(); for (let t = k * 3; t < (k + det[nm]) * 3; t++) s.add(I[t]); parts[nm] = [...s].map((i) => P[i]); k += det[nm]; }
  const bl_ = keys.slice(keys.indexOf('eye') + 1).flatMap((nm) => parts[nm]);
  const mn = (A, c) => Math.min(...A.map((p) => p[c])), mx = (A, c) => Math.max(...A.map((p) => p[c]));
  const e1 = bl_.filter((p) => p[1] > 1.35 && p[1] < 2.0);
  console.log(`== ${v}: puncak ${mx(P, 1).toFixed(3)} (E2 ≤ 2,02) · BL X min ${mn(bl_, 0).toFixed(3)} Z min ${mn(bl_, 2).toFixed(3)} (E3 ≥ −0,38) |X| maks ${Math.max(...bl_.map((p) => Math.abs(p[0]))).toFixed(3)} · E1 X min ${mn(e1, 0).toFixed(3)} (≥ −0,34)`);
  const head = parts.head, hy = mx(head, 1), cr = head.filter((p) => p[1] > hy - 0.10), zc = 0.5 * (mn(cr, 2) + mx(cr, 2));
  for (const nm of ['topi_tepi', 'botol', 'tongkat', 'tongkat_cabang', 'penutup_tengkuk', 'setangan_segitiga', 'botol_tali']) if (parts[nm]) { const q = parts[nm]; const c = [0, 1, 2].map((a) => q.reduce((t, p) => t + p[a], 0) / q.length);
    console.log(`   ${nm.padEnd(18)} x ${mn(q, 0).toFixed(3)}…${mx(q, 0).toFixed(3)} y ${mn(q, 1).toFixed(3)}…${mx(q, 1).toFixed(3)} z ${mn(q, 2).toFixed(3)}…${mx(q, 2).toFixed(3)} · pusat ${c.map((x) => x.toFixed(3)).join(', ')}`); }
  if (parts.topi_tepi) console.log(`   E6 tepi topi maks ${Math.max(...parts.topi_tepi.map((p) => Math.hypot(p[0], p[2] - zc))).toFixed(3)} m dari sumbu kepala (≤ 0,22)`);
}
