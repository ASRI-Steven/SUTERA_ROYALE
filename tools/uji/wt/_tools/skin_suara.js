// Uji suara Skin v2 (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat M3b (27 Nov 2026), uji 13.
//   cdp run skin_suara.js <voice...>
// 1) Luring: tiap VOICES dirender (renderAudio, 48 kHz) → pusat spektrum (rata-rata daya FFT 4096, jendela Hann) dan amplop RMS
//    10 ms. Tiap voice yang diminta dibandingkan dengan semua voice lain: lulus bila beda pusat ≥ 8 % ATAU korelasi amplop < 0,9.
// 2) Denting kill keluarga voice: killSting(1/3/5) dirender luring (RMS > 0, pusat spektrum).
// 3) Hitung panggilan (node WebAudio yang dibuat di konteks game, bukan luring) per kejadian: skinCue out/in/bolt/equip, finisher
//    (nama tema), killSting. Tidak membuktikan terdengar di perangkat (headless dibisukan).
const AU = await import('/game/audio.js');
const want = ARGS.length ? ARGS : ['angklung', 'gelembung'];
const SR = 48000;
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
function analyze(buf) {
  const d = buf.getChannelData(0), N = 4096, P = new Float64Array(N / 2);
  for (let s = 0; s + N <= d.length; s += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); fft(re, im); for (let k = 0; k < N / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k]; }
  let a = 0, b = 0; for (let k = 1; k < N / 2; k++) { a += k * SR / N * P[k]; b += P[k]; }
  const W = Math.round(SR * 0.01), env = []; let rms = 0;
  for (let s = 0; s < d.length; s += W) { let e = 0; for (let i = s; i < Math.min(d.length, s + W); i++) e += d[i] * d[i]; env.push(Math.sqrt(e / W)); rms += e; }
  return { c: b > 0 ? a / b : 0, env, rms: Math.sqrt(rms / d.length) };
}
const corr = (x, y) => { const n = Math.max(x.length, y.length), X = [...x, ...Array(n - x.length).fill(0)], Y = [...y, ...Array(n - y.length).fill(0)]; const mx = X.reduce((a, b) => a + b, 0) / n, my = Y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sx += (X[i] - mx) ** 2; sy += (Y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy || 1); };
const A = {};
for (const [k, V] of Object.entries(AU.VOICES)) { const b = await AU.renderAudio(V.len, SR, (c, N, o) => V.layer(c, N, o, 0)); if (b) A[k] = analyze(b); }
const out = { luring: {} };
for (const v of want) {
  if (!A[v]) { out.luring[v] = 'tidak ada'; continue; }
  let worst = null;
  for (const [k, a] of Object.entries(A)) { if (k === v) continue; const dc = Math.abs(A[v].c - a.c) / Math.max(A[v].c, a.c), r = corr(A[v].env, a.env), ok = dc >= 0.08 || r < 0.9; if (!worst || (!ok && worst.ok) || (ok === worst.ok && dc < worst.dc)) worst = { k, dc: +dc.toFixed(3), r: +r.toFixed(2), ok }; }
  out.luring[v] = { pusatHz: Math.round(A[v].c), rms: +A[v].rms.toFixed(4), terdekat: worst, lulus: !!(worst && worst.ok) };
}
out.kill = {};
for (const v of want) for (const n of [1, 3, 5]) { const b = await AU.renderAudio(1.4, SR, (c, N, o) => AU.killSting(n, v, false, c, o, N, 0)); const a = b ? analyze(b) : null; out.kill[v + ' n' + n] = a ? { pusatHz: Math.round(a.c), rms: +a.rms.toFixed(4) } : null; }
// hitung node di konteks game
AU.unlockAudio(); await new Promise((r) => setTimeout(r, 200));
const proto = (window.BaseAudioContext || window.AudioContext).prototype, LIVE = window.AudioContext;
let cnt = 0; const wrap = (n) => { const f = proto[n]; proto[n] = function (...a) { if (this instanceof LIVE) cnt++; return f.apply(this, a); }; return () => { proto[n] = f; }; };
const undo = ['createOscillator', 'createBufferSource'].map(wrap);
const count = async (fn) => { cnt = 0; fn(); await new Promise((r) => setTimeout(r, 30)); return cnt; };
const theme = { angklung: 'angklung', gelembung: 'terumbu', wayang: 'kayon', auman: 'maung' };
out.panggilan = {};
try {
  for (const v of want) {
    AU.setShotVoice(v); await new Promise((r) => setTimeout(r, 400)); // pra-render lapisan
    const r = {};
    for (const ev of ['equip', 'inspect', 'out', 'in', 'bolt']) r['skinCue ' + ev] = await count(() => AU.skinCue(ev, v));
    r['finisher ' + theme[v]] = await count(() => AU.finisher(theme[v], 3, 10));
    r['killSting n3'] = await count(() => AU.killSting(3, v));
    out.panggilan[v] = r;
  }
} finally { undo.forEach((u) => u()); AU.setShotVoice(null); }
out.ctx = AU.unlockAudio && 'ok';
return out;
