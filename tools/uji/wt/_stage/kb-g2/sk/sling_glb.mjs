// sebaran verteks bagian di punggung (z < zb) per pita tinggi: node sling_glb.mjs <folder> <varian> <bagian,…>
import fs from 'node:fs';
const [D, v, NM] = process.argv.slice(2);
const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`));
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const b = fs.readFileSync(`${D}/${v}.glb`); const n = b.readUInt32LE(12); const J = JSON.parse(b.slice(20, 20 + n).toString()); const o = 20 + n; const bl = b.readUInt32LE(o); const B = b.slice(o + 8, o + 8 + bl);
const acc = (i) => { const x = J.accessors[i], vw = J.bufferViews[x.bufferView], off = (vw.byteOffset || 0) + (x.byteOffset || 0), T = CT[x.componentType], k = NC[x.type], es = T.BYTES_PER_ELEMENT, st = vw.byteStride || es * k;
  const out = []; for (let j = 0; j < x.count; j++) { const row = []; for (let c = 0; c < k; c++) { const p = off + j * st + c * es; row.push(T === Float32Array ? B.readFloatLE(p) : T === Uint16Array ? B.readUInt16LE(p) : T === Uint32Array ? B.readUInt32LE(p) : B.readUInt8(p)); } out.push(row); } return out; };
const pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
const det = cj.variants[v].detail, keys = Object.keys(det); let k = 0; const parts = {};
for (const nm of keys) { const s = new Set(); for (let t = k * 3; t < (k + det[nm]) * 3; t++) s.add(I[t]); parts[nm] = [...s].map((i) => P[i]); k += det[nm]; }
for (const nm of NM.split(',')) { const q = parts[nm] || []; const back = q.filter((p) => p[2] < -0.05);
  const rows = {}; for (const p of back) { const yb = (Math.floor(p[1] * 20) / 20).toFixed(2); (rows[yb] = rows[yb] || []).push(p[0]); }
  console.log(nm, 'n', q.length, 'punggung', back.length, Object.entries(rows).sort().map(([y, xs]) => `${y}:x${Math.min(...xs).toFixed(2)}…${Math.max(...xs).toFixed(2)}`).join(' ')); }
