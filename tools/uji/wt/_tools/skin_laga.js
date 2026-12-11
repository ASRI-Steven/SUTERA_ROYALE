// Uji laga per skin senjata (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat Skin v2 M3b (27 Nov 2026).
// Butuh vwaktu.js (__V), fpskin.js (__H), gerbang.js (__GT), skin_ukur.js (__U).
//   cdp run skin_laga.js <id> [bagian...]   bagian: prog · tembak · kill · fin · semua (bawaan)
// → { prog: { sebelum, sesudah, delta, by }, tembak: biaya 240 frame tembak otomatis Penuh vs Mati (ms, KASAR),
//     kill: { n1|n3|n5: { vm, dunia, vmHidupMaks, duniaHidupMaks } } (kartu diemisi kill ke-n, korban 6 m di depan → LOD 0),
//     fin: biaya puncak finisher n5 dari 5 m (frame 5–65 setelah kill) Penuh vs Mati, peak: sfx.stats() peak }
const G = window.__G, V = window.__V, H = window.__H, U = window.__U, GT = window.__GT;
const [id, ...parts] = ARGS;
const want = (k) => !parts.filter((a) => !a.includes('=')).length || parts.includes('semua') || parts.includes(k);
const rnow = () => Performance.prototype.now.call(performance);
const go = async (n) => { for (let i = 0; i < n; i++) { await V.step(1); H.hold(); } };
const out = { id };
if (G.phase !== 'play') await H.prep({ x: 120, y: -260, yaw: 0, pitch: 0.04 });
const st = G.player.st;
if (want('prog')) {
  const p0 = U.programs();
  await H.theme(id); await H.gun('ar'); await go(20);
  for (let i = 0; i < 6; i++) { st.firing = true; st.trigger = true; await go(1); st.firing = false; await go(5); }
  const p1 = U.programs();
  out.prog = { sebelum: p0.total, sesudah: p1.total, delta: p1.total - p0.total };
} else { await H.theme(id); await H.gun('ar'); }
if (want('tembak')) {
  await H.gun('ar'); G.me.weapons[0].mag = 9999; G.sfx.vmLayer.clear(); G.sfx.world.clear();
  out.tembak = await U.cost(() => { st.firing = true; st.trigger = true; H.hold(); G.me.weapons[0].mag = 9999; G.sfx.stats(); }, +(ARGS.find((a) => a.startsWith("n=")) || "n=240").slice(2), +(ARGS.find((a) => a.startsWith("b=")) || "b=8").slice(2)); // stats(): puncak tercatat tiap frame
  st.firing = false; await go(30);
  out.tembak.kasar = true;
}
async function streak(n, dist) { // n − 1 kill di belakang kamera (jeda 2,2 dtk), lalu kill ke-n di `dist` m depan kamera
  await V.step(262, 50); H.hold(); await H.gun('ar'); G.sfx.vmLayer.clear(); G.sfx.world.clear();
  const w = G.player.weapon();
  for (let i = 0; i < n - 1; i++) { const f = GT._foe(); GT._place(f, -30); G.kill(f, G.me, w, 'body'); }
  if (n > 1) { await go(132); G.sfx.vmLayer.clear(); G.sfx.world.clear(); }
  const s0 = G.sfx.stats(), f = GT._foe(); GT._place(f, dist); G.kill(f, G.me, w, 'body');
  const s1 = G.sfx.stats();
  return { vm: s1.vm.emitted - s0.vm.emitted, dunia: s1.world.emitted - s0.world.emitted };
}
if (want('kill')) {
  out.kill = {};
  for (const n of [1, 3, 5]) {
    const r = await streak(n, 6); let vmMax = 0, wMax = 0;
    for (let i = 0; i < 160; i++) { await V.step(1); H.hold(); const s = G.sfx.stats(); vmMax = Math.max(vmMax, s.vm.alive); wMax = Math.max(wMax, s.world.alive); }
    out.kill['n' + n] = { ...r, vmHidupMaks: vmMax, duniaHidupMaks: wMax };
  }
}
if (want('fin')) {
  const gl = G.renderer.getContext(), T = { 2: [], 0: [] }, lv0 = G.sfx.level;
  for (let rep = 0; rep < 2; rep++) for (const lv of [2, 0]) {
    G.sfx.setLevel(lv); await streak(5, 5); await go(5);
    for (let i = 0; i < 60; i++) { const a = rnow(); await V.step(1); H.hold(); U.sync(); T[lv].push(rnow() - a); }
  }
  G.sfx.setLevel(lv0);
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  out.fin = { penuhMed: +med(T[2]).toFixed(3), matiMed: +med(T[0]).toFixed(3), selisihMed: +(med(T[2]) - med(T[0])).toFixed(3), selisihMean: +(mean(T[2]) - mean(T[0])).toFixed(3), kasar: true };
}
out.peak = { vm: G.sfx.stats().vm.peak, dunia: G.sfx.stats().world.peak };
return out;
