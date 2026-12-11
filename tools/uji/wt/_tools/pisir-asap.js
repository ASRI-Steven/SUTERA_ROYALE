// pisir-asap.js — alat uji Senjata M4 hotfix pisir (agen senjata-m4): uji asap orang pertama 11 senjata (K9).
// Per senjata: cabut → tembak → isi ulang → bidik → periksa; hitung baris konsol baru (window.__LOGS, serve.mjs).
//   cdp run pisir-asap.js [jenis,jenis,…]
const G = window.__G, T = window.__T;
const W = await import('/game/weapons.js');
const kinds = (ARGS[0] || 'pistol,smg,ar,shotgun,dmr,sniper,lmg,revolver,burst,pdw,dbs').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (code) => { document.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
if (G.phase === 'menu') await T.drop(270.3, 1668.0, 0, -0.02, 0);
const me = G.me, P = G.player, st = P.st, out = [];
const L0 = (window.__LOGS || []).length;
for (const kind of kinds) {
  const l0 = (window.__LOGS || []).length, def = W.WEAPONS[kind], slot = def.slot === 2 ? 2 : 0, r = { kind };
  me.weapons[0] = me.weapons[1] = me.weapons[2] = null;
  me.weapons[slot] = { kind, mag: def.mag };
  me.ammo[def.ammo] = 300;
  me.cur = -1; P.select(slot, true); await sleep(900);
  r.drawn = me.cur === slot;
  const m0 = me.weapons[slot].mag;
  st.trigger = true; st.firing = true; await sleep(450); st.firing = false; st.trigger = false; await sleep(400);
  r.shots = m0 - me.weapons[slot].mag;
  key('KeyR'); await sleep(def.reload * 1000 + 500);
  r.reloaded = me.weapons[slot].mag >= def.mag;
  st.ads = true; await sleep(700); r.opticOn = P.vm.opticOn; st.ads = false; await sleep(400);
  key('KeyI'); await sleep(2900);
  r.logs = (window.__LOGS || []).length - l0;
  out.push(r);
}
return { hasil: out, logBaru: (window.__LOGS || []).slice(L0) };
