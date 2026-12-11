// ukur-gebyok.mjs (salinan ukur-piring.mjs untuk Zirah Gebyok): E2, E1, E3, |X| maks bagian buatan, kotak batas bagian, E4 (bagian buatan dekat
// lekuk popor), E5 (tonjolan di kotak pipi kanan), E6 (ikat kepala + jamang + visor dari sumbu kepala), E7 (rumbai), E10 (panel + mahkota
// y 1,2–1,35: |x| ≤ 0,14 atau z ≤ −0,26), E9 (mahkota ≥ 5 cm di belakang tengkorak + ikat kepala), E8 (tonjolan pelat dada).
// Pakai: node ukur-gebyok.mjs <folder kostum> <varian,…>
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
  const blk = keys.slice(keys.indexOf('eye') + 1), bl_ = blk.flatMap((nm) => parts[nm]);
  const mn = (A, c) => Math.min(...A.map((p) => p[c])), mx = (A, c) => Math.max(...A.map((p) => p[c]));
  const e1 = bl_.filter((p) => p[1] > 1.35 && p[1] < 2.0), e1b = bl_.filter((p) => p[1] > 0.9 && p[1] <= 1.35);
  console.log(`== ${v}: puncak ${mx(P, 1).toFixed(3)} (E2 ≤ 2,02) · BL X min ${mn(bl_, 0).toFixed(3)} Z min ${mn(bl_, 2).toFixed(3)} (E3 ≥ −0,38) |X| maks ${Math.max(...bl_.map((p) => Math.abs(p[0]))).toFixed(3)} (≤ 0,45) · E1 X min ${mn(e1, 0).toFixed(3)} (≥ −0,34) · y 0,9–1,35 X min ${mn(e1b, 0).toFixed(3)} (≥ −0,42)`);
  const head = parts.head, hy = mx(head, 1), cr = head.filter((p) => p[1] > hy - 0.10), zc = 0.5 * (mn(cr, 2) + mx(cr, 2)), xc = 0.5 * (mn(cr, 0) + mx(cr, 0));
  for (const nm of blk) { const q = parts[nm]; const c = [0, 1, 2].map((a) => q.reduce((t, p) => t + p[a], 0) / q.length);
    console.log(`   ${nm.padEnd(16)} x ${mn(q, 0).toFixed(3)}…${mx(q, 0).toFixed(3)} y ${mn(q, 1).toFixed(3)}…${mx(q, 1).toFixed(3)} z ${mn(q, 2).toFixed(3)}…${mx(q, 2).toFixed(3)} · pusat ${c.map((x) => x.toFixed(3)).join(', ')}`); }
  const KP = ['bandana', 'bandana_simpul', 'bandana_ujung', 'jamang_ukir', 'visor_kerawang', 'visor_dinding'].filter((nm) => parts[nm]);
  console.log(`   E6 tutup kepala (${KP.join('+')}) maks ${Math.max(...KP.flatMap((nm) => parts[nm]).map((p) => Math.hypot(p[0] - xc, p[2] - zc))).toFixed(3)} m dari sumbu kepala (≤ 0,22) · puncak ${mx(KP.flatMap((nm) => parts[nm]), 1).toFixed(3)}`);
  // E5: tonjolan bagian buatan di kotak pipi kanan dari permukaan kepala terdekat (verteks)
  { const box = blk.flatMap((nm) => parts[nm].map((p) => [nm, p])).filter(([, p]) => p[0] >= -0.14 && p[0] <= -0.04 && p[1] >= 1.60 && p[1] <= 1.76 && p[2] >= 0.02);
    const hs = head.filter((p) => p[0] < 0 && p[1] > 1.55 && p[1] < 1.82); let w = 0, wn = '';
    for (const [nm, p] of box) { let d = 9; for (const q of hs) { const e = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (e < d) d = e; } if (d > w) { w = d; wn = nm + ' ' + p.map((x) => x.toFixed(3)).join('/'); } }
    const per = {}; for (const [nm] of box) per[nm] = (per[nm] || 0) + 1;
    console.log(`   E5 kotak pipi kanan: ${box.length} verteks buatan ${JSON.stringify(per)} · tonjolan maks ${(w * 100).toFixed(1)} cm (${wn}) (≤ 1 cm)`); }
  // E4: bagian buatan dalam 6 cm dari lekuk popor (−0,148; 1,54) siaga / (−0,122; 1,543) bidik, separuh depan
  { const pk = [[-0.148, 1.54], [-0.122, 1.543]], hit = {}; for (const nm of blk) for (const p of parts[nm]) if (p[2] > -0.02 && pk.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 0.06)) { hit[nm] = (hit[nm] || 0) + 1; if (process.env.E4D) console.log("     E4", nm, p.map((x) => x.toFixed(3)).join("/")); }
    console.log(`   E4 bagian buatan ≤ 6 cm dari lekuk popor (xy, z > −0,02): ${JSON.stringify(hit)}`); }
  { const PR = ['panel_gebyok', 'panel_gebyok_atas', 'panel_gebyok_lis', 'panel_gebyok_tepi', 'panel_gebyok_ukiran', 'panel_gebyok_paku', 'panel_gebyok_paku2', 'mahkota_kerawang', 'tali_bahu', 'tali_bahu_gesper', 'tali_bahu_gesper2'].filter((nm) => parts[nm]);
    const back = PR.flatMap((nm) => parts[nm].map((p) => [nm, p]));
    const bad = back.filter(([, p]) => p[1] >= 1.2 && p[1] <= 1.35 && Math.abs(p[0]) > 0.14 && p[2] > -0.26);
    console.log(`   E10 (y 1,2–1,35: |x| ≤ 0,14 atau z ≤ −0,26): ${bad.length ? 'LANGGAR ' + bad.length + ' verteks, mis. ' + bad.slice(0, 3).map(([n, p]) => n + ' ' + p.map((x) => x.toFixed(3)).join('/')).join('; ') : 'LULUS'}`);
    const mk = parts.mahkota_kerawang || [], hd = ['head', 'rambut', 'bandana', 'bandana_simpul', 'bandana_lipat'].flatMap((nm) => parts[nm] || []);
    let worst = 9, at = null;
    for (let y = 1.50; y <= 1.70; y += 0.02) { const h = hd.filter((p) => Math.abs(p[1] - y) < 0.01 && Math.abs(p[0]) < 0.08), q = mk.filter((p) => Math.abs(p[1] - y) < 0.01 && Math.abs(p[0]) < 0.08);
      if (!h.length || !q.length) continue; const g = Math.min(...h.map((p) => p[2])) - Math.max(...q.map((p) => p[2])); if (g < worst) { worst = g; at = y; } }
    if (mk.length) console.log(`   E9 mahkota y ${mn(mk, 1).toFixed(3)}…${mx(mk, 1).toFixed(3)} z ${mn(mk, 2).toFixed(3)}…${mx(mk, 2).toFixed(3)} · celah z kepala+rambut+bandana ↔ mahkota (|x| < 0,08) min ${(worst * 100).toFixed(1)} cm di y ${at && at.toFixed(2)} (≥ 5 cm)`);
    const dd = (parts.pelat_dada || []).concat(parts.pelat_dada_lis || [], parts.pelat_dada_paku || []);
    if (dd.length) console.log(`   pelat dada y ${mn(dd, 1).toFixed(3)}…${mx(dd, 1).toFixed(3)} z maks ${mx(dd, 2).toFixed(3)} · E8 tonjolan dari pakaian dada terdepan: ${((mx(dd, 2) - mx(keys.slice(0, keys.indexOf('eye')).flatMap((nm) => parts[nm]).filter((p) => p[1] > 1.15 && p[1] < 1.45 && Math.abs(p[0]) < 0.12), 2)) * 100).toFixed(1)} cm (≤ 6 cm) · paku |x| maks ${Math.max(...(parts.pelat_dada_paku || []).map((p) => Math.abs(p[0]))).toFixed(3)} (≤ |x| lis)`);
    const g = ['rumbai_L', 'rumbai_R', 'rumbai_L_kepala', 'rumbai_R_kepala'].filter((nm) => parts[nm]).flatMap((nm) => parts[nm]);
    if (g.length) console.log(`   E7 rumbai: |x| min ${Math.min(...g.map((p) => Math.abs(p[0]))).toFixed(3)} (≥ 0,12) z maks ${mx(g, 2).toFixed(3)} (≤ −0,08)`); }
}
