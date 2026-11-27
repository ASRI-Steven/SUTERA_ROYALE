## RINGKASAN
- Semua isi di bawah berasal dari pembacaan kode `14856da` dan JSON di `.wt/_shots/pintu/`; tidak ada yang saya jalankan. Mekanisme D8505 dan sebab kenaikan `unstick` masih dugaan dari kode, jadi Langkah 0 membuktikannya dulu.
- Akar `yield`: `shut` tidak pernah berhasil (`tutupKarenaDaun` 0 di 4 run). `doorClear` menolak juga bot di BELAKANG daun: kontak terjadi 0,42 m dari garis engsel, batasnya 0,45 m (`collide.js:265`), dan kotak celah `:262` memuat bot di samping kusen. Dari sisi busur penolakan itu benar, jadi di sana bot harus mengitari ujung daun.
- Pilihan: (b) `doorClear` tepat, lalu (a) kitari ujung daun, lalu (c) arah ayun menurut jalur pembuka dan busur kosong, ditambah (e) dua aturan lunak di `fitDoor`. (d) hanya cadangan. Nav sadar-daun saya tolak.
- D8505: aturan garis tengah daun di `crossed()`. Daun lebih tebal dan substep saya tolak (alasan di §1).
- 6 regresi celah sekat ternyata kode `2` (titik awal uji terhalang, 8 sisi), bukan jalan yang gagal. Diperbaiki dengan uji lorong ambang di `fitDoor`; `ghost` tetap 0 karena aturannya lunak.
- 5 commit + 1 cadangan. Hanya `collide.js` dan `bots.js`; `nav.js` dan `main.js` tidak disentuh.
- Dua ukuran baru di alat: `tindihDaun` (bot menindih daun terbuka yang tidak padat = "daun tembus" versi bot) dan `unstickDaun`. Sim memakai benih supaya main dan branch berangkat dari keadaan awal yang sama.
- Risiko terbesar: `yield` masih > 10 bila ujung buntu sering (cadangan R1/R2 disiapkan), dan `unstick ≤ 1,1×` sulit diputuskan dari 2 run karena main sendiri 96 vs 122 (aturan 3 sampai 5 pasang benih).
- Perubahan perilaku yang akan terlihat, tidak memblokir: bot menutup pintu yang menghalanginya (termasuk kamar mandi yang awalnya terbuka); sebagian pintu rumah hanya membuka ke luar; sebagian daun kamar mandi 75° atau engselnya dibalik.

## ISI BERKAS RANCANGAN — simpan ke `.wt/_plans/2026-11-27/pintu2.md`

# Pintu-2: bot dan daun pintu terbuka (27 Nov 2026)

Worktree `.wt/pintu2`, branch `wip/pintu2` dari `wip/pintu` `14856da`. Port 8855 (HTTP) / 9355 (API) / 9455 (Chrome). Nomor baris mengacu ke `14856da`. Yang diubah hanya `web/map/collide.js` dan `web/game/bots.js`; `nav.js` dan `main.js` tidak disentuh.

**Status bukti.** Rancangan ini disusun baca-saja. Angka berasal dari JSON di `.wt/_shots/pintu/`; mekanisme berasal dari pembacaan kode dan belum dijalankan. Butir bertanda (dugaan) dibuktikan dulu di Langkah 0.

**Istilah.** Sisi busur = sisi daun yang disapu saat menutup (arah celah). Sisi belakang = sisi sebaliknya (arah kusen). Ujung buntu = ujung bebas daun tidak bisa dikitari badan r 0,35.

## 0. Akar masalah per butir
**E3a, `yield` 54–127.**
- Fakta: `tutupKarenaDaun` 0 di keempat `lintas-br-*.json`, jadi `shut` di `leafBlock` (`bots.js:1662`) tidak pernah berhasil. `yieldRumah` 93 dari 96 dan 54 dari 54; 47 dan 31 pintu berbeda, pintu yang sama sampai 5 kali.
- Kode: `doorClear` (`collide.js:256`) menolak juga bot di sisi belakang.
  - Cakram ayun `:265` memakai batas samping `> −0,45`. Pusat badan yang menempel muka belakang daun berada 0,35 + 0,07 = 0,42 m dari garis engsel (tebal collider 0,07 m seluruhnya di sisi kusen, `leafFlat :116`). Selisih 3 cm, jadi dianggap di busur.
  - Kotak celah `:262` (`|u| < hw + 0,45` dan `v < T + 0,45`) memuat bot yang menyusur dinding di samping kusen (`|u| = hw + 0,42`, `v = T + 0,35`).
- Dari sisi busur penolakan itu benar: daun akan menabrak bot. Di sana bot butuh jalan memutar, bukan menutup.
- Akibatnya semua bot yang tertahan berakhir di `leafYield` pada 0,7 dtk (`bots.js:1663`).
- Mengapa bot menabrak daun: nav mengabaikan daun (`nav.js:156`) dan tarik-tali memakai uji yang sama (`:341`); titik paksa di celah hanya ±0,5 m (`:326–329`) sedangkan daun menjorok 0,85 m; `setDoor :278–279` selalu mengayun menjauhi pembuka, yaitu ke sisi yang dituju bot.

**E3b, `unstick` 122 / 149 / 154 / 260 vs main 96 / 122** (per 1 juta botFrame: 56 / 73 / 71 / 108 vs 45 / 53). Sebabnya dugaan dari kode:
- `leafT` dinolkan tiap frame yang bergerak ≥ 50 % niat (`bots.js:1660`). Bot yang meluncur atau bergetar di daun tidak pernah mencapai 0,25 / 0,7 dtk, lalu jatuh ke pengawas (`:1795`, `:1805`, `:1734`).
- `repath` (`:653`) dan titik lepas `unstick` (`:836–840`) memakai nav yang buta daun, jadi rute dan titik lepas yang sama menembus daun lagi.
- `macetDaun` main sendiri 198–214 (bot bertarung dekat pintu terbuka). Batas yang wajar adalah "≤ main", bukan 0.

**Regresi celah sekat (6).**
- Fakta: di `audit-pintu-c4.json` nilainya `2`, bukan `0`: `s2342[2]`, `s2542[2]`, `s3230[2]` dan `[7]`, `s3507[4]`, `s5295[0]`. Kode 2 = titik awal uji (1,0 m di depan tengah celah) terhalang. `sekat.uji` 27.792 → 27.784 dan `lolos` 27.679 → 27.671: 8 sisi hilang, tidak ada jalan yang dimulai lalu gagal.
- Yang terbukti: ada daun ≤ 0,40 m dari garis lurus mendekati celah. Yang belum terbukti: celahnya buntu.
- Kode: `leafFree :170–171` hanya menolak sampel daun ≤ 0,35 m dari poligon ambang (strip 0,12 m), jadi daun 0,8–1,3 m di depan celah lolos. Garis itu justru garis yang dipaksa nav (titik ±0,5 m searah normal celah).

**D8505.** Fakta: `T1.tembus` 1, `D8505 #3087 l1 dir1 s0.30 L0.35`, hanya pada langkah 0,35 m (3 potong). Dugaan: `step :614` menaruh sasaran tiap potongan pada garis ASAL, jadi badan yang sudah menempel daun mendapat sasaran di atau di dalam persegi 0,07 m; `crossed :589` membebaskan ruas yang titik awalnya sudah di dalam poligon. Begitu pusat berada di persegi daun (terjepit sekat 0,33 m, atau lewat cabang `d < 1e-7` di `:544`), keluar di sisi seberang dianggap sah.

## 1. Penilaian usulan
- **(b) `doorClear` tepat: DIPAKAI, paling dulu.** Perubahan terkecil dengan bukti terkuat. Juga memperbaiki F tutup pemain dari belakang daun dan dari samping kusen.
- **(a) Mengitari ujung daun: DIPAKAI, inti.** Satu-satunya jalan yang benar dari sisi busur. Dipicu oleh sentuhan + uji geometri, bukan oleh "gerak < 50 %", supaya luncuran dan getaran ikut tertangani.
- **(c) Arah ayun: DIPAKAI, diperluas.** Arah bawaan tetap menjauhi pembuka. Dibalik hanya bila arah bawaan memotong jalur pembuka atau busurnya berisi agen, dan arah lawannya bersih. Berlaku luas: di audit main 9.211 pintu punya dua arah (`arahDiuji` 22.977 dikurangi 13.766 pintu).
- **(e) `fitDoor`: DIPAKAI, dua aturan lunak.** S1 lorong ambang (uji lintasan, bukan jarak ke poligon) dan S2 ujung buntu. "Lunak" berarti: bila tidak ada susunan yang memenuhi, pakai hasil hotfix, bukan `ghost`. Jadi `ghost` tetap 0.
- **D8505: aturan garis tengah di `crossed()`.** Memaksakan kriteria T1 langsung di collider, berlaku untuk sebab apa pun, ±6 baris. Daun lebih tebal ditolak: menggeser collider dari visual > 4 cm, menyempitkan lorong, dan tidak menutup celah logika `:589`. Substep ditolak: mengubah rasa gerak semua benda. Aturan "celah sempit" di `fitDoor` saja ditolak: heuristik, tidak menutup celah logika.
- **(d) `shutChance`: CADANGAN.** Mengubah perilaku yang terlihat pemain dan menaikkan risiko `pintuMacet`. (b) sudah membuat bot menutup pintu yang menghalanginya.
- **Nav sadar-daun: DITOLAK.** Halaman nav di-cache, daun berubah saat jalur sudah dipakai (reaksi lokal tetap perlu), dan ujung buntu membuat A* gagal total.

## 2. Langkah dan titik commit
### Langkah 0 — alat dan angka dasar (tanpa commit; keluaran ke `.wt/_shots/pintu2/`)
1. `lintas_pintu2.js`, salinan `lintas_pintu.js`. Harus jalan di main, hotfix, dan pintu2, jadi hanya memakai keadaan publik + pengait bila ada. Tambahan:
   - `ARGS[2]` = benih: `Math.random` diganti PRNG berbenih tepat sebelum `G.startMatch()` (jalur pesawat, titik terjun, jarahan awal sama antarvarian);
   - semua hitungan juga per 1 juta `botFrames`;
   - `yield` dirinci: sisi (busur / belakang), ujung buntu (uji W1/W2 Langkah 4), pembuka (`ai.doorLast === D`), mode, kamar mandi;
   - `tutupDaun` (tutup berhasil saat `col.leafHit` terisi), `kitar` dan `kitarGagal` (dari `ai.leafGo`);
   - `unstickDaun`: unstick yang dalam 2 dtk sebelumnya pusat botnya ≤ 0,45 m dari garis daun pintu terbuka (geometri saja, supaya sebanding dengan main);
   - `tindihDaun`: episode pusat bot < 0,25 m dari garis daun pintu terbuka yang daunnya TIDAK padat; dirinci `yield` (≤ 2 dtk setelah yield), `tunda` (≤ 2 dtk setelah dibuka), lain. Ini ukuran langsung "bot menembus daun";
   - `gantiCepat` (pintu digerakkan lagi < 1,2 dtk) dan `bukaUlang3` (dibuka ≤ 3 dtk setelah ditutup), lewat pembungkus `col.setDoor`;
   - `daunLuar` (pintu rumah terbuka ber-`dir −1` di akhir) dan contoh `pintuMacet` (bot, pintu, mode).
2. Angka dasar dengan alat itu, 300 dtk, 99 bot Sulit, konfigurasi sama dengan `lintas-br-*.json`: main benih 1–3, hotfix benih 1–2.
3. `audit-pintu2-core.js` + `audit-pintu2.mjs`, salinan. Struktur `per` tidak diubah, supaya `audit-pintu-banding.py` dan `audit-pintu-main.json` tetap dipakai. Tambahan: `T1x` (5 % pintu: jarak awal 0,70 / 1,00 / 1,05 m × langkah 0,35 / 0,25 / 0,175 m), `T7` (uji `doorClear`, Langkah 3), statistik `fit` termasuk bit 16, jumlah pintu rumah `swing === 3` dan `maxA < 90°`.
4. Jejak D8505: cetak poligon padat ≤ 2,5 m dari pintu di kerangka pintu (u, v), lalu ulangi jalan yang gagal dan cetak per potongan: sasaran, hasil `resolve`, hasil `crossed`, `pipF` titik awal terhadap daun.
5. Enam celah regresi: cetak daun mana (pintu, rumah / kamar mandi, arah) yang ≤ 0,40 m dari titik awal, dan jarak garis daun ke garis lorong celah.

**Berhenti dan lapor** bila jejak D8505 menunjukkan penyeberangan yang titik awalnya di LUAR persegi daun tetapi lolos `crossed`. Itu akar lain dari dugaan.

### Langkah 1 — Commit 1 "Pintu-2: garis tengah daun tidak terseberangi (crossed)"
`collide.js crossed()` (`:567`), untuk `G.leaf`, setelah uji kotak dan `blocksAgent`: ruas (x0, y0) → (x1, y1) yang memotong garis tengah persegi daun (tengah `pts[0..1]`/`pts[6..7]` → tengah `pts[2..3]`/`pts[4..5]`) langsung `true`, tanpa pengecualian "titik awal di dalam". Tidak ada perubahan di `resolve` dan `step`.
Uji: audit Node. Harus: T1 tembus 0, T1x 0, T4 / T5 / sekat sama dengan `audit-pintu-c4.json`.

### Langkah 2 — Commit 2 "Pintu-2: fitDoor lorong ambang dan ujung buntu (aturan lunak)"
- `corr`: `Map` gedung → larik datar `[cx, cy, nx, ny, half, z, …]`. Diisi di `parts()` (`:381`, tiap `p.g1 > p.g0`: tengah celah, normal sekat, `half` = 0,06 + 1,0, `z0`) dan di `addDoor` (`:102`: tengah celah, normal pintu, `half` = T/2 + 1,2, z 0).
- `segD(…)`: jarak terdekat dua ruas, 0 bila berpotongan.
- `leafFree` mengembalikan 0 (aturan keras gagal: aturan sekarang, tidak diubah), 1 (keras lulus, lunak gagal), 2 (lulus semua). Aturan lunak per daun, dengan `c0 → c1` = garis tengah daun, `d` = arahnya, `n` = normal ke sisi belakang:
  - **S1 lorong ambang:** untuk tiap entri `corr` gedung `D.b` dengan `|z − D.z| < 1` dan tengahnya > 0,3 m dari tengah celah `D`: `segD(c0, c1, C − n·half, C + n·half) < 0,45` → gagal.
  - **S2 ujung buntu (hanya `!D.bath`):** titik keliling ujung `c1 + (d + n)·0,42`, `c1 + d·0,55`, `c1 + (d − n)·0,42`; titik kantong di belakang daun `c1 − d·0,2 + n·0,65` dan `c1 − d·0,2 + n·1,05`. "Bebas" = tidak di dalam dan tidak ≤ 0,35 m dari benda padat statis setinggi `D.z` (kandidat `lfP`, pohon). Gagal bila ada titik kantong yang bebas DAN ada titik keliling yang tidak bebas: daun memutus ruang yang bisa dipijak dan ujungnya tidak bisa dikitari. Kotak kandidat pintu rumah diperlebar ke ±1,5 m; kamar mandi tetap ±0,4 m (4.550 pintu di `resetDoors`).
- `fitDoor`: lintasan A menuntut nilai 2 dengan urutan lama (arah pada `maxA` → sudut 1,31 / 1,05 → engsel dibalik); arah bernilai < 2 dicoret selama masih ada arah bernilai 2. Bila A kosong: lintasan B = logika hotfix (nilai ≥ 1) dan `D.fit |= 16`. `ghost` hanya bila B gagal.
- Bila masih ada regresi sekat pada pintu kamar mandi berbit 16: coba arah ke dalam kamar mandi (`dir +1`) untuk pintu itu saja bila nilainya 2. Kalau tetap ada, laporkan sebagai sisa; jangan `ghost`.

Uji: audit Node + `audit-pintu-banding.py`, `pintu_fitweb.js`, `pintu_bench.js`.

### Langkah 3 — Commit 3 "Pintu-2: doorClear menurut sektor ayun; bot menutup dari belakang daun"
- `sectorHit(D, dir, u, v)`: `sv = dir > 0 ? v − T : −v`, `sh = sv + T/2`; per daun `p = l === 0 ? u + hw : hw − u`.
  - `sh·cos(maxA) − p·sin(maxA) ≥ 0,40` → daun ini dilewati (agen di sisi belakang; daun menjauh saat menutup).
  - Selain itu uji lama: `sv > −0,45 && p > −0,45 && hypot(p, max(sv, 0)) < lw + 0,15 + (bath ? 0,1 : 0,45)`.
- `doorClear`: uji celah menjadi jarak Euclid `hypot(max(|u| − hw, 0), max(−v, v − T, 0)) < 0,45`; lalu `D.open && sectorHit(D, D.dir, u, v)`.
- Getter baru `leafPoly` (poligon daun yang terakhir mendorong); `leafHit` tetap.
- `bots.js`: `doorBusy(b, D, now, cover, leaf)`; klausa "ia sendiri berjalan ke pintu" (`:1405`) dilewati bila `leaf`. Di `leafBlock`, `shut` hanya bila `!doorBusy(b, LD, now, false, true)`.
- `T7` (5 % pintu, tiap arah, agen tiruan): menempel muka belakang di tengah daun → tutup berhasil; cerminnya di sisi busur → ditolak; di celah → ditolak; di samping kusen menempel dinding → berhasil; di sumbu daun 0,36 m dari ujung → ditolak.

Uji: audit (T7, T5) + sim benih 1–2. Harapan: `tutupDaun` > 0 dan `yield` sisi belakang hilang.

### Langkah 4 — Commit 4 "Pintu-2: bot mengitari ujung daun"
Kerangka daun dari `G = col.leafPoly`: `P0 = pts[0..1]`, `d` = satuan `pts[2..3] − P0`, panjang `L`, `n` = satuan `pts[6..7] − P0`, `c1` = tengah `pts[2..3]`/`pts[4..5]`. `ob = (bot − P0)·n − 0,035`; `ot` sama untuk sasaran `(tx, ty)`.
- **Terpotong** = `ob·ot < 0` dan titik potong ruas bot → sasaran dengan garis daun berada di `k < L + 0,3` (k dari P0 searah d).
- `leafT` bertambah hanya pada frame "ada `leafPoly` dan terpotong"; selain itu 0. Tidak lagi melihat `moved`. `leafBlock` dipanggil dengan `navMove` yang sudah final (`navMove && tx !== null`).
- Saat `leafT > 0,12`:
  1. Bukan `navMove`: mode `fight` + `engage` → `a.strafe = −a.strafe`. Selesai.
  2. Sisi belakang (`ob > 0`) dan `!doorBusy(…, true)` → `shut`; berhasil → `a.doorAt = now`.
  3. Kitari: `W1 = c1 + (d + n·s)·0,42`, `W2 = c1 + (d − n·s)·0,42`, `s = sign(ob)`. Sah bila `!col.blocked(W, 0,3, z)` untuk keduanya, `nav.segFree(bot → W1, 0,2, lv)`, `nav.segFree(W1 → W2, 0,25, lv)`, dan pintu ini bukan `a.leafFail` dalam 3 dtk terakhir. Sah → `a.leafGo = { D, pts: [W1, W2], i: 0, until: now + 2,5 }`.
  4. Tidak sah (ujung buntu): tunggu; `leafT > 0,7` → `col.leafYield(D, now)`. Ini jalan terakhir, sama dengan hotfix.
- `steer`: selama `a.leafGo`, sasaran frame = titik `leafGo`, dipasang sebelum cabang `dodge` (`:1767`); titik tercapai pada < 0,3 m. `leafGo` dibuang bila selesai, pintu tertutup, daun tidak padat, atau `abandon()`. Lewat waktu atau `stuckT > 0,5` → dibuang dan `a.leafFail = { D, t: now }`.
- `doorTick`, `leafYield`, `doorThink`, `unstick` tidak diubah.

Uji: sim benih 1–2.

### Langkah 5 — Commit 5 "Pintu-2: arah ayun menurut jalur pembuka dan busur kosong"
- `setDoor(D, open, agents, now, opener, path)`; `path` = larik datar ≤ 3 titik berikutnya.
- `leafCut(D, dir, x, y, path)`: garis patah dari pembuka lewat `path`, dipotong di 5 m; `true` bila ada ruas dengan `segD` ke garis tengah daun `leafFlat(D, l, dir, D.maxA)` < 0,42.
- `swingFree(D, dir, agents)`: tidak ada agen hidup di darat dengan `sectorHit(D, dir, u, v)`.
- `buruk(dir) = leafCut(…) || !swingFree(…)`. Untuk `D.swing === 3` dengan `opener`: arah bawaan dipakai kecuali `buruk(bawaan) && !buruk(lawan)`.
- `bots.js :1779`: kirim `agents` dan `path` = `[tx, ty]` + dua titik `a.nav.pts` berikutnya bila `kind === 'local'`. Pemain tidak mengirim `path`.

Uji: sim benih 1–2. **Revert commit ini** bila `kitar` oleh pembuka tidak turun ≥ 50 % atau ada kriteria yang memburuk.

### Langkah 6 — verifikasi akhir (tanpa commit)
Sim benih 3 + satu run hambatan, audit web, kinerja, `pintu_input.js`, asap, lembar. Laporan ke integrator: hash tiap commit, tabel main / hotfix / pintu2 per kriteria, daftar pintu berbit 16, hal yang TIDAK diuji.

### Commit 6 (cadangan, hanya bila §3 belum lulus): lihat §5.

## 3. Kriteria lulus
| # | Ukuran | Batas |
|---|---|---|
| K1 | `yield` | ≤ 10 per 300 dtk di SETIAP run |
| K2 | `unstick` per 1 juta botFrame | rata-rata ≤ 1,10 × main (aturan pasangan, §4) |
| K3 | `unstickDaun` | ≤ rata-rata main + 3 per run |
| K4 | `lintas.daun` | 0 di setiap run, termasuk run hambatan |
| K5 | `macetDaun` per 1 juta botFrame, `macetDaunEp` | ≤ rata-rata main |
| K6 | `tindihDaun` | ≤ 0,25 × hotfix, dengan rinciannya |
| K7 | `pintuMacet`; `diam.persen`; `gantiCepat`, `bukaUlang3` | 0 episode; ≤ main + 0,3; ≤ main + 3 |
| K8 | Audit | T1 dan T1x tembus 0 (D8505 termasuk); `regresiSekat` 0; `regresiCelah` 0 dan celah lolos = main; T5 0; `menimpa` 0; `ghost` 0; T7 lulus |
| K9 | Tetap lulus | `pintu_input.js` sama dengan `input-c4.json`; asap 0 galat; `audit-bangunan` `tembus` dan `pintuTerhalang` tidak lebih buruk dari main |
| K10 | Kinerja vs hotfix, sesi yang sama | `resolveMedian` ≤ 1,02×; `botsUpdateMs` rata-rata ≤ 1,05×; `resetDoors` pertama median ≤ 1,1× dan ≤ 85 ms; `fitSemuaRumahMs` ≤ 3× (biaya sekali per pintu) |

## 4. Cara ukur
- Satu Chrome; `park` saat diam. Server bergantian di 8855: main = `web/` checkout utama (`b6b7f36`), hotfix = `.wt/pintu/web`, pintu2 = `.wt/pintu2/web`. Ketiganya bersih saat rancangan ini dibuat. Muat ulang halaman + `setup.js` tiap run.
- Sim: `cdp run lintas_pintu2.js 300 0 <benih>`; run hambatan `… 300 1 1`. Simpan `lintas2-<varian>-s<benih>.json`.
- Aturan pasangan K2: 3 benih per varian. Rasio rata-rata ≤ 1,10 → lulus. Rasio 1,10–1,25 → tambah benih 4 dan 5 untuk main dan pintu2, putuskan dari 5 pasang. Selain itu gagal. `unstickDaun` selalu dilaporkan di sampingnya.
- Audit: `node audit-pintu2.mjs …` (argumen sama dengan `audit-pintu.mjs`), lalu `python3 audit-pintu-banding.py audit-pintu-main.json <hasil>`. Versi web lewat `pintu_audit_web.sh` (dengan envprops) sekali di akhir.
- Kinerja: `pintu_bench.js` dan `pintu_fitweb.js`, 3 halaman segar per varian (hotfix dan pintu2), ambil median. `botsUpdateMs` dari run sim.
- Tetap lulus: `pintu_input.js`; `asap_pintu2.sh` (salinan `asap_pintu.sh`, port 8855/9355/9455, ditambah F tutup dari belakang daun harus berhasil); `audit-bangunan.mjs`.
- Lembar: `pintu_lembar.js` untuk satu pintu dari tiap jenis perubahan yang muncul (arah dicoret, 75°, engsel dibalik). Dilihat sendiri: garis merah collider berimpit dengan daun.

## 5. Risiko dan cadangan
- **`yield` masih > 10** (ujung buntu lebih sering dari perkiraan). Lihat rinciannya, lalu berurutan: (R1) "mundur lalu tutup" untuk sisi busur: titik `tengah celah + n·dir·(T/2 + lw + 0,9)`, sampai di sana `shut`; (R2) usulan (d): `shutChance` keluar 0,25 → 0,6. Masing-masing commit sendiri + 2 run.
- **Lingkaran buka-tutup akibat (b).** Dijaga `doorBusy` (≥ 1,2 dtk sejak pintu bergerak, rekan di seberang, jalur sendiri lewat pintu itu) dan diukur `gantiCepat` / `bukaUlang3`. Bila lewat batas: tutup dari belakang hanya bila pintu diam ≥ 3 dtk.
- **S1/S2 mencoret terlalu banyak** (daun ke luar bertambah, menahan kendaraan). Laporkan jumlahnya. Bila arah ke dalam dicoret di > 3 % pintu rumah: S2 dipersempit ke "titik `c1 + d·0,55` terhalang" saja. Bila tetap: S2 dibuang, S1 tetap.
- **Engsel dibalik belum pernah terpakai di data nyata** (`engselDibalik` 0 di hotfix). Bila S1 memunculkannya: wajib satu lembar dan T1/T4/T5 pintu itu lulus. Kalau tidak: balik engsel dimatikan untuk aturan lunak.
- **(c) menambah daun di luar rumah.** Ukur `daunLuar`. Bila > 1,5 × hotfix: (c) dipersempit ke "busur berisi agen" saja, atau di-revert.
- **Bot tampak membentur daun sebelum berbelok** (pemicunya sentuhan). Poles opsional setelah kriteria lulus: uji "terpotong" terhadap daun `a.doorLast` tanpa menunggu sentuhan. Tidak wajib.
- **K2 gagal karena derau.** Pakai aturan 5 pasang + `unstickDaun`. Jangan menyetel ambang sampai angkanya lulus.
- **Aturan garis tengah menahan badan di muka daun** pada kasus tepi. Tidak menembus; pantau lewat `pintu_input.js` dan asap.

## 6. Tidak dikerjakan
- Daun ke luar menahan kendaraan (`vehicles.js` memakai `col.resolve`): tetap.
- F tutup pemain di sisi busur tetap ditolak (benar secara fisik). Dari belakang daun dan samping kusen kini bisa (efek (b)).
- Celah `crossed :589` untuk poligon tipis bukan daun. Dugaan saya terkait `lintas 1 sekat/lain` #4418 pada dt 0,05 yang sama di `audit-bangunan-main.json` dan `-c2.json`. Dicatat untuk integrator, tidak diubah.
- `unstick` sendiri (mundur ke titik acak) tidak dirombak; hanya pemicunya dari daun yang dihilangkan.

Aturan eksekutor: commit hanya di `wip/pintu2`; tidak merge/push, tidak `?v=`, tidak `HANDOFF.md`; pengait uji hanya di `.wt/_tools`; `node --check` tiap berkas yang diubah; matikan server dan daemon setelah selesai.

## 7. Templat paragraf HANDOFF (diisi integrator setelah gabung)
> **§<N>. Pintu-2 — bot dan daun pintu terbuka (27 Nov) — <status gabung>, `?v=<cap>`.**
> Lanjutan hotfix pintu (§<N−1>). Akar: `doorClear` menolak bot di belakang daun (kontak 0,42 m, batas 0,45 m), sehingga bot yang tertahan selalu memakai `leafYield` dan terlihat menembus daun. Kini: `doorClear` memakai sektor ayun yang tepat (`sectorHit`); bot menutup pintu dari belakang daun, atau mengitari ujung daun (`bots.js leafBlock`, `ai.leafGo`); `setDoor` memilih arah ayun yang tidak memotong jalur pembuka dan busurnya kosong; `fitDoor` punya dua aturan lunak (lorong ambang `corr`, ujung buntu): arah dicoret <n>, sudut dikurangi <n>, engsel dibalik <n>, aturan lunak dilanggar <n>, `ghost` <0>; `crossed()` melarang garis tengah daun terseberangi (D8505).
> **Diuji:** bot 99 Sulit 300 dtk × <n> benih vs main: `yield` <…> (hotfix 54–127), `unstick` per 1 juta botFrame <…> vs <…>, `unstickDaun` <…> vs <…>, `tindihDaun` <…> (hotfix <…>), `macetDaun` <…> vs <…>, `lintas.daun` <0>; audit <…> pintu: daun tembus <0>/<…>, `regresiSekat` <0>, celah lolos <…>/<…>; kinerja vs hotfix: `resolve` <…>, `bots.update` <…>, `resetDoors` <…> ms; uji asap 0 galat.
> **Belum diuji:** <ponsel/Hemat, pertandingan penuh, …>.
> **Kekurangan:** daun ke luar menahan kendaraan; F tutup ditolak saat pemain di busur; <sisa yield di ujung buntu>; <pintu berbit 16>; <lain>.

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/pintu2/web/map/collide.js (`leafFree` :154, `fitTry` :188, `fitDoor` :197, `doorClear` :256, `setDoor` :272, `parts()` :378, `resolve` :525, `crossed` :567, ekspor :891)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/pintu2/web/game/bots.js (`abandon` :805, `unstick` :821, `doorBusy` :1392, `leafBlock` :1658, `steer` :1665, buka pintu :1779, pemanggilan `leafBlock` :1783)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/pintu2/web/game/nav.js (rujukan saja, tidak diubah: `fineHit` :156, titik celah :322–331, tarik-tali :341, `segFree` :167)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/lintas_pintu.js (disalin menjadi `lintas_pintu2.js`)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/audit-pintu-core.js (disalin menjadi `audit-pintu2-core.js`; `audit-pintu-banding.py` dan `.wt/_shots/pintu/audit-pintu-main.json` dipakai apa adanya)