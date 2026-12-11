# Laporan gerbang 1 ulang (G1b) kostum bundel: `char_maung` + `char_angklung`

Status: SELESAI 8 Des 2026 ±10.45 (eksekutor Opus lanjutan; eksekutor 7 Des terputus 17.37 karena Mac dimatikan). Kedua kostum GAGAL → tidak ada commit, hanya patch. G2–G4 tidak dikerjakan.

Rancangan: `.wt/_plans/2026-12-07/kostum-bundel-g1-revisi.md` (revisi) atas `.wt/_plans/2026-12-04/kostum-bundel.md` (induk). Worktree `.wt/kostum-bundel`, branch `wip/kostum-bundel` (HEAD `825ea8b`). Folder kerja `$G2 = .wt/_stage/kb-revisi/`. Gerbang `.wt/_shots/2026-12-04/kostum-bundel/gerbang1b/`; rincian semua angka ada di `gerbang1b/penilaian.txt` dan `gerbang1b/banding-tabel.txt`.

## 1. Vonis
- **`char_maung` GAGAL** (build `g1b-final`, 8 Des 09.52–10.08; jatah habis):
  - kamera f1 kotak tengah 1.620 > 1.389 (v3 f1);
  - kotak gelap golok @lobi-¾kiri: nada minor 9,9 / 7,8 % (< 15 %), karena dari sudut itu hanya hulu gelap yang terlihat;
  - tembus maks 6,14 cm (f2 sniper bidik) pada run baku. Nilainya bergantung isi run (0 bila dijalankan sendiri); sebabnya belum ditemukan;
  - daftar visual §6.3: kubah iket dibaca "topi atau helm kecil" dari belakang.
- **`char_angklung` GAGAL** (build `g1b-final1`, 8 Des 09.32–09.47; final ke-1 dari 2):
  - kamera f1 kotak tengah 1.804 > 1.389;
  - §2.8 + baca-buta (Mutlak): kepala belakang di bawah dudukuy dibaca "kepala botak hitam / topeng atau lubang";
  - gerak: kedip rantai bebas `sarung_ujung` 3,57 / 4,29 per dtk (batas 2);
  - daftar visual §6.4: rambut tanpa volume, pikulan dibaca pipa/rak dan ayunnya tak terlihat, sarung dibaca taplak.
- Semua baris §4 lain LULUS untuk keduanya. Uji beda 12 kostum: 0 GAGAL menurut aturan integrator, dengan 1 PERINGATAN kalibrasi (tenun↔maung laga).
- Koreksi atas laporan antara pagi ini: gerak Angklung sempat ditulis LULUS. Itu keliru. `sarung_ujung` dibuat dengan `add_chain` dan memakai follow thighL, jadi ia rantai bebas (batas 2/dtk), bukan `skirt_rig` (batas 8,6).

## 2. Hasil per baris §4 (G1 → G1b; ✓/✗ menurut ambang revisi)

| Butir | Maung G1 → G1b | Angklung G1 → G1b |
|---|---|---|
| Anggaran (LOD0 / GLB / 4 varian) | ✓ → 14.753–15.054 / 529–539 KB / 3,01 MB ✓ | ✓ → 15.392–15.560 / 598–604 KB / 3,56 MB ✓ |
| Tembus lobi / maks | 0 / 2,43 ✗ → 0,10 / **6,14 ✗** | 1,04 / 2,24 ✗ → 0,49 / 0,97 ✓ |
| > 1 cm · sel > v3+0,5 · pistol/rev/smg · padGap | 6 · 10 · 2,43/0/0,30 · ✗ → 1 · 1 · 0/0/0 · ✓ | 8 · 12 · 0/0/0,28 · ✗ → 0 · 1 · 0/0/0,28 · ✓ |
| Kapsul darat/udara/kendaraan/tiarap (m1) | 4,15/2,37/10,74/0,81 → 4,19/2,79/10,57/1,14 ✓ | 6,26/1,36/9,77/0 → 6,26/2,08/9,88/0 ✓ |
| Tempel (golok / pelat) diam med/p95; semua min/p95 | – → 0,50/1,25; −0,07/1,55 ✓ | 0,46/4,81; −3,19/4,82 ✗ → 0,71/0,90; 0,46/0,91 ✓ |
| Kulit hijau dekat / badan / lobi | ✗ → 0 / 0 / 0 ✓ | ✗ → 0 sesudah + lengan, sela ≤ 10 px ✓ |
| Bolong m1 / f1 | 953 / 2.218 ✗ → 1.226 / 1.089 ✓ | 924 / 1.030 → 822 / 1.377 ✓ |
| Regang m1; f1 | 239 / 3,77 % ✗ → 196 / 3,47 %; 175 / 2,78 % ✓ | 223 / 3,01 % ✗ → 157 / 2,62 %; 113 / 2,12 % ✓ |
| Kotak gelap | mantel ✗ → **golok ✗** | rak ✗ → ✓ |
| Kamera px · kotak m1/f1 · tutupan | 40/38 · 1.742/1.589 → 40/38 · 1.713 ✓ / **1.620 ✗** · 2,89 % | 40/39 · 1.975/1.886 → 40/38 · 1.921 ✓ / **1.804 ✗** · 3,22 % |
| Polos | 1,02/1,07 → 1,44/1,59 % ✓ | 5,39/5,19 → 4,67/4,42 % ✓ |
| Gerak | ✓ → ✓ (kedip skirt_rig 4,29 ≤ 8,6) | ✓ → **✗ kedip 3,57/4,29 (≤ 2)** |
| Muat median | 135 → 128 ms ✓ | 152 → 124 ms ✓ |
| Fungsi + konsol | ✓ → ✓ (blokir diulang dengan profil bersih) | ✓ → ✓ |
| Uji beda | GAGAL → 0 GAGAL, PERINGATAN kalibrasi tenun↔maung laga | GAGAL → 0 GAGAL |
| §2.8 + baca-buta (Mutlak) | salib, kuncir ✗ → tanpa salib/telinga/balaklava/botak ✓ ("ekor kain", lihat keputusan h) | balaklava, botak ✗ → **botak ✗** |
| Daftar visual §6.3 / §6.4 | → **iket dibaca topi/helm dari belakang ✗**, sisanya ✓ | → **rambut, pikulan + ayun, sarung ✗** |
| Ciri epik §2.9 (≥ 250 px) | ✓ → 5 ciri, 5 dari belakang ✓ | ✓ → 5 ciri, 5 dari belakang ✓ (hitungan) |

## 3. Commit
- G1b: TIDAK ada commit (keduanya gagal pemblokir, R2.7). HEAD tetap `825ea8b` (K1b, eksekutor 7 Des).
- Patch: `$G2/patch/char_angklung.patch` (3,1 MB: pustaka bersama + entri/aset Angklung), lalu `$G2/patch/char_maung.patch` (2,7 MB: golok + entri/aset Maung). Terapkan berurutan. Keduanya berlaku bersih di `825ea8b`, dan pohon hasilnya identik byte dengan worktree.
- Worktree tetap berisi perubahan yang belum di-commit: tiga berkas `tools/blender`, `skins.js`, `CREDITS.md`, dan dua folder aset. Akibatnya set_maung/set_angklung tampil bila worktree disajikan.
- Regresi pustaka: `char_batik` m1 dan `char_garuda` m1 dibangun ulang dengan kode G1b. Hasilnya identik byte dengan repo.

## 4. Penyimpangan (termasuk alat dan kalibrasi)
1. **Kalibrasi gerbang A (keputusan integrator 8 Des).** Uji beda GAGAL hanya bila (1−IoU) < 0,12 dan ΔE < 11,8; aturan D < D min tetap.
   - tenun↔maung laga 0,075 / 13,4 / D 1,02 menjadi PERINGATAN. D-nya tepat sama dengan D min laga 1,02.
   - Steven dapat mencabut aturan ini di gerbang visual. Bila dicabut, Maung juga GAGAL uji beda.
   - Aturan diterapkan lewat `$G2/sk/nilai-beda.py`; kb-beda tidak diubah. Label GAGAL di `beda-tabel.txt` masih memakai aturan lama alat.
2. Maung, param baru `keep_hand` di `cull_hidden`:
   - Bawaan False sama dengan perilaku lama; hanya `char_maung` memakai True.
   - Sebab: bolong f1 6.076, karena muka kulit punggung tangan ikut terbuang.
3. Maung, golok:
   - Sarung 26 cm (rancangan 30 cm); ujung (−0,12; 0,985), miring 15°, celah 0. Nilai ini dipilih lewat simulasi tempel (`$G2/sim/`).
   - Tempel jadi lulus, tetapi kotak gelap golok jadi gagal.
4. Pustaka: perbaikan bug normal cincin ujung golok (urutan t terbalik). Hanya Maung yang memakai golok.
5. Angklung, perubahan eksekutor 7 Des (a4) yang pertama kali diuji di `g1b-final1`:
   - `casualsuit02` 2.900 segitiga (rancangan 2.400);
   - pita kelim lengan `kelim_L/R`.
6. Angklung, jatah bangun:
   - Bangun final 7 Des 17.28 terputus, jadi tidak dihitung.
   - Sisa jatah (1 bangun m1, 1 varian, 1 final) sengaja tidak dipakai. Kamera f1 baru bisa lulus bila atasan diganti, dan perbaikan rambut/angklung/sarung butuh keputusan rancangan.
   - Maung: jatah habis (2 varian + 1 final).
7. Alat:
   - Tidak ada perubahan di `.wt/_tools` pada 8 Des.
   - Pembungkus dan alat selidik ada di `$G2/sk/` dan `$G2/sim/`.
   - Panel `tenun-maung-laga` dibuat dengan perintah magick yang sama dengan kb-beda.
   - `toko.jpg` dibuat dengan `kb-toko.sh`.
   - Polos Angklung diukur terpisah pada build yang sama.
   - Cetakan kapsul/regang dari alat masih memakai ambang G1; penilaian memakai ambang §4 revisi.

## 5. Kekurangan jujur
- **Maung:**
  - kubah iket hitam polos dan datar, dengan bercak cokelat-oranye di puncak (m1). Asal bercak belum ditelusuri, dan kubah ini dibaca topi/helm;
  - gigi loreng selempang terlalu seragam, sampai dibaca huruf W/M berulang;
  - jarik kaku seperti tabung saat diam;
  - tengkuk f1 gelap pekat;
  - dari ¾ kiri, golok tinggal hulu gelap;
  - siluet masih kembar dengan Tenun: kain selutut di atas celana, 1−IoU 0,062–0,133.
- **Angklung:**
  - rambut berupa pita hitam mengilap tanpa volume;
  - angklung menyatu dengan garis rompi dari belakang, dan ayunnya nyaris tak terlihat (ujung sarung berayun jelas);
  - poleng sarung dibaca taplak;
  - lengan kampret dibaca "sosis";
  - ada celah gelap kecil di ketiak kiri;
  - pelat dudukan cokelat terlihat polos;
  - kesan keseluruhan menurut pembaca buta: "terlihat murahan".
- **Keduanya:** tekstur wajah kepala dasar dikeluhkan kasar. Kepala ini sama di semua kostum, jadi di luar lingkup revisi.
- Tembus Maung 6,14 tidak terjelaskan.

## 6. Belum diuji
- Tumbang (pemain tetap 'drive').
- Untuk m2/f2: gerak, kapsul, tempel, bolong, regang, kamera. Polos dan ciri hanya diukur di m1.
- Sebab tembus Maung; asal bercak iket.
- Bot berkostum di laga, lengan orang pertama dari dekat, GPU/ponsel lain, permainan oleh manusia.

## 7. Keputusan untuk Steven
- (a) Ambang kamera f1 "≤ v3 f1 1.389". Semua kostum lama yang diukur melewatinya (1.405–2.007). Pilih: ambang relatif kostum terkirim, atau ganti atasan.
- (b) Golok Maung. Pilih salah satu: terangkan hulu, terima, atau ubah letak (letak lama gagal tempel).
- (c) Tembus Maung 6,14: anggap artefak alat, atau selidiki dulu.
- (d) Kalibrasi uji beda integrator: pertahankan atau cabut.
- (e) Arah seni:
  - Maung: kubah iket, loreng tak seragam, jarik;
  - Angklung: rambut bervolume, angklung lebih besar dan beda nada dari rompi, skala poleng.
- (f) Tekstur wajah kepala dasar.
- (g) `sarung_ujung` Angklung: buang follow, atau terima kedipnya.
- (h) Bacaan "ekor kain" pada iket Maung. Menurut saya itu bukan bacaan "ekor", tetapi perlu dipastikan.
- (i) Revisi lagi, atau lanjut G2.

## 8. Isi `gerbang1b/`
- **Lembar per kostum:** `maung.jpg`, `angklung.jpg` (4 varian × depan, ¾ kiri, kanan, belakang, ¾ belakang, ¾ atas, laga, kepala, punggung).
- **Lembar dekat dan pose:** `jahit-`, `pose-`, `popor-`, `buta-<id>.jpg`.
- **Film gerak:** `gerak/` (5 film per kostum, `.jpg` + `.webp`).
- **Fungsi dan toko:** `laga-`, `lobi-`, `bundel-<id>.jpg`, `toko.jpg`.
- **Uji khusus:** `kamera-<id>.txt`, `hijau-pergelangan-angklung.jpg`.
- **Uji beda:** `beda.jpg`, `siluet.jpg`, `beda-tabel.txt`, `beda-panel/` (15 panel).
- **Banding dan penilaian:** `banding-<id>.jpg`, `banding-tabel.txt`, `beda-dini-<id>.txt`, `penilaian.txt`.

## 9. Paragraf HANDOFF (templat §10; integrator yang menyalin)
```
## 7X. Kostum bundel Skin v2, gelombang 1 REVISI: char_maung, char_angklung (7–8 Des 2026, Opus, mesin Steven, Chrome headless), BELUM digabung (keduanya GAGAL, tidak di-commit), cap `?v=` tidak diubah; gerbang visual Steven BELUM
Rancangan revisi Fable 7 Des 2026 (atas `.wt/_plans/2026-12-04/kostum-bundel.md`); keputusan a–f = bawaan integrator. Eksekutor di `.wt/kostum-bundel` (`wip/kostum-bundel`).
- **Commit**: K1 `9a18185` · skinFeatures `21f47da` · K1b `825ea8b` · char_maung — (patch `.wt/_stage/kb-revisi/patch/char_maung.patch`) · char_angklung — (patch `…/char_angklung.patch`, terapkan lebih dulu).
- **Arah seni**: Maung = atasan hitam lengan gulung (casualsuit06), selempang + kain pinggul loreng tumpal jingga berkelim emas, iket hitam berpita loreng, golok bersarung di pinggang belakang, balut kaki, celana #3a2012; Angklung = dudukuy anyam bersisi bawah terang, kampret putih leher bulat (casualsuit02), rompi hijau lurik, sarung poleng hijau-kuning berujung pegas, rambut geometri, pikulan tiga angklung berpegas. Menyimpang dari "pangsi gelap dominan" karena uji beda (G1: batik↔maung depan 0,117/14,4, belakang 0,116/13,0 GAGAL).
- **Ambang**: tabel relatif (rancangan revisi §4); garis dasar tambahan R0: regang (Batik/Tenun × 1,10) m1 ≤ 218 / 4,17 %, f1 ≤ 237 / 3,71 %; kamera v3 f1 38 px / kotak 1.389. Kalibrasi integrator 8 Des: uji beda GAGAL hanya bila (1−IoU) < 0,12 dan ΔE < 11,8.
- **Aset** (maung | angklung): LOD0/LOD1 14.753–15.054 / 5.209–5.309 | 15.392–15.560 / 5.909–5.956 · GLB/tekstur 529–539 / 209–215 KB | 598–604 / 278–292 KB · 4 varian 3,01 | 3,56 MB · tulang 17 + pegas 13 | 17 + 5 · pocket null (pocketOf) | null · lapisan casualsuit06 + viking_pants | casualsuit02 + viking_pants.
- **§4** (G1 → revisi): maung tembus lobi 0 → 0,10, maks 2,43 → 6,14 ✗ (run baku, bergantung isi run), > 1 cm 6 → 1, sel 10 → 1, padGap ✗ → ✓ · kapsul ✓ · tempel golok ✓ · hijau ✗ → 0/0/0 · bolong 953/2.218 → 1.226/1.089 · regang ✗ → ✓ · kotak gelap mantel ✗ → golok ✗ · kamera f1 kotak 1.589 → 1.620 ✗ · gerak ✓ · muat 135 → 128 ms · konsol 0. angklung tembus lobi 1,04 → 0,49, maks 2,24 → 0,97 · kapsul ✓ · tempel ✗ → ✓ · hijau ✗ → ✓ · bolong ✓ · regang ✗ → ✓ · kotak gelap ✗ → ✓ · kamera f1 kotak 1.886 → 1.804 ✗ · gerak ✓ → ✗ (kedip sarung_ujung 3,57/4,29) · muat 152 → 124 ms · konsol 0.
- **Uji beda** (12 kostum): terdekat tenun↔maung laga 0,075/13,4/1,02; GAGAL 0 (G1: 7); PERINGATAN kalibrasi 1, D < P25 14; tangga palet maung (i) porsi 0,76 + (ii) celana #3a2012 + (iii) kelim 0,60, angklung tidak memakai tangga.
- **Baca-buta, §2.8, budaya**: maung = "kostum macan / pendekar bertema harimau"; kubah iket = topi/helm dari belakang, loreng = huruf W/M, jarik = tong; angklung = "petani bercaping"; kepala belakang = botak hitam/lubang, bambu = pipa/rak, sarung = taplak, "terlihat murahan"; bentuk silang: tidak ada (tanda + G1 hilang).
- **Kekurangan jujur**: maung — iket datar + bercak di puncak, loreng seragam, golok tinggal hulu dari ¾ kiri, kembar siluet Tenun; angklung — rambut pita hitam, angklung tak terbaca dan ayun tak terlihat, poleng = taplak, kedip ujung sarung. **Belum diuji**: tumbang, m2/f2 sebagian, sebab tembus maung.
- **Ukuran repo**: costumes 33,27 → 39,85 MB (plafon 55).
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1b/`. Keputusan Steven: (a)–(i) di `penilaian.txt`.
- **Belum dikerjakan**: G2–G4 (menunggu persetujuan G1); catatan dampak di rancangan revisi §8.
```

## 10. Lingkungan
- Hanya port 8875, 9375 dan 9475 yang dipakai, dan ketiganya dimatikan di akhir dengan `kb-env.sh mati`. Port 8765 dan folder repo utama tidak disentuh.
- Blender hanya dijalankan satu proses dalam satu waktu.
- Baca buta: satu sub-agen sonnet per kostum, tanpa `name`, hanya diberi path gambar.

## Lampiran A. Catatan penyelidikan Maung (8 Des, alat dan setelan sama, Chrome 9375/9475, Ultra)
- Bolong f1 6.076 (ambang 1.576). Pembanding berlapisan sama Tenun f1 (casualsuit06, lengan telanjang, kostum terkirim) = 3.932 dengan alat yang sama. Batik f1 1.316.
  - Sumber: lubang di punggung tangan (bukan lipatan genggam). Pada pose diam TANPA senjata pun magenta tampak (Maung 1.714, Tenun 1.295): `cull_hidden` membuang muka kulit punggung tangan karena di pose diam Blender tangan terselubung kain pinggul longgar (bagian buatan; Maung off 2,5 cm, Tenun 3 cm). Batik (jarik bawaan) 0 px di tangan.
  - Tanpa segitiga zona tangan (bobot tangan ≥ 0,05): Maung f1 1.191, Tenun f1 782 → sisa khas kostum di bawah ambang.
  - Perbaikan: param baru `keep_hand` (bawaan False = perilaku lama) di `cull_hidden`; `char_maung keep_hand=True`.
- Kamera f1 kotak tengah: Maung 1.617; v3 f1 1.390. Kostum terkirim, muat yang sama: Tenun 1.518, Rimba 1.472, Garuda 1.526, Batik 1.687, Malam 2.007, Samudra 1.405 → SEMUA kostum lama melewati "≤ v3 f1". Sembunyikan iket −2, gulung −12, selempang −52 px → tidak bisa ≤ 1.389 tanpa mengganti atasan rancangan.
- Tembus maks 6,16 cm (f2 sniper bidik) dari uji akhir 7 Des TIDAK terulang: f2 terpisah 0,91 (pdw rl30); sniper 4 varian × 16 pose: Maung < v3; uji penuh 2.112 kombinasi ulang: Maung maks 0,91 (f2/pdw/rl30), >1 cm 0, sel 3, sniper bidik f2 = 0. Pembanding K0: semua kostum sniper bidik f2 ≤ 0,45.
- Tempel golok (uji akhir 7 Des): m1 semua pose min −0,35 (lari6; ambang ≥ −0,3) GAGAL; f1 diam p95 1,69 (ambang ≤ 1,5) GAGAL. Sebab: ujung sarung di atas jarik (di bawah tepi stagen) dan mulut sarung di lengkung pinggul. Simulasi di peta kedalaman LOD0 (sim/peta_alas.js + sim/golok_sim.py, cocok dengan alat ±0,1 cm kecuali ujung) → golok 26 cm, ujung (−0,12; 0,985), miring 15°, celah 0: p95 ±1,2, median ±0,57, min > 0.
- Bangun varian f1 `g1b-v1` (jatah varian 2/2, keep_hand + letak golok baru): hijau dekat/badan/lobi 0; bolong 1.090 (maks 159 lari0 180 = kelim celana di pergelangan kaki); kapsul darat 3,12 / udara 0,86 / kendaraan 9,45 / tiarap 0,38; regang >2,5× 175, >1,8× 2,778 %; konsol 0. Tempel f1 masih GAGAL: diam p95 1,64, semua pose p95 maks 2,02.
  - Sebab sisa: cincin kuningan ujung sarung (`tp` di `costume_parts.golok`) dibangun dengan urutan t turun (0,07 → 0,03) sehingga normalnya menghadap ke dalam; alat memilih verteks bernormal "menghadap badan" = sisi LUAR cincin (+1,1–1,4 cm). Bug geometri, bukan letak.
  - Perbaikan: urutan t naik (0,03 → 0,07) dan tutup ujung dari titik ujung ke cincin, seperti sarung. Hanya Maung memakai golok.
  - Simulasi pose (sim/tempel_sim.js = tempel_cek.js dengan golok maya, bobot kulit verteks golok terbangun, wdiff 0): diam median 0,51–0,56 / p95 1,19–1,26; semua pose min −0,07…−0,08, p95 maks 1,50–1,55 untuk m1/f1/m2/f2 → lulus bila build final sesuai simulasi.
- Tembus 8 Des sesudah build `g1b-final`: 6,14 di run baku kb-uji; 6,12 diulang dengan perintah sama di halaman segar; 6,07 untuk "maung,vest1" f2. Nilainya 0 untuk tampilan maung saja, kombinasi tunggal, sniper saja, dan opsi `pts`. Sebab belum ditemukan (rincian di `gerbang1b/penilaian.txt`, bagian TEMBUS).
