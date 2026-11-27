## RINGKASAN

- Rancangan M3b siap dieksekusi. Urutannya Lurik → Komodo → Angklung → Terumbu → bundel + lint → lembar tinjauan, satu commit per skin. Tidak ada pertanyaan yang memblokir.
- **Atlas setelah M3b: 85,16 %** (1.785.856 dari 2.097.152 px; sekarang 77,34 %). Ini hitungan tangan dari `CELLS` dan kode pengepak rak, belum dijalankan. Kelima sel baru muat tepat sampai y = 1024 tanpa mengubah pengepak.
- **Sisa ruang yang benar-benar terpakai** oleh pengepak sekarang hanya ±13 sel 128², atau satu sel [256,256]. Satu siluet pahlawan [256,512] lagi **tidak muat**, jadi M4 wajib didahului keputusan halaman kedua (§5 rancangan). M4 tidak dimulai.
- **Menyimpang dari rancangan 25 Nov:** sel `ikan` jadi [128,256] dengan kepala di atas, bukan [256,128]. Luasnya sama. Alasannya: preset `helix`/`orbit` (mode 7) membuat ujung atas kartu memimpin gerak, sehingga ikan [256,128] akan berenang menyamping.
- **Preset gerak penuh** (`NP` = 32 terpakai semua). Manta dan ikan memakai `helix`; tidak ada preset baru.
- **Bundel:** 5 baris baru (Kayon, Maung, Samudra Raja, Angklung, Komodo) dengan penanda `kostum: true`. `bundles()` diperketat supaya baris itu baru tampil kalau baris kostumnya ada DAN `costume: true`. Sembilan bundel lama tidak berubah.
- **Kekurangan M3a tidak diperbaiki.** Cangkang `killPulse` ada di `weapons.js:613/864` (alur Senjata), bukan berkas saya. Angklung dan Terumbu akan mewarisi perilaku yang sama pada kill ≥ 3 (warna = `th.color`); ini dicatat di lembar tinjauan. Pelajaran Kayon (bintik dari jauh) hanya diterapkan ke pola skin baru.
- **Berkas di luar daftar alur saya yang tersentuh:** `web/game/audio.js` (`VOICES`, `FINISH`, `KFAM`, cabang `water` di `killSting`) dan `fxshapes.js` (atlas). `weapons.js`, `lobby.js`, `rig.js` tidak disentuh.
- **Tidak memblokir, perlu dijawab sebelum M4:** apakah batas tekstur atlas tetap ≤ 9 MB (lalu halaman kedua 512×512 "tema aktif") atau boleh naik ke 12 MB.

## ISI BERKAS RANCANGAN — simpan ke `.wt/_plans/2026-11-26/skinv2-m3b.md`

# Skin v2 M3b — Terumbu, Angklung, Komodo, Lurik (26 Nov 2026)

Lanjutan `.wt/_plans/2026-11-25/skinv2-m3.md` (disebut **R25**) dan rancangan induk `docs/rancangan/2026-11-24/skinv2.md` (**R24**). Yang tidak ditulis di sini mengikuti R25 §M3 "Data tetap", "Pekerjaan per skin", "Matriks uji".

Eksekutor: worktree `.wt/skinv2-m3`, branch `wip/skinv2-m3` (sudah di `b6b7f36`). Port 8851 / 9351 / 9451. Tidak mengubah `?v=` dan `HANDOFF.md`. Satu Chrome headless, `park` saat diam. Pengait uji hanya di `.wt/_tools`.

Templat kode: commit `d0a033f` (Kayon, 173 baris, 6 berkas) dan `f206afe` (Maung, 130 baris, 5 berkas).

## 0. Batas alur

- **Boleh disentuh:**
  - `web/game/skins.js`: hanya akhir `GUN_SKINS`, `BUNDLES`, `bundles()`;
  - `web/game/skinfx.js`: `GUN_FX` dan cabang `SF_GUN`;
  - `web/game/fxshapes.js`, `web/game/fxlib.js`;
  - `web/game/shapefx.js`: hanya bila terpaksa, lihat §2;
  - `web/game/audio.js`: `VOICES`, `FINISH`, `KFAM`, cabang keluarga di `killSting`.
- **Tidak disentuh:** `weapons.js`, `rig.js`, `lobby.js`, `collide/interiors/nav/bots.js`, `costume*.py`, `CHAR_SKINS`. Alur Kostum hanya menyentuh baris `C(...)`, jadi merge `skins.js` bersih.
- **Kekurangan M3a dibiarkan:**
  - cangkang oranye Maung berasal dari `weapons.js:613` (`shell: n >= 3`) dan `:864` (`uC` = `SKIN.color`), berkas alur Senjata;
  - bintik emas Kayon dari jauh tidak diubah.
- **Warisan ke skin baru:** Angklung dan Terumbu punya `glow`, jadi `killAnim` otomatis aktif dan cangkang yang sama muncul pada kill ≥ 3. Jangan diakali dengan `killAnim: false`, karena cabang kill `uSfK` ikut mati. Catat di lembar tinjauan.

## 1. Data per skin (tambah di AKHIR `GUN_SKINS`, harga dari `PRICE[rarity]`)

| id · nama | rarity · koleksi | `GUN_FX` | `th` |
|---|---|---|---|
| `gun_lurik` · Lurik | biasa · wastra | 37 | `{ color: '#8a5a3a' }`; tanpa `fx`, `glow`, `voice` |
| `gun_komodo` · Sisik Komodo | langka · satwa | 34 | `tracer`, `color: '#8f9470'`, `color2: '#d8c23a'`, `fx: { id: 'dampak', shape: 'sisik', pal: 'komodo', lite: true }` |
| `gun_angklung` · Bambu Angklung | epik · panggung | 27 | `tracer`, `flash`, `flame: glint`, `glow: true`, `voice: 'angklung'`, `emblem: 'angklung'`, `color: '#d9c24a'`, `color2: '#4a7a2a'`, `fx: { id: 'angklung' }` |
| `gun_terumbu` · Terumbu Raja | legendaris · bahari | 23 | `coat: true`, `tracer`, `flash`, `flame: glow` toska, `glow: true`, `voice: 'gelembung'`, `emblem: 'terumbu'`, `color: '#19c9c0'`, `color2: '#ff8a7a'`, `fx: { id: 'terumbu' }` |

- Deskripsi toko 1–2 kalimat, bergaya entri Kayon/Maung, sesuai R24 §4.2.
- `GUN_FX` ditambah `terumbu: 23, angklung: 27, komodo: 34, lurik: 37`.
- Koleksi `bahari` mulai tampil di toko begitu Terumbu masuk (koleksi tanpa skin disembunyikan). Periksa di uji toko.

## 2. Pekerjaan per skin (yang berbeda dari templat M3a)

**Aturan bersama pola shader (pelajaran Kayon):**
- Detail berfrekuensi tinggi (garis lurik, manik komodo, ikan kecil) dipudarkan ke warna rata-rata bila `fwidth(koordinat pola)` > ±0,5 periode.
- Detail emisif ikut dipudarkan, supaya dari jauh dan pada `SF_WORLD` tidak jadi bintik.
- Anggaran per cabang: ≤ 2 `sfFbm` + 1 `sfScale4`.
- Nama variabel mengikuti cabang 22/26: `body`, `cls`, `uv`, `p`, `n`, `T`, `sw`, `gb`, `fr`.

**Blok kill:** `#if SF_GUN >= 11` di `skinfx.js:744` kini ikut terkompilasi untuk 34 dan 37, yang tidak beranimasi.
- Ubah syarat menjadi `SF_GUN >= 11 && SF_GUN != 34 && SF_GUN != 37`.
- Ini murah dan tanpa risiko, karena `uSfK` selalu 0 untuk kedua skin itu.

### 2.1 `gun_lurik` (shader saja)
- `SF_GUN == 37`: garis tenun lurus searah laras.
  - Lebar tiap garis dari hash indeks garis; 3 kelas lebar.
  - Warna cokelat sogan, nila, krem.
  - Modulasi benang halus melintang; `rough` 0,9; `metal` 0; `coat` 0; `hgt` ≤ 0,15; tanpa emisi.
- `cls 1`: baja gelap doff. `cls 9`: kuningan pudar.
- Pembeda dari "tenun"/baju: garis lurus halus, tanpa motif (R24 §4.2 tabel pembeda).
- Tidak ada sel, palet, tema, atau suara. `sfx.has()` false, jadi tidak ada tombol "Lihat efek".

### 2.2 `gun_komodo` (lite)
- `SF_GUN == 34`: manik kecil `sfScale4(uv * 60)`.
  - Kubah tumpul, abu-zaitun dengan variasi per manik.
  - ±7 % manik kuning pudar; `rough` 0,85; tanpa emas, tanpa emisi.
  - Harus terbaca beda dari Naga (sisik `uv * 46`, bertepi emas).
- Sel `sisik` [128,128]: **gugus 3 sisik manik** dalam satu sel. Dengan begitu "3 sisik" R24 terpenuhi tanpa mengubah `THEMES.dampak`.
- "Debu" R24 ditiadakan (menyimpang; `dampak` hanya `hit` + `spinPop`).
- Palet `komodo` (krem → zaitun → abu gelap, emisi nyaris nol). Daftarkan juga di larik `pal` `fxlib.js:37`.

### 2.3 `gun_angklung` (epik)
- `SF_GUN == 27`:
  - Ruas bambu sepanjang laras, periode ±9 cm.
  - Buku = cincin gelap + tonjolan `hgt`.
  - Gradasi kuning → hijau dengan serat memanjang.
  - Ikatan rotan beranyam pada `cls 3` dan tiap buku ke-3.
  - Satin (`coat` ≤ 0,3), tidak menyala.
- Cabang kill: buku menyala kuning hangat bergiliran dari pegangan ke moncong, tiga denyut seperti tiga nada.
- Sel `daun_bambu` [128,256] dan `batang_bambu` [64,256] (ruas + buku, pangkal di bawah). Palet `angklung`.
- **Busur bunyi:** cincin `cincin` utuh sebagai cap tegak lurus laras yang membesar (`P.ring`). Tidak ada mekanisme potong, jadi "sebagian" ditiadakan. Saat ADS cincin dimatikan (zona bidik 5 % bersih).
  - Cadangan bila terbaca buruk: sel baru `busur` [256,128]; atlas jadi 86,7 %, masih muat.
- `THEMES.angklung`:
  - tembak: 1 daun terlempar + cincin;
  - isi ulang out/in/bolt: 2 batang kecil beradu (`pop` + `flip`);
  - kill: 3 `batang_bambu` kecil `grow` di atas senjata, lalu daun `fanFast`.
- Finisher "Rumpun Bambu":
  - 9 batang `grow` 1,8–3,2 m melingkar r 0,9 m, bergiliran;
  - 18 daun `helix` turun;
  - 3 cap `ring` di tanah;
  - batang tertinggi dikali `dk` (rumus `fxlib.js:705`);
  - `F.lod` 2: hanya 3 batang + 1 cincin.
- Suara:
  - `VOICES.angklung`: 3 nada segitiga 784/1046 Hz, tremolo 12 Hz, noise bandpass;
  - `FINISH.angklung`;
  - `KFAM.angklung = 'wood'` (keluarga sudah ada).

### 2.4 `gun_terumbu` (legendaris)
- `SF_GUN == 23`:
  - Kaustik toska bergerak: dua lapis gelombang sinus terpilin, bukan fbm.
  - Karang merah muda/jingga: gumpal fbm ber-`hgt` di `cls 2/3`.
  - Kawanan ikan kecil di badan: 3 baris siluet elips berekor yang bergeser sepanjang z.
  - `coat` 1.
- Cabang kill: kaustik menyala menyapu, ikan di badan melesat ke moncong.
- Sel `ikan` **[128,256], kepala di ATAS sel** dan `manta` [256,256], kepala di atas. Palet `terumbu`.
  - Ini menyimpang dari R25 ([256,128]). Pada mode 7 (`helix`, `orbit`) sumbu kartu = arah gerak dan ujung atas memimpin.
  - Semua gerak ikan memakai mode 7. "Melesat" = `helix` dengan radius 0–2 cm.
  - Jangan pakai `dart`/`streak`: pada mode 1 pangkal yang memimpin, sehingga ikan mundur.
- `THEMES.terumbu`:
  - tembak: 3 ikan + `cincin2`;
  - isi ulang: ikan `orbit` di magasin + `gelembung` besar (sel sudah ada);
  - kill: kawanan `orbit` mengitari senjata.
- Finisher "Pusaran Samudra":
  - 36 ikan `helix` dua putaran sampai 3,2 m;
  - 3 riak `ring`;
  - 1 manta 3 m × `dk` dengan `helix` r ±1,6 m setengah putaran di atas korban (n ≥ 5: dua manta).
  - "Mengepak" hanya lewat tekuk statis preset. Catat di lembar bila terbaca kaku.
  - `F.lod` 2: manta + 1 riak saja.
- Suara:
  - `VOICES.gelembung` (base [0.45, 1.2, 0.55]);
  - `FINISH.gelembung`;
  - `KFAM.gelembung = 'water'`;
  - **cabang baru `fam === 'water'`** di `killSting`: sinus meluncur naik + dentum teredam.

**`shapefx.js`:** tidak ada preset baru (`NP` 32 penuh). Kalau manta dengan `helix` tidak lulus gerbang mini, cadangannya `drift` dengan ayun besar. Bukan preset baru.

## 3. Bundel (commit tersendiri)

Tambah di akhir `BUNDLES`:

| id | nama | gun | char |
|---|---|---|---|
| `set_kayon` | Set Kayon | `gun_kayon` | `char_punggawa` |
| `set_maung` | Set Maung | `gun_maung` | `char_maung` |
| `set_samudra` | Set Samudra Raja | `gun_terumbu` | `char_manta` |
| `set_angklung` | Set Angklung | `gun_angklung` | `char_angklung` |
| `set_komodo` | Set Komodo | `gun_komodo` | `char_ranger` |

- Tiap baris baru diberi `kostum: true`.
- `bundles()` menjadi: `BY.has(b.gun) && BY.has(b.char) && (!b.kostum || BY.get(b.char).costume)`.
  - Baris baru tampil hanya bila alur Kostum sudah menambah `C('char_…')` DAN menandainya `costume: true`.
  - Sembilan bundel lama tidak terpengaruh.
- `set_komodo`: senjatanya lite, jadi bonus "finisher +1 tingkat" tidak berlaku. Bila teks kartu di `lobby.js` menjanjikan bonus itu, **jangan ubah `lobby.js`**; laporkan ke integrator.
- Lulus bila (sekarang) `bundles().length === 9`, `bundleOf('gun_terumbu') === null`, dan tab Bundel tetap 9 kartu.

## 4. Atlas: hitungan kapasitas

- **Sekarang:** 1.622.016 px = 77,34 % (cocok dengan HANDOFF §48).
- **Tambahan M3b:** 163.840 px, **total 1.785.856 px = 85,16 %**.
  - `ikan` 32.768
  - `manta` 65.536
  - `daun_bambu` 32.768
  - `batang_bambu` 16.384
  - `sisik` 16.384
  - dengan cadangan `busur`: 86,72 %.
- **Tata letak hasil hitungan tangan atas pengepak (`fxshapes.js:627–646`), WAJIB diverifikasi eksekutor:**

| Rak | Isi | Akhir x |
|---|---|---|
| y 0, tinggi 512 | 2 sel 512 + sel 256 dua tingkat | — |
| y 512, tinggi 256 | `bingkai` … `jumbai` + 4 sel baru, lalu `kilau4`, `tetes` | 2048 |
| y 768, tinggi 128 | 15 sel 128² | 1920 |
| y 896, tinggi 128 | `ombak`, `sisik` | 384 |

  Tinggi habis tepat di 1024, tanpa peringatan "Atlas efek penuh".
- **Sisa yang bisa dipakai pengepak sekarang:**
  - ±13 sel 128² (rak y 896, x 384–2048) + 1 sel di (1920, 768);
  - ATAU sel setinggi 256 selebar total ≤ 256 px.
- **Lubang mati ±49.000 px:** 128×256 di tingkat dua rak 0, dan di bawah dua sel 128 pada rak y 512. Tidak layak dikejar.
- **Satu siluet pahlawan [256,512] lagi tidak muat.** Sel itu mendorong 256 px sel-256 ke rak y 512, rak itu meluap, dan sel 128 jatuh ke y ≥ 1024.

## 5. Yang harus diputuskan sebelum M4 (M4 TIDAK dimulai)

Perkiraan kebutuhan M4: 4 legendaris/epik × (pahlawan 131.072 + ±2 sel kecil) + Rotan ≈ 0,6–0,7 Mpx, ±30 %. Sisa hanya 14,8 %, dan praktis hanya sel 128².

Fakta pendukung:
- di pertandingan hanya tema pemain sendiri yang memancarkan kartu (uji 4);
- lobi hanya memperagakan satu tema;
- `atlas.need()` sudah membangun sel per tema.

| Pilihan | Memori | Kerja | Catatan |
|---|---|---|---|
| **A. Halaman 2 "tema aktif" 512×512, dibangun ulang saat ganti tema (usul)** | 8 + 1 = 9 MB (pas batas uji 11) | `fxshapes.js`: pengalokasi kedua + hapus/bangun. `shapefx.js`: sampler kedua + penanda halaman di `iF`; program tetap 1 | Muat 1 pahlawan [256,512] + 256×512 sel kecil. Ganti tema di lobi = bangun ulang (ukur dulu) |
| B. Halaman 2 statis 2048×512 untuk semua tema M4–M5 | 12 MB (melanggar 9 MB) | Lebih sederhana, tanpa bangun ulang | Perlu izin menaikkan batas |
| C. Pahlawan diperkecil ke [128,256] | 8 MB | Tanpa perubahan mesin | Detail kanal G hilang; gunungan/manta jadi kabur pada 3 m |

Keputusan yang diminta:
1. Batas 9 MB tetap, atau boleh 12 MB?
2. A, B, atau C?

M3b menyediakan datanya (langkah 6):
- waktu `need()` tema Terumbu dan Kayon;
- waktu bangun satu sel [256,512] dan [256,256];
- p95 frame lobi saat itu.

A layak bila bangun ulang satu tema ≤ 100 ms total dan ≤ 8 ms per irisan.

## 6. Langkah berurutan dan titik commit

| # | Langkah | Commit | Lulus bila |
|---|---|---|---|
| 0 | Dasar: catat ukuran 6 berkas (byte + gzip), `renderer.info.programs.length` setelah pemanasan, ms/frame Penuh vs Mati (240 frame), 0 baris konsol di main. Cetak `rects` atlas (x, y, w, h) sebagai pembanding §4 | — | Angka dasar tersimpan di `.wt/_shots/2026-11-26/skinv2/dasar.txt` |
| 1 | Lurik (§2.1) + syarat blok kill 34/37 | "Skin v2 M3b-1: gun_lurik (biasa, SF_GUN 37)" | Etalase 4 sudut + tangan lobi + orang ketiga 5 m: garis terbaca, tidak berkedip/bintik. `has()` false; 0 konsol |
| 2 | Komodo (§2.2) | "Skin v2 M3b-2: gun_komodo (langka, lite, SF_GUN 34)" | Uji 4: `emitted` naik hanya saat dampak. Sel `sisik` terbaca pada 64 px. Tanpa tombol "Lihat efek" |
| 3 | Angklung (§2.3) | "Skin v2 M3b-3: gun_angklung (epik, SF_GUN 27)" | Lihat kriteria bersama |
| 4 | Terumbu (§2.4) | "Skin v2 M3b-4: gun_terumbu (legendaris, SF_GUN 23)" | Kriteria bersama + **arah kepala ikan = arah gerak** di filmstrip tembak, orbit, pilin. Koleksi Bahari tampil |
| 5 | Bundel + penjaga `kostum` (§3) | "Skin v2 M3b-5: lima bundel baru terdaftar (tampil setelah kostumnya ada)" | §3 |
| 6 | Lint data + ukur akhir + data §5 + lembar tinjauan (§7) | Tanpa commit repo (alat dan potret di `.wt/`) | Kriteria bersama; `penilaian.txt` terisi |
| 7 | Lapor ke integrator: isi templat §9, daftar commit, penyimpangan | — | — |

Tiap commit harus berdiri sendiri (asap 0 galat) supaya integrator bisa berhenti di commit mana pun.

**Kriteria bersama (terukur):**
- **Atlas:**
  - tidak ada peringatan "Atlas efek penuh";
  - semua `rect` di dalam 2048×1024;
  - terpakai 85,2 % ± 0,1 (86,7 % bila `busur`);
  - irisan bangun ≤ 8 ms;
  - sel 256 px dan 64 px terbaca.
- **Biaya (kasar; tandai bila mesin sedang dipakai):**
  - Penuh vs Mati saat menembak ≤ +0,15 ms/frame;
  - puncak finisher Terumbu tier 2 dari 5 m ≤ +0,30 ms;
  - `stats().peak` ≤ 96 VM / ≤ 384 dunia;
  - finisher Terumbu tier 2 ≤ 48 kartu dunia, Angklung ≤ 36; kill di senjata ≤ 24 kartu VM.
- **Program shader:** program `shapefx` tidak bertambah. Program bahan senjata bertambah hanya sebesar skin lain saat dipasang (bandingkan dengan Maung).
- **Ukuran:** tidak ada berkas/aset baru di `web/`. Tambahan 6 berkas JS ≤ +80 KB mentah. Batas ini perkiraan dari M3a (303 baris untuk 2 skin); laporkan angka mentah dan gzip.
- **Anti-titik dan keterbacaan:**
  - uji 3 (`fxprobe.js`) dan uji 6 pada 5/15/30/60 m;
  - siluet manta dan batang tertinggi ≥ 3,5 % tinggi layar sampai 60 m;
  - zona bidik 5 % bersih saat ADS.
- **Asap 0 galat** (`cdp logs` kosong) untuk:
  - toko: buka 4 skin, "Lihat efek" Angklung dan Terumbu, tab Bundel;
  - pertandingan orang pertama: 30 peluru, isi ulang, cabut, periksa, kill 1/3/5, finisher;
  - `KeyV` orang ketiga;
  - bot 500 tembakan + 20 kill, `emitted` tidak naik;
  - grafis Hemat; efek skin Mati.
- **Suara:** uji 13 luring untuk `angklung` dan `gelembung` + hitung panggilan `skinCue`/`finisher`. Tidak membuktikan terdengar di perangkat.
- **Lint data** (alat baru `.wt/_tools/lint_skin.js`, lewat `cdp run` dengan `import()` modul; regex sumber bila `THEMES` tak terjangkau), 0 pelanggaran:
  - id dan nama unik;
  - `GUN_FX` unik dan sesuai tabel pesanan R25;
  - harga = `PRICE[rarity]`; koleksi ada;
  - `fx.shape`/`fx.pal` ada di `CELLS`/`PALETTES`;
  - tiap palet terdaftar di larik `pal` `fxlib.js:37`;
  - tiap `voice` punya `VOICES` + `KFAM`;
  - tema penuh punya 9 fungsi (R25 butir 4);
  - **tidak ada pasangan (sel tembak utama, sel finisher utama) kembar**;
  - id bundel unik dan `gun`-nya ada.

## 7. Lembar tinjauan per skin (gerbang mini untuk Steven)

- Alat: `.wt/_tools/gerbang.js`, `vwaktu.js`, `fpskin.js`, `etalase.js`.
- Berkas: `.wt/_shots/2026-11-26/skinv2/tinjau-{terumbu,angklung,komodo,lurik}.jpg` + `penilaian.txt`.
- Eksekutor menilai sendiri secara tertulis lebih dulu, per skin: lulus/ragu/gagal per panel, plus kekurangan yang diketahui.

| Skin | Panel (huruf mengikuti R25 "Gerbang visual") |
|---|---|
| Terumbu | a–g lengkap; finisher n = 1 dan n = 5 (dua manta) |
| Angklung | a–g lengkap |
| Komodo | (a) etalase 4 sudut, (b) diam saja, dampak 4 frame pada dinding 3 m dan 15 m, (f) sel `sisik`, (g) tangan lobi |
| Lurik | (a), (b) diam saja, (g), orang ketiga 5 m dan 15 m |

Tiap lembar memuat satu panel pembanding berukuran sama:
- Terumbu ↔ Mutiara
- Angklung ↔ Rimba
- Komodo ↔ Naga
- Lurik ↔ Karbon

Tujuannya membuktikan tabel pembeda R24 §4.2.

Catat di lembar Angklung dan Terumbu: kill ≥ 3 memunculkan cangkang lama `killPulse` berwarna tema (warisan M3a, bukan cacat baru).

## 8. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Hitungan rak §4 meleset (sel jatuh ke y ≥ 1024) | Langkah 0 mencetak `rects`. Bila meluap: `batang_bambu` memakai ulang `pilar` berpalet `angklung`, atau `sisik` memakai ulang `serpih`. Jangan menaikkan `AH` |
| Ikan/manta berenang mundur atau menyamping | Filmstrip pertama Terumbu memeriksa arah. Semua gerak di mode 7; cadangan manta = `drift` |
| Manta kaku (tanpa kepak) | Terima dan catat. Preset kepak menunggu keputusan §5 (`NP` penuh) |
| Kawanan ikan di badan senjata jadi bintik dari jauh | Pudar `fwidth` (§2). Bila masih: ikan hanya di view-model (`#ifndef SF_WORLD`) |
| Cincin bunyi Angklung menutup bidikan | Mati saat ADS; ukuran dibatasi ≤ 22 % tinggi layar (aturan Neon M2s) |
| 34/37 adalah id ≥ 11 pertama tanpa animasi | Syarat blok kill diperketat (§2). Cari asumsi lain dengan grep sebelum commit 1 (saya hanya menemukan `skinfx.js:744`) |
| Alur Kostum menambah `C('char_maung')` tanpa `costume: true` | Penjaga `kostum` di `bundles()` |
| Alur Senjata mengubah LOD1 / shader VM sesudah ini | Ulangi panel (g) setelah Senjata digabung. Urutan gabung: Skin M3b dulu, shader VM Senjata paling akhir |
| Bentrok `audio.js` dengan alur lain | Perubahan hanya menambah entri + satu cabang `water`; sebutkan di laporan |
| Angka ms tidak sah (mesin dipakai bermain) | Tandai "kasar"; ukur ulang saat diam |
| Jatah pemakaian habis di tengah | Urutan Lurik → Komodo → Angklung → Terumbu; tiap commit utuh. Terumbu boleh ditunda |
| Keberatan budaya | R24 §4.5. Angklung dan komodo tanpa tokoh/wajah; manta dan ikan generik |

## 9. Templat paragraf HANDOFF (diisi integrator)

> ## NN. Skin v2 M3b — Terumbu Raja, Bambu Angklung, Sisik Komodo, Lurik (tgl) — STATUS, `?v=…`
> - **Skin baru**: `gun_terumbu` (legendaris, SF_GUN 23), `gun_angklung` (epik, 27), `gun_komodo` (langka, lite, 34), `gun_lurik` (biasa, shader saja, 37). Commit: ….
> - **Atlas**: sel `ikan`, `manta`, `daun_bambu`, `batang_bambu`, `sisik` (+ `busur`?); palet `terumbu`, `angklung`, `komodo`; terpakai … % (hitungan 85,2 %); sisa praktis … sel 128².
> - **Suara**: `gelembung` (keluarga baru `water`), `angklung` (`wood`).
> - **Bundel**: 5 baris terdaftar (`set_kayon`, `set_maung`, `set_samudra`, `set_angklung`, `set_komodo`); tampil setelah kostum ber-`costume: true` ada. Tampil sekarang: ….
> - **Biaya**: Penuh vs Mati … ms; puncak finisher Terumbu … ms; puncak … VM / … dunia; program shader … vs …; JS +… KB (gzip +… KB).
> - **Diuji**: … (uji 1–15 mana saja; orang ketiga, bot, Hemat). **Belum diuji**: … (telinga Steven untuk suara; mesin diam untuk GPU).
> - **Lembar tinjauan**: `.wt/_shots/2026-11-26/skinv2/tinjau-*.jpg` + `penilaian.txt` → keputusan Steven: ….
> - **Menyimpang dari rancangan**: `ikan` [128,256] kepala di atas; busur bunyi = cincin utuh; Komodo tanpa debu; ….
> - **Kekurangan**: cangkang `killPulse` kill ≥ 3 ikut pada Angklung/Terumbu (warisan M3a, `weapons.js`); manta tanpa kepak; ….
> - **Keputusan sebelum M4** (§5): batas 9 MB vs 12 MB; halaman kedua A/B/C; data ukur: `need()` … ms, sel [256,512] … ms.
> - **Antrean ke Kostum**: `char_manta`, `char_angklung`, `char_ranger`, `char_punggawa`, `char_maung`. **Ke Senjata**: ulangi panel (g) setelah LOD1/shader VM.
> - **Berikutnya**: M4 (Phinisi, Cendrawasih, Api Biru, Tari Piring, Rotan), TIDAK dimulai sebelum §5 diputuskan.

### Critical Files for Implementation

- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/fxlib.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/fxshapes.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skinfx.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skins.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/audio.js

Rujukan lain:
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/shapefx.js (mode 7 dan tabel preset; dibaca saja kecuali terpaksa)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_plans/2026-11-25/skinv2-m3.md
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/docs/rancangan/2026-11-24/skinv2.md (§4.2–§4.5)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/gerbang.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/fxprobe.js