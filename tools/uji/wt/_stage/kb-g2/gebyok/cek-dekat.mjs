// cek-dekat.mjs: segitiga badan (sebelum bagian buatan) terdekat dari titik p, bernormal −z > 0,3 (seperti tempel-titik, tanpa saring lengan)
import fs from 'node:fs';
const [D, v, X, Y, Z] = process.argv.slice(2); const p = [+X, +Y, +Z];
const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`));
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC3: 3 };
const b = fs.readFileSync(`${D}/${v}.glb`); const n = b.readUInt32LE(12); const J = JSON.parse(b.slice(20, 20 + n).toString()); const o = 20 + n; const B = b.slice(o + 8, o + 8 + b.readUInt32LE(o));
const acc = (i) => { const a = J.accessors[i], vw = J.bufferViews[a.bufferView], off = (vw.byteOffset || 0) + (a.byteOffset || 0), T = CT[a.componentType], k = NC[a.type], es = T.BYTES_PER_ELEMENT; const out = [];
  for (let j = 0; j < a.count; j++) { const row = []; for (let c = 0; c < k; c++) { const q = off + (j * k + c) * es; row.push(T === Float32Array ? B.readFloatLE(q) : T === Uint16Array ? B.readUInt16LE(q) : T === Uint32Array ? B.readUInt32LE(q) : B.readUInt8(q)); } out.push(row); } return out; };
const pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
const det = cj.variants[v].detail, keys = Object.keys(det), NT = I.length / 3; const start = {}; { let a = NT; for (let i = keys.length - 1; i >= 0; i--) { a -= det[keys[i]]; start[keys[i]] = a; } }
const tBody = start[keys[keys.indexOf('eye') + 1]];
const own = (t) => { for (let i = keys.length - 1; i >= 0; i--) if (t >= start[keys[i]]) return keys[i]; };
const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], crs = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
function closest(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a); const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]; }
const res = [];
for (let t = 0; t < tBody; t++) { const A = P[I[t * 3]], Bv = P[I[t * 3 + 1]], C = P[I[t * 3 + 2]]; const nn = crs(sub(Bv, A), sub(C, A)); const l = Math.hypot(...nn) || 1; if (-nn[2] / l <= 0.3) continue;
  const c = closest(p, A, Bv, C); const d = Math.hypot(...sub(p, c)); const s = Math.sign(dot(nn, sub(p, c)));
  res.push([d, s, own(t), c.map((x) => x.toFixed(3)).join('/') + ' n ' + nn.map((x) => (x / l).toFixed(2)).join('/')]); }
res.sort((a, c) => a[0] - c[0]); for (const r of res.slice(0, 6)) console.log((r[0] * 100).toFixed(2) + ' cm', r[1] > 0 ? 'luar' : 'DALAM', r[2], r[3]);
