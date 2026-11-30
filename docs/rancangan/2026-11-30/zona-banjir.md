# Zona banjir + Alam Sutera live — rancangan (30 Nov 2026)

Permintaan Steven (27 Nov, HANDOFF §53): "zona banjir + Alam Sutera live" — air naik dari kanal sehingga tanah rendah tenggelam
lebih dulu; hujan BMKG mempercepat banjir; keluhan terbuka menjadi kejadian di peta.

Dasar: main `a5ce669` di `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE`. Semua nomor baris merujuk commit itu.
Sesi rancang baca-saja: tidak ada yang dibangun, dijalankan di peramban, atau dilihat di game. Tidak ada query DB dan tidak ada
panggilan ke layanan luar. Yang diukur hanya analisis node atas `web/data/*.json` (ditandai "diukur"); **semua angka lain adalah
perkiraan**.

Aturan tetap (HANDOFF §11, §35.4, CLAUDE.md global): tanpa flag/env khusus tes di kode; DB tidak pernah disentuh eksekutor (SQL hanya
berkas untuk Steven; SP baru = versi baru); tidak commit ke main, tidak push; `royale.html`/`?v=` dan `HANDOFF.md` tidak disentuh
eksekutor; desain orisinal; battle royale (BR) tidak boleh regresi; game harus jalan penuh dengan `DB_HOST=` kosong.

---

## 0. Keputusan untuk Steven (semua punya bawaan; tidak ada yang memblokir langkah pertama P1/Q1)

| # | Pertanyaan | BAWAAN bila tidak dijawab | Alternatif |
|---|---|---|---|
| 1 | Banjir menggantikan zona lingkaran? | **Pelengkap.** Lingkaran + dinding ungu tetap; banjir = tekanan kedua yang membentuk rute dan memilih tanah tinggi. Lingkaran berikut dipilih di tanah yang masih kering | Pengganti (area aman = daratan kering, tanpa lingkaran): pekerjaan terpisah, lihat §2.1 |
| 2 | Kapan banjir aktif | Setelan lobi **"Cuaca laga"**, bawaan **Cerah** = BR persis seperti sekarang. Pilihan lain: Ikut Alam Sutera (live) · Gerimis · Hujan · Badai. Disimpan di `localStorage royale.cuaca` | Bawaan "Ikut Alam Sutera" (BR berubah sendiri saat BMKG bilang hujan) |
| 3 | Sumber ketinggian tanah | **Peil sintetis** dari jarak ke air (peta ini datar, tidak ada data elevasi, §1). Dibake ke `web/data/alsut-peil.json` | DEM nyata (DEMNAS/Copernicus) dibake Steven ke format yang sama; kode tidak berubah |
| 4 | Banjir melukai? | **Tidak langsung.** Banjir memperlambat, memaksa berenang (senjata tersimpan), mematikan mesin kendaraan, menenggelamkan loot. Luka hanya dari kehabisan napas dan dari tumbang di air ≥ 0,6 m | Arus melukai di air dalam di luar lingkaran |
| 5 | Keluhan nyata boleh muncul di game? | **Ya, disamarkan**: hanya kategori (8 jenis), posisi dibulatkan ±55 m lalu digeser ke jalan terdekat, umur dalam 4 kelompok. Tanpa teks, nomor tiket, unit, nama, foto | (a) hanya jumlah per kategori, lokasi acak; (b) hanya kejadian fiktif dari berkas cadangan |
| 6 | Keluhan baru yang masuk saat laga berjalan | Muncul sebagai kejadian baru, maks. 3 per laga, peti kecil | Hanya penanda, tanpa peti (menutup celah "buat keluhan demi loot") |
| 7 | BFF boleh memanggil BMKG? | **Mati sampai Steven mengisi `BMKG_ADM4`** di `.env`. Tanpa itu game memakai cuaca cadangan dan menyebutnya "cadangan" | Diisi: BFF mengambil prakiraan tiap 10 menit, HUD/lobi menulis "Sumber: BMKG" |
| 8 | Tampilan langit saat hujan | Mendung murah: eksposur turun, kabut lebih dekat, garis hujan, suara hujan | Langit HDR mendung sendiri = pekerjaan terpisah |
| 9 | Nama | Cuaca laga · Posko Tanggap · Peti Tanggap · Titik Luapan | bebas, satu tabel di `flood.js`/`events.js` |
| 10 | Urutan terhadap alur mode baru (§54) | Alur Q (BFF) dan langkah P1 **sekarang, sejajar** dengan `mode-dm`; P2–P7 **setelah "gabung mode-dm"** | P2–P7 langsung, dengan konflik gabung di `main.js`, `bots.js`, `player.js` |

---

## 1. Temuan yang menentukan arsitektur

**Peta datar; tidak ada data elevasi di mana pun (diukur).**
- `web/data/alsut-map.json`: kunci `meta, boundary, clusters, buildings{r,h,k,f,l,c,n}, roads, waterways, water, green, trees, pois, walls`.
  `h` = tinggi gedung, bukan tanah. `tools/build_map.py` tidak membaca `ele`/DEM (37: hanya lebar saluran per jenis).
  `data/build/*.raw.json` sama. HANDOFF §13.3 menyebut DEMNAS hanya sebagai rencana.
- Tanah game = bidang y = 0 (`world.js` 626–646), jalan dan lapisan lain = overlay datar tanpa tulis kedalaman (`world.js` 599).
  Danau = lubang di tanah + dasar buatan dari jarak ke tepi (`water.js` 16–18, `world.js` 646–648, 820–905).
- Air di dalam kawasan (diukur): 3 poligon — danau selatan 6,95 ha (x −208…9, y −1678…−807), danau barat laut 4,82 ha
  (x −1033…−329, y 1609…1966), kolam 0,25 ha (x 174…225, y 1634…1778) — dan **satu** kanal, 741 m × 4 m, di timur laut
  (x 908…1224, y 1172…1618). Di luar kawasan (`alsut-context.json`): sungai besar lebar 22 m sepanjang 6 km di barat, 20 poligon air.
- Jarak tiap sel kawasan ke air terdekat (dalam + luar; diukur, kisi 32 m, 725,7 ha): p10 92 m · p25 212 m · p50 402 m · p75 639 m ·
  p90 886 m · maks 1.242 m. Jadi "jarak ke air" memberi gradasi yang cukup untuk dijadikan ketinggian sintetis.

**Sistem air yang ada mengandaikan permukaan di y ≈ 0,08 dan dasar di bawah nol.**
- `player.js` 21: `SWIM_Y = -1.3, WADE_D = 1.2, WATER_S = 0.08`. Blok air 964–991: `wdep = col.waterDepth()`; ≥ 1,2 m = berenang
  (senjata disimpan 971), < 1,2 m = mengarungi (laju × 0,6, baris 1003; kaki di `-wd2`, baris 1023–1025); napas 974–977;
  kamera 847–848; loot mati saat berenang 1064.
- `main.js`: bawah air = `camera.position.y < 0.06 && col.waterAt()` (977–990); peluru di air memakai 0,07 (251–253);
  tumbang tidak berlaku saat berenang (323).
- `vehicles.js` 40: `FLOOD_D = { bike: 0.5, car: 0.85, bus: 1.2 }`; 817: `wd = onRoad ? 0 : col.waterDepth()`; 820–823 mesin mati
  setelah 0,7 dtk; 826 laju turun dengan kedalaman. `main.js` 163 sudah punya pesan `onFlood`.
- `collide.js` 942–949: `waterDepth`/`waterAt` hanya mengenal poligon air statis (`G.b === -1`, 461, 540–555).
- **Bot tidak pernah berenang**: air = padat bagi pejalan (`collide.js` 26–27, `swim` hanya untuk pemain). `bots.js` hanya membaca
  `o.swim` milik sasaran (416, 483, 963, 1892). Rig sudah punya pose renang (`rig.js` 470–472).

**Zona.**
- `zone.js` 132 baris, satu objek: `PHASES` 14–23, `pickInside` 48–54 (titik pertama yang `inArea`), `reset` 71–83 (lingkaran pertama
  dipilih saat muat), `update` 86–127, `outside` 128. Pemakai: `main.js` 146, 735–738, 913–922, 961, 970; `bots.js` 731, 791–800,
  869–872, 1143, 1242–1245, 1532–1533, 1563–1582, 1939, 2000–2001; `hud.js` 602–609.
- Lama laga (diukur, 1.500 rangkaian tiruan logika `zone.js`): fase 0 selesai median ±520 dtk, fase 1 ±770, fase 2 ±925, fase 3 ±1.040,
  akhir ±1.270 dtk.
- Mode baru (rancangan `mode-baru.md` §13): arena = `zone` dibekukan `mode 'final'`, tidak memanggil `zone.update`. `zone.js` tidak
  disentuh alur mode.

**Peta kecil dan HUD bisa diperluas tanpa mengubah berkasnya.**
- `mapview.js` 5–64: `makeMapImage` mengembalikan `{ cv, s, bb, px, py }`; peta kecil (150) dan peta besar (285) menggambar `img.cv`
  tiap bingkai, lalu `circles`, `pins`, `marks`. Menggambar ulang `mapImg.cv` = lapisan banjir tanpa menyentuh `mapview.js`.
- `hud.js` 417–424: `toast`, `flash`, `message(big, small, tone)`. Panel zona 119–122.
- `loot.js` 281: `loot.crate(x, y, contents, z)` sudah ada (peti jarahan) → Peti Tanggap tanpa sistem baru.

**BFF dan data live.**
- `bff/cmd/server/main.go` 127–130: hanya `/api/health`, `/api/complaints`, `/api/stream`, lalu berkas statis. **Tidak ada proksi
  cuaca/BMKG** (grep `bmkg|weather|cuaca|hujan` di `bff/`, `tools/sinkron/`, `sql/`: nihil). `DB_HOST` kosong → `repo == nil`,
  `configured: false` (116–118; `hub.go` 36–39).
- **Game tidak pernah memanggil `/api/*`** (grep `web/game`, `web/royale.html`: nihil). Hanya peta digital twin (`alsut3d.js` 696).
- `repo.go` 19–56: `Item` membawa `Summary` (potongan 200 huruf deskripsi keluhan, teks bebas), `RespondNote`, `WONote`, `Unit`
  (kode unit rumah), `No`, ID. Itu pantas untuk peta operasional, **tidak pantas untuk game**. Game butuh titik akhir sendiri.
- SP `usp_DT_R_ComplaintMap_List_v2` (`sql/003`) sudah memberi `ComplaintTypeName`, `Stage`, lintang/bujur, `StandardHour`,
  tanggal. **Tidak perlu SQL baru.** HANDOFF §15: 551 keluhan terbuka di dev, 419 di dalam kotak kawasan (angka 9 Nov).
- Konversi lintang/bujur → meter game: `alsut3d.js` 459, 560 (`(lng − lon0) × kx`, `(lat − lat0) × ky`, dari `D.meta`).

**Alat uji di mesin ini berbeda dari HANDOFF §35.4.** `.wt/_tools/` hanya berisi `serve.mjs` (menyuntik `window.__T`, bukan `__G`,
dengan mengganti teks `loadStep(100, 'Siap');` di `main.js` 1033), `cdp.mjs` (`open()` Chrome headless), `match.mjs` (waktu virtual:
`__manual()`, `__step(n)`), `serve2.mjs`, `view.mjs`, `tembus2.mjs`. **Tidak ada** `cdpd.mjs`, `setup.js`, `asap.sh`, `lintas.js`,
`m4b-perf.js`, `gabung.sh`. Path di HANDOFF §54.2 (`/Users/2403077/…`) juga bukan mesin ini. Rancangan ini memakai alat yang ada.

**Lain-lain.**
- Satu laga = satu muat halaman (rancangan mode §1). `startMatch` di `main.js` 785–802. Kunci `localStorage` yang sudah ada:
  `royale.diff` (176), `royale.sens`, `royale.gfx2`, `royale.profile.v1`.
- Modul baru tidak perlu masuk import map `royale.html` (13–40) untuk jalan; integrator menambah `?v=` saat mencap.
- `bff/bin/` dan `bff/.env` tidak di git (`.gitignore`). Worktree tidak punya `.env`, tetapi tetap jalankan dengan `DB_HOST=`.
- Go 1.24.2 terpasang. Rancangan BFF hanya memakai pustaka standar (tanpa dependensi baru; build luring tetap bisa).

---

## 2. Mekanik

### 2.1 Hubungan dengan zona lingkaran: pelengkap

Lingkaran tetap sumber kebenaran untuk "aman / tidak aman": dinding ungu, luka di luar zona, logika bot (±25 pemakaian `zone.*`
di `bots.js`), HUD, akhir laga. Banjir menambah lapisan kedua:

1. Muka air global `L` (meter di atas muka air normal) naik sepanjang laga. Hujan mempercepatnya.
2. Tiap titik punya **peil** `E(x, y)` (tinggi tanah semu). Kedalaman banjir `d = L − E` bila positif. Dekat kanal/danau/sungai `E`
   kecil, jadi tenggelam lebih dulu; air "merambat" keluar dari kanal.
3. Lingkaran berikut hanya diterima bila sebagian besar isinya masih kering pada muka air yang direncanakan; dan muka air **tidak
   boleh naik** melewati batas yang membuat lingkaran berikut tergenang > 30 %. Jadi pertempuran akhir selalu di darat.

Kenapa bukan pengganti: daratan kering berbentuk tak beraturan, bisa terpecah jadi pulau, dan tidak dijamin mengerucut ke satu
titik; ±25 titik logika bot perlu ditulis ulang. Bila Steven memilih pengganti, itu alur baru dengan desainer sendiri; berkas
`peil.js`, `floodsim.js`, dan `flood.js` dari rancangan ini tetap terpakai.

Banjir hanya ada bila `royale.cuaca` ≠ `cerah`. Pada `cerah` objek banjir **tidak dibuat**: tidak ada mesh, DOM, atau cabang kode
yang aktif.

### 2.2 Peil sintetis (`web/data/alsut-peil.json`, dibake `tools/build_peil.mjs`)

Kisi 16 m menutupi kotak batas kawasan (161 × 321 simpul). Rumus (purwarupa sudah dijalankan di node, 51 ms):

    dist(x, y) = jarak ke air terdekat (poligon air + saluran dengan setengah lebar ≥ 1,5 m; dari alsut-map.json DAN
                 alsut-context.json sampai 1.300 m di luar kotak batas; transformasi jarak dua lintasan, bobot 1 dan √2)
    derau      = (vnoise(x/190, y/190) × 0,65 + vnoise(x/71 + 9,3, y/71 − 4,1) × 0,35) × 2 − 1        // −1 … 1, sama gaya water.js 7–14
    E          = max(0, 5,0 × (1 − exp(−dist / 450)) + derau × 0,75 × min(1, dist / 140))               // meter

Hasil purwarupa (diukur, 28.329 sel 16 m di dalam batas): `E` p5 0,42 · p10 0,90 · p25 1,96 · p50 3,10 · p75 3,87 · p90 4,38 ·
maks 5,23 m.

| L (m) | basah > 0,15 m | ≥ 0,5 m (motor mati) | ≥ 1,2 m (berenang) |
|---|---|---|---|
| 0,6 | 5,3 % | 2,3 % | 0 % |
| 1,0 | 9,5 % | 5,7 % | 0 % |
| 1,4 | 14,4 % | 10,0 % | 3,1 % |
| 2,2 | 26,6 % | 20,8 % | 11,2 % |
| 3,0 | 43,5 % | 35,7 % | 22,3 % |
| 3,4 | 54,8 % | 44,7 % | 29,5 % |
| 4,2 | 80,3 % | 69,7 % | 47,4 % |

Format berkas: `{ v: 1, cell: 16, x0, y0, nx, ny, max, sumber: 'sintetis', peta: <meta.generated alsut-map>, q: 'u16cm', data: <base64> }`
(E dalam cm, Uint16, baris dari selatan). Perkiraan ukuran ±140 KB. DEM nyata kelak cukup mengganti berkas (`sumber: 'dem'`).
Pembaca: `web/map/peil.js` (murni, tanpa `three`): `loadPeil(json) → { cell, x0, y0, nx, ny, E: Float32Array, at(x, y), dip(x, y, r, dz) }`;
`at` = bilinear, di luar kisi = nilai tepi. `dip` menurunkan peil setempat (Titik Luapan, §3.3) pada salinan kisi.

**Satu sumber**: mesh air, fisika, bot, peta kecil, dan uji node semuanya membaca kisi yang sama.

### 2.3 Muka air dan hujan (`web/game/floodsim.js`, murni)

`τ` = "detik hujan efektif": `τ += K × dt` sejak pesawat berangkat. `K` per intensitas: gerimis 0,6 · hujan 1,0 · badai 1,5.
Muka air rencana = interpolasi linear tabel:

| τ (dtk) | 0 | 90 | 300 | 520 | 770 | 925 | 1.040 | 1.150+ |
|---|---|---|---|---|---|---|---|---|
| L rencana (m) | 0 | 0,3 | 1,0 | 1,6 | 2,3 | 2,8 | 3,1 | 3,4 |

Batas atas per intensitas: gerimis 2,4 · hujan 3,4 · badai 4,0 m (badai meneruskan kemiringan terakhir sampai 4,0).
Laju naik ±0,3 cm/dtk (hujan); garis pantai maju ±0,3–0,6 m/dtk di lereng khas (perkiraan).

**Batas zona** (dihitung ulang tiap kejadian `announce`/`next`, 120 titik spiral di dalam lingkaran yang `inArea`):
`Lbatas = persentil-30(E di zone.next) − 0,15`. Muka air nyata `L = min(L rencana, Lbatas)` dan **tidak pernah turun**
(`L = max(L sebelumnya, …)`). Saat `final`, `Lbatas` terakhir dipertahankan. Artinya ≥ 70 % lingkaran berikut selalu kering.

Antarmuka: `createFloodSim({ peil, inArea, intensity }) → { L, tau, K, cap, update(dt), onZone(next), depth(x, y), depthSoon(x, y, dtk) }`.
`depth = max(0, L − E)`; `depthSoon` memakai `L` rencana `dtk` detik ke depan (dibatasi `cap`).

### 2.4 Pemilihan lingkaran (`zone.js`, satu kait)

Tambah satu bidang opsional `z.accept = null` (fungsi `(x, y, r, fase) → boolean`).
- `pickInside` (48–54): bila `accept` kosong → jalur lama **tanpa perubahan urutan `Math.random()`**. Bila ada: kumpulkan sampai
  12 kandidat sah (tiap kandidat = jalur lama), kembalikan kandidat pertama yang `accept`; bila tak ada, kandidat dengan nilai
  `accept.score` tertinggi.
- `reset` (73–77): bila `accept` ada, dari 5 kandidat paling tengah ambil acak di antara yang `accept(x, y, R1, 0)`.
- `flood.js` mengisi `zone.accept` di `startMatch` lalu memanggil `zone.reset()` (aman: masih `mode 'pre'`).
- Aturan terima: ≥ 70 % titik contoh lingkaran punya `E ≥ Lrencana(akhir fase itu) + 0,15`.

Catatan dari purwarupa: memilih kandidat **terbaik** dari 12 (maksimum rata-rata `E`) membuat semua laga berakhir di bukit yang
sama (p10 dan p90 persentil-30 `E` lingkaran akhir = 5,05 dan 5,22 m). Karena itu aturannya **ambang terima**, bukan maksimum.
Tanpa bias sama sekali, persentil-30 `E` lingkaran berikut: median 3,5–3,95 m, p10 2,3–2,75 m (diukur) — sebagian besar laga sudah
lolos ambang tanpa penolakan.

### 2.5 Kerangka fisik: air naik di atas tanah datar

Permukaan banjir digambar di `y = d(x, y) = L − E` di atas tanah `y = 0`. Karena `E` berubah pelan (target ≤ 5 cm/m), permukaan
tampak datar; setara dengan dunia berlereng yang dilihat dalam kerangka miring. Mobil, bangku, pagar, kusen pintu **benar-benar
terendam** oleh mesh air, dan lantai 2 serta atap menjadi tempat mengungsi. (Cara sebaliknya — pemain "diturunkan" ke bawah tanah
seperti pola danau — ditolak: benda lain tidak ikut terendam, air tampak seperti lapisan 8 cm.)

Akibatnya kode air pemain harus mengenal tinggi permukaan `S` dan dasar `bed` per titik, bukan konstanta:

| | Danau/kanal (sekarang) | Banjir di darat | Banjir di atas danau |
|---|---|---|---|
| `S` | 0,08 | `d` | `max(0,08, L)` |
| `bed` | `−wdep` | lantai di bawah kaki (`col.floorAt`) | `−wdep` |
| kedalaman | `wdep` | `S − bed` (≤ 0 bila pemain di lantai atas) | `S − bed` |

Semua rumus ditulis relatif terhadap `S` sehingga **dengan `S = 0,08` hasilnya sama persis dengan kode sekarang**.

### 2.6 Efek

**Pemain (`player.js`).** `ctx.floodS(x, y)` → tinggi permukaan banjir (0 bila tidak ada banjir/`cerah`).
- 964–972: hitung `S`, `bed`, `dep`; `wet = dep ≥ WADE_D`; `st.wade = dep > 0,15 && !wet` untuk banjir (danau tetap `> 0`).
- Keluar renang (972): `me.pos.y = bed`. Mengarungi banjir (1023–1025): kaki di lantai (`col.floorAt`), bukan `−wd2`.
- 974: `eyeUnder = me.pos.y + EYE < S − 0.05`. 978: `minY = bed − 1.0`. 982–985: `SWIM_Y` → `SWIM_Y + (S − WATER_S)`.
  991: `me.dive = … < S − 0.98`. 847: batas kamera `S + 0.42`. 848: `bed + 0.35`.
- Baru: tiarap ditolak bila `dep > 0,35`; jongkok ditolak bila `dep > 0,7` (berdiri otomatis, `hud.flash('Air terlalu dalam')`).
- Kamera orang ketiga saat mengarungi: jangan di bawah `S + 0,25`.
- Laju mengarungi banjir bertingkat: 0,15–0,5 m × 0,8; 0,5–1,2 m × 0,6 (danau tetap × 0,6).
- Tidak ada luka langsung. Napas dan tenggelam = kode yang ada.

**Tumbang (`main.js` `squadTick`, eksekutor mencari barisnya).** Agen tumbang di banjir ≥ 0,6 m: luka `'drown'` 4 HP/dtk.

**`main.js`.** 977: `under = camera.y < Scam − 0.02 && (waterAt || banjir di kamera)`; kabut 979 memakai kedalaman di bawah `Scam`;
warna kabut banjir cokelat keruh. 251–253: 0,07 → `S` di posisi sasaran.

**Kendaraan (`vehicles.js` 817).** `wd = max(onRoad ? 0 : col.waterDepth(v.x, v.y), ctx.floodD(v.x, v.y))` — banjir berlaku juga di
jalan. Sisanya (mesin mati, laju turun, pesan) sudah ada. Eksekutor memastikan kendaraan parkir yang jauh dari kamera ikut diperiksa
(bila `update` melewati yang jauh: periksa bertahap, 20 kendaraan per bingkai).

**Bot (`bots.js`).** Opsi baru `floodD(x, y)` dan `floodSoon(x, y)` di `createBots` (`main.js` 509); pada `cerah` keduanya
mengembalikan 0 sehingga semua cabang baru mati.
- `steer` (ujung, 1933): laju × 0,8 / × 0,6 seperti pemain. `dep ≥ 1,2`: `b.swim = true`, laju 2,2 m/dtk, `b.pos.y → S + SWIM_Y − 0,08`,
  tidak menembak/meninju, pose renang (`p.swim` diteruskan di `draw`). Keluar air: senjata kembali setelah 0,6 dtk.
- `roamDest` (730–739): tolak simpul dengan `floodSoon > 0,3` untuk 20 percobaan pertama.
- `think` (dekat 1563–1572): bila `floodD(pos) > 0,5` atau `floodSoon(pos) > 0,9` dan bot tidak sedang bertempur → tujuan =
  simpul jalan terdekat (≤ 250 m, di dalam `zone.next || zone.cur`) dengan `floodSoon ≤ 0,15`; memakai mesin mode `'zone'` yang ada.
- Bot tidak pernah menerima luka banjir. Navigasi (`nav.js`) tidak diubah; bot boleh mengarungi.

**Loot.** Tidak diubah. Barang di air ≥ 1,2 m tidak terjangkau (prompt loot sudah mati saat berenang, `player.js` 1064); di air
dangkal tetap bisa diambil. Akibat desain: loot dekat kanal/danau hilang lebih dulu.

**Rumah.** Air masuk rumah setinggi `d` (mesh menembus interior). Lantai 2 dan atap kering. Pintu tidak diubah.

### 2.7 Tampilan air (`web/game/flood.js`)

- Satu `Mesh`, satu draw call: kisi peil 16 m dijadikan simpul (atribut `aE`). Hanya segi empat yang punya sudut di dalam kawasan
  (+1 sel) dan `min(E sudut) < batas atas intensitas + 0,1` yang diberi indeks. Perkiraan ≤ 80 rb segitiga (penuh = 102 rb).
- Vertex: `y = max(0, uLevel − aE)`; varying `vH = uLevel − aE`. Fragmen: buang `vH < 0,05`; warna cokelat keruh → cokelat-hijau
  gelap menurut `vH`; alfa 0 → 0,88 pada 0–0,5 m (air keruh menutup jalan); riak dari dua lapis derau bergerak; cincin tetes hujan
  bila `uRain > 0`; fresnel ke warna cakrawala; buih tipis di `vH` 0,05–0,12 (garis pantai). `transparent`, `depthWrite: false`,
  `polygonOffset`, `renderOrder` di bawah dinding zona (30). Kabut: ikut `scene.fog` (tingkat Hemat) dan kabut pasca-proses.
- `aE` diperbarui hanya saat `dip` (awal laga, kejadian baru). `uLevel` tiap bingkai.
- Tidak menyentuh `world.js`; permukaan danau lama tetap di bawahnya.

Hujan (`web/game/rainfx.js`): satu `InstancedMesh` garis hujan mengikuti kamera (±1.400 garis dalam silinder R 22 m; jumlah menurut
intensitas), eksposur × 0,92 / 0,84 / 0,74, kabut lebih dekat, kilat + guntur acak saat badai (suara `petir` sudah ada di
`audio.js` 355), suara hujan = satu ekspor baru `rainLevel(v)` di `audio.js` (pola `windNode`/`windLevel` 493–512).

### 2.8 Peta kecil dan HUD (`web/game/floodui.js`)

- **Peta**: simpan salinan `mapImg.cv` asli; tiap `L` berubah ≥ 0,1 m (atau 3 dtk) gambar ulang: asli + citra 161 × 321 dari kisi
  (biru-cokelat, alfa menurut kedalaman: 0,15–0,5 muda, 0,5–1,2 sedang, ≥ 1,2 tua), dipotong batas kawasan. Garis putus tipis =
  garis pantai 60 dtk lagi (`depthSoon`). Peta kecil dan peta besar ikut otomatis. `mapview.js` tidak diubah.
- **Kepingan HUD** (elemen sendiri ditempel ke `#hud`, gaya lewat `<style>` yang disuntik; `hud.js`/`royale.css` tidak diubah):
  ikon + "Banjir +1,4 m" + panah naik + baris kecil "Hujan sedang · BMKG 14.00" / "cuaca cadangan". Saat kaki di air: "Air selutut"
  (< 0,5) / "sepinggang" (< 0,9) / "sedada" (< 1,2).
- **Pesan** (`hud.message`): awal laga "Hujan turun · air kanal mulai naik"; tiap `L` melewati 1,0 / 2,0 / 3,0 m "Air naik! …";
  saat `Lbatas` menahan: tidak ada pesan. Peringatan pribadi (`hud.flash`) bila `depthSoon(pos, 30) ≥ 0,5` dan sekarang < 0,5.
- Ringkasan laga (`main.js` 806–816): tambah satu kunci `cuaca` (`'cerah' | 'gerimis' | 'hujan' | 'badai'`). `quests.js` tidak diubah.

---

## 3. Alam Sutera live

### 3.1 Yang nyata tersedia vs yang perlu dibuat

| Data | Sekarang | Perlu dibuat |
|---|---|---|
| Keluhan terbuka (jenis, tahap, koordinat) | Ada: SP v2 → `Hub` di memori BFF (bila `DB_HOST` terisi) | Titik akhir game yang menyamarkan; tanpa SQL |
| Hujan | **Tidak ada apa pun** di repo | Paket `bff/internal/weather` (BMKG) + cadangan |
| Koneksi game ↔ BFF | Tidak ada | `web/game/live.js` |
| Cadangan luring | Tidak ada | `web/data/alsut-live-cadangan.json` |

### 3.2 Cuaca

- Sumber rencana: API terbuka BMKG "prakiraan cuaca" per kelurahan (`…/publik/prakiraan-cuaca?adm4=<kode>`), prakiraan per 3 jam
  (kode cuaca, deskripsi, `tp` curah hujan mm, kelembapan, angin). **Bentuk respons, kode cuaca, batas laju (ingatan: 60/menit),
  syarat atribusi, dan kode `adm4` kelurahan Alam Sutera (Pakualam/Pakulonan/Kunciran, Serpong Utara/Pinang) BELUM diverifikasi** —
  sesi ini dilarang memanggil layanan luar. Ini prakiraan, bukan pengamatan; "hujan sekarang" = slot prakiraan yang memuat jam ini.
- `bff/internal/weather`: `New(baseURL, adm4, httpClient)`; ambil tiap 10 menit, batas waktu 8 dtk, simpan hasil terakhir;
  umur > 3 jam → `stale: true`; > 6 jam atau belum pernah berhasil → `sumber: "tidak-ada"`. `adm4` kosong → tidak pernah memanggil.
  Pengurai toleran (bidang hilang → nol). Tanpa dependensi baru.
- Intensitas 0–3: dari kode cuaca (perkiraan pemetaan: < 60 → 0; 60 dan 80 → 1; 61 → 2; 63, 95, 97 → 3) dinaikkan oleh `tp`
  (≥ 5 mm/3 jam → min 2; ≥ 20 → 3). Tabel di satu tempat; **diperiksa ulang terhadap respons nyata** (Q1).
- Konfigurasi (bukan flag tes) di `.env.example`: `BMKG_ADM4=` dan `BMKG_POLL_MINUTES=10`. `.env` milik Steven tidak disentuh.
- Di game: `royale.cuaca = 'live'` → intensitas dari BFF; 0 = laga cerah (BR biasa), 1–3 = gerimis/hujan/badai. Pilihan
  `gerimis|hujan|badai` memaksa intensitas tanpa melihat BFF. Cuaca dikunci saat `startMatch` (tidak berubah di tengah laga).

### 3.3 Keluhan → kejadian di peta (`web/game/events.js`)

Tiap keluhan terbuka (tahap BARU, RESPON, WO) yang lolos penyamaran menjadi calon **Posko Tanggap**. Saat `startMatch` dipilih
4–8 posko: di dalam kawasan, bukan di air, saling berjarak ≥ 250 m, diutamakan `telat` lalu yang terbaru; posisi akhir =
`col.roadSpot`/`col.findFree` terdekat dari titik samaran.

| Kategori (`kat`) | Kata kunci jenis keluhan (perkiraan; disetel dari daftar jenis nyata) | Kejadian di game | Isi Peti Tanggap (barang yang sudah ada) |
|---|---|---|---|
| `air` | bocor, pipa, air, saluran, got, drainase, genang, banjir | **Titik Luapan**: `peil.dip(x, y, 70, 1,2)` → genangan setempat lebih awal + posko | minuman energi, P3K |
| `lampu` | lampu, PJU, penerangan | Posko | aksesori senjata (bidik) |
| `listrik` | listrik, MCB, kabel, korslet | Posko | granat asap, peluru |
| `jalan` | jalan, aspal, lubang, paving, trotoar | Posko + jeriken | jeriken bensin, peluru |
| `sampah` | sampah, kebersihan, bau | Posko | granat, perban |
| `pohon` | pohon, taman, rumput, dahan | Posko | rompi lv 2 |
| `keamanan` | keamanan, satpam, parkir, portal | Posko | helm lv 2, rompi lv 2 |
| `lain` | sisanya | Posko | peluru campur |

- Posko `telat` (melewati SLA) atau tahap BARU = peti lebih baik (satu senjata). Isi peti = objek `contents` untuk `loot.crate`
  (bentuk di `main.js` `kill()` baris ±412).
- Tampilan: tiang cahaya tipis jingga + kerucut/pita pengaman berinstans (satu `InstancedMesh` untuk semua posko, geometri prosedural,
  tanpa GLB baru); pin jingga di peta (`pins` di `getState` `main.js` 686 dan status HUD 970) dengan ikon kategori di peta besar.
- Teks yang tampil ke pemain **hanya** dari tabel game: "Posko Tanggap: lampu jalan · dekat Sutera Palma". Nama klaster diturunkan
  klien dari titik samaran (`D.clusters`), bukan dari DB.
- Selama laga: `live.js` mengambil ulang tiap 60 dtk; kunci `k` baru → kejadian baru (maks. 3 per laga, jeda ≥ 60 dtk), pesan
  "Laporan baru masuk · Posko Tanggap dibuka", peti kecil.
- Lobi: satu kartu kecil "Alam Sutera sekarang: Hujan sedang (BMKG 14.00) · 37 laporan terbuka" atau "data cadangan".
- Posko hanya aktif bila `royale.cuaca` ≠ `cerah`, supaya BR `cerah` tetap persis seperti sekarang. Pada `live` dengan intensitas 0
  (laga cerah tanpa banjir) posko tetap muncul. Bila Steven ingin posko juga di BR biasa: satu baris syarat di `events.js`.

### 3.4 Kontrak BFF

Lama, tidak diubah: `/api/health`, `/api/complaints`, `/api/stream` (peta digital twin). **Game tidak boleh memanggil ketiganya.**

Baru: `GET /api/game/live` (JSON, `Cache-Control: no-store`), paket `bff/internal/gamelive`:

    {
      "v": 1,
      "at": "2026-11-30T14:05:10+07:00",
      "cuaca": {
        "sumber": "bmkg" | "tidak-ada",
        "intensitas": 0,              // 0–3
        "desc": "Hujan Ringan",       // dari BMKG apa adanya; kosong bila tidak-ada
        "tp": 2.4,                    // mm per slot; 0 bila tak ada
        "berlaku": "2026-11-30T13:00:00+07:00",
        "diambil": "2026-11-30T14:00:02+07:00",
        "stale": false
      },
      "kejadian": {
        "sumber": "townshipdb" | "tidak-ada",
        "total": 37,
        "items": [ { "k": "9f3a1c2e", "kat": "lampu", "lat": -6.2415, "lng": 106.6570, "tahap": "BARU", "umur": 1, "telat": false } ]
      }
    }

- `kejadian.sumber = "tidak-ada"` bila `repo == nil` atau belum tersambung; `items` kosong.
- `items` paling banyak 200, hanya tahap terbuka, hanya yang punya koordinat di dalam kotak kawasan (kotak dari
  `WEB_DIR/data/alsut-map.json` `meta.crop`/`center`/`kx`/`ky`, dibaca sekali saat mulai; gagal baca → tanpa saringan kotak).
- `hub.go`: tambah satu metode baca `Open() (items []Item, configured, connected bool)` (salinan di bawah kunci). Tidak mengubah
  perilaku lama.
- `main.go`: buat `weather`, `gamelive`; `r.Get("/api/game/live", …)` di dekat baris 129.

### 3.5 Privasi (aturan keras; diuji di Q2)

1. `gamelive` membangun struct **baru** berisi hanya 6 bidang di atas. `complaints.Item` tidak pernah di-marshal ke titik akhir game.
2. Tidak ada: teks keluhan/respons/WO, nomor keluhan/WO, ID baris, kode unit, klaster dari DB, nama jenis keluhan asli, jam/tanggal.
3. `lat`/`lng` dibulatkan ke kisi 0,0005° (±55 m) di server; klien lalu menggeser ke jalan/tempat bebas terdekat. Titik tidak
   pernah jatuh di pintu rumah pelapor.
4. `umur` = kelompok: 0 (< 24 jam), 1 (< 7 hari), 2 (< 30 hari), 3 (lebih). `telat` = boolean.
5. `k` = 8 heksa dari HMAC-SHA256(kunci acak per proses BFF, `Item.Key`). Stabil selama proses hidup (untuk mengenali yang baru),
   tidak bisa dihubungkan ke ID DB, berganti tiap BFF dinyalakan.
6. `kat` dipetakan di server dari `ComplaintTypeName` dengan tabel kata kunci; yang tak cocok → `lain`. BFF mencatat (log) jumlah
   per nama jenis yang jatuh ke `lain` saat muat penuh (nama jenis bukan data pribadi) supaya tabel bisa disetel.
7. Uji otomatis: JSON keluaran di-unmarshal ke `map[string]any`; himpunan kunci harus ⊆ daftar putih; tidak ada nilai string yang
   memuat potongan `Summary`/`Unit`/`No` dari data masukan uji; semua `lat`/`lng` kelipatan 0,0005.

Risiko sisa yang harus Steven tahu: (a) kategori + lokasi ±55 m + "baru" masih bisa dikenali tetangga yang tahu kejadiannya;
(b) `/api/complaints` dan `/api/stream` yang lama tetap membuka `Summary`, `Unit`, `No` tanpa otentikasi kepada siapa pun yang
bisa mencapai BFF (bawaan `127.0.0.1`). Bila game kelak disajikan ke luar dari BFF yang sama, dua rute itu harus dipagari lebih
dulu. Itu di luar lingkup rancangan ini.

SQL opsional untuk Steven (hanya bila ingin menyetel tabel kata kunci dari daftar asli; pola `sql/002_EXPORT…`):
`sql/004_EXPORT_jenis_keluhan_read_only.sql` = `SELECT IDX_M_ComplaintType, ComplaintTypeName FROM M_ComplaintType WITH(NOLOCK)
WHERE RecordStatus = 'A' ORDER BY ComplaintTypeName;` — eksekutor **menulis berkasnya saja**; Steven yang menjalankan.

### 3.6 Cadangan luring

`web/game/live.js`: `createLive({ meta })` → `{ state, ready, refresh() }`.
1. `fetch('api/game/live')` dengan batas 2,5 dtk. Dipanggil saat muat (tidak ditunggu) dan tiap 60 dtk.
2. Gagal, atau bagian `sumber: "tidak-ada"` → bagian itu diisi dari `fetch('data/alsut-live-cadangan.json')`.
3. Itu pun gagal → konstanta kecil di `live.js` (cuaca intensitas 2, 6 kejadian).
4. `startMatch` **tidak pernah menunggu jaringan**: memakai `state` yang ada saat itu.
5. `state.cuaca.sumber`/`state.kejadian.sumber` = `'bmkg' | 'townshipdb' | 'cadangan'`; HUD dan lobi menuliskannya apa adanya.

`web/data/alsut-live-cadangan.json` dibuat `tools/build_live_cadangan.mjs` dari `alsut-map.json` dengan RNG berbenih: 24 kejadian
fiktif di titik tengah ruas jalan yang tersebar (min. 200 m), kategori merata, `"sumber": "cadangan"`, cuaca intensitas 2.
Tidak ada data nyata di berkas itu.

---

## 4. Berkas

### 4.1 Baru

| Berkas | Isi | Bergantung `three` |
|---|---|---|
| `tools/build_peil.mjs` | bake peil dari dua JSON peta → `web/data/alsut-peil.json`; mencetak tabel persentil | tidak |
| `web/data/alsut-peil.json` | kisi peil (§2.2) | – |
| `web/map/peil.js` | `loadPeil`, `at`, `dip` | tidak |
| `web/game/floodsim.js` | muka air, tabel, batas zona, `accept` untuk zona | tidak |
| `web/game/flood.js` | `createFlood({ scene, D, bb, inArea, zone, peil, intensity })` → `{ sim, mesh, S(x, y), D(x, y), soon(x, y), update(dt, cam), onZone(ev), dispose() }` | ya |
| `web/game/floodui.js` | lapisan peta, kepingan HUD, pesan | tidak (DOM) |
| `web/game/rainfx.js` | garis hujan, eksposur, kilat | ya |
| `web/game/live.js` | klien `/api/game/live` + cadangan | tidak |
| `web/game/events.js` | Posko Tanggap, Titik Luapan, peti, pin | ya |
| `tools/build_live_cadangan.mjs`, `web/data/alsut-live-cadangan.json` | cadangan luring | tidak |
| `bff/internal/weather/{weather.go,weather_test.go,testdata/prakiraan.json}` | BMKG | – |
| `bff/internal/gamelive/{gamelive.go,gamelive_test.go}` | titik akhir + penyamaran | – |
| `sql/004_EXPORT_jenis_keluhan_read_only.sql` | opsional, untuk Steven | – |

### 4.2 Berkas lama yang disentuh (nomor baris `a5ce669`; **segarkan setelah `mode-dm` masuk**)

| Berkas | Baris | Perubahan | Langkah |
|---|---|---|---|
| `web/game/zone.js` | 48–54, 55–56, 73–77 | `accept` opsional (§2.4) | P1 |
| `web/game/main.js` | 17 (impor) | impor `flood.js`, `floodui.js`, `rainfx.js`, `live.js`, `events.js` | P2, P5, P6 |
| | 146–147 | `let flood = null`; baca `royale.cuaca` (pola baris 176) | P2 |
| | 154–164 | opsi `floodD` untuk kendaraan | P3 |
| | 251–253 | 0,07 → `S` sasaran | P3 |
| | 509 | opsi `floodD`, `floodSoon` untuk bot | P4 |
| | 536– | `ctx.floodS`, `ctx.floodD` | P3 |
| | 686, 970 | `pins` + pin posko | P6 |
| | 785–802 | di `startMatch`: tentukan intensitas; bila > 0 buat `flood`, `zone.accept`, `zone.reset()`, posko | P2, P6 |
| | 806–816 | kunci `cuaca` di ringkasan | P2 |
| | 913–922 | setelah `zone.update`: `flood.onZone(ev)`, `flood.update(dt)`; pesan banjir | P2 |
| | 977–990 | `under` dan kabut memakai `S` | P3 |
| | `squadTick` | tumbang di air ≥ 0,6 m | P3 |
| `web/game/player.js` | 21, 847–848, 964–991, 1003, 1023–1025 | §2.6 | P3 |
| `web/game/vehicles.js` | 817 (+ pemeriksaan kendaraan parkir) | §2.6 | P3 |
| `web/game/bots.js` | 730–739, ±1563–1572, ±1933–1939, `draw` (pose renang), gerbang tembak | §2.6 | P4 |
| `web/game/audio.js` | setelah 512 | ekspor `rainLevel(v)` | P5 |
| `web/game/lobby.js` | panel Setelan (dekat 676, 763) + kartu live | baris "Cuaca laga" (5 pilihan), `royale.cuaca` | P6 |
| `bff/cmd/server/main.go` | 31–39, 55–62, 122–130 | konfigurasi BMKG, rute baru | Q2 |
| `bff/internal/complaints/hub.go` | setelah 201 | metode `Open()` | Q2 |
| `bff/.env.example` | akhir | `BMKG_ADM4`, `BMKG_POLL_MINUTES` | Q2 |

TIDAK disentuh: `collide.js`, `water.js`, `world.js`, `mapview.js`, `hud.js`, `royale.css`, `royale.html`, `nav.js`, `loot.js`,
`weapons.js`, `skins.js`, `rig.js`, `quests.js`, `repo.go`, berkas `sql/00x` lama, `HANDOFF.md`.

---

## 5. Langkah (milestone)

Dua alur. Tiap langkah = satu commit di branch alur setelah kriterianya lolos. Eksekutor berhenti di gerbang dan melapor.

### Alur Q — `banjir-live` (worktree `.wt/banjir-live`, branch `wip/banjir-live` dari main). Sejajar dengan apa pun; tidak menyentuh berkas game lama.

| # | Langkah | Berkas | Kriteria lulus (terukur) | Uji |
|---|---|---|---|---|
| Q1 | Paket cuaca | `bff/internal/weather/*` | `go vet` bersih; uji: contoh respons → intensitas benar untuk ≥ 8 kasus (cerah, berawan, 3 jenis hujan, petir, `tp` besar, slot kosong); server tiruan 500/lambat → `tidak-ada`, tanpa panik; umur 3 jam → `stale`; `adm4` kosong → 0 permintaan keluar (dihitung di server tiruan) | `cd bff && GOPROXY=off GOSUMDB=off go test ./internal/weather/` dengan `httptest` |
| Q2 | Titik akhir game + penyamaran | `gamelive/*`, `hub.go`, `main.go`, `.env.example` | 7 aturan §3.5 lolos sebagai uji; 500 `Item` buatan (dengan `Summary` berisi nama + nomor telepon palsu) → keluaran tidak memuat satu pun potongannya; kunci JSON ⊆ daftar putih; `go build` lolos luring; dijalankan dengan `DB_HOST=`: `/api/game/live` 200, `kejadian.sumber = "tidak-ada"`, `/api/health` dan `/api/complaints` sama dengan main | `go test ./...`; `DB_HOST= LISTEN_ADDR=127.0.0.1:8774 WEB_DIR=../web ./bin/alsut3d-bff` + `curl` |
| Q3 | Cadangan + klien | `tools/build_live_cadangan.mjs`, `web/data/alsut-live-cadangan.json`, `web/game/live.js` | berkas ≤ 8 KB, 24 kejadian, semua di dalam batas, jarak min ≥ 200 m, bukan di air; `live.js` di node (fetch tiruan): 4 jalur (BFF penuh, BFF tanpa DB, BFF mati, berkas cadangan hilang) memberi `state` sah dengan `sumber` benar; batas waktu 2,5 dtk ditaati | `node` + modul impor langsung |
| QG | **Gerbang Q** (tanpa visual) | – | tabel hasil Q1–Q3 + contoh JSON nyata dari proses lokal + daftar jenis yang jatuh ke `lain` (hanya bila Steven menjalankan dengan DB) | – |

Verifikasi BMKG nyata (satu `curl` ke API BMKG untuk mencocokkan bentuk respons dan kode `adm4`) = panggilan layanan luar →
**minta izin Steven dulu**; bila tidak diizinkan, Q1 selesai terhadap contoh buatan dan ditandai "belum diverifikasi".

### Alur P — `banjir-inti` (worktree `.wt/banjir-inti`, branch `wip/banjir-inti`)

| # | Langkah | Berkas | Kriteria lulus (terukur) | Uji headless |
|---|---|---|---|---|
| P0 | Garis dasar + alat (tanpa perubahan repo) | `.wt/_tools/banjir-*` | Tercatat untuk main: tanda HUD (daftar `data-h`, jumlah anak `#hud`), kunci ringkasan, draw call + segitiga + median/p90 selang bingkai di 3 adegan tetap (darat dekat danau selatan, jalan utama, dari payung 300 m), bot hidup 120 dtk setelah mendarat (Sulit, 2 muat), renang danau (jejak y/laju/napas 600 bingkai virtual) | `banjir-serve.mjs` + `cdp.mjs` + waktu virtual pola `match.mjs` |
| P1 | Peil + simulasi + kait zona | `tools/build_peil.mjs`, `alsut-peil.json`, `peil.js`, `floodsim.js`, `zone.js` | (a) berkas ≤ 200 KB; `E = 0` di semua sel air; persentil dalam ±10 % tabel §2.2; ≥ 99 % sel `|∇E| ≤ 0,05`. (b) **zona klasik identik**: `Math.random` diganti RNG berbenih, 1.000 rangkaian `zone.js` baru tanpa `accept` = bit-identik dengan `git show a5ce669:web/game/zone.js`. (c) 10.000 rangkaian per intensitas: di tiap akhir fase, bagian lingkaran berikut dengan kedalaman ≥ 0,15 ≤ 32 % dan ≥ 1,2 ≤ 10 % di 100 % kasus; `L` tak pernah turun; laju naik ≤ 0,8 cm/dtk; "hujan" akhir laga: median luas basah 30–60 %; penolakan sampai cadangan ≤ 10 % pilihan; simpangan baku pusat lingkaran akhir ≥ 0,6 × klasik. Cetak tabel per fase | `node .wt/_tools/banjir-sim.mjs` (kait `module.register` memetakan `three` ke stub) |
| | **← P1 boleh sejajar dengan `mode-dm`. P2 dst. menunggu "gabung mode-dm" (keputusan 10), lalu segarkan nomor baris.** | | | |
| P2 | Air tampil + peta + HUD + kabel `main.js` | `flood.js`, `floodui.js`, `main.js` | `cerah`: draw call, segitiga, tanda HUD, kunci ringkasan = P0 persis (kecuali kunci `cuaca`). `hujan`: +1 draw call; segitiga air ≤ 80 rb; median selang bingkai ≤ P0 + 0,4 ms (Ultra, 1280×720, `L = 3,0`); 200 titik acak: piksel peta berwarna banjir ⇔ `flood.D > 0,15` pada ≥ 97 %; kepingan HUD = `L` ± 0,05; konsol 0 galat; `startMatch` tidak lebih lambat > 50 ms | `__T.flood.sim.L = x` dari skrip uji (pegangan uji disuntik `banjir-serve.mjs`, bukan kode repo) |
| G1 | **Gerbang visual air** | lembar | lihat §8 | – |
| P3 | Fisika pemain + kendaraan | `player.js`, `vehicles.js`, `main.js` | Pemain di kedalaman 0,3 / 0,8 / 1,5 m: laju jalan 3,28 / 2,46 / renang 2,2 m/dtk ± 5 %; ambang renang tepat 1,2 m; kaki = lantai saat mengarungi; kepala di `S − 0,05…+0,35` saat berenang; kamera tak pernah < `S + 0,2` kecuali menyelam; di lantai 2 rumah tergenang → tidak basah; keluar air → senjata kembali ≤ 0,7 dtk; motor/mobil/bus mati pada 0,5 / 0,85 / 1,2 m setelah 0,7 dtk, juga di jalan; **danau pada `cerah`: jejak y/laju/napas identik dengan P0 (selisih ≤ 1e-6)**; tumbang di air 0,7 m kehilangan 4 HP/dtk ± 10 % | pemain dipindah lewat `__T.me.pos`, masukan lewat `KeyboardEvent`, `__step` |
| P4 | Bot | `bots.js` | 300 dtk virtual, Sulit, "hujan", 2 muat: bot mati `'drown'` = 0; waktu-bot di air ≥ 1,2 m ≤ 3 %; bot diam (bergerak < 0,5 m dalam 10 dtk, bukan mode bertahan) ≤ `cerah` + 0,5 poin persen; hidup 120 dtk setelah mendarat dalam ± 10 dari P0; mati karena zona ≤ `cerah` + 3; `cerah`: hidup 120 dtk dalam ± 10 dari P0 | skrip pencacah per bingkai di halaman uji |
| P5 | Hujan (tampilan + suara) | `rainfx.js`, `audio.js`, `main.js` | +1 draw call; ≤ 0,3 ms; simpul audio tidak bertambah setelah 120 dtk; `cerah` tak berubah | – |
| G2 | **Gerbang visual hujan** | lembar | §8 | – |
| P6 | Live + kejadian + lobi (butuh alur Q digabung) | `events.js`, `main.js`, `lobby.js`, memakai `live.js` | BFF `DB_HOST=`: `sumber` = cadangan, 4–8 posko, semua `!col.blocked`, di dalam kawasan, bukan di air, jarak ≥ 250 m; tiap posko punya peti dengan isi sesuai tabel; pin tampil di kedua peta; Titik Luapan: `flood.D` di pusatnya ≥ 0,5 m saat `L = E_asal − 0,5`; kejadian baru (cadangan diganti lewat fetch tiruan) muncul ≤ 65 dtk, maks. 3; setelan lobi bertahan setelah muat ulang; tanpa kunci `royale.cuaca`: lobi dan laga = P0 | fetch tiruan dipasang dari skrip uji |
| P7 | Ukur akhir + regresi + lembar | – | semua N1–N7 (§7) dan anggaran §6; tabel G5 | – |
| G3 | **Gerbang akhir** | lembar | §8 | – |

Sebelum P6, pilihan cuaca diuji dengan `localStorage.setItem('royale.cuaca', 'hujan')` dari skrip uji atau konsol — itu setelan
permainan yang sama dengan yang nanti ditulis lobi, bukan flag tes.

### Paralel dengan alur mode baru

| Langkah | Berkas bersama dengan `mode-dm` (F1–F4) | Sejajar? |
|---|---|---|
| Q1–Q3 | tidak ada (`bff/**`, `web/data`, `tools`, `web/game/live.js` baru) | **Ya, sekarang** |
| P0, P1 | tidak ada (`zone.js` tidak disentuh alur mode) | **Ya, sekarang** |
| P2 | `main.js` (785–802, 806–816, 913–922 juga dikait fondasi mode) | Setelah "gabung mode-dm" |
| P3 | `main.js`, `player.js` | Setelah |
| P4 | `bots.js` | Setelah |
| P5 | `audio.js` (+1 ekspor di kedua alur) | Setelah |
| P6 | `lobby.js` (chip mode + modal di alur mode; Setelan di sini) | Setelah |

Setelah fondasi mode masuk: banjir hanya dibuat bila mode laga BR (`M.br`); mode arena tidak pernah memanggil `flood`. Terhadap
`mode-ronda`/`mode-gardu` (gelombang 2): P2–P7 hanya berbagi `main.js` (kait berbeda) → boleh sejajar dengan satu dari keduanya,
dengan catatan batas 2 eksekutor per gelombang (§54.1).

---

## 6. Anggaran kinerja (perkiraan; diukur di P2, P5, P7 dengan adegan P0)

| Bagian | Draw call | Segitiga | CPU per bingkai |
|---|---|---|---|
| Mesh air | +1 | ≤ 80 rb | `uLevel` saja |
| Garis hujan | +1 | ≤ 2,8 rb | ≤ 0,05 ms |
| Posko (tiang + kerucut, berinstans) | +2 | ≤ 4 rb | – |
| Peti Tanggap | 0 (instans loot) | – | – |
| `flood.D/S` untuk 100 agen + kendaraan | – | – | ≤ 0,03 ms |
| Lapisan peta (tiap ≥ 3 dtk) | – | – | ≤ 1 ms per gambar ulang |
| **Jumlah saat hujan** | **≤ +4** | **≤ +90 rb** | median ≤ P0 + 0,6 ms; p90 ≤ P0 + 1,0 ms |
| **`cerah`** | **0** | **0** | **0** |

Cadangan bila lewat: kisi mesh 32 m (¼ segitiga; fisika tetap 16 m); tingkat Hemat tanpa riak/cincin hujan; garis hujan separuh.

## 7. BR tidak regresi (`royale.cuaca` kosong atau `cerah`; main vs cabang, alat sama)

| # | Kriteria | Ambang |
|---|---|---|
| N1 | Uji asap: menu → laga → zona dimajukan → terjun → payung → mendarat → jalan | urutan kejadian zona sama; konsol 0 galat |
| N2 | Zona | bit-identik (P1 b) |
| N3 | Tanda HUD + lobi | daftar `data-h`, jumlah anak `#hud`, teks chip lobi identik |
| N4 | Ringkasan | kunci = main + `cuaca` |
| N5 | Kinerja | draw call ± 0; segitiga ± 0; median ± 0,3 ms |
| N6 | Bot | hidup 120 dtk ± 10; bot diam ± 0,5 poin persen |
| N7 | Danau | jejak renang identik (P3) |

Bila fondasi mode sudah di main, ulangi juga R1–R8 rancangan mode (§10 di sana) dengan alat yang tersedia.

## 8. Gerbang visual

Folder `.wt/_shots/2026-11-30/banjir/gerbang/` (di luar git). Eksekutor menilai sendiri dulu dan menulis `penilaian.txt` apa adanya.
Steven pernah menolak tampilan murah ("cuman aura", "titik titik doang"): air harus terbaca sebagai banjir, bukan lapisan warna.

| Gerbang | Lembar | Yang dicoba Steven |
|---|---|---|
| G1 air | `A1` tepi kanal `L = 0,6` · `A2` jalan tergenang 0,4 m dengan mobil parkir · `A3` 1,0 m (roda terendam, pintu rumah) · `A4` 2 m dari mata perenang · `A5` dalam rumah tergenang + tangga ke lantai 2 · `A6` dari payung pada `L` 1 / 2 / 3 · `A7` garis pantai dari 3 m (cari kedip/z-fight) · `A8` peta kecil + peta besar + kepingan HUD | pratinjau: `royale.cuaca = 'hujan'` lewat konsol, main satu laga |
| G2 hujan | sudut yang sama: cerah · gerimis · hujan · badai (kilat); tingkat Ultra dan Hemat | dengarkan hujan dan guntur |
| G3 akhir | posko dari 10 / 40 / 150 m, peti, pin, kartu lobi, baris Setelan "Cuaca laga" · `G5-tabel.png` (P1–P6, N1–N7, kinerja) | Setelan → Hujan → satu laga penuh; bawa mobil ke genangan; naik ke lantai 2; "Ikut Alam Sutera" dengan dan tanpa BFF |

Pratinjau tanpa DB (pola HANDOFF §53): `cd bff && DB_HOST= LISTEN_ADDR=127.0.0.1:8773 WEB_DIR=../.wt/banjir-inti/web ./bin/alsut3d-bff`.
Jangan menyentuh proses Steven di 8765.

## 9. Perintah dan alat

    R=/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE; T=$R/.wt/_tools
    git -C $R worktree add .wt/banjir-live -b wip/banjir-live main      # hanya atas perintah integrator
    git -C $R worktree add .wt/banjir-inti -b wip/banjir-inti main
    # P1 (node saja)
    node $R/.wt/banjir-inti/tools/build_peil.mjs                        # menulis web/data/alsut-peil.json + tabel persentil
    node $T/banjir-sim.mjs $R/.wt/banjir-inti/web 10000                 # kriteria P1 b–c
    # peramban (P2 dst.): serve 8864, Chrome CDP 9364; alur Q memakai 8774 untuk BFF lokal
    S=/tmp/sr-banjir; mkdir -p $S/t
    (nohup node $T/banjir-serve.mjs $R/.wt/banjir-inti/web $S/t 8864 > $S/serve.log 2>&1 &)
    node $T/banjir-uji.mjs $S p2                                        # memakai cdp.mjs open({ port: 9364, profile: $S/prof })
    # akhir sesi: pkill -f "banjir-serve.mjs"; pastikan tidak ada Chrome headless tersisa

Alat baru, semua di `.wt/_tools` (di luar git), berawalan `banjir-`; alat lama tidak diubah:
- `banjir-serve.mjs`: salinan `serve.mjs` dengan daftar `__T` ditambah `ctx, hud, col, get flood() { return flood; }, get events() { … }`.
- `banjir-sim.mjs`: uji node P1 (stub `three`: `Mesh`, `CylinderGeometry().translate()`, `ShaderMaterial`, `Color`, `DoubleSide`).
- `banjir-uji.mjs <S> <langkah>`: skenario P2–P6 dengan waktu virtual (pola `match.mjs` baris 5–8), mengeluarkan JSON kriteria.
- `banjir-lembar.mjs`: tangkapan layar gerbang; `sheet.py` yang ada untuk lembar kontak.

Aturan eksekutor: commit hanya di branch alur; tanpa merge/push; tanpa `HANDOFF.md`, `royale.html`, `?v=`; satu Chrome; matikan
semua proses uji di akhir; tanpa DB (selalu `DB_HOST=`); tanpa panggilan ke BMKG tanpa izin Steven; tanpa flag/env khusus tes.
Bila main bergerak atau perlu berkas di luar §4: berhenti dan lapor.

## 10. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Air tampak seperti lapisan warna, bukan banjir | G1 sebelum P3; tambah buih garis pantai, pantulan, cincin hujan; bila tetap gagal: lapor, jangan lanjut |
| Permukaan miring terlihat (lereng `E` terlalu curam dekat kanal) | kriteria `|∇E| ≤ 0,05`; naikkan skala 450 → 600; haluskan kisi dengan satu lintasan rata-rata 3 × 3 |
| Kedip di garis pantai atau terhadap overlay jalan (tanpa tulis kedalaman) | buang `vH < 0,05` → 0,08; `polygonOffset`; naikkan `renderOrder` |
| Peil sintetis tidak cocok dengan pengetahuan warga tentang daerah rawan banjir | keputusan 3: ganti berkas dengan DEM nyata; rumus dan berkas terpisah dari kode |
| Banjir berbenturan dengan lingkaran (final di air) | batas zona §2.3 + ambang terima §2.4, dibuktikan 10.000 rangkaian |
| Ambang terima menyeragamkan lokasi akhir | kriteria simpangan baku ≥ 0,6 × klasik; turunkan ambang 70 % → 60 % |
| Perubahan `player.js` merusak renang danau | rumus relatif `S`; uji jejak identik N7; bila tak identik, pisahkan cabang banjir dari cabang danau |
| Bot menumpuk di tanah tinggi atau diam di tepi air | P4 mengukur; setel ambang `floodSoon`; cadangan: bot hanya diperlambat, tanpa logika mengungsi |
| Bot berenang tampak aneh (pose, tembus) | cadangan: bot tidak pernah masuk ≥ 1,2 m (tujuan dibatalkan + dorong balik ke arah `−∇E`) |
| Kendaraan parkir yang jauh tidak pernah dicek | pemeriksaan bertahap 20 per bingkai |
| Kamera orang ketiga masuk air saat mengarungi | batas `S + 0,25`; bila bergetar, haluskan |
| Interior: air terlihat memotong perabot/lantai mezanin | dinilai di A5; cadangan alfa lebih rendah di dalam gedung (uniform dari `col.inBuilding` kamera) |
| API BMKG berbeda dari ingatan, berubah, atau membatasi | pengurai toleran + `tidak-ada` → cadangan; game tidak pernah bergantung padanya |
| Prakiraan ≠ hujan nyata ("di luar cerah, di game badai") | label "prakiraan BMKG <jam>"; pilihan manual tetap ada |
| Data keluhan dev basi (HANDOFF §15: semua "Direspon" berumur 75–656 hari) | kelompok `umur` + utamakan terbaru; batas 8 posko; di prod perlu SP `_v3` berbatas umur (berkas SQL untuk Steven, di luar lingkup) |
| Orang membuat keluhan palsu demi loot | maks. 3 kejadian baru per laga, peti kecil; keputusan 6 bisa mematikan peti |
| Pelapor bisa dikenali dari kategori + lokasi | §3.5; keputusan 5 (a)/(b) menghapus lokasi nyata |
| Konflik gabung dengan `mode-dm` | P2+ menunggu; semua kait `main.js` satu baris dan berpenjaga `flood &&` |
| Jatah pemakaian | alur Q kecil (3 langkah); P bisa berhenti bersih di G1 |

## 11. Yang BELUM diverifikasi (apa adanya)

- Tidak ada yang dilihat di game atau dijalankan di peramban. Tampilan air, hujan, posko = rancangan di atas kertas.
- API BMKG: URL, bentuk respons, kode cuaca, kode `adm4`, batas laju, syarat atribusi — semuanya dari ingatan.
- Nama jenis keluhan di `M_ComplaintType` tidak diketahui (DB tidak disentuh); tabel kata kunci §3.3 adalah tebakan.
- Jumlah keluhan terbuka sekarang (angka 551/419 dari HANDOFF 9 Nov) dan mutu koordinatnya.
- Purwarupa peil memakai penyemaian kisi kasar dan `inArea` tanpa lubang batas; angka akhir `build_peil.mjs` bisa bergeser beberapa persen.
- Simulasi zona purwarupa = tiruan logika `zone.js` (1.500 rangkaian), bukan modul aslinya; aturan batas `Lbatas` dan ambang terima
  belum disimulasikan (hanya varian "terbaik dari 12" dan "tanpa bias").
- Semua angka kinerja, jumlah segitiga mesh air, ukuran berkas, laju rambat garis pantai.
- Apakah `vehicles.update` memeriksa kendaraan yang jauh; baris tepat `squadTick`, `draw` bot, dan gerbang tembak bot;
  apakah `col.roadSpot` cocok untuk menaruh posko. Eksekutor membaca kodenya dulu.
- Perilaku overlay jalan (stensil, tanpa kedalaman) terhadap mesh transparan di atasnya; interaksi dengan pasca-proses (kabut, AO).
- Apakah teks `loadStep(100, 'Siap');` dan pola suntik `__T` masih berlaku setelah fondasi mode masuk.
- Catatan vault Obsidian untuk proyek ini tidak ada (`~/ObsidianVaults/{ASRI,GWK,personal}` dicari: nihil).
- Rancangan mode baru sendiri belum dieksekusi; bentuk akhir `BR`/`M`/`env` bisa mengubah titik kait §4.2.

## 12. Templat paragraf HANDOFF (diisi integrator)

> **§5x. Zona banjir + Alam Sutera live (tanggal) — status: …, `?v=…`**
> - **Konsep**: banjir = pelengkap zona lingkaran. Muka air `L` naik menurut tabel `floodsim.js` × intensitas hujan; kedalaman =
>   `L − peil`. Peil sintetis dari jarak ke air (`tools/build_peil.mjs` → `web/data/alsut-peil.json`, kisi 16 m); peta tetap datar.
> - **Setelan**: `localStorage royale.cuaca` = `cerah` (bawaan, BR lama persis) | `live` | `gerimis` | `hujan` | `badai`.
> - **Jaminan**: `L ≤ persentil-30(peil lingkaran berikut) − 0,15`; lingkaran berikut lewat `zone.accept`. Hasil 10.000 rangkaian: …
> - **Efek**: mengarungi × 0,8/× 0,6; berenang ≥ 1,2 m; kendaraan mati 0,5/0,85/1,2 m (juga di jalan); bot …; loot tenggelam.
> - **Kait**: `zone.accept`; `ctx.floodS/floodD`; opsi `floodD/floodSoon` bot dan kendaraan; `audio.rainLevel`; ringkasan `cuaca`.
> - **Live**: `GET /api/game/live` (cuaca BMKG bila `BMKG_ADM4` diisi; kejadian tersamar dari `Hub`); cadangan
>   `web/data/alsut-live-cadangan.json`; privasi §3.5. Posko Tanggap … per laga; Titik Luapan untuk kategori `air`.
> - **BR tidak regresi**: N1 … N7 = … **Kinerja**: +… draw call, +… segitiga, median +… ms (hujan); `cerah` ±0.
> - **Diuji**: … **Belum diuji**: BMKG nyata, data keluhan prod, perangkat lain, laga penuh oleh manusia, …
> - **Menyimpang dari rancangan**: … **Kekurangan**: …
> - **Lembar**: `.wt/_shots/2026-11-30/banjir/gerbang/` + `penilaian.txt`. Catatan Steven: …
> - **Berikutnya**: DEM nyata; varian banjir sebagai pengganti zona; langit HDR mendung; posko di mode lain.

### Berkas paling penting untuk eksekutor
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/zone.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/main.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/player.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/bots.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/vehicles.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/map/water.js`, `collide.js`, `mapview.js`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/bff/cmd/server/main.go`, `bff/internal/complaints/{hub,repo}.go`
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/docs/rancangan/2026-11-30/mode-baru.md` (§4.3 kait `main.js`, §13)
