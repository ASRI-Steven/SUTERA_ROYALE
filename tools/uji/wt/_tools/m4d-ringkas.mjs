// m4d-ringkas.mjs — alat uji Senjata M4d (27 Nov): ringkas keluaran tembus.js (.TB.json dari tembus_ambil.mjs).
//   node m4d-ringkas.mjs <a.TB.json> [--tanpa kabut[,ondel…]] [--json keluar.json] [--tampilan]
//   node m4d-ringkas.mjs --banding <A.TB.json> <B.TB.json> [--min 0.01] [--jenis sniper,…] [--tampilan v3,…]
// Ringkas: per senjata → lobi (maks pose 'lobi'), maks semua pose TANPA 'tuck' (+ letaknya), jumlah kombinasi > 1 cm;
// --tampilan juga per senjata × tampilan. Pose 'tuck' tidak pernah dihitung (rancangan M4d §4).
// Banding: baris (tampilan/varian/senjata/pose) yang kedalamannya berbeda > --min cm (bawaan 0,005), lalu ringkasan per senjata A | B.
import fs from 'node:fs';
const NM = { pistol: 'P9', smg: 'Kilat', ar: 'Garuda', shotgun: 'Badai', dmr: 'Elang', sniper: 'Rajawali', lmg: 'Gempa', revolver: 'Kobra', burst: 'Petir', pdw: 'Lebah', dbs: 'Gada' };
const KO = Object.keys(NM);
const a = process.argv.slice(2);
const flag = (n) => { const i = a.indexOf(n); if (i < 0) return null; const v = a[i + 1]; a.splice(i, v && !v.startsWith('--') ? 2 : 1); return v && !v.startsWith('--') ? v : true; };
const tanpa = flag('--tanpa'), jout = flag('--json'), perLook = flag('--tampilan'), band = flag('--banding'), minD = +(flag('--min') || 0.005), jenis = flag('--jenis');
const skip = new Set(typeof tanpa === 'string' ? tanpa.split(',') : []);
const onlyK = typeof jenis === 'string' ? new Set(jenis.split(',')) : null;
const onlyL = typeof perLook === 'string' ? new Set(perLook.split(',')) : null;
function load(f) {
  const J = JSON.parse(fs.readFileSync(f, 'utf8'));
  const C = J.cols, ix = (n) => C.indexOf(n);
  const I = { L: ix('look'), V: ix('var'), K: ix('kind'), P: ix('pose'), D: ix('depthMaxCm'), G: ix('padGapCm') };
  const rows = J.rows.filter((r) => r[I.P] !== 'tuck' && !skip.has(r[I.L]));
  return { rows, I };
}
function summ({ rows, I }) {
  const K = {}, KL = {};
  for (const r of rows) {
    const k = r[I.K], l = r[I.L], d = r[I.D];
    for (const [M, key] of [[K, k], [KL, k + '|' + l]]) {
      const o = (M[key] ||= { n: 0, lobi: 0, lobiAt: '', maks: 0, maksAt: '', lebih1: 0 });
      o.n++;
      if (r[I.P] === 'lobi' && d > o.lobi) { o.lobi = d; o.lobiAt = [r[I.L], r[I.V]].join('/'); }
      if (d > o.maks) { o.maks = d; o.maksAt = [r[I.L], r[I.V], r[I.P]].join('/'); }
      if (d > 1) o.lebih1++;
    }
  }
  return { K, KL };
}
const f2 = (v) => (v === undefined ? '   -' : v.toFixed(2).padStart(5));
if (band) {
  const A = load(band), B = load(a[0]);
  const key = (r, I) => [r[I.L], r[I.V], r[I.K], r[I.P]].join('/');
  const mB = new Map(B.rows.map((r) => [key(r, B.I), r]));
  let nd = 0, nsame = 0;
  for (const r of A.rows) {
    const k = key(r, A.I), q = mB.get(k);
    if (!q) continue;
    if (onlyK && !onlyK.has(r[A.I.K])) continue;
    if (onlyL && !onlyL.has(r[A.I.L])) continue;
    const d = q[B.I.D] - r[A.I.D];
    if (Math.abs(d) > minD) { nd++; if (nd <= 400) console.log(`${k.padEnd(34)} ${f2(r[A.I.D])} → ${f2(q[B.I.D])}  (${d > 0 ? '+' : ''}${d.toFixed(2)})`); }
    else nsame++;
  }
  console.log(`berbeda > ${minD} cm: ${nd} baris · sama: ${nsame}`);
  const sA = summ(A), sB = summ(B);
  console.log('\nsenjata   lobi A → B        maks A → B (letak B)                       >1cm A → B');
  for (const k of KO) { const x = sA.K[k], y = sB.K[k]; if (!x || !y) continue; console.log(`${NM[k].padEnd(9)} ${f2(x.lobi)} → ${f2(y.lobi)}   ${f2(x.maks)} → ${f2(y.maks)} (${y.maksAt.padEnd(26)})  ${String(x.lebih1).padStart(4)} → ${y.lebih1}`); }
  process.exit(0);
}
const D = load(a[0]), S = summ(D);
console.log(`${a[0]} · ${D.rows.length} kombinasi tanpa tuck${skip.size ? ' · tanpa ' + [...skip].join(',') : ''}`);
console.log('senjata   lobi (letak)            maks (letak)                       >1cm');
for (const k of KO) { const o = S.K[k]; if (!o) continue; console.log(`${NM[k].padEnd(9)} ${f2(o.lobi)} (${o.lobiAt.padEnd(14)})  ${f2(o.maks)} (${o.maksAt.padEnd(26)})  ${o.lebih1}`); }
if (perLook) {
  const looks = [...new Set(D.rows.map((r) => r[D.I.L]))].filter((l) => !onlyL || onlyL.has(l));
  console.log('\nper senjata × tampilan: lobi/maks (>1cm)');
  console.log('senjata   ' + looks.map((l) => l.padEnd(17)).join(''));
  for (const k of KO) { if (!S.K[k]) continue; console.log(NM[k].padEnd(10) + looks.map((l) => { const o = S.KL[k + '|' + l]; return o ? (`${o.lobi.toFixed(2)}/${o.maks.toFixed(2)} (${o.lebih1})`).padEnd(17) : '-'.padEnd(17); }).join('')); }
}
if (jout) fs.writeFileSync(jout, JSON.stringify({ src: a[0], tanpa: [...skip], byKind: S.K, byKindLook: S.KL }, null, 1));
