// Hitung Math.random yang dipanggil di luar langkah frame (callback asinkron: promise/timer) selama ARGS[0] frame.
const P = window.__P, n = +(ARGS[0] || 450), r0 = Math.random, st0 = P.step;
let inF = false, out = 0, inn = 0; const where = new Map();
Math.random = function () { if (inF) inn++; else { out++; const s = (new Error().stack || '').split('\n')[2] || ''; const k = s.replace(/^.*\/(\w+\.js).*?:(\d+):\d+.*$/, '$1:$2'); where.set(k, (where.get(k) || 0) + 1); } return r0(); };
P.step = async (k) => { inF = true; try { return await st0(k); } finally { inF = false; } };
for (let i = 0; i < n; i++) { await P.step(1); await new Promise((res) => setTimeout(res, 0)); }
Math.random = r0; P.step = st0;
return { frames: n, dalam: inn, luar: out, asal: [...where.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6) };
