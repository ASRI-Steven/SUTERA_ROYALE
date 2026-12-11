// beda-satu.mjs (G2 Penari Piring, alat uji luring): satu px kb-beda.js baru (mis. sesudah cat ulang atlas) dibanding px pembanding
// di satu folder (rumus kb-beda.mjs: (1−IoU), ΔE palet k-means 3 simetris, D = (1−IoU)/0,18 + ΔE/22) → baris per pembanding + D terkecil
// per tampak (vs D min K0 1,11/1,41/1,11/1,02). Pakai: node beda-satu.mjs <baru.json> <folder px> "<nama…>"
import fs from 'node:fs';
const [NEW, DIR, LIST] = process.argv.slice(2);
const V = ['depan', 'samping', 'belakang', 'laga'], DMIN = [1.11, 1.41, 1.11, 1.02];
const mask = (v) => { const b = Buffer.from(v.bits, 'base64'), m = new Uint8Array(v.w * v.h); for (let p = 0; p < m.length; p++) m[p] = (b[p >> 3] >> (p & 7)) & 1; return m; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const pal = (A, B) => { const one = (X, Y) => X.reduce((t, x) => t + x.w * Math.min(...Y.map((y) => dE(x.c, y.c))), 0); return (one(A, B) + one(B, A)) / 2; };
const J = JSON.parse(fs.readFileSync(NEW, 'utf8')), MN = {}; for (const v of V) MN[v] = mask(J.views[v]);
const worst = V.map(() => [9, '']);
for (const n of LIST.split(/\s+/).filter(Boolean)) {
  const K = JSON.parse(fs.readFileSync(`${DIR}/${n}.json`, 'utf8'));
  const cells = V.map((v, i) => { const x = MN[v], y = mask(K.views[v]); let I = 0, U = 0; for (let p = 0; p < x.length; p++) { if (x[p] & y[p]) I++; if (x[p] | y[p]) U++; }
    const s = 1 - I / U, e = pal(J.views[v].pal, K.views[v].pal), D = s / 0.18 + e / 22; if (D < worst[i][0]) worst[i] = [D, n];
    return `${s.toFixed(3)}/${e.toFixed(1)}/${D.toFixed(2)}${D < DMIN[i] ? '!' : ''}`; });
  console.log(n.padEnd(11), cells.join(' · '));
}
console.log('terkecil:', V.map((v, i) => `${v} ${worst[i][1]} ${worst[i][0].toFixed(2)} (min ${DMIN[i]})`).join(' · '));
console.log('palet laga baru:', JSON.stringify(J.views.laga.pal), '· belakang:', JSON.stringify(J.views.belakang.pal));
