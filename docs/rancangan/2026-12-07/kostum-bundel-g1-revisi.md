# Rancangan revisi G1 kostum bundel: `char_maung` + `char_angklung` (7 Des 2026, Fable; untuk eksekutor Opus di `.wt/kostum-bundel`)

R = `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN`. Induk: `R/.wt/_plans/2026-12-04/kostum-bundel.md` (dirujuk "§n"). Saya bekerja baca-saja: tidak membuat berkas apa pun, tidak membangun, tidak merender, tidak menyalakan server. **Semua angka geometri dan ΔE di bawah adalah perkiraan kecuali ditulis "diukur".**

## 1. Ringkasan

1. **Arahan "pangsi gelap dominan" tidak bisa lulus uji beda kriteria lama (keputusan d).** Maung v2 tetap sekitar 40 % hitam, 30 % jingga, 30 % kulit/aksen dari belakang. Bedanya dari G1 ada di bentuk dan mutu, bukan porsi warna. Buktinya di §3.1.
2. **Maung v2:** atasan hitam berlengan pendek (lapisan mhclo, lengan digulung), kain loreng bermotif tumpal sebagai selempang dan kain pinggul, iket hitam berpita, golok di pinggang belakang. Rompi hull, mantel, balut tangan, lis tengah, dan kancing dibuang.
3. **Angklung v2:** kampret putih tanpa kerah, rompi kain hijau, rambut geometri, dudukuy bersisi bawah terang, sarung poleng hijau-kuning, pikulan tiga angklung bertingkat menggantikan rak.
4. **Tidak ada unduhan baru.** Tiga lapisan dasar sudah ada di cache dan tercatat CC0 di `CREDITS.md`.
5. **Dua gerbang dini per kostum** menekan risiko gagal ulang: uji beda sesudah bangun m1 pertama (dengan tangga setel palet), lalu f1 sebelum poles.
6. **Margin uji beda tipis** pada pasangan terdekat (Batik, Tenun): perkiraan ΔE 15–19 dengan galat model ±3–4. Karena itu gerbang dini wajib.
7. **Yang perlu diputuskan integrator/Steven:** bila Maung tetap diinginkan gelap dominan, sub-aturan "(1−IoU) < 0,12 dan ΔE < 15" harus dikalibrasi relatif. Pasangan lama sendiri melanggarnya (kabut↔malam laga 0,086/11,8, diukur). Itu bukan rancangan utama.

## 2. Keputusan a–f yang dipakai

| | Dipakai | Catatan |
|---|---|---|
| a | Ya | Tabel §4. Uji beda tidak termasuk yang direlatifkan. |
| b | Ya | Angklung berlengan panjang tanpa manset. Sela pergelangan dibatasi angka Malam K0. |
| c | Ya | Dada Maung polos. Aturan tertulis di §3.2 butir 8. |
| d | Ya | Palet hex di §3.2 dan §3.3; 0 GAGAL untuk semua pasangan, bukan hanya Batik. |
| e | Ya | Lapisan `male_casualsuit02` (leher bulat), bagian `rambut` baru, sisi bawah dudukuy terang. |
| f | Ya | G2–G4 tidak dikerjakan; dampaknya di §8. |

## 3. Arah seni

### 3.1 Mengapa Maung tidak bisa gelap dominan

Sumber: topeng dan palet K0/G1 di `R/.wt/_stage/kb/beda/px/*.json`. Alat hitung saya mereproduksi tabel G1 (batik↔maung depan 0,117; tenun↔maung laga 0,084).

**Siluet.** Topeng sintetis = kepala dan badan bawah Maung G1 + badan atas berlengan dari Batik. Nilai (1−IoU) depan / belakang / laga:

| Lawan | Lengan panjang | Lengan pendek | G1 (diukur) |
|---|---|---|---|
| Malam | 0,100 / 0,095 / 0,107 | 0,122 / 0,118 / 0,125 | 0,131 / 0,127 / 0,133 |
| Batik | 0,083 / 0,081 / 0,093 | 0,108 / 0,107 / 0,113 | 0,117 / 0,116 / 0,121 |
| Merah Putih | 0,100 / 0,102 / 0,104 | 0,112 / 0,114 / 0,116 | 0,114 / 0,117 / 0,118 |
| Tenun | 0,089 / 0,093 / 0,095 | 0,078 / 0,083 / 0,084 | 0,079 / 0,085 / 0,084 |

Hampir semua di bawah 0,12, jadi kelulusan bergantung pada ΔE ≥ 15.

**Warna.** Model palet (hex → Lab render → k-means 3 seperti `kb-beda.js`) dikalibrasi ke G1 dengan galat ±3–4.
- Maung hitam berlengan panjang: ΔE vs Malam ≈ 13 / 17 / 12 dan vs Tenun laga ≈ 12. Hasilnya GAGAL.
- Di tampak laga semua kain gelap jatuh ke L ≈ 3–8. Untuk ΔE ≥ 15 vs Malam, lebih dari separuh punggung harus bukan gelap. G1 lulus vs Malam (18,9) karena ±66 % punggungnya jingga dan kulit.
- Krem/gading merapatkan Maung ke jarik krem Batik. Hitam kecokelatan merapatkannya ke cokelat tua Batik.

**Akibat rancangan:** hitam netral, jingga lebih jenuh, lengan bawah telanjang (kulit = nada terang), tanpa gading, emas hanya garis tipis.

### 3.2 Pendekar Maung v2

Palet final:

| Peran | Hex |
|---|---|
| Hitam pangsi (atasan, celana, kubah iket) | `#15161a` |
| Jingga maung (dasar kain) | `#dd5f14` |
| Belang | `#121214` |
| Emas kunyit (garis kelim, ≤ 8 % luas kain) | `#e3b23a` |
| Kulit epek / hulu golok | `#3a2416` / `#1b120c` |
| Kayu sarung golok | `#4a2f18` |
| Balut kaki (lurik) | `#1a1b20` + `#3a3b42` |
| Kuningan | bahan `gold` rough 0,38 |

Lapisan mhclo:
- `PK:rehmanpolanski_viking_pants`: persis G1, warna `#15161a`, ditambah `offset=0.004`.
- `SYS:male_casualsuit06 keep='top', delete='above_hip'`, `cloth('#15161a', weave=0.006, rough=0.9, k=0.0)`, `tris=2200`, `prio=1.15`. Ini atasan Tenun (tembus K0 diukur: lobi 0,09, padGap lulus).
- `k=0.0` wajib: tekstur sumbernya bersablon logo MakeHuman di dada dan punggung (saya lihat di berkas diffuse).

Meta: `seams=True`, `texq=80`, `hairline=(0.034,0.03)`, empat `hide*` True, `glove=None`, `pocket=None` lalu ukur, `skin_cut` bertulang (lihat K1b). Izin hijau `kepala,leher,lengan,kaki`.

Bagian BL:
1. **`iket` (tulis ulang).**
   - Kubah tertutup `t=0.010`, `datar=0.014`, kain hitam.
   - Pita datar setinggi 2,6 cm, menonjol hanya 4 mm, dengan lipatan 1,4 cm lebih tinggi di depan-kiri. Bahan loreng kecil.
   - Simpul pipih di belakang-kiri (θ 2,6) + dua ujung pipih 3,6 × 10 cm (1 rantai × 1).
   - **Tanpa pucuk tegak.** Pucuk G1 ditambah ekor di tengah belakang terbaca telinga dan ekor, risiko §2.7.
2. **`gulung_lengan` (baru).** `pelat_tungkai` diperluas ke tulang `'arm'`. Cincin `lilit=2` di ujung lengan baju (tinggi dicari dari verteks pakaian berbobot lengan terendah), y −0,4…+2,8 cm, `luar=True`, `lift=0.005`.
3. **`selempang_kain` (baru).** Turunan `selempang_polos` tanpa simpul dan ujung.
   - `_sash_loop((0.115,1.52,0),(-0.17,1.0,0))`, setengah lebar 0,062, `lift=0.014`, 5 kolom dengan tepi terlipat.
   - Wajah dengan y < 1,12 dibuang, jadi ujungnya terselip di tepi atas stagen.
   - Bobot `surface_w(B,'all',4)`.
   - Geometri lingkar ini sudah terbukti: Merah Putih lobi 0, Ondel 0,16 (diukur K0).
4. **`stagen`.** `lift=0.012` seperti G1. Kain `lurik('#17181d', col2='#e3b23a', period=0.035, duty=0.10)`, epek kulit, timang kuningan.
5. **`jarik` (kain pinggul).** `y_top=1.07, y_hem=0.70, n=6, seg_ys=[0.95,0.83,0.71], follow=('thigh','thigh'), off=0.022, tris=1300, tris_w=320`. Ditambah `jarik_dalam(y_top=1.03, y_knee=0.66)` hitam.
6. **Balut kaki ×2.** `pelat_tungkai(..., 'shin', S, 0.09, 0.21, lilit=4, n=12, luar=False)` seperti G1, bahan lurik hitam.
7. **`golok` (baru, turunan `keris_kecil`).**
   - Kaku `('near', (0, 1.06, zb+0.03))` di pinggang belakang, di luar epek.
   - Hulu di kiri-atas (+0,17; 1,115), ujung di kanan-bawah (−0,14; 0,975). Kemiringan ≤ 20° terhadap sabuk.
   - Sarung kayu 30 cm meruncing + 3 gelang kuningan + ujung kuningan; hulu tanduk 11 cm melengkung. ±260 segitiga.
8. **Aturan keputusan c.**
   - Tidak ada lis tengah, kancing, atau tali melintang.
   - Golok sejajar arah selempang (kiri-atas ke kanan-bawah), tidak pernah berlawanan arah.
   - Tidak ada dua pita atau batang yang berpotongan mendekati tegak lurus.

Tekstur baru `loreng_tumpal`:
- Gigi belang meruncing bergantian dari dua tepi kain (tumpal saling kait), sedikit melengkung, periode teratur.
- ±30 % gigi "ganda" (celah jingga di tengah). Tepi berbulu halus ala ikat.
- Dasar jingga bergradasi ke karat di pangkal gigi.
- Kelim = garis hitam + pita emas 1,2 cm + garis hitam.
- Tanpa bercak fbm besar: keteraturan membuatnya terbaca kain tenun, bukan kulit hewan.
- Kain pinggul memakai `q[:,0] × 16` (16 periode bulat di keliling, tidak putus di punggung), gigi 45–78 % tinggi kain, `tepi=0.022`.
- Selempang: periode 6 cm sepanjang pita. Pita iket dan gulungan lengan: periode 3–3,5 cm.
- Porsi jingga awal 0,68.

Pegas: sarung 12 + ujung iket 1 = 13 tulang.

Ciri kelas epik (5): iket berpita, selempang loreng, kain pinggul berpegas, golok (benda khas; hulunya keluar garis pinggul kiri), lengan gulung + balut kaki. Empat terbaca dari belakang.

Perkiraan: LOD0 ±15,9 rb, 4 varian ±3,2 MB.

### 3.3 Mang Angklung v2

Palet final:

| Peran | Hex |
|---|---|
| Kampret putih | `#eef0f2` |
| Rompi hijau daun bambu | `#5c8f2f` (col2 `#4a7a2a`) |
| Lis rompi anyam | `#d9c24a` |
| Sarung: badan / lajur / garis | `#3f7a34` / `#d9c24a` / `#17301c` |
| Bambu pikulan dan angklung | `#c9c24e` (belang `#9fb04a`, buku `#5a4a1c`, rongga `#3a2a12`) |
| Dudukuy atas | `#e3cf7a` / `#cbb55e`, celah `#8a6f2e` |
| Dudukuy bawah | `#d9c574` / `#c4ab58` |
| Lis rotan dan tali dagu | `#a8854a` |
| Komprang | `#14161a` |
| Rambut | `#17120f` |
| Sandal | seperti G1 |

Lapisan mhclo:
- Celana: seperti G1 dengan warna `#14161a`.
- `SYS:male_casualsuit02 keep='top', delete='above_hip'`, `cloth('#eef0f2', weave=0.008, rough=0.9, k=0.0)`, `tris=2400`, `prio=1.15`.
  - Kaus lengan panjang leher bulat: tanpa kerah, saku, atau kancing.
  - Atasannya hanya 2.408 segitiga, jadi tidak di-decimate. Peta normalnya datar.
  - Sudah dipakai Kabut di empat varian.
  - `k=0.0` wajib (logo di tekstur sumber).

Meta: `hideHair=True` tetap, `hairline=(0.034,0.03)` (G1 lupa memasangnya), `seams=True`, `pocket=None` lalu ukur, `skin_cut` bertulang. Izin hijau `kepala,leher,pergelangan,kaki`.

Mengapa rambut harus geometri: rambut bawaan game dimatikan `player.js` baris 1378 (`setGear('hair', me.helmet === 0)`) begitu pemain memungut helm. `hideHair=False` berarti botak lagi di laga, dan `player.js` terlarang disentuh.

Bagian BL:
1. **`rambut` (baru, pustaka bersama).**
   - Cangkang `tutup_kepala` `t=0.011`, tertutup di ubun-ubun.
   - Garis tepi: depan yc+0,050, samping yc−0,002 (telinga tetap tampak), tengkuk yc−0,095.
   - Tepi bergelombang halus ±3 mm (dua sinus, bukan gerigi) + dinding tebal.
   - Kaku ke kepala, ±360 segitiga.
   - Varian f: tambah cepol elipsoid di tengkuk (0; yc−0,075; zc−b−0,018).
   - Bahan `rambut` baru: helai sepanjang arah jatuh, pita kilap, rough 0,5.
2. **`dudukuy`.**
   - Param `alas=0.016` supaya duduk di atas cangkang rambut.
   - `miring=12` tetap (sudah lulus terhadap optik).
   - Muka bawah terang dengan param baru `anyam(ao=0.15)`. Bawaan 0,4 = perilaku lama.
   - Tali dagu polos terang r 3 mm, bukan lurik gelap.
3. **`rompi_hull` dengan param baru `ikut='luar'`.**
   - Jari-jari dari `_outer_ring` per baris, bobot `surface_w`. Rompi mengikuti permukaan kaus, tidak lagi menggembung seperti tempurung.
   - `y0=1.08, y1=1.47, buka=0.09, leher=1.34, t=0.005, ketiak=1.24, lengan=(0.72,1.6,2.3), nb=56`.
   - **Tanpa `potong_kanan`.** Lubang lengan dalam dan simetris menggantikannya, jadi tidak ada tepi tangga. Di x −0,14 tepi rompi ±y 1,30, di bawah daerah genggam 1,37–1,39.
   - Bahan `cloth('#5c8f2f', col2='#4a7a2a', weave=0.010)`, lis `anyam` kuning `sel=0.012`.
4. **`dudukan_punggung`.** `y0=1.26, y1=1.46, hw=0.06, tali='L', w=0.018, depan=1.30`, param baru `celah=0.007` (pelat di atas rompi). **Tanpa tali kanan**, jadi bahu kanan bersih (E4).
5. **`pikulan_angklung` (baru, pengganti `rak_angklung`).**
   - Satu galah bambu mendatar r 1,3 cm di y 1,50, x −0,15…+0,19, z = min(zb − 0,10; −0,265). Dua penyangga pendek ke pelat. Tanpa tiang samping dan palang bawah.
   - Tiga angklung bertingkat: tinggi 0,24 / 0,32 / 0,42 m, lebar 6,5 / 7,5 / 8,5 cm, pusat x −0,10 / 0 / +0,10 (E10).
   - Tiap angklung: rangka dua batang tipis + palang atas miring + tabung dasar + dua tabung bunyi berlidah serong.
   - Tabung punya dinding dalam gelap (rongga terlihat) dan cincin buku timbul.
   - Pegas 1 rantai × 1 tiap angklung: `stiff=22, damp=2.6, grav=0.6, slack=0.07, limit=18`. Slack G1 hanya 0,035, itu sebabnya ayun tak terlihat.
6. **`sarung_sampir`.** `y0=0.93, y1=1.10, lebar=0.14, panjang=0.34`. Bahan baru `kotak_sarung(cell=0.085)`: lajur lebar 40 % sel yang menggelap di persilangan, garis 7 mm.
7. `sandal` dan `gelang(sisi='L')` seperti G1. `kaos_dalam` dibuang (leher bulat tidak butuh).

Pegas: 3 + 2 = 5 tulang.

Ciri kelas epik (5): dudukuy, pikulan + angklung bertingkat (benda khas), rompi hijau, sarung poleng, rambut/cepol. Tiga terbaca dari belakang.

Perkiraan: LOD0 ±15,1 rb, 4 varian ±3,6 MB.

### 3.4 Perkiraan uji beda v2

ΔE model sesudah koreksi bias, urutan depan / belakang / laga:

| | Batik | Malam | Merah Putih | Tenun |
|---|---|---|---|---|
| Maung v2 | 19 / 18 / 15–17 | 19 / 23 / 18 | ≥ 26 | 26 / 26 / 16 |
| Angklung v2 | 16 / 17 / 15–18 | – / 20 / 17 | 19 / 22 / 17 | – / 29 / 23 |

- Maung v2 ↔ Angklung v2: 27 / 27 / 21.
- Pasangan lain lulus lewat siluet (≥ 0,13) atau ΔE ≥ 20.
- Terketat: Batik dan Tenun di tampak laga.

## 4. Tabel ambang §8 final

Butir yang tidak disebut tetap seperti §8 (gerak, segitiga, ukuran, muat, konsol, fungsi, polos).

| Metrik | Ambang final | Baseline (diukur K0/G1 kecuali ditandai) | Sifat |
|---|---|---|---|
| Tembus pose lobi, 4 varian × 11 senjata | ≤ 1,0 cm; dekat ambang → median 3 muat | v3 1,15; Batik 1,22 | Mutlak |
| Tembus maks | ≤ 1,9 cm | Malam 1,87; Tenun 1,84. Rimba 11,15 dikeluarkan (cacat satu senjata) | Relatif |
| Kombinasi > 1 cm | ≤ 14 | Batik 14; Rimba 14 | Relatif |
| Sel > v3 + 0,5 | ≤ 24 | Batik 24; Rimba 24. Kabut 326 dikeluarkan (tas dada konstan) | Relatif |
| Pistol / revolver / smg | ≤ 0,9 / 0,8 / 1,9 cm | Kabut 0,87 / 0,77; Malam smg 1,87 | Relatif |
| padGap lobi ar/dmr/shotgun | −1,2 … 3,1 cm | Batik m1 dmr −1,19; Ondel f2 ar 3,10 | Relatif |
| Kapsul darat | ≤ 7,0 cm | Batik 6,65 | Relatif |
| Kapsul kendaraan | ≤ 11,5 cm | Garuda 11,14; Batik 10,83 | Relatif |
| Kapsul udara / tiarap ke tanah | ≤ 3,0 / ≤ 2,0 cm | G1 lulus | Mutlak |
| Regang > 2,5× dan % > 1,8× | ≤ terburuk {Batik, Tenun} varian sama × 1,10 | **Belum ada, diukur di R0** | Relatif |
| Kamera: px titik bidik | ≥ v3 varian sama − 1 | v3 m1 39. **v3 f1 diukur di R0** | Relatif |
| Kamera: kotak tengah / tutupan | ≤ v3 varian sama / ≤ 3,97 % | v3 m1 2.051; Garuda 3,45 % | Relatif |
| Kulit hijau dekat + badan (4 varian) | Dekat 0 px. Badan ≤ 12 px/sudut tanpa gugus ≥ 6. Tidak boleh ada di badan, dada, ketiak, bokong | G1 gagal | Mutlak |
| Sela pergelangan (Angklung) | ≤ 126 px/sudut; letak dibuktikan foto | Malam 126; Batik 65 | Relatif (b) |
| Kulit hijau pose lobi (baru) | 0 gugus ≥ 6 px, 8 azimut × 4 varian | G1 tidak mengukur | Mutlak |
| Bolong | m1 ≤ 1.439, f1 ≤ 1.576; sudut > 150 px dijelaskan | Batik 1.199 / 1.313 + 20 % | Mutlak (tidak dilonggarkan) |
| Tempel (pelat, golok) | Diam median ≤ 0,8 dan p95 ≤ 1,5; semua pose min ≥ −0,3 dan p95 ≤ 2,0 cm | – | Mutlak |
| Kotak gelap | ΔL* ≥ 12, nada minor ≥ 15 %, kepersegian ≤ 0,88 | – | Mutlak |
| Uji beda, semua pasangan × 4 tampak | 0 GAGAL: D ≥ D min K0 (1,11 / 1,41 / 1,11 / 1,02) dan bukan (1−IoU < 0,12 dan ΔE < 15) | `dasar/ambang.txt` | Mutlak (d) |
| §2.8 + baca-buta | 0 butir rawan; 0 bacaan silang, salib, telinga, ekor, balaklava, botak | – | Mutlak |

Catatan butir kotak gelap:
- Maung diuji pada golok, kain pinggul, selempang. Angklung pada pikulan + angklung, pelat, dudukuy, rompi, sarung.
- `jarik_dalam` dan tali tipis dikeluarkan dari daftar karena tidak terbaca pemain.

Catatan butir kulit hijau:
- Jalankan dua kali: izin ketat menurut §3, lalu dengan `lengan` ditambah.
- Lari kedua harus 0 px. Selisih keduanya harus berada di pergelangan.

## 5. Langkah eksekusi

Variabel seperti §1 induk. Tambahan: `S2=$S/gerbang1b`, `G2=$R/.wt/_stage/kb-revisi`. Port 8875 / 9375 / 9475: periksa kosong dulu. `main` sudah maju ke `e291d58`: jangan rebase.

**R0. Persiapan (±30 mnt, tanpa commit)**
1. Salin aset G1 `char_maung/` dan `char_angklung/` ke `$G2/g1-aset/`. Simpan `git diff` ke `$G2/patch/g1-awal.patch`.
2. Garis dasar tambahan pada aset lama (peramban saja):
   - `kb-regang` Batik dan Tenun, m1 + f1.
   - `kb-kamera` v3 f1.
   - `kulit_hijau` + `kb-hijau` Tenun dan Kabut m1 (angka warisan kaus).
3. Hasil ke `$S/dasar/` dan tambahkan ke `ambang.txt`.

**R1. Pustaka K1b (±1,5–2 jam; commit kode saja)**
- `costumes.py`: `skin_cut` menerima elemen kelima opsional = tupel tulang dominan. Bawaan = perilaku lama.
- `costume_parts.py`:
  - `pelat_tungkai` menerima tulang `'arm'`.
  - `rompi_hull(ikut='hull'|'luar')`, `dudukan_punggung(celah=0.004)`, `dudukuy(alas=0.006)`, param `sarung_sampir`.
  - Baru: `rambut`, `selempang_kain`, `golok`, `gulung_lengan`, `pikulan_angklung`.
  - Tulis ulang `iket`.
  - **Hapus** `mantel_bahu`, `rak_angklung`, `kaos_dalam`, dan cabang `lis_tengah`, `ketiak_ikut`, `potong_kanan` (tidak pernah di-commit).
- `costume_tex.py`: baru `loreng_tumpal`, `kotak_sarung`, `rambut`; param `anyam(ao=)`; hapus `loreng_maung`.
- Regresi: bangun `char_batik m1` dan `char_garuda m1` ke `$G/regresi/C`. GLB dan tiga WebP harus byte-identik dengan repo.
- Commit: `Kostum bundel K1b: pustaka revisi G1 (…)`.

**R2. `char_maung` (≤ 6 bangun m1, ≤ 2 bangun varian, ≤ 2 final)**
1. Kode entri `COSTUMES` + `_maung` menurut §3.2. Bangun m1 `--sheet`. Lihat lembar Cycles: sablon logo tidak boleh berbayang di dada atau punggung.
2. **Gerbang dini A (uji beda):** `BARU=1 AMBANG=… kb-beda.sh` dengan 10 kostum lama + maung. Sasaran: pasangan ber-(1−IoU) < 0,125 harus ΔE ≥ 16,5. Bila kurang, naiki tangga ini (maksimum 2 bangun ulang):
   - (i) porsi jingga 0,68 → 0,76 (gigi lebih ramping);
   - (ii) celana `#15161a` → `#3a2012` → `#5a2a0c` (model: +2 vs Batik, +3 vs Malam);
   - (iii) `y_hem` 0,70 → 0,64.
3. m1: `kulit_hijau` + `kb-hijau` (dua izin) + pose lobi → `kb-bolong` → `lekuk_ukur` → `kb-tembus m1` → setel `pocket` (`--stage manifest`, ≤ 0,03) → `kb-kapsul` → `tempel_cek golok` → `gerak.js` → `kb-bagian` → `kb-kamera` → `kb-regang`.
4. **Gerbang dini B (f1):** bangun f1, ulangi hijau, tembus, bolong, kamera. f1 dan f2 adalah pembunuh G1.
5. Lihat `kb-lembar` + `kb-buta` dengan Read **sebelum** lanjut. Periksa daftar visual §6.
6. Final 4 varian `--sheet` → `kb-uji.sh` (tembus 704, hijau 4 varian) → `kb-muat` → `kb-fungsi`.
7. Lulus semua pemblokir → satu commit (tiga skrip, folder, `CREDITS.md`, satu baris `skins.js`). Gagal sesudah batas iterasi → tanpa commit aset, patch ke `$G2/patch/char_maung.patch`, lanjut R3, laporkan.

**R3. `char_angklung`:** urutan sama. Tangga gerbang dini A:
- (i) putih `#eef0f2` → `#e8edf3`;
- (ii) rompi lebih panjang dan rapat (`y0` 1,04, `buka` 0,07) dan lebih hijau `#4f9a2a`;
- (iii) bambu `#b9c04a`;
- (iv) sarung y 0,90–1,11.

Tambahan khusus Angklung: `tempel_cek dudukan_pelat` m1 dan f1; film gerak lari-belakang harus memperlihatkan ayun angklung.

**R4. Gerbang (±1 jam):** uji beda 12 kostum final, lembar `$S2`, `penilaian.txt`, lalu berhenti dan lapor.

**Baris `skins.js`** (ganti dua baris G1):
```js
C('char_maung', 'Pendekar Maung', 'epik', 'satwa', 'Iket hitam berpita loreng, pangsi hitam berlengan gulung, kain loreng maung terselempang di bahu kiri dan melilit pinggul, golok bersarung di pinggang belakang.', 0,
  { shirt: '#15161a', sleeve: '#15161a', pants: '#15161a', glove: '#c68c66', cuff: '#dd5f14', inner: '#e3b23a', gear: '#3a2416', pack: '#dd5f14' }, { costume: true, spring: true }),
C('char_angklung', 'Mang Angklung', 'epik', 'panggung', 'Dudukuy cetok anyam, kampret putih tanpa kerah berompi hijau, komprang hitam bersarung poleng hijau-kuning, dan pikulan tiga angklung bambu yang berayun di punggung.', 0,
  { shirt: '#eef0f2', sleeve: '#eef0f2', pants: '#14161a', glove: '#c68c66', cuff: '#d9c24a', inner: '#5c8f2f', gear: '#c9c24e', pack: '#d9c24a' }, { costume: true, spring: true }),
```

**Anggaran**
- `costumes/` 40,30 MB sekarang → ±40,1 MB sesudah revisi (plafon 55; per kostum ≤ 4,4 MB).
- Disk bebas 23 GiB (diukur).
- Waktu Blender ±1,1 jam per kostum.

## 6. Kriteria lulus gerbang 1 ulang

1. Semua baris §4 lulus untuk kedua kostum, pada varian yang ditentukan §8 induk.
2. Kelas epik §2.9 terpenuhi (daftar ciri §3.2 dan §3.3; tiap ciri ≥ 250 px).
3. Daftar visual Maung:
   - tidak ada bentuk silang atau "+" di mana pun;
   - iket terbaca kain kepala berpita, bukan helm, kupluk, telinga, atau kuncir;
   - tidak ada kulit dada atau ketiak pada 8 azimut pose lobi;
   - tepi kain rapi, gigi loreng teratur dan menyambung di punggung, kelim emas utuh;
   - golok terbaca golok di kamera laga.
4. Daftar visual Angklung:
   - kerucut dudukuy tampak dari depan dan wajah tidak terbingkai gelap;
   - rambut bervolume di pelipis dan tengkuk pada 4 varian;
   - kampret tanpa kerah, saku, atau kancing;
   - rompi simetris bertepi halus;
   - pikulan terbaca alat musik bambu (bukan tangga, kandang, atau pipa) dan ayunnya terlihat;
   - sarung terbaca sarung kotak besar, bukan taplak atau sabuk.
5. Baca-buta oleh sub-agen tanpa konteks, ditulis apa adanya.
6. Isi `$S2`: semua butir §10 induk, ditambah:
   - `banding-<id>.jpg`: baris atas potongan sel lembar G1 dari `gerbang1/<nama>.jpg`, baris bawah revisi pada kamera yang sama. Tampak: depan, ¾ kiri, belakang, kepala dekat, punggung dekat, laga.
   - `banding-tabel.txt`: angka G1 vs revisi per butir §4.
   - `beda-dini-<id>.txt`: hasil gerbang dini A beserta langkah tangga yang dipakai.

## 7. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| ΔE tipis vs Batik atau Tenun (terutama laga) | Gerbang dini A + tangga palet. Bila tetap < 15: perpanjang kain pinggul ke 0,60 (Maung), rompi sampai y 1,02 (Angklung) |
| Bahu kanan tipis di kaus lengan pendek: tembus bidik f1/f2 (pola Rimba) | `pocket=(0, 0.02–0.025)`. padGap dijaga dalam −1,2…3,1 |
| Tali bahu kanan rompi Angklung menggeser lekuk popor | `bahu=(0.028, 0.012)`, lalu `pocket` ≤ 0,03. Terakhir: rompi tanpa tali kanan |
| Kulit bokong atau paha tembus celana (f2, jongkok m2) | `skin_cut=[(0.36,1.03,0.30,-0.5,('hips','thighL','thighR','shinL','shinR'))]` + `offset=0.004`. Bila masih: offset 0,006 |
| Sela leher atau pergelangan `casualsuit02` lebih buruk dari Kabut | `kerah_leher` tipis sewarna kampret. Cadangan atasan: `male_casualsuit01` dengan pulau UV kerah dibuang (520 segitiga, pulau terpisah, diukur dari OBJ) |
| Hulu golok bersinggungan lengan kiri saat lari | Geser hulu ke x +0,14. Ambang kapsul darat 7,0 cm |
| Angklung berayun masuk punggung | Turunkan `slack` ke 0,05, atau mundurkan galah 2 cm (E3 masih longgar) |
| Rambut terbaca helm | Naikkan amplitudo tepi ke ±5 mm dan kontras helai. Terakhir: cangkang hanya di belakang telinga + cat `hairline` |
| Dudukuy dari depan masih gelap | `miring` 12 → 8 (ulang tembus sniper/dmr `bidikB`), atau tepi depan dipendekkan |
| Kain loreng terbaca gigi hiu | Kecilkan lengkung dan panjang gigi, perbesar porsi "ganda". Terakhir: belang lensa berpasangan |
| LOD0 Angklung > 17 rb | Pangkas rangka angklung (rantai tetap) dan `tris` rompi |
| Steven tetap menilai Maung terlalu jingga | Butuh keputusan kalibrasi sub-aturan uji beda (lihat ringkasan butir 7) |

## 8. Dampak ke G2–G4 (dicatat, tidak dikerjakan)

- **Uji beda:** kostum berlengan panjang + celana hampir pasti ber-(1−IoU) < 0,12 terhadap Batik, Malam, Merah Putih, dan Tenun. Jadi harus menang lewat warna, termasuk tampak laga (≥ ±50 % punggung bukan gelap). Rawan: Perak (hitam), Manta (nila tua), Punggawa (cokelat lurik vs Batik), Ranger (vs Gurun/Rimba). Jalankan hitungan palet + topeng sintetis **sebelum** membangun.
- **Lapisan:** `male_casualsuit02` adalah atasan tanpa kerah yang terbukti. `viking_tunic` (rencana Piring, Saudagar) berlapis ganda dan tanpa grup hapus; butuh `skin_cut` bertulang dan belum terbukti.
- **Hull:** cangkang `B.hull` di dada varian f adalah sumber tembus dan kulit G1. Pakai `ikut='luar'` untuk rompi Saudagar dan Cendrawasih.
- **Pustaka yang berguna lagi:** `rambut` (semua topi tidak rapat), `selempang_kain` (Piring, Punggawa), pola gantung ber-slack besar (lentera, katrol), pola `golok` (teropong).
- **Ambang:** tabel §4 berlaku untuk semua gelombang.

## 9. Belum diverifikasi

- Tidak ada yang dibangun atau dirender. Semua param BL baru adalah perkiraan dari baca kode.
- Model ΔE (galat ±3–4) dan topeng sintetis hanya penaksir. Pembagian luas per daerah dihitung tangan.
- Bentuk `casualsuit02` dan `casualsuit06` saya simpulkan dari tekstur dan kotak batas OBJ, tidak dari render. Belum diperiksa: jahit bahu, sela leher/pergelangan dengan tangan telanjang, peta AO berlogo atau tidak.
- Lisensi CC0 ketiga lapisan saya ambil dari baris `CREDITS.md`, bukan dari kepala `.mhclo`.
- Sebab gagal tempel m1 G1 (dugaan: pelat tertanam di rompi hull) belum dibuktikan.
- Cakupan grup hapus `viking_pants` di bokong belum diperiksa.
- Belum diuji: `rompi_hull(ikut='luar')`, `skin_cut` bertulang, `pelat_tungkai('arm')`, perilaku pegas `slack=0.07`.
- Warna lengan orang pertama Maung (hitam, padahal lengan bawah telanjang di kostum) belum dicek.
- Port 8875 / 9375 / 9475 belum dicek kosong.

## 10. Templat paragraf HANDOFF

```
## 7X. Kostum bundel Skin v2, gelombang 1 REVISI: char_maung, char_angklung (<tgl>, Opus, mesin Steven, Chrome headless), <status gabung>, cap `?v=<cap>`; gerbang visual Steven <BELUM/SUDAH>
Rancangan revisi Fable 7 Des 2026 (atas `.wt/_plans/2026-12-04/kostum-bundel.md`); keputusan a–f = bawaan integrator. Eksekutor di `.wt/kostum-bundel` (`wip/kostum-bundel`).
- **Commit**: K1 `9a18185` · skinFeatures `21f47da` · K1b `<h>` · char_maung `<h>` · char_angklung `<h>`.
- **Arah seni**: Maung = <ringkas>; Angklung = <ringkas>. Menyimpang dari "pangsi gelap dominan" karena uji beda (angka: <…>).
- **Ambang**: tabel relatif (rancangan revisi §4); garis dasar tambahan R0: regang Batik/Tenun <…>, kamera v3 f1 <…>.
- **Aset** (maung | angklung): LOD0/LOD1 · GLB/tekstur · 4 varian · tulang · pocket · lapisan (`casualsuit06` | `casualsuit02` + `viking_pants`).
- **§4** (G1 → revisi): tembus lobi/maks/>1 cm/sel/padGap · kapsul · tempel · hijau (dekat/badan/lobi) · bolong m1/f1 · regang · kotak gelap · kamera · gerak · muat · konsol.
- **Uji beda** (12 kostum): terdekat <pasangan, 1−IoU/ΔE/D>; GAGAL <0/…>; PERINGATAN <…>; langkah tangga palet yang dipakai <…>.
- **Baca-buta, §2.8, budaya**: <apa adanya>; bentuk silang: <tidak ada/…>.
- **Kekurangan jujur**: <per kostum>. **Belum diuji**: <…>.
- **Ukuran repo**: costumes <a> → <b> MB (plafon 55).
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1b/`. Keputusan Steven: <…>.
- **Belum dikerjakan**: G2–G4 (menunggu persetujuan G1); catatan dampak di rancangan revisi §8.
```

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/tools/blender/costume_parts.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/tools/blender/costumes.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/tools/blender/costume_tex.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/skins.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/kb-beda.mjs (baca saja; data topeng dan palet di `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb/beda/px/`)