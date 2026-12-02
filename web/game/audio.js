// Suara game disintesis langsung (WebAudio), tanpa file: tembakan per jenis senjata (jarak & arah), kena, kill,
// isi ulang, ambil barang, zona, mesin pesawat, angin saat terjun.
let ctx = null, master = null, noise = null;

export function unlockAudio() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      master.connect(comp).connect(ctx.destination);
      const len = ctx.sampleRate * 1.5, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noise = buf;
    }
  } catch (e) { ctx = null; }
}
const ok = () => ctx && ctx.state === 'running' && master;
// bahan sintesis untuk suara mode (game/modes/sfx.js); null bila audio belum aktif
export const synth = () => (ok() ? { ctx, tone, burst } : null);

function pan(p) { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = Math.max(-1, Math.min(1, p)); return n; }
function burst({ t = 0, dur = 0.12, freq = 1800, q = 0.7, gain = 1, type = 'lowpass', p = 0 }) {
  const t0 = ctx.currentTime + t, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), pn = pan(p);
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(pn).connect(master);
  src.start(t0, Math.random() * 1.2, dur + 0.05);
  return src;
}
function tone({ t = 0, f0 = 80, f1 = 40, dur = 0.15, gain = 0.6, type = 'sine', p = 0 }) {
  const t0 = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain(), pn = pan(p);
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(pn).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
  return o;
}

// range = jarak terdengar (m): senapan & DMR lebih jauh dari pistol/SMG
const GUN = {
  pistol: { freq: 2600, dur: 0.11, thump: 140, body: 0.9, range: 380 },
  smg: { freq: 3000, dur: 0.08, thump: 120, body: 0.75, range: 380 },
  ar: { freq: 2100, dur: 0.14, thump: 95, body: 1, range: 620 },
  shotgun: { freq: 1300, dur: 0.3, thump: 70, body: 1.25, range: 450 },
  dmr: { freq: 1800, dur: 0.24, thump: 75, body: 1.25, range: 720 },
  sniper: { freq: 1500, dur: 0.36, thump: 58, body: 1.5, range: 950 },
  lmg: { freq: 1950, dur: 0.15, thump: 88, body: 1.08, range: 650 },
  revolver: { freq: 1650, dur: 0.24, thump: 78, body: 1.3, range: 450 },
  burst: { freq: 2250, dur: 0.12, thump: 100, body: 0.95, range: 600 },
  pdw: { freq: 3400, dur: 0.065, thump: 135, body: 0.62, range: 330 },
  dbs: { freq: 1050, dur: 0.38, thump: 58, body: 1.4, range: 480 },
};
// Suara tembakan yang sedang berbunyi (polifoni dibatasi: saat penuh, yang terjauh dibuang supaya 100 bot tidak pecah)
const SHOT_VOICES = 14, shotVoices = [];
// dist = jarak ke pendengar (m), p = pan kiri/kanan (−1..1), muffled = penembak di dalam gedung & pendengar di luar.
// Dekat: tajam. Jauh: lebih pelan, frekuensi tinggi hilang, tiba terlambat (jarak/343 dtk, maks 1,2) + ekor "dor" jauh.
// mine = tembakan pemain → memakai suara skin senjata yang dipakai (setShotVoice); voice = paksa suara tertentu (pratinjau toko).
export function shot(kind, dist = 0, p = 0, muffled = false, mine = false, voice = null) {
  if (!ok()) return;
  const g = GUN[kind] || GUN.ar;
  if (dist > g.range) return;
  const vn = voice || (mine ? VOICE : null), V = vn ? VOICES[vn] : null, bk = V ? V.base : ONE;
  const far = Math.min(1, dist / g.range), fade = dist < g.range * 0.7 ? 1 : 1 - (dist - g.range * 0.7) / (g.range * 0.3);
  const vol = g.body * fade * (dist < 12 ? 1 : 1 / (1 + Math.pow((dist - 12) / 38, 1.1))) * (muffled ? 0.6 : 1);
  const now = ctx.currentTime, delay = Math.min(1.2, dist / 343), lp = (muffled ? 0.45 : 1) * (1 - far * 0.8), pp = p * 0.85;
  for (let i = shotVoices.length - 1; i >= 0; i--) if (shotVoices[i].end < now) shotVoices.splice(i, 1);
  if (shotVoices.length >= SHOT_VOICES) { // penuh: ganti yang terjauh kalau yang baru lebih dekat
    let fi = 0;
    for (let i = 1; i < shotVoices.length; i++) if (shotVoices[i].dist > shotVoices[fi].dist) fi = i;
    if (shotVoices[fi].dist <= dist) return;
    for (const n of shotVoices[fi].nodes) { try { n.stop(); } catch (e) { /* sudah berhenti */ } }
    shotVoices.splice(fi, 1);
  }
  const dur = g.dur * (1 + far * 1.5), nodes = [
    burst({ t: delay, dur, freq: g.freq * lp * bk[2], gain: vol * bk[0], p: pp, q: 0.6 }),
    tone({ t: delay, f0: g.thump * 1.6, f1: g.thump * 0.6, dur: 0.12 + far * 0.2, gain: vol * (0.8 + far * 0.4) * bk[1], p: pp }),
  ];
  if (dist > 60) nodes.push(burst({ t: delay + 0.03 + far * 0.08, dur: 0.35 + far * 0.45, freq: 380 + 260 * (1 - far), gain: vol * (0.45 + far * 0.35), p: pp * 0.6, q: 0.5 })); // ekor jauh
  if (V) { const s = playLayer(vn, KIND_RATE[kind] || 1, vol * V.gain, g.tail || 0, pp); if (s) nodes.push(s); }
  shotVoices.push({ end: now + delay + Math.max(dur, 0.9), dist, nodes });
}

// ---------- Suara skin senjata ----------
// Tiap suara = resep sintesis yang jalan di konteks audio mana pun (AudioContext game atau OfflineAudioContext). Lapisan
// tembakan dipra-render SEKALI per suara jadi AudioBuffer (prerender) → tiap tembakan cukup satu sumber buffer (murah, tanpa
// node berat per tembakan). base = pengali tembakan dasar [noise, dentum, frekuensi noise] supaya karakter tembakannya
// berubah (bukan sekadar ditumpuk). Senjata otomatis: ekor lapisan dipotong (GUN.tail) supaya tidak menumpuk jadi dengung.
const ONE = [1, 1, 1];
GUN.smg.tail = GUN.pdw.tail = 0.11; GUN.ar.tail = GUN.lmg.tail = GUN.burst.tail = 0.16;
const KIND_RATE = { pistol: 1.08, smg: 1.12, pdw: 1.15, ar: 1, burst: 1.03, lmg: 0.96, dmr: 0.92, sniper: 0.84, revolver: 0.94, shotgun: 0.88, dbs: 0.86 };
// noise putih deterministik (uji bisa membandingkan hasil render antar-skin)
function mkNoise(c) {
  const len = Math.floor(c.sampleRate * 1.5), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < len; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
  return b;
}
const envG = (g, t0, a, peak, dur) => { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); };
function vOsc(c, out, t0, { type = 'sine', f0, f1 = f0, dur, g = 0.3, a = 0.003, glide = dur, det = 0 }) {
  const o = c.createOscillator(), e = c.createGain();
  o.type = type; o.detune.value = det;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + glide);
  envG(e, t0, a, g, dur);
  o.connect(e).connect(out); o.start(t0); o.stop(t0 + dur + 0.03);
  return o;
}
function vNoise(c, N, out, t0, { type = 'bandpass', f = 1000, f1 = f, q = 1, dur, g = 0.3, a = 0.002, off = 0.1 }) {
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), e = c.createGain();
  s.buffer = N; fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t0);
  if (f1 !== f) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  envG(e, t0, a, g, dur);
  s.connect(fl).connect(e).connect(out); s.start(t0, off, dur + 0.05);
  return s;
}
// lonceng/logam: parts = [[rasio frekuensi, gain, lama (dtk)]]; beat = selisih Hz pasangan kembar (ombak gamelan)
function vBell(c, out, t0, f0, parts, g, beat = 0) {
  for (const [r, pg, d] of parts) {
    vOsc(c, out, t0, { f0: f0 * r, dur: d, g: g * pg, a: 0.002 });
    if (beat) vOsc(c, out, t0, { f0: f0 * r + beat, dur: d * 0.9, g: g * pg * 0.6, a: 0.002 });
  }
}
function vShaper(c, k) { const n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * k) / Math.tanh(k); } const w = c.createWaveShaper(); w.curve = cv; return w; }
// suara burung elang: gergaji lewat saringan pita, nada turun dengan getaran
function vCry(c, out, t0, f0, f1, dur, g) {
  const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), bp = c.createBiquadFilter(), e = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  lfo.frequency.value = 17; lg.gain.value = f0 * 0.025; lfo.connect(lg).connect(o.frequency);
  bp.type = 'bandpass'; bp.frequency.value = (f0 + f1) / 2; bp.Q.value = 5;
  envG(e, t0, 0.02, g, dur);
  o.connect(bp).connect(e).connect(out); o.start(t0); lfo.start(t0); o.stop(t0 + dur + 0.03); lfo.stop(t0 + dur + 0.03);
}
// resep lapisan tembakan per suara: layer(c, N, out, t). len = panjang pra-render (dtk)
export const VOICES = {
  crystal: { base: [0.72, 0.85, 1.25], gain: 0.7, len: 0.75, layer(c, N, o, t) { // kristal es: denting lonceng kaca + desis es
    vNoise(c, N, o, t, { f: 4600, q: 6, dur: 0.035, g: 0.4 });
    vNoise(c, N, o, t, { type: 'highpass', f: 7500, q: 0.7, dur: 0.16, g: 0.22 });
    vBell(c, o, t + 0.004, 2093, [[1, 0.5, 0.6], [2.71, 0.32, 0.38], [5.18, 0.16, 0.22], [8.3, 0.08, 0.14]], 0.55);
    vBell(c, o, t + 0.03, 3136, [[1, 0.35, 0.32], [2.4, 0.15, 0.18]], 0.38);
  } },
  pulse: { base: [0.5, 1.1, 0.9], gain: 0.6, len: 0.35, layer(c, N, o, t) { // neon: "pew" synth berdenyut
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(6500, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.11); f.connect(o);
    vOsc(c, f, t, { type: 'square', f0: 1760, f1: 220, dur: 0.12, g: 0.32, glide: 0.09 });
    vOsc(c, f, t + 0.045, { type: 'square', f0: 880, f1: 440, dur: 0.07, g: 0.16 });
    vOsc(c, o, t, { f0: 95, f1: 45, dur: 0.15, g: 0.55 });
  } },
  glitch: { base: [0.5, 1, 1.1], gain: 0.55, len: 0.3, layer(c, N, o, t) { // holografik: kedip digital patah-patah
    const w = vShaper(c, 5); w.connect(o);
    [1240, 620, 1860, 930].forEach((f, i) => vOsc(c, w, t + i * 0.018, { type: 'square', f0: f, f1: f * 0.92, dur: 0.016, g: 0.2, a: 0.001 }));
    vNoise(c, N, o, t, { f: 3000, q: 4, dur: 0.03, g: 0.3 });
    vOsc(c, o, t + 0.02, { f0: 400, f1: 2400, dur: 0.07, g: 0.12 });
  } },
  thunder: { base: [0.95, 1.25, 1.1], gain: 0.95, len: 0.85, layer(c, N, o, t) { // badai petir: retak tajam + sambaran + gemuruh
    vNoise(c, N, o, t, { type: 'highpass', f: 2500, q: 0.7, dur: 0.045, g: 0.85, a: 0.0008 });
    vOsc(c, o, t, { type: 'sawtooth', f0: 2600, f1: 180, dur: 0.12, g: 0.22, glide: 0.11 });
    vNoise(c, N, o, t + 0.01, { type: 'lowpass', f: 180, q: 0.8, dur: 0.75, g: 0.75, a: 0.03, off: 0.5 });
  } },
  bonang: { base: [0.85, 1, 1], gain: 0.6, len: 1.0, layer(c, N, o, t) { // songket: bonang gamelan terang berombak
    vNoise(c, N, o, t, { f: 2000, q: 2, dur: 0.02, g: 0.35 });
    vBell(c, o, t + 0.003, 784, [[1, 0.5, 0.95], [1.5, 0.18, 0.5], [2.0, 0.22, 0.6], [2.76, 0.12, 0.35], [4.1, 0.06, 0.2]], 0.45, 3);
  } },
  gong: { base: [0.85, 1.12, 0.95], gain: 0.55, len: 1.25, layer(c, N, o, t) { // pamor keris: gong kecil berat + denting logam gelap
    vNoise(c, N, o, t, { f: 900, q: 1.5, dur: 0.03, g: 0.4 });
    vBell(c, o, t + 0.004, 196, [[1, 0.6, 1.2], [1.98, 0.3, 0.8], [2.9, 0.18, 0.5], [4.0, 0.08, 0.3]], 0.6, 1.5);
    vBell(c, o, t + 0.01, 1180, [[1, 0.3, 0.45], [2.3, 0.1, 0.2]], 0.3);
  } },
  garuda: { base: [0.9, 1.18, 0.95], gain: 0.5, len: 1.6, layer(c, N, o, t) { // emas garuda: gong agung + pekik elang + kilau
    vNoise(c, N, o, t, { f: 700, q: 1.2, dur: 0.04, g: 0.45 });
    vBell(c, o, t + 0.004, 110, [[1, 0.7, 1.55], [2.03, 0.34, 1.0], [2.95, 0.2, 0.7], [4.1, 0.1, 0.45], [5.4, 0.05, 0.3]], 0.7, 1.2);
    vCry(c, o, t + 0.05, 2900, 2150, 0.3, 0.16);
    vBell(c, o, t + 0.02, 1568, [[1, 0.25, 0.6], [2.01, 0.1, 0.3]], 0.32);
  } },
  reog: { base: [0.85, 1.25, 0.95], gain: 0.62, len: 1.0, layer(c, N, o, t) { // dadak merak: kendang "dhung" + kempul + kenong
    vOsc(c, o, t, { f0: 190, f1: 85, dur: 0.16, g: 0.75, glide: 0.12 });
    vNoise(c, N, o, t, { f: 900, q: 1.4, dur: 0.028, g: 0.45 });
    vBell(c, o, t + 0.01, 147, [[1, 0.5, 0.9], [2.1, 0.22, 0.5], [3.0, 0.1, 0.3]], 0.42, 2);
    vBell(c, o, t + 0.06, 1046, [[1, 0.3, 0.42], [2.76, 0.1, 0.2]], 0.3, 2.5);
  } },
  dragon: { base: [0.8, 1.55, 0.7], gain: 0.42, len: 0.9, layer(c, N, o, t) { // inti magma: dentuman naga terdistorsi + gemeretak bara
    const w = vShaper(c, 3); w.connect(o);
    vOsc(c, w, t, { f0: 64, f1: 30, dur: 0.5, g: 0.9, glide: 0.42 });
    vNoise(c, N, o, t, { type: 'lowpass', f: 300, f1: 120, q: 0.8, dur: 0.6, g: 0.65, a: 0.01, off: 0.3 });
    const gr = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520; lfo.frequency.value = 28; lg.gain.value = 0.5; gr.gain.value = 0.5;
    lfo.connect(lg).connect(gr.gain); gr.connect(lp).connect(o); lfo.start(t); lfo.stop(t + 0.35);
    vOsc(c, gr, t + 0.01, { type: 'sawtooth', f0: 78, f1: 58, dur: 0.32, g: 0.32 });
    for (let i = 0; i < 14; i++) vNoise(c, N, o, t + 0.05 + (i * 0.618 % 1) * 0.45, { type: 'highpass', f: 3200, q: 0.7, dur: 0.004 + (i % 3) * 0.002, g: 0.18 + (i % 4) * 0.04, a: 0.0006, off: 0.02 * i });
  } },
  plasma: { base: [0.45, 1.12, 1.2], gain: 0.7, len: 0.45, layer(c, N, o, t) { // reaktor plasma: isi muatan → lepas muatan berlapis + dentum
    vOsc(c, o, t, { f0: 260, f1: 1300, dur: 0.045, g: 0.14 });
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(5200, t + 0.03); f.frequency.exponentialRampToValueAtTime(600, t + 0.16); f.connect(o);
    vOsc(c, f, t + 0.03, { type: 'sawtooth', f0: 1900, f1: 140, dur: 0.13, g: 0.26, glide: 0.12 });
    vOsc(c, f, t + 0.03, { type: 'sawtooth', f0: 1900, f1: 140, dur: 0.13, g: 0.2, glide: 0.12, det: 22 });
    vOsc(c, o, t + 0.025, { f0: 75, f1: 40, dur: 0.16, g: 0.6 });
    vNoise(c, N, o, t + 0.03, { f: 1200, q: 2, dur: 0.16, g: 0.16 });
  } },
  wayang: { base: [0.8, 1.05, 1.0], gain: 0.62, len: 1.2, layer(c, N, o, t) { // kayon blencong: ketuk cempala kayu + kecrek + gong suwukan
    vOsc(c, o, t, { f0: 420, f1: 300, dur: 0.07, g: 0.55, glide: 0.05 });
    vNoise(c, N, o, t, { f: 1800, q: 3, dur: 0.03, g: 0.4 });
    vNoise(c, N, o, t + 0.02, { type: 'highpass', f: 6500, q: 0.8, dur: 0.06, g: 0.22 }); vNoise(c, N, o, t + 0.07, { type: 'highpass', f: 5200, q: 0.8, dur: 0.05, g: 0.16 });
    vBell(c, o, t + 0.01, 131, [[1, 0.5, 1.0], [2.02, 0.22, 0.6], [2.98, 0.1, 0.35]], 0.38, 1.4);
  } },
  auman: { base: [0.7, 1.5, 0.75], gain: 0.5, len: 0.8, layer(c, N, o, t) { // loreng maung: auman — gergaji 70–90 Hz lewat shaper, AM 30 Hz, bandpass 500 Hz
    const bp = c.createBiquadFilter(), lp = c.createBiquadFilter(), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), w = vShaper(c, 3);
    bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.9; lp.type = 'lowpass'; lp.frequency.value = 850; lp.Q.value = 0.6;
    am.gain.value = 0.6; lfo.frequency.value = 30; lg.gain.value = 0.4;
    lfo.connect(lg).connect(am.gain); w.connect(lp).connect(am).connect(bp).connect(o); lfo.start(t); lfo.stop(t + 0.72);
    vOsc(c, w, t, { type: 'sawtooth', f0: 90, f1: 70, dur: 0.65, g: 0.75, a: 0.07 }); // geram mengembang (serangan 70 ms), bukan denting
    vOsc(c, o, t, { f0: 120, f1: 55, dur: 0.2, g: 0.5 });
    vNoise(c, N, o, t, { type: 'lowpass', f: 700, q: 0.7, dur: 0.25, g: 0.3 });
  } },
  chime: { base: [0.7, 0.9, 1.15], gain: 0.8, len: 0.7, layer(c, N, o, t) { // mutiara laut: lonceng lembut + tetes air
    vBell(c, o, t + 0.004, 1318, [[1, 0.5, 0.62], [2, 0.22, 0.38], [3.01, 0.1, 0.22]], 0.42);
    vOsc(c, o, t, { f0: 520, f1: 1500, dur: 0.05, g: 0.25, glide: 0.04 });
    vNoise(c, N, o, t, { type: 'highpass', f: 6000, q: 0.7, dur: 0.06, g: 0.08 });
  } },
  angklung: { base: [0.75, 0.95, 1.15], gain: 0.6, len: 0.7, layer(c, N, o, t) { // bambu angklung: tabung dikocok = 6 ketukan bergetar 12 Hz, tiap ketukan 3 nada segitiga 784/1046/1568 Hz + ketuk bambu (noise bandpass)
    for (let i = 0; i < 6; i++) {
      const ti = t + i / 12, k = 1 - i * 0.13;
      vOsc(c, o, ti, { type: 'triangle', f0: 784, dur: 0.12, g: 0.26 * k, a: 0.002 });
      vOsc(c, o, ti + 0.004, { type: 'triangle', f0: 1046, dur: 0.1, g: 0.16 * k, a: 0.002 });
      vOsc(c, o, ti + 0.008, { type: 'triangle', f0: 1568, dur: 0.08, g: 0.1 * k, a: 0.002 });
      vNoise(c, N, o, ti, { f: 2400, q: 2.5, dur: 0.025, g: 0.22 * k, off: 0.1 + i * 0.07 }); // ketuk tabung di rangka
    }
  } },
  gelembung: { base: [0.45, 1.2, 0.55], gain: 0.65, len: 0.6, layer(c, N, o, t) { // terumbu raja: "bloop" gelembung (sinus 300 → 900 Hz) ×2 + gelembung kecil + dentum teredam di air
    vOsc(c, o, t, { f0: 300, f1: 900, dur: 0.09, g: 0.5, glide: 0.07, a: 0.006 });
    vOsc(c, o, t + 0.09, { f0: 380, f1: 1150, dur: 0.08, g: 0.38, glide: 0.06, a: 0.006 });
    vOsc(c, o, t + 0.17, { f0: 520, f1: 1500, dur: 0.06, g: 0.2, glide: 0.05, a: 0.004 });
    vOsc(c, o, t, { f0: 110, f1: 55, dur: 0.2, g: 0.28 });
    vNoise(c, N, o, t, { type: 'lowpass', f: 380, q: 0.7, dur: 0.25, g: 0.15 });
  } },
  ombak: { base: [0.9, 0.85, 0.6], gain: 0.6, len: 0.75, layer(c, N, o, t) { // layar phinisi: deburan ombak (noise lowpass membuncah 0,4 dtk) + lonceng kapal 880 Hz [1, 2.4, 3.8] + dentum lambung
    vNoise(c, N, o, t, { type: 'lowpass', f: 1800, f1: 420, q: 0.6, dur: 0.42, g: 0.5, a: 0.04 });
    vNoise(c, N, o, t + 0.02, { type: 'bandpass', f: 2600, f1: 900, q: 0.8, dur: 0.3, g: 0.16, a: 0.03, off: 0.4 });
    vBell(c, o, t + 0.01, 880, [[1, 0.36, 0.6], [2.4, 0.14, 0.35], [3.8, 0.07, 0.2]], 0.4);
    vOsc(c, o, t, { f0: 130, f1: 70, dur: 0.16, g: 0.3 });
  } },
  tifa: { base: [0.85, 1.25, 0.8], gain: 0.62, len: 0.6, layer(c, N, o, t) { // cendrawasih: dentum kulit tifa 140 → 90 Hz + tepuk noise 900 Hz + dua kicau naik 2,2 → 3,4 kHz
    vOsc(c, o, t, { f0: 140, f1: 90, dur: 0.24, g: 0.7, glide: 0.14 });
    vNoise(c, N, o, t, { f: 900, q: 1.6, dur: 0.045, g: 0.42 });
    vOsc(c, o, t + 0.13, { f0: 2200, f1: 3400, dur: 0.07, g: 0.13, glide: 0.06 });
    vOsc(c, o, t + 0.24, { f0: 2350, f1: 3600, dur: 0.06, g: 0.1, glide: 0.05 });
  } },
  desis: { base: [1.0, 1.2, 0.85], gain: 0.6, len: 0.6, layer(c, N, o, t) { // api biru: desis gas belerang (noise highpass 5 kHz 0,25 dtk) + "whoomp" 120 → 50 Hz + derak kristal
    vNoise(c, N, o, t, { type: 'highpass', f: 5000, f1: 6500, q: 0.7, dur: 0.25, g: 0.42, a: 0.012 });
    vOsc(c, o, t + 0.01, { f0: 120, f1: 50, dur: 0.3, g: 0.6, glide: 0.22, a: 0.02 });
    vNoise(c, N, o, t + 0.01, { type: 'lowpass', f: 600, f1: 200, q: 0.8, dur: 0.22, g: 0.25, a: 0.02, off: 0.3 });
    for (let i = 0; i < 6; i++) vNoise(c, N, o, t + 0.06 + i * 0.05 + (i * 0.37 % 1) * 0.02, { f: 3200 + i * 300, q: 4, dur: 0.008, g: 0.16, a: 0.0006, off: 0.05 * i });
  } },
  piring: { base: [0.9, 1.3, 0.75], gain: 0.55, len: 0.5, layer(c, N, o, t) { // tari piring: denting porselen 1760 Hz (parsial 1 : 2,32 : 4,25) dua kali + tik 5 kHz
    vBell(c, o, t, 1760, [[1, 1, 0.16], [2.32, 0.45, 0.09], [4.25, 0.25, 0.05]], 0.32);
    vBell(c, o, t + 0.09, 1870, [[1, 1, 0.12], [2.32, 0.4, 0.07]], 0.2);
    vNoise(c, N, o, t, { type: 'highpass', f: 5000, q: 0.8, dur: 0.012, g: 0.3, a: 0.0008 });
  } },
  pahat: { base: [0.8, 0.9, 1.1], gain: 0.62, len: 0.35, layer(c, N, o, t) { // ukir jepara: dua ketukan pahat kering berjarak 70 ms — sinus 520 → 380 Hz 25 ms + klik noise bandpass 2,4 kHz; ketukan kedua −4 dB dan 12 % lebih tinggi
    for (const [dt, k, g] of [[0, 1, 1], [0.07, 1.12, 0.63]]) {
      vOsc(c, o, t + dt, { f0: 520 * k, f1: 380 * k, dur: 0.025, g: 0.55 * g, a: 0.001 });
      vNoise(c, N, o, t + dt, { f: 2400 * k, q: 3, dur: 0.012, g: 0.45 * g, a: 0.0006, off: 0.2 + dt });
    }
  } },
  perak: { base: [0.85, 0.9, 1.2], gain: 0.6, len: 0.3, layer(c, N, o, t) { // perak filigri: denting kawat tipis — segitiga 2637 + 3520 Hz (kuint, bukan parsial lonceng), 90 ms, sekali + desis logam highpass 7 kHz 30 ms
    vOsc(c, o, t, { type: 'triangle', f0: 2637, dur: 0.09, g: 0.34, a: 0.001 }); vOsc(c, o, t, { type: 'triangle', f0: 3520, dur: 0.075, g: 0.22, a: 0.001 });
    vNoise(c, N, o, t, { type: 'highpass', f: 7000, q: 0.7, dur: 0.03, g: 0.26, a: 0.0006 });
  } },
  sendaren: { base: [0.75, 0.85, 0.9], gain: 0.6, len: 0.4, layer(c, N, o, t) { // layang-layang: dengung busur layangan — dua gergaji 330 / 333 Hz lewat bandpass 900 Hz Q 4, vibrato 6 Hz ±2 %, 0,25 dtk + sentak benang (klik 1,8 kHz 8 ms)
    const bp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 4; bp.connect(o);
    lfo.frequency.value = 6; lg.gain.value = 6.6; lfo.connect(lg); lfo.start(t); lfo.stop(t + 0.3);
    for (const f of [330, 333]) lg.connect(vOsc(c, bp, t, { type: 'sawtooth', f0: f, dur: 0.25, g: 0.6, a: 0.02 }).frequency);
    vNoise(c, N, o, t, { f: 1800, q: 5, dur: 0.008, g: 0.45, a: 0.0005 });
  } },
};
let VOICE = null;
const VBUF = new Map(); // nama suara → AudioBuffer (pra-render) | Promise (sedang dibuat)
// render resep apa pun ke buffer di konteks luring: build(c, noise, out) membangun node mulai t = 0. → Promise<AudioBuffer|null>
export function renderAudio(len, sr, build) {
  if (typeof OfflineAudioContext === 'undefined') return Promise.resolve(null);
  const oc = new OfflineAudioContext(2, Math.ceil(sr * len), sr), out = oc.createGain();
  out.connect(oc.destination);
  build(oc, mkNoise(oc), out);
  return oc.startRendering().catch(() => null);
}
function prerender(name) {
  const V = VOICES[name];
  if (!V || !ctx) return null;
  const b = VBUF.get(name);
  if (b) return b;
  const p = renderAudio(V.len, ctx.sampleRate, (c, N, o) => V.layer(c, N, o, 0)).then((buf) => { if (buf) VBUF.set(name, buf); else VBUF.delete(name); return buf; });
  VBUF.set(name, p);
  return p;
}
// suara skin senjata pemain (null = tembakan pabrik); pra-render langsung supaya siap sebelum tembakan pertama
export function setShotVoice(name) { VOICE = VOICES[name] ? name : null; if (VOICE) prerender(VOICE); }
function playLayer(name, rate, gain, tail = 0, p = 0, t = 0) {
  const b = VBUF.get(name);
  if (!(b instanceof AudioBuffer)) { prerender(name); return null; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), pn = pan(p), t0 = ctx.currentTime + t;
  s.buffer = b;
  s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
  g.gain.setValueAtTime(gain, t0);
  if (tail) g.gain.setTargetAtTime(0, t0 + tail, tail * 0.45);
  s.connect(g).connect(pn).connect(master);
  s.start(t0);
  return s;
}
// pratinjau toko: tembakan senjata `kind` dengan suara skin `voice` (null = pabrik). Dipanggil dari klik (audio boleh hidup)
export function previewShot(kind = 'ar', voice = null) {
  unlockAudio();
  if (!ok()) return;
  const go = () => shot(kind, 0, 0, false, false, voice);
  const b = voice && prerender(voice);
  if (b && !(b instanceof AudioBuffer)) b.then(go); else go();
}
// bunyi kecil skin di tangan pemain: 'equip' (cabut), 'inspect' (periksa), 'reload' (magasin terpasang)
export function skinCue(ev, voice = VOICE) {
  if (!ok() || !VOICES[voice]) return;
  const V = VOICES[voice], b = prerender(voice);
  if (b && !(b instanceof AudioBuffer)) { if (ev === 'equip') b.then(() => skinCue(ev, voice)); return; } // belum siap: bunyi cabut menyusul
  if (ev === 'equip') { playLayer(voice, 1.18, V.gain * 0.32); tone({ f0: 420, f1: 1260, dur: 0.16, gain: 0.05, type: 'sine' }); }
  else if (ev === 'inspect') { playLayer(voice, 1.32, V.gain * 0.26); playLayer(voice, 1.5, V.gain * 0.16, 0, 0, 0.28); }
  else if (ev === 'reload') playLayer(voice, 1.45, V.gain * 0.22, 0.25);
  // skin berefek berbentuk (game/fxlib.js): magasin keluar / masuk / kokang
  else if (ev === 'out') playLayer(voice, 0.8, V.gain * 0.14, 0.12);
  else if (ev === 'in') playLayer(voice, 1.45, V.gain * 0.22, 0.25);
  else if (ev === 'bolt') playLayer(voice, 1.9, V.gain * 0.12, 0.1);
}
// bunyi finisher skin (game/fxlib.js) di jarak d meter: lebih pelan & tertunda menurut jarak. merak: kendang tiga pukulan
// makin rapat + kempul 147 Hz + gemerincing
export function finisher(name, n = 1, d = 0, p = 0) {
  if (!ok()) return;
  const g = 1 / (1 + d / 25), t = Math.min(0.6, d / 343);
  if (name === 'merak') {
    for (const [dt, f, k] of [[0, 150, 1], [0.2, 165, 0.85], [0.33, 185, 1.1]]) tone({ t: t + dt, f0: f, f1: f * 0.55, dur: 0.16, gain: 0.34 * g * k, type: 'sine', p });
    tone({ t: t + 0.46, f0: 147, f1: 144, dur: 1.1, gain: 0.3 * g, type: 'sine', p }); tone({ t: t + 0.46, f0: 294, f1: 292, dur: 0.7, gain: 0.1 * g, type: 'triangle', p });
    for (let i = 0; i < 5 + Math.min(4, n); i++) burst({ t: t + 0.46 + i * 0.07, dur: 0.05, freq: 6200 + (i % 3) * 900, q: 6, gain: 0.07 * g, type: 'bandpass', p });
  } else if (FINISH[name]) FINISH[name](t, g, p, Math.min(5, n));
}
// finisher tema M2 (t = tunda, g = penguat jarak, p = pan, n = beruntun 1..5)
const FINISH = {
  garuda(t, g, p, n) { // dua kepakan angin + pekik naik + gong agung
    for (const dt of [0.05, 0.4]) burst({ t: t + dt, dur: 0.22, freq: 520, q: 0.8, gain: 0.3 * g, type: 'lowpass', p });
    tone({ t: t + 0.2, f0: 2100, f1: 3000, dur: 0.28, gain: 0.07 * g, type: 'sawtooth', p });
    tone({ t: t + 0.55, f0: 110, f1: 108, dur: 1.3, gain: 0.34 * g, type: 'sine', p }); tone({ t: t + 0.55, f0: 222, f1: 220, dur: 0.9, gain: 0.12 * g, type: 'triangle', p });
    for (let i = 0; i < 2 + n; i++) tone({ t: t + 0.6 + i * 0.09, f0: 1568 * (1 + i * 0.12), f1: 1560 * (1 + i * 0.12), dur: 0.3, gain: 0.05 * g, type: 'sine', p });
  },
  magma(t, g, p, n) { // dentum letusan + gemuruh + gemeretak bara
    tone({ t, f0: 90, f1: 28, dur: 0.7, gain: 0.5 * g, type: 'sine', p }); burst({ t, dur: 0.9, freq: 220, q: 0.7, gain: 0.45 * g, type: 'lowpass', p });
    if (n >= 5) { tone({ t: t + 0.6, f0: 80, f1: 30, dur: 0.5, gain: 0.36 * g, type: 'sine', p }); burst({ t: t + 0.6, dur: 0.6, freq: 260, q: 0.7, gain: 0.3 * g, type: 'lowpass', p }); }
    for (let i = 0; i < 10 + 2 * n; i++) burst({ t: t + 0.15 + (i * 0.618 % 1) * 1.2, dur: 0.012, freq: 3400, q: 0.7, gain: 0.12 * g, type: 'highpass', p });
  },
  plasma(t, g, p, n) { // pindai naik + mengerut + lepas muatan
    tone({ t, f0: 180, f1: 1400, dur: 0.75, gain: 0.1 * g, type: 'sawtooth', p }); tone({ t, f0: 360, f1: 2800, dur: 0.75, gain: 0.05 * g, type: 'square', p });
    tone({ t: t + 0.95, f0: 2400, f1: 300, dur: 0.3, gain: 0.1 * g, type: 'sawtooth', p });
    tone({ t: t + 1.3, f0: 70, f1: 38, dur: 0.4, gain: 0.45 * g, type: 'sine', p }); burst({ t: t + 1.3, dur: 0.25, freq: 1400, q: 2, gain: 0.2 * g, type: 'bandpass', p });
    for (let i = 0; i < n; i++) tone({ t: t + 1.32 + i * 0.05, f0: 1760 + i * 220, f1: 1760 + i * 220, dur: 0.12, gain: 0.04 * g, type: 'square', p });
  },
  es(t, g, p, n) { // derak membeku + denting + pecah kaca
    for (let i = 0; i < 9; i++) burst({ t: t + i * 0.07, dur: 0.02, freq: 5200 + i * 300, q: 5, gain: 0.1 * g, type: 'bandpass', p });
    for (const [dt, f] of [[0.1, 2093], [0.35, 2637], [0.6, 3136]]) tone({ t: t + dt, f0: f, f1: f * 0.995, dur: 0.5, gain: 0.07 * g, type: 'sine', p });
    burst({ t: t + 1.1, dur: 0.35, freq: 7000, q: 0.7, gain: 0.3 * g, type: 'highpass', p });
    for (let i = 0; i < 6 + n; i++) tone({ t: t + 1.1 + i * 0.035, f0: 2400 + (i * 733 % 2600), f1: 2300 + (i * 733 % 2600), dur: 0.22, gain: 0.05 * g, type: 'sine', p });
  },
  neon(t, g, p, n) { // arpeggio synth naik + dengung
    const N = [440, 554, 659, 880, 1109, 1319];
    for (let i = 0; i < 4 + Math.min(2, n >> 1); i++) { tone({ t: t + i * 0.09, f0: N[i], f1: N[i], dur: 0.16, gain: 0.08 * g, type: 'square', p }); tone({ t: t + i * 0.09, f0: N[i] * 2.01, f1: N[i] * 2.01, dur: 0.12, gain: 0.04 * g, type: 'sawtooth', p }); }
    tone({ t: t + 0.5, f0: 110, f1: 55, dur: 0.7, gain: 0.3 * g, type: 'sawtooth', p }); tone({ t: t + 0.55, f0: 1760, f1: 3520, dur: 0.6, gain: 0.04 * g, type: 'square', p });
  },
  songket(t, g, p, n) { // bonang berantai naik + gong kecil
    const N = [784, 880, 1046, 1175, 1568];
    for (let i = 0; i < 3 + Math.min(2, n >> 1); i++) { tone({ t: t + i * 0.16, f0: N[i], f1: N[i] * 0.997, dur: 0.6, gain: 0.12 * g, type: 'sine', p }); tone({ t: t + i * 0.16, f0: N[i] * 2.76, f1: N[i] * 2.75, dur: 0.25, gain: 0.03 * g, type: 'sine', p }); }
    tone({ t: t + 0.85, f0: 196, f1: 194, dur: 1.1, gain: 0.26 * g, type: 'sine', p }); burst({ t: t + 0.85, dur: 0.3, freq: 6000, q: 4, gain: 0.05 * g, type: 'bandpass', p });
  },
  keris(t, g, p, n) { // desir asap + gong berat + dengung tuah
    burst({ t, dur: 1.0, freq: 900, q: 1.2, gain: 0.16 * g, type: 'bandpass', p });
    tone({ t: t + 0.1, f0: 220, f1: 330, dur: 0.9, gain: 0.06 * g, type: 'triangle', p });
    tone({ t: t + 1.0, f0: 98, f1: 97, dur: 1.4, gain: 0.36 * g, type: 'sine', p }); tone({ t: t + 1.0, f0: 196, f1: 194.5, dur: 1.0, gain: 0.14 * g, type: 'sine', p });
    if (n >= 3) tone({ t: t + 1.02, f0: 1180, f1: 1170, dur: 0.5, gain: 0.05 * g, type: 'sine', p });
  },
  petir(t, g, p, n) { // retak sambaran + guntur bergulung
    for (const dt of n >= 3 ? [0.4, 0.62, 0.78] : [0.4]) { burst({ t: t + dt, dur: 0.06, freq: 2600, q: 0.7, gain: 0.6 * g, type: 'highpass', p }); tone({ t: t + dt, f0: 2400, f1: 160, dur: 0.14, gain: 0.14 * g, type: 'sawtooth', p }); }
    burst({ t: t + 0.45, dur: 1.4, freq: 170, q: 0.8, gain: 0.55 * g, type: 'lowpass', p }); tone({ t: t + 0.45, f0: 70, f1: 34, dur: 1.0, gain: 0.3 * g, type: 'sine', p });
  },
  holo(t, g, p, n) { // kedip patah-patah + turun "TV mati" + ping
    [1240, 620, 1860, 930, 1480, 740].forEach((f, i) => tone({ t: t + i * 0.1, f0: f, f1: f * 0.94, dur: 0.035, gain: 0.09 * g, type: 'square', p }));
    tone({ t: t + 0.7, f0: 3200, f1: 60, dur: 0.22, gain: 0.14 * g, type: 'sawtooth', p }); burst({ t: t + 0.7, dur: 0.1, freq: 3000, q: 3, gain: 0.2 * g, type: 'bandpass', p });
    for (let i = 0; i < Math.min(3, n); i++) tone({ t: t + 0.95 + i * 0.07, f0: 2093 * (1 + i * 0.26), f1: 2093 * (1 + i * 0.26), dur: 0.3, gain: 0.05 * g, type: 'sine', p });
  },
  kayon(t, g, p, n) { // cempala diketuk tiga kali, kecrek, kayon ditancapkan (±1,3 dtk: dentum kayu) + gong suwukan
    for (const [dt, k] of [[0, 1], [0.18, 0.8], [0.32, 1.1]]) tone({ t: t + dt, f0: 520, f1: 360, dur: 0.06, gain: 0.3 * g * k, type: 'sine', p });
    for (let i = 0; i < 3 + Math.min(3, n); i++) burst({ t: t + 0.45 + i * 0.09, dur: 0.05, freq: 6000 + (i % 2) * 900, q: 0.8, gain: 0.09 * g, type: 'highpass', p });
    tone({ t: t + 1.3, f0: 180, f1: 70, dur: 0.18, gain: 0.4 * g, type: 'sine', p }); burst({ t: t + 1.3, dur: 0.08, freq: 1800, q: 2, gain: 0.25 * g, type: 'bandpass', p });
    tone({ t: t + 1.32, f0: 131, f1: 130, dur: 1.6, gain: 0.32 * g, type: 'sine', p }); tone({ t: t + 1.32, f0: 264, f1: 262, dur: 1.0, gain: 0.1 * g, type: 'triangle', p });
  },
  maung(t, g, p, n) { // dua desir sabetan + geram rendah + dentum
    for (const dt of n >= 3 ? [0.02, 0.14, 0.26] : [0.02, 0.14]) burst({ t: t + dt, dur: 0.12, freq: 3200, q: 1.2, gain: 0.3 * g, type: 'bandpass', p });
    tone({ t: t + 0.18, f0: 95, f1: 62, dur: 0.6, gain: 0.3 * g, type: 'sawtooth', p }); burst({ t: t + 0.18, dur: 0.5, freq: 520, q: 1.5, gain: 0.25 * g, type: 'bandpass', p });
    tone({ t: t + 0.2, f0: 70, f1: 38, dur: 0.4, gain: 0.35 * g, type: 'sine', p });
  },
  mutiara(t, g, p, n) { // gelembung "bloop" + desir ombak + lonceng air
    for (let i = 0; i < 3 + Math.min(2, n >> 1); i++) tone({ t: t + i * 0.14, f0: 320 + i * 60, f1: 900 + i * 120, dur: 0.09, gain: 0.14 * g, type: 'sine', p });
    burst({ t: t + 0.1, dur: 0.9, freq: 700, q: 0.8, gain: 0.2 * g, type: 'lowpass', p });
    for (const [dt, f] of [[0.7, 1318], [0.85, 1976], [1.0, 2637]]) tone({ t: t + dt, f0: f, f1: f * 0.998, dur: 0.7, gain: 0.08 * g, type: 'sine', p });
  },
  angklung(t, g, p, n) { // rumpun bambu: angklung dikocok tiga nada naik (getar 12 Hz) + ketuk bambu tiap nada + dengung rendah
    const N = [784, 1046, 1568];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 5; j++) tone({ t: t + i * 0.24 + j * 0.083, f0: N[i], f1: N[i] * 0.996, dur: 0.07, gain: 0.08 * g * (1 - j * 0.12), type: 'triangle', p });
      burst({ t: t + i * 0.24, dur: 0.04, freq: 1500, q: 2.5, gain: 0.2 * g, type: 'bandpass', p });
    }
    tone({ t: t + 0.72, f0: 392, f1: 390, dur: 0.9, gain: 0.1 * g, type: 'triangle', p });
    if (n >= 5) tone({ t: t + 0.75, f0: 196, f1: 195, dur: 0.9, gain: 0.12 * g, type: 'sine', p });
  },
  terumbu(t, g, p, n) { // pusaran samudra (suara gelembung; kunci = id tema): desir air berpusar + gelembung naik bertubi + dentum dalam + manta meluncur
    burst({ t, dur: 1.2, freq: 420, q: 0.9, gain: 0.22 * g, type: 'lowpass', p });
    for (let i = 0; i < 6 + Math.min(4, n); i++) tone({ t: t + 0.1 + i * 0.11, f0: 280 + (i * 97 % 260), f1: 900 + (i * 131 % 500), dur: 0.08, gain: 0.1 * g, type: 'sine', p });
    tone({ t: t + 0.05, f0: 85, f1: 45, dur: 0.5, gain: 0.35 * g, type: 'sine', p });
    tone({ t: t + 0.5, f0: 196, f1: 165, dur: 1.1, gain: 0.08 * g, type: 'triangle', p });
  },
  cendrawasih(t, g, p, n) { // tarian cendrawasih: empat pukulan tifa makin rapat + kicau naik + desir bulu
    for (const [dt, f, k] of [[0, 140, 1], [0.22, 150, 0.85], [0.38, 160, 0.9], [0.5, 175, 1.1]]) { tone({ t: t + dt, f0: f, f1: f * 0.62, dur: 0.2, gain: 0.32 * g * k, type: 'sine', p }); burst({ t: t + dt, dur: 0.04, freq: 900, q: 1.6, gain: 0.14 * g * k, type: 'bandpass', p }); }
    for (let i = 0; i < 3 + Math.min(2, n >> 1); i++) tone({ t: t + 0.62 + i * 0.1, f0: 2100 + i * 260, f1: 3200 + i * 300, dur: 0.07, gain: 0.05 * g, type: 'sine', p });
    burst({ t: t + 0.3, dur: 1.1, freq: 3800, q: 0.8, gain: 0.07 * g, type: 'highpass', p });
  },
  ijen(t, g, p, n) { // kawah biru: desis memanjang + dua dentum + derak kristal
    burst({ t, dur: 1.3, freq: 5200, q: 0.7, gain: 0.16 * g, type: 'highpass', p });
    tone({ t: t + 0.05, f0: 110, f1: 45, dur: 0.45, gain: 0.4 * g, type: 'sine', p }); tone({ t: t + 0.45, f0: 95, f1: 40, dur: 0.4, gain: 0.3 * g, type: 'sine', p });
    burst({ t: t + 0.05, dur: 0.5, freq: 300, q: 0.7, gain: 0.2 * g, type: 'lowpass', p });
    for (let i = 0; i < 8 + 2 * n; i++) burst({ t: t + 0.3 + (i * 0.618 % 1) * 1.0, dur: 0.01, freq: 3600, q: 3, gain: 0.1 * g, type: 'bandpass', p });
  },
  piring(t, g, p, n) { // piring pecah: enam denting makin rapat + pecahan (noise highpass + 8 denting acak)
    let dt = 0; for (let i = 0; i < 6; i++) { tone({ t: t + dt, f0: 1760 + i * 80, f1: 1760 + i * 80, dur: 0.12, gain: 0.08 * g, type: 'sine', p }); dt += 0.2 - i * 0.025; }
    burst({ t: t + 0.95, dur: 0.35, freq: 4200, q: 0.7, gain: 0.3 * g, type: 'highpass', p });
    for (let i = 0; i < 8 + n; i++) { const f = 2400 + (i * 0.618 % 1) * 3200; tone({ t: t + 0.96 + (i * 0.381 % 1) * 0.35, f0: f, f1: f * 0.98, dur: 0.06, gain: 0.05 * g, type: 'sine', p }); }
  },
  phinisi(t, g, p, n) { // layar terkembang: deburan panjang + derit kayu + lonceng kapal dua kali (beruntun ≥ 5: tiga kali) + dentum lambung
    burst({ t, dur: 1.4, freq: 520, q: 0.7, gain: 0.26 * g, type: 'lowpass', p });
    burst({ t: t + 0.5, dur: 0.9, freq: 900, q: 0.8, gain: 0.12 * g, type: 'lowpass', p });
    tone({ t: t + 0.15, f0: 210, f1: 150, dur: 0.45, gain: 0.07 * g, type: 'sawtooth', p });
    tone({ t: t + 0.32, f0: 180, f1: 240, dur: 0.35, gain: 0.05 * g, type: 'sawtooth', p });
    for (let i = 0; i < (n >= 5 ? 3 : 2); i++) { tone({ t: t + 0.7 + i * 0.32, f0: 880, f1: 878, dur: 0.9, gain: 0.1 * g, type: 'sine', p }); tone({ t: t + 0.7 + i * 0.32, f0: 2112, f1: 2108, dur: 0.4, gain: 0.04 * g, type: 'sine', p }); }
    tone({ t: t + 0.05, f0: 80, f1: 46, dur: 0.5, gain: 0.3 * g, type: 'sine', p });
  },
  jepara(t, g, p, n) { // gebyok mekar: lima ketukan pahat makin rapat + gesek serut (noise bandpass naik 1,2 → 3 kHz, 0,3 dtk) + ketuk rendah 180 Hz saat gerbang berdiri (beruntun ≥ 5: dua)
    let dt = 0; for (let i = 0; i < 5; i++) { tone({ t: t + dt, f0: 520 + i * 25, f1: 380 + i * 18, dur: 0.03, gain: 0.16 * g, type: 'sine', p }); burst({ t: t + dt, dur: 0.015, freq: 2400, q: 3, gain: 0.14 * g, type: 'bandpass', p }); dt += 0.13 - i * 0.02; }
    for (const [k, f] of [[0, 1200], [1, 2000], [2, 3000]]) burst({ t: t + 0.55 + k * 0.1, dur: 0.12, freq: f, q: 2, gain: 0.09 * g, type: 'bandpass', p });
    for (let i = 0; i < (n >= 5 ? 2 : 1); i++) tone({ t: t + 0.1 + i * 0.22, f0: 180, f1: 120, dur: 0.18, gain: 0.32 * g, type: 'sine', p });
  },
  perak(t, g, p, n) { // kembang renda: arpeggio naik empat denting kawat selang 90 ms + getar panjang 3520 Hz 0,6 dtk saat bunga mengerut
    [2093, 2637, 3136, 3520].forEach((f, i) => tone({ t: t + 0.3 + i * 0.09, f0: f, f1: f, dur: 0.16, gain: 0.08 * g, type: 'triangle', p }));
    tone({ t: t + 1.35, f0: 3520, f1: 3500, dur: 0.6, gain: 0.06 * g, type: 'triangle', p }); burst({ t: t + 1.35, dur: 0.05, freq: 7000, q: 0.7, gain: 0.08 * g, type: 'highpass', p });
    if (n >= 5) tone({ t: t + 1.38, f0: 2637, f1: 2630, dur: 0.5, gain: 0.04 * g, type: 'triangle', p });
  },
  layang(t, g, p, n) { // naik layangan: dengung naik 330 → 495 Hz 1,2 dtk + tiga kepak kain (noise lowpass 600 Hz 60 ms) + sentak benang (beruntun ≥ 5: dua dengung bertumpuk kuint)
    burst({ t, dur: 0.012, freq: 1800, q: 5, gain: 0.2 * g, type: 'bandpass', p });
    for (const k of n >= 5 ? [1, 1.5] : [1]) tone({ t: t + 0.05, f0: 330 * k, f1: 495 * k, dur: 1.2, gain: 0.07 * g, type: 'sawtooth', p });
    for (let i = 0; i < 3; i++) burst({ t: t + 0.3 + i * 0.22, dur: 0.06, freq: 600, q: 0.8, gain: 0.25 * g, type: 'lowpass', p });
  },
};

// ---------- Kill: denting bertingkat (1 → 5+), bertema suara skin ----------
// n = kill beruntun ke-n (nada naik tiap kill, kill ke-5+ jadi akor penuh); knock = melumpuhkan (versi pendek & redup)
const KSTEP = [0, 3, 5, 7, 10, 12];
const KFAM = { crystal: 'bell', chime: 'bell', pulse: 'synth', glitch: 'synth', plasma: 'synth', bonang: 'gamelan', gong: 'gamelan', garuda: 'gamelan', reog: 'gamelan', dragon: 'fire', thunder: 'storm', wayang: 'wood', auman: 'fire', angklung: 'wood', gelembung: 'water', ombak: 'water', tifa: 'fire', desis: 'storm', piring: 'bell', pahat: 'wood', perak: 'bell', sendaren: 'synth' };
export function killSting(n = 1, voice = null, knock = false, c = ctx, out = null, N = noise, t = null) {
  if (c === ctx && !ok()) return;
  const k = Math.max(1, Math.min(6, n | 0)), up = Math.pow(2, KSTEP[k - 1] / 12), t0 = t ?? c.currentTime;
  const o = c.createGain();
  o.gain.value = knock ? 0.5 : 0.9;
  o.connect(out || master);
  const fam = KFAM[voice] || 'std', notes = knock ? 1 : Math.min(k, 3) + (k >= 5 ? 1 : 0);
  const step = (i) => Math.pow(2, KSTEP[Math.max(0, k - notes + i)] / 12); // arpeggio berakhir di nada kill ke-k
  for (let i = 0; i < notes; i++) {
    const ti = t0 + i * (knock ? 0 : 0.075), last = i === notes - 1, d = last ? 0.55 + 0.08 * k : 0.18;
    if (fam === 'bell') vBell(c, o, ti, 1568 * step(i), [[1, 0.5, d], [2.71, 0.2, d * 0.5], [5.2, 0.08, d * 0.3]], 0.32);
    else if (fam === 'synth') { vOsc(c, o, ti, { type: 'square', f0: 880 * step(i), dur: d * 0.6, g: 0.1 }); vOsc(c, o, ti, { type: 'sawtooth', f0: 440 * step(i), dur: d * 0.5, g: 0.08, det: 9 }); }
    else if (fam === 'gamelan') vBell(c, o, ti, 659 * step(i), [[1, 0.5, d * 1.3], [2.0, 0.2, d * 0.7], [2.76, 0.1, d * 0.4]], 0.3, 3);
    else if (fam === 'fire') { vOsc(c, o, ti, { f0: 98 * step(i), f1: 60, dur: d, g: 0.4 }); vNoise(c, N, o, ti, { type: 'lowpass', f: 900, q: 0.8, dur: d * 0.7, g: 0.18 }); vBell(c, o, ti, 880 * step(i), [[1, 0.3, d * 0.6]], 0.22); }
    else if (fam === 'wood') { vOsc(c, o, ti, { f0: 523 * step(i), f1: 380 * step(i), dur: Math.min(0.12, d * 0.3), g: 0.42, glide: 0.06 }); vNoise(c, N, o, ti, { f: 1800 * step(i), q: 3, dur: 0.025, g: 0.3 }); if (last) vBell(c, o, ti + 0.02, 262 * step(i), [[1, 0.3, d], [2.0, 0.12, d * 0.6]], 0.2, 1.2); } // ketuk kayu (+ gong kecil di nada terakhir)
    else if (fam === 'water') { vOsc(c, o, ti, { f0: 330 * step(i), f1: 990 * step(i), dur: Math.min(0.14, d * 0.4), g: 0.32, glide: Math.min(0.1, d * 0.3), a: 0.005 }); vOsc(c, o, ti, { f0: 120, f1: 60, dur: 0.18, g: 0.25 }); vNoise(c, N, o, ti, { type: 'lowpass', f: 500, q: 0.7, dur: 0.12, g: 0.12 }); if (last) vBell(c, o, ti + 0.03, 1318 * step(i), [[1, 0.25, d], [2.0, 0.1, d * 0.5]], 0.18); } // sinus meluncur naik ("bloop") + dentum teredam (+ denting air di nada terakhir)
    else if (fam === 'storm') { vNoise(c, N, o, ti, { type: 'highpass', f: 3000, q: 0.7, dur: 0.05, g: 0.35 }); vBell(c, o, ti, 1175 * step(i), [[1, 0.4, d], [2.0, 0.15, d * 0.5]], 0.3); }
    else vOsc(c, o, ti, { type: 'triangle', f0: 880 * step(i), dur: d * 0.7, g: 0.3 });
  }
  if (k >= 3 && !knock) vNoise(c, N, o, t0 + 0.02, { type: 'highpass', f: 6000, q: 0.6, dur: 0.25 + 0.05 * k, g: 0.06 * k }); // kilau makin tebal
  if (k >= 5 && !knock) vOsc(c, o, t0, { f0: 55 * up, f1: 40, dur: 0.6, g: 0.35 }); // dentum "amuk"
  if (fam === 'gamelan' && voice === 'garuda' && k >= 3 && !knock) vCry(c, o, t0 + 0.1, 3000, 2200, 0.32, 0.1);
}
export function hit(head) { if (ok()) tone({ f0: head ? 1900 : 1250, f1: head ? 1700 : 1100, dur: 0.07, gain: 0.25, type: 'triangle' }); }
export function kill() { if (!ok()) return; tone({ f0: 880, f1: 880, dur: 0.12, gain: 0.3, type: 'triangle' }); tone({ t: 0.09, f0: 1320, f1: 1320, dur: 0.2, gain: 0.3, type: 'triangle' }); } // (lama; kill pemain kini killSting lewat game/killfx.js)
export function hurt() { if (ok()) { burst({ dur: 0.09, freq: 500, gain: 0.5 }); tone({ f0: 90, f1: 50, dur: 0.12, gain: 0.5 }); } }
// tinju: ayunan (desis pendek); kena = dentum tumpul
export function punch(hitOk, dist = 0, p = 0) {
  if (!ok()) return;
  const vol = 1 / (1 + dist / 6);
  burst({ dur: 0.09, freq: 900, gain: 0.16 * vol, type: 'bandpass', q: 0.8, p });
  if (hitOk) { burst({ t: 0.03, dur: 0.06, freq: 420, gain: 0.5 * vol, type: 'lowpass', p }); tone({ t: 0.03, f0: 150, f1: 60, dur: 0.11, gain: 0.55 * vol, p }); }
}
export function click(t = 0) { if (ok()) burst({ t, dur: 0.035, freq: 4200, type: 'bandpass', q: 3, gain: 0.35 }); }
export function reload(sec) { if (!ok()) return; click(0.05); click(sec * 0.45); click(sec * 0.85); }
// bunyi aksi dari lini waktu animasi orang pertama (game/weapons.js): magasin lepas/masuk, kokang, pompa, selongsong, …
export function cue(kind) {
  if (!ok()) return;
  switch (kind) {
    case 'out': burst({ dur: 0.05, freq: 1900, type: 'bandpass', q: 2, gain: 0.3 }); tone({ f0: 210, f1: 120, dur: 0.05, gain: 0.12 }); break; // magasin lepas
    case 'in': burst({ dur: 0.04, freq: 2700, type: 'bandpass', q: 2.5, gain: 0.42 }); tone({ f0: 160, f1: 85, dur: 0.07, gain: 0.3 }); break; // magasin masuk
    case 'bolt': case 'pump': burst({ dur: 0.035, freq: 3600, type: 'bandpass', q: 3, gain: 0.4 }); burst({ t: 0.06, dur: 0.04, freq: 2500, type: 'bandpass', q: 2.5, gain: 0.34 }); break; // kokang / pompa
    case 'shell': burst({ dur: 0.03, freq: 3000, type: 'bandpass', q: 3, gain: 0.26 }); tone({ f0: 300, f1: 180, dur: 0.04, gain: 0.08 }); break;
    case 'open': case 'close': burst({ dur: 0.04, freq: kind === 'open' ? 2300 : 3100, type: 'bandpass', q: 2.5, gain: 0.36 }); tone({ f0: 190, f1: 110, dur: 0.06, gain: 0.18 }); break;
    case 'eject': for (let i = 0; i < 3; i++) burst({ t: 0.18 + i * 0.05, dur: 0.03, freq: 5200 - i * 400, type: 'bandpass', q: 4, gain: 0.12 }); break; // selongsong jatuh
    case 'tab': burst({ dur: 0.02, freq: 3800, type: 'bandpass', q: 3, gain: 0.3 }); burst({ t: 0.015, dur: 0.22, freq: 5200, type: 'highpass', q: 0.5, gain: 0.16 }); break; // kaleng dibuka
    case 'pin': burst({ dur: 0.03, freq: 4400, type: 'bandpass', q: 4, gain: 0.25 }); break;
    case 'cloth': burst({ dur: 0.32, freq: 2600, type: 'bandpass', q: 0.8, gain: 0.07 }); burst({ t: 0.12, dur: 0.22, freq: 3400, type: 'bandpass', q: 0.9, gain: 0.05 }); break; // kasa digulung (gesek kain)
    case 'tape': burst({ dur: 0.09, freq: 4200, type: 'highpass', q: 0.6, gain: 0.12 }); burst({ t: 0.05, dur: 0.05, freq: 1800, type: 'bandpass', q: 2, gain: 0.1 }); break; // plester disobek & ditempel
    default: click();
  }
}
export function pickup() { if (ok()) { tone({ f0: 660, f1: 990, dur: 0.09, gain: 0.18, type: 'triangle' }); } }
export function beep(hi = false) { if (ok()) tone({ f0: hi ? 1050 : 700, f1: hi ? 1050 : 700, dur: 0.16, gain: 0.22, type: 'square' }); }
export function heal() { if (ok()) { tone({ f0: 520, f1: 780, dur: 0.25, gain: 0.15, type: 'sine' }); tone({ t: 0.12, f0: 780, f1: 1040, dur: 0.25, gain: 0.12 }); } }
// payung terbuka: kain mengembang (sapuan derau 900 → 200 Hz) + dentum rendah sentakan
export function chuteOpen() {
  if (!ok()) return;
  const t0 = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(900, t0); f.frequency.exponentialRampToValueAtTime(200, t0 + 0.45);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
  src.connect(f).connect(g).connect(master);
  src.start(t0, Math.random(), 0.5);
  tone({ t: 0.05, f0: 70, f1: 40, dur: 0.3, gain: 0.45 });
}
// mendarat: k 0 serap, 1 lari kecil, 2 berguling
export function land(k = 0) { if (!ok()) return; burst({ dur: 0.06, freq: 700, gain: 0.2 + 0.25 * k, type: 'lowpass' }); tone({ f0: 90, f1: 45, dur: 0.18, gain: 0.3 + 0.1 * k }); }
export function step(vol = 0.08) { if (ok()) burst({ dur: 0.05, freq: 700, gain: vol, type: 'lowpass' }); }
// langkah orang lain: pan kiri/kanan sesuai arah, teredam (low-pass rendah) bila terhalang dinding, lebih lembut di rumput
export function footstep(vol = 0.08, p = 0, muffled = false, soft = false) {
  if (!ok()) return;
  burst({ dur: soft ? 0.07 : 0.05, freq: muffled ? 317 : soft ? 523 : 741, gain: vol, type: 'lowpass', p });
  if (!soft) tone({ f0: 120, f1: 70, dur: 0.045, gain: vol * (muffled ? 0.6 : 0.4), p });
}

// Suara latar berkelanjutan: mesin pesawat & angin terjun. level 0..1
function loop(store, build) { if (!ok()) return null; if (!store.node) store.node = build(); return store.node; }
const eng = {}, wnd = {};
export function engineLevel(v) {
  const n = loop(eng, () => {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = 'sawtooth'; o1.frequency.value = 55;
    o2.type = 'sawtooth'; o2.frequency.value = 56.5;
    f.type = 'lowpass'; f.frequency.value = 260;
    g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g).connect(master);
    o1.start(); o2.start();
    return g;
  });
  if (n) n.gain.setTargetAtTime(v * 0.16, ctx.currentTime, 0.3);
}
function windNode() { // desis (bandpass, nada bisa digeser) + gemuruh rendah (lowpass 140 Hz) dari satu sumber derau
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), rg = ctx.createGain();
  src.buffer = noise; src.loop = true;
  f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.5;
  lp.type = 'lowpass'; lp.frequency.value = 140;
  g.gain.value = 0; rg.gain.value = 0;
  src.connect(f).connect(g).connect(master);
  src.connect(lp).connect(rg).connect(master);
  src.start();
  wnd.f = f; wnd.rg = rg;
  return g;
}
export function windLevel(v) {
  const n = loop(wnd, windNode);
  if (!n) return;
  const t = ctx.currentTime;
  n.gain.setTargetAtTime(v * 0.35, t, 0.25);
  wnd.f.frequency.setTargetAtTime(900, t, 0.2); wnd.f.Q.setTargetAtTime(0.5, t, 0.2);
  wnd.rg.gain.setTargetAtTime(0, t, 0.25);
}
// angin terjun: speedK 0..1,2 (laju/60 m/dtk) → keras & gemuruh; tone 0..1 (meluncur/menukik) → desis lebih tinggi & tajam
export function airWind(speedK, tone = 0) {
  const n = loop(wnd, windNode);
  if (!n) return;
  const t = ctx.currentTime;
  n.gain.setTargetAtTime(0.06 + 0.34 * speedK * speedK, t, 0.25);
  wnd.f.frequency.setTargetAtTime(420 + 1500 * tone, t, 0.3); wnd.f.Q.setTargetAtTime(0.5 + 0.5 * tone, t, 0.3);
  wnd.rg.gain.setTargetAtTime(0.2 * speedK, t, 0.3);
}
// hujan (zona banjir, game/rainfx.js): satu sumber derau berulang dibuat sekali — desis tetes (highpass 2,4 kHz + puncak
// 5 kHz) + gemuruh lembut (lowpass 380 Hz). v 0..1; muffled = di dalam gedung / bawah air → desis diredam (atap)
const rn = {};
function rainNode() {
  const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), lg = ctx.createGain();
  src.buffer = noise; src.loop = true; src.playbackRate.value = 0.93;
  hp.type = 'highpass'; hp.frequency.value = 2400; hp.Q.value = 0.4;
  pk.type = 'peaking'; pk.frequency.value = 5200; pk.Q.value = 0.8; pk.gain.value = 4;
  lp.type = 'lowpass'; lp.frequency.value = 380;
  g.gain.value = 0; lg.gain.value = 0;
  src.connect(hp).connect(pk).connect(g).connect(master);
  src.connect(lp).connect(lg).connect(master);
  src.start();
  rn.hp = hp; rn.lg = lg;
  return g;
}
export function rainLevel(v, muffled = false) {
  if (!(v > 0) && !rn.node) return; // belum pernah hujan: tidak membuat simpul
  const n = loop(rn, rainNode);
  if (!n) return;
  const t = ctx.currentTime;
  n.gain.setTargetAtTime(v * (muffled ? 0.07 : 0.2), t, 0.4);
  rn.hp.frequency.setTargetAtTime(muffled ? 900 : 2400, t, 0.4);
  rn.lg.gain.setTargetAtTime(v * (muffled ? 0.3 : 0.16), t, 0.4);
}

// ---------- Kendaraan ----------
// Mesin: 3 suara (slot 0..2) yang dipakai ulang. p = { kind: 'car'|'truck'|'bike'|'bus', rpm 0..1, load 0..1, dist (m, <0 = milik pemain), pan } atau null = mati.
const ENG = { car: [34, 92, 380], truck: [27, 70, 300], bike: [58, 165, 900], bus: [22, 52, 240], super: [62, 270, 1600], cruiser: [21, 58, 230] }; // [Hz idle, Hz tambahan pada rpm penuh, frekuensi saring]
const voices = [];
export function engine(slot, p) {
  if (!ok()) return;
  let v = voices[slot];
  if (!v) {
    if (!p) return;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), pn = pan(0);
    o1.type = 'sawtooth'; o2.type = 'square';
    f.type = 'lowpass'; f.Q.value = 2.2;
    g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g).connect(pn).connect(master);
    o1.start(); o2.start();
    v = voices[slot] = { o1, o2, f, g, pn };
  }
  const t = ctx.currentTime;
  if (!p) { v.g.gain.setTargetAtTime(0, t, 0.15); return; }
  const E = ENG[p.kind] || ENG.car, fr = E[0] + E[1] * p.rpm;
  const vol = (p.dist < 0 ? 0.11 : 0.12 / (1 + p.dist / 18)) * (0.55 + 0.45 * p.load) * ({ bus: 1.3, super: 1.15, cruiser: 1.35 }[p.kind] || 1);
  v.o1.frequency.setTargetAtTime(fr, t, 0.05);
  v.o2.frequency.setTargetAtTime(fr * (p.kind === 'bike' ? 1.5 : p.kind === 'super' ? 2 : 0.5), t, 0.05);
  v.f.frequency.setTargetAtTime(E[2] * (0.7 + 0.9 * p.rpm + 0.6 * p.load), t, 0.08);
  v.g.gain.setTargetAtTime(vol, t, 0.08);
  if (v.pn.pan) v.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, p.pan * 0.8)), t, 0.05);
}
const skd = {};
export function skid(level) {
  const n = loop(skd, () => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(master);
    src.start();
    return g;
  });
  if (n) n.gain.setTargetAtTime(Math.min(1, level) * 0.22, ctx.currentTime, 0.06);
}
export function horn(kind, dist = 0, p = 0) {
  if (!ok()) return;
  const vol = 0.3 / (1 + dist / 30);
  const f = kind === 'bike' ? [880, 0] : kind === 'bus' ? [311, 370] : kind === 'truck' ? [392, 466] : [440, 554];
  for (const fr of f) if (fr) tone({ f0: fr, f1: fr, dur: kind === 'bus' ? 0.6 : 0.38, gain: vol, type: 'square', p });
}
export function crash(k = 0.5, dist = 0, p = 0) {
  if (!ok()) return;
  const vol = (0.35 + 0.65 * k) / (1 + dist / 25);
  burst({ dur: 0.18 + k * 0.25, freq: 900 + k * 1200, gain: vol, p, q: 0.6 });
  tone({ f0: 120, f1: 45, dur: 0.22 + k * 0.2, gain: vol * 0.9, p });
  if (k > 0.5) burst({ t: 0.05, dur: 0.4, freq: 3800, type: 'highpass', q: 0.5, gain: vol * 0.35, p }); // kaca/logam
}
export function boom(dist = 0, p = 0) {
  if (!ok()) return;
  const vol = Math.max(0.08, 1.4 / (1 + dist / 45));
  burst({ dur: 1.4, freq: 700, gain: vol, p: p * 0.7, q: 0.5 });
  tone({ f0: 90, f1: 28, dur: 1.1, gain: vol, p: p * 0.7 });
  burst({ t: 0.08, dur: 1.8, freq: 260, gain: vol * 0.6, p: p * 0.5 });
}
// pintu rumah: buka = derit engsel + klik gerendel, tutup = dentum kayu + desis udara. vol 0..1 (pemanggil menghitung dari
// jarak, 0 di atas 35 m), p = pan, muffled = di balik dinding (frekuensi tinggi hilang)
export function houseDoor(open, vol = 1, p = 0, muffled = false) {
  if (!ok() || vol <= 0.01) return;
  const m = muffled ? 0.55 : 1;
  if (open) {
    burst({ dur: 0.03, freq: muffled ? 1400 : 3200, type: 'bandpass', q: 4, gain: 0.22 * vol * m, p }); // gerendel
    tone({ t: 0.03, f0: 420, f1: 260, dur: 0.18, gain: 0.05 * vol * m, type: 'sawtooth', p }); // derit
    tone({ t: 0.05, f0: 610, f1: 380, dur: 0.14, gain: 0.025 * vol * m, type: 'triangle', p });
  } else {
    tone({ f0: 140, f1: 70, dur: 0.16, gain: 0.32 * vol, p }); // dentum
    burst({ dur: 0.09, freq: muffled ? 300 : 650, type: 'lowpass', gain: 0.3 * vol, p });
    burst({ t: 0.02, dur: 0.03, freq: muffled ? 1200 : 2600, type: 'bandpass', q: 3, gain: 0.12 * vol * m, p }); // gerendel masuk
  }
}
export function door() { if (ok()) { burst({ dur: 0.06, freq: 900, gain: 0.25 }); tone({ f0: 160, f1: 90, dur: 0.08, gain: 0.25 }); } }

// ---------- Klip suara (mis. klakson MP3 kendaraan) ----------
// Didekode sekali lalu disimpan. clip(slot, url, dist, pan): putar dari awal (yang sedang bunyi di slot itu dihentikan).
const clips = new Map(), playing = new Map();
function loadClip(url) {
  let e = clips.get(url);
  if (!e) {
    e = { buf: null, p: null };
    e.p = fetch(url).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).then((b) => { e.buf = b; return b; }).catch(() => null);
    clips.set(url, e);
  }
  return e;
}
export function clip(slot, url, dist = 0, p = 0) {
  if (!ok() || !url) return false;
  const e = loadClip(url), t0 = performance.now();
  const go = (buf) => {
    if (!buf || performance.now() - t0 > 900) return;
    const old = playing.get(slot);
    if (old) { try { old.stop(); } catch (er) { /* sudah selesai */ } }
    const src = ctx.createBufferSource(), g = ctx.createGain(), pn = pan(p);
    src.buffer = buf;
    g.gain.value = Math.min(1.1, 1.2 / (1 + dist / 28));
    src.connect(g).connect(pn).connect(master);
    src.start();
    src.onended = () => { if (playing.get(slot) === src) playing.delete(slot); };
    playing.set(slot, src);
  };
  if (e.buf) go(e.buf); else e.p.then(go);
  return true;
}
export function splash(k = 0.5) { if (ok()) { burst({ dur: 0.25 + k * 0.4, freq: 900 + k * 900, gain: 0.25 + k * 0.4, q: 0.4 }); burst({ t: 0.04, dur: 0.3, freq: 2600, type: 'bandpass', q: 1.2, gain: 0.12 * k }); } }
