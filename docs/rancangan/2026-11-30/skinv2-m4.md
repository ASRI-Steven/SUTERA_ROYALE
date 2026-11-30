# Skin v2 M4 — Phinisi, Cendrawasih, Api Biru, Tari Piring, Rotan + atlas halaman 2 (30 Nov 2026)

Lanjutan `docs/rancangan/2026-11-26/skinv2-m3b.md` (**R26**), `docs/rancangan/2026-11-25/skinv2-m3.md` (**R25**) dan rancangan induk `docs/rancangan/2026-11-24/skinv2.md` (**R24**). Yang tidak ditulis di sini mengikuti R25 "Data tetap", "Pekerjaan per skin", "Matriks uji" dan R26 §2 "Aturan bersama pola shader".

Dibaca di checkout main `a5ce669`. Perancang tidak mengubah repo dan tidak menjalankan server, Chrome, atau Blender. Semua nomor baris di bawah dari commit itu.

## RINGKASAN

- Rancangan siap dieksekusi. Urutan: ukur dasar → mekanisme halaman 2 (tanpa sel) → Rotan → Phinisi → **gerbang Steven** → Cendrawasih → Api Biru → Tari Piring → bundel + lint → lembar tinjauan.
- **Atlas sekarang (saya hitung dengan menjalankan ulang pengepak `fxshapes.js:734–752` di node):** 50 sel, 1.785.856 dari 2.097.152 px = **85,16 %**, sisa 311.296 px. Cocok dengan HANDOFF §52.
- **Sisa yang benar-benar bisa dipakai pengepak:** 13 sel 128² (R26 menulis "±13 + 1"; lubang di (1920, 768) ternyata mati, pengepak tidak pernah kembali ke rak itu), ATAU satu [256,256], ATAU dua [128,256]. Satu [256,512] membuat 5 sel meluap.
- **Halaman 2 (pilihan B):** tekstur kedua 2048×512 dengan tata letak tabel tetap, bukan pengepak. M4 memakai tepat 50,00 % (524.288 px); separuh kanan kosong untuk M5. Halaman 1 tidak digeser satu piksel pun.
- **Shader:** satu sampler dan satu varying baru, penanda halaman ditumpangkan di `iF.x` (+2). Sumber shader tetap satu, jadi jumlah program `shapefx` seharusnya tidak berubah. Belum dibuktikan di peramban.
- **Memori:** dua halaman = 12.582.912 B = tepat 12 MiB (12,58 MB desimal). Unduhan aset 0 B; JS bertambah ±75 KB mentah (perkiraan).
- **Semua lima ID M4 baru**; tidak ada yang sudah ada di katalog. `SF_GUN` 24, 25, 28, 29, 35 sudah dipesan (`skinfx.js:440`), belum dipakai.
- **Preset gerak tetap 32 (penuh).** Tidak ada preset baru; lengkung surai Cendrawasih dipanggang di sel dan dicerminkan lewat sumbu samping terbalik.
- **Menyimpang dari R24:** siluet burung `cendrawasih` ditambahkan; Api Biru mendapat sel sendiri (`api_biru`, `belerang`), bukan `lidah_api` berpalet biru; dampak Rotan memakai sel `anyam`, bukan `serutan`; dampak 4 tema penuh diperbesar menurut jarak. Alasan di §3.
- **Alat uji di mesin ini tidak lengkap.** `.wt/_tools` hanya berisi `serve.mjs`, `cdp.mjs`, `match.mjs`, `lobby.mjs`, `sheet.py` dan beberapa alat kostum. `fxprobe.js`, `gerbang.js`, `vwaktu.js`, `lint_skin.js`, `integ/` yang disebut R25/R26 tidak ada. Langkah 0 membuatnya lagi.
- **Angka waktu R26 diukur di mesin lain** (`/Users/2403077/…`). Semua ambang ms di sini relatif terhadap dasar yang diukur ulang di langkah 0.

## 0. Batas alur

Eksekutor: worktree `.wt/skinv2-m4`, branch `wip/skinv2-m4` dari main `a5ce669`. Port 8861 / 9361 / 9461. Satu Chrome headless; matikan proses uji setelah selesai.

- **Boleh disentuh:**
  - `web/game/fxshapes.js`: `CELLS2` baru, `PALETTES`, `DRAW.*` baru, `createFxAtlas()`;
  - `web/game/shapefx.js`: hanya butir §2.3 (sampler, varying, uniform);
  - `web/game/fxlib.js`: larik `pal` (`:37`), `THEMES` baru, `warm()` (`:1064`);
  - `web/game/skinfx.js`: `GUN_FX` (`:440`), cabang `SF_GUN`, syarat blok kill (`:832`);
  - `web/game/skins.js`: akhir `GUN_SKINS` (`:138`), akhir `BUNDLES` (`:163`);
  - `web/game/audio.js`: `VOICES` (`:149`), `FINISH` (`:315`), `KFAM` (`:400`).
- **Tidak disentuh:** `royale.html`, `?v=`, `HANDOFF.md`, `weapons.js`, `lobby.js`, `killfx.js`, `rig.js`, `CHAR_SKINS`, `tools/blender/*`. Tidak ada berkas baru di `web/`.
- **Aturan Steven yang berlaku:** ID dan harga tetap; desain orisinal tanpa IP/merek; tanpa flag atau env khusus tes; pengait uji hanya di `.wt/_tools`; koin uji lewat `localStorage` di halaman uji.
- **Commit:** titik commit di §4 adalah usulan. Eksekutor hanya menjalankan `git commit` di branch worktree-nya bila sesi itu sudah mendapat izin eksplisit pengguna; tidak pernah push; tidak menyentuh checkout main (server game Steven menyajikan `web/` main langsung). Tanpa izin: berhenti di tiap titik dan serahkan pesan commit-nya.
- **Vault:** pencarian "Sutera Royale" di `~/ObsidianVaults` tidak menemukan catatan. Sumber kebenaran tetap `HANDOFF.md` dan `docs/rancangan/`.
- **Kekurangan warisan yang dibiarkan:** cangkang `killPulse` kill ≥ 3 (`weapons.js:613`) akan ikut pada keempat skin ber-`glow`; teks bonus bundel `lobby.js:451`. Catat di lembar tinjauan, jangan diakali.

## 1. Keadaan atlas sekarang (dihitung, bukan disalin)

Cara hitung: `CELLS` (`fxshapes.js:11–24`) dievaluasi di node, pengepak `:734–752` dijalankan ulang, tumpang-tindih dan luapan diperiksa. Tidak ada kanvas; isi piksel tidak diperiksa.

| Hal | Nilai | Sumber |
|---|---|---|
| Ukuran halaman 1 | 2048×1024 RGBA8 = 8.388.608 B | `fxshapes.js:9`, `:729` |
| Sel | 50 (2×[256,512], 11×[256,256], 11×[128,256], 7×[64,256], 1×[256,128], 18×[128,128]) | `:11–24` |
| Terpakai | 1.785.856 px = 85,16 % | hitungan |
| Sisa | 311.296 px = 14,84 % | hitungan |
| Tumpang-tindih, luapan | 0, 0 | hitungan |
| Palet | 29 palet → 64×58 RGBA8 = 14.848 B | `:26–63`, `:754–766` |
| Buffer instans | dunia 384×24×4 = 36.864 B; VM 96×24×4 = 9.216 B | `shapefx.js:186`, `:197`; `fxlib.js:32`, `:949` |
| Preset gerak | 32 dari `NP` 32 | `shapefx.js:14–50`, `:186` |

Rak hasil pengepak (pembanding wajib langkah 0):

| y | Tinggi | Isi | Akhir x |
|---|---|---|---|
| 0 | 512 / 256 | `bulu_merak`, `gunungan` (512), lalu `bulu_kecil` … `kristal` (256, tingkat atas) | 1984 |
| 256 | 256 | `sulur`, `kilat`, `benang`, `pamor`, `retak`, `segi6`, `embun`, `kisi` (mulai x 512) | 1920 |
| 512 | 256 / 128 | `bingkai`, `cincin2`, `awan`, `tatah`, `cakar`, `jumbai`, `daun_bambu`, `batang_bambu`, `ikan`, `manta`, `kilau4`, `tetes` | 2048 |
| 768 | 128 | `asap` … `butir` (15 sel) | 1920 |
| 896 | 128 | `ombak`, `sisik` | 384 |

Catatan dari kode yang memengaruhi rancangan:
- `build()` menandai `tex.needsUpdate` untuk seluruh tekstur tiap satu sel selesai (`:799`), jadi tiap frame bangun di lobi mengunggah 8 MiB. Ini alasan halaman 2 dibuat tekstur terpisah, bukan `AH` dinaikkan.
- Salinan CPU `data` tetap dipegang `DataTexture` (`:729–730`). Memori = GPU + CPU. Tidak diukur.
- Di lobi semua sel dibangun bertahap (`fxlib.js:1056`, `buildSome(3)`), jadi halaman 2 akan terisi penuh untuk semua pemain, bukan hanya pemilik skin M4.

## 2. Halaman 2 (pilihan B)

### 2.1 Tata letak: tabel tetap 2048×512

`CELLS2 = { nama: [x, y, w, h] }` ditulis tangan. Tanpa pengepak, supaya sel M4 tidak bergeser saat M5 menambah sel.

| Sel | x, y | w×h | px | Pemakai |
|---|---|---|---|---|
| `phinisi` | 0, 0 | 384×384 | 147.456 | Phinisi (pahlawan) |
| `tali` | 0, 384 | 128×128 | 16.384 | Phinisi |
| `belerang` | 128, 384 | 128×128 | 16.384 | Api Biru |
| `anyam` | 256, 384 | 128×128 | 16.384 | Rotan (lite) |
| `bulu_surai` | 384, 0 | 256×512 | 131.072 | Cendrawasih |
| `cendrawasih` | 640, 0 | 256×256 | 65.536 | Cendrawasih (pahlawan) |
| `piring` | 640, 256 | 256×256 | 65.536 | Tari Piring |
| `layar` | 896, 0 | 128×256 | 32.768 | Phinisi |
| `api_biru` | 896, 256 | 128×256 | 32.768 | Api Biru |

- Terpakai 524.288 px = **50,00 %**; x 1024–2048 kosong penuh setinggi 512 (diperiksa di node: 0 tumpang-tindih, 0 luapan).
- Perkiraan kebutuhan M5 (Jepara, Perak, Layang, Rempah, Sasirangan): ±0,33 Mpx ±30 %. Muat di separuh kanan, termasuk dua pahlawan [256,512]. Ini perkiraan saya, bukan rancangan M5.
- Halaman 1 masih punya 13 sel 128² untuk perbaikan kecil.

### 2.2 `fxshapes.js`

1. Konstanta `A2W = 2048, A2H = 512` di samping `AW/AH` (`:9`), dan `CELLS2` setelah `CELLS`.
2. Di `createFxAtlas()` (`:728`): `data2 = new Uint8Array(A2W * A2H * 4)`, `tex2` dengan setelan sama seperti `tex` (`:731`).
3. Setelah blok pengepak halaman 1 (`:752`): untuk tiap nama `CELLS2`, `idx[n] = rects.length; rects.push({ n, x, y, w, h, pg: 1, done: false })`. Larik `names` ditambah nama halaman 2 di akhir. Indeks sel halaman 1 tidak berubah.
4. Penjaga, satu `console.warn` per pelanggaran: nama kembar antara `CELLS` dan `CELLS2`; sel halaman 2 keluar batas; dua sel halaman 2 tumpang-tindih.
5. `build(i)` (`:777–800`): tulis ke `c.pg ? data2 : data` dengan lebar baris `A2W`, lalu `needsUpdate` hanya pada tekstur halaman itu.
6. `rect()` (`:805`): `out[o] = c.x / AW + (c.pg ? 2 : 0)`; `v` dan `dv` dibagi `c.pg ? A2H : AH`.
7. `api.tex2 = tex2`. `ready`, `buildSome`, `buildAll`, `need` tidak berubah (mereka berjalan di atas `rects`).

### 2.3 `shapefx.js` — cara shader memilih halaman

Ke-24 float instans sudah terpakai (`:229–237`), jadi penanda halaman ditumpangkan di `iF.x`: `u0` halaman 1 ada di [0, 1), halaman 2 dikirim sebagai `u0 + 2`.

- VS (`:61`, `:67`, `:150`): tambah `varying float vPg`; nol-kan di baris awal; di akhir `float pg = step(1.5, iF.x); vUv = vec2(iF.x - 2.0 * pg, iF.y) + vec2(x + 0.5, v) * iF.zw; vPg = pg;`.
- FS (`:154`, `:161`): `uniform sampler2D tAtlas2;` dan `vec4 tx = mix(texture2D(tAtlas, vUv), texture2D(tAtlas2, vUv), step(0.5, vPg));`.
  - Dua ambilan + `mix` dipilih karena hasilnya terdefinisi di semua driver. `vPg` konstan per instans, jadi tidak ada campuran antarhalaman.
  - Biaya: satu ambilan tekstur tambahan per fragmen kartu. Diukur di langkah 1.
- Uniform (`:207`): `tAtlas2: { value: atlas.tex2 }`.
- `NP`, `PRESETS`, `STRIDE`, `emit()` tidak berubah.

`fxlib.js:1064`: tambah `renderer.initTexture(atlas.tex2)`.

### 2.4 Biaya

| Hal | Sekarang | Sesudah | Status |
|---|---|---|---|
| Tekstur atlas (GPU) | 8.388.608 B | 12.582.912 B (8 + 4 MiB) | dihitung |
| Salinan CPU atlas | 8.388.608 B | 12.582.912 B | dari kode, tidak diukur |
| Palet | 14.848 B (29) | 17.920 B (35 palet → 64×70) | dihitung |
| Unduhan aset | 0 | 0 (semua digambar di peramban) | dari kode |
| JS mentah 6 berkas | 364.611 B (gzip 108.522 B) | +±75 KB mentah, gzip +±20 KB | **perkiraan** dari ukuran tema Terumbu (±18 KB mentah per tema penuh) |
| Program `shapefx` | (ukur di langkah 0) | sama | **belum diverifikasi**; alasannya satu sumber shader, `uAdd` uniform (`shapefx.js:212`) |
| Program bahan senjata | +8 per skin terpasang (HANDOFF §52) | sama per skin; pemanasan lobi +5 skin | perkiraan |
| Unit tekstur per draw | 2 | 3 | dari kode |
| Unggah per sel dibangun | 8 MiB | 8 MiB (hal. 1) / 4 MiB (hal. 2) | dari kode |
| Bangun sel baru | — | `phinisi` ±14 ms, `bulu_surai` ±12,5 ms, sel 256² ±6 ms, [128,256] ±3 ms, 128² ±1,6 ms | **perkiraan**, diskalakan dari 12,5 ms per [256,512] di R26 (mesin lain) |
| `need()` tema M4 | — | Phinisi dan Cendrawasih masing-masing ±19 ms sel baru + sel lama | **perkiraan** |

Dua hal yang sudah melanggar ambang lama dan TIDAK diperbaiki M4: irisan bangun > 8 ms untuk sel pahlawan, dan p95 lobi 27,6 ms saat atlas dibangun (HANDOFF §52). M4 menambah 9 sel ke antrean lobi yang sama.

### 2.5 Ukur dasar sebelum mengubah apa pun (langkah 0)

Simpan ke `.wt/_shots/<tgl>/skinv2-m4/dasar.txt`:

1. Byte dan gzip 6 berkas. Harus sama dengan: `fxlib.js` 99.592, `fxshapes.js` 71.424, `shapefx.js` 18.967, `skinfx.js` 82.608, `skins.js` 46.132, `audio.js` 45.888. Beda = basis bukan `a5ce669`; berhenti.
2. Cetak 50 `rects` (nama, x, y, w, h) dari `__T.sfx.atlas`; cocokkan dengan tabel §1.
3. FNV-1a `atlas.tex.image.data` setelah `buildAll()` pada muat segar, dua kali muat. Bila dua muat tidak sama, catat "tidak deterministik" dan pakai lembar atlas sebagai pembanding.
4. `renderer.info.programs.length`: lobi setelah `warmState.finished`; pertandingan dengan `gun_default`, `gun_maung`, `gun_terumbu`, `gun_komodo`. Catat juga kenaikan per skin selama pemanasan lobi (pantau `warmState.done`).
5. ms/frame "Efek skin" Penuh vs Mati: 3 putaran × 240 frame tembak otomatis, Terumbu. Catat median tiap putaran dan rentangnya (= derau mesin ini).
6. Puncak finisher Terumbu tier 2 dari 5 m: median dan `stats().peak`.
7. Waktu atlas di mesin ini: `need()` Kayon dan Terumbu pada muat segar; bangun satu sel [256,512], [256,256], [128,128]; jumlah frame lobi sampai `atlas.ready` dan p95 frame selama itu.
8. `gl.getParameter` untuk `MAX_TEXTURE_IMAGE_UNITS`, `MAX_TEXTURE_SIZE`; `renderer.info.memory.textures`.
9. Filmstrip pembanding (waktu virtual, benih bawaan): lobi "Lihat efek" Tembak dan Kill untuk Merak, Kayon, Terumbu.
10. `cdp logs` kosong di lobi dan satu pertandingan.

## 3. Rancangan per skin

### 3.0 Data (tambah di AKHIR `GUN_SKINS`, harga dari `PRICE[rarity]`, `skins.js:21`)

| id · nama | rarity · koleksi · harga | `GUN_FX` | `th` |
|---|---|---|---|
| `gun_rotan` · Anyam Rotan | langka · kriya · 800 | 35 | `tracer: [7, 5.6, 3]`, `color: '#d8b877'`, `color2: '#6a4322'`, `fx: { id: 'dampak', shape: 'anyam', pal: 'rotan', lite: true }` |
| `gun_phinisi` · Layar Phinisi | legendaris · bahari · 4000 | 24 | `tracer: [7.5, 6.2, 3.6]`, `flash: [7.5, 6, 3.4]`, `flame: glint` krem, `glow: true`, `voice: 'ombak'`, `emblem: 'phinisi'`, `color: '#e8d6ac'`, `color2: '#7a4a22'`, `fx: { id: 'phinisi' }` |
| `gun_cendrawasih` · Cendrawasih | legendaris · satwa · 4000 | 25 | `tracer: [8, 6.4, 2.2]`, `flash: [8, 6.6, 3]`, `flame: glint` emas, `glow: true`, `voice: 'tifa'`, `emblem: 'cendrawasih'`, `color: '#ffd24a'`, `color2: '#7a1c2a'`, `fx: { id: 'cendrawasih' }` |
| `gun_ijen` · Api Biru | epik · alam · 1800 | 28 | `tracer: [1.6, 4.2, 10]`, `flash: [2, 5, 10]`, `flame: { style: 'fire', c1: '#1a5cff', c2: '#9fe8ff', size: 0.05 }`, `glow: true`, `voice: 'desis'`, `emblem: 'ijen'`, `color: '#2a7bff'`, `color2: '#f2d21e'`, `fx: { id: 'ijen' }` |
| `gun_piring` · Tari Piring | epik · panggung · 1800 | 29 | `coat: true`, `tracer: [6.5, 7, 9]`, `flash: [7, 7, 8]`, `flame: glint` putih-kobalt, `glow: true`, `voice: 'piring'`, `emblem: 'piring'`, `color: '#f4f6fb'`, `color2: '#1f3fb0'`, `fx: { id: 'piring' }` |

- Pemeriksaan katalog (`skins.js:92–139`, 30 entri): **kelimanya belum ada.** Kostum pasangan (`char_nakhoda`, `char_cendrawasih`, `char_kawah`, `char_piring`) juga belum ada; Rotan tidak punya pasangan (R24 §4.4).
- `GUN_FX` ditambah `phinisi: 24, cendrawasih: 25, ijen: 28, piring: 29, rotan: 35`.
- Koleksi `kriya` (`skins.js:34`) mulai tampil begitu Rotan masuk. Periksa di uji toko.
- Blok kill `skinfx.js:832`: tambah `&& SF_GUN != 35`.
- Palet baru (6): `phinisi`, `cendrawasih`, `ijen`, `belerang`, `piring`, `rotan`. Daftarkan juga di larik `fxlib.js:37`.
- Deskripsi toko 1–2 kalimat bergaya entri Terumbu/Angklung.

Aturan bersama kartu:
- Tiap tema penuh punya 9 fungsi + `cells`, `cas`, `kn`, `brass` seperti `THEMES.terumbu` (`fxlib.js:837–886`).
- **Dampak jarak jauh (baru):** di `impact()` keempat tema penuh, ukuran cap dikali `ik = clamp(jarak / 12, 1, 4)`. Tanpa itu cap 0,32 m sudah di bawah ambang 6 px pada ±25 m (720p). `THEMES.dampak` (lite, dipakai 8 skin lama) tidak diubah.
- **Aditif saja hilang di langit terang** (pelajaran Maung, `fxlib.js:752`): tiap finisher wajib punya kartu potong yang membentuk siluet.
- Sel yang bergerak dengan mode 7 (`helix`/`orbit`): kepala di ATAS sel. Sel kipas/tumbuh: pangkal di bawah-tengah sel (poros kartu = tengah tepi bawah, `shapefx.js:142`).
- Garis siluet ≥ 4 px; lebih tipis dari itu hilang di SDF sebaran 12 px.

Tinggi layar yang saya hitung (FOV 75°, 720p, kartu = siluet penuh):

| Benda | 10 m | 30 m | 60 m |
|---|---|---|---|
| Pahlawan 3,2 m × `dk` (`dk = max(1, d/50)`) | 20,9 % | 7,0 % | 4,2 % |
| Kartu 2,6 m × `max(1, d/42)` | 16,9 % | 5,6 % | 4,0 % |
| Cap dampak 0,32 m tanpa `ik` | 15 px | 5 px (hilang) | 2,5 px (hilang) |
| Cap dampak 0,32 m × `ik` | 15 px | 12,5 px | 10 px |

Di pertandingan hanya tema pemain sendiri yang memancarkan kartu, jadi yang dilihat dari 10–60 m adalah finisher dan dampak milik pemain itu. Tembak, isi ulang, cabut, periksa, dan kill di senjata adalah orang pertama; ukurannya ikut aturan ≥ 24 px (R24 uji 2).

### 3.1 `gun_rotan` (langka, lite) — perintis halaman 2

- **Bentuk:** sel `anyam` [128,128]: potongan anyaman 3×3 bilah silang, tepinya robek dengan ujung bilah mencuat tidak rata. Siluetnya "bintang anyam", bukan kotak. Kanal B: bilah atas madu terang, bilah bawah cokelat; A ±0,45.
- **Palet `rotan`:** albedo `#fff0c8 #e6c88a #c89a52 #8a5a2a #4a2c14`; emisi `#ffe8b0 #e0b060 #a87830 #4a2a10 #1a0c04`. Emisi sedang, lebih terang dari `komodo` (kekurangan §52: dampak Komodo redup).
- **Momen:** hanya dampak peluru, lewat `THEMES.dampak` apa adanya (cap 0,28 m + kilas berputar 0,15 m). Tanpa tombol "Lihat efek" (`has()` false).
- **Shader 35:** anyaman 1/1 tebal, bilah ±7 mm krem-madu, naungan atas-bawah di `hgt`, celah gelap; `cls 3` lilitan rotan gelap melintang; `cls 1` baja cokelat doff; `cls 9` kuningan. Doff, tanpa emisi. Titik awal kode: anyaman rotan Angklung `skinfx.js:782–787` dengan skala lebih besar. Luruh `fwidth` ke warna rata-rata.
- **Pembeda:** Karbon = twill hitam halus berpernis; ikatan Angklung = anyaman 4,2 mm kecil di buku saja.
- **Suara:** tidak ada.
- **Terbaca dari jauh:** cap dampak berhenti terlihat di ±25 m seperti skin langka lain. Ini batas tingkat langka, bukan cacat.

### 3.2 `gun_phinisi` (legendaris) — "Layar Terkembang"

- **Sel baru:** `phinisi` [384,384], `layar` [128,256], `tali` [128,128]. **Pakai ulang:** `ombak` dan `tetes` berpalet `laut`, `cincin2`.
  - `phinisi`: kapal tampak samping. Lambung sabit di bawah (±300 px), dua tiang (depan lebih tinggi), tujuh layar: tiga layar depan segitiga ke cucur, dua layar utama trapesium, dua layar pucuk segitiga. Celah antar-layar ≥ 4 px supaya terpisah dari dekat dan menyatu jadi satu massa dari jauh. Poros = tengah lunas. B: layar 0,1–0,2, tali 0,4, lambung 0,6–0,75, kuningan 1,0. A: layar 0,5, lambung 0,1. G: jahitan panel layar, papan lambung.
  - `layar`: satu layar trapesium menggembung, bom di bawah, pangkal di tengah-bawah.
  - `tali`: gulungan 2,5 lilit berlubang tengah, satu ujung terurai; pilinan di kanal G.
- **Palet `phinisi`:** albedo `#fff8e6 #ecdcb4 #c9a268 #8a5a2c #3e2412 #d8a83a`; emisi `#fff4d8 #e8d0a0 #a87838 #4a2a10 #1a0c04 #b8842a`.
- **Tembak:** layar 9 cm mengembang di moncong (`bloomC`, 0,14 dtk) + percik `ombak` 8 cm (`bloom`, palet `laut`). Otomatis: tiap tembakan ke-2 satu layar 10 cm terlempar (`flip`). Dunia: 1–2 layar 0,18–0,24 m melayang turun (`drift`). ADS: layar 5 cm saja.
- **Dampak:** `ombak` 0,34 m × `ik` (asp 2) + 2 `tetes` memental.
- **Isi ulang:** keluar = `tali` terulur (cap berputar membesar 0,4 → 1) + 2 `tetes`; masuk = `tali` ditarik kencang (cap mengerut 1,6 → 1) + layar kecil; kokang = layar 5 cm dari lubang lontar.
- **Cabut · periksa:** kipas 5 layar 8 cm di atas receiver (`fanFast`) · 5 layar naik-turun bergiliran sepanjang laras (`wave`) + percik di moncong.
- **Kill di senjata:** 5 layar 7–10 cm tumbuh berurutan sepanjang receiver (`grow`, selang 0,07 dtk); n ≥ 3: 7 layar + cap `tali` di moncong; n ≥ 5: + siluet `phinisi` 14 cm (`hero`) melintas di atas senjata, pola Kayon `fxlib.js:686`. ADS: 2 layar menyembur ke samping.
- **Finisher (2,2 dtk):**
  1. t 0: riak `cincin2` di tanah + 8 `ombak` 0,5–0,8 m tumbuh melingkar r 1,3 m.
  2. t 0,1: `phinisi` 3,2 m × `dk` tumbuh 0,5 m di belakang korban (`hero`; ayun kiri-kanannya = menaiki ombak).
  3. t 1,7: larut dari pucuk; 6 layar 0,3 m lepas melayang (pola daun Kayon `:700–703`) + 8 `tetes`.
  4. n ≥ 3: dua kapal pengapit 2,0 m × `dk`. n ≥ 5: riak kedua + 12 `tetes`.
  5. `F.lod` 2: kapal + 1 riak.
  - Kartu dunia tier 2 ≤ 36 (batas legendaris 48).
- **Suara:** `VOICES.ombak` (noise lowpass membuncah 0,4 dtk + lonceng kapal 880 Hz [1, 2.4, 3.8]); `KFAM.ombak = 'water'`; `FINISH.phinisi` (deburan panjang + derit kayu + lonceng dua kali, n ≥ 5 tiga kali).
- **Shader 24:** badan = papan jati memanjang (lebar ±2,2 cm, sambungan gelap, pasak kuningan tiap ±7 cm, serat fbm ditarik sepanjang z); `cls 2` kanvas krem berjahitan; `cls 3` lilitan tali rami berpilin; `cls 1` besi gelap; `cls 9` kuningan. Kill: garis buih putih-toska menyapu pegangan → moncong, kuningan berkilat.
- **Terbaca 10–60 m:** satu siluet kapal berlayar terang di atas tanah, 20,9 % → 4,2 % tinggi layar. Bila siluet hanya mengisi ±85 % kartu, pakai `d/42` seperti manta (`fxlib.js:875–877`).
- **Pembeda:** Terumbu = toska + ikan/manta; Kayon = daun tinggi hitam-ambar; Phinisi = krem lebar bertiang.

### 3.3 `gun_cendrawasih` (legendaris) — "Tarian Cendrawasih"

- **Sel baru:** `bulu_surai` [256,512], `cendrawasih` [256,256]. **Pakai ulang:** `kilau4`, `cincin`.
  - `bulu_surai`: tangkai tipis dari tengah-bawah, naik lalu **melengkung ke KANAN sel** dan menjuntai; serat barb panjang terurai, makin jarang ke ujung. B: putih di ujung → kuning → jingga di pangkal.
  - `cendrawasih`: burung tampak atas, kepala di ATAS; badan kecil marun, sayap setengah terbuka, surai sisi mengalir ke bawah sel, dua kawat ekor berujung ikal; kerongkongan zamrud.
- **Cermin tanpa preset baru:** pada mode 2 arah bilah = `cos θ·a + sin θ·b` (`shapefx.js:106`). Sisi kiri kipas dipancarkan dengan **sumbu samping terbalik (−b) dan sudut positif**, sehingga gambar dan tekuknya tercermin dan kedua sisi melengkung keluar. Tulis pembantu lokal `surai()`; `gunFan`/`wFan` tidak diubah. Di orang pertama rentang kipas sudah satu sisi (`R.f0 … R.f1`, `fxlib.js:43`), cermin hanya perlu di etalase dan finisher.
- **Palet `cendrawasih`:** albedo `#ffffff #fff3c0 #ffd24a #f29a1e #7a1c2a #0f8a5a`; emisi `#fffbe8 #ffe890 #ffb830 #a85a0a #2a0608 #0ac880`.
- **Tembak:** `kilau4` zamrud 5 cm di moncong + 1 surai 12 cm terlempar melengkung (`driftVm`, 0,45 dtk). Dunia: 2 surai 0,22–0,3 m (`drift`, 1,5 dtk).
- **Dampak:** `kilau4` 0,28 m × `ik` + 2 surai 0,12 m memental.
- **Isi ulang:** keluar = 2 surai menjuntai dari magasin; masuk = kipas 4 surai 6 cm; kokang = 1 surai + `kilau4` dari lubang lontar.
- **Cabut · periksa:** air mancur 5 surai 9 cm · 5 surai berombak sepanjang laras + 3 `kilau4` mengorbit.
- **Kill di senjata:** air mancur 7 / 9 / 11 surai 10–13 cm, bilah ganjil lepas melayang; n ≥ 3: baris dalam 4 surai pendek; n ≥ 5: burung 12 cm naik berpilin dari receiver. ADS: 2 surai ke samping moncong.
- **Finisher (2,1 dtk):**
  1. t 0: cincin emas di tanah.
  2. t 0,05–0,5: 14 surai 1,6–2,6 m (tertinggi × `dk`) menyembur dari belakang korban, −75° … +75°, bergiliran dari tengah.
  3. t 0,3: burung 2,2 m × `dk` naik berpilin seperempat putaran sampai ±4 m (`helix`, pola manta `fxlib.js:878`).
  4. t 1,2: bilah ganjil lepas; 3 `kilau4` zamrud di pusat.
  5. n ≥ 3: kipas dalam 7 surai 1,2 m. n ≥ 5: lingkar penuh (8 surai `grow` condong keluar) + burung kedua berlawanan arah.
  6. `F.lod` 2: 5 surai + burung.
  - Kartu dunia tier 2 = 48 (pas batas); kurangi kartu kecil bila lebih.
- **Suara:** `VOICES.tifa` (dentum kulit 140 → 90 Hz + tepuk noise 900 Hz + dua kicau 2,2 → 3,4 kHz); `KFAM.tifa = 'fire'` (R24); `FINISH.cendrawasih` (empat pukulan tifa + kicau naik + desir bulu).
- **Shader 25:** gradasi sepanjang laras marun (popor) → jingga-emas → kuning → putih (moncong), serat halus mengalir dan berayun pelan; `cls 3` marun beludru; `cls 9` zamrud berdenyut; `cls 1` emas tua. Doff. Kill: gelombang putih-emas, zamrud berkilat.
- **Terbaca 10–60 m:** mahkota surai melengkung + burung di atasnya. Siluet luarnya "air mancur", bukan kipas rata (Merak) atau sepasang sayap (Garuda).
- **Batas budaya:** efeknya burung hidup dan bulunya. Bukan mahkota, hiasan kepala, atau busana adat Papua.
- **Tanpa kepak:** sama seperti manta (kekurangan §52). Catat di lembar.

### 3.4 `gun_ijen` (epik) — "Api Biru"

- **Sel baru:** `api_biru` [128,256], `belerang` [128,128]. **Pakai ulang:** `retak`, `asap`, `cincin`.
  - `api_biru`: tiga lidah tipis dari satu pangkal, tengah tertinggi, ujung runcing. B: putih-sian di pangkal → biru → nila; A kuat.
  - `belerang`: gugus 4–5 prisma pendek bersudut memancar dari satu titik.
- **Kenapa bukan `lidah_api` biru (R24):** itu ganti-warna Magma, dan lint melarang pasangan (sel tembak, sel finisher) kembar.
- **Palet:** `ijen` albedo `#f2feff #9fe8ff #2a7bff #1a3fd0 #0c1466`, emisi `#e8fbff #7fd8ff #1a5cff #1030b0 #060a40`; `belerang` albedo `#fffbe0 #f6e04a #e0b81e #a8801a #5a4a1e`, emisi `#fff4b0 #e8c830 #a88410 #4a3808 #1a1404`.
- **Tembak:** lidah biru 9 cm menjilat di moncong (`tongue`, 0,22 dtk) + 2 kristal 3 cm terpental (`flip`). Dunia: 1 kristal 0,12 m + asap pucat tiap tembakan ke-2.
- **Dampak:** `retak` 0,3 m × `ik` berpalet `ijen` + 2 kristal memental.
- **Isi ulang:** keluar = asap pucat; masuk = 3 lidah biru dari lubang magasin bergiliran; kokang = 2 kristal + lidah kecil.
- **Cabut · periksa:** 5 lidah menyala berurutan popor → moncong · lidah berombak + 3 kristal tumbuh di receiver + asap.
- **Kill di senjata:** 5 lidah berurutan; n ≥ 3: 7 lidah lebih tinggi + 3 kristal `grow`; n ≥ 5: lidah bertahan 1,2 dtk + asap. ADS: 2 kristal.
- **Finisher (1,9 dtk):**
  1. t 0: kerak `retak` r 1,8 m berpalet `belerang` (`glow`) + cincin.
  2. t 0,05: 7 lidah 1,2–2,8 m (tertinggi × `dk`) rapat r 0,5 m, berkedip; di pangkal tiga lidah utama 3 kristal 0,5–0,9 m (`grow`, kartu potong = siluet di langit terang).
  3. t 0,2–0,6: 6 lidah 0,5 m **merambat keluar di tanah** sepanjang tiga garis retakan. Ini ciri Ijen (api mengalir) dan pembeda dari pancuran Magma.
  4. t 0,3: 8 kristal 0,2 m terpental; 3 asap kekuningan naik.
  5. n ≥ 3: 9 lidah + rambatan kedua. n ≥ 5: tiang api 4 m × `dk` + cincin kedua.
  - Kartu dunia tier 2 ≤ 36.
- **Suara:** `VOICES.desis` (noise highpass 5 kHz 0,25 dtk + "whoomp" 120 → 50 Hz + derak); `KFAM.desis = 'storm'`; `FINISH.ijen` (desis memanjang + dua dentum + derak kristal).
- **Shader 28:** basal gelap berpori; retakan berisi api biru yang mengalir naik (emisi); kerak belerang kuning kasar ber-relief di sisi atas; `cls 9` kristal kuning; `cls 1` baja kebiruan. Kill: api biru membanjiri retakan, belerang berpendar.
- **Terbaca 10–60 m:** biru jenuh + kuning (dua warna komplementer), tiang 2,8 m × `dk`. Risiko: biru aditif lemah di siang terik; kristal potong dan kerak tanah menjaga siluet.

### 3.5 `gun_piring` (epik) — "Piring Berputar"

- **Sel baru:** `piring` [256,256]. **Pakai ulang:** `serpih`, `cincin`, `kilau4` berpalet `piring`.
  - `piring`: tampak atas; tepi emas, pita motif kobalt tebal (≥ 12 % jari-jari, sulur 8 simetri), medali bunga di pusat, glasir putih.
- **Palet `piring`:** albedo `#ffffff #eef2fb #9fb4ee #1f3fb0 #0c1c66 #d8a83a`; emisi `#f4f6ff #c8d4f4 #4a6ad8 #142a80 #060e33 #c8922a`.
- **Tembak:** piring 6 cm kilas di moncong (`bloomC`) + 1 piring 7 cm terlempar berputar (`flip`). Dunia: 1 piring 0,18 m.
- **Dampak:** cincin emas 0,26 m × `ik` + 3 `serpih`; dampak penuh: + piring 0,2 m.
- **Isi ulang:** keluar = 1 piring jatuh berputar; masuk = dua piring beradu (dua `bloomC` bersilang) + 2 serpih; kokang = `kilau4` + 2 serpih.
- **Cabut · periksa:** 3 piring muncul berurutan sepanjang laras · 3 piring mengitari laras 1,6 dtk (`helix` tanpa laju maju = orbit potong).
- **Kill di senjata:** 3 / 5 / 7 piring 4,5–5,5 cm mengitari ujung laras 1,0 dtk, lalu pecah (6–10 serpih + cincin emas); n ≥ 5: + piring 12 cm di atas receiver. ADS: 2 serpih.
- **Finisher (1,9 dtk):**
  1. t 0: cincin emas di tanah.
  2. t 0,05–0,9: 6 piring 0,5 m mengorbit korban r 1,1 m di 1,2–1,8 m sambil naik; n ≥ 3: 10 piring dalam dua cincin berlawanan arah.
  3. t 0,25: **piring agung 2,4 m × `dk`** berdiri di belakang korban (`bloomC`, 0,95 dtk); motif kobaltnya yang membuat cakram ini terbaca sebagai piring.
  4. t 0,95: pecah serentak: 18 serpih + cincin emas kedua r 3 m + 3 `kilau4`.
  5. `F.lod` 2: piring agung + cincin.
  - Kartu dunia tier 2 ≤ 36.
- **Suara:** `VOICES.piring` (lonceng 1760 Hz [1, 2.32, 4.25] pendek dua kali + ketuk 5 kHz); `KFAM.piring = 'bell'`; `FINISH.piring` (enam denting makin rapat + pecah: noise highpass + 8 denting acak).
- **Shader 29:** porselen putih berglasir (`coat` 1); medali bunga kobalt berulang tiap ±5 cm + garis tepi ganda; `cls 3` kobalt pekat; `cls 1` emas pucat; `cls 9` emas. Kill: kilau emas menyapu, medali berpendar bergiliran.
- **Terbaca 10–60 m:** cakram putih 2,4 m × `dk` berpita kobalt. **Risiko terbesar M4:** dari jauh piring kecil adalah titik (0,5 m = 3,9 px di 60 m, tidak digambar), jadi keterbacaan bergantung pada piring agung. Bila di lembar terbaca sebagai "bulan polos", pertebal pita kobalt sebelum menambah kartu.
- **Batas budaya:** hanya piring; tanpa penari, busana adat, atau lilin.
- **Pembeda:** Marmer = urat emas acak; Es = faset; Neon = cincin heksagon menyala.

## 4. Langkah eksekusi

| # | Langkah | Berkas | Commit (usulan) | Lulus bila |
|---|---|---|---|---|
| 0 | Buat ulang alat uji (§5) + ukur dasar §2.5 | `.wt/_tools`, `.wt/_shots` | — | `dasar.txt` terisi; byte 6 berkas cocok; 50 `rects` cocok §1 |
| 1 | Mekanisme halaman 2, `CELLS2` kosong | `fxshapes.js`, `shapefx.js`, `fxlib.js` | "Skin v2 M4-1: atlas halaman 2 (2048×512), belum ada sel" | Kriteria halaman (bawah) |
| 2 | Rotan (§3.1) | `fxshapes.js`, `fxlib.js:37`, `skinfx.js`, `skins.js` | "Skin v2 M4-2: gun_rotan (langka, lite, SF_GUN 35)" | `emitted` naik hanya saat dampak; sel `anyam` terbaca di 64 px; koleksi Kriya tampil; tanpa tombol "Lihat efek" |
| 3 | Phinisi (§3.2) | + `audio.js` | "Skin v2 M4-3: gun_phinisi (legendaris, SF_GUN 24)" | Kriteria bersama + arah ayun kapal wajar di filmstrip |
| 4 | **Gerbang Steven**: lembar §6 untuk Rotan + Phinisi + atlas halaman 2 | `.wt/_shots` | — | Steven menjawab; eksekutor BERHENTI di sini |
| 5 | Cendrawasih (§3.3) | 5 berkas | "Skin v2 M4-4: gun_cendrawasih (legendaris, SF_GUN 25)" | Kriteria bersama + kedua sisi air mancur melengkung KELUAR + kepala burung = arah gerak |
| 6 | Api Biru (§3.4) | 5 berkas | "Skin v2 M4-5: gun_ijen (epik, SF_GUN 28)" | Kriteria bersama + siluet finisher masih ada di langit siang |
| 7 | Tari Piring (§3.5) | 5 berkas | "Skin v2 M4-6: gun_piring (epik, SF_GUN 29)" | Kriteria bersama + piring agung terbaca berpola pada 30 m |
| 8 | Bundel: `set_phinisi`/`char_nakhoda`, `set_cendrawasih`/`char_cendrawasih`, `set_ijen` "Set Api Biru"/`char_kawah`, `set_piring` "Set Tari Piring"/`char_piring`, semua `kostum: true` | `skins.js` | "Skin v2 M4-7: empat bundel terdaftar" | `bundles().length` tidak berubah; `bundleOf('gun_phinisi') === null` |
| 9 | Lint + ukur akhir + lembar tinjauan + laporan (templat §9) | `.wt/` | — | Kriteria bersama; `penilaian.txt` terisi |

Tiap commit berdiri sendiri (asap 0 galat) supaya integrator bisa berhenti di commit mana pun.

**Kriteria halaman (langkah 1):**
- 50 `rects` halaman 1 identik dengan dasar; hash halaman 1 sama (bila dasar deterministik).
- `atlas.tex.image.data.byteLength + atlas.tex2.image.data.byteLength === 12582912`.
- `renderer.info.programs.length` sama dengan dasar di keempat keadaan butir 4 §2.5 (selisih 0).
- Filmstrip pembanding butir 9: ≤ 0,5 % piksel berbeda > 8/255 terhadap dasar.
- Penuh vs Mati Terumbu: median 3 putaran berada dalam rentang putaran dasar + 0,1 ms.
- Uji sel halaman 2 lewat konsol halaman uji: daftarkan sementara satu sel di alat (bukan di repo) ATAU tunda bukti ini ke langkah 2; nyatakan di laporan mana yang dipakai.

**Kriteria bersama (langkah 2–9):**
- **Atlas:** tanpa peringatan baru; halaman 2 terpakai 50,00 % setelah langkah 7; sel terbaca di 256 px dan 64 px.
- **Waktu atlas:** `need()` Phinisi dan Cendrawasih ≤ 1,25 × `need()` Kayon di sesi yang sama; frame lobi sampai `atlas.ready` ≤ dasar × 1,25; p95 lobi saat bangun tidak lebih buruk dari dasar + 2 ms.
- **Biaya (tandai "kasar" bila mesin dipakai):**
  - Penuh vs Mati saat menembak ≤ +0,15 ms/frame per tema;
  - puncak finisher tier 2 dari 5 m: target ≤ +0,30 ms; lulus-bersyarat sampai nilai Terumbu di sesi yang sama (§52 mencatat +0,40 ms);
  - `stats().peak` ≤ 96 VM / ≤ 384 dunia; finisher tier 2 ≤ 48 kartu dunia (legendaris) / ≤ 36 (epik); kill di senjata ≤ 24 kartu VM.
- **Program shader:** `shapefx` tidak bertambah. Kenaikan per skin M4 saat dipasang dan saat pemanasan lobi ≤ kenaikan Terumbu (legendaris), Maung (epik), Komodo (langka) di dasar.
- **Ukuran:** tidak ada berkas baru di `web/`; 6 berkas JS ≤ +95 KB mentah total (perkiraan ±75 KB); laporkan mentah dan gzip.
- **Anti-titik dan keterbacaan:** 0 kartu tergambar < 6 px; pahlawan atau kartu tertinggi ≥ 3,5 % tinggi layar pada 10, 30, 60 m; cap dampak × `ik` ≥ 8 px sampai 60 m; zona bidik bersih saat ADS.
- **Asap 0 galat:** toko (buka 5 skin, "Lihat efek" 4 tema, tab Bundel); orang pertama (30 peluru, isi ulang, cabut, periksa, kill 1/3/5); `KeyV`; bot 500 tembakan + 20 kill dengan `emitted` tetap; grafis Hemat; efek Mati; satu tema lama (Merak) sebagai regresi.
- **Suara:** uji 13 luring untuk `ombak`, `tifa`, `desis`, `piring` terhadap semua `VOICES` lain; hitung panggilan `skinCue`/`finisher`.
- **Lint data, 0 pelanggaran:** butir R26 §6 + nama sel unik lintas `CELLS`/`CELLS2` + tiap `cells` tema ada di atlas + `GUN_FX` sesuai pesanan R25.

## 5. Cara uji headless

Yang ada di `.wt/_tools` mesin ini: `serve.mjs` (menyuntik `window.__T` ke `main.js` yang disajikan; berisi `sfx`, `renderer`, `kill`, `fire`, `lobby`), `cdp.mjs`, `match.mjs` dan `lobby.mjs` (waktu virtual 60 Hz, sekarang terkunci ke Merak dan port 8831), `sheet.py` (montase, Pillow 13 terpasang).

Yang harus dibuat lagi di `.wt/_tools` (tidak masuk git, tanpa flag di kode game):
- salinan `match.mjs`/`lobby.mjs` berparameter skin dan port 8861;
- `fxprobe.js`: baca buffer instans `__T.sfx.world` / `vmLayer` + kamera, hitung tinggi px tiap kartu hidup dengan rumus `shapefx.js:144–145`;
- `ukur.js`: butir 4–8 §2.5;
- `lint_skin.js`: impor modul lewat halaman uji;
- `suara.js`: uji 13 dengan `OfflineAudioContext`;
- `gerbang.sh`: susun lembar dengan `sheet.py`.

Cabut dan periksa tidak punya tombol di toko (`lobby.js:420` hanya Tembak, Isi ulang, Kill, Finisher). Potret lewat `__T.sfx.demo('equip')` / `demo('inspect')` di etalase dan lewat skenario pertandingan.

Batas headless yang sudah diketahui: kueri waktu GPU tidak andal di ANGLE Metal; suara dibisukan; hasil ms hanya selisih kasar.

## 6. Gerbang visual

Folder `.wt/_shots/<tgl>/skinv2-m4/`. Eksekutor menulis `penilaian.txt` lebih dulu: lulus / ragu / gagal per panel, apa adanya.

**Gerbang langkah 4 (untuk Steven):**
- `atlas-hal2.jpg`: seluruh halaman 2 per kanal (R, G, B, A) + berwarna per palet; tiap sel pada 256 px dan 64 px.
- `gerbang-phinisi.jpg`, panel R25:
  - (a) etalase 4 sudut;
  - (b) orang pertama: diam, tembak pinggul, tembak ADS, isi ulang keluar/masuk/kokang, cabut, periksa;
  - (c) kill di senjata n = 1/3/5, 4 frame tiap n;
  - (d) finisher 8 frame dari 5 m, lalu frame puncak dari **10, 30, 60 m**;
  - (e) orang ketiga dari belakang: tembak + finisher;
  - (f) dampak peluru pada dinding 3 m, 15 m, 45 m;
  - (g) senjata di tangan karakter lobi.
- `gerbang-rotan.jpg`: (a), (b) diam, (f), (g).
- Panel pembanding ukuran sama: Phinisi ↔ Terumbu dan ↔ Kayon; Rotan ↔ Karbon.

**Lembar tinjauan langkah 9:** `tinjau-cendrawasih.jpg`, `tinjau-ijen.jpg`, `tinjau-piring.jpg` dengan panel a–g. Pembanding: Cendrawasih ↔ Merak dan Garuda; Api Biru ↔ Magma (siang dan malam); Tari Piring ↔ Marmer dan Neon.

Catat di tiap lembar skin ber-`glow`: kill ≥ 3 memunculkan cangkang lama `killPulse` (warisan).

## 7. Keputusan untuk Steven (bawaan dipakai bila tidak dijawab)

| # | Pertanyaan | Bawaan |
|---|---|---|
| 1 | Batas "12 MB" = 12 MiB (12.582.912 B) untuk dua halaman atlas, palet 17,9 KB di luar hitungan? Dalam MB desimal angkanya 12,58 | Ya |
| 2 | Berhenti untuk gerbang setelah Rotan + Phinisi, atau kerjakan kelimanya lalu satu gerbang? | Berhenti setelah Phinisi |
| 3 | Siluet burung cendrawasih ditambahkan (tidak ada di R24)? | Ya |
| 4 | Api Biru mendapat bentuk sendiri (lidah tipis + kristal belerang + api merambat), bukan Magma berwarna biru? | Ya |
| 5 | Batas budaya: Cendrawasih = burung hidup, bukan hiasan kepala adat; Tari Piring = piring saja, tanpa penari | Setuju |
| 6 | Cap dampak diperbesar menurut jarak untuk 4 tema M4; tema lama tidak diubah. Mau disamakan ke tema lama nanti? | M4 saja |
| 7 | Pahlawan Phinisi 384² tampak samping. Alternatif 512² lebih tajam, bangun ±25 ms (perkiraan) dan memakan 12,5 % halaman 2 | 384² |

## 8. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Sampler kedua bermasalah di satu driver, atau jumlah program ternyata naik | Cadangan B′: naikkan `AH` ke 1536 dan letakkan `CELLS2` di y + 1024 pada tekstur yang sama; shader tidak berubah. Harganya: tiap sel dibangun mengunggah 12 MiB |
| Ambilan tekstur kedua terukur di atas derau | Ganti `mix` dengan pilih bersyarat `vPg > 0.5 ? … : …`; periksa tepi kartu |
| Piring terbaca sebagai titik/cakram polos ("titik-titik doang") | Pertebal pita kobalt; perbesar piring agung; terakhir: piring orbit diganti 3 piring 0,9 m |
| Api biru hilang di langit siang | Kristal potong di pangkal + kerak tanah; naikkan albedo palet `ijen` |
| Surai melengkung ke dalam di satu sisi | Filmstrip langkah 5 memeriksa; cadangan: sel lurus + dua kipas terpisah |
| Kapal tampak pipih atau tiangnya hilang di SDF | Lebar garis ≥ 4 px; cadangan keputusan 7 (512²) |
| Cendrawasih terbaca mirip Merak | Panel pembanding; bila mirip, kurangi surai dan besarkan burung |
| Hitch lobi bertambah (9 sel, dua di antaranya ≥ 12 ms) | Diukur di langkah 0 dan 9; di luar lingkup: unggah parsial per sel |
| Program bahan senjata dan waktu pemanasan lobi bertambah 5 skin | Laporkan angka; tidak ada cadangan di alur ini |
| Suara baru gagal uji 13 (`piring` vs `crystal`/`chime`, `tifa` vs `reog`) | Ubah amplop (dua pukulan) atau geser nada; commit susulan |
| Bentrok `audio.js` / `skins.js` dengan alur Kostum atau Mode Baru (§54) | Hanya menambah entri di akhir tabel; sebut di laporan |
| Angka ms tidak sah (mesin dipakai) | Tandai "kasar"; ulangi 3 putaran |
| Jatah pemakaian habis | Urutan Rotan → Phinisi → gerbang; tiap commit utuh; Tari Piring boleh ditunda |
| Alur Senjata mengubah LOD1 / shader VM | Ulangi panel (g) setelah gabung |

## 9. Yang BELUM saya verifikasi

- Tidak ada yang dijalankan di peramban. Tata letak, luas, dan byte dihitung di node; isi piksel, waktu bangun, ms/frame, dan jumlah program tidak diukur.
- Klaim "program `shapefx` tidak bertambah" berasal dari pembacaan `shapefx.js:205–216`, bukan dari `renderer.info`.
- Perilaku unggah three r160 (`needsUpdate` = seluruh tekstur) dari pengetahuan umum; sumber three tidak saya baca (dimuat dari CDN).
- Cermin lewat sumbu samping terbalik pada mode 2 diturunkan dari rumus shader, belum dilihat di layar.
- Waktu bangun sel dan `need()` diskalakan dari angka R26 yang diukur di mesin lain.
- Perkiraan +75 KB JS dan kebutuhan atlas M5 adalah taksiran.
- Suara: resep hanya garis besar; belum dirender, belum lewat uji 13, belum didengar.
- Alat uji di `.wt/_tools` hanya saya baca kepalanya; `match.mjs`/`lobby.mjs` tidak saya jalankan.
- Kode `weapons.js`, `main.js`, `player.js` hanya saya grep pada titik kait; `lobby.js` dibaca di bagian "Lihat efek" saja.
- Cabang shader senjata (§3) ditulis sebagai sasaran tampilan, bukan GLSL teruji; anggaran ≤ 2 `sfFbm` + 1 `sfScale4` per cabang belum dicek terhadap sketsa mana pun.

## 10. Templat paragraf HANDOFF (diisi integrator)

> ## NN. Skin v2 M4 — Layar Phinisi, Cendrawasih, Api Biru, Tari Piring, Anyam Rotan + atlas halaman 2 (tgl) — STATUS, `?v=…`
> - **Atlas**: halaman 2 statis 2048×512 (`CELLS2`, tabel tetap), sampler `tAtlas2`, penanda halaman di `iF.x`; total … B (hitungan 12.582.912); halaman 2 terpakai … % (hitungan 50,00 %); halaman 1 tidak berubah.
> - **Skin baru**: `gun_phinisi` (legendaris, 24), `gun_cendrawasih` (legendaris, 25), `gun_ijen` (epik, 28), `gun_piring` (epik, 29), `gun_rotan` (langka, lite, 35). Commit: ….
> - **Sel**: `phinisi`, `layar`, `tali`, `bulu_surai`, `cendrawasih`, `api_biru`, `belerang`, `piring`, `anyam`; palet `phinisi`, `cendrawasih`, `ijen`, `belerang`, `piring`, `rotan`.
> - **Suara**: `ombak` (`water`), `tifa` (`fire`), `desis` (`storm`), `piring` (`bell`).
> - **Bundel**: 4 baris terdaftar; tampil sekarang: ….
> - **Biaya**: Penuh vs Mati … ms; puncak finisher … ms; puncak … VM / … dunia; program … vs …; `need()` … ms; lobi sampai `atlas.ready` … frame, p95 … ms; JS +… KB (gzip +… KB).
> - **Diuji** / **Belum diuji**: ….
> - **Gerbang**: `.wt/_shots/<tgl>/skinv2-m4/` → keputusan Steven: ….
> - **Menyimpang dari rancangan** / **Kekurangan**: ….
> - **Antrean ke Kostum**: `char_nakhoda`, `char_cendrawasih`, `char_kawah`, `char_piring`.
> - **Berikutnya**: M5 (Jepara, Perak, Layang, Rempah, Sasirangan) di separuh kanan halaman 2.

### Berkas penting

- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/fxshapes.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/shapefx.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/fxlib.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/skinfx.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/skins.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/audio.js`
- Rujukan: `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/docs/rancangan/2026-11-26/skinv2-m3b.md`, `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/docs/rancangan/2026-11-24/skinv2.md` (§4.2, §4.5), `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/HANDOFF.md` (§35.4, §52), `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/.wt/_tools/`
