# Arahan G4 kostum bundel (legendaris): `char_nakhoda`, `char_cendrawasih`, `char_punggawa`, `char_manta` (17 Des 2026)

**Status: DISETUJUI Jason 17 Des 2026 tanpa catatan.** Semua kolom "Usul" di §1 berlaku.

Dasar (tetap berlaku kecuali diubah di sini):
- Induk `docs/rancangan/2026-12-04/kostum-bundel.md`: §2 aturan bersama (§2.7 batas budaya, §2.8 rawan salah baca, §2.9 kelas mutu),
  §5.10–§5.13 lembar kostum, §6 katalog, §8 ukuran, §10 gerbang.
- Arahan G2 `docs/rancangan/2026-12-09/kostum-bundel-g2.md` §1 (aturan 1–12), arahan G3 `docs/rancangan/2026-12-11/kostum-bundel-g3.md`
  §1 (aturan 13–24).
- Ambang: §4 `docs/rancangan/2026-12-07/kostum-bundel-g1-revisi.md` + perubahan (a), (c), (d) `docs/rancangan/2026-12-08/kostum-bundel-g1c.md`.
- Laporan G3 `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md` (contoh kerja di mesin Jason) dan HANDOFF §85–§88.

Angka di dokumen ini adalah perkiraan kecuali ditulis "diukur".

## 0. Keadaan awal (diperiksa 17 Des)

- 9 dari 13 kostum sudah di main (`7be6aff`). Empat bundel G4 sudah terdaftar tetapi tersembunyi: `set_phinisi`, `set_cendrawasih`,
  `set_kayon`, `set_samudra`. Muncul sendiri begitu baris `char_…` dipasang; `bundles()` 17 → 21. Harga bundel 4.000 + 4.000 = 8.000.
- Ukuran `costumes/` diukur 63,78 MB = +30,5 MB dari dasar 33,3. Plafon tambahan 55 → sisa ±24,5 MB. Empat legendaris ≤ 5,0 MB = ≤ 20 MB: cukup.
- Lapisan baju keempatnya ada di cache mesin ini (diperiksa):
  - `bodysuit-2021` terbukti di Garuda; `skinsuit_2022`, `hood_1`, `hero_boots_3` terbukti di Samudra;
  - `male_casualsuit05` **belum pernah dipakai**. Bentuknya dilihat: jaket terbuka sepinggul berkelepak, kemeja dalam menyatu, empat saku depan.
- Patokan mutu dan biaya: Garuda, satu-satunya legendaris bermodel sekarang (diukur: LOD0 18.142, 4,67 MB, 18 ruas pegas).

## 1. Keputusan (kolom "Usul" yang berlaku)

| # | Keputusan | Usul | Alternatif |
|---|---|---|---|
| 1 | Kostum mekanis (layar terbuka, sayap manta membentang, kayon naik) | Statis terlipat + ayun pegas, sesuai bawaan keputusan 4 induk | Tahan G4 sampai penggerak mekanis dibuat (menyentuh `rig.js`, `player.js`, `main.js`) |
| 2 | Aura legendaris | Tanpa aura, sama dengan Garuda: `equipCostume` (`skins.js`) melepas aura begitu kostum bermodel terpasang. Konsekuensi: tampil lebih sepi daripada Warok dan Reaktor yang harganya sama | Aura tipis di atas kostum bermodel, sekalian untuk Garuda; perlu perubahan kode dan uji kinerja tersendiri |
| 3 | Urutan | Nakhoda → lembar dilihat Jason → Manta → Cendrawasih → Punggawa | Urutan induk: Cendrawasih, Punggawa, Manta |
| 4 | Batas lulus legendaris | Bila §2.9 gagal sesudah satu putaran revisi, kostum **tidak dirilis**; bundel tetap tersembunyi | Diterima dengan penyimpangan seperti epik |
| 5 | Jatah bangun final | 2 (G3 memberi 1; Saudagar memakai 3) | Tetap 1 |

Alasan urutan usul: Manta memakai tiga lapisan yang sudah terbukti dan tanpa kain pinggang, jadi paling kecil risiko teknisnya. Punggawa
terakhir karena paling berat: bidang kayon datar (aturan 13), kemiripan dengan Batik, dan kayon terhadap kendaraan.

## 2. Pelajaran G3 yang menjadi aturan G4 (lanjutan aturan 1–24)

25. **Foto dekat wajib sebelum bangun final**: 8 sudut per varian + pergelangan saat bidik. Lembar kecil menyembunyikan lubang tanjak, duri manset,
    celah rompi (Saudagar), dan lubang lengan baju (Perak).
26. **Muat ulang halaman sesudah tiap bangun** (`kb-env.sh muat`) sebelum memotret. Model lama tetap di memori dan fotonya menipu.
27. **Pergelangan**: lengan baju longgar ditutup `gelang_lengan` (cincin hanya dari lengan baju). Bibir ke arah tangan m ≤ 0,3 cm (1,4 cm disentuh
    lmg), f ±2 cm. Uji hijau pose `payung` sejak m1 dan f1 pertama, bukan di akhir.
28. **Logam terang = logam ≤ 0,45** (`flat`). Logam 1 terbaca gelap di laga (kerah, manset Perak).
29. **Pakaian hull** memakai `rompi_hull(halus=0.02)`. Bobot yang melompat melipat segitiga saat badan memuntir.
30. **Penutup atas topi kain** harus berupa permukaan tertutup dengan jatah segitiga cukup (tanjak: 600); penyederhanaan memakan titik puncaknya.
31. **Uji beda goyang ±1,3 ΔE antar-pengukuran** (diukur di Perak). Pasangan dalam jarak 2 dari batas diukur tiga kali, pakai nilai tengah.
32. **Warna jangan dinaikkan jenuhnya demi lolos uji beda** (Saudagar: "kostum maskot"). Naikkan beda lewat terang-gelap atau bentuk dulu.
33. **Sebab dicek sebelum memperbaiki**: warnai per bagian di game. Normal terbalik tidak tampak karena bahan dua sisi (§88).
34. **Bidang punggung legendaris**: §2.9 meminta ≥ 0,25 m² proyeksi, aturan 13 melarang satu bidang datar ≥ 0,25 m². Keduanya dipenuhi dengan
    memecah bidang: rongga, lapis, atau lengkung. Tidak ada satu bidang datar utuh > 0,15 m².

## 3. Kelas legendaris: arti "layak 4.000"

Syarat §2.9 induk tetap: ≥ 5 ciri siluet, ≥ 2 dari belakang, benda punggung ≥ 0,25 m², ≥ 3 kelompok pegas yang terlihat bergerak, ≥ 3 bahan berbeda
kilap, ornamen ≥ 3 cm berupa geometri. Ditambah:
- **Uji jajar**: lembar kostum baru di samping Garuda dan dua epik terbaik, kamera lobi dan laga. Satu pembaca buta ditanya "mana yang paling mahal?"
  tanpa diberi tahu harga. Lulus bila kostum baru tidak di bawah kedua epik.
- **Serasi bundel**: satu potret lobi dengan senjata pasangannya. Minimal dua warna atau bahan yang sama terbaca.

## 4. Gerbang dini A (cara G2 §2; ΔE ≥ 16,5 untuk pasangan ber-(1−IoU) < 0,125; ukur terhadap SEMUA 19 kostum)

Kolom "rawan" adalah dugaan, belum diukur.

| Kostum | Pasangan rawan | Tangga (urut) |
|---|---|---|
| Nakhoda | Merah Putih (jas terang + merah), Saudagar (tema dagang laut, merah), Angklung dan Gebyok (atasan krem) | (i) jas krem → gading hangat `#d8c79c` dengan kelepak cokelat jati; (ii) sarung merah → merah marun tua `#6e1a1c` berlajur gading; (iii) celana krem → biru laut tua `#26354a` |
| Manta | **Samudra** (tiga lapisan sama), Malam (gelap) | (i) perut putih diperluas sampai sisi badan; (ii) nila lebih tua `#141d42`, bintik cyan lebih besar; (iii) jubah diperlebar di bahu dalam batas E1. Sasaran khusus: (1−IoU) ≥ 0,20 atau ΔE ≥ 25 di tiga tampak |
| Cendrawasih | **Garuda** (bulu emas, lapisan sama), Piring (marun-emas), Saudagar (kuning-merah) | (i) surai kuning lemon `#f0cf3a`, bukan emas; (ii) ujung putih ≥ 25 % panjang; (iii) kerah zamrud diperlebar. Sasaran khusus: (1−IoU) ≥ 0,20 **dan** ΔE ≥ 25 terhadap Garuda |
| Punggawa | **Batik** (kain Jawa, cokelat), Perak (topi hitam tinggi, kain nila), Gebyok (cokelat + benda punggung) | (i) selempang kelir putih 13 → 16 cm; (ii) surjan cokelat → nila-abu berlurik gading; (iii) dodot nila → hijau tua `#1f3d33` |

## 5. Arahan seni per kostum (tambahan atas §5.10–§5.13 induk)

Kata gagal bersama: salib, huruf/tulisan, botak, kotak gelap, papan/pintu, kostum maskot. Aturan hitung: aturan 19.

### 5.1 `char_nakhoda` (bahari, `set_phinisi`)
- **Kesan dituju**: nakhoda kapal kayu Bugis-Makassar yang berwibawa. **Kata gagal utama: bajak laut/perompak**, kapten kartun, pelaut Eropa, koboi.
  Teropong + jas + sarung merah mudah jatuh ke sana, jadi: teropong kecil di pinggul belakang, tanpa sabuk gesper besar, tanpa bot tinggi, tanpa topi bertepi.
- **Passapu** (aturan 14, 30): lilitan kain terlihat, satu ujung runcing depan-kiri. Kata gagal: bandana bajak laut, topi koki, sorban.
- **Jas `male_casualsuit05`**: empat saku bawaannya berisiko "jaket lapangan/tentara". Ratakan sakunya (tekstur sumber `k=0`); bila masih terbaca, tutup
  dengan kelepak buatan dan kancing kuningan. Cadangan: `male_casualsuit01` + jas dari `rompi_hull`. Paling banyak satu bangun m1 untuk memutuskan.
- **Layar tergulung** = ciri utama punggung. Gulungan menggembung tak rata, enam ikatan, sudut kain menjuntai berayun. Kata gagal: karpet, tikar, payung,
  kasur gulung, peluncur roket. Ujung spar harus tampak sebagai kayu di kedua sisi.
- **Tali silang** searah dengan spar dari belakang (bahu kiri → pinggul kanan). Jangan berpotongan membentuk X/salib.
- **Bundel** dengan Layar Phinisi: papan jati, kuningan, tali rami, kanvas krem harus terulang di kostum.

### 5.2 `char_manta` (bahari, `set_samudra`)
- **Kesan dituju**: penyelam-ksatria bertema pari manta. Kata gagal: **Batman/kelelawar**, setan/tanduk, alien, kelinci/kucing, tabung selam.
- **Sirip kepala** melengkung ke depan-bawah (rawan 11), ujung tumpul, jarak dan arah tidak boleh tegak.
- **Jubah**: jubah gelap bersudut sangat rawan "Batman". Penangkalnya wajib: bintik putih-cyan besar di atas, sisi dalam putih tampak di tepi, ekor
  cambuk tipis, tepi bawah melengkung (bukan bergerigi).
- **Rawan 7**: ekor di ujung jubah, bukan di tulang ekor. **Tanpa regulator dan masker lebar** (rawan 1, 2).
- **Pegas**: lembar induk 9 ruas, tiga kelompok (sayap, ekor jubah, cambuk): tepat di batas §2.9, jadi ketiganya harus benar-benar terlihat bergerak.
- **Bundel** dengan Terumbu Raja: toska dan bintik. Aksen karang merah muda kecil di gesper boleh bila perlu.

### 5.3 `char_cendrawasih` (satwa, `set_cendrawasih`)
- **Batas budaya (ketat)**: kreasi tari panggung yang terinspirasi burungnya. Tanpa busana adat Papua, lukis tubuh, rumbai rumput, koteka, atau tombak.
  **Sebelum dipasang di toko, Jason melihat lembar khusus budaya.**
- **Kata gagal**: ayam, merak, **Garuda**, karnaval Brasil, penari kabaret, malaikat, sayap.
- **Kaskade surai** asimetris jatuh ke kiri-belakang, seperti air mancur dan bukan sayap. Tiga lapis beda panjang (rawan 12). Bahan non-logam.
- **Mahkota**: bulu rapat menutup ubun-ubun; tiga kawat ≥ 8 mm berkeping. Kata gagal: antena, mahkota putri.
- **Kedua jenis kelamin**: siluet sama, rompi tertutup; tanpa potongan terbuka.
- **Bundel**: marun → jingga-emas → putih + zamrud, sama dengan gradasi senjatanya.

### 5.4 `char_punggawa` (panggung, `set_kayon`)
- **Batas budaya**: kayon abstrak sulur-daun. Tanpa wajah Kala, hewan, gapura, atau tokoh wayang tertentu.
- **Kayon** = satu lembar 0,86 × 0,44 m, **melanggar aturan 34 bila dibuat datar utuh**. Wajib: delapan lubang daun ≥ 6 × 3 cm sungguhan, lembar sedikit
  melengkung, dua lapis berjarak, tepi emas 5 mm. Kata gagal: papan selancar, perisai, daun raksasa, pintu, nisan.
- **"Bintik emas"** (keluhan nyata pada senjatanya): sulur ≥ 8 mm, sedikit tetapi tebal.
- **Kuluk** 13 cm: kata gagal topi koki, fez, topi sulap. Lis emas + lengkung sisi.
- **Lentera blencong**: kuningan logam ≤ 0,45 (aturan 28), kaca ambar mengilap tanpa emisi. Kata gagal: botol, granat.
- **Uji tambahan**: kayon di mobil dan motor (sandaran, atap) sejak bangun m1 ke-2. Menembus atap → pendekkan ke 0,95 m, jangan diloloskan.

## 6. Jatah dan titik berhenti

| | Bangun m1 | Bangun varian | Bangun final | Baca buta | Revisi (maks 1 putaran) |
|---|---|---|---|---|---|
| Tiap kostum | 5 | 1 | 2 | 3 (m1 ke-2, varian, final) | m1 3 · final 1 · baca buta 1 |

- **Titik henti 1 — sesudah Nakhoda**: lembar (8 sudut + laga + jajar Garuda) ditunjukkan ke Jason sebelum kostum kedua dimulai. Satu kostum ini
  menentukan apakah legendaris statis terasa layak 4.000.
- Sesudah tiap kostum: lulus → gabung ke main menunggu persetujuan Jason; gagal → lapor, tidak dirilis (keputusan 4).
- **Waktu mesin** (diukur di Perak 17 Des): bangun 4 varian 8–9 menit, uji lengkap ±12 menit. Satu putaran penuh ±20 menit.

## 7. Tata kerja (mesin Jason)

- Cabang baru `wip/kostum-g4`, worktree `.wt/kostum-bundel` (jalur yang dipakai semua alat). Perkakas di `.wt/kb/` (di luar git).
- Satu Blender + satu Chrome berjendela lewat CDP; `kb-env.sh mati` saat selesai. BFF tidak dijalankan; tanpa DB; tanpa flag uji di kode game.
- Commit, push, dan merge hanya dengan persetujuan Jason. Sesudah digabung cabangnya dihapus: hanya main yang tersisa.
- Pustaka bersama: regresi `char_batik`, `char_garuda`, `char_maung` m1 identik byte; tambah `char_samudra` m1 sebelum Manta.
- Baca buta: satu sub-agen sonnet, hanya gambar + `prompt-buta.txt`.

## 8. Yang belum diverifikasi

- Pasangan rawan dan tangga warna §4: dugaan dari lembar, belum dihitung.
- Apakah saku `male_casualsuit05` bisa diratakan dan apakah `bodysuit-2021` menutup kaki.
- Pegas benda tegak (kayon) dan rantai 3 ruas (ekor cambuk): belum pernah dibangun.
- Ponsel dan GPU lemah tidak diuji sampai sekarang; legendaris adalah kostum terberat.
