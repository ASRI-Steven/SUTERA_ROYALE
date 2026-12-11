// biaya Rig.pose: 60 rig bersenjata, jalur data (gunKind ar) vs cadangan tabel (gunKind 'rifle' tidak ada di data)
const rig = await import('/map/rig.js');
const R = Array.from({ length: 60 }, () => new rig.Rig());
const run = (kind) => { const s = { speed: 1.2, armed: true, aim: false, gunKind: kind, moveYaw: 0 }; let best = 1e9;
  for (let rep = 0; rep < 30; rep++) { const t0 = performance.now(); for (let f = 0; f < 20; f++) for (const r of R) r.pose(s, 0.016); best = Math.min(best, (performance.now() - t0) / 20); } return best; };
run('ar'); run('rifle');
const a = [], b = []; for (let i = 0; i < 5; i++) { a.push(run('ar')); b.push(run('rifle')); }
return { dataMs60: Math.min(...a).toFixed(4), tableMs60: Math.min(...b).toFixed(4) };
