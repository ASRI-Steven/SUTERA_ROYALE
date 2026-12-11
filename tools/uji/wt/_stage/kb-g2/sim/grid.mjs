// gerbang dini A: kisi palet Ranger → ΔE model (mentah & terkoreksi bias validasi Rimba) ke pembanding rawan, per tampak
import { sim } from './ranger.mjs';
import { pal, VIEWS } from './lib.mjs';
import fs from 'node:fs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-revisi/beda-akhir-1c2/px';
const PAL = Object.fromEntries(fs.readdirSync(PX).filter((f) => f.endsWith('.json')).map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(`${PX}/${f}`)).views]));
const CAMO = [['#4d5c2d', 0.5], ['#2c371c', 0.2], ['#59613a', 0.15], ['#3b2d1c', 0.15]];
const vr = sim({ topi: CAMO, pita: '#2c371c', tengkuk: CAMO, kemeja: CAMO, sabuk: '#5a5246', celana: CAMO, sisik: CAMO, sisik2: CAMO, gaiter: [['#4d4a32', 0.6], ['#3b3824', 0.4]], bot: '#3b2d1c', tongkat: CAMO, botol: CAMO, tutup: CAMO }, 'v-rimba', false);
const corr = {};
for (const V of VIEWS) { corr[V] = {}; const ks = Object.keys(PAL).filter((c) => c !== 'rimba');
  for (const c of ks) corr[V][c] = pal(PAL.rimba[V].pal, PAL[c][V].pal) - pal(vr.views[V].pal, PAL[c][V].pal);
  corr[V].rimba = ks.reduce((t, c) => t + corr[V][c], 0) / ks.length; }
export { corr };
const RAWAN = ['batik', 'gurun', 'rimba', 'kabut', 'malam', 'merahputih', 'samudra'];
export function nilai(P, nama, rinci = false) {
  const o = sim(P, nama, false); const per = {}; let mn = 1e9, mnAt = '';
  for (const V of VIEWS) { per[V] = {}; for (const c of Object.keys(PAL)) { const raw = o.views[V].dE[c], k = raw + corr[V][c]; per[V][c] = [raw, k];
      if (RAWAN.includes(c) && k < mn) { mn = k; mnAt = `${c} ${V}`; } } }
  const line = `${nama.padEnd(14)} min-terkoreksi ${mn.toFixed(1)} (${mnAt}) | ` + VIEWS.map((V) => V.slice(0, 3) + ' ' + ['batik', 'gurun', 'rimba', 'angklung', 'garuda'].map((c) => c.slice(0, 3) + per[V][c][1].toFixed(1)).join(' ')).join(' | ');
  console.log(line);
  if (rinci) for (const V of VIEWS) console.log('   ' + V.padEnd(8) + o.views[V].pal.map((p) => `L${p.c[0].toFixed(0)} a${p.c[1].toFixed(0)} b${p.c[2].toFixed(0)} w${p.w.toFixed(2)}`).join(' | '));
  return { mn, mnAt, per, o };
}
if (process.argv[1].endsWith('grid.mjs')) {
  console.log('koreksi bias (terukur − model, validasi Rimba):'); for (const V of VIEWS) console.log('  ' + V.padEnd(8) + Object.entries(corr[V]).map(([c, v]) => `${c} ${v.toFixed(1)}`).join(' · '));
  const G = JSON.parse(fs.readFileSync(process.argv[2]));
  for (const [nama, P] of Object.entries(G)) nilai(P, nama, process.argv[3] === 'rinci');
}
