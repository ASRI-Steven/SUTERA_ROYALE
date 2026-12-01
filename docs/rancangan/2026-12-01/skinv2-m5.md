# Skin v2 M5 — Ukir Jepara, Perak Filigri, Layang-layang, Jalur Rempah, Sasirangan (1 Des 2026)

Lanjutan `docs/rancangan/2026-11-30/skinv2-m4.md` (**R30**), `2026-11-26/skinv2-m3b.md` (**R26**), `2026-11-25/skinv2-m3.md` (**R25**) dan rancangan induk `2026-11-24/skinv2.md` (**R24**). Yang tidak ditulis di sini mengikuti R25 "Data tetap", "Pekerjaan per skin", "Matriks uji", R26 §2 "Aturan bersama pola shader", dan R30 §3.0 "Aturan bersama kartu".

Dibaca di checkout main `d58849e`. Perancang tidak mengubah repo dan tidak menjalankan server, peramban, Blender, atau DB. Nomor baris di bawah dari commit itu dan selalu disertai nama simbol; bila bergeser, pegang nama simbolnya.

## RINGKASAN

- Rancangan siap dieksekusi SETELAH pemeriksaan §2 (perbaikan irisan bangun atlas) dijawab. Urutan: periksa irisan → ukur dasar → pembantu bersama (`px10`, dampak dua lapis, dampak lite v2) → Sasirangan → Jepara → **gerbang Steven** → Perak → Layang → Rempah → bundel + lint → lembar tinjauan.
- **Kelangkaan (dihitung dari `GUN_SKINS`, 33 entri: biasa 5, langka 9, epik 11, legendaris 8):** Jepara, Perak, Layang = **epik**; Rempah, Sasirangan = **langka (lite)**. Sesudah M5: 38 entri, biasa 5, langka 11, epik 14, legendaris 8. Menyimpang dari R24 pada satu butir: Rempah turun dari epik ke langka (alasan §4.0, keputusan 1).
- **Atlas sekarang (dihitung di node dari `CELLS`, `CELLS2`, `PALETTES`):** halaman 1 = 50 sel, 1.785.856 px = 85,16 %; halaman 2 = 9 sel, 524.288 px = 50,00 %, x maksimum 1024; 35 palet = 17.920 B; dua halaman 12.582.912 B.
- **M5 menambah 9 sel, 327.680 px (31,25 % halaman 2).** Halaman 2 menjadi 18 sel, 851.968 px = **81,25 %**, sisa **196.608 px = 18,75 %** dalam tiga petak utuh (§3.1). Byte tekstur atlas tidak berubah (halaman sudah dialokasikan). Palet +8 → 43 palet = 22.016 B.
- **Semua sel M5 ≤ 256×256.** Tidak ada sel pahlawan [256,512] atau 384². Ini sengaja: aman dengan atau tanpa perbaikan irisan (§2).
- **Temuan baru dari kode yang mengubah aturan M4:** `px6` (`fxlib.js:892`, minimum `jarak/75`) menghasilkan kartu 6,26 px, dan shader memudarkan kartu 6–10 px (`shapefx.js:145`, `keep = smoothstep(6.0, 10.0, px)`). Pada 6,26 px `keep` = 0,012: kartu itu lolos hitungan "0 kartu < 6 px" tetapi praktis tidak tergambar. M5 memakai `px10` (minimum `jarak/46`, 10,2 px, `keep` = 1).
- **Dampak peluru:** cap M4 hanya ±11 px dari 12 m ke atas dan aditif saja. M5: dua lapis (potong + aditif), ±18 px konstan sampai 57 m (§1.3).
- **Anggaran JS:** M4 nyata +71.929 B mentah (436.540 − 364.611) dan +19.099 B gzip (127.621 − 108.522). M5: perkiraan +59 KB mentah, **batas +70 KB mentah / +21 KB gzip**.
- **`SF_GUN`** memakai pesanan R25: jepara 30, perak 31, layang 32, rempah 33, sasirangan 36. Kelimanya belum terpakai di `GUN_FX` (`skinfx.js:441`). Setelah M5 rentang 22–37 habis.
- **Preset gerak tetap 32 (penuh).** Tidak ada preset baru.

## 0. Batas alur

Eksekutor: worktree `.wt/skinv2-m5`, branch `wip/skinv2-m5` dari main terbaru. Port usulan 8871 / 9371 / 9471 (belum saya periksa kosong; `atlas-iris` memakai 8866). Satu Chrome headless; matikan proses uji setelah selesai.

- **Boleh disentuh:**
  - `web/game/fxshapes.js`: `CELLS2`, `PALETTES`, `DRAW.*` baru. `createFxAtlas()` TIDAK disentuh (milik alur irisan);
  - `web/game/fxlib.js`: larik `pal` di `make()` (`:37`), pembantu baru di samping `ikOf`/`px6` (`:890–892`), `THEMES` baru, `THEMES.dampak` (`:1143`), `setThemes()` (`:1204`, hanya baris `LITE`);
  - `web/game/skinfx.js`: `GUN_FX` (`:441`), cabang `SF_GUN` baru, syarat blok animasi kill (`:940`);
  - `web/game/skins.js`: akhir `GUN_SKINS`, akhir `BUNDLES`;
  - `web/game/audio.js`: `VOICES`, `FINISH`, `KFAM` (`:449`).
- **Tidak disentuh:** `shapefx.js` (tidak ada alasan di M5), `royale.html`, `?v=`, `HANDOFF.md`, `weapons.js`, `lobby.js`, `killfx.js`, `rig.js`, `CHAR_SKINS`, `modes/*`, `flood*.js`, `tools/blender/*`. Tidak ada berkas baru di `web/`.
- **Aturan yang berlaku:** ID dan harga tetap (`PRICE[rarity]`); desain orisinal tanpa IP/merek/logo dan tanpa meniru game lain; tanpa flag atau env khusus tes; pengait uji hanya di `.wt/_tools`; koin uji lewat `localStorage` halaman uji.
- **Commit:** titik commit di §5 adalah usulan. Eksekutor hanya menjalankan `git commit` di branch worktree-nya bila sesi itu sudah mendapat izin eksplisit pengguna; tidak pernah push; tidak menyentuh checkout main. Tanpa izin: berhenti di tiap titik dan serahkan pesan commit-nya.
- **DB dan server:** tidak ada. M5 tidak butuh DDL/DML; server uji lokal `skin4-serve.mjs` hanya menyajikan berkas statis.
- **Vault:** pencarian "SUTERA_ROYALE", "Sutera Royale", "fxshapes" di `~/ObsidianVaults` (ASRI, GWK, personal) tidak menemukan catatan. Sumber kebenaran tetap `HANDOFF.md` dan `docs/rancangan/`.
- **Warisan yang dibiarkan:** cangkang `killPulse` kill ≥ 3 pada skin ber-`glow` (`weapons.js`); teks bonus bundel `lobby.js:451` untuk bundel ber-skin lite; 10 pelanggaran lint warisan (HANDOFF §59). Catat di lembar, jangan diakali.

## 1. Pelajaran M4 → aturan M5

Tiap baris: apa yang terjadi di M4 (HANDOFF §59 atau kode), lalu aturan M5 yang bisa diuji.

### 1.1 Kartu kecil: `px6` diganti `px10`

Rumus tinggi kartu di shader (`shapefx.js:145`): `px = h · uH · P11 · 0,5 / jarak`. Pada 720p dan FOV 75° (`P11` = 1,3032) itu `px = 469,2 · h / jarak`.

| Pembatas | Tinggi layar | `keep` shader | Catatan |
|---|---|---|---|
| `px6` = `max(s, d/75)` (M4, `fxlib.js:892`) | 6,26 px | 0,012 | lolos hitungan, tidak terlihat |
| `d/60` | 7,82 px | 0,43 | setengah pudar |
| `d/50` | 9,38 px | 0,94 | |
| **`px10` = `max(s, d/46)` (M5)** | 10,20 px | 1,00 | bawaan M5 |

- **Aturan:** tema M5 hanya memakai `px10`. `px6` tidak dihapus dan tema M4 tidak diubah (di luar lingkup; lihat keputusan 5).
- **Kriteria:** 0 kartu dunia tema M5 yang dipancarkan dengan tinggi akhir < 10 px pada 10/30/60 m. `skin4-fp.mjs` skenario `probe@D` sekarang menghitung `px < 6` (baris `if (px < 6) small++`); eksekutor menambah hitungan kedua `px < 10` di alat itu.
- **Kartu yang memang hanya untuk dekat** (serutan, butir) tidak dibesarkan paksa: dilewati bila `F.lod >= 1`, bukan dibatasi `px10` lalu menjadi bintik seragam.

### 1.2 Faktor jarak finisher: sasaran 5 %, bukan 3,5 %

Tari Piring: kartu 2,4 m × `max(1, d/42)` = 3,72 % tinggi layar pada 60 m (hitungan saya; HANDOFF mencatat 3,7 %, batas 3,5 %). Selisih 0,2 poin tidak menyisakan ruang untuk isi sel yang tidak penuh.

- **Aturan:** kartu terbesar tiap finisher memakai `dk = max(1, d / (13 · t))`, `t` = tinggi kartu dalam meter. Itu memberi tepat 5,0 % pada jarak berapa pun di atas `13·t`.
- **Syarat sel:** siluet kartu terbesar mengisi ≥ 85 % tinggi sel (ukur kotak pembatas kanal R ≥ 0,5 di lembar atlas). Maka siluet ≥ 4,25 %.
- **Kriteria:** kartu terbesar ≥ 4,5 % tinggi layar pada 10, 30, 60 m (ukur `probe@D`); siluet ≥ 4,0 %.

| Kartu terbesar | `t` | Pembagi | 10 m | 30 m | 60 m |
|---|---|---|---|---|---|
| Jepara `gebyok` | 3,0 m | `d/39` | 19,5 % | 6,5 % | 5,0 % |
| Perak `renda` | 2,8 m | `d/36` | 18,2 % | 6,1 % | 5,1 % |
| Layang `layang` (induk) | 2,6 m | `d/34` | 16,9 % | 5,6 % | 5,0 % |

Batas atas shader: kartu dunia memudar bila `px > 0,42 · uH` (302 px pada 720p, `shapefx.js:146`). Kartu 3,0 m dari 5 m = 281 px, masih di bawahnya; jangan membuat kartu > 3,2 m tanpa `dk`.

### 1.3 Dampak peluru terbaca

Yang terjadi sekarang (dari kode):
- Tema penuh M4: `hit(...)` satu kartu aditif `P.bloom`, ukuran `0,25–0,34 m × ik`, `ik = clamp(d/12, 1, 4)` (`ikOf`, `fxlib.js:890`). Dari 12 m ke atas tingginya tetap ±10,9 px (untuk 0,28 m), turun ke 8,8 px pada 60 m (`keep` 0,77). Umur 0,35–0,55 dtk.
- Tema lite `THEMES.dampak` (`:1143`): 0,28 m tanpa `ik`: 8,8 px pada 15 m, 5,3 px pada 25 m (tidak tergambar).
- Hanya aditif: di dinding terang atau langit siang hampir tidak menambah kontras.
- `api.impact()` (`:1246`) hanya untuk peluru pemain, ≤ 60 m, dan `full` hanya tiap dampak ke-2 dalam 25 m.

Aturan M5, satu pembantu `capM5(p, d, sel, palet, opsi)` di samping `ikOf`:
1. **Ukuran:** `s = clamp(d/26, 0,36, 2,2)` m → 53 px pada 3 m, ±18 px dari 9,4 m sampai 57 m, 17,2 px pada 60 m.
2. **Dua lapis pada sel yang sama:** lapis potong `P.bloomC` (umur 0,6 dtk, `gain` 1,2) + lapis aditif `P.bloom` (ukuran × 1,25, umur 0,3 dtk, `gain` ≥ 2,4). Lapis potong terbaca di permukaan terang, lapis aditif di permukaan gelap.
3. **Palet:** ramp albedo sel dampak wajib memuat satu warna gelap (L ≤ 25 %) dan satu warna jenuh; siluet tidak boleh seluruhnya putih/krem.
4. **Pentalan** (`full`): 2 kartu, `px10`.
5. **Biaya:** 2 kartu dunia per dampak (dulu 1). SMG ±15 peluru/dtk × 0,6 dtk = ±18 kartu hidup (perkiraan), jauh di bawah 384.

Kriteria terukur (alat: `skin4-fp.mjs` skenario `wall@D`, dua kali jalan: efek Penuh dan efek Mati, lalu `skin4-diff.py`):
- tinggi cap ≥ 16 px pada 15 m dan 45 m, ≥ 14 px pada 60 m;
- pada potongan 96×96 px di titik kena, frame t = 0,15 dtk: ≥ 4 % piksel berbeda > 24/255 antara Penuh dan Mati, di dinding terang DAN gelap (pakai skenario `night` untuk yang gelap), pada 3, 15, 45 m;
- pembanding wajib di lembar: Api Biru (M4) pada jarak yang sama.

Dampak lite v2 (`THEMES.dampak`): resep yang sama, dipilih per skin lewat data `fx: { id: 'dampak', shape, pal, lite: true, v: 2 }`. `setThemes()` menyalin `fx.v` ke `LITE.v`; `impact()` bercabang pada `LITE.v === 2`. Sembilan skin lite lama tidak punya `v` dan tidak berubah satu piksel pun. `v` adalah data tampilan skin, bukan flag uji.

### 1.4 Palet: rancang sendiri yang cukup

M4 meminjam `keris`, `emas`, `mendung`, `komodo` untuk kilau, cincin, dan serpih (HANDOFF §59), sehingga warna aksen tidak cocok dengan skin.

- **Aturan:** tema M5 hanya memakai palet M5 sendiri, kecuali `laut`/`abu` bila yang digambar memang air/asap. Lint baru di `skin4-lint.mjs`: untuk tema `jepara`, `perak`, `layang`, tiap `pal.<nama>` di sumber blok tema harus termasuk daftar izin tema itu (regex atas sumber `fxlib.js`).
- **Palet aksen terpisah** untuk sel pakai-ulang (`cincin`, `kilau4`) yang kanal B-nya membentang 0–1: `lilin` (Jepara), `kilap` (Perak), `pita` (Layang).
- **Pemetaan B dicek, bukan diandaikan** (pelajaran "surai Cendrawasih krem"): untuk tiap sel baru, eksekutor mencatat histogram kanal B di dalam siluet dan warna ramp di tiga nilai B terbanyak. Lulus bila warna utama yang dirancang (§4) memegang ≥ 40 % luas siluet.

### 1.5 Kekurangan tampilan M4 yang tidak boleh diulang

| Kekurangan M4 (HANDOFF §59) | Aturan M5 |
|---|---|
| Jati Phinisi terbaca tembaga | Jepara: `metal` 0, tanpa `coat`, `rough` ≥ 0,55; rona 25–35°, saturasi ≤ 55 %; kilap lilin hanya di puncak relief. Panel pembanding Jepara ↔ Phinisi ↔ Emas Garuda wajib |
| Kanvas putih polos | Tidak ada bidang > 3 cm tanpa detail pada jarak pandang orang pertama; periksa panel (b) diam |
| Cap tali isi ulang hampir tak terlihat | Tiap momen isi ulang punya ≥ 1 kartu potong ≥ 24 px selama ≥ 0,25 dtk; ukur di filmstrip |
| Surai krem | §1.4 pemetaan B |
| Kipas Cendrawasih mirip Garuda | Tidak ada finisher M5 berbentuk kipas bilah. Tiga siluet M5: gerbang (Jepara), bunga renda berlubang (Perak), layangan naik (Layang) |
| Retak Api Biru seperti ubin | Tidak ada pola voronoi/kisi seragam di cap atau badan; ukiran Jepara dan zigzag Sasirangan memakai garis mengalir dengan lebar berubah |
| Rambatan api di tanah tak terlihat dari 5 m | Tidak ada momen kunci yang bergantung pada kartu rebah di tanah. Kartu tanah hanya pelengkap |
| Piring orbit pucat | Kartu kecil memakai nada tengah jenuh, bukan ujung putih ramp; emisi ≤ 0,6 supaya tidak memutih |
| 3,7 % pada 60 m | §1.2 |
| Dampak samar | §1.3 |
| Lima skin sekaligus, semua punya kekurangan | Tiga tema penuh + dua lite; gerbang setelah skin penuh pertama |

## 2. Ketergantungan: perbaikan irisan bangun atlas

**Keadaan yang saya lihat (baca saja):** worktree `.wt/atlas-iris` (branch `wip/atlas-iris`, sama dengan `d58849e`) berisi perubahan BELUM di-commit pada `fxshapes.js` dan `fxlib.js`: `build()` dipecah menjadi generator `job()` (langkah 1 = gambar + `getImageData`, lalu EDT dan tulis per pita `BAND` 32.768 px), `buildSome()` mencicil langkah, sel ≥ `BIG` (65.536 px) hanya dimulai di awal irisan, dan panggilan lobi menjadi `buildSome(5)`. Belum ada laporan, belum ada gerbang, belum digabung. Angka sementara di scratch alur itu (BUKAN hasil resmi, bisa berubah): p95 irisan lobi nyata main 13,2–13,4 ms → worktree 6,3–6,5 ms; hash halaman 1 `94888c21` dan halaman 2 `aeb1993a` sama di kedua sisi.

**Yang diasumsikan rancangan ini:**
- A1. API `createFxAtlas()` tetap: `cell`, `rect`, `palRow`, `need`, `buildSome`, `buildAll`, `ready`, `names`, `tex2`. `CELLS2` tetap tabel `[x, y, w, h]`.
- A2. `need()` tetap membangun sel tema seketika dan utuh.
- A3. Langkah gambar satu sel (kanvas + `getImageData`) tetap tidak terpecah. Maka waktu gambar sel terbesar adalah lantai irisan.
- A4. M5 tidak menyentuh `createFxAtlas()`, jadi bentrok gabung hanya di `CELLS2`, `PALETTES`, dan `DRAW.*` (tambahan di akhir).

**Yang harus diperiksa eksekutor SEBELUM langkah 1:**
1. Apakah `wip/atlas-iris` sudah di main? (`git log --oneline main -- web/game/fxshapes.js`, cari commit irisan; baca paragraf HANDOFF-nya.)
2. Bila sudah: bercabang dari main itu. Jalankan `atlas-ukur.mjs` dan `atlas-lobi.mjs` sekali sebagai dasar M5; catat p95 irisan, jumlah irisan, hash kedua halaman.
3. Bila belum dan masih berjalan: JANGAN menyalin perubahannya. Bercabang dari main apa adanya; M5 tetap sah karena semua selnya ≤ 256². Catat di laporan bahwa p95 irisan diukur terhadap main tanpa perbaikan.
4. Bila alur itu dibatalkan atau memilih cara lain (sel halaman 2 hanya lewat `need()`, atau unggah parsial): periksa A1–A3 terhadap kode barunya. Bila A2 berubah (halaman 2 tidak dibangun di lobi), tambahkan uji "pasang skin M5 lalu langsung menembak di frame pertama" untuk tiap tema.
5. Nilai `buildSome(ms)` di `fxlib.js` (sekarang 3 di main, 5 di worktree): catat, jangan diubah.

**Ukuran sel maksimum yang aman:**

| Ukuran | px | Bangun utuh di mesin ini (angka sementara alur irisan, median) | Status M5 |
|---|---|---|---|
| 128×128 | 16.384 | 1,2–2,0 ms | bebas |
| 128×256, 64×256 | 32.768 / 16.384 | 2,7–3,5 ms / ±2 ms | bebas |
| **256×256** | 65.536 | 4,7–6,3 ms | **maksimum M5** |
| 384×384 | 147.456 | 10,4–11,9 ms | dilarang di M5 |
| 256×512 | 131.072 | 12,6–14,3 ms | dilarang di M5 |

- Tanpa perbaikan: irisan terburuk = sel terbesar. Sel 256² (±6 ms) tidak melampaui puncak yang sudah ada (12–15 ms dari `phinisi` dan `bulu_surai`), jadi M5 tidak menaikkan p95; M5 hanya menambah jumlah irisan.
- Dengan perbaikan: sel 256² tepat di ambang `BIG`; langkah gambarnya harus ≤ 4 ms (ukur dengan `atlas-ukur.mjs fase=1`, kolom kanvas + `getImageData`). Penggambar yang lebih mahal dari itu disederhanakan (kurangi `stroke` berulang, bukan mengecilkan sel).
- Tambahan total bangun lobi M5: 327.680 px × ±0,085 ms/kpx = **±28 ms tersebar** (perkiraan dari angka sementara di atas; main sekarang ±150–165 ms untuk 59 sel).

## 3. Atlas

### 3.0 Keadaan sekarang (dihitung, bukan disalin)

Cara hitung: `CELLS`, `CELLS2`, `PALETTES` di-parse dari `fxshapes.js` `d58849e` di node; pengepak rak di `createFxAtlas()` (`:984–1004`) dijalankan ulang; tumpang-tindih dan luapan diperiksa. Tanpa kanvas; isi piksel tidak diperiksa.

| Hal | Nilai |
|---|---|
| Halaman 1 | 2048×1024, 50 sel (2×[256,512], 11×[256,256], 11×[128,256], 7×[64,256], 1×[256,128], 18×[128,128]), 1.785.856 px = 85,16 %, sisa 311.296 px; 0 tumpang-tindih, 0 luapan |
| Rak halaman 1 (y → akhir x) | 0 → 1984 · 256 → 1920 · 512 → 2048 · 768 → 1920 · 896 → 384 |
| Halaman 2 | 2048×512, 9 sel, 524.288 px = 50,00 %, sisa 524.288 px; x maksimum terpakai 1024; 0 tumpang-tindih, 0 luapan; 0 nama kembar dengan `CELLS` |
| Sel halaman 2 | `phinisi` 0,0 384² · `tali` 0,384 128² · `belerang` 128,384 128² · `anyam` 256,384 128² · `bulu_surai` 384,0 [256,512] · `cendrawasih` 640,0 256² · `piring` 640,256 256² · `layar` 896,0 [128,256] · `api_biru` 896,256 [128,256] |
| Palet | 35 → 64×70 RGBA8 = 17.920 B |
| Byte tekstur atlas | 8.388.608 + 4.194.304 = 12.582.912 B (GPU), salinan CPU sama besar (`DataTexture` memegang `data`/`data2`) |
| Preset gerak | 32 dari `NP` 32 (`shapefx.js:187`) |
| JS 6 berkas | `fxlib.js` 125.752 · `fxshapes.js` 97.491 · `shapefx.js` 19.245 · `skinfx.js` 94.092 · `skins.js` 49.053 · `audio.js` 50.907 = **436.540 B**, gzip **127.621 B** |

### 3.1 Sel baru di halaman 2 (x 1024–2048)

Tambahkan di AKHIR `CELLS2`, satu baris komentar per skin. Sel M4 tidak digeser.

| Sel | x, y | w×h | px | Pemakai | Isi singkat |
|---|---|---|---|---|---|
| `gebyok` | 1024, 0 | 256×256 | 65.536 | Jepara (kartu terbesar) | gerbang kayu berukir kerawang, pangkal di bawah-tengah |
| `renda` | 1024, 256 | 256×256 | 65.536 | Perak (kartu terbesar) | bunga renda enam lobus berlubang besar |
| `layang` | 1280, 0 | 256×256 | 65.536 | Layang (kartu terbesar) | layangan, KEPALA DI ATAS sel |
| `ukir` | 1280, 256 | 128×256 | 32.768 | Jepara | daun ukir berujung ulir, pangkal di bawah-tengah |
| `filigri` | 1408, 256 | 128×256 | 32.768 | Perak | sulur kawat bentuk S berbutir, pangkal di bawah-tengah |
| `ekor` | 1536, 0 | 64×256 | 16.384 | Layang | pita ekor bersimpul, pangkal (sambungan ke layangan) di ATAS |
| `serutan` | 1536, 256 | 128×128 | 16.384 | Jepara | serutan kayu keriting |
| `lawang` | 1536, 384 | 128×128 | 16.384 | Rempah (lite) | bunga lawang delapan kelopak perahu |
| `celup` | 1664, 0 | 128×128 | 16.384 | Sasirangan (lite) | percik celup bertepi gerigi |

Bukti muat (dihitung di node dengan 18 sel sekaligus + tiga petak sisa, kisi 2048×512 diisi per piksel):
- 18 sel, 851.968 px = **81,25 %**; M5 sendiri 327.680 px = 31,25 %;
- 0 tumpang-tindih, 0 luapan, 0 piksel tercakup ganda, 0 piksel tak tercakup oleh sel ∪ petak sisa;
- **sisa 196.608 px = 18,75 %**, tiga petak utuh:
  - [1792, 0, 256, 512] = 131.072 px (dua sel 256² atau satu [256,512]);
  - [1664, 128, 128, 384] = 49.152 px (tiga sel 128², atau [128,256] + 128²);
  - [1600, 0, 64, 256] = 16.384 px (satu sel pita).

Penjaga yang sudah ada di `createFxAtlas()` (`:1008–1010`: nama kembar, keluar batas, bertumpuk) akan memperingatkan bila tabel salah ketik. Kriteria: 0 peringatan.

### 3.2 Palet baru (8)

Tambahkan di akhir `PALETTES` dan di larik `pal` `fxlib.js:37`. Koordinat 0 = paling terang. Tiap palet `[albedo, emisi]`.

| Palet | Albedo | Emisi | Catatan |
|---|---|---|---|
| `jepara` | `#f3dcae #d2a25c #a06a30 #6e4120 #3d2311 #1c0f07` | `#ffe2a8 #d89a44 #8a5420 #3a1e0a #160a03 #000000` | serutan pucat → madu → jati → jati tua → celah ukir |
| `lilin` | `#fff6d8 #ffd98a #e8a63c #a8661a` | `#fff0c0 #ffc85a #d0841a #5a2c00` | kilap lilin: cincin dan kilau Jepara |
| `perak` | `#ffffff #dfe6ee #a9b4c2 #5e6875 #23272e #0b0d10` | `#f4f9ff #c4d4e8 #7e90a8 #2c3644 #0a0d12 #000000` | kawat terang → abu → hitam oksidasi |
| `kilap` | `#ffffff #e6f1ff #a8c8f0 #5a7fb8` | `#ffffff #d8eaff #8fb8f0 #2c4c88` | kilau dingin Perak |
| `layang` | `#ffffff #ffd23a #e8372c #1f5fd0 #152a66 #c8a25a` | `#fff8e0 #ffc420 #e02a20 #1848b0 #0a1438 #8a6a2a` | putih, kuning, merah, biru, nila, bambu (B 1,0) |
| `pita` | `#fff3b0 #ffc83a #ff7a1e #e0322a` | `#fff0a0 #ffb820 #ff6a10 #c02018` | ekor dan kilas Layang |
| `rempah` | `#ffe9a8 #f2b33a #d9682a #a3261b #5a2c14 #24120a` | `#ffe090 #f0a020 #d0501a #8a180e #2a1206 #0a0402` | kunyit → jingga → fuli merah → pala → cengkeh |
| `sasirangan` | `#fff4e0 #ffd23a #e8328a #8a1c8a #1f8a5a #12305a` | `#fff0c8 #ffc420 #e02a80 #7a1480 #189a5a #0a2048` | putih kain, kuning, magenta, ungu, hijau, nila |

- 43 palet → 64×86 RGBA8 = **22.016 B** (+4.096 B).
- Syarat §1.3 butir 3 (satu warna gelap + satu warna jenuh) dipenuhi lima palet utama. `lilin`, `kilap`, `pita` adalah palet aksen untuk kartu aditif dan sengaja tanpa warna gelap; ketiganya tidak dipakai untuk lapis potong cap dampak.
- Blok warna datar (`layang`, `sasirangan`): ramp diinterpolasi linear, jadi penggambar menulis B tepat di `k/5` supaya warnanya murni; gradasi antar-blok hanya di tempat yang dirancang.

### 3.3 Anggaran

| Hal | Sekarang | Sesudah M5 | Status |
|---|---|---|---|
| Tekstur atlas GPU / CPU | 12.582.912 B / sama | tidak berubah | dihitung |
| Palet | 17.920 B | 22.016 B | dihitung |
| Halaman 2 terpakai | 50,00 % | 81,25 % | dihitung |
| JS mentah 6 berkas | 436.540 B | +±59 KB; **batas +70 KB** | perkiraan: M4 +71.929 B untuk 4 tema penuh + 1 lite + mekanisme halaman 2, ±16 KB per tema penuh; M5 = 3 × 16 + 2 × 4 + 3 (pembantu) |
| JS gzip | 127.621 B | +±17 KB; **batas +21 KB** | perkiraan dari rasio M4 (19.099 / 71.929) |
| Unduhan aset | 0 | 0 | dari kode |
| Bangun lobi | ±150–165 ms total (angka sementara alur irisan) | +±28 ms | perkiraan |
| Program `shapefx` | (ukur di langkah 0) | sama | `shapefx.js` tidak disentuh |
| Program bahan senjata | +8 per skin terpasang (HANDOFF §52) | sama per skin; pemanasan lobi +5 skin | perkiraan |
| Unit tekstur per draw | 3 | 3 | dari kode |

Bila JS melewati batas: pangkas dulu cabang `cue`/`inspect` yang mirip antar-tema menjadi pembantu bersama; jangan memangkas dampak atau finisher.

## 4. Rancangan per skin

### 4.0 Data (tambah di AKHIR `GUN_SKINS`; harga dari `PRICE[rarity]`, `skins.js:21`)

| id · nama | rarity · koleksi · harga | `GUN_FX` | `th` |
|---|---|---|---|
| `gun_sasirangan` · Sasirangan | langka · wastra · 800 | 36 | `tracer: [7.5, 3.2, 5.6]`, `color: '#e8328a'`, `color2: '#ffd23a'`, `fx: { id: 'dampak', shape: 'celup', pal: 'sasirangan', lite: true, v: 2 }` |
| `gun_jepara` · Ukir Jepara | epik · kriya · 1800 | 30 | `tracer: [7.5, 5.2, 2.4]`, `flash: [7.2, 5, 2.4]`, `flame: { style: 'glint', c1: '#e8a63c', c2: '#fff6d8' }`, `glow: true`, `voice: 'pahat'`, `emblem: 'jepara'`, `color: '#a06a30'`, `color2: '#ffd98a'`, `fx: { id: 'jepara' }` |
| `gun_perak` · Perak Filigri | epik · kriya · 1800 | 31 | `coat: true`, `tracer: [6.5, 7.2, 8.5]`, `flash: [6.5, 7, 8]`, `flame: { style: 'glint', c1: '#a8c8f0', c2: '#ffffff' }`, `glow: true`, `voice: 'perak'`, `emblem: 'perak'`, `color: '#dfe6ee'`, `color2: '#23272e'`, `fx: { id: 'perak' }` |
| `gun_layang` · Layang-layang | epik · panggung · 1800 | 32 | `tracer: [8, 5.6, 1.6]`, `flash: [8, 5.4, 2]`, `flame: { style: 'glint', c1: '#ffc83a', c2: '#fff3b0' }`, `glow: true`, `voice: 'sendaren'`, `emblem: 'layang'`, `color: '#e8372c'`, `color2: '#1f5fd0'`, `fx: { id: 'layang' }` |
| `gun_rempah` · Jalur Rempah | langka · bahari · 800 | 33 | `tracer: [7.5, 4.4, 1.6]`, `color: '#d9682a'`, `color2: '#f2b33a'`, `fx: { id: 'dampak', shape: 'lawang', pal: 'rempah', lite: true, v: 2 }` |

- **Katalog (dihitung):** 33 entri; kelima ID belum ada; nama "Ukir Jepara", "Perak Filigri", "Layang-layang", "Jalur Rempah", "Sasirangan" tidak dipakai entri mana pun di `GUN_SKINS`/`CHAR_SKINS`. Koleksi `kriya`, `bahari`, `wastra`, `panggung` sudah ada di `COLLECTIONS`.
- **Kenapa campuran 3 epik + 2 langka:** sekarang epik + legendaris = 19 dari 33 (58 %). R24 meminta 4 epik + 1 langka → 23 dari 38 (61 %). Usulan ini → 22 dari 38 (58 %), langka naik 9 → 11. Koleksi sesudah M5: kriya 3 (2 epik, 1 langka), bahari 3 (2 legendaris, 1 langka), wastra 5, panggung 6.
- **Kenapa Rempah yang turun:** bentuk khasnya (lawang, cengkeh) kecil dan tidak punya siluet besar untuk 60 m; R24 sendiri merancang finishernya sebagai "badai" kartu kecil, pola yang di M4 terbaca sebagai bintik. Petak [1664, 128, 128, 384] sengaja dikosongkan supaya Rempah bisa dinaikkan ke epik kelak tanpa menggeser sel (keputusan 1).
- `GUN_FX` ditambah `jepara: 30, perak: 31, layang: 32, rempah: 33, sasirangan: 36`. Komentar "22–37 dipesan" diperbarui: habis.
- Blok animasi kill `skinfx.js:940`: tambah `&& SF_GUN != 33 && SF_GUN != 36`.
- `emblem` baru (`jepara`, `perak`, `layang`): `grep emblem web/game/*.js` hanya menemukan `skins.js`, jadi nilainya data saja di folder itu; pemakaian di luar `web/game/` tidak saya periksa.
- Deskripsi toko 1–2 kalimat bergaya entri Rotan/Angklung.

Aturan bersama (tambahan atas R30 §3.0): `px10`, `capM5`, `dk = max(1, d/(13·t))`; tiap tema penuh punya 8 fungsi (`fire`, `fireWorld`, `impact`, `cue`, `equip`, `inspect`, `killGun`, `finisher`) + `cells`, `cas`, `kn`, `brass` (daftar yang diperiksa `skin4-lint.mjs`); tiap finisher punya ≥ 1 kartu potong pembentuk siluet; kartu dunia tier 2 ≤ 36 (epik); kill di senjata ≤ 24 kartu VM.

### 4.1 `gun_sasirangan` (langka, lite v2) — perintis M5

- **Sel `celup`** [128,128]: percik zat warna tampak depan. Siluet = gumpal tak beraturan dengan tepi **gerigi lancip tak sama besar** (7–9 gigi, dalam gigi ≥ 10 px) + dua cipratan lepas. Di dalamnya tiga pita zigzag melintang (lebar ≥ 12 px) dengan B = 0,2 (kuning), 0,4 (magenta), 0,8 (hijau); dasar B = 1,0 (nila). G: garis jelujur putus-putus di batas pita. A: 0,5 merata.
- **Batas orisinalitas:** zigzag digambar sebagai gigi acak rancangan sendiri, bukan salinan motif sasirangan bernama mana pun.
- **Dampak (lite v2):** `capM5` dengan `celup` + palet `sasirangan`; `full`: 2 pentalan `celup` kecil (`P.flip`, `px10`).
- **Shader 36:** kain celup ikat. Pita zigzag memanjang searah laras, tiga warna (magenta, kuning, hijau) di atas nila; batas pita **membaur** (fbm satu oktaf menggeser tepi ±2 mm) dan lebar pita berubah sepanjang laras (bukan zigzag seragam = bukan "ubin"). Garis jelujur putih putus-putus mengikuti tepi. `cls 3` nila polos; `cls 1` baja gelap; `cls 9` kuningan pudar. Doff, tanpa emisi, tanpa `coat`. Luruh `fwidth` ke warna rata-rata.
- **Pembeda:** Senja = gradasi halus berpernis; Lurik = garis lurus; Ondel = merah berbunga.
- **Suara:** tidak ada. **Tombol "Lihat efek":** tidak ada (`has()` false untuk lite).
- **Terbaca dari jauh:** cap ±18 px tiga warna sampai 57 m (§1.3).

### 4.2 `gun_jepara` (epik) — "Gebyok Mekar"

- **Sel baru:** `gebyok` 256², `ukir` [128,256], `serutan` 128². **Pakai ulang:** `cincin` dan `kilau4` berpalet `lilin`.
  - `gebyok`: gerbang kayu tampak depan. Dua tiang (lebar ≥ 28 px), ambang atas tebal, **mahkota** tiga daun ukir di atas ambang (tengah tertinggi), dan **lubang pintu** di tengah (≥ 38 % lebar, ≥ 50 % tinggi sel) yang benar-benar tembus. Tiang berlubang kerawang tetes (tiap lubang ≥ 10 px). Siluet luar: persegi tegak bermahkota, bukan daun (Kayon) dan bukan kapal. B: tiang 0,4–0,6, relief puncak 0,2, celah 0,9–1,0. A: 0,25 di puncak relief saja. G: alur serat tegak + tepi relief.
  - `ukir`: satu daun ukir melengkung, pangkal di bawah-tengah, ujung menggulung jadi **ulir** satu putaran ke kanan sel; tulang daun timbul; dua anak daun di sisi cekung. Tebal batang ≥ 14 px.
  - `serutan`: pita kayu tipis menggulung 1,75 putaran, lebar pita ≥ 9 px, ujung luar terurai. B 0,0–0,2 (pucat).
- **Tembak:** `kilau4` `lilin` 4,5 cm di moncong + 1 `serutan` 4 cm terlempar (`flip`, 0,45 dtk). Otomatis: tiap tembakan ke-3 satu `ukir` 8 cm (`dart`). Dunia: 1–2 `serutan` 0,14–0,2 m (`drift`). ADS: `kilau4` 3 cm saja.
- **Dampak:** `capM5` dengan `serutan` (128², radial) + palet `jepara`. `ukir` tidak dipakai di sini: sel tegak sempit tidak cocok untuk cap berputar; `full`: 2 `serutan` memental (`P.flip`, `px10`).
- **Isi ulang:** keluar = 3 `serutan` jatuh dari lubang magasin (`dropVm`) ; masuk = 1 `ukir` 7 cm tumbuh di magasin (`grow`, 0,35 dtk, kartu potong ≥ 24 px) + `kilau4`; kokang = 2 `serutan` dari lubang lontar.
- **Cabut · periksa:** 3 `ukir` 8 cm tumbuh berurutan sepanjang receiver (`grow`, selang 0,08 dtk) · 5 `ukir` naik-turun bergiliran sepanjang laras (`wave`) + 1 `serutan` lepas.
- **Kill di senjata:** 3 / 5 / 5 `ukir` 8–11 cm tumbuh berurutan pegangan → moncong (`grow`, selang 0,07 dtk), tiap daun melepas 1 `serutan`; n ≥ 3: `cincin` `lilin` di moncong; n ≥ 5: `gebyok` 12 cm berdiri di atas receiver (`hero`). ADS: 2 `serutan` ke samping moncong.
- **Finisher (2,0 dtk), `dk = max(1, d/39)`:**
  1. t 0: `cincin` `lilin` di tanah r 0,3 → 1,6 m.
  2. t 0,08: `gebyok` 3,0 m × `dk` tumbuh 0,5 m di belakang korban (`hero`; korban terlihat di lubang pintu).
  3. t 0,35: 5 `ukir` 1,0–1,4 m × `dk` tumbuh dari kaki dan mahkota gerbang, condong keluar (`grow`, bergiliran 0,05 dtk). Jumlah sedikit dan lebar: bukan kipas.
  4. t 0,5: 10 `serutan` 0,18–0,26 m naik berpilin dari kaki gerbang (`helix`); dilewati bila `F.lod >= 1`.
  5. t 1,5: gerbang larut dari pucuk; 3 `kilau4` `lilin` di mahkota.
  6. n ≥ 3: dua `ukir` 1,8 m × `dk` mengapit gerbang. n ≥ 5: `gebyok` kedua 2,0 m × `dk` 1,2 m di belakang yang pertama (kedalaman) + cincin kedua.
  7. `F.lod` 2: gerbang + cincin.
  - Kartu dunia tier 2 ≤ 30.
- **Suara:** `VOICES.pahat` = dua ketukan kering berjarak 70 ms: sinus 520 → 380 Hz (25 ms) + klik noise bandpass 2,4 kHz, ketukan kedua −4 dB dan 12 % lebih tinggi. `KFAM.pahat = 'wood'`. `FINISH.jepara` = lima ketukan pahat makin rapat + gesek serut (noise bandpass 1,2 → 3 kHz, 0,3 dtk) + satu ketuk rendah 180 Hz saat gerbang berdiri; n ≥ 5 dua ketuk rendah.
- **Shader 30:** jati tua berukir. Relief sulur-daun mengalir sepanjang laras (dua lapis sinus terpilin + satu `sfFbm` untuk lebar batang; relief di `hgt`), celah gelap, serat halus searah relief. Kilap lilin emas HANYA di puncak relief (`rough` turun ke 0,35 di puncak, 0,7 di celah; `metal` 0). `cls 3` kayu sonokeling gelap beralur; `cls 1` besi hitam doff; `cls 9` kuningan tua. Tanpa `coat`, tanpa emisi diam. Kill: garis kilap emas menyapu pegangan → moncong, puncak relief berpendar `lilin` sesaat.
- **Terbaca 10–60 m:** persegi tegak cokelat-madu berlubang pintu, 19,5 % → 5,0 % tinggi layar. Risiko: cokelat di depan tanah/tembok cokelat; mahkota dan tepi relief B 0,2 (madu terang) menjaga garis luar.
- **Pembeda:** Phinisi = papan rata + kuningan + krem; Kayon = hitam-ambar menyala, daun tinggi; Rotan = anyaman. Jepara = relief dalam satu keluarga warna jati, tanpa emisi.
- **Batas budaya:** ukiran sulur-daun rancangan sendiri; tanpa tokoh, tanpa kaligrafi, tanpa motif keraton tertentu.

### 4.3 `gun_perak` (epik) — "Kembang Renda"

- **Sel baru:** `renda` 256², `filigri` [128,256]. **Pakai ulang:** `butir`, `kilau4`, `cincin2` berpalet `perak`/`kilap`.
  - `renda`: bunga enam lobus tampak depan. Bingkai kawat tiap lobus tebal ≥ 9 px; **tiap lobus berlubang tembus** berbentuk tetes (lebar ≥ 30 px) berisi satu sulur S; pusat = cakram berbutir. Luas lubang total ≥ 30 % kotak siluet, supaya dari jauh terbaca "renda", bukan cakram (pelajaran piring agung). B: kawat 0,0–0,2, sela 0,8–1,0 (hitam oksidasi, hanya di pusat). A: 0,6 di kawat.
  - `filigri`: sulur kawat bentuk S dari pangkal bawah-tengah, dua gulungan spiral berlawanan (1,5 putaran), tiga butir granulasi di tiap ujung. Kawat ≥ 8 px. Tidak ada garis < 6 px.
- **Tembak:** `kilau4` `kilap` 5 cm di moncong + 1 `filigri` 7 cm mekar lalu larut di samping moncong (`bloomC`, 0,3 dtk). Otomatis: `filigri` tiap tembakan ke-2. Dunia: 2 `butir` 0,08 m (`flip`) + 1 `filigri` 0,2 m (`drift`). ADS: `kilau4` 3 cm.
- **Dampak:** `capM5` dengan `cincin2` berpalet `perak` (lapis potong: cincin abu-hitam bertepi putih) + lapis aditif `kilau4` `kilap`; `full`: 3 `butir` memental.
- **Isi ulang:** keluar = 3 `butir` jatuh; masuk = `filigri` 6 cm **mengencang** di magasin (cap berputar mengerut 1,6 → 1, pola tali Phinisi tetapi kartu potong ≥ 24 px dan `gain` 1,6) + `kilau4`; kokang = `butir` + `kilau4` dari lubang lontar.
- **Cabut · periksa:** 4 `filigri` 7 cm "tergambar" berurutan popor → moncong (`grow`, selang 0,06 dtk) · 4 `filigri` berombak (`wave`) + 3 `kilau4` berkelip bergiliran (`glint`).
- **Kill di senjata:** 4 / 6 / 6 `filigri` 8–10 cm tumbuh berurutan sepanjang laras, arah selang-seling atas-bawah; n ≥ 3: `renda` 9 cm mekar di moncong (`bloomC`); n ≥ 5: `renda` 13 cm di atas receiver (`bloomC`, potong; bukan `spinPop` yang aditif) + 6 `butir` mengorbit (`orbit`). ADS: 2 `butir`.
- **Finisher (1,9 dtk), `dk = max(1, d/36)`:**
  1. t 0: `cincin2` `kilap` di tanah.
  2. t 0,05–0,45: 6 `filigri` 1,0–1,5 m × `dk` tumbuh dari tanah melingkar r 1,0 m, condong ke dalam (`grow`): rangka kubah.
  3. t 0,3: `renda` 2,8 m × `dk` mekar tegak 0,5 m di belakang korban, pusat di 1,5 m × `dk` (`bloomC`, 1,1 dtk).
  4. t 0,6 dan 0,9: 3 `kilau4` `kilap` di lobus bergiliran (`glint`, `px10`).
  5. t 1,4: semua mengerut ke satu `kilau4` 0,8 m × `dk` di pusat (kartu `renda` umur habis + `glint` besar).
  6. n ≥ 3: `renda` kedua 1,6 m × `dk` di depan-bawah, berlawanan fase. n ≥ 5: 12 `butir` mengorbit (`helix`, dilewati bila `F.lod >= 1`) + cincin kedua r 3 m.
  7. `F.lod` 2: `renda` + cincin.
  - Kartu dunia tier 2 ≤ 32.
- **Suara:** `VOICES.perak` = denting kawat tipis: segitiga 2637 Hz + 3520 Hz (kuint, bukan parsial lonceng), amplop 90 ms, satu kali, + desis logam highpass 7 kHz 30 ms. `KFAM.perak = 'bell'`. `FINISH.perak` = arpeggio naik empat denting (2093, 2637, 3136, 3520 Hz) selang 90 ms + getar panjang 3520 Hz 0,6 dtk saat mengerut.
- **Shader 31:** hitam oksidasi doff dengan kawat filigri perak terang timbul (`hgt`), menutup ±55–60 % luas: sulur S berulang tiap ±4 cm yang arah gulungnya selang-seling, butir granulasi di simpul. Kawat `metal` 1, `rough` 0,25; dasar `metal` 0, `rough` 0,8. `coat` hanya tipis (0,3). `cls 3` hitam beralur halus; `cls 1` perak sikat; `cls 9` perak terang. Kill: kilau putih-biru berjalan menyusuri kawat pegangan → moncong, butir berkelip.
- **Terbaca 10–60 m:** bunga putih-perak enam lobus berlubang, 18,2 % → 5,1 %. Risiko terbesar skin ini: lubang menutup di SDF pada jarak jauh dan bunga menjadi cakram; §8 cadangan.
- **Pembeda:** Pamor Keris = garis nikel beriak + toska; Marmer = urat emas; Tari Piring = cakram utuh berpita kobalt. Perak = renda berlubang, putih di atas hitam, tanpa warna.
- **Batas budaya:** bentuk filigri umum rancangan sendiri; tanpa cap perajin, tanpa nama sentra di teks toko.

### 4.4 `gun_layang` (epik) — "Naik Layangan"

- **Sel baru:** `layang` 256², `ekor` [64,256]. **Pakai ulang:** `kilau4` dan `garis` berpalet `pita`.
  - `layang`: layangan tampak depan, KEPALA DI ATAS (mode 7 membuat ujung atas memimpin). Bentuk rancangan sendiri: wajik melebar di bahu dengan **dua sirip kecil** di ujung bahu dan **ekor burung walet** (takik V) di bawah; rangka bambu silang (G, ≥ 5 px). Tiga panel warna datar: atas merah (B 0,4), tengah kuning (0,2), bawah biru (0,6); tepi putih (0,0) ≥ 6 px. A 0,2.
  - `ekor`: pita ekor, sambungan di ATAS sel; pita bergelombang lebar ≥ 14 px dengan tiga simpul pita (kupu-kupu kecil) berjarak sama; B 0,0 → 1,0 ke bawah.
- **Ekor ikut layangan tanpa preset baru:** layangan dan ekornya dipancarkan sebagai dua kartu `P.helix` (potong) dengan kecepatan, laju sudut, fase, dan `aux` yang SAMA; kartu ekor mulai tepat satu tinggi layangan di bawahnya pada sumbu yang sama. Kinematika mode 7 deterministik dari parameter itu, jadi keduanya tetap menempel (diturunkan dari rumus `shapefx.js`, belum dilihat di layar; cadangan §8).
- **Kenapa bukan `P.ribbon`:** preset itu aditif (`[1, 1, …]`), hilang di langit siang, padahal layangan justru dilihat ke arah langit.
- **Tembak:** `kilau4` `pita` 4,5 cm + 1 `layang` 5 cm melesat dari moncong (`dart`, 0,4 dtk). Otomatis: tiap tembakan ke-3. Dunia: 1 `layang` 0,2 m (`rise`, 1,4 dtk; `px10`). ADS: `kilau4` 3 cm.
- **Dampak:** `capM5` dengan `layang` berpalet `layang` (cap tiga warna bersiluet wajik bertakik) + lapis aditif `kilau4` `pita`; `full`: 2 `ekor` 0,2 m memental (`P.drop`, `px10`).
- **Isi ulang:** keluar = `ekor` 9 cm menjuntai dari magasin (`dropVm`); masuk = `garis` `pita` 10 cm ditarik kencang ke magasin (`streak`) + `layang` 4 cm muncul (`bloomC`, ≥ 24 px, 0,3 dtk); kokang = `layang` 4 cm dari lubang lontar (`flip`).
- **Cabut · periksa:** 3 `layang` 6 cm naik berurutan dari receiver (`rise`) · 3 `layang` 6 cm mengitari laras 1,5 dtk (`orbit` aditif diganti `helix` tanpa laju maju = potong) + `ekor` berombak (`wave`).
- **Kill di senjata:** 2 / 3 / 4 `layang` 6–8 cm naik dari receiver berayun (`helix`, r 2 cm) masing-masing berekor 8 cm; n ≥ 3: + 3 `kilau4` `pita`; n ≥ 5: + `layang` 13 cm di atas receiver (`hero`). ADS: 1 `layang` 4 cm ke samping moncong.
- **Finisher (2,2 dtk), `dk = max(1, d/34)`:**
  1. t 0: `cincin` `pita` di tanah.
  2. t 0,05: **layangan induk** 2,6 m × `dk` naik dari 1 m di belakang korban sampai pusatnya ±4,5 m × `dk`, berayun (`helix`, r 0,5 m × `dk`, seperempat putaran), berekor `ekor` 2,6 m × `dk` (lebar 0,65 m).
  3. t 0,2–0,6: 4 layangan 0,9 m (`px10`; pada 60 m = 1,3 m) naik mengipas ke 3–6 m, tiap satu berekor; palet sama, fase berbeda.
  4. t 1,6: semua larut dari kepala; 3 `kilau4` `pita`.
  5. n ≥ 3: 7 layangan kecil. n ≥ 5: layangan induk kedua 1,8 m × `dk` berlawanan ayun + cincin kedua.
  6. `F.lod` 2: layangan induk + ekor + cincin.
  - Kartu dunia tier 2 ≤ 28 (tiap layangan = 2 kartu).
- **Suara:** `VOICES.sendaren` = dengung busur layangan: dua gergaji 330 Hz (selisih 3 Hz) lewat bandpass 900 Hz Q 4, vibrato 6 Hz ±2 %, amplop 0,25 dtk, + sentak benang (klik 1,8 kHz 8 ms) di awal. `KFAM.sendaren = 'synth'` (R24). `FINISH.layang` = dengung naik 330 → 495 Hz selama 1,2 dtk + tiga kepak kain (noise lowpass 600 Hz, 60 ms) + sentak benang; n ≥ 5 dua dengung bertumpuk kuint.
- **Shader 32:** panel kain layangan tiga warna datar doff (merah, kuning, biru) dipisah **jahitan putih**; tekstur ripstop (kisi halus 2 mm, luruh `fwidth`); bilah bambu memanjang di punggung senjata (`cls 5`/aksen) dengan ruas tiap ±6 cm; `cls 3` lilitan benang putih-krem; `cls 1` bambu tua; `cls 9` kuning. Tanpa `coat`, tanpa emisi. Batas panel miring terhadap laras (bukan pita melintang lurus) supaya tidak terbaca Merah Putih atau bendera. Kill: gelombang kibar (naungan bergerak) menyapu pegangan → moncong, jahitan berkilat `pita`.
- **Terbaca 10–60 m:** wajik tiga warna primer naik di langit dengan ekor, 16,9 % → 5,0 %. Satu-satunya finisher yang bergerak ke atas lebih dari 4 m; periksa bahwa pada 5 m ia tidak keluar layar sebelum t 0,8.
- **Pembeda:** Ondel = merah berbunga + pita; Holo = pelangi berkilau; Cendrawasih = burung organik. Layang = blok warna datar geometris.
- **Batas budaya/orisinalitas:** bentuk layangan rancangan sendiri; bukan layangan hias daerah bernama, tanpa wajah/tokoh/tulisan, tanpa susunan warna bendera mana pun.

### 4.5 `gun_rempah` (langka, lite v2)

- **Sel `lawang`** [128,128]: bunga lawang tampak atas, delapan kelopak **perahu** gemuk (bukan sinar lancip `bintang8`), tiap kelopak terbelah celah dengan satu biji bulat (B 0,2, mengilap); dua kelopak sengaja lebih pendek (tidak simetris sempurna). B kelopak 0,6–0,8 (pala/fuli), tepi 1,0. A 0,35 di biji.
- **Dampak (lite v2):** `capM5` dengan `lawang` + palet `rempah`; `full`: 2 `lawang` kecil memental (`P.flip`, `px10`).
- **Shader 33:** karung goni (anyaman kasar 2 mm, luruh `fwidth`) cokelat-kunyit dengan **jaring fuli merah** (urat bercabang tebal-tipis, satu `sfFbm`) menutup ±30 % badan; stensil = tiga garis miring polos (tanpa huruf, tanpa angka). `cls 3` cokelat pala halus berurat; `cls 1` kuningan kusam; `cls 9` kuningan. Doff, tanpa emisi.
- **Pembeda:** Rotan = anyaman madu rapi; Phinisi = papan; Kawung = batik krem-sogan.
- **Suara, "Lihat efek":** tidak ada.

## 5. Langkah eksekusi

| # | Langkah | Berkas | Commit (usulan) | Lulus bila |
|---|---|---|---|---|
| 0a | Periksa §2 butir 1–5; putuskan basis | — | — | Basis tertulis di `dasar.txt` (hash commit, ada/tidaknya perbaikan irisan, nilai `buildSome`) |
| 0b | Ukur dasar (§6.2) | `.wt/_shots/<tgl>/skinv2-m5/` | — | Byte 6 berkas cocok §3.0 (bila basis `d58849e`); 59 `rects` cocok §3.0; hash halaman 1 `94888c21`, halaman 2 `aeb1993a` (bila basis tanpa perubahan penggambar); `cdp logs` kosong |
| 0c | Perbarui alat: `SKINS_ALL` dan `ORDER` (+5 id), hitungan `px < 10` di `probe@D`, potongan dampak Penuh/Mati, mode `ronda`/`gardu` di `skin4-mode.mjs`, lint palet §1.4 | `.wt/_tools/skin4-*` | — | Alat lama tetap jalan terhadap main: lint tetap 10 pelanggaran warisan |
| 1 | Pembantu bersama: `px10`, `capM5`, `LITE.v` + cabang v2 di `THEMES.dampak`, baris `setThemes()` | `fxlib.js` | "Skin v2 M5-1: px10, dampak dua lapis, dampak lite v2 (belum dipakai)" | Filmstrip pembanding lobi (Merak, Terumbu, Phinisi) ≤ 0,5 % piksel beda > 8/255; dampak Komodo dan Rotan identik dengan dasar (`skin4-diff.py`, `wall@15`); JS ≤ +3 KB |
| 2 | Sasirangan (§4.1) | `fxshapes.js`, `fxlib.js:37`, `skinfx.js`, `skins.js` | "Skin v2 M5-2: gun_sasirangan (langka, lite v2, SF_GUN 36)" | Kriteria dampak §1.3; `emitted` naik hanya saat dampak; sel terbaca di 64 px; tanpa tombol "Lihat efek"; 0 peringatan atlas |
| 3 | Jepara (§4.2) | 5 berkas | "Skin v2 M5-3: gun_jepara (epik, SF_GUN 30)" | Kriteria bersama + lubang pintu tembus pada 30 m + panel ↔ Phinisi/Garuda: terbaca kayu |
| 4 | **Gerbang Steven**: lembar §7 untuk Sasirangan + Jepara + atlas halaman 2 | `.wt/_shots` | — | Steven menjawab; eksekutor BERHENTI di sini |
| 5 | Perak (§4.3) | 5 berkas | "Skin v2 M5-4: gun_perak (epik, SF_GUN 31)" | Kriteria bersama + lubang lobus masih terlihat pada 30 m (≥ 4 dari 6 lubang tembus di potret) |
| 6 | Layang (§4.4) | 5 berkas | "Skin v2 M5-5: gun_layang (epik, SF_GUN 32)" | Kriteria bersama + celah layangan–ekor ≤ 4 % tinggi layangan di semua frame filmstrip + siluet utuh di langit siang |
| 7 | Rempah (§4.5) | 4 berkas | "Skin v2 M5-6: gun_rempah (langka, lite v2, SF_GUN 33)" | Seperti langkah 2; panel pembanding `lawang` ↔ `bintang8` pada 64 px terbedakan |
| 8 | Bundel (§5.1) | `skins.js` | "Skin v2 M5-7: tiga bundel terdaftar" | `bundles().length` tetap 9; `bundleOf('gun_jepara') === null` |
| 9 | Lint + ukur akhir + regresi (§6.3) + lembar tinjauan + laporan (templat §11) | `.wt/` | — | Kriteria bersama; `penilaian.txt` terisi; salin lembar ke `.wt/_shots/` (jangan tinggal di scratch) |

Tiap commit berdiri sendiri (asap 0 galat) supaya integrator bisa berhenti di commit mana pun.

### 5.1 Bundel (langkah 8)

Tambah di akhir `BUNDLES`, semua `kostum: true` (terdaftar, belum tampil sampai kostumnya ada):
- `set_jepara` "Set Ukir Jepara": `gun_jepara` + `char_gebyok`;
- `set_perak` "Set Perak": `gun_perak` + `char_perak`;
- `set_layang` "Set Layangan": `gun_layang` + `char_layang`.

Rempah dan Sasirangan tanpa bundel: `lobby.js:451` menampilkan bonus finisher juga untuk bundel ber-skin lite (kekurangan `set_komodo`), dan M5 tidak menambah kasus itu. `char_saudagar` (R24) tetap di antrean Kostum tanpa bundel.

**Kriteria bersama (langkah 2–9):**
- **Atlas:** 0 peringatan; halaman 2 terpakai 81,25 % setelah langkah 7; `rects` M4 dan halaman 1 identik dengan dasar; hash halaman 1 tetap; sel terbaca di 256 px dan 64 px; siluet kartu terbesar ≥ 85 % tinggi sel.
- **Waktu atlas:** bangun utuh tiap sel M5 ≤ 7 ms; langkah gambar ≤ 4 ms (bila perbaikan irisan ada); p95 irisan lobi tidak lebih buruk dari dasar + 1 ms; jumlah frame sampai `atlas.ready` ≤ dasar × 1,25; `need()` tema M5 ≤ `need()` Api Biru di sesi yang sama.
- **Keterbacaan:** §1.1 (0 kartu < 10 px), §1.2 (≥ 4,5 % pada 10/30/60 m), §1.3 (dampak), zona bidik bersih saat ADS.
- **Biaya (tandai "kasar" bila mesin dipakai):** Penuh vs Mati saat menembak ≤ +0,15 ms/frame per tema; puncak finisher tier 2 dari 5 m ≤ nilai Api Biru di sesi yang sama + 0,1 ms; `stats().peak` ≤ 96 VM / ≤ 384 dunia; finisher tier 2 ≤ 36 kartu dunia; kill di senjata ≤ 24 kartu VM.
- **Program shader:** `shapefx` tidak bertambah; kenaikan per skin M5 saat dipasang dan saat pemanasan lobi ≤ kenaikan Maung (epik) dan Komodo (langka) di dasar.
- **Ukuran:** tidak ada berkas baru di `web/`; 6 berkas JS ≤ +70 KB mentah dan ≤ +21 KB gzip total; laporkan per berkas.
- **Asap 0 galat:** toko (buka 5 skin, "Lihat efek" 3 tema dengan KLIK tombol sungguhan, tab Bundel); orang pertama (30 peluru, isi ulang, cabut, periksa, kill 1/3/5); `KeyV`; bot 500 tembakan + 20 kill dengan `emitted` tetap; **grafis Hemat; efek Mati** (keduanya belum diuji di M4); satu tema lama (Merak) dan satu tema M4 (Phinisi).
- **Suara:** uji 13 luring untuk `pahat`, `perak`, `sendaren` terhadap ke-19 `VOICES` lain dan satu sama lain; hitung panggilan `skinCue`/`finisher`.
- **Lint data:** 10 pelanggaran warisan, M5 menambah 0; butir baru: `GUN_FX` sesuai pesanan R25 untuk 5 id, palet §1.4, tiap `cells` tema ada di atlas.

## 6. Cara uji headless

### 6.1 Alat yang ADA di `.wt/_tools` (saya baca kepalanya, tidak saya jalankan)

| Alat | Guna di M5 |
|---|---|
| `skin4-serve.mjs` | server statis uji: `/` = worktree, `/b/` = salinan main pembanding, menyuntik `window.__T` |
| `skin4-lib.mjs` | buka Chrome uji, `localStorage`, waktu virtual 60 Hz; `SKINS_ALL`, `prof()` (perlu +5 id) |
| `skin4-ukur.mjs` | bagian `atlas` (rects, hash dua muat, waktu `need`/bangun, gl), `lobi` (frame sampai `atlas.ready`, p95, program), `laga:<skin>` |
| `skin4-atlas.mjs` + `skin4-atlas.py` | keluarkan halaman 2 mentah + palet → lembar `atlas-hal2.jpg` per kanal dan berwarna per palet, 256 px dan 64 px |
| `skin4-iso.mjs` | render terisolasi tiap sel → hash FNV + PNG; pembanding halaman 1 dan sel M4 sebelum/sesudah |
| `skin4-film.mjs` | filmstrip lobi: `fx:<fire|reload|kill|finisher>` (klik tombol "Lihat efek"), `dm:<equip|inspect|…>`, `shot:` |
| `skin4-fp.mjs` | pertandingan: `idle`, `equip`, `fire`, `ads`, `reload`, `inspect`, `killN@D`, `fin@D`, `night`, `tpp`, `tfire`, `wall@D`, `floor@D`, `sky`, `ground`, `bots`, `probe@D` |
| `skin4-perf.mjs` | Penuh vs Mati + puncak finisher (waktu nyata, kasar) |
| `skin4-suara.mjs` | uji 13 luring (`OfflineAudioContext`) |
| `skin4-lint.mjs` | lint data; `ORDER` perlu +5 id |
| `skin4-mode.mjs` | asap mode lewat `T.ctx.setMode(m)`: sekarang `br,dm,tim` |
| `skin4-diff.py`, `skin4-gerbang.py` | beda piksel dua folder; susun lembar gerbang |
| `atlas-ukur.mjs`, `atlas-lobi.mjs`, `atlas-serve.mjs` | milik alur irisan: waktu per sel, per fase, irisan tiruan dan lobi nyata |
| `mode-ronda-run.mjs`, `mode-gardu-run.mjs` | penjalan skenario Ronda/Gardu (profil di dalamnya tidak memasang skin; lihat §6.3) |

Tidak ada di `.wt/_tools`: `fxprobe.js`, `gerbang.sh`, `lint_skin.js` (nama dari R25/R30; fungsinya sudah digantikan alat `skin4-*` di atas).

### 6.2 Ukur dasar (langkah 0b), simpan ke `dasar.txt` + JSON

1. Byte dan gzip 6 berkas; bandingkan §3.0.
2. `skin4-ukur.mjs … atlas`: 59 `rects`, hash dua muat, waktu bangun per sel, `need()` Kayon, Api Biru, Tari Piring.
3. `skin4-ukur.mjs … lobi`: frame sampai `atlas.ready`, p95 irisan, program setelah pemanasan, kenaikan per skin.
4. `skin4-ukur.mjs … laga:gun_maung,laga:gun_komodo,laga:gun_ijen`.
5. `skin4-perf.mjs` untuk `gun_ijen` (3 putaran × 240 frame) = pembanding biaya epik.
6. `skin4-film.mjs` filmstrip pembanding: Merak, Terumbu, Phinisi (Tembak, Kill).
7. `skin4-fp.mjs` `wall@3`, `wall@15`, `wall@45` untuk `gun_ijen`, `gun_komodo`, `gun_rotan` (Penuh dan Mati) = pembanding dampak.
8. `skin4-lint.mjs`: harus 10 pelanggaran warisan.

### 6.3 Regresi wajib (langkah 9)

- **Halaman 1:** `rects` identik; hash `tex` sama dengan dasar; `skin4-iso.mjs hal1` hash sama.
- **Sel M4:** `skin4-iso.mjs` untuk 9 sel M4: hash sama.
- **Skin M4:** filmstrip Phinisi (Tembak, Kill, Finisher) ≤ 0,5 % piksel beda > 8/255; `wall@15` Api Biru dan Rotan identik (M5 tidak mengubah `px6`, `ikOf`, atau `THEMES.dampak` tanpa `v`).
- **Mode termuat dengan skin M5 terpasang, 0 pesan konsol dari game:** `skin4-mode.mjs … gun_jepara br,dm,tim` lalu tambah `ronda,gardu` (ID mode untuk `setMode` belum saya periksa; eksekutor membaca `modes/ronda.js`, `modes/gardu.js`). Bila `setMode` tidak cukup untuk dua mode itu: jalankan `mode-ronda-run.mjs` dan `mode-gardu-run.mjs` dengan `royale.profile.v1` ditambah `equipped.weapon` (ubah salinan alat, bukan kode game).
- **Laga BR penuh** sekali dengan `gun_layang` (finisher tertinggi) lewat alat laga yang dipakai integrator §59 (`laga_penuh.mjs`): 0 pesan.

Batas headless yang diketahui: kueri waktu GPU tidak andal di ANGLE Metal; suara dibisukan; ms hanya selisih kasar; warna di lembar bukan warna layar ponsel.

## 7. Gerbang visual

Folder `.wt/_shots/<tgl>/skinv2-m5/`. Eksekutor menulis `penilaian.txt` lebih dulu: lulus / ragu / gagal per panel, apa adanya.

**Gerbang langkah 4 (untuk Steven):**
- `atlas-hal2.jpg`: seluruh halaman 2 per kanal + berwarna per palet; 9 sel M5 pada 256 px dan 64 px; petak sisa ditandai.
- `gerbang-jepara.jpg`, panel R25:
  - (a) etalase 4 sudut;
  - (b) orang pertama: diam, tembak pinggul, tembak ADS, isi ulang keluar/masuk/kokang, cabut, periksa;
  - (c) kill di senjata n = 1/3/5, 4 frame tiap n;
  - (d) finisher 8 frame dari 5 m, lalu frame puncak dari **10, 30, 60 m**, siang dan `night`;
  - (e) orang ketiga dari belakang: tembak + finisher;
  - (f) dampak pada dinding 3, 15, 45 m, terang dan gelap, bersebelahan dengan Api Biru pada jarak sama;
  - (g) senjata di tangan karakter lobi.
- `gerbang-sasirangan.jpg`: (a), (b) diam, (f), (g); (f) bersebelahan dengan Rotan (lite lama).
- Panel pembanding ukuran sama: Jepara ↔ Phinisi, Kayon, Emas Garuda; Sasirangan ↔ Senja, Lurik.
- Satu baris angka di bawah tiap lembar: % tinggi layar 10/30/60 m, px cap dampak 15/45/60 m, jumlah kartu < 10 px.

**Lembar tinjauan langkah 9:** `tinjau-perak.jpg`, `tinjau-layang.jpg` (panel a–g), `tinjau-rempah.jpg` (a, b diam, f, g). Pembanding: Perak ↔ Pamor Keris, Marmer, Tari Piring; Layang ↔ Ondel, Holo, Cendrawasih; Rempah ↔ Rotan, Ondel (`lawang` ↔ `bintang8`).

## 8. Keputusan untuk Steven (bawaan dipakai bila tidak dijawab)

| # | Pertanyaan | Bawaan |
|---|---|---|
| 1 | Rempah langka (lite) dan bukan epik seperti R24? Alternatif: epik dengan sel `cengkeh` + `pala` di petak [1664, 128, 128, 384], +±16 KB JS, +1 suara, +1 bundel `char_saudagar` | Langka |
| 2 | Berhenti untuk gerbang setelah Sasirangan + Jepara, atau kerjakan kelimanya lalu satu gerbang? (M4 digabung tanpa gerbang; kelima skinnya punya kekurangan) | Berhenti setelah Jepara |
| 3 | Semua sel M5 ≤ 256² (tanpa sel pahlawan besar)? Alternatif: `gebyok` [256,512] lebih tajam dari dekat, hanya bila perbaikan irisan sudah di main | ≤ 256² |
| 4 | Dampak dua lapis ±18 px untuk skin M5 saja (lite lewat `v: 2`)? | M5 saja |
| 5 | Sesudah M5: terapkan `px10` + dampak dua lapis ke empat tema M4 dan `v: 2` ke sembilan skin lite lama (alur "penyetelan M4" terpisah)? | Ya, alur terpisah setelah gerbang M5 |
| 6 | Finisher Jepara = gerbang gebyok (bukan lima kelopak ukir mekar R24, yang berbentuk kipas) | Gerbang |
| 7 | Batas budaya: ukiran, filigri, layangan, zigzag celup semua bentuk rancangan sendiri; tanpa tokoh, tulisan, nama sentra, atau susunan warna bendera | Setuju |
| 8 | Batas JS M5 +70 KB mentah / +21 KB gzip | Ya |
| 9 | `SF_GUN` 22–37 habis setelah M5. Skin berikutnya mulai 38? | Ya, 38 ke atas |

## 9. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Perbaikan irisan digabung saat M5 berjalan dan mengubah `createFxAtlas()` | M5 tidak menyentuh fungsi itu; rebase hanya menyentuh akhir `CELLS2`/`PALETTES`/`DRAW`. Ulangi langkah 0b |
| Perbaikan irisan batal; p95 irisan tetap gagal | M5 tidak memperburuk puncak (sel ≤ 256²); laporkan apa adanya. Bila jumlah irisan jadi masalah: sel M5 hanya lewat `need()` (keputusan alur irisan, bukan M5) |
| `renda` terbaca cakram polos dari ≥ 30 m | Besarkan lubang lobus (sampai 40 % luas); cadangan kedua: `renda` digambar 5 lobus terpisah lebih dalam; terakhir: tambah `filigri` 1,8 m × `dk` tegak di kiri-kanan sebagai siluet |
| Ekor lepas dari layangan (asumsi mode 7) | Panggang ekor pendek ke dalam sel `layang` (layangan mengisi 60 % atas sel), sel `ekor` hanya untuk isi ulang/pentalan |
| Layangan induk keluar layar dari 5 m | Turunkan puncak ke 3,5 m × `dk` atau perlambat naik; ukur di panel (d) |
| Gebyok cokelat tenggelam di tanah/tembok cokelat | Naikkan B tepi luar ke 0,1 (pucat) selebar 6 px; tambah emisi 0,35 di mahkota |
| Jati terbaca tembaga lagi | §1.5; cadangan: turunkan saturasi 10 poin dan naikkan `rough` ke 0,7 |
| Cap dampak 2,2 m pada 60 m terasa terlalu besar bagi pemain | Turunkan plafon ke 1,6 m (12,5 px pada 60 m); keputusan Steven di gerbang |
| Dampak dua lapis menaikkan puncak kartu dunia saat SMG | Ukur `stats().peak`; cadangan: lapis aditif hanya tiap dampak ke-2 |
| `lawang` mirip `bintang8` pada 16 px | Panel pembanding; bila mirip, ganti ke `cengkeh` (paku berkepala empat) di sel yang sama |
| `sendaren` gagal uji 13 terhadap `pulse`/`glitch`; `perak` terhadap `piring`/`crystal`/`chime`; `pahat` terhadap `wayang`/`angklung` | Geser nada dasar ≥ 8 % atau ubah amplop (jumlah pukulan); commit susulan |
| JS melewati +70 KB | Satukan pola `cue`/`inspect`; Rempah tetap lite |
| Bentrok `skins.js`/`audio.js` dengan alur Kostum, Ronda M2, banjir | Hanya menambah entri di akhir tabel; sebut di laporan |
| Angka ms tidak sah (beberapa eksekutor sejajar) | Tandai "kasar"; 3 putaran; bandingkan terhadap Api Biru di sesi yang sama, bukan terhadap angka dokumen |
| Jatah pemakaian habis | Urutan Sasirangan → Jepara → gerbang; tiap commit utuh; Rempah (langkah 7) boleh ditunda |

## 10. Yang BELUM saya verifikasi

- Tidak ada yang dijalankan di peramban. Tata letak, luas, byte, dan tinggi layar dihitung di node/aritmetika; isi piksel, waktu bangun, ms/frame, dan jumlah program tidak saya ukur.
- Angka waktu per sel dan p95 irisan di §2 berasal dari berkas JSON scratch alur `atlas-iris` yang masih berjalan (bukan laporan); saya tidak tahu kondisi ukurnya dan angkanya bisa berubah. Isi perubahan worktree itu saya baca dari `git diff`, belum di-commit.
- "±0,085 ms/kpx" dan "+28 ms bangun lobi" diturunkan dari angka sementara itu. Waktu LANGKAH GAMBAR sel M5 (lantai irisan) tidak diketahui sampai penggambarnya ditulis.
- Rumus tinggi layar memakai `uH` = 720 dan FOV 75°; nilai `uH` dan FOV nyata saat bertanding tidak saya periksa di `main.js` (R30 memakai angka yang sama). `grow` selama fase mekar membuat kartu sementara lebih kecil dari hitungan.
- `keep` 0,012 untuk `px6` dihitung dari rumus shader; saya tidak melihat potret yang membuktikan kartu itu hilang. HANDOFF hanya mencatat "dibatasi minimum `jarak/75`".
- Penyebab "dampak samar" (kecil ±11 px + aditif) adalah kesimpulan dari kode, belum dibuktikan dengan potret; mungkin ada faktor lain (umur pendek, `gain`, tonemapping).
- Ekor mengikuti layangan pada `P.helix` dengan parameter sama: diturunkan dari uraian mode 7, bagian shader mode 7 tidak saya baca baris demi baris.
- Perilaku `P.grow`, `P.hero`, `P.wave`, `gunOrbit`, `gunShed`, `spray`, `stamp`, `wpop` saya ambil dari pemakaian di tema M4; tanda tangan lengkapnya tidak saya periksa satu per satu. Resep di §4 adalah sasaran tampilan, bukan kode teruji.
- Cabang GLSL (§4): sasaran tampilan; anggaran `sfFbm`/`sfScale4` per cabang dan nama keluaran (`metal`, `rough`, `hgt`, `coat`) hanya saya cocokkan dengan kepala `sfGun()`.
- Nilai `emblem` baru: di `web/game/*.js` hanya muncul di `skins.js`; folder lain (`web/map/`, HTML, CSS) tidak saya grep.
- ID mode untuk `ctx.setMode` Ronda/Gardu dan apakah `skin4-mode.mjs` bisa memuatnya: tidak saya periksa.
- Port 8871/9371/9471 belum diperiksa kosong. Alat `skin4-*`, `atlas-*`, `mode-*-run` hanya saya baca kepalanya.
- Suara: resep garis besar; belum dirender, belum lewat uji 13, belum didengar.
- Perkiraan JS +59 KB dan gzip +17 KB adalah taksiran dari M4.
- Kostum pasangan (`char_gebyok`, `char_perak`, `char_layang`) hanya saya lihat di R24; keadaannya di alur Kostum tidak saya periksa.
- Kontras palet terhadap latar game (langit, aspal, tembok) dan keterbacaan bagi buta warna tidak dinilai.

## 11. Templat paragraf HANDOFF (diisi integrator)

> ## NN. Skin v2 M5 — Ukir Jepara, Perak Filigri, Layang-layang, Jalur Rempah, Sasirangan (tgl) — STATUS, `?v=…`
> - **Basis**: main `…`; perbaikan irisan atlas ada/tidak (`…`); `buildSome(…)`.
> - **Atlas**: 9 sel baru di halaman 2 x 1024–1792 (`gebyok`, `renda`, `layang`, `ukir`, `filigri`, `ekor`, `serutan`, `lawang`, `celup`), semua ≤ 256²; halaman 2 terpakai … % (hitungan 81,25 %), sisa … px (hitungan 196.608) dalam petak [1792,0,256,512], [1664,128,128,384], [1600,0,64,256]; halaman 1 dan sel M4 tidak berubah (hash …).
> - **Skin baru**: `gun_jepara` (epik, 30), `gun_perak` (epik, 31), `gun_layang` (epik, 32), `gun_rempah` (langka, lite v2, 33), `gun_sasirangan` (langka, lite v2, 36). Commit: …. `SF_GUN` 22–37 habis.
> - **Palet**: `jepara`, `lilin`, `perak`, `kilap`, `layang`, `pita`, `rempah`, `sasirangan` (43 palet, … B); palet pinjaman: ….
> - **Aturan baru**: `px10` (minimum `jarak/46`), dampak dua lapis `capM5` (±… px sampai 60 m), `dk = d/(13·t)`, dampak lite `v: 2`. Tema M4 dan lite lama tidak diubah / diubah di ….
> - **Suara**: `pahat` (`wood`), `perak` (`bell`), `sendaren` (`synth`); uji 13 ….
> - **Bundel**: 3 baris terdaftar (`set_jepara`, `set_perak`, `set_layang`); tampil sekarang: ….
> - **Keterbacaan**: kartu terbesar … / … / … % pada 10/30/60 m per tema; cap dampak … px pada 15/45/60 m; kartu < 10 px: ….
> - **Biaya**: Penuh vs Mati … ms; puncak finisher … ms (Api Biru … ms di sesi sama); puncak … VM / … dunia; program … vs …; bangun sel M5 … ms, langkah gambar terbesar … ms; p95 irisan lobi … ms (dasar …); JS +… KB (gzip +… KB; batas 70 / 21).
> - **Diuji** / **Belum diuji**: … (sebut Hemat, efek Mati, klik "Lihat efek", Ronda, Gardu, GPU nyata, ponsel, suara didengar).
> - **Gerbang**: `.wt/_shots/<tgl>/skinv2-m5/` → keputusan Steven: ….
> - **Menyimpang dari rancangan** / **Kekurangan**: ….
> - **Antrean ke Kostum**: `char_gebyok`, `char_perak`, `char_layang` (+ `char_saudagar` tanpa bundel).
> - **Berikutnya**: penyetelan M4 dengan aturan M5 (keputusan 5); sisa halaman 2 18,75 %.

### Berkas penting

- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/fxshapes.js` (`CELLS2`, `PALETTES`, `DRAW`, `createFxAtlas`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/fxlib.js` (`make()` larik `pal`, `ikOf`, `px6`, `THEMES`, `THEMES.dampak`, `setThemes`, `api.impact`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/shapefx.js` (`PRESETS`, `keep` di VS; tidak diubah)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/skinfx.js` (`GUN_FX`, cabang `SF_GUN`, blok animasi kill)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/skins.js` (`GUN_SKINS`, `BUNDLES`, `PRICE`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/audio.js` (`VOICES`, `FINISH`, `KFAM`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/.wt/_tools/` (`skin4-*`, `atlas-*`, `mode-ronda-run.mjs`, `mode-gardu-run.mjs`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/.wt/atlas-iris/` (alur irisan, belum di-commit)
- Rujukan: `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/docs/rancangan/2026-11-30/skinv2-m4.md`, `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/docs/rancangan/2026-11-24/skinv2.md` (§4.2), `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/HANDOFF.md` (§52, §59)
