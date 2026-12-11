// kb-beda.mjs OUTDIR "id …" [--ambang ambang.txt] — Kostum bundel §8 kembar antar-kostum dari OUTDIR/px/<nama>.json (kb-beda.js):
// per tampak (depan, samping, belakang, laga): (1 − IoU) topeng, ΔE palet (ΔE76 Lab, k-means 3 berbobot, jarak simetris seperti
// beda_ukur.mjs), skor D = (1 − IoU)/0,18 + ΔE/22. Tanpa --ambang (K0): ambang dari pasangan kostum LAMA = D terkecil + persentil 25 per
// tampak → OUTDIR/ambang.txt (+ .json). Dengan --ambang: tiap pasangan yang melibatkan kostum BARU: GAGAL bila D < D terkecil lama
// tampak itu, atau (1 − IoU) < 0,12 dan ΔE < 15; PERINGATAN bila D < persentil 25 → panel berdampingan OUTDIR/panel-<a>-<b>-<tampak>.jpg.
// Juga beda.jpg (foto 4 tampak per kostum) dan siluet.jpg (siluet hitam depan + belakang). Tulis OUTDIR/beda-tabel.txt.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2), OUT = args[0], ids = args[1].split(/\s+/).filter(Boolean), ai = args.indexOf('--ambang'), AMB = ai > 0 ? args[ai + 1] : null;
const OLD = new Set(['malam', 'batik', 'garuda', 'ondel', 'kabut', 'gurun', 'merahputih', 'samudra', 'rimba', 'tenun']);
const VIEWS = ['depan', 'samping', 'belakang', 'laga'];
const names = ids.map((i) => i.replace('char_', '')), J = {};
for (const n of names) J[n] = JSON.parse(fs.readFileSync(`${OUT}/px/${n}.json`, 'utf8'));
const mask = (v) => { const b = Buffer.from(v.bits, 'base64'), m = new Uint8Array(v.w * v.h); for (let p = 0; p < m.length; p++) m[p] = (b[p >> 3] >> (p & 7)) & 1; return m; };
const M = {}; for (const n of names) { M[n] = {}; for (const v of VIEWS) M[n][v] = mask(J[n].views[v]); }
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const pal = (A, B) => { const one = (X, Y) => X.reduce((t, x) => t + x.w * Math.min(...Y.map((y) => dE(x.c, y.c))), 0); return (one(A, B) + one(B, A)) / 2; };
const pairs = [];
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const a = names[i], b = names[j], r = { a, b, old: OLD.has(a) && OLD.has(b), v: {} };
  for (const v of VIEWS) { const x = M[a][v], y = M[b][v]; let I = 0, U = 0; for (let p = 0; p < x.length; p++) { if (x[p] & y[p]) I++; if (x[p] | y[p]) U++; } const s = 1 - I / U, e = pal(J[a].views[v].pal, J[b].views[v].pal); r.v[v] = { s: +s.toFixed(3), e: +e.toFixed(1), D: +(s / 0.18 + e / 22).toFixed(2) }; }
  pairs.push(r);
}
const L = [];
const pct = (arr, q) => { const s = arr.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))] : null; };
let amb = null;
if (!AMB) {
  amb = {}; for (const v of VIEWS) { const ds = pairs.filter((p) => p.old).map((p) => p.v[v].D); const mn = pairs.filter((p) => p.old).reduce((m, p) => (!m || p.v[v].D < m.v[v].D ? p : m), null); amb[v] = { minD: Math.min(...ds), p25: +pct(ds, 0.25).toFixed(2), minPair: mn ? mn.a + '↔' + mn.b : null, n: ds.length }; }
  fs.writeFileSync(`${OUT}/ambang.json`, JSON.stringify(amb, null, 1));
  fs.writeFileSync(`${OUT}/ambang.txt`, ['AMBANG UJI BEDA (Kostum bundel K0, dibekukan) — D = (1 − IoU)/0,18 + ΔE/22, pasangan kostum lama m1 tanpa senjata', ...VIEWS.map((v) => `${v}: D terkecil ${amb[v].minD} (${amb[v].minPair}) · persentil 25 ${amb[v].p25} · ${amb[v].n} pasangan`), `dibuat ${new Date().toISOString()}`].join('\n') + '\n');
} else amb = JSON.parse(fs.readFileSync(AMB.replace(/\.txt$/, '.json'), 'utf8'));
L.push('UJI BEDA (Kostum bundel §8) — m1 tanpa senjata; sel: (1−IoU)/ΔE/D per tampak depan · samping · belakang · laga', 'ambang: ' + VIEWS.map((v) => `${v} min ${amb[v].minD} p25 ${amb[v].p25}`).join(' · '), '');
const fail = [], warn = [];
for (const p of pairs) {
  const isNew = !OLD.has(p.a) || !OLD.has(p.b);
  const cells = VIEWS.map((v) => { const c = p.v[v]; let f = ''; if (isNew && AMB) { if (c.D < amb[v].minD || (c.s < 0.12 && c.e < 15)) { f = ' GAGAL'; fail.push(`${p.a}↔${p.b} ${v} D ${c.D}`); } else if (c.D < amb[v].p25) { f = ' PERINGATAN'; warn.push([p.a, p.b, v, c.D]); } } return `${c.s.toFixed(3)}/${c.e.toFixed(1)}/${c.D.toFixed(2)}${f}`; });
  L.push(`${(p.a + '↔' + p.b).padEnd(24)} ${cells.map((c) => c.padEnd(20)).join(' ')}${isNew ? '  [baru]' : ''}`);
}
const byD = (v) => pairs.slice().sort((x, y) => x.v[v].D - y.v[v].D).slice(0, 3).map((p) => `${p.a}↔${p.b} ${p.v[v].D}`).join(', ');
L.push('', 'terdekat per tampak: ' + VIEWS.map((v) => `${v}: ${byD(v)}`).join(' | '));
if (AMB) L.push('GAGAL: ' + (fail.length ? fail.join(' · ') : 'tidak ada'), 'PERINGATAN: ' + (warn.length ? warn.map((w) => `${w[0]}↔${w[1]} ${w[2]} D ${w[3]}`).join(' · ') : 'tidak ada'));
fs.writeFileSync(`${OUT}/beda-tabel.txt`, L.join('\n') + '\n');
// gambar: foto & siluet
const tmp = `${OUT}/px/_img`; fs.mkdirSync(tmp, { recursive: true });
const jpg = (n, v) => { const f = `${tmp}/${n}_${v}.jpg`; fs.writeFileSync(f, Buffer.from(J[n].views[v].jpg.split(',')[1], 'base64')); return f; };
const lab = (f, t) => { execFileSync('magick', [f, '-resize', '180x300', '-background', '#111', '-gravity', 'center', '-extent', '180x300', '-gravity', 'South', '-fill', 'white', '-undercolor', '#0009', '-pointsize', '12', '-annotate', '+0+3', t, f]); return f; };
const foto = []; for (const n of names) for (const v of VIEWS) foto.push(lab(jpg(n, v), `${n} ${v}`));
execFileSync('magick', ['montage', ...foto, '-tile', '8x', '-geometry', '180x300+2+2', '-background', '#111', '-quality', '85', `${OUT}/beda.jpg`]);
const sil = [];
for (const v of ['depan', 'belakang']) for (const n of names) {
  const vv = J[n].views[v], m = M[n][v], [x0, y0, x1, y1] = vv.kotak, cw = x1 - x0 + 41, chh = y1 - y0 + 41, buf = Buffer.alloc(cw * chh, 255);
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) { const X = x0 - 20 + x, Y = y0 - 20 + y; if (X >= 0 && Y >= 0 && X < vv.w && Y < vv.h && m[Y * vv.w + X]) buf[y * cw + x] = 0; }
  const f = `${tmp}/sil_${n}_${v}.pgm`; fs.writeFileSync(f, Buffer.concat([Buffer.from(`P5\n${cw} ${chh}\n255\n`), buf]));
  const g = f.replace('.pgm', '.jpg'); execFileSync('magick', [f, '-resize', 'x300', '-background', 'white', '-gravity', 'center', '-extent', '150x300', '-gravity', 'South', '-fill', '#c00', '-pointsize', '12', '-annotate', '+0+3', `${n} ${v}`, g]); sil.push(g);
}
execFileSync('magick', ['montage', ...sil, '-tile', `${names.length}x`, '-geometry', '150x300+2+2', '-background', '#ddd', '-quality', '85', `${OUT}/siluet.jpg`]);
for (const [a, b, v, D] of warn) execFileSync('magick', [jpg(a, v), jpg(b, v), '-resize', 'x400', '+append', '-gravity', 'South', '-fill', 'white', '-undercolor', '#0009', '-pointsize', '14', '-annotate', '+0+4', `${a} | ${b} · ${v} · D ${D}`, `${OUT}/panel-${a}-${b}-${v}.jpg`]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(L.slice(-4).join('\n'));
