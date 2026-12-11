// Statistik fitDoor di browser (dengan envprops): buka-tutup tiap pintu sekali; hitung arah dicoret/sudut/engsel/ghost.
const G = window.__G, col = G.col;
const t = performance.now(); col.resetDoors(); const rd = performance.now() - t;
const t2 = performance.now(); for (const d of col.doors) if (!d.open) { col.setDoor(d, true, [], 0); col.setDoor(d, false, [], 0); } const op = performance.now() - t2;
col.resetDoors();
const c = { rumah: { coret: 0, sudut: 0, engsel: 0, ghost: 0 }, km: { coret: 0, sudut: 0, engsel: 0, ghost: 0 } };
for (const d of col.doors) { const o = d.bath ? c.km : c.rumah; if (d.fit & 2) o.coret++; if (d.fit & 4) o.sudut++; if (d.fit & 8) o.engsel++; if (d.ghost) o.ghost++; }
return { resetDoorsPertamaMs: +rd.toFixed(1), fitSemuaRumahMs: +op.toFixed(1), ...c, ghost: col.doors.filter((d) => d.ghost).map((d) => `D${d.id} #${d.b}${d.bath ? ' km' : ''}`), coret: col.doors.filter((d) => d.fit & 2).map((d) => `D${d.id} #${d.b} sw${d.swing}`),
  r463: col.doors.filter((d) => d.b === 463).map((d) => ({ id: d.id, bath: !!d.bath, swing: d.swing, maxA: +d.maxA.toFixed(2), fit: d.fit, ghost: !!d.ghost })) };
