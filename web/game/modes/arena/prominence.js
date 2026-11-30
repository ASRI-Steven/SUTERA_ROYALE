// Arena The Prominence (Sabotase Gardu): empat deret ruko 2 lantai utara–selatan (#851/#852, #855/#856, #859/#860,
// #862/#863) dengan tiga lorong ±20 m (barat, tengah, timur; agak miring, sumbu bergeser ±0,07 m ke barat tiap 1 m ke
// utara) yang hanya bertemu di ujung utara dan selatan; penutup utara #850, #854, #858, #861; aula #853, #857 di selatan.
// Tanpa menara. Batas = lingkaran c, r (memuat jalan luar; lihat risiko §13 rancangan).
// sides.a = Penyusup (jalan selatan, menghadap utara), sides.b = Penjaga (jalan utara, menghadap selatan); spawns = keduanya.
// sites = Gardu Barat/Timur (lingkaran pasang r 6) di ujung utara lorong barat/timur, tepat di sumbu lorong.
// posts = pos Penjaga [x, y, yaw]: dua per gardu di ceruk unit ruko kiri-kanan lorong (melihat gardu + lorong ke selatan),
// satu di ceruk lorong tengah. lanes = titik jalan tiap lorong selatan → utara (titik masuk untuk bot Penyusup).
// hot = titik lorong + gardu (tujuan jelajah umum). yaw: atan2(dx, −dy) seperti core.yawTo (0 = selatan, π = utara).
// Penjaga dibagi dua kelompok (2 di barat, 3 di timur) di luar mulut lorong tengah: tidak ada pasang Penyusup–Penjaga
// yang saling terlihat saat muncul (dengan titik rancangan x −30…20 di kedua sisi: 3 dari 25 pasang terlihat ±200 m).
// Audit di halaman (.wt/_tools/mode-aset-audit.mjs, collider + nav game, pintu terbuka, kisi 1 m): 28 titik bebas tanpa
// geser, terjangkau, ≥ 26 m di dalam batas; jarak jalan Penyusup → gardu 168–219 m, Penjaga → gardu terdekat 51–60 m,
// antar-gardu 132 m; tiap pos melihat gardunya (15–20 m).
const N = Math.PI;
const A = [[-30, 1506, 0, N], [-17, 1510, 0, N], [-5, 1506, 0, N], [8, 1510, 0, N], [20, 1506, 0, N]];
const B = [[-36, 1704, 0, 0], [-26, 1708, 0, 0], [12, 1708, 0, 0], [21, 1704, 0, 0], [30, 1708, 0, 0]];
const lanes = {
  barat: [[-51.5, 1562], [-55, 1610], [-60.5, 1688]],
  tengah: [[-1, 1562], [-4.5, 1610], [-10, 1688]],
  timur: [[48.5, 1556], [45, 1610], [39.6, 1688]],
};
const sites = { barat: { x: -58.6, y: 1662, r: 6 }, timur: { x: 41.4, y: 1662, r: 6 } };
export default {
  id: 'prominence', name: 'The Prominence', c: [-5, 1612], r: 135, dps: 5,
  spawns: [...A, ...B],
  sides: { a: A, b: B },
  sites,
  posts: {
    barat: [[-67.6, 1646, 0.31], [-47.7, 1651, -0.18]],
    timur: [[32.7, 1649, 0.3], [52, 1645, -0.16]],
    tengah: [[2.6, 1650, -0.19]],
  },
  lanes,
  hot: [...Object.values(lanes).flat(), ...Object.values(sites).map((s) => [s.x, s.y])],
};
