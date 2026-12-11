// E6 (keputusan integrator G2c, 10 Des): tepi topi dari sumbu kepala dihitung terhadap tiga sumbu —
//   (a) sumbu kepala kostum itu sendiri (cara ukur_glb.mjs: verteks 'head' di atas hy − 0,10 → zc = tengah rentang Z, x = 0);
//   (b) sumbu kepala G2b final (aset arsip, cara sama);
//   (c) sumbu kepala DASAR tanpa kostum: characters/<v>.glb LOD0, verteks bertulang dominan 'head', cara sama.
// Pakai: node e6_sumbu.mjs <folder G2c> <folder G2b> <folder characters> <varian,…>
import fs from 'node:fs';
const [DC, DB, DCH, VS] = process.argv.slice(2);
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const glb = (f) => { const b = fs.readFileSync(f), n = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + n).toString()), o = 20 + n, bl = b.readUInt32LE(o), B = b.slice(o + 8, o + 8 + bl);
  const acc = (i) => { const x = J.accessors[i], vw = J.bufferViews[x.bufferView], off = (vw.byteOffset || 0) + (x.byteOffset || 0), T = CT[x.componentType], k = NC[x.type], st = vw.byteStride || 0, es = T.BYTES_PER_ELEMENT;
    const out = new Array(x.count); for (let j = 0; j < x.count; j++) { const base = off + (st && st !== es * k ? j * st : j * es * k); const row = []; for (let c = 0; c < k; c++) { const p = base + c * es;
      row.push(T === Float32Array ? B.readFloatLE(p) : T === Uint16Array ? B.readUInt16LE(p) : T === Uint32Array ? B.readUInt32LE(p) : T === Int16Array ? B.readInt16LE(p) : T === Int8Array ? B.readInt8(p) : B.readUInt8(p)); }
      if (x.normalized && T === Uint8Array) for (let c = 0; c < k; c++) row[c] /= 255; if (x.normalized && T === Uint16Array) for (let c = 0; c < k; c++) row[c] /= 65535; out[j] = row; } return out; };
  return { J, acc }; };
const mn = (A, c) => Math.min(...A.map((p) => p[c])), mx = (A, c) => Math.max(...A.map((p) => p[c]));
const sumbu = (head) => { const hy = mx(head, 1), cr = head.filter((p) => p[1] > hy - 0.10); return { hy, zmin: mn(cr, 2), zmax: mx(cr, 2), zc: 0.5 * (mn(cr, 2) + mx(cr, 2)), xc: 0.5 * (mn(cr, 0) + mx(cr, 0)), n: cr.length }; };
const kostum = (D, v) => { const cj = JSON.parse(fs.readFileSync(`${D}/costume.json`)), { J, acc } = glb(`${D}/${v}.glb`), pr = J.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices).map((r) => r[0]);
  const det = cj.variants[v].detail, parts = {}; let k = 0; for (const nm of Object.keys(det)) { const s = new Set(); for (let t = k * 3; t < (k + det[nm]) * 3; t++) s.add(I[t]); parts[nm] = [...s].map((i) => P[i]); k += det[nm]; } return parts; };
const dasar = (v) => { const { J, acc } = glb(`${DCH}/${v}.glb`), mi = J.meshes.findIndex((m) => m.name === `${v}_lod0`), pr = J.meshes[mi].primitives[0];
  const P = acc(pr.attributes.POSITION), Jt = acc(pr.attributes.JOINTS_0), Wt = acc(pr.attributes.WEIGHTS_0), HEAD = 4; // people3.json bones[4] = 'head'
  return P.filter((p, i) => { let b = -1, w = -1; for (let c = 0; c < 4; c++) if (Wt[i][c] > w) { w = Wt[i][c]; b = Jt[i][c]; } return b === HEAD; }); };
const f3 = (x) => x.toFixed(3), e6 = (q, s) => Math.max(...q.map((p) => Math.hypot(p[0], p[2] - s.zc)));
for (const v of VS.split(',')) {
  const C = kostum(DC, v), B = kostum(DB, v), sc = sumbu(C.head), sb = sumbu(B.head), sd = sumbu(dasar(v)), q = C.topi_tepi, qb = B.topi_tepi;
  console.log(`== ${v}`);
  for (const [nm, s] of [['kepala G2c', sc], ['kepala G2b', sb], ['kepala dasar', sd]]) console.log(`   sumbu ${nm.padEnd(13)} hy ${f3(s.hy)} · mahkota n ${s.n} z ${f3(s.zmin)}…${f3(s.zmax)} → zc ${f3(s.zc)} (x tengah ${f3(s.xc)})`);
  console.log(`   topi_tepi G2c x ${f3(mn(q, 0))}…${f3(mx(q, 0))} z ${f3(mn(q, 2))}…${f3(mx(q, 2))} · G2b x ${f3(mn(qb, 0))}…${f3(mx(qb, 0))} z ${f3(mn(qb, 2))}…${f3(mx(qb, 2))} · verteks sama ${JSON.stringify(q.map((p) => p.map(f3)).sort()) === JSON.stringify(qb.map((p) => p.map(f3)).sort())}`);
  console.log(`   E6 tepi G2c: thd sumbu G2c ${f3(e6(q, sc))} · thd sumbu G2b ${f3(e6(q, sb))} · thd sumbu dasar ${f3(e6(q, sd))} (≤ 0,22) | tepi G2b thd sumbu G2b ${f3(e6(qb, sb))} · thd dasar ${f3(e6(qb, sd))}`);
}
