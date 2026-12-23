// Karakter low-poly bersendi (pinggul, lutut, pergelangan, bahu, siku) + animasi prosedural:
// diam (napas), jalan, lari, mundur/menyamping, jongkok, lompat, terjun bebas, payung, membidik, menembak, kena tembak, mati,
// duduk mengemudi (mobil / motor, tangan ikut setir), isi ulang, mengobati, ganti senjata, tiarap & merayap.
// Satu definisi untuk dua pemakaian:
//   buildCharacter(outfit) → satu karakter: avatar jelajah, pemain orang ketiga.
//   createCrowd(scene, n)   → kerumunan (bot), digambar ber-instans.
// Dua jenis model di atas kerangka yang sama:
//   v3 (game): tubuh ber-kulit (skinned) + LOD dari tools/blender/characters3.py — lihat "Karakter v3" di akhir berkas;
//   v2 (halaman peta & cadangan bila aset v3 gagal dimuat): bagian kaku per tulang (prosedural / person.glb).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CHAR_SKIN_GLSL, SF_U } from '../game/skinfx.js';
import { poseAir, legIK } from './rigair.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Tulang ----------
function makeBones() {
  const b = {};
  const add = (name, parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); b[parent].add(o); b[name] = o; return o; };
  b.root = new THREE.Object3D();
  add('hips', 'root', 0, 0.98, 0);
  add('spine', 'hips', 0, 0.1, 0);
  add('chest', 'spine', 0, 0.2, 0);
  add('neck', 'chest', 0, 0.27, 0);
  add('head', 'neck', 0, 0.07, 0);
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) { // menghadap +Z: kiri = +X
    add('arm' + k, 'chest', 0.2 * s, 0.21, 0);
    add('fore' + k, 'arm' + k, 0, -0.28, 0);
    add('hand' + k, 'fore' + k, 0, -0.25, 0);
    add('thigh' + k, 'hips', 0.1 * s, -0.05, 0);
    add('shin' + k, 'thigh' + k, 0, -0.43, 0);
    add('foot' + k, 'shin' + k, 0, -0.42, 0);
  }
  add('gun', 'chest', -0.13, 0.06, 0.24);
  b.gun.rotation.order = 'YXZ'; // putar Y (badan serong, lihat BLADE) dulu baru angguk X: sama dengan XYZ selama y = 0
  return b;
}

// ---------- Geometri bagian tubuh (offset dari sendi sudah "dipanggang") ----------
const tint = (g, hex) => { // warna per verteks (dikali warna instans): putih = ikut warna pakaian, lain = detail
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.index) g = g.toNonIndexed();
  return g;
};
const merge = (list) => mergeGeometries(list.map(([g, hex]) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); return tint(x, hex); }));
function rifleGeo() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (r, l, x, y, z) => new THREE.CylinderGeometry(r, r, l, 8).rotateX(PI / 2).translate(x, y, z);
  return merge([
    [box(0.055, 0.09, 0.4, 0, 0, 0.05), '#2c2f36'], // badan senjata
    [cyl(0.016, 0.34, 0, 0.018, 0.42), '#1d1f24'], // laras
    [box(0.06, 0.05, 0.2, 0, 0.012, 0.32), '#3a3d45'], // pelindung tangan
    [box(0.045, 0.1, 0.2, 0, -0.012, -0.24), '#2c2f36'], // popor
    [box(0.04, 0.14, 0.06, 0, -0.1, 0.11).rotateX(0.25), '#1d1f24'], // magasin
    [box(0.035, 0.09, 0.04, 0, -0.08, -0.04).rotateX(-0.3), '#1d1f24'], // gagang
    [box(0.03, 0.035, 0.09, 0, 0.065, 0.04), '#D29F52'], // bidikan (aksen emas)
  ]);
}
function partDefs() {
  const cap = (r, l, y, seg = 8) => new THREE.CapsuleGeometry(r, l, 4, seg).translate(0, y, 0);
  const head = merge([
    [new THREE.SphereGeometry(0.115, 18, 12).scale(0.92, 1.05, 1).translate(0, 0.1, 0), '#ffffff'],
    [new THREE.BoxGeometry(0.028, 0.022, 0.012).translate(0.042, 0.115, 0.104), '#1b1a22'], // mata
    [new THREE.BoxGeometry(0.028, 0.022, 0.012).translate(-0.042, 0.115, 0.104), '#1b1a22'],
    [new THREE.BoxGeometry(0.06, 0.012, 0.01).translate(0, 0.058, 0.104), '#8a4f3d'], // mulut
    [new THREE.BoxGeometry(0.03, 0.04, 0.03).translate(0, 0.09, 0.115), '#ffffff'], // hidung
  ]);
  const chest = merge([
    [new THREE.CylinderGeometry(0.2, 0.155, 0.32, 12).scale(1.05, 1, 0.66).translate(0, 0.14, 0), '#ffffff'],
    [new THREE.SphereGeometry(0.078, 10, 8).translate(0.19, 0.22, 0), '#ffffff'],
    [new THREE.SphereGeometry(0.078, 10, 8).translate(-0.19, 0.22, 0), '#ffffff'],
    [new THREE.CylinderGeometry(0.09, 0.1, 0.05, 10).scale(1, 1, 0.8).translate(0, 0.3, 0), '#e8e4dc'], // kerah
  ]);
  const capHat = merge([
    [new THREE.SphereGeometry(0.124, 16, 8, 0, PI * 2, 0, PI / 2).translate(0, 0.13, 0), '#3D3782'],
    [new THREE.CylinderGeometry(0.126, 0.126, 0.028, 16, 1, true).translate(0, 0.142, 0), '#D29F52'],
    [new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16, 1, false, -PI / 2, PI).translate(0, 0.135, 0.055), '#2e2a6a'],
  ]);
  const helmet = merge([
    [new THREE.SphereGeometry(0.142, 16, 9, 0, PI * 2, 0, PI * 0.56).translate(0, 0.115, -0.005), '#ffffff'],
    [new THREE.TorusGeometry(0.138, 0.012, 6, 18).rotateX(PI / 2).translate(0, 0.085, -0.005), '#c9c9c0'],
  ]);
  const vest = merge([
    [new THREE.CylinderGeometry(0.212, 0.172, 0.27, 12).scale(1.06, 1, 0.75).translate(0, 0.13, 0), '#ffffff'],
    [new THREE.BoxGeometry(0.1, 0.07, 0.05).translate(-0.08, 0.1, 0.13), '#d9d6cc'], // kantong
    [new THREE.BoxGeometry(0.1, 0.07, 0.05).translate(0.08, 0.1, 0.13), '#d9d6cc'],
  ]);
  const stripe = new THREE.CylinderGeometry(0.205, 0.19, 0.035, 14, 1, true).scale(1.05, 1, 0.68).translate(0, 0.12, 0);
  const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  return [
    { bones: ['hips'], geo: new THREE.CylinderGeometry(0.155, 0.165, 0.22, 12).scale(1, 1, 0.72).translate(0, -0.02, 0), color: 'pants' },
    { bones: ['spine'], geo: new THREE.CylinderGeometry(0.152, 0.152, 0.22, 12).scale(1, 1, 0.7).translate(0, 0.1, 0), color: 'shirt' },
    { bones: ['chest'], geo: chest, color: 'shirt', vc: true },
    { bones: ['neck'], geo: new THREE.CylinderGeometry(0.05, 0.056, 0.11, 8).translate(0, 0.03, 0), color: 'skin' },
    { bones: ['head'], geo: head, color: 'skin', vc: true },
    { bones: ['head'], geo: new THREE.SphereGeometry(0.122, 14, 8, 0, PI * 2, 0, PI * 0.42).translate(0, 0.105, -0.012), color: 'hair', gear: 'hair' },
    { bones: ['armL', 'armR'], geo: cap(0.057, 0.17, -0.135), color: 'shirt' },
    { bones: ['foreL', 'foreR'], geo: cap(0.048, 0.16, -0.12), color: 'sleeve' },
    { bones: ['handL', 'handR'], geo: new THREE.BoxGeometry(0.07, 0.1, 0.045).translate(0, -0.05, 0.005), color: 'skin' },
    { bones: ['thighL', 'thighR'], geo: cap(0.08, 0.27, -0.215, 10), color: 'pants' },
    { bones: ['shinL', 'shinR'], geo: cap(0.063, 0.29, -0.21, 10), color: 'pants' },
    { bones: ['footL', 'footR'], geo: new THREE.BoxGeometry(0.105, 0.075, 0.25).translate(0, -0.045, 0.045), color: 'shoes' },
    { bones: ['gun'], geo: rifleGeo(), gear: 'gun', vc: true, fixed: true },
    { bones: ['head'], geo: helmet, color: 'gear', gear: 'helmet', vc: true },
    { bones: ['head'], geo: capHat, gear: 'cap', vc: true, fixed: true },
    { bones: ['chest'], geo: vest, color: 'gear', gear: 'vest', vc: true },
    { bones: ['chest'], geo: stripe, color: 'trim', gear: 'stripe' },
    { bones: ['chest'], geo: new THREE.BoxGeometry(0.29, 0.36, 0.15).translate(0, 0.1, -0.2), color: 'pack', gear: 'pack' },
  ].map((d) => ({ ...d, mat: lam(d.vc ? {} : { vertexColors: false }) }));
}

// ---------- IK lengan dua tulang (bahu → siku engsel → telapak), dipakai supaya tangan menempel di senjata ----------
const _S = new THREE.Vector3(), _u = new THREE.Vector3(), _h = new THREE.Vector3(), _w = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _mb = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _pole = new THREE.Vector3(), _t = new THREE.Vector3();
// ua/fa: tulang lengan atas (anak dada) & lengan bawah (engsel sumbu X). target & pole dalam ruang dada. w = bobot campur.
function solveArm(ua, fa, target, pole, w, A = 0.28, B = 0.3) {
  _S.copy(ua.position);
  _u.copy(target).sub(_S);
  const d = clamp(_u.length(), Math.abs(A - B) + 1e-3, A + B - 1e-3);
  _u.normalize();
  const alpha = Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), elbow = Math.PI - Math.acos(clamp((A * A + B * B - d * d) / (2 * A * B), -1, 1));
  _h.copy(_u).cross(pole);
  if (_h.lengthSq() < 1e-8) _h.set(1, 0, 0);
  _h.normalize();
  _w.copy(_u).applyAxisAngle(_h, alpha); // lengan atas condong ke arah pole (siku)
  _y.copy(_w).negate();
  _z.copy(_h).cross(_y).normalize();
  _mb.makeBasis(_h, _y, _z);
  _qa.setFromRotationMatrix(_mb);
  ua.quaternion.slerp(_qa, w);
  fa.rotation.x = lerp(fa.rotation.x, -elbow, w);
}
// titik pegangan (tangan kanan) & penyangga (tangan kiri) di ruang tulang senjata (+Z = depan) per jenis senjata
const GRIP = { pistol: [[0, -0.07, -0.03], [0.025, -0.085, -0.01]], smg: [[0, -0.085, -0.07], [0, -0.03, 0.16]], shotgun: [[0, -0.08, -0.1], [0, -0.02, 0.3]],
  ar: [[0, -0.085, -0.1], [0, -0.025, 0.26]], dmr: [[0, -0.085, -0.1], [0, -0.025, 0.3]], rifle: [[0, -0.085, -0.04], [0, -0.01, 0.3]],
  sniper: [[0, -0.085, -0.1], [0, -0.03, 0.34]], lmg: [[0, -0.085, -0.1], [0, -0.04, 0.24]], burst: [[0, -0.085, -0.1], [0, -0.025, 0.28]],
  pdw: [[0, -0.085, -0.07], [0, -0.03, 0.18]], revolver: [[0, -0.07, -0.03], [0.025, -0.085, -0.01]], dbs: [[0, -0.08, -0.1], [0, -0.03, 0.22]] };
// Pegangan dari model senjata (game/weapons.js worldGrips → setGripPoints; tabel GRIP di atas hanya cadangan bila data tidak
// ada, mis. halaman peta): per jenis { l: pusat telapak kiri (= titik <jenis>_guard orang pertama), r: pusat telapak kanan,
// mag: puncak magasin | null, pis: gagang pistol } di ruang tulang senjata. Pergelangan = pusat telapak − R_tangan × PALM,
// lalu tulang tangan diputar ke orientasi genggam (HQ) — bukan lagi menggantung searah lengan bawah.
const PALM = [-0.025, -0.082, 0.015]; // pusat telapak kiri di ruang tulang handL (mesh v3 pose diam; kanan = cermin X)
let GRIPS = null;
export function setGripPoints(map) {
  if (!map) return;
  const V = (a) => (a ? new THREE.Vector3(a[0], a[1], a[2]) : null);
  GRIPS = {};
  for (const k in map) { const g = map[k]; if (g && g.l && g.r) GRIPS[k] = { l: V(g.l), r: V(g.r), mag: V(g.mag), pis: g.cls === 'pistol' }; }
}
// orientasi tangan di ruang senjata: n = arah hadap telapak, f = arah jari (pangkal → ujung), sisi ibu jari = n × f (kiri)
// Mesh: jari ke −Y lokal, ibu jari +Z, telapak kiri menghadap −X lokal, kanan +X.
function handQ(n, f, right) {
  const N = new THREE.Vector3(...n).normalize(), F = new THREE.Vector3(...f);
  F.addScaledVector(N, -F.dot(N)).normalize();
  const X = right ? N.clone() : N.clone().negate(), Y = F.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
const HQ = {
  longL: handQ([-0.35, 1, 0], [-0.75, 0, 0.6], false), // menopang pelindung tangan dari bawah, jari melingkar ke sisi kanan
  longR: handQ([1, 0, 0], [0, -0.34, 0.94], true), // telapak kanan di sisi kanan gagang, jari membungkus ke depan
  pisL: handQ([-1, 0, 0], [0, -0.45, 0.89], false), // telapak kiri menutup tangan kanan dari sisi kiri
  pisR: handQ([1, 0, 0], [0, -0.3, 0.95], true),
  stockR: handQ([1, 0, 0], [0, 0.2, 0.98], true), // senapan berpopor (bw): pergelangan lebih rendah, lengan bawah di bawah popor
};
const _qh = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _pv = new THREE.Vector3(), _qs = new THREE.Quaternion();
// pergelangan (ruang dada) untuk pusat telapak p (ruang dada) dengan orientasi tangan q (ruang dada)
function wristFor(p, q, right, out) { return out.copy(p).sub(_pv.set(right ? -PALM[0] : PALM[0], PALM[1], PALM[2]).applyQuaternion(q)); }
// putar tulang tangan ke orientasi q (ruang dada) setelah IK lengan; w = bobot (0 = menggantung lurus)
function aimHand(ua, fa, hand, q, w) {
  _qf.copy(ua.quaternion).multiply(fa.quaternion).invert().multiply(q);
  if (w > 0.999) hand.quaternion.copy(_qf); else hand.quaternion.identity().slerp(_qf, w);
}

// ---------- Animasi ----------
// s: { speed m/s, moveYaw (arah gerak relatif hadap, rad), crouch, air, armed, aim, pitch (rad, + = ke atas),
//      fire (impuls), hit (impuls), dead, freefall, chute, sit ('car' | 'bike' | null), steer (−1 kiri … 1 kanan),
//      reload (0..1 kemajuan isi ulang, null = tidak), heal (bool), swap (impuls ganti senjata), prone (bool),
//      gunKind ('pistol'|'smg'|'ar'|'shotgun'|'dmr', untuk posisi tangan), swim (bool: berenang),
//      chuteDrive (saat payung: 1 = melaju/condong maju, −1 = mengerem/kaki diangkat siap mendarat),
//      healKind ('band' | 'kit' | 'drink', opsional — bawaan: membalut), throw (impuls melempar granat), nadeHold (bool: granat
//      digenggam, lengan ditarik ke belakang) }
// Saat duduk, root diletakkan setinggi jok − 0,93 (pinggul tepat di atas jok).
// (pose dipanggil tiap frame untuk banyak karakter: tanpa closure/array/objek baru per panggilan)
let _kdt = 0;
const k = (r) => 1 - Math.exp(-_kdt * r);
// isi ulang (IK tangan kiri): penyangga → lubang magasin (pegang) → magasin ditarik → kantong rompi → di bawah lubang →
// masuk → tuas kokang → penyangga. Waktu kunci (0..1); titik dihitung di rl3Point (ruang senjata, kecuali kantong = dada)
const RL3_T = [0, 0.12, 0.22, 0.38, 0.52, 0.6, 0.72, 0.86];
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
function rl3Point(i, G, pis, gun, out) {
  const g0 = G[0], g1 = G[1], mz = pis ? g0[2] : (g0[2] + g1[2]) * 0.5 - 0.02, my = pis ? g0[1] - 0.07 : g0[1] - 0.03;
  if (i === 3) return out.set(0.1, 0.08, 0.2); // kantong rompi kiri (ruang dada)
  if (i === 0 || i === 7) out.set(g1[0], g1[1], g1[2]);
  else if (i === 1 || i === 5) out.set(0.012, my, mz);
  else if (i === 2) out.set(0.03, my - 0.15, mz);
  else if (i === 4) out.set(0.025, my - 0.1, mz);
  else out.set(pis ? 0.005 : 0.045, pis ? g0[1] + 0.13 : g0[1] + 0.11, pis ? g0[2] + 0.02 : g0[2] + 0.08); // tuas kokang / slide
  return out.applyQuaternion(gun.quaternion).add(gun.position);
}
// sama, dari data model (setGripPoints): titik = pusat telapak kiri (ruang dada); sl = telapak kiri mundur di pelindung
// tangan (m.slide, senapan berpopor) untuk kunci penyangga 0/7
function rl3Palm(i, D, gun, out, sl) {
  if (i === 3) return out.set(0.1, 0.04, 0.24); // kantong rompi kiri (ruang dada)
  const L = D.l, M = D.mag;
  if (i === 0 || i === 7) out.set(L.x, L.y, L.z - sl);
  else if (i === 6) { if (D.pis) out.set(0.02, 0.06, -0.03); else out.set(0.045, L.y + 0.01, Math.max(0.02, L.z - 0.24)); } // slide / tuas kokang
  else {
    if (D.pis) out.set(0.02, -0.13, 0.01); // dasar gagang
    else if (M) out.set(M.x + 0.03, M.y - 0.08, M.z);
    else out.set(0.03, L.y - 0.06, L.z * 0.55); // tanpa magasin (shotgun): di bawah lubang isi
    if (i === 2) { out.y -= 0.15; out.x += 0.02; } else if (i === 4) out.y -= 0.1;
  }
  return out.applyQuaternion(gun.quaternion).add(gun.position);
}
// obat & lempar (ruang dada; +X = kiri karakter, +Z = depan): target tangan
const _ht = new THREE.Vector3(), _hu = new THREE.Vector3();
// senjata saat menempel dinding (ruang dada): [x, y, z, putar-x (− = moncong ke atas), putar-z]
const TUCK = [-0.1, -0.02, 0.12, -1.2, 0];
// ----- senapan berpopor (Kostum M3b §0): popor di lekuk bahu kanan, badan serong. Dulu senjata berasal di depan dada lalu
// ditarik mundur sepanjang laras supaya tangan kiri sampai → popor menembus bahu kanan dan keluar di belakangnya.
// Bobot sikap bw (m.bw) = bobot popor jenis senjata (BUTT) × bersenjata × bukan tiarap/terjun/payung/mati/renang/obat/duduk/
// menempel dinding/melempar; 0 → pose lama utuh (pistol, revolver, smg, halaman peta, model senjata gagal dimuat).
const BLADE = 0.5; // θ (rad) badan serong penuh: dada −θ (bahu kiri maju), leher & kepala +θ/2 (wajah tetap ke depan), senjata +θ
const POCKET = [-0.148, 0.26, 0.057, -0.122, 0.263, 0.065]; // lekuk bahu kanan (ruang dada, tubuh v3 rata-rata; z + rig.pk per tubuh): siaga xyz, bidik xyz
const READY_PITCH = 0.35; // moncong turun saat siaga (rad) untuk senapan berpopor (pose lama 0,55)
const SLIDE_MIN = 0.14, PULL_MAX = 0.02; // telapak kiri boleh mundur di pelindung tangan sampai 14 cm di depan gagang; sisa: senjata ditarik ≤ 2 cm
const POLE_BW = [-0.64, -0.1, -0.89, 0.69, -0.93, 0.36]; // kutub siku kanan xyz, kiri xyz (ruang karakter) saat bw = 1
const RSH_FWD = 0.029, RREACH = 0.456, RSH_MAX = 0.05; // bahu kanan maju RSH_FWD (m), lalu seperlunya (≤ RSH_MAX) bila jarak bahu → pergelangan kanan > RREACH
const SLOPE = 0.66; // permukaan badan di bawah lekuk bahu maju SLOPE m per m turun (penempatan bantalan popor)
const RECOIL_BW = 0.3; // hentak tembak senapan berpopor = 0,3 × 5 cm sepanjang −laras (bahu ikut terdorong lewat angguk dada)
const BUTT = {}; // jenis → { y, z, hx, hy, w }: bantalan popor (pusat, setengah lebar/tinggi; ruang tulang senjata) dari model dunia (addGearParts), w = bobot popor
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _Y = new THREE.Vector3(0, 1, 0), _qn = new THREE.Quaternion();
const _ik = [0, 0]; // legIK: [paha, lutut]
export class Rig {
  constructor() {
    const b = this.b = makeBones();
    this.legs = [[b.thighL, b.shinL, b.footL, 0, 1], [b.thighR, b.shinR, b.footR, PI, -1]];
    this.arms = [[b.armL, b.foreL, 1], [b.armR, b.foreR, -1]];
    this.root = this.b.root;
    this.chain = Object.values(b); // induk selalu lebih dulu dari anaknya (urutan makeBones)
    this.phase = Math.random() * PI * 2;
    this.t = Math.random() * 10;
    this.m = { speed: 0, crouch: 0, aim: 0, air: 0, armed: 0, fall: 0, chute: 0, dead: 0, hit: 0, fire: 0, punch: 0, punchSide: 1, guard: 0, hipYaw: 0, pitch: 0, sit: 0, bike: 0, steer: 0, rl: 0, rlu: 0, heal: 0, ht: 0, swap: 0, prone: 0, swim: 0, stroke: 0, cd: 0, thr: 0, hold: 0, tuck: 0, bw: 0, slide: 0 };
    this.bt = null; // data popor senapan berpopor terakhir (BUTT) — dipakai selama bw memudar setelah ganti ke senjata tanpa popor
    this.pk = null; // [siaga, bidik]: kedalaman lekuk bahu tubuh yang dipakai relatif ke rata-rata tubuh v3 (pocketOf); null = 0
    this.grip = 0; // bobot IK tangan frame ini (0 = tangan lepas): jari kostum ber-gripL/R menutup sebanding
    this.cphase = 0;
    this.A = null; // pose udara (map/rigair.js), dibuat saat pertama mengudara
  }
  pose(s, dt) {
    this.b.armL.position.z = 0; // bahu kiri maju hanya selama IK senjata (lihat bawah)
    this.b.armR.position.z = 0; // bahu kanan maju hanya selama memegang senapan berpopor (RSH_FWD, RREACH)
    if ((s.freefall || s.chute) && poseAir(this, s, dt, true)) { if (this.post) this.post(s, dt); return this.updateWorld(); } // pose udara penuh: tanpa pose dasar
    const b = this.b, m = this.m;
    _kdt = dt;
    this.t += dt;
    m.speed += ((s.dead ? 0 : s.speed || 0) - m.speed) * k(9);
    m.crouch += ((s.crouch && !s.prone ? 1 : 0) - m.crouch) * k(10);
    m.aim += ((s.aim ? 1 : 0) - m.aim) * k(12);
    m.air += ((s.air ? 1 : 0) - m.air) * k(9);
    m.armed += ((s.armed ? 1 : 0) - m.armed) * k(8);
    m.fall += ((s.freefall ? 1 : 0) - m.fall) * k(4);
    m.chute += ((s.chute ? 1 : 0) - m.chute) * k(4);
    m.cd += ((s.chute ? clamp(s.chuteDrive || 0, -1, 1) : 0) - m.cd) * k(5);
    const cfw = Math.max(0, m.cd) * m.chute, cbr = Math.max(0, -m.cd) * m.chute; // payung: melaju (W) / mengerem (S)
    m.dead += ((s.dead ? 1 : 0) - m.dead) * k(s.dead ? 4.5 : 30);
    m.pitch += ((s.pitch || 0) - m.pitch) * k(14);
    if (s.hit) { m.hit = 1; s.hit = 0; }
    if (s.fire) { m.fire = 1; s.fire = 0; }
    if (s.punch) { m.punch = 1; m.punchSide = -m.punchSide; s.punch = 0; } // tinju: tangan bergantian
    m.hit = Math.max(0, m.hit - dt * 5);
    m.fire = Math.max(0, m.fire - dt * 12);
    m.punch = Math.max(0, m.punch - dt * 3.4);
    m.guard += ((s.guard ? 1 : 0) - m.guard) * k(9); // kuda-kuda tinju: dua kepalan di depan dagu
    const pk = Math.sin(Math.min(1, (1 - m.punch) / 0.45) * Math.PI * 0.5) * Math.min(1, m.punch / 0.4) * (m.punch > 0 ? 1 : 0); // ayun cepat ke depan, tarik pelan
    const spd = m.speed, walkW = clamp(spd / 1.3, 0, 1), runK = clamp((spd - 2.6) / 3.6, 0, 1);
    const cr = m.crouch, arm = m.armed, aim = m.aim, crE = cr * (1 - Math.max(m.chute, m.fall)) * (1 - m.dead); // jongkok yang menurunkan pinggul (bawah)
    // arah kaki: pinggul berputar ke arah gerak (menyamping), mundur = siklus kaki dibalik
    let mv = wrap(s.moveYaw || 0), dir = 1;
    if (Math.abs(mv) > 1.95) { mv = wrap(mv - PI); dir = -1; }
    m.hipYaw += (clamp(mv, -1.1, 1.1) * walkW - m.hipYaw) * k(8);
    if (spd > 0.05) this.phase += dt * PI * 2 * (0.82 + 0.2 * spd) * dir;
    const ph = this.phase, sn = Math.sin(ph);
    const A = (0.4 + 0.42 * runK) * walkW * (1 - 0.45 * cr), KN = (0.55 + 1.05 * runK) * walkW;
    const bob = ((0.017 + 0.032 * runK) * Math.cos(2 * ph) - 0.015) * walkW * (1 - m.air);
    // ----- kaki
    const legs = this.legs;
    for (let li = 0; li < 2; li++) {
      const LG = legs[li], th = LG[0], sh = LG[1], ft = LG[2], off = LG[3], side = LG[4];
      const p = ph + off, s1 = Math.sin(p), c1 = Math.cos(p);
      let tx = -s1 * A, kx = 0.06 * walkW + KN * Math.pow(Math.max(0, c1), 1.5);
      let tz = 0;
      // lompat / di udara
      tx = lerp(tx, side > 0 ? -0.75 : -0.2, m.air);
      kx = lerp(kx, side > 0 ? 1.15 : 0.55, m.air);
      // payung: kaki menggantung, sedikit berayun
      tx = lerp(tx, -0.18 + Math.sin(this.t * 1.6 + off) * 0.12, m.chute);
      kx = lerp(kx, 0.28, m.chute);
      // payung melaju: kaki tertinggal ke belakang; mengerem: lutut diangkat ke depan, siap mendarat
      tx = lerp(lerp(tx, 0.22, cfw), -0.95, cbr);
      kx = lerp(lerp(kx, 0.45, cfw), 0.75, cbr);
      // terjun bebas: kaki terbuka, lutut menekuk
      tx = lerp(tx, 0.3, m.fall);
      kx = lerp(kx, 0.95, m.fall);
      tz = lerp(tz, 0.22 * side, m.fall);
      // mati: terlentang lemas
      tx = lerp(tx, -0.12 + 0.1 * side, m.dead);
      kx = lerp(kx, 0.18, m.dead);
      tz = lerp(tz, 0.12 * side, m.dead);
      let fx = -(tx + kx) * 0.8 + 0.1 * walkW * Math.max(0, -s1); // jinjit saat kaki di belakang (tolakan), bukan di tengah tumpuan
      if (crE > 1e-3) { // jongkok: kaki dilipat (IK dua tulang) sebesar turunnya pinggul 0,40 m (+ ayun pinggul saat jalan jongkok)
        // → pergelangan tetap di tempatnya (0,048 m maju), sudut telapak di dunia tetap. +0,6 cm: verteks telapak yang ikut berbobot
        // betis turun ±1 cm saat pergelangan menekuk dalam (kulit linear), jadi pergelangan sedikit diangkat
        const Y = crE * (0.406 - bob) - 0.43 * Math.cos(tx) - 0.42 * Math.cos(tx + kx), Z = 0.048 * crE - 0.43 * Math.sin(tx) - 0.42 * Math.sin(tx + kx);
        legIK(Y, Z, _ik); fx += tx + kx - _ik[0] - _ik[1]; tx = _ik[0]; kx = _ik[1];
      }
      th.rotation.set(tx, 0, tz);
      sh.rotation.x = kx;
      ft.rotation.x = fx;
    }
    // ----- pinggul & badan
    const breathe = Math.sin(this.t * 1.8) * 0.012 * (1 - walkW);
    b.hips.position.y = lerp(lerp(0.98 - 0.4 * cr + bob, 0.98, Math.max(m.chute, m.fall)), 0.13, m.dead);
    b.hips.rotation.set(lerp(lerp(0, 1.35, m.fall), -PI / 2, m.dead), m.hipYaw + sn * 0.1 * walkW * (1 - m.dead), Math.cos(ph) * 0.035 * walkW);
    { // payung: badan condong maju saat melaju, sedikit rebah saat mengerem — berputar di titik gantung (bahu), bukan di pinggul
      const ca = (0.38 * cfw - 0.18 * cbr) * (1 - m.dead);
      b.hips.rotation.x += ca;
      b.hips.position.z = -0.47 * Math.sin(ca);
      b.hips.position.y += 0.47 * (1 - Math.cos(ca));
    }
    const lean = 0.05 * walkW + 0.2 * runK * (1 - 0.7 * Math.max(aim, arm * 0.5)) + 0.28 * cr;
    b.spine.rotation.set(lean + breathe - 0.32 * m.hit, -m.hipYaw - sn * 0.1 * walkW, 0);
    const look = m.pitch * (1 - m.dead) * (1 - m.fall);
    // senapan berpopor: bobot sikap (keadaan tiarap/renang/obat/duduk/dinding/lempar dari frame sebelumnya — semuanya halus)
    const BT = (GRIPS && GRIPS[s.gunKind] && BUTT[s.gunKind]) || null;
    if (BT && BT.w > 0) this.bt = BT; // senapan berpopor terakhir: dipakai selama bw memudar sesudah ganti ke pistol/smg
    const thwP = Math.max(m.hold, m.thr > 0 ? Math.min(1, m.thr / 0.25) : 0);
    const bwT = BT && BT.w > 0 ? BT.w * arm * (1 - m.prone) * (1 - m.chute) * (1 - m.fall) * (1 - m.dead) * (1 - m.swim) * (1 - m.heal) * (1 - m.sit) * (1 - m.tuck) * (1 - thwP) : 0;
    m.bw += (bwT - m.bw) * k(10);
    if (bwT === 0 && m.bw < 1e-4) m.bw = 0;
    const bw = m.bw, th = BLADE * bw;
    b.chest.rotation.set(-look * 0.5 - 0.07 * m.fire + breathe, -0.32 * pk * m.punchSide * (1 - arm) - th, 0);
    b.head.rotation.set(-look * 0.45 - 0.15 * m.hit + lerp(0, -0.9, m.fall) - 0.25 * cfw, 0.5 * th, 0);
    if (th !== 0 || b.neck.rotation.y !== 0) b.neck.rotation.set(0, 0.5 * th, 0);
    if (bw > 0) b.armR.position.z = RSH_FWD * bw; // bahu kanan sedikit maju (protraksi): siku kanan bisa menekuk di bawah popor
    // ----- lengan: ayun bebas ↔ pegang senjata (siaga ↔ bidik) ↔ payung / terjun / mati
    const swingA = (0.3 + 0.6 * runK) * walkW, elbow = -(0.22 + 1.15 * runK) * walkW - 0.12;
    const arms = this.arms;
    for (let ai = 0; ai < 2; ai++) {
      const AR = arms[ai], ua = AR[0], fa = AR[1], side = AR[2];
      let ax = side * sn * swingA, az = 0.11 * side, ay = 0, fx = elbow;
      // pegang senapan: kanan di gagang, kiri di pelindung tangan
      const hx = side > 0 ? lerp(-0.95, -1.38, aim) : lerp(-0.62, -1.02, aim);
      const hz = side > 0 ? lerp(-0.62, -0.5, aim) : lerp(0.32, 0.18, aim);
      const hf = side > 0 ? lerp(-0.62, -0.5, aim) : lerp(-1.45, -1.62, aim);
      ax = lerp(ax, hx - look * 0.5, arm);
      az = lerp(az, hz, arm);
      fx = lerp(fx, hf, arm);
      if (m.guard > 0.01) { const w = m.guard * (1 - arm); ax = lerp(ax, -0.95, w); az = lerp(az, -0.3 * side, w); fx = lerp(fx, -1.9, w); }
      if (pk > 0) { // tinju: lengan yang memukul lurus ke depan setinggi dada, yang lain menjaga di depan dagu
        const hitArm = side === m.punchSide, w = pk * (1 - arm);
        ax = lerp(ax, hitArm ? -1.5 - look * 0.6 : -0.95, w); az = lerp(az, hitArm ? -0.12 * side : -0.3 * side, w); fx = lerp(fx, hitArm ? -0.12 : -1.9, w);
      }
      ax = lerp(ax, -2.75, m.chute); az = lerp(az, 0.28 * side, m.chute); fx = lerp(fx, -0.25, m.chute);
      ax = lerp(ax, -1.7, cbr); fx = lerp(fx, -1.2, cbr); // mengerem: kedua tali kemudi ditarik turun
      ax = lerp(ax, -0.25, m.fall); az = lerp(az, 1.35 * side, m.fall); fx = lerp(fx, -0.45, m.fall);
      ax = lerp(ax, -0.25, m.dead); az = lerp(az, 1.05 * side, m.dead); fx = lerp(fx, -0.2, m.dead);
      ua.rotation.set(ax, ay, az);
      fa.rotation.set(fx, 0, 0);
    }
    b.gun.position.set(lerp(-0.13, -0.11, aim), lerp(0.02, 0.27, aim), lerp(0.26, 0.22, aim) - 0.05 * m.fire);
    b.gun.rotation.set(lerp(lerp(0.55, READY_PITCH, bw), 0, aim) * (1 - m.chute) - look * 0.5 + (1 - aim) * 0.12 * walkW * Math.sin(2 * ph), th, 0);
    if (bw > 0) { // bantalan popor di lekuk bahu K: asal senjata = K − R·B (+ maju sejauh sudut bantalan terdalam); hentak sepanjang −laras
      const B = BT && BT.w > 0 ? BT : this.bt, P = POCKET, q = b.gun.quaternion, rc = 0.05 * m.fire * (1 - (1 - RECOIL_BW) * bw);
      _pv.set(0, B.y, B.z).applyQuaternion(q);
      _ra.set(0, 0, 1).applyQuaternion(q);
      // sudut bantalan (±hx, ±hy) terdalam terhadap permukaan yang maju SLOPE per turun dari K: kedalaman sudut c = R·(±hx, ±hy, 0)
      // = −(c.z + SLOPE·c.y) → maks = hx·|R20 + s·R10| + hy·|R21 + s·R11|; senjata dimajukan sejauh itu
      const dz = B.hx * Math.abs(2 * (q.x * q.z - q.w * q.y) + SLOPE * 2 * (q.x * q.y + q.w * q.z)) + B.hy * Math.abs(2 * (q.y * q.z + q.w * q.x) + SLOPE * (1 - 2 * (q.x * q.x + q.z * q.z)));
      const pk = this.pk, kz = lerp(P[2] + (pk ? pk[0] : 0), P[5] + (pk ? pk[1] : 0), aim); // pk: kedalaman lekuk tubuh ini (pocketOf)
      const p = b.gun.position, z0 = p.z + 0.05 * m.fire;
      p.set(lerp(p.x, lerp(P[0], P[3], aim) - _pv.x - rc * _ra.x, bw), lerp(p.y, lerp(P[1], P[4], aim) - _pv.y - rc * _ra.y, bw), lerp(z0, kz + dz - _pv.z - rc * _ra.z, bw) - 0.05 * m.fire * (1 - bw));
    }
    // ----- menempel dinding (s.tuck 0..1, dari sinar pendek searah hadap — bots.js draw / player.js): senjata ditarik ke
    //       dada dengan moncong ke atas (siap-tinggi) supaya laras tidak menembus dinding; tangan mengikuti lewat IK
    m.tuck += (clamp(s.tuck || 0, 0, 1) - m.tuck) * k(10);
    if (m.tuck > 0.01) {
      const w = m.tuck * arm * (1 - m.chute) * (1 - m.fall) * (1 - m.dead), e = w * w * (3 - 2 * w);
      b.gun.position.set(lerp(b.gun.position.x, TUCK[0], e), lerp(b.gun.position.y, TUCK[1], e), lerp(b.gun.position.z, TUCK[2], e));
      b.gun.rotation.x = lerp(b.gun.rotation.x, TUCK[3], e);
      b.gun.rotation.y = lerp(b.gun.rotation.y, 0, e);
      b.gun.rotation.z = lerp(b.gun.rotation.z, TUCK[4], e);
    }
    // ----- isi ulang: senjata dimiringkan & sedikit diangkat ke depan dada; tangan kiri mengikuti jalur IK (lihat bawah)
    const rl = s.reload == null || s.reload < 0 ? -1 : Math.min(1, s.reload);
    m.rl += ((rl >= 0 ? 1 : 0) - m.rl) * k(rl >= 0 ? 14 : 9);
    if (rl >= 0) m.rlu = rl;
    if (m.rl > 0.01) {
      const w = m.rl * arm * (1 - m.dead) * (1 - m.chute) * (1 - m.fall), u = m.rlu;
      const bell = Math.sin(Math.PI * clamp((u - 0.02) / 0.9, 0, 1)) * w, B = bw > 0 ? (BT && BT.w > 0 ? BT : this.bt) : null;
      if (B) _rb.set(0, B.y, B.z).applyQuaternion(b.gun.quaternion).add(b.gun.position); // senapan berpopor: popor tetap di lekuk
      b.gun.rotation.z += 0.55 * bell;
      b.gun.rotation.x += 0.22 * bell;
      b.gun.position.x -= 0.03 * bell;
      b.gun.position.y += 0.035 * bell;
      if (B) b.gun.position.addScaledVector(_rb.sub(_ra.set(0, B.y, B.z).applyQuaternion(b.gun.quaternion).add(b.gun.position)), bw); // miring di sekitar popor
      b.head.rotation.x += 0.3 * bell; // melihat ke senjata
      b.chest.rotation.x += 0.06 * bell;
    }
    // ----- mengobati: senjata disandang ke punggung, kepala menunduk ke tangan; tangan lewat IK per jenis (lihat bawah)
    m.heal += ((s.heal ? 1 : 0) - m.heal) * k(8);
    m.ht = s.heal ? m.ht + dt : 0;
    if (m.heal > 0.01) {
      const w = m.heal * (1 - m.dead), drink = s.healKind === 'drink';
      const sip = drink ? clamp((m.ht - 1.2) / 0.4, 0, 1) * (1 - clamp((m.ht - 3.3) / 0.4, 0, 1)) : 0;
      b.head.rotation.x += (0.45 * (1 - sip) - 0.35 * sip) * w; // minum: kepala mendongak
      b.gun.position.set(lerp(b.gun.position.x, 0.02, w), lerp(b.gun.position.y, 0.08, w), lerp(b.gun.position.z, -0.3, w));
      b.gun.rotation.set(lerp(b.gun.rotation.x, 1.25, w), lerp(b.gun.rotation.y, 0, w), lerp(b.gun.rotation.z, 0.75, w));
    }
    // ----- granat: digenggam (lengan kanan ditarik ke belakang) → dilempar (ayun ke depan-atas, lanjut turun), senjata di
    // tangan kiri diturunkan; badan berputar mengikuti ayunan
    if (s.throw) { m.thr = 1; s.throw = 0; }
    m.thr = Math.max(0, m.thr - dt / 0.7);
    m.hold += ((s.nadeHold && !s.dead ? 1 : 0) - m.hold) * k(10);
    const thp = m.thr > 0 ? 1 - m.thr : 1, thw = Math.max(m.hold, m.thr > 0 ? Math.min(1, m.thr / 0.25) : 0) * (1 - m.dead) * (1 - m.swim);
    if (thw > 0.01) {
      b.gun.rotation.x += 0.75 * thw;
      b.gun.position.y -= 0.08 * thw;
      b.chest.rotation.y += lerp(0.4, -0.35, m.thr > 0 ? clamp(thp / 0.45, 0, 1) : 0) * thw;
    }
    // ----- ganti senjata: senjata turun lalu naik lagi
    if (s.swap) { m.swap = 1; s.swap = 0; }
    m.swap = Math.max(0, m.swap - dt * 2.4);
    if (m.swap > 0) {
      const w = Math.sin(m.swap * Math.PI) * arm;
      b.gun.rotation.x += 1.0 * w;
      b.gun.position.y -= 0.14 * w;
      b.armR.rotation.x += 0.4 * w;
      b.armL.rotation.x += 0.55 * w;
    }
    // ----- tiarap: badan rata di tanah menghadap ke depan, siku menopang senjata; bergerak = merayap (lutut ditarik bergantian)
    m.prone += ((s.prone && !s.dead ? 1 : 0) - m.prone) * k(s.prone ? 5 : 7);
    if (m.prone > 0.002) {
      const w = m.prone * (1 - m.dead), crawl = clamp(spd / 0.8, 0, 1);
      if (crawl > 0.02) this.cphase += dt * Math.PI * 2 * (0.55 + 0.55 * spd) * dir;
      const cs = Math.sin(this.cphase);
      b.hips.position.y = lerp(b.hips.position.y, 0.2, w * w); // pinggul turun belakangan: kaki sempat terlipat ke belakang dulu, telapak tidak menembus tanah
      b.hips.rotation.set(lerp(b.hips.rotation.x, 1.47, w), lerp(b.hips.rotation.y, 0, w), lerp(b.hips.rotation.z, cs * 0.07 * crawl, w));
      b.spine.rotation.set(lerp(b.spine.rotation.x, -0.08, w), lerp(b.spine.rotation.y, -cs * 0.06 * crawl, w), 0);
      b.chest.rotation.x = lerp(b.chest.rotation.x, -0.24 - look * 0.25, w);
      b.head.rotation.x = lerp(b.head.rotation.x, -1.05 - look * 0.2, w);
      for (let li = 0; li < 2; li++) {
        const LG = legs[li], th = LG[0], sh = LG[1], ft = LG[2], side = LG[4];
        const pull = Math.max(0, side > 0 ? cs : -cs) * crawl;
        th.rotation.set(lerp(th.rotation.x, -0.3 * pull, w), lerp(th.rotation.y, 0, w), lerp(th.rotation.z, (0.13 + 0.5 * pull) * side, w));
        sh.rotation.x = lerp(sh.rotation.x, 0.1 + 1.15 * pull, w) + 2.4 * w * (1 - w); // transisi: lutut ditekuk sementara (0,6 rad di tengah)
        const flat = -(b.hips.rotation.x + th.rotation.x + sh.rotation.x); // telapak rata dulu, baru menjulur saat kaki sudah di belakang
        ft.rotation.x = lerp(lerp(ft.rotation.x, flat, Math.min(1, 4 * w)), 0.55, sstep(0.4, 1, w));
      }
      for (let ai = 0; ai < 2; ai++) {
        const AR = arms[ai], ua = AR[0], fa = AR[1], side = AR[2];
        const reach = Math.max(0, side > 0 ? -cs : cs) * crawl * (1 - 0.6 * arm);
        const az = arm > 0.5 ? (side > 0 ? -0.3 : 0.16) : 0.12 * side; // pegang senjata: tangan kiri ke pelindung tangan, kanan ke gagang
        ua.rotation.set(lerp(ua.rotation.x, lerp(-1.93, -2.45, reach), w), lerp(ua.rotation.y, 0, w), lerp(ua.rotation.z, az, w));
        fa.rotation.x = lerp(fa.rotation.x, lerp(-0.9, -0.35, reach), w);
      }
      b.gun.position.set(lerp(b.gun.position.x, -0.08, w), lerp(b.gun.position.y, 0.5, w), lerp(b.gun.position.z, 0.27, w));
      b.gun.rotation.set(lerp(b.gun.rotation.x, -1.45 - look * 0.25, w), lerp(b.gun.rotation.y, 0, w), lerp(b.gun.rotation.z, 0, w));
    }
    // ----- berenang: bergerak = gaya bebas (badan mendatar, lengan mengayuh bergantian, kaki menendang); diam = mengapung tegak
    m.swim += ((s.swim ? 1 : 0) - m.swim) * k(6);
    if (m.swim > 0.002) {
      const w = m.swim * (1 - m.dead), mv = clamp(spd / 1.6, 0, 1);
      m.stroke += dt * (mv > 0.05 ? 5.2 + 1.5 * spd : 2.2);
      const st = m.stroke, cs = Math.sin(st), cc = Math.cos(st);
      b.hips.position.y = lerp(b.hips.position.y, lerp(0.98, 1.2, mv), w);
      b.hips.rotation.set(lerp(b.hips.rotation.x, lerp(0.12, 1.42, mv), w), lerp(b.hips.rotation.y, 0, w), lerp(b.hips.rotation.z, cs * 0.25 * mv, w));
      b.spine.rotation.set(lerp(b.spine.rotation.x, 0, w), lerp(b.spine.rotation.y, 0, w), 0);
      b.chest.rotation.x = lerp(b.chest.rotation.x, lerp(0, -0.3, mv), w);
      b.head.rotation.x = lerp(b.head.rotation.x, lerp(0, -1.0, mv) + cc * 0.12 * mv, w);
      for (let li = 0; li < 2; li++) {
        const LG = legs[li], th = LG[0], sh = LG[1], ft = LG[2], side = LG[4];
        const kick = Math.sin(st * 2 + (side > 0 ? 0 : Math.PI)) * (0.25 * mv + 0.12 * (1 - mv));
        th.rotation.set(lerp(th.rotation.x, kick, w), 0, lerp(th.rotation.z, 0.08 * side, w));
        sh.rotation.x = lerp(sh.rotation.x, 0.25 + Math.max(0, -kick) * 0.6, w);
        ft.rotation.x = lerp(ft.rotation.x, 0.9, w);
      }
      for (let ai = 0; ai < 2; ai++) {
        const AR = arms[ai], ua = AR[0], fa = AR[1], side = AR[2];
        const ph = st + (side > 0 ? 0 : Math.PI), crawlX = -Math.PI * 0.5 - Math.PI * 0.5 * Math.cos(ph), tread = Math.sin(ph) * 0.35;
        ua.rotation.set(lerp(ua.rotation.x, lerp(-0.3 + tread * 0.3, crawlX, mv), w), lerp(ua.rotation.y, 0, w), lerp(ua.rotation.z, lerp(0.7 + tread, 0.15, mv) * side, w));
        fa.rotation.x = lerp(fa.rotation.x, lerp(-0.9, -0.25 - Math.max(0, Math.sin(ph)) * 0.6, mv), w);
      }
    }
    // ----- tangan menempel di senjata (IK): kanan di pegangan, kiri di penyangga; saat isi ulang tangan kiri mengikuti jalur
    //       magasin (rl3Point), saat melempar tangan kanan mengikuti ayunan granat
    const ikW = arm * (1 - m.dead) * (1 - m.fall) * (1 - m.chute) * (1 - m.heal) * (1 - m.swap * 0.8) * (1 - m.swim);
    let hw = 0;
    if (ikW > 0.01 && (!s.sit || s.armed)) { // duduk bersenjata (menembak dari kendaraan) juga
      const D = GRIPS && GRIPS[s.gunKind];
      const G = GRIP[s.gunKind] || GRIP.rifle;
      _qc.copy(b.hips.quaternion).multiply(b.spine.quaternion).multiply(b.chest.quaternion).invert(); // ruang karakter → ruang dada
      if (D) {
        hw = ikW;
        // jangkauan lengan kiri (0,28 + 0,25 m): pelindung tangan senapan panjang di luar jangkauan → bahu kiri maju (maks.
        // 4 cm), lalu (senapan berpopor, bw) telapak kiri mundur di pelindung tangan sampai SLIDE_MIN di depan gagang dan sisanya
        // senjata ditarik ≤ PULL_MAX; tanpa popor (bw = 0): senjata ditarik ke belakang sepanjang larasnya seperlunya
        _qh.copy(b.gun.quaternion).multiply(D.pis ? HQ.pisL : HQ.longL);
        wristFor(_ra.copy(D.l).applyQuaternion(b.gun.quaternion).add(b.gun.position), _qh, false, _rb);
        const ex = _rb.distanceTo(b.armL.position) - 0.515;
        m.slide = 0;
        if (ex > 0) {
          b.armL.position.z = Math.min(ex, 0.04) * ikW;
          _rb.sub(b.armL.position); // v = pergelangan − bahu; geser d sepanjang −laras g: |v − d·g| = 0,515
          _pv.set(0, 0, 1).applyQuaternion(b.gun.quaternion);
          const gv = _pv.dot(_rb), disc = gv * gv - _rb.lengthSq() + 0.515 * 0.515;
          const d = disc > 0 ? gv - Math.sqrt(disc) : gv;
          if (d > 0 && bw > 0) {
            const s0 = Math.min(d, Math.max(0, D.l.z - SLIDE_MIN));
            m.slide = s0 * bw;
            b.gun.position.addScaledVector(_pv, -lerp(d, Math.min(d - s0, PULL_MAX), bw) * ikW);
          } else if (d > 0) b.gun.position.addScaledVector(_pv, -d * ikW);
        }
        _qh.copy(b.gun.quaternion).multiply(D.pis ? HQ.pisR : bw <= 0 ? HQ.longR : bw >= 0.999 ? HQ.stockR : _qs.copy(HQ.longR).slerp(HQ.stockR, bw));
        wristFor(_ra.copy(D.r).applyQuaternion(b.gun.quaternion).add(b.gun.position), _qh, true, _t);
        if (bw > 0) { // popor panjang: bahu kanan maju seperlunya (≤ RSH_MAX) supaya siku kanan tetap menekuk, lengan atas di bawah popor
          const er = _t.distanceTo(b.armR.position) - RREACH;
          if (er > 0) b.armR.position.z += Math.min(er, RSH_MAX) * bw * ikW;
        }
      }
      else _t.set(G[0][0], G[0][1], G[0][2]).applyQuaternion(b.gun.quaternion).add(b.gun.position);
      if (thw > 0.01) { // ayunan granat (ruang dada): ditarik di belakang bahu → lepas di depan-atas → turun ke kiri
        if (m.thr > 0) {
          const a = clamp(thp / 0.3, 0, 1), c = clamp((thp - 0.3) / 0.35, 0, 1), e1 = a * a * (3 - 2 * a), e2 = c * c * (3 - 2 * c);
          _ht.set(lerp(lerp(-0.28, -0.12, e1), 0.06, e2), lerp(lerp(0.33, 0.44, e1), -0.02, e2), lerp(lerp(-0.12, 0.45, e1), 0.33, e2));
        } else _ht.set(-0.28, 0.33 + Math.sin(this.t * 3) * 0.01, -0.12);
        _t.lerp(_ht, thw);
      }
      _pole.set(lerp(-0.55, POLE_BW[0], bw), lerp(-1, POLE_BW[1], bw), lerp(-0.25, POLE_BW[2], bw)).applyQuaternion(_qc);
      solveArm(b.armR, b.foreR, _t, _pole, ikW, 0.28, D ? 0.25 : 0.3);
      if (D) aimHand(b.armR, b.foreR, b.handR, _qh, ikW * (1 - thw));
      if (D) _t.set(D.l.x, D.l.y, D.l.z - m.slide).applyQuaternion(b.gun.quaternion).add(b.gun.position);
      else _t.set(G[1][0], G[1][1], G[1][2]).applyQuaternion(b.gun.quaternion).add(b.gun.position);
      if (m.rl > 0.01) { // jalur magasin: kunci RL3_T, antar kunci smoothstep
        const u = m.rlu, pis = s.gunKind === 'pistol' || s.gunKind === 'revolver';
        let j = 0;
        while (j < RL3_T.length - 1 && u > RL3_T[j + 1]) j++;
        if (j >= RL3_T.length - 1) { if (D) rl3Palm(7, D, b.gun, _ra, m.slide); else rl3Point(7, G, pis, b.gun, _ra); }
        else {
          const v = clamp((u - RL3_T[j]) / (RL3_T[j + 1] - RL3_T[j]), 0, 1), e = v * v * (3 - 2 * v);
          if (D) { rl3Palm(j, D, b.gun, _ra, m.slide); rl3Palm(j + 1, D, b.gun, _rb, m.slide); } else { rl3Point(j, G, pis, b.gun, _ra); rl3Point(j + 1, G, pis, b.gun, _rb); }
          _ra.lerp(_rb, e);
        }
        _t.lerp(_ra, m.rl);
      }
      if (D) { _qh.copy(b.gun.quaternion).multiply(D.pis ? HQ.pisL : HQ.longL); wristFor(_ra.copy(_t), _qh, false, _t); }
      _pole.set(lerp(0.45, POLE_BW[3], bw), lerp(-1, POLE_BW[4], bw), lerp(0.05, POLE_BW[5], bw)).applyQuaternion(_qc);
      solveArm(b.armL, b.foreL, _t, _pole, ikW, 0.28, D ? 0.25 : 0.3);
      if (D) aimHand(b.armL, b.foreL, b.handL, _qh, ikW);
    }
    if (hw === 0) { b.handL.quaternion.identity(); b.handR.quaternion.identity(); }
    this.grip = hw; // bobot genggam (tulang gripL/R kostum, lihat writeGrip)
    // ----- mengobati (IK, ruang dada): bawaan/perban = lengan kiri melintang di depan perut, tangan kanan memutarinya;
    //       P3K = kotak di depan perut lalu suntik ke lengan kiri; minum = tangan kanan ke mulut, tangan kiri lepas
    if (m.heal > 0.01 && m.dead < 0.99) {
      const w = m.heal * (1 - m.dead), t = m.ht, kind = s.healKind;
      _qc.copy(b.hips.quaternion).multiply(b.spine.quaternion).multiply(b.chest.quaternion).invert();
      if (kind === 'drink') {
        const up = clamp((t - 1.0) / 0.45, 0, 1) * (1 - clamp((t - 3.3) / 0.4, 0, 1)), e = up * up * (3 - 2 * up);
        _ht.set(lerp(-0.12, -0.03, e), lerp(0.05, 0.36, e) + Math.sin(t * 13) * 0.006 * e, lerp(0.3, 0.13, e));
        _pole.set(-0.6, -1, -0.1).applyQuaternion(_qc);
        solveArm(b.armR, b.foreR, _ht, _pole, w);
        _hu.set(0.05, -0.02 + 0.06 * (1 - e), 0.28 - 0.1 * e); // tangan kiri: membuka kaleng lalu turun
        _pole.set(0.6, -1, 0).applyQuaternion(_qc);
        solveArm(b.armL, b.foreL, _hu, _pole, w * (1 - 0.6 * e));
      } else {
        const kit = kind === 'kit', inj = kit ? clamp((t - 3.4) / 0.3, 0, 1) * (1 - clamp((t - 5.1) / 0.3, 0, 1)) : 0;
        _hu.set(-0.04, 0.0 + Math.sin(t * 2.2) * 0.008, 0.3); // tangan kiri (lengan melintang)
        _pole.set(0.6, -1, -0.2).applyQuaternion(_qc);
        solveArm(b.armL, b.foreL, _hu, _pole, w);
        if (kit && inj <= 0) _ht.set(-0.02 + Math.sin(t * 5) * 0.015, 0.06 + Math.sin(t * 7) * 0.012, 0.33); // membuka kotak, mengambil suntikan
        else if (kit) _ht.set(0.07, 0.07 - 0.03 * inj + Math.sin(t * 3) * 0.004, 0.27); // menyuntik lengan kiri
        else { const ph = t * PI * 2 * 1.4; _ht.set(0.08 + 0.02 * Math.sin(ph), 0.02 + 0.07 * Math.cos(ph), 0.3 + 0.07 * Math.sin(ph)); } // membalut
        _pole.set(-0.6, -1, -0.2).applyQuaternion(_qc);
        solveArm(b.armR, b.foreR, _ht, _pole, w);
      }
    }
    // ----- duduk di kendaraan: paha mendatar, lutut menekuk; sopir = tangan di setir/stang (motor: badan condong ke depan),
    //       penumpang = tangan di pangkuan. Bersenjata (s.armed): tangan tetap di senjata (IK di atas), badan memutar ke arah
    //       bidikan (s.twist rad, + = kiri) & condong keluar saat membidik; sopir (s.oneHand) menembak satu tangan, kiri di setir.
    m.sit += ((s.sit ? 1 : 0) - m.sit) * k(s.sit ? 14 : 30);
    m.bike += ((s.sit === 'bike' ? 1 : 0) - m.bike) * k(14);
    m.steer += ((s.steer || 0) - m.steer) * k(10);
    m.twist = (m.twist || 0) + ((s.sit && s.armed ? s.twist || 0 : 0) - (m.twist || 0)) * k(10);
    m.pass = (m.pass || 0) + ((s.pass ? 1 : 0) - (m.pass || 0)) * k(10);
    m.one = (m.one || 0) + ((s.oneHand ? 1 : 0) - (m.one || 0)) * k(10);
    if (m.sit > 0.002) {
      const w = m.sit * (1 - m.dead), bk = m.bike, st = m.steer * (1 - m.pass), aw = arm * (1 - m.dead) * (1 - m.swap * 0.8);
      const hx = lerp(-0.12 - (s.recline || 0), 0.2, bk), sx = lerp(0.02, 0.1, bk), chestW = hx + sx; // recline: jok rebah (supercar)
      b.hips.position.y = lerp(b.hips.position.y, 0.98, w);
      b.hips.rotation.set(lerp(b.hips.rotation.x, hx, w), lerp(b.hips.rotation.y, 0, w), lerp(b.hips.rotation.z, 0, w));
      b.spine.rotation.set(lerp(b.spine.rotation.x, sx, w), lerp(b.spine.rotation.y, 0, w), 0);
      b.chest.rotation.x = lerp(b.chest.rotation.x, 0, w * (1 - aw)); // bersenjata: dada tetap ikut menunduk/mendongak
      const hv = b.head.rotation.x;
      b.head.rotation.x = lerp(lerp(hv, -chestW, w), hv - chestW * w, aw);
      const thx = -1.5 - hx, shx = lerp(1.0, 1.25, bk);
      for (let li = 0; li < 2; li++) {
        const LG = legs[li], th = LG[0], sh = LG[1], ft = LG[2], side = LG[4];
        th.rotation.set(lerp(th.rotation.x, thx, w), 0, lerp(th.rotation.z, lerp(0.07, 0.14, bk) * side, w));
        sh.rotation.x = lerp(sh.rotation.x, shx, w);
        ft.rotation.x = lerp(ft.rotation.x, -(hx + thx + shx) - lerp(0.25, 0, bk), w);
      }
      for (let ai = 0; ai < 2; ai++) {
        const AR = arms[ai], ua = AR[0], fa = AR[1], side = AR[2];
        // bersenjata: tangan tetap di senjata, kecuali tangan kiri sopir di setir (saat isi ulang ikut animasi magasin)
        const keep = aw * (side > 0 ? 1 - m.one * (1 - m.rl) : 1), wa = w * (1 - keep);
        if (wa < 0.002) continue;
        const ax = lerp(lerp(-0.95, -1.12, bk) - chestW + st * side * lerp(0.22, 0.12, bk), lerp(-0.42, -0.55, bk) - chestW, m.pass);
        const az = lerp(lerp(-0.05, 0.24, bk), lerp(0.06, 0.2, bk), m.pass) * side;
        ua.rotation.set(lerp(ua.rotation.x, ax, wa), lerp(ua.rotation.y, 0, wa), lerp(ua.rotation.z, az, wa));
        fa.rotation.x = lerp(fa.rotation.x, lerp(lerp(-0.62, -0.3, bk), lerp(-1.05, -1.25, bk), m.pass), wa);
      }
      if (Math.abs(m.twist) > 1e-3) { // putar badan (tulang belakang; pinggul & kaki tetap supaya tidak menembus pintu) & condong keluar
        const ax3 = (this._ax ||= { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion() }), q = ax3.q;
        const spT = m.twist * w, lean = 0.24 * m.aim * aw * clamp((Math.abs(spT) - 0.45) / 0.8, 0, 1);
        b.spine.quaternion.premultiply(q.setFromAxisAngle(ax3.X, lean)).premultiply(q.setFromAxisAngle(ax3.Y, spT));
        if (m.one > 0.01) b.armL.quaternion.premultiply(q.setFromAxisAngle(ax3.Y, -spT * m.one * (1 - m.rl))); // tangan kiri sopir tetap ke setir
      }
    }
    if ((s.freefall || s.chute || s.landT >= 0 || (this.A && this.A.on)) && poseAir(this, s, dt, false) && th !== 0) {
      b.neck.quaternion.multiply(_qn.setFromAxisAngle(_Y, 0.5 * th)); // campuran pose udara menulis leher mutlak: putaran serong tetap ikut
    }
    if (this.post) this.post(s, dt); // kait pasca-pose (bots.js: pose tambahan mode) sebelum matriks dunia → satu updateWorld
    this.updateWorld();
  }
  // Matriks dunia semua tulang (induk → anak) tanpa penelusuran umum three.js. Anak non-tulang (mesh perlengkapan pada
  // karakter tunggal) ikut diperbarui scene.updateMatrixWorld() berikutnya (updateMatrix menandai matrixWorldNeedsUpdate).
  updateWorld() {
    const L = this.chain, r = L[0];
    r.updateMatrix();
    if (r.parent) r.matrixWorld.multiplyMatrices(r.parent.matrixWorld, r.matrix); else r.matrixWorld.copy(r.matrix);
    for (let i = 1; i < L.length; i++) { const o = L[i]; o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
  }
}

// ---------- Model karakter dari Blender (tools/blender/characters.py), opsional ----------
// Satu mesh per tulang (bagian kaku) → tetap bisa digambar sebagai kerumunan instans. Panggil setCharacterParts(await
// loadCharacterParts()) SEBELUM buildCharacter/createCrowd; kalau gagal dimuat, bagian prosedural di atas yang dipakai.
const PART_BONE = { hair: 'head', hair_long: 'head', cap: 'head', helmet: 'head', vest: 'chest', pack: 'chest', stripe: 'chest' };
const PART_GEAR = { hair: 'hair', hair_long: 'hair2', cap: 'cap', helmet: 'helmet', vest: 'vest', pack: 'pack', stripe: 'stripe' };
function partGeo(g0) { // posisi + normal + warna RGB (putih kalau tidak ada), tanpa indeks
  let g = g0.index ? g0.toNonIndexed() : g0.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, c = g.attributes.color, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { rgb[i * 3] = c ? c.getX(i) : 1; rgb[i * 3 + 1] = c ? c.getY(i) : 1; rgb[i * 3 + 2] = c ? c.getZ(i) : 1; }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return g;
}
async function loadPartsV2(base) {
  const [gltf, meta] = await Promise.all([new GLTFLoader().loadAsync(base + 'person.glb'), fetch(base + 'person.json').then((r) => r.json())]);
  gltf.scene.updateMatrixWorld(true);
  const lam = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const defs = [];
  for (const P of meta.parts || []) {
    const o = gltf.scene.getObjectByName(P.name);
    if (!o) continue;
    const geos = [];
    o.traverse((m) => { if (m.isMesh) { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); geos.push(partGeo(g)); } });
    if (!geos.length) continue;
    const g = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    g.translate(-P.pivot[0], -P.pivot[1], -P.pivot[2]); // posisi diam di dunia → relatif ke sendi
    const slot = P.slot && P.slot !== 'fixed' ? P.slot : null;
    defs.push({ bones: [PART_BONE[P.name] || P.name], geo: g, color: slot, gear: PART_GEAR[P.name], vc: true, fixed: !slot, mat: lam() });
  }
  if (defs.length < 17) throw new Error('bagian karakter tidak lengkap (' + defs.length + ')');
  defs.push({ bones: ['gun'], geo: rifleGeo(), gear: 'gun', vc: true, fixed: true, mat: lam() });
  return defs;
}
// Muat model karakter: v3 (tubuh ber-kulit, lihat bagian "Karakter v3" di bawah); kalau gagal → v2 (bagian kaku per tulang).
export async function loadCharacterParts(base = 'game/assets/characters/') {
  try { return { v3: await loadV3(base) }; } catch (e) { console.warn('Karakter v3 tidak dimuat (' + e.message + '), pakai model lama'); }
  return loadPartsV2(base);
}
// Dipanggil SEBELUM buildCharacter/createCrowd; setelah ada karakter yang dibangun, panggilan ini diabaikan.
export function setCharacterParts(x) {
  if (BUILT || !x) return;
  if (x.v3) V3 = x.v3;
  else if (x.length) DEFS = x;
}
// Perlengkapan tambahan dari luar (mis. model tiap senjata dari game/weapons.js): [{ gear, bone, geo }], didaftarkan
// sebelum buildCharacter/createCrowd.
const EXTRA = [];
export function addGearParts(list) {
  for (const p of list) {
    EXTRA.push({ bones: [p.bone], geo: p.geo, crowdGeo: p.crowdGeo || null, gear: p.gear, vc: true, fixed: true, mat: new THREE.MeshLambertMaterial({ vertexColors: true }) }); // crowdGeo: model jauh kerumunan (senjata M4 LOD2)
    if (p.bone === 'gun' && /^gun_/.test(p.gear || '')) buttOf(p.gear.slice(4), p.geo);
  }
}
// ujung popor model dunia (ruang tulang senjata, +Z depan): z = belakang kotak batas, y = rata-rata y verteks 4 cm terbelakang,
// hx/hy = setengah lebar/tinggi bantalan (verteks 2 cm terbelakang); bobot popor w: senjata yang ujung belakangnya ≤ 12 cm di
// belakang gagang (pistol, revolver, smg) = 0 → pose lama
function buttOf(kind, geo) {
  const pa = geo && geo.attributes.position;
  if (!pa || !pa.count) return;
  let z0 = Infinity, sy = 0, n = 0, hx = 0, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pa.count; i++) z0 = Math.min(z0, pa.getZ(i));
  for (let i = 0; i < pa.count; i++) {
    const z = pa.getZ(i), y = pa.getY(i);
    if (z < z0 + 0.04) { sy += y; n++; }
    if (z < z0 + 0.02) { hx = Math.max(hx, Math.abs(pa.getX(i))); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const y = sy / n;
  BUTT[kind] = { y, z: z0, hx, hy: Math.max(y1 - y, y - y0), w: sstep(0.12, 0.25, -z0) };
}
function defs() {
  DEFS ||= partDefs();
  if (!DEFS.extra) { DEFS.push(...EXTRA); DEFS.extra = true; }
  return DEFS;
}

// ---------- Satu karakter ----------
export const OUTFIT_PETUGAS = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52' };
let DEFS = null;
export function buildCharacter(outfit = OUTFIT_PETUGAS, gear = { cap: true, stripe: true, hair: true }, look = null) {
  if (V3) return buildCharacter3(outfit, gear, look || {});
  BUILT = true;
  defs();
  const rig = new Rig(), parts = {};
  for (const d of DEFS) {
    const mat = d.mat.clone();
    if (d.color) mat.color.set(outfit[d.color] || '#ffffff');
    for (const bn of d.bones) {
      const o = new THREE.Mesh(d.geo, mat);
      o.castShadow = false;
      o.receiveShadow = true;
      o.layers.enable(3); // bayangan dinamis
      o.visible = !d.gear || !!gear[d.gear];
      rig.b[bn].add(o);
      (parts[d.gear || 'body'] ||= []).push(o);
    }
  }
  return {
    rig, root: rig.root, parts,
    setGear(name, on) { for (const o of parts[name] || []) o.visible = !!on; },
  };
}

// ---------- Kerumunan (bot) ----------
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), NOGEAR = {};
export function createCrowd(scene, n) {
  if (V3) return createCrowd3(scene, n);
  BUILT = true;
  defs();
  const meshes = DEFS.map((d) => {
    const im = new THREE.InstancedMesh(d.crowdGeo || d.geo, d.mat, n * d.bones.length); // senjata: model jauh (crowdGeo) bila ada
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.layers.enable(3); // bayangan dinamis (map/realism.js DYN_LAYER)
    const white = new THREE.Color('#ffffff');
    for (let i = 0; i < im.count; i++) { im.setMatrixAt(i, ZERO); if (d.color) im.setColorAt(i, white); }
    scene.add(im);
    return im;
  });
  const col = new THREE.Color();
  return {
    meshes,
    setOutfit(i, outfit) {
      DEFS.forEach((d, j) => {
        if (!d.color) return;
        col.set(outfit[d.color] || '#ffffff');
        for (let k = 0; k < d.bones.length; k++) meshes[j].setColorAt(i * d.bones.length + k, col);
        meshes[j].instanceColor.needsUpdate = true;
      });
    },
    // tulis matriks tulang rig ke instans; gear = { gun, helmet, vest, pack, hair, cap }
    write(i, rig, visible, gear) {
      DEFS.forEach((d, j) => {
        const on = visible && (!d.gear || gear[d.gear]);
        for (let k = 0; k < d.bones.length; k++) meshes[j].setMatrixAt(i * d.bones.length + k, on ? rig.b[d.bones[k]].matrixWorld : ZERO);
      });
    },
    flush() { for (const im of meshes) im.instanceMatrix.needsUpdate = true; },
    // antarmuka bersama dengan kerumunan v3 (lihat createCrowd3)
    begin() {},
    inView() { return true; },
    hide(i) { this.write(i, null, false, NOGEAR); },
    put(i, rig, x, y, z, d, posed, inF, gun, helmet, vest, pack, longHair) {
      const g = {}; if (gun) g['gun_' + gun] = true; g.helmet = helmet > 0; g.vest = vest > 0; g.pack = pack; g.hair = !helmet && !longHair; g.hair2 = !helmet && !!longHair;
      this.write(i, rig, true, g);
    },
  };
}

// =====================================================================================================================
// Karakter v3: tubuh ber-kulit (skinned) hasil tools/blender/characters3.py (data MakeHuman CC0 → kerangka di atas).
//  - Satu mesh per varian tubuh × LOD, digambar ber-instans. Matriks tulang SEMUA karakter ada di satu tekstur float
//    (baris = karakter; 17 tulang × 4 texel + 8 texel palet warna) dan dibaca chunk skinning three.js yang ditambal
//    (atribut instans aRow = baris). Karena tetap THREE.SkinnedMesh, pass bayangan dinamis (map/realism.js) ikut benar.
//  - Pakaian diwarnai per karakter: albedo atlas netral × warna slot (kulit, tangan, atasan, lengan, manset, celana, dalaman).
//  - Perlengkapan kaku (rambut, helm, rompi, ransel, senjata) = InstancedMesh yang dipadatkan (count = yang tampil).
//  - Hemat: LOD0 hanya K terdekat, yang di luar layar tidak digambar, pembuat bayangan = LOD2 dalam radius 36 m.
// =====================================================================================================================
const NB3 = 17, PAL0 = NB3 * 4, TW3 = PAL0 + 8;
// jarak efektif (m, sudah dikali zoom): LOD0 = K0 terdekat < r0, LOD1 = K1 berikutnya < r1, LOD2 < r2, sisanya LOD3 (kalau ada);
// bagian kaku punya batas sendiri
const LOD3 = { r0: 11, k0: 6, r1: 42, k1: 22, r2: 150, hair0: 25, hair1: 75, helmet: 110, vest: 90, pack: 75, gun: 130, gun1: 22, gunH: 3, shadow: 36 }; // gun1/gunH: senjata LOD2 di atas 22 m (kembali di bawah 19 m)
const BODY_ATTR = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'aSlot'], SHADOW_ATTR = ['position', 'skinIndex', 'skinWeight'];
let V3 = null, BUILT = false;
const _c3 = new THREE.Color(), _m3 = new THREE.Matrix4(), _sph3 = new THREE.Sphere(), _fr3 = new THREE.Frustum(), _one3 = new THREE.Vector3(1, 1, 1);

// chunk skinning bawaan: baris tekstur tulang = atribut aRow (0 untuk SkinnedMesh biasa yang tidak punya atribut itu)
function patchSkinningChunk() {
  const C = THREE.ShaderChunk;
  if (C.skinning_pars_vertex.includes('aRow')) return;
  const s = C.skinning_pars_vertex
    .replace('uniform highp sampler2D boneTexture;', 'uniform highp sampler2D boneTexture;\n\tattribute float aRow;')
    .replace('int y = j / size;', 'int y = j / size + int( aRow );');
  if (!s.includes('attribute float aRow') || !s.includes('int( aRow )')) throw new Error('chunk skinning three.js tidak dikenali');
  C.skinning_pars_vertex = s;
}

// penyimpan matriks tulang + palet: berperan sebagai "skeleton" bagi SkinnedMesh (renderer hanya butuh boneTexture & update)
// (tulang tiruan: three.js menghitung bola pembatas SkinnedMesh lewat skeleton.bones — cukup pose diam, sekali saja;
// 38 = SPR_MAX, karena verteks kostum boleh menunjuk tulang pegas 19–37)
const DUMMY_BONES3 = Array.from({ length: 38 }, () => new THREE.Object3D()), DUMMY_INV3 = DUMMY_BONES3.map(() => new THREE.Matrix4());
const FAR_SPHERE3 = new THREE.Sphere(new THREE.Vector3(), 1e7);
class SkinStore extends THREE.Skeleton {
  constructor(rows) {
    super(DUMMY_BONES3, DUMMY_INV3);
    this.rows = rows;
    this.data = new Float32Array(TW3 * rows * 4);
    this.boneTexture = new THREE.DataTexture(this.data, TW3, rows, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
    this.onUpdate = null;
  }
  update() { if (this.onUpdate) this.onUpdate(); }
  computeBoneTexture() { return this; }
}
// matriks kulit = dunia tulang × translasi(−poros diam); pose diam kerangka hanya translasi
function writeRow3(data, row, rig) {
  const L = rig._bl || (rig._bl = V3.bones.map((n) => rig.b[n])), P = V3.pivots;
  let o = row * TW3 * 4;
  for (let k = 0; k < NB3; k++, o += 16) {
    const e = L[k].matrixWorld.elements, px = P[k * 3], py = P[k * 3 + 1], pz = P[k * 3 + 2];
    data[o] = e[0]; data[o + 1] = e[1]; data[o + 2] = e[2]; data[o + 3] = 0;
    data[o + 4] = e[4]; data[o + 5] = e[5]; data[o + 6] = e[6]; data[o + 7] = 0;
    data[o + 8] = e[8]; data[o + 9] = e[9]; data[o + 10] = e[10]; data[o + 11] = 0;
    data[o + 12] = e[12] - (e[0] * px + e[4] * py + e[8] * pz);
    data[o + 13] = e[13] - (e[1] * px + e[5] * py + e[9] * pz);
    data[o + 14] = e[14] - (e[2] * px + e[6] * py + e[10] * pz);
    data[o + 15] = 1;
  }
}
function shiftRow3(data, row, dx, dy, dz) {
  let o = row * TW3 * 4 + 12;
  for (let k = 0; k < NB3; k++, o += 16) { data[o] += dx; data[o + 1] += dy; data[o + 2] += dz; }
}
// palet: warna slot (linear) ÷ faktor netral atlas. outfit: { skin, glove?, shirt, sleeve?, cuff?, pants, inner? }
function writePalette3(data, row, o) {
  const base = (row * TW3 + PAL0) * 4, k = 1 / V3.neutral;
  const put = (slot, hex) => { _c3.set(hex || '#888888'); const q = base + slot * 4; data[q] = _c3.r * k; data[q + 1] = _c3.g * k; data[q + 2] = _c3.b * k; data[q + 3] = 1; };
  put(0, o.skin); put(1, o.glove || o.skin); put(2, o.shirt); put(3, o.sleeve || o.shirt); put(4, o.cuff || o.sleeve || o.shirt); put(5, o.pants); put(6, o.inner || '#cfcabd');
  const q = base + 28; data[q] = data[q + 1] = data[q + 2] = k; data[q + 3] = o.fx || 0; // alfa slot "tetap" = nomor pola skin (game/skinfx.js), 0 = polos
}
function instGeo3(src, n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(src.index);
  for (const k of attrs) if (src.getAttribute(k)) g.setAttribute(k, src.getAttribute(k));
  const rows = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  rows.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aRow', rows);
  g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return g;
}
function bodyMaterial3(map, normalMap, orm) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, aoMap: orm, roughness: 1, metalness: 0, envMapIntensity: 0.4, aoMapIntensity: 0.9 });
  m.normalScale.set(1, -1); // uv gaya glTF (tekstur tanpa flipY) + tangen dari turunan layar
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSfT = SF_U.uSfT; // waktu animasi skin (game/skinfx.js tickSkins)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSlot;\nvarying vec3 vTint;\nflat varying vec3 vFx;\nvarying vec3 vRestP;\nvarying vec3 vRestN;')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\tvTint = texelFetch( boneTexture, ivec2( ' + PAL0 + ' + int( aSlot ), int( aRow ) ), 0 ).rgb;\n'
        // skin berpola (game/skinfx.js): nomor pola & faktor palet dari slot "tetap", posisi/normal pose diam untuk motif
        + '\t{ vec4 fxT = texelFetch( boneTexture, ivec2( ' + (PAL0 + 7) + ', int( aRow ) ), 0 ); vFx = vec3( fxT.a, aSlot, fxT.r ); vRestP = position; vRestN = normal; }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nflat varying vec3 vFx;\nvarying vec3 vRestP;\nvarying vec3 vRestN;\n' + CHAR_SKIN_GLSL)
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tvec3 sfTint = vTint, sfEmis = vec3( 0.0 ); float sfMetal = 0.0, sfRough = -1.0;\n'
        + '\tif ( vFx.x > 0.5 ) sfChar( int( vFx.x + 0.5 ), int( vFx.y + 0.5 ), vRestP, normalize( vRestN ), vFx.z, abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), sfTint, sfMetal, sfRough, sfEmis );\n\tdiffuseColor.rgb *= sfTint;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\tif ( sfRough >= 0.0 ) roughnessFactor = sfRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = max( metalnessFactor, sfMetal );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += sfEmis;')
      // kulit (kanal B peta ORM): cahaya sekitar sedikit lebih hangat → sisi teduh wajah tidak kelabu (hamburan bawah kulit murah)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifdef USE_ROUGHNESSMAP\n\treflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), vec3( 1.2, 1.04, 0.97 ), texelRoughness.b );\n#endif');
  };
  m.customProgramCacheKey = () => 'char3fx';
  return m;
}
// Material kostum (tools/blender/costumes.py): atlas kostum sendiri — albedo sudah berwarna (bukan netral berpola sfChar),
// ORM = AO / kekasaran / LOGAM (kanal B; pada tubuh v3 kanal itu topeng kulit). Kulit yang tersisa (wajah, leher, tangan)
// ada di mesh yang sama dan tetap diwarnai palet karakter lewat aSlot (0 = kulit, 1 = tangan/sarung tangan, 7 = tetap).
// Satu program untuk semua kostum ('cos3'); dua sisi, karena kain terbuka (jarik, dodot, sayap) terlihat dari dalam.
// Emisi (costume.json emis + <varian>_em.webp; rancangan 2026-12-23): peta em = R topeng, G koordinat alir 0..1, B nomor wilayah
// (0..3 = B × 3). Tiap wilayah: mode (0 denyut, 1 alir sepanjang G, 2 sapu saat cheer), warna c1→c2, kecepatan, kuat, tambahan saat
// cheer. Kejadian per karakter dibaca dari baris EV_ROW tekstur tulang (x = cheer, y = tembak, z = isi ulang, w = nilai mekar).
// Kostum tanpa emisi tetap memakai program 'cos3' yang lama; yang beremisi memakai 'cos3e'.
const EM_GLSL = `
uniform sampler2D uEmMap; uniform float uSfT; uniform vec3 uEmC1[4]; uniform vec3 uEmC2[4]; uniform vec4 uEmP[4];
flat varying vec4 vEv;
vec3 cosEmis( vec2 uv ) {
  vec4 em = texture2D( uEmMap, uv );
  if ( em.r < 0.02 ) return vec3( 0.0 );
  int k = int( clamp( em.b * 3.0 + 0.5, 0.0, 3.0 ) );
  vec4 P = uEmP[k]; float t = uSfT * P.y, w, g = em.g;
  if ( P.x < 0.5 ) w = 0.62 + 0.38 * sin( 6.2832 * ( t + g ) );
  else if ( P.x < 1.5 ) { float s = 0.5 + 0.5 * sin( 6.2832 * ( g * 2.0 - t ) ); w = 0.3 + 0.7 * s * s; }
  else { float d = fract( g - vEv.x * 1.6 ); w = vEv.x * ( 0.25 + 0.75 * smoothstep( 0.35, 0.0, d ) ); }
  w = w * P.z + vEv.x * P.w;
  return mix( uEmC1[k], uEmC2[k], clamp( P.x > 0.5 && P.x < 1.5 ? g : w / max( P.z + P.w, 1e-3 ), 0.0, 1.0 ) ) * ( em.r * min( w, 3.0 ) );
}
`;
const EM_MODE = { pulse: 0, flow: 1, sweep: 2 };
function costumeMaterial(map, normalMap, orm, emMap = null, emis = null) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, aoMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMapIntensity: 0.85, aoMapIntensity: 1, side: THREE.DoubleSide });
  m.normalScale.set(1, -1);
  const em = emMap && emis && emis.regions && emis.regions.length ? emis.regions.slice(0, 4) : null;
  const U = em && {
    uEmMap: { value: emMap },
    uEmC1: { value: [0, 1, 2, 3].map((i) => new THREE.Color((em[i] || em[0]).c1)) }, uEmC2: { value: [0, 1, 2, 3].map((i) => new THREE.Color((em[i] || em[0]).c2 || (em[i] || em[0]).c1)) },
    uEmP: { value: [0, 1, 2, 3].map((i) => { const r = em[i]; return r ? new THREE.Vector4(EM_MODE[r.mode] || 0, r.speed === undefined ? 0.5 : r.speed, r.gain === undefined ? 1 : r.gain, r.cheer || 0) : new THREE.Vector4(0, 0, 0, 0); }) },
  };
  m.onBeforeCompile = (sh) => {
    if (U) { sh.uniforms.uSfT = SF_U.uSfT; Object.assign(sh.uniforms, U); }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSlot;\nvarying vec3 vTint;\nvarying float vSkinK;' + (U ? '\nflat varying vec4 vEv;' : ''))
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\tvTint = texelFetch( boneTexture, ivec2( ' + PAL0 + ' + int( aSlot ), int( aRow ) ), 0 ).rgb;\n\tvSkinK = aSlot < 0.5 ? 1.0 : 0.0;'
        + (U ? '\n\tvEv = texelFetch( boneTexture, ivec2( 0, int( aRow ) + ' + EV_ROW + ' ), 0 );' : ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vSkinK;' + (U ? EM_GLSL : ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb *= vTint;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n\treflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), vec3( 1.2, 1.04, 0.97 ), vSkinK );');
    if (U) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += cosEmis( vMapUv );');
  };
  m.customProgramCacheKey = () => (U ? 'cos3e' : 'cos3');
  return m;
}
const SHADOW_MAT3 = new THREE.MeshBasicMaterial({ colorWrite: false });
const GEAR_MAT3 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.3 }); // helm, rompi, ransel

async function loadV3(base) {
  const meta = await fetch(base + 'people3.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  if (meta.version !== 3 || !meta.bones || meta.bones.length !== NB3 || meta.slots.length !== 8) throw new Error('manifest tidak cocok');
  patchSkinningChunk();
  const loader = new GLTFLoader(), tl = new THREE.TextureLoader(), texCache = {};
  const tex = (f, srgb) => texCache[f] || (texCache[f] = tl.loadAsync(base + f).then((t) => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));
  // satu material per tekstur rambut (dipakai bersama antar-varian), dimuat lebih dulu
  const hairMats = {}, hairFiles = [...new Set(meta.variants.flatMap((v) => (v.hair || []).map((h) => h.map)))];
  await Promise.all(hairFiles.map(async (f) => { hairMats[f] = new THREE.MeshStandardMaterial({ map: await tex(f, true), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.25 }); }));
  const variants = await Promise.all(meta.variants.map(async (mv) => {
    const [gltf, map, normalMap, orm] = await Promise.all([loader.loadAsync(base + mv.glb), tex(mv.albedo, true), tex(mv.normal), tex(mv.orm)]);
    const geo = (name) => {
      const o = gltf.scene.getObjectByName(name);
      if (!o || !o.geometry) throw new Error('mesh ' + name + ' tidak ada');
      const g = o.geometry;
      if (g.getAttribute('_slot')) { g.setAttribute('aSlot', g.getAttribute('_slot')); g.deleteAttribute('_slot'); }
      return g;
    };
    const hair = [];
    for (const h of mv.hair || []) {
      hair.push({ style: h.style, bone: h.bone, mat: hairMats[h.map], lods: h.lods.map((n) => geo(n).translate(-meta.pivots[h.bone][0], -meta.pivots[h.bone][1], -meta.pivots[h.bone][2])) });
    }
    const off = (g, bone) => g.translate(-meta.pivots[bone][0], -meta.pivots[bone][1], -meta.pivots[bone][2]); // pose diam → relatif poros tulangnya
    const gear = (mv.gear || []).map((g) => ({ name: g.name, bone: g.bone, tint: g.tint || null, geo: off(geo(g.mesh), g.bone) }));
    return { key: mv.key, female: mv.key[0] === 'f', lods: mv.lods.map(geo), tris: mv.tris, mat: bodyMaterial3(map, normalMap, orm), hair, gear };
  }));
  const pivots = new Float32Array(NB3 * 3);
  meta.bones.forEach((b, i) => pivots.set(meta.pivots[b], i * 3));
  return { bones: meta.bones, pivots, neutral: meta.neutral || 0.5, variants, hairMats: Object.values(hairMats) };
}
// pantulan langit (mode realistis): dipanggil game setelah lingkungan siap
let ENV3 = null;
const SOLO_MATS3 = []; // material salinan milik karakter tunggal (perlengkapan pemain)
export function setCharacterEnv(env) {
  if (!V3 || !env) return;
  ENV3 = env;
  for (const v of V3.variants) { v.mat.envMap = env; v.mat.needsUpdate = true; }
  for (const m of V3.hairMats) { m.envMap = env; m.needsUpdate = true; }
  for (const d of defs3()) if (d.mat.isMeshStandardMaterial) { d.mat.envMap = env; d.mat.needsUpdate = true; }
  for (const m of SOLO_MATS3) { m.envMap = env; m.needsUpdate = true; }
  for (const m of COS_MATS) { m.envMap = env; m.needsUpdate = true; }
}
export function characterVariants() { return V3 ? V3.variants.map((v) => ({ key: v.key, female: v.female, hair: v.hair.length })) : []; }
const variantIndex = (key) => { const i = V3.variants.findIndex((v) => v.key === key); return i < 0 ? 0 : i; };
// Lekuk bahu per tubuh (Kostum M3b §0): z permukaan terdepan (ruang dada) di titik lekuk siaga & bidik, diukur SEKALI per
// geometri pada pose siaga & bidik dengan senapan rujukan (ar) — hanya verteks di sekitar lekuk yang dikuliti di CPU. Selisihnya
// terhadap rata-rata empat tubuh v3 menggeser POCKET.z (jaket berkerah m1 ±3 cm lebih tebal dari f1; kostum lain lagi).
function pocketRaw(geo) {
  if (geo.userData.pocket) return geo.userData.pocket;
  const res = [-Infinity, -Infinity], pa = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, ix = geo.index;
  if (!GRIPS || !GRIPS.ar || !BUTT.ar || !si || !sw || !ix) return res; // tanpa data senjata: tidak di-cache, pergeseran 0
  const NB = V3.bones.length, pv = V3.pivots, ci = V3.bones.indexOf('chest') * 3, n = pa.count, sel = new Int32Array(n).fill(-1);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const x = pa.getX(i) - pv[ci], y = pa.getY(i) - pv[ci + 1], z = pa.getZ(i) - pv[ci + 2];
    if (x < -0.34 || x > 0.04 || y < -0.06 || y > 0.42 || z < -0.08) continue;
    if (si.getX(i) >= NB || si.getY(i) >= NB || si.getZ(i) >= NB || si.getW(i) >= NB) continue; // ruas pegas: lewati
    let bi = si.getX(i), bw = sw.getX(i); // tulang dominan: badan + lengan atas kanan, bukan lengan bawah/tangan/sisi kiri
    if (sw.getY(i) > bw) { bi = si.getY(i); bw = sw.getY(i); }
    if (sw.getZ(i) > bw) { bi = si.getZ(i); bw = sw.getZ(i); }
    if (sw.getW(i) > bw) bi = si.getW(i);
    if (/^(fore|hand)|L$/.test(V3.bones[bi])) continue;
    sel[i] = m++;
  }
  const W = new Float32Array(m * 3), r = new Rig(), T = new THREE.Matrix4(), inv = new THREE.Matrix4(), K = V3.bones.map(() => new THREE.Matrix4());
  for (let pass = 0; pass < 2; pass++) {
    const s = { speed: 0, armed: true, aim: pass === 1, pitch: 0, moveYaw: 0, gunKind: 'ar' };
    for (let k = 0; k < 14; k++) r.pose(s, 0.1);
    inv.copy(r.b.chest.matrixWorld).invert();
    for (let k = 0; k < NB; k++) K[k].multiplyMatrices(inv, r.b[V3.bones[k]].matrixWorld).multiply(T.makeTranslation(-pv[k * 3], -pv[k * 3 + 1], -pv[k * 3 + 2]));
    for (let i = 0; i < n; i++) {
      const j = sel[i];
      if (j < 0) continue;
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      let ox = 0, oy = 0, oz = 0;
      for (let c = 0; c < 4; c++) {
        const w = c === 0 ? sw.getX(i) : c === 1 ? sw.getY(i) : c === 2 ? sw.getZ(i) : sw.getW(i);
        if (!w) continue;
        const e = K[c === 0 ? si.getX(i) : c === 1 ? si.getY(i) : c === 2 ? si.getZ(i) : si.getW(i)].elements;
        ox += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); oy += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); oz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
      }
      W[j * 3] = ox; W[j * 3 + 1] = oy; W[j * 3 + 2] = oz;
    }
    const px = POCKET[pass * 3], py = POCKET[pass * 3 + 1];
    for (let t = 0; t < ix.count; t += 3) {
      const a = sel[ix.getX(t)], b = sel[ix.getX(t + 1)], c = sel[ix.getX(t + 2)];
      if (a < 0 || b < 0 || c < 0) continue;
      const ax = W[a * 3], ay = W[a * 3 + 1], bx = W[b * 3], by = W[b * 3 + 1], cx = W[c * 3], cy = W[c * 3 + 1];
      if ((px < ax && px < bx && px < cx) || (px > ax && px > bx && px > cx) || (py < ay && py < by && py < cy) || (py > ay && py > by && py > cy)) continue;
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (d === 0) continue;
      const l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, l2 = 1 - l0 - l1;
      if (l0 < 0 || l1 < 0 || l2 < 0) continue;
      res[pass] = Math.max(res[pass], l0 * W[a * 3 + 2] + l1 * W[b * 3 + 2] + l2 * W[c * 3 + 2]);
    }
  }
  geo.userData.pocket = res;
  return res;
}
// rompi (bagian kaku di tulang dada, geometri sudah di ruang dada): z terdepan di titik lekuk siaga & bidik
function vestRaw(geo) {
  if (geo.userData.pocket) return geo.userData.pocket;
  const pa = geo.attributes.position, ix = geo.index, n = ix ? ix.count : pa.count, res = [-Infinity, -Infinity];
  for (let pass = 0; pass < 2; pass++) {
    const px = POCKET[pass * 3], py = POCKET[pass * 3 + 1];
    for (let t = 0; t < n; t += 3) {
      const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
      const ax = pa.getX(a), ay = pa.getY(a), bx = pa.getX(b), by = pa.getY(b), cx = pa.getX(c), cy = pa.getY(c);
      if ((px < ax && px < bx && px < cx) || (px > ax && px > bx && px > cx) || (py < ay && py < by && py < cy) || (py > ay && py > by && py > cy)) continue;
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (d === 0) continue;
      const l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, l2 = 1 - l0 - l1;
      if (l0 < 0 || l1 < 0 || l2 < 0) continue;
      res[pass] = Math.max(res[pass], l0 * pa.getZ(a) + l1 * pa.getZ(b) + l2 * pa.getZ(c));
    }
  }
  return (geo.userData.pocket = res);
}
// → [siaga, bidik] pergeseran z lekuk (tubuh/kostum + rompi yang tampak) terhadap rata-rata tubuh v3; null bila data senjata belum
// ada / lekuk tak terukur
function pocketOf(geo, vest) {
  if (!GRIPS || !GRIPS.ar || !BUTT.ar || !geo) return null;
  if (!V3.pk0) {
    const a = V3.variants.map((v) => pocketRaw(v.lods[0])).filter((q) => q[0] > -1 && q[1] > -1);
    if (!a.length) return null;
    V3.pk0 = [a.reduce((t, q) => t + q[0], 0) / a.length, a.reduce((t, q) => t + q[1], 0) / a.length];
  }
  const q = pocketRaw(geo), r = vest ? vestRaw(vest) : null;
  if (!(q[0] > -1 && q[1] > -1)) return null;
  const z0 = r && r[0] > q[0] ? r[0] : q[0], z1 = r && r[1] > q[1] ? r[1] : q[1];
  return [clamp(z0 - V3.pk0[0], -0.08, 0.08), clamp(z1 - V3.pk0[1], -0.08, 0.08)];
}
const vestGeo = (vi, lv) => { const g = lv > 0 && V3.variants[vi].gear.find((x) => x.name === 'vest' + lv); return g ? g.geo : null; };
// bagian kaku v3: { name, bone, geo, mat, tint ('hair' | 'gear' | 'pack' | null), variant (−1 = semua), style, lod, maxD }
function defs3() {
  if (!V3.defs) {
    const L = [];
    V3.variants.forEach((v, vi) => v.hair.forEach((h, si) => h.lods.forEach((g, li) => L.push({ name: 'hair', bone: h.bone, geo: g, mat: h.mat, tint: 'hair', variant: vi, style: si, lod: li }))));
    V3.variants.forEach((v, vi) => v.gear.forEach((g) => L.push({ name: g.name, bone: g.bone, geo: g.geo, mat: GEAR_MAT3, tint: g.tint, variant: vi, style: 0, lod: 0 })));
    for (const e of EXTRA) {
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.55, envMapIntensity: 0.6 });
      L.push({ name: e.gear, bone: e.bones[0], geo: e.geo, mat, tint: null, variant: -1, style: 0, lod: 0 });
      if (/^gun_/.test(e.gear)) L.push({ name: e.gear, bone: e.bones[0], geo: e.crowdGeo || e.geo, mat, tint: null, variant: -1, style: 0, lod: 1 }); // senjata jauh (kerumunan), bahan sama
    }
    V3.defs = L;
  }
  return V3.defs;
}

// ---------- Kostum (tools/blender/costumes.py → game/assets/costumes/<id>/) ----------
// Kostum = mesh ber-kulit pengganti tubuh v3 (pakaian bermodel + kulit yang tersisa, 17 tulang yang sama) + atlasnya sendiri.
// Dimuat saat dibutuhkan saja (unduhan awal game tidak bertambah), di-cache per 'id|varian'. Batas waktu 8 dtk; gagal → null
// (satu console.warn per kostum) dan pemanggil tetap memakai tampilan lama (palet + pola).
// asset: { id, variant, meta (costume.json), lods: [geo0, geo1], mat }
const COSTUMES = new Map(), COS_META = new Map(), COS_MATS = [], COS_WARNED = new Set();
const COS_TIMEOUT = 8000;
export function loadCostume(id, variantKey, base = 'game/assets/costumes/') {
  if (!V3 || !id) return Promise.resolve(null);
  const key = id + '|' + variantKey;
  if (COSTUMES.has(key)) return COSTUMES.get(key);
  const dir = base + id + '/';
  const work = (async () => {
    if (!COS_META.has(id)) COS_META.set(id, fetch(dir + 'costume.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }));
    const meta = await COS_META.get(id), mv = meta.variants && meta.variants[variantKey];
    if (meta.version !== 1 || !mv) throw new Error('varian ' + variantKey + ' tidak ada');
    if (!meta.bones || meta.bones.length !== NB3 || meta.bones.some((b, i) => b !== V3.bones[i])) throw new Error('kerangka tidak cocok');
    const tl = new THREE.TextureLoader();
    const tex = (f, srgb) => tl.loadAsync(dir + f).then((t) => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
    const emis = meta.emis && mv.em ? meta.emis : null; // emisi: hanya bila manifest DAN peta varian ada
    const [gltf, map, normalMap, orm, emMap] = await Promise.all([new GLTFLoader().loadAsync(dir + mv.glb), tex(mv.albedo, true), tex(mv.normal), tex(mv.orm), emis ? tex(mv.em) : null]);
    const lods = mv.lods.map((name) => {
      const o = gltf.scene.getObjectByName(name);
      if (!o || !o.geometry) throw new Error('mesh ' + name + ' tidak ada');
      const g = o.geometry;
      if (g.getAttribute('_slot')) { g.setAttribute('aSlot', g.getAttribute('_slot')); g.deleteAttribute('_slot'); }
      return g;
    });
    const mat = costumeMaterial(map, normalMap, orm, emMap, emis);
    if (ENV3) mat.envMap = ENV3;
    COS_MATS.push(mat);
    return { id, variant: variantKey, meta, lods, mat, springs: mv.springs || null, grip: mv.grip || null, mech: meta.mech && meta.mech.length ? meta.mech : null, emis: !!emis };
  })();
  const p = Promise.race([work, new Promise((_, rej) => setTimeout(() => rej(new Error('batas waktu ' + COS_TIMEOUT / 1000 + ' dtk')), COS_TIMEOUT))]).catch((e) => {
    if (!COS_WARNED.has(id)) { COS_WARNED.add(id); console.warn('Kostum ' + id + ' tidak dimuat (' + e.message + '), pakai tampilan lama'); }
    COSTUMES.delete(key); COS_META.delete(id); // boleh dicoba lagi nanti (mis. jaringan pulih)
    return null;
  });
  COSTUMES.set(key, p);
  return p;
}
// mesh sementara (di luar adegan) untuk mengompilasi program shader kostum di latar sebelum dipasang (game/skins.js equipCostume)
export function costumeProbe(asset) {
  const g = instGeo3(asset.lods[0], 1, BODY_ATTR); g.instanceCount = 1;
  const m = new THREE.SkinnedMesh(g, asset.mat);
  m.skeleton = new SkinStore(CHAR_ROWS); m.frustumCulled = false; m.boundingSphere = FAR_SPHERE3; m.receiveShadow = true;
  return m;
}

// ---------- Pegas kostum (kain: jarik, dodot, ekor; bulu) ----------
// Tulang tambahan kostum bernomor mulai SPR_BASE = 19: chunk skinning membaca texel ke-(4 × indeks) dan lebar tekstur tulang
// TW3 = 76 texel = 19 matriks, jadi indeks 19+ otomatis jatuh ke baris berikutnya milik karakter itu (17–18 = texel palet,
// tidak dipakai sebagai tulang). Karakter tunggal karenanya memakai SkinStore SPR_ROWS baris; shader tidak berubah.
// Data (costume.json → variants.<varian>.springs): [{ parent, joint (indeks tulang ruas pertama), pts: [[x,y,z],…] pose diam,
//   stiff, damp, grav, slack (m), limit (derajat), out: [x,y,z] | null, follow: [[tulang,…] per ruas] | null }].
// Tiap ruas punya SASARAN: ujungnya bila kaku terhadap induk ("menggantung"), dan — untuk kain bawah — bila kaku terhadap tiap
// tulang `follow` (paha/betis kiri-kanan). Sasaran dipilih halus (softmax) menurut siapa yang paling jauh ke arah luar `out`:
// kain depan ikut kaki yang paling maju, kain belakang ikut kaki yang paling mundur, kain samping ikut kakinya sendiri —
// selubung kedua kaki, tanpa uji tumbukan. Di atas sasaran itu: Verlet (ruang dunia) + tarikan + redaman + gravitasi, simpangan
// dibatasi `slack` (kain tidak bisa tertinggal sampai ditembus lutut), tidak menembus lantai, panjang ruas tetap, batas sudut.
// Tanpa alokasi per langkah.
const SPR_BASE = 19, SPR_ROWS = 2, SPR_MAX = SPR_ROWS * 19, SPR_TAU = 1 / 0.035, SPR_SIDE = 1.2;
const EV_ROW = SPR_ROWS, CHAR_ROWS = SPR_ROWS + 1; // baris ke-3 karakter tunggal: texel 0 = kejadian (cheer, tembak, isi ulang, mekar)
const AIR_FOLLOW = 0.85; // di udara: seberapa besar kain berhenti mengikuti betis (pengikut 'shin…', lihat stepSprings)
function makeSprings(asset, rig) {
  const L = asset.springs;
  if (!L || !L.length || !V3) return null;
  const chains = [], piv = (name, k) => V3.pivots[V3.bones.indexOf(name) * 3 + k];
  for (const s of L) {
    const n = s.pts.length - 1;
    if (n < 1 || !rig.b[s.parent] || V3.bones.indexOf(s.parent) < 0 || s.joint < SPR_BASE || s.joint + n > SPR_MAX) continue;
    const pts = new Float32Array(s.pts.flat()), dir = new Float32Array(n * 3), len = new Float32Array(n), out = s.out || null;
    for (let i = 0; i < n; i++) {
      const dx = pts[i * 3 + 3] - pts[i * 3], dy = pts[i * 3 + 4] - pts[i * 3 + 1], dz = pts[i * 3 + 5] - pts[i * 3 + 2], l = Math.hypot(dx, dy, dz) || 1e-6;
      len[i] = l; dir[i * 3] = dx / l; dir[i * 3 + 1] = dy / l; dir[i * 3 + 2] = dz / l;
    }
    // pengikut per ruas: [tulang, titik ujung ruas relatif poros tulang itu (x, y, z), bias sisi]
    const fol = [];
    for (let i = 0; i < n; i++) {
      const F = [];
      for (const name of (s.follow && out && s.follow[i]) || []) {
        if (!rig.b[name] || V3.bones.indexOf(name) < 0) continue;
        const px = piv(name, 0), py = piv(name, 1), pz = piv(name, 2);
        F.push({ bone: rig.b[name], x: pts[i * 3 + 3] - px, y: pts[i * 3 + 4] - py, z: pts[i * 3 + 5] - pz, shin: name.startsWith('shin'),
          bias: SPR_SIDE * ((px - piv(s.parent, 0)) * out[0] + (py - piv(s.parent, 1)) * out[1] + (pz - piv(s.parent, 2)) * out[2]) });
      }
      fol.push(F);
    }
    const lim = (s.limit === undefined ? 70 : s.limit) * PI / 180;
    chains.push({ name: s.name, mech: null, bone: rig.b[s.parent], n, joint: s.joint, pts, dir, len, fol, out,
      loc: pts.map((v, k) => v - piv(s.parent, k % 3)), pos: new Float32Array((n + 1) * 3), prev: new Float32Array((n + 1) * 3),
      stiff: s.stiff === undefined ? 40 : s.stiff, damp: s.damp === undefined ? 6 : s.damp, grav: s.grav === undefined ? 0.6 : s.grav, slack: s.slack === undefined ? 0.05 : s.slack,
      cosL: Math.cos(lim), sinL: Math.sin(lim), live: false });
  }
  // penggerak mekanis (costume.json mech; rancangan 2026-12-23): [{ chain, seg (ruas pertama yang ikut, bawaan 0), axis [x,y,z] (pose
  // diam), max (rad), rate, terms: { base, run, air, aim, cheer, sit, prone, idle, dead, show (peragaan lobi) } }]. Arah diam ruas `seg` dan sesudahnya diputar
  // nilai × max; pegas tetap bekerja di atas pose itu. Beberapa entri per rantai bertumpuk (lipatan berlapis).
  let any = false;
  for (const d of asset.mech || []) {
    const c = chains.find((q) => q.name === d.chain), a = d.axis || [0, 1, 0], al = Math.hypot(a[0], a[1], a[2]) || 1, t = d.terms || {};
    if (!c || !(d.max > 0 || d.max < 0)) continue;
    (c.mech || (c.mech = [])).push({ seg: clamp(d.seg | 0, 0, c.n - 1), ax: a[0] / al, ay: a[1] / al, az: a[2] / al, max: d.max, rate: d.rate || 6, v: 0,
      w: Float32Array.from(MECH_KEYS.map((k) => t[k] || 0)) });
    any = true;
  }
  for (const c of chains) if (c.mech) c.mech.sort((a, b) => a.seg - b.seg);
  return chains.length ? { chains, root: rig.root, rig, mech: any, cheer: 0, show: 0, open: 0 } : null;
}
const MECH_KEYS = ['base', 'run', 'air', 'aim', 'cheer', 'sit', 'prone', 'idle', 'dead', 'show'], _ms = new Float32Array(MECH_KEYS.length), _mh = new Float32Array(9);
// _mh ← _mh × putar(sumbu satuan, sudut)
function mechTurn(x, y, z, th) {
  const c = Math.cos(th), s = Math.sin(th), t = 1 - c, h = _mh;
  const r0 = t * x * x + c, r1 = t * x * y + s * z, r2 = t * x * z - s * y, r3 = t * x * y - s * z, r4 = t * y * y + c, r5 = t * y * z + s * x, r6 = t * x * z + s * y, r7 = t * y * z - s * x, r8 = t * z * z + c;
  const a0 = h[0], a1 = h[1], a2 = h[2], a3 = h[3], a4 = h[4], a5 = h[5], a6 = h[6], a7 = h[7], a8 = h[8];
  h[0] = a0 * r0 + a3 * r1 + a6 * r2; h[1] = a1 * r0 + a4 * r1 + a7 * r2; h[2] = a2 * r0 + a5 * r1 + a8 * r2;
  h[3] = a0 * r3 + a3 * r4 + a6 * r5; h[4] = a1 * r3 + a4 * r4 + a7 * r5; h[5] = a2 * r3 + a5 * r4 + a8 * r5;
  h[6] = a0 * r6 + a3 * r7 + a6 * r8; h[7] = a1 * r6 + a4 * r7 + a7 * r8; h[8] = a2 * r6 + a5 * r7 + a8 * r8;
}
function stepSprings(S, data, dt) {
  // di udara (terjun/payung/mendarat, wa = bobot pose udara rigair.js): tanpa gravitasi (kain tidak melorot ke tanah di antara kaki
  // yang terbuka) dan ruas yang mengikuti betis berhenti ikut betis yang menekuk ke atas (kain tetap memeluk paha; pengikut paha
  // tetap penuh). slack tidak dilonggarkan: × 1,5 tidak mengubah gambar tetapi menaikkan tembus kaki (gerak.js: garuda 0 → 2 %)
  const A = S.rig.A, wa = A && A.on ? clamp(A.w, 0, 1) : 0, fk = 1 - AIR_FOLLOW * wa;
  const g0 = 9.8 * dt * dt * (1 - wa), floor = S.root.matrixWorld.elements[13] + 0.025;
  if (S.mech) { // keadaan penggerak mekanis (urutan MECH_KEYS)
    const m = S.rig.m, air = Math.max(wa, m.fall, m.chute);
    _ms[0] = 1; _ms[1] = clamp((m.speed - 2.6) / 3.6, 0, 1) * (1 - air); _ms[2] = air; _ms[3] = m.aim; _ms[4] = S.cheer; _ms[5] = m.sit; _ms[6] = m.prone;
    _ms[7] = (1 - clamp(m.speed / 1.3, 0, 1)) * (1 - air); _ms[8] = m.dead; _ms[9] = S.show;
    S.open = 0;
  }
  for (let ci = 0; ci < S.chains.length; ci++) {
    const c = S.chains[ci], e = c.bone.matrixWorld.elements, pos = c.pos, prev = c.prev, dir = c.dir, pts = c.pts, loc = c.loc;
    const rx = e[0] * loc[0] + e[4] * loc[1] + e[8] * loc[2] + e[12], ry = e[1] * loc[0] + e[5] * loc[1] + e[9] * loc[2] + e[13], rz = e[2] * loc[0] + e[6] * loc[1] + e[10] * loc[2] + e[14];
    const jx = rx - pos[0], jy = ry - pos[1], jz = rz - pos[2];
    const reset = !c.live || dt <= 0 || jx * jx + jy * jy + jz * jz > 9; // baru dipasang / berpindah jauh dalam satu langkah → langsung ke sasaran
    pos[0] = rx; pos[1] = ry; pos[2] = rz;
    const kp = 1 - Math.exp(-c.stiff * dt), kv = Math.exp(-c.damp * dt), g = c.grav * g0, slack = c.slack;
    let ox = 0, oy = 0, oz = 0;
    if (c.out) { const u = c.out; ox = e[0] * u[0] + e[4] * u[1] + e[8] * u[2]; oy = e[1] * u[0] + e[5] * u[1] + e[9] * u[2]; oz = e[2] * u[0] + e[6] * u[1] + e[10] * u[2]; }
    // mech: h = rotasi induk × putaran mech yang sudah berlaku sampai ruas ini (tanpa mech / nilai 0: h tidak dipakai, jalur lama)
    const M = c.mech; let mk = 0, mon = false;
    if (M) {
      for (let j = 0; j < M.length; j++) {
        const a = M[j], w = a.w; let t = 0;
        for (let k2 = 0; k2 < w.length; k2++) t += w[k2] * _ms[k2];
        t = clamp(t, 0, 1);
        a.v = reset ? t : a.v + (t - a.v) * (1 - Math.exp(-a.rate * dt));
        if (a.v > S.open) S.open = a.v;
        if (Math.abs(a.v * a.max) > 1e-4) mon = true;
      }
      if (mon) { _mh[0] = e[0]; _mh[1] = e[1]; _mh[2] = e[2]; _mh[3] = e[4]; _mh[4] = e[5]; _mh[5] = e[6]; _mh[6] = e[8]; _mh[7] = e[9]; _mh[8] = e[10]; }
    }
    for (let i = 1; i <= c.n; i++) {
      const q = i * 3, d = q - 3, L = c.len[i - 1], F = c.fol[i - 1];
      if (mon) while (mk < M.length && M[mk].seg === i - 1) { const a = M[mk++]; mechTurn(a.ax, a.ay, a.az, a.v * a.max); }
      const h = mon ? _mh : null;
      const ax = h ? h[0] * dir[d] + h[3] * dir[d + 1] + h[6] * dir[d + 2] : e[0] * dir[d] + e[4] * dir[d + 1] + e[8] * dir[d + 2], ay = h ? h[1] * dir[d] + h[4] * dir[d + 1] + h[7] * dir[d + 2] : e[1] * dir[d] + e[5] * dir[d + 1] + e[9] * dir[d + 2], az = h ? h[2] * dir[d] + h[5] * dir[d + 1] + h[8] * dir[d + 2] : e[2] * dir[d] + e[6] * dir[d + 1] + e[10] * dir[d + 2]; // arah diam ruas (dunia)
      const bx = pos[d], by = pos[d + 1], bz = pos[d + 2];
      // sasaran: menggantung (ruas pertama: kaku terhadap induk; berikutnya: lurus dari ujung ruas sebelumnya)
      let tx, ty, tz;
      if (i === 1 && !h) { tx = e[0] * loc[q] + e[4] * loc[q + 1] + e[8] * loc[q + 2] + e[12]; ty = e[1] * loc[q] + e[5] * loc[q + 1] + e[9] * loc[q + 2] + e[13]; tz = e[2] * loc[q] + e[6] * loc[q + 1] + e[10] * loc[q + 2] + e[14]; }
      else { tx = bx + ax * L; ty = by + ay * L; tz = bz + az * L; }
      if (F.length) { // … atau ikut kaki yang paling menonjol ke arah luar rantai ini
        const s0 = tx * ox + ty * oy + tz * oz;
        let w = 1, sx = tx, sy = ty, sz = tz;
        for (let k = 0; k < F.length; k++) {
          const f = F[k], m = f.bone.matrixWorld.elements;
          const fx = m[0] * f.x + m[4] * f.y + m[8] * f.z + m[12], fy = m[1] * f.x + m[5] * f.y + m[9] * f.z + m[13], fz = m[2] * f.x + m[6] * f.y + m[10] * f.z + m[14];
          const gain = fx * ox + fy * oy + fz * oz - s0, wk = Math.exp(clamp((gain + f.bias) * SPR_TAU, -30, 30)) * (f.shin ? fk : 1), pad = clamp(gain, 0, 0.12) * 0.35; // makin terdorong kaki, makin longgar (lutut tidak menyembul di antara dua rantai)
          w += wk; sx += (fx + ox * pad) * wk; sy += (fy + oy * pad) * wk; sz += (fz + oz * pad) * wk;
        }
        tx = sx / w; ty = sy / w; tz = sz / w;
      }
      if (ty < floor) ty = floor;
      { const ux = tx - bx, uy = ty - by, uz = tz - bz, m = L / (Math.hypot(ux, uy, uz) || 1e-6); tx = bx + ux * m; ty = by + uy * m; tz = bz + uz * m; }
      let x = tx, y = ty, z = tz;
      if (!reset) {
        const vx = (pos[q] - prev[q]) * kv, vy = (pos[q + 1] - prev[q + 1]) * kv, vz = (pos[q + 2] - prev[q + 2]) * kv;
        prev[q] = pos[q]; prev[q + 1] = pos[q + 1]; prev[q + 2] = pos[q + 2];
        x = pos[q] + vx; y = pos[q + 1] + vy - g; z = pos[q + 2] + vz;
        x += (tx - x) * kp; y += (ty - y) * kp; z += (tz - z) * kp;
        const ex = x - tx, ey = y - ty, ez = z - tz, el = Math.hypot(ex, ey, ez);
        if (el > slack) { const m = slack / el; x = tx + ex * m; y = ty + ey * m; z = tz + ez * m; }
        if (y < floor) y = floor;
      }
      let ux = x - bx, uy = y - by, uz = z - bz; const ul = Math.hypot(ux, uy, uz) || 1e-6; ux /= ul; uy /= ul; uz /= ul; // panjang ruas tetap
      let cs = ux * ax + uy * ay + uz * az;
      if (cs < c.cosL) { // batas sudut terhadap arah diam
        let wx = ux - ax * cs, wy = uy - ay * cs, wz = uz - az * cs; const wl = Math.hypot(wx, wy, wz);
        if (wl < 1e-5) { wx = ox; wy = oy; wz = oz; } else { wx /= wl; wy /= wl; wz /= wl; }
        ux = ax * c.cosL + wx * c.sinL; uy = ay * c.cosL + wy * c.sinL; uz = az * c.cosL + wz * c.sinL; cs = c.cosL;
      }
      x = bx + ux * L; y = by + uy * L; z = bz + uz * L;
      pos[q] = x; pos[q + 1] = y; pos[q + 2] = z;
      if (reset) { prev[q] = x; prev[q + 1] = y; prev[q + 2] = z; }
      // matriks kulit ruas: T(pangkal sekarang) × (rotasi terkecil arah diam → arah sekarang) × rotasi induk × T(−pangkal diam)
      const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux, f = 1 / (1 + Math.max(cs, -0.999));
      const q00 = cs + f * vx * vx, q01 = f * vx * vy - vz, q02 = f * vx * vz + vy, q10 = f * vx * vy + vz, q11 = cs + f * vy * vy, q12 = f * vy * vz - vx, q20 = f * vx * vz - vy, q21 = f * vy * vz + vx, q22 = cs + f * vz * vz;
      const w = (c.joint + i - 1) * 16, px = pts[d], py = pts[d + 1], pz = pts[d + 2];
      for (let k = 0; k < 3; k++) {
        const hx = h ? h[k * 3] : e[k * 4], hy = h ? h[k * 3 + 1] : e[k * 4 + 1], hz = h ? h[k * 3 + 2] : e[k * 4 + 2];
        data[w + k * 4] = q00 * hx + q01 * hy + q02 * hz; data[w + k * 4 + 1] = q10 * hx + q11 * hy + q12 * hz; data[w + k * 4 + 2] = q20 * hx + q21 * hy + q22 * hz; data[w + k * 4 + 3] = 0;
      }
      data[w + 12] = bx - (data[w] * px + data[w + 4] * py + data[w + 8] * pz);
      data[w + 13] = by - (data[w + 1] * px + data[w + 5] * py + data[w + 9] * pz);
      data[w + 14] = bz - (data[w + 2] * px + data[w + 6] * py + data[w + 10] * pz);
      data[w + 15] = 1;
    }
    c.live = true;
  }
}

// ---------- Tulang genggam kostum (gripL/R, pilot M3b) ----------
// costume.json variants.<v>.grip = { L|R: { joint, pivot, axis, max } } (pose diam). Matriks kulit tulang genggam = kulit tangan ×
// putar(sumbu, max × rig.grip) di poros buku jari → ruas telunjuk–kelingking menutup saat tangan memegang senjata (rig.grip = bobot
// IK tangan; 0 saat terjun/obat/tanpa senjata → jari kembali ke lengkung bawaan). Hanya karakter tunggal berkostum.
function makeGrip(G) {
  const one = (g, hand) => g && g.joint >= SPR_BASE && g.joint < SPR_MAX && { j: g.joint, hb: V3.bones.indexOf(hand), px: g.pivot[0], py: g.pivot[1], pz: g.pivot[2], ax: g.axis[0], ay: g.axis[1], az: g.axis[2], max: g.max || 0.6 };
  const L = one(G.L, 'handL'), R = one(G.R, 'handR');
  return L || R ? { L, R } : null;
}
function writeGrip(data, rig, G) {
  const w = rig.grip || 0;
  for (let s = 0; s < 2; s++) {
    const g = s ? G.R : G.L;
    if (!g) continue;
    const ang = g.max * w, c = Math.cos(ang), sn = Math.sin(ang), t = 1 - c, x = g.ax, y = g.ay, z = g.az;
    const r00 = c + x * x * t, r01 = x * y * t - z * sn, r02 = x * z * t + y * sn;
    const r10 = y * x * t + z * sn, r11 = c + y * y * t, r12 = y * z * t - x * sn;
    const r20 = z * x * t - y * sn, r21 = z * y * t + x * sn, r22 = c + z * z * t;
    const tx = g.px - (r00 * g.px + r01 * g.py + r02 * g.pz), ty = g.py - (r10 * g.px + r11 * g.py + r12 * g.pz), tz = g.pz - (r20 * g.px + r21 * g.py + r22 * g.pz);
    const h = g.hb * 16, o = g.j * 16;
    for (let i = 0; i < 3; i++) { // (kulit tangan) × T(poros)·R·T(−poros), kolom-mayor
      const h0 = data[h + i], h1 = data[h + 4 + i], h2 = data[h + 8 + i], h3 = data[h + 12 + i];
      data[o + i] = h0 * r00 + h1 * r10 + h2 * r20;
      data[o + 4 + i] = h0 * r01 + h1 * r11 + h2 * r21;
      data[o + 8 + i] = h0 * r02 + h1 * r12 + h2 * r22;
      data[o + 12 + i] = h0 * tx + h1 * ty + h2 * tz + h3;
    }
    data[o + 3] = 0; data[o + 7] = 0; data[o + 11] = 0; data[o + 15] = 1;
  }
}

// ---------- Satu karakter (pemain orang ketiga) ----------
// look: { variant: 'm1' | 'f1' | …, hair: indeks gaya rambut }. outfit: lihat writePalette3 (+ hair, gear, pack untuk bagian kaku).
function buildCharacter3(outfit, gear, look) {
  BUILT = true;
  const rig = new Rig(), parts = {}, vi = variantIndex(look.variant), v = V3.variants[vi], store = new SkinStore(CHAR_ROWS);
  const mk = (src, attrs) => { const g = instGeo3(src, 1, attrs); g.instanceCount = 1; const m = new THREE.SkinnedMesh(g, attrs === BODY_ATTR ? v.mat : SHADOW_MAT3); m.skeleton = store; m.frustumCulled = false; m.boundingSphere = FAR_SPHERE3; return m; };
  const body = mk(v.lods[0], BODY_ATTR), shadow = mk(v.lods[1], SHADOW_ATTR);
  body.receiveShadow = true;
  shadow.layers.set(3); // hanya pass bayangan dinamis (map/realism.js DYN_LAYER)
  rig.root.add(body, shadow);
  // pegas kostum: waktu yang berlalu dikumpulkan dari rig.pose (pembungkus per karakter; kelas Rig tidak diubah) dan dipakai
  // saat renderer meminta matriks (matriks dunia tulang sudah mutakhir). Tidak digambar (orang pertama) → tidak dihitung.
  let spr = null, sprDt = -1, grp = null;
  const pose0 = rig.pose;
  let cheerT = 0, evOn = false; // cheer: impuls s.cheer ditahan 1,5 dtk (mekar + kilau emisi); hanya kostum ber-mech/beremisi
  rig.pose = function (s, dt) {
    const r = pose0.call(this, s, dt);
    if (s.cheer) { cheerT = 1.5; s.cheer = 0; }
    if (cheerT > 0) cheerT = Math.max(0, cheerT - (dt || 0));
    if (spr) { sprDt = Math.max(sprDt, 0) + (dt || 0); spr.cheer = cheerT > 0 ? 1 : 0; spr.show = s.show ? 1 : 0; }
    return r;
  };
  store.onUpdate = () => { // dipanggil renderer sekali per pass
    writeRow3(store.data, 0, rig);
    if (spr && sprDt !== 0) { stepSprings(spr, store.data, sprDt < 0 ? 0 : Math.min(sprDt, 1 / 30)); sprDt = 0; }
    if (grp) writeGrip(store.data, rig, grp);
    if (evOn) { const o = EV_ROW * TW3 * 4, d = store.data, c1 = Math.min(1, cheerT * 4) * Math.min(1, (1.5 - cheerT) * 6 + 0.001); d[o] += ((cheerT > 0 ? c1 : 0) - d[o]) * 0.35; d[o + 1] = rig.m.fire; d[o + 2] = rig.m.rl; d[o + 3] = spr ? spr.open : 0; }
    store.boneTexture.needsUpdate = true;
  };
  writePalette3(store.data, 0, outfit);
  const hairStyle = (look.hair || 0) % Math.max(1, v.hair.length);
  for (const d of defs3()) {
    if (d.variant >= 0 && d.variant !== vi) continue;
    if (d.name === 'hair' && (d.style !== hairStyle || d.lod !== 0)) continue;
    if (d.lod > 0 && d.name.startsWith('gun_')) continue; // pemain orang ketiga & lobi: senjata LOD1 (geo)
    const mat = d.mat.clone();
    if (mat.isMeshStandardMaterial) { SOLO_MATS3.push(mat); if (ENV3) mat.envMap = ENV3; }
    if (d.tint) mat.color.set(outfit[d.tint] || '#ffffff').multiplyScalar(d.tint === 'hair' ? 1 / V3.neutral : 1);
    const o = new THREE.Mesh(d.geo, mat);
    o.userData.tint = d.tint || null;
    o.receiveShadow = true;
    o.visible = !!gear[d.name];
    o.userData.want = o.visible; // keinginan pemanggil (setGear); kostum boleh menyembunyikan tanpa melupakannya
    rig.b[d.bone].add(o);
    (parts[d.name] || (parts[d.name] = [])).push(o);
  }
  // kostum: geometri tubuh & pembuat bayangan ditukar di tempat (rig, senjata, posisi, baris tekstur tulang tetap)
  const geo0 = [body.geometry, shadow.geometry];
  let cur = outfit, cos = null;
  const hidden = (name) => !!cos && ((cos.meta.hideHair && name === 'hair') || (cos.meta.hideHelmet && /^helmet/.test(name)) || (cos.meta.hideVest && /^vest/.test(name)) || (cos.meta.hidePack && name === 'pack'));
  const show = (name) => { for (const o of parts[name] || []) o.visible = o.userData.want && !hidden(name); };
  // palet saat berkostum: kulit ikut karakter; tangan = sarung tangan kostum (atau kulit bila kostumnya bertangan telanjang); tanpa pola sfChar
  const palette = () => writePalette3(store.data, 0, cos ? { ...cur, glove: cos.meta.glove || cur.skin, fx: 0 } : cur);
  const pocket = () => { // lekuk bahu: tubuh/kostum + rompi yang sedang tampak (Rig.pose memakai rig.pk)
    let vg = null;
    for (let k = 1; k <= 3; k++) { const P = parts['vest' + k]; if (P && P[0].visible) vg = P[0].geometry; }
    const pk = pocketOf(cos ? cos.lods[0] : v.lods[0], vg), add = cos && cos.meta.pocket; // costume.json pocket [siaga, bidik] (m): tambahan
    rig.pk = add ? [(pk ? pk[0] : 0) + add[0], (pk ? pk[1] : 0) + add[1]] : pk; //   kedalaman untuk kain tebal di bahu/lengan atas yang tak terukur
  };
  pocket();
  const C = {
    rig, root: rig.root, parts, v3: true, variant: v.key, costume: null,
    // nama biasa: nyala/mati. 'helmet' / 'vest': on = tingkat (0–3) → bagian helmet1..3 / vest1..3
    setGear(name, on) {
      if (parts[name]) { for (const o of parts[name]) o.userData.want = !!on; show(name); if (/^vest/.test(name)) pocket(); return; }
      const lv = on === true ? 1 : on | 0;
      for (let k = 1; k <= 3; k++) { const P = parts[name + k]; if (P) { for (const o of P) o.userData.want = lv === k; show(name + k); } }
      if (name === 'vest') pocket();
    },
    // ganti pakaian (mis. skin): palet tubuh + warna bagian kaku yang ikut warna pakaian (rambut, helm/rompi, ransel)
    setOutfit(o) {
      cur = o;
      palette();
      for (const k in parts) for (const m of parts[k]) { const t = m.userData.tint; if (t && o[t]) m.material.color.set(o[t]).multiplyScalar(t === 'hair' ? 1 / V3.neutral : 1); }
    },
    // pasang kostum hasil loadCostume (varian harus sama dengan karakter ini), atau null = kembali ke tubuh v3 + palet
    setCostume(asset) {
      if (asset && asset.variant !== v.key) asset = null;
      if (asset === cos) return;
      for (const m of [body, shadow]) if (!geo0.includes(m.geometry)) m.geometry.dispose(); // hanya pembungkus instans; atribut milik aset tetap
      cos = asset; C.costume = asset;
      if (asset) {
        const g = instGeo3(asset.lods[0], 1, BODY_ATTR), gs = instGeo3(asset.lods[Math.min(1, asset.lods.length - 1)], 1, SHADOW_ATTR);
        g.instanceCount = gs.instanceCount = 1;
        body.geometry = g; body.material = asset.mat; shadow.geometry = gs;
      } else { body.geometry = geo0[0]; body.material = v.mat; shadow.geometry = geo0[1]; }
      spr = asset ? makeSprings(asset, rig) : null; sprDt = -1; C.springs = spr;
      grp = asset && asset.grip ? makeGrip(asset.grip) : null; C.grip = grp;
      evOn = !!(asset && asset.emis); cheerT = 0; store.data.fill(0, EV_ROW * TW3 * 4, EV_ROW * TW3 * 4 + 4);
      palette();
      for (const k in parts) show(k);
      pocket();
    },
  };
  return C;
}

// ---------- Kerumunan (bot) ----------
// Tanpa alokasi per frame; buffer instans diunggah hanya bila isinya berubah dan hanya rentang yang terpakai.
function upRange3(attr, rng, count) { rng.count = count; attr.updateRanges.length = 0; attr.updateRanges.push(rng); attr.needsUpdate = true; }
function createCrowd3(scene, n) {
  BUILT = true;
  const store = new SkinStore(n), data = store.data, D = defs3();
  const mk = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.skeleton = store; m.frustumCulled = false; m.boundingSphere = FAR_SPHERE3; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); return m; };
  const slot = (mesh, geo) => { const rows = geo.getAttribute('aRow'); rows.array.fill(-1); return { mesh, geo, rows, arr: rows.array, k: 0, pk: 0, dirty: false, rng: { start: 0, count: 0 } }; };
  const body = [], shadow = [], all = [];
  for (const v of V3.variants) {
    const L = v.lods.map((src) => { const g = instGeo3(src, n, BODY_ATTR), m = mk(g, v.mat); m.receiveShadow = true; return slot(m, g); });
    body.push(L);
    const sg = instGeo3(v.lods[Math.min(2, v.lods.length - 1)], n, SHADOW_ATTR), sm = mk(sg, SHADOW_MAT3);
    sm.layers.set(3); // pembuat bayangan dinamis saja (tidak digambar kamera utama)
    shadow.push(slot(sm, sg));
    all.push(...L, shadow[shadow.length - 1]);
  }
  // bagian kaku: InstancedMesh dipadatkan (count = yang tampil)
  const white = new THREE.Color(1, 1, 1);
  const gear = D.map((d) => {
    const im = new THREE.InstancedMesh(d.geo, d.mat, n);
    im.frustumCulled = false; im.matrixAutoUpdate = false; im.receiveShadow = true; im.count = 0; im.visible = false;
    if (d.tint) im.setColorAt(0, white);
    scene.add(im);
    return { im, d, k: 0, pk: 0, m: im.instanceMatrix.array, c: d.tint ? im.instanceColor.array : null, own: new Int16Array(n).fill(-1), dirty: false, cdirty: false, rm: { start: 0, count: 0 }, rc: { start: 0, count: 0 } };
  });
  const hairIx = V3.variants.map((v, vi) => v.hair.map((h, si) => [0, 1].map((li) => D.findIndex((d) => d.name === 'hair' && d.variant === vi && d.style === si && d.lod === li))));
  // indeks bagian kaku per varian tubuh: senjata (per jenis), helm/rompi (per tingkat), ransel
  const gix = V3.variants.map((v, vi) => {
    const o = { gun: {}, helmet: [-1, -1, -1, -1], vest: [-1, -1, -1, -1], pack: -1 };
    D.forEach((d, i) => {
      if (d.variant >= 0 && d.variant !== vi) return;
      if (d.name.startsWith('gun_')) (o.gun[d.name.slice(4)] ||= [-1, -1])[d.lod ? 1 : 0] = i;
      else if (/^helmet[1-3]$/.test(d.name)) o.helmet[+d.name[6]] = i;
      else if (/^vest[1-3]$/.test(d.name)) o.vest[+d.name[4]] = i;
      else if (d.name === 'pack') o.pack = i;
    });
    return o;
  });
  const variant = new Uint8Array(n), hairSt = new Uint8Array(n), vis = new Uint8Array(n), dist = new Float32Array(n), near = new Uint8Array(n), moved = new Uint8Array(n), gunFar = new Uint8Array(n);
  const PKV = new Array(V3.variants.length * 4).fill(null);
  const cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n), px = new Float32Array(n), py = new Float32Array(n), pz = new Float32Array(n);
  const tint = new Float32Array(n * 9), c0 = new Int16Array(n), c1 = new Int16Array(n);
  let zoomK = 1, hasFr = false, texDirty = true, legacy = false;
  // Pemanasan: sampai flush() pertama, tiap mesh menggambar satu instans kosong (matriks nol → tanpa piksel) supaya
  // program shader & tekstur sudah siap sejak layar menu, bukan tersendat saat bot pertama muncul.
  for (const s of all) { s.arr[0] = 0; s.geo.instanceCount = 1; s.mesh.visible = true; s.pk = 1; }
  for (const g of gear) { g.im.setMatrixAt(0, ZERO); g.im.count = 1; g.im.visible = true; g.pk = 1; }
  function addGear(gi, rig, i, t) {
    const g = gear[gi], q = g.k++, fresh = g.own[q] !== i;
    if (!fresh && !moved[i]) return;
    const e = rig.b[g.d.bone].matrixWorld.elements, m = g.m, o = q * 16;
    for (let j = 0; j < 16; j++) m[o + j] = e[j];
    m[o + 12] += cx[i] - px[i]; m[o + 13] += cy[i] - py[i]; m[o + 14] += cz[i] - pz[i];
    g.dirty = true;
    if (fresh) {
      g.own[q] = i;
      if (g.c) { const a = q * 3, s = i * 9 + t * 3; g.c[a] = tint[s]; g.c[a + 1] = tint[s + 1]; g.c[a + 2] = tint[s + 2]; g.cdirty = true; }
    }
  }
  function sortByDist(a, m) { for (let i = 1; i < m; i++) { const v = a[i], dv = dist[v]; let j = i - 1; while (j >= 0 && dist[a[j]] > dv) { a[j + 1] = a[j]; j--; } a[j + 1] = v; } }
  function push(s, i) { const q = s.k++; if (s.arr[q] !== i) { s.arr[q] = i; s.dirty = true; } }
  return {
    v3: true, store, body, shadow, gear,
    get meshes() { return [...all.map((s) => s.mesh), ...gear.map((g) => g.im)]; },
    // look: { variant, hair }; outfit: warna (lihat writePalette3) + hair, gear, pack
    setOutfit(i, outfit, look = {}) {
      variant[i] = variantIndex(look.variant);
      hairSt[i] = (look.hair || 0) % Math.max(1, V3.variants[variant[i]].hair.length);
      writePalette3(data, i, outfit);
      const k = 1 / V3.neutral, s = i * 9;
      _c3.set(outfit.hair || '#231c18'); tint[s] = _c3.r * k; tint[s + 1] = _c3.g * k; tint[s + 2] = _c3.b * k;
      _c3.set(outfit.gear || '#4c5340'); tint[s + 3] = _c3.r; tint[s + 4] = _c3.g; tint[s + 5] = _c3.b;
      _c3.set(outfit.pack || '#3a3d34'); tint[s + 6] = _c3.r; tint[s + 7] = _c3.g; tint[s + 8] = _c3.b;
      for (let j = 0; j < gear.length; j++) gear[j].own.fill(-1); // warna instans ditulis ulang
      texDirty = true;
    },
    // awal frame: kamera untuk pemilihan LOD & buang yang di luar layar (posisi/orientasi kamera frame ini)
    begin(camera) {
      for (let j = 0; j < all.length; j++) all[j].k = 0;
      for (let j = 0; j < gear.length; j++) gear[j].k = 0;
      hasFr = !!(camera && camera.isCamera);
      if (hasFr) {
        _m3.compose(camera.position, camera.quaternion, _one3).invert();
        _fr3.setFromProjectionMatrix(_m3.premultiply(camera.projectionMatrix));
        zoomK = camera.isPerspectiveCamera ? Math.tan(camera.fov * Math.PI / 360) / 0.7 : 1; // 0,7 = tan(35°): bidang pandang 70° = jarak apa adanya
        // mesh pembuat bayangan "berdiri" di posisi kamera: pass bayangan (map/realism.js) membuang pembuat bayangan yang
        // titik asalnya jauh dari fokus. Kulit ber-instans tidak terpengaruh (mode attached: matriks mesh saling meniadakan).
        for (let j = 0; j < shadow.length; j++) { const m = shadow[j].mesh; m.position.copy(camera.position); m.updateMatrix(); }
      } else zoomK = 1;
    },
    hide(i) { vis[i] = 0; },
    // antarmuka lama (createCrowd v2): write(i, rig, visible, gear) lalu flush() — tetap jalan kalau pemanggil belum diperbarui
    write(i, rig, visible, gear) {
      if (!legacy) { legacy = true; this.begin(null); }
      if (!visible || !rig) { vis[i] = 0; return; }
      let gun = null;
      for (const key in gear) if (gear[key] && key.length > 4 && key.startsWith('gun_')) gun = key.slice(4);
      const p = rig.root.position;
      this.put(i, rig, p.x, p.y, p.z, 30, true, true, gun, gear.helmet ? 2 : 0, gear.vest ? 2 : 0, !!gear.pack);
    },
    // di dalam layar? (bola 1,8 m di sekitar badan terhadap frustum kamera frame ini)
    inView(x, y, z) { if (!hasFr) return true; _sph3.center.set(x, y + 0.9, z); _sph3.radius = 1.8; return _fr3.intersectsSphere(_sph3); },
    // Karakter tampil. (x, y, z) = posisi akar sekarang; d = jarak ke kamera (m); posed = rig baru dipose frame ini
    // (kalau tidak, baris matriks hanya digeser mengikuti perpindahan akar); inF = hasil inView; gun = jenis senjata atau null.
    put(i, rig, x, y, z, d, posed, inF, gun, helmet, vest, pack) {
      { const vi = variant[i], lv = vest > 3 ? 3 : vest > 0 ? vest : 0, q = vi * 4 + lv; rig.pk = PKV[q] || (PKV[q] = pocketOf(V3.variants[vi].lods[0], vestGeo(vi, lv))); } // lekuk bahu varian + rompi bot ini (pose berikutnya)
      if (posed) { writeRow3(data, i, rig); px[i] = cx[i] = x; py[i] = cy[i] = y; pz[i] = cz[i] = z; moved[i] = 1; texDirty = true; }
      else {
        const dx = x - cx[i], dy = y - cy[i], dz = z - cz[i];
        if (dx !== 0 || dy !== 0 || dz !== 0) { shiftRow3(data, i, dx, dy, dz); cx[i] = x; cy[i] = y; cz[i] = z; moved[i] = 1; texDirty = true; } else moved[i] = 0;
      }
      const de = d * zoomK;
      vis[i] = inF ? 1 : 2; dist[i] = de; near[i] = d < LOD3.shadow ? 1 : 0;
      if (!inF || de > LOD3.gun) return;
      const G = gix[variant[i]];
      if (gun) { const gl = G.gun[gun]; if (gl) { const far = gunFar[i] = de > (gunFar[i] ? LOD3.gun1 - LOD3.gunH : LOD3.gun1) ? 1 : 0, gi = gl[far] >= 0 ? gl[far] : gl[0]; if (gi >= 0) addGear(gi, rig, i, 0); } } // LOD2 senjata di atas 22 m (histeresis 3 m)
      if (helmet > 0) { if (de < LOD3.helmet) { const gi = G.helmet[helmet > 3 ? 3 : helmet]; if (gi >= 0) addGear(gi, rig, i, 1); } }
      else if (de < LOD3.hair1) { const h = hairIx[variant[i]][hairSt[i]]; if (h) { const gi = h[de < LOD3.hair0 ? 0 : 1]; if (gi >= 0) addGear(gi, rig, i, 0); } }
      if (vest > 0 && de < LOD3.vest) { const gi = G.vest[vest > 3 ? 3 : vest]; if (gi >= 0) addGear(gi, rig, i, 1); }
      if (pack && de < LOD3.pack && G.pack >= 0) addGear(G.pack, rig, i, 2);
    },
    flush() {
      let n0 = 0, n1 = 0;
      for (let i = 0; i < n; i++) {
        const v = vis[i];
        if (v === 0) continue;
        if (near[i]) push(shadow[variant[i]], i);
        if (v !== 1) continue;
        const de = dist[i];
        if (de < LOD3.r0) c0[n0++] = i; else if (de < LOD3.r1) c1[n1++] = i; else { const B = body[variant[i]]; push(B[de < LOD3.r2 || B.length < 4 ? 2 : 3], i); }
      }
      if (n0 > LOD3.k0) { sortByDist(c0, n0); for (let j = LOD3.k0; j < n0; j++) c1[n1++] = c0[j]; n0 = LOD3.k0; }
      for (let j = 0; j < n0; j++) push(body[variant[c0[j]]][0], c0[j]);
      if (n1 > LOD3.k1) { sortByDist(c1, n1); for (let j = LOD3.k1; j < n1; j++) push(body[variant[c1[j]]][2], c1[j]); n1 = LOD3.k1; }
      for (let j = 0; j < n1; j++) push(body[variant[c1[j]]][1], c1[j]);
      for (let j = 0; j < all.length; j++) {
        const s = all[j];
        if (s.k !== s.pk) { s.geo.instanceCount = s.k; s.mesh.visible = s.k > 0; s.pk = s.k; }
        if (s.dirty) { if (s.k) upRange3(s.rows, s.rng, s.k); s.dirty = false; }
      }
      for (let j = 0; j < gear.length; j++) {
        const g = gear[j];
        if (g.k !== g.pk) { for (let q = g.k; q < g.pk; q++) g.own[q] = -1; g.im.count = g.k; g.im.visible = g.k > 0; g.pk = g.k; } // slot yang dilepas: isinya dianggap basi
        if (g.dirty) { if (g.k) upRange3(g.im.instanceMatrix, g.rm, g.k * 16); g.dirty = false; }
        if (g.cdirty) { if (g.k) upRange3(g.im.instanceColor, g.rc, g.k * 3); g.cdirty = false; }
      }
      if (texDirty) { store.boneTexture.needsUpdate = true; texDirty = false; }
      legacy = false;
    },
    // statistik (uji/pengukuran): instans per LOD & segitiga yang digambar frame ini
    stats() {
      const lod = [0, 0, 0, 0]; let tris = 0, sh = 0, st = 0, gt = 0;
      body.forEach((v, vi) => v.forEach((s, li) => { lod[li] += s.k; tris += s.k * V3.variants[vi].tris[li]; }));
      shadow.forEach((s, vi) => { sh += s.k; st += s.k * V3.variants[vi].tris[2]; });
      for (const g of gear) gt += g.k * (g.d.geo.index ? g.d.geo.index.count : g.d.geo.attributes.position.count) / 3;
      return { lod, tris, shadow: sh, shadowTris: st, gearTris: Math.round(gt), meshes: all.length + gear.length };
    },
  };
}
