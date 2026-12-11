# Arahan integrator G3 kostum bundel: `char_perak`, `char_kawah`, `char_saudagar` (11 Des 2026)

Dasar (tetap berlaku kecuali diubah di sini):
- Rancangan induk `.wt/_plans/2026-12-04/kostum-bundel.md`: §1 batas + berkas terlarang, §2 aturan bersama (§2.7 batas budaya,
  §2.8 rawan salah baca, §2.9 kelas mutu), §5.7–§5.9 lembar kostum, §6 katalog, §7 alat, §8 ukuran, §9 langkah, §10 gerbang, §13 templat.
- Arahan G2 `.wt/_plans/2026-12-09/kostum-bundel-g2.md`: §1 (pelajaran G1 = aturan 1.1–1.12), §2 (gerbang dini A), §4 (cara iterasi,
  berhenti per kostum), §5 (kriteria lulus), §6 (keluaran), §7 (yang tidak berubah). Semua tetap wajib.
- Tabel ambang: §4 `.wt/_plans/2026-12-07/kostum-bundel-g1-revisi.md` + perubahan (a), (c), (d) `.wt/_plans/2026-12-08/kostum-bundel-g1c.md`.
- Laporan G2 `.wt/_plans/2026-12-09/laporan-kostum-bundel-g2.md` (Ranger G2c, Layang revisi, Piring + revisi, Gebyok): contoh cara kerja,
  keputusan integrator, dan skrip `$G3/sk/*-piring.sh` / `*-gebyok.sh` yang bisa diklon.

Keputusan:
- Steven (11 Des): "lanjut gausah ditahan" → G3 jalan tanpa menunggu gerbang G2. Steven tetap bisa melihat tiap kostum di 8765 sesudah
  integrator menggabungnya ke main.
- Anggaran ukuran: plafon 55 MB adalah **tambahan** kumulatif alur di atas 33,3 MB (keputusan 2 induk: +±48 MB perkiraan). Label
  "kumulatif costumes/ … (plafon 55)" di `kb-ukuran.sh` adalah total folder; yang dibandingkan dengan 55 adalah selisihnya
  (sesudah Piring +17,0 MB untuk 5 kostum). Per kostum tetap langka ≤ 3,6 / epik ≤ 4,4 MB.

## 0. Keadaan awal

- Worktree `.wt/kostum-bundel`, branch `wip/kostum-bundel`. Mulai G3 dari HEAD sesudah Gebyok (commit Gebyok atau, bila Gebyok
  gagal dan ditunda, patch Gebyok sudah disimpan dan worktree dikembalikan bersih ke HEAD oleh integrator).
- Keluaran antara: `$G3 = $R/.wt/_stage/kb-g2/` (tetap; subfolder per kostum `perak/`, `kawah/`, `saudagar/`). Lembar gerbang: `$S/gerbang3/`.
- `.wt/_shots` sempat dikosongkan 11 Des ±10.47 (pembersihan disk, bukan alur ini). `dasar/ambang.{txt,json}` sudah dibangun ulang
  dengan nilai beku. Bila alat butuh berkas dasar lain yang hilang, bangun ulang dari repo/nilai beku dan catat.
- Port 8875 / 9375 / 9475. Integrator memakai 8830 / 9330 / 9430 untuk uji di main; jangan disentuh.

## 1. Pelajaran G2 yang menjadi aturan G3 (wajib, tambahan atas aturan 1.1–1.12 G2)

13. **Benda punggung besar jangan satu bidang datar polos.** Satu bidang ≥ ±0,25 m² yang datar atau hampir datar terbaca "papan/pintu"
    (Layang putaran 1, Gebyok m1b). Pecah bidangnya (belahan, dua pelat, rongga), beri lengkung yang mengikuti punggung, dan buat dua nada
    dengan tepi terang. Ukur dari potongan belakang laga (kamera yang paling sering dilihat pemain).
14. **Tutup kepala kain: lipatan, lilitan, atau simpul harus terbaca.** Kubah polos licin terbaca "helm/kap mobil" (tengkuluk Piring
    putaran 1). Bahan matte, ada kelim atau lilitan serong, dan simpul atau ujung kain bila konsepnya kain. Rambut boleh tampak di tengkuk.
15. **Panel kain persegi menjuntai di tengkuk** terbaca "handuk/serbet/tirai" (tirai Ranger, ekor tengkuluk Piring). Bila perlu tirai
    tengkuk (Kawah), sempitkan ke bawah, ujung membulat, kelim/jahitan kontras, dan nada beda dari helm.
16. **Benda terselip di pinggang/sabuk** terbaca "menyembul/tertancap" bila tidak ada pembungkus yang tampak (piring Piring). Tampakkan
    kantong, jaring, tali, atau lipatan kain yang memegangnya.
17. **Manset dan punggung tangan**: kulit di mulut manset saat bidik menghasilkan hijau (Layang m1c, Piring m1a/m1b). Pola lulus:
    `manset_tangan(baris=9, …)` menutup ±3 cm ke punggung tangan (m); f ±1,5 cm.
18. **Gerbang dini A terhadap SEMUA pembanding**, bukan hanya pasangan yang diduga. Gebyok ternyata paling dekat Merah Putih, bukan Garuda.
19. **Aturan hitung baca buta**: kata gagal dihitung hanya bila menjadi kesan UTAMA sebuah potongan, atau muncul di ≥ 2 potongan/ringkasan.
    Perumpamaan untuk benda yang sudah dikenali benar tidak dihitung. Wajah kepala dasar di luar lingkup (aturan 1.12).
20. **Kapsul paha (rig IK)** ≤ median 12 kostum: m1 jongkok 6,49 / mendarat 4,58; f1 jongkok 3,92 / mendarat 3,74.
21. **Tembus**: uji paritas `kb-tembus.js` bisa positif palsu di depan kain selembar yang terbuka (Piring m2/pdw/rl30). Sel yang mencurigakan
    didiagnosa dengan sinar (salinan `$G3/alat/tembus-bagian.js`); keputusannya artefak atau bukan ada di integrator.
22. **E6** diukur terhadap sumbu kepala dasar (`e6_sumbu.mjs`).
23. **Regresi pustaka**: `char_batik`, `char_garuda`, `char_maung` m1 identik byte, ditambah m1 tiap kostum G2 (ranger/layang/piring/gebyok)
    yang memakai fungsi bersama yang diubah.
24. **Pembanding uji beda** = 12 terkirim + Ranger + Layang + Piring + Gebyok (bila Gebyok di main) + kostum G3 yang sudah lulus.

## 2. Gerbang dini A per kostum (cara G2 §2; sasaran ΔE ≥ 16,5 untuk pasangan ber-(1−IoU) < 0,125; ≤ 2 bangun ulang tangga)

| Kostum | Pasangan rawan (dugaan; tetap ukur semua) | Tangga (urut) |
|---|---|---|
| Perak | Malam (hitam), Merah Putih (lapisan jas sama), Gebyok | (i) porsi perak terang ≥ 30 % piksel (kerah kipas, filigri tutupan ≥ 50 %, garis sarung ≥ 1,2 cm, manset); (ii) beskap hitam → arang kebiruan ±`#1e2230`; (iii) sarung berwarna dasar kedua (nila tua ±`#26305a` atau marun tua) bergaris perak |
| Kawah | Samudra (wajah tertutup + tabung), Kabut (lapisan sama) | (i) foil lebih hangat + noda belerang kuning ≥ 8 % piksel; (ii) tabung kobalt lebih terang ±`#2f6fd0` + selang jingga lebih tebal; (iii) helm kuning belerang ±`#d9a521` |
| Saudagar | Merah Putih, Ondel, Piring, Layang (merah) | (i) rompi merah fuli → jingga-merah ±`#b8401e`; (ii) kemeja kunyit lebih kuning ±`#e0a82a` dan lebih luas terlihat; (iii) celana cokelat pala lebih hangat ±`#6a4226` |

## 3. Arahan seni per kostum (tambahan atas §5.7–§5.9 induk)

Kata gagal bersama: salib, huruf/tulisan, botak, helm (kecuali Kawah), tong, kotak gelap. Aturan hitung: aturan 19.

### 3.1 `char_perak` (epik, kriya, `set_perak`)
- **Kerah kipas** (rawan 9): bilah berlekuk, condong ke belakang 20°, terbuka di bawah tengkuk. Dari belakang tidak boleh berupa cakram
  bulat utuh di belakang kepala; dari depan tidak boleh menutupi telinga sampai terbaca kerah berdiri tinggi.
  - Kata gagal kerah: halo, cakram, piringan, matahari, **vampir/drakula** (beskap hitam + kerah tegak tinggi), sayap, ekor merak.
- **Filigri** tekstur baru: daun 6–8 cm berelief kawat, tutupan perak ≥ 50 %, logam 1, kasar 0,25. Tanpa lubang renda kecil
  (lubang ≥ 2 cm atau tanpa lubang). Dari jarak lobi harus terbaca perak berukir, bukan bintik atau renda kain.
- **Kopiah + jamang**: jamang perak berpuncak 6,5 cm terbaca perhiasan dahi (diadem), bukan tanduk/unicorn. Kopiah polos tanpa lambang
  (§2.7). Kata gagal kepala: tanduk, unicorn, mahkota mainan.
- **Bros + rantai saku**: dua nada, rantai melengkung ke saku; tidak terbaca borgol atau kalung anjing.
- **Sarung pendek bergaris perak** (aturan 1.3: A-line + wiru), timang perak.
- **Bundel `set_perak`** serasi dengan badan gun_perak (Perak Filigri M5, sesudah perbaikan §76 butir 10: perak terang, filigri bukan pusaran).

### 3.2 `char_kawah` (epik, alam, `set_ijen`)
- **Helm bertepi + pelindung muka penuh** kaca ambar-gelap memeluk pipi, lampu kepala berlensa biru muda. Kata gagal: **astronot**, penyelam,
  robot, alien, kepala botol, tanpa wajah. Pelindung muka harus menampakkan sorot kaca (dua nada, pantulan), bukan bidang hitam rata.
  "Helm" BUKAN kata gagal untuk Kawah.
- **Tirai tengkuk**: aturan 15.
- **Baju tahan panas** foil berkuilt wajik 7 cm, logam 0,85, kasar ≥ 0,38 (tidak memutih di matahari; cek di lembar laga siang).
  Noda belerang kuning non-logam di manset, lutut, bot.
- **Tabung gas kobalt** mendatar di pinggang belakang: dua nada + tutup + tali (rawan 3). Tidak boleh terbaca tabung selam (kembar
  Samudra): tegak dilarang, mendatar wajib, warna kobalt bukan kuning.
- **Gulungan selang** jingga-hitam 3 lilit di punggung kiri-atas + nozel berayun (pegas). Kata gagal: ular, ban.
- **Kantong jaring** berisi bongkah belerang kuning (aturan 16: jaring tampak).
- **Tanpa lidah api.** Bundel `set_ijen` serasi dengan badan gun Api Biru (kobalt + lensa membawa tema biru).

### 3.3 `char_saudagar` (langka, bahari, tanpa bundel)
- **Batas budaya §2.7 + karikatur**: tanpa kumis/janggut/ciri wajah tambahan, tanpa simbol agama.
- **Untaian pala** (9 butir) di dada **tidak boleh terbaca tasbih/rosario/kalung doa**: butir pala cokelat berselaput fuli merah (jaring
  merah di sebagian butir), digantung sebagai seikat/rangkaian pendek di tali selempang atau sabuk, bukan kalung melingkar leher dengan
  butir seragam. Kata gagal: tasbih, rosario, kalung manik.
- **Karung goni** membulat bertelinga simpul + ikatan kayu manis di punggung. Kata gagal: **sinterklas**, **pemulung**, gelandangan, tas
  sampah. Karung harus terbaca barang dagangan: pita stensil garis (tanpa huruf), tali silang rapi, kayu manis cokelat kemerahan jelas.
- **Tanjak** berpucuk miring kiri, polos tanpa lambang (§2.7); dengan rompi panjang merah + sabuk kain terbaca saudagar Melayu, bukan
  bajak laut. Kata gagal: bajak laut, perompak, Aladdin, jin.
- **Lapisan**: `viking_tunic` paling banyak satu bangun m1 percobaan (aturan 1.10), lalu kembali ke `casualsuit02` bila jahit/tembus/kulit
  bermasalah.
- Kelas langka (§2.9): ≥ 3 ciri, ≥ 1 terbaca dari belakang (karung + kayu manis).

## 4. Urutan, jatah, titik berhenti

**Urutan:** Perak → Kawah → Saudagar.

| Kostum | Bangun m1 | Bangun varian | Bangun final | Baca buta |
|---|---|---|---|---|
| Perak, Kawah (epik) | 4 | 1 | 1 | 2 (satu di m1 ke-2/ke-3, satu final) |
| Saudagar (langka) | 3 | 1 | 1 | 2 |

- BERHENTI setelah tiap kostum (lulus → commit; gagal → patch `$G3/patch/<id>.patch`), lapor singkat, akhiri giliran. Integrator
  menggabung yang lulus ke main lalu menyambung kostum berikutnya.
- Jatah habis dan masih gagal: integrator memutuskan. Paling banyak SATU putaran revisi (m1 2 · final 1 · baca buta 1); sesudah itu
  diterima dengan penyimpangan dan kekurangannya dicatat di HANDOFF. Jangan berputar di luar jatah.
- Baca buta: satu sub-agen `model: sonnet` tanpa `name`, hanya path gambar + `prompt-buta.txt`. Tidak ada sub-agen/fork lain.

## 5. Tata mesin dan larangan (sama dengan G2)

- Tanpa polling: perintah lama `run_in_background` lalu tunggu notifikasi.
- Rem usage: hook menolak tool saat ≥ 80 % kecuali `~/.claude/usage-gate/lewati` masih berlaku → berhenti, tulis langkah terakhir +
  berikutnya. Limit 100 % (API menolak) → sama.
- Satu Blender (`-t 2`, prioritas rendah) + satu Chrome; `cdp park` saat diam; `kb-env.sh mati` saat selesai.
- Tanpa merge, push, rebase, `?v=`, HANDOFF.md, DB, flag/env uji di kode game. Berkas terlarang §1 induk; butuh `rig.js` → berhenti, lapor.
- Laporan bertahap: `.wt/_plans/2026-12-11/laporan-kostum-bundel-g3.md` (format sama dengan laporan G2, paragraf HANDOFF siap tempel).

## 6. Sesudah G3 (bukan lingkup arahan ini)

- G4 legendaris (Nakhoda dulu → lembar legendaris → Cendrawasih, Punggawa, Manta): arahan terpisah. Keputusan 4 induk (kostum mekanis =
  statis terlipat + ayun pegas) dipakai bawaannya.
- Kerah leher Samudra (§56/§58), tekstur wajah kepala dasar, kapsul paha kain 10/12 kostum lama (rig IK): antrean kostum terpisah.
