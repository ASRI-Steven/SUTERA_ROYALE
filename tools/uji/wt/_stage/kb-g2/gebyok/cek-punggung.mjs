// cek-punggung.mjs: verteks badan (bagian sebelum 'eye') & panel di sekitar titik (x, y) punggung → z
import fs from 'node:fs';
const [D, v, X, Y] = process.argv.slice(2); const x0 = +X, y0 = +Y;
const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`));
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC3: 3 };
const b = fs.readFileSync(`${D}/${v}.glb`); const n = b.readUInt32LE(12); const J = JSON.parse(b.slice(20, 20 + n).toString()); const o = 20 + n; const B = b.slice(o + 8, o + 8 + b.readUInt32LE(o));
const acc = (i) => { const a = J.accessors[i], vw = J.bufferViews[a.bufferView], off = (vw.byteOffset || 0) + (a.byteOffset || 0), T = CT[a.componentType], k = NC[a.type], es = T.BYTES_PER_ELEMENT; const out = [];
  for (let j = 0; j < a.count; j++) { const row = []; for (let c = 0; c < k; c++) { const p = off + (j * k + c) * es; row.push(T === Float32Array ? B.readFloatLE(p) : T === Uint16Array ? B.readUInt16LE(p) : T === Uint32Array ? B.readUInt32LE(p) : B.readUInt8(p)); } out.push(row); } return out; };
const pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
const det = cj.variants[v].detail, keys = Object.keys(det); let k = 0; const owner = new Map();
for (const nm of keys) { for (let t = k * 3; t < (k + det[nm]) * 3; t++) if (!owner.has(I[t])) owner.set(I[t], nm); k += det[nm]; }
const hits = {};
for (const [i, nm] of owner) { const p = P[i]; if (Math.abs(p[0] - x0) < 0.012 && Math.abs(p[1] - y0) < 0.012 && p[2] < 0) (hits[nm] = hits[nm] || []).push(p[2].toFixed(3)); }
for (const [nm, zs] of Object.entries(hits)) console.log(nm.padEnd(20), zs.sort().slice(0, 12).join(' '));
