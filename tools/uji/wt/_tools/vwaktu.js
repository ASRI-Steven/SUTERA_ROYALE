// Waktu virtual untuk halaman uji (alat lokal, BUKAN bagian repo; jangan disalin ke web/).
//   cdp run vwaktu.js            → pasang window.__V (sekali per muat halaman; pasang SETELAH game sampai di menu,
//                                  fase muat memakai rAF sungguhan)
//   await __V.step(n, dtMs)      → jalankan n frame berselang dtMs (bawaan 1000/60). Antara pemanggilan, waktu BEKU:
//                                  tidak ada frame yang digambar, jadi tangkapan layar menampilkan frame terakhir persis.
//   __V.t                        → waktu virtual (ms); requestAnimationFrame & performance.now memakai nilai ini
//   __V.off()                    → kembali ke waktu nyata (loop game dipindah ke rAF sungguhan)
// Loop berbatas waktu di game (interiors, bots, fxshapes.buildSome) semuanya juga berbatas antrean, jadi aman saat beku.
if (window.__V) return 'sudah terpasang';
const realRaf = window.requestAnimationFrame.bind(window), realCancel = window.cancelAnimationFrame.bind(window), realNow = performance.now.bind(performance);
const V = { t: realNow(), q: [], ids: 1e7, dt: 1000 / 60, frames: 0, errors: 0, on: true };
window.requestAnimationFrame = (cb) => { const id = ++V.ids; V.q.push({ id, cb }); return id; };
window.cancelAnimationFrame = (id) => { const i = V.q.findIndex((e) => e.id === id); if (i >= 0) V.q.splice(i, 1); else realCancel(id); };
performance.now = () => V.t;
// frame rAF sungguhan yang sudah terjadwal sebelum pemasangan masih jalan sekali dengan cap waktu nyata; tunggu sebentar
// lalu majukan waktu virtual melewatinya supaya dt frame pertama tidak negatif
await new Promise((r) => setTimeout(r, 120));
V.t = Math.max(V.t, realNow()) + 1;
V.step = async (n = 1, dt = V.dt) => {
  for (let i = 0; i < n; i++) {
    V.t += dt;
    const cur = V.q; V.q = [];
    for (const e of cur) { try { e.cb(V.t); } catch (err) { V.errors++; console.error(err); } }
    V.frames++;
    if ((i & 7) === 7) await new Promise((r) => setTimeout(r, 0)); // beri kesempatan Promise/setTimeout (compileAsync, muat aset)
  }
  return V.t;
};
// tunggu sampai cond() benar, sambil menjalankan frame (maks n frame)
V.until = async (cond, n = 600, dt = V.dt) => { for (let i = 0; i < n; i++) { if (cond()) return i; await V.step(1, dt); if ((i & 3) === 3) await new Promise((r) => setTimeout(r, 4)); } return -1; };
V.off = () => {
  if (!V.on) return;
  V.on = false;
  const off = realNow() - V.t; // jam nyata lanjut dari waktu virtual terakhir (tanpa loncatan mundur)
  performance.now = () => realNow() - off;
  window.requestAnimationFrame = (cb) => realRaf((t) => cb(t - off));
  window.cancelAnimationFrame = realCancel;
  const cur = V.q; V.q = [];
  for (const e of cur) window.requestAnimationFrame(e.cb);
};
window.__V = V;
return 'ok';
