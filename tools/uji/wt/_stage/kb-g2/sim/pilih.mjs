// cetak tabel lengkap gerbang dini A untuk beberapa palet terpilih (ΔE model terkoreksi; semua pembanding × 4 tampak)
import { nilai, corr } from './grid.mjs';
import { VIEWS } from './lib.mjs';
import fs from 'node:fs';
const G = JSON.parse(fs.readFileSync(process.argv[2]));
for (const [nama, P] of Object.entries(G)) { const r = nilai(P, nama, true);
  for (const V of VIEWS) console.log('   ' + V.padEnd(8) + Object.entries(r.per[V]).sort((a, b) => a[1][1] - b[1][1]).map(([c, [raw, k]]) => `${c} ${k.toFixed(1)}`).join(' · ')); }
