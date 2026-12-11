// Uji 4 (tanpa efek berbentuk selain dampak) untuk satu skin (alat lokal, BUKAN bagian repo). Dibuat 27 Nov 2026.
// Butuh vwaktu.js, fpskin.js, gerbang.js.   cdp run skin_uji4.js <id>
// → { langit: Δemitted (vm, dunia) setelah 20 tembakan ke langit, dinding: Δ setelah 20 tembakan ke dinding + jumlah dampak,
//     kill: Δ setelah 1 kill senjata api }
const G = window.__G, V = window.__V, H = window.__H, GT = window.__GT;
const id = ARGS[0], st = G.player.st;
const go = async (n) => { for (let i = 0; i < n; i++) { await V.step(1); H.hold(); } };
if (G.phase !== 'play') await H.prep({ x: 120, y: -260, yaw: 0, pitch: 0.04 });
await H.theme(id); await H.gun('ar'); await go(10);
const E = () => { const s = G.sfx.stats(); return [s.vm.emitted, s.world.emitted]; };
const d = (a, b) => ({ vm: b[0] - a[0], dunia: b[1] - a[1] });
const shoot = async (n) => { for (let i = 0; i < n; i++) { G.me.weapons[0].mag = 30; st.firing = true; st.trigger = true; await go(1); st.firing = false; st.trigger = false; await go(6); } };
const p0 = H.pitch; H.pitch = 1.2; await go(5); let a = E(); await shoot(20); const langit = d(a, E());
H.pitch = p0; await go(5);
const ray = () => { const f = G.camera.getWorldDirection(G.camera.position.clone()); return G.col.ray(G.me.pos.x, -G.me.pos.z, 1.5, f.x, -f.z, 0, 300, {}); };
a = E(); await shoot(20); const dinding = { ...d(a, E()), jarakDinding: +ray().toFixed(1) };
await V.step(262, 50); H.hold(); a = E();
const w = G.player.weapon(), f = GT._foe(); GT._place(f, 6); G.kill(f, G.me, w, 'body'); await go(30);
const kill = d(a, E());
return { id, langit, dinding, kill, peak: { vm: G.sfx.stats().vm.peak, dunia: G.sfx.stats().world.peak } };
