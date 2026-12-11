// m4d-vm.js — alat uji Senjata M4d (27 Nov): potret orang pertama satu senjata, HUD disembunyikan; lalu `cdp shot`.
// Salinan vm_pinggul.js eksekutor M4c (scratch) + mode. Butuh setup.js. Berkas game tidak diubah.
// ARGS: jenis, mode (pinggul | bidik | periksa | isi), tunggu (frame sesudah aksi dimulai; periksa/isi), yaw, pitch
const [kind = 'dmr', mode = 'pinggul', waitS = '120', yawS = '0', pitchS = '-0.06'] = ARGS;
const G = window.__G, T = window.__T, W = await import('/game/weapons.js');
const key = (c, up) => document.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code: c, key: c, bubbles: true }));
if (!window.__VP) { const s = document.createElement('style'); s.textContent = '#hud, .h-fps, [class^=h-] { display: none !important; }'; document.head.appendChild(s); window.__VP = 1; }
await T.drop(270.3, 1668.0, +yawS, +pitchS, 0);
const me = G.me, def = W.WEAPONS[kind], slot = def.slot === 2 ? 2 : 0, st = G.player.st;
me.weapons[0] = me.weapons[1] = me.weapons[2] = null; me.weapons[slot] = { kind, mag: def.mag }; me.ammo[def.ammo] = 300;
me.cur = -1; G.player.select(slot, true); st.ads = false; st.tpp = false;
await T.frames(110); st.yaw = +yawS; st.pitch = +pitchS; await T.frames(20);
if (mode === 'bidik') { st.ads = true; await T.frames(60); }
else if (mode === 'periksa') { key('KeyI'); await T.frames(2); key('KeyI', true); await T.frames(+waitS); }
else if (mode === 'isi') { me.weapons[slot].mag = Math.max(0, def.mag - 3); await T.frames(5); key('KeyR'); await T.frames(2); key('KeyR', true); await T.frames(+waitS); }
return { kind, mode, ads: st.ads, logs: (window.__LOGS || []).length };
