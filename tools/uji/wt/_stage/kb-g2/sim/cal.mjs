// kalibrasi cahaya per tampak: piksel jas putih Merah Putih (#f2f0ea satin) & kampret Angklung (#eef0f2 kain) → E per pita tinggi
import { view, lab, s2l, hexl, expo, VIEWS, lumi } from './lib.mjs';
const PX = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-revisi/beda-akhir-1c2/px';
const src = [['merahputih', '#f2f0ea'], ['angklung', '#eef0f2']];
const NB = 10;
for (const V of VIEWS) {
  const out = [];
  for (const [n, hex] of src) {
    const v = view(`${PX}/${n}.json`, V); const [x0, y0, x1, y1] = v.kotak; const alb = hexl(hex);
    const bands = Array.from({ length: NB }, () => []); let bad = 0, tot = 0;
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
      if (!v.inM(X, Y)) continue; const c = v.rgb(X, Y); if (!c) continue; tot++;
      if (c[0] === 128 && c[1] === 128 && c[2] === 128) bad++;
      const L = lab(...c); if (L[0] < 45 || Math.abs(L[1]) > 5 || L[2] > 12 || L[2] < -6) continue;   // putih/abu kain saja
      const E = expo(alb, c.map(s2l)); const fy = (Y - y0) / (y1 - y0 + 1); bands[Math.min(NB - 1, Math.floor(fy * NB))].push(E);
    }
    const st = bands.map((a) => { if (a.length < 30) return '   -   '; a.sort((p, q) => p - q); return `${a[Math.floor(a.length * 0.5)].toFixed(2)}(${a.length})`; });
    out.push(`${n.padEnd(10)} abu128 ${bad}/${tot} · E median per pita fy: ${st.join(' ')}`);
  }
  console.log(V + '\n  ' + out.join('\n  '));
}
