// tembus_ringkas_m3b2.mjs <tembus.json> [ambang-lobi] — Kostum M3b-2: ringkasan kriteria §8 dari keluaran tembus.js (window.__TB lewat
// tembus_ambil.mjs): per tampilan → lobi siaga maks (pose 'lobi'), maks semua (tanpa tuck), jumlah kombinasi > 1 cm, buttGap min/maks,
// per varian lobi; kedalaman maks per senjata pistol/revolver/smg (pembanding v3). Baris tuck tidak dihitung (rancangan: 16 pose).
import fs from 'node:fs';
const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const C = J.cols, ix = (n) => C.indexOf(n), iL = ix('look'), iV = ix('var'), iK = ix('kind'), iP = ix('pose'), iD = ix('depthMaxCm'), iG = ix('buttGapCm');
const rows = J.rows.filter((r) => r[iP] !== 'tuck');
const out = {};
for (const r of rows) {
  const o = (out[r[iL]] ||= { n: 0, lobi: 0, lobiVar: {}, maks: 0, maksAt: '', lebih1: 0, gapMin: 1e9, gapMax: -1e9, gapAt: '', kind: {} });
  o.n++;
  const d = r[iD];
  if (r[iP] === 'lobi') { o.lobi = Math.max(o.lobi, d); o.lobiVar[r[iV]] = Math.max(o.lobiVar[r[iV]] || 0, d); }
  if (d > o.maks) { o.maks = d; o.maksAt = [r[iV], r[iK], r[iP]].join('/'); }
  if (d > 1) o.lebih1++;
  if (r[iG] < o.gapMin) o.gapMin = r[iG];
  if (r[iG] > o.gapMax) { o.gapMax = r[iG]; o.gapAt = [r[iV], r[iK], r[iP]].join('/'); }
  o.kind[r[iK]] = Math.max(o.kind[r[iK]] || 0, d);
}
for (const [k, o] of Object.entries(out)) {
  const kk = ['pistol', 'revolver', 'smg'].map((n) => `${n} ${o.kind[n] ?? '-'}`).join(' · ');
  console.log(`${k}: n ${o.n} · lobi ${o.lobi} (${Object.entries(o.lobiVar).map(([v, x]) => v + ' ' + x).join(', ')}) · maks ${o.maks} (${o.maksAt}) · >1cm ${o.lebih1} · buttGap ${o.gapMin}…${o.gapMax} (${o.gapAt}) · ${kk}`);
}
