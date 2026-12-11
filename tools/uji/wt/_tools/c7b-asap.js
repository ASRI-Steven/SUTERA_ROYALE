// c7b-asap.js — uji asap C7b (alat lokal, BUKAN bagian repo). Butuh setup.js, vwaktu.js (__V), fpskin.js (__H).
// ARGS[0] = 'br' | 'dm' | 'toko' | 'prog'. Semua lewat API/tombol game yang ada; kode game tidak diubah.
//   br   : pesawat → terjun → payung → mendarat → tembak → isi ulang → ADS → ganti senjata (1 ↔ 2 ↔ 3) → teduh & matahari
//   dm   : Tarung Bebas (mode arena) → mulai, tembak, isi ulang, ADS, ganti senjata
//   toko : lobi → Toko → tab Senjata → kartu skin → "Lihat efek" (Tembak, Isi ulang, Kill, Finisher)
//   prog : status tautan semua program WebGL (gagal tautan, jumlah program kunci vm8)
const G = window.__G, V = window.__V, H = window.__H;
const sec = ARGS[0] || 'br';
const st = G.player.st;
const key = (c, down = true) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true }));
const tap = async (c) => { key(c, true); await V.step(2); key(c, false); await V.step(1); };
const L0 = (window.__LOGS || []).length;
const ev = [];
const errs = () => (window.__LOGS || []).slice(L0);
function prog() {
  const gl = G.renderer.getContext(), P = G.renderer.info.programs || [];
  let bad = 0, vm8 = 0, vm7 = 0, vm6 = 0;
  for (const p of P) {
    if (p.diagnostics && p.diagnostics.runnable === false) bad++;
    else if (p.program && !gl.getProgramParameter(p.program, gl.LINK_STATUS)) bad++;
    const k = p.cacheKey || '';
    if (/vm8/.test(k)) vm8++; else if (/vm7/.test(k)) vm7++; else if (/vm6/.test(k)) vm6++;
  }
  return { program: P.length, gagalTaut: bad, vm8, vm7, vm6 };
}
const arm = async (kinds) => { // senjata di slot 0..2, peluru penuh
  const W = H.Wp.WEAPONS, me = G.me;
  kinds.forEach((k, i) => { if (k) me.weapons[i] = { kind: k, mag: W[k].mag }; });
  for (const k of Object.keys(me.ammo)) me.ammo[k] = 300;
  me.cur = -1; G.player.select(0, true); await V.step(40);
};
async function laga(tag) { // tembak 1,5 dtk, isi ulang, ADS 1 dtk, ganti senjata 1 → 2 → 3 → 1
  st.firing = true; st.trigger = true; await V.step(90); st.firing = false; st.trigger = false; await V.step(10);
  ev.push({ t: tag + ':tembak', mag: G.me.weapons[G.me.cur] && G.me.weapons[G.me.cur].mag });
  await tap('KeyR'); await V.step(200); ev.push({ t: tag + ':isi', mag: G.me.weapons[G.me.cur] && G.me.weapons[G.me.cur].mag });
  st.ads = true; await V.step(60); ev.push({ t: tag + ':ads', ads: st.ads }); st.ads = false; await V.step(20);
  for (const d of ['Digit2', 'Digit3', 'Digit1']) { await tap(d); await V.step(45); ev.push({ t: tag + ':' + d, cur: G.me.cur, kind: G.me.weapons[G.me.cur] && G.me.weapons[G.me.cur].kind }); }
}
if (sec === 'br') {
  if (G.phase === 'menu') { ev.push({ t: 'mode', ok: G.ctx.setMode('br') }); G.startMatch(); }
  await V.step(30);
  ev.push({ t: 'mulai', phase: G.phase, state: G.me.state, tingkat: G.post.tier.id });
  // pesawat: tunggu di atas kawasan lalu F (seperti pemain); cadangan jumpOut(true) bila F ditolak
  let n = await V.until(() => G.flight && G.flight.t >= G.flight.open + 0.5, 3000, 1000 / 30);
  await tap('KeyF');
  if (G.me.state === 'plane') { ev.push({ t: 'F ditolak' }); G.jumpOut(true); await V.step(2); }
  ev.push({ t: 'terjun', frame: n, state: G.me.state, y: Math.round(G.me.pos.y) });
  n = await V.until(() => G.me.state !== 'fall' || G.me.pos.y < 600, 4000, 1000 / 30);
  if (G.me.state === 'fall') await tap('KeyF'); // buka payung
  ev.push({ t: 'payung', frame: n, state: G.me.state, y: Math.round(G.me.pos.y) });
  n = await V.until(() => G.me.state === 'ground', 9000, 1000 / 30);
  ev.push({ t: 'mendarat', frame: n, state: G.me.state, y: +G.me.pos.y.toFixed(2) });
  await V.step(60);
  await arm(['ar', 'shotgun', 'pistol']);
  await laga('darat');
  // teduh lalu matahari: gerbang isi ikut keyK (pemain dipindah, kamera orang pertama)
  for (const [nm, p] of [['teduh', { x: 280.3, y: 1668, yaw: 0, pitch: -0.06 }], ['matahari', { x: 120, y: -260, yaw: 0, pitch: 0.04 }]]) {
    await H.prep(p); await arm(['ar', 'dmr', 'revolver']); await laga(nm);
    ev.push({ t: nm + ':cahaya', ...(window.__C7B ? window.__C7B.cahaya() : {}) });
  }
} else if (sec === 'dm') {
  if (G.phase !== 'menu') return 'harus di lobi';
  const ok = G.ctx.setMode('dm'); G.startMatch(); await V.step(120);
  ev.push({ t: 'mulai', setMode: ok, phase: G.phase, state: G.me.state, mode: G.ctx.match && G.ctx.match.id });
  const n = await V.until(() => G.me.state === 'ground', 3000, 1000 / 30);
  ev.push({ t: 'darat', frame: n, state: G.me.state });
  if (window.__T) window.__T.god = true;
  await arm(['ar', 'shotgun', 'pistol']);
  await laga('dm');
  await V.step(600, 1000 / 30);
  ev.push({ t: 'akhir', phase: G.phase, alive: G.me.alive, kills: G.me.kills });
} else if (sec === 'toko') {
  if (G.phase !== 'menu') return 'harus di lobi';
  const q = (s) => document.querySelector(s);
  const click = async (s, n = 30) => { const e = q(s); if (!e) { ev.push({ t: 'tidak ada', s }); return false; } e.click(); await V.step(n); return true; };
  await click('[data-go="toko"]', 40);
  await click('[data-tab="gun"]', 40);
  for (const id of (ARGS[1] || 'gun_garuda,gun_jepara,gun_layang').split(',')) {
    await click(`.lb-card[data-skin="${id}"]`, 90);
    const demo = [...document.querySelectorAll('[data-fxdemo]')].map((b) => b.dataset.fxdemo);
    ev.push({ t: 'kartu', id, demo });
    for (const d of demo) { await click(`[data-fxdemo="${d}"]`, d === 'finisher' ? 420 : 150); ev.push({ t: 'efek', id, d }); }
  }
  await click('[data-go=""]', 40);
}
const p = prog();
return JSON.stringify({ sec, ev, prog: p, galat: errs().length, contohGalat: errs().slice(0, 6) });
