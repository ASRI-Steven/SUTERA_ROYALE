// Senjata: definisi, model 3D prosedural (tangan orang pertama + versi tergeletak untuk loot), dan efek
// (pelacak peluru, percikan, kilatan moncong). Nama & model senjata orisinal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SKIN_COMMON, GUN_SKIN_GLSL, CHAR_SLEEVE_GLSL, SF_U, tickSkins, FLAME_VS, FLAME_FS, FLAME_STYLE } from './skinfx.js';

// ---------- Model senjata dari Blender (tools/blender/weapons.py), opsional ----------
// weapons.glb: <jenis> (model orang pertama), <jenis>_mag, shotgun_pump, <jenis>_lod1/_lod2 (warna verteks, untuk loot &
// tangan karakter; _lod2 = jauh, M4; v9 M4b: 11 senjata, verteks dilas → normal datar dihitung di lodGeometry), titik
// <jenis>_muzzle/_sight/_guard, tangan fp_hand_r/fp_hand_l, tangan kiri yang dipaskan per senjata fp_hand_l_<jenis> (diletakkan di <jenis>_guard). Asal = pegangan tangan kanan, laras −Z.
// Dimuat sebelum dunia dibangun (main.js); kalau gagal, model prosedural di bawah yang dipakai.
// v6 (tools/blender/weapons.py): optik terpasang opt_<id> (+ _eye/_obj/_lod1, opt_s8_ring), titik pasang <jenis>_optic,
// pisir lipat <jenis>_buis_up/_dn; weapons.json (data titik, optik, genggaman) dimuat paralel & opsional.
let GLB = null, META = null;
export async function loadWeaponModels(base = 'game/assets/weapons/') {
  const meta = fetch(base + 'weapons.json?v=11').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // weapons.glb terkompresi Draco; dekoder dari CDN yang sama dengan three (gagal → model prosedural lama)
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(base + 'weapons.glb?v=11');
  draco.dispose();
  gltf.scene.updateMatrixWorld(true);
  GLB = { root: gltf.scene };
  META = await meta;
  return GLB;
}
const glbNode = (name) => (GLB ? GLB.root.getObjectByName(name) : null);
// akar weapons.glb (ikon, pratinjau) & data weapons.json v6 (null kalau tidak ada)
export const weaponRoot = () => (GLB ? GLB.root : null);
export const weaponMeta = (kind) => (META && META.weapons ? META.weapons.find((w) => w.kind === kind) || null : null);
export const opticMeta = (id) => (META && META.optics ? META.optics[id] || null : null);
// optik bawaan (selalu terpasang bila tidak ada scope); scope aksesori 2/4/8 → s2/s4/s8
export const OPTIC_DEFAULT = { ar: 'rds', burst: 'holo' };
export const opticId = (kind, att) => (att && att.scope ? 's' + att.scope : OPTIC_DEFAULT[kind] || null);
const HAND_L_OF = { revolver: 'pistol' }; // gagang sama → tangan kiri penyangga yang sama (tools/blender/weapons.py)
function nodeLocal(name, kind) { // posisi titik relatif ke asal senjata
  const o = glbNode(name), base = glbNode(kind);
  if (!o || !base) return null;
  const p = new THREE.Vector3(); o.getWorldPosition(p);
  return base.worldToLocal(p);
}
// Titik pegangan tangan karakter orang ketiga & lobi (map/rig.js setGripPoints), di ruang tulang senjata rig — model diputar
// 180° di Y (main.js addGearParts): (x, y, z) → (−x, y, −z). l = pusat telapak kiri (<jenis>_guard, kontrak orang pertama),
// r = pusat telapak kanan (posisi fp_hand_r), mag = asal simpul <jenis>_mag. null kalau weapons.glb tidak ada.
export function worldGrips() {
  if (!GLB) return null;
  const out = {}, F = (v) => (v ? [-v.x, v.y, -v.z] : null);
  for (const kind in WEAPONS) {
    const l = nodeLocal(kind + '_guard', kind);
    if (!l) { console.warn('Titik ' + kind + '_guard tidak ada di weapons.glb; pegangan orang ketiga memakai tabel lama'); continue; }
    out[kind] = { l: F(l), r: [-0.026, 0.004, -0.01], mag: F(nodeLocal(kind + '_mag', kind)), cls: WEAPONS[kind].slot === 2 ? 'pistol' : 'long' };
  }
  return out;
}

const D2R = Math.PI / 180;
// spread/recoil dalam derajat; dmg per peluru; range = jarak mulai melemah (m); pellets untuk shotgun
export const WEAPONS = {
  pistol: { name: 'Pistol P9', short: 'P9', slot: 2, ammo: 'light', dmg: 24, rpm: 400, auto: false, mag: 15, reload: 1.35, spread: 0.9, ads: 0.35, move: 1.4, recoil: 1.3, range: 40, maxRange: 300, sound: 'pistol', fovAds: 62 },
  smg: { name: 'SMG Kilat', short: 'Kilat', slot: 0, ammo: 'light', dmg: 17, rpm: 860, auto: true, mag: 30, reload: 1.9, spread: 1.5, ads: 0.75, move: 1.0, recoil: 0.5, range: 32, maxRange: 350, sound: 'smg', fovAds: 60 },
  ar: { name: 'Senapan Garuda', short: 'Garuda', slot: 0, ammo: 'rifle', dmg: 27, rpm: 620, auto: true, mag: 30, reload: 2.25, spread: 1.3, ads: 0.32, move: 1.6, recoil: 0.72, range: 90, maxRange: 700, sound: 'ar', fovAds: 52 },
  shotgun: { name: 'Shotgun Badai', short: 'Badai', slot: 0, ammo: 'shell', dmg: 13, pellets: 9, rpm: 75, auto: false, mag: 5, reload: 2.6, spread: 4.2, ads: 3.4, move: 1.0, recoil: 3.2, range: 14, maxRange: 120, sound: 'shotgun', fovAds: 60 },
  dmr: { name: 'DMR Elang', short: 'Elang', slot: 0, ammo: 'rifle', dmg: 56, rpm: 210, auto: false, mag: 10, reload: 2.6, spread: 1.0, ads: 0.04, move: 2.2, recoil: 2.0, range: 220, maxRange: 1100, sound: 'dmr', fovAds: 55 },
  // v3: senapan runduk bolt (tembakan kepala menembus helm lv.1–2), SMR, revolver, senapan semburan 3 butir, PDW, laras ganda
  sniper: { name: 'Runduk Rajawali', short: 'Rajawali', slot: 0, ammo: 'sniper', dmg: 95, rpm: 42, auto: false, mag: 5, reload: 3.1, spread: 2.6, ads: 0.0, move: 2.8, recoil: 4.2, range: 420, maxRange: 1500, sound: 'sniper', fovAds: 55, bolt: 1.15 },
  lmg: { name: 'SMR Gempa', short: 'Gempa', slot: 0, ammo: 'rifle', dmg: 25, rpm: 690, auto: true, mag: 75, reload: 4.6, spread: 1.7, ads: 0.55, move: 3.2, recoil: 0.62, range: 85, maxRange: 700, sound: 'lmg', fovAds: 54 },
  revolver: { name: 'Revolver Kobra', short: 'Kobra', slot: 2, ammo: 'magnum', dmg: 52, rpm: 150, auto: false, mag: 6, reload: 2.4, spread: 0.8, ads: 0.25, move: 1.5, recoil: 3.0, range: 45, maxRange: 350, sound: 'revolver', fovAds: 60 },
  burst: { name: 'Senapan Petir', short: 'Petir', slot: 0, ammo: 'rifle', dmg: 30, rpm: 900, auto: false, burst: 3, burstDelay: 0.3, mag: 30, reload: 2.3, spread: 1.1, ads: 0.26, move: 1.5, recoil: 0.6, range: 95, maxRange: 700, sound: 'burst', fovAds: 52 },
  pdw: { name: 'SMG Lebah', short: 'Lebah', slot: 0, ammo: 'light', dmg: 13, rpm: 1150, auto: true, mag: 32, reload: 1.7, spread: 1.1, ads: 0.6, move: 0.9, recoil: 0.32, range: 26, maxRange: 300, sound: 'pdw', fovAds: 62 },
  dbs: { name: 'Shotgun Gada', short: 'Gada', slot: 0, ammo: 'shell', dmg: 14, pellets: 9, rpm: 280, auto: false, mag: 2, reload: 2.7, spread: 5.0, ads: 4.0, move: 1.1, recoil: 4.0, range: 10, maxRange: 100, sound: 'dbs', fovAds: 62 },
};
// ---------- Aksesori senjata (hanya pemain): inst.att = { mag: true, scope: 2 | 4 } ----------
// Magasin panjang: isi magasin +50 % (dibulatkan ke atas). Scope 2×/4×: bidikan lebih dekat (4× memakai tampilan teropong).
export const ATTACH = {
  mag: { name: 'Magasin panjang', short: 'Mag+', fits: ['pistol', 'smg', 'ar', 'shotgun', 'dmr', 'sniper', 'lmg', 'burst', 'pdw'] },
  s2: { name: 'Scope 2×', short: '2×', scope: 2, fov: 38, fits: ['smg', 'ar', 'lmg', 'burst', 'pdw', 'dmr', 'sniper'] },
  s4: { name: 'Scope 4×', short: '4×', scope: 4, fov: 20, fits: ['ar', 'lmg', 'burst', 'dmr', 'sniper'] },
  s8: { name: 'Scope 8×', short: '8×', scope: 8, fov: 9.5, fits: ['dmr', 'sniper'] },
};
export const magCap = (inst) => { const d = WEAPONS[inst.kind]; return inst.att && inst.att.mag ? Math.ceil(d.mag * 1.5) : d.mag; };
const scopeOf = (inst) => (inst.att && inst.att.scope ? ATTACH['s' + inst.att.scope] : null);
// Scope 8× bisa diatur 4×–8× (gulir mouse saat membidik): inst.zoom = perbesaran yang dipilih
export const adsFov = (inst) => { const sc = scopeOf(inst); return !sc ? WEAPONS[inst.kind].fovAds : sc.scope === 8 ? 76 / Math.max(4, Math.min(8, inst.zoom || 8)) : sc.fov; };
export const hasScope = (inst) => !!(inst.att && inst.att.scope >= 4); // 4× / 8×: tampilan teropong penuh
export const attList = (inst) => { const L = []; if (inst.att) { if (inst.att.scope) L.push({ k: 's' + inst.att.scope, name: ATTACH['s' + inst.att.scope].name }); if (inst.att.mag) L.push({ k: 'mag', name: ATTACH.mag.name }); } return L; };
export const AMMO = { light: 'Peluru ringan', rifle: 'Peluru senapan', shell: 'Peluru shotgun', sniper: 'Peluru runduk', magnum: 'Peluru magnum' };
export const AMMO_CAP = { light: 300, rifle: 300, shell: 90, sniper: 40, magnum: 120 };
// granat (slot lempar, tombol G): fuse = detik sejak dilempar; frag meledak (r, dmg), asap jadi awan (r, dur)
export const NADES = { frag: { name: 'Granat', short: 'Granat', fuse: 5, r: 7, dmg: 165 }, smoke: { name: 'Granat asap', short: 'Asap', fuse: 2, r: 8, dur: 20 } };
// jenis baru meminjam model prosedural cadangan dari jenis yang mirip (dipakai hanya bila weapons.glb gagal dimuat)
const ALIAS = { sniper: 'dmr', lmg: 'ar', burst: 'ar', pdw: 'smg', revolver: 'pistol', dbs: 'shotgun' };
export function falloff(w, d) { return d <= w.range ? 1 : Math.max(0.35, 1 - (d - w.range) / (w.range * 3)); }

// ---------- Model senjata (−Z = depan) ----------
const MAT = { metal: '#4a4f5a', dark: '#2c2f36', poly: '#565a64', gold: '#D29F52', glass: '#7ec8ff', dot: '#ff3b30', grip: '#3a3d45' };
function parts(kind) {
  if (NADES[kind]) return [{ g: new THREE.SphereGeometry(0.034, 12, 9).scale(1, 1.25, 1), m: kind === 'smoke' ? 'metal' : 'poly' }];
  if (ALIAS[kind]) return parts(ALIAS[kind]);
  const box = (w, h, d, x, y, z, m = 'metal', rx = 0) => ({ g: new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), m });
  const cyl = (r, l, x, y, z, m = 'dark', seg = 12) => ({ g: new THREE.CylinderGeometry(r, r, l, seg).rotateX(Math.PI / 2).translate(x, y, z), m });
  if (kind === 'pistol') return [
    box(0.032, 0.036, 0.19, 0, 0.022, -0.02, 'metal'), box(0.03, 0.026, 0.16, 0, -0.008, -0.01, 'poly'),
    box(0.03, 0.11, 0.046, 0, -0.065, 0.055, 'grip', -0.24), box(0.008, 0.012, 0.02, 0, 0.046, -0.1, 'gold'),
    cyl(0.007, 0.03, 0, 0.022, -0.125), { ...box(0.026, 0.07, 0.03, 0, -0.06, 0.055, 'dark', -0.24), name: 'mag' },
  ];
  if (kind === 'smg') return [
    box(0.05, 0.075, 0.27, 0, 0, -0.02, 'metal'), box(0.054, 0.05, 0.12, 0, -0.008, -0.2, 'poly'),
    cyl(0.011, 0.1, 0, 0.012, -0.31), box(0.018, 0.05, 0.2, 0, -0.005, 0.2, 'dark'), box(0.04, 0.012, 0.06, 0, -0.03, 0.29, 'dark'),
    box(0.034, 0.1, 0.045, 0, -0.075, 0.07, 'grip', -0.3), { ...box(0.03, 0.17, 0.045, 0, -0.12, -0.08, 'dark', 0.08), name: 'mag' },
    box(0.03, 0.02, 0.03, 0, 0.05, -0.03, 'metal'), box(0.054, 0.012, 0.1, 0, 0.012, -0.2, 'gold'),
  ];
  if (kind === 'shotgun') return [
    box(0.05, 0.075, 0.2, 0, 0, 0.02, 'metal'), cyl(0.016, 0.55, 0, 0.018, -0.34), cyl(0.014, 0.42, 0, -0.016, -0.29, 'metal'),
    { ...cyl(0.024, 0.13, 0, -0.016, -0.3, 'poly'), name: 'pump' }, box(0.045, 0.09, 0.25, 0, -0.012, 0.24, 'poly'),
    box(0.034, 0.1, 0.045, 0, -0.07, 0.1, 'grip', -0.3), box(0.008, 0.012, 0.014, 0, 0.04, -0.6, 'gold'), box(0.046, 0.01, 0.16, 0, 0.042, 0.02, 'gold'),
  ];
  const ar = [
    box(0.055, 0.08, 0.34, 0, 0, 0, 'metal'), box(0.06, 0.066, 0.22, 0, 0.002, -0.27, 'poly'), box(0.062, 0.012, 0.2, 0, 0.038, -0.27, 'gold'),
    cyl(0.011, 0.2, 0, 0.01, -0.48), cyl(0.017, 0.06, 0, 0.01, -0.59, 'metal'), box(0.046, 0.088, 0.22, 0, -0.012, 0.27, 'poly'),
    box(0.05, 0.11, 0.035, 0, -0.03, 0.39, 'dark'), box(0.035, 0.1, 0.046, 0, -0.08, 0.1, 'grip', -0.35), box(0.03, 0.012, 0.32, 0, 0.046, -0.05, 'dark'),
    { ...box(0.034, 0.15, 0.064, 0, -0.105, -0.05, 'dark', 0.18), name: 'mag' },
  ];
  if (kind === 'dmr') return [
    ...ar.filter((p) => p.name === 'mag' ? false : true).map((p) => p), { ...box(0.03, 0.1, 0.06, 0, -0.085, -0.04, 'dark', 0.1), name: 'mag' },
    cyl(0.012, 0.22, 0, 0.01, -0.68), cyl(0.024, 0.26, 0, 0.088, -0.02, 'dark', 16), cyl(0.028, 0.05, 0, 0.088, -0.16, 'dark', 16),
    cyl(0.026, 0.008, 0, 0.088, 0.112, 'glass', 16), box(0.012, 0.03, 0.02, 0, 0.064, -0.08, 'metal'), box(0.012, 0.03, 0.02, 0, 0.064, 0.06, 'metal'),
  ];
  // red dot berbingkai terbuka: saat membidik, mata melihat lewat jendela (dulu kotak padat menutupi tengah layar)
  const S = 0.083;
  return [...ar,
    box(0.042, 0.007, 0.05, 0, S + 0.0185, -0.03, 'dark'), box(0.042, 0.007, 0.05, 0, S - 0.0185, -0.03, 'dark'),
    box(0.006, 0.044, 0.05, -0.018, S, -0.03, 'dark'), box(0.006, 0.044, 0.05, 0.018, S, -0.03, 'dark'),
    box(0.03, 0.01, 0.045, 0, 0.0585, -0.03, 'metal'),
    { g: new THREE.PlaneGeometry(0.03, 0.03).translate(0, S, -0.054), m: 'glass' },
    { g: new THREE.SphereGeometry(0.0018, 8, 6).translate(0, S, -0.054), m: 'dot' }];
}
export const SIGHT_Y = { pistol: 0.054, smg: 0.064, shotgun: 0.051, ar: 0.083, dmr: 0.088, sniper: 0.172, lmg: 0.163, revolver: 0.111, burst: 0.165, pdw: 0.145, dbs: 0.124 };
export const MUZZLE_Z = { pistol: -0.15, smg: -0.37, shotgun: -0.63, ar: -0.63, dmr: -0.8, sniper: -0.95, lmg: -0.8, revolver: -0.24, burst: -0.61, pdw: -0.34, dbs: -0.62 };

// Model dunia (tangan karakter, loot): satu geometri berwarna per verteks per jenis senjata. lod 1 = dekat (orang ketiga,
// lobi, panel loot), 2 = jauh (kerumunan bot, loot di tanah). Cadangan berantai: <jenis>_lod2 → <jenis>_lod1 → prosedural.
export function gunGeometry(kind, lod = 1) {
  const node = (lod >= 2 && glbNode(kind + '_lod2')) || glbNode(kind + '_lod1');
  const lg = node && lodGeometry(node);
  if (lg) return lg;
  return mergeGeometries(parts(kind).map(({ g, m }) => {
    const x = g.index ? g.toNonIndexed() : g.clone();
    x.deleteAttribute('uv');
    const c = new THREE.Color(MAT[m]), n = x.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    x.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return x;
  }));
}
function lodGeometry(lod) {
  { // model ringan Blender: warna verteks RGBA → RGB, posisi relatif ke asal simpul
    const geos = [];
    lod.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(lod.matrixWorld).invert();
    lod.traverse((m) => {
      if (!m.isMesh) return;
      let g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      if (g.index) g = g.toNonIndexed();
      g.deleteAttribute('normal'); g.computeVertexNormals(); // normal datar per segitiga (M4b: LOD diekspor dengan verteks dilas)
      const n = g.attributes.position.count, c = g.attributes.color, rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { rgb[i * 3] = c ? c.getX(i) : 0.3; rgb[i * 3 + 1] = c ? c.getY(i) : 0.3; rgb[i * 3 + 2] = c ? c.getZ(i) : 0.32; }
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      geos.push(g);
    });
    if (geos.length) return geos.length > 1 ? mergeGeometries(geos) : geos[0];
  }
  return null;
}

// ---------- Material orang pertama (PBR + detail prosedural) ----------
// Tiap mesh model Blender membawa atribut `vwx` (= TEXCOORD_0 di weapons.glb, lihat tools/blender/weapons.py finish()):
// x = oklusi ambien hasil bake, y = 1 di bidang bevel (tepi yang aus). Material dibuat dari NAMA material GLB; detailnya
// (butir logam, tekstur polimer, anyaman kain, serat kayu, aus tepi) dihitung di shader dari posisi ruang objek, jadi
// tanpa tekstur & tanpa UV. Warna dasar tetap dari GLB supaya ikon HUD (game/icons.js) dan model dunia tetap serasi.
const VM_VS_PARS = 'attribute vec2 vwx;\nvarying vec2 vWx;\nvarying vec3 vObjP;\nvarying vec3 vObjN;\n';
const VM_VS = '\n  vWx = vec2(vwx.x, 1.0 - vwx.y); vObjP = position; vObjN = normal;\n'; // glTF membalik sumbu V: aus = 1 − v
const VM_FS_PARS = `varying vec2 vWx;
varying vec3 vObjP;
varying vec3 vObjN;
uniform vec4 uVm; // x = aus tepi, y = tinggi tonjolan (m), z = frekuensi pola kain
uniform float uVmSh; // isi bahan gelap di tempat teduh 0..1 (VM_FS_LIGHT; hanya saat adegan view-model pemain digambar)
// vWx: x = oklusi ambien hasil bake (1 − x = cekungan → kotoran), y = aus kontinu 0..1 (bidang bevel × keterbukaan × titik panas)
float vmHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vmNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(vmHash(i), vmHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(vmHash(i + vec3(0.0, 1.0, 0.0)), vmHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(vmHash(i + vec3(0.0, 0.0, 1.0)), vmHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(vmHash(i + vec3(0.0, 1.0, 1.0)), vmHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float vmHeight(vec3 p) { // relief mikro per jenis bahan (0..1)
#if VM_KIND == 1
  return vmNoise(p * 620.0) * 0.55 + vmNoise(p * vec3(160.0, 160.0, 900.0)) * 0.45; // logam: butir + goresan memanjang laras
#elif VM_KIND == 2
  return vmNoise(p * 700.0); // polimer cetak
#elif VM_KIND == 3
  { vec3 q = p * 520.0; float d = min(length(fract(q) - 0.5), length(fract(q + 0.5) - 0.5)); // gagang: bintik stipple (kisi ±1,9 mm)
    return 0.25 * vmNoise(p * 460.0) + 0.75 * max(0.0, 1.0 - 2.4 * d); }
#elif VM_KIND == 4
  vec3 q = p * uVm.z; // kain: anyaman + kusut halus
  return 0.5 + 0.22 * (sin(q.x + q.y) * sin(q.z - q.y * 0.5) + sin(q.x * 0.5 - q.z) * sin(q.y + q.x * 0.3)) + 0.25 * (vmNoise(p * 110.0) - 0.5);
#elif VM_KIND == 5
  return vmNoise(p * vec3(90.0, 90.0, 7.0)) * 0.5 + 0.25 + 0.25 * sin(p.y * 300.0 + p.x * 120.0); // kayu: serat memanjang
#elif VM_KIND == 6
  return vmNoise(p * 420.0) * 0.6 + vmNoise(p * 1100.0) * 0.4; // kulit
#elif VM_KIND == 7
  { float u = abs(vObjN.z) > 0.6 ? p.y : p.z; // karet (bantalan popor, eyecup): rusuk ±4,5 mm melintang arah tekan
    return 0.5 + 0.42 * sin(u * 1400.0) + 0.08 * vmNoise(p * 900.0); }
#else
  return 0.5;
#endif
}
`;
const VM_FS_COLOR = `
  float vmN = vmNoise(vObjP * 140.0), vmWear = 0.0, vmDirt = 0.0;
#if VM_KIND == 1
  vmWear = uVm.x * smoothstep(0.35, 0.85, vWx.y * (0.3 + 1.2 * vmN));
#ifdef SF_GUN
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.61, 0.64), vmWear); // skin: butir logam diganti pola skin (hemat GPU)
#else
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + 0.24 * vmNoise(vObjP * 55.0)), vec3(0.6, 0.61, 0.64), vmWear); // tepi aus: logam telanjang
#endif
#elif VM_KIND == 2 || VM_KIND == 3 || VM_KIND == 7
  vmWear = uVm.x * smoothstep(0.45, 0.9, vWx.y * (0.3 + 1.1 * vmN));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.0 + 0.015, vmWear * 0.6);
#elif VM_KIND == 4
  diffuseColor.rgb *= 0.84 + 0.3 * vmHeight(vObjP);
#elif VM_KIND == 5
  { float wg = vmNoise(vObjP * vec3(90.0, 90.0, 7.0)), wl = 0.5 + 0.5 * sin(vObjP.y * 300.0 + wg * 9.0 + vObjP.x * 120.0);
    diffuseColor.rgb *= 0.7 + 0.32 * wg + 0.14 * wl; }
#elif VM_KIND == 6
  diffuseColor.rgb *= 0.9 + 0.2 * vmNoise(vObjP * 300.0);
#endif
#if VM_KIND == 1 || VM_KIND == 2 || VM_KIND == 3 || VM_KIND == 5 || VM_KIND == 7
  vmDirt = smoothstep(0.3, 0.85, 1.0 - vWx.x) * (0.55 + 0.45 * vmN); // kotoran mengendap di cekungan: lebih gelap & lebih kasar
  diffuseColor.rgb *= 1.0 - 0.38 * vmDirt;
#endif
`;
const VM_FS_ROUGH = `
#if VM_KIND == 1 && !defined(SF_GUN)
  roughnessFactor = mix(roughnessFactor * (0.78 + 0.44 * vmNoise(vObjP * 260.0)), 0.22, vmWear);
#elif VM_KIND == 2 || VM_KIND == 3 || VM_KIND == 7
  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.6, vmWear);
#endif
  roughnessFactor = min(1.0, roughnessFactor + 0.3 * vmDirt);
`;
const VM_FS_BUMP = `
#if VM_KIND > 0
  { // relief dari turunan layar (tanpa peta normal); skin senjata memakai reliefnya sendiri (ukiran, sisik, anyaman)
#ifdef SF_GUN
    float bh = sfHgt >= 0.0 ? sfHgt * 0.00022 : 0.0;
#else
    float bh = vmHeight(vObjP) * uVm.y;
#endif
    vec3 bsx = dFdx(-vViewPosition), bsy = dFdy(-vViewPosition), br1 = cross(bsy, normal), br2 = cross(normal, bsx);
    float bdet = dot(bsx, br1);
    normal = normalize(abs(bdet) * normal - sign(bdet) * (dFdx(bh) * br1 + dFdy(bh) * br2));
  }
#endif
`;
const VM_FS_LIGHT = `
  { float vmAo = vWx.x, vmD = mix(1.0, vmAo, 0.5);
    reflectedLight.indirectDiffuse *= vmAo; reflectedLight.indirectSpecular *= mix(1.0, vmAo, 0.85);
#if NUM_HEMI_LIGHTS > 0 && !defined(VM_GLASS) && !defined(SF_GUN)
    if (uVmSh > 0.0) { // bahan gelap tidak jadi siluet di tempat teduh (uVmSh 0 di matahari → 1 di teduh): isi belahan langit/tanah +
      // tepi fresnel berwarna langit (dinormalkan ke luminans langit 1). Gelap = kanal terbesar albedo, bukan luminans → warna jenuh
      // tidak ikut; isi diwarnai albedo dengan luminans tetap → kayu/merah tidak bergeser ke ungu; AO bake separuh. Skin (SF_GUN) tetap
      vec3 vmC = diffuseColor.rgb; float vmL = dot(vmC, vec3(0.2126, 0.7152, 0.0722));
      float vmDk = uVmSh * (1.0 - smoothstep(0.04, 0.14, max(vmC.r, max(vmC.g, vmC.b))));
      float vmSl = max(dot(hemisphereLights[0].skyColor, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
      vec3 vmSky = hemisphereLights[0].skyColor / vmSl, vmGnd = hemisphereLights[0].groundColor / vmSl;
      reflectedLight.indirectDiffuse += vmDk * 0.048 * mix(1.0, vmAo, 0.5) * mix(vmGnd, vmSky, 0.5 + 0.5 * dot(geometryNormal, hemisphereLights[0].direction)) * (vmC + 0.01) / (vmL + 0.01);
      reflectedLight.indirectSpecular += vmDk * 0.1 * mix(1.0, vmAo, 0.85) * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 4.0) * vmSky; }
#endif
    reflectedLight.directDiffuse *= vmD; reflectedLight.directSpecular *= vmD; }
`;
const VM_FS_GLASS = `
#ifdef VM_GLASS
  { // lensa optik: pantulan berlapis kebiruan, makin landai makin memantul
    float gf = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
    totalSpecular *= vec3(0.75, 0.9, 1.25);
    float ga = clamp(diffuseColor.a + (1.0 - diffuseColor.a) * (0.8 * gf + max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b)), 0.0, 1.0);
    outgoingLight = (totalDiffuse * diffuseColor.a + totalSpecular + totalEmissiveRadiance) / max(ga, 1e-3);
    diffuseColor.a = ga;
  }
#endif
`;
// ---------- Skin (game/skinfx.js) ----------
// Senjata: define SF_GUN = nomor skin, SF_CLS = kelas bahan → warna/logam/kekasaran/pendar/relief/pernis diganti SEBELUM
// butir & aus tepi material orang pertama dihitung (tepi yang aus tetap memperlihatkan logam). Lengan: define SF_CHARFX =
// pola skin karakter. Uniform bersama: uSfT (waktu animasi), uSfG (efek view-model: pendar, panas, kilat, sapuan).
const VM_SKIN_PARS = '\n#ifdef SF_GUN\n' + GUN_SKIN_GLSL + '#endif\n#ifdef SF_CHARFX\n' + SKIN_COMMON + CHAR_SLEEVE_GLSL + '#endif\n';
const VM_SKIN_COLOR = `
#ifdef SF_GUN
  float sfMetal = -1.0, sfRough = -1.0, sfHgt = -1.0, sfCoat = -1.0; vec3 sfEmis = vec3(0.0);
  { vec3 sfC = diffuseColor.rgb; float sfV = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    sfGun(SF_CLS, vObjP, normalize(vObjN), sfV, sfC, sfMetal, sfRough, sfEmis, sfHgt, sfCoat); diffuseColor.rgb = sfC; }
#endif
#ifdef SF_CHARFX
  vec3 sfEmis = vec3(0.0);
  diffuseColor.rgb = sfSleeve(SF_CHARFX, vObjP, normalize(vObjN), diffuseColor.rgb, sfEmis);
#endif
`;
const VM_SKIN_ROUGH = '\n#ifdef SF_GUN\n  if (sfRough >= 0.0) roughnessFactor = mix(sfRough, 0.22, vmWear * step(float(VM_KIND), 1.5));\n#endif\n';
const VM_SKIN_METAL = '\n#ifdef SF_GUN\n  if (sfMetal >= 0.0) metalnessFactor = sfMetal;\n#endif\n';
const VM_SKIN_EMIS = '\n#if defined(SF_GUN) || defined(SF_CHARFX)\n  totalEmissiveRadiance += sfEmis;\n#endif\n';
const VM_SKIN_COAT = '\n#if defined(SF_GUN) && defined(USE_CLEARCOAT)\n  material.clearcoat *= sfCoat >= 0.0 ? sfCoat : 1.0;\n#endif\n'; // pernis hanya di bagian yang diminta skin
// uSfG view-model senjata pemain: x = pendar (isi ulang/periksa/cabut), y = panas tembakan, z = kilat tembakan, w = posisi
// sapuan cahaya (z ruang senjata, m; −99 = tidak ada). Model dunia memakai SF_G0 (selalu diam).
const VM_G = { value: new THREE.Vector4(0, 0, 0, -99) }, SF_G0 = { value: new THREE.Vector4(0, 0, 0, -99) };
export { SF_G0 };
// kind: 1 logam · 2 polimer · 3 gagang berbintik · 4 kain · 5 kayu · 6 kulit · 7 karet berusuk; wear = aus tepi; bump = tinggi relief (m); env = pantulan
const VM_LOOK = {
  // logam: albedo = F0 (baja ±0,25–0,4); warna GLB terlalu gelap untuk logam murni → warna sendiri
  // 'metal' = baja telanjang (laras, bolt); 'dark' = lapisan hitam (anodis/fosfat): setengah logam supaya tetap merespons
  // matahari secara difus dan tidak sekadar memantulkan birunya langit
  metal: { color: '#8b9099', metalness: 0.9, roughness: 0.36, kind: 1, wear: 0.9, bump: 0.00003, env: 1.0 },
  dark: { color: '#3d4046', metalness: 0.55, roughness: 0.5, kind: 1, wear: 0.9, bump: 0.00003, env: 0.9 },
  gold: { metalness: 1, roughness: 0.3, kind: 1, wear: 0.25, bump: 0.00002, env: 1.1 },
  canister: { metalness: 0.8, roughness: 0.42, kind: 1, wear: 0.5, bump: 0.00003, env: 0.9 },
  poly: { metalness: 0, roughness: 0.6, kind: 2, wear: 0.35, bump: 0.00007, env: 0.5 },
  olive: { metalness: 0, roughness: 0.66, kind: 2, wear: 0.3, bump: 0.00007, env: 0.45 },
  yellow: { metalness: 0, roughness: 0.5, kind: 2, wear: 0.3, bump: 0.00004, env: 0.5 },
  red: { metalness: 0, roughness: 0.5, kind: 2, wear: 0.2, bump: 0.00004, env: 0.5 },
  grip: { metalness: 0, roughness: 0.84, kind: 3, wear: 0.15, bump: 0.00026, env: 0.3 },
  wood: { metalness: 0, roughness: 0.42, kind: 5, wear: 0, bump: 0.00005, env: 0.55 },
  glove: { metalness: 0, roughness: 0.82, kind: 4, wear: 0, bump: 0.00022, env: 0.25, weave: 1500 },
  sleeve: { metalness: 0, roughness: 0.9, kind: 4, wear: 0, bump: 0.0003, env: 0.2, weave: 1250 },
  cuff: { metalness: 0.25, roughness: 0.55, kind: 4, wear: 0, bump: 0.00022, env: 0.6, weave: 1900 },
  skin: { metalness: 0, roughness: 0.56, kind: 6, wear: 0, bump: 0.00005, env: 0.35 },
  steel: { color: '#a3a8b0', metalness: 0.95, roughness: 0.26, kind: 1, wear: 0.4, bump: 0.00002, env: 1.1 }, // v6: baut, mahkota laras
  rubber: { color: '#1d1e21', metalness: 0, roughness: 0.92, kind: 7, wear: 0.05, bump: 0.00022, env: 0.12 }, // v6: eyecup, bantalan
};
const VM_MATS = new Map();
// isi bahan gelap di tempat teduh (uVmSh, VM_FS_LIGHT), dipakai bersama semua material orang pertama. Diisi adegan view-model
// pemain tepat sebelum digambar dan dinolkan sesudahnya → etalase lobi & gambar kecil skin (material yang sama) tidak ikut
const VM_SH = { value: 0 };
function vmPatch(m, L) {
  const U = { uVm: { value: new THREE.Vector4(L.wear || 0, L.bump || 0, L.weave || 1400, 0) } };
  m.defines = Object.assign(m.defines || {}, { VM_KIND: L.kind || 0 });
  if (L.glass) m.defines.VM_GLASS = '';
  if (L.gunSkin) { m.defines.SF_GUN = L.gunSkin; m.defines.SF_CLS = L.cls; }
  m.userData.vm = U;
  m.userData.vmL = L;
  // stensil: tidak digambar di dalam lingkaran lensa optik berperbesaran (lensa menulis stensil 1 lebih dulu)
  m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc;
  m.userData.env0 = m.envMapIntensity;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.uniforms.uVmSh = VM_SH;
    sh.uniforms.uSfT = SF_U.uSfT; sh.uniforms.uSfG = VM_G; sh.uniforms.uSfK = VM_K; // skin (lengan bisa berganti pola tanpa material baru); uSfK = animasi kill
    sh.vertexShader = VM_VS_PARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VM_VS);
    sh.fragmentShader = VM_FS_PARS + VM_SKIN_PARS + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + VM_SKIN_COLOR + VM_FS_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + VM_FS_ROUGH + VM_SKIN_ROUGH)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + VM_SKIN_METAL + '\n#if VM_KIND == 1\n  metalnessFactor = mix(metalnessFactor, 1.0, vmWear);\n#endif\n')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + VM_SKIN_EMIS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + VM_FS_BUMP)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + VM_SKIN_COAT)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + VM_FS_LIGHT)
      .replace('#include <opaque_fragment>', VM_FS_GLASS + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'vm8';
  return m;
}
// material orang pertama untuk satu nama material GLB (dipakai bersama semua senjata & tangan)
function vmMaterial(name, src) {
  if (VM_MATS.has(name)) return VM_MATS.get(name);
  let m;
  if (name === 'dot') m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.5, 0.25) }); // titik bidik: HDR → berpendar (bloom)
  else if (name === 'lens') { // kaca optik berlapis (objektif, okuler pratinjau): lebih gelap & lebih memantul dari kaca biasa
    m = vmPatch(new THREE.MeshStandardMaterial({ color: '#2a1838', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 2.2 }), { kind: 0, glass: true });
  } else if (name === 'glass') {
    m = vmPatch(new THREE.MeshStandardMaterial({ color: '#0c1622', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 2.4 }), { kind: 0, glass: true });
  } else {
    const L = VM_LOOK[name] || { metalness: src && src.metalness !== undefined ? src.metalness : 0.1, roughness: src && src.roughness !== undefined ? src.roughness : 0.6, kind: 2, wear: 0.3, bump: 0.00005, env: 0.5 };
    const col = L.color ? new THREE.Color(L.color) : src && src.color ? src.color.clone() : new THREE.Color('#777777');
    m = new THREE.MeshStandardMaterial({ color: col, metalness: L.metalness, roughness: L.roughness, envMapIntensity: L.env });
    vmPatch(m, L);
  }
  m.name = name;
  VM_MATS.set(name, m);
  return m;
}
// ---------- Lensa optik (v6): retikel + eye-box di ruang sudut layar ----------
// Cakram di pusat lensa okuler (bidang jendela untuk holografik), digambar di pass view-model (ikut bloom & tonemap).
// Retikel dihitung dari gl_FragCoord: p = (piksel − pusat layar) / piksel-per-mrad kamera DUNIA (uFovT = tan(fov/2)), jadi
// selalu di pusat layar = arah peluru, tajam di resolusi apa pun (lebar garis ≥ 1,2 px, AA dari fwidth), dan 8× bersifat
// FFP (ukuran mil tetap di dunia). Eye-box: pusat & jari-jari lensa di layar dihitung di vertex shader; lensa bergeser dari
// pusat layar (ayunan, sentakan, gerak) → sabit bayangan di sisi berlawanan. Lensa berperbesaran (s2/s4/s8) menulis stensil 1
// lebih dulu (renderOrder −50) → semua bahan view-model (stensil ≠ 1) tidak digambar di dalam lingkaran lensa: yang terlihat
// di situ hanya dunia ber-zoom + retikel.
const LENS_VS = `uniform vec2 uRes; uniform float uLensR; uniform vec2 uWin;
varying vec2 vCen; varying float vRad; varying vec2 vLoc;
void main() {
  vec4 c = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec4 e = projectionMatrix * modelViewMatrix * vec4(uLensR, 0.0, 0.0, 1.0);
  vCen = (c.xy / c.w * 0.5 + 0.5) * uRes;
  vRad = length((e.xy / e.w * 0.5 + 0.5) * uRes - vCen);
  vLoc = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const LENS_FS = `uniform vec2 uRes; uniform float uFovT, uAds, uK, uMag, uSun, uLensR, uRs; uniform int uRet; uniform vec3 uIll; uniform vec2 uWin;
varying vec2 vCen; varying float vRad; varying vec2 vLoc;
float px; // 1 piksel dalam mrad
float seg(vec2 p, vec2 a, vec2 b, float w) { // garis a→b selebar w (mrad), AA 1 piksel
  vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float d = length(pa - ba * h); w = max(w, 1.2 * px);
  return 1.0 - smoothstep(w * 0.5 - px * 0.6, w * 0.5 + px * 0.6, d);
}
float dotm(vec2 p, vec2 c, float r) { r = max(r, 1.1 * px); return 1.0 - smoothstep(r - px * 0.7, r + px * 0.7, length(p - c)); }
float ring(vec2 p, float r, float w) { w = max(w, 1.2 * px); return 1.0 - smoothstep(w * 0.5 - px * 0.6, w * 0.5 + px * 0.6, abs(length(p) - r)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 sc = uRes * 0.5;
  float ppm = (uRes.y * 0.5) / uFovT * 0.001; // piksel per mrad (kamera dunia)
  px = 1.0 / ppm;
  px /= uRs; // retikel 2×/4× diperbesar uRs kali (terbaca di layar); 1×/8× tetap mil sungguhan
  vec2 p = (gl_FragCoord.xy - sc) * px; // satuan retikel (mrad × 1/uRs), +y atas
  float blk = 0.0, ill = 0.0; // retikel hitam / berpendar
#ifndef LENS_DEPTH
  if (uRet == 0) { // titik merah 1×: titik + halo
    ill = dotm(p, vec2(0.0), 1.1);
    ill = max(ill, 0.35 * exp(-length(p) / max(2.6 * px, 0.9)));
  } else if (uRet == 1) { // holografik: cincin terputus 4 kuadran + chevron
    float a = abs(atan(p.y, p.x)), g = min(min(abs(a), abs(a - 1.5708)), abs(a - 3.14159));
    ill = ring(p, 17.0, 0.9) * smoothstep(0.10, 0.16, g);
    ill = max(ill, seg(p, vec2(0.0), vec2(-2.4, -2.4), 0.55));
    ill = max(ill, seg(p, vec2(0.0), vec2(2.4, -2.4), 0.55));
    ill = max(ill, dotm(p, vec2(0.0, 0.0), 0.45));
  } else if (uRet == 2) { // 2×: tapal kuda + titik + 3 tanda jatuh peluru
    float a = atan(p.x, -p.y);
    ill = ring(p, 13.0, 1.2) * smoothstep(0.58, 0.66, abs(a));
    ill = max(ill, dotm(p, vec2(0.0), 0.9));
    blk = 0.7 * max(ring(p, 13.0, 2.3) * smoothstep(0.55, 0.64, abs(a)), dotm(p, vec2(0.0), 1.6)); // alas gelap: retikel terbaca di latar terang
    for (int i = 1; i <= 3; i++) { float y = -3.4 * float(i), w = 2.4 - 0.5 * float(i); ill = max(ill, seg(p, vec2(-w, y), vec2(w, y), 0.55)); }
  } else if (uRet == 3) { // 4×: chevron berpendar + tangga mil + kurung jarak (hitam)
    ill = max(seg(p, vec2(0.0), vec2(-2.6, -3.1), 0.6), seg(p, vec2(0.0), vec2(2.6, -3.1), 0.6));
    blk = seg(p, vec2(0.0, -4.5), vec2(0.0, -18.0), 0.4);
    for (int i = 1; i <= 5; i++) { float y = -2.6 * float(i) - 2.0, w = 0.7 + 0.5 * float(i); blk = max(blk, seg(p, vec2(-w, y), vec2(w, y), 0.35)); }
    blk = max(blk, seg(p, vec2(-30.0, 0.0), vec2(-4.5, 0.0), 0.5));
    blk = max(blk, seg(p, vec2(4.5, 0.0), vec2(30.0, 0.0), 0.5));
    blk = max(blk, seg(p, vec2(-8.0, 1.2), vec2(-8.0, -1.2), 0.3));
    blk = max(blk, seg(p, vec2(8.0, 1.2), vec2(8.0, -1.2), 0.3));
    blk = max(blk, seg(p, vec2(0.0, 4.0), vec2(0.0, 30.0), 0.5));
  } else { // 8×: pohon mil (FFP)
    blk = max(seg(p, vec2(-10.0, 0.0), vec2(10.0, 0.0), 0.12), seg(p, vec2(0.0, -10.0), vec2(0.0, 10.0), 0.12));
    for (int i = -10; i <= 10; i++) { if (i == 0) continue; float f = float(i), L = (i - 5 * (i / 5)) == 0 ? 0.55 : 0.3;
      blk = max(blk, seg(p, vec2(f, -L), vec2(f, L), 0.09)); blk = max(blk, seg(p, vec2(-L, f), vec2(L, f), 0.09)); }
    blk = max(blk, seg(p, vec2(-60.0, 0.0), vec2(-12.0, 0.0), 0.9));
    blk = max(blk, seg(p, vec2(12.0, 0.0), vec2(60.0, 0.0), 0.9));
    blk = max(blk, seg(p, vec2(0.0, 12.0), vec2(0.0, 60.0), 0.9));
    blk = max(blk, seg(p, vec2(0.0, -12.0), vec2(0.0, -60.0), 0.9));
    for (int r = 1; r <= 4; r++) for (int k = -4; k <= 4; k++) { if (abs(k) > r || k == 0) continue;
      blk = max(blk, dotm(p, vec2(float(k) * 1.0, -2.0 * float(r)), 0.12)); }
    ill = dotm(p, vec2(0.0), 0.16);
  }
#endif
  // lensa: koordinat relatif cakram & eye-box. Optik berperbesaran: cakram = lensa jernih (r < RIN) + bibir eyecup karet
  // yang dilukis di sini (RIN..1), supaya tepinya halus dan tidak hitam rata; rumah okuler asli tertutup stensil cakram.
  vec2 q = (gl_FragCoord.xy - vCen) / max(vRad, 1.0), e = (vCen - sc) / max(vRad, 1.0);
  float r = length(q), shade = 0.0, rim = 0.0;
  const float RIN = 0.84;
  if (uMag > 0.5) {
    float clearR = mix(0.35, 1.0, uAds * uAds) * RIN;
    shade = smoothstep(clearR * 0.80, clearR * 1.02, length(q + e * uK)); // bayangan eye-box (sabit di sisi berlawanan)
    shade = max(shade, smoothstep(RIN * 0.955, RIN, r));                   // tepi lensa menghitam ke bibir eyecup
    shade = max(shade, 0.34 * smoothstep(RIN * 0.55, RIN * 0.98, r));      // vinyet lembut menuju tepi
    rim = smoothstep(RIN - 0.004, RIN + 0.004, r);
  }
#ifdef LENS_DEPTH
  // pass kedalaman: bagian buram (bayangan eye-box, bibir eyecup) dicatat sebagai senjata orang pertama, supaya kabut,
  // sinar matahari, dan AO di post-processing tidak menembusnya; daerah jernih tetap berkedalaman dunia
  if (max(shade, rim) < 0.75) discard;
  gl_FragColor = vec4(0.0);
#else
  vec3 col = vec3(0.012, 0.016, 0.02); float a = uMag > 0.5 ? 0.05 : 0.03;          // lapisan anti-pantul tipis
  float rl = r / RIN;
  float fr = smoothstep(0.90, 0.94, rl) * (1.0 - smoothstep(0.94, 0.975, rl)) * uMag * 0.5; // pinggiran kromatik tipis
  col = mix(col, rl < 0.94 ? vec3(0.5, 0.15, 0.55) : vec3(0.15, 0.5, 0.25), fr); a = max(a, fr * 0.25);
  float dust = step(0.9985, hash(floor(vLoc * 9000.0))) * 0.25;                       // debu samar
  a = max(a, dust * (1.0 - r));
  float gl = uSun * (1.0 - r * 0.6);                                                  // kabut silau (matahari di depan)
  col = mix(col, vec3(1.0, 0.92, 0.78) * 2.0, gl); a = max(a, gl);
  float sr = uAds * (1.0 - shade); // retikel hanya terlihat di daerah jernih
  col = mix(col, vec3(0.0), blk * sr); a = max(a, blk * sr * 0.95);
  col = mix(col, uIll, ill * sr); a = max(a, ill * sr);
  col = mix(col, vec3(0.0), shade); a = max(a, shade);
  if (rim > 0.0) { // bibir eyecup: penampang membulat, terang langit dari atas, pantulan tanah samar dari bawah, alur karet
    float t = clamp((r - RIN) / (1.0 - RIN), 0.0, 1.0), up = q.y / max(r, 1e-4);
    float prof = sin(t * 3.14159);                                   // 0 di kedua tepi, 1 di punggung bibir
    float nz = prof, nr = (t - 0.5) * 2.0;                           // normal kasar: ke mata di punggung, radial di tepi
    float sky = clamp(0.5 + 0.5 * up * (0.35 + 0.65 * nr), 0.0, 1.0);
    vec3 rc = vec3(0.011, 0.011, 0.011) + vec3(0.036, 0.035, 0.033) * sky * (0.35 + 0.65 * nz);
    rc += vec3(0.060, 0.058, 0.054) * pow(clamp(up, 0.0, 1.0), 3.0) * smoothstep(0.50, 0.66, t) * (1.0 - smoothstep(0.70, 0.86, t)); // kilau tipis di punggung atas
    rc += vec3(0.012, 0.010, 0.007) * clamp(-up, 0.0, 1.0) * nz;     // pantulan tanah
    rc *= 1.0 - 0.45 * (smoothstep(0.28, 0.31, t) * (1.0 - smoothstep(0.33, 0.36, t))); // alur
    rc *= 0.55 + 0.45 * smoothstep(0.0, 0.22, t);                    // gelap di tepi dalam (bayangan ke lensa)
    rc *= 1.0 - 0.6 * smoothstep(0.86, 1.0, t);                      // tepi luar membulat menjauh
    float ao = 1.0 - smoothstep(1.0 - 1.5 / max(vRad, 1.0), 1.0, r); // tepi luar: AA ±1,5 piksel
    col = mix(col, rc, rim); a = mix(a, ao, rim);
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}`;
const LENS_RET = { rds: 0, holo: 1, s2: 2, s4: 3, s8: 4 };
const LENS_RS = { s2: 2.6, s4: 2.4 }; // skala retikel di layar (2×/4×: retikel mil asli hanya ±5–14 px di 720p)
const LENS_ILL = { rds: [6, 0.25, 0.12], holo: [5, 0.5, 0.15], s2: [3.2, 0.25, 0.12], s4: [3.2, 0.3, 0.1], s8: [3.2, 0.2, 0.1] };
// material lensa okuler satu optik (dibuat per pemasangan; uniform diisi update())
function lensMaterial(id, lensR, win) {
  const mag = id === 's2' || id === 's4' || id === 's8';
  const U = { uRes: { value: new THREE.Vector2(1280, 720) }, uFovT: { value: 0.5 }, uAds: { value: 0 }, uK: { value: id === 's2' ? 0.8 : id === 's4' ? 1.5 : 2.2 }, uMag: { value: mag ? 1 : 0 }, uRs: { value: LENS_RS[id] || 1 },
    uSun: { value: 0 }, uLensR: { value: lensR }, uRet: { value: LENS_RET[id] | 0 }, uIll: { value: new THREE.Vector3(...(LENS_ILL[id] || LENS_ILL.rds)) }, uWin: { value: new THREE.Vector2(...(win || [0, 0])) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: LENS_VS, fragmentShader: LENS_FS, transparent: !mag, depthWrite: false });
  if (mag) { // digambar paling awal (bukan antrian transparan) dengan campuran alfa manual, menulis stensil 1
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
  }
  m.userData.lens = { id, mag };
  if (mag) m.userData.depth = new THREE.ShaderMaterial({ uniforms: U, defines: { LENS_DEPTH: '' }, vertexShader: LENS_VS, fragmentShader: LENS_FS, colorWrite: false }); // lihat LENS_DEPTH
  return m;
}
const maskMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false }), _rs = new THREE.Vector2()
const backMat = new THREE.MeshBasicMaterial({ color: 0x000000, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc }); // tidak digambar di dalam cakram pandang
// geometri ringan optik (LOD1, warna verteks) untuk loot x_s2/4/8; null bila tidak ada di GLB
export function opticGeometry(id) {
  const n = glbNode('opt_' + id + '_lod1');
  if (!n) return null;
  return lodGeometry(n);
}
// ---------- Perakitan senjata (pratinjau, ikon, view-model) ----------
// titik kerja senjata dari GLB (ruang senjata, glTF): moncong, garis bidik pisir besi, telapak kiri & kanan, titik pasang optik
export function gunPoints(kind) {
  const P = (n) => nodeLocal(kind + '_' + n, kind);
  const w = weaponMeta(kind);
  return { muzzle: P('muzzle'), sight: P('sight'), guard: P('guard'), handR: w && w.handR ? new THREE.Vector3(...w.handR) : new THREE.Vector3(0.026, 0.004, 0.01), optic: P('optic'), eject: P('eject'), charge: P('charge') };
}
// titik mata optik `id` relatif titik pasangnya (dari node opt_<id>_eye)
function opticEye(id) { return nodeLocal('opt_' + id + '_eye', 'opt_' + id); }
// kloning optik di titik pasang senjata: grup { root, ring, lensMesh } (lensMesh = kaca okuler; vm: material shader)
function cloneOptic(kind, id, lensMat) {
  const src = glbNode('opt_' + id), mount = nodeLocal(kind + '_optic', kind), eye = opticEye(id), meta = opticMeta(id);
  if (!src || !mount || !eye) return null;
  const root = new THREE.Group();
  root.name = 'optic_' + id;
  root.position.copy(mount);
  const body = dressVm(src.clone(true), false); body.position.set(0, 0, 0); body.updateMatrix(); root.add(body);
  let ring = null;
  const rs = glbNode('opt_' + id + '_ring');
  if (rs) { ring = dressVm(rs.clone(true), true); ring.userData.q0 = ring.quaternion.clone(); root.add(ring); }
  const lensR = meta ? meta.lensR : 0.014, win = meta && meta.win;
  const g = win ? new THREE.PlaneGeometry(win[0], win[1]) : new THREE.CircleGeometry(lensR, 96);
  const lensMesh = new THREE.Mesh(g, lensMat || vmMaterial('lens'));
  lensMesh.position.copy(eye); lensMesh.frustumCulled = false; lensMesh.name = 'optic_eye';
  root.add(lensMesh);
  return { root, body, ring, lensMesh, eye: eye.clone().add(mount), id, meta };
}
// senjata utuh (badan + bagian bergerak + BUIS yang sesuai + optik) dengan material orang pertama, untuk pratinjau & ikon.
// opts.optic: id optik / null (tanpa) / undefined (optik bawaan senjata)
export function assembleGun(kind, opts = {}) {
  if (!GLB) return null;
  const optic = opts.optic === undefined ? OPTIC_DEFAULT[kind] || null : opts.optic;
  const g = new THREE.Group();
  for (const o of GLB.root.children) {
    if (!(o.name === kind || o.name.startsWith(kind + '_')) || /_lod\d$/.test(o.name) || /_(muzzle|sight|guard|optic|eject|charge|port)$/.test(o.name)) continue;
    if (o.name === kind + (optic ? '_buis_up' : '_buis_dn')) continue;
    g.add(dressVm(o.clone(true), false));
  }
  if (optic) { const O = cloneOptic(kind, optic); if (O) g.add(O.root); }
  return g.children.length ? g : null;
}
// ---------- Skin: varian material & lengan ----------
// varian ber-skin dari material orang pertama untuk bagian senjata; kelas bahan dari NAMA material GLB (lihat GUN_SKIN_GLSL):
// 1 logam telanjang · 4 logam berlapis · 2 polimer · 3 karet/gagang · 5 kayu · 9 aksen. Kaca, titik bidik, kain & kulit
// dikembalikan apa adanya. Satu varian per (nama material, nomor skin), dipakai bersama. coat = skin berpernis →
// MeshPhysicalMaterial dengan lapisan bening (kadarnya per piksel dari shader skin).
const VM_CLS = { metal: 1, steel: 1, dark: 4, canister: 4, gold: 9, poly: 2, olive: 2, yellow: 2, red: 2, grip: 3, rubber: 3, wood: 5 };
export function vmSkinned(base, skin, coat = false) {
  const L0 = base && base.userData && base.userData.vmL, nm = base && base.name;
  if (!skin || !L0 || !VM_CLS[nm]) return base;
  const key = nm + '#' + skin;
  if (VM_MATS.has(key)) return VM_MATS.get(key);
  const P = { color: base.color.clone(), metalness: base.metalness, roughness: base.roughness, envMapIntensity: base.envMapIntensity };
  const m = coat ? new THREE.MeshPhysicalMaterial({ ...P, clearcoat: 1, clearcoatRoughness: 0.07 }) : new THREE.MeshStandardMaterial(P);
  vmPatch(m, { ...L0, wear: (L0.wear || 0) * 0.3, gunSkin: skin, cls: VM_CLS[nm] });
  m.userData.env0 = base.userData.env0;
  m.name = nm;
  VM_MATS.set(key, m);
  return m;
}
// warna & pola lengan orang pertama mengikuti skin karakter: { sleeve, glove, cuff (hex), fx (nomor pola, 0 = polos),
// cuffGlow (hex pendar manset, opsional) }; tanpa argumen = bawaan
export function setVmArms(o = {}) {
  for (const nm of ['sleeve', 'glove', 'cuff']) {
    const m = VM_MATS.get(nm);
    if (!m) continue;
    if (!m.userData.color0) m.userData.color0 = m.color.clone();
    if (o[nm]) m.color.set(o[nm]); else m.color.copy(m.userData.color0);
  }
  const cf = VM_MATS.get('cuff');
  if (cf) { if (o.cuffGlow) cf.emissive.set(o.cuffGlow).multiplyScalar(1.6); else cf.emissive.setRGB(0, 0, 0); }
  const sl = VM_MATS.get('sleeve'), fx = o.fx | 0;
  if (sl && (sl.defines.SF_CHARFX | 0) !== fx) { if (fx) sl.defines.SF_CHARFX = fx; else delete sl.defines.SF_CHARFX; sl.needsUpdate = true; }
}
// ---------- Efek skin senjata pemain (diisi game/skins.js applyEquipped) ----------
// tracer / flash: warna HDR [r, g, b] pelacak & kilatan moncong; flame: nyala moncong beranimasi (createSkinFlame);
// glow: pakai pendar isi ulang/periksa/cabut; cue(ev): bunyi 'equip' | 'inspect' | 'reload' (game/audio.js). null = pabrik.
// hook(ev, p, kind): kait efek berbentuk (game/fxlib.js; 'casing' → true = selongsong diganti kartu bertema); brass: warna selongsong
const SKIN = { v: 0, tracer: null, flash: null, flame: null, glow: false, cue: null, killAnim: false, color: null, hook: null, brass: null };
export function setSkinFx(o) { Object.assign(SKIN, { tracer: null, flash: null, flame: null, glow: false, cue: null, killAnim: false, color: null, hook: null, brass: null }, o || {}); SKIN.v++; }
// pendar view-model dari luar pertandingan (etalase lobi memakai material yang sama): glow, panas, kilat, posisi sapuan
export function setVmGlow(x, y, z, w) { VM_G.value.set(x, y, z, w); }
// ---------- Animasi kill di senjata (pengganti spanduk kill, 24 Nov) ----------
// Skin beranimasi (th.killAnim) bereaksi saat pemain kill: uSfK view-model (skinfx.js GUN_SKIN_GLSL) = x amplop denyut 0→1→0
// (naik 0,12 dtk, turun ±1,1 dtk), y sapuan pegangan → moncong 0..1 (0,35 dtk), z beruntun (min(n,5) − 1) / 4, w fase acak.
// Nyala moncong membesar ±2,2× selama ±0,5 dtk; mulai kill ke-3 cangkang aditif menyelubungi senjata ±1,5 dtk; senjata
// berselebrasi singkat lewat pegas (hanya bila tidak membidik/menembak/beraksi). Lumpuhkan = denyut setengah, tanpa gerak.
// killPulse dipanggil game/killfx.js (pertandingan) & lobby.js (etalase); killAnimTick sekali per frame (view-model / lobi).
const VM_K = { value: new THREE.Vector4(0, 0, 0, 0) };
const KILL = { t: 9, n: 1, str: 1, ph: 0, move: false, shell: false };
export function killPulse(n = 1, knock = false) { Object.assign(KILL, { t: 0, n: Math.max(1, n | 0), str: knock ? 0.5 : 1, ph: Math.random() * 6.283, move: !knock, shell: !knock && n >= 3 }); }
export function killAnimTick(dt) { // → pengali ukuran nyala moncong (1 = biasa)
  const t = (KILL.t += dt);
  if (t > 1.6) { VM_K.value.x = 0; return 1; }
  const a = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 1.1), e = a * a * (3 - 2 * a);
  VM_K.value.set(e * KILL.str, Math.min(1, t / 0.35), (Math.min(5, KILL.n) - 1) / 4, KILL.ph);
  return t < 0.5 ? 1 + 1.2 * KILL.str * Math.sin(Math.PI * t / 0.5) : 1;
}
// selubung (kill ke-3+): salinan permukaan senjata dikembangkan menurut normal, fresnel tajam, aditif; satu material bersama
const SHELL_U = { uExp: { value: 0.0035 }, uC: { value: new THREE.Color() }, uI: { value: 0 }, uT: SF_U.uSfT };
const shellMat = new THREE.ShaderMaterial({ uniforms: SHELL_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'uniform float uExp; varying vec3 vN; varying vec3 vV;\nvoid main() { vec4 mv = modelViewMatrix * vec4(position + normal * uExp, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 uC; uniform float uI, uT; varying vec3 vN; varying vec3 vV;\nvoid main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float w = 0.7 + 0.3 * sin(uT * 22.0 + vV.y * 260.0 + vV.x * 90.0); gl_FragColor = vec4(uC * (f * w * uI), 1.0); }' });
// titik moncong senjata `kind` di ruang senjata (untuk nyala moncong etalase lobi)
export function muzzleLocal(kind, out = new THREE.Vector3()) { const m = nodeLocal(kind + '_muzzle', kind); return m ? out.copy(m) : out.set(0, 0.012, MUZZLE_Z[kind] || -0.6); }
// nyala moncong beranimasi (billboard shader, skinfx.js FLAME_*): { mesh, set(flame), update(heat, kick, fade, scale) }.
// flame = { style: 'fire' | 'plasma' | 'glint' | 'spirit' | 'arc' | 'frost' | 'glow', c1, c2 (hex), size? (m) } atau null
const FLAME_K = { fire: 1.7, spirit: 2.2, plasma: 2.8, glint: 2.8, arc: 3.0, frost: 1.9, glow: 2.0 };
export function createSkinFlame(sizeK = 1) {
  const U = { uT: SF_U.uSfT, uHeat: { value: 0 }, uKick: { value: 0 }, uStyle: { value: 0 }, uFade: { value: 1 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uSize: { value: 0.04 }, uLift: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FLAME_VS, fragmentShader: FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 33;
  let base = 0.04;
  return {
    mesh,
    set(f) {
      U.uStyle.value = f ? FLAME_STYLE[f.style] || 0 : 0;
      if (!f) { mesh.visible = false; return; }
      const k = FLAME_K[f.style] || 2.6; // kekuatan HDR per gaya: api tidak terlalu putih supaya tetap jingga-merah
      U.uC1.value.set(f.c1).multiplyScalar(k); U.uC2.value.set(f.c2).multiplyScalar(k);
      const up = f.style === 'fire' || f.style === 'spirit';
      U.uLift.value = up ? 0.85 : 0;
      base = (f.size || (up ? 0.052 : 0.036)) * sizeK;
    },
    update(heat, kick, fade = 1, scale = 1) { U.uHeat.value = heat; U.uKick.value = kick; U.uFade.value = fade; U.uSize.value = base * scale * (1 + 0.45 * Math.min(1.5, heat) + 0.5 * kick); },
  };
}
// salinan model orang pertama satu senjata (badan + magasin/pompa/bolt …) dengan material orang pertama, untuk pratinjau
export function gunPreview(kind) { return assembleGun(kind); } // dengan optik bawaan & BUIS yang sesuai
const VM_FALLBACK = { skin: '#c48a64', glove: '#25232c', sleeve: '#503EBA', cuff: '#D29F52' };
// atribut vwx untuk geometri tanpa data bake (AO = 1, tanpa aus)
function vwxOf(g) {
  if (g.attributes.vwx) return g;
  const n = g.attributes.position.count, a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = 1; a[i * 2 + 1] = 1; } // AO 1, aus 0 (v terbalik, lihat VM_VS)
  g.setAttribute('vwx', new THREE.BufferAttribute(a, 2));
  return g;
}
// pasang material orang pertama pada salinan simpul GLB; simpul anak statis dibekukan (matriks lokal tidak dihitung ulang)
function dressVm(obj, keepRoot = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry;
      if (!g.attributes.vwx) { if (g.attributes.uv) g.setAttribute('vwx', g.attributes.uv); else vwxOf(g); }
      const nm = ((o.material && o.material.name) || '').replace(/\.\d+$/, '');
      o.material = vmMaterial(nm, o.material);
      o.frustumCulled = false;
    }
    if (!(keepRoot && o === obj)) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  });
  return obj;
}

// ---------- Senjata di tangan (orang pertama) ----------
export function createViewModel(props = {}) { // props: { kit, band } geometri barang Blender (opsional)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.01, 10);
  const hemiVM = new THREE.HemisphereLight(0xffffff, 0x6a6a80, 2.1);
  scene.add(hemiVM);
  const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
  key.position.set(0.6, 1, 0.4);
  scene.add(key);
  let keyBase = 2.2, keyK = 1, worldLit = false, hemiBase = 2.1, envNow = 1, shK = 0;
  scene.onBeforeRender = () => { VM_SH.value = shK; }; // isi teduh hanya untuk adegan ini (lihat VM_SH)
  scene.onAfterRender = () => { VM_SH.value = 0; };
  const flashLight = new THREE.PointLight(0xffc070, 0, 1.6);
  scene.add(flashLight);
  const mats = {};
  for (const [k, c] of Object.entries(MAT)) {
    mats[k] = k === 'dot' ? new THREE.MeshBasicMaterial({ color: c })
      : new THREE.MeshStandardMaterial({ color: c, metalness: k === 'gold' ? 0.45 : k === 'metal' || k === 'dark' ? 0.25 : 0.05, roughness: k === 'glass' ? 0.1 : k === 'poly' || k === 'grip' ? 0.7 : 0.45, transparent: k === 'glass', opacity: k === 'glass' ? 0.16 : 1, depthWrite: k !== 'glass' });
  }
  const fb = (n) => vmMaterial(n, { color: new THREE.Color(VM_FALLBACK[n]) });
  const sleeve = fb('sleeve'), glove = fb('glove'), cuff = fb('cuff');
  const root = new THREE.Group(); // posisi di depan kamera
  camera.add(root);
  scene.add(camera);
  const guns = {};
  const arm = (hand, elbow) => { // lengan bawah dari tangan ke siku (di luar layar)
    const g = new THREE.Group(), a = new THREE.Vector3(...hand), b = new THREE.Vector3(...elbow), len = a.distanceTo(b);
    const fore = new THREE.Mesh(vwxOf(new THREE.CylinderGeometry(0.044, 0.033, len, 10)), sleeve);
    fore.position.copy(a).add(b).multiplyScalar(0.5);
    fore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const band = new THREE.Mesh(vwxOf(new THREE.CylinderGeometry(0.035, 0.035, 0.018, 10)), cuff);
    band.position.copy(a).lerp(b, 0.12);
    band.quaternion.copy(fore.quaternion);
    const h = new THREE.Mesh(vwxOf(new THREE.BoxGeometry(0.05, 0.035, 0.085)), glove);
    h.position.copy(a);
    g.add(fore, band, h);
    return g;
  };
  const HANDS = { // [tangan kanan (gagang), siku kanan], [tangan kiri (penyangga), siku kiri]
    pistol: [[0, -0.075, 0.06], [0.1, -0.33, 0.42], [-0.02, -0.07, 0.03], [-0.18, -0.34, 0.38]],
    smg: [[0, -0.08, 0.07], [0.12, -0.3, 0.45], [0, -0.03, -0.2], [-0.2, -0.3, 0.12]],
    shotgun: [[0, -0.075, 0.1], [0.12, -0.3, 0.48], [0, -0.04, -0.3], [-0.2, -0.32, 0.05]],
    ar: [[0, -0.08, 0.1], [0.12, -0.3, 0.48], [0, -0.03, -0.27], [-0.2, -0.32, 0.06]],
    dmr: [[0, -0.08, 0.1], [0.12, -0.3, 0.48], [0, -0.03, -0.3], [-0.2, -0.32, 0.04]],
  };
  for (const kind of Object.keys(WEAPONS)) {
    const g = new THREE.Group();
    let mag = null, pump = null;
    for (const p of parts(kind)) {
      const m = new THREE.Mesh(p.g, mats[p.m]);
      if (p.name === 'mag') mag = m;
      if (p.name === 'pump') pump = m;
      g.add(m);
    }
    const [hr, er, hl, el] = HANDS[kind] || HANDS[ALIAS[kind]];
    const armL = arm(hl, el);
    g.add(arm(hr, er), armL);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.012, MUZZLE_Z[kind]);
    g.add(muzzle);
    g.visible = false; // ditempel ke root hanya saat dipegang (syncGuns): three.js menelusuri simpul tak terlihat juga
    guns[kind] = { g, mag, pump, muzzle, mag0: mag ? mag.position.clone() : null, pumpZ0: pump ? pump.position.z : undefined, handL: armL, handL0: new THREE.Vector3(), handRest: new THREE.Vector3(...hl) };
    if (GLB) upgradeGun(kind);
  }
  // kilatan moncong: inti putih + kelopak tak beraturan + pijar lembut; warna HDR (×6) → berpendar lewat bloom
  const fcv = document.createElement('canvas');
  fcv.width = fcv.height = 128;
  { const g = fcv.getContext('2d');
    let gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,190,90,.55)'); gr.addColorStop(0.5, 'rgba(255,130,30,.18)'); gr.addColorStop(1, 'rgba(255,110,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    gr = g.createRadialGradient(64, 64, 0, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.3, 'rgba(255,214,120,.95)'); gr.addColorStop(1, 'rgba(255,130,30,0)');
    g.fillStyle = gr;
    g.beginPath();
    const R = [60, 15, 40, 12, 58, 16, 34, 13, 52, 14, 44, 12];
    for (let i = 0; i < R.length; i++) { const a = i / R.length * Math.PI * 2 + 0.2; g.lineTo(64 + Math.cos(a) * R[i], 64 + Math.sin(a) * R[i]); }
    g.fill(); }
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fcv), color: new THREE.Color(6, 4.6, 2.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.visible = false;
  scene.add(flash);
  const FLASH_K = { pistol: 0.8, revolver: 1.15, smg: 0.85, pdw: 0.8, ar: 1, burst: 1, dmr: 1.2, lmg: 1.15, sniper: 1.6, shotgun: 1.6, dbs: 1.75 };
  // selongsong yang terlontar (ruang kamera): kolam InstancedMesh 12 buah, tanpa alokasi per tembakan
  const CAS_N = 12, casS = new Float32Array(CAS_N * 14); // px py pz vx vy vz ax ay az wx wy wz life scale
  const cas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0046, 0.005, 0.024, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.75, roughness: 0.34 }), CAS_N);
  cas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cas.count = 0; cas.visible = false; cas.frustumCulled = false; cas.matrixAutoUpdate = false;
  const BRASS = new THREE.Color('#d2a24e'), SHELL = new THREE.Color('#b3302a');
  for (let i = 0; i < CAS_N; i++) cas.setColorAt(i, BRASS);
  camera.add(cas);
  const CASE = { // titik lontar (ruang senjata) & jeda; shell: selongsong shotgun merah yang lebih besar. Revolver & laras ganda: tidak melontar
    pistol: { p: [0.012, 0.062, -0.03], d: 0 }, smg: { p: [0.03, 0.075, -0.05], d: 0 }, pdw: { p: [0.03, 0.08, -0.03], d: 0 }, ar: { p: [0.03, 0.096, -0.045], d: 0 },
    burst: { p: [0.03, 0.095, 0.04], d: 0 }, lmg: { p: [0.035, 0.09, -0.04], d: 0 }, dmr: { p: [0.03, 0.092, -0.03], d: 0 }, sniper: { p: [0.03, 0.09, -0.02], d: 0.5 }, shotgun: { p: [0.03, 0.07, -0.06], d: 0.3, shell: true } };
  let casN = 0, casWait = 0, casKind = null;
  const casE = new THREE.Euler(), casM = new THREE.Matrix4(), casQ = new THREE.Quaternion(), casV = new THREE.Vector3(), casSc = new THREE.Vector3();
  function ejectCasing(kind) {
    const C = CASE[kind], G = guns[kind];
    if (!C || !G || !G.g.parent) return;
    G.g.updateWorldMatrix(true, false);
    casV.set(C.p[0], C.p[1], C.p[2]).applyMatrix4(G.g.matrixWorld); // dunia adegan senjata = ruang kamera
    if (SKIN.hook && SKIN.hook('casing', casV, kind)) return; // skin berefek: selongsong ini jadi kartu bertema
    const i = casN < CAS_N ? casN++ : (Math.random() * CAS_N) | 0, k = i * 14;
    casS[k] = casV.x; casS[k + 1] = casV.y; casS[k + 2] = casV.z;
    casS[k + 3] = 1.5 + Math.random() * 1.1; casS[k + 4] = 1.1 + Math.random() * 0.9; casS[k + 5] = 0.15 + Math.random() * 0.7;
    casS[k + 6] = Math.random() * 6; casS[k + 7] = Math.random() * 6; casS[k + 8] = Math.random() * 6;
    casS[k + 9] = 14 + Math.random() * 18; casS[k + 10] = (Math.random() - 0.5) * 20; casS[k + 11] = (Math.random() - 0.5) * 16;
    casS[k + 12] = 0.9; casS[k + 13] = C.shell ? 2.3 : kind === 'pistol' || kind === 'smg' || kind === 'pdw' ? 0.75 : 1;
    cas.setColorAt(i, C.shell ? SHELL : SKIN.brass ? BRASS_S.set(SKIN.brass) : BRASS);
    cas.instanceColor.needsUpdate = true;
  }
  function updateCasings(dt, hidden) {
    if (casWait > 0) { casWait -= dt; if (casWait <= 0) ejectCasing(casKind); }
    if (!casN) { if (cas.visible) { cas.visible = false; cas.count = 0; } return; }
    for (let i = 0; i < casN; i++) {
      const k = i * 14;
      casS[k + 12] -= dt;
      if (casS[k + 12] <= 0) { casN--; if (i < casN) { for (let q = 0; q < 14; q++) casS[k + q] = casS[casN * 14 + q]; cas.getColorAt(casN, BRASS_T); cas.setColorAt(i, BRASS_T); cas.instanceColor.needsUpdate = true; i--; } continue; }
      casS[k + 4] -= 9.8 * dt;
      casS[k] += casS[k + 3] * dt; casS[k + 1] += casS[k + 4] * dt; casS[k + 2] += casS[k + 5] * dt;
      casS[k + 6] += casS[k + 9] * dt; casS[k + 7] += casS[k + 10] * dt; casS[k + 8] += casS[k + 11] * dt;
      casM.compose(casV.set(casS[k], casS[k + 1], casS[k + 2]), casQ.setFromEuler(casE.set(casS[k + 6], casS[k + 7], casS[k + 8])), casSc.setScalar(casS[k + 13]));
      cas.setMatrixAt(i, casM);
    }
    cas.count = casN;
    cas.visible = casN > 0 && !hidden;
    cas.instanceMatrix.needsUpdate = true;
  }
  const BRASS_T = new THREE.Color(), BRASS_S = new THREE.Color();
  // kepulan asap tipis dari moncong (ruang kamera): kolam titik 24 buah
  const puffs = pointPool(camera, 24, false, 0.0, 70, 30);
  let postOn = true, sunGlare = 0;
  const scopeMask = new THREE.Vector4(), _eye = new THREE.Vector3();
  const st = { kind: null, t: 0, ads: 0, kick: 0, kickR: 0, swap: 0, sprint: 0, swayX: 0, swayY: 0, flashT: 0, land: 0, wasGround: true, prev: null, prevT: 0, act: null, inspect: 0, fistK: 0, guard: 0, guardT: 0, punch: null, punchSide: -1, tuck: 0 };
  const v = new THREE.Vector3();
  // ---------- efek skin senjata (setSkinFx): warna kilatan, nyala moncong beranimasi, pendar isi ulang/periksa/cabut, panas ----------
  // Hanya MEMBACA keadaan animasi (st.flashT, st.act, st.inspect, st.swap, st.ads); dipanggil sekali per frame dari update().
  const FLASH0 = flash.material.color.clone(), LIGHT0 = flashLight.color.clone();
  const sk = { v: -1, fl: 0, act: null, insp: 0, swap: 0, heat: 0, kick: 0, glow: 0, sweep: -99, sweepV: 0 };
  const skinFlame = createSkinFlame(); // nyala moncong: billboard shader berbentuk api/plasma/kilau (bukan titik)
  scene.add(skinFlame.mesh);
  function skinFxTick(dt, G, scoped) {
    tickSkins(); // waktu animasi skin (sekali per frame)
    if (sk.v !== SKIN.v) { // tema berganti: warna kilatan & cahaya moncong, gaya nyala moncong
      sk.v = SKIN.v;
      if (SKIN.flash) { flash.material.color.setRGB(SKIN.flash[0], SKIN.flash[1], SKIN.flash[2]); const m = Math.max(...SKIN.flash); flashLight.color.setRGB(SKIN.flash[0] / m, SKIN.flash[1] / m, SKIN.flash[2] / m); }
      else { flash.material.color.copy(FLASH0); flashLight.color.copy(LIGHT0); }
      skinFlame.set(SKIN.flame);
    }
    const shot = st.flashT > sk.fl + 1e-5 && !!G; // fire() baru mengisi ulang st.flashT
    sk.fl = st.flashT - dt;
    if (shot) { sk.kick = 1; sk.heat = Math.min(1.5, sk.heat + (FLASH_K[st.kind] > 1.3 ? 0.22 : 0.07)); }
    sk.kick *= Math.exp(-dt * 10);
    sk.heat = Math.max(0, sk.heat - dt * 0.3);
    // pendar: isi ulang (puncak saat magasin terpasang + denyut di akhir), periksa (sapuan cahaya dari popor ke moncong), cabut
    let glow = 0;
    const A = st.act;
    if (A && A.type === 'reload') { const u = Math.min(1, A.t); glow = 0.9 * Math.max(0, Math.min(1, (u - 0.48) / 0.14)) * (1 - Math.max(0, (u - 0.78) / 0.22)); if (u > 0.8 && sk.act !== 2) { sk.act = 2; if (SKIN.cue) SKIN.cue('reload'); } else if (sk.act !== 2) sk.act = 1; }
    else if (sk.act) { if (sk.act === 2) sk.glow = 1; sk.act = null; }
    if (st.inspect > 0) { const u = 1 - st.inspect; glow = Math.max(glow, 0.7 * Math.sin(Math.PI * u)); sk.sweep = 0.5 - u * 1.6; if (!sk.insp && SKIN.cue) SKIN.cue('inspect'); sk.insp = 1; }
    else { sk.insp = 0; if (sk.sweepV <= 0) sk.sweep = -99; }
    if (st.swap > sk.swap + 0.3 && st.kind) { sk.sweepV = 1; sk.glow = Math.max(sk.glow, 0.8); if (SKIN.cue) SKIN.cue('equip'); } // senjata dicabut
    sk.swap = st.swap;
    if (sk.sweepV > 0) { sk.sweepV = Math.max(0, sk.sweepV - dt * 1.8); sk.sweep = -0.95 + (1 - sk.sweepV) * 1.5; if (!sk.sweepV && !(st.inspect > 0)) sk.sweep = -99; }
    sk.glow = Math.max(0, sk.glow - dt * 1.6);
    VM_G.value.set(SKIN.glow ? Math.max(glow, sk.glow) : 0, sk.heat, sk.kick, SKIN.glow ? sk.sweep : -99);
    const fk = killFx(dt, G, scoped); // animasi kill skin (blok di bawah)
    // nyala moncong di titik moncong senjata yang dipegang: membesar saat menembak & panas, memudar saat membidik
    const on = !!(SKIN.flame && G && G.g.parent && G.g.visible && !scoped);
    skinFlame.mesh.visible = on;
    if (on) { G.muzzle.getWorldPosition(v); skinFlame.mesh.position.copy(v); skinFlame.update(sk.heat + (fk - 1) * 0.6, sk.kick, Math.max(1 - st.ads * 0.85, (fk - 1) * 0.6), (FLASH_K[st.kind] || 1) * fk); }
  }
  // animasi kill (killPulse): uSfK, selebrasi pegas (tertunda sampai tidak membidik/menembak/beraksi, maks 1 dtk), selubung
  // kill ke-3+ (cangkang per senjata dibuat sekali saat pertama dipakai, berbagi geometri; programnya dikompilasi lewat
  // shellDummy di root). Scope 4×/8× terpasang & membidik: tanpa efek sama sekali.
  const shellDummy = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)), shellMat);
  shellDummy.geometry.setDrawRange(0, 0); shellDummy.frustumCulled = false; root.add(shellDummy);
  let shellG = null;
  function shellOf(G) {
    if (!G.kShell) { G.kShell = []; const ms = []; G.g.traverse((o) => { let h = o; while (h && h !== G.g && !(h.name || '').startsWith('fp_hand')) h = h.parent; if (o.isMesh && h === G.g && o.material !== shellMat && o.geometry.attributes.normal) ms.push(o); }); // tanpa tangan/lengan
      for (const o of ms) { const m = new THREE.Mesh(o.geometry, shellMat); m.frustumCulled = false; m.renderOrder = 34; m.visible = false; o.add(m); m.updateMatrix(); G.kShell.push(m); } }
    return G.kShell;
  }
  function killFx(dt, G, scoped) {
    const fk = killAnimTick(dt), live = KILL.t < 1.6 && SKIN.killAnim;
    if (!live || scoped || !G) { VM_K.value.x = 0; KILL.move = false; }
    if (KILL.move && KILL.t < 1 && st.ads < 0.1 && sk.kick < 0.08 && !st.act && !st.nade && !(st.swap > 0)) { // selebrasi: miring ±12° di sumbu laras, naik ±2 cm
      KILL.move = false; spv[2] += (KILL.ph > 3.14 ? 1 : -1) * 13; spv[3] += 0.55; spv[4] -= 0.6;
    }
    if (KILL.t >= 1) KILL.move = false;
    const sOn = !!(live && KILL.shell && G && !scoped && KILL.t < 1.5);
    if (sOn && shellG !== G) { if (shellG) for (const m of shellG.kShell) m.visible = false; shellG = G; for (const m of shellOf(G)) m.visible = true; SHELL_U.uC.value.set(SKIN.color || '#ffd890'); }
    if (!sOn && shellG) { for (const m of shellG.kShell) m.visible = false; shellG = null; }
    if (sOn) { const a = KILL.t < 0.15 ? KILL.t / 0.15 : Math.max(0, 1 - (KILL.t - 0.15) / 1.35); SHELL_U.uI.value = a * (0.45 + 0.35 * (Math.min(5, KILL.n) - 3)) * (1 - 0.6 * st.ads); }
    return live && !scoped ? fk : 1;
  }
  // ganti model prosedural dengan model Blender (laras −Z, asal di pegangan): titik bidik & moncong dari model;
  // magasin (<jenis>_mag) & pompa (shotgun_pump) adalah simpul terpisah di weapons.glb → dipasang ke senjata supaya bisa dianimasikan
  function upgradeGun(kind) {
    const src = glbNode(kind);
    if (!src) return;
    const G = guns[kind], model = src.clone(true);
    model.position.set(0, 0, 0);
    for (const ch of [...G.g.children]) if (ch !== G.muzzle) G.g.remove(ch);
    G.g.add(model);
    const ms = glbNode(kind + '_mag');
    G.mag = ms ? ms.clone(true) : null;
    if (G.mag) { G.g.add(G.mag); G.mag0 = G.mag.position.clone(); }
    const ps = kind === 'shotgun' ? glbNode('shotgun_pump') : null;
    G.pump = ps ? ps.clone(true) : null;
    if (G.pump) { G.g.add(G.pump); G.pumpZ0 = G.pump.position.z; }
    const mz = nodeLocal(kind + '_muzzle', kind), sg = nodeLocal(kind + '_sight', kind), gd = nodeLocal(kind + '_guard', kind);
    if (mz) G.muzzle.position.copy(mz);
    if (sg) { SIGHT_Y[kind] = sg.y; G.sightX = sg.x; G.sightZ = sg.z + 0.1; }
    G.ironD = (weaponMeta(kind) || {}).ironD || 0; // jarak mata pisir besi per senjata (weapons.json; 0 = IRON_D)
    for (const [hn, pos] of [['fp_hand_r', [0.026, 0.004, 0.01]], ['fp_hand_l', gd ? [gd.x, gd.y, gd.z] : [0, -0.03, -0.25]]]) {
      // tangan kiri: genggaman yang dipaskan ke pelindung tangan senjata ini (fp_hand_l_<jenis>; revolver = pistol), kalau ada
      const h = (hn === 'fp_hand_l' && glbNode('fp_hand_l_' + (HAND_L_OF[kind] || kind))) || glbNode(hn);
      if (!h) continue;
      const c = h.clone(true);
      c.position.set(...pos);
      G.g.add(c);
      if (hn === 'fp_hand_l') { G.handL = c; G.handL0 = c.position.clone(); G.handRest = c.position.clone(); }
      if (hn === 'fp_hand_r') { G.handR = c; G.handR0 = c.position.clone(); }
    }
    if (kind === 'pistol') { // v6 M2: slide = node tersendiri (asal di asal senjata); tanpa node → dipisah saat runtime di rigGun
      const sn = glbNode('pistol_slide');
      if (sn) { G.slide = sn.clone(true); G.g.add(G.slide); }
    }
    for (const [suf, key] of [['_bolt', 'bolt'], ['_cyl', 'cyl'], ['_brk', 'brk']]) { // bolt runduk, silinder revolver, laras patah-buka
      const n = glbNode(kind + suf);
      if (!n) continue;
      const c = n.clone(true);
      G.g.add(c);
      G[key] = c; G[key + '0'] = c.position.clone(); G[key + 'Q'] = c.quaternion.clone();
    }
    // material PBR orang pertama; simpul statis dibekukan — yang tetap hidup: grup senjata, magasin, pompa, bolt, silinder,
    // laras patah, kedua tangan, titik moncong
    dressVm(model, false);
    for (const part of [G.mag, G.pump, G.bolt, G.cyl, G.brk, G.slide, G.handL, G.handR]) if (part && part.isObject3D) dressVm(part, true);
    // v6: pisir lipat (tegak tanpa optik, rebah dengan optik) & optik yang bisa terpasang di senjata ini (dibuat sekali,
    // tersembunyi; ikut skin lewat gunRoots & ikut compile)
    for (const [suf, key] of [['_buis_up', 'buisUp'], ['_buis_dn', 'buisDn']]) { const n = glbNode(kind + suf); if (n) { G[key] = dressVm(n.clone(true), false); G.g.add(G[key]); } }
    G.optics = {};
    const ids = new Set([OPTIC_DEFAULT[kind], ...['s2', 's4', 's8'].filter((k) => ATTACH[k].fits.includes(kind))].filter(Boolean));
    for (const id of ids) {
      const meta = opticMeta(id);
      const O = cloneOptic(kind, id, lensMaterial(id, meta ? meta.lensR : 0.014, meta && meta.win));
      if (!O) continue;
      if (O.lensMesh.material.userData.lens.mag) {
        O.lensMesh.renderOrder = -50; // stensil ditulis sebelum bahan lain
        const dm = new THREE.Mesh(O.lensMesh.geometry, O.lensMesh.material.userData.depth); // anak lensa: ikut skala cakram pandang
        dm.renderOrder = -49; dm.frustumCulled = false; dm.name = 'optic_eye_depth'; O.lensMesh.add(dm);
      }
      O.lensMesh.onBeforeRender = lensRes;
      O.root.visible = false;
      O.mask = new THREE.Mesh(new THREE.RingGeometry((O.meta ? O.meta.lensR : 0.015) * 0.985, 0.6, 96), maskMat); // Hemat (tanpa post): cincin gelap
      O.mask.position.copy(O.lensMesh.position); O.mask.renderOrder = 40; O.mask.visible = false; O.mask.frustumCulled = false;
      O.root.add(O.mask);
      if (O.lensMesh.material.userData.lens.mag) { // latar hitam di belakang eyecup (celah tipis jahitan bubut tidak memperlihatkan dunia)
        const lr = O.meta ? O.meta.lensR : 0.015, back = new THREE.Mesh(new THREE.RingGeometry(lr * 0.98, lr * 1.3, 40), backMat);
        back.position.copy(O.lensMesh.position); back.position.z -= 0.0004; back.frustumCulled = false; O.root.add(back); O.back = back;
      }
      G.g.add(O.root);
      G.optics[id] = O;
    }
    G.opt = null; G.optId = undefined;
  }
  function syncGuns() { for (const k in guns) { const g = guns[k].g; if (g.visible) { if (g.parent !== root) root.add(g); } else if (g.parent) g.parent.remove(g); } }

  // ---------- Animasi orang pertama ----------
  // Aksi (isi ulang, obat, granat, periksa) memakai lini waktu u = 0..1 sepanjang durasi aksi di logika game
  // (WEAPONS.reload, obat 3,5 / 6 / 4 dtk), jadi animasi selesai tepat saat aksinya selesai.
  // Kurva kunci [t, x, y, z, henti?] (t naik): Hermite C1 — gerak mengalir lewat kunci (tidak berhenti di tiap kunci) dan
  // tidak melampaui titik balik (tangen nol di puncak/lembah). Kunci ber-elemen ke-5 = 1 dan kedua ujung berhenti sejenak
  // (mis. saat tangan menyentuh/menahan). Semua kunci dibuat sekali (bukan per frame).
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
  const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
  const backOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2); // melampaui ±5 % lalu kembali
  const seg = (u, a, b) => clamp01((u - a) / (b - a));
  function tang(K, i, c) {
    if (i <= 0 || i >= K.length - 1 || K[i][4]) return 0;
    const A = K[i - 1], B = K[i], C = K[i + 1], h0 = B[0] - A[0], h1 = C[0] - B[0];
    const d0 = (B[c] - A[c]) / Math.max(1e-6, h0), d1 = (C[c] - B[c]) / Math.max(1e-6, h1);
    return d0 * d1 <= 0 ? 0 : (d0 * h1 + d1 * h0) / Math.max(1e-6, h0 + h1);
  }
  function curve(u, K, out) {
    const n = K.length;
    if (u <= K[0][0]) return out.set(K[0][1], K[0][2], K[0][3]);
    if (u >= K[n - 1][0]) return out.set(K[n - 1][1], K[n - 1][2], K[n - 1][3]);
    let i = 1;
    while (i < n - 1 && u > K[i][0]) i++;
    const A = K[i - 1], B = K[i], h = B[0] - A[0], s = (u - A[0]) / Math.max(1e-6, h), s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = (s3 - 2 * s2 + s) * h, h01 = 3 * s2 - 2 * s3, h11 = (s3 - s2) * h;
    return out.set(
      h00 * A[1] + h10 * tang(K, i - 1, 1) + h01 * B[1] + h11 * tang(K, i, 1),
      h00 * A[2] + h10 * tang(K, i - 1, 2) + h01 * B[2] + h11 * tang(K, i, 2),
      h00 * A[3] + h10 * tang(K, i - 1, 3) + h01 * B[3] + h11 * tang(K, i, 3));
  }
  const _c1 = new THREE.Vector3();
  const curve1 = (u, K) => curve(u, K, _c1).x;
  // penyusun kunci: kP(t, [x, y, z], henti) · kS(t, nilai, henti) · vAdd(titik, dx, dy, dz) · vMix(a, b, k)
  const kP = (t, p, stop) => (stop ? [t, p[0], p[1], p[2], 1] : [t, p[0], p[1], p[2]]);
  const kS = (t, v, stop) => (stop ? [t, v, 0, 0, 1] : [t, v, 0, 0]);
  const vAdd = (p, x = 0, y = 0, z = 0) => [p[0] + x, p[1] + y, p[2] + z];
  const vMix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const Z3 = [0, 0, 0];

  // ---------- Lengan orang pertama ----------
  // Potongan tangan + lengan bawah weapons.glb kaku: telapak di asal, lengan bawah searah sumbu lokal AX_* (ke siku).
  // aimArm: telapak di `pos`, potongan diputar supaya lengan bawah mengarah ke `dir` (ruang dasar ≈ kamera; qInv = rotasi
  // ruang dasar → ruang induk potongan), lalu diputar `roll` di sumbu lengan. dir = AX_* & roll = 0 → pose asli model
  // (identitas), jadi pose diam tidak berubah; saat beraksi lengan bawah tetap tersambung ke tepi layar (siku di luar layar).
  const AX_L = new THREE.Vector3(-0.328, -0.429, 0.842).normalize(); // fp_hand_l (sumbu utama lengan baju)
  const AX_R = new THREE.Vector3(0.239, -0.406, 0.882).normalize(); // fp_hand_r
  const AX_N = new THREE.Vector3(0.325, -0.849, 0.416).normalize(); // fp_hand_nade
  const AXL = AX_L.toArray(), AXR = AX_R.toArray();
  const _ad = new THREE.Vector3(), _aq = new THREE.Quaternion(), _aq2 = new THREE.Quaternion(), _fz = new THREE.Vector3();
  function aimArm(o, a, pos, dir, roll, qInv) {
    o.position.copy(pos);
    _ad.copy(dir);
    if (qInv) _ad.applyQuaternion(qInv);
    _ad.normalize();
    _aq.setFromUnitVectors(a, _ad);
    o.quaternion.copy(_aq2.setFromAxisAngle(_ad, roll)).multiply(_aq);
  }
  // aimArm2: sama, tetapi putaran lengan dihitung supaya sumbu lokal h (sumbu kaleng/suntikan/gulungan, arah telapak) mengarah
  // sedekat mungkin ke t (ruang dasar) — lebih mudah diatur daripada sudut putar
  const _ah = new THREE.Vector3(), _at = new THREE.Vector3(), _ax = new THREE.Vector3();
  function aimArm2(o, a, pos, dir, h, t, qInv) {
    o.position.copy(pos);
    _ad.copy(dir);
    if (qInv) _ad.applyQuaternion(qInv);
    _ad.normalize();
    _aq.setFromUnitVectors(a, _ad);
    _ah.copy(h).applyQuaternion(_aq); _ah.addScaledVector(_ad, -_ah.dot(_ad));
    _at.copy(t); if (qInv) _at.applyQuaternion(qInv); _at.addScaledVector(_ad, -_at.dot(_ad));
    o.quaternion.copy(_aq2.setFromAxisAngle(_ad, Math.atan2(_ax.crossVectors(_ah, _at).dot(_ad), _ah.dot(_at)))).multiply(_aq);
  }
  function glovedHand() { // cadangan tanpa GLB: telapak + 4 jari (−Z) + jempol, manset di +Z (pergelangan)
    const g = new THREE.Group();
    const palm = new THREE.Mesh(vwxOf(new THREE.BoxGeometry(0.075, 0.028, 0.085)), glove);
    g.add(palm);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(vwxOf(new THREE.CapsuleGeometry(0.0085, 0.045, 3, 8)), glove); f.rotation.x = Math.PI / 2; f.position.set(-0.027 + i * 0.018, 0.0, -0.068); g.add(f); }
    const th = new THREE.Mesh(vwxOf(new THREE.CapsuleGeometry(0.009, 0.035, 3, 8)), glove); th.rotation.set(Math.PI / 2, 0, 0.8); th.position.set(0.045, 0.004, -0.02); g.add(th);
    const cf = new THREE.Mesh(vwxOf(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12)), cuff); cf.rotation.x = Math.PI / 2; cf.position.z = 0.055; g.add(cf);
    return g;
  }
  // Lengan bawah kaku ±0,37 m: ujung lengan baju tidak boleh terlihat di layar (tampak seperti lengan terpotong). Kalau
  // ujungnya masuk layar (mis. tangan naik saat isi ulang), lengan bawah diputar di telapak ke arah siku di bawah kamera,
  // makin kuat makin dalam ujungnya masuk. parent = grup senjata (matriks lokalnya = ruang kamera) atau null (ruang kamera).
  const SLV = 0.37, _kh = new THREE.Vector3(), _kd = new THREE.Vector3(), _ke = new THREE.Vector3(), _kq = new THREE.Quaternion(), _kq2 = new THREE.Quaternion();
  function keepSleeve(o, a, parent) {
    _kh.copy(o.position); if (parent) _kh.applyMatrix4(parent.matrix);
    _kd.copy(a).applyQuaternion(o.quaternion); if (parent) _kd.applyQuaternion(parent.quaternion);
    const ez = Math.min(-0.03, _kh.z + _kd.z * SLV), ny = (_kh.y + _kd.y * SLV) / (-0.51 * ez), nx = Math.abs(_kh.x + _kd.x * SLV) / (-0.92 * ez);
    const w = Math.min(clamp01((ny + 1.14) / 0.14), clamp01((1.14 - nx) / 0.14)); // ujung di dalam layar → koreksi penuh, di tepi → halus
    if (w <= 0) return;
    _ke.set(_kh.x * 0.5, -0.62, -0.08).sub(_kh).normalize().lerp(_kd, 1 - w).normalize(); // arah aman: siku di bawah kamera
    _kq.setFromUnitVectors(_kd, _ke);
    if (parent) { _kq2.copy(parent.quaternion).invert(); o.quaternion.premultiply(parent.quaternion).premultiply(_kq).premultiply(_kq2); }
    else o.quaternion.premultiply(_kq);
  }
  // salinan potongan tangan+lengan GLB (material orang pertama, ikut warna skin karakter) atau cadangan prosedural
  function armPiece(name, a) {
    const src = glbNode(name);
    if (src) { const c = src.clone(true); c.position.set(0, 0, 0); c.quaternion.identity(); dressVm(c, true); c.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); return c; }
    const g = new THREE.Group(), h = glovedHand(), f = new THREE.Mesh(vwxOf(new THREE.CylinderGeometry(0.036, 0.046, 0.44, 12)), sleeve);
    f.quaternion.setFromUnitVectors(UPV, a); f.position.copy(a).multiplyScalar(0.27);
    h.quaternion.setFromUnitVectors(_fz.set(0, 0, 1), a);
    g.name = name; g.add(f, h);
    return g;
  }
  const UPV = new THREE.Vector3(0, 1, 0);

  // ---------- Barang yang dipegang saat beraksi ----------
  const brassM = new THREE.MeshStandardMaterial({ color: '#d9b25a', metalness: 0.7, roughness: 0.32 });
  const shellM = new THREE.MeshStandardMaterial({ color: '#b5302a', roughness: 0.5 });
  // selongsong shotgun: grup searah −Z (ujung depan −Z, dasar kuningan +Z), asal di tengah
  function makeShell() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.058, 12), shellM), base = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.013, 12), brassM);
    base.position.y = -0.033;
    const s = new THREE.Group(); s.add(body, base); s.rotation.x = -Math.PI / 2; g.add(s);
    g.visible = false;
    return g;
  }
  const shells = [makeShell(), makeShell()]; // pompa: satu dipakai bergantian; laras ganda: dua selongsong
  // speedloader revolver: cakram + 6 peluru (ujung ke −Z) & 6 selongsong kosong yang dikeluarkan
  const spl = new THREE.Group(), spent = new THREE.Group();
  { const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.01, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2c2f36', roughness: 0.5, metalness: 0.4 }));
    disc.position.z = 0.016; spl.add(disc);
    const rnd = new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 8).rotateX(Math.PI / 2), tip = new THREE.ConeGeometry(0.0045, 0.008, 8).rotateX(-Math.PI / 2);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, x = Math.cos(a) * 0.0118, y = Math.sin(a) * 0.0118;
      const b = new THREE.Mesh(rnd, brassM); b.position.set(x, y, 0); spl.add(b);
      const t = new THREE.Mesh(tip, brassM); t.position.set(x, y, -0.019); spl.add(t);
      const c = new THREE.Mesh(rnd, brassM); c.position.set(x, y, 0); spent.add(c);
    }
    spl.visible = spent.visible = false; }
  // rig obat (ruang kamera): lengan kiri/kanan + barang; tidak bergantung senjata
  const heal = new THREE.Group();
  heal.visible = false; // ditempel ke root hanya selama dipakai
  const hArmL = armPiece('fp_hand_l', AX_L), hArmR = armPiece('fp_hand_r', AX_R), hArmC = armPiece('fp_hand_nade', AX_N);
  // ---- perban v3: lengan kiri berkepalan longgar (tangan kanan GLB dicerminkan), kasa = pita heliks bertekstur ----
  // Lengan kiri perban = potongan fp_hand_r dicerminkan (skala x −1; three.js membalik sisi depan sendiri), sumbu AX_LB.
  // Pita dibuat sekali menempel potongan itu: 3 lilitan, lebar 4,4 cm, langkah 3 cm (tumpang ±30 %), radius = profil
  // permukaan lengan (diukur dari verteks potongan per stasiun & sektor sudut) + 1,2 mm (+0,25 mm per lilitan).
  // Tumbuh lewat setDrawRange + kolom ujung yang diinterpolasi (menerus). Gulungan & pita bebas di ruang kamera.
  const AX_LB = new THREE.Vector3(-AX_R.x, AX_R.y, AX_R.z);
  const hArmLB = new THREE.Group();
  { const p = armPiece('fp_hand_r', AX_R); p.scale.x = -1; hArmLB.add(p); hArmLB.name = 'fp_hand_lb'; }
  // pose membalut (ruang kamera): telapak, arah ke siku (kiri-bawah, sedikit ke kamera → lengan naik ±28° ke kanan),
  // dan arah sisi dalam lengan (menghadap kamera & sedikit ke atas)
  const BAND_P = [-0.04, -0.045, -0.42], BAND_D = [-0.84, -0.44, 0.32], BAND_IN = new THREE.Vector3(0, 0.55, 1).normalize();
  const BAND_H = new THREE.Vector3(1, 0, 0).applyAxisAngle(AX_LB, -Math.PI / 2); // sumbu lokal yang diarahkan ke BAND_IN: kepalan tampak dari sisi ibu jari
  const BT = { turns: 3, seg: 28, w: 0.044, pitch: 0.03, s0: 0.085, rows: 3 }; // s0 = pusat pita lilitan pertama dari telapak (m, sepanjang AX_LB)
  // profil radius lengan di sekitar sumbu: pusat sumbu = rata-rata titik tengah kotak batas per stasiun (cincin lengan baju/manset)
  function armProfile(piece, a, s0, s1, ds, nSec) {
    const e1 = new THREE.Vector3().crossVectors(a, UPV).normalize(), e2 = new THREE.Vector3().crossVectors(e1, a).normalize();
    const nSt = Math.round((s1 - s0) / ds) + 1, r = new Float32Array(nSt * nSec), c = new THREE.Vector3(), v = new THREE.Vector3();
    const bb = new Float32Array(nSt * 4).fill(NaN);
    piece.updateMatrixWorld(true);
    const inv = piece.matrixWorld.clone().invert(), m = new THREE.Matrix4(), pts = [];
    piece.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; m.copy(o.matrixWorld).premultiply(inv); const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); const s = v.dot(a); if (s < s0 - ds || s > s1 + ds) continue; pts.push(s, v.dot(e1), v.dot(e2)); } });
    let cx = 0, cy = 0, cn = 0;
    for (let i = 0; i < pts.length; i += 3) { const k = Math.round((pts[i] - s0) / ds); if (k < 0 || k >= nSt) continue; const b = k * 4;
      if (!(bb[b] <= pts[i + 1])) bb[b] = pts[i + 1]; if (!(bb[b + 1] >= pts[i + 1])) bb[b + 1] = pts[i + 1]; if (!(bb[b + 2] <= pts[i + 2])) bb[b + 2] = pts[i + 2]; if (!(bb[b + 3] >= pts[i + 2])) bb[b + 3] = pts[i + 2]; }
    for (let k = 0; k < nSt; k++) if (bb[k * 4] === bb[k * 4]) { cx += (bb[k * 4] + bb[k * 4 + 1]) / 2; cy += (bb[k * 4 + 2] + bb[k * 4 + 3]) / 2; cn++; }
    if (cn) { cx /= cn; cy /= cn; }
    for (let i = 0; i < pts.length; i += 3) {
      const k = Math.round((pts[i] - s0) / ds); if (k < 0 || k >= nSt) continue;
      const x = pts[i + 1] - cx, y = pts[i + 2] - cy, j = Math.floor(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * nSec) % nSec;
      r[k * nSec + j] = Math.max(r[k * nSec + j], Math.hypot(x, y));
    }
    const r2 = new Float32Array(r.length); let any = 0;
    for (let k = 0; k < nSt; k++) for (let j = 0; j < nSec; j++) { // isi celah: maks tetangga stasiun, lalu tutup lekuk sektor
      let x = 0; for (let d = -1; d <= 1; d++) { const kk = Math.min(nSt - 1, Math.max(0, k + d)); x = Math.max(x, r[kk * nSec + j]); }
      r2[k * nSec + j] = x; if (x > 0) any++;
    }
    for (let k = 0; k < nSt; k++) for (let j = 0; j < nSec; j++) { const i = k * nSec + j, l = r2[k * nSec + (j + nSec - 1) % nSec], q = r2[k * nSec + (j + 1) % nSec]; r[i] = Math.max(r2[i], 0.5 * (l + q)); }
    if (any < r.length * 0.5) r.fill(0.036); // cadangan: radius tetap
    c.copy(e1).multiplyScalar(cx).addScaledVector(e2, cy);
    return { r, s0, ds, nSt, nSec, c, e1, e2, at(s, ang) { // radius terinterpolasi (bilinear) di stasiun s & sudut ang
      const fk = Math.min(nSt - 1.001, Math.max(0, (s - s0) / ds)), k = Math.floor(fk), tk = fk - k;
      const fj = ((ang / (2 * Math.PI)) % 1 + 1) % 1 * nSec, j = Math.floor(fj) % nSec, tj = fj - Math.floor(fj), j2 = (j + 1) % nSec;
      const a0 = r[k * nSec + j] * (1 - tj) + r[k * nSec + j2] * tj, a1 = r[(k + 1) * nSec + j] * (1 - tj) + r[(k + 1) * nSec + j2] * tj;
      return a0 * (1 - tk) + a1 * tk;
    } };
  }
  const BPROF = armProfile(hArmLB, AX_LB, 0.04, 0.24, 0.01, 12);
  // sudut awal lilitan = sisi lengan yang menghadap atas-kamera pada pose membalut (pose dihitung sekali di sini)
  const BANG0 = (() => { const o = new THREE.Object3D(); aimArm2(o, AX_LB, new THREE.Vector3(...BAND_P), new THREE.Vector3(...BAND_D), BAND_H, BAND_IN, null);
    const d = new THREE.Vector3(0, 1, 0.5).normalize().applyQuaternion(o.quaternion.invert()); return Math.atan2(d.dot(BPROF.e2), d.dot(BPROF.e1)); })();
  const BDIR = 1; // arah lilitan (tanda sudut)
  // titik permukaan pita (ruang lokal lengan): fase φ (rad, 0..6π), offset melintang dv (m), angkat dr (m)
  const bandPt = (phi, dv, dr, out) => { const s = BT.s0 + BT.pitch * phi / (2 * Math.PI) + dv, ang = BANG0 + BDIR * phi, r = BPROF.at(s, ang) + 0.0012 + 0.00025 * phi / (2 * Math.PI) + dr;
    return out.copy(BPROF.c).addScaledVector(AX_LB, s).addScaledVector(BPROF.e1, Math.cos(ang) * r).addScaledVector(BPROF.e2, Math.sin(ang) * r); };
  // tekstur kasa 128² (bisa diulang di u): gading, anyaman 7 % lebih gelap + serat, tepi v berjumbai (alfa) & sedikit bayang
  function gauzeTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), im = x.createImageData(128, 128), d = im.data;
    let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const fr = new Float32Array(128 * 2); for (let i = 0; i < 256; i++) fr[i] = rnd();
    for (let y = 0; y < 128; y++) for (let i = 0; i < 128; i++) {
      const weave = (i % 6 < 2 ? 0.93 : 1) * (y % 6 < 2 ? 0.94 : 1), fib = 0.97 + 0.05 * rnd(), ev = Math.min(y, 127 - y) / 127;
      const shade = weave * fib * (0.8 + 0.2 * Math.min(1, ev * 7)) * (Math.min(y, 127 - y) < 7 ? 0.8 : 1); // tepi pita lebih gelap → batas lilitan terbaca
      const jag = (y < 64 ? fr[i] : fr[128 + i]) * 3.2 + (i % 6 < 2 ? 1.2 : 0), k = (y * 128 + i) * 4;
      d[k] = 239 * shade; d[k + 1] = 233 * shade; d[k + 2] = 218 * shade; d[k + 3] = Math.min(y, 127 - y) < jag ? 0 : 255;
    }
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function spiralTex() { // tutup gulungan: cincin spiral lapisan kasa + inti karton
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'); x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(120,105,80,0.35)'; x.lineWidth = 0.8; x.beginPath();
    for (let a = 0; a < 2 * Math.PI * 9; a += 0.08) { const r = 13 + a / (2 * Math.PI) * 2.1; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    x.stroke(); x.fillStyle = '#b9a37f'; x.beginPath(); x.arc(32, 32, 12.5, 0, 7); x.fill(); x.fillStyle = '#6b5b44'; x.beginPath(); x.arc(32, 32, 10, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const gTex = gauzeTex();
  const gauzeM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: gTex, bumpMap: gTex, bumpScale: 0.6, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5 });
  const BSEG = BT.turns * BT.seg, BROW = BT.rows, bandPos = new Float32Array((BSEG + 1) * BROW * 3), bandHead = new Float32Array(BROW * 3);
  const bandGeo = new THREE.BufferGeometry();
  { const uv = new Float32Array((BSEG + 1) * BROW * 2), nr = new Float32Array(bandPos.length), idx = [], p = new THREE.Vector3(), q = new THREE.Vector3(); let len = 0;
    for (let i = 0; i <= BSEG; i++) {
      const phi = i / BT.seg * 2 * Math.PI;
      if (i) len += bandPt(phi, 0, 0, p).distanceTo(bandPt(phi - 2 * Math.PI / BT.seg, 0, 0, q));
      for (let j = 0; j < BROW; j++) {
        const k = i * BROW + j, ang = BANG0 + BDIR * phi;
        bandPt(phi, (j / (BROW - 1) - 0.5) * BT.w, 0, p); p.toArray(bandPos, k * 3);
        q.copy(BPROF.e1).multiplyScalar(Math.cos(ang)).addScaledVector(BPROF.e2, Math.sin(ang)); q.toArray(nr, k * 3);
        uv[k * 2] = len / 0.03; uv[k * 2 + 1] = j / (BROW - 1);
      }
      if (i < BSEG) for (let j = 0; j < BROW - 1; j++) { const a = i * BROW + j, b = a + BROW; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    bandGeo.setAttribute('position', new THREE.BufferAttribute(bandPos, 3));
    bandGeo.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    bandGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    bandGeo.setIndex(idx); bandGeo.setDrawRange(0, 0); }
  const wrap = new THREE.Mesh(bandGeo, gauzeM);
  hArmLB.add(wrap);
  let bandCol = -1; // kolom ujung yang sedang diinterpolasi (dipulihkan sebelum menulis kolom berikutnya)
  function bandGrow(phi) { // pita tampil sampai fase phi (menerus): segmen utuh lewat drawRange, kolom ujung digeser
    const f = Math.max(0, Math.min(BSEG, phi / (2 * Math.PI) * BT.seg)), n = Math.min(BSEG, Math.ceil(f)), col = n, t = f - (n - 1);
    if (bandCol >= 0) { bandPos.set(bandHead, bandCol * BROW * 3); bandCol = -1; }
    if (n > 0 && t < 1) { for (let j = 0; j < BROW * 3; j++) bandHead[j] = bandPos[col * BROW * 3 + j]; bandCol = col;
      for (let j = 0; j < BROW * 3; j++) { const a = (col - 1) * BROW * 3 + j; bandPos[col * BROW * 3 + j] = bandPos[a] + (bandHead[j] - bandPos[a]) * t; } }
    bandGeo.setDrawRange(0, n * (BROW - 1) * 6);
    bandGeo.attributes.position.needsUpdate = true;
  }
  // gulungan (sumbu Y): sisi bertekstur kasa, tutup bergambar spiral; diskalakan 27 → 22 mm
  const capM = new THREE.MeshStandardMaterial({ map: spiralTex(), roughness: 0.95 });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, BT.w, 24, 1), [gauzeM, capM, capM]);
  // pita bebas: 3 stasiun × 2 tepi (ruang kamera), ditulis ulang tiap frame
  const tailPos = new Float32Array(18), tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  tailGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0.8, 0, 0.8, 1, 1.6, 0, 1.6, 1]), 2));
  tailGeo.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  const tail = new THREE.Mesh(tailGeo, gauzeM);
  // plester 2 × 5 cm (muncul di akhir di bawah ibu jari)
  const plaster = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.0008, 0.05), new THREE.MeshStandardMaterial({ color: '#d7b08a', roughness: 0.7 }));
  hArmLB.add(plaster);
  const kit = new THREE.Group(), lid = new THREE.Group();
  { const kg = props.kit ? props.kit.clone() : null;
    if (kg) { kg.computeBoundingBox(); const bb = kg.boundingBox, c = bb.getCenter(new THREE.Vector3()); kg.translate(-c.x, -bb.min.y, -c.z); const m = new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.scale.setScalar(0.4); kit.add(m); kit.userData.h = (bb.max.y - bb.min.y) * 0.4; kit.userData.d = (bb.max.z - bb.min.z) * 0.4; kit.userData.w = (bb.max.x - bb.min.x) * 0.4; }
    else { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.1), new THREE.MeshStandardMaterial({ color: '#1f8a4c' })); m.position.y = 0.0275; kit.add(m); kit.userData.h = 0.055; kit.userData.d = 0.1; kit.userData.w = 0.14; }
    const Lm = new THREE.Mesh(new THREE.BoxGeometry(kit.userData.w * 1.02, 0.008, kit.userData.d * 1.02), new THREE.MeshStandardMaterial({ color: '#23955a', roughness: 0.6 }));
    Lm.position.set(0, 0.004, kit.userData.d * 0.51);
    const cr1 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.003, 0.011), new THREE.MeshStandardMaterial({ color: '#ffffff' })), cr2 = cr1.clone(); cr2.rotation.y = Math.PI / 2;
    cr1.position.set(0, 0.0095, kit.userData.d * 0.51); cr2.position.copy(cr1.position);
    lid.add(Lm, cr1, cr2); lid.position.set(0, kit.userData.h, -kit.userData.d * 0.51); kit.add(lid); }
  const syringe = new THREE.Group(), plunger = new THREE.Group(); // jarum ke −Y, pendorong di +Y
  { const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 14), new THREE.MeshStandardMaterial({ color: '#eef6fa', roughness: 0.15, transparent: true, opacity: 0.8 }));
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.06, 12), new THREE.MeshStandardMaterial({ color: '#e0533b', emissive: '#7a2016' }));
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.03, 6), new THREE.MeshStandardMaterial({ color: '#d8dce2', metalness: 0.8, roughness: 0.2 }));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.008, 10), new THREE.MeshStandardMaterial({ color: '#ff9a3c', roughness: 0.5 }));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 6), new THREE.MeshStandardMaterial({ color: '#3a3d46' })), thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.004, 12), rod.material);
    liquid.position.y = -0.008; hub.position.y = -0.044; needle.position.y = -0.063; rod.position.y = 0.055; thumb.position.y = 0.081;
    liquid.geometry.translate(0, 0.03, 0); liquid.position.y = -0.038; // menyusut dari atas (dasar tetap)
    plunger.add(rod, thumb); syringe.add(barrel, liquid, hub, needle, plunger);
    syringe.userData.liquid = liquid; syringe.scale.setScalar(1.45); }
  // kaleng minuman energi (asal = pusat kaleng, tutup di +Y): badan, pita warna, tutup, cincin pembuka berengsel
  const can = new THREE.Group(), canTab = new THREE.Group();
  { const alu = new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 0.85, roughness: 0.28 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.112, 22), new THREE.MeshStandardMaterial({ color: '#1f6fd6', metalness: 0.55, roughness: 0.35 }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0293, 0.0293, 0.03, 22), new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.4, roughness: 0.4 }));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.029, 0.008, 22), alu), bot = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.024, 0.008, 22), alu);
    top.position.y = 0.06; bot.position.y = -0.06; band.position.y = 0.012;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 0.022), alu); ring.position.z = 0.011; // cincin: engsel di tengah tutup
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.001, 0.014), new THREE.MeshBasicMaterial({ color: '#15171b' })); hole.position.set(0, 0.0645, -0.013); hole.visible = false;
    canTab.add(ring); canTab.position.set(0, 0.065, -0.004);
    can.add(body, band, top, bot, canTab, hole);
    can.userData.hole = hole; }
  for (const o of [kit, syringe, can, roll, hArmLB, tail, ...shells, spl, spent]) o.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
  heal.add(hArmL, hArmR, hArmC, hArmLB, roll, tail, kit);
  hArmR.add(syringe, can);
  // granat di tangan kanan (fp_hand_nade, asal = pusat granat) + tangan kiri untuk mencabut pin
  const nadeRig = new THREE.Group(), nArm = armPiece('fp_hand_nade', AX_N), nArmL = armPiece('fp_hand_l', AX_L), nadeMesh = {};
  nadeRig.add(nArm, nArmL);
  nadeRig.visible = false; // ditempel ke root hanya selama dipakai
  for (const nk of Object.keys(NADES)) {
    const src = glbNode(nk), m = src ? dressVm(src.clone(true), true) : new THREE.Mesh(gunGeometry(nk), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    m.position.set(0, 0, 0); m.visible = false; m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    nArm.add(m); nadeMesh[nk] = m;
  }
  // tangan kosong: dua lengan dalam posisi jaga di bawah layar; tinju = satu lengan menyodok ke tengah lalu kembali
  // kepalan (asal di pergelangan, buku jari ke −Z): punggung tangan, empat jari menekuk rapat, jempol melintang di depan jari
  function fistHandMesh(sd) {
    const g = new THREE.Group(), add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(vwxOf(geo), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
    add(new THREE.BoxGeometry(0.08, 0.036, 0.07), glove, 0, 0.012, -0.05); // punggung tangan
    for (let i = 0; i < 4; i++) {
      const x = -0.0285 + i * 0.019, dz = i === 0 || i === 3 ? 0.004 : 0;
      add(new THREE.SphereGeometry(0.0125, 10, 8), glove, x, 0.018, -0.086 + dz); // buku jari
      add(new THREE.CapsuleGeometry(0.0098, 0.03, 3, 8), glove, x, -0.004, -0.094 + dz); // ruas pertama (turun dari buku jari)
      add(new THREE.CapsuleGeometry(0.0092, 0.034, 3, 8), glove, x, -0.026, -0.07 + dz, Math.PI / 2); // ruas kedua (melipat ke telapak)
    }
    add(new THREE.BoxGeometry(0.074, 0.03, 0.05), glove, 0, -0.016, -0.045); // telapak di balik jari
    add(new THREE.CapsuleGeometry(0.0105, 0.04, 3, 8), glove, -sd * 0.012, -0.034, -0.096, 0, 0, Math.PI / 2 - sd * 0.25); // jempol melintang
    add(new THREE.CapsuleGeometry(0.012, 0.03, 3, 8), glove, -sd * 0.04, -0.018, -0.06, Math.PI / 2 - 0.5, 0, 0); // pangkal jempol
    add(new THREE.CylinderGeometry(0.036, 0.038, 0.03, 12), cuff, 0, 0, 0.0, Math.PI / 2);
    return g;
  }
  const fistRig = new THREE.Group(), fistFore = [0, 1].map(() => new THREE.Mesh(vwxOf(new THREE.CylinderGeometry(0.034, 0.045, 1, 14)), sleeve)), fistHand = [fistHandMesh(-1), fistHandMesh(1)];
  fistRig.add(...fistFore, ...fistHand);
  fistRig.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  fistRig.visible = false; // ditempel ke root hanya selama dipakai
  const fA = new THREE.Vector3(), fB = new THREE.Vector3(), fD = new THREE.Vector3(), fZ = new THREE.Vector3(0, 0, -1);
  function fistLimb(m, a, b) { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(1, a.distanceTo(b), 1); m.quaternion.setFromUnitVectors(UPV, fD.copy(b).sub(a).normalize()); }
  function fistPlace(h, wrist, elbow, roll0) { h.position.copy(wrist); h.quaternion.setFromUnitVectors(fZ, fD.copy(wrist).sub(elbow).normalize()); h.rotateZ(roll0); } // buku jari menjauh dari siku
  const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0016, 6, 16), brassM); // cincin pin yang dicabut tangan kiri
  pinRing.frustumCulled = false; nArmL.add(pinRing);

  // ---------- optik terpasang (v6): optik bawaan / scope aksesori di titik pasang rel, pisir lipat mengikuti ----------
  function lensRes(renderer) { // resolusi target yang sedang digambar (post: rtScene = ukuran kanvas)
    const U = this.material.uniforms, rt = renderer.getRenderTarget();
    if (rt) U.uRes.value.set(rt.width, rt.height); else U.uRes.value.copy(renderer.getDrawingBufferSize(_rs));
  }
  function syncOptic(G, id) {
    if (G.optId === id) return;
    G.optId = id;
    const O = (id && G.optics && G.optics[id]) || null;
    for (const k in G.optics || {}) G.optics[k].root.visible = G.optics[k] === O;
    G.opt = O;
    if (G.buisUp) G.buisUp.visible = !O;
    if (G.buisDn) G.buisDn.visible = !!O;
  }
  const TAN27 = Math.tan(27 * D2R), IRON_D = 0.46; // pisir besi: jarak mata seperti sebelum v6
  function reliefOf(O) { // jarak mata ke lensa okuler: lensa berperbesaran mengisi `fill` setengah tinggi layar view-model (54°)
    const m = O.meta;
    if (m && m.relief) return m.relief;
    if (!m || !m.fill) return 0.16;
    return Math.max(0.035, Math.min(0.11, m.lensR / (m.fill * TAN27)));
  }
  // Cakram pandang optik berperbesaran: saat membidik, cakram lensa (penulis stensil) dibesarkan sampai mengisi `fill`
  // setengah tinggi layar pada jarak mata `relief`. Rumah okuler yang jatuh di dalamnya tidak digambar, jadi yang tersisa
  // hanya bibir eyecup sebagai cincin tipis; di pinggul cakram = lensa okuler sebenarnya (skala 1).
  function viewScale(O, ads) {
    const m = O.meta;
    if (!m || !m.fill || !m.relief) return 1;
    const k = m.fill * TAN27 * m.relief / m.lensR, a = ads * ads * (3 - 2 * ads);
    return 1 + (Math.max(1, k) - 1) * a;
  }
  // ---------- Persiapan animasi per senjata (setelah model GLB terpasang) ----------
  // titik kerja tangan kiri (ruang senjata), magasin cadangan yang dijatuhkan, slide pistol (dipisah dari model)
  const _bb = new THREE.Box3(), _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _q3 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  function rigGun(G, kind) {
    G.armL = !!(G.handL && G.handL.name.startsWith('fp_hand_l'));
    G.armR = !!(G.handR && G.handR.name === 'fp_hand_r');
    const R = G.handRest.toArray();
    let mb = null;
    if (G.mag) { // kotak magasin (ruang lokal magasin): tinggi & tengah untuk titik pegang
      _bb.makeEmpty();
      G.mag.updateMatrixWorld(true);
      _m4.copy(G.mag.matrixWorld).invert();
      G.mag.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); _bb.union(o.geometry.boundingBox.clone().applyMatrix4(_m4b.multiplyMatrices(_m4, o.matrixWorld))); } });
      mb = { y0: _bb.min.y, y1: _bb.max.y, z: (_bb.min.z + _bb.max.z) / 2, z0: _bb.min.z, z1: _bb.max.z };
      G.magDrop = G.mag.clone(true); // magasin lama yang jatuh (magasin baru = G.mag)
      G.magDrop.visible = false;
      G.g.add(G.magDrop);
    }
    const m0 = G.mag0 ? G.mag0.toArray() : vAdd(R, 0, -0.05, 0.2);
    // titik pegang magasin (pusat genggaman) saat terpasang; pistol: pangkal magasin (didorong telapak dari bawah)
    const pis = kind === 'pistol';
    const mg = mb ? (pis ? [m0[0] - 0.004, m0[1] + mb.y0 - 0.012, m0[2] + mb.z + 0.004] : [m0[0] - 0.006, m0[1] + mb.y0 * 0.55, m0[2] + mb.z + 0.01]) : vAdd(R, 0, -0.08, 0.2);
    const CH = { // titik kokang: tepuk tombol bolt (kiri, di atas lubang magasin) / tarik tuas samping / slide pistol
      ar: [-0.036, 0.076, -0.068], burst: [-0.036, 0.076, -0.064], dmr: [-0.038, 0.08, -0.075],
      smg: [-0.036, 0.112, -0.17], pdw: [-0.034, 0.118, -0.12], lmg: [-0.052, 0.112, -0.2],
      pistol: [0.0, 0.112, 0.012], sniper: [0.05, 0.062, 0.042],
    };
    G.rp = {
      mg, pre: vAdd(mg, -0.005, -0.075, 0.01), po: [R[0] - 0.2, R[1] - 0.6, Math.max(R[2] + 0.4, 0.15)],
      ch: CH[kind] || vAdd(R, 0, 0.06, 0.1), port: kind === 'shotgun' ? [0, 0.03, -0.1] : null,
    };
    if (kind === 'pistol' && !G.slide) { // cadangan (GLB lama): slide = segitiga logam di atas rangka (y > 0,0618) → bisa mundur saat menembak / terkunci saat kosong
      const parts = [];
      G.g.traverse((o) => { if (o.isMesh && o.parent && (o.parent === G.g.children.find((c) => c.name === 'pistol') || o.parent.name === 'pistol' || o.name.startsWith('pistol'))) parts.push(o); });
      const slide = new THREE.Group();
      for (const m of parts) {
        const nm = (m.material && m.material.name) || '';
        if (!/^(metal|dark|gold)/.test(nm)) continue;
        const g = m.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, keep = [], sl = [];
        for (let i = 0; i + 2 < n; i += 3) {
          const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
          (pos.getY(a) + pos.getY(b) + pos.getY(c) > 3 * 0.0618 ? sl : keep).push(a, b, c);
        }
        if (!sl.length) continue;
        const mk = (ind) => { const ng = new THREE.BufferGeometry(); for (const k in g.attributes) ng.setAttribute(k, g.attributes[k]); ng.setIndex(ind); return ng; };
        const sm = new THREE.Mesh(mk(sl), m.material);
        sm.frustumCulled = false; sm.name = m.name + '_slide';
        m.geometry = mk(keep);
        m.updateWorldMatrix(true, false);
        sm.matrix.copy(m.matrix); sm.matrix.decompose(sm.position, sm.quaternion, sm.scale); sm.matrixAutoUpdate = false; sm.updateMatrix();
        slide.add(sm);
      }
      if (slide.children.length) { (parts[0].parent || G.g).add(slide); G.slide = slide; }
    }
  }
  function heldPose(G) { // tangan / magasin / pompa / bolt / silinder / laras / slide ke posisi diam
    if (G.handL) { G.handL.position.copy(G.handL0); G.handL.quaternion.identity(); }
    if (G.handR && G.handR0) { G.handR.position.copy(G.handR0); G.handR.quaternion.identity(); }
    if (G.mag && G.mag0) { G.mag.position.copy(G.mag0); G.mag.quaternion.identity(); G.mag.visible = true; }
    if (G.magDrop) G.magDrop.visible = false;
    if (G.pump) G.pump.position.z = G.pumpZ0 ?? G.pump.position.z;
    for (const k of ['bolt', 'cyl', 'brk']) if (G[k]) { G[k].position.copy(G[k + '0']); G[k].quaternion.copy(G[k + 'Q']); }
    if (G.slide) G.slide.position.z = st.mag === 0 ? 0.022 : 0;
    for (const s of shells) s.visible = false;
    spl.visible = spent.visible = false;
  }

  // ---------- Isi ulang ----------
  // Pose senjata (diputar di pegangan): tilt = [pitch, yaw, roll] rad, shift = geser (m, ruang dasar ≈ kamera).
  const RCFG = {
    ar: { tilt: [0.16, 0.3, -0.6], shift: [-0.06, 0.06, 0.05], ch: 'slap' }, burst: { tilt: [0.16, 0.3, -0.6], shift: [-0.06, 0.06, 0.05], ch: 'slap' },
    dmr: { tilt: [0.14, 0.3, -0.55], shift: [-0.06, 0.065, 0.06], ch: 'slap' }, smg: { tilt: [0.15, 0.28, -0.58], shift: [-0.05, 0.055, 0.05], ch: 'pull' },
    pdw: { tilt: [0.15, 0.28, -0.58], shift: [-0.05, 0.055, 0.05], ch: 'pull' }, lmg: { tilt: [0.16, 0.32, -0.5], shift: [-0.07, 0.07, 0.06], ch: 'pull' },
    sniper: { tilt: [0.13, 0.28, -0.5], shift: [-0.06, 0.065, 0.06], ch: 'bolt' }, pistol: { tilt: [0.3, 0.26, -0.48], shift: [-0.05, 0.055, 0.04], ch: 'rack' },
    revolver: { tilt: [0.5, 0.3, -0.85], shift: [-0.06, 0.07, 0.05] }, shotgun: { tilt: [0.12, 0.32, -0.85], shift: [-0.06, 0.065, 0.05] },
    dbs: { tilt: [-0.1, 0.3, -0.35], shift: [-0.05, 0.06, 0.05] },
  };
  // arah lengan bawah tangan kiri (ruang dasar): diam, memegang magasin di bawah senjata, ke kantong, menepuk/menarik tuas
  const FD = { rest: AXL, mag: [-0.22, -0.88, 0.42], pouch: [-0.25, -0.75, 0.6], slap: [-0.42, -0.8, 0.44], pull: [-0.5, -0.55, 0.66], rack: [-0.45, -0.62, 0.64], port: [-0.25, -0.85, 0.45] };
  // Lini waktu isi ulang magasin. Kunci (ruang senjata kecuali fdir): rot/pos = pose senjata, hand = pusat genggaman tangan
  // kiri, fdir = arah lengan bawah, roll = putaran lengan. ev: out = magasin lepas, grab = magasin lama dipegang,
  // seat = magasin baru terpasang, ch = kokang; cues = bunyi [u, jenis].
  function magKeys(G, kind, empty) {
    const C = RCFG[kind], T = C.tilt, Sh = C.shift, R = G.handRest.toArray(), rp = G.rp, MG = rp.mg, PRE = rp.pre, PO = rp.po, CHP = rp.ch;
    const pis = kind === 'pistol', heavy = kind === 'lmg', snip = kind === 'sniper';
    const Tc = [T[0] + 0.05, T[1] - 0.08, T[2] + 0.16]; // condong ke tangan saat mengokang
    const rM = pis ? 0.9 : 0.35, rS = 0.6, rP = pis ? 1.9 : 0.4; // roll lengan: pegang magasin / tepuk / tarik
    // waktu (fraksi durasi): sniper & lmg lebih santai, pistol lebih rapat
    const X = snip ? { tin: 0.1, out: 0.04, po: 0.2, poE: 0.27, pre: 0.4, seat: 0.48, ch0: 0.58, ch: 0.62, chE: 0.86, back: 0.94 }
      : heavy ? { tin: 0.08, out: 0.03, po: 0.19, poE: 0.27, pre: 0.48, seat: 0.58, ch0: 0.69, ch: 0.73, chE: 0.8, back: 0.92 }
        : pis ? { tin: 0.12, out: 0.05, po: 0.22, poE: 0.28, pre: 0.44, seat: 0.54, ch0: 0.64, ch: 0.72, chE: 0.78, back: 0.92 }
          : { tin: 0.15, out: 0.05, po: 0.22, poE: 0.3, pre: 0.46, seat: 0.56, ch0: 0.64, ch: 0.7, chE: 0.76, back: 0.9 };
    const doCh = empty && C.ch !== 'bolt'; // runduk: kokang bolt dengan tangan kanan (lihat boltPose)
    let hand, fdir, roll, ev, cues;
    const rot = [kP(0, Z3), kP(0.035, [-0.035, 0.02, 0.03]), kP(X.tin, vAdd(T, 0.03, 0.02, -0.05)), kP(X.tin + 0.06, T)];
    const pos = [kP(0, Z3), kP(0.035, [0.004, -0.012, 0.01]), kP(X.tin, vAdd(Sh, 0, 0.006, 0)), kP(X.tin + 0.06, Sh)];
    if (empty) {
      // magasin kosong: dijatuhkan (jempol kanan), tangan kiri ke kantong, magasin baru, masuk, (kokang), kembali
      hand = [kP(0, R), kP(X.out + 0.03, vAdd(R, -0.02, -0.07, 0.07)), kP(X.po, PO, 1), kP(X.poE, PO, 1), kP(X.pre - 0.05, vAdd(PRE, -0.03, -0.09, 0.05)), kP(X.pre, PRE, 1), kP(X.seat, MG, 1), kP(X.seat + 0.025, vAdd(MG, 0, 0.004, 0)), kP(X.seat + 0.05, vAdd(MG, -0.01, -0.03, 0.02))];
      fdir = [kP(0, AXL), kP(X.out + 0.03, FD.pouch), kP(X.po, FD.pouch), kP(X.poE, FD.pouch), kP(X.pre - 0.05, FD.mag), kP(X.pre, FD.mag), kP(X.seat + 0.05, FD.mag)];
      roll = [kS(0, 0), kS(X.out + 0.03, 0.2), kS(X.pre - 0.05, rM), kS(X.seat + 0.05, rM)];
      ev = { out: X.out, seat: X.seat, ch: doCh ? X.ch : -1, show: X.po };
      cues = [[X.out, 'out'], [X.seat, 'in']];
      if (doCh) {
        const sl = C.ch === 'slap', rk = C.ch === 'rack', A0 = sl ? vAdd(CHP, -0.05, 0.01, 0.02) : rk ? vAdd(CHP, 0, 0.03, -0.01) : vAdd(CHP, -0.03, 0.01, 0.0);
        const A1 = sl ? CHP : CHP, A2 = sl ? vAdd(CHP, -0.045, 0.0, 0.01) : rk ? vAdd(CHP, 0, 0.004, 0.045) : vAdd(CHP, -0.004, 0, 0.065);
        hand.push(kP(X.ch0, A0), kP(X.ch, A1, 1), kP(X.chE, A2, rk || C.ch === 'pull' ? 1 : 0));
        fdir.push(kP(X.ch0, sl ? FD.slap : rk ? FD.rack : FD.pull), kP(X.chE, sl ? FD.slap : rk ? FD.rack : FD.pull));
        roll.push(kS(X.ch0, sl ? rS : rP), kS(X.chE, sl ? rS : rP));
        cues.push([sl ? X.ch : X.chE, 'bolt']);
        rot.push(kP(X.seat, T), kP(X.ch0, Tc), kP(X.chE, Tc));
        pos.push(kP(X.seat, Sh), kP(X.ch0, vAdd(Sh, 0.01, 0.0, 0)), kP(X.chE, vAdd(Sh, 0.01, 0.0, 0)));
      } else { rot.push(kP(X.seat + 0.06, T)); pos.push(kP(X.seat + 0.06, Sh)); }
    } else {
      // masih ada peluru: magasin lama dicabut & disimpan, magasin baru masuk, ditepuk; tanpa kokang
      // waktu taktis: pegang setelah senjata selesai dimiringkan (magasin tidak berputar di lubangnya), cabut, simpan di
      // kantong (di luar layar), ambil yang baru, sejajarkan, masuk, tepuk
      const g0 = X.tin + 0.05, po = g0 + 0.2, poE = po + 0.06, ap = poE + 0.1, pr = ap + 0.05, sT = pr + 0.07;
      hand = [kP(0, R), kP(g0 - 0.06, vAdd(MG, -0.025, -0.06, 0.05)), kP(g0, MG, 1), kP(g0 + 0.04, vAdd(MG, 0, -0.012, 0), 1), kP(g0 + 0.09, vAdd(MG, -0.01, -0.13, 0.03)), kP(po, PO, 1), kP(poE, PO, 1), kP(ap, vAdd(PRE, -0.03, -0.09, 0.05)), kP(pr, PRE, 1), kP(sT, MG, 1), kP(sT + 0.035, vAdd(MG, -0.008, -0.035, 0.02)), kP(sT + 0.06, vAdd(MG, 0, -0.008, 0.004), 1), kP(sT + 0.09, vAdd(MG, -0.015, -0.05, 0.03))];
      fdir = [kP(0, AXL), kP(g0 - 0.06, FD.mag), kP(g0 + 0.09, FD.mag), kP(po, FD.pouch), kP(poE, FD.pouch), kP(ap, FD.mag), kP(sT + 0.09, FD.mag)];
      roll = [kS(0, 0), kS(g0 - 0.06, rM), kS(g0 + 0.09, rM), kS(po, 0.2), kS(poE, 0.2), kS(ap, rM), kS(sT + 0.09, rM)];
      ev = { grab: g0, out: g0 + 0.04, seat: sT, ch: -1, swap: (po + poE) / 2 };
      cues = [[g0 + 0.04, 'out'], [sT, 'in'], [sT + 0.06, 'tap']];
      rot.push(kP(sT, T), kP(sT + 0.06, vAdd(T, 0.02, 0, 0.03)));
      pos.push(kP(sT, Sh), kP(sT + 0.06, Sh));
    }
    if (snip && empty) { // runduk: tangan kiri kembali ke penyangga dulu, lalu tangan kanan mengokang bolt
      hand.push(kP(X.seat + 0.075, vAdd(R, 0, -0.006, 0.006)), kP(X.ch0, R, 1)); fdir.push(kP(X.seat + 0.075, AXL)); roll.push(kS(X.seat + 0.075, 0));
      rot.push(kP(X.ch0, vAdd(T, 0, -0.05, 0.12)), kP(X.chE, vAdd(T, 0, -0.05, 0.12)));
    }
    // kembali ke pegangan: senjata berputar balik dengan sedikit lewat lalu diam
    const last = hand[hand.length - 1][0], b0 = Math.max(last + 0.04, X.back - 0.12, rot[rot.length - 1][0] + 0.02, pos[pos.length - 1][0] + 0.02);
    hand.push(kP(X.back, vAdd(R, 0, -0.006, 0.008)), kP(1, R));
    fdir.push(kP(X.back, AXL), kP(1, AXL));
    roll.push(kS(X.back, 0), kS(1, 0));
    rot.push(kP(b0, rot[rot.length - 1].slice(1, 4)), kP(X.back, [-0.03, -0.015, 0.035]), kP(1, Z3));
    pos.push(kP(b0, pos[pos.length - 1].slice(1, 4)), kP(X.back, [0, 0.005, -0.004]), kP(1, Z3));
    if (snip && empty) { ev.bolt = [X.ch0 - 0.04, X.chE]; cues.push([X.ch0 + (X.chE - X.ch0) * 0.42, 'bolt'], [X.ch0 + (X.chE - X.ch0) * 0.7, 'bolt']); }
    if (pis && empty) ev.slide = X.chE; // slide maju (dilepas) di akhir tarikan
    return { rot, pos, hand, fdir, roll, ev, cues, empty };
  }
  // Shotgun pompa: n selongsong lewat lubang isi di bawah receiver, satu per satu; kosong → dipompa di akhir.
  function shotgunKeys(G, n, empty) {
    const C = RCFG.shotgun, T = C.tilt, Sh = C.shift, R = G.handRest.toArray();
    const c0 = 0.13, c1 = empty ? 0.78 : 0.86, cl = (c1 - c0) / n;
    const rot = [kP(0, Z3), kP(0.035, [-0.03, 0.02, 0.03]), kP(0.1, vAdd(T, 0.02, 0, -0.06)), kP(0.16, T), kP(c1, T)];
    const pos = [kP(0, Z3), kP(0.035, [0.004, -0.01, 0.01]), kP(0.1, vAdd(Sh, 0, 0.005, 0)), kP(0.16, Sh), kP(c1, Sh)];
    const cues = [];
    for (let i = 0; i < n; i++) cues.push([c0 + (i + 0.62) * cl, 'shell']);
    if (empty) {
      rot.push(kP(0.83, [0.05, 0.08, -0.15]), kP(0.88, [-0.04, 0.05, -0.1]), kP(0.93, [0.03, 0.02, -0.04]), kP(1, Z3));
      pos.push(kP(0.83, [-0.02, 0.02, 0.02]), kP(0.88, [-0.01, 0.01, 0.04]), kP(0.93, [0, 0.004, 0]), kP(1, Z3));
      cues.push([0.875, 'pump'], [0.925, 'pump']);
    } else {
      rot.push(kP(0.95, [-0.02, -0.01, 0.03]), kP(1, Z3));
      pos.push(kP(0.95, [0, 0.004, -0.003]), kP(1, Z3));
    }
    return { rot, pos, ev: { c0, c1, cl, n, pump: empty ? [0.84, 0.95] : null }, cues, R };
  }
  // revolver: silinder diayun keluar, selongsong dikeluarkan, speedloader, silinder ditutup & diputar
  function revolverKeys(G) {
    const C = RCFG.revolver, T = C.tilt, Sh = C.shift, R = G.handRest.toArray(), cy = G.cyl0.toArray();
    const rear = vAdd(cy, -0.045, 0.002, 0.05); // belakang silinder saat terbuka (titik masuk speedloader)
    const rot = [kP(0, Z3), kP(0.08, vAdd(T, -0.25, 0, 0.1)), kP(0.16, [T[0] * 0.5, T[1], T[2] * 0.8]), kP(0.2, vAdd(T, 0.35, 0, 0)), kP(0.26, vAdd(T, 0.42, 0, 0)), kP(0.32, T), kP(0.62, T), kP(0.7, vAdd(T, 0.04, 0, 0.05)), kP(0.78, [0.15, 0.12, -0.25]), kP(0.88, [-0.03, -0.01, 0.03]), kP(1, Z3)];
    const pos = [kP(0, Z3), kP(0.08, vAdd(Sh, 0, -0.02, 0)), kP(0.2, vAdd(Sh, 0, 0.02, 0)), kP(0.32, Sh), kP(0.7, Sh), kP(0.88, [0, 0.004, -0.003]), kP(1, Z3)];
    const hand = [kP(0, R), kP(0.06, vAdd(cy, -0.04, -0.025, 0.02)), kP(0.1, vAdd(cy, -0.03, -0.02, 0.0), 1), kP(0.15, vAdd(cy, -0.06, -0.02, 0.01)), kP(0.2, vAdd(cy, -0.07, -0.01, -0.04), 1), kP(0.26, vAdd(cy, -0.07, -0.0, -0.06), 1), kP(0.38, vAdd(R, -0.15, -0.4, 0.2), 1), kP(0.42, vAdd(R, -0.15, -0.4, 0.2), 1), kP(0.52, vAdd(rear, -0.02, -0.07, 0.07)), kP(0.57, vAdd(rear, 0, 0, 0.035), 1), kP(0.61, rear, 1), kP(0.64, vAdd(rear, -0.03, -0.05, 0.05)), kP(0.7, vAdd(cy, -0.08, -0.02, 0.0)), kP(0.74, vAdd(cy, -0.04, 0.0, 0.0), 1), kP(0.82, vAdd(R, -0.02, -0.03, 0.03)), kP(0.9, R), kP(1, R)];
    const fdir = [kP(0, AXL), kP(0.06, [-0.45, -0.6, 0.65]), kP(0.26, [-0.55, -0.55, 0.6]), kP(0.38, FD.pouch), kP(0.42, FD.pouch), kP(0.52, [-0.3, -0.8, 0.5]), kP(0.64, [-0.3, -0.8, 0.5]), kP(0.7, [-0.55, -0.55, 0.6]), kP(0.74, [-0.55, -0.55, 0.6]), kP(0.9, AXL), kP(1, AXL)];
    const roll = [kS(0, 0), kS(0.06, 0.4), kS(0.26, 0.4), kS(0.38, 0.2), kS(0.52, 1.1), kS(0.64, 1.1), kS(0.7, 0.5), kS(0.74, 0.5), kS(0.9, 0), kS(1, 0)];
    return { rot, pos, hand, fdir, roll, ev: { open: [0.08, 0.15], eject: 0.24, spl: [0.44, 0.63], close: [0.7, 0.75] }, cues: [[0.13, 'open'], [0.24, 'eject'], [0.6, 'in'], [0.74, 'close']], rear };
  }
  // laras ganda: laras dipatahkan, 2 selongsong terlontar, n selongsong baru, ditutup dengan sentakan
  function dbsKeys(G, n) {
    const C = RCFG.dbs, T = C.tilt, Sh = C.shift, R = G.handRest.toArray(), hb = G.brk0.toArray();
    const br = vAdd(hb, 0, 0.03, 0.035); // belakang kamar peluru saat terbuka (ruang senjata, kira-kira)
    const rot = [kP(0, Z3), kP(0.06, vAdd(T, 0.08, 0, 0.04)), kP(0.12, vAdd(T, -0.08, 0, 0)), kP(0.18, T), kP(0.7, T), kP(0.74, vAdd(T, 0.18, 0, 0)), kP(0.79, vAdd(T, -0.06, 0, 0)), kP(0.86, [0.02, 0.04, -0.05]), kP(0.94, [-0.02, -0.01, 0.02]), kP(1, Z3)];
    const pos = [kP(0, Z3), kP(0.12, vAdd(Sh, 0, -0.015, 0)), kP(0.18, Sh), kP(0.74, Sh), kP(0.79, vAdd(Sh, 0, 0.015, 0)), kP(0.94, [0, 0.003, -0.002]), kP(1, Z3)];
    const fore = vAdd(R, 0, -0.035, 0.0); // tangan menekan laras ke bawah (memegang popor depan)
    const hand = [kP(0, R), kP(0.06, vAdd(R, 0, 0.012, 0)), kP(0.12, fore, 1), kP(0.18, vAdd(fore, -0.03, -0.05, 0.06)), kP(0.3, vAdd(R, -0.16, -0.4, 0.4), 1), kP(0.36, vAdd(R, -0.16, -0.4, 0.4), 1), kP(0.48, vAdd(br, -0.03, -0.06, 0.08))];
    const fdir = [kP(0, AXL), kP(0.12, AXL), kP(0.3, FD.pouch), kP(0.36, FD.pouch), kP(0.48, [-0.3, -0.75, 0.6])];
    const roll = [kS(0, 0), kS(0.12, 0), kS(0.3, 0.2), kS(0.48, 0.9)];
    const cues = [[0.11, 'open'], [0.15, 'eject']];
    for (let i = 0; i < n; i++) { const s0 = 0.5 + i * 0.09; hand.push(kP(s0, vAdd(br, i ? 0.012 : -0.012, -0.012, 0.03)), kP(s0 + 0.05, vAdd(br, i ? 0.012 : -0.012, -0.005, -0.012), 1)); cues.push([s0 + 0.05, 'shell']); }
    const sE = 0.5 + n * 0.09; // setelah selongsong terakhir: tangan ke popor depan, menutup laras (0,72–0,76)
    hand.push(kP(Math.min(sE + 0.03, 0.68), vAdd(fore, -0.02, -0.03, 0.04)), kP(0.73, vAdd(fore, 0, -0.012, 0), 1), kP(0.77, vAdd(R, 0, 0.008, 0)), kP(0.86, R), kP(1, R));
    fdir.push(kP(Math.min(sE + 0.03, 0.68), AXL), kP(1, AXL));
    roll.push(kS(sE - 0.01, 0.9), kS(Math.min(sE + 0.03, 0.68), 0), kS(1, 0));
    cues.push([0.76, 'close']);
    const sIn = [0.55, 0.64]; // waktu tiap selongsong masuk penuh
    return { rot, pos, hand, fdir, roll, ev: { open: [0.07, 0.14], close: [0.72, 0.76], eject: 0.15, n, sE, sIn, sHand: 0.4 }, cues, br };
  }
  function reloadKeys(G, kind, A) {
    const key = kind === 'shotgun' ? 's' + A.n + (A.empty ? 'e' : '') : kind === 'dbs' ? 'd' + Math.min(2, A.n) : kind === 'revolver' ? 'r' : A.empty ? 'e' : 't';
    G.rl ||= {};
    if (!G.rl[key]) G.rl[key] = kind === 'shotgun' ? shotgunKeys(G, A.n, A.empty) : kind === 'dbs' ? dbsKeys(G, Math.max(1, Math.min(2, A.n))) : kind === 'revolver' ? revolverKeys(G) : magKeys(G, kind, A.empty);
    return G.rl[key];
  }
  const aPos = new THREE.Vector3(), aRot = new THREE.Vector3(), hp = new THREE.Vector3(), fd = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const qAct = new THREE.Quaternion(), qActInv = new THREE.Quaternion(), eAct = new THREE.Euler();
  const _o3 = new THREE.Object3D();
  function actQ() { qAct.setFromEuler(eAct.set(aRot.x, aRot.y, aRot.z)); qActInv.copy(qAct).invert(); }
  // pose tangan kiri pada u (tanpa menyentuh adegan) → matriks ruang senjata (untuk offset magasin di tangan)
  function handMatAt(G, K, u, out) {
    curve(u, K.rot, aRot); actQ();
    curve(u, K.hand, hp); curve(u, K.fdir, fd);
    aimArm(_o3, AX_L, hp, fd, curve1(u, K.roll), qActInv);
    return out.compose(_o3.position, _o3.quaternion, ONE);
  }
  // magasin menempel tangan: off = H⁻¹ · M0 (dihitung di awal isi ulang dari pose kunci, bukan per frame)
  const _hm = new THREE.Matrix4(), _mm = new THREE.Matrix4();
  function magOffset(G, K, u, out) { handMatAt(G, K, u, _hm).invert(); return out.multiplyMatrices(_hm, _mm.makeTranslation(G.mag0.x, G.mag0.y, G.mag0.z)); }
  function attach(obj, hand, off) { // obj (anak senjata) = tangan · off
    _m4.compose(hand.position, hand.quaternion, ONE).multiply(off);
    _m4.decompose(obj.position, obj.quaternion, _v3);
  }
  // magasin lama jatuh bebas di ruang kamera (gravitasi + putaran), digambar sebagai anak senjata
  const drop = { on: false, t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), G: null };
  const _dq = new THREE.Quaternion(), _dm = new THREE.Matrix4(), _gm = new THREE.Matrix4();
  function dropMag(G, vx, vy, vz) {
    if (!G.magDrop) return;
    G.g.updateMatrix();
    _dm.multiplyMatrices(G.g.matrix, _mm.compose(G.mag.position, G.mag.quaternion, ONE));
    _dm.decompose(drop.p, drop.q, _v3);
    drop.v.set(vx, vy, vz); drop.w.set(-3 - Math.random() * 3, (Math.random() - 0.5) * 3, 2 + Math.random() * 2);
    drop.t = 0; drop.on = true; drop.G = G;
    G.magDrop.visible = true;
  }
  function updateDrop(dt) {
    if (!drop.on) return;
    const G = drop.G;
    drop.t += dt;
    drop.v.y -= 9.8 * dt;
    drop.p.addScaledVector(drop.v, dt);
    _dq.setFromAxisAngle(_v3.copy(drop.w).normalize(), drop.w.length() * dt);
    drop.q.premultiply(_dq);
    if (drop.t > 0.7 || !G.g.parent) { drop.on = false; G.magDrop.visible = false; return; }
    _gm.copy(G.g.matrix).invert().multiply(_dm.compose(drop.p, drop.q, ONE));
    _gm.decompose(G.magDrop.position, G.magDrop.quaternion, _v3);
  }
  // siklus bolt runduk (setelah tiap tembakan & di akhir isi ulang): tangan kanan ke tuas, naik, tarik, dorong, turun, kembali
  const BOLT_FD = [0.3, -0.72, 0.62], boltTip = new THREE.Vector3();
  function boltPose(G, u, w = 1) { // u 0..1 · w = bobot (pudar saat dibatalkan)
    if (!G.bolt) return;
    const up = ease(seg(u, 0.18, 0.3)) * (1 - ease(seg(u, 0.66, 0.76))), back = ease(seg(u, 0.32, 0.46)) * (1 - ease(seg(u, 0.5, 0.63)));
    G.bolt.position.copy(G.bolt0); G.bolt.position.z += 0.075 * back * w;
    G.bolt.quaternion.copy(G.boltQ); G.bolt.rotateZ(1.15 * up * w);
    if (!G.handR || !G.handR0) return;
    // ujung tuas (ruang senjata) mengikuti bolt
    boltTip.set(0.05, -0.028, 0.035).applyQuaternion(G.bolt.quaternion).add(G.bolt.position);
    const reach = ease(seg(u, 0.04, 0.18)) * (1 - ease(seg(u, 0.76, 0.94))) * w;
    hp.copy(G.handR0).lerp(tmp.copy(boltTip).add(tmp2.set(0.012, -0.03, 0.02)), reach);
    fd.set(AXR[0], AXR[1], AXR[2]).lerp(tmp.set(BOLT_FD[0], BOLT_FD[1], BOLT_FD[2]), reach);
    if (G.armR) aimArm(G.handR, AX_R, hp, fd, -0.9 * reach, qActInv);
    else G.handR.position.copy(hp);
  }
  // isi ulang: pose senjata → aPos/aRot; tangan kiri (kurva → aimArm), lalu barang yang menempel tangan (magasin,
  // speedloader, selongsong). w = bobot (1 = penuh; turun ke 0 saat dibatalkan → kembali halus ke pose diam)
  let rl = 0;
  function animReload(G, kind, A) {
    const u = A.u, w = A.w, K = A.K, ev = K.ev;
    curve(u, K.rot, aRot); curve(u, K.pos, aPos);
    if (w < 1) { aRot.multiplyScalar(w); aPos.multiplyScalar(w); }
    actQ();
    if (kind === 'shotgun') animShotgun(G, A, u, w);
    else {
      curve(u, K.hand, hp); curve(u, K.fdir, fd); rl = curve1(u, K.roll);
      if (kind === 'revolver') animRevolver(G, A, u, w);
      else if (kind === 'dbs') animDbs(G, A, u, w);
    }
    if (w < 1) { hp.lerp(G.handRest, 1 - w); fd.lerp(tmp.set(AXL[0], AXL[1], AXL[2]), 1 - w); rl *= w; }
    if (G.armL) aimArm(G.handL, AX_L, hp, fd, rl, qActInv); else G.handL.position.copy(hp);
    if (kind === 'shotgun' || kind === 'revolver' || kind === 'dbs') return;
    if (G.mag && G.mag0) { // magasin: lama jatuh / dicabut, baru dibawa tangan dari bawah layar, pas saat terpasang
      const inHand = u >= (K.empty ? ev.out : ev.grab) && u < ev.seat;
      if (!A.dropped && K.empty && u >= ev.out && w > 0.5) { A.dropped = true; dropMag(G, -0.3, -0.25, 0.22); }
      if (w < 0.5 || !inHand) { G.mag.position.copy(G.mag0); G.mag.quaternion.identity(); G.mag.visible = !(K.empty && inHand); }
      else { attach(G.mag, G.handL, !K.empty && u < ev.swap ? A.offA : A.offB); G.mag.visible = !K.empty || u >= ev.show; }
    }
    if (ev.bolt) { const b = seg(u, ev.bolt[0], ev.bolt[1]); if (b > 0 && b < 1) boltPose(G, b, w); else if (G.handR0) { G.handR.position.copy(G.handR0); G.handR.quaternion.identity(); } }
    if (G.slide) G.slide.position.z = !K.empty ? 0 : !ev.slide ? 0.022 : u < ev.slide - 0.06 ? 0.022 : u < ev.slide ? 0.022 + 0.012 * ease(seg(u, ev.slide - 0.06, ev.slide)) : 0.034 * (1 - easeIn(seg(u, ev.slide, ev.slide + 0.02)));
  }
  // shotgun: jalur selongsong (ruang senjata) dihitung langsung, tangan mengikuti selongsong → selongsong pasti masuk lubang isi
  function animShotgun(G, A, u, w) {
    const K = A.K, ev = K.ev, port = G.rp.port, sh = shells[0], R = G.handRest;
    const ci = Math.floor((u - ev.c0) / ev.cl), f = (u - ev.c0) / ev.cl - ci; // selongsong ke-ci, fase f
    const s = u > ev.c0 && u < ev.c1 && ci >= 0 && ci < ev.n ? f : -1;
    if (sh.parent !== G.g) G.g.add(sh);
    // titik jalur: sabuk (bawah layar) → depan lubang → di lubang → terdorong ke tabung
    const B = SG_BELT, Q = SG_PRE, I = SG_IN, T = SG_TUBE;
    if (s >= 0 && s < 0.72) {
      if (s < 0.4) tmp.set(port[0] + B[0], port[1] + B[1], port[2] + B[2]).lerp(tmp2.set(port[0] + Q[0], port[1] + Q[1], port[2] + Q[2]), easeOut(s / 0.4));
      else if (s < 0.56) tmp.set(port[0] + Q[0], port[1] + Q[1], port[2] + Q[2]).lerp(tmp2.set(port[0] + I[0], port[1] + I[1], port[2] + I[2]), ease((s - 0.4) / 0.16));
      else tmp.set(port[0] + I[0], port[1] + I[1], port[2] + I[2]).lerp(tmp2.set(port[0] + T[0], port[1] + T[1], port[2] + T[2]), ease((s - 0.56) / 0.16));
      sh.visible = w > 0.5 && s > 0.08 && s < 0.7;
      sh.position.copy(tmp);
      sh.rotation.set(0.3 * (1 - ease(s / 0.56)), 0, 0); // ujung depan sedikit naik saat diarahkan ke lubang
      hp.copy(tmp).add(tmp2.set(SG_HAND[0], SG_HAND[1], SG_HAND[2])); // genggaman di belakang-bawah selongsong, jempol mendorong
    } else {
      sh.visible = false;
      const back = s >= 0.72 ? ease((s - 0.72) / 0.28) : 1;
      hp.set(port[0] + T[0] + SG_HAND[0], port[1] + T[1] + SG_HAND[1], port[2] + T[2] + SG_HAND[2]).lerp(tmp2.set(port[0] + B[0] + SG_HAND[0], port[1] + B[1] + SG_HAND[1], port[2] + B[2] + SG_HAND[2]), back);
    }
    // masuk/keluar fase isi: dari & ke pompa (pose diam)
    const inK = ease(seg(u, 0.03, ev.c0 + 0.04)), outK = ease(seg(u, ev.c1 - 0.01, ev.c1 + 0.06));
    hp.lerp(R, 1 - inK); hp.lerp(R, outK);
    const kk = Math.min(inK, 1 - outK);
    fd.set(AXL[0], AXL[1], AXL[2]).lerp(tmp.set(FD.port[0], FD.port[1], FD.port[2]), kk);
    rl = SG_ROLL * kk;
    let pz = 0;
    if (ev.pump) { const p = seg(u, ev.pump[0], ev.pump[1]); pz = 0.085 * (ease(seg(p, 0, 0.42)) - ease(seg(p, 0.5, 0.92))); hp.z += pz; }
    if (G.pump) G.pump.position.z = G.pumpZ0 + pz * w;
  }
  const SG_BELT = [-0.06, -0.17, 0.12], SG_PRE = [-0.004, -0.045, 0.025], SG_IN = [0, -0.004, 0], SG_TUBE = [0, 0.002, -0.055], SG_HAND = [-0.012, -0.036, 0.036], SG_ROLL = 0.5;
  function animRevolver(G, A, u, w) {
    const ev = A.K.ev;
    if (!G.cyl) return;
    // silinder berayun ke kiri di engsel (bawah-kiri silinder), lalu ditutup & berputar
    const sw = ease(seg(u, ev.open[0], ev.open[1])) * (1 - ease(seg(u, ev.close[0], ev.close[1]))) * w;
    const ang = 1.25 * sw, px = -0.02, py = -0.026; // engsel relatif pusat silinder
    G.cyl.position.set(G.cyl0.x + px - px * Math.cos(ang) + py * Math.sin(ang), G.cyl0.y + py - px * Math.sin(ang) - py * Math.cos(ang), G.cyl0.z);
    G.cyl.quaternion.copy(G.cylQ); G.cyl.rotateZ(ang + (u > ev.close[1] ? easeOut(seg(u, ev.close[1], ev.close[1] + 0.07)) * Math.PI * 1.33 : 0));
    // selongsong kosong jatuh dari belakang silinder (moncong menghadap ke atas)
    const ej = (u - ev.eject) * A.dur;
    spent.visible = w > 0.5 && ej > 0 && ej < 0.45;
    if (spent.visible) {
      if (spent.parent !== G.g) G.g.add(spent);
      spent.position.set(G.cyl.position.x - 0.1 * ej, G.cyl.position.y - 0.03 * ej - 2.2 * ej * ej, G.cyl.position.z + 0.02 + 0.25 * ej + 1.5 * ej * ej);
      spent.rotation.set(-3 * ej, 0, 1.5 * ej);
    }
    // speedloader: dibawa tangan dari bawah, sejajar sumbu silinder di belakangnya, didorong masuk; tangan mengikuti
    const s0 = ev.spl[0], s1 = ev.spl[1];
    spl.visible = w > 0.5 && u > s0 && u < s1;
    if (u > s0 && u < s1 + 0.02) {
      if (spl.parent !== G.g) G.g.add(spl);
      const rz = G.cyl.position.z + 0.023, k1 = ease(seg(u, s0, s1 - 0.08)), k2 = ease(seg(u, s1 - 0.07, s1 - 0.02));
      tmp.set(G.cyl.position.x - 0.03, G.cyl.position.y - 0.12, rz + 0.12).lerp(tmp2.set(G.cyl.position.x, G.cyl.position.y, rz + 0.045), k1);
      tmp.lerp(tmp2.set(G.cyl.position.x, G.cyl.position.y, rz + 0.012), k2);
      spl.position.copy(tmp); spl.quaternion.copy(G.cyl.quaternion);
      const k = ease(seg(u, s0, s0 + 0.08)) * (1 - ease(seg(u, s1 - 0.005, s1 + 0.03)));
      hp.lerp(tmp.add(tmp2.set(-0.004, -0.036, 0.03)), k);
    }
  }
  function animDbs(G, A, u, w) {
    const ev = A.K.ev;
    if (!G.brk) return;
    const open = ease(seg(u, ev.open[0], ev.open[1])) * (1 - easeIn(seg(u, ev.close[0], ev.close[1]))) * w;
    G.brk.quaternion.copy(G.brkQ); G.brk.rotateX(-0.62 * open - 0.05 * Math.sin(seg(u, ev.open[1], ev.open[1] + 0.06) * Math.PI) * w);
    const t = (u - ev.eject) * A.dur;
    for (let i = 0; i < 2; i++) {
      const s = shells[i], x = i ? 0.012 : -0.012;
      if (s.parent !== G.g) G.g.add(s);
      s.visible = false;
      if (w < 0.5) continue;
      if (t > 0 && t < 0.45 && i < ev.n) { // dua selongsong kosong terlontar naik-mundur dari kamar
        tmp.set(x, 0.03, 0.01).applyQuaternion(G.brk.quaternion).add(G.brk.position);
        s.position.set(tmp.x + (0.35 + x * 6) * t, tmp.y + 0.55 * t - 4.9 * t * t, tmp.z + 0.18 * t);
        s.rotation.set(-6 * t, 0, (i ? 1 : -1) * 2.5 * t);
        s.visible = true; continue;
      }
      const sIn = ev.sIn[i]; // selongsong baru: di tangan → sejajar di belakang kamar → masuk
      if (i >= ev.n || u < ev.sHand || u > ev.close[1]) continue;
      s.visible = true;
      if (u < sIn - 0.05) { s.position.copy(hp).add(tmp.set(x * 0.8, 0.03, -0.012)); s.rotation.set(0.5, 0, 0); continue; }
      const k = ease(seg(u, sIn - 0.05, sIn));
      tmp.set(x, 0.03, 0.06 * (1 - k) - 0.024 * k).applyQuaternion(G.brk.quaternion).add(G.brk.position);
      s.position.copy(tmp); s.quaternion.copy(G.brk.quaternion);
      const wf = ease(seg(u, sIn - 0.075, sIn - 0.045)) * (1 - ease(seg(u, sIn + 0.005, sIn + 0.035))); // tangan mendorong selongsong ini
      if (wf > 0) hp.lerp(tmp.sub(tmp2.set(x * 0.8, 0.03, -0.012)), wf);
    }
  }
  function endReload(kind) { const G = guns[kind]; if (G) heldPose(G); }
  // ---------- Obat (ruang kamera) ----------
  // Lengan = potongan GLB yang diarahkan (aimArm2): telapak/genggaman di titik kunci, lengan bawah ke siku di luar layar,
  // putaran lengan dari arah barang yang dipegang (sumbu kaleng, jarum, gulungan) atau arah telapak. Senjata turun di awal
  // dan naik lagi tepat di akhir durasi aksi. scr(nx, ny, d): titik ruang kamera dari posisi layar (−1..1) & jarak d (m).
  const scr = (nx, ny, d) => [nx * 0.906 * d, ny * 0.51 * d, -d];
  const PALM = new THREE.Vector3(0, -1, 0), GRIPY = new THREE.Vector3(0, 1, 0), NEEDLE = new THREE.Vector3(0, -1, 0); // sumbu lokal: telapak kiri (ke bawah = telungkup), genggaman kanan
  const OFF_L = scr(-0.75, -1.9, 0.38), OFF_R = scr(0.8, -1.9, 0.36), FOFF_L = [-0.55, -0.8, 0.3], FOFF_R = [0.5, -0.8, 0.35];
  const ARM_P = scr(0.06, -0.36, 0.42), ARM_F = [-0.92, -0.26, 0.29], FR = [0.45, -0.72, 0.55]; // lengan kiri disodorkan melintang
  const DOWN = [0, -1, 0.15], UP = [0, 1, -0.1];
  const BAND_OFFL = scr(-0.6, -1.4, 0.4), BAND_OFFR = scr(0.6, -1.3, 0.38); // titik masuk/keluar lengan perban (tepat di luar layar)
  const HEAL_K = {
    band: { // perban 3,5 dtk: lengan kiri naik melintang, ujung kasa ditempel, gulungan mengorbit 3 lilitan, tekan + plester, periksa, turun
      gun: [0.07, 0.9],
      L: [kP(0, BAND_OFFL), kP(0.09, BAND_P, 1), kP(0.92, BAND_P, 1), kP(1, BAND_OFFL)],
      Lf: [kP(0, FOFF_L), kP(0.09, BAND_D), kP(0.92, BAND_D), kP(1, FOFF_L)],
      Lt: [kP(0, DOWN), kP(1, DOWN)], // tidak dipakai (putaran lengan dari BAND_IN)
      R: [kP(0, BAND_OFFR), kP(0.15, scr(0.25, -0.55, 0.4)), kP(0.82, scr(0.25, -0.55, 0.4)), kP(1, BAND_OFFR)],
      Rf: [kP(0, FOFF_R), kP(1, FOFF_R)],
      grab: [0.02, 0.15], stick: [0.1, 0.16], wrap: [0.16, 0.74], press: [0.74, 0.84], look: [0.84, 0.92], leave: [0.82, 0.98],
    },
    kit: { // P3K 6 dtk: kotak dibuka, suntikan diambil & dijentik, disuntikkan ke sisi dalam lengan kiri (tegak), dibuang
      gun: [0.045, 0.9],
      L: [kP(0, OFF_L), kP(0.02, OFF_L), kP(0.12, scr(-0.3, -0.42, 0.42), 1), kP(0.42, scr(-0.28, -0.44, 0.42), 1), kP(0.5, OFF_L, 1), kP(0.53, OFF_L), kP(0.62, scr(-0.16, -0.2, 0.4), 1), kP(0.84, scr(-0.16, -0.21, 0.4)), kP(0.94, OFF_L)],
      Lf: [kP(0, FOFF_L), kP(0.12, [-0.45, -0.8, 0.4]), kP(0.42, [-0.45, -0.8, 0.4]), kP(0.5, FOFF_L), kP(0.53, FOFF_L), kP(0.62, [-0.25, -0.85, 0.45]), kP(0.84, [-0.25, -0.85, 0.45]), kP(0.94, FOFF_L)],
      Lt: [kP(0, UP), kP(0.12, UP), kP(0.42, UP), kP(0.5, DOWN), kP(0.53, [1, 0, 0.2]), kP(0.94, [1, 0, 0.2])],
      R: [kP(0, OFF_R), kP(0.09, OFF_R), kP(0.16, scr(-0.12, -0.12, 0.4)), kP(0.19, scr(-0.15, -0.02, 0.41), 1), kP(0.235, scr(-0.12, -0.0, 0.43)), kP(0.29, scr(-0.22, -0.3, 0.42), 1), kP(0.36, scr(0.12, -0.02, 0.38)), kP(0.41, scr(0.14, 0.02, 0.38), 1), kP(0.44, scr(0.15, 0.0, 0.38)), kP(0.56, scr(0.18, -0.1, 0.4)), kP(0.6, scr(0.12, -0.18, 0.41), 1), kP(0.82, scr(0.12, -0.19, 0.41), 1), kP(0.86, scr(0.22, -0.15, 0.39)), kP(0.94, OFF_R)],
      Rf: [kP(0, FOFF_R), kP(0.16, FR), kP(0.29, FR), kP(0.36, [0.5, -0.75, 0.42]), kP(0.6, [0.2, -0.85, 0.5]), kP(0.82, [0.2, -0.85, 0.5]), kP(0.88, FR), kP(0.94, FOFF_R)],
      Rt: [kP(0, [-0.6, -0.6, -0.5]), kP(0.29, [-0.6, -0.6, -0.5]), kP(0.36, [-0.75, -0.2, -0.6]), kP(0.44, [-0.75, -0.25, -0.6]), kP(0.56, [-0.85, -0.35, -0.3]), kP(0.6, [-0.9, -0.25, -0.3]), kP(0.82, [-0.9, -0.25, -0.3]), kP(0.86, [-0.45, -0.75, -0.1]), kP(0.9, [0.3, -0.9, 0.2]), kP(0.94, [0.3, -0.9, 0.2])],
      lid: [0.17, 0.235], syr: [0.27, 0.9], inj: [0.6, 0.625, 0.79, 0.82], flick: [0.41, 0.44],
    },
    drink: { // minuman 4 dtk: kaleng diangkat, cincin ditarik tangan kiri, diminum (makin miring), kaleng diturunkan
      gun: [0.06, 0.88],
      L: [kP(0, OFF_L), kP(0.12, OFF_L), kP(0.19, scr(0.16, -0.12, 0.36)), kP(0.215, scr(0.2, -0.08, 0.36), 1), kP(0.24, scr(0.12, -0.04, 0.37)), kP(0.33, OFF_L)],
      Lf: [kP(0, FOFF_L), kP(0.19, [-0.75, -0.45, 0.5]), kP(0.24, [-0.75, -0.45, 0.5]), kP(0.33, FOFF_L)],
      Lt: [kP(0, DOWN), kP(0.19, [0.3, -0.6, -0.7]), kP(0.24, [0.3, -0.6, -0.7]), kP(0.33, DOWN)],
      R: [kP(0, OFF_R), kP(0.03, OFF_R), kP(0.15, scr(0.36, -0.42, 0.38), 1), kP(0.28, scr(0.35, -0.4, 0.38), 1), kP(0.335, [0.1, -0.06, -0.26]), kP(0.39, [0.06, -0.05, -0.21]), kP(0.81, [0.057, -0.044, -0.205]), kP(0.89, OFF_R)],
      Rf: [kP(0, FOFF_R), kP(0.15, FR), kP(0.28, FR), kP(0.335, [0.9, -0.4, -0.1]), kP(0.39, [0.9, -0.4, 0.1]), kP(0.81, [0.9, -0.42, 0.1]), kP(0.89, FOFF_R)],
      Rt: [kP(0, [0, 1, 0]), kP(0.15, [0.05, 1, 0.12]), kP(0.28, [0.05, 1, 0.12]), kP(0.335, [-0.1, 0.55, 0.8]), kP(0.39, [-0.15, -0.6, 0.8]), kP(0.81, [-0.1, -0.85, 0.5]), kP(0.85, [-0.1, 0.2, 0.95]), kP(0.89, [0, 1, 0])],
      tab: 0.215, sip: [0.39, 0.81],
    },
  };
  const hp2 = new THREE.Vector3(), fd2 = new THREE.Vector3(), tg = new THREE.Vector3(), wristL = new THREE.Vector3(), axisL = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), endP = new THREE.Vector3();
  const AXOFF = new THREE.Vector3(-0.008, 0.016, 0.005); // titik sumbu lengan baju dekat asal fp_hand_l
  const BAND_ER = new THREE.Vector3(0.3, -0.56, -0.2), _bm4 = new THREE.Matrix4(); let bandCue = -1; // siku kanan saat membalut (luar layar)
  // u 0..1, kind 'band' | 'kit' | 'drink', cancel 0..1 (dibatalkan: lengan turun keluar layar) → seberapa jauh senjata diturunkan
  function animHeal(u, kind, cancel) {
    const H = HEAL_K[kind] || HEAL_K.band;
    const gunDown = easeIn(seg(u, 0, H.gun[0])) * (1 - easeOut(seg(u, H.gun[1], 1))) * (1 - easeOut(cancel));
    const band = kind === 'band', exit = band ? 0 : easeIn(cancel) * 0.4; // batal: lengan jatuh keluar layar (perban: ditarik ke titik keluar)
    heal.visible = u > 0.01 && u < 0.99 && cancel < 1;
    curve(u, H.L, hp); curve(u, H.Lf, fd); curve(u, H.Lt, tg); hp.y -= exit;
    const armL = band ? hArmLB : hArmL, axL = band ? AX_LB : AX_L;
    hArmL.visible = !band; hArmLB.visible = band;
    if (band && cancel > 0) { hp.lerp(tmp.fromArray(BAND_OFFL), ease(cancel)); fd.lerp(tmp.fromArray(FOFF_L), ease(cancel)); }
    if (band) aimArm2(hArmLB, AX_LB, hp, fd, BAND_H, BAND_IN);
    else aimArm2(hArmL, AX_L, hp, fd, PALM, tg);
    curve(u, H.R, hp2); hp2.y -= exit;
    if (H.Rf) curve(u, H.Rf, fd2);
    // sumbu lengan bawah kiri (untuk perban & suntikan): titik pergelangan & dua arah tegak lurus
    axisL.copy(axL).applyQuaternion(armL.quaternion);
    wristL.copy(AXOFF).applyQuaternion(hArmL.quaternion).add(hArmL.position).addScaledVector(axisL, 0.09);
    n1.crossVectors(axisL, UPV).normalize(); n2.crossVectors(n1, axisL).normalize(); // n2 ≈ atas lengan, n1 ≈ menjauhi kamera
    roll.visible = tail.visible = plaster.visible = kit.visible = syringe.visible = can.visible = false;
    hArmC.visible = false; hArmR.visible = true;
    if (band) {
      // fase lilitan φ (0..6π): menerus, awal & akhir melambat seperempat putaran (percepatan tetap)
      const A = 2 * Math.PI * BT.turns, ar = Math.PI / 2, vv = A + 2 * ar, wu = seg(u, H.wrap[0], H.wrap[1]), tr = 2 * ar / vv;
      const phi = wu <= tr ? 0.5 * vv * wu * wu / tr : wu >= 1 - tr ? A - 0.5 * vv * (1 - wu) * (1 - wu) / tr : ar + vv * (wu - tr);
      bandGrow(phi);
      const look = Math.sin(Math.PI * seg(u, H.look[0], H.look[1])); // periksa: lengan diputar ±20° di sumbunya
      if (look > 0) { hArmLB.quaternion.premultiply(_aq2.setFromAxisAngle(axisL, -0.35 * look)); }
      const pr = seg(u, H.press[0], H.press[1]), prK = ease(seg(pr, 0, 0.5));
      // tangan kanan mengorbit lengan kiri: titik pada sumbu di kepala pita, radius = permukaan + gulungan + celah
      const rr = 0.027 - 0.005 * wu, sh = BT.s0 + BT.pitch * phi / (2 * Math.PI);
      const lead = 1.05 - 0.95 * prK, th = BANG0 + BDIR * (phi + lead + 0.45 * (1 - prK) * Math.sin(phi + lead + Math.PI / 2)); // lebih cepat saat lewat atas-belakang (lengan kanan sebentar menutupi balutan)
      const rArm = BPROF.at(sh - 0.035 * (1 - prK), th), stick = Math.sin(Math.PI * seg(u, H.stick[0], H.stick[1])), press = Math.sin(Math.PI * seg(pr, 0.35, 0.85));
      const ro = rArm + 0.05 - (0.05 - rr - 0.006) * prK - 0.012 * stick - 0.006 * press;
      endP.copy(BPROF.c).addScaledVector(AX_LB, sh - 0.035 * (1 - prK)).addScaledVector(BPROF.e1, Math.cos(th) * ro).addScaledVector(BPROF.e2, Math.sin(th) * ro)
        .applyQuaternion(hArmLB.quaternion).add(hArmLB.position);
      const k = ease(seg(u, H.grab[0], H.grab[1])) * (1 - ease(seg(u, H.leave[0], H.leave[1])));
      hp2.lerp(endP, k);
      if (cancel > 0) hp2.lerp(tmp.fromArray(BAND_OFFR), ease(cancel));
      fd2.copy(BAND_ER).sub(hp2); // lengan bawah kanan ke siku tetap di kanan-bawah luar layar
      aimArm2(hArmR, AX_R, hp2, fd2, GRIPY, axisL); // sumbu genggaman (= sumbu gulungan) sejajar lengan kiri
      roll.visible = u > 0.03 && u < 0.95 && cancel < 1;
      roll.position.copy(hp2);
      roll.quaternion.setFromUnitVectors(UPV, axisL).multiply(_aq.setFromAxisAngle(UPV, -BDIR * phi * 0.036 / rr));
      roll.scale.set(rr / 0.027, 1, rr / 0.027);
      tail.visible = roll.visible && u > H.stick[0] && pr < 0.6;
      if (tail.visible) { // pita bebas: kepala pita di lengan → sisi gulungan yang menghadapnya, sedikit melendut
        hArmLB.updateMatrix();
        for (let e = 0; e < 2; e++) {
          bandPt(phi, (e - 0.5) * BT.w, 0, tmp).applyMatrix4(hArmLB.matrix);
          tmp2.copy(tmp).sub(hp2); tmp2.addScaledVector(axisL, -tmp2.dot(axisL)).normalize();
          n1.copy(hp2).addScaledVector(tmp2, rr).addScaledVector(axisL, (e - 0.5) * BT.w);
          tmp.toArray(tailPos, e * 3); n1.toArray(tailPos, 12 + e * 3);
          tmp.lerp(n1, 0.5); tmp.y -= 0.0025 * Math.min(1, tmp.distanceTo(n1) * 30); tmp.toArray(tailPos, 6 + e * 3);
        }
        tailGeo.attributes.position.needsUpdate = true;
      }
      plaster.visible = u > 0.79;
      if (plaster.visible) { // plester di atas ujung lilitan terakhir, melintang tepi pita
        const ang = BANG0 + BDIR * (phi - 0.15), s2 = sh - 0.006, r2 = BPROF.at(s2, ang) + 0.0012 + 0.00025 * BT.turns + 0.0015;
        n1.copy(BPROF.e1).multiplyScalar(Math.cos(ang)).addScaledVector(BPROF.e2, Math.sin(ang));
        plaster.position.copy(BPROF.c).addScaledVector(AX_LB, s2).addScaledVector(n1, r2);
        n2.crossVectors(n1, AX_LB);
        _bm4.makeBasis(n2, n1, AX_LB); plaster.quaternion.setFromRotationMatrix(_bm4);
        plaster.scale.setScalar(Math.max(0.01, backOut(seg(u, 0.79, 0.81))));
      }
      if (cue) { // bunyi: gesek kain tiap lilitan, plester di akhir
        const n = u < H.wrap[0] ? -1 : Math.floor(phi / (2 * Math.PI) + 0.25);
        if (n < bandCue) bandCue = -1;
        if (n > bandCue) { bandCue = n; if (n >= 0 && n < BT.turns) cue('cloth'); }
        if (u > 0.79 && bandCue < 9) { bandCue = 9; cue('tape'); }
      }
    } else if (kind === 'kit') {
      kit.visible = u < 0.5;
      if (kit.parent !== hArmL) hArmL.add(kit);
      // kotak dipegang di tepi kirinya; orientasi kotak (ruang kamera) tetap: tutup di atas, sedikit menghadap kamera
      _aq.copy(hArmL.quaternion).invert();
      kit.quaternion.copy(_aq).multiply(KIT_Q);
      kit.position.set(kit.userData.w * 0.5 - 0.006, -kit.userData.h * 0.45, 0).applyQuaternion(KIT_Q).applyQuaternion(_aq);
      lid.rotation.x = -1.95 * backOut(seg(u, H.lid[0], H.lid[1])) * (1 - ease(seg(u, 0.44, 0.5)));
      syringe.visible = u > H.syr[0] && u < H.syr[1];
      const i = H.inj, inK = ease(seg(u, i[0], i[1])) * (1 - ease(seg(u, i[2], i[3]))), press = ease(seg(u, i[1] + 0.01, i[2]));
      if (u > H.flick[0] && u < H.flick[1]) hp2.y += 0.006 * Math.sin(seg(u, H.flick[0], H.flick[1]) * Math.PI * 4); // dijentik
      curve(u, H.Rt, tg);
      aimArm2(hArmR, AX_R, hp2, fd2, NEEDLE, tg);
      if (u > i[0] - 0.04 && u < i[3] + 0.02) { // ujung jarum tepat di sisi atas lengan bawah kiri: tangan digeser dari arah jarum sebenarnya
        const k = ease(seg(u, i[0] - 0.04, i[0])) * (1 - ease(seg(u, i[3], i[3] + 0.02)));
        tg.set(1, 0, 0).addScaledVector(axisL, -axisL.x).normalize(); // sisi dalam lengan menghadap kanan
        endP.copy(wristL).addScaledVector(axisL, 0.07).addScaledVector(tg, 0.043 + 0.05 * (1 - inK)); // titik tusuk (masuk ±1 cm saat inK = 1)
        tmp.set(0, -0.112, 0).applyQuaternion(hArmR.quaternion); // ujung jarum relatif genggaman (suntikan ×1,45)
        hArmR.position.lerp(tmp2.copy(endP).sub(tmp), k);
      }
      syringe.position.set(0, 0, 0); syringe.rotation.set(0, 0, 0);
      plunger.position.y = -0.042 * press;
      syringe.userData.liquid.scale.y = Math.max(0.02, 1 - press);
    } else {
      const sip = ease(seg(u, H.sip[0], H.sip[0] + 0.05)) * (1 - ease(seg(u, H.sip[1] - 0.04, H.sip[1])));
      can.visible = u > 0.02 && u < 0.92;
      hp2.y += 0.003 * Math.sin(u * 4 * 2 * Math.PI * 2.1) * sip; // tegukan
      hp2.y -= 0.01 * Math.sin(seg(u, H.tab - 0.01, H.tab + 0.03) * Math.PI); // sentakan saat dibuka
      if (can.parent !== hArmR) hArmR.add(can);
      can.position.set(0, 0, 0); can.rotation.set(0, 0, 0);
      canTab.rotation.x = -1.6 * ease(seg(u, H.tab - 0.015, H.tab + 0.01)) * (1 - 0.6 * ease(seg(u, H.tab + 0.02, H.tab + 0.05)));
      can.userData.hole.visible = u > H.tab;
      curve(u, H.Rt, tg);
      aimArm2(hArmR, AX_R, hp2, fd2, GRIPY, tg);
    }
    keepSleeve(armL, axL, null); keepSleeve(hArmR, AX_R, null);
    return gunDown;
  }
  const KIT_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0.35, -0.1));

  // ---------- Pegas (sentakan tembakan, sentakan aksi, mendarat) ----------
  // 0 mundur (m) · 1 dongak (rad) · 2 guling (rad) · 3 naik-turun (m) · 4 dongak lambat (rad)
  const SPK = [380, 260, 300, 190, 150], SPC = [26, 22, 24, 17, 15], spx = new Float32Array(5), spv = new Float32Array(5);
  function springs(dt) {
    const n = dt > 1 / 90 ? Math.ceil(dt * 120) : 1, h = dt / n;
    for (let s = 0; s < n; s++) for (let i = 0; i < 5; i++) { spv[i] += (-SPK[i] * spx[i] - SPC[i] * spv[i]) * h; spx[i] += spv[i] * h; }
  }
  function jolt(y, p) { spv[3] += y; spv[4] += p; } // dorongan aksi: y m/dtk (puncak ±3,5 cm per 1 m/dtk), p rad/dtk
  function onFire(kind) { // sentakan per jenis senjata (membidik: setengah), pompa / slide ikut bergerak
    const r = WEAPONS[kind] ? WEAPONS[kind].recoil : 1, a = (1 - 0.45 * st.ads) * (st.scoped ? 0.25 : 1); // teropong 4×/8×: sentakan view-model diredam
    spv[0] += Math.min(3.2, 1.0 + 0.55 * r) * a;
    spv[1] += Math.min(6, 1.2 + 1.1 * r) * a;
    spv[2] += (Math.random() - 0.5) * (0.6 + 0.4 * r) * a;
    if (kind === 'shotgun') st.pumpT = 0;
    if (kind === 'pistol') st.slideT = 0;
  }

  // ---------- Granat (ruang kamera) ----------
  const NADE_UP = [0.15, -0.12, -0.38], NADE_BACK = [0.22, -0.06, -0.27], NADE_FWD = [0.06, 0.02, -0.58], NADE_END = [-0.08, -0.5, -0.4];
  const NK = { // tahan: naik (0–0,3 dtk), tangan kiri mencabut pin (0,25–0,6), lalu ditarik ke belakang selama ditahan
    hold: [kP(0, [0.3, -0.6, -0.25]), kP(0.12, [0.26, -0.4, -0.3]), kP(0.3, NADE_UP, 1)],
    pinL: [kP(0, [-0.25, -0.6, -0.3]), kP(0.3, [-0.2, -0.45, -0.32]), kP(0.42, [0.115, -0.07, -0.36], 1), kP(0.47, [0.09, -0.06, -0.37], 1), kP(0.56, [-0.06, -0.12, -0.38]), kP(0.72, [-0.3, -0.6, -0.3])],
    // lempar (dari pose tahan): ayun cepat ke depan-atas (granat lepas di awal), lanjut turun ke kiri, keluar layar
    thr: [kP(0, NADE_BACK), kP(0.1, NADE_FWD), kP(0.22, [0.0, -0.18, -0.5]), kP(0.36, NADE_END)],
  };
  const nP = new THREE.Vector3(), nF = new THREE.Vector3(), nHold = new THREE.Vector3().fromArray(NADE_UP);
  function animNade(N, dt) { // → seberapa jauh senjata diturunkan
    N.t += dt;
    let lower;
    nadeRig.visible = true;
    if (N.phase === 'hold') {
      lower = easeIn(seg(N.t, 0, 0.18));
      curve(N.t, NK.hold, nP);
      const wind = ease(seg(N.t, 0.5, 1.1)); // makin lama ditahan makin jauh ditarik
      nP.x += (NADE_BACK[0] - NADE_UP[0]) * wind; nP.y += (NADE_BACK[1] - NADE_UP[1]) * wind; nP.z += (NADE_BACK[2] - NADE_UP[2]) * wind;
      nP.y += Math.sin(st.t * 3) * 0.003;
      nF.set(0.45, -0.75, 0.5).lerp(tmp.set(0.55, -0.45, 0.7), wind);
      aimArm(nArm, AX_N, nP, nF, -0.3 - 0.3 * wind);
      keepSleeve(nArm, AX_N, null);
      nArmL.visible = N.t < 0.72 && !N.quick;
      if (nArmL.visible) { curve(N.t, NK.pinL, hp2); aimArm(nArmL, AX_L, hp2, tmp.set(-0.55, -0.55, 0.62), 1.3); keepSleeve(nArmL, AX_L, null); }
      pinRing.visible = N.t > 0.44 && N.t < 0.72;
      pinRing.position.set(0.0, 0.03, -0.03);
      for (const nk in nadeMesh) nadeMesh[nk].visible = nk === N.kind;
      nHold.copy(nP);
    } else {
      // lempar: mulai dari posisi tangan terakhir saat ditahan
      const t = N.t;
      lower = 1 - backOut(seg(t, 0.24, 0.5));
      curve(t, NK.thr, nP);
      nP.lerp(nHold, 1 - ease(seg(t, 0, 0.1)));
      nF.set(0.55, -0.45, 0.7).lerp(tmp.set(0.2, -0.85, 0.5), ease(seg(t, 0.06, 0.3)));
      aimArm(nArm, AX_N, nP, nF, -0.6 + 1.2 * ease(seg(t, 0.04, 0.2)));
      keepSleeve(nArm, AX_N, null);
      nArmL.visible = false; pinRing.visible = false;
      for (const nk in nadeMesh) nadeMesh[nk].visible = false; // granat sudah di dunia
      if (t > 0.5) { st.nade = null; nadeRig.visible = false; }
    }
    return lower;
  }
  // periksa senjata (I, 2,6 dtk): diputar memperlihatkan sisi kiri, digulingkan memperlihatkan magasin (ditepuk), kembali
  const IK = {
    rot: [kP(0, Z3), kP(0.16, [0.06, 0.48, 0.18]), kP(0.4, [0.1, 0.56, 0.24]), kP(0.56, [0.16, 0.3, -0.62]), kP(0.72, [0.14, 0.26, -0.7]), kP(0.86, [-0.03, -0.03, 0.05]), kP(1, Z3)],
    pos: [kP(0, Z3), kP(0.16, [-0.05, 0.045, 0.07]), kP(0.4, [-0.055, 0.05, 0.075]), kP(0.56, [-0.05, 0.055, 0.06]), kP(0.72, [-0.05, 0.05, 0.06]), kP(0.86, [0, 0.004, -0.004]), kP(1, Z3)],
  };
  function animInspect(G, kind, u, w) { // w = bobot (dibatalkan tembakan → pudar cepat)
    curve(u, IK.rot, aRot); curve(u, IK.pos, aPos);
    if (w < 1) { aRot.multiplyScalar(w); aPos.multiplyScalar(w); }
    actQ();
    if (!G.handL) return;
    // tangan kiri menepuk magasin di tengah (senjata bermagasin), lainnya tetap di penyangga
    const k = G.rp && G.mag && G.mag0 && kind !== 'shotgun' ? ease(seg(u, 0.52, 0.6)) * (1 - ease(seg(u, 0.7, 0.8))) * w : 0;
    if (k <= 0) { G.handL.position.copy(G.handL0); G.handL.quaternion.identity(); return; }
    const tap = Math.sin(seg(u, 0.61, 0.67) * Math.PI) * 0.012;
    hp.copy(G.handRest).lerp(tmp.set(G.rp.mg[0], G.rp.mg[1] - tap, G.rp.mg[2]), k);
    fd.set(AXL[0], AXL[1], AXL[2]).lerp(tmp.set(FD.mag[0], FD.mag[1], FD.mag[2]), k);
    if (G.armL) aimArm(G.handL, AX_L, hp, fd, 0.35 * k, qActInv); else G.handL.position.copy(hp);
  }
  for (const k in guns) if (GLB) rigGun(guns[k], k);
  function fadeAct() { // aksi berjalan diganti aksi baru → dipudarkan (isi ulang: pose kembali ke diam; obat: lengan turun)
    const A = st.act;
    if (!A) return;
    if (st.fade && st.fade !== A && st.fade.type === 'reload') endReload(st.fade.kind);
    if (A.type === 'reload') A.cut = true; else A.cancel = Math.max(A.cancel, 0.001);
    st.fade = A; st.act = null;
  }
  const cue = props.cue || null; // bunyi aksi (magasin lepas/masuk, kokang, pompa, …) dari lini waktu animasi
  const mBase = new THREE.Matrix4(), mAct = new THREE.Matrix4(), qBase = new THREE.Quaternion(), eBase = new THREE.Euler(), pBase = new THREE.Vector3();

  const vm = {
    // pantulan lingkungan untuk logam senjata (dipanggil sekali dengan renderer)
    gunRoots: () => Object.values(guns).map((G) => G.g), // grup tiap senjata (untuk game/skins.js applyGunSkin)
    // kompilasi di muka semua program shader view-model (senjata + lengan dengan skin yang sedang dipakai): sekali ke
    // target render (jalur post-processing: linear, tanpa tone mapping) dan sekali ke layar (mode hemat). Senjata yang
    // sedang tidak dipegang dipasang sementara supaya ikut. → tanpa tersendat saat pertama membidik/menembak.
    compile(renderer, rt) {
      const tmp = [], hid = [];
      for (const k in guns) { const g = guns[k].g; if (g.parent !== root) { root.add(g); tmp.push(g); } }
      for (const k in guns) for (const id in guns[k].optics || {}) { const O = guns[k].optics[id]; for (const n of [O.root, O.mask]) if (!n.visible) { n.visible = true; hid.push(n); } }
      for (const k in guns) for (const n of [guns[k].buisUp, guns[k].buisDn]) if (n && !n.visible) { n.visible = true; hid.push(n); }
      for (const n of [heal, nadeRig]) if (n.parent !== root) { root.add(n); tmp.push(n); }
      const prev = renderer.getRenderTarget();
      try {
        if (rt) { renderer.setRenderTarget(rt); renderer.compile(scene, camera); }
        renderer.setRenderTarget(null); renderer.compile(scene, camera);
      } finally { renderer.setRenderTarget(prev); for (const g of tmp) root.remove(g); for (const n of hid) n.visible = false; }
    },
    setEnv(renderer, envTex) { if (envTex) { scene.environment = envTex; return; } const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); },
    // mode realistis: cahaya senjata = cahaya dunia (langit + matahari dari arah sebenarnya, redup bila pemain di tempat teduh)
    setLight(L) { const g = 0.2126 * L.sky.r + 0.7152 * L.sky.g + 0.0722 * L.sky.b; hemiVM.color.copy(L.sky).lerp(new THREE.Color(g, g, g), 0.5); hemiVM.groundColor.copy(L.ground); hemiBase = L.skyI * 1.15; hemiVM.intensity = hemiBase; key.color.copy(L.sun); keyBase = L.sunI; key.intensity = keyBase; worldLit = true; },
    setSun(dirCam, shade, dt) {
      if (!worldLit) return;
      key.position.copy(dirCam);
      sunGlare = 0.12 * Math.max(0, (-dirCam.z / (dirCam.length() || 1) - 0.94) / 0.06) * shade; // silau di lensa bila matahari di depan
      keyK += (shade - keyK) * (1 - Math.exp(-dt * 5));
      key.intensity = keyBase * keyK;
      shK = 1 - THREE.MathUtils.smoothstep(keyK, 0.2, 0.9); // isi bahan gelap: teduh (keyK 0,12) → 1, matahari (keyK ≥ 0,9) → 0
      // teduh / dalam ruangan: cahaya langit yang sampai ke senjata & pantulan langit di logam ikut berkurang
      const amb = 0.55 + 0.45 * keyK, envK = 0.4 + 0.6 * keyK;
      hemiVM.intensity = hemiBase * amb;
      if (Math.abs(envK - envNow) > 0.01) { envNow = envK; for (const m of VM_MATS.values()) if (m.userData.env0 !== undefined) m.envMapIntensity = m.userData.env0 * envK; }
    },
    scene, camera, flashTex: flash.material.map,
    // ganti senjata: yang lama turun & disarungkan (0,2 dtk, makin cepat), yang baru naik (0,25 dtk, sedikit lewat lalu diam)
    show(kind) {
      const cur = st.kind;
      if (st.act && st.act.type === 'reload' && kind !== st.act.kind) st.act.cut = true; // isi ulang batal: pose dibekukan selama senjata turun
      if (cur && kind !== cur && guns[cur] && guns[cur].g.visible && !(st.act && st.act.type === 'heal')) { st.prev = cur; st.prevT = 0; }
      else if (st.prev) { endReload(st.prev); guns[st.prev].g.visible = false; st.prev = null; }
      for (const k in guns) guns[k].g.visible = k === (st.prev || kind);
      syncGuns();
      st.kind = kind;
      st.swap = kind && !st.prev ? 1 : 0;
      st.inspect = 0;
    },
    fire() {
      st.kick = 1; st.kickR = (Math.random() - 0.5); st.flashT = 0.045; st.inspect = 0;
      const def = st.kind && WEAPONS[st.kind];
      const C = CASE[st.kind];
      if (C) { if (C.d > 0) { casWait = C.d; casKind = st.kind; } else ejectCasing(st.kind); } // selongsong (pompa/bolt: saat dikokang)
      const Gm = st.kind && guns[st.kind];
      if (Gm && Gm.g.parent) { // asap moncong: naik pelan, melebar, memudar
        Gm.muzzle.getWorldPosition(v);
        const big = FLASH_K[st.kind] > 1.4 ? 2 : 1;
        for (let i = 0; i < big; i++) puffs.emit(v.x, v.y, v.z, (Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.14, -0.25 - Math.random() * 0.3, 0.03, 0.14 + Math.random() * 0.08, 0.45 + Math.random() * 0.3, 0.72, 0.72, 0.74, 0.2, 0, 1.6);
      }
      if (def && def.bolt) st.boltT = { t: 0, dur: def.bolt * 0.92 }; // runduk: kokang bolt setelah tiap tembakan
      if (st.kind === 'revolver') st.cylT = 1; // silinder berputar 60°
      onFire(st.kind); // sentakan pegas, pompa, slide
    },
    // isi ulang: sec = durasi di logika game, missing = peluru yang diisi (shotgun: jumlah selongsong). Kosong (magasin 0 dari
    // update terakhir) → magasin dijatuhkan & dikokang; masih ada → magasin dicabut, disimpan, tanpa kokang.
    reload(sec, missing) {
      if (!st.kind) return;
      const G = guns[st.kind];
      if (!G || !G.rp) return; // model prosedural (weapons.glb gagal dimuat): tanpa animasi isi ulang (rigGun butuh GLB)
      if (st.act) { if (st.act.type === 'reload' && st.act.kind === st.kind) endReload(st.act.kind); else fadeAct(); }
      if (st.fade && st.fade.type === 'reload' && st.fade.kind === st.kind) { endReload(st.fade.kind); st.fade = null; }
      heldPose(G);
      const A = st.act = { type: 'reload', kind: st.kind, t: 0, u: 0, w: 1, dur: sec, n: Math.max(1, Math.min(8, missing || 4)), empty: st.mag === 0, cue: 0, cut: false, dropped: false, ejected: false, K: null, offA: G.offA ||= new THREE.Matrix4(), offB: G.offB ||= new THREE.Matrix4() };
      st.boltT = null;
      A.K = reloadKeys(G, st.kind, A);
      if (G.mag && G.mag0 && A.K.hand && A.K.ev.seat !== undefined) { // magasin di tangan: lama (dipegang saat dicabut) & baru (pas saat terpasang)
        if (!A.empty) magOffset(G, A.K, A.K.ev.grab, A.offA);
        magOffset(G, A.K, A.K.ev.seat, A.offB);
        aRot.set(0, 0, 0); actQ();
      }
      st.inspect = 0;
    },
    heal(kind, sec) { fadeAct(); st.act = { type: 'heal', kind, t: 0, u: 0, dur: sec, cancel: 0 }; st.inspect = 0; },
    // granat: genggam (tahan G) → lempar (lepas G) → senjata kembali
    punch() { st.punchSide = -st.punchSide; st.punch = { t: 0, side: st.punchSide }; st.guardT = 3; st.inspect = 0; },
    nadeHold(kind) { st.nade = { kind, t: 0, phase: 'hold', quick: false }; st.inspect = 0; },
    nadeThrow() { if (st.nade) { if (st.nade.t < 0.42) st.nade.quick = true; st.nade.phase = 'throw'; st.nade.t = 0; } },
    nadeCancel() { if (st.nade) { st.nade = null; nadeRig.visible = false; st.swap = 1; } }, // senjata naik lagi dari bawah
    inspect() { if (!st.act && st.kind && !st.prev) st.inspect = 1; },
    resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); },
    // o: { dt, ads 0/1, moving 0..1, sprint, mdx, mdy (gerak mouse frame ini), grounded, scoped, reloading, healing, mag }
    update(o) {
      const dt = o.dt, k = (r) => 1 - Math.exp(-dt * r);
      st.t += dt * (1 + o.moving * (o.sprint ? 2.2 : 1.3));
      st.ads += ((o.ads ? 1 : 0) - st.ads) * k(16);
      st.sprint += ((o.sprint ? 1 : 0) - st.sprint) * k(9);
      st.tuck += ((o.tuck || 0) - st.tuck) * k(11); // menempel dinding: senjata ditarik, moncong naik (player.js)
      st.kick = Math.max(0, st.kick - dt * 9);
      st.swap = Math.max(0, st.swap - dt * 4);
      st.swayX += (Math.max(-1, Math.min(1, -o.mdx * 0.02)) - st.swayX) * k(10);
      st.swayY += (Math.max(-1, Math.min(1, o.mdy * 0.02)) - st.swayY) * k(10);
      if (o.grounded && !st.wasGround) jolt(-0.9, -0.6); // mendarat: senjata turun lalu memantul pelan
      st.wasGround = !!o.grounded;
      if (o.mag !== undefined) st.mag = o.mag;
      springs(dt);
      // aksi berjalan: isi ulang / obat. Batal / diganti → pose dibekukan & dipudarkan halus (bukan meloncat ke pose diam)
      const A = st.act;
      if (A) {
        if (A.type === 'reload') {
          if (!A.cut) {
            A.t += dt / A.dur; A.u = Math.min(1, A.t);
            for (const c = A.K.cues; A.cue < c.length && c[A.cue][0] <= A.u; A.cue++) {
              const ck = c[A.cue][1];
              if (cue) cue(ck);
              if (ck === 'in' || ck === 'close') jolt(0.17, 0.5); else if (ck === 'bolt' || ck === 'pump') jolt(0.1, -0.4); else if (ck === 'shell' || ck === 'tap') jolt(0.05, 0.2);
            }
            if (o.reloading === false || A.kind !== st.kind) { if (A.t >= 0.97 && A.kind === st.kind) { endReload(A.kind); st.act = null; } else A.cut = true; }
          }
          if (A.cut) { A.w = Math.max(0, A.w - dt / 0.22); if (A.w <= 0) { endReload(A.kind); if (st.act === A) st.act = null; } }
        } else {
          if (A.cancel <= 0) { A.t += dt / A.dur; A.u = Math.min(1, A.t); }
          if (o.healing === false && A.t < 0.97) A.cancel = Math.min(1, A.cancel + dt / 0.3); // dibatalkan: lengan turun, senjata naik
          if (A.t >= 1 || A.cancel >= 1 || (o.healing === false && A.t >= 0.97)) { st.act = null; heal.visible = false; }
        }
      }
      const F = st.fade; // aksi lama yang diganti aksi baru (mis. isi ulang saat mengobati): dipudarkan
      if (F) {
        if (F.type === 'reload') { F.w = Math.max(0, F.w - dt / 0.22); if (F.w <= 0) { endReload(F.kind); st.fade = null; } }
        else { F.cancel = Math.min(1, F.cancel + dt / 0.3); if (F.cancel >= 1) st.fade = null; }
      }
      const act = st.act;
      let lower = 0; // 0..1 senjata diturunkan keluar layar (obat / granat)
      const hA = act && act.type === 'heal' ? act : F && F.type === 'heal' ? F : null;
      if (hA) lower = animHeal(hA.u, hA.kind, hA.cancel);
      else heal.visible = false;
      if (st.nade) lower = Math.max(lower, animNade(st.nade, dt));
      else nadeRig.visible = false;
      // tangan kosong: lengan naik saat tidak ada senjata / obat / granat di tangan
      {
        const want = o.fists && !st.kind && !st.prev && !st.nade && !(act && act.type === 'heal') ? 1 : 0;
        st.fistK += (want - st.fistK) * k(want ? 9 : 16);
        if (!want) { st.punch = null; st.guardT = 0; }
        st.guardT = Math.max(0, st.guardT - dt);
        st.guard += ((st.guardT > 0 ? 1 : 0) - st.guard) * k(st.guardT > 0 ? 14 : 5); // habis memukul: kuda-kuda tinju ±3 dtk, lalu turun
        fistRig.visible = st.fistK > 0.02;
        if (fistRig.visible) {
          const P = st.punch;
          let pu = 0;
          if (P) { P.t += dt / 0.34; if (P.t >= 1) st.punch = null; else pu = P.t < 0.35 ? ease(P.t / 0.35) : 1 - ease((P.t - 0.35) / 0.65); }
          const bob = Math.sin(st.t * 5.2) * 0.012 * o.moving, low = (1 - st.fistK) * 0.4 + st.land * 0.03 + st.sprint * 0.08;
          for (let i = 0; i < 2; i++) {
            const sd = i ? 1 : -1, hitK = P && P.side === sd ? pu : 0, guard = P && P.side !== sd ? pu : 0;
            const gd = st.guard, lead = sd < 0 ? 1 : 0; // kuda-kuda: kepalan naik ke depan dagu, tangan kiri sedikit di depan
            const hand = fA.set(sd * (0.2 - 0.08 * gd) * (1 - 0.85 * hitK) + st.swayX * 0.015, -0.3 + 0.19 * gd + 0.08 * hitK + 0.02 * guard - low + bob * sd + Math.sin(st.t * 1.4 + i) * 0.003, -0.4 - 0.05 * gd * lead - 0.36 * hitK + 0.05 * guard);
            const elbow = fB.set(sd * (0.36 - 0.1 * gd - 0.1 * hitK), -0.52 + 0.08 * gd - low + 0.2 * hitK, -0.08 - 0.22 * hitK);
            fistLimb(fistFore[i], elbow, hand);
            fistPlace(fistHand[i], hand, elbow, sd * (1.25 - 0.9 * hitK)); // jaga: kepalan tegak (jempol di atas); memukul: berputar mendatar
          }
        }
      }
      // ganti senjata: yang lama turun dulu
      if (st.prev) {
        st.prevT += dt / 0.2;
        if (st.prevT >= 1) { endReload(st.prev); guns[st.prev].g.visible = false; st.prev = null; if (st.kind && guns[st.kind]) { guns[st.kind].g.visible = true; st.swap = 1; } syncGuns(); }
      }
      const gk = st.prev || st.kind, G = gk && guns[gk];
      if (G) {
        const a = st.ads, bobA = o.moving * (1 - a * 0.85) * (o.grounded ? 1 : 0.2);
        const bx = Math.sin(st.t * 5.2) * 0.011 * bobA, by = -Math.abs(Math.cos(st.t * 5.2)) * 0.012 * bobA;
        const breathe = Math.sin(st.t * 1.4) * 0.0025 * (1 - a * 0.7);
        aPos.set(0, 0, 0); aRot.set(0, 0, 0); qActInv.identity();
        const rA = act && act.type === 'reload' && act.kind === gk ? act : F && F.type === 'reload' && F.kind === gk ? F : null;
        if (rA) animReload(G, gk, rA);
        else if (st.boltT && G.bolt) { st.boltT.t += dt / st.boltT.dur; const bu = Math.min(1, st.boltT.t), s = Math.sin(seg(bu, 0.05, 0.95) * Math.PI); aRot.set(0.07 * s, -0.06 * s, -0.26 * s); aPos.set(-0.012 * s, 0.012 * s, 0); actQ(); boltPose(G, bu); if (st.boltT.t >= 1) { st.boltT = null; heldPose(G); } }
        if (st.cylT > 0 && G.cyl && !rA) { st.cylT = Math.max(0, st.cylT - dt * 6); G.cyl.quaternion.copy(G.cylQ); G.cyl.rotateZ((1 - st.cylT) * Math.PI / 3); }
        const out = st.prev ? easeIn(st.prevT) : 0; // disarungkan: turun makin cepat, miring
        if (st.inspect > 0 && !st.prev && !rA) { st.inspect = Math.max(0, st.inspect - dt / 2.6); st.inspU = 1 - st.inspect; st.inspW = 1; animInspect(G, gk, st.inspU, 1); if (st.inspect <= 0) { st.inspW = 0; heldPose(G); } }
        else if (st.inspW > 0) { st.inspW = rA || st.prev ? 0 : Math.max(0, st.inspW - dt / 0.16); if (st.inspW > 0) animInspect(G, gk, st.inspU, ease(st.inspW)); else heldPose(G); } // dibatalkan
        if (!st.prev) syncOptic(G, G.optics ? opticId(gk, o.att) : null); // selama ganti senjata, model yang turun masih senjata lama
        const O = G.opt, E = O ? O.eye : _eye.set(G.sightX || 0, SIGHT_Y[gk], (G.sightZ || 0) - 0.1); // titik mata: lensa okuler / pisir besi
        const hip = [0.17, -0.2, -0.52], adsP = [-E.x, -E.y, -(O ? reliefOf(O) : G.ironD || IRON_D) - E.z];
        const sw = st.swap > 0 ? 1 - backOut(1 - st.swap) : 0, low = Math.max(lower, out); // naik: sedikit lewat lalu diam
        const spr = st.sprint * (rA || hA ? 0.35 : 1); // berlari sambil beraksi: pose lari dikurangi
        const ka = 1 - a * 0.4, tk = st.tuck * (1 - a) * (1 - spr * 0.6);
        pBase.set(
          hip[0] + (adsP[0] - hip[0]) * a + bx + st.swayX * 0.02 * (1 - a * 0.7) + spr * 0.04 + low * 0.06 - tk * 0.03,
          hip[1] + (adsP[1] - hip[1]) * a + by + breathe + st.swayY * 0.015 * (1 - a * 0.7) - spr * 0.05 - sw * 0.28 - low * 0.42 + spx[3] - tk * 0.05,
          hip[2] + (adsP[2] - hip[2]) * a + spx[0] * ka + low * 0.08 + tk * 0.13,
        );
        qBase.setFromEuler(eBase.set(spx[1] * (1 - a * 0.5) + spx[4] - sw * 0.7 - low * 1.1 - spr * 0.25 + tk * 0.6, spr * 0.75 + st.swayX * 0.06 + sw * 0.25 + tk * 0.3, spx[2] * 0.6 - spr * 0.3 + sw * 0.35 + low * 0.5 - tk * 0.12));
        mBase.compose(pBase, qBase, ONE);
        if (aPos.x || aPos.y || aPos.z || aRot.x || aRot.y || aRot.z) { mBase.multiply(mAct.compose(aPos, qAct, ONE)); mBase.decompose(G.g.position, G.g.quaternion, _v3); }
        else { G.g.position.copy(pBase); G.g.quaternion.copy(qBase); }
        G.g.updateMatrix();
        if (rA || st.inspW > 0 || st.boltT) { // tangan beraksi: ujung lengan tetap di luar layar
          if (G.armL && (rA || st.inspW > 0)) keepSleeve(G.handL, AX_L, G.g); // kokang bolt: tangan kiri tetap menggenggam (tidak diputar)
          if (G.armR) { if (!st.boltT && !(rA && rA.K.ev.bolt)) G.handR.quaternion.identity(); keepSleeve(G.handR, AX_R, G.g); } // tangan kanan diam di pegangan: mulai dari pose asli tiap frame
        }
        G.g.visible = low < 0.98;
        if (!rA) { // pompa shotgun mundur-maju setelah menembak (tangan kiri ikut)
          if (G.pump && G.pumpZ0 !== undefined && st.pumpT !== undefined && st.pumpT < 0.6) {
            st.pumpT += dt;
            const pz = 0.085 * (ease(seg(st.pumpT, 0.14, 0.29)) - ease(seg(st.pumpT, 0.33, 0.47)));
            G.pump.position.z = G.pumpZ0 + pz;
            if (G.handL) G.handL.position.z = G.handL0.z + pz;
            if (st.pumpT >= 0.29 && st.pumpT - dt < 0.29) { if (cue) cue('pump'); jolt(0.06, -0.3); }
          }
          if (G.slide) { // slide pistol: mundur saat menembak, terkunci di belakang bila magasin kosong
            st.slideT = st.slideT === undefined ? 1 : st.slideT + dt;
            const back = Math.sin(seg(st.slideT, 0, 0.07) * Math.PI);
            G.slide.position.z = Math.max(st.mag === 0 && gk === st.kind ? 0.022 : 0, back * 0.026);
          }
        }
        updateDrop(dt);
        if (O) { // lensa: uniform retikel & eye-box, cincin zoom 8×, topeng teropong untuk post-processing
          const U = O.lensMesh.material.uniforms;
          if (U) { U.uAds.value = st.ads; U.uFovT.value = Math.tan((o.fov || 75) * D2R / 2); U.uSun.value = sunGlare; }
          { const k = viewScale(O, st.ads); if (O.lensMesh.scale.x !== k) { O.lensMesh.scale.setScalar(k); O.mask.scale.setScalar(k); } }
          if (O.ring) { O.ring.quaternion.copy(O.ring.userData.q0); O.ring.rotateZ(((o.zoom || 8) - 4) / 4 * 1.1); }
          const mag = O.lensMesh.material.userData.lens && O.lensMesh.material.userData.lens.mag;
          const kuat = !mag ? 0 : O.id === 's2' ? 0.35 : o.scoped ? 1 : 0;
          O.mask.visible = !postOn && !!o.scoped && kuat > 0.5;
          { // 4×/8× terbidik penuh: rumah optik asli disembunyikan (bibir eyecup dilukis shader lensa; tepi aslinya mengintip saat berayun)
            const show = !(kuat > 0.5 && st.ads > 0.85);
            if (O.body.visible !== show) { O.body.visible = show; if (O.ring) O.ring.visible = show; if (O.back) O.back.visible = show; }
          }
          if (kuat > 0 && st.ads > 0.02) {
            root.updateMatrixWorld(true);
            v.setFromMatrixPosition(O.lensMesh.matrixWorld).project(camera);
            _v3.set(O.meta ? O.meta.lensR : 0.015, 0, 0).applyMatrix4(O.lensMesh.matrixWorld).project(camera);
            const asp = camera.aspect, rr = Math.hypot((_v3.x - v.x) * asp, _v3.y - v.y) * 0.5;
            vm.scopeMask = scopeMask.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, rr, kuat * st.ads * st.ads);
          } else vm.scopeMask = null;
        } else vm.scopeMask = null;
      } else vm.scopeMask = null;
      skinFxTick(dt, G, !!o.scoped); // efek skin: hanya membaca keadaan animasi di atas
      st.flashT -= dt;
      flash.visible = st.flashT > 0 && !o.scoped && !!G;
      flashLight.intensity = flash.visible ? 6 * (1 - 0.6 * st.ads) : 0;
      if (flash.visible) {
        G.muzzle.getWorldPosition(v);
        flash.position.copy(v);
        flash.scale.setScalar((0.13 + Math.random() * 0.09) * (1 - 0.7 * st.ads) * (FLASH_K[st.kind] || 1));
        flash.material.opacity = 1 - 0.55 * st.ads;
        flash.material.rotation = Math.random() * Math.PI;
        flashLight.position.copy(v);
      }
      updateCasings(dt, !!o.scoped);
      puffs.pts.visible = !o.scoped;
      puffs.update(dt);
      // rig obat & granat hanya menempel selama dipakai (simpul tak terlihat pun ditelusuri three.js tiap frame)
      if (heal.visible !== (heal.parent === root)) { if (heal.visible) root.add(heal); else root.remove(heal); }
      if (nadeRig.visible !== (nadeRig.parent === root)) { if (nadeRig.visible) root.add(nadeRig); else root.remove(nadeRig); }
      if (fistRig.visible !== (fistRig.parent === root)) { if (fistRig.visible) root.add(fistRig); else root.remove(fistRig); }
      vm.opticOn = !!(G && G.opt && !st.prev);
      vm.scopeFallback = !!(o.scoped && !(G && G.opt)); // tanpa model optik (GLB gagal): overlay teropong lama
      root.visible = !vm.scopeFallback;
      st.scoped = !!o.scoped;
    },
    scopeMask: null, opticOn: false, scopeFallback: false,
    setPost(on) { postOn = !!on; }, // Hemat (tanpa post-processing): cincin gelap di sekitar lensa sebagai pengganti topeng
    // jangkar efek skin berbentuk (game/fxlib.js): out.gun = matriks senjata di ruang kamera; titik lokal senjata: moncong,
    // lubang lontar, lubang magasin, atas receiver/optik; out.ads 0..1, out.scoped. → false bila tidak ada senjata tampil
    anchors(out) {
      const G = st.kind && guns[st.kind];
      if (!G || !G.g.parent || !G.g.visible || !root.visible || st.prev) return false;
      G.g.updateWorldMatrix(true, false);
      out.gun.copy(G.g.matrixWorld); out.kind = st.kind;
      out.muzzle.copy(G.muzzle.position);
      const C = CASE[st.kind];
      if (C) out.port.set(C.p[0], C.p[1], C.p[2]); else out.port.set(0.03, (SIGHT_Y[st.kind] || 0.08) - 0.01, -0.04);
      if (G.mag0) { out.mag.copy(G.mag0); out.mag.y -= 0.05; } else out.mag.set(0, 0.0, -0.08);
      out.top.set(0, (SIGHT_Y[st.kind] || 0.08) + (G.opt ? 0.03 : 0.008), G.opt ? -0.02 : -0.06);
      out.ads = st.ads; out.scoped = !!st.scoped;
      return true;
    },
    muzzleWorld(out) { // posisi moncong di ruang kamera (untuk pelacak peluru dari senjata)
      const G = st.kind && guns[st.kind];
      if (!G) return out.set(0.15, -0.12, -0.6);
      G.muzzle.updateWorldMatrix(true, false);
      return out.setFromMatrixPosition(G.muzzle.matrixWorld);
    },
  };
  return vm;
}

// ---------- Efek di dunia: pelacak peluru, percikan, debu, kilatan moncong bot ----------
// Semua dari kolam tetap (larik bertipe, tanpa alokasi per tembakan) dan hanya 3 draw call:
//   - pita pelacak (quad menghadap layar, aditif, warna HDR → berpendar lewat bloom),
//   - partikel aditif (percikan logam, kilatan moncong bot, inti ledakan; warna HDR),
//   - partikel biasa (kepulan debu/plester, kabut darah, serpihan).
// Ukuran partikel di layar dibatasi (percikan ≤ 22 px, kepulan ≤ 96 px) dan memudar tepat di depan kamera, supaya
// tembakan yang mengenai pemain sendiri tidak pernah menutupi layar.
const PT_VS = `attribute vec4 col; attribute float size; uniform float uH, uMax; varying vec4 vC;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uMax, size * uH * projectionMatrix[1][1] * 0.5 / max(0.05, -mv.z));
  vC = col; vC.a *= smoothstep(0.25, 1.1, -mv.z); }`;
const PT_FS = `uniform float uSoft; varying vec4 vC;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(uSoft, 1.0, d); if (a <= 0.003) discard; gl_FragColor = vec4(vC.rgb, vC.a * a); }`;
// kolam partikel titik: emit(x,y,z, vx,vy,vz, s0,s1, life, r,g,b,a, grav, drag)
function pointPool(scene, n, additive, soft, maxPx, order) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), size = new Float32Array(n), S = new Float32Array(n * 12); // vx vy vz t life s0 s1 a grav drag
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('col', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setDrawRange(0, 0);
  const uni = { uH: { value: 720 }, uMax: { value: maxPx }, uSoft: { value: soft } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: PT_VS, fragmentShader: PT_FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  pts.frustumCulled = false;
  pts.renderOrder = order;
  pts.matrixAutoUpdate = false;
  pts.onBeforeRender = (renderer) => { const rt = renderer.getRenderTarget(); uni.uH.value = rt ? rt.height : renderer.domElement.height; }; // tinggi sasaran render → ukuran piksel
  scene.add(pts);
  let m = 0;
  return {
    pts,
    emit(x, y, z, vx, vy, vz, s0, s1, life, r, g, b, a, grav = 0, drag = 0) {
      let i = m;
      if (m >= n) i = (Math.random() * n) | 0; else m++; // penuh: timpa acak
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 4] = r; col[i * 4 + 1] = g; col[i * 4 + 2] = b; col[i * 4 + 3] = a;
      size[i] = s0;
      const k = i * 12;
      S[k] = vx; S[k + 1] = vy; S[k + 2] = vz; S[k + 3] = 0; S[k + 4] = life; S[k + 5] = s0; S[k + 6] = s1; S[k + 7] = a; S[k + 8] = grav; S[k + 9] = drag;
    },
    update(dt) {
      if (!m) { if (geo.drawRange.count) geo.setDrawRange(0, 0); return; }
      for (let i = 0; i < m; i++) {
        const k = i * 12;
        S[k + 3] += dt;
        if (S[k + 3] >= S[k + 4]) { // mati: tukar dengan yang terakhir
          m--;
          if (i < m) {
            const j = m, kj = j * 12;
            pos[i * 3] = pos[j * 3]; pos[i * 3 + 1] = pos[j * 3 + 1]; pos[i * 3 + 2] = pos[j * 3 + 2];
            col[i * 4] = col[j * 4]; col[i * 4 + 1] = col[j * 4 + 1]; col[i * 4 + 2] = col[j * 4 + 2];
            for (let q = 0; q < 12; q++) S[k + q] = S[kj + q];
            i--;
          }
          continue;
        }
        const f = S[k + 3] / S[k + 4], dr = Math.max(0, 1 - S[k + 9] * dt);
        S[k] *= dr; S[k + 1] = S[k + 1] * dr - S[k + 8] * dt; S[k + 2] *= dr;
        pos[i * 3] += S[k] * dt; pos[i * 3 + 1] += S[k + 1] * dt; pos[i * 3 + 2] += S[k + 2] * dt;
        size[i] = S[k + 5] + (S[k + 6] - S[k + 5]) * f;
        col[i * 4 + 3] = S[k + 7] * (additive ? 1 - f * f : f < 0.12 ? f / 0.12 : 1 - (f - 0.12) / 0.88);
      }
      geo.setDrawRange(0, m);
      geo.attributes.position.needsUpdate = geo.attributes.col.needsUpdate = geo.attributes.size.needsUpdate = true;
    },
  };
}
export function createEffects(scene, flashTex) {
  // ----- pita pelacak -----
  const MAXT = 96, tA = new Float32Array(MAXT * 12), tB = new Float32Array(MAXT * 12), tSide = new Float32Array(MAXT * 4), tCol = new Float32Array(MAXT * 12), tIdx = new Uint16Array(MAXT * 6);
  // 4 verteks per pelacak: pangkal (±1) dan ujung (±2). Tanda = arah geser relatif arah pita di verteks itu; karena arah
  // pita terbalik di ujung, tepi yang sama = tanda berlawanan (|side| = 2 menandai ujung) → vS = tepi (−1…+1 melintang pita)
  for (let i = 0; i < MAXT; i++) { tSide.set([1, -1, -2, 2], i * 4); tIdx.set([i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2], i * 6); }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tA, 3));
  tGeo.setAttribute('other', new THREE.BufferAttribute(tB, 3));
  tGeo.setAttribute('side', new THREE.BufferAttribute(tSide, 1));
  tGeo.setAttribute('col', new THREE.BufferAttribute(tCol, 3));
  tGeo.setIndex(new THREE.BufferAttribute(tIdx, 1));
  tGeo.setDrawRange(0, 0);
  const tUni = { uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) } };
  const tracerMesh = new THREE.Mesh(tGeo, new THREE.ShaderMaterial({
    uniforms: tUni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 other; attribute float side; attribute vec3 col; uniform vec2 uPx; varying vec3 vC; varying float vS;
      void main() { vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(other, 1.0);
        vec2 d = (b.xy / max(abs(b.w), 1e-3) - a.xy / max(abs(a.w), 1e-3)) / uPx; float l = max(length(d), 1e-4); d /= l;
        float sg = sign(side);
        gl_Position = a; gl_Position.xy += vec2(-d.y, d.x) * uPx * (sg * 1.7 * a.w); vC = col; vS = abs(side) > 1.5 ? -sg : sg; }`,
    fragmentShader: 'varying vec3 vC; varying float vS; void main() { float k = 1.0 - vS * vS; gl_FragColor = vec4(vC * k, k); }',
  }));
  tracerMesh.frustumCulled = false;
  tracerMesh.renderOrder = 20;
  tracerMesh.matrixAutoUpdate = false;
  tracerMesh.onBeforeRender = (renderer) => { const rt = renderer.getRenderTarget(); tUni.uPx.value.set(1 / (rt ? rt.width : renderer.domElement.width), 1 / (rt ? rt.height : renderer.domElement.height)); };
  scene.add(tracerMesh);
  const TS = 15, T = new Float32Array(MAXT * TS); // ox oy oz dx dy dz len s bright · kepala rgb · ekor rgb
  let tn = 0;
  // ----- partikel -----
  const spk = pointPool(scene, 512, true, 0.15, 22, 19), puf = pointPool(scene, 320, false, 0.0, 96, 18), fls = pointPool(scene, 48, true, 0.0, 72, 21);
  const rnd = (a, b) => a + Math.random() * (b - a);
  return {
    // mine = tembakan pemain: warna pelacak mengikuti skin senjata yang dipakai (setSkinFx)
    tracer(from, to, bright = 1, mine = false) {
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz);
      if (len < 2) return;
      const i = (tn < MAXT ? tn++ : (Math.random() * MAXT) | 0) * TS, c = mine && SKIN.tracer;
      T[i] = from.x; T[i + 1] = from.y; T[i + 2] = from.z; T[i + 3] = dx / len; T[i + 4] = dy / len; T[i + 5] = dz / len; T[i + 6] = len; T[i + 7] = 0; T[i + 8] = bright;
      if (c) { T[i + 9] = c[0]; T[i + 10] = c[1]; T[i + 11] = c[2]; T[i + 12] = c[0] * 0.3; T[i + 13] = c[1] * 0.3; T[i + 14] = c[2] * 0.3; }
      else { T[i + 9] = 5.2; T[i + 10] = 4.2; T[i + 11] = 2.2; T[i + 12] = 1.6; T[i + 13] = 1.0; T[i + 14] = 0.3; }
    },
    // kind: 'spark' logam/kendaraan · 'dust' tanah · 'wall' tembok/plester · 'hit' badan
    burst(p, kind = 'dust', n = 10, up = 1) {
      const x = p.x, y = p.y, z = p.z;
      if (kind === 'spark') {
        for (let i = 0; i < n; i++) spk.emit(x, y, z, rnd(-5, 5), rnd(0.5, 5.5) * up, rnd(-5, 5), 0.05, 0.02, rnd(0.14, 0.42), 9, 5.2, 1.6, 1, 11, 1.2);
        fls.emit(x, y, z, 0, 0, 0, 0.32, 0.12, 0.06, 7, 5, 2.4, 1);
        puf.emit(x, y, z, rnd(-0.3, 0.3), rnd(0.2, 0.7), rnd(-0.3, 0.3), 0.14, 0.5, rnd(0.35, 0.6), 0.2, 0.2, 0.21, 0.28, 0, 1.5);
      } else if (kind === 'hit') {
        for (let i = 0; i < Math.min(n, 6); i++) puf.emit(x, y, z, rnd(-1.6, 1.6), rnd(-0.2, 1.8), rnd(-1.6, 1.6), 0.035, 0.02, rnd(0.25, 0.5), 0.34, 0.015, 0.02, 0.9, 9, 0.5);
        puf.emit(x, y, z, rnd(-0.2, 0.2), rnd(0, 0.3), rnd(-0.2, 0.2), 0.1, 0.42, 0.32, 0.36, 0.02, 0.025, 0.5, 0, 2);
      } else {
        const wall = kind === 'wall', r = wall ? 0.74 : 0.62, g = wall ? 0.72 : 0.54, b = wall ? 0.69 : 0.42;
        const k = Math.max(1, Math.round(n / 4));
        for (let i = 0; i < k; i++) puf.emit(x + rnd(-0.06, 0.06), y + rnd(0, 0.08), z + rnd(-0.06, 0.06), rnd(-0.5, 0.5), rnd(0.25, 0.9) * up, rnd(-0.5, 0.5), 0.12, rnd(0.55, 0.95), rnd(0.55, 1.0), r, g, b, 0.42, -0.15, 1.6);
        for (let i = 0; i < Math.min(n, 8); i++) puf.emit(x, y, z, rnd(-2.6, 2.6), rnd(0.6, 3.6) * up, rnd(-2.6, 2.6), 0.03, 0.022, rnd(0.3, 0.6), r * 0.5, g * 0.5, b * 0.5, 1, 9.5, 0.3);
        if (wall && Math.random() < 0.5) spk.emit(x, y, z, rnd(-3, 3), rnd(1, 4), rnd(-3, 3), 0.04, 0.02, rnd(0.1, 0.25), 6, 3.6, 1.2, 1, 11, 1);
      }
    },
    muzzle(p) { // kilatan moncong bot / pemain di kendaraan: inti HDR + pijar jingga
      fls.emit(p.x, p.y, p.z, 0, 0, 0, 0.5, 0.2, 0.05, 9, 6.5, 3, 1);
      fls.emit(p.x, p.y, p.z, 0, 0.4, 0, 0.9, 0.5, 0.07, 2.2, 1.0, 0.25, 0.8);
    },
    flash(p, size = 3, life = 0.12, r = 9, g = 6, b = 3) { fls.emit(p.x, p.y, p.z, 0, 0, 0, size, size * 0.4, life, r, g, b, 1); }, // kilat ledakan
    update(dt) {
      let q = 0;
      for (let i = 0; i < tn; i++) {
        const k = i * TS;
        T[k + 7] += dt * 820;
        if (T[k + 7] - 10 > T[k + 6]) { tn--; if (i < tn) { for (let c = 0; c < TS; c++) T[k + c] = T[tn * TS + c]; i--; } continue; }
        const head = Math.min(T[k + 6], T[k + 7]), tail = Math.max(0, T[k + 7] - 10), br = T[k + 8];
        const ax = T[k] + T[k + 3] * tail, ay = T[k + 1] + T[k + 4] * tail, az = T[k + 2] + T[k + 5] * tail, bx = T[k] + T[k + 3] * head, by = T[k + 1] + T[k + 4] * head, bz = T[k + 2] + T[k + 5] * head;
        const o = q * 12;
        tA[o] = ax; tA[o + 1] = ay; tA[o + 2] = az; tA[o + 3] = ax; tA[o + 4] = ay; tA[o + 5] = az; tA[o + 6] = bx; tA[o + 7] = by; tA[o + 8] = bz; tA[o + 9] = bx; tA[o + 10] = by; tA[o + 11] = bz;
        tB[o] = bx; tB[o + 1] = by; tB[o + 2] = bz; tB[o + 3] = bx; tB[o + 4] = by; tB[o + 5] = bz; tB[o + 6] = ax; tB[o + 7] = ay; tB[o + 8] = az; tB[o + 9] = ax; tB[o + 10] = ay; tB[o + 11] = az;
        for (let c = 0; c < 2; c++) { tCol[o + c * 3] = T[k + 12] * br; tCol[o + c * 3 + 1] = T[k + 13] * br; tCol[o + c * 3 + 2] = T[k + 14] * br; } // ekor redup
        for (let c = 2; c < 4; c++) { tCol[o + c * 3] = T[k + 9] * br; tCol[o + c * 3 + 1] = T[k + 10] * br; tCol[o + c * 3 + 2] = T[k + 11] * br; } // kepala HDR
        q++;
      }
      if (q || tGeo.drawRange.count) {
        tGeo.setDrawRange(0, q * 6);
        tGeo.attributes.position.needsUpdate = tGeo.attributes.other.needsUpdate = tGeo.attributes.col.needsUpdate = true;
      }
      spk.update(dt); puf.update(dt); fls.update(dt);
    },
  };
}

// arah peluru dengan sebaran kerucut (derajat)
export function spreadDir(dir, deg, out) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * Math.tan(deg * D2R);
  const up = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, up).normalize(), v = new THREE.Vector3().crossVectors(u, dir);
  return out.copy(dir).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).normalize();
}
