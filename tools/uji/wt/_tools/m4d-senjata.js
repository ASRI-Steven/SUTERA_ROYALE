// m4d-senjata.js — alat uji Senjata M4d (27 Nov): cabut / tembak / isi ulang / periksa (I) / bidik 11 senjata di pertandingan
// (orang pertama), kembalikan ringkasan per jenis + baris konsol (window.__LOGS) yang muncul. Salinan b6_senjata.js eksekutor
// M4c (scratch) + periksa + teks log. Butuh setup.js. ARGS: [jenis=11 jenis, koma]
const G = window.__G, T = window.__T, W = await import('/game/weapons.js');
const me = G.me, st = G.player.st, key = (c, up) => document.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code: c, key: c, bubbles: true }));
const kinds = ARGS[0] ? ARGS[0].split(',') : Object.keys(W.WEAPONS);
await T.drop(270.3, 1668.0, 0, -0.02, 0);
const L0 = (window.__LOGS || []).length, out = {};
for (const k of kinds) {
  const def = W.WEAPONS[k];
  me.weapons[0] = { kind: k, mag: def.mag }; me.cur = -1; G.player.select(0, true);
  me.ammo[def.ammo] = 500;
  await T.frames(70);
  const m0 = me.weapons[0].mag, l0 = (window.__LOGS || []).length;
  st.firing = true; st.trigger = true; await T.frames(40); st.firing = false; st.trigger = false; await T.frames(10);
  const m1 = me.weapons[0].mag;
  key('KeyR'); await T.frames(2); key('KeyR', true); await T.frames(Math.ceil((def.reload || 2.5) * 130) + 30);
  const m2 = me.weapons[0].mag;
  key('KeyI'); await T.frames(2); key('KeyI', true); await T.frames(360); // periksa 2,6 dtk
  st.ads = true; await T.frames(40); const ads = st.ads; st.ads = false; await T.frames(15);
  out[k] = { cur: me.weapons[me.cur] && me.weapons[me.cur].kind, mag: [m0, m1, m2], ads, logBaru: (window.__LOGS || []).length - l0 };
}
const logs = (window.__LOGS || []).slice(L0).map((s) => s.slice(0, 300));
return { out, logBaru: logs.length, logs: logs.slice(0, 12) };
