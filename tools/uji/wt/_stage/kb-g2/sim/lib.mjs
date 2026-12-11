// pustaka simulasi palet G2 (gerbang dini A): ACES three.js, sRGB, Lab, baca px/<nama>.json (topeng + jpg potongan) seperti kb-beda.js
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
export const TMP = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2/tmp';
export const s2l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const l2s = (l) => { l = Math.max(0, Math.min(1, l)); return 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055); };
export const hexl = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => s2l(parseInt(h.slice(i, i + 2), 16))); };
export const lab = (r, g, b) => { const R0 = s2l(r), G0 = s2l(g), B0 = s2l(b);
  let x = (0.4124 * R0 + 0.3576 * G0 + 0.1805 * B0) / 0.95047, y = 0.2126 * R0 + 0.7152 * G0 + 0.0722 * B0, z = (0.0193 * R0 + 0.1192 * G0 + 0.9505 * B0) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); x = h(x); y = h(y); z = h(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
// three.js ACESFilmicToneMapping (exposure 1): color *= 1/0.6; AP1 in; RRT+ODT fit; out; clamp
export function aces(c) {
  let r = c[0] / 0.6, g = c[1] / 0.6, b = c[2] / 0.6;
  const i0 = 0.59719 * r + 0.35458 * g + 0.04823 * b, i1 = 0.07600 * r + 0.90834 * g + 0.01566 * b, i2 = 0.02840 * r + 0.13383 * g + 0.83777 * b;
  const f = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  const a0 = f(i0), a1 = f(i1), a2 = f(i2);
  const o = [1.60475 * a0 - 0.53108 * a1 - 0.07367 * a2, -0.10208 * a0 + 1.10813 * a1 - 0.00605 * a2, -0.00327 * a0 - 0.07276 * a1 + 1.07602 * a2];
  return o.map((v) => Math.max(0, Math.min(1, v)));
}
export const lumi = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// E: paparan per piksel — ACES(albedo·E) yang luminansinya sama dengan piksel teramati (biseksi)
export function expo(alb, obsLin) {
  const t = lumi(obsLin); let lo = 0, hi = 40;
  if (lumi(aces(alb.map((v) => v * hi))) < t) return hi;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (lumi(aces(alb.map((v) => v * m))) < t) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export const render = (alb, E) => aces(alb.map((v) => v * E)).map(l2s);  // → sRGB 0..255
export function km3(px) { const s = px.slice().sort((a, b) => a[0] - b[0]); let C = [0.15, 0.5, 0.85].map((f) => s[Math.floor(f * (s.length - 1))].slice()), cnt = [0, 0, 0];
  for (let it = 0; it < 25; it++) { const acc = C.map(() => [0, 0, 0]); cnt = [0, 0, 0];
    for (const p of px) { let bi = 0, bd = 1e9; C.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = k; } }); acc[bi][0] += p[0]; acc[bi][1] += p[1]; acc[bi][2] += p[2]; cnt[bi]++; }
    C = C.map((c, k) => (cnt[k] ? acc[k].map((v) => v / cnt[k]) : c)); }
  const tot = cnt.reduce((a, b) => a + b, 0); return C.map((c, k) => ({ c: c.map((v) => +v.toFixed(1)), w: +(cnt[k] / tot).toFixed(4) })); }
export const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const pal = (A, B) => { const one = (X, Y) => X.reduce((t, x) => t + x.w * Math.min(...Y.map((y) => dE(x.c, y.c))), 0); return (one(A, B) + one(B, A)) / 2; };
// baca satu tampak: topeng bit + piksel jpg potongan (RGB) → {W,H,kotak,inM(X,Y), rgb(X,Y)}
const cache = new Map();
export function view(file, V) {
  const key = file + '|' + V; if (cache.has(key)) return cache.get(key);
  const J = JSON.parse(fs.readFileSync(file)).views[V];
  const tmp = `${TMP}/v-${process.pid}-${cache.size}`; fs.writeFileSync(tmp + '.jpg', Buffer.from(J.jpg.split(',')[1], 'base64'));
  const [jw, jh] = execFileSync('magick', ['identify', '-format', '%w %h', tmp + '.jpg']).toString().split(' ').map(Number);
  execFileSync('magick', [tmp + '.jpg', '-depth', '8', 'rgb:' + tmp + '.raw']); const raw = fs.readFileSync(tmp + '.raw'); fs.unlinkSync(tmp + '.raw'); fs.unlinkSync(tmp + '.jpg');
  const [x0, y0, x1, y1] = J.kotak; const cx0 = Math.max(0, x0 - 20), cy0 = Math.max(0, y0 - 20);
  const b = Buffer.from(J.bits, 'base64');
  const o = { W: J.w, H: J.h, kotak: J.kotak, pal: J.pal, px: J.px,
    inM: (X, Y) => { const p = Y * J.w + X; return (b[p >> 3] >> (p & 7)) & 1; },
    rgb: (X, Y) => { const jx = X - cx0, jy = Y - cy0; if (jx < 0 || jy < 0 || jx >= jw || jy >= jh) return null; const q = (jy * jw + jx) * 3; return [raw[q], raw[q + 1], raw[q + 2]]; } };
  cache.set(key, o); return o;
}
export const VIEWS = ['depan', 'samping', 'belakang', 'laga'];
