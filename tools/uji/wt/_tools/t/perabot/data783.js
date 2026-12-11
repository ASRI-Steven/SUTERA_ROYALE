// Langkah 0: data rumah #783 (perabot lantai dasar & atas, pintu, ruang, tangga). cdp run data783.js
const G = window.__G, H = G.homes.get(783), col = G.col, F = G.furniture;
const r2 = (v) => Math.round(v * 100) / 100;
const pip = (x, y, p) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
const roomOf = (x, y) => H.rooms.findIndex((r) => pip(x, y, r));
const doors = col.doors.filter((D) => D.b === 783).map((D) => ({ id: D.id, k: D.k, bath: !!D.bath, x: r2(D.x), y: r2(D.y), w: r2(D.w), T: D.T, nx: r2(D.nx), ny: r2(D.ny), ux: r2(D.ux), uy: r2(D.uy), z: D.z, leaves: D.leaves, swing: D.swing, maxA: r2(D.maxA), open: D.open }));
const furn = H.furn.map((f, i) => ({ i, kind: f.kind, x: r2(f.x), y: r2(f.y), rot: r2(f.rot), w: f.w, d: f.d, h: f.h, room: f.room, roomPip: roomOf(f.x, f.y), bath: !!(H.bath && H.bath.fix.includes(f)), has3d: F ? F.has(f.kind) : null }));
const up = H.up ? H.up.furn.map((f) => ({ kind: f.kind, x: r2(f.x), y: r2(f.y), w: f.w, d: f.d, h: f.h })) : null;
return {
  b: 783, pts: H.pts.map((p) => [r2(p[0]), r2(p[1])]), area: r2(H.area), h: H.h, ceil: H.ceil,
  rooms: H.rooms.map((r, k) => ({ k, type: r.type, pts: r.map((p) => [r2(p[0]), r2(p[1])]) })),
  parts: H.parts.map((p) => ({ a: [r2(p.a[0]), r2(p.a[1])], b: [r2(p.b[0]), r2(p.b[1])], len: r2(p.len), g0: r2(p.g0), g1: r2(p.g1), bd: !!p.bd })),
  doors, furn, up,
  stair: H.up ? { ax: r2(H.up.stair.ax), ay: r2(H.up.stair.ay), ux: r2(H.up.stair.ux), uy: r2(H.up.stair.uy), len: r2(H.up.stair.len), ap: H.up.stair.ap.map(r2), land: H.up.stair.land.map(r2), rect: H.up.stair.rect.map((p) => p.map(r2)) } : null,
  bath: H.bath ? { poly: H.bath.poly.map((p) => p.map(r2)) } : null,
  porch: H.porch ? { s0: r2(H.porch.s0), s1: r2(H.porch.s1), D: H.porch.D } : null,
  avoid: (H.avoid || []).map((a) => [r2(a.x), r2(a.y), r2(a.r)]),
  fstats: F ? { ...F.stats } : null,
};
