# Kostum legendaris hidup: penggerak mekanis + emisi untuk G4 (23 Des 2026)

Induk: `2026-11-24/kostum.md` §2 (bidang `mech`, `emis`), §3.1 (driver mekanis, blok emisi), §3.7 (`cheer`, kamera), §4 (peragaan lobi);
`2026-11-25/kostum-m3b.md` "M4–M6"; `2026-12-04/kostum-bundel.md` keputusan 4 dan §11; `2026-12-17/kostum-bundel-g4.md`.
Cabang `wip/kostum-g4`, worktree `.wt/kostum-bundel`. Angka di sini **perkiraan kecuali ditulis "diukur"**.

## 0. Mengapa alur ini

- Tiga dari tiga legendaris statis G4 gagal baca buta walau semua batas teknis lolos (HANDOFF §91–§93): Nakhoda langka–epik, Manta epik,
  Cendrawasih langka. Alasan pembaca selalu sama: tidak ada siluet besar, tidak ada efek atau emisi, tekstur datar pada skala laga.
- Ini risiko yang sudah tertulis di induk §11: "Legendaris statis terasa murah → gagal → bundel tetap tersembunyi, **tunggu mech**".
- Jadi bundel `set_phinisi`, `set_samudra`, `set_cendrawasih`, `set_kayon` tetap tersembunyi, harga dan syarat §2.9 **tidak diturunkan**,
  dan yang dikerjakan adalah dua hal yang memang belum pernah dibuat: emisi (M4) dan penggerak mekanis (M5).
- Punggawa statis tidak dibangun: resepnya sudah gagal tiga kali. Punggawa dibangun langsung dengan mech sesudah perintis lulus.

## 1. Keputusan (diputuskan menurut arahan induk; Steven tidak ditunggu)

| # | Keputusan | Dipilih | Alasan |
|---|---|---|---|
| 1 | Aura di atas kostum bermodel | Tidak | Induk M5–M6: aura hanya cadangan lalu dihapus. Efek datang dari emisi di bahan kostum |
| 2 | Bentuk data mech | Mech menggerakkan **pose diam rantai pegas** (`mech[].chain` menunjuk nama rantai), bukan tulang baru | Jatah 19 tulang tambahan sudah dipakai pegas; ayun pegas tetap hidup di atas pose mech |
| 3 | Tempat data kejadian per karakter | Baris ke-3 `SkinStore` karakter tunggal (texel 0 = `cheer, tembak, isi ulang, cadangan`) | Baris lebar `TWX` di induk §3.1 tidak pernah dibuat; baris 2 sudah penuh tulang pegas. Jalur kerumunan tidak disentuh |
| 4 | Peta emisi | `<varian>_em.webp` 512² (R topeng, G koordinat alir, B fase), warna dan mode di `costume.json.emis` | Sama dengan induk §2. Program `cos3` kostum lama tidak berubah; kostum beremisi memakai program `cos3e` |
| 5 | Keadaan mekar | Mekar penuh di lobi (peragaan), saat `cheer` (kill), dan di udara; setengah saat lari tanpa bidik; **tertutup saat bidik, tiarap, duduk** | Amplop E1 dan batas kamera laga tetap berlaku untuk keadaan tertutup; induk §3.7 |
| 6 | Dekat kamera | Diukur dulu (`kb-kamera` pada keadaan mekar). Dither hanya dibuat bila tutupan melewati batas; cadangan induk: mekar hanya saat kill dan di lobi | Tidak menulis kode yang belum terbukti perlu |
| 7 | Perintis | **Pari Manta** | Paling dekat lulus (epik dua kali), rantai sayap sudah ada, bintik cyan memang menunggu emisi |
| 8 | Batas lulus | Sama dengan G4 keputusan 4: §2.9 + baca buta "legendaris" + uji jajar. Gagal sesudah satu putaran revisi → tidak dirilis | Standar tidak berubah |

## 2. Tahap

### Tahap 1 — runtime (tanpa aset baru)
- `rig.js`: `Rig.pose` menerima impuls `s.cheer` (meluruh 1,5 dtk, pola `s.hit`); `makeSprings` membaca `costume.json.mech`;
  `stepSprings` memutar arah diam rantai di poros pangkalnya sebesar `nilai × max` pada `axis`, dengan
  `nilai = clamp(Σ bobot × keadaan, 0, 1)` dihaluskan `1 − exp(−dt × rate)`. Keadaan: `base, run, air, aim, cheer, sit, prone, idle`.
  Matriks kulit ruas = rotasi terkecil (arah mech → arah sekarang) × rotasi mech × rotasi induk. `nilai = 0` → jalur lama, hasil identik.
- `rig.js`: `costumeMaterial(…, em)`; blok emisi mode `pulse | flow | sweep`; baris kejadian; `loadCostume` memuat `em` bila ada.
- `player.js`/`main.js`: `me.pose.cheer = 1` saat kill. `lobby.js`: peragaan induk §4 (siaga → bidik → cheer → jalan) untuk kostum ber-mech.
- `skins.js` `skinFeatures`: label "Berubah bentuk" (`mech`) dan "Bagian menyala" (`emis`) dari ringkasan katalog.
- `costumes.py`: `mech` dan `emis` dari `COSTUMES[id]` ditulis ke `costume.json` (juga `--stage manifest`); `compose`/`finish_maps` menulis `_em`.
- Lulus bila: kostum tanpa mech/emisi tidak berubah (regresi Batik, Garuda, Maung, Piring: potret sama dalam goyang ukur; program `cos3`
  sama), tanpa log konsol, waktu frame lobi dan laga tidak naik > 0,1 ms (diukur 600 frame), uji mech buatan pada Manta lama bergerak benar.

### Tahap 2 — perintis Pari Manta
- **Bentuk**: jubah dibangun ulang supaya bisa mekar: dua sayap berlipat, tiap sisi 3 ruas, tertutup = jubah punggung dalam amplop E1,
  mekar = bentang ≥ 1,3 m (sasaran 1,5 m). Ekor cambuk tetap. Aturan 34 (bidang punggung dipecah) tetap.
- **Emisi**: bintik cyan sayap dan punggung (mode `flow`, berjalan dari pangkal ke ujung), mutiara sabuk dan lensa goggle (`pulse`), tepi sayap
  (`sweep` saat `cheer`). Luas topeng 4–10 % atlas; nilai puncak dibatasi supaya tidak memutih di lobi.
- **Uji**: seluruh rantai final G4 pada keadaan tertutup (batas sama), ditambah keadaan mekar: kapsul lengan pose udara dan payung, tembus
  lantai, kamera (`tutupan` laga saat cheer dan lari), kendaraan (sayap wajib tertutup saat duduk).
- **Lembar baca buta** ditambah dua panel mekar (lobi depan, laga belakang) dengan emisi; prompt dan pembaca sama dengan G4.
- **Jatah**: bangun m1 4, bangun final 2, baca buta 2, satu putaran revisi (m1 2 · final 1 · baca buta 1).

### Titik henti — sesudah Manta
- Lulus legendaris → Tahap 3. Gagal sesudah revisi → alur berhenti, bundel tetap tersembunyi, lapor dengan lembar; arah berikutnya
  keputusan Jason (bukan penurunan standar oleh pelaksana).

### Tahap 3 — Nakhoda, Cendrawasih, Punggawa (urutan itu)
- Nakhoda: layar terbuka dari gulungan (calon mech induk), lentera dan lis emas beremisi lembut.
- Cendrawasih: kaskade surai terangkat menjadi kipas, ujung surai beremisi; lembar budaya dilihat Jason sebelum baris toko dipasang.
- Punggawa: kayon naik dan berkibar, blencong beremisi (aturan "tanpa emisi" G4 §5.4 diganti keputusan 4 di atas); batas budaya tetap.
- Jatah per kostum sama dengan Tahap 2.

## 3. Yang tidak dikerjakan di alur ini
- Lengan orang pertama berpola/beremisi, rekan regu berkostum, penghapusan aura lama (induk M4–M6 lainnya).
- Uji ponsel dan GPU lemah (belum ada perangkatnya; dicatat sebagai risiko terbuka).

## 4. Risiko
| Risiko | Cadangan |
|---|---|
| Sayap mekar menutup kamera laga | Keputusan 6: ukur → dither → mekar hanya saat kill dan di lobi |
| Sayap mekar menembus lengan pose payung | Batas sudut per ruas + bobot `air` diturunkan; diukur `kb-kapsul` pose udara |
| Emisi memutih atau menyilaukan di lobi gelap | Puncak dibatasi di shader; dipotret di lobi dan laga siang/senja |
| Baca buta dari gambar diam tidak menangkap gerak | Panel mekar masuk lembar; gerak hanya nilai tambah, bukan dasar lulus |
| Program shader baru menambah jeda kompilasi | `compileSkinAsync` lewat `costumeProbe` seperti sekarang; diukur saat pasang pertama |

## Tambahan 23 Des (sore): putaran desain 2 Pari Manta

Hasil perintis: baca buta revisi "epik" (HANDOFF §94). Jason memilih lanjut menurut best practice, standar tidak diturunkan.
Sebelum putaran ini: uji teknis bangun r1 dijalankan (lolos semua batas keadaan tertutup); alat `gerak.js` diperbaiki (tanpa baris katalog
ia mengukur 0 rantai). Foto dekat r1 (`_stage/kb-g2/mech/dekat/dekat-r1.jpg`) menunjukkan sumber kesan "biasa":

| # | Temuan (foto dekat + dua baca buta) | Perbaikan putaran 2 |
|---|---|---|
| K1 | Tudung CC0 900 segitiga: tepi wajah bergerigi, kulit menembus di pelipis ("bercak cokelat") | Tudung buatan halus dengan bukaan wajah lonjong + bibir karet (`tudung_selam`); lapisan tudung CC0 dicabut |
| K2 | Kerah kotak di bawah dagu; kubah polos | Tudung menyatu sampai pangkal leher; pelat mahkota mengilap berlis menyala di atas tudung |
| K3 | Sirip kepala = lidah topi/paruh putih | Dua cuping pipih dari pelipis ke depan-bawah di sisi pipi (arahan G4 §5.2: melengkung depan-bawah, tumpul, tidak tegak); E5 pipi kanan ≤ 1 cm diuji lewat tembus |
| K4 | Lensa kacamata gelap berkilau titik = mata boneka | Lensa lonjong lebih besar, menyala rata (wilayah emisi sendiri); tali dibuang (lensa terpasang di helm) |
| D1 | Perut putih polos sampai selangkangan = celemek/penguin/celana dalam | Putih berhenti di sabuk; perut = pelat mutiara beruas (garis ruas melengkung, kilap mutiara, tepi kelabu-toska) |
| D2 | Pauldron putih = perban | Pelat nila mengilap berlis menyala |
| D3 | Gesper merah muda = permen | Gesper mutiara-toska menyala (aksen karang di arahan bersifat opsional) |
| P1 | Dua sapuan putih di punggung jubah = cacat | `tanda` dibuang |
| P2 | Tepi atas jubah di bahu tampak robek saat mekar | Diperiksa dengan foto dekat mekar; angkat pangkal dikurangi bila itu sebabnya |
| B1 | Bahan seragam mengilap | Baju selam kusam (rough 0,72), pelat mengilap, mutiara satin |

Jatah putaran 2: bangun m1 4, final 2, baca buta 2 (1 + 1 sesudah satu revisi kecil; revisi: m1 2, final 1). Syarat lulus tidak berubah
(§2.9 + baca buta "legendaris" dengan kalimat G4 + uji jajar + rantai final penuh). Gagal sesudah revisi → Manta tetap tidak dirilis,
alur berhenti, arah berikutnya kembali ke Jason. Batas wajib sebelum baca buta: semua baris uji teknis lolos pada keadaan tertutup.
