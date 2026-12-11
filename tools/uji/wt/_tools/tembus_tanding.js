// tembus_tanding.js — Kostum M3b §0.3 no. 7: karakter pemain orang ketiga di PERTANDINGAN dengan senapan berpopor, satu
// pose per panggilan, kamera bebas mengikuti pemain (setup.js harus sudah dijalankan; HUD disembunyikan). Lalu `cdp shot`.
// ARGS: jenis senjata, pose (diam|lari|jongkok|bidik|tiarap|mobil|payung|mendarat|tembak), pandangan (34|samping|belakang|depan|kiri34)
const [kind = 'dmr', pose = 'diam', view = '34'] = ARGS;
const T = window.__T, G = window.__G, me = G.me, P = G.player, st = P.st;
const W = await import('/game/weapons.js');
const key = (code, up) => document.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code, bubbles: true }));
if (!window.__TT) {
  const s = document.createElement('style');
  s.textContent = '#hud,.h-fps,[class^=h-],#menu,#lobby{display:none!important}';
  document.head.appendChild(s);
  window.__TT = { x: 270.3, y: 1668.0 };
}
const TT = window.__TT;
// bersihkan keadaan pose sebelumnya
st.ads = false; st.firing = false; st.trigger = false; key('KeyW', true); key('ShiftLeft', true); // tanpa kunci penunjuk: bidik/tembak lewat keadaan pemain
if (st.prone) { key('KeyZ'); key('KeyZ', true); await T.frames(30); }
st.crouch = false;
if (me.state === 'drive' || me.vehicle) { key('KeyF'); key('KeyF', true); await T.frames(40); }
if (pose !== 'payung' && pose !== 'mendarat') await T.drop(TT.x, TT.y, 0.6, -0.05, 0);
// senjata
if (!me.weapons[0] || me.weapons[0].kind !== kind) { me.weapons[0] = { kind, mag: W.WEAPONS[kind].mag }; me.cur = -1; }
if (me.cur !== 0) { key('Digit1'); key('Digit1', true); }
me.ammo[W.WEAPONS[kind].ammo] = 200;
st.tpp = true;
await T.frames(50);
// kamera: dihitung tiap frame dari posisi & arah badan pemain (data: x timur, y utara)
const VIEW = { 34: [1.55, -0.95, 1.55], kiri34: [1.55, 0.95, 1.55], samping: [0.15, -2.0, 1.45], belakang: [-2.0, -0.35, 1.6], depan: [2.2, 0, 1.4] }[view] || [1.55, -0.95, 1.55];
let alive = true;
const follow = () => {
  if (!alive) return;
  const yaw = st.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx; // three: depan (fx, fz), kanan karakter (−cos, sin)… kiri = +X saat yaw 0
  const px = me.pos.x, pz = me.pos.z, base = me.pos.y + (pose === 'tiarap' ? 0.35 : pose === 'jongkok' ? 0.95 : pose === 'mobil' ? (me.sitY || 0) + 1.0 : 1.25);
  const cx = px + fx * VIEW[0] - rx * VIEW[1], cz = pz + fz * VIEW[0] - rz * VIEW[1];
  T.camAt(cx, -cz, base + VIEW[2] - 1.25, px, -pz, base);
  requestAnimationFrame(follow);
};
follow();
if (pose === 'lari') { key('KeyW'); key('ShiftLeft'); await T.frames(45); }
else if (pose === 'jongkok') { key('KeyC'); key('KeyC', true); await T.frames(40); }
else if (pose === 'bidik') { st.ads = true; await T.frames(40); }
else if (pose === 'tembak') { st.ads = true; st.firing = true; st.trigger = true; await T.frames(+(ARGS[3] || 6)); }
else if (pose === 'tiarap') { key('KeyZ'); key('KeyZ', true); await T.frames(70); }
else if (pose === 'mobil') {
  let best = null, bd = 1e9;
  for (const v of G.vehicles.list) { if (!v.alive && v.alive !== undefined) continue; const d = Math.hypot(v.x - TT.x, v.y - TT.y); if (d < bd) { bd = d; best = v; } }
  if (best) { await T.drop(best.x + 1.6, best.y, 0.6, -0.05, 0); await T.frames(10); key('KeyF'); key('KeyF', true); await T.frames(70); }
}
else if (pose === 'payung') { me.state = 'chute'; me.pos.y = 40; await T.frames(70); }
else if (pose === 'mendarat') { me.state = 'chute'; me.pos.y = 5; for (let i = 0; i < 400 && me.state !== 'ground'; i++) await T.frames(1); await T.frames(+(ARGS[3] || 20)); }
else await T.frames(20);
await T.frames(3);
setTimeout(() => { alive = false; }, 600);
return { state: me.state, cur: me.cur, kind: me.weapons[me.cur] && me.weapons[me.cur].kind, tpp: st.tpp, ads: st.ads, prone: !!st.prone, crouch: !!st.crouch, vehicle: !!me.vehicle };
