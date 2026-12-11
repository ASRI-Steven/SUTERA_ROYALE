# Arahan integrator G1c kostum bundel: `char_maung` + `char_angklung` (8 Des 2026)

Dasar:
- Rancangan revisi `.wt/_plans/2026-12-07/kostum-bundel-g1-revisi.md` tetap berlaku, kecuali yang diubah di sini.
- Laporan G1b ada di `.wt/_plans/2026-12-07/laporan-kostum-bundel-g1b.md`.
- Lembar dan angka G1b ada di `.wt/_shots/2026-12-04/kostum-bundel/gerbang1b/` (`penilaian.txt`).

Pada 8 Des, Steven menyerahkan semua keputusan proyek ke integrator ("lu atur aja the bestnya"). Keputusan di bawah ini final untuk G1c. Steven masih bisa membatalkannya saat melihat hasilnya di toko.

## 1. Keputusan atas butir (a)–(i) laporan G1b

**(a) Kamera, kotak tengah**
- Ambang baru: kotak tengah ≤ nilai terburuk dari {v3, kostum terkirim} pada varian yang sama. Ukur dengan alat dan muat yang sama.
  - f1 ≤ 2.007 (Malam f1).
  - m1 ≤ 2.051 (v3 m1), atau nilai kostum terkirim terburuk bila ternyata lebih besar.
- Ambang px titik bidik dan tutupan tidak berubah.
- Alasan: semua kostum terkirim melewati ambang lama "≤ v3 f1 1.389" (1.405–2.007). Tubuh dasar m1 sendiri sudah 2.051.

**(b) Golok Maung**
- Letaknya tetap, karena tempel sudah lulus.
- Hulu diterangkan: kayu/tanduk cokelat sedang (±`#6b4526`, bukan `#1b120c`) dan dua cincin kuningan di pangkal dan ujung hulu.
- Sarung tetap gelap dengan gelang kuningan.
- Sasaran: kotak gelap lulus di lobi ¾ kiri (nada minor ≥ 15 %).

**(c) Tembus Maung 6,14 cm**
- Nilai ini dianggap artefak alat, dengan alasan berikut:
  - Semua kostum memakai `hideVest=True`, jadi di game rompi tidak pernah tampil bersama kostum.
  - Nilai itu hanya muncul bila tampilan `vest1` ikut dalam satu muat (maung saja = 0; "maung,vest1" = 6,07).
- Gerbang memakai run baku TANPA `vest1`. Tampilan kostum + v3 sebagai pembanding.
- Boleh menyelidiki sebabnya paling lama 30 menit. Dugaan: mesh rompi yang disembunyikan ikut terhitung. Bila ketemu, perbaiki alat (simpan cadangan `.asli`) dan catat. Butir ini tidak memblokir.

**(d) Kalibrasi uji beda**
- Dipertahankan: GAGAL hanya bila (1−IoU) < 0,12 dan ΔE < 11,8.
- Aturan D < D min tetap berlaku.

**(e) Arah seni:** lihat §2 (Maung) dan §3 (Angklung).

**(f) Tekstur wajah kepala dasar**
- Di luar lingkup kostum, karena kepala ini sama untuk semua kostum.
- Dicatat sebagai butir tersendiri dan tidak dikerjakan di G1c.

**(g) `sarung_ujung` Angklung**
- Buang `follow` thighL; rantai ikut panggul/pinggul.
- Tetap rantai bebas dengan batas kedip ≤ 2/dtk.
- Bila masih > 2, naikkan redaman/kekakuan seperlunya. Ayunnya harus tetap terlihat.

**(h) "Ekor kain" pada ujung iket Maung:** diterima. Larangan Mutlak "ekor" berlaku untuk ekor hewan; ujung kain memang bagian dari iket.

**(i) Lanjutan:** satu revisi terarah lagi (G1c) dengan jatah di §4. G2–G4 tetap menunggu G1 lulus.

## 2. Maung: perbaikan wajib (urut prioritas)

**M1. Loreng tidak seragam**
- Berlaku untuk selempang, kain pinggul, pita iket, dan gulung lengan.
- `loreng_tumpal` diberi variasi dengan biji tetap. Rentang variasinya:
  - jarak antargigi ±30 %;
  - panjang gigi ±30 %;
  - lebar gigi ±25 %;
  - kemiringan ±10°.
- Sekitar ¼ gigi patah atau bercabang (dua goresan pendek).
- Tidak boleh ada tiga gigi berturut-turut yang serupa.
- Tetap tanpa bercak fbm besar, dengan tepi berbulu halus.
- Lulus bila:
  - baca buta tidak menyebut huruf, tulisan, W/M, atau zigzag;
  - lembar kepala dan punggung, dilihat sendiri, tidak lagi terbaca "MMMM".

**M2. Kain pinggul bukan tong**
1. Melebar ke kelim (A-line): keliling kelim ≥ 1,15 × keliling atas.
2. Ada tumpang di depan-kiri dengan 4–6 lipit wiru sempit (2–2,5 cm). Kelim tumpang 3–4 cm lebih tinggi dari kelim lain.
3. Loreng kain pinggul memakai loreng M1 dengan panjang dan miring bervariasi. Jangan lagi 16 lajur tegak yang sama.
4. Pita emas kelim ≤ 0,8 cm, supaya kelim dan stagen tidak terbaca simpai tong.
- Lulus bila:
  - baca buta tidak menyebut tong, drum, barel, atau ember;
  - tempel, tembus, dan kapsul tetap lulus.

**M3. Kubah iket bukan topi/helm**
1. Kubah diberi 3–5 lipatan timbul (geometri, 3–5 mm) yang mengarah ke simpul belakang.
2. Simpul belakang diperbesar sampai terbaca dari belakang (≥ 6 × 4 cm), dengan dua ujung kain.
3. Kain kubah bermotif halus: tumpal/loreng kecil gelap di atas hitam, ΔL 8–14. Jangan hitam polos.
4. Telusuri dan hilangkan bercak cokelat-oranye di puncak (m1).
- Tetap tanpa pucuk tegak.
- Lulus bila baca buta menyebut kepala dari belakang sebagai ikat kepala/kain, bukan topi, helm, kupluk, atau peci.

**M4. Golok:** lihat (b).

**M5. Gulung lengan tidak menggembung.** Tebal/jari-jari gulungan dikurangi sampai ≤ 60 % dari sekarang. Prioritas rendah.

**M6. Tengkuk f1 gelap pekat.** Periksa (dugaan: bayangan kubah atau hairline), perbaiki bila murah.

## 3. Angklung: perbaikan wajib (urut prioritas)

**A1. Rambut** (Mutlak: baca buta "botak / topeng / lubang")
- Bahan `rambut` dibuat matte: rough ≥ 0,8, tanpa pita kilap.
- Warna: dasar cokelat-hitam ±`#2a2019`, helai gelap ±`#15100c`, sorot helai redup ±`#4a3a2c`.
- Cangkang lebih tebal di belakang dan tengkuk: 1,6–2,0 cm dari kulit kepala.
- Tepi tengkuk berjumbai: ujung runcing tak beraturan 1–1,5 cm, bukan sinus halus.
- Ada cambang di depan telinga.
- Varian f: cepol tetap.
- Lulus bila:
  - baca buta menyebut kepala belakang sebagai rambut;
  - lembar kepala tidak tampak seperti topi renang.

**A2. Angklung terbaca alat musik bambu**
1. Perbesar sampai tabung bunyi Ø ≥ 3 cm, dengan bidang potong lidah serong yang terang dan jelas. Pilih salah satu:
   - tiga angklung ±0,30/0,38/0,46 m;
   - dua angklung yang lebih besar, bila kapsul atau kamera tidak cukup. Dalam hal ini sesuaikan deskripsi di `skins.js`.
2. Bambu kering lebih terang dan kuning: ±`#e0c878`, buku `#8a6a2a`, rongga tetap gelap.
3. Kontras lurik rompi diturunkan (col2 mendekati warna dasar, ΔL ≤ 6), supaya batang bambu tidak menyatu dengan lajur rompi.
4. Siluet angklung harus keluar dari garis badan dari belakang. Tetap dalam batas kapsul §4 dan kotak tengah kamera (a).
5. Ayun terlihat jelas di film lari, tetap stabil, dan kedip rantai bebas ≤ 2/dtk.
- Lulus bila baca buta menyebut angklung atau alat musik bambu, bukan pipa atau rak.

**A3. Sarung bukan taplak**
- Kotak besar dua warna diganti kotak sarung:
  - dasar hijau tua ±`#24452a`;
  - lajur tipis kuning `#d9c24a` 4–6 mm dan krem 2–3 mm;
  - sel 5–6 cm, sedikit tenun.
- Gulungan di pinggang berupa pita 3–4 cm yang lebih gelap.
- Sesuaikan kata "poleng" di deskripsi `skins.js` bila tidak lagi cocok.
- Lulus bila baca buta menyebut sarung atau kain, bukan taplak, keranjang, atau anyaman.

**A4. `sarung_ujung`:** lihat (g).

**A5. Celah gelap ketiak kiri** (jahit bahuKiri m1/f1): tutup.

**A6. Pelat dudukan punggung**
- Beri tekstur anyam/rotan atau kecilkan, supaya tidak terbaca panel polos.
- Hilangkan bercak gelap di tepi rompi punggung.

**A7. Lengan kampret tidak "sosis".** Manset 2–2,5 cm di pergelangan dan 2–3 lipatan siku (tekstur/normal atau geometri ringan). Prioritas rendah.

## 4. Urutan dan jatah

**Urutan**
- Maung dulu, karena paling dekat lulus. Bila lulus, commit lebih awal; baru setelah itu Angklung.

**Jatah bangun** (bangun yang terbunuh tidak dihitung)

| Kostum | Bangun m1 | Bangun varian | Bangun final |
|---|---|---|---|
| Maung | 3 | 1 | 1 |
| Angklung | 4 | 1 | 1 |

**Cara iterasi**
- Di setiap bangun m1, lihat lembar sendiri lalu jalankan hanya uji yang terdampak. Uji penuh 4 varian hanya pada bangun final.

**Baca buta**
- Paling banyak 2 per kostum: satu di tengah iterasi (m1), satu final.
- Satu sub-agen sonnet tanpa `name`, hanya diberi path gambar.

**Bila jatah habis dan masih gagal:** berhenti, buat patch, dan laporkan. Jangan berputar.

## 5. Kriteria lulus G1c

**Pengukuran**
- Semua baris tabel §4 rancangan revisi berlaku, dengan perubahan (a), (c), (d), (g), (h) di atas.

**Daftar visual tambahan**

| Kostum | Lulus bila |
|---|---|
| Maung | tidak terbaca tong, huruf, atau topi/helm; golok terbaca dari ¾ kiri |
| Angklung | tidak botak/topi renang; angklung terbaca alat musik bambu; sarung terbaca sarung |

- Kedua daftar dinilai dari lembar (dilihat sendiri) dan dari baca buta.

**Bila lulus**
- Commit per kostum (R2.7).
- Lembar disimpan ke `.wt/_shots/2026-12-04/kostum-bundel/gerbang1c/` dengan isi §10 rancangan induk.

**Setelah itu (integrator)**
- Integrator menilai gerbang visual atas delegasi Steven, lalu menggabung ke branch `uji`.
- Steven melihatnya di toko (port 8765).

## 6. Yang tidak berubah

Hal berikut tetap seperti di brief G1b dan rancangan revisi:
- anggaran;
- berkas terlarang;
- port 8875/9375/9475;
- aturan repo (commit hanya di `wip/kostum-bundel`; tanpa merge, push, rebase, `?v=`, atau HANDOFF);
- larangan sub-agen selain baca buta;
- laporan tahan putus.
