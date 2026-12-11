// Audit lantai atas (alat uji lokal, bukan bagian repo): node audit-lantai.mjs <web> [furniture.json]
// - tanpaModel: jenis perabot yang tidak punya model 3D (pakai kotak)
// - lantaiAtas: per jenis [jumlah gedung 2 lantai, yang < 85 % lantai atasnya terjangkau dari bordes tangga]
// - navTitikBarang: per jenis [titik acak lantai atas, yang tidak terjangkau navigasi bot dari bordes]
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === "three" ? { url: "data:text/javascript,export const Color = class {};", shortCircuit: true } : n(s, c); }`));
const [web, manP] = process.argv.slice(2);
const D = JSON.parse(fs.readFileSync(web + '/data/alsut-map.json', 'utf8'));
const I = await import(web + '/map/interiors.js'), { planHomes } = I;
for (let i = 0; i < D.buildings.k.length; i++) if (D.buildings.k[i] === 5 && D.buildings.h[i] * 0.1 >= 12) D.buildings.k[i] = 2; // = buildWorld(game)
if (I.fitHouseHeights) I.fitHouseHeights(D);
const { createCollider } = await import(web + '/map/collide.js');
const { createNav } = await import(web + '/game/nav.js');
const homes = planHomes(D), col = createCollider(D, () => true, homes), nav = createNav(col, homes);
const pip = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
const out = {};
if (manP) { const K = new Set(Object.values(JSON.parse(fs.readFileSync(manP, 'utf8')).models).map((m) => m.kind)), miss = {}; for (const H of homes.values()) for (const f of [...H.furn, ...(H.up ? H.up.furn : []), ...(H.fl ? H.fl.furn : [])]) if (!K.has(f.kind)) miss[f.kind] = (miss[f.kind] || 0) + 1; out.tanpaModel = miss; }
function reach(H) { const lv = H.up.floor, G = 0.25, L = H.up.stair.land; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of H.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const nx = Math.ceil((x1 - x0) / G) + 1, ny = Math.ceil((y1 - y0) / G) + 1, st = new Int8Array(nx * ny); let free = 0, got = 0; const q = [];
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const x = x0 + a * G, y = y0 + b * G; if (pip(x, y, H.pts) && !col.blocked(x, y, 0.3, lv) && Math.abs(col.floorAt(x, y, lv) - lv) < 0.3) { st[b * nx + a] = 2; free++; } }
  const sx = Math.round((L[0] - x0) / G), sy = Math.round((L[1] - y0) / G);
  for (let r = 0; r <= 3 && !q.length; r++) for (let dx = -r; dx <= r && !q.length; dx++) for (let dy = -r; dy <= r && !q.length; dy++) { const a = sx + dx, b = sy + dy; if (a >= 0 && b >= 0 && a < nx && b < ny && st[b * nx + a] === 2) { st[b * nx + a] = 1; q.push(a, b); got = 1; } }
  for (let h = 0; h < q.length; h += 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = q[h] + dx, b = q[h + 1] + dy; if (a < 0 || b < 0 || a >= nx || b >= ny || st[b * nx + a] !== 2) continue; st[b * nx + a] = 1; got++; q.push(a, b); }
  return free ? got / free : 0; }
const bad = [], cnt = {};
for (const H of homes.values()) { if (!H.up) continue; const k = (H.kind || 'house') + (H.kind ? '' : H.up.render ? '(non-persegi)' : '(persegi)'), f = reach(H); (cnt[k] ||= [0, 0])[0]++; if (f < 0.85) { cnt[k][1]++; bad.push('#' + H.i + ' ' + Math.round(f * 100) + '%'); } }
out.lantaiAtas = cnt; out.kurangDari85 = bad.join(' ');
let sd = 12345; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, nv = {};
for (const H of homes.values()) { if (!H.up) continue; const k = H.kind || 'house', lv = H.up.floor, L = H.up.stair.land; for (const room of k === 'hall' ? [H.pts] : H.up.rooms || H.rooms) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of room) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  for (let t = 0, g = 0; t < 60 && g < (k === 'hall' ? 24 : 4); t++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (!pip(x, y, room) || col.blocked(x, y, 0.45, lv) || Math.abs(col.floorAt(x, y, lv) - lv) >= 0.1) continue; g++; const s = (nv[k] ||= [0, 0]); s[0]++; if (!(nav.walkable(L[0], L[1], x, y, lv) || nav.path(L[0], L[1], x, y, 9000, lv))) s[1]++; } } }
out.navTitikBarang = nv;
console.log(JSON.stringify(out));
