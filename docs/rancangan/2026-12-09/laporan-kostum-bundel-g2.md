# Laporan G2 kostum bundel (eksekutor Opus, 9 Des 2026)

Arahan: `.wt/_plans/2026-12-09/kostum-bundel-g2.md` (atas rancangan induk `2026-12-04/kostum-bundel.md`, tabel §4 revisi
`2026-12-07/kostum-bundel-g1-revisi.md` + perubahan (a), (c), (d) G1c). Worktree `.wt/kostum-bundel` (`wip/kostum-bundel`).
`$G3 = .wt/_stage/kb-g2/`. Lembar gerbang: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/`.

Laporan ini ditulis bertahap (tahan putus). Status terkini ada di baris "Status" tiap kostum.

## char_ranger (Ranger Komodo, langka)

Status: **GAGAL (ketat, 1 butir visual: tongkat terbaca busur/"pemanah" di baca buta final)** — jatah habis (m1 3/3, varian 1/1,
final 1/1, baca buta 2/2). Patch `$G3/patch/char_ranger.patch` (+ `lobby-teks.patch`), aset TIDAK di-commit, pohon kerja dibiarkan apa
adanya (perubahan belum di-commit, HEAD 99ce2d7). Semua baris §4, ukuran, fungsi, regresi, dan uji beda LULUS. Berhenti di Ranger.

### Jejak tahap
- 9 Des: keadaan awal diperiksa: branch `wip/kostum-bundel`, HEAD `99ce2d7`, tree bersih; port 8875/9375/9475 kosong; disk bebas
  32 GiB (df -h); `costumes/` 40,15 MB (anggaran.py, MB = 10⁶ B).
- Gerbang dini A (sebelum bangun pertama; `$G3/beda-dini-ranger.txt`, model `$G3/sim/`): topeng sintetis dari tata letak piksel
  Rimba + wilayah Ranger menurut tinggi dunia; warna = ACES(albedo · E) dengan E dari jas putih Merah Putih per pita 10 cm; palet
  k-means 3 + ΔE simetris seperti kb-beda; dikoreksi bias validasi Rimba (model vs terukur ke 11 kostum, −4,3…+1,3).
  - Palet katalog §5.3: ΔE terkecil 6,4 (batik depan). Tangga (i)+(ii)+(iii) persis seperti tertulis: 7,8 (batik laga).
    Batik (cokelat-krem) ternyata pembanding terdekat, di samping Gurun/Rimba.
  - Pilihan: kemeja khaki jenuh-hangat #d0a850 (arah (i)), celana pendek & topi hijau botol-toska #356a66 (arah (ii): celana lebih
    gelap, tetapi hue hijau botol, bukan zaitun-cokelat; alasan di berkas dini), setangan hijau botol #1f4a3a (iii), penutup tengkuk
    krem #e0cfa0, gaiter kanvas #c0a070 sampai y 0,43, bot cokelat #5a3a22 → ΔE terkoreksi lobi ≥ 15,9–17 (depan ≥ 18,8), laga
    rimba 12,0, gurun 14,6, batik 16,6. Sasaran 16,5 tidak tercapai di laga (rimba/gurun); dicatat, lanjut bangun m1 lalu uji beda
    sungguhan (BARU=1). Tangga cadangan bila gagal: dipakai lewat ≤ 2 bangun ulang.
- Kode (tidak dihitung bangun: uji kode `--stage mesh` ke `$G3/coba/`, bukan aset): pustaka baru `topi_ranger` (mahkota berpuncak
  bercekung empat, tepi datar kaku ≤ 0,21 m dari sumbu kepala), `penutup_tengkuk` (1 rantai × 2, kelim jahit), `_kerah` + `setangan_leher`
  (pita di atas tepi leher kaus, segitiga punggung, simpul depan tanpa ujung terurai), `saku_dada`, `tongkat_cagak` (batang + cabang Y +
  sling bahu kiri berujung cincin di batang; garis z terbaik, celah punggung min 4,6 / median 5,9 cm), `botol_minum`, `_tinggi_w`; param
  baru `belt_pockets(paha, tebal)` (bawaan = lama); tekstur baru `sisik`, `ranting`. Pratinjau geometri workbench (`$G3/sk/lihat_glb.py`,
  `$G3/lihat/`): iterasi kode 3× (topi semula silinder "topi tinggi" → berpuncak; penutup tengkuk semula kotak sampai bahu → tirai
  pendek berlipat; dua ujung setangan berbentuk Λ → dibuang). LOD0 uji 15.014.
- Baris katalog `char_ranger` dipasang (belum di-commit) untuk uji peramban.
- **m1 #1 (`g2-m1a`, 334 dtk)**: LOD0 15.014 / LOD1 5.677, GLB 570,5 KB, tekstur 256,7 KB, pegas 2 (1 rantai). Lembar Cycles + lembar
  peramban (`$G3/lihat/cyc-m1a-*.jpg`, `r-m1a.jpg`) dilihat sendiri: siluet terbaca ranger (topi lapangan, tirai tengkuk, sling + tongkat
  cagak, botol, gaiter). Masalah: (1) gaiter berpalang ke betis seberang di tepi atas (sinar luar mengenai kaki lain, pola duri kelim G1c);
  (2) kemeja terbaca KUNING jenuh, bukan khaki; (3) sisik manik bertitik kuning terang terbaca manik/rajutan, pelindung tulang kering
  seperti kaus kaki rajut; (4) simpul setangan + pita depan terbaca dasi kupu-kupu; (5) kantong kargo paha kiri satu nada (kotak);
  (6) tirai tengkuk rata kaku.
- Gerbang dini A sungguhan (m1 #1, BARU, 13 kostum; `$G3/beda-m1a/`): **1 GAGAL** rimba↔ranger laga 0,115/11,2/D 1,15 (1−IoU < 0,12
  dan ΔE < 11,8; model memperkirakan 12,0). Lobi lulus lebar (rimba depan 20,3 · belakang 16,5; gurun ≥ 19,5; batik ≥ 18,3). Tanda dini
  lain: malam laga 0,113/16,4, tenun laga 0,124/14,8. Sebab: klaster gelap Ranger di laga (celana hijau botol + bot, L12 a−5 b0) dekat
  klaster gelap Rimba (L4, L14). Model: celana & topi hijau toska lebih terang #4a7f7a → laga rimba 12,7 → 17,2 (terkoreksi) → dipakai
  sebagai langkah tangga ke-1 (bangun ulang 1 dari 2) di m1 #2.
- Uji m1 #1 (`$G3/uji-m1a.log`): hijau dekat/badan/lobi 0 ✓ · tembus lobi 0,14 / maks 0,57 / > 1 cm 0, pistol/rev/smg 0/0/0,29,
  sel 0, padGap ✓, serong 0,25 ✓ · kamera 40 / 1.782 / 2,82 % ✓ · gerak (1 rantai) kedip 0, tenang 0,45, biaya 0,0003 ms ✓ · kotak gelap
  ✓ · GAGAL: bolong 2.245 (> 1.439; muka dalam celana pendek di tepi bawah + sedikit lubang lengan), kapsul darat 8,87 (botol × paha kiri
  lari6) dan udara 8,17 (ujung bawah tongkat × paha kanan, terjun; Mutlak 3,0) + sling × lengan kanan 4,4–7,8 (sisi kanan), tempel
  botol (p95 3,6; min −4,9 — catatan: tempel_cek hanya mengenal sisi depan/belakang, botol di samping), regang 222 > 218 (sling 24
  segitiga, maks 45× saat payung: bobot lengan di bahu).
- Perbaikan untuk m1 #2 (`g2-m1b`): celana & topi hijau toska #4a7f7a (tangga 1); kemeja khaki lebih gelap-redup #b8964e (khaki, bukan
  kuning; model min 15,6); gaiter `satu_sisi`; kantong kargo dibuang; `kelim_celana` (bibir bawah menutup celah kain–paha); gulungan
  lengan baju (`gulung_lengan`, seperti Maung); botol naik ke sabuk (y 0,95–1,07, θ 2,3) & lebih kecil; tongkat: ujung bawah (−0,10;
  0,86) di atas sendi pinggul; sling berhenti di atas sabuk depan-kanan + tali bawah pendek batang→sabuk belakang-kanan, bobot tanpa
  lengan; pelindung tulang kering 0,288–0,41 berbingkai kulit (bingkai atas turun 2,7 cm, jongkok); sisik lebih redup (kuning pudar
  #b9aa5c 10 %, celah lebih terang); simpul setangan kecil bulat agak ke kiri; tirai tengkuk berlipat 6. Uji tempel botol pakai
  salinan `$G3/alat/tempel_sisi.js` (arah normal sembarang; `_tools` tidak diubah). LOD0 uji kode 15.311.
- Lint katalog (`lint_skin.js`, peramban): 0 pelanggaran; bundel terdaftar 21, tampil 12 (11 → 12: `set_komodo` muncul). Baris katalog
  diperbarui: deskripsi "hijau toska … botol minum", palet `shirt #b8964e`, `pants #4a7f7a`.
- **m1 #2 (`g2-m1b`, 303 dtk)**: LOD0 15.311 / LOD1 5.775, GLB 584,3 KB, tekstur 276,3 KB. Uji (`$G3/uji-m1b.log`): hijau 0 ✓ · tembus maks
  0,56 ✓ · bolong 1.369 ✓ (≤ 1.439) · kapsul 4,39 / 2,16 / 8,75 / 0 ✓ · regang 207 / 3,18 % ✓ · kamera 40 / 1.609 / 2,72 % ✓ · gerak ✓ ·
  kotak gelap ✓ · tempel botol (tempel_sisi arah 2,3) GAGAL: diam 0,35/1,68, semua min −2,41 (lari5–7) — sisi dalam botol di pita
  sabuk masuk sabuk 8 mm (sabuk BL di selubung + 7,7 mm, botol diukur dari permukaan baju) dan pinggul bawah sabuk masuk saat lari.
  Uji beda sungguhan: **0 GAGAL**; rimba↔ranger laga 0,109/12,3/D 1,17 = PERINGATAN kalibrasi (margin 0,5 di atas 11,8).
  Simulasi warna pada render laga sungguhan (`pal.mjs` G1c, replika ±1): hijau toska lebih biru (×0,95/1,1/1,35 linear ≈ #48858c) →
  rimba laga ±14,0, lobi rimba +0,5–1,3, pasangan lain tetap → dipakai sebagai tangga ke-2 (terakhir) di m1 #3.
- **Baca buta tengah** (sonnet tanpa name, hanya path + `prompt-buta.txt`; lembar `$G3/lihat/buta-ranger-m1b.jpg`, m1 saja): topi dibaca
  "helm bulat … helm tentara Inggris (Brodie)" ✗ (kata gagal helm); tongkat dibaca "tongkat atau busur", ringkasan "prajurit atau
  pemanah" ✗ (keluarga kata gagal panah); segitiga setangan di punggung "tambalan atau panah menunjuk ke bawah" ✗; tirai tengkuk "penutup
  leher kain … tidak terbaca sebagai rambut" ✓ (juga "rok/kerudung kaku"); botol "kantin" ✓; kesan "tentara atau ranger bergaya
  perkemahan"; pelindung lengan "kamuflase/brokat" (bukan rajutan); baju "mustard datar tanpa detail"; wajah dasar "bengong" (di luar lingkup).
- Perbaikan untuk m1 #3 (`g2-m1c`, bangun m1 terakhir): topi model kampanye — mahkota tegak lalu meruncing ke puncak 4,5 cm di atas
  ubun-ubun dengan empat cekung diagonal (siluet berpuncak, bukan kubah "helm Brodie"); tongkat lebih tebal Ø 4,2→3,4 cm, cabang Y lebih
  besar (16/14 cm, 32°/−24°), mata kayu lebih besar, kulit kayu 35 % (bukan "busur"); sling lebih lebar (3,8 cm); setangan belakang =
  juntai membulat (U) berlipat, bukan segitiga lancip; kemeja diberi jahitan bahu belakang (`cloth(kuk=(1,40, 0,9))`, param baru, bawaan
  lama); tirai tengkuk dari |θ| ≥ 2,45 rad (tidak membingkai wajah dari depan), berlipat 5, krem sedikit lebih gelap #d8c69a; botol di
  sabuk (y 0,97–1,09) dengan muka dalam mengikuti sabuk sebenarnya (selubung + 7,7 mm); celana & topi #48858c (tangga ke-2); sisik lebih
  acak/redup. Uji kode (stage mesh): LOD0 15.344, tongkat celah punggung min 5,1 cm.
- m1 #3 pertama DIBUNUH pada 76 dtk (tidak dihitung): ukur GLB uji kode (`$G3/sk/ukur_glb.py`) menemukan tali botol berujung 1 m di luar
  badan (makna tuple `sabuk` botol diubah, ujung tali masih memakai arti lama). Diperbaiki (ujung tali di tepi atas sabuk), ukur ulang:
  E2 puncak 1,886 · E1 X min −0,185 · E3 Z min −0,204 · E6 tepi topi 0,219 m (≤ 0,22) · E7 botol pusat (0,147; 1,031; −0,104). Bangun ulang
  m1 #3 (`g2-m1c`).
- m1 #3 lembar Cycles (dilihat sendiri): topi berpuncak terbaca topi lapangan/kampanye (bukan kubah), tongkat tebal dengan cabang Y jelas di
  atas bahu kiri, juntai setangan membulat di punggung, jahitan bahu belakang terlihat, botol di sabuk kiri-belakang. Temuan: sisik manik di
  pelindung tulang kering terlihat memanjang mendatar dengan coretan diagonal kuning-jingga → terbaca "rajutan"; sebab yang ditemukan:
  nada manik dari hash indeks linear (kolom·7919 + baris·104729) berpola diagonal → diganti hash 2D (kolom, baris) untuk bangun varian/final
  (hanya tekstur, tanpa ubah geometri).
- **m1 #3 (`g2-m1c`, 324 dtk)**: LOD0 15.344 / LOD1 5.778, GLB 585,3 KB, tekstur 272,2 KB. Contoh tekstur sisik dengan hash 2D
  (`$G3/lihat/sisik-swatch2.png`, uji Blender terpisah): manik bulat tak seragam, zaitun dua nada + ±10 % kuning pudar, tepi kulit, tanpa
  lajur diagonal.
- Uji m1 #3 (`$G3/uji-m1c.log`, `rantai-m1c.log`): hijau 0 ✓ · tembus lobi 0,15 / maks 0,56 / > 1 cm 0, p/r/smg 0/0/0,29, sel 0, padGap ✓
  · bolong 1.372 ✓ · kapsul 4,68 (tiarap sling×lengan kiri) / 2,17 (payung) / 8,75 / 0 ✓ · regang 207 / 3,14 % ✓ · kamera 40 / 1.610 / 2,75 % ✓
  · gerak ✓ (kedip 0, tenang 0,45, biaya < 0,001 ms) · kotak gelap ✓ · tempel botol diam 0,45/0,62 ✓, semua pose p95 ≤ 1,79 ✓ tetapi min
  −0,5 di SEMUA pose (statis: bibir bawah botol terselip 5 mm di balik tepi bawah sabuk) → pita sabuk diperluas 1,4 cm ke bawah untuk
  bangun varian/final. Uji beda sungguhan m1 #3: **0 GAGAL**; rimba↔ranger laga 0,118/14,2/D 1,30 (kalibrasi, margin 2,4), lobi rimba
  19,3 / 16,8 / 17,2.
- Lembar peramban m1 #3 (`$G3/lihat/r-m1c.jpg`, dilihat sendiri): topi terbaca topi kampanye; juntai setangan membulat polos terbaca
  "bundaran hijau/tambalan" di punggung → untuk bangun varian/final diganti segitiga berujung membulat bersisi cembung + dua lipatan + kelim
  tepi hijau lebih terang berjahit (`setangan_kelim`), tersambung ke pita (uji kode: LOD0 15.384).
- Potongan baca buta m1 #3 (`$G3/lihat/buta-ranger-m1c.jpg`, dilihat sendiri, tanpa sub-agen): potongan kepala depan lobi (64 px) memotong
  mahkota → hanya tepi + pita terlihat (risiko tetap dibaca "helm"); sisi tirai tengkuk terlihat di samping rahang dari depan. Untuk
  bangun varian/final: muka bawah tepi topi berlapis krem #cdb98d (topi kain berlapis, bukan cangkang helm) dan tirai tengkuk mulai
  |θ| ≥ 2,65 rad (x ±0,061, tersembunyi di balik leher dari depan). Bangun varian pertama dibunuh pada 20 dtk (tidak dihitung) untuk
  memasukkan dua perubahan ini; dimulai ulang (`g2-var`, f1/m2/f2).
- `lobby.js` (keputusan 7, dua kalimat; belum di-commit, dipasang sebelum uji akhir supaya lembar toko/bundel memakai teks baru):
  `setDetail` → kalimat "Pakai keduanya: finisher kill naik satu tingkat." hanya bila `gs.th.fx && !gs.th.fx.lite` (Set Komodo = lite →
  tidak tampil); kaki tab Karakter → "Skin karakter dipakai di lobi dan pertandingan. Kostum bermodel punya bentuk sendiri; sebagian dengan
  kain dan rumbai yang bergerak." Sintaks diperiksa (`node --check`).
- Pustaka, jaga bawaan identik byte: `belt_pockets(tebal=1.0)` kini memakai ekspresi asli persis (0,017 dan larik offset tanpa perkalian)
  supaya urutan penjumlahan float tidak berubah untuk Gurun/Malam.
- **Bangun varian (`g2-var`, f1/m2/f2, tanpa lembar)**: memakai konfigurasi akhir (m1c + hash sisik 2D, juntai setangan berkelim, pita
  sabuk botol diperluas, lapis krem tepi topi, tirai tengkuk |θ| ≥ 2,65). f1: LOD0 15.096 / LOD1 5.732, tepi topi 0,203 m, tongkat celah
  punggung min 5,2 cm. Selesai 363 dtk (proses sempat dihentikan saat giliran terputus 11.16; keluaran lengkap: f1 11.13, m2 11.15,
  f2 11.17, manifest 11.17 → tidak dibangun ulang). m2 LOD0 15.417, f2 15.167; GLB 578,5–589,0 KB; tepi topi m2 0,219 / f2 0,203 (≤ 0,22).
  Uji (`$G3/rantai-var.log`, `uji-var.log`): hijau f1/m2/f2 0 ✓ · tembus 528 baris lobi 0,06 maks 0,66 > 1 cm 0 ✓ (sel > v3+0,5: 3 ≤ 24)
  · bolong f1 914 ✓ · kapsul f1 darat 3,29 / udara 1,49 / kendaraan 7,83 / tiarap 0 ✓ · kamera f1 38 px / kotak 1.467 / 2,73 % ✓
  · gerak f1 ✓ · tempel botol f1 diam 0,52/0,97, semua min −0,07 p95 1,89 ✓ (perbaikan tempel berhasil) · kotak gelap ✓
  · **regang f1 240 > 237 ✗** (kaus casualsuit06 148, celana 43, simpul setangan 21 [tumbang], sling 14, pita setangan 12 [tiarap]).
  Lembar diagnosa f1 (`$G3/lihat/r-var.jpg`, dilihat sendiri): saat bidik, kulit tengkuk f1 menembus pita setangan di belakang (pita
  tampak putus-putus di kamera pundak) — pita berbobot permukaan terdekat (kaus/rambut), bukan kulit leher. Kulit bahu kanan juga tampak
  menembus kaus casualsuit06 saat bidik (f1; zona lengan diizinkan uji hijau; lapisan dasar sama dengan Tenun/Maung) — tidak diubah.
- **Perbaikan sebelum bangun final** (`setangan_leher`, hanya Ranger): pita setangan berbobot kulit terdekat (`surface_w(B, 'skin', 4)`),
  simpul kaku berbobot pita di depan (rata-rata 3 kolom tengah). Juntai/kelim tetap ikut kaus. Cek kode f1 (STAGE=mesh, 30 dtk,
  `$G3/coba-kode7.out`) jalan. Target: regang f1 ≈ 207–219 (≤ 237), pita tidak tertembus kulit tengkuk saat bidik.
- **Bangun final (`g2-final`, 4 varian + lembar Cycles, 1.059 dtk, rc 0)**: LOD0 m1 15.384 / f1 15.096 / m2 15.417 / f2 15.167, LOD1 ≤ 5.813,
  GLB 578,5–589,0 KB, tekstur 264,8–273,3 KB. Rantai `$G3/rantai-final.log`: regresi pustaka ∥ uji akhir 4 varian → gerbang2 → blokir →
  beda 13 → kamera → ukuran.
- **Uji akhir** (`akhir2`): semua baris §4 LULUS (tabel di bawah); regang f1 turun 240 → 219 (simpul 21 → 0, pita 12 → 0), m1 tetap 207.
- **Gerbang2**: lembar utama `gerbang2/ranger.jpg`, pose, popor, jahit, laga, lobi, toko, bundel, buta (semua dilihat sendiri). muat kartu
  178 ms / pakai 17 ms, konsol 0, blokir tepat 1 warn, fungsi (beli → pakai → Koleksi → ganti → laga → rekan → bundel 1.600 = 800 + 800) ✓.
- **Baca buta final** (sonnet tanpa name, `gerbang2/buta-ranger.jpg` + `prompt-buta.txt`): "ranger, pramuka, atau pemanah bertopi teal …
  busur di punggung". Potongan 6 (punggung penuh): "busur kayu panjang … kesan pertama: pemanah atau penjaga hutan"; potongan 4: "tongkat
  atau busur kayu". Tirai tengkuk "penutup leher … seperti taplak/tisu ditempel kaku" (gangguan no. 1), wajah dasar "panik/murahan",
  ban sisik "selang/perban", segitiga setangan "emblem/tambalan, hampir panah". Topi: "topi ranger/pramuka/legiun asing" (helm hilang ✓).
- **Vonis**: GAGAL ketat. "pemanah" memuat kata gagal "panah" sebagai kesan utama potongan 6 dan §3.1 menuntut tongkat terbaca tongkat
  kayu, bukan senjata. Penyebab di lembar buta: sling cokelat sejajar tongkat panjang = busur + tali busur. Temuan sama dengan baca buta
  tengah (m1b); penebalan & cabang Y (m1c) tidak cukup. Penilaian lengkap: `gerbang2/penilaian.txt`.

### Tabel §4 (akhir2)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat/badan/lobi | 0 | 0/0/0 | 0/0/0 | 0/0/0 · 0/0/0 |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,15 · maks 0,65 · 0 · 2 (704 baris, 4 varian) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 | 0 / 0 / 0,29 ✓ · ✓ · maks 0,26 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 1.372 | 915 | – |
| Kapsul darat/udara/kendaraan/tiarap | ≤ 7,0/3,0/11,5/2,0 | 4,68/2,17/8,75/0 | 3,29/1,49/7,83/0 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 207 ; 2,96 % | 219 ; 2,68 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38/≤ 2.051 · f1 ≥ 37/≤ 2.007 · ≤ 3,97 | 40 / 1.609 / 2,75 % | 38 / 1.465 / 2,73 % | – |
| Tempel botol diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,47/0,78 · −0,19/1,86 | 0,52/0,97 · −0,07/1,89 | – |
| Gerak (NaN, ruas, kedip, tembus) | lulus | ✓ | ✓ | – |
| Kotak gelap | lulus | ✓ | ✓ | – |
| Amplop E2 / E6 | ≤ 2,02 / ≤ 0,22 | 1,886 / 0,219 maks (m2) | | |
| LOD0 / LOD1 | ≤ 16 rb / 6,5 rb | 15.384 / 5.806 | 15.096 / 5.732 | 15.417/5.813 · 15.167/5.753 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 587,8 / 273,3 / 0,870 | 578,5 / 264,8 / 0,852 | ≤ 589,0 / 270,1 / 0,868 |
| Folder 4 varian | ≤ 3,6 MB | 3,43 MB | | |
| Muat kartu / pakai | ≤ 1,5 s / ≤ 226 ms | 178 ms / 17 ms | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Uji beda 13 | GAGAL 0 | 0 (terdekat rimba↔ranger laga 0,113 / ΔE 14,0 / D 1,27) | | |
| Regresi pustaka | identik byte | batik, garuda, maung, gurun m1 SAMA | | |

### Penyimpangan
Lihat `$G3/catatan-penyimpangan.txt` (16 butir): palet hijau toska (#48858c) + khaki #b8964e lewat dua langkah tangga; belt_pockets
pipih tanpa kantong; tongkat ujung bawah di atas pinggul (kapsul), botol di atas sabuk; sling berhenti di sabuk; topi kampanye (bukan kubah
topi_rimba) + lapis krem tepi; tongkat lebih tebal + cabang 16/14 cm; juntai setangan berujung membulat berkelim; jahitan bahu belakang
(cloth kuk); tambahan lengan digulung, saku dada, kelim celana, rambut; setangan pita berbobot kulit + simpul kaku (sesudah uji varian).

### Kekurangan jujur
- Tongkat + sling sejajar terbaca busur (alasan GAGAL). Usul (keputusan integrator): sling hanya dua tali pendek ke sabuk/bahu (tanpa tali
  panjang sejajar), atau tongkat lebih pendek dengan cabang Y di bawah topi, atau tongkat di tangan kiri.
- Tirai tengkuk terbaca "taplak/tisu ditempel" (panel kaku); botol terbaca "kantong"; kaus casualsuit06 berleher bulat, tekstur "buram".
- f1/f2 saat bidik: pita setangan masih tergerigi kulit leher di sisi (lembar kepala f2, jahit f1 bahu); kulit bahu kanan f1 menembus kaus
  saat bidik (zona lengan diizinkan uji hijau, lapisan dasar sama dengan Tenun/Maung).
- Wajah kepala dasar "panik/murahan" (di luar lingkup kostum).

### Tidak diuji
Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring; kapsul/tempel/regang/gerak/kamera/kotak gelap hanya m1 & f1; interaksi
bagian vs bagian (topi/tongkat saat kepala menoleh).

### Paragraf HANDOFF (siap tempel)
### Kostum bundel — gelombang 2: char_ranger (9 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_ranger GAGAL ketat (1 butir visual) → tidak di-commit; patch `.wt/_stage/kb-g2/patch/char_ranger.patch` (aset + 3 skrip
  Blender + CREDITS + skins.js) dan `lobby-teks.patch` (dua kalimat keputusan 7) di atas 99ce2d7. Perubahan masih di pohon kerja worktree.
- **Alasan**: baca buta final membaca tongkat cagak + sling sejajar sebagai "busur kayu … pemanah" (kata gagal "panah"; §3.1 tongkat bukan
  senjata). Semua baris §4 lulus (regang m1 207 / f1 219, tembus lobi 0,15 maks 0,65, kamera 40/38 px, bolong 1.372/915), LOD0 ≤ 15.417,
  GLB ≤ 589 KB, 4 varian 3,43 MB, uji beda 0 GAGAL (terdekat rimba↔ranger laga 0,113/14,0), regresi batik/garuda/maung/gurun identik byte.
- **Desain**: topi kampanye toska #48858c + pita cokelat + tirai tengkuk krem berkelim (1 rantai pegas), kemeja khaki #b8964e
  (casualsuit06, jahitan bahu, lengan digulung, saku dada), setangan hijau (pita berbobot kulit, juntai berujung membulat), tongkat cagak
  kayu bercabang Y + sling, botol kanvas di sabuk kiri-belakang, celana pendek toska berkelim, pelindung sisik manik (lengan kiri, tulang
  kering), gaiter, bot. Pustaka baru: topi_ranger, penutup_tengkuk, _kerah, setangan_leher, saku_dada, tongkat_cagak, kelim_celana,
  botol_minum; param baru berbawaan lama: belt_pockets(paha, tebal), gaiter(satu_sisi), cloth(kuk); tekstur sisik, ranting.
- **Keputusan integrator**: terima apa adanya (terapkan patch + commit) atau ubah sling/tongkat (usul di laporan G2) dengan jatah baru.


## char_ranger — revisi G2b (keputusan integrator: jatah baru m1 2, varian 1, final 1, baca buta 2)

Status: **GAGAL (ketat), jatah G2b habis** → patch `$G3/patch/char_ranger.patch` (di atas 74349b0), tidak di-commit. HEAD 74349b0
(lobby.js sudah di-commit integrator). Rem 80 % dicabut hari ini; tanpa polling.

### Jejak tahap G2b
- **Temuan sebelum mengubah**: sebaran verteks GLB m1 (`$G3/sk/sling_glb.mjs`) menunjukkan sling di punggung hanya di y 1,45–1,55
  (cincin atas) dan 0,95 (tali bawah), jadi tidak ada tali sejajar batang. Garis gelap sejajar tongkat di lembar buta/jahit adalah
  **lajur sisa kulit kayu pada tekstur `ranting`** (bercak fbm memanjang v × 2,6/m → satu lajur cokelat tua sepanjang sisi batang) =
  "tali busur". Ditambah sling dada (bahu kiri → pinggul kanan) yang bersama batang punggung meniru busur yang disandang.
- **Perubahan m1 G2b #1 (`g2b-m1a`)**:
  - Tongkat: ujung bawah (−0,06; 0,965) di sabuk (dulu 0,86), batang ±0,80 m (dulu 0,90), cabang Y 0,20 m @ 38° + 0,17 m @ −30°
    (dulu 0,16/0,14 @ 32/−24°), cabang lebih tebal (0,95→0,66 r), r atas 0,018. Tekstur `ranting`: sisa kulit bercak pendek
    (u × 34, v × 8,5; 28 %), mata kayu lebih rapat (8,5 cm) & besar.
  - Sling dada dibuang: tali bahu kiri pendek berhenti di depan bahu (y_ujung 1,47) + tali pendek ke sabuk (ikat 1,46 / 1,00), lebar 3,2 cm.
  - Tirai tengkuk: kain mengikuti lengkung topi → kepala/leher (2,8 cm di luar permukaan, ≥ 1,8 cm), kelim melebar ke luar 1,4 cm,
    2,5 lipatan lembut tegak simetris (amplitudo 6 mm), lebar |θ| ≥ 2,45 (dulu 2,65), kelim 10 mm; warna #cdb98d (= lapis tepi topi),
    kelim #a8925f; pegas tetap 1 rantai × 2.
  - Opsional murah: sisik manik 1,4 cm (dulu 1,2), celah lebih gelap, kubah lebih terbaca, dua nada zaitun lebih dekat (bukan kamuflase).
  - Cek kode (STAGE=mesh, 42 dtk): tirai kelim y 1,635 tengah, jari-jari 0,128 → 0,121 (kelim); tongkat celah min 5,1 cm, ujung cabang
    x 0,366 / y 1,866.
- **m1 G2b #1 (`g2b-m1a`, 281 dtk)**: LOD0 15.273 / LOD1 5.782, GLB 583,8 KB, tekstur 270,8 KB. Uji m1 (`$G3/rantai-g2b-m1a.log`):
  hijau 0 · tembus lobi 0,14 maks 0,57 > 1 cm 0 sel 0 · bolong 1.376 · kapsul 4,44/2,16/8,75/0 · regang 204 · kamera 40/1.606/2,76 % ·
  gerak ✓ · tempel ✓ · kotak gelap ✓ · beda 13: 0 GAGAL (rimba↔ranger laga 0,119/14,7, naik dari 0,113/14,0). E6 0,219.
  Lembar sendiri (Cycles + `lihat/r-g2b-m1a.jpg` + potongan buta): Y besar terbaca di atas bahu kiri, kayu bermata, lajur kulit hilang;
  tetapi dari jauh tabung 8 sisi tipis + bayangannya masih tampak "batang terang + garis gelap" (potongan buta 6). Sisik 1,4 cm
  terbaca daun/kamuflase bergaris jingga → dikembalikan ke G2. Warna tirai #cdb98d mendekati kulit (tirai tampak tudung/perban) →
  kembali krem #d8c69a.
- **Perubahan m1 G2b #2 (`g2b-m1b`, m1 terakhir)**: tongkat lebih tebal r (0,025; 0,021), tabung 12 sisi (param baru `ns`, bawaan 8),
  kayu #a8824e / kulit #5e4128 34 %, jarak punggung 4,0 cm (≥ 4); tali bahu berhenti di y 1,50; tirai krem #d8c69a/#b5a170, ikut 3,2 cm,
  kelim melebar 1,8 cm, lipatan 8 mm; sisik kembali ke bawaan G2. Baca buta tengah dijadwalkan pada m1b (m1a sudah diketahui cacatnya).
- **m1 G2b #2 (`g2b-m1b`, 269 dtk)**: LOD0 15.367 / LOD1 5.812, GLB 587,6 KB, tekstur 271,1 KB. Uji m1: hijau 0 · tembus lobi 0,15 maks
  0,56 > 1 cm 0 sel 0 · bolong 1.361 · kapsul 4,44/2,16/8,75/0 · regang 206 · kamera 40/1.608/2,78 % · gerak/tempel/kotak gelap ✓ ·
  beda 0 GAGAL, rimba↔ranger laga 0,124/14,5 (tanpa peringatan kalibrasi). Jatah m1 G2b habis (2/2).
- **Baca buta tengah G2b** (sonnet, `lihat/buta-ranger-g2b-m1b.jpg`): ringkasan "ranger atau pemanah ala pramuka, atau penjaga hutan".
  Potongan 6 (punggung jauh): "tali kulit cokelat menyilang … dan busur panjang berwarna kayu … pemanah atau ranger hutan"; potongan 4:
  "tali panah, tongkat, atau busur"; potongan 5: "topi ranger … penutup leher legionnaire … batang kayu (busur atau tongkat)". Tirai
  (potongan 3, dikira wajah tertutup): "serbet/taplak/lap … kaku"; ban sisik kini "bermotif sisik" (tetap "perban"); potongan dekat 1 & 3
  menyebut "helm teal" (topi tak berubah sejak G2 final yang dibaca "topi").
  Diagnosa (potongan 6 diperbesar): dari jauh tekstur kulit kayu lebur; batang tampak pita terang lurus bertepi gelap (sisi gelap tabung
  + bayangan) = busur + tali. Perbaikan untuk varian/final: siluet tak rata (benjolan ±8 % + mata kayu menonjol), 3 tunggul ranting
  menyamping 2,4–3,2 cm, batang Ø 5,6/4,6 cm, bercak/gelang kulit dari derau 3D (±11 cm, terlihat dari jauh, tanpa kampuh u). Tirai:
  kelim lebih melengkung (turun 0,105/0,06), lipatan 12 mm, kelim melebar 2,2 cm. Cek kode f1 (STAGE=mesh, 50 dtk) jalan.
- **Bangun varian G2b (`g2b-var`, f1/m2/f2, 349 dtk)**: LOD0 f1 15.158 / m2 15.481 / f2 15.229, GLB 583,7–594,2 KB, tekstur 262–271 KB.
  Uji (`$G3/rantai-g2b-var.log`): hijau 0 (3 varian) · tembus 528 baris lobi 0,06 maks 0,65 > 1 cm 0 sel 2 · bolong f1 924 · kapsul f1
  3,29/1,49/7,83/0 · regang f1 213 / 2,61 % · kamera f1 38/1.463/2,76 % · gerak ✓ · tempel ✓ · kotak gelap ✓ · E6 m2 0,219.
  Lembar f1 (`lihat/r-g2b-var.jpg`): batang berbercak kulit besar (dari jauh tidak lagi pita polos), siluet sedikit bergelombang; tirai
  bertengah punggung lipatan → terbaca "hidung/masker" dari belakang.
- **Sebelum final** (tak teruji m1 sebelum final; aman geometri): lipatan tirai dibalik (tengah melekuk ke dalam, dua lipatan keluar di
  ±0,4 lebar; amplitudo sama), sisa kulit 32 %. Arsip log G2 final: `*-g2.*`, `gerbang2/penilaian-g2.txt`.
- **Bangun final G2b (`g2b-final`, 4 varian + lembar Cycles, 1.047 dtk, rc 0)**: LOD0 m1 15.447 / f1 15.159 / m2 15.480 / f2 15.230,
  LOD1 ≤ 5.849, GLB 583,8–594,2 KB, tekstur 262,1–273,3 KB, 4 varian 3,44 MB. Rantai `$G3/rantai-final.log` (log G2 diarsip `*-g2.*`).
- **Uji akhir** (`akhir2`): semua baris §4 LULUS (tabel di bawah). Amplop `$G3/ukur-final.txt`: E2 1,886, E1 −0,185, E3 −0,237, E6 0,219.
- **Gerbang2** (semua lembar dilihat sendiri): Y besar terbaca di atas bahu kiri, batang bermata bertunggul, tanpa sling dada; tali bahu
  pendek + cincin sabuk. muat kartu 153 ms / pakai 16 ms, konsol 0, blokir tepat 1 warn, fungsi (beli → pakai → Koleksi → ganti → laga →
  rekan → bundel 1.600 = 800 + 800) ✓. Uji beda 13: 0 GAGAL (rimba↔ranger laga 0,128/14,2/1,36). Regresi batik/garuda/maung/gurun SAMA.
- **Baca buta final G2b** (sonnet tanpa name, `gerbang2/buta-ranger.jpg`): ringkasan "ranger atau pramuka kartun murahan … tongkat atau
  senapan kayu di punggung". Potongan 4 "tongkat kayu atau tali"; potongan 6 "tali atau senapan kayu … menyilang diagonal", kesan pertama
  "ranger … yang membawa tongkat kayu". Tirai (potongan 3): "handuk atau serbet yang ditempel di kepala"; gangguan no. 1 "handuk/serbet
  ditempel, bentuknya kaku dan tepinya bergerigi". Potongan 1: "helm hijau-tosca"; potongan 5: "topi ranger … pramuka atau polisi hutan".
- **Vonis G2b**: GAGAL ketat. (1) Tirai melanggar syarat integrator "tidak boleh terbaca taplak, tisu, atau kaku" (handuk/serbet, kaku;
  dari belakang tetap panel persegi 15 × 9 cm). (2) Tongkat naik ke "tongkat kayu" sebagai kesan utama (busur/panah/pemanah hilang), tetapi
  "senapan" (kata gagal Ranger) masih muncul sebagai alternatif dan cabang Y tidak disebut. Jatah habis → patch, tidak berputar.
  Penilaian: `gerbang2/penilaian.txt` (G2: `penilaian-g2.txt`).

### Tabel §4 G2b (akhir2)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat/badan/lobi | 0 | 0/0/0 | 0/0/0 | 0/0/0 · 0/0/0 |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,15 · maks 0,65 · 0 · 2 (704 baris, 4 varian) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 | 0 / 0 / 0,29 ✓ · ✓ · maks 0,26 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 1.369 | 928 | – |
| Kapsul darat/udara/kendaraan/tiarap | ≤ 7,0/3,0/11,5/2,0 | 4,44/2,16/8,75/0 | 3,29/1,49/7,83/0 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 208 ; 2,97 % | 213 ; 2,61 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38/≤ 2.051 · f1 ≥ 37/≤ 2.007 · ≤ 3,97 | 40 / 1.608 / 2,79 % | 38 / 1.462 / 2,76 % | – |
| Tempel botol diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,47/0,78 · −0,19/1,86 | 0,52/0,97 · −0,07/1,89 | – |
| Gerak (NaN, ruas, kedip, tembus) | lulus | ✓ | ✓ | – |
| Kotak gelap | lulus | ✓ | ✓ | – |
| Amplop E2 / E6 | ≤ 2,02 / ≤ 0,22 | 1,886 / 0,219 | 1,886 / 0,202 | 0,219 · 0,203 (E6) |
| LOD0 / LOD1 | ≤ 16 rb / 6,5 rb | 15.447 / 5.841 | 15.159 / 5.768 | 15.480/5.849 · 15.230/5.790 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 593,0 / 269,3 / 0,871 | 583,8 / 263,0 / 0,856 | ≤ 594,2 / 273,3 / 0,876 |
| Folder 4 varian | ≤ 3,6 MB | 3,44 MB | | |
| Muat kartu / pakai | ≤ 1,5 s / ≤ 226 ms | 153 ms / 16 ms | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Uji beda 13 | GAGAL 0 | 0 (terdekat rimba↔ranger laga 0,128 / ΔE 14,2 / D 1,36) | | |
| Regresi pustaka | identik byte | batik, garuda, maung, gurun m1 SAMA (HEAD 74349b0) | | |

### Kekurangan jujur G2b
- Tirai tengkuk tetap "handuk/serbet ditempel, kaku" (alasan GAGAL). Penyebab: dari jarak buta tirai 15 × 9 cm terbaca satu panel
  persegi terang di bawah tepi topi; lipatan 12 mm dan kelim melebar 2,2 cm tidak terbaca. Usul (keputusan integrator): tirai tetap bernada
  beda dari topi (§3.1) tetapi lebih gelap dari krem (khaki/zaitun pudar) dan lebih panjang-sempit mengikuti leher dengan lipatan ≥ 2 cm,
  atau lepas tirai dari ciri §3.1 (dari belakang tongkat + juntai setangan sudah terbaca).
- Tongkat masih punya alternatif "senapan kayu"; bercak kulit kayu besar terbaca "noda/tekstur rusak".
- Potongan wajah depan membaca topi sebagai "helm" (dari belakang "topi ranger"); f1/f2 saat bidik pita setangan masih tergerigi kulit
  leher di sisi; kulit bahu kanan f1 menembus kaus saat bidik.

### Paragraf HANDOFF G2b (siap tempel)
### Kostum bundel — gelombang 2: char_ranger revisi G2b (9 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_ranger G2b GAGAL ketat, jatah habis → tidak di-commit; patch `.wt/_stage/kb-g2/patch/char_ranger.patch` (aset 4 varian
  + 3 skrip Blender + CREDITS + skins.js) di atas 74349b0, `git apply --check` OK. Perubahan masih utuh di pohon kerja worktree.
- **Alasan**: baca buta final membaca tirai tengkuk sebagai "handuk/serbet ditempel, kaku" (syarat integrator: tidak boleh taplak, tisu,
  atau kaku); tongkat kini "tongkat kayu" (busur/panah hilang) tetapi "senapan kayu" masih muncul sebagai alternatif.
- **Angka**: semua baris §4 lulus (regang m1 208 / f1 213, tembus lobi 0,15 maks 0,65 > 1 cm 0, kamera 40/38 px, bolong 1.369/928),
  LOD0 ≤ 15.480, GLB ≤ 594 KB, 4 varian 3,44 MB, uji beda 0 GAGAL (terdekat rimba↔ranger laga 0,128/14,2), regresi pustaka identik byte.
- **Perubahan G2b**: tongkat cagak tabung 12 sisi Ø 5,6/4,6 cm bersiluet benjol, 3 tunggul ranting, cabang Y 20/17 cm @ 38°/−30°, ujung
  bawah di sabuk, tekstur `ranting` bercak kulit derau 3D; sling dada dibuang (tali bahu pendek + cincin sabuk); tirai tengkuk mengikuti
  lengkung topi → leher dengan lipatan tegak dan kelim melebar. Param baru berbawaan lama: tongkat_cagak(ns, benjol, taji),
  penutup_tengkuk(ikut, kembang, lipat).


## char_ranger — percobaan terakhir G2c (keputusan integrator: jatah m1 1, varian 1, final 1, baca buta 1 final)

Status: **LULUS (10 Des)** → satu commit di `wip/kostum-bundel` `0df0adc`; jatah G2c habis (m1 1/1, varian 1/1, final
1/1, baca buta 1/1). Berhenti di Ranger (Layang/Piring/Gebyok belum dimulai). HEAD sebelum commit 65914e1 (integrator cherry-pick perbaikan kaki 6b112b8: jongkok/mendarat IK dua tulang). Aturan baru:
kapsul paha jongkok/mendarat ≤ median 12 kostum terkirim di rig baru (tabel `laporan-masukan-9des.md` butir 3): m1 jongkok 6,49 /
mendarat 4,58, f1 jongkok 3,92 / mendarat 3,74 (median 12 nilai; rimba ghillie × lengan dihitung 0 atau nilainya: median sama). Kata
gagal baca buta hanya dihitung bila kesan UTAMA sebuah potongan atau muncul di ≥ 2 potongan/ringkasan.

### Jejak tahap G2c
- **Ukur awal di rig baru (aset G2b, tanpa bangun)** `$G3/kapsul-m/g2b-*.json` (salinan kb-kapsul-m.js milik eksekutor masukan, pose
  jongkok + mendarat): kapsul paha m1 7,82 / 5,09, f1 6,47 / 3,94 → GAGAL keempatnya; penyebab `sisik_tali1` (cincin kulit penuh di
  tepi atas pelindung tulang kering, sisi betis) masuk kapsul paha saat lutut dilipat lebih dalam.
- **Perubahan G2c**:
  - Tirai tengkuk dibuang (fungsi `penutup_tengkuk` dihapus dari pustaka; tanpa pegas → skins.js tanpa `spring`, teks toko tanpa
    "penutup tengkuk"). Topi: tali keringat `topi_dalam` (cincin kulit gelap dari tepi dalam muka bawah tepi sampai 3 mm di atas kulit
    kepala, di dalam cangkang rambut) menutup celah topi ↔ kepala di semua sisi; `topi_ranger` kini hanya mengembalikan mesh.
  - Tongkat: desain G2b, batang lebih tegak di punggung kiri: ujung bawah (0,04; 0,965), titik cabang (0,19; 1,71) → miring 11,4° (G2b
    19,6°). Jarak cabang ↔ tepi topi 5,9 cm, batang ↔ botol 6,1 cm, celah punggung ≥ 4,7 cm (cek kode `$G3/sk/jarak_glb.py`).
  - Pelindung tulang kering: bingkai kulit tepi atas hanya busur depan 220° (tali melingkar betis tetap di tepi bawah).
  - Perbaikan bobot: `_tinggi_w` / bobot sling kini 17 tulang (tanpa pegas, matriks NBW tidak lagi dipakai semua bagian → LOD gagal
    concatenate pada cek kode pertama).
- **Cek kode (STAGE=mesh, m1+f1, 56 dtk; aset dipasang sementara, lalu aset G2b dikembalikan & dicek sama dengan patch)**: LOD0 m1 15.302 /
  f1 15.016; kapsul paha m1 3,48 / 2,16, f1 2,77 / 1,39 ✓ (maks semua anggota jongkok: kelim × betis m1 5,67, f1 4,05 — bukan kapsul paha,
  baris darat ≤ 7,0 ✓); kelompok darat/udara/kendaraan m1 5,67/2,16/8,75, f1 4,05/1,49/7,83 ✓; pratinjau workbench `lihat/g2c/k2-*`.
- **m1 G2c (`g2c-m1`, 297 dtk, jatah m1 1/1)**: LOD0 15.302 / LOD1 5.785, GLB 588,1 KB, tekstur 271,5 KB, pegas 0. Uji m1
  (`$G3/rantai-g2c-m1.log`): hijau 0 · tembus lobi 0,15 maks 0,56 > 1 cm 0 sel 0 · bolong 1.397 (≤ 1.439) · kapsul darat 5,67 (jongkok
  kelim × betis, rig baru) / udara 2,16 / kendaraan 8,75 / tiarap 0 · kapsul paha jongkok 3,48 / mendarat 2,16 ✓ · regang 209 / 3,01 % ·
  kamera 40/1.604/2,81 % · tempel botol ✓ · kotak gelap ✓ · lekuk ✓ · E2 1,886 · beda 13: 0 GAGAL (rimba↔ranger laga 0,125/13,9).
  Lembar sendiri (`lihat/r-g2c-m1.jpg` + 2 sudut baru dari belakang-bawah, Cycles `lihat/g2c/siklus-m1.jpg`): belakang topi rapat (rambut
  pendek gelap di bawah tepi, muka bawah krem, tanpa celah/lubang), tongkat tegak di punggung kiri dengan Y jelas di atas bahu kiri.
- **Varian G2c (`g2c-var`, f1/m2/f2, 395 dtk, jatah 1/1)**: LOD0 f1 15.016 / m2 15.337 / f2 15.087, GLB 579,1–589,4 KB, tekstur 260–273 KB.
  Uji (`$G3/rantai-g2c-var.log`): hijau 0 (3 varian) · tembus 528 baris lobi 0,07 maks 0,66 > 1 cm 0 sel 3 · bolong f1 986 · kapsul f1
  4,05 (kelim × betis) / 1,49 / 7,83 / 0 · kapsul paha f1 jongkok 2,77 / mendarat 1,39 ✓ · regang f1 216 / 2,65 % · kamera f1
  38/1.464/2,81 % · tempel ✓ · kotak gelap ✓ · E2 1,886. Lembar f1 (`lihat/r-g2c-var.jpg`): belakang topi rapat; kekurangan lama f1 tetap
  (pita setangan tergerigi di sisi, kulit bahu kanan saat bidik). Tanpa perubahan kode sesudah varian.
- **Bangun final G2c (`g2c-final`, 4 varian + lembar)** dijalankan; log final G2b diarsip `*-g2b.*`, `gerbang2/penilaian-g2b.txt`,
  `gerbang2/g2b/`.
- **Bangun final G2c selesai** (`bangun-final.out` 9 Des 17.43, rc 0): LOD0 m1 15.302 / f1 15.016 / m2 15.337 / f2 15.087, LOD1 ≤ 5.793,
  GLB 579,1–589,4 KB, tekstur 260,0–273,1 KB, 4 varian 3,42 MB, tulang 17 (pegas 0). Rantai `$G3/rantai-final.log`.
- **Uji akhir** (`akhir2`, 9 Des 17.43–17.46): semua baris §4 LULUS (tabel di bawah). Regresi batik/garuda/maung/gurun m1 SAMA (HEAD 65914e1,
  18.11). Amplop `$G3/ukur-final.txt`: E2 1,886, E1 −0,185, E3 −0,237, E6 m1/m2 0,223 · f1/f2 0,201 (lihat butir E6).
- **Gerbang2 9 Des**: lembar ranger/jahit (17.47), pose (17.48), popor (17.48), kamera-ranger.txt dan ukuran jadi. **Chrome 9375 mati ±17.49**
  (ECONNREFUSED; Blender regresi berjalan bersamaan) di tengah gerak "lari belakang": gerak (4 dari 5 skenario), buta, muat, toko, fungsi, blokir
  ulang, uji beda 13, dan kapsul rig baru GAGAL JALAN (bukan karena aset). Eksekutor terputus ±18.25 (internet), Mac reboot.
- **10 Des 09.03–09.12, ulang tanpa bangun** (eksekutor baru; `$G3/sk/ulang-g2c.sh`, log `$G3/ulang-g2c.log`, 0 ECONNREFUSED; bukan jatah baru):
  - gerbang `LANGKAH="gerak buta muat toko fungsi"` (`$G3/gerbang-ranger-ulang.log`): gerak 5 skenario (56/56/47/47/47 frame), buta 12 potongan
    (09.07), muat kartu 125 ms / pakai 13 ms (logs 0), toko, fungsi: beli → pakai → Koleksi → ganti cepat → asap err 0 → laga 13 keadaan
    (log []) → rekan m1/m2/f1/f2 (logs 0) → bundel set_komodo 1.600 = 800 + 800 ✓;
  - blokir ulang (profil tanpa kostum, halaman segar, f2): tepat 1 warn, profil dipulihkan sama (`uji/blokir-ranger-g2.txt`);
  - uji beda 13: GAGAL 0, kalibrasi 0, terdekat rimba↔ranger laga 0,124/13,9/1,32 (`gerbang2/beda-nilai.txt`);
  - kapsul rig baru final (`$G3/kapsul-m/akhir-{m1,f1}.json`): paha m1 jongkok 3,48 / mendarat 2,16, f1 2,77 / 1,39 ✓ (sama dengan g2c-m1/var).
- **E6 (keputusan integrator)** `$G3/sk/e6_sumbu.mjs` → `$G3/e6-sumbu.txt`: verteks `topi_tepi` G2c sama dengan G2b (posisi pada 1 mm). Kulit
  kepala kostum di bawah topi kini lebih rendah (hy m1 1,788; G2b 1,800; kepala dasar 1,850), jadi pita "mahkota" `ukur_glb` (y > hy − 0,10) ikut
  memuat dahi dan zc maju 3 mm (0,062 → 0,065; dasar 0,053). Tepi m1/m2: 0,223 thd sumbu kostum sendiri · 0,219 thd sumbu G2b · **0,210 thd sumbu
  kepala dasar** (characters/m1.glb LOD0, verteks bertulang dominan head); f1/f2 0,201 · 0,202–0,203 · 0,202. → artefak ukur, baris E6 LULUS.
- **Lembar dilihat sendiri** (ranger, jahit, pose, popor, gerak lari belakang/jongkok/payung, toko, laga, lobi, bundel, buta): Y besar jelas di atas
  bahu kiri di semua tampak dan 8 azimut toko; belakang kepala rapat (rambut di bawah tepi, tanpa celah); tongkat diam di punggung saat lari,
  jongkok IK, dan payung; teks toko tanpa "penutup tengkuk"; bundel 99.999 → 98.399. Kekurangan lama f1 tetap (pita setangan tergerigi di sisi
  leher saat bidik).
- **Baca buta final G2c** (sonnet tanpa name, `gerbang2/buta-ranger.jpg` 10 Des 09.07, prompt integrator): ringkasan "ranger atau pramuka dengan
  seragam kuning mustard, topi Smokey Bear teal, sabuk dan kantin … membawa tongkat atau papan kayu di punggung". Potongan 1/7 "topi bulat hijau
  teal" (tanpa "helm"); 3/9 rambut "bergaris … seperti sikat atau bulu", leher "oranye kemerahan"; 5/11 "topi ranger lebar ala Smokey Bear …
  segitiga hijau teal terbalik … tongkat atau papan kayu … ranger atau pramuka"; 6/12 "tongkat atau papan kayu … botol kecil (kantin) … backpacker
  atau ranger"; 2/8 sisik "perban atau gelang kain … murahan"; 4/10 punggung "karung/goni". Simbol menonjol: segitiga setangan "seperti panah atau
  tanda V". Gangguan: tekstur wajah/rambut kasar; punggung polos; lengan/manset "compang-camping", tongkat/papan "tidak jelas fungsinya".
  Hitungan kata gagal (aturan G2c): senapan 0 (G2b: alternatif), helm 0, wig/rambut panjang/botak 0, tombak/garpu 0; "panah" 1× hanya di daftar
  simbol untuk segitiga setangan (bukan kesan utama potongan, tidak di ringkasan) → tidak dihitung. Terhitung 0.
- **Vonis G2c: LULUS** → commit `0df0adc` (satu commit: 3 skrip pustaka, folder char_ranger 4 varian, CREDITS.md, satu baris skins.js).
  Penilaian: `gerbang2/penilaian.txt` (G2b: `penilaian-g2b.txt`, G2: `penilaian-g2.txt`).

### Tabel §4 G2c (akhir2 + 10 Des)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat/badan/lobi | 0 | 0/0/0 | 0/0/0 | 0/0/0 · 0/0/0 |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,15 · maks 0,66 · 0 · 2 (704 baris, 4 varian) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 | 0 / 0 / 0,29 ✓ · ✓ · maks 0,25 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 1.384 | 976 | – |
| Kapsul darat/udara/kendaraan/tiarap | ≤ 7,0/3,0/11,5/2,0 | 5,67/2,16/8,75/0 | 4,05/1,49/7,83/0 | – |
| Kapsul paha rig baru jongkok / mendarat (G2c) | m1 ≤ 6,49/4,58 · f1 ≤ 3,92/3,74 | 3,48 / 2,16 | 2,77 / 1,39 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 209 ; 3,01 % | 216 ; 2,65 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38/≤ 2.051 · f1 ≥ 37/≤ 2.007 · ≤ 3,97 | 40 / 1.607 / 2,81 % | 38 / 1.464 / 2,81 % | – |
| Tempel botol diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,47/0,78 · −0,18/1,86 | 0,52/0,97 · −0,07/1,89 | – |
| Gerak (NaN, ruas, kedip, tembus) | lulus | ✓ | ✓ | – |
| Kotak gelap | lulus | ✓ | ✓ | – |
| Amplop E2 / E6 (sumbu kostum · sumbu dasar) | ≤ 2,02 / ≤ 0,22 | 1,886 / 0,223 · 0,210 | 1,886 / 0,201 · 0,202 | 0,223 · 0,210 / 0,201 · 0,202 (E6) |
| LOD0 / LOD1 | ≤ 16 rb / 6,5 rb | 15.302 / 5.785 | 15.016 / 5.712 | 15.337/5.793 · 15.087/5.733 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 588,1 / 271,5 / 0,867 | 579,1 / 263,1 / 0,850 | 589,4/273,1/0,870 · 581,2/260,0/0,848 |
| Folder 4 varian | ≤ 3,6 MB | 3,42 MB (kumulatif costumes/ 43,57 MB ≤ 55) | | |
| Muat kartu / pakai | ≤ 1,5 s / ≤ 226 ms | 125 ms / 13 ms | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Fungsi | beli → … → bundel = jumlah | ✓ (set_komodo 1.600 = 800 + 800) | | |
| Uji beda 13 | GAGAL 0 | 0 (terdekat rimba↔ranger laga 0,124 / ΔE 13,9 / D 1,32) | | |
| Regresi pustaka | identik byte | batik, garuda, maung, gurun m1 SAMA (HEAD 65914e1) | | |
| Baca buta final (aturan G2c) | kata gagal terhitung 0 | 0 ("panah" 1× di daftar simbol, tidak dihitung) | | |

### Penyimpangan G2c
- Penutup tengkuk dilepas (§3.1; ciri §5.3 "penutup tengkuk berayun" + pegas 2): Ranger kini tanpa pegas. Kelas langka tidak mensyaratkan pegas;
  ciri dari belakang = topi ranger, tongkat, segitiga setangan, kantin.
- E6 dinilai terhadap sumbu kepala dasar (keputusan integrator); angka terhadap sumbu kepala kostum sendiri (0,223) tetap dicatat.
- Langkah gerbang sesudah popor, blokir ulang, uji beda, dan kapsul rig baru dijalankan 10 Des (Chrome mati 9 Des); aset tidak berubah.

### Kekurangan jujur G2c
- Tongkat terbaca kayu, bukan senjata, tetapi baca buta menyebut "tongkat atau papan kayu" tanpa cabang Y (puncak terpotong di potongan buta) dan
  "tidak jelas bentuk dan fungsinya". Y jelas di lembar sendiri (semua tampak, toko 8 azimut).
- Segitiga setangan di punggung "seperti panah atau tanda V" (1×, simbol paling menonjol dari belakang).
- Rambut tengkuk "sikat bergaris", leher belakang "oranye kemerahan"; punggung kemeja polos "goni"; tepi lengan/gulungan bergerigi pada skala buta;
  sisik "perban/gelang kain murahan".
- f1/f2 saat bidik: pita setangan tergerigi kulit leher di sisi; kulit bahu kanan f1 menembus kaus saat bidik (zona lengan diizinkan uji hijau).
- E6 m1/m2 0,223 terhadap sumbu kepala kostum sendiri (lulus terhadap sumbu kepala dasar 0,210).
- Wajah kepala dasar "cemas/ketakutan" (di luar lingkup).

### Tidak diuji G2c
Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring; kapsul/tempel/regang/gerak/kamera/kotak gelap hanya m1 & f1; kapsul paha rig baru
hanya jongkok & mendarat; interaksi bagian vs bagian (topi/tongkat saat kepala menoleh).

### Paragraf HANDOFF G2c (siap tempel)
### Kostum bundel — gelombang 2: char_ranger G2c (9–10 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_ranger LULUS pada percobaan terakhir G2c → commit `0df0adc` di `wip/kostum-bundel` (di atas 65914e1): 3 skrip Blender, folder
  `char_ranger` 4 varian, CREDITS.md, satu baris skins.js. Belum digabung ke `uji`.
- **Katalog**: +1 baris `CHAR_SKINS` (`char_ranger`, langka, satwa, fx 0, `costume: true`, tanpa `spring`); `bundles().length` 11 → 12
  (Set Komodo = gun_komodo 800 + char_ranger 800 = 1.600).
- **Baca buta final**: "ranger atau pramuka … topi Smokey Bear teal, sabuk dan kantin … tongkat atau papan kayu di punggung"; kata gagal terhitung
  0 (senapan dan helm hilang; "panah" 1× untuk segitiga setangan di daftar simbol, tidak dihitung).
- **Angka**: semua baris §4 lulus (tembus lobi 0,15 maks 0,66 > 1 cm 0, bolong 1.384/976, kapsul 5,67/2,16/8,75/0, kapsul paha rig IK baru m1
  3,48/2,16 · f1 2,77/1,39, regang 209/216, kamera 40/38 px), E6 0,210 thd sumbu kepala dasar (0,223 thd sumbu kepala kostum, artefak ukur), LOD0
  15.016–15.337, GLB 579–589 KB, tekstur 260–273 KB, 4 varian 3,42 MB, muat 125/13 ms, konsol 0, blokir 1 warn, uji beda 0 GAGAL (terdekat
  rimba↔ranger laga 0,124/13,9), regresi batik/garuda/maung/gurun identik byte. `costumes/` 43,57 MB (plafon 55).
- **Perubahan G2c** (atas G2b): tirai tengkuk dibuang (tanpa pegas; teks toko tanpa "penutup tengkuk"), tali keringat `topi_dalam` menutup celah
  topi ↔ kepala; tongkat lebih tegak (11,4°) di punggung kiri; bingkai atas pelindung tulang kering hanya busur depan 220° (kapsul paha rig IK
  baru); bobot `_tinggi_w`/sling 17 tulang.
- **Kekurangan**: Y tongkat tidak disebut di baca buta (puncak terpotong; tongkat "tidak jelas fungsinya"), segitiga setangan "seperti panah",
  rambut "sikat bergaris", kekurangan lama f1 (pita setangan bergerigi, kulit bahu saat bidik).
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/` (`penilaian-ranger.txt`, ranger/pose/popor/jahit/gerak/buta/toko/laga/lobi/bundel, beda-*-ranger; berkas bernama umum diarsipkan 10 Des sebelum Layang).


## char_layang (Pelayang, epik, panggung, `set_layang`)

**Status akhir sesudah revisi (10 Des 14.58): GAGAL (ketat, 1 butir visual: "papan" sebagai perumpamaan di punggung laga m1/f1 +
ringkasan; layangan dikenali di semua potongan).** Semua baris §4 lulus. Tidak di-commit; patch baru di atas d7b2359. Rincian di bagian
"char_layang — revisi" di bawah. Berkas gerbang putaran pertama yang disebut di bagian ini kini ada di `gerbang2/g2-layang/` dan
`uji/g2-layang/`; patch putaran pertama = `$G3/patch/char_layang-0df0adc.patch`.

Putaran pertama — Status: **GAGAL (ketat, 1 butir visual: baca buta final menyebut layangan "papan" (kesan utama potongan 11, juga potongan 4 dan
ringkasan) dan "sayap" (potongan 4 dan 10))**. Jatah habis (m1 4/4, varian 1/1, final 1/1, baca buta 2/2). Patch
`$G3/patch/char_layang.patch` (di atas 0df0adc, `git apply --check` OK). Aset TIDAK di-commit dan pohon kerja dibiarkan apa adanya
(perubahan belum di-commit, HEAD 0df0adc). Semua baris §4, amplop, ukuran, fungsi, regresi, dan uji beda LULUS. Kerja berhenti di
Layang; Piring tidak dimulai. Bundel: `gun_layang` di main 5714199 (sudah di `uji`) bertubuh baru (deret wajik 10 × 7 cm merah/kuning/biru, jahit putih putus-putus); worktree masih bertubuh lama
(panel miring) → lembar bundel di worktree menunjukkan tubuh lama; harmoni dicek integrator di `uji`.

### Jejak tahap
- 10 Des: berkas Ranger bernama umum di `gerbang2/` diarsipkan (`penilaian-ranger.txt`, `beda-nilai-ranger.txt`, `beda-tabel-ranger.txt`,
  `beda-ranger.jpg`, `siluet-ranger.jpg`, `beda-panel-ranger/`). Keadaan awal: `wip/kostum-bundel` HEAD `0df0adc`, tree bersih, disk bebas
  24 GiB, `costumes/` 42 MB (du).

- Kamera sintetis (sebelum bangun; `$G3/layang/kite-sim.js` = belah ketupat datar kaku ke dada pada v3 m1, `kb-kamera.js` 5 pose): ukuran
  rancangan induk 0,78 × 0,62 (hw 0,31, pusat x 0) → kotak tengah **tidak berubah** (1.825/1.793/15/1.602/2.048 = v3 tanpa layangan),
  jarak titik bidik tetap 39 px, tutupan 2,90 → 3,33 % (≤ 3,97). Sebab: pada sikap bersenjata dada berputar (BLADE) sehingga layangan
  bergeser ke kiri layar, jauh dari kotak tengah (`$G3/layang/kam4.jpg`). Jadi E1 tidak memaksa geser pusat; yang mengikat adalah E10
  (|x| ≤ 0,14 pada y 1,2–1,35): ketupat lurus berujung bawah 1,08 lebarnya 0,168 di y 1,35 → bentuk dipilih: puncak 1,88, terlebar 1,58
  (hw 0,30), ujung bawah 1,10, tepi bawah sedikit cekung (pangkat 1,2) → |x| 0,137 di y 1,35 (tepi layangan bertali memang cekung).
- Gerbang dini A (`$G3/beda-dini-layang.txt`, salinan di `gerbang2/`; model `$G3/layang/sim-layang.mjs`): topeng sintetis = tata letak
  Kabut (casualsuit02) ∪ layangan ∪ busur ∪ pita; koreksi bias dari validasi Kabut (−5,5…+5,6). Palet rancangan sudah memakai tangga (i)
  biru dominan di punggung & lengan + (ii) kuning di bahu: satu-satunya pasangan (1−IoU) < 0,125 = Kabut (artefak topeng dasar), ΔE ≥ 33;
  pasangan lain semuanya 1−IoU ≥ 0,14 dengan ΔE terdekat 18,4 (Maung samping). Palet katalog (kemeja merah) terdekat Ondel 15,6 /
  Merah Putih 16,6 (samping) → tangga dipakai sejak bangun pertama. Uji beda sungguhan sesudah m1 #1 (BARU=1, 14 kostum).
- Kode (10 Des): tekstur baru `blok` (jaket panel: kuk kuning miring, baji dada merah, manset merah, jahitan putih 9 mm bertusuk,
  ripstop 8 mm), `layang` (panel miring 4 warna dibatasi 3 garis tak sejajar + jahitan 9 mm, tepi krem 1,4 cm; `balik` = sisi dalam
  kusam), `bandana` (motif koma acak berbiji dalam koordinat meter + pita tepi), `benang`; bagian baru `bandana` (tepi tidak memotong
  telinga, kelim digulung, simpul 2 gelung + ujung 1×1, tali goggle di atas cangkang bandana), `layangan` (dua lapis + bibir; rangka
  hanya sisi dalam, tulang tegak berhenti 6 cm di bawah puncak, palang ±0,22 di balik bahu; busur sendaren + tali busur 8 mm di MUKA
  LUAR bagian atas — bukan di atas puncak: dari depan busur di atas kepala terbaca lingkaran cahaya, rawan 9), `ekor_pita` (3 × 3 ruas,
  follow paha/betis), `gulungan_benang` (sumbu searah singgung badan, didorong ≥ 5 mm dari permukaan); `goggle(tali=False)` (bawaan
  True = lama). Lapisan: legging casualsuit01 celana utuh, celana pendek casualsuit04 dipotong 0,58 + offset 6 mm, jaket casualsuit02
  (offset 4 mm), shoes02. Cek STAGE=mesh (OUT uji `$G3/layang/out`): LOD0 14.148, LOD1 5.285, GLB 510 KB, 10 tulang pegas / 4 rantai.
- Katalog: baris `char_layang` di akhir CHAR_SKINS (epik, panggung, `spring: true`).
- **m1 #1 (m1a, 463 dtk)**: LOD0 14.039, LOD1 5.249, GLB 517 KB, tekstur 267 KB, 10 pegas / 4 rantai. Lembar (`sheet/char_layang_m1_*`):
  punggung terbaca layangan + tiga ekor berwarna, gelondong terbaca gelondong (samping), bandana + goggle terbaca, jaket blok bagus.
  Masalah: (a) palang ±0,22 tampak dari depan di atas bahu = batang mendatar di belakang leher (rawan 8 salib); (b) satu tali bahu kiri
  berhenti di dada terbaca dasi/tali lepas; (c) pita tengah tampak dari depan di sela kaki; (d) tiga garis panel hampir sejajar = lajur
  (rawan "bendera", melanggar 1.1); (e) busur 6,5 mm kurang kontras; (f) legging casualsuit01 longgar seperti celana panjang, menembus
  celana pendek (tambalan biru di celana merah) + bercak putih di tulang kering kanan. Uji: kapsul darat **10,53** (lari5 pita0×pahaL;
  bidikA 8,39, lari6 8,25), udara 2,19, kendaraan 0, tanah tiarap 0; kapsul paha jongkok 0,0 / mendarat 0,0 (≤ 6,49/4,58; maks semua
  anggota 4,23 kelim_R×betis); kamera 39 px, kotak 1.660, tutupan 3,26 %; gerak kedip **8,57** (> 2), tenang **0,8** (> 0,6), tembus lari
  **3,31 %** (> 3), getar 0,085, biaya 0,002 ms; konsol 0; kotak gelap GAGAL 3/4 kiri (layangan nada minor 11,2 %, gelondong 4,4 % < 15);
  uji beda dini sungguhan (14 kostum, `$G3/beda-layang-m1a/`): 0 GAGAL, 0 peringatan kalibrasi, terdekat Kabut depan 0,086/31,4, D < P25
  dua (Malam/Rimba samping, ΔE ≥ 21,6). Catatan: `dini-layang.sh` versi pertama menulis ke `$G3/beda-m1a/` = folder gerbang dini Ranger
  m1a (nama sufiks sama) dan memakai px Ranger m1a sebagai pembanding Ranger; dipulihkan (lihat `$G3/beda-m1a/CATATAN-TIMPA.txt`: px tidak
  tertimpa, tabel/foto dibuat ulang dari px yang sama, nilai disalin dari `beda-dini-ranger-m1a.txt`), skrip kini menulis ke
  `$G3/beda-layang-<sufiks>/` dengan px akhir (`beda-akhir/px`, Ranger G2c).
- Ekor pita dirancang ulang dengan alat sendiri (`$G3/alat/kaki-dada.js` = matriks dada + kapsul kaki per pose kb-kapsul; evaluasi bentuk
  diam di Python, rantai bebas ≈ kaku terhadap dada): pengikut paha/betis kiri-kanan menyebabkan kedip (pemenang berganti tiap langkah,
  sama dengan cacat skirt_rig 8,6), dan tetap tembus karena pita menggantung di jalur ayun kaki. Diganti rantai BEBAS yang melengkung
  ke belakang (±20° di atas, hampir tegak di bawah) sampai lutut: ujung (−0,13; 0,52; −0,36), (−0,035; 0,60; −0,37), (0,055; 0,56; −0,355)
  — ruang dada yang bebas kapsul (statis: darat 2,5, udara 1,4 cm); pegas setara ujung bandana (stiff 26, damp 4,5, slack 0,04, limit
  35). Cek dinamis dengan STAGE=mesh (tidak dihitung jatah; GLB + entri varian disalin ke aset worktree, tekstur lama — hanya uji
  geometri, `$G3/sk/coba-mesh.sh cek4`): kapsul darat 3,74 (jongkok kelim_R×betis; pita maks 2,97 lari6), udara 1,39; gerak kedip 0,
  ping-pong 0, tenang 0,43, tembus lari 0,12 % (maks 1,43), getar 0,098, ruas 0,04 %.
- Perubahan lain menuju m1 #2: palang dibuang (`layangan(palang=0)` bawaan; tulang tegak + 2 penyangga saja), dudukan tanpa tali bahu,
  panel layangan kipas (3 garis bertemu di luar tepi kanan: pita merah di tepi kanan-atas, baji kuning, baji biru, bawah putih), busur
  8 mm bambu lebih gelap `#9c7434`, sisi dalam `balik` 0,2, muka gelondong dua nada (cincin gelap + tengah terang + poros gelap).
  Legging: lapisan casualsuit01 dibuang; kulit tungkai di bawah 0,60 (= batas `delete` celana pendek) diberi slot celana (parameter baru
  `legging` di costumes.py, bawaan None = lama; pola `glove_fore`) → warna palet `pants` katalog `#1a2030`, ketat tanpa tembus. `skin_cut`
  salinan Ranger dibuang (membuang 0 face, juga di Ranger).
- **m1 #2 (m1b, 290 dtk)**: LOD0 13.785, LOD1 5.090, GLB 510 KB, tekstur 250 KB, 10 pegas / 4 rantai. Lembar: punggung layangan kipas
  (pita merah kanan-atas, baji kuning, baji biru, bawah putih) + busur bambu jelas + tiga pita (ungu/hijau/jingga) sampai lutut, gelondong
  terbaca; dari depan hanya puncak sisi dalam (kusam) di belakang kepala, tanpa palang. Masalah: (a) tungkai tampak KULIT: lembar Cycles
  (`sheet_object`) hanya mewarnai slot 0/1 (slot celana = putih) dan atlas kulit berslot celana tidak dinetralkan (`finish_maps` hanya
  slot kulit/tangan) → di game pun warnanya kulit × biru/0,5 (cokelat gelap); (b) kelim depan bandana (y 1,788) di tengah goggle
  (1,748–1,817) → gulungan kelim menembus lensa, tampak garis merah "mulut" di lensa (rawan "wajah"); (c) koma putih jarang di kubah
  merah terbaca bintik jamur; (d) lensa berkilap (logam 0,35) tampak kertas timah. Uji m1: hijau dekat 0; hijau badan **GAGAL** 181 px
  gugus 132 (jongkok 0/45/315°) dan lobi **GAGAL** 40 px gugus 22 (siaga/diam/smg 45/315°): kulit paha di atas 0,60 (tidak di-delete)
  tampak di bawah kelim (gambar `__KBH`, magenta); bolong 875/117; tembus lobi 0,53, maks 0,88, >1 cm 0, sel 0, padGap −0,62 (dalam
  −1,2…3,1), serong 0,56; kapsul darat 3,74 (jongkok kelim_R×betis), udara 1,39, kendaraan 0, tiarap tanah 0; kapsul paha 0,0/0,0;
  tempel pelat diam 0,38/0,48, semua min 0,25 p95 1,37; gelondong (info) diam med 7,9; kamera 39 px, kotak 1.658, tutupan 3,14 %; regang
  158 / 2,82 %; gerak kedip 0, ping-pong 0, tenang 0,43, getar 0,094, ruas 0,04 %, tembus lari 0,12 %, biaya 0,0009 ms; konsol 0; kotak
  gelap LULUS (layangan minor 21,5–44 %, gelondong 27–46 %); amplop: puncak 1,880, E1 −0,300, E3 −0,370, E10 LULUS, E7 pusat gelondong
  (0,147; 1,020; −0,126). Uji beda dini (`$G3/beda-layang-m1b/`, 14 kostum, px akhir): 0 GAGAL, 0 kalibrasi, 0 D < P25; terdekat Kabut
  depan 0,096/39,1 (ΔE jauh di atas 11,8).
- Menuju m1 #3: `finish_maps` menetralkan texel slot celana jadi kelabu (terang kulit tanpa rona, × 0,5) dan `sheet_object(legging=…)`
  mewarnai slot celana dengan `far.pants` (keduanya hanya bila ada texel/`legging`; kostum lain identik); `legging` 0,95 + bobot pinggul
  (seluruh tungkai & pinggul di bawah ban pinggang = legging); bandana `depan` 0,091 (kelim depan 1,821 di atas goggle 1,817; cek mesh:
  0 verteks bandana di depan lensa), koma dua warna (putih + biru kehitaman `#1d2233`, parameter baru `motif2`, bawaan None = lama),
  jarak 4 cm; lensa kasar 0,32 / logam 0,1.
- **m1 #3 (m1c, 317 dtk)**: LOD0 13.785, LOD1 5.090, GLB 510 KB, tekstur 245 KB. Lembar: legging biru gelap ketat terbaca (kaus kaki
  putih + kets), bandana kelim di atas goggle, koma dua warna (tidak lagi bintik putih). Masalah: (a) dua garis gelap melengkung di lensa
  = rambut dahi & kulit dahi ≤ 3 mm di belakang lensa (lensa hanya 4 mm di depan kulit pada dy +0,055) → terbaca mata terpejam (rawan
  "mata kedua"); (b) dari samping dua penyangga mendatar pelat→layangan = anak tangga (layangan seperti papan di rak). Uji m1: hijau dekat
  0 (ulang kedua 1 px depan_bidik, tidak berulang pada uji tersendiri), badan **8 px gugus 6** (jongkok 315°), lobi **6 px gugus 6**
  (smg 315°) — kulit lengan bawah di mulut lengan jaket saat pergelangan menekuk (gambar `__KBH`); selebihnya sama dengan m1b (tembus
  0,52/0,88/0, serong 0,54, kapsul 3,74/1,39/0/0, kapsul paha 0/0, tempel pelat 0,38/0,48 · 0,25/1,37, kamera 39/1.662/3,14, regang
  158/2,82, gerak kedip 0 tenang 0,43 getar 0,092, konsol 0, kotak gelap LULUS). Uji beda (`$G3/beda-layang-m1c/`): 0 GAGAL, 0 kalibrasi,
  0 D < P25; terdekat Kabut depan 0,096/33,2, Tenun depan 0,163/20,7.
- Menuju m1 #4 (diuji dulu dengan STAGE=mesh + aset geometri sementara): goggle `depth` 0,032 (lensa 1,2 cm lebih maju; cek: 0 verteks
  rambut/kepala/bandana ≤ 3 mm dari lensa); `manset_tangan(tangan=0.015)` merah (parameter baru `tangan`, bawaan 0,05 = lama) dari
  dalam lengan jaket sampai 1,5 cm melewati batas kulit tangan (uji hijau STAGE=mesh: badan 0, lobi 1 px tanpa gugus, dekat 0/1 px
  berganti-ganti); penyangga miring bertemu di pelat (`layangan(penyangga=((1.40, 1.30), (1.40, 1.52)))`, angka tunggal = lama).
- **m1 #4 (m1d, 247 dtk)**: LOD0 13.977, LOD1 5.176, GLB 518 KB, tekstur 248 KB, 10 pegas / 4 rantai. Lembar: lensa bersih, penyangga
  "<" (bukan anak tangga), legging biru gelap, layangan + pita baik. Uji m1 (`$G3/layang/uji-m1d.log`, `nilai-m1d.txt`): hijau dekat 0,
  badan 0, lobi 3 px (gugus maks 2 px, < 6) ✓; bolong 856/114; tembus lobi 0,52, maks 0,88, > 1 cm 0, sel 0, padGap −0,6 (dalam
  −1,2…3,1; v3 −0,75), serong 0,54; kapsul darat 3,74, udara 1,39, kendaraan 0, tiarap tanah 0; kapsul paha 0/0 (maks semua anggota
  3,74/1,92); tempel pelat diam 0,38/0,48, semua min 0,25 p95 1,37; kamera 39/1.661/3,14 %; regang 160 / 3,07 %; gerak kedip 0, tenang
  0,43, getar 0,097, ruas 0,04 %, tembus lari 0,12 %, biaya 0,0012 ms; konsol 0; **kotak gelap GAGAL** layangan @belakang ΔL 3 (m1c,
  layangan identik: ΔL 19,5). Amplop sama dengan m1c. Uji beda (`$G3/beda-layang-m1d/`): 0 GAGAL, 0 kalibrasi, 1 D < P25 (Rimba samping
  0,173/23,8 — jauh di atas ambang).
- Kotak gelap layangan diperiksa: salinan alat `$G3/alat/bagian-px.js` (= kb-bagian.js + simpan piksel Lab) menunjukkan k-means 2 dengan
  init kuantil L 25/75 % TIDAK stabil untuk 4 panel ±25 %: kuantil jatuh tepat di batas panel, sehingga perubahan piksel kecil antarbangun
  memindahkan hasil antara pemisahan terang/gelap (lulus) dan pemisahan rona hangat/dingin {merah+kuning | biru+putih} (ΔL 3); di depan
  (sisi dalam pucat) hasilnya berganti antara 14,5/37 % dan 32,6/**4,4 %** (bingkai bambu saja). Ulang uji m1d yang sama: belakang lulus,
  depan gagal. Alat uji luring `$G3/alat/layang-cat.js` mengecat ulang texel layangan di atlas termuat (q dari posisi diam, persis
  costume_tex.layang) + `rob.py` (196 init kuantil 12–38 % × 62–88 % dan 60 subsampel 85 %): palet sekarang gagal 38/196 (depan), 14
  (¾ kiri), 5 (belakang). Pilihan yang 0 gagal di keempat kamera: biru `#1a4fb8` (lebih gelap), panel keempat krem `#f1deaa` (hangat →
  ikut kelompok terang, pemisahan rona = pemisahan terang), sisi dalam `balik_desat` 0,7 / `balik` 0,05 / `balik_gelap` 0,75 (parameter
  baru costume_tex.layang, bawaan 0,35/1,0 = lama): depan 21/36 %, ¾ kiri 31/29 %, belakang 15/21 % (semua optimum lokal lulus), laga
  33/22 %.
- **Baca buta #1 (tengah iterasi, m1d, `$G3/lihat/buta-layang-m1d.jpg`)**: (1) kepala depan: "topi/penutup kepala kuning berbentuk
  perisai/V" (goggle), kesan utama orang bengong; (2) dada depan: "kostum spandeks superhero atau **kain bendera** dari potongan segitiga"
  (jaket kuning-biru-merah); (3) kepala belakang: "layang-layang atau **bendera** merah"; (4) dada belakang: potongan kertas/layang-layang
  bertumpuk, anyaman emas di celah "kain pel/karpet" (pelat dudukan); (5) kepala laga: "orang memikul layang-layang besar di punggung";
  (6) punggung laga: "segitiga ... mencuat dari bahu seperti **sayap** atau layar", "kotak emas bertekstur di tengah punggung", "maskot
  dengan sayap kertas". Ringkasan: "badut/maskot berkostum layang-layang, atau pemain pesta bertema **bendera** warna primer yang memikul
  **sayap** kertas". Kata gagal terhitung: **bendera** (2 potongan + ringkasan), **sayap** (kesan utama potongan 6 + ringkasan);
  perisai sekali sebagai sifat bentuk (tidak terhitung). Sebab: dada berputar −28,7° terhadap pinggul pada sikap bersenjata (lobi & laga,
  diukur di rig) → layangan (kaku ke dada, pusat 24 cm di belakang) bergeser ±11 cm ke kiri dan dilihat serong, pelat anyaman emas
  menyembul di sampingnya; jaket kuk kuning + badan biru + baji merah = tiga warna primer datar.
- Menuju bangun varian (perbaikan baca buta + kotak gelap): kuk jaket biru tua `#1d2f63` (`M('blok', bahu=…)`, pratinjau di atlas
  termuat: jaket terbaca jaket olahraga biru, bukan tiga warna bendera); pelat dudukan kecil 1,36–1,47 × ±4,5 cm (tempat penyangga
  bertemu) anyaman biru tua dua nada, tersembunyi di balik layangan pada sudut ≤ 42° (cek STAGE=mesh: tempel pelat diam 0,38/0,45, semua
  min 0,46 p95 1,17 ✓, kapsul & kapsul paha sama); palet layangan & sisi dalam seperti di atas. Deskripsi katalog: "jaket panel biru
  berjahit putih dengan baji merah".
- **Bangun varian (m1,f1,m2,f2 + lembar, 1.015 dtk)**: LOD0 m1 13.977 / f1 13.736 / m2 13.990 / f2 13.609, LOD1 5.176 / 5.137 / 5.178 /
  5.068, GLB 518 / 511 / 519 / 505 KB, tekstur 232 / 240 / 230 / 240 KB, 10 pegas / 4 rantai. Lembar m1/f1 (`sheet/char_layang_*`):
  jaket olahraga biru berkuk biru tua + baji merah, pelat tidak tampak di bawah layangan, panel krem. Uji m1 + f1 (`$G3/layang/uji-var.log`,
  `nilai-var.txt`): hijau dekat 0/0, badan 0 / 3 px (gugus maks 2), lobi 3/3 px (maks 2) ✓; tembus 352 baris lobi 0,54, maks 0,89, > 1 cm
  0, sel 0, padGap −0,62, serong 0,56 ✓; bolong m1 862/116, f1 691/162 ✓; kapsul m1 3,74/1,39/0/0, f1 2,62/0,49/0/0 ✓; kapsul paha m1 0/0,
  f1 0/0 (maks semua anggota f1 2,62/0,79) ✓; regang m1 160/3,07 %, f1 140/2,40 % ✓; kamera m1 39/1.660/3,14 %, f1 37/1.536/3,12 % ✓;
  gerak m1/f1 kedip 0, tenang 0,43, getar 0,084, ruas 0,04 %, tembus diam 0 / lari 0,12 % & 0,05 % (skenario `dt` maks 5,71/2,86 %, di
  luar ambang §4) ✓; tempel pelat m1 0,38/0,45 · 0,46/1,17, f1 0,40/0,53 · 0,43/1,25 ✓; lekuk popor m1 [0,6; −0,2], f1 [−1,3; −2,7] cm ✓;
  konsol 0; **kotak gelap LULUS** m1 depan 20,9/36 %, ¾ kiri 31,1/29 %, belakang 36,4/44 %, laga 36,1/44 %; f1 20,9/37, 31,6/29, 36,5/44,
  18,2/22. Uji beda (`$G3/beda-layang-var/`, 14 kostum): 0 GAGAL, 0 kalibrasi, 0 D < P25; terdekat Kabut depan 0,096/33,8.
- Potongan buta varian dilihat sendiri (`$G3/lihat/buta-layang-var.jpg`, bukan baca buta): dada depan biru/biru tua/merah, punggung tanpa
  kotak emas; kepala depan tetap lensa ambar besar menutup dahi (berbentuk V). Lembar final memuat m1 DAN f1 (12 potongan) → kata yang sama
  di dua potongan terhitung. Pratinjau warna lensa di atlas termuat (`$G3/alat/bagian-cat.js`): biru gelap berkilap terbaca lensa.
  Perubahan terakhir sebelum final: `goggle(hidung=…)` parameter baru (lekuk hidung tepi bawah, bawaan 0,010 = lama) → Pelayang
  `hidung=0`, `hh` 0,022 (lensa 1,766–1,810, kelim bandana 1,821; STAGE=mesh: 0 verteks bandana menembus lensa, 0 verteks ≤ 3 mm di
  belakang lensa), lensa `#2f4660` kasar 0,25 logam 0,12.
- **Bangun final (m1,f1,m2,f2 + lembar, 10 Des 11.52–12.05)**: LOD0 13.977 / 13.737 / 13.990 / 13.610, LOD1 5.176 / 5.137 / 5.178 / 5.068,
  GLB 518,4 / 511,1 / 519,1 / 505,0 KB, tekstur 231,5 / 238,8 / 229,9 / 239,2 KB, 10 pegas / 4 rantai. Lembar Cycles dekat: goggle terbaca
  kacamata ski berlensa biru gelap; jaket terbaca jaket olahraga biru / biru tua.
- **Rantai final** (`$G3/sk/rantai-final-layang.sh` → `$G3/layang/rantai-final.out`, rc 0, 12.06–12.17). Urutannya: regresi pustaka ∥ uji
  akhir 4 varian (`akhir.log`, `nilai-akhir.txt`) → gerbang2 (`gerbang.log`: lembar, pose, popor, gerak 5, buta, muat, toko, fungsi) →
  blokir G2 → uji beda 14 kostum → kamera → ukuran → amplop + E9.
  - Semua baris LULUS (angka di tabel). Label "GAGAL" di keluaran alat untuk kapsul darat, regang, dan padGap berasal dari aturan lama alat;
    dengan §4 revisi semuanya lulus.
  - Fungsi di rantai memakai set_komodo (parameter tersalin dari rantai Ranger). Fungsi diulang dengan set_layang pukul 12.18–12.20: bundel
    3.600 = 1.800 + 1.800, dibeli, lengkap, terpakai char_layang + gun_layang ✓.
  - Baris blokir di ulangan itu tidak sah. Setelah bundel dibeli, char_layang sudah terpakai dan tersimpan di memori sejak boot, jadi
    `equipCostume` tidak memanggil fetch. Blokir yang sah ada dua: blokir G2 (profil tanpa kostum) dan rantai pertama, masing-masing tepat
    1 warn.
  - Berkas rantai pertama disimpan sebagai `uji/fungsi-layang-setkomodo.txt` dan `gerbang2/bundel-layang-setkomodo.jpg`.
- Lembar gerbang2 dilihat sendiri (layang, pose, popor, jahit, lobi + toko 8 azimut, laga, bundel, gerak lari belakang):
  - Dari belakang terbaca layangan belah ketupat berekor tiga pita.
  - Pose, popor, jahit, gerak, dan laga bersih: tidak ada tembus yang terlihat, ekor stabil saat lari, gelondong terbaca gulungan benang kayu.
  - Dari depan dan ¾, sisi dalam layangan tampak sebagai bidang kelabu-merah jambu datar di belakang bahu (lobi/toko 0°, bundel). Pada sikap
    bersenjata layangan terlihat menyamping.
- **Baca buta #2 (final, `gerbang2/buta-layang.jpg`, 12 potongan m1/f1)**:
  - Kesan keseluruhan benar: "pemuda berseragam olahraga biru dengan bandana merah berbintik, topi biru pipih, dan layang-layang atau gantole
    warna-warni … atlet layang-layang atau pemain layangan karnaval".
  - Potongan 11 (belakang laga f1), kesan utama: "**papan** warna-warni menempel miring di punggung dan menutupi sebagian kepala … benda asing
    yang menancap".
  - Potongan 4 (dada belakang m1): "**sayap** atau layang-layang yang kaku, atau lipatan kertas … seperti **papan**". Potongan 10 (f1):
    "lipatan kertas atau **sayap** datar yang tajam".
  - Ringkasan, gangguan #1: panel "seperti **papan** atau pecahan kaca yang menancap".
  - Ciri terbaca: layangan, ekor pita, bandana, jaket olahraga (4 ciri; 3 dari belakang; pegas terlihat). Goggle terbaca "topi/helm biru
    metalik pipih mirip visor" ("helm" muncul 1×, bukan kesan utama → tidak dihitung). Gulungan benang terbaca "cincin kecil kehitaman".
  - Hitungan (aturan integrator): **papan** terhitung (kesan utama 1 potongan + ringkasan), **sayap** terhitung (2 potongan). "bendera" dari
    baca buta #1 sudah hilang.
  - Rincian lengkap: `gerbang2/penilaian-layang.txt` (= `penilaian.txt`).
- **Vonis: GAGAL (ketat, 1 butir visual)**. Jatah habis, jadi dibuat patch `$G3/patch/char_layang.patch` (23 berkas, 2,7 MB) tanpa commit.
  Patch dibuat dengan indeks sementara, sehingga indeks dan pohon kerja tidak berubah.
  Sebab menurut analisis sendiri:
  - Layangan datar dan kaku terpasang ke dada. Pada sikap bersenjata dada berputar −28,7°, sehingga layangan bergeser ±11 cm ke kiri dan tampak
    menyamping miring di belakang kepala (potongan 5/11) → terbaca "papan".
  - Potongan dada belakang hanya menangkap panel krem bawah tanpa konteks belah ketupat → terbaca "sayap / lipatan kertas".
  - Sisi dalam dibuat kusam demi kestabilan kotak gelap, sehingga dari depan juga tampak sebagai bidang kelabu datar.
  Usul bila ada percobaan lagi (belum dikerjakan):
  1. Panel dibuat menggembung 1–2 cm, dan rangka ditampilkan di sisi luar.
  2. Bobot layangan dicampur spine–chest supaya tidak ikut berputar penuh bersama dada.
  3. Panel bawah dibuat tanpa segitiga krem polos besar; palet diuji ulang dengan `rob.py`.
  4. Goggle diberi tali karet yang tampak dan bingkai lebih tebal.

### Tabel §4 char_layang (final, 4 varian, 10 Des)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat / badan / lobi (px, gugus maks) | 0 · ≤ 12 tanpa gugus ≥ 6 · tanpa gugus ≥ 6 | 0 / 0 / 3 (2) | 0 / 2 (2) / 3 (2) | 0/0/4 (2) · 0/1 (1)/5 (4) |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,56 · maks 0,89 (m1/sniper/lari7) · 0 · 0 (704 baris, 4 varian) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 · −1,2…3,1 | 0 / 0 / 0 · −0,65 (v3 −0,74) · maks 0,57, > 1 cm 0 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 862 | 690 | – |
| Kapsul darat / udara / kendaraan / tiarap | ≤ 7,0 / 3,0 / 11,5 / 2,0 | 3,74 / 1,39 / 0 / 0 | 2,62 / 0,49 / 0 / 0 | – |
| Kapsul paha rig baru jongkok / mendarat | m1 ≤ 6,49 / 4,58 · f1 ≤ 3,92 / 3,74 | 0,0 / 0,0 | 0,0 / 0,0 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 160 ; 3,07 % | 140 ; 2,38 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38 / ≤ 2.051 · f1 ≥ 37 / ≤ 2.007 · ≤ 3,97 | 39 / 1.659 / 3,14 % | 37 / 1.535 / 3,11 % | – |
| Tempel pelat dudukan diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,38/0,45 · 0,46/1,17 | 0,40/0,53 · 0,43/1,25 | – |
| Gerak kedip / tenang / getar / tembus diam·lari / biaya | ≤ 2 / 0,6 / 0,3 / 0,5·3 % / 0,01 ms | 0 / 0,43 / 0,088 / 0·0,12 % / 0,0011 | 0 / 0,43 / 0,088 / 0·0,05 % / 0,0012 | – |
| Lekuk popor [siaga; bidik] cm | lulus | [0,6; −0,2] | [−1,3; −2,7] | [0,8; −0,1] · [−1,6; −3,1] |
| Kotak gelap (layangan, gelondong) | lulus | ✓ (layangan ΔL 20,9–36,5, minor 29–44 %) | ✓ | – |
| Amplop E2 / E1 / E3 / E10 | ≤ 2,02 / ≥ −0,34 / ≥ −0,38 / lulus | 1,880 / −0,300 / −0,370 / ✓ | sama | sama |
| E7 gelondong pusat \|x\|, z · E9 celah | ≥ 0,12, ≤ −0,08 · ≥ 5 cm | 0,147, −0,126 · 18,2 cm | 0,152, −0,148 · 17,2 | 0,148, −0,126 · 18,2 / 0,155, −0,149 · 17,1 |
| LOD0 / LOD1 | ≤ 17 rb / 6,5 rb | 13.977 / 5.176 | 13.737 / 5.137 | 13.990/5.178 · 13.610/5.068 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 518,4 / 231,5 / 0,763 | 511,1 / 238,8 / 0,763 | 519,1/229,9/0,762 · 505,0/239,2/0,758 |
| Folder 4 varian | ≤ 4,4 MB | 3,01 MB (kumulatif costumes/ 46,59 MB ≤ 55) | | |
| Muat kartu / pakai | ≤ 1,5 s / ≤ 226 ms | 115 ms / 14 ms | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Fungsi | beli → … → bundel = jumlah | ✓ (set_layang 3.600 = 1.800 + 1.800) | | |
| Uji beda 14 | GAGAL 0 | 0 (terdekat tenun↔layang depan 0,163 / ΔE 24,1 / D 2,00) | | |
| Regresi pustaka | identik byte | batik, garuda, maung, gurun m1 SAMA (HEAD 0df0adc) | | |
| Baca buta final (aturan integrator) | kata gagal terhitung 0 | **2: papan, sayap** | | |

### Penyimpangan char_layang (terhadap induk §5.4 dan arahan G2 §3.2)
- Jaket: lapisan SYS casualsuit02 (kaus lengan panjang leher bulat, atasan Angklung) bertekstur `blok`, bukan casualsuit05.
  - Tanpa kerah dan ritsleting, karena ritsleting tegak + kampuh kuk membentuk salib di dada (rawan 8).
  - Kuk biru tua `#1d2f63`, bukan kuning, sesudah baca buta #1 ("kain bendera").
- Celana pendek = celana SYS casualsuit04 dipotong 0,58 + kelim krem, bukan BL `celana_pendek` turunan jarik_dalam.
- Legging = kulit tungkai dan pinggul di bawah 0,95 berslot celana, bukan lapisan kain. Di m1a, casualsuit01 utuh longgar dan tembus celana
  pendek. Untuk ini ditambahkan parameter `legging` di costumes.py, netralisasi texel di `finish_maps`, dan warna lembar
  `sheet_object(legging=…)`; bawaan None = lama.
- Ukuran dan rangka layangan:
  - 0,60 × 0,78 m (bukan 0,62); terlebar di y 1,58 (bukan 1,56); ujung bawah 1,10 (bukan 1,08).
  - Tanpa palang (rawan 8). Rangka = tulang tegak + dua penyangga miring yang bertemu di pelat ("<").
- Warna layangan:
  - Panel keempat krem `#f1deaa` (bukan putih) dan biru `#1a4fb8` (lebih gelap dari biru bundel `#1f5fd0`), demi kestabilan kotak gelap
    (k-means 2).
  - Sisi dalam kusam lebih gelap: `balik_desat` 0,7, `balik` 0,05, `balik_gelap` 0,75 (parameter baru, bawaan = lama).
- Dudukan: `tali=''` (tanpa tali bahu, karena tali terbaca "tas"/dasi). Pelat kecil 1,36–1,47 × ±4,5 cm anyaman biru tua, tersembunyi di balik
  layangan.
- Ekor pita: 3 rantai × 3 ruas BEBAS (stiff 26, damp 4,5, grav 0,45, slack 0,04, limit 35), melengkung ke belakang sampai ±lutut
  (y 0,52–0,60). Rancangan semula 0,75 m sampai betis dengan pengikut paha/betis; di m1a itu menghasilkan kedip 8,57/dtk dan kapsul darat
  10,53 cm.
- Goggle: `tali=False` (tali = pita karet milik bandana), `depth` 0,032, `hh` 0,022, `hidung=0` (parameter baru, bawaan 0,010 = lama). Lensa
  biru gelap berkilap, bukan ambar, sesudah baca buta #1 ("topi kuning berbentuk perisai/V").
- Manset rajut merah `manset_tangan(tangan=0.015)` (parameter baru `tangan`, bawaan 0,05 = lama) menutup kulit lengan bawah di mulut lengan.
- Bandana `depan` 0,091 + koma dua warna (`motif2`, bawaan None = lama).
- E7 dinilai di pusat gelondong, seperti botol Ranger. Verteks bibir: |x| terdalam 0,094–0,102, z terdepan −0,073…−0,097.
- Fungsi diulang dengan set_layang karena rantai final memakai set_komodo. Aset tidak berubah.
- Nama umum `gerbang2/penilaian.txt` dan `beda-tabel.txt` adalah salinan `penilaian-layang.txt` dan `beda-tabel-layang.txt`. Berkas uji beda
  lain bernama `*-layang`.

### Kekurangan jujur char_layang
- Baca buta final menyebut "papan" (kesan utama 1 potongan + ringkasan) dan "sayap" (2 potongan); inilah penyebab vonis GAGAL.
- Dua ciri tidak terbaca pada skala buta: goggle ("topi/helm … mirip visor") dan gulungan benang ("cincin kecil kehitaman").
- Ekor disebut "kabel kusut / jumbai murahan"; motif bandana "noda"; tepi bergerigi.
- Sisi dalam layangan kelabu-merah jambu datar bila dilihat dari depan dan ¾.
- Layangan ikut berputar bersama dada pada sikap bersenjata, sehingga bergeser ±11 cm ke kiri dan tampak menyamping.
- E7 hanya lulus bila dinilai di pusat.
- Alat kotak gelap (k-means 2, init kuantil 25/75 %) tidak stabil untuk benda 4 panel ±25 %. Palet dipilih agar lulus di 196 init + 60
  subsampel (`$G3/alat/rob.py`), tetapi alatnya sendiri tidak diubah.
- Lembar bundel di worktree masih menunjukkan tubuh gun_layang lama. Tubuh baru Jason ada di main 5714199 dan di `uji`; harmoni belum dicek.
- Insiden alur (10 Des 10.18): `dini-layang.sh m1a` (salah nama folder) menulis ke folder gerbang dini Ranger `$G3/beda-m1a/`. Folder sudah
  dipulihkan: hasil Layang dipindah ke `beda-layang-m1a/`, tabel/foto/nilai Ranger dibuat ulang dari px yang sama (nilai identik dengan
  `beda-dini-ranger-m1a.txt`). Hanya `log.txt` asli yang hilang. Catatan: `$G3/beda-m1a/CATATAN-TIMPA.txt`.

### Tidak diuji char_layang
- Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring.
- Kapsul/tempel/regang/gerak/kamera/kotak gelap hanya untuk m1 & f1.
- Kapsul paha rig baru hanya jongkok & mendarat.
- Harmoni dengan tubuh baru gun_layang (main 5714199).
- Baca buta terhadap varian m2/f2.

### Paragraf HANDOFF char_layang (siap tempel)
### Kostum bundel — gelombang 2: char_layang (10 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_layang GAGAL (ketat) pada butir visual baca buta final ("papan", "sayap"). Jatah habis. Tidak di-commit; patch
  `.wt/_stage/kb-g2/patch/char_layang.patch` dibuat di atas 0df0adc (3 skrip Blender, folder `char_layang` 4 varian, CREDITS.md, satu baris
  skins.js). Perubahannya masih belum di-commit di worktree `.wt/kostum-bundel`.
- **Katalog (di patch)**: +1 baris `CHAR_SKINS` (`char_layang`, epik, panggung, fx 0, `costume: true`, `spring: true`). `bundles().length`
  12 → 13 (Set Layangan = gun_layang 1.800 + char_layang 1.800 = 3.600).
- **Baca buta final**: "pemuda berseragam olahraga biru dengan bandana merah … layang-layang atau gantole warna-warni di punggung … atlet
  layang-layang". Kata gagal terhitung 2: "papan" (layangan menyamping di belakang kepala pada sikap bersenjata) dan "sayap" (panel krem
  bawah pada potongan dada belakang).
- **Angka**: semua baris §4 lulus.
  - Tembus lobi 0,56, maks 0,89, > 1 cm 0; bolong 862/690; kapsul 3,74/1,39/0/0; kapsul paha rig baru 0/0; regang 160/140; kamera 39/37 px.
  - Kedip 0, tenang 0,43.
  - LOD0 13.610–13.990; GLB 505–519 KB; tekstur 230–239 KB; 4 varian 3,01 MB.
  - Muat 115/14 ms, konsol 0, blokir 1 warn.
  - Uji beda 0 GAGAL (terdekat tenun↔layang depan D 2,00); regresi batik/garuda/maung/gurun identik byte. `costumes/` 46,59 MB.
- **Pustaka (di patch, bawaan = lama)**:
  - tekstur `blok`, `layang` (`balik_desat`/`balik_gelap`), `bandana` (`motif2`), `benang`;
  - bagian `bandana`, `layangan` (`penyangga`), `ekor_pita`, `gulungan_benang`;
  - parameter baru `goggle(tali, hidung)`, `manset_tangan(tangan)`, serta `legging` di costumes.py, `finish_maps`, dan `sheet_object`.
- **Kekurangan**: goggle terbaca visor; gulungan benang terbaca "cincin"; sisi dalam layangan kelabu datar dari depan; layangan ikut berputar
  bersama dada (−28,7°) pada sikap bersenjata; alat kotak gelap tidak stabil untuk benda 4 panel.
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/` (`penilaian-layang.txt` = `penilaian.txt`,
  layang/pose/popor/jahit/gerak/buta/toko/laga/lobi/bundel-layang, beda-*-layang, kamera-layang.txt).

### Keputusan integrator char_layang (10 Des 12.45)
- Satu putaran revisi, jatah tambahan: m1 2 · final 1 (4 varian + rantai penuh) · baca buta 1. Mulai setelah jatah 5 jam reset (±13.50).
- Alasan: "papan" muncul di potongan belakang laga, yaitu sudut kamera yang paling sering dilihat pemain. "Sayap" muncul dari potongan
  pecahan panel krem. Di lembar laga utuh layangan sudah terbaca layangan, jadi revisi diarahkan ke bentuk dan panel, bukan rancang ulang.
- Langkah 0: gabungkan main 5714199 ke `wip/kostum-bundel` supaya lembar bundel memakai tubuh gun_layang baru, lalu cek harmoni.
- Prioritas: usul 1 + 3 → layangan tidak menutupi kepala dari belakang pada sikap bersenjata (perkecil/turunkan atau usul 2) → usul 4 hanya bila murah.
- Kalau masih gagal: patch diperbarui, berhenti. Integrator memutuskan antara diterima dengan penyimpangan atau ditunda.

## char_layang — revisi (jatah tambahan m1 2 · final 1 · baca buta 1)

### Jejak revisi
- Awal: `wip/kostum-bundel` HEAD `d7b2359` (main 5714199 sudah digabung integrator), perubahan Layang putaran pertama ada di pohon kerja.
  Patch lama `$G3/patch/char_layang.patch` (di atas 0df0adc) disimpan sebagai arsip.
- Pratinjau tanpa bangun (tidak dihitung jatah): alat baru `$G3/alat/layang-geser.js` dan `layang-bentuk.js` (+ `$G3/sk/geser-layang.sh`,
  `bentuk-layang.sh`) memetakan geometri aset termuat ke ukuran/bentuk baru, lalu lembar potongan buta m1 dilihat sendiri (bukan baca buta;
  `$G3/lihat/geser-layang-a162.jpg`, `bentuk-layang-b1*.jpg`, `bentuk-layang-b2*.jpg`).
  - Puncak 1,62–1,64: potongan kepala belakang lobi dan laga bersih (bandana + simpul utuh), layangan di bawah kepala.
  - Usul 2 (bobot campur spine–chest) diukur di rig. Sikap bersenjata = chest −28,6°, spine 0°, dan seluruh punggung atas (y ≥ 1,25)
    berbobot chest 100 %. Campur 50 % hanya memotong ayun separuh, tetapi akar 3 rantai pita (induk satu tulang) lepas ±4,5 cm dari ujung
    bawah layangan → tidak dipakai. Menurunkan + mengecilkan lebih murah dan cukup untuk kepala.
  - E10 mengikat bentuk: puncak 1,64 dengan bentuk klasik (pl 1,2) → |x| 0,21 di y 1,35 (GAGAL) → terlebar dinaikkan relatif (1,47),
    tepi bawah cekung pl 1,8, hw 0,24 → |x| 0,133 di y 1,35.
- Cek STAGE=mesh (tidak dihitung jatah, keluaran `$G3/layang/out`, seperti putaran pertama; `$G3/layang/uji-rev-mesh1.log`): tembus lobi
  0,56, maks 0,89, > 1 cm 0; bolong 863; kapsul 3,74/1,44, paha 0/0; regang 160 ; 3,07 %; kamera 39 / 1.661 / 2,86 %; tempel pelat
  0,38/0,45; gerak kedip 0, tenang 0,43, tembus lari rata 0,3 %.
- **Bangun m1 revisi #1** (`rev-m1a`, 235 dtk; jatah m1 1/2): LOD0 13.977 / LOD1 5.177, GLB 506 KB.
  - Bentuk: layangan 0,48 × 0,60 m (y 1,04–1,64, terlebar 1,47, hw 0,24, pl 1,8); layar menggembung 1,5 cm; tulang tegak di sisi dalam
    menyembul 2 cm di puncak dan ujung bawah; busur bambu + tali busur di muka luar (y 1,50, di atas garis terlebar); dua penyangga ke pelat.
  - Panel merah/kuning/biru/merah, tanpa krem (usul 3); garis kipas disesuaikan bentuk baru (luas 21/31/29/19 %).
  - Goggle (usul 4, murah): bingkai karet krem lebih lebar (parameter baru `bingkai`, cincin 10/30 %), lensa biru gelap tanpa logam.
  - Ekor: akar ikut ujung bawah 1,04, 4 cm lebih pendek (ujung y 0,50–0,58).
  - Lembar Cycles: dari belakang belah ketupat berbusur, kepala bebas.
  - Potongan buta sendiri (`$G3/lihat/buta-layang-rev-m1a.jpg`): kepala belakang laga bersih (ujung layangan di kiri bawah); punggung laga =
    belah ketupat + busur + ekor + gelondong; dada belakang lobi = pecahan panel kuning/biru/merah berjahit krem (tanpa segitiga krem).
  - Rantai m1 (`$G3/sk/rantai-layang-m1.sh rev-m1a`, 12 menit): semua baris §4 lulus.
    - Hijau 0/0/3 (2); tembus lobi 0,56 · maks 0,89 · > 1 cm 0, padGap −0,66, serong 0,58; bolong 871; kapsul 3,74/1,44/0/0, paha 0/0.
    - Regang 160 ; 3,07 %; kamera 39 / 1.660 / 2,88 %; tempel pelat 0,38/0,45 · 0,46/1,17.
    - Gerak kedip 0, tenang 0,43, getar 0,096; tembus diam 0, lari rata 0,3–0,57 % (puncak sesaat 8,57 % = pita × kapsul paha saat lari;
      §4 memakai rata-rata); biaya 0,0013 ms.
    - Kotak gelap ✓; E2 1,863 · E1 −0,240 · E3 −0,370 · E10 ✓ · E7 pusat 0,147/−0,126 · E9 20,5 cm.
    - Uji beda dini 0 GAGAL, 0 di bawah sasaran dini (terdekat kabut↔layang belakang 0,058 / ΔE 36,0).
  - Ketahanan kotak gelap (`rob.py` pada px build) belakang: init gagal 30/196, subsampel 11/60. Penyebabnya pecahan {merah} | {sisanya}
    ΔL 11,7 (< 12), karena merah #e8372c terang (L 57 terkena cahaya).
  - Pratinjau cat atlas (`layang-cat.js`, opsi baru `ym`/`base`): merah #d42f25 → belakang g11; #c62a22 → belakang g0 b0, laga g0 b0, ¾ g0 b0,
    depan g3 b5 (gugus kecil kayu rangka di sisi dalam, minor < 15 %); #b8241d → depan g29. Dipilih merah tua #c62a22.
- **Bangun m1 revisi #2** (`rev-m1b`, 272 dtk; jatah m1 2/2; hanya merah panel #e8372c → #c62a22): LOD0 13.977, GLB 518,1 KB, tekstur
  227,4 KB.
  - `rob.py` px build: depan g0 b0 · ¾ g0 b0 · belakang g7 b0 (ΔL 38,7, minor 46,9 %) · laga g0 b0, vonis LULUS.
  - Potongan buta sendiri (`$G3/lihat/buta-layang-rev-m1b.jpg`) sama dengan m1a, hanya merah lebih tua. Lembar Cycles belakang: belah
    ketupat berbusur dengan tali busur mendatar, tanpa tulang tegak di muka luar (tanpa salib).
  - Baris §4 lain tidak diulang (hanya tekstur yang berubah); semuanya diulang di rantai final.
- Harmoni bundel (dari kode): gun_layang baru (main 5714199) memakai #e8372c / #ffd23a / #1f5fd0 + jahit putih + bambu; layangan
  #c62a22 / #ffd23a / #1a4fb8 + jahit krem + bambu. Satu keluarga warna; merah layangan sedikit lebih tua.
- Arsip putaran pertama sebelum rantai final: `gerbang2/g2-layang/` (lembar, buta, penilaian, beda, gerak) dan `uji/g2-layang/` (fungsi,
  blokir, asap). Rantai final revisi memakai sufiks `rev-akhir`, uji beda di `$G3/beda-akhir-rev-layang`, dan regresi di
  `.wt/_stage/kb/regresi/G2-layang`. `gerbang-g2.sh` kini menerima `SET` (bawaan set_komodo) dan dipanggil dengan set_layang.
- **Bangun final revisi** (`rev-final`, 735 dtk; jatah final 1/1): m1/f1/m2/f2 LOD0 13.977 / 13.737 / 13.990 / 13.610, LOD1 5.177 / 5.138 /
  5.179 / 5.069, GLB 518,1 / 510,9 / 518,9 / 504,8 KB, tekstur 227,4 / 236,3 / 228,7 / 233,9 KB. Lembar Cycles 4 varian: belah ketupat
  berbusur di bawah kepala, ekor sampai lutut.
- **Rantai final revisi** (`$G3/sk/rantai-final-layang-rev.sh`, 14.44–14.56; log `$G3/layang/rantai-final-rev.out`, `rev-akhir.log`,
  `nilai-rev-akhir.txt`, `ukur-rev-akhir.txt`, `e9-rev-akhir.txt`): semua baris §4, amplop, ukuran, muat, konsol, blokir, fungsi, uji beda,
  dan regresi LULUS (tabel di bawah).
  - Hijau dekat m1 berselang: 1 px `depan_bidik` pada 2 dari 5 ulangan (ulangan pertama rantai + uji tersendiri `ulang1`; tiga ulangan lain 0;
    `uji/layang-hijauDekat-m1-rev-ulang{1,2,3}.json`). Pola sama dengan m1c dan rev-mesh1, tidak terkait layangan. Berkas rantai (ulangan
    terakhir) 0; f1/m2/f2 0 di semua ulangan.
  - Fungsi kini dengan set_layang (3.600 = 1.800 + 1.800, dibeli, lengkap, terpakai char_layang + gun_layang). Blokir ulang G2 tepat 1 warn.
  - Uji beda 14 kostum (BARU=1): GAGAL 0; terdekat merahputih↔layang laga 0,098 / ΔE 25,4 / D 1,70. PERINGATAN D < P25 hanya rimba↔ranger (3).
  - Regresi batik/garuda/maung/gurun m1 identik byte dengan HEAD d7b2359 (`.wt/_stage/kb/regresi/G2-layang.txt`).
- Lembar gerbang2 dilihat sendiri (layang, jahit, pose, popor, gerak 5, toko, laga, lobi, bundel):
  - Dari belakang semua varian terbaca belah ketupat berbusur di bawah kepala, ekor sampai lutut, gelondong di pinggul; kepala bebas.
  - Laga 13 keadaan bersih.
  - Bundel: tubuh baru gun_layang (wajik merah/kuning/biru berjahit putih) serasi dengan palet kostum. Merah layangan sedikit lebih tua.
  - Pada sikap bersenjata layangan tetap ikut berputar bersama dada, sehingga tampak miring di sisi kiri punggung. Panel biru bawah menyatu
    dengan biru jaket, jadi ujung bawah layangan seolah masuk ke jaket.
- **Baca buta final** (1/1; `gerbang2/buta-layang.jpg`, 12 potongan m1/f1; sonnet tanpa nama, hanya path + `prompt-buta.txt`; pembaca
  menjawab per kolom, baris m1 dan f1 digabung):
  - Ringkasan: "pemuda bergaya bajak laut atau pelaut santai (bandana merah, goggle di dahi, jaket biru) yang membawa layang-layang raksasa di
    punggung, seperti maskot festival layang-layang".
  - Layangan dikenali di semua kolom yang memuatnya: kolom 4 (dada belakang lobi) "kaca patri atau layang-layang"; kolom 5 (kepala belakang
    laga) "menyandang layang-layang besar di punggung", kepala bersih; kolom 6 (punggung laga) "layang-layang besar berbentuk belah ketupat …
    ekor pita … gulungan benang (gelondongan)".
  - "Sayap" hilang. Goggle kini terbaca "kacamata selam/goggle di dahi". Gulungan benang terbaca gelondongan.
  - Namun kolom 6 (m1 dan f1, "baris bawah … masalahnya sama"): "layang-layang tampak ditempel atau menancap di punggung seperti **papan**,
    kaku, dan sebagian menembus jaket. Ujung runcingnya terlihat membahayakan". Ringkasan, gangguan #2: "layang-layang di punggung kaku, datar,
    menembus jaket, dan ujungnya runcing seperti **papan** yang ditancapkan, bukan benda yang digendong".
  - Gangguan lain: wajah resolusi rendah "seperti topeng" (kepala bersama), warna jenuh / tepi bergerigi, motif bandana "noda".
  - Hitungan (aturan integrator): **papan** muncul di kolom 6 (2 potongan) + ringkasan → **terhitung**. Kata itu dipakai sebagai perumpamaan
    kaku/datar/menancap, bukan salah kenal benda. "papan biru" di kolom 5 = latar, tidak dihitung. Kata gagal lain tidak muncul.
  - Rincian lengkap + teks utuh: `gerbang2/penilaian-layang.txt` (= `penilaian.txt`).
- **Vonis revisi: GAGAL (ketat, 1 butir visual: "papan" sebagai perumpamaan di punggung laga m1/f1 + ringkasan)**. Tidak di-commit.
  - Patch baru `$G3/patch/char_layang.patch` di atas d7b2359 (23 berkas, 2,69 MB, `git apply --check` OK, indeks sementara; indeks dan pohon
    kerja tidak berubah). Patch lama diarsipkan: `$G3/patch/char_layang-0df0adc.patch`.
  - Sebab menurut analisis sendiri: layangan tetap kaku ke dada dan berputar −28,6° pada sikap bersenjata, sehingga dari kamera laga tampak
    sebagai bidang datar miring di sisi kiri punggung. Panel biru bawah sewarna jaket, jadi garis luar bawah hilang dan layangan tampak
    "menancap"/"menembus".
  - Yang tidak dicoba (butuh bangun lagi): panel bawah kiri bukan biru (garis luar tetap terbaca di atas jaket biru); bobot campur dengan akar
    pita dipindah ke tulang yang sama; layangan sedikit melengkung (dihedral) agar tidak terbaca bidang datar.

### Tabel §4 char_layang revisi (final, 4 varian, 10 Des 14.44–14.56)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat / badan / lobi (px, gugus maks) | 0 · ≤ 12 tanpa gugus ≥ 6 · tanpa gugus ≥ 6 | 0* / 1 (1) / 3 (2) | 0 / 2 (2) / 3 (2) | 0/0/4 (2) · 0/2 (2)/3 (2) |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,53 · maks 0,88 (m1/sniper/lari7) · 0 · 0 (704 baris, 4 varian) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 · −1,2…3,1 | 0 / 0 / 0 · −0,62 (v3 −0,74) · maks 0,55, > 1 cm 0 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 864 | 696 | – |
| Kapsul darat / udara / kendaraan / tiarap | ≤ 7,0 / 3,0 / 11,5 / 2,0 | 3,74 / 1,44 / 0 / 0 | 2,62 / 0,54 / 0 / 0 | – |
| Kapsul paha rig baru jongkok / mendarat | m1 ≤ 6,49 / 4,58 · f1 ≤ 3,92 / 3,74 | 0,0 / 0,0 | 0,0 / 0,0 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 160 ; 3,07 % | 140 ; 2,38 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38 / ≤ 2.051 · f1 ≥ 37 / ≤ 2.007 · ≤ 3,97 | 39 / 1.661 / 2,88 % | 37 / 1.536 / 2,87 % | – |
| Tempel pelat dudukan diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,38/0,45 · 0,46/1,17 | 0,40/0,53 · 0,43/1,25 | – |
| Gerak kedip / tenang / getar / tembus diam·lari / biaya | ≤ 2 / 0,6 / 0,3 / 0,5·3 % / 0,01 ms | 0 / 0,43 / 0,094 / 0·0,31 % / 0,0019 | 0 / 0,43 / 0,094 / 0·0,15 % / 0,0008 | – |
| Lekuk popor [siaga; bidik] cm | lulus | [0,7; −0,2] | [−1,3; −2,7] | [0,8; −0,1] · [−1,5; −3,1] |
| Kotak gelap (layangan, gelondong) | lulus | ✓ (layangan ΔL 23,2–38,7, minor 35–47 %; `rob.py` m1b belakang g7 b0) | ✓ | – |
| Amplop E2 / E1 / E3 / E10 | ≤ 2,02 / ≥ −0,34 / ≥ −0,38 / lulus | 1,863 / −0,240 / −0,370 / ✓ | sama | sama |
| E7 gelondong pusat \|x\|, z · E9 celah | ≥ 0,12, ≤ −0,08 · ≥ 5 cm | 0,147, −0,126 · 20,5 cm | 0,152, −0,148 · 19,4 | 0,148, −0,126 · 20,5 / 0,155, −0,149 · 19,4 |
| LOD0 / LOD1 | ≤ 17 rb / 6,5 rb | 13.977 / 5.177 | 13.737 / 5.138 | 13.990/5.179 · 13.610/5.069 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 518,1 / 227,4 / 0,759 | 510,9 / 236,3 / 0,761 | 518,9/228,7/0,761 · 504,8/233,9/0,752 |
| Folder 4 varian | ≤ 4,4 MB | 3,00 MB (kumulatif costumes/ 46,57 MB ≤ 55) | | |
| Muat kartu / pakai | ≤ 1,5 s / ≤ 226 ms | 159 ms / 15 ms | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Fungsi | beli → … → bundel = jumlah | ✓ (set_layang 3.600 = 1.800 + 1.800) | | |
| Uji beda 14 | GAGAL 0 | 0 (terdekat merahputih↔layang laga 0,098 / ΔE 25,4 / D 1,70) | | |
| Regresi pustaka | identik byte | batik, garuda, maung, gurun m1 SAMA (HEAD d7b2359) | | |
| Baca buta final (aturan integrator) | kata gagal terhitung 0 | **1: papan** (perumpamaan, punggung laga m1/f1 + ringkasan) | | |

\* Hijau dekat m1: 1 px `depan_bidik` berselang pada 2 dari 5 ulangan (lihat jejak).

### Penyimpangan char_layang revisi (mengganti butir putaran pertama yang berubah; butir lain tetap)
- Ukuran dan rangka layangan:
  - 0,48 × 0,60 m (induk 0,62 × 0,78; putaran pertama 0,60 × 0,78), puncak 1,64 di bawah kepala, terlebar 1,47, ujung bawah 1,04.
  - Tepi bawah cekung (`pl` 1,8, induk lurus) supaya E10 lulus pada ukuran ini.
  - Layar menggembung 1,5 cm (parameter baru `gembung`). Tulang tegak di sisi dalam menyembul 2 cm di puncak dan ujung bawah (`tegak`/
    `tegak_bawah` negatif). Busur + tali busur di muka luar pada y 1,50. Tanpa palang (rawan 8). Dua penyangga ke pelat.
- Warna layangan: panel merah tua #c62a22 / kuning #ffd23a / biru #1a4fb8 / merah tua (induk merah/kuning/biru/putih; putaran pertama krem
  di panel keempat). Tidak ada panel putih/krem (sumber "sayap"). Merah lebih tua dari merah bundel #e8372c demi kestabilan kotak gelap
  (`rob.py`).
- Goggle: bingkai karet krem lebar (parameter baru `bingkai`, cincin 10/30 %; bawaan = konstanta lama), lensa biru gelap tanpa logam.
- Ekor pita: akar ikut ujung bawah layangan (1,04), 4 cm lebih pendek, ujung y 0,50–0,58.
- Alat uji tambahan di luar kode permainan: `layang-geser.js`, `layang-bentuk.js`, opsi `ym`/`base` di `layang-cat.js`, `SET` di
  `gerbang-g2.sh`, salinan skrip berakhiran `-rev`/`-layang`.

### Kekurangan jujur char_layang revisi
- Baca buta final menyebut layangan "seperti papan" (punggung laga m1/f1 + ringkasan): 1 kata gagal terhitung → GAGAL ketat. Layangan sendiri
  dikenali di semua potongan.
- Layangan masih kaku ke dada dan berputar −28,6° saat bersenjata; dari kamera laga tampak bidang datar miring di sisi kiri punggung, dan
  ujung bawah biru menyatu dengan jaket ("menembus jaket").
- Hijau dekat m1 berselang 1 px `depan_bidik` (2 dari 5 ulangan); ambang ketat 0.
- Sisi dalam layangan masih kelabu-merah jambu datar dari depan / ¾.
- E7 hanya lulus bila dinilai di pusat (verteks bibir |x| 0,094–0,102).
- Alat kotak gelap tetap peka terhadap init: belakang 7/196 init kuantil ekstrem gagal (init bawaan dan 60 subsampel lulus).
- Gangguan non-kata-gagal dari baca buta: wajah "seperti topeng" (kepala bersama), bandana "bajak laut", motif "noda", warna jenuh.

### Tidak diuji char_layang revisi
- Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring.
- Kapsul/tempel/regang/gerak/kamera/kotak gelap hanya m1 & f1; kapsul paha hanya jongkok & mendarat.
- Baca buta varian m2/f2. Ketahanan `rob.py` hanya m1 (rev-m1b).

### Paragraf HANDOFF char_layang revisi (siap tempel)
### Kostum bundel — gelombang 2: char_layang revisi (10 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_layang revisi GAGAL (ketat) pada satu butir visual: baca buta final menyebut layangan "seperti papan" (punggung laga m1/f1 +
  ringkasan). Layangan sendiri dikenali sebagai layang-layang di semua potongan; "sayap" hilang; kepala tidak tertutup. Jatah revisi habis
  (m1 2/2, final 1/1, baca buta 1/1). Tidak di-commit. Patch `.wt/_stage/kb-g2/patch/char_layang.patch` di atas d7b2359 (3 skrip Blender,
  folder `char_layang` 4 varian, CREDITS.md, satu baris skins.js); perubahan masih belum di-commit di worktree `.wt/kostum-bundel`.
- **Perubahan revisi**: layangan 0,48 × 0,60 di bawah kepala (y 1,04–1,64, tepi bawah cekung), layar menggembung 1,5 cm, busur bambu di
  muka luar, panel merah tua/kuning/biru tanpa krem; goggle berbingkai krem lebar; ekor 4 cm lebih pendek.
- **Angka**: semua baris §4 lulus.
  - Tembus lobi 0,53, maks 0,88, > 1 cm 0; bolong 864/696; kapsul 3,74/1,44 · 2,62/0,54; kapsul paha 0/0; regang 160/140; kamera 39/37 px.
  - Kedip 0, tenang 0,43. E2 1,863, E1 −0,240, E3 −0,370, E10 lulus, E9 ≥ 19,4 cm.
  - LOD0 13.610–13.990; GLB 505–519 KB; tekstur 227–236 KB; 4 varian 3,00 MB.
  - Muat 159/15 ms, konsol 0, blokir 1 warn, fungsi set_layang 3.600.
  - Uji beda 0 GAGAL (terdekat merahputih↔layang laga D 1,70); regresi batik/garuda/maung/gurun identik byte. `costumes/` 46,57 MB.
  - Catatan: hijau dekat m1 berselang 1 px depan_bidik (2 dari 5 ulangan).
- **Pustaka (di patch, bawaan = lama)**: seperti putaran pertama, plus `layangan(gembung, tegak_bawah)` dan `goggle(bingkai)`.
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/` (`penilaian-layang.txt` = `penilaian.txt`, layang/pose/popor/jahit/gerak/buta/
  toko/laga/lobi/bundel-layang, beda-*-layang, kamera-layang.txt); arsip putaran pertama di `gerbang2/g2-layang/`.
- **Keputusan menunggu integrator**: diterima dengan penyimpangan (papan = perumpamaan, bukan salah kenal) atau ditunda.

### Keputusan integrator char_layang revisi (10 Des 15.05): DITERIMA dengan penyimpangan
- "Papan" di baca buta revisi adalah perumpamaan untuk benda yang sudah dikenali dengan benar ("layang-layang … seperti papan"), bukan
  salah kenal. Kesan utama tiap potongan yang memuat layangan = layang-layang; ringkasan "maskot festival layang-layang". Aturan dasar
  arahan §3 ("kata gagal sebagai kesan utama") tidak dilanggar; aturan hitung integrator yang lebih ketat tidak berlaku untuk perumpamaan.
- Integrator melihat lembar sendiri: dari belakang (laga) layangan terbaca layangan berbusur dengan tiga ekor, kepala tidak tertutup;
  lembar bundel serasi dengan badan gun_layang baru (wajik merah/kuning/biru).
- Hijau dekat m1 1 px berselang di `depan_bidik` (2 dari 5 ulangan): pola sama dengan bangun sebelumnya dan tidak terkait layangan →
  dianggap derau ukur.
- Integrator meng-commit worktree apa adanya (aset = aset yang diuji), lalu menggabungnya langsung ke main (alur baru 10 Des: tanpa `uji`).

## char_piring (Penari Piring, epik, panggung, `set_piring`)

Status: **GAGAL (ketat, 2 butir), jatah habis** (10–11 Des, eksekutor Opus; dilanjutkan eksekutor lanjutan 11 Des 09.23–10.45).
Jatah: m1 4/4 · varian 1/1 · final 1/1 · baca buta 2/2. Tidak di-commit. Patch `$G3/patch/char_piring.patch` di atas 243a627 (23 berkas,
3,48 MB). Indeks dan pohon kerja worktree tidak berubah. Butir gagal: (1) tembus maks 3,88 cm m2/pdw/rl30 menurut alat baku, terbukti
artefak uji paritas (titik senjata 4 cm DI LUAR salempang); (2) baca buta final "helm" di 2 potongan kepala belakang f1. Semua baris lain
lulus. Rincian di langkah 14–16 dan `gerbang2/penilaian-piring.txt`.

### Jejak tahap
1. **Gerbang dini A (sebelum bangun)** — `$G3/beda-dini-piring.txt` (salinan `gerbang2/beda-dini-piring.txt`), model `$G3/piring/sim-piring.mjs`:
   topeng sintetis tata letak Maung + sesamping sampai lutut + dua piring bertumpuk serong; koreksi bias dari validasi Maung; 14 pembanding
   (12 terkirim + Ranger + Layang). Pasangan terdekat model = **Tenun laga** ((1−IoU) 0,104; siluet sarung serupa), bukan Ondel/Malam.
   Rancangan 12,1 → tangga (i) 16,3 → (i)+(ii) 16,6. Dipilih: lembayung **#74388e** (arah (i), lebih terang dari ±#6a3282), songket
   marun **#8a1f2e** dengan porsi emas 40 % (arah (ii)), tutup kepala marun + emas → **19,1** (Ondel ≥ 19,7, Malam ≥ 27,3).
   Tangga (i)+(ii) dipakai sejak bangun pertama (tidak memakan jatah bangun ulang tangga).
2. **Pustaka + uji geometri gratis (STAGE=mesh, 6×, tidak dihitung)** — tekstur baru `songket`, `porselen`, `kurung`, `tepi_emas`
   (`costume_tex.py`); BL baru `tengkuluk`, `saluak`, `piring_sabuk` (+ pembantu `_cincin_kepala`, `_gulungan_kain`) di `costume_parts.py`;
   `_piring` + entri `char_piring` di `costumes.py`; baris katalog `skins.js` sesudah `char_layang`. Pakai ulang tanpa ubah: `jarik`
   (sesamping A-line + wiru), `jarik_dalam`, `stagen` (cawek + epek + timang), `selempang_kain` (bahu KIRI, terselip di cawek), `rambut`,
   `pelat_tungkai(satu_sisi=True)` (kelim galembong). Lapisan: `casualsuit02` atas (aturan 1.10, `viking_tunic` tidak dicoba) + `viking_pants`
   dipotong di betis (galembong 3/4, pola Maung/Angklung).
   - Tengkuluk dicoba tiga bentuk di pratinjau geometri: dua ujung terpisah di pelipis (terbaca gagang/telinga) → ujung berlapis →
     **satu gulungan kain melintang** di atas kubah (bentang 0,34 m, menipis membulat, kedua ujung tumpul, melentur turun tak simetris)
     supaya tidak ada dua tonjolan terpisah yang bisa terbaca tanduk/telinga (rawan 6).
   - Saluak: kubah + tiga tingkat lipatan berbibir emas, miring serong + lipatan muka berpuncak bulat (bukan silinder peci).
   - Amplop dari GLB pratinjau: E2 1,867/1,880; E3 −0,27; E1 −0,17; E6 0,149/0,170; E10 lulus; E7 simpul |x| ≥ 0,125, z ≤ −0,093; piring
     y 1,064–1,263 (≥ 1,06). E5 (kotak pipi kanan) diukur sebagai tonjolan dari verteks kepala terdekat: 2,7 cm (m1, ujung bawah tingkat
     saluak di pelipis y 1,752) / 2,2 cm (f1, pita tengkuluk y 1,749); pembanding terkirim dengan cara ukur sama: Maung 1,7, Pelayang 1,5,
     Ranger 9,4 (tepi topi). Diputus lewat uji tembus (senjata ↔ kostum), bukan dari angka ini.
   - Arah muka: `_ujung_kain`/`_gulungan_kain` dan kisi piring dibuat bernormal keluar (bahan kostum `DoubleSide`, tetapi AO Blender dan
     uji butuh arah benar).
3. **Bangun m1 #1 `m1a` (m1,f1 + lembar; 1/4)** — m1,f1 dibangun bersama supaya tengkuluk (rawan 6, hanya f) terlihat sejak awal
   (penyimpangan: tiap bangun m1 berisi m1+f1, dihitung satu). LOD0 15.665/15.937, LOD1 5.802/5.921, GLB 559/562 KB, tekstur 308/315 KB,
   pegas 14 (7 rantai). Uji (`piring/uji-m1a.log`, `nilai-m1a.txt`): tembus lobi 0,55, maks 0,89, > 1 cm 0 (padGap 1 = dmr/v3 juga
   gagal, sama dengan semua kostum); bolong 521/154; regang 173 & 3,12 % / 128 & 2,34 %; kamera 39·1.806·3,07 / 37·1.773·3,15; gerak
   tanpa NaN, getar 0,03, tenang 0,53, tembus lari 0,53/0,21 %, kedip 4,29 = `skirt_rig` sesamping (sama dengan Maung terkirim,
   ≤ 8,6; rantai bebas ujung ikatan tanpa pemenang = 0). GAGAL: hijau m1 badan gugus 7 / lobi gugus 6 / dekat 1 px (kulit lengan bawah
   di mulut lengan casualsuit02 saat bidik — sama dengan Pelayang m1c); kapsul darat m1 7,07 (lari4 jarik×betis kanan); kapsul udara f1
   3,08 (terjun selempang×lengan kanan); kapsul paha f1 jongkok 4,15 > 3,92 (jarik_dalam×paha kiri); tempel ikatan m1 min −0,32;
   kotak gelap kelompok piring @lobi-¾kiri minor 5,3 % (simpul + ujung marun polos). Uji beda dini: GAGAL aturan 0; terdekat Maung laga
   (0,066/15,8, di atas ambang 11,8, di bawah sasaran dini 16,5), Tenun depan 0,117/17,7.
   - Lembar Cycles & potongan buta (dilihat sendiri, `$G3/lihat/piring-m1a-*.jpg`, `buta-piring-m1a.jpg`): piring terbaca piring (putih,
     medali kobalt, lis emas) di pinggang belakang, di punggung laga tegak serong (bukan bidang miring); songket kisi emas di salempang &
     sesamping. **Saluak m1 terbaca kubah merah bergaris = berisiko "helm"**; **tengkuluk f1 = topi + gulungan melayang di atasnya**
     (dari laga terbaca tepi topi lebar/papan).
4. **Perubahan ke m1b** — saluak dirancang ulang: tiga lipatan bertingkat MEKAR ke atas (bukan kubah menyempit = helm), batas
   antartingkat serong bergantian (lilitan kain bersilang), bibir emas 1 cm, atap datar menjorok, lipatan muka berpuncak bulat di
   depan-kiri (tak simetris; E5 kanan bersih: kotak pipi kini hanya rambut 1,0 cm). Tengkuluk: gulungan duduk di ubun-ubun, penampang
   persegi membulat (kain terlipat pipih, bukan sosis), tebal depan-belakang menutup kubah, bentang 0,34 digeser 1 cm ke kiri (ujung
   kiri lebih panjang & lebih turun), emas di dua tepi atas. Manset emas (`manset_tangan`, jalan Pelayang); `jarik_dalam` dibuang
   (galembong sudah menutup paha); kelim sesamping 0,50 → 0,52; salempang 6,2 → 5,8 cm; ikatan piring jadi songket (dua nada) dan
   diangkat 2 mm; piring lebih bertumpuk (pusat 6 cm, sebelumnya 7). `_ujung_kain` (bentuk lama) dibuang dari pustaka.
5. **Bangun m1 #2 `m1b` (2/4)** — LOD0 15.464/15.840, LOD1 5.746/5.898. Uji (`piring/uji-m1b.log`, `nilai-m1b.txt`) GAGAL: hijau lobi
   m1 gugus 6 (lobiSmg depan, kulit punggung pergelangan di mulut manset); bolong m1 1.692 (tanpa `jarik_dalam`, pegas sesamping
   dibekukan saat kamera berputar); kapsul darat m1 7,35 (lari4 jarik×betis kanan); kotak gelap kelompok piring @lobi-¾kiri nada minor
   5,4 % (corak songket simpul/ujung melebur satu nada di jarak lobi); tembus maks 3,7 (m1/pdw/rl30, satu sel, tidak terulang di m1a).
   Lulus: kapsul f1 (udara 2,93), regang, kamera, gerak, tempel ikatan. Uji beda: GAGAL aturan 0; Maung laga 0,075/13,1 (di bawah
   sasaran dini 16,5, di atas ambang 11,8).
   - **Baca buta #1 (1/2, m1b)**: f1 kepala belakang laga = "topi polisi atau topi koki yang pipih … brim jauh lebih lebar dari kepala"
     (**kata gagal kepala sebagai kesan utama → GAGAL**); f1 kepala belakang dekat "helm/tudung merah polos, mangkuk terbalik"; m1
     saluak "tumpukan kue/piringan melayang", laga "menara kue/pagoda mini, pentol di puncak, topi sulap"; piring terbaca "piring putih
     bergambar bunga biru terselip di pinggang" (benar, tanpa CD/frisbi/bokong); songket "belah ketupat emas-merah"; kesan keseluruhan
     "pelayan/pembawa piring bergaya tradisional"; kekurangan: baju ungu mengilap bertabrakan dengan emas-merah, ujung ikatan "benda
     runcing cokelat mencuat seperti bulu atau sendok".
6. **Perubahan ke m1c** (diuji dulu dengan bangun geometri gratis mesh9–mesh17 + uji cepat di peramban: kapsul, kapsul paha, bolong
   4 pose, hijau lobi; tidak dihitung):
   - Tengkuluk f1: gulungan tebal depan-belakang 22 → 13,6 cm (bukan cakram/brim dari atas), penampang lebih persegi, + **ekor kain**
     marun berkelim emas (`tengkuluk(mat_ekor=)` baru) menjuntai dari bawah gulungan menutup belakang kubah sampai tengkuk (bukan helm).
   - Saluak m1: tepi belakang turun ke yc − 2,4 cm dengan dinding tegak dari lingkar terlebar tengkorak (duduk dalam, tidak melayang),
     mekar lebih kecil, lipatan muka lebih rendah, lebar & condong. E5 m1 tetap 1,0 cm (rambut).
   - Palet: lembayung #74388e → **#7a3d97** dan baju `kurung` rough 0,8 (matte; "ungu mengilap"), emas songket ±47 % (sel 4,8×4,2 cm,
     garis 6 mm), galembong hitam keunguan #1c1424 + kelim galembong dua cincin emas 16 mm; `skins.js` far ikut.
   - Kapsul darat m1: sesamping `off` 3,5 cm + kembang (0,85; 1,33; 1,42) + kelim belakang naik 6 cm meluruh ke depan (`jarik(naik=)`
     baru) → uji cepat 4,56 (jongkok, `jarik_dalam`×paha kiri).
   - Bolong: `jarik_dalam` kembali, pendek (lutut 0,80) dan 2 cm di atas selubung (`jarik_dalam(off=)` baru) → kapsul paha f1
     3,63/2,55, bolong cepat m1 430.
   - Hijau lobi m1: manset 9 cincin (`manset_tangan(baris=, tris=)` baru; tali busur 5 cincin memotong pergelangan yang menekuk) dan
     menutup 3 cm ke punggung tangan (m) → lobi m1 0 px (uji 4× resolusi 91 → 5 px); f tetap 1,5 cm (3 cm: cincin bawah menangkap paha,
     kapsul udara f1 manset×armR 4,6). Lobi f1 3/3.
   - Salempang: bobot di bawah y 1,28 tanpa lengan (`selempang_kain(lengan_y=)` baru) → kapsul udara f1 0.
   - Kotak gelap: simpul ikatan emas polos, ujung marun berkepala emas 5 cm (`piring_sabuk(mat_ujung=)` baru) → dua nada besar.
   - Amplop mesh17: E2 1,902/1,867; E6 0,160/0,180; E5 1,0/2,2 cm; E7 |x| 0,126, z −0,095; E10 lulus; piring y ≥ 1,064; LOD0
     16.238/16.794, LOD1 6.011/6.234.
7. **Bangun m1 #3 `m1c` (3/4)** — LOD0 16.238/16.794, LOD1 6.011/6.234, GLB 582/595 KB, tekstur 303/319 KB. Uji (`piring/uji-m1c.log`,
   `nilai-m1c.txt`) semua baris lulus kecuali **kotak gelap** kelompok piring @lobi-¾kiri nada minor 5,1 % (m1) / 4,2 % (f1), L* dua
   pusat 62/91 dan 67/91: dari ¾ kiri yang tampak hanya muka bawah piring yang menyembul di balik pinggang (putih polos), simpul &
   ujung tertutup lengan. Lulus: hijau m1 0/0/0, f1 badan 2/2, lobi 4/4; tembus lobi 0,51, maks 0,88, > 1 cm 0 (padGap dmr/v3 sama
   dengan semua kostum); bolong 429/147; kapsul m1 4,56/2,32/10,88/1,13, f1 3,63/0/9,72/1,57; kapsul paha m1 4,56/3,58, f1 3,63/2,55;
   regang 177 & 3,67 % / 147 & 2,75 %; kamera 39·1.779·3,10 / 37·1.697·3,14; gerak tanpa NaN, ruas 0,08 %, getar 0,037, tenang 0,53,
   kedip 4,29; tempel ikatan m1 0,39/0,78 min −0,12 p95 0,84, f1 0,58/1,39 min 0,19 p95 1,43; konsol 0. Uji beda dini: GAGAL aturan 0;
   Maung laga 0,076/12,5 (di atas ambang 11,8; di bawah sasaran dini). Kotak gelap kelompok piring @lobi-belakang f1 16 % (tipis).
   - Lembar & potongan buta dilihat sendiri (`lihat/piring-m1c-*.jpg`, `buta-piring-m1c.jpg`): piring terbaca piring di belakang laga;
     songket kisi emas jelas. **Kepala belakang laga f1**: gulungan marun polos menyatu dengan kubah + ekor (satu tudung merah tinggi) →
     yang tampak dua tonjolan bulat di kiri-kanan puncak = rawan "telinga/tanduk/setan". Saluak m1 dari belakang dekat mirip topi
     pet/topi dinas bertingkat (bukan kata gagal), dari laga "topi bertingkat".
8. **Perubahan ke m1d** — gulungan tengkuluk jadi **songket** (kisi emas, kontras dengan kubah marun polos: satu gulungan kain
   melintang, bukan dua tonjolan) dan tak simetris (geser 2,5 cm ke kiri, ujung kiri turun 4,5 cm, kanan 1,5 cm; E6 0,195, E1 −0,145);
   piring: medali kobalt 0,50 → 0,56 jari-jari + pita kobalt di muka bawah (`porselen(bawah=)` baru, 0,67–0,93 jari-jari) → muka bawah
   yang tampak dari ¾ kiri dua nada.
9. **Bangun m1 #4 `m1d` (4/4; m1,f1 + lembar; 10 Des, selesai 17.43, 788 dtk, rc 0)** — ditulis 11 Des oleh eksekutor lanjutan dari log
   (`piring/bangun-m1d.out`, `uji-m1d.log`, `nilai-m1d.txt`, `beda-m1d.log`); aset di disk cocok dengan log (m1.glb 582.076 B, f1.glb
   594.728 B, `costume.json` varian m1+f1). LOD0 16.238/16.794, LOD1 6.011/6.235, GLB 582,1/594,7 KB, tekstur 302,9/354,0 KB, 14 pegas /
   7 rantai.
   - Uji m1+f1 semua lulus: hijau m1 0/0/0, f1 dekat 0 · badan 4 px (gugus 1) · lobi 7 px (gugus 4); tembus 352 baris lobi 0,52 · maks 0,88
     (m1/sniper/lari7) · > 1 cm 0 · sel 0, padGap −0,6 (m1/dmr; v3 −0,75), serong maks 0,54; bolong 428/144; kapsul m1 4,56/2,32/10,88/1,13,
     f1 3,63/0/9,72/1,57; kapsul paha m1 4,56/3,58, f1 3,63/2,55; regang 177 & 3,67 % / 147 & 2,75 %; kamera 39·1.778·3,10 / 37·1.670·3,14;
     gerak tanpa NaN, ruas 0,08 %, getar 0,044, tenang 0,53, kedip 4,29 (`skirt_rig`), tembus diam 0 / lari rata 0,08 % & 0,05 %, biaya
     0,0024 ms; tempel ikatan m1 0,39/0,78 · min −0,12 p95 0,84, f1 0,58/1,39 · 0,19/1,43; **kotak gelap kelompok piring LULUS** (m1 ¾ kiri
     ΔL 46,7 minor 39,7 %, belakang 21,7/32 %, laga 38/48,7 %; f1 47,4/34,8, 21,2/32,6, 37,9/49,1); konsol 0.
   - **Uji beda dini (`beda-m1d.log`): GAGAL 1 menurut aturan D < D min** — maung↔piring laga (1−IoU) 0,076 / ΔE 12,6 / **D 0,99 < 1,02**
     (D min laga K0). Aturan (1−IoU < 0,12 dan ΔE < 11,8) sendiri tidak dilanggar (ΔE 12,6). PERINGATAN D < P25: maung samping 0,153/16,4/1,59.
     Koreksi jejak: `beda-m1b.log` (D 1,01) dan `beda-m1c.log` (D 0,99) juga mencatat GAGAL 1 dengan aturan yang sama; tulisan "GAGAL aturan
     0" di langkah 5 dan 7 tidak sesuai log. Jadi m1d BELUM lulus semua baris §4: uji beda laga terhadap Maung harus naik sebelum final.
   - Palet laga (k-means 3, Lab): piring ungu (13; 29; −32) 21 % · hitam (3; 5; −2) 19 % · cokelat (26; 15; 20) 60 %; maung hitam (2; 2; 1)
     51 % · cokelat (31; 18; 22) 22 % · jingga (30; 38; 38) 27 %. Penyumbang jarak kecil: hitam galembong ↔ hitam maung (3,9; bobot maung 51 %)
     dan cokelat sesamping songket dalam bayang ↔ cokelat maung (6,3; bobot piring 60 %). Siluet laga hampir sama (sarung pendek di atas
     celana 3/4, betis telanjang).
   - Lembar dilihat sendiri (`lihat/piring-m1d-f1.jpg`, `piring-m1d-dekat.jpg`, `buta-piring-m1d.jpg`; lembar m1 tidak dibuat ulang karena
     geometri m1 sama dengan m1c): piring terbaca piring putih bermedali kobalt di pinggang belakang; songket kisi emas jelas. Risiko baca
     tersisa: (1) saluak m1 dari belakang dekat mirip topi pet/topi dinas bertepi (bukan kata gagal; awasi "topi koki"/"peci"); (2) ekor
     tengkuluk f1 dari belakang dekat = panel marun polos berlajur emas, rawan "handuk/tirai/taplak"; (3) f1 belakang laga: tudung marun
     tinggi dengan gulungan songket melintang yang dua ujungnya mencuat ke samping, rawan "telinga/tanduk/setan".
10. **Perubahan menuju bangun varian (11 Des, eksekutor lanjutan; uji cepat tidak dihitung jatah)**
   - Uji beda laga Maung (wajib, baris §4): pratinjau di atlas termuat (`$G3/sk/coba-beda-piring.sh`: halaman segar → `kb-pose` m1 diam →
     cat ulang atlas → `kb-beda.js` → `alat/beda-satu.mjs` terhadap px 14 pembanding `beda-piring-m1d/px`; keluaran `$G3/coba/beda-cat/`).
     Dasar ulang 0,076/12,6/0,99 (sama dengan log). Galembong + kelim + celana dalam hitam keunguan → `#3b1e52` D 1,10 · `#43205c` **1,31**
     · `#4a2266` 1,32; songket marun → `#8e1f48` (galembong tetap) 1,10. Dengan `#43205c` k-means laga memasukkan galembong ke gugus ungu,
     gugus gelap jadi marun bayang → jarak hitam Maung (bobot 51 %) naik. Terdekat lain tetap jauh: tenun laga 1,43, ondel 1,73, malam 1,97;
     depan/samping/belakang ≥ 1,70. Dipilih **galembong lembayung tua `#43205c`** (kelim `#3a1b50`, celana dalam `#43205c`): satu warna,
     serasi dengan baju kurung lembayung. Deskripsi katalog: "galembong hitam" → "galembong lembayung tua".
   - Tengkuluk f (risiko baca 2 dan 3): bentang 0,34 → **0,30**, geser kiri 2,5 → 3 cm, ujung turun (kiri 4,5 → 6, kanan 1,5 → 2 cm),
     ujung lebih tipis (setengah tinggi 2,8 → 2,3 cm, setengah tebal 4,0 → 3,6 cm): ujung kanan tinggal 4 cm di luar kubah, ujung kiri
     melentur turun (kain jatuh, bukan sepasang tonjolan). Ekor kain **menyempit ke kelim (× 0,70) berujung membulat** (kelim tengah 3 cm
     lebih rendah dari tepi), panjang 0,19 → 0,17 (kelim tengah tetap y 1,61 seperti m1d), garis emas pindah ke dekat kelim (v 0,93):
     ujung kain, bukan panel persegi tirai/handuk/taplak, dan tidak lagi menyembul di samping rahang dari depan. Parameter pustaka baru
     `tengkuluk(ekor_bentuk=)` (bawaan (0,16; 0,012) = m1d).
   - Cek STAGE=mesh f1 (`mesh19`, `mesh20`, 29–34 dtk, `$G3/piring/out`): E2 1,867 · E6 0,195 → 0,180 · E1 −0,145 → −0,120 · E5 2,2 cm
     (pita, sama dengan m1d) · ekor y 1,613–1,813, |x| ≤ 0,058; LOD0 16.794. Uji cepat f1 (GLB mesh20 dipasang sementara, atlas lama;
     `kb-uji.sh … mesh20 kapsul tembus`): kapsul 3,63/0/9,72/1,57 (sama dengan m1d); tembus 176 baris lobi 0 · maks 0 · > 1 cm 0, serong 0.
     Pratinjau potongan kepala dengan cat datar per bagian (alat baru `alat/cat-polos.js` + `sk/kepala-piring.sh`, `coba/kepala/banding19.jpg`):
     ekor menyempit, tepi ekor tidak lagi tampak di samping rahang dari depan; dari laga ujung kanan pendek, ujung kiri melentur turun.
   - Saluak m tidak diubah (risiko 1 bukan kata gagal; geometri m1 sama dengan m1c/m1d). Cadangan aset m1d: `$G3/piring/aset-m1d/`.
11. **Bangun varian (1/1; m1,f1,m2,f2 + lembar; 09.40–09.56, 969 dtk, rc 0; `piring/bangun-var.out`)** — LOD0 m1 16.238 / f1 16.794 /
   m2 16.263 / f2 16.448, LOD1 6.011 / 6.235 / 6.009 / 6.100, GLB 582,1 / 594,8 / 582,8 / 581,7 KB, tekstur 305,4 / 351,2 / 302,5 / 351,0 KB,
   14 pegas / 7 rantai. Lembar Cycles dilihat sendiri (`lihat/piring-var-{m1,f1,m2f2,dekat}.jpg`, `coba/kepala/var-bel.png`): galembong
   lembayung tua serasi dengan baju; tengkuluk f dari depan/¾ = kain songket terlipat dengan ujung kiri melentur turun (kesan baret kain),
   dari belakang ekor menyempit berujung membulat berkelim emas, ujung kanan gulungan pendek; saluak m tetap.
12. **Rantai varian (`sk/rantai-piring-var.sh var`, 09.56–09.58; `piring/uji-var.log`, `nilai-var.txt`, `beda-var.log`, `ukur-var.txt`)** —
   m1+f1 semua baris §4 lulus: hijau m1 0/0/0, f1 dekat 0 · badan 5 px (gugus 1) · lobi 8 px (gugus 4); tembus 352 baris lobi 0,52 ·
   maks 0,88 (m1/sniper/lari7) · > 1 cm 0 · sel 0, padGap −0,6 (m1/dmr; v3 −0,75; dalam −1,2…3,1), serong maks 0,54; bolong 429/144;
   kapsul m1 4,56/2,32/10,88/1,13, f1 3,63/0/9,72/1,57; kapsul paha m1 jongkok 4,56 ≤ 6,49 · mendarat 3,58 ≤ 4,58, f1 3,63 ≤ 3,92 ·
   2,55 ≤ 3,74; regang 177 & 3,67 % / 147 & 2,75 %; kamera 39·1.778·3,10 / 37·1.658·3,12; gerak tanpa NaN, ruas 0,07 %, getar
   0,040/0,041, tenang 0,53, kedip 4,29 (`skirt_rig`, ≤ 8,6), tembus diam 0, lari rata 0,08/0,05 % (maks 0,92/0,55), biaya 0,0028/0,0024 ms;
   tempel ikatan m1 0,39/0,78 · min −0,12 p95 0,84, f1 0,58/1,39 · 0,19/1,43; kotak gelap LULUS (kelompok piring m1 ¾ kiri ΔL 45,8 minor
   39 %, belakang 21,4/32 %, laga 37,7/49 %); konsol 0. Amplop 4 varian: E2 1,902/1,867/1,902/1,867; E3 (z belakang) ≥ −0,274; E1 −0,113/−0,120;
   E6 0,160 (saluak)/0,180 (tengkuluk); E10 lulus; E7 |x| ≥ 0,126, z ≤ −0,091; E5 1,0 cm (m, rambut) / 2,2 cm (f, pita tengkuluk; lihat
   langkah 2 dan penyimpangan).
   - **Uji beda dini: GAGAL 0.** Maung laga 0,076/15,9/**D 1,14** (≥ 1,02; di bawah sasaran dini 16,5 → peringatan). Pratinjau atlas
     memperkirakan 1,31; selisihnya dari bayang AO terpanggang: sebagian galembong jatuh ke gugus gelap (palet laga baru: gelap (4; 9; −10)
     19 % · ungu (13; 29; −33) 20 % · cokelat (26; 15; 20) 61 %; m1d gelap (3; 5; −2)). Terkecil per tampak: depan Tenun 1,73, samping
     Maung 1,98, belakang Tenun 1,68, laga Maung 1,14. PERINGATAN D < P25: Tenun samping 2,06, Maung samping 1,98, Maung laga 1,14.
   - Potongan buta varian dilihat sendiri (`lihat/buta-piring-var.jpg`; bukan baca buta, tidak memakai jatah): m1 saluak = topi bertingkat
     merah-emas (belakang dekat mirip topi dinas bertepi; laga belakang = baret bertumpuk tiga), f1 depan ikat kepala marun berlis emas,
     belakang dekat kain marun menyempit berujung membulat berkelim emas, laga belakang tudung marun dengan gulungan songket melintang yang
     ujung kirinya melentur keluar (satu sisi, bukan sepasang tonjolan); piring putih bermedali kobalt di pinggang belakang; salempang
     songket kisi emas. Diputuskan **tanpa perubahan lagi: bangun final = konfigurasi varian**.
13. **Bangun final (1/1; m1,f1,m2,f2 + lembar; 10.01–10.18, 1.041 dtk, rc 0; `piring/bangun-final.out`)** — angka sama dengan bangun
   varian: LOD0 16.238 / 16.794 / 16.263 / 16.448, LOD1 6.011 / 6.235 / 6.009 / 6.100, GLB 582,1 / 594,8 / 582,8 / 581,7 KB, tekstur
   305,4 / 351,2 / 302,5 / 351,0 KB, 14 pegas / 7 rantai, `pocket` None, `hidePack` semua, `glove` None.
14. **Rantai final (`sk/rantai-final-piring.sh`, 10.19–10.29, rc 0; `piring/rantai-final.out`, `akhir.log`, `nilai-akhir.txt`,
   `gerbang-akhir.log`, `ukur-akhir.txt`)** — regresi pustaka (Blender) ∥ uji 4 varian + gerbang2 + blokir (Chrome) → uji beda 15 kostum
   → kamera → ukuran → amplop.
   - Lulus: hijau dekat 0/0/0/0, badan m1 0 · f1 4 px (gugus 1) · m2 3 (1) · f2 7 (2), lobi m1 0 · f1 8 (4) · m2 0 · f2 5 (4); tembus lobi 0,51
     (m1 0,51, m2 0,45, f 0), p/r/smg 0/0/0, padGap lobi −0,6…1,15, serong maks 0,54 (> 1 cm 0); bolong 426/143; kapsul, kapsul paha,
     regang, tempel, kotak gelap, lekuk sama dengan varian; kamera 39·1.779·3,10 / 37·1.653·3,12; gerak getar 0,033, tenang 0,53, kedip 4,29,
     biaya 0,0027/0,0024 ms; amplop sama dengan varian (piring y 1,064–1,263); folder 3,68 MB, `costumes/` kumulatif 50,25 MB; muat kartu
     median 134 ms, pakai 15 ms, unduhan pakai 0,908 MB, tugas panjang maks 80 ms; konsol 0; blokir ulang tepat 1 warn; fungsi lengkap
     (beli → pakai → Koleksi → ganti cepat → asap → laga 13 keadaan → rekan m1/m2/f1/f2 → bundel `set_piring` 3.600 = 1.800 + 1.800);
     uji beda 15 kostum GAGAL 0 (Piring terdekat Maung laga 0,076/16,1/D 1,15); regresi batik/garuda/maung m1 (GLB + 3 WebP) identik
     byte dengan HEAD 243a627.
   - **GAGAL menurut alat baku: tembus maks 3,88 cm di m2/pdw/rl30** (> 1,9; ikut membuat > 1 cm = 1 dan sel > v3 + 0,5 = 1; v3 di sel
     yang sama 0). Varian m2 tidak ikut rantai varian (m1+f1), jadi baru terlihat di final. Sel lain: maks berikutnya 0,88
     (m1/sniper/lari7), > 1 cm 0.
   - **Diagnosa (alat salinan `$G3/alat/tembus-bagian.js`, bukan `_tools`; uji cepat, tidak memakai jatah)**: terulang bila sel itu diukur
     sendiri (3,82 cm) → bukan efek urutan pegas. Hanya 2 titik sampel PDW (ruang senjata (0,013; −0,061; −0,037)) yang dinyatakan
     "di dalam", di dunia (−0,112; 1,318; 0,164) = depan dada kanan; segitiga terdekat = `selempang`. Sinar −z dari titik itu mengenai
     selempang 4,0 cm di belakangnya lalu baju `male_casualsuit02` 5,4 cm di belakangnya; sinar +z tidak mengenai apa pun. Jadi titik
     itu berada **di luar** kostum, 4 cm di depan salempang, bukan menembus. Uji paritas 6 setengah-sinar salah menyatakan "di dalam"
     karena 4 sinar ganjil oleh permukaan terbuka: +x (selempang selembar + lengan kiri 2×), +y (saluak, 3 permukaan), −y (jarik +
     tangan 2×), −z (selempang + baju depan + baju belakang). Angka 3,82–3,88 = jarak ke permukaan terdekat (celah), bukan kedalaman.
     Pola sama dengan m1b (m1/pdw/rl30 3,7, satu sel). Tanpa sel artefak ini: maks 0,88, > 1 cm 0, sel 0. Alat baku tidak diubah.
15. **Baca buta final (2/2; `gerbang2/buta-piring.jpg`, 12 potongan m1+f1; satu sub-agen sonnet tanpa nama, hanya path + isi
   `prompt-buta.txt`; teks lengkap di `gerbang2/penilaian-piring.txt`)**
   - Dikenali: piring ("dua piring putih bermotif bunga biru ... terselip di pinggang", 4 potongan); songket ("kain songket", "selempang
     emas bermotif belah ketupat merah"); tutup kepala m "topi bertingkat", f depan "ikat kepala atau destar"; "kain bawah bermotif sama
     dengan ikat pinggang emas".
   - Kata gagal: **"helm"** di bawah kolom 3 (kepala belakang lobi f1: "kerudung atau tudung merah ... mirip helm atau kap mobil") dan bawah
     kolom 5 (kepala belakang laga f1: "penutup kepala ... seperti tudung atau topi cembung ... Kesannya seperti helm atau topi aneh").
     Muncul di ≥ 2 potongan, dan di kolom 5 menjadi kalimat kesan → **dihitung (ketat)**. Di kolom 3 sebenarnya perumpamaan bentuk untuk kain
     yang dikenali. "Telinga" sekali (kolom 5, perumpamaan untuk "ujung kain emas bermotif" yang dikenali) → tidak dihitung. Kata gagal lain
     (peci, topi koki, tanduk, perban, salib, botak, tong, taplak, tartan, karpet, CD, frisbi, perisai, roda, jam, bokong) tidak muncul.
   - Bukan kata gagal, dicatat: piring "menempel/menembus/menusuk keluar dari badan" (4 potongan + ringkasan butir 1); saluak "topi kondektur
     / seragam hotel", "kue lapis", "tumpukan topi polisi"; baju "sprei", salempang "stiker", ekor tengkuluk "tirai"; wajah "boneka murahan"
     (kepala dasar, di luar lingkup); kesan keseluruhan "pelayan atau penjaga hotel ... lebih mirip pengantar piring daripada penari".
16. **Vonis: GAGAL (ketat, 2 butir)** → tidak di-commit, jatah habis.
   - Patch `$G3/patch/char_piring.patch` di atas 243a627 (23 berkas: 3 skrip Blender, `CREDITS.md`, satu baris `skins.js`, folder
     `char_piring` 4 varian + `costume.json` + `thumb.webp`; 3,48 MB). Dibuat dengan indeks sementara di `$G3/patch/` (dihapus sesudahnya);
     `git apply --cached --check` pada indeks sementara berisi pohon HEAD: OK. Indeks worktree (sha sama sebelum/sesudah) dan pohon kerja tidak
     berubah.
   - Serve 8875, cdpd 9375, dan Chrome 9475 dimatikan (`kb-env.sh park`, `mati`); tidak ada Blender tersisa.

### Tabel §4 char_piring (final, 4 varian, 11 Des 10.19–10.29)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat / badan / lobi (px, gugus maks) | 0 · ≤ 12 tanpa gugus ≥ 6 · tanpa gugus ≥ 6 | 0 / 0 / 0 | 0 / 4 (1) / 8 (4) | 0/3 (1)/0 · 0/7 (2)/5 (4) |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,51 · **maks 3,88 (m2/pdw/rl30, artefak; berikutnya 0,88 m1/sniper/lari7)** · 1 · 1 (704 baris) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 · −1,2…3,1 | 0 / 0 / 0 · −0,6…1,15 (lobi ar/dmr/shotgun) · maks 0,54, > 1 cm 0 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 426 | 143 | – |
| Kapsul darat / udara / kendaraan / tiarap | ≤ 7,0 / 3,0 / 11,5 / 2,0 | 4,56 / 2,32 / 10,88 / 1,13 | 3,63 / 0 / 9,72 / 1,57 | – |
| Kapsul paha jongkok / mendarat | m1 ≤ 6,49 / 4,58 · f1 ≤ 3,92 / 3,74 | 4,56 / 3,58 | 3,63 / 2,55 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 177 ; 3,67 % | 147 ; 2,75 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38 / ≤ 2.051 · f1 ≥ 37 / ≤ 2.007 · ≤ 3,97 | 39 / 1.779 / 3,10 % | 37 / 1.653 / 3,12 % | – |
| Tempel ikatan diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,39/0,78 · −0,12/0,84 | 0,58/1,39 · 0,19/1,43 | – |
| Gerak kedip / tenang / getar / tembus diam·lari / biaya | ≤ 8,6 (`skirt_rig`) / 0,6 / 0,3 / 0,5·3 % / 0,01 ms | 4,29 / 0,53 / 0,033 / 0·0,08 % / 0,0027 | 4,29 / 0,53 / 0,033 / 0·0,05 % / 0,0024 | – |
| Lekuk popor [siaga; bidik] cm | lulus | [0,7; −0,2] | [−1,2; −2,8] | [0,9; −0,1] · [−1,6; −3,1] |
| Kotak gelap kelompok piring (ΔL*/minor ¾ kiri, belakang, laga) | ΔL ≥ 12, minor ≥ 15 %, kepersegian ≤ 0,88 | 46,5/39 · 33,4/20 · 27,5/19 | 47,2/35 · 33,2/20 · 37,9/49 | – |
| Amplop E2 / E1 / E3 / E6 / E10 | ≤ 2,02 / ≥ −0,34 / ≥ −0,38 / ≤ 0,22 / lulus | 1,902 / −0,113 / −0,265 / 0,160 / ✓ | 1,867 / −0,120 / −0,274 / 0,180 / ✓ | m2 sama m1 (E3 −0,264) · f2 sama f1 |
| E7 ikatan \|x\|, z · piring y · E5 | ≥ 0,12, ≤ −0,08 · ≥ 1,06 · ≤ 1 cm | 0,128, −0,095 · 1,064 · 1,0 | 0,126, −0,111 · 1,064 · **2,2** (pita) | sama |
| LOD0 / LOD1 | ≤ 17 rb / 6,5 rb | 16.238 / 6.011 | 16.794 / 6.235 | 16.263/6.009 · 16.448/6.100 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 582,1 / 305,4 / 0,908 | 594,8 / 351,2 / 0,966 | 582,8/302,5/0,905 · 581,7/351,0/0,953 |
| Folder 4 varian | ≤ 4,4 MB | 3,68 MB (kumulatif `costumes/` 50,25 MB ≤ 55) | | |
| Muat kartu / pakai | ≤ 1,5 s | 134 ms / 15 ms (tugas panjang maks 80 ms) | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Fungsi | beli → … → bundel = jumlah | ✓ (set_piring 3.600 = 1.800 + 1.800) | | |
| Uji beda 15 | GAGAL 0 | 0 (terdekat maung↔piring laga 0,076 / ΔE 16,1 / D 1,15; tenun↔piring samping D 2,06) | | |
| Regresi pustaka | identik byte | batik, garuda, maung m1 SAMA (HEAD 243a627) | | |
| Baca buta final (aturan integrator) | kata gagal terhitung 0 | **1: helm** (kepala belakang f1, 2 potongan) | | |

### Penyimpangan char_piring (terhadap induk §5.5 dan arahan G2 §3.3)
- Atasan `casualsuit02` (aturan 1.10). `viking_tunic` (induk) tidak dicoba.
- Warna:
  - Baju lembayung `#7a3d97`, kasar 0,8. Induk satin `#5a2a6e`; tangga (i) gerbang dini `#74388e`; dibuat matte karena baca buta m1b
    menyebut "ungu mengilap".
  - Galembong lembayung tua `#43205c` (induk `viking_pants` hitam), supaya uji beda laga terhadap Maung lulus (m1d D 0,99 → final 1,15).
  - Songket marun `#8a1f2e` + emas `#d6a446` ±47 %.
- Tengkuluk (f):
  - Satu gulungan songket melintang dengan bentang 0,30 m (induk: dua ujung kain tumpul, bentang 0,34 m). Gulungan tak simetris: geser 3 cm
    ke kiri, ujung kiri turun 6 cm, ujung kanan turun 2 cm.
  - Gulungan duduk di atas kubah marun polos.
  - Tambahan di luar induk: ekor kain yang menyempit, berujung membulat, dan berkelim emas, menutup belakang kepala.
- Tambahan di luar induk:
  - manset emas (`manset_tangan`);
  - `jarik_dalam` pendek (lutut 0,80, 2 cm di atas selubung), untuk bolong dan kapsul paha;
  - kelim galembong dua cincin emas;
  - sesamping dengan kelim belakang naik 6 cm dan kembang, untuk kapsul darat.
- E5 kotak pipi kanan f 2,2 cm (> 1 cm, pita tengkuluk di pelipis y 1,749). Diputus lewat uji tembus (serong maks 0,54, > 1 cm 0), seperti
  sejak langkah 2.
- Setiap bangun m1 berisi m1+f1, dihitung satu.
- Pustaka baru (bawaan = perilaku lama; regresi batik/garuda/maung identik byte):
  - `costume_parts.py`: `tengkuluk`, `saluak`, `piring_sabuk`, pembantu `_cincin_kepala`/`_gulungan_kain`; parameter baru `jarik(naik)`,
    `jarik_dalam(off)`, `manset_tangan(baris, tris)`, `selempang_kain(lengan_y)`;
  - `costume_tex.py`: `songket`, `porselen`, `kurung`, `tepi_emas`.
- Baris katalog: deskripsi menyebut "galembong lembayung tua" dan "ikatan pinggang belakang". Palet jauh: baju `#7a3d97`, bawah marun
  `#8a1f2e` (sesamping mendominasi tubuh bawah dari jauh). Induk §6: `#5a2a6e` / `#17131a`.
- Alat tambahan di luar kode permainan (`_tools` tidak diubah):
  - `$G3/alat/beda-satu.mjs`, `pilih-cat.js`, `cat-polos.js`, `tembus-bagian.js` (salinan diagnosa kb-tembus);
  - `$G3/sk/coba-beda-piring.sh`, `kepala-piring.sh`, `pasang-mesh-piring.sh`.

### Kekurangan jujur char_piring
- Kepala belakang f1 masih terbaca "tudung/kerudung" yang mirip "helm" (2 potongan), dan ujung songket kiri "seperti telinga atau sayap".
  Ekor kain + kubah marun polos dari belakang membentuk satu tudung tertutup. Risiko ini sudah tercatat sejak m1b dan baru berkurang
  sebagian.
- Piring di ikatan pinggang terbaca "menempel/menembus/menusuk keluar dari badan" (butir 1 ringkasan). Separuh bawah piring tertutup
  ikatan, jadi dari jauh tampak tertancap, bukan diselipkan.
- Kesan keseluruhan "pelayan/pengantar piring" (dua baca buta), bukan penari. Saluak dibaca "topi kondektur/seragam hotel/topi polisi
  bertingkat".
- Alat tembus baku memberi positif palsu di m2/pdw/rl30 (dan m1b m1/pdw/rl30). Alat tidak diperbaiki karena di luar lingkup dan butuh
  keputusan integrator (preseden G1c (c)).
- Uji beda laga terhadap Maung D 1,15, hanya 0,13 di atas D min. Pratinjau cat atlas memperkirakan 1,31; bayang AO terpanggang menurunkannya.
- Tepi atas sesamping di bawah cawek tampak bergerigi emas kecil dari samping dekat (jahit 1,0 m).
- Kotak gelap laga m1 nada minor 19 % (varian 49 %): masih lulus, tetapi peka terhadap inisialisasi k-means.

### Tidak diuji char_piring
- Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring.
- Kapsul, tempel, regang, gerak, kamera, dan kotak gelap hanya m1 & f1; kapsul paha hanya jongkok & mendarat.
- Baca buta varian m2/f2.
- Tembus dengan alat paritas yang diperbaiki (hanya diagnosa satu sel; sel lain tidak diperiksa ulang dengan sinar).

### Paragraf HANDOFF char_piring (siap tempel)
### Kostum bundel — gelombang 2: char_piring (10–11 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_piring GAGAL (ketat) pada dua butir; jatah habis (m1 4/4, varian 1/1, final 1/1, baca buta 2/2). Tidak di-commit.
  - Patch `.wt/_stage/kb-g2/patch/char_piring.patch` di atas 243a627: 3 skrip Blender, folder `char_piring` 4 varian, CREDITS.md, satu baris
    skins.js. Perubahan masih belum di-commit di worktree `.wt/kostum-bundel`.
  - Butir 1: tembus maks 3,88 cm m2/pdw/rl30 menurut alat baku. Terbukti positif palsu uji paritas: titik senjata 4 cm di depan salempang dan
    5,4 cm di depan baju; sinar +z kosong. Tanpa sel itu maks 0,88.
  - Butir 2: baca buta final "helm" di 2 potongan kepala belakang f1 (perumpamaan sesudah "kerudung/tudung", dan kalimat kesan "helm atau
    topi aneh").
- **Isi**:
  - tutup kepala per varian: saluak tiga tingkat (m); tengkuluk = kubah marun + gulungan songket tak simetris + ekor kain (f);
  - baju kurung lembayung bersulam emas, manset emas;
  - salempang dan sesamping songket marun-emas;
  - galembong lembayung tua berkelim emas, kaki telanjang;
  - dua piring porselen bermedali kobalt bertumpuk serong di ikatan pinggang belakang (14 pegas / 7 rantai).
- **Angka**: semua baris §4 lain lulus.
  - Tembus lobi 0,51; bolong 426/143; kapsul 4,56/2,32/10,88/1,13 · 3,63/0/9,72/1,57; kapsul paha 4,56/3,58 · 3,63/2,55; regang 177/147;
    kamera 39/37 px.
  - Kedip 4,29 (`skirt_rig`), tenang 0,53. E2 1,902/1,867, E6 0,160/0,180, E10 lulus, E5 f 2,2 cm (diputus lewat tembus).
  - LOD0 16.238–16.794; GLB 582–595 KB; tekstur 303–351 KB; 4 varian 3,68 MB.
  - Muat 134/15 ms, konsol 0, blokir 1 warn, fungsi set_piring 3.600.
  - Uji beda 15 kostum 0 GAGAL (terdekat maung↔piring laga D 1,15); regresi batik/garuda/maung identik byte. `costumes/` 50,25 MB.
- **Pustaka (di patch, bawaan = lama)**: `tengkuluk`, `saluak`, `piring_sabuk`; `jarik(naik)`, `jarik_dalam(off)`, `manset_tangan(baris,
  tris)`, `selempang_kain(lengan_y)`; tekstur `songket`, `porselen`, `kurung`, `tepi_emas`.
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/`. Isinya `penilaian-piring.txt` = `penilaian.txt`, lembar
  piring/pose/popor/jahit/gerak/buta/toko/laga/lobi/bundel-piring, beda-*-piring, dan kamera-piring.txt.
- **Keputusan menunggu integrator**:
  - butir 1: artefak alat (preseden G1c (c)) atau perbaikan alat;
  - butir 2: perumpamaan (pola "papan" Layang) atau kesan utama;
  - lalu: diterima dengan penyimpangan (commit worktree apa adanya) atau revisi tengkuluk dengan jatah baru.

### Keputusan integrator char_piring (11 Des 10.45)
- **(a) Tembus 3,88 cm m2/pdw/rl30 = artefak alat**, preseden G1c (c). Titik sampel berada 4 cm di depan salempang (sinar +z kosong);
  uji paritas salah karena permukaan terbuka; pola sama dengan m1b. Baris tembus dinilai tanpa sel itu: maks 0,88, > 1 cm 0. Catatan alat
  untuk HANDOFF: uji paritas `kb-tembus.js` bisa positif palsu di depan kain selembar yang terbuka.
- **(b) "helm" TIDAK diterima dengan penyimpangan.** Di kolom 5 (kepala belakang laga f1) "helm" adalah kalimat kesan, bukan perumpamaan
  untuk benda yang sudah dikenali (beda dengan "papan" Layang). Integrator melihat `gerbang2/buta-piring.jpg` sendiri: dari belakang dekat
  dan laga, tengkuluk f1 = kubah marun polos licin sampai tengkuk + gulungan di atas → memang terbaca tudung/helm. Sudut laga belakang
  paling sering dilihat pemain. **Satu putaran revisi, jatah m1 2 · final 1 (4 varian + rantai penuh) · baca buta 1**:
  - Tengkuluk f dari belakang harus terbaca kain yang dililit/diikat: kubah polos licin dibuang atau ditutup. Pilihan: lilitan berlapis
    serong bersongket/berlipat dengan kelim (pola batas antartingkat saluak), simpul ikatan di belakang kepala dengan dua ujung pendek
    menjuntai (pola ekor kain iket Maung yang lulus), bahan matte dengan lipatan. Rambut/cepol boleh tampak di tengkuk (aturan 1.2:
    kulit kepala tidak tembus). Kata gagal kepala tetap berlaku (tanduk, telinga, kelinci, setan, peci, topi koki, perban, helm).
  - Bila murah: piring "menembus pinggang" (4 potongan + ringkasan) → ikatan kain yang membungkus muka bawah piring di atas cawek/stagen,
    supaya terbaca terselip dalam kain; y ≥ 1,06 tetap.
  - Saluak m tidak diubah.
- **Bila masih gagal setelah putaran ini: integrator menerima dengan penyimpangan** (tidak ada putaran lagi): commit worktree apa adanya,
  kekurangan dicatat di HANDOFF.
- **(c) Penyimpangan diterima**: galembong lembayung tua #43205c (D Maung laga 0,99 → 1,15), tengkuluk bentang 0,30 + ekor kain,
  `viking_tunic` tidak dicoba (opsional menurut aturan 1.10).

## char_piring — revisi (keputusan integrator 11 Des 10.45: jatah m1 2 · final 1 · baca buta 1; tidak ada putaran lagi)

Sasaran: tengkuluk f dari belakang (dekat + laga) terbaca kain yang dililit/diikat, bukan tudung/helm; kubah marun polos licin dibuang atau
ditutup. Bila murah: ikatan kain membungkus muka bawah piring (piring terbaca terselip, bukan menembus pinggang). Saluak m tidak diubah.
Butir tembus m2/pdw/rl30 = artefak alat (dinilai tanpa sel itu). Mulai 10.45 dari worktree apa adanya (HEAD 243a627, patch putaran
pertama `$G3/patch/char_piring.patch` disimpan; sebelum bangun pertama disalin ke `char_piring-r0.patch`).

### Jejak revisi

- **R0 (10.47–10.55) Kejadian di luar kendali eksekutor: isi `.wt/_shots` hilang ±10.48.** Seluruh `.wt/_shots` (semua tanggal, termasuk
  `2026-12-04/kostum-bundel/{log,uji,gerbang2,sheet,dasar}`) kosong saat bangun mesh pertama berjalan (log bangun terhapus di tengah
  jalan; folder `_shots` bertanggal 10.48). Tidak ada perintah hapus dari eksekutor ini; alat/skrip yang dipakai tidak memuat `rm` ke
  `_shots`. Tidak ditemukan salinan di Documents/Downloads/Desktop/tmp. Akibat: bukti putaran pertama (`gerbang2/penilaian-piring.txt`,
  `buta-piring.jpg`, lembar, log) ikut hilang; angka putaran pertama tetap tercatat di bagian char_piring laporan ini. `dasar/ambang.txt`
  + `.json` (dipakai uji beda) dibangun ulang dari px 10 kostum lama (`$G3/piring/ambang-ulang`, hasil 1,11/1,41/1,11/1,03 · p25
  1,56/2,15/1,50/1,32) lalu diisi nilai beku `nilai-beda.py` (1,11/1,41/1,11/1,02 · 1,57/2,14/1,51/1,32), jadi aturan tidak bergeser.
  Folder keluaran dibuat ulang. Cadangan putaran pertama yang utuh: `$G3/piring/aset-r0/` (aset), `$G3/patch/char_piring-r0.patch`,
  `$G3/piring/costume_parts.r0.py`, `costumes.r0.py`.
- **R1 (10.47–10.58) Kode.** `tengkuluk()` mendapat parameter baru (bawaan None = perilaku lama, saluak/kostum lain tidak berubah):
  `lilit` = lilitan kain serong (u0, u1, kemiringan, tonjol) yang menutup kubah belakang dari tepi atas pita sampai yc + `lilit_atas`,
  sepanjang θ 1,62 → 2π − 1,62 lewat belakang, kelim bawah membulat (profil tonjol 0,35/1,2/0,9/0,3), lilitan berikut 3 mm lebih luar
  (menumpuk), kedua ujung terselip; `simpul` = simpul ikatan dua gelung (pola `iket`) + `tengkuluk_juntai` dua ujung pendek menjuntai
  (1 rantai × 1 ruas, induk kepala, pegas pola iket Maung). Panggilan f di `_piring`: tanpa ekor; tepi belakang kubah naik −0,072 → −0,040
  (rambut tengkuk tampak); dua lilitan songket (kelim emas di tepi bawah, biji 17/19) kemiringan 0,25, tonjol 5,5 mm, sampai yc + 0,095;
  simpul marun berlipat di θ 2,6 (belakang-kiri) 3,4 × 2,5 × 1,5 cm; ujung 3,6 cm × 10 / 8,5 cm marun berujung emas.
- **R2 (10.48–11.01) Bangun STAGE=mesh f1 (tanpa jatah) rev-mesh1..3 + pratinjau cat polos** (`sk/kepala-dekat-piring.sh` baru: foto
  dekat kepala az 180/145/−145/90/0 + dua sudut atas-belakang; `kepala-piring.sh` potongan lobi/laga).
  - rev-mesh1: galat `_angkat_kulit` (tonjol per kolom berupa larik) → tonjol diberikan sesudah titik kulit, arah radial. LOD0 f1 17 434
    (> 17 000) dan dari atas-belakang masih tampak petak kubah marun polos di antara lilitan atas dan gulungan.
  - rev-mesh2: lilitan 25 kolom × 4 baris (144 segitiga per lilitan), kubah 440, `lilit_atas` 0,072 → 0,095 (petak ubun-ubun tertutup),
    kemiringan 0,16 → 0,25. LOD0 16 961.
  - rev-mesh3: simpul songket tidak terpisah dari lilitan songket → simpul marun berlipat (kontras); simpul 100 segitiga, kubah 420.
    LOD0 f1 16 921 / LOD1 6 295; pegas 15 / 8 rantai (≤ 19). Amplop mesh: E2 puncak 1,867, E6 0,180 (bagian baru ikut dihitung,
    `ukur-piring.mjs` diperbarui), E3 −0,274, E10 dan E7 LULUS, piring y ≥ 1,064 (tidak berubah).
  - Penglihatan sendiri (cat polos): dari belakang lobi kini terbaca simpul marun + dua ujung menjuntai di belakang-kiri, rambut di
    tengkuk; dari atas-belakang tidak ada lagi bidang marun polos. Sisa risiko: lilitan + gulungan sama-sama songket → dari laga bisa
    terbaca "topi/baret songket" (bukan kata gagal); garis kelim emas pemisah lilitan baru tampak di bangun bertekstur.
  - Piring "menembus pinggang" (opsi bila murah) TIDAK dikerjakan: pita ikatan yang lebih tinggi harus menggembung menjauhi badan,
    sedangkan tempel ikatan f1 putaran pertama sudah p95 1,39 (ambang 1,5) → risiko GAGAL baris tempel.
- **R3 (11.01–11.02) Uji cepat geometri f1 rev-mesh3 (tanpa jatah; tekstur lama, hanya angka geometri/pegas):** bolong 148 (≤ 1 576);
  tembus f1 176 sel lobi 0 · maks 0 · > 1 cm 0, serong 0; kapsul 3,63/0/9,72/1,57 dan kapsul paha 3,63/2,55 (sama dengan putaran
  pertama); kamera 37 · 1 656 · 3,15 % (≥ 37 / ≤ 2 007 / ≤ 3,97); gerak 8 rantai getar 0,053 · tenang 0,53 · kedip 4,29 · tembus
  diam 0 / lari 0,05–0,53 % · biaya 0,0028 ms; konsol 0.
- **R4 (11.02–11.13) Bangun m1 revisi 1/2 (`rev-m1a`, m1,f1 + lembar), rc 0, 632 dtk.** m1 tidak berubah (16 238 / 6 011, GLB 582,1 KB,
  tekstur 305,4 KB, sama dengan putaran pertama). f1 LOD0 16 921 / LOD1 6 295, GLB 602,4 KB, tekstur 362,8 KB, pegas 15 / 8 rantai.
  Lembar Blender f1 dilihat sendiri: dari belakang tampak gulungan songket di atas, dua lilitan songket dengan garis kelim emas serong,
  pita marun bergaris emas, simpul marun berlipat + dua ujung marun berujung emas di belakang-kiri, rambut di tengkuk. Terbaca kain
  dililit dan diikat; bentuk keseluruhan masih membulat seperti baret (gulungan kiri panjang, penyimpangan bentang 0,30 diterima).
- **R5 (11.13–11.16) Rantai varian `rev-m1a` (m1 + f1) — semua baris §4 lulus.** hijau m1 0/0/0, f1 dekat 0 · badan 5 (gugus 1) · lobi 8
  (gugus 4); tembus 352 sel lobi 0,54 · maks 0,89 (m1/sniper/lari7) · > 1 cm 0 · sel > v3+0,5 0 · padGap lobi −0,63 (m1/dmr, v3 −0,75;
  dalam −1,2…3,1) · serong 0,56; bolong 426/144; kapsul m1 4,56/2,32/10,88/1,13, f1 3,63/0/9,72/1,57; kapsul paha 4,56/3,58 · 3,63/2,55;
  regang 177 & 3,67 % / 147 & 2,73 %; kamera m1 39 · 1 780 · 3,10 %, f1 37 · 1 654 · 3,13 %; tempel ikatan m1 0,39/0,78 (min −0,12,
  p95 0,84), f1 0,58/1,39 (0,19, 1,43); gerak f1 8 rantai getar 0,053 · tenang 0,53 · kedip 4,29 · tembus diam 0 / lari 0,53 % ·
  biaya 0,003 ms; kotak gelap piring LULUS; konsol 0; amplop sama dengan R2 (f1 E6 0,180, E5 2,2 cm pita depan tidak berubah).
  Uji beda dini: GAGAL 0; terdekat Maung laga 0,076/18,8/D 1,28 (putaran pertama 1,15), Tenun samping D 2,09 (< P25, peringatan).
  Lembar buta pratinjau (`lihat/buta-piring-rev-m1a.jpg`) dilihat sendiri: kepala belakang lobi f1 = kain songket dililit berpita marun
  bergaris emas, simpul merah dengan dua ujung menjuntai berujung emas, rambut di tengkuk; kepala laga f1 = penutup kepala songket
  membulat dengan gulungan dan simpul merah di kiri (terbaca serban/topi songket berpita, bukan kubah polos). m1 sama dengan putaran
  pertama. Tidak ada perubahan lagi; jatah m1 kedua tidak dipakai.
- **R6 (11.16–11.44) Bangun final (jatah final 1/1) + rantai penuh seperti langkah 14.** Bangun 4 varian + lembar rc 0, 1 068 dtk
  (11.16–11.34): m1 16 238 / 6 011 · 582,1 KB · 305,4 KB; f1 16 921 / 6 295 · 602,4 KB · 362,8 KB; m2 16 263 / 6 009 · 582,8 KB ·
  302,5 KB; f2 16 575 / 6 160 · 589,3 KB · 361,6 KB; pegas 14/7 (m), 15/8 (f). m1 dan m2 identik byte dengan putaran pertama. Keluaran
  putaran pertama di `$G3/piring` dipindah ke `$G3/piring/r0/` sebelum rantai. Rantai `sk/rantai-final-piring.sh` 11.34–11.44 rc 0:
  semua baris §4 LULUS (tabel di bawah). Sel tembus m2/pdw/rl30 3,88 cm putaran pertama tidak muncul lagi pada aset m2 yang identik byte
  → menguatkan keputusan (a) (artefak uji paritas yang tidak stabil). Regresi pustaka batik/garuda/maung m1: 12 berkas SAMA dengan HEAD
  243a627. Lembar gerbang2 dilihat sendiri (piring, popor, gerak lari belakang): utuh, tidak ada sobek/tembus baru; ujung simpul f tampak
  menjuntai di belakang kepala pada lembar popor.
- **R7 (11.44–11.47) Baca buta final (jatah 1/1)**, satu sub-agen sonnet tanpa nama, `gerbang2/buta-piring.jpg` + prompt-buta apa
  adanya; teks lengkap di `gerbang2/penilaian-piring.txt` (= `penilaian.txt`, salinan di `$G3/piring/bukti-rev/`).
  - Tengkuluk f (sasaran): kolom 7 "ikat kepala atau udeng dengan lipatan kain … seperti turban", kolom 9 "ikat kepala emas-merah dengan
    simpul besar merah dan dua ekor kain menjuntai di tengkuk", kolom 11 "topi kain kusut atau sorban pendek". "helm" untuk tengkuluk 0
    (putaran pertama 2); tanduk/telinga/kelinci/setan/peci/topi koki/perban 0.
  - Dicatat, tidak dihitung: "taplak" 1× (kolom 2, selempang m1 yang dikenali "selempang kain emas bermotif belah ketupat"; selempang yang
    sama di kolom 8 "kain batik atau songket") dan "potongan rambut helm" 1× (kolom 3, gaya potongan rambut m1; saluak di potongan itu
    dibaca "topi seragam"). Keduanya satu potongan, tidak di ringkasan, perumpamaan untuk benda yang sudah dikenali. m1 identik byte
    dengan putaran pertama (yang tidak memunculkan dua kata ini) → keragaman pembaca, bukan akibat revisi.
  - Negatif bukan kata gagal: piring "menyembul/tertancap/menempel" (4 potongan + ringkasan, sama dengan putaran pertama), simpul f
    "pita kado/dasi kupu-kupu", tengkuluk f "gemuk/berantakan/menggumpal", saluak "topi pet seragam/kue lapis", ungu "plastik", wajah.
- **R8 (11.47–11.50) Vonis LULUS → commit `88e2d3c`** di `wip/kostum-bundel` (23 berkas: tiga skrip tools/blender, folder `char_piring/`,
  `CREDITS.md`, satu entri `skins.js`), pesan format §9.8 + baris Co-Authored-By. Worktree bersih sesudahnya. Tanpa merge/push.

### Status revisi: **LULUS** — commit `88e2d3c` (wip/kostum-bundel, induk 243a627). 10.45–11.50; serve/cdpd/Chrome 8875/9375/9475 dimatikan, tidak ada Blender jalan.

| Baris §4 | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| LOD0 / LOD1 | ≤ 17 000 / 6 500 | 16 238 / 6 011 | 16 921 / 6 295 | 16 263 / 6 009 · 16 575 / 6 160 |
| GLB · tekstur (KB) | ≤ 700 · ≤ 550 | 582,1 · 305,4 | 602,4 · 362,8 | 582,8 · 302,5 · 589,3 · 361,6 |
| hijau dekat · badan · lobi | 0 · ≤ 12 tanpa gugus ≥ 6 · tanpa gugus ≥ 6 | 0 · 0 · 0 | 0 · 6 (1) · 9 (4) | 0 · 4 (1) · 0 / 0 · 7 (2) · 5 (4) |
| tembus lobi · maks · > 1 cm · sel > v3 · p/r/smg | ≤ 1,0 · 1,9 · 14 · 24 · 0,9/0,8/1,9 | 0,51 · 0,88 · 0 · 0 · 0 | 0 · — · 0 · 0 · 0 | 0,49 / 0 |
| padGap lobi · serong | −1,2…3,1 | −0,59 (dmr) · 0,54 | dalam | −0,53 (dmr) |
| bolong | ≤ 1 439 / 1 576 | 427 | 144 | — |
| kapsul darat/udara/kendaraan/tiarap | 7,0/3,0/11,5/2,0 | 4,56/2,32/10,88/1,13 | 3,63/0/9,72/1,57 | — |
| kapsul paha jongkok/mendarat | m1 6,49/4,58 · f1 3,92/3,74 | 4,56/3,58 | 3,63/2,55 | — |
| regang | m1 218 & 4,17 · f1 237 & 3,71 | 177 & 3,67 % | 147 & 2,73 % | — |
| kamera jarak · kotak · tutupan | ≥ 38/37 · ≤ 2 051/2 007 · ≤ 3,97 | 39 · 1 778 · 3,10 | 37 · 1 655 · 3,13 | — |
| tempel ikatan diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,39/0,78 · −0,12/0,84 | 0,58/1,39 · 0,19/1,43 | — |
| gerak getar · tenang · kedip · tembus diam/lari · biaya | ≤ 0,3 · 0,6 · 8,6 · 0,5/3 % · 0,01 ms | 0,033 · 0,53 · 4,29 · 0/0,92 · 0,0024 | 0,053 · 0,53 · 4,29 · 0/0,53 · 0,0024 | — |
| kotak gelap piring ¾ · belakang · laga (ΔL/minor/p) | ≥ 12 · ≥ 15 % · ≤ 0,88 | 46,4/38,7/0,64 · 33,1/19,7/0,74 · 37,7/48,9/0,49 | 49,7/34,7/0,60 · 33,7/19,4/0,72 · 38,3/48,5/0,49 | — |
| amplop E2 · E3 · E6 · E7 · piring y · E5 | 2,02 · −0,38 · 0,22 · ≥ 0,12/≤ −0,08 · ≥ 1,06 · ≤ 1 cm | 1,902 · −0,265 · 0,160 · 0,128/−0,095 · 1,064 · 1,0 | 1,867 · −0,274 · 0,180 · 0,126/−0,111 · 1,064 · **2,2** (pita, sama) | sama |
| ukuran folder · kumulatif · unduhan | ≤ 4,4 · ≤ 55 · ≤ 1,3 MB | 3,72 MB · 50,29 MB · 0,906–0,986 MB | | |
| muat · konsol · blokir · fungsi | ≤ 1,5 s · 0 · tepat 1 warn | 122/14 ms · 0 · 1 warn, profil pulih · set_piring 3 600 = 1 800 + 1 800 | | |
| uji beda 15 kostum | GAGAL 0 | 0 GAGAL; terdekat Maung laga 0,076/19,4/D 1,30; peringatan D < P25 Tenun samping 2,05, Maung samping 1,98 | | |
| regresi pustaka | identik byte | batik/garuda/maung m1 12 berkas SAMA | | |

**Penyimpangan** (semua sudah diterima integrator 11 Des 10.45 (c)): galembong lembayung tua #43205c; bentang gulungan tengkuluk 0,30
(ekor kain sudah dibuang di revisi ini); `viking_tunic` tidak dicoba. Butir (a): tembus 3,88 putaran pertama artefak alat (tidak muncul
lagi). Tidak ada penyimpangan baru.

**Kekurangan jujur**
- Piring masih terbaca "menyembul/tertancap" (4 potongan + ringkasan). Opsi "bila murah" tidak dikerjakan: pita ikatan yang lebih tinggi
  harus menggembung menjauhi badan, sedangkan tempel ikatan f1 sudah p95 1,39/1,43 (ambang 1,5/2,0).
- Tengkuluk f terbaca kain diikat, tetapi "gemuk/menggumpal/berantakan" dan simpul "pita kado"; dari laga bentuknya masih membulat
  (gulungan bentang 0,30). Saluak m tetap "topi pet seragam/kue lapis" (tidak diubah sesuai arahan).
- LOD0 f1 16 921: sisa 79 segitiga dari plafon 17 000 (lilitan 25 × 4, kubah 420, simpul 100 untuk muat).
- E5 f 2,2 cm (pita tengkuluk di pelipis kanan) sama dengan putaran pertama; diputus lewat uji tembus/popor seperti sebelumnya.
- "taplak" dan "potongan rambut helm" (m1, satu potongan masing-masing) dicatat tidak dihitung; bila integrator menilai lain, keduanya
  ada di m1 yang tidak disentuh revisi ini.

**Tidak diuji**: perangkat sungguhan/ponsel; lembar gerak untuk f1 (lembar gerak gerbang2 memakai m1; angka gerak f1 dari uji gerak);
uji beda di luar 15 kostum; baca buta kedua (jatah 1).

**Alat/proses**: isi `.wt/_shots` hilang ±10.48 di luar kendali eksekutor (lihat R0) — bukti putaran pertama di `_shots` hilang;
`dasar/ambang.{txt,json}` dibangun ulang dengan nilai beku. Skrip baru/diubah di `$G3/sk` (di luar git): `kepala-dekat-piring.sh` (baru),
`uji-piring.sh` (grup bagian kepala + bagian tengkuluk baru; asli `.r0`), `ukur-piring.mjs` (E6 + bagian baru). `_tools` tidak diubah.

**Paragraf HANDOFF (usulan)**: char_piring (Penari Piring, epik, set_piring) masuk `wip/kostum-bundel` lewat `88e2d3c` sesudah satu
putaran revisi tengkuluk f: tanpa ekor, kubah belakang ditutup dua lilitan songket serong berkelim emas + simpul marun dengan dua ujung
menjuntai (pegas, 8 rantai), rambut tampak di tengkuk. Baca buta final: tengkuluk "ikat kepala/udeng … turban / sorban pendek … simpul
besar dan dua ekor kain menjuntai", "helm" 0. Penyimpangan diterima: galembong #43205c, bentang gulungan 0,30, viking_tunic tidak dicoba;
tembus 3,88 cm m2/pdw/rl30 putaran pertama artefak alat (catatan alat: uji paritas `kb-tembus.js` bisa positif palsu di depan kain
selembar yang terbuka; sel itu tidak muncul lagi pada aset m2 yang identik byte). Kekurangan: piring masih terbaca menyembul dari
pinggang; LOD0 f1 16 921 (sisa 79). Isi `.wt/_shots` sempat hilang 11 Des ±10.48 (bukti putaran pertama Piring ikut hilang; bukti
revisi ada di `gerbang2/` dan salinannya di `.wt/_stage/kb-g2/piring/bukti-rev/`).

### Keputusan integrator char_piring revisi (11 Des 12.00): DITERIMA
- Integrator melihat `gerbang2/buta-piring.jpg` revisi sendiri: tengkuluk f1 dari belakang dekat = lilitan songket serong + simpul marun
  dengan dua ujung pendek menjuntai, rambut tampak di tengkuk; dari laga belakang = kain songket terlilit bersimpul. Tidak lagi terbaca
  kubah/helm ("helm" 2 → 0).
- "taplak" (selempang m1) dan "potongan rambut helm" (rambut m1): perumpamaan untuk benda yang dikenali, masing-masing satu potongan,
  tidak di ringkasan → tidak dihitung (aturan hitung G2c + keputusan Layang revisi). m1/m2 identik byte dengan putaran pertama.
- Commit `88e2d3c` digabung integrator ke main.
- Kejadian `.wt/_shots` terhapus ±10.47: penyebabnya pembersihan disk oleh sesi Claude lain atas permintaan Steven (folder
  `chrome-prof-*` lama + isi `_shots` yang direktori puncaknya bertanggal sebelum hari ini, termasuk `2026-12-04/kostum-bundel`).
  Bukan galat eksekutor. Bukti gerbang G1–G2 sebelum 11 Des hilang; kode, commit, laporan, dan patch utuh.

## char_gebyok

Zirah Gebyok (epik, kriya, `set_jepara`), kostum terakhir G2. Mulai 11 Des ±11.55 atas arahan integrator (setelah Piring digabung
ke main 950ba0e + HANDOFF 5361f1c). Jatah: m1 4 · varian 1 · final 1 · baca buta 2 (satu di tengah iterasi pada bangun m1 ke-2/ke-3,
satu di final). Pembanding uji beda 15 (12 terkirim + Ranger + Layang + Piring); kembar rawan §2: Batik (sogan-krem) dan Garuda
(zirah putih-emas). "helm" bukan kata gagal untuk Gebyok; visor tetap tidak boleh terbaca wajah/topeng hoki/tengkorak/kacamata
hitam/kurungan.

### Langkah 1: tekstur `ukir` (11.55–12.00)
- Tekstur baru `ukir` di `costume_tex.py` (desain sendiri, selaras badan gun_jepara: dasar jati tua #553017, relief #8e4f26 → puncak
  madu #d2a25c, tulang daun #6e4120, celah #1c0f07; kekasaran 0,72 celah/dasar · 0,55 relief · 0,35 puncak = kilap lilin hanya di
  puncak). Sulur meliuk per baris 7,8 cm, periode 11 cm, daun 5 cm × 0,8..1,2 berbiji (+ daun kecil × 0,72 di sisi seberang),
  sudut 45..68° berbiji, lebar baris & jarak daun bergeser tabel `_geser_kisi` (aturan 1.1: tidak ada tiga unsur serupa
  berturut-turut). Tinggi relief → normal sendiri (tanpa normal sumber). Opsi `lis(ctx)` = lajur bingkai gelap tanpa relief.
- Pratinjau luring bidang 30 × 20 cm (`.wt/_stage/kb-g2/gebyok/coba/u3-dua.png`, kiri dekat, kanan 1/4 resolusi ≈ jarak lobi):
  sulur dan daun tetap terbaca sebagai ukiran timbul dengan celah gelap; bukan bintik/loreng.

### Langkah 2: kode pustaka + kostum (12.00–12.20)
- `costume_parts.py` (fungsi baru saja, tidak ada fungsi lama yang diubah → regresi cukup batik/garuda/maung m1):
  - pembantu `_kuad`, `_kisi_tebal` (kisi bertopeng bertebal; dinding satu jalur per deret sisi batas), `_muka_kepala`, `_paku`
    (paku kuningan dua nada: cincin gelap + kubah), `_sumbu_lengan`;
  - `visor_kerawang` (turunan goggle): pita kayu pelipis-ke-pelipis mengikuti muka + 9–13 mm, dua bukaan mata sungguhan
    (|x| 12,5–52,5 mm, tinggi ±9,5 mm), sayap pelipis dengan dua celah tegak per sisi (lebar sel tidak seragam, aturan 1.1), tanpa
    hidung/mulut/alis, tebal 6 mm berdinding;
  - `jamang_ukir`: pita ukir di tepi depan ikat kepala, satu puncak runcing di tengah (bukan gunungan berwajah);
  - `pelat_dada`: pola `rompi_hull(ikut='luar')` busur depan |θ| ≤ 0,95, potongan popor x < −0,07 turun ke y 1,36, lis gelap +
    dinding, 6 paku dua nada, bobot permukaan tanpa lengan;
  - `panel_gebyok`: pelat punggung mengikuti lengkung (celah 4 mm, tebal 12 mm, setengah lebar 0,132, menyempit ke bawah seperti
    perisai), lis + 4 paku, mahkota kerawang gunungan polos runcing (tinggi 0,20, condong ke belakang 7,2 cm, kolom/baris tidak
    seragam, bukaan bertingkat), mahkota kaku ke dada;
  - `pelat_lengan` (pola pelat_tungkai + `_arm_tree`, busur berpusat di sisi luar, mekar lonceng, tudung bahu): pauldron kiri dua
    lapis, pauldron kanan kecil di belakang garis bahu, pelat lengan bawah;
  - `rumbai`: dua rumbai di samping-belakang sabuk (E7), satu rantai pegas per rumbai.
- `costume_tex.py`: tekstur `ukir` (langkah 1). `costumes.py`: `_gebyok` + entri `char_gebyok` (kemeja casualsuit02 atasan,
  celana casualsuit01, bot shoes03; `bandana` nila sebagai ikat kepala penuh dengan simpul + ekor 1 pegas; `stagen` + 2 rumbai;
  `pelat_tungkai` betis ×2 + lis; glove `#4a2f18`, `glove_fore`, `seams`). Pegas 3. `skins.js`: baris katalog sementara.
- Bangun STAGE=mesh (tanpa jatah) mesh1–mesh5 ke `.wt/_stage/kb-g2/gebyok/out`: mesh1 galat NaN (mekar pauldron, pangkat
  pecahan negatif) → diperbaiki; mesh2 LOD0 16.760, GLB 690 KB (mepet 700) → dinding satu jalur, paku 6 sisi, tanpa muka dalam
  jamang/panel/pelat lengan bawah → mesh3 LOD0 15.788 / LOD1 5.935, GLB 638 KB. Pratinjau workbench berwarna
  (`gebyok/lihat-gebyok.py`, `gebyok/lihat/`): mahkota kotak catur terbaca papan catur → bukaan bertingkat tidak seragam;
  panel persegi → perisai menyempit ke bawah; sayap visor kotak catur → dua celah tegak; mahkota kubah → gunungan runcing.

### Langkah 3: gerbang dini A (12.20–12.32)
- Berkas: `.wt/_stage/kb-g2/beda-dini-gebyok.txt` (model `gebyok/sim-gebyok.mjs`).
- Rancangan induk (kemeja + celana linen utuh, jati gelap): ΔE 6,4 terhadap **Merah Putih** (jas putih 79 %), juga di bawah
  aturan terhadap Batik. Tangga (i)+(ii)+(iii) sesuai arahan hanya mencapai 7,1: linen yang lebih terang justru mendekati jas
  putih. Kembar sebenarnya Merah Putih, bukan Garuda.
- Topeng nyata diambil dari bangun STAGE=mesh yang dipasang dengan tekstur dummy abu (kb-beda, `gebyok/beda-mesh`): 1−IoU malam
  0,058 · kabut 0,062 · merahputih 0,066 · layang 0,079 · batik 0,094–0,098. Model juga menghitung aturan uji nyata (D ≥ D min).
- Dipilih (arah dan konsep tangga tetap, nila diperluas dari aksen ke celana): linen `#ece6d6` (i), jati madu lebih merah
  `#7a3c1a`/`#c0682e`/`#eab06a` (ii), nila `#3c5f94` untuk celana, ikat kepala, dan stagen (iii). Hasil model: ΔE terkoreksi
  terkecil 16,8 (ranger belakang), sisa D terkecil 0,14 (≈ ΔE 3,0, layang depan); tenun laga 12,9 (1−IoU 0,138, D 1,35).
- Katalog menyesuaikan: "kemeja linen dan celana nila; ikat kepala nila dengan jamang ukir dan visor kayu kerawang".

### Langkah 4: bangun m1 ke-1 `m1a` (mulai 12.32)
- Bangun `kb-bangun.sh char_gebyok m1,f1 m1a sheet` (jatah m1 1/4), keluaran `.wt/_stage/kb-g2/gebyok/bangun-m1a.out`. Uji: rantai
  `sk/rantai-gebyok-m1.sh m1a` (ukur-gebyok → uji-gebyok → nilai-gebyok → dini-gebyok → buta-gebyok). Skrip final/varian sudah
  disalin dari Piring: `rantai-gebyok-var.sh`, `rantai-final-gebyok.sh`, `akhir-gebyok.sh`, `beda-akhir-gebyok.sh`, `r1-regresi-gebyok.sh`.
- Amplop bangun mesh5 (`ukur-gebyok.mjs`): puncak 1,863; E1 X min −0,269; E3 Z min −0,182; E4 kosong; E6 0,172; E7 rumbai |x| 0,138,
  z maks −0,082; E9 celah mahkota ↔ kepala 9,8 cm; E10 LULUS; E8 tonjolan pelat dada 1,0 cm; E5 kotak pipi kanan tonjolan 1,6 cm
  (ikat kepala di pelipis; diselesaikan lewat uji tembus seperti Piring).
- Sudah diubah untuk bangun berikutnya (m1a sudah memuat modul sebelum perubahan): muka depan panel punggung dikembalikan (celah
  `tempel` panel butuh verteks yang menghadap punggung; juga mencegah tembus pandang dari celah); paku pelat dada memakai jari-jari
  sebenarnya pada sudutnya (sebelumnya 4 paku jatuh di luar tepi pelat, |x| 0,19).
- Hasil bangun m1a (403 dtk, rc 0): m1 LOD0 15.640 / LOD1 5.880, GLB 623,1 KB, tekstur 317,5 KB; f1 15.635 / 5.881, 621,8 / 319,9 KB;
  pegas 3 rantai. Lembar sendiri (`$S/sheet/char_gebyok_m1_*`, potongan `gebyok/lihat/m1a-*.jpg`): ukiran sulur-daun terbaca jelas
  di pelat dada, panel punggung, betis; panel punggung berbentuk perisai + mahkota runcing berbukaan; pauldron kiri dua lapis
  terbaca. Masalah: (1) bukaan mata visor tampak gelap dari depan (dinding bukaan memakai warna lis gelap) → risiko "kacamata
  hitam"; bilah bawah visor 7,5 mm (< 8 mm); (2) 4 paku pelat dada di luar tepi pelat (sudah diperbaiki); (3) pelat dada persegi
  bertepi bawah lurus → risiko "celemek/papan".
- Perubahan untuk m1b (dicek dengan bangun mesh6, gratis): dinding visor kayu terang sama dengan bilah, bukaan mata ±10,5 mm
  (bilah bawah 8,5 mm, atas 20,5 mm); tepi bawah pelat dada melengkung naik 3,5 cm ke sisi; paku pelat dada digeser ke dalam.
- Rantai uji m1a jalan di latar (12.41), `gebyok/rantai-m1a.log`.
- Rantai uji m1a (12.41–12.43; `gebyok/nilai-m1a.txt`, `gebyok/uji-m1a.log`, `gebyok/beda-m1a.log`):
  - hijau dekat/badan/lobi m1 dan f1 semua 0; bolong m1 580 / f1 219; regang m1 131 · 2,19 % / f1 138 · 1,94 %; kamera m1 39 ·
    1.686 · 2,85 % / f1 37 · 1.521 · 2,80 %; kotak gelap LULUS; logs kosong; lekuk m1 [0,7; −0,2], f1 [−1,2; −2,7] cm (sama dengan
    Pelayang yang diterima).
  - tembus: lobi 0,51, maks 1,34 (m1/shotgun/lari6), > 1 cm 1, p/r/smg 0, sel > v3+0,5 1 (≤ 24), padGap −0,59 (dalam −1,2…3,1),
    serong maks 0,53 — semua dalam ambang G2.
  - GAGAL: kapsul m1 darat 7,18 (lari6 rumbai_L × paha, ≤ 7,0) dan udara 5,95 (terjun rumbai_R × paha, ≤ 3,0); gerak tembus lari
    m1 10,92 % / f1 9,86 % (≤ 3 %), terjun 47,9 %. Sebab: rumbai 15 cm di samping-belakang pinggul masuk kapsul paha (kapsul mulai
    0,3 panjang paha dari sendi pinggul, jari-jari 0,113) saat paha mengayun ke belakang. f1 kapsul lulus (6,1 / 2,15).
  - tempel panel: tak terukur (m1a tanpa muka depan panel; sudah dikembalikan).
  - Uji beda dini: GAGAL 0; satu pasangan di bawah sasaran dini: batik↔gebyok laga 0,098/16,0 (D 1,27 ≥ 1,02). Terdekat lain:
    malam laga 0,065/18,5, merahputih laga 0,073/18,1, kabut laga 0,067/19,5, layang depan 0,079/20,5.
  - Lembar buta m1a dilihat sendiri (`lihat/buta-gebyok-m1a.jpg`): di dalam gim bukaan mata visor menampakkan mata dan alis
    (tidak gelap); jamang terbaca mahkota kecil; panel punggung dari dekat dan laga terbaca "papan ukir" → risiko kata gagal
    "papan"; mahkota tampak dari kamera laga.
- Perubahan m1b: rumbai dipendekkan 15 → 7,5 cm (y 0,896–0,974; semua verteks lebih dekat ke sendi pinggul daripada awal kapsul
  paha), pegas lebih kaku (stiff 28, batas 22°); ditambah perubahan visor/pelat dada/paku/muka depan panel di atas. Bangun
  `m1b` (jatah m1 2/4) mulai 12.46; baca buta tengah dijadwalkan pada lembar m1b.

### Langkah 5: bangun m1 ke-2 `m1b` + baca buta tengah (12.46–13.05)
- Bangun m1b (470 dtk, rc 0): m1 LOD0 15.932 / LOD1 5.980, GLB 633,4 KB, tekstur 318,6 KB; f1 15.923 / 5.986, 632,3 / 323,2 KB.
- Rantai m1b (`gebyok/nilai-m1b.txt`, `uji-m1b.log`, `beda-m1b.log`): kapsul m1 darat 4,22 · udara 1,44 (terjun mahkota × kepala)
  · kendaraan 7,93; f1 2,59 · 0,92 · 6,77 — LULUS. Gerak tembus m1 0 %, f1 lari rata-rata 1,02 % (puncak 12,3 %) — LULUS. Tembus
  sama dengan m1a (lobi 0,52, maks 1,38, padGap −0,60) LULUS. Kamera 39·1.686·2,84 % / 37·1.517·2,79 %. Beda dini GAGAL 0
  (batik laga tetap satu-satunya di bawah sasaran dini).
- **Tempel panel GAGAL**: m1 diam 0,44/1,18 tetapi semua pose min −2,49 (satu verteks punggung tengah (−0,024; 1,307) di semua pose
  bersenjata, diam +0,23); f1 min −3,6 sejak pose ikat (tiga verteks tulang belakang (0/±0,024; 1,337); sinar pembangun lolos
  menembus baju di garis tengah dan mengenai kulit). Alat titik: `sk/tempel-titik.js` (salinan tempel_cek + verteks terburuk/terjauh).
- Percobaan (sudah di kode, bangun mesh8 gratis, dipasang sementara di aset worktree dengan tekstur m1b): tiap baris panel = selubung
  cembung dari belakang (menjembatani alur tulang belakang). Hasil: min m1 0,23 / f1 0,14 (lulus) tetapi p95 m1 diam 2,36 dan semua
  pose 2,43 (batas 1,5 / 2,0) karena kolom tengah 2–2,9 cm dari alur tulang belakang m1. Jadi penjembatan penuh bukan jalan keluar.
- **Baca buta tengah (1/2)**, sonnet tanpa nama, `lihat/buta-gebyok-m1b.jpg` + `prompt-buta.txt`:
  - kepala depan: "topeng atau visor las … helm pengaman atau topeng kayu murahan"; jamang "mahkota atau tiara kecil … mahkota
    karton"; tidak ada "kacamata hitam", "wajah" (kata itu hanya untuk wajah tokoh sendiri), "tengkorak", "kurungan", "topeng hoki";
  - bahu kiri: pauldron "seperti kantong atau sayap … sudut menekuk kasar ke atas" (tudung pauldron);
  - belakang kepala: bandana, ekor "seperti ekor burung layang-layang"; simpul "gumpalan datar";
  - panel punggung: "**perisai kayu atau papan ukir** yang digantung di punggung"; laga: "orang memakai **papan** di punggung yang
    menyembul keluar"; "seperti bendera, daun, atau **papan** selancar … **papan** atau kulit yang dipaku ke punggung";
  - ringkasan: "prajurit atau pengawal bergaya fantasi-tradisional murahan … **papan** atau perisai ukir bermotif sulur"; tiga
    gangguan: visor + wajah cemberut, panel punggung "seperti papan atau bendera menempel … tepinya tebal gelap", lengan kanan
    "seperti robek atau menggumpal" (pauldron kanan kecil).
  - Kata gagal terhitung: **1, "papan"** (kesan utama potongan punggung dekat dan dua potongan laga + ringkasan). Visor lulus.

### Status berhenti (11 Des 13.08, usage 5 jam 75 %, sebelum rem 80 %)
- Berhenti di sini, setelah baca buta tengah. Alasan: penggantian panel punggung perlu satu putaran bangun mesh, pratinjau, dan uji
  sebelum m1c, dan sisa usage tidak cukup sampai rem 80 %. Reset 14.10.
- Jatah terpakai: m1 2/4 (m1a, m1b), varian 0/1, final 0/1, baca buta 1/2 (1 kata gagal terhitung: "papan"). Belum ada commit.
- Keadaan worktree (belum di-commit): `costume_parts.py` (fungsi baru Gebyok; sesudah m1b ditambah selubung cembung per baris di
  `panel_gebyok`), `costume_tex.py` (`ukir`), `costumes.py` (`GEBYOK`, `_gebyok`, entri), `skins.js` (satu baris), `CREDITS.md`
  (pemakaian aset oleh bangun), aset `char_gebyok/` = hasil bangun m1b (dipulihkan dari `.wt/_stage/kb-g2/gebyok/m1b-aset`).
  Server, cdpd, dan Chrome sudah dimatikan (`kb-env.sh mati`); tidak ada Blender jalan.
- Langkah berikutnya (m1c, jatah 3/4):
  1. `panel_gebyok` → dua pelat belikat + palang atas + mahkota: buang sel |x| < ±0,036 di bawah palang (±3,5 cm di bawah y1),
     dinding + lis di tepi belahan, selubung cembung hanya untuk baris palang; pertimbangkan bagian bawah panel dipotong ke y ±1,24
     dan taper `sempit` dibuang. Sasaran: hilangkan "papan" (bukan satu bidang papan lagi) dan sekaligus tempel (alur/celah tulang
     belakang tidak tertutup: min ≥ −0,3, p95 diam ≤ 1,5, semua ≤ 2,0). Alternatif bila belahan gagal: perisai lonjong + umbo
     kuningan besar di tengah (`_paku` perlu parameter jumlah sisi).
  2. `GEBYOK['lis']` `#3a1e0e` → ±`#5a2c12` (pembaca: tepi "tebal gelap/ungu tua"); pauldron_L1 `tudung=None` ("sudut menekuk kasar");
     pauldron kanan dibuat lebih utuh (busur 120 → ±160°) atau dibuang dengan alasan ("lengan robek").
  3. Cek dulu dengan `STAGE=mesh` + `gebyok/lihat-gebyok.py` + `sk/tempel-titik.js` (pasang sementara, cadangkan aset dulu), lalu bangun
     m1c → `sk/rantai-gebyok-m1.sh m1c` → lihat lembar buta sendiri. m1d cadangan. Lalu varian (`sk/rantai-gebyok-var.sh`), final
     (`sk/rantai-final-gebyok.sh` + `sk/akhir-gebyok.sh`), baca buta final, ukur `pocket` (lekuk sejauh ini sama dengan Pelayang,
     `pocket` None), cek lembar set_jepara terhadap gun_jepara, lalu commit §9.8.

### Langkah 6: dilanjutkan atas arahan integrator (13.20) — rancangan m1c
- Integrator mencabut rem usage 80 % sampai 23.59 dan menyetujui rencana m1c (pelat belikat terbelah + palang, lis ±#5a2c12,
  pauldron kiri tanpa sudut menekuk; pauldron kanan dirapikan atau dibuang; alternatif perisai lonjong + umbo bila belahan gagal).
- Belahan dicoba (bangun mesh9, gratis): dua pelat belikat + palang atas membentuk siluet "∩" bermahkota dari belakang (terbaca
  huruf n / gapura / pintu) → ditolak sebelum bangun penuh.
- Dipakai (bangun mesh10–11, gratis): satu pelat berbentuk perisai (y 1,10–1,455, menyempit ke bawah) dengan **umbo kuningan
  lonjong** 7,2 × 9,2 cm di tengah (y 1,30, dua nada seperti paku; `_paku` diberi parameter `sisi`, `skala`); muka belakang =
  selubung cembung per baris (menjembatani alur tulang belakang); **muka depan tidak ada di |x| < 0,04** (kanal + dinding + tutup
  ujung; alur/celah baju garis tengah tidak ditutup sehingga tidak ada verteks muka depan di sana); baris tepi atas/bawah selebar lis
  (1,4 cm, sebelumnya satu baris ±3 cm); dinding tepi lewat fungsi baru `_dinding_sel`; mahkota condong 0,072 → 0,05.
- Uji tempel (mesh11 dipasang sementara dengan tekstur m1b, `sk/tempel-titik.js`): m1 diam 0,53/0,91, semua pose min 0,25 / p95
  1,34; f1 diam 0,56/0,78, min 0,08 / p95 1,26 — LULUS (≤ 0,8/1,5 · ≥ −0,3/≤ 2,0). Aset m1b dipulihkan sesudahnya.
- Lain-lain: `GEBYOK['lis']` → `#5a2c12`; pauldron_L1 tanpa `tudung`; pauldron kanan dibuang (dibaca "lengan robek"; pilihan
  termurah yang diizinkan integrator; bahu kanan tetap bersih untuk popor). E9 celah mahkota 10,5 cm, E10 LULUS. LOD0 mesh11 16.138.
- Bangun `m1c` (jatah m1 3/4) mulai 13.43.
- Hasil m1c (1.086 dtk; mesin sibuk, beban ±4–5): m1 LOD0 16.138 / LOD1 6.042, GLB 642,4 KB, tekstur 314,3 KB; f1 16.137 / 6.045,
  641,6 / 321,2 KB. Rantai pertama gagal karena cdpd mati 13.48 ("ws closed", Chrome tertutup saat bangun); server dinyalakan ulang,
  rantai diulang (`gebyok/nilai-m1c.txt`, `uji-m1c.log`, `beda-m1c.log`):
  - hijau 0; bolong 578 / 222; kapsul m1 4,22 · 1,6 · 7,93, f1 3,57 · 1,78 · 6,77; regang 142 · 2,23 % / 138 · 1,97 %; kamera
    39·1.655·2,85 % / 37·1.474·2,79 %; gerak tembus m1 0 %, f1 lari rata-rata ±1 %; **tempel panel LULUS** (m1 diam 0,42/0,54, min
    0,26, p95 1,34; f1 0,42/0,67, 0,22, 1,26); tembus lobi 0,55, maks 1,5, > 1 cm 1, padGap −0,64; lekuk [0,6; −0,2] / [−1,2; −2,8].
  - Beda dini: GAGAL 0 dan **0 pasangan di bawah sasaran dini** (batik laga naik di atas 16,5).
  - **Kotak gelap GAGAL m1**: panel @ lobi-34kiri ΔL 10,8 (< 12; irisan ±300 px tepi panel yang tampak serong di samping badan;
    f1 13,2 lulus; m1b ternyata juga 9,4 di tampak ini).
  - Lembar buta m1c dilihat sendiri: umbo kuningan lonjong mengilap di tengah panel, panel perisai bersulur; visor menampakkan mata;
    pauldron kiri rapi tanpa sudut; tidak ada lagi pauldron kanan.
- Perubahan m1d (jatah m1 4/4, mulai 14.07): dinding tebal panel (tepi samping, 1,2 cm) dan tutup kanal jadi mesh baru
  `panel_gebyok_tepi` berbahan emas tua `#c49a45` (kontras di tampak serong; dari belakang hampir tak terlihat); deskripsi katalog
  "panel gebyok berumbo kuningan dan bermahkota kerawang"; kelompok uji dan ukur ditambah `panel_gebyok_tepi`.
- Hasil m1d (682 dtk): m1 LOD0 16.138 / LOD1 6.041, GLB 642,0 KB, tekstur 313,9 KB; f1 16.137 / 6.045, 641,1 / 320,0 KB. Uji yang
  terdampak saja (bagian + logs): **kotak gelap LULUS** m1 dan f1 (panel @ lobi-34kiri ΔL 17,5 / 19,1, minor 47 / 45,5 %, persegi
  0,48 / 0,34; lobi-belakang ΔL 33 / 33,6); logs kosong. Lembar sendiri: tepi emas tampak sebagai garis tipis di sisi panel dari
  samping; dari belakang panel perisai bersulur + umbo bundar + paku sudut + mahkota berbukaan.

### Langkah 7: bangun varian (14.20)
- `kb-bangun.sh char_gebyok m1,f1,m2,f2 var sheet` (jatah varian 1/1), lalu `sk/rantai-gebyok-var.sh var`.
- Bangun varian rc 0, 1.168 dtk: m1 16.138 / 6.041 · 642,0 KB · 313,9 KB; f1 16.137 / 6.045 · 641,1 · 320,0; m2 16.137 / 6.041 · 641,7 ·
  314,4; f2 16.161 / 6.045 · 641,4 · 317,4; pegas 3 / 3 rantai semua varian; folder ±4,0 MB.
- Rantai varian (`gebyok/nilai-var.txt`, `uji-var.log`, `beda-var.log`, `ukur-var.txt`): semua baris m1/f1 sama dengan m1d (hijau 0,
  tembus lobi 0,56 / maks 1,55 / padGap dalam rentang, bolong 585 / 218, kapsul, regang, kamera 39·1.651 / 37·1.477, gerak, tempel
  m1 0,42/0,54 · min 0,26 · p95 1,32, f1 0,42/0,71 · 0,09 · 1,32, kotak gelap LULUS); beda dini GAGAL 0, 0 di bawah sasaran dini.
  Amplop 4 varian: E2 1,863; E1 X min −0,149…−0,153; E3 ≥ −0,183; E6 0,158–0,172; E7 |x| ≥ 0,134, z ≤ −0,082; E9 8,9–10,6 cm;
  E10 LULUS; E5 1,5–1,6 cm (ikat kepala di pelipis; diputus lewat tembus seperti Piring).
- Bangun final `m1,f1,m2,f2 final sheet` (jatah final 1/1) mulai 14.41.

### Langkah 8: bangun final, rantai final, baca buta final (14.41–15.22)
- Bangun final (jatah final 1/1) rc 0, 1.359 dtk (14.41–15.04): m1 16.138 / 6.041 · 642,0 KB · 313,9 KB; f1 16.137 / 6.045 · 641,1 · 320,0;
  m2 16.137 / 6.041 · 641,7 · 314,4; f2 16.161 / 6.045 · 641,4 · 317,4; pegas 3 / 3 rantai semua varian (sama dengan bangun varian).
  Folder 3,85 MB, `costumes/` kumulatif 54,14 MB (≤ 55).
- **Rantai final 15.04–15.15** (`sk/rantai-final-gebyok.sh` + `sk/akhir-gebyok.sh`; `gebyok/rantai-final.log`, `nilai-akhir.txt`, `akhir.log`,
  `gerbang-akhir.log`, `regresi.log`, `ukur-akhir.txt`): regresi pustaka (Blender) ∥ uji 4 varian + gerbang2 + blokir (Chrome) → uji beda
  16 kostum → kamera → ukuran → amplop. Semua baris §4 lulus (tabel di bawah):
  - hijau 0 di semua varian dan tampak; tembus lobi 0,52, maks 1,4 (m1/shotgun/lari6), > 1 cm 2, sel > v3 + 0,5 2, padGap lobi −0,6…1,15,
    serong 0,54; bolong 585/219; kapsul m1 4,22/1,6/7,93/0, f1 3,57/1,78/6,77/0; kapsul paha 3,6/2,56 · 1,63/1,06; regang 142/138; kamera
    39·1.650·2,85 % / 37·1.479·2,79 %; gerak getar ≤ 0,051, tenang 0,33, kedip 0, tembus lari m1 0 / f1 rata-rata 1,02 %; tempel panel m1
    0,42/0,54 · 0,26 · 1,32, f1 0,42/0,71 · 0,09 · 1,32; kotak gelap LULUS (panel ¾ kiri ΔL 16,9 / 19,9); lekuk sama dengan varian, `pocket`
    None; logs kosong.
  - muat kartu median 139 ms, pakai 16 ms, unduhan pakai 0,967 MB; konsol 0; blokir tepat 1 warn, profil pulih sama; fungsi lengkap (beli →
    pakai → Koleksi → ganti cepat → asap → laga 13 keadaan → rekan 4 berkostum → `set_jepara` 3.600 = 1.800 + 1.800, terpasang char_gebyok +
    gun_jepara). Rekan: f1 dan m2 sama-sama 16.137 segitiga, jadi `kb-rekan.js` menamai keduanya m2.
  - uji beda 16 kostum GAGAL 0 (terdekat kabut↔gebyok laga 0,064/18,1/D 1,18; merahputih laga 1,20, belakang 1,30; batik laga 1,28; garuda
    ≥ 1,67); regresi batik/garuda/maung m1 (GLB + 3 WebP) SAMA dengan HEAD 88e2d3c.
  - Amplop 4 varian sama dengan varian (E2 1,863; E5 1,5–1,6 cm lewat tembus; E9 8,9–10,6 cm).
- Lembar bundel `gerbang2/bundel-gebyok.jpg` dilihat: badan gun_jepara (jati madu berukir) serumpun dengan pelat jati berukir kostum (motif
  sama, nada terbalik).
- **Baca buta final (2/2; `gerbang2/buta-gebyok.jpg`, 12 potongan m1+f1; satu sub-agen sonnet tanpa nama, hanya path + isi
  `prompt-buta.txt`; teks lengkap di `gerbang2/penilaian-gebyok.txt`), 15.15–15.16**
  - Dikenali: ukiran ("motif batik atau ukiran kayu", "papan kayu ukir"); umbo dan paku kuningan ("kancing atau cabochon emas oval … paku-paku
    emas kecil di tepinya"); bandana dengan simpul dan ekor; kesan "prajurit … berpelindung kayu".
  - Kata gagal: **"papan"**, dihitung. Muncul di kalimat kesan kolom 5 atas (belakang laga jauh m1: "orang membawa perisai atau papan di
    punggung") dan kolom 6 atas (punggung laga m1: "ransel atau papan kayu ukir yang diikat dengan tali, bukan pakaian"). Juga di kolom 6
    bawah ("papan tempelan di punggung") dan ringkasan ("orang yang membawa papan ukir di punggung"). Ini kesan utama, bukan sekadar
    perumpamaan untuk benda yang dikenali: polanya seperti "helm" Piring putaran pertama, bukan "papan" Layang.
  - Tidak dihitung:
    - "daun pintu" 1× (kolom 5 bawah, "sirip hiu atau daun pintu yang ditempel"; perumpamaan bentuk);
    - visor "topeng atau visor las … topeng bandit": kata gagal visor 0, "wajah" hanya untuk wajah tokoh, "helm" bukan kata gagal Gebyok;
    - salib, tulisan, botak, tong, kotak gelap, peti, lemari: 0.
  - Diawasi atas arahan integrator: "perisai/tameng" adalah kesan utama kolom 4 bawah dan kolom 5 atas (bersama "papan").
  - Bukan kata gagal, dicatat:
    - pauldron kiri "menggigit/menembus lengan … seperti clipping model" (kolom 2 + ringkasan; uji tembus lulus);
    - stagen "ban atau pelampung"; bandana "licin seperti plastik"; umbo "telur atau kacang";
    - panel tampak miring dari bahu ke pinggang di potongan laga.
  - Dilihat sendiri:
    - Dari belakang dekat (kolom 4), panel terbaca perisai berukir + umbo.
    - Di kamera laga (kolom 5–6), panel yang sempit dan runcing tampak miring terhadap sabuk karena badan atas memutar saat membidik.
      Akibatnya terbaca benda yang diikat di punggung. Polanya sama dengan Layang: benda kaku datar di punggung, dilihat dari kamera laga.
- **Vonis: GAGAL (ketat, 1 butir visual: "papan")** → tidak di-commit, jatah habis (m1 4/4, varian 1/1, final 1/1, baca buta 2/2).
  - Patch `$G3/patch/char_gebyok.patch` di atas 88e2d3c (3,43 MB, 23 berkas): 3 skrip Blender, `CREDITS.md`, satu baris `skins.js`, folder
    `char_gebyok` 4 varian + `costume.json` + `thumb.webp`.
    - Dibuat dengan indeks sementara di `$G3/patch/` (dihapus sesudahnya).
    - `git apply --cached --check` pada indeks sementara berisi pohon HEAD: OK.
    - Indeks worktree tidak berubah (tidak ada yang di-stage); pohon kerja juga tidak berubah.
  - Serve 8875, cdpd 9375, dan Chrome 9475 dimatikan (`kb-env.sh park`, `mati`); tidak ada Blender tersisa.

### Tabel §4 char_gebyok (final, 4 varian, 11 Des 15.04–15.15)

| Baris | Ambang | m1 | f1 | m2 / f2 |
|---|---|---|---|---|
| Hijau dekat / badan / lobi (px, gugus maks) | 0 · ≤ 12 tanpa gugus ≥ 6 · tanpa gugus ≥ 6 | 0 / 0 / 0 | 0 / 0 / 0 | 0/0/0 · 0/0/0 |
| Tembus lobi / maks / > 1 cm / sel | ≤ 1,0 / 1,9 / 14 / 24 | lobi 0,52 · maks 1,4 (m1/shotgun/lari6) · 2 · 2 (704 baris) | | |
| p / r / smg · padGap · serong | ≤ 0,9 / 0,8 / 1,9 · −1,2…3,1 | 0 / 0 / 0 · −0,6…1,15 (lobi ar/dmr/shotgun) · maks 0,54, > 1 cm 0 | | |
| Bolong | m1 ≤ 1.439 · f1 ≤ 1.576 | 585 | 219 | – |
| Kapsul darat / udara / kendaraan / tiarap | ≤ 7,0 / 3,0 / 11,5 / 2,0 | 4,22 / 1,6 / 7,93 / 0 | 3,57 / 1,78 / 6,77 / 0 | – |
| Kapsul paha jongkok / mendarat | m1 ≤ 6,49 / 4,58 · f1 ≤ 3,92 / 3,74 | 3,6 / 2,56 | 1,63 / 1,06 | – |
| Regang > 2,5× ; > 1,8× | m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71 | 142 ; 2,23 % | 138 ; 1,97 % | – |
| Kamera jarak / kotak / tutupan | m1 ≥ 38 / ≤ 2.051 · f1 ≥ 37 / ≤ 2.007 · ≤ 3,97 | 39 / 1.650 / 2,85 % | 37 / 1.479 / 2,79 % | – |
| Tempel panel diam med/p95 · semua min/p95 | ≤ 0,8/1,5 · ≥ −0,3/≤ 2,0 | 0,42/0,54 · 0,26/1,32 | 0,42/0,71 · 0,09/1,32 | – |
| Gerak kedip / tenang / getar / tembus diam·lari / biaya | ≤ 2 / 0,6 / 0,3 / 0,5·3 % / 0,01 ms | 0 / 0,33 / 0,045 / 0·0 % / 0,0007 | 0 / 0,33 / 0,051 / 0·1,02 % / 0,0005 | – |
| Lekuk popor [siaga; bidik] cm | lulus | [0,7; −0,2] | [−1,2; −2,7] | [0,8; −0,1] · [−1,5; −3,1] |
| Kotak gelap panel (ΔL*/minor/kepersegian ¾ kiri · belakang) | ΔL ≥ 12, minor ≥ 15 %, ≤ 0,88 | 16,9/42,3/0,48 · 33,0/25,9/0,79 | 19,9/46,3/0,34 · 33,8/26,6/0,79 | – |
| Amplop E2 / E1 / E3 / E6 / E10 | ≤ 2,02 / ≥ −0,34 / ≥ −0,38 / ≤ 0,22 / lulus | 1,863 / −0,153 / −0,180 / 0,172 / ✓ | 1,863 / −0,149 / −0,177 / 0,158 / ✓ | m2 sama m1 (E3 −0,183) · f2 sama f1 (E1 −0,151) |
| E7 rumbai \|x\|, z · E8 · E9 · E5 | ≥ 0,12, ≤ −0,08 · ≤ 6 cm · ≥ 5 cm · ≤ 1 cm | 0,138, −0,082 · 1,0 · 10,5 · **1,6** | 0,134, −0,123 · 0,9 · 8,9 · **1,5** | 0,136, −0,090 · 1,0 · 10,6 · 1,6 · 0,137, −0,124 · 0,9 · 9,4 · 1,5 |
| LOD0 / LOD1 | ≤ 17 rb / 6,5 rb | 16.138 / 6.041 | 16.137 / 6.045 | 16.137/6.041 · 16.161/6.045 |
| GLB / tekstur / unduhan | ≤ 700 / 550 KB / 1,3 MB | 642,0 / 313,9 / 0,967 | 641,1 / 320,0 / 0,973 | 641,7/314,4/0,967 · 641,4/317,4/0,970 |
| Folder 4 varian | ≤ 4,4 MB | 3,85 MB (kumulatif `costumes/` 54,14 MB ≤ 55) | | |
| Muat kartu / pakai | ≤ 1,5 s | 139 ms / 16 ms (tugas panjang maks 105 ms) | | |
| Konsol / blokir | 0 / tepat 1 warn | 0 / 1 | | |
| Fungsi | beli → … → bundel = jumlah | ✓ (set_jepara 3.600 = 1.800 + 1.800) | | |
| Uji beda 16 | GAGAL 0 | 0 (terdekat kabut↔gebyok laga 0,064 / ΔE 18,1 / D 1,18; merahputih laga 1,20) | | |
| Regresi pustaka | identik byte | batik, garuda, maung m1 SAMA (HEAD 88e2d3c) | | |
| Baca buta final (aturan integrator) | kata gagal terhitung 0 | **1: papan** (panel punggung, kesan utama 2 potongan laga + ringkasan) | | |

### Penyimpangan char_gebyok (terhadap induk §5.6 dan arahan G2 §2, §3.4)
- Palet (gerbang dini A): kembar sebenarnya Merah Putih (jas putih), bukan Garuda. Tangga G2 §2 (i)+(ii)+(iii) hanya mencapai ΔE 7,1.
  Yang dipakai:
  - linen `#ece6d6` (tangga (i) ±`#e2dccb`);
  - jati madu `#7a3c1a`/`#c0682e`/`#eab06a` (tangga (ii) ±`#8e4f26`);
  - nila `#3c5f94` (tangga (iii) ±`#2a3550`), diperluas dari aksen ke celana, ikat kepala, dan stagen.
- Ikat kepala nila, bukan linen seperti di induk §5.6 dan G2 §3.4; mengikuti tangga (iii).
- Lapisan: `casualsuit02` atasan linen + `casualsuit01` celana nila. Induk memakai `casualsuit01` utuh `#d9cfb8`. Alasannya aturan 1.10
  (lapisan terbukti) dan celana nila untuk membedakan dari Merah Putih.
- Pauldron kanan dibuang (induk: kanan kecil di belakang garis bahu). Baca buta tengah menyebutnya "lengan robek"; membuang adalah pilihan
  termurah yang diizinkan integrator.
- Panel punggung:
  - satu pelat berbentuk perisai yang menyempit ke bawah, dengan umbo kuningan lonjong 7,2 × 9,2 cm (alternatif yang diizinkan
    integrator);
  - dinding tepi emas tua `#c49a45` (`panel_gebyok_tepi`) supaya lulus kotak gelap ¾ kiri;
  - muka depan dibuang di |x| < 0,04 (alur tulang belakang) supaya lulus tempel;
  - belahan dua pelat belikat sudah dicoba dan ditolak (siluet "∩"/gapura).
- Mahkota y 1,451–1,651 (induk 1,48–1,66): pangkalnya menumpang tepi atas panel (y1 1,455), puncaknya di dalam rentang. Condong 5 cm; E9
  8,9–10,6 cm.
- Pustaka baru di luar daftar induk:
  - `pelat_lengan` untuk pauldron kiri dua lapis dan pelat lengan bawah (induk: `pauldron` + `pelat_tungkai` ×4);
  - `rumbai` (induk: rumbai sabuk lewat `stagen`);
  - pembantu `_kuad`, `_kisi_tebal`, `_muka_kepala`, `_sumbu_lengan`, `_paku` (parameter `sisi`, `skala`), `_dinding_sel`.
  - Tidak ada fungsi lama yang diubah. `costume_tex.py` hanya menambah `ukir` dan satu baris MATS.
- Rumbai 7,5 cm. Rumbai 15 cm di m1a gagal kapsul darat/udara dan gerak tembus lari.
- E5 kotak pipi kanan 1,5–1,6 cm (> 1 cm; bandana di pelipis y 1,746). Diputus lewat uji tembus (serong maks 0,54, > 1 cm 0), seperti
  Piring.
- Anggaran: LOD0 16.137–16.161 (induk ±15,5 rb; batas ≤ 17 rb); folder 3,85 MB (induk ±3,8; batas ≤ 4,4).
- Baris katalog, palet jauh: `shirt` `#a8582a` (pelat jati mendominasi dari jauh), `pants` `#3c5f94`, `gear` `#a8582a`, `pack` `#7a3c1a`.
- Setiap bangun m1 berisi m1+f1, dihitung satu.
- Alat tambahan di luar kode permainan (`_tools` tidak diubah): `$G3/sk/*-gebyok.*`, `sk/tempel-titik.js`, `gebyok/sim-gebyok.mjs`,
  `gebyok/lihat-gebyok.py`.

### Kekurangan jujur char_gebyok
- Dari kamera laga, panel punggung terbaca benda yang dibawa atau diikat ("papan/ransel/perisai"), bukan zirah. Panel yang sempit dan
  runcing tampak miring terhadap sabuk saat badan atas memutar. Inilah kata gagal final; "papan" sudah muncul sejak m1b.
- Pauldron kiri dibaca "menggigit/menembus lengan … clipping" (2 potongan + ringkasan), walau uji tembus lulus: dari dekat, tepi lengkung
  pauldron dua lapis menekuk ke lengan atas.
- Visor terbaca "topeng/visor las/topeng bandit" di kedua baca buta. Bukan kata gagal, tetapi membuat kesan wajah galak.
- Stagen nila + pita gelap dibaca "ban/pelampung". Bandana "licin seperti plastik": lebar dan tanpa lipatan.
- Umbo terbaca "telur atau kacang", dan itulah unsur paling menonjol dari belakang dekat.
- Kotak gelap panel ¾ kiri bergantung pada tepi emas: tanpa tepi emas, m1 hanya ΔL 10,8.
- Kesan keseluruhan "prajurit/gladiator murahan berpelindung kayu", bukan zirah kriya Jepara.

### Tidak diuji char_gebyok
- Perangkat nyata, GPU lemah, mutu di bawah Ultra; laga daring.
- Kapsul, tempel, regang, gerak, kamera, dan kotak gelap hanya m1 & f1; kapsul paha hanya jongkok & mendarat.
- Baca buta varian m2/f2.
- Rekan f1 tidak bisa dibedakan dari m2 oleh `kb-rekan.js` (LOD0 sama, 16.137).

### Kemungkinan arah revisi (belum diuji, bila integrator memilih revisi)
1. Panel diganti pelat punggung lebar yang menutup kedua belikat (setengah lebar ±0,16, tidak runcing ke bawah). Pelat itu disambung ke
   pelat dada dengan tali bahu kulit + gesper kuningan yang tampak dari belakang dan samping, supaya terbaca satu set zirah. Risiko: E1/E3,
   kapsul lengan, rawan 10 "pintu".
2. Umbo diganti ukiran timbul, dan mahkota diturunkan/dikecilkan (puncak ≤ 1,60), supaya siluet laga tidak runcing ("sirip/daun pintu").
3. Lapis kedua pauldron kiri dibuat dengan busur lebih kecil, supaya tidak menekuk ke lengan ("menggigit lengan").

### Paragraf HANDOFF char_gebyok (siap tempel)
### Kostum bundel — gelombang 2: char_gebyok (11 Des 2026, eksekutor Opus, `wip/kostum-bundel`)
- **Hasil**: char_gebyok GAGAL (ketat) pada satu butir visual: baca buta final menyebut panel punggung "papan" (kalimat kesan dua potongan
  laga + ringkasan). Jatah habis (m1 4/4, varian 1/1, final 1/1, baca buta 2/2). Tidak di-commit.
  - Patch `.wt/_stage/kb-g2/patch/char_gebyok.patch` di atas 88e2d3c: 3 skrip Blender, folder `char_gebyok` 4 varian, CREDITS.md, satu baris
    skins.js. Perubahan masih belum di-commit di worktree `.wt/kostum-bundel`.
- **Isi**:
  - kepala: ikat kepala nila + jamang ukir + visor kayu kerawang;
  - badan: kemeja linen; pelat dada jati berukir (potongan popor kanan-atas, lis, 6 paku kuningan); pauldron kiri dua lapis + pelat lengan
    bawah;
  - punggung: panel gebyok berbentuk perisai dengan umbo kuningan, tepi emas, dan mahkota kerawang;
  - bawah: stagen nila + 2 rumbai; celana nila; pelindung betis jati;
  - tekstur baru `ukir`; 3 pegas / 3 rantai.
- **Angka**: semua baris §4 lulus.
  - Tembus lobi 0,52 / maks 1,4; bolong 585/219; kapsul 4,22/1,6/7,93/0 · 3,57/1,78/6,77/0; regang 142/138; kamera 39/37 px.
  - Tempel panel p95 1,32; kotak gelap panel ¾ kiri ΔL 16,9/19,9; E2 1,863; E5 1,5–1,6 cm (diputus lewat tembus).
  - LOD0 16.137–16.161; GLB 641–642 KB; tekstur 314–320 KB; 4 varian 3,85 MB; `costumes/` 54,14 MB.
  - Muat 139/16 ms; konsol 0; blokir 1 warn; fungsi set_jepara 3.600.
  - Uji beda 16 kostum 0 GAGAL (terdekat kabut laga D 1,18); regresi batik/garuda/maung identik byte.
- **Pustaka (di patch, tanpa mengubah fungsi lama)**: `visor_kerawang`, `jamang_ukir`, `pelat_dada`, `panel_gebyok`, `pelat_lengan`,
  `rumbai`, pembantu `_kuad`/`_kisi_tebal`/`_muka_kepala`/`_sumbu_lengan`/`_paku`/`_dinding_sel`; tekstur `ukir`.
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang2/`. Isinya `penilaian-gebyok.txt` = `penilaian.txt`, lembar
  gebyok/pose/popor/jahit/gerak/buta/toko/laga/lobi/siluet/bundel-gebyok, beda-*-gebyok, dan kamera-gebyok.txt.
- **Keputusan menunggu integrator**: diterima dengan penyimpangan (commit worktree apa adanya) atau revisi panel punggung dengan jatah baru.
  "papan" di sini kalimat kesan (pola "helm" Piring), bukan sekadar perumpamaan (pola "papan" Layang).

### Status akhir (11 Des 15.25): **GAGAL (ketat, 1 butir visual "papan")**, patch, tidak di-commit; berhenti, G3 menunggu integrator.

### Keputusan integrator char_gebyok (11 Des 15.35)
- Integrator melihat `gerbang2/buta-gebyok.jpg` sendiri: dari belakang laga, panel sempit runcing miring terhadap sabuk saat badan
  memutar → terbaca benda yang diikat di punggung (papan/perisai), bukan zirah. "papan" = kesan utama (2 potongan + ringkasan), pola
  "helm" Piring → **TIDAK diterima dengan penyimpangan; SATU putaran revisi**, jatah m1 2 · final 1 (4 varian + rantai penuh) · baca buta 1.
- Arah (gabungan usul 1–3 eksekutor + catatan pembaca):
  1. Pelat punggung lebar menutup kedua belikat (setengah lebar ±0,16, tidak runcing ke bawah, ikut lengkung punggung), disambung ke
     pelat dada dengan tali bahu kulit + gesper kuningan yang tampak dari belakang dan samping → terbaca satu set zirah, bukan benda
     bawaan. Awasi E1/E3, kapsul lengan, rawan 10 "pintu", dan siluet "∩/gapura" (sudah ditolak di mesh9).
  2. Umbo diganti ukiran timbul (umbo terbaca "telur/kacang"); mahkota diturunkan/dikecilkan (puncak ≤ 1,60) supaya siluet laga tidak runcing.
  3. Pauldron kiri lapis kedua berbusur lebih kecil (tidak "menggigit" lengan).
  4. Bila murah: stagen jangan terbaca "ban/pelampung" (lipatan kain pipih berujung/simpul, aturan 1.3 G2), bandana nila diberi lipatan
     (aturan 14 G3: bukan "licin seperti plastik").
- Bila masih gagal sesudah putaran ini: JANGAN berputar lagi; laporkan, integrator menerima dengan penyimpangan dan meng-commit.

## char_gebyok — revisi (keputusan integrator 11 Des 15.35: jatah m1 2 · final 1 · baca buta 1; tidak ada putaran lagi)

Sasaran: dari laga, punggung terbaca bagian satu set zirah, bukan benda yang diikat (papan/perisai/ransel). Mulai 15.30 dari worktree
apa adanya (HEAD 88e2d3c). Cadangan putaran pertama (3 skrip, skins.js, CREDITS.md, aset final) di `$G3/gebyok/r1/`; patch putaran
pertama tetap di `$G3/patch/char_gebyok.patch`.

### Jejak revisi
- Rencana:
  - panel punggung jadi pelat punggung lebar (setengah lebar 0,16 di belikat, ≤ 0,14 di y 1,2–1,35 untuk E10), tidak runcing, ikut
    lengkung, dibagi dua lame mendatar;
  - umbo diganti medali ukir timbul kayu (matte, berlis);
  - mahkota lebih rendah dan kecil (puncak ≤ 1,60);
  - tali bahu kulit + gesper kuningan dari tepi atas pelat punggung ke tepi atas pelat dada. Tali kanan lewat dekat leher (≥ 6 cm dari
    lekuk popor, E4);
  - pauldron kiri lapis kedua busur 190° → ±150°;
  - bila murah: stagen lebih pipih + epek senada nila (bukan lapis hitam), lipatan bandana.
- Validasi dulu dengan bangun `STAGE=mesh` (gratis) + pratinjau workbench + uji cepat yang terdampak (tempel, kapsul, amplop).
- Bangun mesh gratis rmesh1–rmesh6 (m1, 15.40–16.25) + pratinjau workbench (termasuk sudut laga belakang-atas dan samping-belakang):
  - rmesh1: pelat lebar dua lame + medali lonjong + tali dari tepi atas → dari belakang masih persegi (risiko "pintu/papan"), medali
    lonjong di tengah terbaca plakat/telur lagi → medali dibuang.
  - rmesh2–4: pelat tiga lame (sambungan y 1,205 dan 1,29, undak 3 mm, lame atas menumpang paling luar), kontur zirah: lekuk leher,
    sudut atas membulat ke bahu, tepi bawah naik ke sisi, sedikit melebar di lame bawah (0,15; y < 1,2 di luar pita E10), tepi atas
    naik ke 1,49. Ukiran timbul pindah ke lame atas (sulur-daun lebih rapat, relief lebih tinggi), umbo tidak ada lagi. Mahkota
    0,12 m bertepi tumpul (setengah lebar puncak 2,2 cm), puncak 1,584. Dari sudut laga terbaca punggung zirah, tetapi tali yang
    keluar dari balik tepi atas pelat hampir tak tampak.
  - rmesh5–6: tali bahu kulit terpaku di lame atas (paku kuningan), naik tegak di muka pelat dengan gesper kuningan di atas pelat, lewat
    bahu dekat leher, turun ke balik tepi atas pelat dada → tampak jelas dari belakang. Segitiga dirapikan (baris pelat tiap 4,2 cm,
    stagen 40 sektor, tali 21 titik): LOD0 16.714 / LOD1 6.202, GLB 674,5 KB.
  - Stagen ganti `stagen_lilit` (fungsi baru, `stagen` bersama tidak disentuh): sabuk kain rata 1,2 cm dari badan bertepi tegas +
    satu lilitan luar yang naik 6 cm sekeliling dengan ujung lipatan segitiga di belakang-kiri; epek dan timang dibuang.
  - Bandana: `lipatan_bandana` (fungsi baru) tiga lipatan kain timbul dari pelipis/puncak ke simpul. Pauldron kiri lapis kedua 150°.
- Amplop rmesh6: E1 −0,164, E3 −0,151, E9 8,9 cm, E10 LULUS, E7 tetap. E4: 12 verteks tali kanan dalam 6 cm dari lekuk popor
  bidik (−0,122; 1,543). Tidak bisa dihindari: lewat leher pun bagian depan bahu kanan (y 1,50–1,57, z > −0,02) masuk lingkaran
  bidik. Jalur pengecualian §2.2: setengah lebar 1,2 cm (≤ 1,6), angkat 7 mm (≤ 8), lalu `lekuk_ukur.js` + `pocket` bila bergeser.
- Uji cepat gratis (16.35–16.55; GLB mesh m1 rmesh6 dipasang sementara lewat `sk/pasang-mesh-gebyok.sh`, rujukan tekstur lama;
  aset dipulihkan dari `$G3/gebyok/r1/aset/` sebelum bangun berbayar):
  - lekuk m1 [0,5; −0,2] cm vs putaran pertama [0,6–0,7; −0,2] → tali kanan tidak menggeser lekuk popor; `pocket` tetap null.
  - tembus lobi 0,57 · maks 1,59 · > 1 cm 1 · sel 1 · padGap −0,66; serong maks 0,58. Kapsul darat 4,22 · udara 1,32 · kendaraan 7,28
    (stagen lilit × paha, turun dari 7,93) · tiarap 0. Kapsul paha jongkok 3,6 · mendarat 2,56.
  - tempel (alat resmi) GAGAL: diam med 0,41, p95 1,49, tetapi min −3,7 (diam) s.d. −3,9 (semua pose) di 8 verteks muka depan
    tepi kanal (x ±0,04, y 1,28–1,34). Sebab: `cull_hidden` membuang kemeja yang tertutup pelat lebar (kemeja 1.185 → 1.161 face).
    Di titik itu, segitiga badan terdekat adalah tepi lubang 3,7 cm di samping (normal miring) → jarak bertanda palsu. Putaran
    pertama masih punya kemeja tepat di bawahnya (0,37 cm).
  - Ukur ulang dengan salinan panggung `sk/tempel-acuan.js`: segitiga badan hanya dipakai bila titik terdekatnya tegak di bawah
    verteks (≤ 45° dari normal, ≤ 3 cm). Hasil: 42–47 dari 210 verteks tanpa acuan (di atas lubang cull). Sisanya: diam med 0,49,
    p95 0,97; semua pose min 0,21, p95 maks 1,77 (tiarap) → LULUS ambang tempel. Dicatat sebagai penyimpangan alat, bukan geometri.
