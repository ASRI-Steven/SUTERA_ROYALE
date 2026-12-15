# Laporan revisi `char_gebyok` (15 Des 2026, Jason + Claude, mesin Jason)

Lanjutan "Keputusan integrator char_gebyok (11 Des 15.35)" di `2026-12-09/laporan-kostum-bundel-g2.md`: satu putaran revisi,
tidak ada putaran lagi. Dasar: `wip/kostum-bundel` `d06fc75` + `2026-12-11/gebyok-revisi-sebagian.patch` (tanpa perubahan lain).

## Lingkungan mesin Jason
- Blender 5.2.2 LTS (mesin Steven 5.2.4), ImageMagick 7.1.2-37 dipasang lewat Homebrew, cache MakeHuman sudah ada
  (`~/.cache/senara-digital-twin/{mpfb/data, mh-assets/pack, packs}`).
- Bukti setara: `char_batik`, `char_garuda`, `char_maung` m1 dibangun ulang → GLB + 3 WebP identik byte dengan repo (12/12).
  Syarat: tekstur dikodekan lewat `magick`, bukan Pillow (mesin ini punya Pillow, hasilnya beda beberapa ratus byte). Blender
  dijalankan dengan `PATH=/bin:/usr/sbin:/sbin` supaya `python3` tidak ditemukan dan `to_webp` jatuh ke `magick`.
- Alat disalin ke `.wt/kb/` (bukan `.wt/`, supaya tidak menimpa alat lokal): `cp -R tools/uji/wt/. .wt/kb/` + ganti path.
  `cdpd.mjs` salinan diubah jadi Chrome berjendela (HANDOFF §60). ImageMagick butuh `~/.config/ImageMagick/type.xml`
  (Helvetica, Arial) supaya `-annotate` jalan.
- Tidak ikut tersalin ke repo dari mesin Steven: `kb-revisi/sk/{hijau.sh, bagian.sh, anggaran.py, nilai-beda.py}`,
  `kb-revisi/g1c/profil.js`. `hijau.sh` dan `bagian.sh` ditulis ulang sebagai pembungkus tipis `kb-uji.sh` / `kb-bagian.js`;
  aturan `nilai-beda` (d) dihitung langsung dari `beda-tabel.txt`; simpan/pulih profil pada uji blokir tidak dijalankan.

## Jatah terpakai
Bangun m1 1 dari 2 (`rev1`, m1 + f1) · final 1 dari 1 (4 varian) · baca buta 1 dari 1.

## Angka (bangun final)
- LOD0 16.690–16.715 (plafon 17.000), GLB 673–675 KB, tekstur 320–326 KB, folder 4,01 MB (epik ≤ 4,4).
  `costumes/` 54,30 MB = +21,0 MB di atas 33,3 MB awal alur (plafon tambahan 55 MB).
- Tembus (704 baris): lobi 0,55 · maks 1,52 (m1/shotgun/lari6) · > 1 cm 2 · sel > v3 + 0,5 3 · serong maks 0,57. padGap m1/dmr −0,6.
- Kulit hijau dekat + badan, 4 varian: 0 px.
- Kapsul m1/f1: darat 4,22/2,49 · udara 1,32/0 · kendaraan 7,28/6,35 · tiarap 0. Kapsul paha rig IK m1 3,6/2,56, f1 1,63/1,06.
- Regang m1 134 & 2,01 %, f1 147 & 2,03 %. Kamera m1 39 px/1.610/2,82 %, f1 37 px/1.442/2,77 %. Bolong m1 587 (maks 135), f1 222.
- Gerak: 3 rantai, kedip 0. f1 tembus pegas saat lari 12,3 % (m1 0); rumbai tidak diubah di revisi.
- Amplop: E1 −0,164, E3 −0,151…−0,158, E9 8,4–9,8 cm, E10 lulus, E6 0,158–0,172, E7 lulus, E8 0,9–1,0 cm.
- Uji beda kumulatif 16 kostum: 0 GAGAL untuk pasangan Gebyok (aturan (d)); terdekat Merah Putih laga D 1,15 (min 1,02).
- Regresi pustaka: identik byte (lihat atas). Fungsi: `set_jepara` 3.600 terbeli dan terpakai, blokir tepat, konsol 0.
  Lembar laga (terjun, payung, lari, jongkok, tiarap, mobil, tumbang) tanpa galat.

## Penyimpangan
- Tempel pelat punggung, alat resmi: GAGAL semu (min −3,9; kemeja di bawah pelat dibuang `cull_hidden`, lihat laporan G2).
  Dengan acuan tegak: m1 lulus (diam 0,41/0,54; semua pose min 0,21, p95 1,77); **f1 p95 semua pose 2,07 (batas 2,0)**.
- E5: lipatan bandana menonjol 1,5–1,6 cm di kotak pipi kanan (batas 1 cm).
- E4: 12–17 verteks tali bahu kanan dalam 6 cm dari lekuk popor; lekuk terukur tidak bergeser (m1 0,6/−0,2), `pocket` null.

## Baca buta final (satu sub-agen Sonnet, hanya gambar + `prompt-buta.txt`)
- Punggung dari laga: "lempengan cokelat … berbentuk perisai atau cangkang", "cangkang kura-kura atau ransel kulit jerapah,
  bukan pakaian"; panel dekat: "kulit ular atau kulit jerapah, atau tas punggung kulit". Kata "papan" hanya sekali, untuk
  mahkota ("tali atau papan cokelat tegak seperti jeruji"), bukan kesan utama.
- Visor: "topeng las, visor, atau penutup mata kayu", "wajah jadi tampak terkurung".
- Kepala belakang: "bandana bajak laut atau topi tidur". Ringkasan: "pemuda berbandana biru ala bajak laut atau pengembara,
  dengan topeng kayu di wajah dan ransel atau cangkang kulit bermotif di punggung".
- Tiga gangguan: visor menempel di wajah; panel punggung terbaca kulit hewan/cangkang/ransel dengan dua tonjolan hitam di
  sisi; tepi bergerigi + bandana polos.

## Vonis
Kesan utama "papan" hilang, tetapi punggung masih terbaca benda bawaan (ransel/cangkang/perisai), belum zirah. Sesuai
keputusan 11 Des tidak ada putaran lagi: diterima dengan penyimpangan.

## Kekurangan jujur
- Ukiran sulur dari jauh terbaca "kulit ular/jerapah", bukan ukiran kayu.
- Dua tonjolan hitam di sisi punggung pada kamera laga (diduga senjata di punggung atau ujung tali; tidak diselidiki).
- Pelat betis dari belakang memperlihatkan rongga gelap.
- Tidak diuji: simpan/pulih profil pada uji blokir, `anggaran.py`, ponsel, laga penuh oleh manusia.
