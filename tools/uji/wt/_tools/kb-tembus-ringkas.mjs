// kb-tembus-ringkas.mjs <tembus.json> [json lain…] — Kostum bundel §8 baris tembus: keluaran kb-tembus.js (lewat tembus_ambil.mjs)
// → per tampilan kostum: lobi siaga maks (≤ 1,0), maks 16 pose (≤ 1,8), kombinasi > 1 cm (≤ 11), pistol/revolver/smg ≤ vest1 berkas
// yang sama, tiap sel (varian×senjata×pose) ≤ v3 + 0,5, padGapCm lobi ar/dmr/shotgun di [−0,5; v3 + 1,5]; buttGap hanya dicatat.
// Pembanding v3/vest1 diambil dari BERKAS YANG SAMA (sesi yang sama). Pose serong*/tuck dilaporkan terpisah, tidak ikut ambang.
// Keluaran: satu baris per tampilan + JSON (--json) ke stdout.
import fs from 'node:fs';
const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), asJson = process.argv.includes('--json');
const out = {};
for (const f of files) {
  const J = JSON.parse(fs.readFileSync(f, 'utf8')), C = J.cols, ix = (n) => C.indexOf(n);
  const iL = ix('look'), iV = ix('var'), iK = ix('kind'), iP = ix('pose'), iD = ix('depthMaxCm'), iG = ix('buttGapCm'), iPad = ix('padGapCm');
  const cell = {}; for (const r of J.rows) cell[[r[iL], r[iV], r[iK], r[iP]].join('|')] = r;
  const looks = [...new Set(J.rows.map((r) => r[iL]))];
  const ref = (lk, v, k, p) => cell[[lk, v, k, p].join('|')];
  for (const lk of looks) {
    if (lk === 'v3' || /^vest\d$/.test(lk)) continue;
    const rows = J.rows.filter((r) => r[iL] === lk), main = rows.filter((r) => r[iP] !== 'tuck' && !String(r[iP]).startsWith('serong')), extra = rows.filter((r) => String(r[iP]).startsWith('serong'));
    const o = { file: f, n: main.length, lobi: 0, lobiVar: {}, maks: 0, maksAt: '', lebih1: 0, lebih1List: [], kindMax: {}, vest1Kind: {}, overV3: [], padBad: [], padLobi: {}, buttMin: 1e9, buttMax: -1e9, serong: null };
    for (const r of main) {
      const d = r[iD];
      if (r[iP] === 'lobi') { o.lobi = Math.max(o.lobi, d); o.lobiVar[r[iV]] = Math.max(o.lobiVar[r[iV]] || 0, d); }
      if (d > o.maks) { o.maks = d; o.maksAt = [r[iV], r[iK], r[iP]].join('/'); }
      if (d > 1) { o.lebih1++; o.lebih1List.push([r[iV], r[iK], r[iP], d].join('/')); }
      o.kindMax[r[iK]] = Math.max(o.kindMax[r[iK]] || 0, d);
      o.buttMin = Math.min(o.buttMin, r[iG]); o.buttMax = Math.max(o.buttMax, r[iG]);
      const b = ref('v3', r[iV], r[iK], r[iP]);
      if (b && d > b[iD] + 0.5) o.overV3.push([r[iV], r[iK], r[iP], d, 'v3 ' + b[iD]].join('/'));
      if (r[iP] === 'lobi' && ['ar', 'dmr', 'shotgun'].includes(r[iK])) {
        const pv = b ? b[iPad] : null, pad = r[iPad]; o.padLobi[r[iV] + '/' + r[iK]] = [pad, pv];
        if (pad < -0.5 || (pv != null && pad > pv + 1.5)) o.padBad.push([r[iV], r[iK], pad, 'v3 ' + pv].join('/'));
        if (pv == null) o.padBad.push([r[iV], r[iK], 'v3 tidak ada di berkas'].join('/'));
      }
    }
    for (const r of J.rows) if (r[iL] === 'vest1' && r[iP] !== 'tuck' && !String(r[iP]).startsWith('serong')) o.vest1Kind[r[iK]] = Math.max(o.vest1Kind[r[iK]] || 0, r[iD]);
    if (extra.length) { let m = 0, at = ''; for (const r of extra) if (r[iD] > m) { m = r[iD]; at = [r[iV], r[iK], r[iP]].join('/'); } o.serong = { n: extra.length, maks: m, at }; }
    const hasV3 = looks.includes('v3'), hasV1 = looks.includes('vest1');
    const pk = ['pistol', 'revolver', 'smg'].filter((k) => k in o.kindMax), pkBad = hasV1 ? pk.filter((k) => o.kindMax[k] > (o.vest1Kind[k] ?? 0)) : null;
    o.vonis = {
      lobi: o.lobi <= 1.0 ? 'LULUS' : 'GAGAL', maks: o.maks <= 1.8 ? 'LULUS' : 'GAGAL', lebih1: o.lebih1 <= 11 ? 'LULUS' : 'GAGAL',
      pistolSmg: !hasV1 ? 'TANPA vest1' : pkBad.length ? 'GAGAL ' + pkBad.join(',') : 'LULUS',
      selV3: !hasV3 ? 'TANPA v3' : o.overV3.length ? 'GAGAL ' + o.overV3.length + ' sel' : 'LULUS',
      padGap: !hasV3 ? 'TANPA v3' : o.padBad.length ? 'GAGAL ' + o.padBad.length : 'LULUS',
      dekatAmbang: [Math.abs(o.lobi - 1.0) <= 0.1 ? 'lobi' : null, Math.abs(o.maks - 1.8) <= 0.1 ? 'maks' : null].filter(Boolean),
    };
    out[lk] = o;
  }
}
if (asJson) { console.log(JSON.stringify(out)); process.exit(0); }
for (const [lk, o] of Object.entries(out)) {
  const kk = ['pistol', 'revolver', 'smg'].map((k) => `${k} ${o.kindMax[k] ?? '-'}/${o.vest1Kind[k] ?? '-'}`).join(' ');
  console.log(`${lk}: n ${o.n} · lobi ${o.lobi} (${Object.entries(o.lobiVar).map(([v, x]) => v + ' ' + x).join(', ')}) ${o.vonis.lobi} · maks ${o.maks} (${o.maksAt}) ${o.vonis.maks} · >1cm ${o.lebih1} ${o.vonis.lebih1} · p/r/smg vs vest1 ${kk} ${o.vonis.pistolSmg} · sel>v3+0,5 ${o.overV3.length} ${o.vonis.selV3}${o.overV3.length ? ' [' + o.overV3.slice(0, 4).join('; ') + ']' : ''} · padGap ${o.vonis.padGap}${o.padBad.length ? ' [' + o.padBad.slice(0, 4).join('; ') + ']' : ''} · buttGap ${o.buttMin}…${o.buttMax}${o.serong ? ` · serong maks ${o.serong.maks} (${o.serong.at})` : ''}${o.vonis.dekatAmbang.length ? ' · DEKAT AMBANG ' + o.vonis.dekatAmbang.join(',') : ''}`);
}
