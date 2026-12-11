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
  const bl_ = keys.slice(keys.indexOf('eye') + 1).flatMap((nm) => parts[nm]);
  const mn = (A, c) => Math.min(...A.map((p) => p[c])), mx = (A, c) => Math.max(...A.map((p) => p[c]));
  const e1 = bl_.filter((p) => p[1] > 1.35 && p[1] < 2.0);
  console.log(`== ${v}: puncak ${mx(P, 1).toFixed(3)} (E2 ≤ 2,02) · BL X min ${mn(bl_, 0).toFixed(3)} Z min ${mn(bl_, 2).toFixed(3)} (E3 ≥ −0,38) |X| maks ${Math.max(...bl_.map((p) => Math.abs(p[0]))).toFixed(3)} · E1 X min ${mn(e1, 0).toFixed(3)} (≥ −0,34)`);
  const head = parts.head, hy = mx(head, 1), cr = head.filter((p) => p[1] > hy - 0.10), zc = 0.5 * (mn(cr, 2) + mx(cr, 2));
  for (const nm of ['layangan', 'layangan_dalam', 'layangan_rangka', 'layangan_busur', 'layangan_tali_busur', 'dudukan_pelat', 'pita0', 'pita1', 'pita2', 'gelondong_bibir', 'gelondong', 'benang', 'gelondong_tali', 'bandana', 'bandana_simpul', 'bandana_ujung', 'goggle', 'goggle_lensa', 'goggle_tali']) if (parts[nm]) { const q = parts[nm]; const c = [0, 1, 2].map((a) => q.reduce((t, p) => t + p[a], 0) / q.length);
    console.log(`   ${nm.padEnd(18)} x ${mn(q, 0).toFixed(3)}…${mx(q, 0).toFixed(3)} y ${mn(q, 1).toFixed(3)}…${mx(q, 1).toFixed(3)} z ${mn(q, 2).toFixed(3)}…${mx(q, 2).toFixed(3)} · pusat ${c.map((x) => x.toFixed(3)).join(', ')}`); }
  { const back = ['layangan', 'layangan_dalam', 'layangan_rangka', 'layangan_busur', 'layangan_tali_busur', 'dudukan_pelat', 'pita0', 'pita1', 'pita2'].filter((nm) => parts[nm]).flatMap((nm) => parts[nm].map((p) => [nm, p]));
    const bad = back.filter(([, p]) => p[1] >= 1.2 && p[1] <= 1.35 && Math.abs(p[0]) > 0.14 && p[2] > -0.26);
    console.log(`   E10 (y 1,2–1,35: |x| ≤ 0,14 atau z ≤ −0,26): ${bad.length ? 'LANGGAR ' + bad.length + ' verteks, mis. ' + bad.slice(0, 3).map(([n, p]) => n + ' ' + p.map((x) => x.toFixed(3)).join('/')).join('; ') : 'LULUS'}`);
    const g = ['gelondong_bibir', 'gelondong', 'benang'].filter((nm) => parts[nm]).flatMap((nm) => parts[nm]);
    if (g.length) console.log(`   E7 gelondong: |x| min ${Math.min(...g.map((p) => Math.abs(p[0]))).toFixed(3)} (≥ 0,12) z maks ${mx(g, 2).toFixed(3)} (≤ −0,08)`); }
  if (parts.bandana && parts.goggle) { const fr = parts.bandana.filter((p) => p[2] > 0.08 && Math.abs(p[0]) < 0.03), gl = parts.goggle.concat(parts.goggle_lensa || []);
    console.log(`   dahi: kelim bandana depan y ${mn(fr, 1).toFixed(3)} (z maks ${mx(fr, 2).toFixed(3)}) · goggle y ${mn(gl, 1).toFixed(3)}…${mx(gl, 1).toFixed(3)} z ${mn(gl, 2).toFixed(3)}…${mx(gl, 2).toFixed(3)} · bandana menembus lensa: ${parts.bandana.filter((p) => p[1] > mn(gl, 1) && p[1] < mx(gl, 1) && Math.abs(p[0]) < 0.07 && p[2] > mn(parts.goggle_lensa || gl, 2) - 0.002).length} verteks`);
    const Ls = parts.goggle_lensa || [], lz = (x, y) => { let b = null, d = 9; for (const q of Ls) { const e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; b = q; } } return b ? b[2] : 9; };
    const hit = {}; for (const nm of keys) { if (nm.startsWith('goggle')) continue; for (const p of parts[nm]) if (p[1] > mn(gl, 1) && p[1] < mx(gl, 1) && Math.abs(p[0]) < 0.07 && p[2] > lz(p[0], p[1]) - 0.003) hit[nm] = (hit[nm] || 0) + 1; }
    console.log(`   di depan / ≤ 3 mm di belakang lensa: ${JSON.stringify(hit)}`); }
  if (parts.topi_tepi) console.log(`   E6 tepi topi maks ${Math.max(...parts.topi_tepi.map((p) => Math.hypot(p[0], p[2] - zc))).toFixed(3)} m dari sumbu kepala (≤ 0,22)`);
}
