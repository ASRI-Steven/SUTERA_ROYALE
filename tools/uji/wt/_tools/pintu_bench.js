// Mikrobench hotfix pintu (alat uji lokal; `cdp run pintu_bench.js`): 200.000 × col.resolve di titik acak dalam 50 rumah,
// waktu col.resetDoors, col.polys.length. Fase menu cukup (resetDoors dipanggil sekali lalu dikembalikan oleh startMatch nanti).
const G = window.__G, col = G.col, homes = G.homes;
let sd = 777; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
const H = [...homes.values()].filter((h) => !h.kind), pick = Array.from({ length: 50 }, (_, k) => H[Math.floor((k + 0.5) * H.length / 50)]);
const pts = new Float64Array(400000);
for (let i = 0; i < 200000; i++) { const h = pick[i % 50]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of h.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } pts[2 * i] = x0 + rnd() * (x1 - x0); pts[2 * i + 1] = y0 + rnd() * (y1 - y0); }
const runs = [];
for (let rep = 0; rep < 5; rep++) { const t = performance.now(); let s = 0; for (let i = 0; i < 200000; i++) { const q = col.resolve(pts[2 * i], pts[2 * i + 1], 0.35, false, 0); s += q.x; } runs.push(performance.now() - t); }
runs.sort((a, b) => a - b);
const rd = []; for (let k = 0; k < 3; k++) { const t = performance.now(); col.resetDoors(); rd.push(performance.now() - t); }
return { polys: col.polys.length, resolveMs: runs.map((v) => +v.toFixed(1)), resolveMedian: +runs[2].toFixed(1), resetDoorsMs: rd.map((v) => +v.toFixed(1)), leaf: col.polys.filter((P) => P.leaf).length };
