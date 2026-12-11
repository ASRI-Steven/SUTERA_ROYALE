# Arahan integrator G2 kostum bundel: `char_ranger`, `char_layang`, `char_piring`, `char_gebyok` (9 Des 2026)

Dasar (tetap berlaku kecuali diubah di sini):
- Rancangan induk `.wt/_plans/2026-12-04/kostum-bundel.md`: §1 batas, §2 aturan bersama, §5.3–§5.6 lembar kostum, §6 katalog,
  §7 alat, §9 langkah per kostum, §10 gerbang, §11 risiko.
- Tabel ambang: §4 rancangan revisi `.wt/_plans/2026-12-07/kostum-bundel-g1-revisi.md`, dengan perubahan (a), (c), (d)
  arahan G1c `.wt/_plans/2026-12-08/kostum-bundel-g1c.md`.
- Pelajaran G1: `.wt/_plans/2026-12-07/laporan-kostum-bundel-g1b.md`, `.wt/_plans/2026-12-08/laporan-kostum-bundel-g1c.md`
  (termasuk bagian G1c-2).

Keputusan:
- Steven menyerahkan keputusan proyek ke integrator (8 Des, "atur aja the bestnya"). Semua bawaan tabel "Keputusan untuk Steven"
  1–10 rancangan induk diterima.
- **Commit per kostum di `wip/kostum-bundel` adalah permintaan Steven** (keputusan 5). Merge, push, rebase, `?v=`, dan HANDOFF
  tetap bukan urusan eksekutor.
- Dua kalimat `lobby.js` (keputusan 7) boleh, sebagai commit kecil sendiri bersama kostum pertama yang lulus.

## 0. Keadaan awal (diperiksa integrator 9 Des ±10.00)

- Worktree `.wt/kostum-bundel`, branch `wip/kostum-bundel`, HEAD `99ce2d7` (Maung `bb068b8` + Angklung `99ce2d7`, keduanya
  sudah digabung integrator ke `uji`). Tree bersih.
- `main` = `c56e9a2`. Sejak dasar `98d54b6` hanya `governor.js`, `main.js`, dan cap yang berubah. Jangan rebase/merge.
- Port 8875 / 9375 / 9475 kosong. Disk bebas ±29 GiB.
- `costumes/` 40,62 MB. Tambahan kumulatif 13 kostum bundel ≤ 55 MB (sekarang ±+7,3 MB); per kostum langka 3,6 / epik 4,4 MB.
- Ada sesi Claude lain di mesin ini (kerja Go, tanpa Blender/Chrome). Aturan mesin bersama tetap: satu Blender `-t 2` prioritas
  rendah, satu Chrome, `cdp park` saat diam.
- Keluaran antara G2: `$G3 = $R/.wt/_stage/kb-g2/` (sudah dibuat). Lembar gerbang: `$S/gerbang2/`. Skrip G1c/G1c-2 di
  `.wt/_stage/kb-revisi/sk/` dan `g1c/` boleh disalin ke `$G3` lalu diubah. Alat `_tools` diubah hanya dengan cadangan `*.asli`.
- Tidak ada pratinjau untuk Steven di port lain. Integrator yang menggabung ke `uji` (disajikan 8765).

## 1. Pelajaran G1 yang menjadi aturan G2 (wajib)

1. **Pola tidak seragam.** Semua motif berulang (sisik, blok, songket, ukir, pita) diberi variasi berbiji tetap, pola
   `loreng_tumpal(acak=…)` / `_tabel_gigi`:
   - jarak, ukuran, dan kemiringan bervariasi ±20–30 %;
   - tidak ada tiga unsur berturut-turut yang serupa.
   Lajur atau kisi seragam terbaca huruf, "MMMM", zigzag, tartan, atau taplak.
2. **Kepala tertutup penuh, kulit kepala tidak tembus.** Tutup kepala memakai `tutup_kepala(…, kulit=≥0,009)`; G1b ditembus kulit
   kepala sampai 10,7 mm. Rambut yang terlihat (tengkuk, cambang, cepol f) memakai `rambut(…, jumbai, cambang)` + tekstur
   `rambut(gelap=…)` cokelat berhelai, sorot ΔL ≥ 10, matte. Jangan hitam pekat polos: baca buta menyebutnya "botak/helm/topi
   renang".
3. **Kain pinggul A-line, gulungan pipih.**
   - `jarik(kembang=…, wiru=…)`: keliling kelim/atas ≥ 1,15, ada tumpang/wiru, pita emas kelim ≤ 0,8 cm.
   - Gulungan/sabuk kain dibuat pipih dan merapat ke badan (`sarung_sampir(gulung, pinggang, atas)` G1c-2), supaya tidak terbaca
     "tong" atau "ban".
4. **Benda ≥ 10×8 cm dua nada.** ΔL* ≥ 12, nada minor ≥ 15 %, kepersegian ≤ 0,88. Bahan polos gelap diberi kelim/lajur kontras
   (pelajaran rompi dan pelat Angklung G1c).
5. **Kelim cincin di betis/lengan** memakai `pelat_tungkai(…, satu_sisi=True)`, supaya tidak berduri ke kaki seberang (duri kelim
   komprang G1c).
6. **Bukaan dan rongga.** Rongga gelap yang terlihat lewat bukaan dibaca lubang/clipping. Beri bibir terang atau dinding sewarna
   (pelajaran tabung angklung).
7. **Tembus**: `kb-tembus.js` sudah menenangkan pegas per kombinasi. Run baku TANPA vest1 (`kb-uji.sh` G1c).
8. **Baca buta di tengah iterasi** (bangun m1 ke-2 atau ke-3), bukan hanya final. Kegagalan A1 Angklung baru ketahuan di final.
9. **Ambang relatif.**
   - (a) Kamera: kotak tengah ≤ nilai terburuk {v3, kostum terkirim} varian sama (f1 ≤ 2.007, m1 ≤ 2.051). Ambang px titik bidik
     dan tutupan tidak berubah.
   - (d) Uji beda: GAGAL hanya bila (1−IoU) < 0,12 DAN ΔE < 11,8, ditambah aturan D < D min.
   - Pembanding sekarang 12 kostum terkirim (10 lama + Maung + Angklung), dan tiap kostum G2 yang lulus ikut menjadi pembanding
     kostum G2 berikutnya.
10. **Lapisan terbukti**: atasan `male_casualsuit02` (tanpa kerah, berlengan panjang) dan `male_casualsuit06`. `viking_tunic` belum
    terbukti (berlapis ganda, tanpa grup hapus): paling banyak satu bangun m1 percobaan, lalu kembali ke `casualsuit02` bila
    jahit, tembus, atau kulit bermasalah.
11. **Hull dada varian f** adalah sumber tembus dan kulit di G1. Rompi dan pelat dada memakai `rompi_hull(ikut='luar')`.
12. **Wajah kepala dasar** dibaca "murung/topeng/wig" di semua kostum. Ini di luar lingkup, jadi bacaan buta tentang wajah tidak
    dihitung gagal.

## 2. Gerbang dini A: hitungan palet sebelum bangun pertama (wajib tiap kostum)

- Topeng sintetis + model ΔE (cara R2 langkah 2 rancangan revisi) terhadap semua pembanding §1.9, tiga tampak + laga.
- Sasaran: pasangan ber-(1−IoU) < 0,125 harus punya perkiraan ΔE ≥ 16,5 (ambang 11,8 + galat model).
- Bila tidak tercapai, naiki tangga warna di bawah. Paling banyak 2 bangun ulang untuk tangga. Warna di tangga hanya perkiraan;
  eksekutor boleh memilih warna lain asal arah dan konsepnya sama.

| Kostum | Pasangan rawan | Tangga (urut) |
|---|---|---|
| Ranger | Gurun (abu vulkanik + pasir), Rimba (hijau tua) | (i) kemeja khaki lebih hangat-terang ±`#c2ad7a`; (ii) celana pendek zaitun-cokelat tua ±`#4f4a2e`; (iii) tambah setangan leher hijau botol ±`#1f4a3a` yang terlihat dari belakang di bawah penutup tengkuk |
| Layang | Merah Putih, Ondel (merah) | (i) panel biru dominan di punggung dan lengan; (ii) panel kuning di bahu; layangan sendiri tetap empat warna |
| Piring | Ondel (merah-emas), Malam (gelap) | (i) lembayung lebih terang ±`#6a3282`; (ii) porsi emas songket naik |
| Gebyok | Batik (sogan-krem), Garuda (zirah putih-emas) | (i) linen lebih terang-dingin ±`#e2dccb`; (ii) jati lebih merah ±`#8e4f26`; (iii) ikat kepala dan sabuk nila ±`#2a3550` sebagai aksen |

## 3. Arahan seni per kostum (tambahan atas §5.3–§5.6 induk)

Tiap kostum punya daftar "kata gagal" untuk baca buta. Bila satu kata gagal muncul sebagai kesan utama sebuah potongan, butir itu
GAGAL. Kata gagal bersama untuk semua kostum: salib, huruf/tulisan, botak, helm (kecuali Gebyok yang memang berpelindung),
tong, kotak gelap.

### 3.1 `char_ranger` (langka)
- **Tongkat cagak** harus terbaca tongkat kayu bercabang, bukan senjata.
  - Kayu kering terang ±`#b08a55` dengan buku/kulit kayu, cabang Y 12 cm yang jelas di atas bahu kiri, ujung bawah tumpul.
  - Sling kulit cokelat tua. Tidak ada bagian logam atau hitam yang bisa terbaca laras.
- **Penutup tengkuk**: kain bernada beda dari topi, dengan kelim jahit. Tidak boleh terbaca rambut atau wig.
- **Topi**: tepi datar kaku, pita cokelat tua; tepi ≤ 0,22 m dari sumbu kepala (E6).
- **Pelindung sisik**: manik ±1,1 cm tidak seragam (aturan 1.1), zaitun + 10–15 % kuning pudar, tepi kulit. Tidak boleh terbaca
  rajutan atau kaus kaki.
- **Botol minum** superelips dua nada (badan + tutup) di pinggul kiri-belakang (E7).
- **Kaki**: lutut telanjang, gaiter, bot.
- **Kata gagal**: senapan, senjata api, panah, garpu, tombak, rambut panjang, wig. "Koboi/safari" diterima.
- **Kelas langka** (§2.9): ≥ 3 ciri, ≥ 1 terbaca dari belakang (tongkat, penutup tengkuk). Anggaran: LOD0 ≤ 16 rb; 4 varian
  ≤ 3,6 MB.

### 3.2 `char_layang` (epik)
- **Layangan**: belah ketupat berbusur.
  - Busur bambu melengkung di atas, dengan tali busur.
  - Panel miring empat warna dibatasi jahitan putih.
  - Rangka hanya di sisi dalam, tidak terlihat dari belakang. Tidak boleh terbaca salib (rawan 8).
- **Garis bidik E1**: bagian layangan di −X harus ≥ −0,34 pada Y 1,35–2,0. Geser pusat ke kiri (+X) atau persempit sisi kanan.
  Ukur dulu dengan `kb-kamera` memakai kotak sintetis seukuran bila perlu.
- **Ekor pita** (3 rantai):
  - kedip ≤ 2/dtk;
  - kapsul darat ≤ 7 cm, udara ≤ 3 cm;
  - warna pita beda dari panel layangan.
- **Bandana** penuh (aturan 1.2) + `goggle(dy=+0.055)` di dahi. Lensa tidak boleh terbaca mata kedua atau wajah.
- **Jaket panel `blok`**: blok besar tidak seragam (bukan papan catur), jahitan putih ≥ 8 mm, kisi ripstop halus.
- **Bawahan**: celana pendek di atas legging gelap.
- **Gulungan benang** di pinggul kiri-belakang: gelondong kayu dua nada dengan lilitan benang putih, bukan kotak gelap.
- **Kata gagal**: perisai, papan, sayap, tas, bendera, salib.
- **Kelas epik**: ≥ 4 ciri, ≥ 2 dari belakang (layangan, ekor pita), pegas terlihat (ekor).

### 3.3 `char_piring` (epik)
- **Tutup kepala per varian** (keputusan 9):
  - f: tengkuluk, dua ujung kain tumpul membulat (rawan 6);
  - m: saluak berlipat bertingkat.
  - Kata gagal kepala: tanduk, telinga, kelinci, setan, peci, topi koki, perban.
- **Atasan**: baju kurung lembayung berlengan panjang, sulam emas di leher, manset, dan kelim. Mulai dari `casualsuit02`, kecuali
  satu percobaan `viking_tunic` lolos (aturan 1.10).
- **Sesamping songket** selutut: A-line dengan wiru (aturan 1.3).
  - Songket = kisi belah ketupat emas ≥ 3 cm di atas marun, variasi kecil berbiji.
  - Tanpa bintang enam, salib, atau bulan sabit.
  - Kata gagal: taplak, tartan, karpet.
- **Salempang songket** lewat bahu KIRI (E4); pakai `selempang_kain` G1.
- **Piring**: dua piring porselen Ø 19 cm.
  - Putih dengan medali kobalt delapan kelopak dan lis emas; bibir piring terang.
  - Ditumpuk serong dalam ikatan kain di pinggang belakang (y ≥ 1,06), condong. Bukan dua cakram sejajar di bokong (rawan 5).
  - Kata gagal: CD, frisbi, perisai, roda, jam, bokong.
- **Kaki** telanjang: izin hijau mencakup kaki.
- **Kembar Ondel** (jubah bermotif emas): tampak belakang harus beda lewat piring dan salempang.

### 3.4 `char_gebyok` (epik)
- **Visor kerawang kayu**: kisi geometris dengan dua bukaan mata sungguhan, bilah ≥ 8 mm. Tidak berbentuk wajah (tanpa hidung,
  mulut, atau alis). Kata gagal: topeng hoki, wajah, tengkorak, kacamata hitam, kurungan.
- **Pelat dada jati berukir**:
  - potongan di sudut kanan-atas untuk popor (cek `padGap` dan tembus);
  - lis tepi lebih gelap dan 4–6 paku kuningan (dua nada).
- **Panel gebyok punggung** mengikuti lengkung punggung (rawan 10), mahkota kerawang condong ke belakang y 1,48–1,66, tidak
  melanggar E9. Kata gagal: pintu, papan, peti, lemari, tong.
- **Tekstur `ukir`**: sulur-daun 4–5 cm, tidak seragam (aturan 1.1), relief lewat normal + AO, puncak kilap lilin terang, celah
  gelap. Dari jarak lobi harus terbaca ukiran kayu, bukan bintik atau loreng (pelajaran "Kayon polkadot").
- **Pauldron kiri** dua lapis. Pelindung lengan bawah dan betis kayu (`satu_sisi=True` bila bercincin).
- **Ikat kepala** linen + jamang ukir kecil; kepala tertutup penuh (aturan 1.2).
- **Kembar Garuda dan Batik**: lihat §2.

## 4. Urutan, jatah, dan titik berhenti

**Urutan:** Ranger → Layang → Piring → Gebyok.

**BERHENTI setelah tiap kostum** (lulus → commit; gagal → patch), lalu akhiri giliran dengan laporan singkat. Integrator
menggabung kostum yang lulus ke `uji` (untuk dilihat Steven di 8765), lalu melanjutkan eksekutor lewat pesan untuk kostum
berikutnya.

**Jatah per kostum** (bangun yang terbunuh tidak dihitung):

| Kostum | Bangun m1 | Bangun varian | Bangun final | Baca buta |
|---|---|---|---|---|
| Ranger | 3 | 1 | 1 | 2 |
| Layang, Piring, Gebyok | 4 | 1 | 1 | 2 |

**Cara iterasi:**
- Tiap bangun m1: lihat lembar sendiri (Read), lalu jalankan hanya uji yang terdampak. Uji penuh 4 varian hanya pada bangun
  final.
- Baca buta: satu sub-agen `model: sonnet` tanpa `name`, hanya diberi path gambar dan `prompt-buta.txt`. Tidak boleh ada
  sub-agen/fork lain.

**Jatah habis dan masih gagal:** patch ke `$G3/patch/<id>.patch`, laporkan, berhenti. Jangan berputar.

## 5. Kriteria lulus

- Semua baris tabel §4 rancangan revisi, dengan perubahan (a), (c), (d) (lihat aturan 1.7 dan 1.9).
- §2.8 rawan salah baca: 0 butir. §2.9 kelas mutu terpenuhi.
- Daftar visual §3 dinilai dari lembar yang dilihat sendiri dan dari baca buta final: tidak ada kata gagal sebagai kesan utama.
- Ukuran: §8 induk dan §0 di atas.
- Konsol 0 di semua skenario; blokir tepat satu `console.warn`; fungsi (beli → pakai → Koleksi → ganti cepat → laga →
  rekan f1/m2/f2 → bundel muncul dengan harga = jumlah).
- Regresi pustaka: tiap perubahan pustaka bersama dibuktikan dengan bangun ulang `char_batik` m1, `char_garuda` m1, dan
  `char_maung` m1 yang identik byte dengan repo.

**Lulus:** satu commit per kostum. Isinya tiga skrip pustaka, folder kostum, `CREDITS.md`, dan satu baris `skins.js`. Pesan
mengikuti format §9.8 induk dan diakhiri baris `Co-Authored-By` sesi eksekutor.

**Baris katalog** mengikuti §6 induk. Deskripsi disesuaikan dengan apa yang benar-benar ada di model (mis. setangan leher
Ranger bila tangga (iii) dipakai).

## 6. Keluaran

- **Laporan bertahap** (ditulis tiap langkah, tahan putus): `.wt/_plans/2026-12-09/laporan-kostum-bundel-g2.md`. Isinya per
  kostum:
  - jejak tahap;
  - vonis dan commit;
  - tabel baris §4 (angka);
  - penyimpangan;
  - kekurangan jujur;
  - yang tidak diuji;
  - paragraf HANDOFF siap tempel (templat §13 induk).
- **Lembar**: `$S/gerbang2/` dengan isi §10 induk per kostum, `beda-tabel.txt` kumulatif, dan `penilaian.txt`.

## 7. Yang tidak berubah

- Berkas terlarang §1 induk.
- Tanpa flag/env uji di kode game. Koin lewat cuplikan `localStorage` `royale.profile.v1`.
- Tanpa DB, merge, push, rebase, `?v=`, atau HANDOFF.
- Satu Blender dan satu Chrome pada satu waktu.
- Bila butuh `rig.js` atau berkas terlarang lain: berhenti dan laporkan fungsi serta alasannya.

## 8. Antrean sesudah G2 (bukan lingkup arahan ini)

- Kerah leher Samudra (HANDOFF §56/§58: kerah berupa lempeng kotak bersirip).
- G3 (Perak, Kawah, Saudagar) dan G4 (legendaris).
- Tekstur wajah kepala dasar.
