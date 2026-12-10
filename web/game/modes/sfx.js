// Suara mode arena, disintesis langsung dari bahan audio.js (synth: tone & burst), tanpa berkas.
// cue(nama, jarak m = 0, pan −1..1 = 0). Jarak > 70 m tidak terdengar. Parameter = tebakan awal; tiap mode menyetel
// entrinya sendiri. Ledakan memakai audio.boom.
import * as audio from '../audio.js';

const FAR = 70;
// tiap entri: (tone, burst, k = kekerasan 0..1 menurut jarak, p = pan)
const CUES = {
  hitung: (T, B, k, p) => { T({ f0: 880, f1: 880, dur: 0.09, gain: 0.22 * k, type: 'triangle', p }); },
  mulai: (T, B, k, p) => { T({ f0: 660, f1: 660, dur: 0.12, gain: 0.24 * k, type: 'triangle', p }); T({ t: 0.1, f0: 990, f1: 990, dur: 0.16, gain: 0.24 * k, type: 'triangle', p }); T({ t: 0.22, f0: 1320, f1: 1320, dur: 0.3, gain: 0.2 * k, type: 'triangle', p }); },
  menang: (T, B, k, p) => { [523, 659, 784, 1047].forEach((f, i) => T({ t: i * 0.11, f0: f, f1: f, dur: 0.22 + (i === 3 ? 0.35 : 0), gain: 0.22 * k, type: 'triangle', p })); },
  kalah: (T, B, k, p) => { [440, 349, 262].forEach((f, i) => T({ t: i * 0.17, f0: f, f1: f * 0.97, dur: 0.26 + (i === 2 ? 0.3 : 0), gain: 0.22 * k, type: 'sine', p })); },
  muncul: (T, B, k, p) => { B({ dur: 0.28, freq: 900, q: 0.8, gain: 0.12 * k, type: 'bandpass', p }); T({ t: 0.04, f0: 520, f1: 840, dur: 0.22, gain: 0.16 * k, type: 'sine', p }); },
  beli: (T, B, k, p) => { T({ f0: 1320, f1: 1320, dur: 0.06, gain: 0.18 * k, type: 'triangle', p }); T({ t: 0.06, f0: 1760, f1: 1760, dur: 0.12, gain: 0.18 * k, type: 'triangle', p }); },
  tolak: (T, B, k, p) => { T({ f0: 190, f1: 170, dur: 0.16, gain: 0.2 * k, type: 'square', p }); },
  pasang: (T, B, k, p) => { B({ dur: 0.04, freq: 3200, q: 3, gain: 0.25 * k, type: 'bandpass', p }); T({ f0: 300, f1: 260, dur: 0.08, gain: 0.18 * k, type: 'sine', p }); },
  terpasang: (T, B, k, p) => { T({ f0: 1250, f1: 1250, dur: 0.08, gain: 0.22 * k, type: 'square', p }); T({ t: 0.14, f0: 1250, f1: 1250, dur: 0.08, gain: 0.22 * k, type: 'square', p }); },
  bip: (T, B, k, p) => { T({ f0: 1450, f1: 1450, dur: 0.06, gain: 0.2 * k, type: 'square', p }); },
  jinak: (T, B, k, p) => { B({ dur: 0.05, freq: 2600, q: 2, gain: 0.25 * k, type: 'bandpass', p }); T({ t: 0.03, f0: 1200, f1: 380, dur: 0.35, gain: 0.2 * k, type: 'sine', p }); },
  kentongan: (T, B, k, p) => { B({ dur: 0.07, freq: 720, q: 5, gain: 0.5 * k, type: 'bandpass', p }); T({ f0: 540, f1: 470, dur: 0.22, gain: 0.32 * k, type: 'triangle', p }); },
  geram: (T, B, k, p) => { T({ f0: 92, f1: 68, dur: 0.55, gain: 0.26 * k, type: 'sawtooth', p }); B({ dur: 0.5, freq: 420, q: 0.6, gain: 0.12 * k, type: 'lowpass', p }); },
  cakar: (T, B, k, p) => { B({ dur: 0.09, freq: 2600, q: 1.4, gain: 0.3 * k, type: 'bandpass', p }); B({ t: 0.07, dur: 0.08, freq: 3100, q: 1.4, gain: 0.22 * k, type: 'bandpass', p }); },
  dobrak: (T, B, k, p) => { T({ f0: 78, f1: 40, dur: 0.22, gain: 0.6 * k, type: 'sine', p }); B({ dur: 0.12, freq: 600, q: 0.7, gain: 0.45 * k, type: 'lowpass', p }); },
  // Ronda milestone 2: palu (ketuk paku saat memalang, tiap 0,5 dtk) dan patah (bilah palang lepas/hancur)
  palu: (T, B, k, p) => { B({ dur: 0.035, freq: 2400, q: 2.5, gain: 0.32 * k, type: 'bandpass', p }); T({ f0: 420, f1: 300, dur: 0.07, gain: 0.22 * k, type: 'triangle', p }); },
  patah: (T, B, k, p) => { B({ dur: 0.06, freq: 3000, q: 1.1, gain: 0.45 * k, type: 'bandpass', p }); B({ t: 0.04, dur: 0.16, freq: 900, q: 0.8, gain: 0.35 * k, type: 'bandpass', p }); T({ t: 0.02, f0: 180, f1: 70, dur: 0.2, gain: 0.3 * k, type: 'sine', p }); },
  jebol: (T, B, k, p) => { T({ f0: 70, f1: 32, dur: 0.4, gain: 0.7 * k, type: 'sine', p }); B({ dur: 0.3, freq: 1400, q: 0.6, gain: 0.55 * k, type: 'lowpass', p }); B({ t: 0.05, dur: 0.18, freq: 3800, q: 1.2, gain: 0.3 * k, type: 'bandpass', p }); },
  // Ronda milestone 2b (dorong perabot): seret (gesek kayu di lantai, tiap 0,35 dtk selama bergerak), tok (benturan tumpul:
  // terhalang / ganjal terkunci), roboh (perabot terdorong Terjangkit: luncur lalu dentum)
  seret: (T, B, k, p) => { B({ dur: 0.3, freq: 520, q: 1.6, gain: 0.16 * k, type: 'bandpass', p }); B({ t: 0.04, dur: 0.22, freq: 1500, q: 2.2, gain: 0.06 * k, type: 'bandpass', p }); },
  tok: (T, B, k, p) => { T({ f0: 150, f1: 95, dur: 0.1, gain: 0.32 * k, type: 'triangle', p }); B({ dur: 0.05, freq: 900, q: 1, gain: 0.2 * k, type: 'lowpass', p }); },
  roboh: (T, B, k, p) => { B({ dur: 0.32, freq: 700, q: 1.2, gain: 0.3 * k, type: 'bandpass', p }); T({ t: 0.28, f0: 90, f1: 42, dur: 0.3, gain: 0.55 * k, type: 'sine', p }); B({ t: 0.28, dur: 0.16, freq: 500, q: 0.7, gain: 0.4 * k, type: 'lowpass', p }); },
};
export function cue(name, dist = 0, pan = 0) {
  if (name === 'ledak') { audio.boom(dist, pan); return; }
  const fn = CUES[name], s = audio.synth();
  if (!fn || !s) return;
  const k = dist > 0 ? Math.max(0, 1 - dist / FAR) : 1;
  if (k <= 0.02) return;
  fn(s.tone, s.burst, k * k, Math.max(-1, Math.min(1, pan || 0)));
}
export const CUE_NAMES = Object.keys(CUES);
