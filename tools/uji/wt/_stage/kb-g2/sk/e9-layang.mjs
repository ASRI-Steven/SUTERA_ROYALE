// e9-layang.mjs (G2 Pelayang): E9 celah tengkorak–layangan dari GLB. Pakai: node e9-layang.mjs <folder kostum> <varian,…>
// ukur-layang.mjs (salinan ukur_glb.mjs untuk Pelayang): E2, E1, E3, |X| maks bagian buatan, kotak batas bagian Pelayang, E7 gelondong,
// E10 (benda punggung di y 1,2–1,35: |x| ≤ 0,14 atau z ≤ −0,26). Pakai: node ukur-layang.mjs <folder kostum> <varian,…>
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
  // E9: benda kaku-dada di belakang tengkorak — celah z (tengkorak paling belakang − muka layangan terdekat) per pita tinggi 1,64–1,88
  const hd = ["head", "rambut", "bandana", "bandana_simpul"].flatMap((nm) => parts[nm] || []), kt = (parts.layangan_dalam || []).concat(parts.layangan_rangka || [], parts.layangan || []);
  let worst = 9, at = null;
  for (let y = 1.64; y <= 1.881; y += 0.02) {
    const h = hd.filter((p) => Math.abs(p[1] - y) < 0.01 && Math.abs(p[0]) < 0.08), k = kt.filter((p) => Math.abs(p[1] - y) < 0.01 && Math.abs(p[0]) < 0.08);
    if (!h.length || !k.length) continue; const g = Math.min(...h.map((p) => p[2])) - Math.max(...k.map((p) => p[2]));
    if (g < worst) { worst = g; at = y; } }
  console.log(`== ${v}: E9 celah kepala+bandana+simpul–layangan (|x| < 0,08, y 1,64–1,88) min ${(worst * 100).toFixed(1)} cm di y ${at && at.toFixed(2)} (≥ 5 cm + putar kepala ±0,27 rad)`);
}
