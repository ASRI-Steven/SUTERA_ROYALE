// Audit semua pintu Pintu-2 (27 Nov; alat uji lokal, salinan audit-pintu.mjs): node audit-pintu2.mjs <web> <three.module.js> <keluaran.json>
// Inti di audit-pintu2-core.js (T1x, T7, statistik fit) (sama dengan versi browser). Juga mengukur createCollider dan resetDoors (Node, kasar).
import { register } from 'node:module';
import fs from 'node:fs';
const [web, threeP, outP] = process.argv.slice(2);
const addons = 'data:text/javascript,' + encodeURIComponent('export const mergeGeometries=()=>null,mergeVertices=()=>null;export class GLTFLoader{};export class RGBELoader{};export class EXRLoader{};');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "three") return { url: ${JSON.stringify('file://' + threeP)}, shortCircuit: true }; if (s.startsWith("three/addons/")) return { url: ${JSON.stringify(addons)}, shortCircuit: true }; return n(s, c); }`));
const D = JSON.parse(fs.readFileSync(web + '/data/alsut-map.json', 'utf8'));
const I = await import(web + '/map/interiors.js');
const { createCollider } = await import(web + '/map/collide.js');
const B = D.buildings;
for (let i = 0; i < B.k.length; i++) if (B.k[i] === 5 && B.h[i] * 0.1 >= 12) B.k[i] = 2;
if (I.fitHouseHeights) I.fitHouseHeights(D);
const homes = I.planHomes(D);
const cc = [];
let col;
for (let k = 0; k < 3; k++) { const D2 = k ? JSON.parse(JSON.stringify(D)) : D; const t = performance.now(); const c = createCollider(D2, () => true, homes); cc.push(+(performance.now() - t).toFixed(0)); if (!k) col = c; }
const rd = []; for (let k = 0; k < 3; k++) { const t = performance.now(); col.resetDoors(); rd.push(+(performance.now() - t).toFixed(1)); }
const src = fs.readFileSync(new URL('./audit-pintu2-core.js', import.meta.url), 'utf8');
const { R, per } = new Function('col', 'homes', src + '\nreturn auditDoors(col, homes);')(col, homes);
R.poligon = col.polys.length; R.daunPoligon = col.polys.filter((P) => P.leaf).length; R.createColliderMs = cc; R.resetDoorsMs = rd;
fs.writeFileSync(outP, JSON.stringify({ R, per }));
console.log(JSON.stringify(R, null, 1));
