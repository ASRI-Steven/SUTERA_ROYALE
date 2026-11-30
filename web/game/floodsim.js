// Simulasi muka air zona banjir (rancangan zona-banjir §2.3–§2.4). Modul murni (tanpa three, tanpa DOM).
//
// τ ("detik hujan efektif") naik K·dt sejak pesawat berangkat; muka air rencana Lplan(τ) = interpolasi tabel di bawah,
// dibatasi batas atas intensitas. Muka air nyata L = max(L sebelumnya, min(Lplan(τ), Lbatas)): tidak pernah turun.
// Lbatas = persentil-30 peil di lingkaran zona berikut − 0,15 (dihitung ulang tiap 'announce'/'next'; saat 'final' tetap),
// jadi ≥ 70 % lingkaran berikut selalu kering. accept(x, y, r, fase) dipasang ke zone.accept supaya lingkaran berikut
// dipilih di tanah yang masih kering pada muka air rencana di akhir fase itu.
//
//   const sim = createFloodSim({ peil, inArea, intensity: 'hujan' });   // atau 1 | 2 | 3
//   zone.accept = sim.accept; zone.reset();                              // (flood.js, saat startMatch)
//   sim.update(dt); if (ev === 'announce' || ev === 'next') sim.onZone(zone.next);
//   sim.depth(x, y) · sim.depthSoon(x, y, dtk)

// τ (dtk) → L rencana (m)
export const PLAN = [[0, 0], [90, 0.3], [300, 1.0], [520, 1.6], [770, 2.3], [925, 2.8], [1040, 3.1], [1150, 3.4]];
export const INTENSITY = {
  gerimis: { n: 1, K: 0.6, cap: 2.4 },
  hujan: { n: 2, K: 1.0, cap: 3.4 },
  badai: { n: 3, K: 1.5, cap: 4.0 },
};
export const NAMES = ['cerah', 'gerimis', 'hujan', 'badai'];
// perkiraan waktu (dtk sejak berangkat) akhir tiap fase zona.js (median 1.500 rangkaian, rancangan §1; fase 4–7 diinterpolasi
// ke akhir laga ±1.270 dtk). Dipakai aturan terima: muka air rencana saat lingkaran itu tercapai.
export const PHASE_END = [520, 770, 925, 1040, 1150, 1210, 1250, 1270];
const DRY = 0.15, KEEP = 0.7, NB = 400, NA = 96, SWIM_D = 1.2, DEEP_Q = 0.065, CORE = 0.55, CORE_FIT = 0.7, ACCEPT_KEEP = 0.6;
// laju naik nyata maksimum (m/dtk): mengejar rencana setelah Lbatas naik lagi tanpa lompatan (rencana sendiri ≤ 0,5 cm/dtk)
export const RISE_MAX = 0.006;

const LAST = PLAN[PLAN.length - 1], PREV = PLAN[PLAN.length - 2], SLOPE = (LAST[1] - PREV[1]) / (LAST[0] - PREV[0]);
// L rencana tanpa batas atas; setelah tabel habis kemiringan terakhir diteruskan (dibatasi cap oleh pemanggil)
export function planRaw(tau) {
  if (tau <= 0) return 0;
  for (let i = 1; i < PLAN.length; i++) {
    const [t1, l1] = PLAN[i];
    if (tau <= t1) { const [t0, l0] = PLAN[i - 1]; return l0 + (l1 - l0) * (tau - t0) / (t1 - t0); }
  }
  return LAST[1] + (tau - LAST[0]) * SLOPE;
}

// titik spiral (bunga matahari) merata di dalam lingkaran, deterministik (tidak memakai Math.random)
const GOLD = Math.PI * (3 - Math.sqrt(5));
function spiral(x, y, r, n, inArea, f) {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const rr = r * Math.sqrt((i + 0.5) / n), a = i * GOLD, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (!inArea || inArea(px, py)) { f(px, py); m++; }
  }
  if (!m) f(x, y);
}

export function createFloodSim({ peil, inArea, intensity }) {
  const def = typeof intensity === 'number' ? INTENSITY[NAMES[intensity]] : INTENSITY[intensity];
  if (!def) throw new Error('floodsim: intensitas tidak dikenal: ' + intensity);
  const plan = (tau) => Math.min(def.cap, planRaw(tau));
  const sim = {
    intensity: def.n, name: NAMES[def.n], K: def.K, cap: def.cap,
    t: 0, tau: 0, L: 0, Lbatas: Infinity,
    get Lplan() { return plan(this.tau); },
    update(dt) {
      this.t += dt;
      this.tau += def.K * dt;
      const target = Math.min(plan(this.tau), this.Lbatas);
      if (target > this.L) this.L = Math.min(target, this.L + RISE_MAX * dt);
      return this.L;
    },
    // lingkaran berikut diumumkan ('announce'/'next'): next = { x, y, r }. null ('final') = Lbatas dipertahankan
    onZone(next) {
      if (!next) return this.Lbatas;
      const e = [];
      spiral(next.x, next.y, next.r, NB, inArea, (x, y) => e.push(peil.at(x, y)));
      e.sort((a, b) => a - b);
      // ≥ 70 % titik kering (E ≥ L + 0,15) dan ≤ 8 % titik sedalam renang (E ≤ L − 1,2)
      this.Lbatas = Math.min(e[Math.floor(e.length * 0.3)] - DRY, e[Math.floor(e.length * DEEP_Q)] + SWIM_D);
      return this.Lbatas;
    },
    depth(x, y) { return Math.max(0, this.L - peil.at(x, y)); },
    // kedalaman dtk detik lagi menurut rencana (dibatasi cap dan Lbatas sekarang)
    depthSoon(x, y, dtk) { const L = Math.max(this.L, Math.min(plan(this.tau + def.K * dtk), this.Lbatas)); return Math.max(0, L - peil.at(x, y)); },
    // muka air rencana saat fase itu berakhir
    planAtPhaseEnd(phase) { return plan(def.K * PHASE_END[Math.min(phase, PHASE_END.length - 1)]); },
    accept: null,
  };
  // nilai lingkaran pada muka air L: min(bagian kering / 0,7, bagian tidak sedalam renang / 0,92); ≥ 1 = memenuhi
  const fit = (x, y, r, L, keep = KEEP) => {
    let dry = 0, shallow = 0, n = 0;
    spiral(x, y, r, NA, inArea, (px, py) => { n++; const e = peil.at(px, py); if (e >= L + DRY) dry++; if (e > L - SWIM_D) shallow++; });
    return Math.min(dry / n / keep, shallow / n / (1 - DEEP_Q));
  };
  // diterima: memenuhi pada muka air rencana saat fase itu berakhir (tidak kurang dari L sekarang)
  // + inti lingkaran (jari-jari × 0,55, tempat lingkaran fase berikutnya hampir pasti jatuh) masih cukup kering pada
  // muka air rencana akhir fase berikutnya, supaya pemilihan berikutnya tidak terjebak di dataran rendah
  // Ambang terima 60 % (cadangan rancangan §10 terhadap penyeragaman lokasi akhir); jaminan 70 % kering tetap dari Lbatas.
  sim.accept = (x, y, r, phase) => fit(x, y, r, Math.max(sim.L, sim.planAtPhaseEnd(phase)), ACCEPT_KEEP) >= 1 &&
    (r < 1 || fit(x, y, r * CORE, Math.max(sim.L, sim.planAtPhaseEnd(phase + 1)), ACCEPT_KEEP) >= CORE_FIT);
  // cadangan (tak ada yang diterima): utamakan yang masih memenuhi pada L sekarang (L tidak pernah turun), lalu yang terbaik
  sim.accept.score = (x, y, r, phase) => {
    const now = fit(x, y, r, sim.L);
    return now >= 1 ? 1 + fit(x, y, r, Math.max(sim.L, sim.planAtPhaseEnd(phase))) : now;
  };
  return sim;
}
