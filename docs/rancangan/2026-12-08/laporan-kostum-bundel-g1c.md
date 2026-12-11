# Laporan G1c kostum bundel: `char_maung` + `char_angklung`

Status: G1c SELESAI 8 Des 2026 (eksekutor Opus); **G1c-2 Angklung SELESAI 8 Des 2026 → char_angklung LULUS, commit `99ce2d7`** (lihat bagian "G1c-2 Angklung"). **char_maung LULUS → commit `bb068b8`.** Riwayat G1c: char_angklung GAGAL (A1 Mutlak, baca buta final "kepala botak atau helm hitam") → patch `.wt/_stage/kb-revisi/patch/g1c-char_angklung.patch` (kini tidak dipakai; digantikan commit G1c-2).

Arahan: `.wt/_plans/2026-12-08/kostum-bundel-g1c.md` atas rancangan revisi `.wt/_plans/2026-12-07/kostum-bundel-g1-revisi.md`. Worktree `.wt/kostum-bundel` (`wip/kostum-bundel`, HEAD awal `825ea8b`). `$G2 = .wt/_stage/kb-revisi/`. Gerbang: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1c/`.

## Jejak tahap
- Mulai: worktree = hasil G1b (belum di-commit), port 8875/9375/9475 diperiksa.
- Pustaka (Maung): `loreng_tumpal(acak, aspek, ulang, runcing)` + `_tabel_gigi` (gigi berbiji tetap; patah = pangkal meruncing + goresan pendek tergeser, bercabang = bentuk Y; tanpa palang melintang); `iket(kulit, lipatan, simpul, simpul2, belakang, tris_kubah)`, `tutup_kepala(kulit)` + `_kulit_kepala`/`_angkat_kulit` (kubah didorong ≥ 5 mm di atas kulit kepala asli); `jarik(kembang, wiru)`; `pelat_tungkai(tebal)`/`gulung_lengan(tebal)`; `golok(cincin_hulu)`. Semua bawaan = perilaku lama.
- Sebab bercak cokelat-oranye puncak (M3.4): kulit kepala menembus kubah iket G1b (m1 sampai 10,7 mm; f1 4,9; m2 8,3; f2 4,0) karena `datar` 1,4 cm + decimate kubah. Rambut Angklung G1b sama (sampai 11,8 mm).
- Maung m1 #1 (`g1c-m1a`): kain pinggul A-line (kelim/atas 1,18; G1b 0,90–0,99), golok kotak gelap ¾ kiri minor 30,6 % (G1b 7,8 %), hijau 0, tembus maks 0,57. Gagal: tiarap ke tanah 3,51 (jarik_wiron; batas 2,0), tempel golok p95 9,48 (cincin hulu ikut terukur sebagai gelang sarung), selempang & pita iket masih terbaca zigzag di lembar Cycles, kubah masih ditembus kulit sampai 5,7 mm (kepala LOD0 berdecimate kasar di belakang atas, sisi 3,4 cm). Kamera m1 tidak terukur (alat mengembalikan 1e9; diulang di m1c).
- Maung m1 #2 (`g1c-m1b`, keluaran ke `$G2/g1c/out-m1b`): selempang/pita/gulung pakai goresan panjang tipis, kubah `kulit` 9 mm → tembus kulit kepala hilang (sisa 4 verteks 1,2 mm di tepi bawah pita pelipis).
- Maung m1 #3 (`g1c-m1c`): kembang berarah (depan 0,85 / samping 1,27 / belakang 1,35) untuk tiarap, cincin hulu jadi bagian `golok_cincin`, periode wiron disamakan dengan kain, motif kubah 4,5 cm.
- (c) diselidiki (≤ 30 menit): 6,12 cm f2 sniper/bidik muncul juga TANPA vest1 ("maung" saja, berulang); satu titik senjata, 0 bila kombinasi itu dijalankan sendiri. Sebab: `kb-tembus.js` hanya melangkah pegas sekali per kombinasi → bentuk rantai terbawa dari kombinasi sebelumnya. Alat diperbaiki: pegas ditenangkan 45 × 1/30 dtk per kombinasi (cadangan `kb-tembus.js.asli`; +±10 % waktu); `kb-uji.sh` langkah tembus tanpa vest1 (cadangan `kb-uji.sh.asli`). Premis G1b "vest1 penyebabnya" tidak tepat.
- Maung varian (`g1c-var`, f1/m2/f2) lalu final (`g1c-final`, 4 varian + lembar Cycles, ke `$G2/g1c/out-final`): GLB, 12 WebP, costume.json identik byte dengan aset yang diuji; hanya thumb.webp beda (render) → thumb final dipakai. Jatah Maung habis tepat (3 m1 + 1 varian + 1 final).
- Maung uji akhir 4 varian (`akhir1c`, gerak terakhir): semua baris §4 LULUS (lihat tabel). Baca buta final: tidak ada huruf/zigzag/tong/topi/helm; kepala belakang "bandana bajak laut atau pendekar"/"ikat kepala bersimpul", kain pinggul "rok/tirai", golok "sarung pedang atau golok tipis". Blokir ulang (profil tanpa kostum, halaman segar, f2): 2× ok:false, satu warn. Regresi pustaka: char_batik m1 + char_garuda m1 identik byte.
- **Maung LULUS → commit `bb068b8`** (indeks sementara; blok Angklung di pustaka bersama dikembalikan ke HEAD dalam commit itu, tetap di worktree).
- Angklung m1 #1 (`g1c-a1`): rambut (A1) terbaca rambut di lembar diagnosa (tengkuk berjumbai, cambang), ketiak kiri (A5) tinggal garis 1–2 px (G1b: baji gelap ±30 × 6 px; cek DoubleSide vs FrontSide `g1c/ketiak.sh`), hijau/bolong/tembus/tempel/kamera/regang/gerak lulus (kedip 0). Gagal: kapsul udara 10,6 (terjun `sarung_ujung`×paha kiri; batas Mutlak 3,0) dan darat 8,18 (lari6) — akibat langsung keputusan (g): tanpa `follow`, paha yang terbuka+mundur saat terjun dan mundur saat lari menyapu ruang samping-belakang tempat ujung tergantung (diukur `g1c/paha.js` → kapsul dalam ruang ikat pinggul; model kaku `g1c/flap.py` cocok dengan alat ±0,05 cm). Kotak gelap gagal: rompi minor 10,9 % depan / 6,3 % belakang (lurik ΔL ≤ 6 sesuai A2 menghapus nada kedua; G1b 29–32 %), pelat 13,9 % belakang. Bibir potong tabung masih terbaca lubang hitam (dinding dalam gelap terlihat lewat potongan).
- Angklung m1 #2 (`g1c-a2`): ujung sarung dipindah ke pangkal di bawah gulungan (y 1,04, sudut 2,1 rad → x 0,18 / z −0,09, tetap E7), 26 × 11 cm, mekar 2,8/6 cm ke luar, pegas lebih lunak (stiff 12, damp 2,5) — model: darat 1,95, udara 1,88; dinding dalam tabung di atas potongan terdalam = lidah terang; kelim rompi 7 cm ×0,45 (ΔL ±17, bukan lurik); lajur cokelat 2,6 cm di pelat; dinding rambut tengkuk dibatasi (sebelumnya sinar menembus leher sampai tenggorokan, tersembunyi); `ketiak` 6 → 9.
- Angklung m1 #2 hasil: kapsul darat 6,26 (tali sandal, sama G1b) / udara 2,04 / kendaraan 9,87 / tiarap 0; kotak gelap LULUS (rompi minor 23,1/33,6/18,2 %, pelat 30,6 %); kedip 0; ayun angklung terlihat di film lari (`g1c/film/`); ketiak sama dengan #1. Baca buta tengah (sonnet, lembar m1 `g1c/buta-angklung-a2.jpg`): kepala belakang "rambut hitam pendek … tepi bergerigi" (A1 lulus; "kotak kasar"), bawahan "rok tartan atau sarung kotak" (A3 lulus), angklung disebut "kerangka angklung" tetapi kesan "rak bambu"/"rak jemuran" dengan "rumbai putih seperti bulu" (A2 gagal: lidah dalam krem terang terbaca kain putih tergantung), "pinggang tampak melayang" (celah atas gulungan–rompi terlihat dari kamera laga), wajah "topeng sedih" (kepala dasar, (f)).
- Angklung m1 #3 (`g1c-a3`): lidah dalam sewarna bambu (`angklung<i>_lidah` #d9c070), bibir potong krem dilebarkan (dinding 0,62 → 6–7 mm), pasangan tabung 0,94/0,6 (besar–kecil lebih jelas); tepi atas gulungan masuk 1 cm ke bawah rompi; sorot helai rambut sedikit lebih banyak.
- Angklung m1 #3 dilihat sendiri: lidah sewarna bambu + bibir krem terbaca tabung bambu terpotong (bukan rumbai), tetapi ujung lidah masih runcing (kesan bambu runcing); kampret tetap terlihat sebagai pita putih di punggung antara kelim rompi dan gulungan (rompi `ikut='luar'` di baris bawah masuk ke dalam kampret, kelim kampret menonjol 1,5 cm) = "pinggang melayang" pada baca buta; ketiak kiri dari −70° (pose bidik) masih baji gelap ±25 × 10 px pada 0,9 m (dari −55° jahit tinggal garis); lipatan siku tidak terbaca dari samping, manset samar. Uji lengkap #3 tidak dijalankan (langsung #4, jatah terakhir).
- Angklung m1 #4 (`g1c-a4`, jatah m1 terakhir): puncak lidah datar (`rata` 0,15, 3 kolom), sarung y1 1,10 → 1,12 + gulungan 4 cm (menutup kelim kampret), pangkal ujung sarung 1,07 (27 cm), kelim rompi sampai 1,17.
- Angklung m1 #4 hasil: kapsul 6,26 / 2,05 (terjun, kain sarung × paha) / 9,88 / 0; kotak gelap LULUS (rompi 21,4/33,9/21,5 %); kamera 40 / 1.950 / 3,25; tembus lobi 0,56, maks 0,89, > 1 cm 0, padGap −0,65 (rentang −1,2…3,1); regang 163 / 2,789 %; gerak kedip 0, biaya 0,0007 ms; bolong 496 (maks 83); hijau dekat ketat 8 px (depan_bidik, pergelangan kiri; + lengan 0); ketiak jahit 1.611 px (#1 2.089). Lidah berujung rata dan pita putih di punggung hilang (lembar `g1c/a-g1c-a4.jpg`). Baji gelap ketiak dari −70° pose bidik tetap (tidak ditangani lagi: jatah m1 habis, perubahan bobot lebih jauh berisiko ke regang/tembus).
- Angklung varian (`g1c-var`, f1/m2/f2): LOD0 15.766–15.954, LOD1 6.146–6.192, GLB 619–625 KB, tekstur 284–299 KB. Cek cepat f1: hijau (ketat lobi 7 px pergelangan → + lengan 0), bolong 240, kapsul 4,32/0/8,52, tempel lulus, kamera 38/1.803/3,22, regang 119/2,305 %, kotak gelap lulus; ketiak jahit f1 1.718 px, f2 1.845 px (G1b f1 6.403). Temuan lembar f1: cepol melayang ±2 cm di belakang tengkuk (posisi lama dari kedalaman kepala terbesar; tengkuk melengkung ke depan) → cepol dipasang 1,2 cm masuk ke cangkang rambut di tinggi cepol (hanya varian f).
- Angklung final (`g1c-final`, 4 varian + lembar Cycles) langsung ke folder aset worktree; hash pra-final di `g1c/sha-angklung-pra-final.txt`.
- Angklung final (`g1c-final`): m1/m2 GLB + 3 WebP identik byte dengan build #4/varian; f1/f2 berubah (cepol), thumb dan costume.json berubah. Uji akhir 4 varian (`akhir1c`, kamera sebelum gerak, gerak terakhir): semua baris terukur §4 LULUS (tabel di penilaian). Gerbang (`gerbang-1c.sh`): lembar, pose, popor, gerak, buta, muat (median 129 ms), fungsi (bundel/beli/pakai/laga/rekan, 0 log) lulus. Blokir ulang (profil tanpa kostum, halaman segar, f2): 2× ok:false, satu warn; profil dipulihkan.
- Angklung baca buta final (sonnet, hanya path `gerbang1c/buta-angklung.jpg`): kepala belakang "berambut hitam pekat dengan tepi bergerigi … Kesan pertama: kepala botak atau helm hitam, rambutnya seperti gumpalan datar tanpa detail" → **A1 GAGAL (Mutlak "botak")**; angklung "pemikul alat musik bambu (angklung)", "rangka bambu … terbaca sebagai alat musik" (juga "tiang/pagar bambu", "alat musik atau rak bambu" di dua potongan) → A2 lulus; bawahan "rok atau sarung kotak-kotak", "kain piknik atau rok kilt", pinggang "menggembung seperti ban" → A3 lulus; wajah "murung", rambut depan "keriting seperti afro". Jatah bangun dan baca buta Angklung habis → **Angklung GAGAL, aset tidak di-commit, patch**.
- Temuan sendiri di lembar gerbang (pose lari) dan lembar Cycles: kelim komprang `kelim_L/R` (G1b a4) berduri ke arah kaki lain: satu kolom ring (sudut −90°) kena celana kaki seberang saat sinar luar (r0 0,16 m) → jari-jari 0,125 m (kolom lain 0,05–0,09) → duri gelap ±6 cm di sisi dalam kelim saat lari, dan pada pose ikat kedua kelim menyambung jadi palang di antara betis. Tidak diperbaiki (jatah bangun habis); usulan di "Untuk integrator".

## Vonis

| Kostum | Vonis | Sebab | Commit |
|---|---|---|---|
| `char_maung` | LULUS | semua baris §4 + daftar visual G1c + baca buta final | `bb068b8` |
| `char_angklung` | GAGAL | A1 Mutlak: baca buta final menyebut kepala belakang "kepala botak atau helm hitam" (juga "berambut hitam pekat"). Semua baris terukur §4, A2 dan A3 lulus. Jatah bangun 4 + 1 + 1 dan baca buta 2 habis. | tidak ada; patch |

## Baris §4: G1b → G1c

Sama dengan `gerbang1c/banding-tabel.txt` (✓ lulus, ✗ gagal; ambang dengan keputusan (a), (c), (d), (g), (h)).

```
MAUNG (G1b g1b-final → G1c g1c-final)                       ambang                            G1b                                 G1c
  LOD0 / LOD1                                                ≤ 17.000 / ≤ 6.500                14.753–15.054 / 5.209–5.309 ✓       15.538–15.842 / 5.498–5.593 ✓
  GLB / tekstur / unduhan / folder 4 varian                  ≤ 700 KB / 550 KB / 1,3 MB / 4,4  529–539 / 209–215 / 0,74–0,75 / 3,01 561–571 / 215–228 / 0,797–0,819 / 3,19 ✓
  Tembus lobi (cm)                                           ≤ 1,0                             0,10 ✓                              0,15 (m1 0,15 · f1 0 · m2 0,07 · f2 0) ✓
  Tembus maks                                                ≤ 1,9                             6,14 (f2 sniper bidik) ✗            0,92 (f2 pdw rl30) ✓ — sebab 6,14: alat (pegas tak ditenangkan per kombinasi)
  Tembus > 1 cm                                              ≤ 14                              1                                   0 ✓
  pistol / revolver / smg                                    ≤ 0,9 / 0,8 / 1,9                 0 / 0 / 0 ✓                         0 / 0 / 0 ✓
  sel > v3 + 0,5                                             ≤ 24                              1 ✓                                 2 ✓
  padGap lobi                                                −1,2 … 3,1                        lulus ✓                             lulus ✓
  Kapsul darat / udara / kendaraan / tiarap (m1; f1)         ≤ 7,0 / 3,0 / 11,5 / 2,0          4,19/2,79/10,57/1,14 ; 3,12/0,86/9,45/0,38 ✓   4,15/2,73/10,57/1,13 ; 3,12/0,86/9,69/0,55 ✓
  Tempel golok m1 (diam med/p95; semua min/p95)              ≤ 0,8/1,5 ; ≥ −0,3/≤ 2,0          0,50/1,25 ; −0,07/1,55 ✓            0,50/1,25 ; −0,07/1,55 ✓ (f1 0,55/1,29 ; −0,05/1,57 ✓)
  Kulit hijau dekat / badan / lobi (4 varian)                0 / ≤ 12 tanpa gugus ≥ 6 / 0      0 / 0 / 0 ✓                         0 / 0 / 0 ✓
  Bolong m1 / f1                                             ≤ 1.439 / ≤ 1.576                 1.226 / 1.089 ✓                     1.146 / 1.026 ✓ (f1 lari0 180° 161 px = muka dalam balut kaki kiri)
  Regang m1 / f1 (> 2,5× ; > 1,8× %)                         ≤ 218 & 4,17 % / ≤ 237 & 3,71 %   196 / 3,47 % ; 175 / 2,78 % ✓       194 / 3,27 % ; 169 / 2,56 % ✓
  Kotak gelap (m1, f1)                                       ΔL ≥ 12, minor ≥ 15 %, persegi ≤ 0,88  golok lobi-¾kiri minor 9,9 / 7,8 % ✗  LULUS (golok minor 34,1 / 36,1 / 20,1 / 27,1 %) ✓
  Kamera px titik bidik m1 / f1                              ≥ 38 / ≥ 37                       40 / 38 ✓                           40 / 38 ✓
  Kamera kotak tengah m1 / f1                                ≤ 2.051 / ≤ 2.007 (a)             1.713 / 1.620 (✗ ambang lama 1.389) 1.702 / 1.609 ✓
  Kamera tutupan                                             ≤ 3,97 %                          2,89 / 2,89 ✓                       2,97 / 3,02 ✓
  Polos m1 0° / 180°                                         ≤ 15 %                            1,44 / 1,59 ✓                       1,45 / 1,61 ✓
  Gerak (NaN, ruas, getar, tenang, kedip, tembus kain–kaki, biaya)  §8 induk                  LULUS                               LULUS (kedip 4,29 = jarik skirt_rig ≤ 8,6; biaya 0,0049 / 0,0033 ms)
  Muat (median kartu; ≤ 1,5 dtk dan ≤ 226 ms)                §8 induk                          128 ms ✓                            110 ms ✓
  Fungsi + konsol                                            §8 induk                          LULUS                               LULUS (blokir ulang profil tanpa kostum: 2× ok:false, 1 warn)
  Daftar visual G1c + baca buta (Maung)                      tidak tong/huruf/topi-helm; golok terbaca dari ¾ kiri
                                                             G1b: kepala belakang f1 "topi atau helm kecil", selempang "WWW/MMM", jarik "tong" ✗
                                                             G1c: kepala belakang "bandana bajak laut/pendekar", "ikat kepala bersimpul"; kain pinggul "rok/tirai";
                                                                  golok "sarung pedang atau golok tipis"; tanpa huruf/zigzag/tong/topi/helm ✓

ANGKLUNG (G1b g1b-final1 → G1c g1c-final)                    ambang                            G1b                                 G1c
  LOD0 / LOD1                                                ≤ 17.000 / ≤ 6.500                15.392–15.560 / 5.909–5.956 ✓       15.766–15.997 / 6.146–6.192 ✓
  GLB / tekstur / unduhan / folder 4 varian                  ≤ 700 KB / 550 KB / 1,3 MB / 4,4  598–604 / 278–292 / 0,88–0,90 / 3,56 619–626 / 283–302 / 0,916–0,941 / 3,68 ✓
  Tembus lobi (cm)                                           ≤ 1,0                             0,49 ✓                              0,51 (m1 0,51 · f1 0 · m2 0,48 · f2 0) ✓
  Tembus maks                                                ≤ 1,9                             0,97 ✓                              0,88 (m1 sniper lari7) ✓ · serong ±0,5 rad 0,53
  Tembus > 1 cm                                              ≤ 14                              0 ✓                                 0 ✓
  pistol / revolver / smg                                    ≤ 0,9 / 0,8 / 1,9                 0 / 0 / 0,28 ✓                      0 / 0 / 0,28 ✓
  sel > v3 + 0,5                                             ≤ 24                              1 ✓                                 6 ✓
  padGap lobi                                                −1,2 … 3,1                        m1 dmr −0,59 ✓                      m1 dmr −0,59 · m2 dmr −0,52 ✓
  Kapsul darat / udara / kendaraan / tiarap (m1; f1)         ≤ 7,0 / 3,0 (Mutlak) / 11,5 / 2,0 6,26/2,08/9,88/0 ; 4,32/0/8,53/0 ✓  6,26/2,05/9,88/0 ; 4,32/0/8,52/0 ✓ (ujung sarung tanpa follow, (g))
  Tempel dudukan_pelat m1 (diam med/p95; semua min/p95)      ≤ 0,8/1,5 ; ≥ −0,3/≤ 2,0          0,71/0,90 ; 0,46/0,91 ✓             0,71/0,90 ; 0,40/0,90 ✓ (f1 0,71/0,80 ; 0,48/0,86 ✓)
  Kulit hijau dekat (ketat → + lengan)                       ulang 0, selisih di pergelangan   m1 2 → 0 ✓                          m1 5 (depan_bidik) → 0 · f1/m2/f2 0 ✓
  Kulit hijau badan (ketat → + lengan)                       ≤ 12 px/sudut, tanpa gugus ≥ 6    maks 6 gugus 5 → 0 ✓                maks 3 gugus 3 → 0 ✓
  Kulit hijau pose lobi (ketat → + lengan)                   0 gugus ≥ 6 pada ulang            m1 10/6, f1 7/7 → 0 ✓               m1 10/6 · f1 7/7 · m2 6/5 · f2 4/4 → 0 ✓ (sela manset–tangan, hijau-pergelangan-angklung.jpg)
  Sela pergelangan                                           ≤ 126 px/sudut, letak difoto      ≤ 10 px ✓                           ≤ 10 px ✓
  Bolong m1 / f1                                             ≤ 1.439 / ≤ 1.576                 822 / 1.377 ✓                       500 / 245 ✓ (sudut terbesar 83 / 58 px)
  Regang m1 / f1 (> 2,5× ; > 1,8× %)                         ≤ 218 & 4,17 % / ≤ 237 & 3,71 %   157 / 2,62 % ; 113 / 2,12 % ✓       163 / 2,79 % ; 119 / 2,31 % ✓
  Kotak gelap (m1, f1)                                       ΔL ≥ 12, minor ≥ 15 %, persegi ≤ 0,88  LULUS ✓                       LULUS ✓ (rompi lurik ΔL ≤ 6 + kelim gelap: minor 21,6–35,2 %; pelat anyam 31,1 %)
  Kamera px titik bidik m1 / f1                              ≥ 38 / ≥ 37                       40 / 38 ✓                           40 / 38 ✓
  Kamera kotak tengah m1 / f1                                ≤ 2.051 / ≤ 2.007 (a)             1.921 / 1.804 (✗ ambang lama 1.389) 1.949 / 1.806 ✓
  Kamera tutupan                                             ≤ 3,97 %                          3,22 / 3,20 ✓                       3,25 / 3,22 ✓
  Polos m1 0° / 180°                                         ≤ 15 %                            4,67 / 4,42 ✓                       4,66 / 4,81 ✓
  Gerak (NaN, ruas, getar, tenang, kedip ≤ 2, tembus, biaya) §8 induk + (g)                    kedip 3,57 / 4,29 ✗                 kedip 0 / 0, ping-pong 0, biaya 0,0007 / 0,0006 ms ✓; ayun angklung terlihat (gerak/)
  Muat (median kartu)                                        §8 induk                          124 ms ✓                            129 ms ✓
  Fungsi + konsol                                            §8 induk                          LULUS                               LULUS (blokir ulang profil tanpa kostum: 2× ok:false, 1 warn)
  Ketiak kiri (A5, muka belakang bahuKiri, jahit 1,0 m)      tutup celah gelap                 f1 6.403 px, baji ±30 × 6 px        m1 980 · f1 1.311 · m2 847 · f2 1.726 px; baji sisa dari −70° pose bidik
  Daftar visual G1c + baca buta (Angklung)                   A1 Mutlak "botak/topeng/lubang"; angklung = alat musik bambu; sarung = sarung
                                                             G1b: "kepala botak hitam / topeng atau lubang", bambu "pipa atau rak", sarung "taplak/keranjang" ✗
                                                             G1c: angklung "pemikul alat musik bambu (angklung)" ✓ (sekali "alat musik atau rak bambu", sekali "tiang/pagar
                                                                  bambu"); bawahan "rok atau sarung kotak-kotak", "kain piknik/kilt" ✓; kepala belakang "berambut hitam
                                                                  pekat … kesan pertama: kepala botak atau helm hitam" ✗ (A1 Mutlak)

UJI BEDA 12 KOSTUM (R4, BARU=1, m1 tanpa senjata; aturan (d): GAGAL bila D < D min atau ((1−IoU) < 0,12 dan ΔE < 11,8)) — beda-tabel.txt
  G1b: 0 GAGAL · PERINGATAN kalibrasi 1 (tenun↔maung laga 0,075 / 13,4 / D 1,02) · D < P25 14.
  G1c: 0 GAGAL · PERINGATAN kalibrasi 1 (tenun↔maung laga 0,100 / 14,0 / D 1,19; panel beda-panel/panel-tenun-maung-laga.jpg) · D < P25 12 (panel di beda-panel/).
```

Daftar visual G1c dan baca buta: Maung — tanpa tong/huruf/topi-helm, golok terbaca dari ¾ kiri (LULUS). Angklung — A1 kepala belakang GAGAL (Mutlak "botak"), A2 angklung "alat musik bambu (angklung)" lulus, A3 "rok atau sarung kotak-kotak" lulus. Teks baca buta Angklung utuh: `_shots/2026-12-04/kostum-bundel/uji/buta-angklung-1c.txt`.

## Commit

- `bb068b8` Kostum bundel char_maung (revisi G1b+G1c): bagian Maung di tiga skrip pustaka, folder `char_maung`, `CREDITS.md`, baris `skins.js`; dibuat lewat indeks sementara (blok Angklung di pustaka bersama tetap di worktree). Pesan berakhir dengan baris Co-Authored-By.
- Angklung: tidak ada commit. Worktree `wip/kostum-bundel` berisi perubahan Angklung yang belum di-commit (3 skrip pustaka, `CREDITS.md`, 2 baris `skins.js`, folder baru `char_angklung/`). Patch `.wt/_stage/kb-revisi/patch/g1c-char_angklung.patch` (3,23 MB, 23 berkas): diperiksa `git apply --cached --check` di `bb068b8`, pohon hasilnya identik dengan worktree.
- Regresi pustaka (worktree penuh): `char_batik` m1, `char_garuda` m1, dan `char_maung` m1 dibangun ulang → GLB + 3 WebP identik byte dengan repo (`g1c/regresi-2.log`).

## Penyimpangan

1. **Alat** (cadangan `*.asli`): `kb-tembus.js` menenangkan pegas 45 × 1/30 dtk per kombinasi (sebab tembus 6,14 Maung G1b = bentuk rantai terbawa dari kombinasi sebelumnya, bukan vest1); `kb-uji.sh` langkah tembus tanpa vest1 (c). Skrip baru hanya di `$G2`: `sk/uji-angklung-1c.sh`, `akhir-maung-1c.sh`, `gerbang-1c.sh`, `kamera-txt-1c.py`, `r4-beda-1c.sh`, `banding-1c.sh`; `g1c/glb.py`, `paha.js`, `flap.py`, `spot*.py`, `ketiak.sh`, `lengan.sh`, `lembar-a.sh`, `pergelangan.sh`, `profil.js` (uji blokir dengan profil tanpa kostum, dipulihkan sesudahnya).
2. **Ujung sarung (g)**: tanpa follow, paha menyapu ruang samping-belakang saat terjun (udara 10,6 di a1). Pangkal dipindah ke bawah gulungan (y 1,07; sudut 2,1 rad → x 0,18 / z −0,09, tetap E7), 27 × 11 cm, mekar 2,8/6 cm, pegas stiff 12 / damp 2,5. Redaman tidak dinaikkan karena kedip sudah 0.
3. **Kotak gelap dengan lurik ΔL ≤ 6 (A2/A6)**: nada kedua hilang → kotak gelap gagal di a1. Ditambah kelim rompi gelap (×0,45 di bawah y 1,17) dan lajur cokelat 2,6 cm di pelat anyam. Keduanya tidak ada di arahan.
4. **Bidang potong angklung (A2)**: lidah putih (a2) dibaca "rumbai/kain dijemur" → bibir krem `#f3e7bd` 6–7 mm + lidah dalam sewarna bambu `#d9c070` berujung rata (param `rata`), rongga di bawahnya tetap gelap; pasangan tabung 0,94/0,6; tiga angklung 0,30/0,38/0,46 m (tidak perlu dua); Ø tabung 3,0–3,9 cm.
5. **Gulungan sarung (A3)** 4 cm dan sarung naik ke y 1,12, supaya menutup kelim kampret di punggung (pita putih "pinggang melayang" pada baca buta a2).
6. **Rambut (A1)**: dinding tengkuk dibatasi 8,5 cm (sinar sempat menembus leher sampai tenggorokan); sorot helai sedikit diperluas, tetap matte.
7. **Ketiak (A5)**: bobot ketiak lapisan kampret dihaluskan 9× di `build_lods` (`spec['ketiak']`), hanya dipakai Angklung.
8. **Cepol varian f** diubah sesudah build varian (melayang ±2 cm) dan masuk build final. Semua uji akhir memakai aset final; m1/m2 identik byte dengan build yang diuji sebelumnya.
9. **padGap** −0,52…−0,65 dinilai dengan rentang G1b (−1,2…3,1); cetakan alat "GAGAL" memakai ambang lama. Kapsul dan regang juga dicetak dengan ambang lama oleh alat.

## Kekurangan jujur

- Angklung, rambut: dari dekat terbaca rambut (jumbai, cambang), tetapi pada potongan baca buta menjadi gumpalan gelap datar tanpa helai → "botak atau helm hitam". Bingkai rambut di depan dibaca "afro".
- Angklung, kelim komprang `kelim_L/R` (sejak G1b a4): satu kolom ring kena celana kaki seberang (jari-jari 0,125 m, kolom lain 0,05–0,09) → duri gelap ±6 cm di sisi dalam kelim saat lari, dan palang di antara betis pada pose ikat. Tidak tertangkap uji terukur mana pun; terlihat di `pose-angklung.jpg` (lari) dan lembar Cycles.
- Angklung: gulungan sarung dibaca "ban"; sarung sebagian "kilt/kain piknik"; rangka angklung dari dekat masih "tiang/pagar bambu"; galah pikulan dibaca "balok menembus" di belakang dudukuy.
- Angklung A5: baji gelap ketiak kiri masih ada dari −70° pada pose bidik (±25 × 10 px pada 0,9 m). A7: manset dan lipatan siku tekstur nyaris tak terlihat; lengan kampret dibaca "balon".
- Maung: kain pinggul dibaca "rok/tirai", belum "jarik"; iket dibaca "bandana bajak laut".
- Keduanya: wajah kepala dasar dibaca murung/topeng (f), di luar lingkup.

## Tidak diuji

Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring dengan pemain lain. Kapsul, tempel, regang, gerak, kamera, dan kotak gelap hanya m1 dan f1. Lembar Cycles hanya dilihat sekilas. Tidak ada alat yang mengukur duri kelim.

## Untuk integrator

1. **A1 rambut Angklung.** Usul satu siklus lagi (1 m1 + 1 final + 1 baca buta): helai bersorot lebih terang (±`#5a4838`, ΔL ≥ 10 terhadap dasar) dan jumbai tengkuk 2–2,5 cm tak beraturan di bawah tepi dudukuy. Alternatif: iket kain di bawah dudukuy (lazim di Sunda), supaya kepala belakang terbaca kain, bukan helm.
2. **Duri kelim komprang.** `pelat_tungkai(luar=True)` untuk `'shin'` perlu sinar yang hanya mengenai kaki sisi itu (BVH satu sisi seperti `_arm_tree`), lewat param baru dengan bawaan lama. Hanya `kelim_L/R` Angklung yang berubah; cukup satu build.
3. **Bila A1 dinilai lain** (baca buta juga menyebut "berambut hitam pekat"): `g1c-char_angklung.patch` bisa di-commit apa adanya, karena semua baris terukur lulus. Duri kelim ikut terbawa.

## Isi `gerbang1c/`

`maung.jpg`, `angklung.jpg` (4 varian × 9 tampak), `pose-`, `popor-`, `jahit-`, `laga-`, `lobi-`, `bundel-`, `buta-<nama>.jpg`, `kamera-<nama>.txt`, `gerak/` (5 film × 2 kostum, `.jpg` + `.webp`), `banding-maung.jpg` + `banding-angklung.jpg` (atas G1b, bawah G1c), `banding-tabel.txt`, `hijau-pergelangan-angklung.jpg`, `beda-tabel.txt` + `beda.jpg` + `siluet.jpg` + `beda-panel/` (12 panel D < P25 + panel kalibrasi tenun–maung laga), `toko.jpg`, `penilaian.txt`. Data uji di `../uji/` (`*-akhir1c.*`, `fungsi-<nama>.txt`, `blokir-<nama>-1c.txt`, `buta-angklung-1c.txt`).

## Paragraf HANDOFF (siap tempel)

```
### Kostum bundel — gelombang 1 REVISI G1c + G1c-2 (8 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: `char_maung` LULUS → commit `bb068b8` (sudah digabung integrator ke `uji`: 27aee5a + 0d5b458). `char_angklung`
  LULUS di siklus akhir G1c-2 → commit `99ce2d7` di atas `bb068b8` (rambut cokelat berhelai berjalin + jumbai tengkuk 2–2,5 cm,
  gulungan sarung pipih 2 lipatan merapat ke pinggang, kelim komprang tanpa duri; LOD0 15.768–15.981, GLB 619–625 KB,
  4 varian 3,70 MB). Semua baris terukur §4 lulus; baca buta final tanpa "botak/helm", angklung "angklung atau pikulan",
  bawahan "rok atau sarung kotak-kotak". Patch G1c `g1c-char_angklung.patch` tidak dipakai lagi.
- **Pustaka (bawaan = lama)**: `_kaki_tree` + `pelat_tungkai(satu_sisi)`, `sarung_sampir(gulung + profil, pinggang,
  atas=(tinggi, jarak))`, tekstur `rambut(gelap)`; regresi char_batik, char_garuda, char_maung m1 identik byte (12/12).
- **Angka utama Angklung (G1c → G1c-2)**: kepala belakang skala baca buta ΔL 1,3 → 20,3; sisi dalam kelim −0,03 → +0,03 m
  (tanpa palang di antara betis); muka gulungan 4,1 → 1,8 cm di atas badan; kapsul, tembus, kamera, regang, kedip tetap lulus.
- **Alat**: `kb-tembus.js` menenangkan pegas per kombinasi; `kb-uji.sh` tembus tanpa vest1 (cadangan `*.asli`, G1c). G1c-2
  hanya skrip baru di `.wt/_stage/kb-revisi/`.
- **Uji beda 12 kostum**: 0 GAGAL, 1 peringatan kalibrasi (tenun↔maung laga), 12 peringatan D < P25.
- **Belum beres Angklung**: pelat anyam di sela tabung dibaca "lubang bersudut", sarung juga "kilt/tartan", lengan kampret "sosis";
  anak tangga rompi→gulungan di punggung f1/f2 ±5 cm (lengkung badan); baji ketiak kiri dari −70° bidik.
- **Keluaran**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1c/` dan `gerbang1c2/` (`penilaian.txt`, lembar, banding),
  laporan `.wt/_plans/2026-12-08/laporan-kostum-bundel-g1c.md`.
- **Berikutnya**: gabung `99ce2d7` ke `uji` untuk dilihat Steven di 8765; G2–G4 belum dimulai.
```

## G1c-2 Angklung

Status: SELESAI 8 Des 2026 17.30 (mulai sore; keputusan integrator atas laporan G1c). **Vonis: semua baris terukur §4 lulus dan baca buta final tanpa "botak/helm" → char_angklung di-commit `99ce2d7` di `wip/kostum-bundel` di atas `bb068b8`.** Gerbang: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1c2/`.

Lingkup (urut prioritas): (1) WAJIB duri kelim komprang: param baru `pelat_tungkai(luar=True)` untuk 'shin' dengan BVH satu sisi kaki, bawaan = perilaku lama, bukti `char_batik`/`char_garuda`/`char_maung` m1 identik byte, tanpa duri di film lari dan tanpa palang di pose ikat; (2) A1 rambut: sorot helai ΔL ≥ 10, jumbai tengkuk 2–2,5 cm tak beraturan, tetap rambut (bukan iket); (3) gulungan sarung tidak "ban": tonjolan ≤ 2 cm, pipih, boleh 2–3 lipatan, tetap gelap; (4) bila murah: rangka angklung yang dibaca menembus rompi punggung, baji ketiak kiri. Jatah: 2 bangun m1 + 1 final (4 varian, sheet) + 1 baca buta final. Vonis: terukur lulus + baca buta tanpa botak/helm → commit di atas `bb068b8`; terukur lulus tetapi botak/helm → patch `g1c2-char_angklung.patch`, integrator memutuskan; terukur gagal → patch. Gerbang: `.wt/_shots/2026-12-04/kostum-bundel/gerbang1c2/`.

### Jejak G1c-2
- Mulai: HEAD `bb068b8` (Maung sudah digabung integrator ke `uji` di folder utama: 27aee5a + 0d5b458; folder utama tidak disentuh). Worktree = keadaan G1c Angklung (belum di-commit).

- Pustaka: `_kaki_tree(B, side)` (BVH paha/betis/kaki satu sisi, bobot > 0,5) + `pelat_tungkai(satu_sisi=False)` (bawaan lama); `sarung_sampir(gulung=(tinggi, bahan, profil))` profil opsional (bawaan lama); tekstur `rambut` cabang `gelap` (hanya Angklung): helai gelap lebih sedikit, sorot lebih rapat, ujung tepi sedikit terang.
- m1 #1 (`g1c2-a1`): kelim `satu_sisi=True`; rambut `kilap` #634e3c (L* 34,9 vs dasar 13,2) + jumbai (0,020, 0,025); gulungan pipih 4 cm dengan 2 lipatan (muka +1,2 cm di atas `off`, G1c membulat +1,9). GLB (`g1c/kelim.py`): kelim sisi dalam x +0,033 / +0,027 (G1c −0,028 / −0,034 = lewat garis tengah), jari-jari mengikuti celana sisinya tanpa lonjakan; gulungan menonjol ≤ 0,6 cm dari sarung di bawahnya, 1,8–3,4 cm dari rompi/kampret di atasnya. Lembar `g1c/a-g1c2-a1.jpg`: helai cokelat terlihat, jumbai tengkuk lebih panjang, gulungan tampak pita berlipat.
- m1 #1 diuji (`g1c/uji-c2a1.log`): semua baris terukur lulus (hijau ketat → + lengan 0; bolong 487; tembus lobi 0,52 / maks 0,88; kapsul 6,26/2,05/9,88/0; tempel 0,71/0,9; kamera 40/1.926/3,24; regang 163/2,79 %; kedip 0; konsol 0). Kelim tanpa duri di pose ikat & film lari samping (`g1c/pose-c2a1.jpg`, `g1c/film5/`). Tetapi pada skala baca buta (`kb-buta.sh` → `g1c/buta-c2a1.jpg`, petak kepala belakang 64 px) rambut masih L* p50 0,2 / p90 10,8 (G1c 0 / 6,8): di bawah bayangan dudukuy hampir hitam; gulungan rata dengan sarung, tetapi muka gulungan masih 3,4 cm di atas selubung (anak tangga dari rompi 1,8–3,4 cm).
- m1 #2 (`g1c2-a2`, jatah m1 terakhir): rambut `col` #3d2e23 / `gelap` #1f1711 / `kilap` #7d644e (L* 20,3 / 8,5 / 44,3; ΔL sorot–dasar 24) + jalinan ±1,3 cm ×0,7–1,3 + AO lebih ringan (hanya cabang `gelap`); sarung `pinggang=(0,009, −0,007)` (baris kain teratas merapat 1,8 cm), profil gulungan −1,6 cm (muka 1,8 cm di atas selubung; tepi atas tetap +1,0), `atas=(1,07, 0,0025)` + `mekar=(0,0435, 0,0755)` (pangkal ujung ikut merapat, titik tengah/ujung rantai tetap). Hasil: kapsul identik (6,26/2,05/9,88/0), bolong 497, tembus 0,50/0,88, regang 163/2,79 %, kamera 40/1.896/3,23, kedip 0, kotak gelap lulus; kepala belakang skala baca buta L* p50 0,7 / p90 22,8 (ΔL 22,1; G1c 6,7), helai cokelat & jumbai terlihat di semua sudut lembar; tebal gulungan di atas lapisan (GLB, median) 1,9 cm (a1 3,3; G1c f1 3,9 / m2 4,1). Konfigurasi a2 dipakai untuk final tanpa perubahan.
- Final (`g1c2-final`, 4 varian + lembar Cycles, 18,8 menit): konfigurasi a2 tanpa perubahan. LOD0 15.768–15.981, GLB 619–625 KB, tekstur 286–305 KB, folder 3,70 MB. Uji akhir berurutan (`g1c/akhir-1c2.sh`): §4 4 varian → ketiak → foto pergelangan → `sk/gerbang-1c2.sh` → blokir ulang profil tanpa kostum → uji beda 12 kostum (`sk/r4-beda-1c2.sh`). Regresi (`sk/r1-regresi-1c2.sh`, ke `$G/regresi/C`, bukan aset worktree): char_batik, char_garuda, char_maung m1 GLB + 3 WebP identik byte dengan `bb068b8` (12/12 SAMA).
- Baca buta final (sonnet tanpa name, hanya path `gerbang1c2/buta-angklung.jpg`): kepala belakang "rambut hitam lurus pendek menjuntai", f1 "disanggul atau digulung kecil di tengkuk", laga "rambut cokelat berantakan" — kata "botak"/"helm" tidak muncul. Angklung "angklung atau pikulan"; bawahan "rok atau sarung kotak-kotak" (juga "kilt/tartan"); gulungan tidak lagi "ban".
- Commit `99ce2d7` (indeks sementara, 23 berkas: tiga skrip pustaka, `CREDITS.md`, 2 baris `skins.js`, folder `char_angklung/` 18 berkas); aset yang di-commit = aset yang diuji (shasum 18/18). Worktree bersih sesudahnya.

### Vonis G1c-2
- **char_angklung LULUS → commit `99ce2d7`** di `wip/kostum-bundel` di atas `bb068b8` (tanpa merge, push, rebase). Semua baris terukur §4 lulus dengan ambang dan keputusan (a)–(i) G1c, tembus tanpa vest1; A1 lulus baca buta (tanpa "botak/helm"), A2 dan A3 lulus.
- Jatah terpakai tepat: 2 bangun m1 (`g1c2-a1`, `g1c2-a2`) + 1 final + 1 baca buta. Tidak ada bangun yang terbunuh.

### Lingkup G1c-2: hasil
1. **Kelim komprang (WAJIB)**: `pelat_tungkai(..., satu_sisi=False)` + `_kaki_tree(B, side)` (BVH face kulit/pakaian berbobot paha/betis/kaki sisi itu > 0,5, disimpan per sisi di `B.kaki_tree`; pola `_arm_tree`). Angklung `satu_sisi=True`. Sisi dalam kelim x +0,025…+0,040 m di 4 varian (G1c −0,028/−0,034 = lewat garis tengah, kolom −90° r 0,125 m). Tanpa duri di `gerbang1c2/pose-angklung.jpg` (lari, jongkok) dan film `gerak/lari-samping`, `gerak/lari-belakang`; tanpa palang di antara betis di lembar Cycles `sheet/char_angklung_*_depan|belakang|serong.png` (G1c: palang gelap di ketiganya). Bukti bawaan: regresi 12/12 identik byte.
2. **A1 rambut**: sorot helai #7d644e (L* 44,3) di atas dasar #3d2e23 (L* 20,3): ΔL 24,0 (G1c 12,6); helai gelap #1f1711 lebih jarang; jalinan ±1,3 cm ×0,7–1,3 dan AO ×(0,75 + 0,25·ao) supaya helai tetap terbaca di bawah bayangan dudukuy (hanya cabang `gelap`, hanya Angklung). Jumbai tengkuk (0,020, 0,025) m tiap 2–3 helai, sisanya 0–3 mm (tak beraturan). Tetap rambut, tanpa iket. Pada skala baca buta (`g1c/rambut-dl.py`, kepala belakang): lobi ΔL p90−p50 m1 20,3 / f1 19,2 (G1c 1,3 / 2,9; hampir hitam rata), laga 10,8 / 8,4 (G1c 9,4 / 7,7).
3. **Gulungan sarung**: profil sendiri `gulung=(0,04, bahan, profil)`: muka rata 1,8 cm di atas selubung badan (G1c membulat sampai 4,1 cm), dua lipatan pipih (alur 2,5 mm), tepi atas tetap masuk +1,0 cm, warna tetap kotak ×0,55. Supaya tidak menjadi anak tangga dari rompi, kain teratas ikut merapat (`pinggang=(0,009, −0,007)`) dan pangkal ujung sarung ikut merapat (`atas=(1,07, 0,0025)`, `mekar` +1,55 cm sehingga titik tengah/ujung rantai tetap; kapsul identik). GLB (`g1c/kelim.py`, `g1c/gulung-tebal.py`): tebal gulungan di atas lapisan median 1,9 / 2,0 / 2,5 / 2,3 cm (m1/f1/m2/f2; G1c f1 3,9, m2 4,1); muka tidak menonjol dari sarung di bawahnya (−0,2…−1,2 cm); anak tangga rompi→gulungan m1 ≤ 2,2 cm (median 1,2), m2 ≤ 3,2, f1/f2 ≤ 5,1/5,2 cm di punggung (lengkung pinggang belakang badan perempuan; G1c f1 6,7).
4. **Bila murah**: rangka/angklung tidak menembus rompi di pose ikat (jarak min ke rompi: tabung 13,6 cm, rangka 14,6 cm, galah 2,0 cm, pelat 0,6 cm); kesan "menembus" = tumpang tindih pandangan → tidak diubah. Baji ketiak kiri tidak murah (G1c: `ketiak` 6 → 9 tanpa efek) → tidak diubah.

### Baris §4: G1c → G1c-2 (Angklung)
```
                                                ambang                         G1c (g1c-final)                       G1c-2 (g1c2-final)
LOD0 / LOD1                                     ≤ 17.000 / ≤ 6.500             15.766–15.997 / 6.146–6.192 ✓         15.768–15.981 / 6.143–6.192 ✓
GLB / tekstur / unduhan / folder                ≤ 700 KB / 550 / 1,3 MB / 4,4  619–626 / 283–302 / 0,916–0,941 / 3,68 619–625 / 286–305 / 0,919–0,943 / 3,70 ✓
Tembus lobi / maks / > 1 cm                     ≤ 1,0 / ≤ 1,9 / ≤ 14           0,51 / 0,88 / 0 ✓                     0,53 / 0,88 (m1 sniper lari7) / 0 ✓
pistol/revolver/smg · sel · padGap · serong     ≤ 0,9/0,8/1,9 · ≤ 24 · −1,2…3,1 0/0/0,28 · 6 · −0,59/−0,52 · 0,53 ✓  0/0/0,28 · 2 · m1 dmr −0,62 · 0,55 ✓
Kapsul darat/udara/kendaraan/tiarap (m1; f1)    ≤ 7,0 / 3,0 M / 11,5 / 2,0    6,26/2,05/9,88/0 ; 4,32/0/8,52/0 ✓    6,26/2,05/9,88/0 ; 4,32/0/8,52/0 ✓
Tempel dudukan_pelat (m1; f1)                   ≤ 0,8/1,5 ; ≥ −0,3/≤ 2,0       0,71/0,90 ; 0,40/0,90 ✓               0,71/0,90 ; 0,40/0,90 · f1 0,71/0,80 ; 0,48/0,86 ✓
Hijau dekat / badan / lobi (ketat → + lengan)   ulang 0; ≤ 12 px; gugus < 6    m1 5 / 3 gugus 3 / m1 10/6 … → 0 ✓    m1 2 / 5 gugus 5 / m1 10/6 · f1 6/6 · m2 6/5 · f2 4/4 → 0 ✓
Sela pergelangan                                ≤ 126 px/sudut, difoto         ≤ 10 px ✓                             ≤ 10 px ✓ (hijau-pergelangan-angklung.jpg)
Bolong m1 / f1                                  ≤ 1.439 / ≤ 1.576              500 / 245 ✓                           494 / 244 ✓
Regang m1 / f1                                  ≤ 218 & 4,17 % / ≤ 237 & 3,71  163 / 2,79 % ; 119 / 2,31 % ✓        163 / 2,79 % ; 119 / 2,30 % ✓
Kotak gelap (m1, f1)                            ΔL ≥ 12, minor ≥ 15 %, ≤ 0,88  LULUS ✓                               LULUS ✓
Kamera m1 / f1 (titik · kotak · tutupan)        ≥ 38/37 · ≤ 2.051/2.007 · 3,97 40/1.949/3,25 · 38/1.806/3,22 ✓       40/1.896/3,23 · 38/1.763/3,19 ✓
Polos m1 0° / 180°                              ≤ 15 %                         4,66 / 4,81 ✓                         4,63 / 4,78 ✓
Gerak (kedip, NaN, ping-pong, biaya)            kedip ≤ 2                      0 / 0 ✓                               0 / 0, NaN tidak, 0, 0,0003/0,0014 ms ✓
Muat (median kartu)                             §8 induk                       129 ms ✓                              123 ms (pakai 22 ms) ✓
Fungsi + konsol + blokir ulang                  §8 induk                       LULUS                                 LULUS (blokir profil tanpa kostum f2: 2× ok:false, 1 warn)
Uji beda 12 kostum (d)                          0 GAGAL                        0 · kalibrasi 1 · D<P25 12            0 · kalibrasi 1 (tenun↔maung laga 0,097/14,1/1,18) · D<P25 12 ✓
Ketiak kiri (jahit bahuKiri, px)                tutup celah gelap              980 · 1.311 · 847 · 1.726             2.618 · 1.258 · 1.778 · 2.915 (baji sama; G1c m1 antar-run 980–2.367)
Baca buta A1 / A2 / A3                          Mutlak tanpa botak/helm        botak/helm ✗ / ✓ / ✓                  rambut ✓ / angklung ✓ / sarung ✓
```

### Penyimpangan G1c-2
1. **Rambut**: arahan menyebut sorot helai lebih terang (ΔL ≥ 10); dasar dan helai gelap ikut dicerahkan, plus jalinan ±1,3 cm dan AO lebih ringan, karena di m1 #1 (sorot #634e3c saja) kepala belakang pada skala baca buta masih L* p50 0,2 / p90 10,8 di bawah bayangan dudukuy. Rambut kini cokelat tua, bukan hitam.
2. **Gulungan**: selain profil pipih, baris kain teratas dan pangkal ujung sarung ikut merapat 1,6 cm (param baru `pinggang`, `atas=(tinggi, jarak)`), karena gulungan yang pipih saja masih berdiri 1,8–3,4 cm dari rompi di m1 #1.
3. **Pustaka**: `kotak_sarung` (tidak dipakai kostum mana pun) dikembalikan persis ke `HEAD` sesudah build final (G1b/G1c mengubah bawaannya); tidak memengaruhi aset mana pun. `rompi_hull(ikut='luar')` sejak G1c memakai `surface_w(lengan=False)` tanpa param; satu-satunya pemakai Angklung (dicatat di pesan commit).
4. **Alat** (semua baru di `$G2`, `_tools` tidak diubah): `g1c/kelim.py`, `g1c/gulung-tebal.py`, `g1c/rambut-dl.py`, `g1c/pergelangan-1c2.sh` (letak gugus dari JSON, bukan deteksi warna JPEG), `g1c/akhir-1c2.sh`, `sk/gerbang-1c2.sh`, `sk/banding-1c2.sh`, `sk/r4-beda-1c2.sh`, `sk/r1-regresi-1c2.sh`. `banding-angklung.jpg` memuat m1 dan f1 (4 baris).

### Kekurangan jujur G1c-2
- Anak tangga rompi→gulungan di punggung f1/f2 masih 4,5–5,2 cm (lengkung badan, bukan tebal gulungan); tebal gulungan di atas lapisan m2 median 2,5 cm (> 2 menurut ukur GLB; 1,8 cm menurut konstruksi).
- Baca buta: pelat anyam di sela tabung dibaca "lubang bersudut/clipping", rangka "melayang"; sarung masih juga "kilt/tartan"; lengan kampret "sosis"; wajah dasar "seperti wig" (f).
- Hitungan ketiak kiri naik pada m1/m2/f2, tetapi baji sama dan hitungan G1c sendiri berayun 980–2.367 antar-run untuk geometri ketiak yang sama.
- Kapsul, tempel, regang, gerak, kamera, kotak gelap hanya m1 dan f1 (sama G1c); perangkat nyata/GPU lemah tidak diuji.

### Isi `gerbang1c2/`
`angklung.jpg` (§10, 4 varian × 9 tampak), `pose-`, `popor-`, `jahit-`, `laga-`, `lobi-`, `bundel-angklung.jpg`, `gerak/` (5 film), `buta-angklung.jpg`, `banding-angklung.jpg` (G1c → G1c-2, m1 dan f1), `kamera-angklung.txt`, `hijau-pergelangan-angklung.jpg`, `beda-tabel.txt`, `beda.jpg`, `siluet.jpg`, `beda-panel/`, `penilaian.txt`. Teks baca buta utuh: `uji/buta-angklung-1c2.txt`; blokir: `uji/blokir-angklung-1c2.txt`; fungsi: `uji/fungsi-angklung-1c2.txt`.

### Untuk integrator (G1c-2)
1. `99ce2d7` siap digabung ke `uji` (cara sama dengan Maung); aset = aset yang diuji. Tidak ada merge/push dari eksekutor.
2. Bila Angklung dipoles lagi kelak (bukan pemblokir): pelat anyam di sela tabung ("lubang bersudut"), pola kotak yang masih dibaca "tartan", lengan kampret "sosis".
