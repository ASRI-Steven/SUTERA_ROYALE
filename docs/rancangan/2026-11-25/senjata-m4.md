## RINGKASAN (baca ini dulu)

**Yang TIDAK saya kerjakan:** sesi saya dikunci baca-saja (tanpa menulis berkas, tanpa worktree, tanpa server atau Chrome). Jadi:
- `.wt/_plans/2026-11-25/senjata-m4.md` BELUM ditulis. Isi lengkapnya ada di bawah garis `=====`; tolong simpan apa adanya.
- `.wt/_shots/2026-11-25/senjata/bug-pisir.jpg` BELUM ada. Tidak ada reproduksi di browser (Ultra/Hemat, diam/bergerak). Lembar "sebelum" jadi langkah H0 eksekutor.
- Bloom titik pisir belum diukur di layar; hanya dibaca dari kode.

**Bukti yang saya punya:** `weapons.glb` di main dirasterkan dari titik mata ADS (Blender `--python-expr`, hanya cetak, 1920×1080), sinar di sumbu optik, dan tangkapan lama `.wt/_shots/senjata/m1_bidik_sebelum_sesudah.jpg`.

**Akar masalah hotfix (dua cacat geometri):**
1. **Titik merah Garuda tersumbat.** Sadel turret `opt_rds` adalah `gk.loft_se` pejal bertutup, sehingga ada cakram `dark` di dalam tabung (y = −0,0105 dan +0,0155). Hasilnya cakram hitam dengan titik merah saja; tangkapan M1 menunjukkan hal yang sama.
2. **Daun BUIS belakang** (Kilat, Lebah, Elang, Rajawali, Gempa) adalah pelat 15 mm dengan lubang 4,4 mm, jadi jendela pandang hanya 0,6–1,1°. Sasaran di 25 m terlihat 9–17 %.

P9, Kobra, Badai, Gada tidak punya cacat ini. Petir (holo) bersih.

**Milestone:** §0 hotfix (H0–H5) → M4a alat LOD + tiga perintis (Lebah, Petir, Gempa) + Kobra → GERBANG VISUAL → M4b delapan sisanya + runtime → M4c sisa §44 → M5 poles.

**Pertanyaan untuk Steven:** tidak ada yang memblokir. Satu pilihan gaya: pisir belakang jadi cincin tipis (bawaan saya) atau takik-U terbuka; lembar G1 menampilkan keduanya.

**Path penting:**
- `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/weapons.py` (`build_opt_rds` ±1595, `buis_leaf` ±1799, `build_lod1` ±2308)
- `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/gunkit.py` (`loft_se` 191)
- `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/weapons.js` (loader 22, `gunGeometry` 143, `adsP` 2091)
- `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/rig.js` (`addGearParts` 633, `defs3` 885, `createCrowd3` 1137)
- `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/assets/weapons/weapons.{glb,json}`

=====================================================================
# Senjata — §0 Hotfix pisir + M4 (model dunia) + M5 garis besar
Rancangan 25 Nov 2026. Eksekutor: worktree `.wt/senjata-m4`, branch `wip/senjata-m4` dari main `afa8fe8`. Tidak mengubah `HANDOFF.md` dan cap `?v=` di `royale.html`. GLB + JSON + JS dirilis bersama.

## §0 HOTFIX — ADS tanpa scope menutupi sasaran (commit terpisah, PALING DULU)

### 0.1 Cara kerja ADS sekarang (dari kode)
- `weapons.js` 2090–2091: titik mata = `<jenis>_sight`. Senjata digeser sampai titik itu berada `ironD` (atau `IRON_D` 0,46) di depan kamera. Dengan optik: `opt.eye` + `relief`.
- Kamera view-model selalu 54° (baris 678); kamera dunia memakai `fovAds` 52–62°. Sudut dunia = sudut VM × k, dengan k = tan(fovAds/2)/tan 27° (0,96–1,18).
- HUD menggambar bidikan `'dot'` saat ADS tanpa optik (`main.js` 949). Jadi di layar ada titik HUD plus pisir.
- Tidak ada material emisif di pisir besi: GLB tidak punya material `dot`, dan `red`/`yellow`/`gold` berkelas biasa. Titik merah = shader lensa, radius 1,1 mrad, `uIll` 6 (HDR), ambang bloom 1,7.

### 0.2 Akar masalah A — `opt_rds` tersumbat (Garuda, senjata paling sering dipakai)
- `build_opt_rds` (weapons.py ±1613) membuat sadel turret dengan `gk.loft_se([...], 32)`. `loft_se` (gunkit.py 191) bawaannya `cap0=True, cap1=True`, jadi sadel adalah silinder pejal r 15,3 mm yang melintang di dalam tabung (r dalam 12,2 mm).
- Sinar di sumbu optik pada GLB main mengenai: `dark` y −0,0105 (menghadap mata) → `dark` +0,0155 → `lens` 0,029.
- Raster ADS Garuda: r < 4° tertutup 100 %.
- Tutup yang sama ada di s2 (−0,0525/+0,054), s4 (empat bidang), s8 (−0,0285/+0,0225). Saat ADS itu tersembunyi oleh stensil cakram lensa, tetapi tetap salah di pinggul dan pratinjau.
- `opt_holo` bersih: jendela ±6° × ±3,5°.
- Sudah begini sejak M1 (`0e74f73`); uji M2/M3 tidak menangkapnya.

### 0.3 Akar masalah B — daun BUIS belakang
`buis_leaf('rear')` (weapons.py ±1799): pelat 15 mm × (5,5 mm di atas + ±12,5 mm di bawah) dengan lubang r 2,2 mm. Tanpa buram kedalaman, ini pelat gelap dengan lubang jarum. Pejera depan: tiang 1,6 mm di dalam cincin tertutup (r dalam 5,8 mm).

Hasil raster GLB main (derajat dunia; sasaran 0,5 × 1,7 m dibidik di dada):

| Senjata | D mata | fovAds | Ø lubang | Lebar daun | r<1° atas tertutup | 25 m: badan / kepala terlihat | 50 m: badan / kepala |
|---|---|---|---|---|---|---|---|
| Kilat (smg) | 0,46 | 60 | 0,62° | 2,1° | 80 % | 12 % / 40 % | 23 % / 25 % |
| Lebah (pdw) | 0,272 | 62 | 1,09° | 3,7° | 72 % | 17 % / 11 % | 40 % / 100 % |
| Elang (dmr) | 0,317 | 55 | 0,81° | 2,8° | 87 % | 9 % / 9 % | 29 % / 47 % |
| Rajawali | 0,335 | 55 | 0,77° | 2,6° | 84 % | 12 % / 18 % | 31 % / 53 % |
| Gempa (lmg) | 0,337 | 54 | 0,75° | 2,5° | 86 % | 10 % / 18 % | 29 % / 44 % |
| P9 | 0,46 | 62 | takik | — | 9 % | 26 % / 100 % | 30 % / 100 % |
| Kobra | 0,46 | 60 | takik | — | 17 % | 25 % / 100 % | 28 % / 100 % |
| Badai | 0,325 | 60 | manik | — | 1 % | 30 % / 100 % | 30 % / 100 % |
| Gada | 0,34 | 62 | manik | — | 1 % | 33 % / 100 % | 33 % / 100 % |

- Pembanding: sasaran 0,5 m = 1,15° di 25 m, 0,57° di 50 m, 0,29° di 100 m.
- Tiang Elang 1,6 mm pada jarak 0,97 m = 0,095° (±1,7 px di 1080p), praktis tak terlihat. Cincin pelindung depannya Ø 0,69° tepat melingkari sasaran.
- Piksel pusat layar tertutup di Gempa, Badai, Gada (puncak tiang/manik tepat di garis bidik).
- Keluhan lama: Badai/Gada tertutup 34–40 % dalam r < 4° dan seluruh kolom di bawah pusat adalah badan senjata; Gempa 31 %.
- ADS besi Rajawali: letak mata sudah benar sejak M3; sisanya masalah daun ini.

### 0.4 Perbaikan
**H1. Optik tembus pandang** (`weapons.py`)
- Sadel di `build_opt_rds/s2/s4/s8`: `gk.loft_se(..., cap0=False, cap1=False)`.
- Cari benda pejal lain di dalam tabung s4 (empat bidang) dan lubangi dengan cara yang sama.

**H2. Daun belakang jadi cincin tipis** (`buis_leaf('rear', ring_r=...)`)
- Cincin: r dalam `Ri`, dinding 1,1 mm, tebal 2,4 mm.
- Tangkai: lebar 5 mm, turun ke dasar engsel lama. Dasar dan engsel tidak berubah.
- `Ri = clamp(D · tan(1,05°) / k, 4,2 mm, 6,2 mm)`: Kilat 4,9 · Lebah 4,2 · Elang 5,7 · Rajawali 6,0 · Gempa 6,2 mm.
- `_sight` tetap di pusat cincin, jadi kontrak node tidak bergeser.
- `add_rail_and_buis` meneruskan `ring_r` dari `ironD` senjata. Daun rebah (`_buis_dn`) ikut bentuk baru.

**H3. Pejera depan**
- Cincin pelindung tertutup diganti dua telinga terbuka: tebal 1,2 mm, condong keluar ±15°, puncak 2,5 mm DI BAWAH puncak tiang. Di atas garis bidik hanya ada cincin belakang.
- Lebar tiang (sasaran 0,15–0,22° dunia): Kilat 1,6 · Lebah 1,6 · Rajawali 2,0 · Gempa 2,5 (menara blok gas) · Elang 3,0 mm.
- Puncak tiang 0,2 mm di bawah garis bidik (piksel pusat bebas). Berlaku juga untuk manik Badai/Gada dan menara Gempa.

**H4. Jarak mata**
- Kilat: `ironD` 0,30. Sekarang memakai bawaan 0,46 sehingga cincinnya kekecilan. Cek popor tidak masuk tengah layar.
- Senjata lain: `ironD` tetap.

**H5. Penjaga regresi + versi**
- `check_sightlines()` di `weapons.py`, dipanggil sebelum `export()`, membatalkan ekspor bila gagal:
  - tiap optik: 9 sinar sejajar sumbu dalam 0,8 × `lensR` hanya boleh mengenai material `lens`;
  - tiap senjata: sinar dari titik mata dalam kerucut 0,3° di setengah-atas tidak mengenai apa pun.
- `weapons.json` `version` 7.
- `weapons.js` baris 20 dan 22: `?v=6` → `?v=7` untuk JSON dan GLB. Ini string muat aset, bukan cap `royale.html`. Tanpa ini browser Steven bisa memakai GLB lama dari cache.
- Tidak ada perubahan lain di `weapons.js`, `postfx.js`, `player.js`.

**Ditunda ke M4c (bukan hotfix):** siluet badan Badai/Gada/Gempa di tengah-bawah layar.

### 0.5 Kriteria lulus (derajat dunia)
Diukur dengan raster GLB, lalu dikonfirmasi tangkapan layar.

| # | Kriteria | Berlaku untuk |
|---|---|---|
| K1 | Piksel pusat layar tidak tertutup view-model | 11 senjata |
| K2 | Setengah-atas r < 1°: tertutup 0 %; setengah-atas r < 2°: ≤ 20 % | senjata BUIS |
| K3 | Lebar pejera 0,12–0,25°; tidak ada bagian pejera depan di atas garis bidik | senjata BUIS |
| K4 | Sasaran 25 m dan 50 m: bagian di atas garis bidik terlihat ≥ 90 %, kepala 100 % | senjata BUIS |
| K5 | Garuda + rds: r < 2,5° tertutup 0 % (kecuali retikel); Petir + holo tidak berubah | optik 1× |
| K6 | View-model menutup ≤ 12 % layar; tidak naik dari sekarang (7,4–11,5 %) | 11 senjata |
| K7 | Ultra: piksel merah jenuh di sekitar titik merah berdiameter ≤ 0,4°; tidak ada gumpalan bloom di pisir besi | Garuda, senjata BUIS |
| K8 | Tris dan bbox node di luar optik/BUIS sama dengan main (±1 %, ±0,5 mm); semua nama node main tetap ada | GLB |
| K9 | 0 baris konsol; cabut/tembak/isi ulang/bidik 11 senjata; teropong 2×/4×/8× tidak berubah | runtime |

Bila K7 gagal: turunkan `LENS_ILL.rds[0]` 6 → 4 (satu angka di `weapons.js`).
P9, Kobra, Badai, Gada hanya dicek K1 dan K6.

### 0.6 Cara uji
- **H0, sebelum mengubah apa pun:** sajikan `web/` worktree (serve 8842, cdpd 9342/9442, `setup.js`). Potret ADS 11 senjata tanpa aksesori di Ultra dan Hemat, diam dan berjalan, HUD tampil, satu manekin/bot di 25 m dan 50 m. `magick montage` → `.wt/_shots/2026-11-25/senjata/bug-pisir.jpg`. Ini reproduksi yang belum saya buat.
- **Alat baru** (nama baru, jangan ubah alat lama):
  - `.wt/_tools/pisir-ukur.py`: Blender `-b --factory-startup -P`, impor GLB, rasterkan segitiga dari titik mata ADS ke 1920×1080 (tan 27° = setengah tinggi; material `lens` dikecualikan), cetak tabel K1–K6. Metodenya sama dengan tabel 0.3.
  - `.wt/_tools/pisir-shot.js`: beri senjata, ADS, potret.
- **Urutan:** bangun GLB ke scratch dengan `--out` → `pisir-ukur.py` → bandingkan node/tris/bbox dengan GLB main (K8) → salin ke `web/` worktree → potret ulang → `pisir-sesudah.jpg` → lembar **G1** (sebelum | sesudah per senjata).
- G1 juga memuat satu varian takik-U terbuka untuk Elang, dibangun ke scratch saja.
- Jalankan Blender lewat `taskpolicy -b nice -n 19 … -t 2`. Catat waktu bangun penuh.
- `park` saat diam; matikan serve dan cdpd di akhir.

## M4 — Model dunia

### 4.1 Keadaan sekarang (dari kode)
- `build_lod1` (weapons.py ±2308) = kotak tulisan tangan 72–264 tris.
- Dipakai lewat `gunGeometry(kind)` (`weapons.js` 143) oleh: `main.js` 80 (`addGearParts`), `loot.js` 91 dan 125 (InstancedMesh per barang), `nades.js` 16, cadangan `icons.js`.
- `rig.js` `defs3()` 890: satu InstancedMesh per jenis senjata, satu LOD, material baru per jenis. Rambut sudah punya dua LOD (`hairIx`); itu pola yang diikuti.
- **Sudah selesai, jangan diulang:**
  - satu kali muat GLB: `icons.js` 164 memakai `weaponRoot()`; hanya `weapons.js` 22 yang memuat `weapons.glb`;
  - `setGrip`: `worldGrips()` + `setGripPoints` (Kostum M1).
- `skins.js` `worldGunMaterial` menebak kelas bahan dari warna verteks (emas: sat > 0,45 dan r > 1,8 b; kayu: sat > 0,3 dan r > 1,3 b; karet: mx < 0,02). Palet LOD baru wajib memenuhi ambang ini.

### 4.2 Pipeline (`weapons.py`)
`make_lod(kind, level)` menggantikan `build_lod1` untuk senjata (granat tetap):
1. Gabung badan + mag + pompa/bolt/silinder/laras patah + daun BUIS (tegak untuk senjata tanpa optik bawaan, rebah untuk ar/burst) + geometri `opt_<bawaan>_lod1` untuk ar/burst.
2. Buang pulau dengan diagonal bbox < 6 mm (LOD1) atau < 20 mm (LOD2).
3. Las 0,2 mm → Decimate COLLAPSE ke target (LOD2 ditambah dissolve planar 8°).
4. Warna verteks = albedo `MAT[]` per face (tanpa AO) → `make_vc_obj`.

Detail lain:
- Node `<jenis>_lod1` dan `<jenis>_lod2` (baru).
- JSON: `lod2`, `lod2Tris`.
- Cek otomatis saat bangun, cetak tabel:
  - IoU siluet samping terhadap LOD0 ≥ 0,93 (LOD1) dan ≥ 0,85 (LOD2);
  - panjang bbox ±2 mm (LOD1) dan ±5 mm (LOD2);
  - kelas warna tiap face lolos ambang `worldGunMaterial`.
- Bila Decimate merusak siluet: LOD2 dibuat dari `gk.plate` siluet + laras silinder 6 sisi.

| Anggaran tris | LOD1 | LOD2 |
|---|---|---|
| Senapan / SMG / shotgun | 2.000–2.800 | 300–450 |
| P9 / Kobra | 900–1.200 | 150–220 |

GLB ≤ 2,7 MB.

### 4.3 Runtime
- **`weapons.js`**: `gunGeometry(kind, lod = 1)` membaca `_lod<n>`, cadangan berantai lod2 → lod1 → prosedural. `worldGrips()` tidak diubah.
- **`main.js` 80**: `{ gear, bone, geo: gunGeometry(k, 1).rotateY(π), crowdGeo: gunGeometry(k, 2).rotateY(π) }`.
- **`rig.js`** (berkas alur Kostum; perubahan aditif ±25 baris, satu commit tersendiri):
  - `addGearParts` menyimpan `crowdGeo`;
  - `defs3()` membuat dua entri per senjata (`lod: 0` = `geo`, `lod: 1` = `crowdGeo || geo`) dengan SATU material bersama;
  - `gix.gun[kind] = [i0, i1]`;
  - `put()` memilih LOD dari `d` (< 22 m × `zoomK` → LOD1, histeresis 3 m);
  - `buildCharacter` (pemain orang ketiga, lobi) memakai `geo`;
  - jalur lama `createCrowd` memakai `crowdGeo || geo`.
- **`loot.js`**: senjata di tanah (baris 125, instans) → LOD2. `itemGeometry` panel → LOD1.
- **`icons.js`**: tidak diubah kecuali uji menunjukkan `silParts` menggambar BUIS dobel atau tanpa optik bawaan. Bila ya, saring lewat `OPTIC_DEFAULT`.
- **`skins.js`**, **`lobby.js`**: tidak diubah.

### 4.4 Anggaran ±100 bot
- Draw call senjata ≤ 22 (11 jenis × 2 LOD, instans).
- Tris terburuk: 8 dekat × 2,8k + 92 jauh × 450 ≈ 64k (sekarang ≤ 26k).
- Loot di tanah naik ke ≤ 450 per senjata; ukur dengan `renderer.info`.
- Lulus bila, di pemandangan terpadat yang sama: draw call +≤ 12, segitiga +≤ 90k, waktu frame Ultra di M1 +≤ 0,3 ms (median 300 frame, sebelum dan sesudah).

### 4.5 Kriteria lulus M4
- Cek otomatis 4.2 lolos untuk 11 senjata.
- Orang ketiga dan lobi: jarak telapak kiri ke permukaan LOD1 di `_guard` ≤ 10 mm, telapak kanan ke gagang ≤ 8 mm, 11 senjata.
- Tidak ada pop mencolok pada ganti LOD di 22 m (potret 20 m dan 24 m berdampingan).
- 22 skin: kelas bahan benar di LOD1. Lembar kontak 3 skin (Reog, Emas Garuda, satu gelap) × 3 senjata.
- Cadangan tanpa GLB (blokir URL) tetap jalan.
- 0 baris konsol; uji asap pertandingan (terjun → mendarat → ambil senjata → tembak → kill).

### 4.6 Kekurangan §44 (M4c, tiap butir satu commit)
| Butir | Perbaikan | Lulus bila |
|---|---|---|
| Kobra di bawah mutu | Bangun ulang rangka dengan `plate`/loft + bevel bentuk (jembatan atas, perisai tolak-balik, selubung batang ejektor, taji martil). Kontrak M3 tetap (`revolver_sight`, sumbu silinder). | ≤ 11k tris; lembar berdampingan dengan P9 |
| Elang 35.279 tris | Turunkan segmen `slotted_hg`, laras, kenop; buang face tersembunyi | ≤ 30k; IoU siluet terhadap sekarang ≥ 0,99 |
| Pelat bahu Lebah | Popor kawat/rangka berlubang sebagai ganti pelat penuh | Di pinggul popor ≤ 1,5 % layar, dan latar terlihat menembusnya |
| Jari kiri tembus 0,2–0,9 mm (Lebah, Badai) | `wrap_chain(gap=)` per jenis 0,8 → 1,6 mm; Badai dicek di kedua ujung `travel` pompa | Penetrasi BVH maks ≤ 0 mm (dicetak pipeline) |
| Bayangan eye-box 2× tebal | `lensMaterial` `uK` s2 1,2 → 0,8 | Berjalan: sabit gelap ≤ 12 % luas lensa (diam ≤ 3 %) |
| Senjata gelap jadi siluet di pinggul | Cahaya isi belahan + tepi fresnel berwarna langit di shader VM (`vmPatch` / `VM_FS`), kunci cache `vm6` → `vm7`. **Dekat kait Skin v2 (`VM_SKIN_EMIS`, `sfGun`)**: kerjakan terakhir, setelah Skin v2 masuk. | Luminans median bahan `dark`/`poly` di pinggul dalam bayangan ≥ 0,035 linear; tepi atas terbaca; 22 skin tidak berubah mencolok |
| ADS besi Badai/Gada/Gempa berat | Garis bidik naik 3 mm (manik + `_sight`), talang atas receiver; punuk tutup pengumpan Gempa diturunkan | r < 4° tertutup ≤ 28 % (sekarang 34 / 40 / 31 %) |

### 4.7 Urutan dan gerbang visual
1. **§0 hotfix** → commit → lembar G1. Laporkan supaya integrator bisa menggabungnya sendiri.
2. **M4a**: `make_lod` + cek otomatis; tiga perintis (Lebah, Petir, Gempa); runtime 4.3 lengkap, senjata lain sementara memakai `_lod1` lama sebagai `_lod2`; Kobra baru dibangun ke scratch.
3. **GERBANG VISUAL STEVEN — lembar G2**, berhenti sampai disetujui. Nilai sendiri dulu dengan jujur. Isi G2:
   - (a) per perintis: LOD0 | LOD1 | LOD2 tampak samping dan 3/4;
   - (b) di tangan karakter orang ketiga pada 3 m, 10 m, 30 m, lama vs baru;
   - (c) tergeletak sebagai loot + ikon HUD;
   - (d) lobi dengan senjata di tangan;
   - (e) Kobra lama vs baru di orang pertama (pinggul, ADS, inspeksi);
   - (f) tabel tris dan draw call.
4. **M4b**: delapan senjata sisanya + ukur 4.4.
5. **M4c**: tabel 4.6; shader VM paling akhir.

### 4.8 Berkas milik alur lain dan urutan merge
- **Hotfix** hanya menyentuh `weapons.py`, GLB, JSON, dan dua string `?v=7` di `weapons.js`. Gabung paling dulu.
  - Skin v2 perlu mengulang penyelidikan "garis tengah pecah" pada GLB hasil hotfix. Geometri berubah hanya di optik dan BUIS; badan senjata tidak.
  - Kostum (senjata tembus di pratinjau toko) tidak terpengaruh.
- **`rig.js`** (Kostum): urutan yang diusulkan = Kostum merge dulu, lalu commit `rig.js` Senjata M4a di-rebase di atasnya.
- **`weapons.js` shader VM** (dekat kait Skin v2): setelah Skin v2 merge.
- `skins.js`, `lobby.js`, `fxlib.js`, `shapefx.js`, `skinfx.js`: tidak disentuh.

## M5 — garis besar
- Etalase toko dengan optik (`SHOW_OPTIC`), cincin zoom 8× berputar, tutup lensa.
- `<jenis>_magx` (magasin panjang terlihat).
- Goyang dan tahan napas.
- Retikel 2×/4× kembali ke mil sejati bila terbaca.
- Titik HUD disembunyikan saat pisir besi sudah memadai.
- Animasi patah-buka Gada dan pompa Badai dinilai per bingkai.
- Uji 21 skin lain; ukur GPU gabungan dan ponsel.
- Simpan dekoder Draco lokal (lepas dari CDN).

## Risiko
| Risiko | Cadangan |
|---|---|
| Bangun ulang GLB menggeser senjata lain (bake acak, Draco) | K8; bila bergeser, tetapkan seed `bake_vwx` |
| Melubangi sadel memperlihatkan bagian dalam tabung tanpa dinding | Beri `ylathe` dinding dalam tipis `dark`; cek dari pinggul dan inspeksi |
| Cincin belakang terlihat kebesaran di pinggul/pratinjau | Batas `Ri` 6,2 mm; varian takik-U di G1 |
| `ironD` Kilat 0,30 memunculkan popor | Naikkan bertahap sampai K6 lolos; `Ri` ikut rumus |
| Decimate merusak siluet atau kelas warna | Cadangan `plate`; cek IoU dan ambang warna otomatis |
| LOD ganda menambah draw call | Satu material bersama; ambang 22 m bisa turun ke 15 m |
| Bentrok `rig.js` / shader VM | Urutan 4.8; commit terisolasi |
| Cache browser memakai GLB lama | `?v=7` di loader (H5) |
| Hotfix belum pernah dilihat di browser (analisis saya geometri saja) | H0 wajib; bila H0 menunjukkan gejala lain, berhenti dan laporkan |

## Templat paragraf HANDOFF (diisi integrator)
> **§47. Senjata — hotfix pisir + M4 (tanggal) — SUDAH di main, `?v=…`**
> - **Hotfix ADS tanpa scope**: (1) sadel turret `opt_rds` (dan s2/s4/s8) pejal menyumbat tabung → dilubangi; (2) daun BUIS belakang pelat berlubang 4,4 mm → cincin tipis `Ri` 4,2–6,2 mm, pejera depan bertelinga terbuka, lebar tiang per senjata, `ironD` Kilat 0,30. `check_sightlines()` membatalkan ekspor bila garis bidik/optik tersumbat. `weapons.json` v7, loader `?v=7`. Hasil ukur K1–K9: … Lembar: `.wt/_shots/2026-11-25/senjata/{bug-pisir,pisir-sesudah}.jpg`.
> - **M4 model dunia**: `make_lod` (LOD1 …–… tris, LOD2 …–…), node `<jenis>_lod2`, `gunGeometry(kind, lod)`, `addGearParts({crowdGeo})`, dua LOD senjata di `createCrowd3` (ambang … m), loot LOD2. Kinerja sebelum → sesudah: draw call …, tris …, ms … .
> - **§44 yang beres**: … **Belum**: …
> - **Diuji**: … **Belum diuji**: … **Kekurangan**: … **Gerbang visual G2**: disetujui / catatan Steven: …

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/weapons.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/gunkit.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/weapons.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/rig.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/assets/weapons/weapons.json (+ weapons.glb)