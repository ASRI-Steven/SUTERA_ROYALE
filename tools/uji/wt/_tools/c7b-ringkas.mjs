// c7b-ringkas.mjs — ringkas keluaran c7b-jalan.js (alat lokal). node c7b-ringkas.mjs <berkas.json> [varian…]
import fs from 'node:fs';
const [f, ...vs] = process.argv.slice(2);
const R = JSON.parse(fs.readFileSync(f, 'utf8'));
const list = vs.length ? vs : Object.keys(R[0].lum).filter((k) => k !== 'main');
const p = (v, n = 4) => (v == null ? '   -  ' : v.toFixed(n));
console.log('jenis     skin              ads keyK  gerb | ' + ['main', ...list].map((v) => `${v}: dark   poly  `).join('| ') + '| ' + list.map((v) => `${v} kotak/tnpTgn/snj  rona med/p90 merah hue m→v keluar%`).join(' | '));
for (const r of R) {
  const L = r.lum, c = r.cahaya;
  const lum = ['main', ...list].map((v) => (L[v] ? `${p(L[v].dark)} ${p(L[v].poly)}` : '   -        -  ')).join(' | ');
  const bd = list.map((v) => { const b = r.beda[v]; if (!b) return '-'; const m = b.rona.merah; return `${p(b.kotak, 2)}/${p(b.kotakTanpaTangan, 2)}/${p(b.senjata, 2)}  ${p(b.rona.med, 1)}/${p(b.rona.p90, 1)} ${m ? `${m.hueMain}→${m.hueVarian} ${m.keluar}` : '-'}`; }).join(' | ');
  console.log(`${r.kind.padEnd(9)} ${r.skin.padEnd(17)} ${r.ads ? 'Y' : '-'}  ${p(c.keyK, 3)} ${c.gerbang == null ? '  -  ' : p(c.gerbang, 3)} | ${lum} | ${bd}   nol=${r.beda.nol.kotak} miss=${r.varian.miss} logs=${r.logs}`);
}
