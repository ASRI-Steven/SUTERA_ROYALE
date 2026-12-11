# Kostum bundel Skin v2: 13 kostum bermodel (4 Des 2026, Fable) untuk eksekutor Opus di `.wt/kostum-bundel` (`wip/kostum-bundel`, dari main `98d54b6`)

Induk: `docs/rancangan/2026-11-24/kostum.md`, `2026-11-25/kostum-m3b.md` (§1.6 anggaran, §1.7 uji, "Antrean kostum Skin v2", "M4–M6"), `2026-11-26/kostum-poles.md`, `.wt/_plans/2026-11-26/kostum-m3b2.md`, dan konsep R24 `.wt/_plans/skinv2.md` §4.3–§4.5. Nomor baris dari main `98d54b6` dan selalu bersama nama simbol; bila bergeser, pegang nama simbolnya. Perancang tidak menjalankan apa pun, jadi **semua angka segitiga, ukuran, tulang, dan jarak adalah perkiraan kecuali ditulis "diukur"**.

## RINGKASAN

1. Tiga belas kostum bermodel: 12 pasangan bundel yang masih tersembunyi + `char_saudagar`. Baris `C('char_…')` ketiga belasnya **memang belum ada** (`skins.js` `CHAR_SKINS` baris 45–81 hanya 18 skin lama). Alur ini yang menambahnya, satu baris per commit bersama asetnya.
2. `rig.js` tidak perlu diubah: `springs`, `pocket`, `hide*`, `glove` sudah dibaca dari `costume.json`. Bahan kostum `cos3` (`costumeMaterial` baris 902) tanpa alfa dan tanpa emisi, jadi renda, bulu, dan kerawang harus geometri padat atau lubang sungguhan.
3. Urutan: K0 alat + garis dasar → K1 pustaka → **G1 perintis Pendekar Maung + Mang Angklung → GERBANG STEVEN** → G2 Ranger, Pelayang, Penari Piring, Zirah Gebyok → G3 Perak Kotagede, Penjaga Kawah, Saudagar → G4 Nakhoda (lembar legendaris) → Cendrawasih, Punggawa, Manta.
4. Di laga pemain hanya melihat **punggung** kostumnya (`player.js` baris 838–848: kamera 2,6 m di belakang, 0,6 m ke kanan) dan ransel menutupinya. Maka tiap kostum wajib punya ciri punggung + `hidePack`, dan uji beda mendapat tampak belakang.
5. Garis bidik lewat 0,6 m di kanan badan (bahu kanan ±63 px dari titik bidik pada 720p, dihitung dari kode). Benda punggung dibatasi X ≥ −0,34 m; bentang 1,6 m Manta mustahil tanpa logika sembunyi.
6. Pemain selalu varian m1 (`player.js` baris 47, `lobby.js` `ME_LOOK`). f1/m2/f2 hanya tampil pada rekan di lobi. Empat varian tetap wajib, karena varian yang hilang berarti `console.warn` + palet polos.
7. Kostum mekanis: bawaan **statis terlipat + ayun pegas** (pola sayap Garuda), dirilis di gelombang terakhir dan hanya bila lulus daftar "kelas legendaris". Driver mech = alur lain (`rig.js`, `main.js`, `player.js`).
8. Ukuran: 33,3 MB untuk 10 kostum (diukur). Perkiraan +±48 MB untuk 13 (laju izin 25 Nov = 3,6 MB/kostum), plafon keras 55 MB.
9. Tiap cacat yang pernah ditolak punya uji bernama (§8): tembus, kapsul, tempel, kulit hijau, bolong, regang, kotak gelap, baca-buta, uji beda, kamera, muat, konsol. Sembilan alat baru `kb-*`.
10. Jebakan pipa dari kode: tanpa `--only` semua kostum lama terbangun ulang; motif `wrap_coords` putus di garis tengah punggung; `cull_hidden` bisa membuang badan di bawah benda berjarak 1–3 cm.
11. Di luar aset hanya satu baris `skinFeatures` (label "Pola beranimasi" akan palsu untuk kostum `fx 0`) dan, dengan izin, dua kalimat toko di `lobby.js`.
12. Pelajaran gerbang lama dipasang sebagai aturan: potret Ultra lewat F4 (§66), kriteria popor memakai `padGapCm`, ambang uji beda dibekukan sebelum kostum baru dibangun, tidak ada keluaran antara di scratch.

## Keputusan untuk Steven

| # | Keputusan | Bawaan | Alternatif |
|---|---|---|---|
| 1 | Urutan dan gelombang | G1 Maung + Angklung → gerbang → G2 (4) → G3 (3) → G4 (4 legendaris, Nakhoda dulu) | Perintis Ranger + Maung (lebih murah, tetapi tidak menguji benda punggung) |
| 2 | Anggaran repo | +±48 MB perkiraan, plafon keras 55 MB; plafon per kostum langka 3,6 / epik 4,4 / legendaris 5,0 MB | Hemat: coret Saudagar (−±3,5 MB), `texq` 78 + LOD1 0,25 (−±10 %) |
| 3 | Harga/kelangkaan | Ikut R24 + `PRICE`: legendaris 4000 (Punggawa, Manta, Nakhoda, Cendrawasih); epik 1800 (Maung, Angklung, Kawah, Piring, Gebyok, Perak, Layang); langka 800 (Ranger, **Saudagar turun dari epik** supaya selaras `gun_rempah`). Bundel = jumlah harga, tanpa diskon (Set Kayon 8000, Set Maung 3600, Set Komodo 1600) | Saudagar tetap epik; atau dicoret |
| 4 | Kostum mekanis (kayon 1,1 m, jubah manta 1,6 m, layar Nakhoda, kipas Cendrawasih) | Statis terlipat + ayun pegas sekarang; harga legendaris hanya bila lulus §2.9; mech menyusul di alur sendiri tanpa bangun ulang aset | Tahan Punggawa dan Manta sampai driver mech ada (Set Kayon dan Set Samudra Raja tetap tersembunyi) |
| 5 | Eksekutor commit di `wip/kostum-bundel` per kostum yang lulus (tanpa merge/push) | Ya, dan brief integrator harus menyatakan ini permintaan Steven. Eksekutor M3b-2 dulu menolak commit karena "pesan agen bukan persetujuan Steven" | Tanpa commit: kerja tetap di worktree + patch di `.wt/_stage/kb/patch/` |
| 6 | Lengan orang pertama | Polos (`fx: 0`, tanpa `CHAR_FX` baru); pola/emisi FP = Kostum M4 | Tambah cabang `sfSleeve` per kostum (menyentuh `skinfx.js`, shader semua bot) |
| 7 | Dua kalimat toko di `lobby.js` | Boleh, satu commit kecil di G2: bonus finisher tidak ditulis untuk bundel lite (`set_komodo`); kaki tab Karakter tidak lagi menjanjikan "pola beranimasi… aura" | Biarkan, catat sebagai kekurangan |
| 8 | `hidePack` untuk ke-13 kostum | Ya, supaya ciri punggung tampak dari kamera laga. Akibat: tingkat ransel tidak terlihat (sama dengan Garuda/Samudra) | Ransel tampak pada kostum tanpa benda punggung besar |
| 9 | Beda geometri per varian untuk Penari Piring | f1/f2 tengkuluk, m1/m2 saluak | Satu bentuk untuk semua |
| 10 | Tema yang butuh mata Steven di gerbang | Lanjut dengan batas R24 §4.5 + daftar rawan §2.8: kayon abstrak di punggung, tengkuluk tanduk, Cendrawasih "kreasi tari", tanjak/passapu | Ganti konsep per kostum sebelum dibangun |

## 0. Temuan dari kode (dasar rancangan)

- **Katalog.** `skins.js`: `C = (id, name, rarity, col, desc, fx, outfit, x)` baris 44; harga hanya ada bila `outfit` tidak null. `BUNDLES` baris 170–195 sudah memuat 12 baris `kostum: true` (181–185, 187–190, 192–194). `bundles()` baris 196 menyaring `BY.get(b.char).costume`. `equipCostume` baris 344 butuh `s.costume`; aset yang tidak ada berarti `console.warn`, jadi baris dan aset harus satu commit.
- **Runtime.** `rig.js`: tulang tambahan 19–37 (`SPR_BASE`/`SPR_MAX` baris 1129, maks 19); `makeSprings` 1131, `stepSprings` 1163; `pocket` kostum ditambahkan di 1312–1317; `hidden()` 1308; `setCostume` 1335. Kostum hanya untuk karakter tunggal (pemain orang ketiga + 4 anggota panggung lobi). LOD1 kostum hanya pembuat bayangan.
- **Efek kostum.** `fxlib.js`, `killfx.js`, `shapefx.js` tidak merujuk `char_*`. "Reaksi berbentuk" kostum di R24 tidak pernah dibuat; bundel hanya menaikkan tingkat finisher (`bundleComplete`).
- **Kamera laga.** `player.js` baris 838–848: poros (0; 1,6; 0), jarak 2,6 m, geser kanan 0,6 m; FOV 75 (`main.js` baris 125) → ±180 px/m pada 720p.
- **Kamera lobi.** `lobby.js` `aim()` baris 223: anggota (Toko/Koleksi, berputar) 4,0 m FOV 34; regu 5,0–7,4 m. Skala 160–290 px/m: benda 2 cm = 3–6 px.
- **Label toko.** `skinFeatures` baris 221 memberi "Pola beranimasi" ke semua epik/legendaris. Kalimat bundel `lobby.js` baris 458 (`setDetail`) menjanjikan finisher +1 juga untuk bundel lite. Kaki tab Karakter baris 486 menjanjikan pola beranimasi dan aura.
- **Pipa.**
  - `costumes.py` `main()` baris 1095: tanpa `--only` semua `COSTUMES` dibangun.
  - `write_credits` baris 1005 menulis ulang `CREDITS.md` tiap bangun.
  - `apply_seams` baris 803 tidak punya saklar per lapisan mhclo.
  - `cull_hidden` baris 624 membuang face badan yang semua sinar setengah bolanya (14 cm) tertutup, termasuk oleh bagian buatan.
  - `costume_tex.py` `wrap_coords` baris 62: sudut keliling × R 0,17 → sambungan di garis tengah punggung; motif putus kecuali kelilingnya kelipatan bulat periode.
  - Mode `delete` hanya `'all' | 'above_hip' | 'none'` (`build_base` baris 487–493).
- **Ukuran (diukur, MB = 10⁶ B):** batik 4,28 · garuda 4,67 · gurun 2,86 · kabut 3,21 · malam 3,10 · merahputih 2,52 · ondel 4,16 · rimba 2,83 · samudra 2,58 · tenun 3,06 = 33,3 MB. GLB sudah memakai normal int8, UV uint16, bobot uint8, jadi kuantisasi posisi hanya menghemat ±15 %.
- **Mesin (diperiksa):** cache `~/.cache/senara-digital-twin` lengkap; Blender 5.2.4; `magick` ada; Pillow tidak ada di `python3` (`to_webp` jatuh ke magick); **disk 18 GiB tersisa (96 %)**; worktree lain `.wt/ronda-perabot` (8873/9373) dan `.wt/senjata-c7b` (8874/9374/9474).

## 1. Batas alur, lingkungan, perintah

**Boleh disentuh**
- `tools/blender/costumes.py`, `costume_parts.py`, `costume_tex.py`: hanya menambah fungsi atau parameter dengan bawaan = perilaku lama.
- `web/game/assets/costumes/<13 id>/` dan `CREDITS.md`.
- `web/game/skins.js`: baris baru di akhir `CHAR_SKINS` + satu baris `skinFeatures` (§6).
- Dengan izin keputusan 7: dua kalimat di `web/game/lobby.js`.

**Dilarang**
- `web/map/rig.js`, `skinfx.js`, `weapons*`, `main.js`, `player.js`, `fxlib/shapefx/fxshapes`, `GUN_SKINS`, `BUNDLES`, `royale.html`/`?v=`, `HANDOFF.md`, `characters3.py`, `mhdata.py`, folder aset 10 kostum lama, `docs/`.
- Bila ternyata butuh `rig.js`: berhenti, laporkan fungsi dan alasannya.

**Aturan tetap**
- Tanpa flag/env uji di kode game; koin lewat cuplikan `localStorage royale.profile.v1`. Tanpa DB, tanpa push/merge.
- KB = 1000 B.
- Satu Blender dan satu Chrome pada satu waktu; `cdp park` saat diam; tiap perintah peramban dibungkus `timeout`.
- **Semua keluaran antara hanya di worktree (tak terlacak) atau `.wt/_stage/kb/`**, tidak di `/tmp` atau scratch (salinan Samudra hilang saat restart, §55).

```sh
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN
W=$R/.wt/kostum-bundel; T=$R/.wt/_tools; S=$R/.wt/_shots/2026-12-04/kostum-bundel; C=~/.cache/senara-digital-twin; G=$R/.wt/_stage/kb
# integrator: git -C $R worktree add .wt/kostum-bundel -b wip/kostum-bundel main
export CDP_API=9375        # serve 8875 · cdpd 9375 · Chrome 9475 (belum dicek kosong)
nohup node $T/serve.mjs $W/web 8875 > $G/serve.log 2>&1 &
nohup node $T/cdpd.mjs 9375 9475 1280x720 1 > $G/cdpd.log 2>&1 &
# bangun (lewat kb-bangun.sh; --only WAJIB):
taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b -P $W/tools/blender/costumes.py -t 2 -- \
  --mpfb $C/mpfb-ext/x/data --assets $C/mh-assets/pack --packs $C/packs \
  --out $W/web/game/assets/costumes --work $C/work --only <id> --variants <v> --stage all [--sheet $S/sheet]
```

- Iterasi: `--variants m1 --stage all` (3–6,5 mnt di mesin bersama, diukur M3b-2). Bahan berubah → harus `all`.
- `pocket`/`hide*` saja: `--stage manifest`.
- Final: `--variants m1,f1,m2,f2 --stage all --sheet` (15–18 mnt). Bangun sebagian menimpa daftar varian `costume.json`, jadi selalu akhiri dengan empat varian.
- Kostum lama hanya boleh dibangun ke `--out $G/regresi` (uji K1).
- Pratinjau Steven (integrator): `cd bff && DB_HOST= LISTEN_ADDR=127.0.0.1:8768 WEB_DIR=../.wt/kostum-bundel/web ./bin/alsut3d-bff`.

## 2. Aturan desain bersama

### 2.1 Titik acuan pose diam (m; +X kiri, +Z depan)
Pinggul 0,98 · dada 1,28 · leher 1,55 · poros kepala 1,62 · puncak 1,85 · pusat tengkorak y ≈ 1,74 · bahu (±0,20; 1,49) · siku 1,21 · pergelangan 0,96 · lutut 0,50. Lekuk popor (−0,148; 1,54; depan) siaga dan (−0,122; 1,543) bidik (`POCKET` baris 231 + poros dada). Lengan diam lurus ke bawah di x = ±0,20.

### 2.2 Amplop geometri (wajib, diuji `kb-kamera.js` dan `kb-kapsul.js`)
- **E1 garis bidik:** Y 1,35–2,0 → X ≥ −0,34; Y 0,9–1,35 → X ≥ −0,42; di mana pun |X| ≤ 0,45.
- **E2 tinggi:** puncak ≤ 2,02 m; ornamen tipis boleh sampai 2,12 (pola kembang kelapa ondel).
- **E3 belakang:** Z ≥ −0,38.
- **E4 bahu kanan bersih:** tanpa geometri buatan dalam radius 6 cm dari lekuk popor. Tali lewat bahu kiri atau tengah. Tali kanan yang tak terhindarkan: setengah lebar ≤ 1,6 cm, angkat ≤ 8 mm, lalu ukur `lekuk_ukur.js` dan setel `pocket` naik 0,5 cm per langkah (maks 0,03).
- **E5 pipi kanan:** di kotak x −0,14…−0,04, y 1,60–1,76, z ≥ 0,02 tidak ada yang menonjol > 1 cm dari pipi (pelajaran SMG masuk pipi ondel).
- **E6 lengan payung:** lengan naik lewat |x| ≈ 0,28 pada y 1,74 (`Rig.pose` baris 364) → tepi topi ≤ 0,22 m dari sumbu kepala.
- **E7 pinggul:** benda gantung di samping-belakang (|x| ≥ 0,12 dan z ≤ −0,08), tidak di depan paha atau selangkangan.
- **E8 tiarap:** benda dada menonjol ≤ 6 cm.
- **E9 kepala vs benda kaku-dada:** saat bidik ke atas kepala berputar ±0,27 rad terhadap dada (baris 342–343) → benda kaku-dada ≥ 5 cm di belakang tengkorak dan ≥ 8 cm di bawah tepi belakang topi.
- **E10 ayun lengan tanpa senjata** (siku mundur sampai z ≈ −0,22 pada y 1,2–1,35): benda punggung di tinggi itu |x| ≤ 0,14, atau z ≤ −0,26.

### 2.3 Skala baca
- Ciri siluet ≥ 10 cm; detail ≥ 6 cm; elemen motif ≥ 2,5 cm; garis/kawat/bilah ≥ 8 mm.
- Kesan kostum tidak boleh dibawa pola halus. Dua keluhan nyata: "pola Kayon dari jauh tampak bintik emas" dan "Perak terbaca hitam bertekstur abu".

### 2.4 Kepala
- Tutup kepala selalu menutup ubun-ubun dengan geometri (`skull_shell`). Ikat kepala terbuka + kulit kepala dicat terbaca botak (lembar tenun 26 Nov).
- `hairline` hanya untuk cambang dan tengkuk.

### 2.5 Punggung
- `hidePack: True` untuk semua.
- Benda punggung menempel ≤ 8 mm (pelat dudukan mengikuti lengkung) **atau** berjarak ≥ 4 cm. Jarak 1–3 cm dilarang (lihat `cull_hidden`).
- Tali tebal di kiri.

### 2.6 Motif dan bahan
- Motif melingkar di lapisan mhclo memakai `wrap_int` baru (jumlah periode bulat).
- Benda ≥ 10×8 cm harus dua nada dan tidak persegi (pelajaran tas kabut).
- `seams=True` hanya untuk bahan polos.
- Lembar tipis dua warna = dua `Mesh`.
- Bagian berlubang: `tris` = jumlah segitiga asli (tanpa decimate).

### 2.7 Batas budaya (R24 §4.5 tetap berlaku)
- Tanpa simbol agama, bendera, lambang negara, merek; tanpa wajah Kala/hewan/gapura pada gunungan.
- Maung = kain bermotif (tanpa kepala, cakar, ekor).
- Cendrawasih = kreasi tari (tanpa busana adat Papua, lukis tubuh, koteka; bukan enggang/perisai Dayak).
- Tanjak, passapu, kuluk, saluak, tengkuluk polos tanpa lambang.
- Tanpa tambahan kumis, janggut, atau ciri wajah (bukan karikatur).

### 2.8 Daftar rawan salah baca (diperiksa di tiap gerbang)
1. Tidak ada bola/elipsoid ≥ 1,5 cm bertali di daerah mulut (regulator Samudra).
2. Tidak ada balok gelap mendatar sempit di bawah hidung (masker "kumis").
3. Benda kotak tanpa dua nada/tutup/tali = "kotak gelap".
4. Benda memanjang tidak menonjol ke depan dari garis tengah pinggul.
5. Dua cakram sejajar di bokong → piring ditumpuk serong di pinggang belakang.
6. Tengkuluk = kain lebar berujung tumpul, bukan tanduk runcing.
7. Ekor manta menempel di ujung jubah, bukan di tulang ekor.
8. Rangka layangan bersilang tidak boleh terlihat sebagai salib tegak: rangka di sisi dalam, panel miring.
9. Kerah kipas tidak membentuk cakram di belakang kepala (halo).
10. Panel gebyok mengikuti lengkung punggung, bukan pintu datar.
11. Sirip kepala manta pendek dan melengkung ke depan-bawah, bukan telinga hewan.
12. Bilah bulu padat tidak boleh seragam (terbaca sisik): tiga lapis, panjang dan lengkung beragam.

### 2.9 Kelas mutu (syarat memasang baris katalog)
- **Langka:** ≥ 3 ciri siluet, ≥ 1 terbaca dari belakang.
- **Epik:** ≥ 4 ciri, ≥ 2 dari belakang, ≥ 1 kelompok pegas yang terlihat bergerak saat lari, tutup kepala atau benda punggung yang tidak dimiliki kostum lain.
- **Legendaris:** ≥ 5 ciri, ≥ 2 dari belakang; benda punggung khas ≥ 0,25 m² proyeksi belakang; ≥ 3 kelompok pegas terlihat; ≥ 3 bahan berbeda kilap; ornamen ≥ 3 cm berupa geometri; sasaran beda terhadap Garuda dan tetangganya tercapai; penilaian tertulis "layak 4000 karena…".
- Gagal → baris katalog tidak dipasang, bundel tetap tersembunyi, laporkan.

## 3. Gelombang

| Gelombang | Kostum | Bundel yang muncul | Perkiraan MB | Berhenti |
|---|---|---|---|---|
| K0–K1 | alat, garis dasar, pustaka | tidak ada | 0 | lapor singkat |
| **G1** | `char_maung`, `char_angklung` | `set_maung`, `set_angklung` (9 → 11) | ±6,9 | **GERBANG 1, menunggu Steven** |
| G2 | `char_ranger`, `char_layang`, `char_piring`, `char_gebyok` | `set_komodo`, `set_layang`, `set_piring`, `set_jepara` (→ 15) | ±14,1 | lembar gerbang 2 |
| G3 | `char_perak`, `char_kawah`, `char_saudagar` | `set_perak`, `set_ijen` (→ 17) | ±10,6 | lembar gerbang 3 |
| G4 | `char_nakhoda` → lembar legendaris → `char_cendrawasih`, `char_punggawa`, `char_manta` | `set_phinisi`, `set_cendrawasih`, `set_kayon`, `set_samudra` (→ 21) | ±16,5 | gerbang 4 |

- Maung mewakili kelas kain + kulit terbuka + bahu telanjang.
- Angklung mewakili kelas benda punggung + topi lebar. Pelajarannya dipakai layangan, karung, tabung, spar, kayon, dan jubah.
- Catatan gerbang 1 diterapkan ke perintis sebelum G2.
- Bila waktu habis, berhenti di batas kostum.

## 4. Pustaka bersama (K1; tiap fungsi dibuat di gelombang yang pertama memakainya)

**`costumes.py`**
- `build_base`: mode `delete=('above_y', y)`. Kulit di bawah kelim celana pendek atau 3/4 dipertahankan.
- `apply_seams`: lewati lapisan ber-`spec['seams'] is False`.
- `write_credits`: kalimat daftar bagian buatan diperbarui di penutup.

**`costume_parts.py`, parameter baru (bawaan = perilaku lama)**
- `jarik(..., follow=('thigh','shin'))` baris 354.
- `dodot(..., n=8)` baris 835.
- `selempang_polos(..., w=0.045)` baris 1600.
- `goggle(..., dy=0.0)` baris 1479.
- `manset_tangan(..., flare=0.0)` baris 1378.

**`costume_parts.py`, fungsi bersama baru**
- `tutup_kepala(B, t, brim)`: pembungkus `skull_shell` untuk iket, bandana, tanjak, passapu, kuluk, saluak, tengkuluk, kopiah.
- `rompi_hull(B, mat, mat_lis, y0, y1, buka, leher, potong_kanan)`: pola `plate_carrier` baris 564, bobot `('skin',)`.
- `dudukan_punggung(B, mat_pelat, mat_tali, y0, y1, hw, tali)`: generalisasi pelat + tali `tabung_bcd` baris 1681; tali kanan tipis.
- `pelat_tungkai(B, mat, mat_tali, bone, side, y0, y1, arc)`: turunan `gaiter` baris 1424 untuk lengan bawah, betis, paha (balut = arc 360°).
- `gantung(B, name, parent, pts, **pegas)`: `add_chain` + `chain_w`.

**`costume_tex.py`**
- `wrap_int(ctx, period, R=0.17)` dengan assert jumlah periode bulat.
- Bahan baru didaftarkan ke `MATS` saat dipakai: `loreng_maung`, `anyam`, `bambu`, `sisik`, `blok`, `songket`, `porselen`, `ukir`, `filigri`, `foil`, `tali`, `surai`, `lurik`, `tatah`, `manta`.

**Uji regresi K1**
- Dengan skrip main: bangun `char_garuda m1` (dodot), `char_gurun m1` (goggle, gaiter), `char_merahputih m1` (selempang_polos, manset) ke `$G/regresi/A`.
- Sesudah K1, bangun ke `$G/regresi/B`.
- Lulus bila GLB dan tiga WebP A = B byte-identik (`shasum`).
- Bila A sendiri byte-identik dengan aset repo, gelombang berikut cukup dibandingkan ke repo.

## 5. Lembar per kostum

Semua: `hideHelmet`, `hideVest`, `hidePack`, `hideHair` True; tanpa `grip`; LOD1 ≤ 6.500 (legendaris 7.000); `far` = palet katalog. "Target" = jumlah jatah; "batas" = ambang lulus.

### 5.1 `char_maung`: Pendekar Maung · epik · satwa · `set_maung` (G1)
- **Ciri (4):** iket berpucuk + simpul berekor; mantel kain loreng di bahu KIRI dengan juntai punggung sampai pinggul; sarung loreng pendek di atas pangsi hitam 3/4; lengan dan betis telanjang berbalut kain.
- **Lapisan:** `PK:rehmanpolanski_viking_pants` `cut=0.30`, `delete=('above_y', 0.33)`, `cloth('#17130f')`, 1.500. Cadangan `SYS:male_casualsuit01 keep='pants'`. Tanpa atasan mhclo, tanpa sepatu.
- **BL baru:**
  - `iket` (tutup penuh + lipatan segitiga depan-kiri + simpul, ekor 1×1);
  - `rompi_hull` tertutup, leher y ≥ 1,44 untuk semua varian, kancing tali;
  - `mantel_bahu` (turunan `selendang` baris 1978: lebar 12 cm di bahu, panel punggung 22 cm sampai y 0,98, ujung depan berhenti di y 1,22, rantai 1×2);
  - balut lengan bawah ×2 dan pergelangan kaki ×2 (`pelat_tungkai`).
- **Pakai ulang:** `jarik(y_top=1.045, y_hem=0.60, n=6, seg_ys=[0.95,0.78,0.61], follow=('thigh','thigh'), off=0.022)`, `stagen`.
- **Tekstur:** baru `loreng_maung` (belang 2,5–5 cm tak beraturan, jingga `#d9731f` dominan, hitam, kelim gading, tenun terlihat). Lama `cloth`.
- **Pegas:** sarung 12 + mantel 2 + iket 1 = 15.
- **Meta:** `glove=None`, `hairline=(0.034,0.03)`, `seams=False`, `texq=78`, `pocket` awal None (perkiraan butuh (0; 0,02–0,025) seperti Rimba karena bahu kanan telanjang). Izin hijau `kepala,leher,lengan,kaki`.
- **Risiko:** bahu kanan tipis → tembus bidik f1/f2; tepi lubang lengan rompi vs lengan (kapsul); sarung pendek vs paha saat lari/jongkok; ujung depan mantel masuk senjata siaga.
- **Anggaran:** target ±15,1 rb / batas 17 rb; ±3,6 MB.

### 5.2 `char_angklung`: Mang Angklung · epik · panggung · `set_angklung` (G1)
- **Ciri (4):** dudukuy cetok (kerucut anyam Ø 44 cm, miring ke belakang 12°, dua lapis, tali dagu); rak tiga angklung di punggung (bingkai bambu y 1,02–1,56, |x| ≤ 0,14, z ≤ −0,16; tiap angklung dua tabung berpotongan serong, berayun); kampret putih + rompi anyam pendek terbuka; komprang hitam 3/4 + sarung poleng nila di pinggang dengan ujung menjuntai kiri.
- **Lapisan:** `PK:rehmanpolanski_viking_tunic` (cadangan `male_casualsuit01 keep='top'`) `cloth('#efe9dc', weave=0.008)` 2.600; celana seperti 5.1.
- **BL baru:** `dudukuy`; `rak_angklung` di atas `dudukan_punggung`; `sarung_sampir` (lingkar pinggang 12 cm + ujung 1×2).
- **Pakai ulang:** `rompi_hull(buka=0.08)`, `sandal`, `gelang` (bahan rotan).
- **Tekstur:** baru `anyam`, `bambu` (ruas berbuku tiap 11 cm). Lama `poleng` (`c1 '#1d2a5a'`, `cell 0.03`), `cloth`.
- **Pegas:** 3 angklung × 1 + ujung sarung 2 = 5.
- **Meta:** `glove=None`, `seams=True`, `thumbcam=(1.36,1.25)`, `pocket` None lalu ukur (tali kanan rak). Izin hijau `kepala,leher,pergelangan,kaki`.
- **Risiko:** tepi topi vs optik tinggi saat bidik ke bawah (baris `bidikB` sniper/dmr); topi vs lengan payung (≤ 3 cm); tabung masuk punggung saat lari (batas sudut 22°); rak jadi "kotak gelap" → bambu kuning berbuku + tiga kelompok terpisah.
- **Anggaran:** ±14,5 rb / 17 rb; ±3,3 MB.

### 5.3 `char_ranger`: Ranger Komodo · langka · satwa · `set_komodo` (G2)
- **Ciri (4):** topi lapangan tepi datar kaku (tanpa daun) + penutup tengkuk berayun; celana pendek, lutut telanjang, gaiter + bot; tongkat cagak 1,25 m menyilang punggung dari pinggul kanan-bawah ke atas bahu KIRI (dua cabang 12 cm) pada sling kulit; pelindung sisik di lengan bawah kiri dan kedua tulang kering.
- **Lapisan:** `SYS:male_casualsuit06 keep='top'` `cloth('#b3a47c')` 2.200; `SYS:male_casualsuit04 keep='pants'` `cut=0.56`, `delete=('above_y',0.58)` `cloth('#6b6b45')` 1.200; `SYS:shoes03`.
- **BL baru:** `topi_ranger` (turunan `topi_rimba` baris 1837); `penutup_tengkuk` (1×2, induk kepala); `tongkat_cagak` + sling (`_sash_loop`); `botol_minum` (superelips dua nada).
- **Pakai ulang:** `gaiter` ×2, `belt_pockets`, `pelat_tungkai` ×3.
- **Tekstur:** baru `sisik` (manik 1,1 cm abu-zaitun, sesekali kuning). Lama `cloth`, `leather`, `wood`.
- **Pegas:** 2.
- **Meta:** `glove=None`, `seams=True`, `hairline`, `pocket` perkiraan (0; 0,02). Izin hijau `kepala,leher,lengan,kaki`.
- **Risiko:** kembar dengan Rimba dan Gurun (uji beda wajib tiga tampak); pangkal tongkat vs lengan kanan berayun (pindah ke z −0,16, x −0,14).
- **Anggaran:** ±13,7 rb / 16 rb; ±3,0 MB.

### 5.4 `char_layang`: Pelayang · epik · panggung · `set_layang` (G2)
- **Ciri (4):** layangan besar di punggung (belah ketupat berbusur 0,78 × 0,62 m, terlebar di y 1,56, menyempit ke ujung bawah y 1,08, panel miring merah/kuning/biru/putih, 5–9 cm dari punggung, atas condong ke belakang 8°); tiga ekor pita 0,75 m sampai betis; bandana penuh + goggle di dahi; jaket panel warna + celana pendek di atas legging + gulungan benang di pinggul kiri-belakang.
- **Lapisan:** `SYS:male_casualsuit05 keep='top'` `blok(...)` 3.000; `keep='pants'` `cloth('#1a2030')` 1.600; `SYS:shoes02`.
- **BL baru:** `bandana` (ekor 1×1); `layangan` (dua lapis, rangka di sisi dalam, `prio` 0,5 untuk sisi dalam); `ekor_pita` (3 rantai × 3 ruas, `stiff 16, damp 2.2, slack 0.09, limit 50`); `celana_pendek` (turunan `jarik_dalam`); `gulungan_benang`.
- **Pakai ulang:** `goggle(dy=+0.055)`, `dudukan_punggung(tali='LR')`.
- **Tekstur:** baru `blok` (blok warna datar + jahitan putih + kisi ripstop).
- **Pegas:** 9 + 1 = 10.
- **Meta:** `glove=None`, `seams=True`, `pocket` None. Izin hijau `kepala,leher,pergelangan`.
- **Risiko:** tepi layangan vs siku berayun (E10); salib (rawan 8); layangan vs kepala saat bidik ke atas (E9); layangan menembus sandaran mobil (kelas yang sama dengan sayap Garuda).
- **Anggaran:** ±14,0 rb / 17 rb; ±3,3 MB.

### 5.5 `char_piring`: Penari Piring · epik · panggung · `set_piring` (G2)
- **Ciri (5):** tutup kepala per varian (`B.var['key'][0]`): f tengkuluk dua ujung kain tumpul bentang 0,34 m, m saluak berlipat bertingkat; baju kurung lembayung bertepi sulam emas; sesamping songket selutut-atas; salempang songket bahu KIRI dengan ujung menjuntai; dua piring porselen Ø 19 cm bertumpuk serong di pinggang belakang (y ≥ 1,06) dalam ikatan kain; kaki telanjang.
- **Lapisan:** `PK:rehmanpolanski_viking_tunic` (cadangan `PK:donitz_monk_robe` `cut=0.80`, `drop=(1.2,0.45)`, `cuff`, `sleeve=0.8`) `satin('#5a2a6e', rough=0.9, border=…)` 3.200; `viking_pants` hitam 1.600.
- **BL baru:** `tengkuluk`, `saluak`, `piring_sabuk`.
- **Pakai ulang:** `jarik(y_top=1.04, y_hem=0.50, n=6, seg_ys=[0.95,0.74,0.51], follow=('thigh','thigh'), off=0.035)`, `stagen` (cawek), `selempang_polos`.
- **Tekstur:** baru `songket` (belah ketupat/bintang emas ≥ 3 cm di atas marun, `wrap_int`), `porselen` (medali kobalt 8 kelopak + lis emas).
- **Pegas:** 12 + 2 = 14.
- **Meta:** `glove=None`, `seams=False`, `texq=76`, `hairline` (m), `thumbcam=(1.32,1.2)`. Izin hijau `kepala,leher,pergelangan,kaki`.
- **Risiko:** rawan 5 dan 6; kembar Ondel (jubah bermotif emas); kedip `skirt_rig`; bentuk tunik belum dilihat.
- **Anggaran:** ±15,3 rb / 17 rb; ±4,0 MB.

### 5.6 `char_gebyok`: Zirah Gebyok · epik · kriya · `set_jepara` (G2)
- **Ciri (5):** ikat kepala linen penuh + jamang ukir kecil + visor kayu kerawang (dua bukaan mata sungguhan, bilah ≥ 8 mm, bukan wajah); pelat dada jati berukir dengan potongan di sudut kanan-atas untuk popor (x < −0,07 turun ke y 1,36); pauldron KIRI dua lapis (kanan kecil di belakang garis bahu); panel gebyok punggung mengikuti lengkung + mahkota kerawang y 1,48–1,66 condong ke belakang; pelindung betis dan lengan bawah kayu.
- **Lapisan:** `SYS:male_casualsuit01` utuh `cloth('#d9cfb8', weave=0.012)` 3.400; `SYS:shoes03` kulit gelap.
- **BL baru:** `visor_kerawang` (turunan `goggle`), `jamang_ukir`, `pelat_dada`, `panel_gebyok`, `pauldron`.
- **Pakai ulang:** `pelat_tungkai` ×4, `stagen`.
- **Tekstur:** baru `ukir` (relief sulur-daun: daun 4–5 cm, periode 11 cm, celah gelap, kilap lilin di puncak lewat kekasaran).
- **Pegas:** ekor ikat kepala 1 + rumbai sabuk 2 = 3.
- **Meta:** `glove='#4a2f18'`, `glove_fore=True`, `seams=True`, `pocket` None lalu ukur. Izin hijau `kepala,leher`.
- **Risiko:** sudut bawah bantalan popor vs tepi pelat; rawan 10; pelat kaku saat jongkok/tiarap; kembar Garuda (zirah) dan Batik (cokelat).
- **Anggaran:** ±15,5 rb / 17 rb; ±3,8 MB.

### 5.7 `char_perak`: Perak Kotagede · epik · kriya · `set_perak` (G3)
- **Ciri (5):** kerah kipas perak tegak di tengkuk (9 bilah berlekuk besar, lebar 0,36, puncak y ≤ 1,74, condong ke belakang 20°); kopiah beludru rendah + jamang perak berpuncak 6,5 cm; beskap hitam + bros filigri 3D + rantai saku; sarung pendek bergaris perak tebal (y 1,04 → 0,72) + timang perak; manset perak.
- **Lapisan:** `SYS:male_elegantsuit01` `satin('#121214', rough=0.6, border manset perak)` `pre=9000`, 4.800; `SYS:shoes01`.
- **BL baru:** `kopiah` (lebih rendah dari `peci`), `jamang_filigri`, `kerah_kipas` (kaku-dada), `bros_filigri`, `rantai_saku`.
- **Pakai ulang:** `jarik(y_hem=0.72, seg_ys=[0.96,0.84,0.73], follow=('thigh','thigh'))`, `stagen`, kancing (potongan dari `kacu`).
- **Tekstur:** baru `filigri` (bentuk daun perak 6–8 cm dengan relief kawat di dalamnya, **tutupan perak ≥ 50 %, logam 1, kasar 0,25**; garis sarung ≥ 1,2 cm).
- **Pegas:** 12.
- **Meta:** `glove=None`, `seams=True`, `hairline`. Izin hijau `kepala,leher,pergelangan`.
- **Risiko:** kembar Malam (hitam) dan Merah Putih (lapisan jas yang sama): perlu ≥ 30 % piksel perak terang; kipas vs kepala saat bidik ke atas; rawan 9; lubang renda kecil beralias → lekuk tepi besar, lubang ≥ 2 cm atau tanpa lubang.
- **Anggaran:** ±15,4 rb / 17 rb; ±3,7 MB.

### 5.8 `char_kawah`: Penjaga Kawah · epik · alam · `set_ijen` (G3)
- **Ciri (5):** helm tepi penuh (r ≤ 0,19) + pelindung muka penuh kaca ambar-gelap yang memeluk pipi + lampu kepala berlensa biru muda + tirai tengkuk; baju tahan panas perak berkuilt + gauntlet + spat; tabung gas kobalt mendatar di pinggang belakang; gulungan selang jingga-hitam (3 lilit, Ø 26 cm) di punggung kiri-atas + nozel berayun; kantong jaring berisi bongkah belerang kuning; noda belerang di manset, lutut, bot. **Tanpa lidah api**: tema biru dibawa cat kobalt dan lensa.
- **Lapisan:** `SYS:male_casualsuit02` (atas + bawah) `foil(...)` 4.200; `SYS:shoes03` karet.
- **BL baru:** `helm_tepi` (turunan `helm_m1`), `visor_muka`, `lampu_kepala`, `tabung_gas` (turunan `matras`), `gulungan_selang`, `kantong_belerang`.
- **Pakai ulang:** `penutup_tengkuk`, `manset_tangan(flare=…)`, `gaiter` ×2, `dudukan_punggung`.
- **Tekstur:** baru `foil` (logam 0,85, kasar ≥ 0,38, kuilt wajik 7 cm, noda kuning non-logam). Lama `rubber`, `flat`.
- **Pegas:** tirai 2 + nozel 2 = 4.
- **Meta:** `glove='#b9bec4'`, `glove_fore=True`, `head_tris=(1200,450)`, `seams=False`, `pocket` None lalu ukur. Izin hijau: tidak ada (isi argumen dengan kata yang bukan kategori).
- **Risiko:** kembar Samudra (wajah tertutup + tabung) dan Kabut (lapisan sama); visor vs senjata saat bidik (E5); foil memutih di matahari; rawan 3.
- **Anggaran:** ±14,5 rb / 17 rb; ±3,4 MB.

### 5.9 `char_saudagar`: Saudagar Rempah · usul langka · bahari · tanpa bundel (G3)
- **Ciri (4):** tanjak berpucuk miring kiri; rompi panjang terbuka merah fuli bertepi kunyit di atas kemeja lengan lebar kunyit; celana lebar cokelat pala + sabuk kain berujung menjuntai; karung goni membulat bertelinga simpul di punggung + ikatan enam batang kayu manis melintang di atasnya; untaian pala (9 butir Ø 2,6 cm, kaku) di dada.
- **Lapisan:** `viking_tunic` `cloth('#d9a02a')` 2.800; `viking_pants` `cloth('#5a3a22')` 1.600; `PK:toigo_mj_cloth_shoes` (cadangan `selop`).
- **BL baru:** `tanjak`, `rompi_panjang` (`rompi_hull` y 0,72–1,47 + 2 rantai × 2 di panel belakang), `untaian_pala`, `karung` (superelips, tali silang, pita stensil garis tanpa huruf), `kayu_manis`.
- **Pakai ulang:** `stagen` + `gantung`, `dudukan_punggung`.
- **Tekstur:** lama `goni`, `satin`, `cloth`, `wood`. Tanpa bahan baru.
- **Pegas:** 4 + 2 = 6.
- **Meta:** `glove=None`, `seams=True`, `hairline`. Izin hijau `kepala,leher,pergelangan`.
- **Risiko:** karikatur (§2.7); rawan 3; lebar karung vs lengan (E10); tali kanan.
- **Anggaran:** ±14,8 rb / 16 rb; ±3,5 MB.

### 5.10 `char_nakhoda`: Nakhoda Phinisi · legendaris · bahari · `set_phinisi` (G4, perintis legendaris)
- **Ciri (6):** passapu berujung runcing depan-kiri; jas krem terbuka berkancing kuningan + kemeja gading (kerah dan kelepak 3D); gulungan tali tambang empat lilit menyilang bahu KIRI → pinggul kanan, sekaligus sling spar; sarung kotak merah selutut-atas; di punggung spar jati 1,10 m dari pinggul kanan ke atas bahu kiri (puncak y ≤ 1,97, x +0,19…+0,24, z ≤ −0,24 di tinggi kepala) dengan layar kanvas tergulung terikat enam simpul, sudut layar menjuntai, katrol kuningan + ujung tali; teropong kuningan di pinggul kiri-belakang. Tanpa panji atau bendera.
- **Lapisan:** `SYS:male_casualsuit05 keep='top'` `cloth('#e2d6b8', weave=0.012, accent kemeja gading di tengah dada)` 3.000; `SYS:male_casualsuit01 keep='pants'` krem 1.600; `SYS:shoes03` kulit.
- **BL baru:** `passapu`, `kerah_kelepak`, `tali_silang` (4 tube berpilin, menonjol ≤ 3 cm di dada, `surface_w`), `layar_gulung` (spar + gulungan + ikatan + sudut layar 1×2 + katrol + tali 1×2), `teropong`.
- **Pakai ulang:** `jarik(y_hem=0.50, follow=('thigh','thigh'))` bahan `poleng(c1 '#8e1017', cell 0.045)`, `stagen`, kancing.
- **Tekstur:** baru `tali` (pilinan). Lama `cloth`, `wood`, `gold(tint kuningan)`, `poleng`.
- **Pegas:** sarung 12 + sudut layar 2 + tali 2 + ekor passapu 1 = 17.
- **Meta:** `glove=None`, `seams=True`, `texq=80`, `thumbcam=(1.36,1.25)`. Izin hijau `kepala,leher,pergelangan`.
- **Risiko:** kembar Merah Putih (jas terang + diagonal merah); tali silang vs senjata siaga; spar vs kepala/topi.
- **Calon mech:** layar terbuka dari gulungan.
- **Anggaran:** ±17,4 rb / 19 rb; ±4,2 MB.

### 5.11 `char_cendrawasih`: Penari Cendrawasih · legendaris · satwa · `set_cendrawasih` (G4)
- **Ciri (6):** mahkota bulu rapat menutup ubun-ubun + pita zamrud + tiga kawat tegak berkeping (pegas); kerah zamrud lebar (bulat, bukan perisai) + rompi marun tertutup di atas badan marun; epolet surai KIRI besar (kanan kecil di belakang garis bahu); **kaskade surai punggung asimetris** (tiga lapis bilah 0,25–0,75 m, kuning jenuh → putih hanya di ujung, naik dari pinggang belakang lalu jatuh ke belakang-kiri; puncak busur y ≤ 1,62, Z ≥ −0,38, |x| ≤ 0,36); apron depan pendek bertepi emas; gelang kaki bulu.
- **Lapisan:** `PK:matcreator_mc-bodysuit-2021` `pre=12000` `satin('#6a1422', rough=0.6)` 3.000.
- **BL baru:** `mahkota_bulu` (pola `jambul` baris 739 + `kembang_kelapa` baris 1088), `gorget`, `epolet_surai`, `kaskade_surai` (4 rantai × 2, bobot `chain_w`; ±36 bilah + 6 kawat berkeping; kerapatan boleh dinaikkan sampai 2,4 rb segitiga), `apron_depan` (1×2), `gelang_kaki_bulu`.
- **Pakai ulang:** `rompi_hull`, `stagen` (emas), `gelang`.
- **Tekstur:** baru `surai` (**non-logam**, kasar 0,55, barbula sepanjang q.v), zamrud = `flat('#0f8a5a', rough=0.18, metal=0.6)`.
- **Pegas:** 3 + 8 + 2 + 1 = 14.
- **Meta:** `glove='#6a1422'`, `seams=False`, `texq=80`, `hairline`. Izin hijau `kepala,leher` (+ `kaki` bila bodysuit tidak menutup kaki).
- **Risiko:** **"mirip Garuda"** (keluhan nyata pada efek senjatanya) → tanpa kipas radial simetris, tanpa emas logam, tanpa helm; sasaran beda vs Garuda (1 − IoU) ≥ 0,20 dan ΔE ≥ 25 di tiga tampak; rawan 12; kaskade vs kaki saat lari/jongkok/mobil.
- **Calon mech:** kaskade terangkat.
- **Anggaran:** ±16,5 rb / 19 rb; ±4,0 MB.

### 5.12 `char_punggawa`: Punggawa Kelir · legendaris · panggung · `set_kayon` (G4)
- **Ciri (6):** kuluk hitam tinggi 13 cm berlis emas; surjan lurik cokelat-nila + selempang kain kelir putih lebar 13 cm (bahu KIRI); dodot pendek nila bertepi emas di atas celana panji selutut bermanset emas, betis telanjang, selop; **kayon 1,08 m** di punggung; lentera blencong kuningan berkaca ambar di pinggul kiri-belakang pada rantai. Tanpa emisi: kaca ambar mengilap saja.
- **Kayon:** lembar daun gunungan 0,86 m (lebar maks 0,44 di sepertiga bawah, lancip ke pucuk) + gapit 0,22 m di bawah; hitam bertepi emas tebal r 5 mm; **delapan lubang berbentuk daun ≥ 6×3 cm** + sulur emas ≥ 8 mm; condong ke belakang 12° dan ke kiri 9° → pucuk ±(+0,15; 1,87; −0,35).
- **Lapisan:** `SYS:male_casualsuit01 keep='top'` `lurik(...)` 3.000; `keep='pants'` `cut=0.47`, `delete=('above_y',0.49)` hitam + pita emas 1.100.
- **BL baru:** `kuluk` (turunan `peci` baris 1580), `kayon` (dua lapis, `mask` lubang, tepi tube, gapit; **1 rantai × 1** berbobot penuh di atas 12 cm dari dasar: `stiff 30, damp 4, grav 0.05, slack 0.035, limit 8`), `lentera` (heksagonal 7×11 cm, rantai 1×2 induk pinggul).
- **Pakai ulang:** `dodot(y_low=0.60, n=6)`, `selempang_polos(w=0.065)`, `stagen`, `selop`.
- **Tekstur:** baru `lurik` (garis tegak 0,9–2,2 cm, periode 6,4 cm, `wrap_int`), `tatah` (hitam doff + emas tebal).
- **Pegas:** 12 + 1 + 2 + 2 = 17.
- **Meta:** `glove=None`, `seams=False`, `texq=78`, `hairline`, `thumbcam=(1.38,1.3)`. Izin hijau `kepala,leher,pergelangan,kaki`.
- **Risiko:** kembar Batik (tutup kepala Jawa + kemeja + kain + cokelat) → uji beda tiga tampak; kayon vs kepala/kuluk; kayon menembus sandaran dan atap kendaraan; lentera vs tangan kiri berayun; "bintik emas".
- **Calon mech:** kayon naik dan berkibar.
- **Anggaran:** ±16,2 rb / 19 rb; ±4,4 MB.

### 5.13 `char_manta`: Pari Manta · legendaris · bahari · `set_samudra` (G4)
- **Ciri (6):** tudung selam ramping + dua sirip kepala melengkung ke depan-bawah (kanan tidak turun di bawah y 1,78 di depan pipi) + kacamata renang kecil, wajah bawah terbuka, tanpa regulator dan tanpa masker lebar; wetsuit nila tua berperut putih + bintik putih-cyan (cat) di bahu/punggung; pelat pektoral, pauldron KIRI, pelat paha; **jubah sayap terlipat**: belah ketupat bahu (±0,24; 1,50) → ujung sayap (±0,38; 1,14) → ekor jubah (0; 0,52), sayap menyapu ke belakang (z ≤ −0,26 di |x| ≥ 0,18), atas nila berbintik, bawah putih, tepi depan menebal; ekor cambuk tipis dari ujung jubah sampai betis; sirip betis terlipat.
- **Lapisan:** `PK:matcreator_mc-skinsuit_2022` `pre=10000` `manta(...)` 4.200; `PK:culturalibre_hero-heroine_hood_1` 900; `PK:culturalibre_hero_boots_3` `offset=0.005` 1.000.
- **BL baru:** `sirip_kepala`, `pelat_pektoral` (kanan lebih kecil, di bawah y 1,44), `jubah_manta` (dua lapis + tepi; bobot tengah-atas = badan; sayap kiri/kanan 2×2 ruas `stiff 28, damp 4, grav 0.3, slack 0.04, limit 14`; ekor jubah 2; ekor cambuk 3), `sirip_betis`.
- **Pakai ulang:** `tudung_tutup`, `kerah_leher`, `goggle(hw=0.062, hh=0.016, depth=0.012)`, `pauldron`, `pelat_tungkai` (paha).
- **Tekstur:** baru `manta` (punggung gelap/perut terang menurut normal dan posisi, bintik Ø 2–3,5 cm jarang).
- **Pegas:** 4 + 2 + 3 = 9.
- **Meta:** `glove='#0c1430'`, `glove_fore=True`, `skin_cut=[(1.77,2.0,0.2,-0.2)]`, `head_tris=(2000,600)`, `seams=False`. Izin hijau `wajah`.
- **Risiko:** **kembar Samudra** (tiga lapisan sama) → sasaran (1 − IoU) ≥ 0,20 atau ΔE ≥ 25 di tiga tampak; jubah vs siku berayun (E10); rawan 7 dan 11.
- **Calon mech:** bentang sayap. Bentang penuh 1,6 m melanggar E1, jadi alur mech perlu logika sembunyi dekat kamera.
- **Anggaran:** ±16,5 rb / 19 rb; ±3,9 MB.

## 6. Katalog dan teks toko (`web/game/skins.js`, `lobby.js`)

- Baris baru di akhir `CHAR_SKINS` (sesudah `char_reaktor` baris 79–80), **satu baris per commit bersama asetnya**; baris hanya dipasang bila §2.9 lulus.
- `fx` selalu 0. `outfit` = cadangan palet + warna lengan orang pertama (`applyEquipped` baris 367).
- `glove '#c68c66'` = tangan telanjang; cek di FP.
- Deskripsi hanya menyebut yang ada di model.

```js
  // ---- Kostum bundel Skin v2 (rancangan 2026-12-04): kostum bermodel; fx 0 = cadangan palet polos, lengan orang pertama polos ----
  C('char_maung', 'Pendekar Maung', 'epik', 'satwa', 'Iket, rompi pangsi hitam, mantel kain loreng jingga di bahu kiri, dan sarung loreng pendek di atas pangsi; lengan dan betis berbalut kain.', 0,
    { shirt: '#17130f', sleeve: '#d9731f', pants: '#17130f', glove: '#c68c66', cuff: '#ead9b8', inner: '#ead9b8', gear: '#3a2416', pack: '#d9731f' }, { costume: true, spring: true }),
  C('char_angklung', 'Mang Angklung', 'epik', 'panggung', 'Dudukuy cetok lebar, kampret putih berompi anyam, komprang hitam bersarung poleng nila, dan rak tiga angklung bambu yang berayun di punggung.', 0,
    { shirt: '#efe9dc', sleeve: '#efe9dc', pants: '#15130f', glove: '#c68c66', cuff: '#d9c24a', inner: '#b99a55', gear: '#b99a55', pack: '#d9c24a' }, { costume: true, spring: true }),
  C('char_ranger', 'Ranger Komodo', 'langka', 'satwa', 'Topi lapangan bertepi datar dengan penutup tengkuk, kemeja khaki, celana pendek dan gaiter, pelindung bersisik manik, dan tongkat cagak di punggung.', 0,
    { shirt: '#b3a47c', sleeve: '#b3a47c', pants: '#6b6b45', glove: '#c68c66', cuff: '#8f9470', inner: '#8f9470', gear: '#6b6b45', pack: '#5a5038' }, { costume: true, spring: true }),
  C('char_layang', 'Pelayang', 'epik', 'panggung', 'Jaket panel merah, kuning, dan biru, bandana dengan goggle di dahi, dan layangan besar di punggung dengan tiga ekor pita panjang yang berkibar.', 0,
    { shirt: '#e8372c', sleeve: '#1f5fd0', pants: '#1a2030', glove: '#c68c66', cuff: '#ffc83a', inner: '#f2efe6', gear: '#ffc83a', pack: '#e8372c' }, { costume: true, spring: true }),
  C('char_piring', 'Penari Piring', 'epik', 'panggung', 'Baju kurung lembayung bersulam emas, sesamping dan salempang songket, tutup kepala kain berlipat, dan dua piring porselen di sabuk belakang.', 0,
    { shirt: '#5a2a6e', sleeve: '#5a2a6e', pants: '#17131a', glove: '#c68c66', cuff: '#d6a446', inner: '#7a1c2a', gear: '#d6a446', pack: '#7a1c2a' }, { costume: true, spring: true }),
  C('char_gebyok', 'Zirah Gebyok', 'epik', 'kriya', 'Pelat jati berukir sulur-daun di dada, bahu kiri, lengan, dan betis di atas linen krem; visor kayu kerawang dan panel gebyok bermahkota di punggung.', 0,
    { shirt: '#7a4a22', sleeve: '#d9cfb8', pants: '#d9cfb8', glove: '#4a2f18', cuff: '#7a4a22', inner: '#d9cfb8', gear: '#7a4a22', pack: '#5a3618' }, { costume: true, spring: true }),
  C('char_perak', 'Perak Kotagede', 'epik', 'kriya', 'Beskap hitam berhias bros dan rantai perak, jamang perak di kopiah beludru, kerah kipas perak di tengkuk, dan sarung pendek bergaris perak.', 0,
    { shirt: '#121214', sleeve: '#121214', pants: '#121214', glove: '#c68c66', cuff: '#dfe6ee', inner: '#dfe6ee', gear: '#dfe6ee', pack: '#23272e' }, { costume: true, spring: true }),
  C('char_kawah', 'Penjaga Kawah', 'epik', 'alam', 'Baju tahan panas perak bernoda belerang, helm bertepi dengan pelindung muka penuh dan lampu, tabung kobalt dan gulungan selang di punggung.', 0,
    { shirt: '#c9ced2', sleeve: '#c9ced2', pants: '#b9bec4', glove: '#b9bec4', cuff: '#e3c21e', inner: '#2a2c30', gear: '#c9ced2', pack: '#1f3fb0' }, { costume: true, spring: true }),
  C('char_saudagar', 'Saudagar Rempah', 'langka', 'bahari', 'Tanjak, rompi panjang merah fuli di atas kemeja kunyit berlengan lebar, untaian pala, dan karung goni rempah dengan ikatan kayu manis di punggung.', 0,
    { shirt: '#a8321e', sleeve: '#d9a02a', pants: '#5a3a22', glove: '#c68c66', cuff: '#d9a02a', inner: '#d9a02a', gear: '#6f6142', pack: '#6f6142' }, { costume: true, spring: true }),
  C('char_nakhoda', 'Nakhoda Phinisi', 'legendaris', 'bahari', 'Passapu, jas krem terbuka berkancing kuningan, gulungan tali tambang menyilang dada, sarung kotak merah, dan tiang berlayar kanvas tergulung di punggung.', 0,
    { shirt: '#e2d6b8', sleeve: '#e2d6b8', pants: '#8e1017', glove: '#c68c66', cuff: '#c9a24a', inner: '#f4efe2', gear: '#b99a6a', pack: '#7a4a22' }, { costume: true, spring: true }),
  C('char_cendrawasih', 'Penari Cendrawasih', 'legendaris', 'satwa', 'Kostum tari kreasi: mahkota bulu dengan tiga bulu kawat, kerah zamrud, badan marun, dan kaskade surai kuning keemasan yang jatuh dari punggung.', 0,
    { shirt: '#6a1422', sleeve: '#6a1422', pants: '#4a0e18', glove: '#6a1422', cuff: '#ffd84a', inner: '#0f8a5a', gear: '#e8b21a', pack: '#ffd84a' }, { costume: true, spring: true }),
  C('char_punggawa', 'Punggawa Kelir', 'legendaris', 'panggung', 'Kuluk hitam berlis emas, surjan lurik berselempang kain kelir putih, dodot pendek, lentera blencong di pinggul, dan kayon kerawang hitam-emas di punggung.', 0,
    { shirt: '#6b3e1e', sleeve: '#6b3e1e', pants: '#1d2a5a', glove: '#c68c66', cuff: '#d6a446', inner: '#f1ece0', gear: '#141010', pack: '#d6a446' }, { costume: true, spring: true }),
  C('char_manta', 'Pari Manta', 'legendaris', 'bahari', 'Baju selam nila berperut putih dengan pelat pelindung, tudung bersirip, dan jubah sayap manta berbintik yang terlipat di punggung dengan ekor panjang.', 0,
    { shirt: '#16224a', sleeve: '#16224a', pants: '#0c1430', glove: '#0c1430', cuff: '#bfeaf2', inner: '#eef2f4', gear: '#16224a', pack: '#0c1430' }, { costume: true, spring: true }),
```

- **`skinFeatures` baris 221** (commit sendiri di G1, sebelum baris pertama): `if ((RARITY[s.rarity].rank >= 2 && s.fx) || s.fx === CHAR_FX.samudra) f.push(['anim', 'Pola beranimasi']);`. Skin lama tidak berubah (semua epik/legendaris lama ber-`fx` > 0).
- **`lobby.js` (keputusan 7, commit sendiri di G2):**
  - baris 458 `setDetail`: kalimat "Pakai keduanya: finisher kill naik satu tingkat." hanya bila `gs.th.fx && !gs.th.fx.lite`;
  - baris 486: kaki tab Karakter menjadi "Skin karakter dipakai di lobi dan pertandingan. Kostum bermodel punya bentuk sendiri; sebagian dengan kain dan rumbai yang bergerak."
- Lint `lint_skin.js`: 0 pelanggaran baru (nama unik; tidak ada nama yang sama dengan skin senjata).

## 7. Alat uji

**Dipakai apa adanya:** `serve.mjs`, `cdpd.mjs`, `cdp`, `setup.js`, `vwaktu.js`, `foto2.js`, `gerak.js`, `gerak_sheet.sh`, `kulit_hijau.js` (izin diisi eksplisit, panggil `foto2.js` dulu), `tempel_cek.js`, `tas_cek2.js`, `lekuk_ukur.js`, `polos_cek.sh`, `popor_dekat.sh` + `tembus_foto.js`, `beli_kostum.js`, `ganti_cepat.js`, `blokir_kostum.js` (halaman segar), `laga_kostum.js`, `toko_kartu.js`, `toko_lembar2.sh`, `tembus_ambil.mjs`, `lint_skin.js`. Alat lama tidak diubah.

**Dibuat (`.wt/_tools/kb-*`)**

| Alat | Isi |
|---|---|
| `kb-env.sh` | Variabel §1; nyala/mati serve + cdpd; muat halaman + `setup.js`; **F4 sekali (Ultra manual) lalu periksa `__G.gov.step === 0`**; isi koin |
| `kb-bangun.sh <id> <varian> <sufiks> [sheet]` | Salinan `bangun_m3b2.sh`: menolak tanpa id, menolak id kostum lama kecuali `OUT=$G/regresi`, menolak bila Blender lain jalan atau disk < 5 GiB; ringkas log + `costume.json` |
| `kb-tembus.js` (+ `kb-tembus-ringkas.mjs`) | Salinan `tembus.js` dengan `LOOKS` dinamis dari ARGS (`char_*` → kostum, rompi 2, ransel). Pose: lobi, lari0–7, jongkok, bidikB, bidik, bidikA, jbidik, rl30, rl60 |
| `kb-pose.js` / `kb-pose.sh` | Panggung seperti `foto2.js` dengan kamus pose bernama (diam, siaga, bidik ±0,6, lari 8 fase, jongkok, tiarap, terjun, payung, mobil, motor, tumbang, renang) → lembar pose |
| `kb-kapsul.js <id> <varian> <bagian,…>` | Kapsul lengan atas/bawah, paha, betis (r dari tubuh v3) + bola kepala r 0,105 + bidang tanah vs verteks bagian buatan (rentang segitiga dari `detail`, cara `tempel_cek.js`) di semua pose `kb-pose` → kedalaman maks per (bagian, anggota badan, pose) |
| `kb-hijau.js` | Uji kulit hijau badan penuh: 8 azimut × {siaga, bidik, lari 0/4, jongkok, payung}, jarak 2,4 m, 480×640, izin sama dengan `kulit_hijau.js` |
| `kb-bolong.js` | Segitiga sebelum bagian buatan pertama digambar dengan bahan uji yang mewarnai muka belakang magenta → hitung piksel per sudut × pose (lubang badan, isi lengan/kerah terlihat) |
| `kb-regang.js` | Pengulitan CPU tiap pose → rasio panjang sisi segitiga terhadap pose diam; laporan > 1,8× dan > 2,5× per bagian (ruas pegas dilaporkan terpisah) |
| `kb-bagian.js <id> <bagian,…>` | Topeng layar tiap bagian (draw range) dari kamera lobi anggota sungguhan dan kamera laga → luas px, jumlah nada (k-means 2, ΔL*, porsi nada minor), kepersegian (luas/kotak batas) |
| `kb-kamera.js` | Kamera laga sungguhan (orang ketiga, diam/lari/jongkok/bidik ±0,4): topeng karakter → jarak px titik bidik ke piksel karakter terdekat, piksel karakter di kotak tengah 160×160, tutupan layar; pembanding v3 dan Garuda |
| `kb-beda.sh` + `kb-beda.mjs` | Perluasan `beda_kostum.sh`: semua kostum × m1 × {depan, samping, **belakang**} pada kamera lobi anggota + tampak kamera laga; latar disembunyikan; (1 − IoU) dan ΔE per tampak; skor D = (1 − IoU)/0,18 + ΔE/22; `siluet.jpg` (deret siluet hitam depan + belakang) |
| `kb-buta.sh` | Potongan kepala, dada, punggung pada skala piksel lobi dan laga yang sebenarnya, diperbesar 4× tanpa penghalus → `buta-<id>.jpg` tanpa label |
| `kb-muat.js` | Halaman segar, cache mati: waktu klik "Pakai" → `char.costume` terpasang (5×), byte unduhan `costumes/<id>/` (Resource Timing), tugas panjang selama pasang, daftar permintaan `costumes/` di lobi awal |
| `kb-fungsi.sh` (+ `kb-bundel.js`) | Salinan `fungsi_m3b2.sh` untuk port ini: koin → beli → pakai → Koleksi → ganti cepat 10× → asap → **muat ulang** → laga penuh → blokir (halaman segar). Bundel: `bundles().length`, kartu tab Bundel, harga = jumlah, beli, `bundleComplete()` |
| `kb-ukuran.sh`, `kb-uji.sh` | Tabel ukuran vs plafon + selisih kumulatif; urutan uji satu kostum → JSON di `$S/uji/` + ringkasan satu baris per butir |

## 8. Kriteria terukur (per kostum; semua angka masuk `penilaian.txt`)

| Cacat / hal | Alat | Ambang |
|---|---|---|
| Senjata atau popor menembus bahu/lengan/tas (LOD1 senjata M4, badan serong 0,5 rad) | `kb-tembus.js`, 4 varian × 11 senjata × 16 pose | Lobi siaga ≤ 1,0 cm; maks ≤ 1,8 cm; kombinasi > 1 cm ≤ 11; pistol/revolver/smg tidak lebih buruk dari `vest1` sesi yang sama; tiap sel ≤ sel `v3` yang sama + 0,5 cm; `padGapCm` lobi ar/dmr/shotgun antara −0,5 dan `v3` + 1,5. `buttGapCm` hanya dicatat (gagal untuk v3 sendiri). Lewat ≤ 0,1 cm: ulang dua muat, pakai median |
| Benda kepala/punggung/pinggul menembus lengan, kepala, paha, tanah | `kb-kapsul.js` | Darat ≤ 1,5 cm; udara dan kendaraan ≤ 3,0 cm; tiarap ≤ 2 cm masuk tanah |
| Benda kaku melayang atau masuk badan | `tempel_cek.js` (dudukan, pelat, karung, tabung, bros) | Diam median ≤ 0,8 dan p95 ≤ 1,5 cm; semua pose min ≥ −0,3 dan p95 ≤ 2,0 cm |
| Kulit hijau | `kulit_hijau.js` (12 sudut) + `kb-hijau.js` | 0 px (dekat); badan penuh ≤ 12 px per sudut dan tanpa gugus ≥ 6 px; **4 varian** |
| Bolong / muka dalam terlihat | `kb-bolong.js` | ≤ kostum lama pembanding berlapisan sama + 20 %; tiap sudut > 150 px dilihat dan dijelaskan |
| Garis/jahitan pecah, segitiga tertarik | `kb-regang.js` + `jahit-<id>.jpg` (garis tengah punggung, dua bahu, sisi badan, 1,0 m) | 0 segitiga non-pegas > 2,5×; ≤ 0,2 % > 1,8×; assert `wrap_int` lulus; tidak ada motif putus atau garis jahit di tempat ganjil pada lembar |
| Kotak gelap di jarak lobi | `kb-bagian.js` | Tiap benda ≥ 10×8 cm: ≥ 2 nada (ΔL* ≥ 12, nada minor ≥ 15 %), kepersegian ≤ 0,88, luas ≥ 180 px |
| Ciri siluet terbaca | `kb-bagian.js` + lembar | Jumlah ciri menurut §2.9; tiap ciri ≥ 250 px pada kamera lobi anggota 1280×720; ciri punggung ≥ 250 px pada kamera laga |
| Salah baca (bola bertali, kumis, dst.) | `kb-buta.sh` + §2.8 | Bacaan buta ditulis apa adanya; 0 butir rawan |
| Kembar antar-kostum | `kb-beda` | Lihat di bawah tabel |
| Bidang polos | `polos_cek.sh` m1 0° dan 180° | ≤ 15 % layar |
| Kamera laga terhalang | `kb-kamera.js` | Jarak titik bidik ke piksel karakter ≥ 40 px dan ≥ `v3` − 20 px; 0 px di kotak tengah 160×160; tutupan layar ≤ Garuda + 15 % |
| Pegas | `gerak.js metrik` + `biaya`, m1 dan f1 | Tanpa NaN; ruas ≤ 1 %; getar ≤ 0,3 mm/frame²; tenang ≤ 0,6 dtk; tertinggal ≤ slack + 1 cm; tembus kain–kaki diam ≤ 0,5 %, lari ≤ 3 %; kedip rantai bebas ≤ 2/dtk, `skirt_rig` ≤ 8,6/dtk (cacat lama, tulis angkanya); biaya ≤ 0,01 ms/frame |
| Segitiga | `costume.json` | LOD0 ≤ 16 rb langka / 17 rb epik / 19 rb legendaris; LOD1 ≤ 6,5 rb (legendaris 7,0); sisa ≥ 300; tulang ≤ 19 |
| Ukuran | `kb-ukuran.sh` | GLB ≤ 700 KB (legendaris 760); tekstur ≤ 550 KB per varian; 4 varian ≤ 3,6 / 4,4 / 5,0 MB; unduhan saat dipakai ≤ 1,3 MB (legendaris 1,4); kumulatif ≤ 55 MB |
| Waktu muat | `kb-muat.js` | Median ≤ 1,5 dtk di localhost dan ≤ Garuda × 1,2 (diukur K0); tugas panjang saat pasang ≤ garis dasar + 50 ms; lobi awal hanya meminta kostum yang dipakai anggota |
| Konsol | `__LOGS` | 0 di semua skenario; uji blokir tepat satu `console.warn` |
| Fungsi | `kb-fungsi.sh` | Beli → pakai → Koleksi; ganti cepat 10× berakhir benar; f1/m2/f2 termuat di slot rekan; laga penuh termasuk udara, mobil, tumbang; bundel tampil, harga = jumlah, `bundles().length` naik tepat +1 per kostum berbundel |

**Kembar antar-kostum**
- Dihitung terhadap semua kostum lain, tiga tampak + kamera laga.
- GAGAL bila D pasangan < D terkecil antar-kostum lama pada tampak itu (dibekukan K0 di `ambang.txt`), atau (1 − IoU) < 0,12 dan ΔE < 15.
- PERINGATAN bila D < persentil 25 pasangan lama → panel berdampingan di lembar.
- Sasaran khusus di §5.

Ambang yang gagal setelah usaha wajar tidak dilonggarkan diam-diam: tulis GAGAL + angka + sebab, dan baris katalog tidak dipasang untuk kegagalan tembus, kulit hijau, bolong, kamera, konsol, atau kelas mutu.

## 9. Milestone

| Langkah | Isi | Lulus bila |
|---|---|---|
| **K0** | Alat `kb-*`. Garis dasar di aset main: `kb-tembus` (v3, vest1, 10 kostum), `kb-kamera` (v3, garuda, samudra, rimba), `kb-beda` 10 kostum tiga tampak + laga → `ambang.txt` dibekukan, `kb-muat` (garuda, ondel), `kb-bolong` (malam, garuda, samudra), ukuran; uji determinisme (§4) | Semua alat keluar tanpa galat pada kostum lama; `$S/dasar/*.json` + `ambang.txt` ada; 0 perubahan repo |
| **K1** | Pustaka bersama untuk G1 (`delete above_y`, `follow`, `wrap_int`, `tutup_kepala`, `rompi_hull`, `dudukan_punggung`, `pelat_tungkai`, `gantung`) | Uji regresi A = B byte-identik; commit kode saja |
| **K2, K3** | `char_maung`, `char_angklung` (langkah per kostum di bawah); `skinFeatures` satu baris | §8 + §2.9 epik |
| **K4** | Lembar gerbang 1 + `penilaian.txt`; uji beda 12 kostum | **BERHENTI, lapor, tunggu Steven** |
| K5–K8 | Catatan gerbang ke perintis; Ranger, Pelayang, Piring, Gebyok; dua kalimat `lobby.js` (bila diizinkan) | §8; lembar gerbang 2; berhenti dan lapor |
| K9–K11 | Perak, Kawah, Saudagar | §8; lembar gerbang 3 |
| K12 | Nakhoda → lembar legendaris (mini-gerbang; keputusan 4 harus sudah dijawab atau memakai bawaan) | §8 + §2.9 legendaris |
| K13–K15 | Cendrawasih, Punggawa, Manta | sama |
| K16 | Penutup: uji beda 23 kostum; lobi 4 anggota berkostum legendaris baru (0 galat, ms/frame kasar vs 4 skin bawaan); `blokir`; `CREDITS.md`; ukuran total; `git status` bersih; daftar commit | Laporan akhir + paragraf §13 |

**Langkah per kostum**
1. Kode `COSTUMES['<id>']` + `_<nama>(B)` + bagian dan bahan baru; jumlahkan jatah `tris` ≤ batas − 600.
2. Bangun m1 `--sheet`; lihat lembar Cycles dengan Read; baca log (`lapisan`, `pra-decimate`, `dorong keluar`, `cull`, `bagian buatan`, `LOD0`). Maksimum ±6 iterasi m1, lalu catat kekurangan dan lanjut.
3. Baris katalog (belum di-commit) → peramban m1: `kb-lembar` → `kulit_hijau` + `kb-hijau` → `kb-bolong` → `lekuk_ukur` → `kb-tembus <id> m1` → setel `pocket` (`--stage manifest`) → `kb-kapsul` → `tempel_cek` → `gerak.js metrik` + `biaya` → `kb-bagian` → `kb-kamera` → `polos_cek`.
4. f1 dengan urutan yang sama; perbaiki.
5. Bangun final 4 varian `--sheet` (thumb baru).
6. `kb-uji.sh <id> "m1 f1 m2 f2" akhir` (tembus 704 kombinasi, hijau 4 varian, sisanya m1 + f1) → `kb-muat` → `kb-fungsi` → `kb-beda` kumulatif → `kb-buta`.
7. Lihat tiap lembar dengan Read **sebelum** menulis penilaian; isi daftar ciri, §2.8, §2.9.
8. Lulus → satu commit: `Kostum bundel <id>: <ringkas>, LOD0 <n>, GLB <KB>, tekstur <KB>, 4 varian <MB>, tembus lobi/maks/>1cm <a/b/c>` (berkas: tiga skrip, folder kostum, `CREDITS.md`, satu baris `skins.js`; diakhiri baris atribusi sesi eksekutor). Tanpa izin commit: `git diff` kode ke `$G/patch/<id>.patch` dan aset dibiarkan di worktree.
9. `cdp park`; hapus PNG kerja kostum itu di `$C/work` bila disk < 8 GiB.

**Berhenti dan lapor bila:** butuh berkas terlarang; LOD0 > batas + 10 % setelah pemangkasan; main bergerak (jangan rebase sendiri); disk < 5 GiB; Chrome menggantung dua kali berturut-turut.

## 10. Gerbang: `$S/gerbang<N>/` (semua potret peramban pada Ultra)

- `<id>.jpg`: 4 varian × {depan, ¾ kiri, samping kanan (sisi popor), belakang, ¾ belakang, ¾ atas, **kamera laga**, dekat kepala, dekat punggung}.
- `pose-<id>.jpg`: m1 dan f1 × 12 pose.
- `popor-<id>.jpg`: ar, dmr, dbs × 4 azimut.
- `gerak/`: lari-samping, lari-belakang, jongkok, terjun, payung (`.jpg` + `.webp`) untuk tiap kelompok pegas.
- `laga-<id>.jpg`: urutan penuh termasuk udara dan mobil.
- `lobi-<id>.jpg`: lobi sungguhan dengan regu 4 orang memakai kostum itu (m1 + m2/f1/f2) + Toko berputar 8 azimut.
- `jahit-<id>.jpg`, `buta-<id>.jpg`, `kamera-<id>.txt`.
- `beda.jpg`, `siluet.jpg`, `beda-tabel.txt`, panel berdampingan untuk tiap PERINGATAN.
- `toko.jpg` (kartu + thumb), `bundel.jpg` (tab Bundel + rincian set baru).
- `penilaian.txt` (format M3b-2):
  - commit;
  - per kostum LULUS/SEBAGIAN/GAGAL per butir §8 dengan "masih jelek: …" yang jujur;
  - tabel anggaran, tembus, kapsul, tempel, hijau, bolong, gerak, kamera, muat;
  - jawaban §2.8 satu per satu;
  - bacaan buta (bila alat Agent tersedia: satu sub-agen baca-saja tanpa konteks menulis "ini terlihat seperti apa" untuk tiap potongan; bila tidak, integrator yang menjalankannya);
  - penyimpangan dari rancangan;
  - yang TIDAK diuji;
  - keputusan untuk Steven.
- Integrator menyalin ringkasan ke HANDOFF dan menyiapkan pratinjau 8768.

## 11. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Legendaris statis terasa murah | §2.9 sebagai syarat rilis; Nakhoda dulu; gagal → bundel tetap tersembunyi, tunggu mech |
| Bentuk lapisan CC0 yang belum pernah dipakai (`viking_tunic/pants`, sepatu kain) tidak cocok | Cadangan tertulis per kostum (`male_casualsuit01`, `monk_robe`, `selop`); diputuskan di bangun m1 pertama |
| `cut_below` pada celana + `delete above_y` menghasilkan kelim kasar atau lubang lutut | Manset/kelim BL menutup tepi; `kb-bolong`; cadangan celana penuh + balut |
| `cull_hidden` membuang badan di bawah benda berjarak | §2.5 + `kb-bolong`; cadangan `delete='none'` hanya untuk lapisan itu |
| Topi lebar vs optik/lengan | Miring ke belakang; r ≤ 0,22 (Kawah 0,19); cadangan tepi depan dipendekkan (elips) |
| Benda punggung vs siku, kepala, kamera | E1, E9, E10 + `kb-kapsul`/`kb-kamera`; cadangan mengecilkan lebar di tinggi siku atau memundurkan benda |
| Bahu kanan (tali, bahu telanjang) menggeser lekuk popor | `lekuk_ukur.js` + `pocket` ≤ 0,03; `padGapCm` terlalu besar → pindahkan bendanya, jangan naikkan `pocket` |
| Kedip `skirt_rig` (cacat lama) pada 6 kostum berkain pinggang | Kain pendek mengikuti paha saja (pola dodot); ≤ 3 iterasi setelan, lalu laporkan |
| Motif halus jadi bintik/abu | §2.3; periode dan lebar minimum di tiap bahan |
| Kembar (Ranger↔Rimba, Manta↔Samudra, Punggawa↔Batik, Cendrawasih↔Garuda, Perak↔Malam/Merah Putih, Nakhoda↔Merah Putih, Kawah↔Samudra/Kabut) | Sasaran khusus + tampak belakang; perbaikan lewat warna dominan atau ciri punggung |
| Ukuran melewati plafon | `texq` 76–78; periode motif diperbesar; `tris1` LOD1 0,25; coret Saudagar |
| Disk 18 GiB | Hapus PNG kerja yang lulus; film gerak hanya untuk gerbang |
| Sesi terputus | Commit per kostum atau patch di `$G`; tidak ada keluaran di scratch |
| Bangun tanpa `--only` menimpa 10 kostum lama | `kb-bangun.sh` menolak; pulihkan dengan `git checkout -- web/game/assets/costumes/<id lama>` |
| Mesin bersama (dua worktree lain aktif) | Satu Blender `-t 2` prioritas rendah, satu Chrome, `park` |
| Bentrok gabung `skins.js` dengan perbaikan Skin v2 M5 | Kostum hanya menambah baris di akhir `CHAR_SKINS` + satu baris `skinFeatures` |
| Keberatan budaya | §2.7; lembar budaya per kostum di gerbang; cadangan mengganti satu ciri |

## 12. BELUM diverifikasi

- Tidak ada yang dibangun atau dirender. Semua angka §5 adalah perkiraan.
- Bentuk lapisan `rehmanpolanski_viking_tunic/pants`, `male_casualsuit03`, `female_*`, `toigo_mj_cloth_shoes`, `thegreatengineer_galactic_warrior_uniform`; apakah `bodysuit-2021` menutup kaki. Lisensi CC0-nya saya baca di kepala `.mhclo`, bentuknya tidak saya lihat.
- `cut_below` pada celana dan mode `delete` baru belum pernah dijalankan.
- Perilaku `cull_hidden` pada jarak 1–3 cm: diturunkan dari baca kode.
- Motif `wrap_coords` putus di garis tengah punggung: diturunkan dari rumus, belum saya lihat di gambar.
- Angka `tembus.js` terkini dengan senjata M4 di mesin ini (yang ada hanya `tembus2.mjs` mesin Jason, tidak sebanding).
- Jarak titik bidik (63 px), jalur lengan payung, gerak kepala saat bidik ke atas: hitungan tangan dari `player.js` dan `Rig.pose`.
- Perilaku pegas untuk benda tegak (kayon) dan rantai 3 ruas panjang (pita, ekor).
- Determinisme bangun ulang byte-identik di mesin ini; pengaruh ketiadaan Pillow (`to_webp` lewat `magick`).
- Ambang uji beda (pasangan lama pun gagal ambang 0,18/22); tampak belakang belum pernah diukur.
- `far` di `costume.json` tampaknya tidak dibaca runtime (tidak saya temukan pembacanya).
- Tampilan sarung tangan orang pertama dengan warna kulit.
- Port 8875/9375/9475 belum dicek kosong; worktree `.wt/kostum-bundel` belum dibuat.
- Waktu kerja kasar: epik 3–5 jam, legendaris 5–7 jam per kostum di mesin bersama.

## 13. Templat paragraf HANDOFF (diisi integrator; eksekutor tidak mengubah HANDOFF)

```
## 6X. Kostum bundel Skin v2, gelombang <N>: <daftar kostum> (<tgl>, <siapa>, mesin Steven, Chrome headless), <status gabung>, cap `?v=<cap>`; gerbang visual Steven <BELUM/SUDAH>
Rancangan Fable `docs/rancangan/2026-12-04/kostum-bundel.md` (dibaca di main `98d54b6`). Eksekutor Opus di `.wt/kostum-bundel` (`wip/kostum-bundel`), gabung `<hash>` (`--no-ff`; batal: `git revert -m 1 <hash>`).
- **Commit**: K1 pustaka `<h>` · <id> `<h>` · … · `skinFeatures` `<h>` · teks toko `<h>`.
- **Katalog**: +<n> baris `CHAR_SKINS` (fx 0, `costume: true`, `spring: true`); `bundles().length` <a> → <b> (<set yang muncul>). Harga: <…>.
- **Aset** (KB = 1000 B):
| | <id> | <id> | … |
|---|---|---|---|
| kelas · LOD0 / LOD1 | | | |
| GLB / tekstur per varian · 4 varian · unduhan | | | |
| tulang tambahan · `pocket` · `hidePack` | | | |
| tembus lobi / maks / > 1 cm · padGap | | | |
| kapsul maks darat / udara · tempel diam median / p95 | | | |
| kulit hijau (4 varian) · bolong · regang > 2,5× | | | |
| kamera: px titik bidik · tutupan vs Garuda | | | |
| gerak: getar / tenang / kedip / biaya | | | |
| muat median · konsol | | | |
- **Uji beda** (<n> kostum; depan + samping, belakang, kamera laga): ambang K0 <…>; terdekat <pasangan> <angka>; GAGAL <…>; PERINGATAN <…>.
- **Baca-buta dan daftar rawan**: <hasil apa adanya>. **Batas budaya**: <per kostum>.
- **Mekanis** (G4): statis terlipat + ayun pegas; calon sendi mech = <rantai/joint>; driver mech BELUM.
- **Menyimpang dari rancangan**: <…>
- **Diuji**: <…>  **Belum diuji**: <ponsel, GPU nyata, laga oleh manusia, …>
- **Kekurangan jujur (untuk gerbang)**: <per kostum, "masih jelek: …">
- **Ukuran repo**: `web/game/assets/costumes` <a> → <b> MB (plafon 55 MB; kumulatif alur +<c> MB).
- **Gerbang**: `.wt/_shots/2026-12-04/kostum-bundel/gerbang<N>/` (`penilaian.txt`, lembar per kostum, `beda.jpg`, `siluet.jpg`, `bundel.jpg`). Keputusan Steven: <…>
- **Alat baru** (lokal): `.wt/_tools/kb-*`; `ambang.txt` di `…/dasar/`.
- **Belum dikerjakan**: <gelombang berikut>; driver mech; emisi + lengan orang pertama (Kostum M4); kostum untuk rekan bot di laga.
```

**Brief eksekutor (untuk integrator, sesuaikan gelombang):**
> Kamu eksekutor alur Kostum bundel Sutera Royale. Worktree `.wt/kostum-bundel` (branch `wip/kostum-bundel`), serve 8875, cdpd 9375/9475. Baca `.wt/_plans/2026-12-04/kostum-bundel.md` (nomor baris = main `98d54b6`) dan HANDOFF §41–§49, §55–§56, §66. Kerjakan HANYA langkah <K…> berurutan. Steven meminta: commit tiap kostum yang lulus di branch-mu saja, diakhiri baris atribusi sesimu. Tanpa merge/push, tanpa `HANDOFF.md`, tanpa `royale.html`/`?v=`, tanpa `rig.js`. Satu Chrome + satu Blender (`taskpolicy`), `park` saat diam, matikan serve/cdpd di akhir. Alat baru hanya `.wt/_tools/kb-*`. Tanpa DB, tanpa flag uji di kode. Berhenti di gerbang dan lapor: hasil tiap kriteria §8, yang menyimpang, kekurangan apa adanya, paragraf templat §13.

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costumes.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costume_parts.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costume_tex.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skins.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/rig.js (baca saja: `costumeMaterial`, `loadCostume`, `stepSprings`, `pocket`, `Rig.pose`)
