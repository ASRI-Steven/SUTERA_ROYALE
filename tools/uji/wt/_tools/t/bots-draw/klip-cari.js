// Cari jendela klip §4.7: setelah ukur.js mulai ronda (fase warm), maju frame demi frame dan catat Terjangkit hidup di layar
// pada 25–40 m dari kamera pemain dan tidak terhalang (col.los ke dada atau kepala). Kembalikan awal jendela terbaik (W frame), kotak layar semua yang terhitung, dan
// tiga Terjangkit yang paling lama di pita itu selama jendela (kotak layar masing-masing; Pelari didahulukan).
//   cdp run klip-cari.js [frameMaks=2400] [W=120]
const P = window.__P, G = window.__G, B = G.bots;
const N = +(ARGS[0] || 2400), W = +(ARGS[1] || 120);
const v = new G.camera.position.constructor();
const rec = []; // per frame: [frame, n, [[i, kind, x0, y0, x1, y1], ...]]
for (let i = 0; i < N; i++) {
  await P.step(1);
  const c = G.camera.position, cam = G.camera, L = [];
  for (const b of B.bots) {
    if (!b.z || !b.alive || b.drawn !== true) continue;
    const d = Math.hypot(b.pos.x - c.x, b.pos.y - c.y, b.pos.z - c.z);
    if (d < 25 || d >= 40 || !B.crowd.inView(b.pos.x, b.pos.y, b.pos.z)) continue;
    if (!G.col.los(c.x, -c.z, c.y, b.pos.x, -b.pos.z, b.pos.y + 1.2) && !G.col.los(c.x, -c.z, c.y, b.pos.x, -b.pos.z, b.pos.y + 1.65)) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const h of [0.05, 1.8]) {
      v.set(b.pos.x, b.pos.y + h, b.pos.z).project(cam);
      const px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const hw = (y1 - y0) * 0.3; x0 -= hw; x1 += hw; // lebar badan + ayunan lengan ±0,3 × tinggi
    if (x1 < 0 || x0 > innerWidth || y1 < 0 || y0 > innerHeight) continue;
    L.push([b.i, b.z, x0, y0, x1, y1]);
  }
  rec.push([P.frames, L.length, L]);
}
let best = null;
for (let s = 0; s + W <= rec.length; s += 10) {
  let mn = 1e9, run = 0;
  for (let j = s; j < s + W; j++) { mn = Math.min(mn, rec[j][1]); run += rec[j][2].filter((e) => e[1] === 'lari').length; }
  const sc = mn * 1000 + run;
  if (!best || sc > best.sc) best = { sc, start: s, minN: mn, runFrames: run };
}
const per = new Map();
let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
for (let j = best.start; j < best.start + W; j++) for (const e of rec[j][2]) {
  const o = per.get(e[0]) || { i: e[0], kind: e[1], n: 0, box: [1e9, 1e9, -1e9, -1e9] };
  o.n++; o.box = [Math.min(o.box[0], e[2]), Math.min(o.box[1], e[3]), Math.max(o.box[2], e[4]), Math.max(o.box[3], e[5])];
  per.set(e[0], o);
  X0 = Math.min(X0, e[2]); Y0 = Math.min(Y0, e[3]); X1 = Math.max(X1, e[4]); Y1 = Math.max(Y1, e[5]);
}
const top = [...per.values()].sort((a, b) => (b.n - a.n) || ((b.kind === 'lari') - (a.kind === 'lari'))).slice(0, 3).map((o) => ({ ...o, box: o.box.map(Math.round) }));
return { frames: rec.length, start: best.start, minN: best.minN, runFrames: best.runFrames, box: [X0, Y0, X1, Y1].map(Math.round), top };
