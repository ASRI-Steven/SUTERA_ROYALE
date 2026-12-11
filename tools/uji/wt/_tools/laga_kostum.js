// laga_kostum.js — Kostum M3b-1 §1.7 no. 5: pertandingan dengan skin berkostum yang sedang dipakai, satu aksi per panggilan
// (waktu virtual vwaktu.js: pasang __V dulu di menu). Orang ketiga dinyalakan. Setelah tiap aksi: `cdp shot` dari luar.
// ARGS[0] aksi: mulai | lompat | jatuh <dtk> | payung | turun | lari <dtk> | jongkok | tiarap | berdiri | fp | tp | mobil | tumbang | info
const G = window.__G, V = window.__V, act = ARGS[0], n = +(ARGS[1] || 1);
if (!V) return 'pasang vwaktu.js dulu';
const me = () => G.me, st = () => G.player.st;
const key = async (code, hold = 2) => { dispatchEvent(new KeyboardEvent('keydown', { code })); await V.step(hold); dispatchEvent(new KeyboardEvent('keyup', { code })); };
const info = () => { const m = me(); return { state: m.state, y: +m.pos.y.toFixed(1), down: !!m.down, alive: m.alive, tpp: st().tpp, crouch: st().crouch, prone: st().prone, vehicle: !!m.vehicle, t: +(V.t / 1000).toFixed(1) }; };
if (act === 'mulai') { if (G.phase === 'menu') { G.startMatch(); await V.step(20); } st().tpp = true; await V.step(20); return info(); }
if (act === 'lompat') { G.jumpOut(true); await V.step(40); st().tpp = true; return info(); }
if (act === 'jatuh') { await V.step(Math.round(n * 60)); return info(); }
if (act === 'payung') { let k = 0; while (me().state === 'fall' && me().pos.y >= 700 && k++ < 3000) await V.step(10); await key('KeyF'); await V.step(90); return info(); }
if (act === 'turun') { let k = 0; while (me().state !== 'ground' && k++ < 1500) await V.step(20); await V.step(60); return info(); }
if (act === 'lari') { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); await V.step(Math.round(n * 60)); const r = info(); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return r; }
if (act === 'jongkok') { await key('KeyC'); await V.step(50); return info(); }
if (act === 'tiarap') { await key('KeyZ'); await V.step(80); return info(); }
if (act === 'berdiri') { if (st().prone) await key('KeyZ'); if (st().crouch) await key('KeyC'); await V.step(60); return info(); }
if (act === 'fp') { st().tpp = false; await V.step(30); return info(); }
if (act === 'tp') { st().tpp = true; await V.step(30); return info(); }
if (act === 'mobil') { // kendaraan hidup berkursi kosong terdekat (koordinat data x, y = −z): pindah ke sisi kirinya lalu F
  const arr = (G.vehicles && G.vehicles.list) || [];
  const m = me(); let best = null, bd = 1e9;
  for (const v of arr) { if (!v.alive || !v.occ || !v.occ.includes(null)) continue; const d = Math.hypot(v.x - m.pos.x, v.y + m.pos.z); if (d < bd) { bd = d; best = v; } }
  if (!best) return { err: 'kendaraan tidak ditemukan', n: arr.length };
  const sx = best.x - best.rx * (best.W / 2 + 0.6), sy = best.y - best.ry * (best.W / 2 + 0.6); // samping kendaraan
  m.pos.set(sx, 0, -sy); m.vel && m.vel.set && m.vel.set(0, 0); G.refreshShadows && G.refreshShadows(m.pos); await V.step(30);
  await key('KeyF'); await V.step(90); return { ...info(), jarak: +bd.toFixed(1), kendaraan: !!m.vehicle };
}
if (act === 'tumbang') { G.damage(me(), 400, 'body', null, null); await V.step(90); return info(); }
return info();
