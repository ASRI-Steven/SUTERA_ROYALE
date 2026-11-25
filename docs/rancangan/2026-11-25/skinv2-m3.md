## RINGKASAN (baca dulu)

**Yang TIDAK saya lakukan:** berkas `.wt/_plans/2026-11-25/skinv2-m3.md` dan lembar kontak `bug-garis.jpg` tidak dibuat, dan bug tidak direproduksi di peramban. Sesi saya dikunci mode baca-saja (dilarang membuat berkas, worktree, tangkapan layar, atau menjalankan server/Chrome), dan itu mengalahkan instruksi tugas. Rancangan lengkap ada di bawah garis; tolong simpan ke path tersebut.

- **Akar masalah hotfix: dugaan terkuat dari pembacaan kode, BELUM dibuktikan di layar.** Di toko, mode `aim('show')`, senjata etalase melayang 1,9 m di depan dan 0,55 m di kiri anggota regu 0. Anggota itu memegang senjata LOD1 yang diberi skin yang sama lewat `stage.gunPreview(s.id)`, sehingga dua senjata ber-skin emas bertumpuk di layar.
- **Kecocokan dengan gambar:** baju ungu-biru + rompi zaitun = `BASE_OUTFIT` anggota 0 (`shirt #503EBA`, `gear #4c5340`). Kolom emas pecah di atas/bawah = senjata LOD1 di tangannya. Strip terang vertikal = kemeja dalam `#d9d5cc` atau sapuan emas. Garis biru = baju terlihat lewat celah mesh senjata etalase (milik alur Senjata bila terbukti).
- **Bukti pendukung:** `.wt/_shots/skins/lg_gun_garuda.jpg` (18 Nov, sebelum senjata dibangun ulang) memperlihatkan komposisi yang sama: senjata emas di tangan tampak sebagai batang di belakang etalase.
- **Kandidat kipas sayap/`pilar` nyaris tersingkir:** kartu berbentuk hanya punya jangkar orang pertama (`A`) dan etalase (`S`). Senjata di tangan karakter tidak pernah mendapat kartu, dan kipas etalase dibangun menghadap kamera.
- **Langkah pertama eksekutor:** diagnosis D0 (±15 menit, 4 potret) untuk membuktikan atau menggugurkan dugaan ini sebelum memperbaiki.

**Milestone:** §0 hotfix → M2s (sisa §45: 8 butir) → M3a (Kayon + Maung) → gerbang visual Steven → M3b (Terumbu, Angklung, Komodo, Lurik) → M4, M5 garis besar.

**Pertanyaan untuk Steven:**
1. Garis mana yang dimaksud: kolom emas vertikal, strip terang, atau garis biru horizontal? Dan apakah itu di toko dengan senjata etalase melayang?
2. Saat etalase senjata tampil, boleh regu disembunyikan? Alternatifnya hanya senjata di tangan yang disembunyikan; karakter tetap jadi latar dan garis biru bisa tetap ada.
3. Siluet `gunungan` (Kayon) abstrak tanpa wajah/hewan: setuju, atau pakai cadangan kelir + bayangan daun?

**Lembar kontak:** tidak ada (lihat di atas).

**Berkas milik alur lain yang tersentuh:** `lobby.js` (Kostum). Usul urutan merge: §0 Skin → Kostum → M2s-7 (kartu bundel). `weapons.js` dan `tools/blender/*` tidak disentuh.

---

# Skin v2 — rancangan §0 hotfix + M2s + M3 (25 Nov 2026)

Eksekutor: worktree `.wt/skinv2-m3`, branch `wip/skinv2-m3` dari main `afa8fe8`. Commit per bagian yang lolos uji. Tidak mengubah `HANDOFF.md` atau `?v=`. Port 8841/9341/9441.

## §0 HOTFIX "garis tengah pecah" (commit pertama, terpisah)

### 0.1 Temuan dari kode (belum direproduksi)

- **Komposisi toko.** `lobby.js:593` memanggil `build(0)`, `gunPreview(id)`, `gunShow(id, kind)`, `aim('show')`.
  - Etalase di `SHOW = S + u·1,9 − r·0,55`, y 1,25 (`lobby.js:137`); kamera 1,12 m dari etalase, FOV 34.
  - Anggota 0 di `S` memegang `ar` + rompi 2 (`SLOTS[0]`, baris 73) dengan `BASE_OUTFIT` (baris 71).
  - Hitungan layar: etalase (0,82 m di 1,12 m) menutup ±0,67 NDC; dada anggota 0 (di 3,02 m) jatuh di +0,34 NDC, tepat di belakang etalase. Ayunan kamera ±0,085 rad dan `setOffset` panel menggesernya.
  - Senjata di tangan = geometri `_lod1` lama (`weapons.js gunGeometry`) + `worldGunMaterial` (`skins.js:170`, kelas bahan ditebak dari warna verteks).
- **Kartu berbentuk tidak bisa menempel di senjata tangan.** `fxlib.js` hanya punya jangkar `A` (orang pertama) dan `S` (etalase).
  - `fire()` orang ketiga hanya memanggil `fireWorld` dari titik dada; `kill()` hanya finisher di korban.
  - Di lobi kartu hanya lahir dari tombol "Lihat efek".
  - `showRig()` memilih `S.b` = kanan kamera, jadi kipas menghadap kamera, bukan menyamping.
  - Umur kartu terlama ±2,0 dtk < `demoT` 2,5 dtk, jadi meja putar belum jalan lagi saat kartu masih hidup.
- **Cacat kecil nyata (H2).** Kejadian peragaan dijadwalkan 0,30–0,35 dtk, saat meja putar masih mengejar `demoRot` (laju 9/dtk, sisa ±5–7 % dari sudut awal, sampai ±12°). Kartu hidup di ruang senjata, jadi kipas ikut terpuntir sedikit.
- **Kandidat pola (H3).** `sfProj` (`skinfx.js:46`) memilih proyeksi menurut sumbu normal dominan. Di permukaan membulat (popor Garuda M3) pola sisik terpotong sepanjang garis `|n.y| = |n.x|`, yaitu garis memanjang di punggung receiver/popor. Warnanya emas/cokelat, bukan biru.
- **Garis biru (H4).** Paling mungkin baju `#503EBA` terlihat lewat celah antar-bagian mesh etalase (rel ↔ handguard `slotted_hg`). Itu geometri GLB milik alur Senjata.

### 0.2 D0 — diagnosis wajib sebelum memperbaiki (±15 mnt, tanpa ubah kode)

1. Jalankan `serve.mjs` pada `web/` worktree dan satu `cdpd`.
2. Isi koin lewat console, buka Toko → Senjata → `gun_garuda` (ulang untuk `gun_songket`).
3. Potret 8 sudut meja putar (set `show.rot` lewat waktu, tiap 45°) dalam empat keadaan:
   - A: apa adanya;
   - B: `__G.lobby` → `members[0].ch.root.visible = false`;
   - C: efek skin Mati (`__G.sfx.setLevel(0)`);
   - D: `scene.background` magenta sementara + regu disembunyikan (mencari celah mesh).
4. Ulangi A untuk keempat tombol "Lihat efek", lalu grafis Hemat.
5. Di pertandingan: orang pertama dan `KeyV` (orang ketiga): diam, cabut, periksa, tembak, isi ulang, kill 1/3/5 (bot dijatuhkan lewat `__G.kill`).
6. Montase ke `.wt/_shots/2026-11-25/skinv2/bug-garis.jpg`.

Keputusan:

| Hasil | Akar | Perbaikan |
|---|---|---|
| Artefak hilang di B | H1 komposisi | 0.3 |
| Hanya muncul saat peragaan, hilang di C | H2 kipas terpuntir / menyamping | 0.4a |
| Tetap ada di B + C, di permukaan senjata | H3 jahitan `sfProj` | 0.4b |
| Piksel magenta di dalam siluet (D) | H4 celah GLB | 0.4c, lapor ke alur Senjata |

### 0.3 Perbaikan H1 (`web/game/lobby.js`, ±12 baris; berkas ini juga milik alur Kostum)

- Tambah `squadVis(v)` di `createStage`: set `m.ch.root.visible = v` untuk semua anggota. Aura ikut karena anak `root`; kalau tidak, set `ch.aura` juga.
- `gunShow()` memanggil `squadVis(false)`; `gunHide()` memanggil `squadVis(true)`.
- Di akhir `build(i)`: `ch.root.visible = !show.root.visible`. Perlu karena baris 593 memanggil `build(0)` tepat sebelum `gunShow`.
- `headXY()` mengembalikan `false` bila anggota tersembunyi (label nama).
- Manekin finisher (`show.man`) tidak disentuh.
- Bila Steven memilih alternatif (pertanyaan 2): hanya `setGear('gun_'+kind, false)` selama etalase tampil, dan `SHOW` digeser ke `− r·1,35`.

### 0.4 Perbaikan cabang lain

- **a (H2):** di `fxDemo`, kejadian pertama dijalankan saat `|show.rot − demoRot| < 0,02`, bukan pada 0,30 dtk tetap (antrean menunggu syarat itu, batas 0,8 dtk). `demoT` dihitung dari saat itu.
- **b (H3):** di `sfGun` untuk `SF_GUN == 18` dan `13`, ganti `sfProj` keras dengan bobot. Pola dihitung di dua proyeksi teratas dan dicampur `smoothstep` selebar 0,15 pada selisih `|n|`. Hanya dua skin itu dulu; biaya +1 `sfScale4`.
- **c (H4):** tidak diperbaiki di alur Skin. Tulis nama senjata, node, dan koordinat celah ke laporan untuk alur Senjata (`tools/blender/weapons.py`).

### 0.5 Kriteria lulus

- Lembar 8 sudut × {garuda, songket} × {Ultra, Hemat} setelah perbaikan: hanya SATU senjata di bingkai etalase, tidak ada bentuk emas di luar siluetnya.
- Selama etalase tampil: `members.every(m => !m || !m.ch.root.visible)`.
- Setelah toko ditutup: semua anggota tampil dan senjata di tangan ber-skin `profile.equipped.weapon`.
- Peragaan Finisher: manekin tampil, kamera kembali ke etalase.
- 10 tema lain: satu potret etalase + satu potret peragaan Kill tiap tema.
- 0 baris konsol.

## M2s — sisa §45 (sebelum skin baru; satu commit per butir)

Anggaran tetap: puncak ≤ 96 kartu VM / ≤ 384 dunia; Penuh vs Mati ≤ +0,15 ms/frame saat tembak; program shader tidak bertambah setelah pemanasan.

| # | Butir | Berkas · fungsi | Perubahan | Lulus bila |
|---|---|---|---|---|
| 1 | Isi ulang tak terlihat di orang pertama (semua tema) | `fxlib.js` `update()` + `magOut` | Lihat "Rincian butir 1" di bawah tabel | 11 tema × AR/shotgun/revolver: di frame out/in/bolt ada ≥ 1 kartu ≥ 24 px yang seluruhnya di dalam layar |
| 2 | Magma kecil di orang pertama | `fxlib.js` `THEMES.magma.fire/killGun` | Ukuran `lidah_api` non-etalase ×1,5; kill +1 lidah | Lidah ≥ 48 px di pinggul 720p; zona bidik tetap bersih |
| 3 | Cincin Neon terlalu besar | `THEMES.neon.killGun` | Ukuran `0,08 + 0,035·i + 0,015·tier`; geser `p` −0,02·`R.b` | Kotak cincin ≤ 22 % tinggi layar, tepi kanan ≥ 4 % dari tepi layar, beruntun 5 |
| 4 | Awan Petir pipih | `fxshapes.js` sel `awan` → [256,256]; `THEMES.petir` | Awan = 3–5 gumpal bertumpuk (asp 1,2–1,4, geser depan-belakang 0,15 m) pada finisher/kill/inspect | Kotak gugus awan: tinggi/lebar ≥ 0,45; dinilai di lembar |
| 5 | Kilau putih cabut/periksa dari shader lama | `skinfx.js` suku `sw` di blok `SF_GUN ≥ 11` | Warna `sw` = warna tema, bukan putih; penguat 3,0 → 1,0. `weapons.js:829–833` TIDAK disentuh | Cabut/periksa 11 tema: tidak ada pita putih jenuh; kartu berbentuk tetap dominan |
| 6 | Kolam Points lama | `killfx.js` | Hapus `pool`, `STYLES`, `fx()`, A/B; `active` → 0. Cek dulu pemakai `kills.active` | Draw call diam ≤ sebelumnya; kill/knock tetap berdenting |
| 7 | Kartu bundel | `skins.js` `BUNDLES` (9 pasangan lama, §4.4) + `lobby.js`/`lobby.css` | Harga = jumlah yang belum dimiliki; baris yang id-nya tidak ada di katalog dilewati. Bonus set: `sfx.kill(..., bonus)` → tier +1 | Uji 14: koin berkurang tepat; 0 tombol mati |
| 8 | Dampak 7 skin langka | `skins.js` `fx:{id:'dampak', shape, pal, lite:true}`; `fxlib.js` `THEMES.dampak` | Hanya `impact`. `has()` mengembalikan false untuk `lite` supaya tidak ada tombol "Lihat efek" | Uji 4: `emitted` hanya naik saat dampak; biasa/default tetap 0 |

Rincian butir 1:
- Akar: titik magasin jatuh di tepi atau di bawah layar selama animasi.
- `A.gun` sudah di ruang kamera VM. Hitung NDC titik magasin: `y / (−z · VM_TAN)`.
- Bila `ndcY < −0,55` atau `|ndcX| > 0,8`, geser `A.mag` sepanjang garis `mag0 → top` sampai masuk (≤ 6 langkah, tanpa alokasi).
- Di `cue()`: `V.sizeK = 1,3` selama `theme.cue`.

Urutan dengan alur Kostum: butir 7 menyentuh `lobby.js`; dikerjakan TERAKHIR di M2s dan di-rebase setelah perbaikan toko Kostum masuk. Butir 1–6 dan 8 bebas bentrok.

## M3 — gelombang 1

### Data tetap (jangan diubah eksekutor)

- `GUN_FX` 22–37 dipesan sesuai urutan tabel §4.2: kayon 22, terumbu 23, phinisi 24, cendrawasih 25, maung 26, angklung 27, ijen 28, piring 29, jepara 30, perak 31, layang 32, rempah 33, komodo 34, rotan 35, sasirangan 36, lurik 37.
- Harga dari `PRICE[rarity]`.
- Koleksi baru `satwa`, `bahari`, `kriya` di akhir `COLLECTIONS`.
- Entri `G(...)` ditambah di AKHIR `GUN_SKINS`.

### Pekerjaan per skin senjata

1. `skinfx.js`: cabang `SF_GUN == n` di `sfGun`, harus benar juga dengan `SF_WORLD`. Skin epik/legendaris menambah cabang kill `uSfK`.
2. `skins.js`: entri + `fx:{id}`.
3. `fxshapes.js`: sel + palet; nama palet juga didaftarkan di larik `pal` `fxlib.js:37`.
4. `fxlib.js`: `THEMES[id]` lengkap (fire, fireWorld, impact, cue, equip, inspect, killGun, finisher, knock).
5. `audio.js`: `VOICES`, `FINISH`, `KFAM` (keluarga baru `wood`, `water`).

`weapons.js` dan `lobby.js` tidak perlu diubah.

### M3a — perintis (2 skin)

- **`gun_kayon`** (legendaris): menguji siluet pahlawan + keluarga bunyi `wood` + cahaya dari balik tatahan.
  - Sel `tatah` [128,256], `gunungan` [256,512].
  - Palet `kayon` (hitam, emas, ambar).
  - Finisher "Tancep Kayon" persis §4.2; n ≥ 3 dua pengapit.
- **`gun_maung`** (epik): menguji sabetan cepat.
  - Sel `cakar` [256,256], `jumbai` [64,256].
  - Palet `maung` jingga doff.
  - Finisher "Terkam".
- **Mesin:** siluet pahlawan memakai preset baru `hero` (mode 6 tanpa goyang + ayun kiri-kanan dua kali) dan `slash` (mode 1, masuk 0,03 dtk, keluar 0,18 dtk). Maksimum +2 preset; `NP` = 32, sekarang terpakai 31, **cek dulu**. Bila penuh, pakai ulang `grow` dan `streak` dengan parameter emisi.
- **Anggaran:**
  - finisher Kayon tier 2 ≤ 40 kartu dunia; kill di senjata ≤ 24 kartu VM;
  - puncak finisher legendaris dari 5 m ≤ +0,30 ms;
  - atlas tetap 2048×1024: terpakai ±64 %, sel M3 ±0,39 Mpx masih muat, **verifikasi pengepakan rak**;
  - bangun 2 sel ≤ 8 ms per irisan.

**Gerbang visual Steven.** Satu lembar per skin, ditambah satu lembar pembanding Garuda di ukuran yang sama:
- (a) etalase 4 sudut (0/90/180/270°);
- (b) orang pertama: diam, tembak pinggul, tembak ADS, isi ulang out/in/bolt, cabut, periksa;
- (c) filmstrip kill di senjata n = 1/3/5 (4 frame tiap n);
- (d) finisher 8 frame dari 5 m, lalu 1 frame puncak dari 15/30/60 m;
- (e) orang ketiga dari belakang: tembak + finisher;
- (f) sel atlas 256 px dan 64 px;
- (g) senjata di tangan karakter lobi, 1 frame.

Berkas: `.wt/_shots/2026-11-25/skinv2/gerbang-kayon.jpg`, `gerbang-maung.jpg`. Eksekutor menilai sendiri secara tertulis lebih dulu. **M3b tidak dimulai sebelum Steven setuju.**

### M3b — sisanya (setelah gerbang)

- `gun_terumbu`: sel `ikan` [256,128], `manta` [256,256]; palet `terumbu`; suara `gelembung` (`water`). Kawanan = preset `helix`/`orbit` yang ada; ekor menekuk lewat `tekuk`.
- `gun_angklung`: `daun_bambu` [128,256], `batang_bambu` [64,256]; busur bunyi = `cincin` sebagian; suara `angklung` (`wood`).
- `gun_komodo` (langka): `fx` lite, dampak `sisik` [128,128] + debu.
- `gun_lurik` (biasa): shader saja.
- Kartu bundel baru didaftarkan, tetapi baru tampil setelah kostumnya ada.
- Lint data (uji 15): tidak ada pasangan (bentuk tembak, finisher) kembar.

### Pembagian dengan alur Kostum

- **Sisi Skin v2 (branch ini):**
  - API `sfx.charEvent(agent, ev)` dengan ev = kill / run / land / reload;
  - `THEMES[id].char` per §4.3 kolom "Reaksi berbentuk" (kartu dari posisi tulang, jalur `legacy`);
  - kait di `main.js`/`player.js` (kejadian langkah/mendarat sudah ada untuk suara; pakai ulang);
  - baris `BUNDLES`.
  - **Tidak** menambah entri `C('char_…')`: tanpa GLB kostum toko akan menjual ganti-palet.
- **Diantrekan ke alur Kostum** (`tools/blender/costumes.py`, `costume_parts.py`; satu eksekutor saja), urutan:
  1. `char_maung` (2 rantai, tanpa mech);
  2. `char_ranger` (1 rantai);
  3. `char_angklung` (pegas rak);
  4. `char_punggawa` (kayon punggung statis dulu, mech di Kostum M5);
  5. `char_manta` (mech sayap, Kostum M5).
  - Spesifikasi siluet/bahan: `skinv2.md` §4.3.
  - Alur Kostum juga yang menambah baris `C(...)` di `skins.js`, satu baris di akhir `CHAR_SKINS`. Skin v2 hanya menyentuh `GUN_SKINS` dan `BUNDLES`, jadi merge bersih.
- **Urutan merge yang diusulkan:** §0 Skin → perbaikan toko Kostum (`lobby.js`) → M2s (butir 7 terakhir) → M3a → gerbang → M3b ∥ kostum Maung/Ranger.
- **Alur Senjata** (`weapons.js`, `weapons.json`, `weapons.py`): tidak bersinggungan. Setelah Senjata M4 (LOD1 baru), ulangi potret (g) karena tebakan kelas bahan dari warna verteks bisa bergeser.

## Matriks uji (rancangan §7) di headless

| # | Realistis? | Catatan |
|---|---|---|
| 1 atlas | Ya | Gambar `atlas.tex` ke kanvas; montase |
| 2 filmstrip | Ya | Butuh waktu virtual: tulis alat BARU `.wt/_tools/vwaktu.js` (ganti `performance.now` + rAF manual 60 Hz); jangan ubah alat lama |
| 3 anti-titik | Ya | Alat baru `.wt/_tools/fxprobe.js`: baca buffer instans `__G.sfx.world` / `vmLayer` + kamera, hitung tinggi px (meniru rumus `px` di VS) |
| 4 tanpa efek | Ya | `__G.sfx.stats()` |
| 5 zona bersih | Sebagian | Hitung dari `fxprobe` (kotak kartu vs radius 5 %), bukan render terpisah |
| 6 keterbacaan 5–60 m | Ya | `__T.at` + selisih frame Penuh vs Mati |
| 7 GPU | Kasar saja | Kueri waktu di ANGLE Metal headless tidak andal, dan Steven sedang bermain: pakai selisih ms/frame 240 frame, jalankan singkat. Angka sah perlu mesin diam |
| 8 CPU/heap | Ya | `performance.now` di sekitar `sfx.update`; sampling heap CDP |
| 9 batas keras | Ya | `stats().peak` |
| 10 program shader | Ya | `renderer.info.programs.length` |
| 11 atlas waktu | Ya, kasar | |
| 12 tahan gagal | Ya | Lempar galat lewat monkeypatch console di halaman uji |
| 13 suara | Ya, luring | `OfflineAudioContext` di halaman: pusat spektrum + korelasi amplop. Tidak membuktikan terdengar di perangkat |
| 14 toko | Ya | |
| 15 lint katalog | Ya | Skrip node membaca `skins.js` / `fxlib.js` |

Uji minimal yang belum pernah ada:
- **Orang ketiga:** `KeyV`, lalu tembak 30 peluru + kill 1/3/5 + isi ulang. Lulus bila `vmLayer` alive = 0, kartu dunia lahir ≤ 0,3 m dari moncong model dunia (sekarang titik dada + 0,75 m: catat selisihnya), dan finisher tampil.
- **Kendaraan:** duduk penumpang bersenjata, tembak 30 peluru, kill 1. Lulus bila 0 galat dan kartu tidak lahir di dalam kabin (jarak ke kamera ≥ 0,45 m).
- **Pemain lain:** bot menembak 500× + 20 kill bot. `emitted` tidak naik (uji 4).
- **Suara:** monkeypatch hitung panggilan `audio.finisher` / `skinCue` per kejadian + uji 13. Suara nyata tetap perlu telinga Steven.

## M4–M5 (garis besar)

- **M4:** Phinisi, Cendrawasih, Api Biru, Tari Piring + Rotan (lite). Sebelum mulai putuskan kapasitas atlas: 2048×1024 penuh setelah M3; batas tekstur 9 MB melarang 2048². Pilihan: halaman kedua khusus siluet pahlawan, dibangun malas hanya untuk tema terpasang. Tiap legendaris lewat gerbang visual mini (1 lembar).
- **M5:** Jepara, Perak, Layang, Rempah + Sasirangan; ukur akhir (uji 7 di mesin diam); penghapusan sisa `killAnim`/`killPulse` lama bila Steven setuju; paragraf HANDOFF penutup.
- **Kostum pasangan M4–M5:** mengikuti Kostum M4/M5 (emisi, mech).

## Risiko

| Risiko | Mitigasi |
|---|---|
| Akar §0 bukan H1 | D0 wajib; tabel cabang 0.4; jawaban Steven atas pertanyaan 1 |
| Menyembunyikan regu tidak disukai Steven | Alternatif di 0.3 sudah ditulis; ±6 baris |
| Bentrok `lobby.js` dengan Kostum | Perubahan Skin di `lobby.js` dibatasi ke §0 dan M2s-7; urutan merge di atas |
| Geser titik isi ulang membuat kartu "lepas" dari magasin | Geser hanya sepanjang garis mag→top, maks 6 cm; kalau masih di luar layar, pakai `port` |
| `NP` preset penuh | Cek sebelum M3a; pakai ulang preset |
| Atlas penuh di M4 | Halaman kedua malas; jangan menaikkan `AH` |
| Keberatan budaya (gunungan, loreng) | §4.5; cadangan kelir; gerbang M3a |
| Senjata M4 mengubah LOD1 → kelas bahan skin dunia salah | Ulangi potret (g); usul ke Senjata: atribut kelas eksplisit di LOD1 |
| Ukuran GPU tak sah karena mesin dipakai bermain | Tandai angka "kasar"; ukur ulang saat diam |
| Jatah pemakaian | Urutan ketat: §0 → M2s-1 → M2s-5 → M3a; sisanya boleh ditunda |

## Templat paragraf HANDOFF (diisi integrator)

> ## NN. Skin v2 — hotfix etalase + M2s + M3a/M3b (tgl) — STATUS, `?v=…`
> - **Hotfix "garis tengah pecah"**: akar = … (hasil D0: A/B/C/D); perbaikan = … (`lobby.js …`); lembar `bug-garis.jpg`.
> - **M2s**: isi ulang terlihat (titik magasin dijepit ke layar), Magma, Neon, awan Petir, kilau `sw`, kolam Points dihapus, kartu bundel (9), dampak 7 skin langka.
> - **M3a/M3b**: skin baru … (`SF_GUN` …), sel atlas …, palet …, suara …; atlas terpakai … %.
> - **Biaya**: Penuh vs Mati … ms; puncak … VM / … dunia; program shader … vs ….
> - **Diuji**: … (uji 1–15 mana saja; orang ketiga, kendaraan, bot). **Belum diuji**: ….
> - **Gerbang visual**: lembar `gerbang-*.jpg` → keputusan Steven: ….
> - **Menyimpang dari rancangan**: ….
> - **Kekurangan** / **Antrean ke Kostum** (Maung, Ranger, Angklung, Punggawa, Manta) / **Lapor ke Senjata** (celah mesh …).
> - **Berikutnya**: ….

### Critical Files for Implementation

- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/lobby.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/fxlib.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skinfx.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/fxshapes.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skins.js

Berkas terkait lain: `web/game/shapefx.js`, `killfx.js`, `audio.js`; rujukan gambar `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/skins/lg_gun_garuda.jpg`.