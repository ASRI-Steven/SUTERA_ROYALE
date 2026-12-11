// profil punggung & kepala dari GLB kostum (bagian tertentu, pose diam): z belakang terjauh per tinggi untuk |x| < xm, lebar badan
import fs from 'node:fs';
const [D, v, partsS, xmS = '0.12'] = process.argv.slice(2);
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const b = fs.readFileSync(`${D}/${v}.glb`), n = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + n).toString()), o = 20 + n, bl = b.readUInt32LE(o), B = b.slice(o + 8, o + 8 + bl);
const acc = (i) => { const x = J.accessors[i], vw = J.bufferViews[x.bufferView], off = (vw.byteOffset || 0) + (x.byteOffset || 0), T = CT[x.componentType], k = NC[x.type], es = T.BYTES_PER_ELEMENT, st = vw.byteStride || es * k;
  const out = new Array(x.count); for (let j = 0; j < x.count; j++) { const row = []; for (let c = 0; c < k; c++) { const p = off + j * st + c * es; row.push(T === Float32Array ? B.readFloatLE(p) : T === Uint16Array ? B.readUInt16LE(p) : T === Uint32Array ? B.readUInt32LE(p) : B.readUInt8(p)); } out[j] = row; } return out; };
const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`)), pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
const det = cj.variants[v].detail, want = new Set(partsS.split(',')); const sel = new Set(); let k = 0;
for (const nm of Object.keys(det)) { if (want.has(nm)) for (let t = k * 3; t < (k + det[nm]) * 3; t++) sel.add(I[t]); k += det[nm]; }
const Q = [...sel].map((i) => P[i]), xm = +xmS;
console.log(`${v}: ${Q.length} verteks dari ${[...want].join(',')}`);
for (let y = 0.90; y <= 1.90001; y += 0.05) { const s = Q.filter((p) => Math.abs(p[1] - y) < 0.012);
  if (!s.length) { console.log(y.toFixed(2), '-'); continue; }
  const c = s.filter((p) => Math.abs(p[0]) < xm); const zb = c.length ? Math.min(...c.map((p) => p[2])) : NaN, zf = c.length ? Math.max(...c.map((p) => p[2])) : NaN;
  const xs = s.map((p) => p[0]); console.log(`y ${y.toFixed(2)}  z belakang ${zb.toFixed(3)}  depan ${zf.toFixed(3)}  x ${Math.min(...xs).toFixed(3)}…${Math.max(...xs).toFixed(3)}  n ${s.length}`); }
