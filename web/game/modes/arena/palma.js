// Arena Sutera Palma (Ronda Malam): rumah #783 (2 lantai, 157 m², 3 ruang) di tengah deret rumah Sutera Palma; deret
// rumah di utara, timur, selatan, lahan lebih terbuka di barat. Batas = lingkaran c, r.
// spawns: regu Ronda (4 orang) di halaman depan pintu utara, menghadap rumah/jalan (yaw kosong = menghadap pusat).
// home: b = indeks gedung, c = tengah denah, doors = pintu utara dan selatan (berdaun; Terjangkit mendobrak),
//   stair = kaki tangga (titik hampiran tangga game), top = ujung atas tangga [x, y, tinggi lantai] (tempat mundur).
//   Catatan: lantai dasar terbagi sekat; celah sekat ±1 m di antara lemari dan ranjang, nav A* game tidak menemukan
//   jalan dalam rumah dari pintu utara ke pintu selatan (bot memutar lewat luar ±30–40 m). Lihat laporan B1.
// posts.ronda = Pos Ronda (kentongan) di halaman depan, 2,6 m di timur garis pintu utara supaya ambang pintu tetap lapang.
// ring = calon titik muncul Terjangkit: 42–58 m dari rumah, ≥ 27 m di dalam batas, di luar gedung, terjangkau, dan tidak
//   terlihat dari titik regu/pintu/Pos Ronda (mata 1,5 m, ≤ 70 m) saat audit. Saat main, mode tetap harus memeriksa
//   pandangan manusia yang sebenarnya (rancangan §7); daftar ini hanya calon yang sudah lolos uji statis.
// hot = titik jaga di sekitar rumah (tujuan jelajah bot rekan).
// Audit di halaman (.wt/_tools/mode-aset-audit.mjs, collider + nav game, pintu terbuka): semua titik bebas, terjangkau.
const S = [[-171, 817, 0], [-164.5, 818, 0], [-168, 819.5, 0], [-161.5, 815, 0]];
const ring = [
  [-112.2, 799.5], [-115.3, 815.9], [-126.8, 832.4], [-138, 844], [-149.4, 850.4], [-168, 860], [-196.8, 849.6], [-222.1, 818.5],
  [-212.5, 773.3], [-198, 764], [-185.1, 761.3], [-173, 762.3], [-152.6, 760.7], [-142.4, 763.4], [-128.7, 761.4], [-122.8, 782.5],
];
export default {
  id: 'palma', name: 'Sutera Palma', c: [-168, 804], r: 85, dps: 3,
  spawns: S,
  hot: [[-176, 817], [-160, 817], [-176, 792.5], [-160, 790]],
  home: { b: 783, c: [-168.4, 803.6], doors: [[-168.24, 811.43], [-169.27, 795.6]], stair: [-173.3, 810.2], top: [-172.7, 804, 3.3] },
  posts: { ronda: [-165.5, 815] },
  ring,
};
