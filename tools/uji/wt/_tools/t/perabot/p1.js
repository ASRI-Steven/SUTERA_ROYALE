// P1: col.moveFurn lemari #783 1,5 m sepanjang sumbu w-nya; furnSolid. cdp run p1.js (di menu, tanpa laga)
const G = window.__G, col = G.col, H = G.homes.get(783);
const f = H.furn.find((o) => o.kind === 'wardrobe');
const n0 = col.polys.length, x0 = f.x, y0 = f.y;
// garis pandang melintang (sejajar sumbu d) setinggi 1,5 m: dari 0,9 m di timur sampai 0,38 m di barat pusat (sekat dapur ±0,25 m di barat lemari)
const L = (x, y) => { const nx = Math.cos(f.rot + Math.PI / 2), ny = Math.sin(f.rot + Math.PI / 2); return col.los(x - nx * 0.38, y - ny * 0.38, 1.5, x + nx * 0.9, y + ny * 0.9, 1.5); };
const pre = { blockedOld: col.blocked(x0, y0, 0.32), losOld: L(x0, y0) };
const ux = Math.cos(f.rot), uy = Math.sin(f.rot);
f.x = x0 - ux * 1.5; f.y = y0 - uy * 1.5; // ke utara (sumbu w lemari ±utara-selatan)
const t0 = performance.now();
const bb = col.moveFurn(f);
const ms = performance.now() - t0;
const r = {
  pi: f.pi, h0: f.h0, bb: bb.map((v) => +v.toFixed(2)), ms: +ms.toFixed(3),
  pre,
  blockedOld: col.blocked(x0, y0, 0.32), blockedNew: col.blocked(f.x, f.y, 0.32),
  losOld: L(x0, y0),
  losNew: L(f.x, f.y),
  inB: col.inBuilding(f.x, f.y),
};
col.furnSolid(f, false);
r.offBlockedNew = col.blocked(f.x, f.y, 0.32);
r.offLosNew = L(f.x, f.y);
col.furnSolid(f, true);
r.onBlockedNew = col.blocked(f.x, f.y, 0.32);
// kembali ke tempat semula
f.x = x0; f.y = y0; col.moveFurn(f);
r.backBlockedOld = col.blocked(x0, y0, 0.32);
r.polysSame = col.polys.length === n0;
// sel kisi: indeks poligon hanya di sel yang memuat kotaknya
let cellsWith = 0; col.near(f.x, f.y, 30, (c) => { if (c.p.includes(f.pi)) cellsWith++; });
r.cellsWith = cellsWith;
r.lulus = pre.blockedOld && !pre.losOld && !r.blockedOld && r.blockedNew && r.losOld && !r.losNew && !r.offBlockedNew && r.offLosNew && r.onBlockedNew && r.backBlockedOld && r.polysSame;
return r;
