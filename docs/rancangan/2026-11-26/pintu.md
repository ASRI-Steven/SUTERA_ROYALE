## RINGKASAN
- **Akar masalah (dari pembacaan kode, belum dijalankan — saya baca-saja):** `collide.js setDoor` hanya mengubah poligon CELAH (`polys[D.pi].h = −∞` saat terbuka). Daun terbuka hanya ada sebagai InstancedMesh di `interiors.js leafPose`; tidak ada poligon di posisi daun, jadi badan, peluru, dan kamera menembusnya. Berlaku untuk 9.384 pintu rumah dan 4.550 pintu kamar mandi (yang terakhir terbuka sejak awal pertandingan).
- **Perbaikan:** satu poligon tipis (0,07 m) per daun per arah ayun yang diizinkan, dibuat saat dunia dibangun, dinyalakan/dimatikan lewat `h` (pola yang sama dengan poligon celah). Gerak, peluru, `los`, dan kamera ikut otomatis tanpa cabang baru, sehingga daun terbuka menahan peluru sama seperti daun tertutup.
- **Transisi:** daun baru menjadi padat setelah animasi 0,3 dtk selesai DAN tidak ada agen di tempatnya (`pending` + `col.doorTick`). Tidak ada yang terjepit atau terlempar.
- **Bot:** nav tetap mengabaikan daun (1 baris di `nav.js`, wajib karena `fineHit` membaca `P.h` langsung sementara halamannya di-cache). Bot yang tertahan daun menutup pintunya; kalau ditolak, daun "mengalah" sebentar (`leafYield`).
- **Risiko utama:** (1) daun pintu kamar mandi yang terbuka kini menghalangi lorong sempit di dalam rumah; (2) pintu bersudut buka < 90° menyempitkan celah (dua daun 55° pada lebar 1,7 m menyisakan ±0,72 m), ditangani `fitDoor` dengan syarat celah ≥ 0,80 m; (3) jumlah poligon naik (perkiraan saya 20–35 ribu, harus diukur); (4) daun yang berayun ke luar menahan mobil di dekat rumah.
- **Pertanyaan yang MEMBLOKIR untuk Steven:** tidak ada. Tidak memblokir: daun tertutup sekarang menahan peluru sepenuhnya, jadi daun terbuka dibuat sama; kalau ia ingin pintu kayu tembus peluru, itu pekerjaan terpisah.
- **Berkas di luar alur sendiri:** tidak ada. Yang disentuh hanya `collide.js`, `nav.js` (1 baris), `bots.js` (`steer`), `main.js` (1 baris); tidak ada yang milik alur Kostum/Senjata/Skin.

## ISI BERKAS RANCANGAN — simpan ke `.wt/_plans/2026-11-26/pintu.md`

# Hotfix pintu: daun terbuka ber-collider (26 Nov 2026)

Laporan Steven: "pintu kalo kebuka gw masih bisa tembusin, masih bug". Worktree `.wt/pintu`, branch `wip/pintu` dari main `b6b7f36`. Port 8854 (HTTP) / 9354 (API) / 9454 (Chrome). Nomor baris di bawah mengacu ke `b6b7f36`.

## 0. Temuan dari kode (belum dijalankan; buktikan di langkah A)
- `web/map/collide.js:102 addDoor`, `:115 addBathDoor`: satu poligon per pintu, yaitu CELAH setebal dinding. `setDoor` (`:174`) dan `resetDoors` (`:188`) hanya mengubah `polys[D.pi].h`. Tidak ada poligon untuk daun terbuka.
- Daun visual (`web/map/interiors.js:1697 leafPose`): engsel di `(D.ax + D.ux·s, D.ay + D.uy·s) + n·T/2` dengan `s = 0` (daun 0) atau `D.w` (daun 1); sudut `D.dir · D.maxA`; panjang `lw = D.w / D.leaves`; tebal 0,045 (+ panel 0,012 tiap sisi); tinggi 2,15.
- `resolve/crossed/blocked/ray/solidAt` membaca `G.h` dan `G.z0` langsung, jadi poligon ber-`h = −∞` diabaikan semuanya.
- `web/game/nav.js:156 fineHit` melewati `P.door` tetapi membaca `P.h` langsung, sedangkan `pages` di-cache. Nav juga membuang SEMUA cache bila `col.polys.length` berubah (`:168`). Akibatnya: jumlah poligon harus tetap seumur dunia, dan nav harus melewati poligon daun.
- `inBuilding` (`:748`) menerima poligon `z0 === 0` tanpa melihat `h`. Poligon daun yang berayun ke luar tapak tidak boleh ber-`z0 = 0`.
- `planSwing` (`interiors.js:396`) sudah menentukan `d.swing` (bit 1 ke dalam, bit 2 ke luar) dan `d.maxA` (90°, atau 75°/55° bila dua arah terhalang). Pintu kamar mandi: `swing 2`, satu daun, engsel di `g1`, terbuka sejak awal.
- Lobi menara: `glassdoor` (`interiors.js:909`) adalah perabot padat 0,95 × 0,06 m di kiri-kanan bukaan 4 m. Ruko/mal tanpa daun.

## A. Reproduksi dulu (headless, di `.wt/pintu` yang masih sama dengan main; tanpa commit)
Siapkan server, `cdpd`, dan `setup.js` sesuai `.wt/_tools/README.md`. Tulis `.wt/_tools/pintu_repro.js` (dijalankan dengan `cdp run`). Simpan hasil JSON ke `.wt/_shots/pintu/repro-main.json`.
1. Pilih contoh dari `G.col.doors`: (i) pintu rumah 2 daun dengan `swing & 1`; (ii) pintu rumah 1 daun (`w < 1.3`); (iii) pintu dengan `maxA < 1.57`, bila ada; (iv) pintu kamar mandi lantai dasar; (v) pintu kamar mandi lantai atas (`D.z > 1`); (vi) dua pintu rumah #463.
2. Per contoh, `col.setDoor(D, true)`, lalu uji collider murni dengan `col.step` berulang (r 0,32 dan 0,35; panjang langkah 0,05 / 0,15 / 0,35 m; tinggi `D.z`):
   - **T1 daun:** tegak lurus menembus daun di 0,3 m dari engsel, di tengah, dan di `lw − 0,15`, dari dua sisi. Di main diharapkan 100 % tembus.
   - **T2 kusen:** dari luar menuju dinding di `u = ±(hw + 0,3)`, dan menyerong 60° lewat sudut kusen. Harus tertahan.
   - **T3 sisi engsel:** dari balik daun menyusur dinding ke arah celah.
   - **T4 celah:** dari `v = −1,2` ke `T + 1,2` di `u = 0`. Harus lolos.
   - **T5 tertutup:** `setDoor(D, false)`, lalu T4 dari dua sisi. Harus tertahan.
   - **T6 peluru/pandangan:** `col.los` melintang daun pada tinggi 1,2. Di main `true`.
3. Uji lewat masukan nyata: `__T.drop` 1,2 m di samping daun, tekan `KeyW` 120 frame menghadap daun (normal, lalu dengan hambatan 45 ms). Catat apakah pemain menyeberang.
4. Pintu kaca lobi: T1 pada tiap `glassdoor` di 3 menara, dan T4 pada bukaan di antaranya (lebar bebas ≥ 2 m).
5. Sinkron keadaan: tekan F buka lalu F tutup. Periksa `polys[D.pi].h === D.H2`, `D.t` menuju 0, dan T5.
6. **Bila T1 di main TIDAK tembus, atau T2/T3/T5 tembus: BERHENTI dan laporkan ke integrator.** Akar masalahnya berarti lain dari dugaan.
7. Angka dasar main untuk perbandingan:
   - `node .wt/_tools/audit-bangunan.mjs <web> <three>` (kategori `pintu`, `tembus`, `pintuTerhalang`);
   - `cdp run lintas.js 300` dua kali (99 bot Sulit): `lintas`, `diam`, `pintuMacet`, `ms`;
   - `col.polys.length`;
   - mikrobench 200.000 × `col.resolve` di titik acak dalam 50 rumah.

## B. Perbaikan (`web/map/collide.js`, kecuali disebut lain)
**B1. Poligon daun.** Fungsi `leafFlat(D, l, dir, a)` di kerangka pintu (`u` sepanjang `D.ux` dari `D.x`; `v` sepanjang `n` dari muka luar):
- `hw = D.w/2`; daun 0: `hu = −hw, du = +1`; daun 1: `hu = +hw, du = −1`;
- engsel `E = (hu, T/2)`; arah daun `d = (du·cos a, dir·sin a)`; sisi kusen `p = (−du·sin a, dir·cos a)`;
- persegi = `E + d·[r0, lw] + p·[0, 0.07]`, dengan `r0 = (T/2)/sin a`.
- Maksudnya: mulai dari muka dinding (tidak menumpuk dinding) dan seluruh tebalnya di sisi kusen, sehingga celah tidak menyempit pada 90°.

Di akhir `addDoor` / `addBathDoor`, untuk tiap daun dan tiap arah di `D.swing`: `addPoly(leafFlat(...), −Infinity, H.i, 1, D.z + 0.02, { leaf: D })`. Simpan indeksnya di `D.lp = { '1': [...], '-1': [...] }`.
- `z0 = D.z + 0.02` supaya `inBuilding` tidak terpancing.
- Tinggi nyala `D.H2` (rumah 2,2; kamar mandi `z + 2,1`).
- Jumlah poligon tetap seumur dunia, jadi cache nav aman.

**B2. Nyala/mati.**
- `leafSolid(D, on)`: mengatur `h` poligon `D.lp[D.dir]` menjadi `D.H2` atau `−∞`; arah lain selalu `−∞`.
- `setDoor(open)`: setelah `D.dir` ditetapkan, panggil `fitDoor(D)` (B4), lalu masukkan `D` ke `pending` (BELUM padat).
- `setDoor(close)`: `leafSolid(D, false)`, hapus dari `pending`.
- `resetDoors`: semua daun mati; untuk `open0` (kamar mandi) jalankan `fitDoor`, lalu langsung padat (semua agen masih di pesawat); `pending.clear()`.

**B3. Transisi tanpa jepit.** `doorTick(agents, now)` diekspor dan dipanggil sekali per frame di `web/game/main.js`, tepat sebelum `bots.update` (`:924`). Itu satu baris; `pending` biasanya kosong.
- `D` di `pending` menjadi padat bila `now − D.at ≥ 0,3` DAN tidak ada agen hidup di darat (`|pos.y − D.z| < 1,5`) yang pusatnya < 0,40 m dari persegi daun.
- `leafYield(D, now)`: `leafSolid(D, false)`, `D.at = now`, masuk `pending` lagi.
- Menutup tetap dijaga `doorClear` (tidak diubah).
- Akibat: pembuka yang berdiri di busur (pintu yang hanya berayun ke arahnya) tidak didorong; daun memadat setelah ia menyingkir.

**B4. Daun menimpa benda padat (#463 dll).** `fitDoor(D)` malas: sekali per pintu (`D.fit = 1`), dijalankan saat pertama dibuka, sehingga `addObstacles` dari envprops sudah masuk.
- `leafFree(dir, a)`: titik sampel tiap 0,15 m di garis tengah persegi daun.
  - Tidak boleh berada di dalam poligon lain yang `blocksAgent` pada `D.z` (bukan `.door`/`.leaf` milik `D`).
  - Tidak boleh < 0,35 m dari poligon AMBANG pintu lain di gedung yang sama (poligon `b === D.b` dengan `z0` di `[D.z + 2,0, D.z + 2,3]` yang tidak memuat titik tengah `D`). Ini mencegah daun menutup celah pintu atau sekat lain.
- Urutan:
  1. Tiap arah di `D.swing` pada `D.maxA`; arah yang gagal dicoret dari `D.swing`.
  2. Bila habis: sudut 1,31 lalu 1,05 rad (arah ke dalam; kamar mandi ke luar), syaratnya `leafFree` DAN lebar bebas ≥ 0,80 m. Lebar bebas: satu daun = jarak ujung daun ke kusen seberang; dua daun = `w − 2·cos a·lw`. Poligon `D.lp` ditulis ulang di tempat (`pts` + bbox; sel tetap karena bbox mengecil di dalam bbox 90°: verifikasi, kalau tidak, daftarkan `span` gabungan sejak awal). `D.maxA` diubah; `leafPose` membacanya sendiri.
  3. Hanya bila langkah 1–2 masih menyisakan pintu DAN pintunya satu daun: balik engsel (`ax, ay` ke ujung lain, `ux, uy` dinegasikan; pola yang sudah dipakai `addBathDoor`), ulangi 1–2.
  4. Sisanya `D.ghost = 1`: tanpa collider daun (perilaku lama), dicatat audit.
- Pintu ber-`maxA < 90°` dari `planSwing` juga melewati syarat lebar ≥ 0,80 m; yang gagal masuk langkah 3–4.

**B5. Peluru dan pandangan.** Tidak ada kode tambahan: `ray/los/solidAt` otomatis menahan pada poligon daun (0,02..2,2 m), sama dengan daun tertutup. Granat (`nades.js`, memakai `col.ray`), kamera orang ketiga, dan `p.tuck` ikut.

**B6. Ekspor.** Tambah `doorTick`, `leafYield`, dan getter `leafHit`. `leafHit` adalah variabel modul yang di-`null`-kan di awal `step()` dan diisi di `resolve` pada cabang dorong (`touched = true`) bila `G.leaf`. Cabang itu hanya jalan saat benar-benar menyentuh, jadi jalur panas tidak berubah.

## C. Nav dan bot
- `web/game/nav.js:156`: `if (P.door || P.leaf) continue;`. Nav menganggap daun tidak ada; tanpa ini halaman yang di-cache saat pintu terbuka salah selamanya.
- `web/game/bots.js steer`, setelah `col.step` (`:1773`): `const LD = col.leafHit`.
  - Bila `LD`, bot berniat jalan (`hypot(mx, my) > 1`), dan `moved < 0,5 × niat`: `a.leafT += dt`. Selain itu `a.leafT = 0`.
  - `a.leafT > 0,25`: `shut(b, LD, now)`. Ini menutup pintu yang menghalangi, tanpa `doorBusy`; `doorClear` tetap berlaku, jadi bot di ambang tidak menutup pintu ke dirinya sendiri. Berhasil: `a.doorAt = now`.
  - Ditolak dan `a.leafT > 0,7`: `col.leafYield(LD, now)`, `a.leafT = 0`. Angka ini di bawah ambang `stuckT` 1,2 dtk, jadi `repath/unstick` tidak terpicu.
- Cabang `:1893` (`col.step` kedua): periksa konteksnya. Bila itu gerak darat, pakai penanganan yang sama lewat satu fungsi kecil.
- `doorThink`, `doorAhead`, `doorClear`: tidak diubah.
- `player.js`: tidak diubah. Pemain menutup dengan F (`doorNear` 1,9 m dari tengah celah).

## D. Biaya kinerja (ukur, bandingkan dengan angka A7)
- Poligon tambahan = Σ daun × arah yang diizinkan. Perkiraan saya 20–35 ribu; laporkan angka pasti dan `col.polys.length` sebelum/sesudah.
- Indeks spasial: sel 24 m yang sama (`span`); tidak ada struktur baru. `doorCells` tidak berubah. `pending` ≤ puluhan.
- Batas:
  - mikrobench `resolve` ≤ +10 %;
  - `bots.update` rata-rata ms/frame ≤ +5 %;
  - `createCollider` ≤ +60 ms;
  - `resetDoors` (4.550 `fitDoor`) ≤ 80 ms. Bila lewat, jalankan `fitDoor` kamar mandi saat rumahnya pertama didekati (`doorNear`), bukan di `resetDoors`.
- Bila poligon > 40 ribu atau `resolve` > +10 %: satu poligon per daun dengan bbox gabungan dua arah dan `pts` ditulis ulang di `setDoor`.

## E. Kriteria lulus (semua angka masuk laporan)
1. **Audit semua pintu:** `.wt/_tools/audit-pintu.mjs` (Node, turunan `audit-bangunan.mjs`), 13.934 pintu, tiap arah yang diizinkan:
   - T1 daun terbuka menahan: tembus = 0, kecuali `ghost`;
   - T4 celah lolos untuk r 0,35 dengan SEMUA daun di rumah itu terbuka (keadaan terburuk): 100 % dari pintu yang lolos di main; daftar regresi kosong;
   - celah sekat tanpa daun tetap lolos: sama dengan main;
   - T5 tertutup menahan: tembus = 0;
   - daun menimpa benda padat = 0;
   - `ghost` ≤ 5, didaftar per rumah (termasuk nasib #463);
   - jumlah pintu yang sudutnya dikurangi / arahnya dicoret / engselnya dibalik dilaporkan.
2. `audit-bangunan.mjs`: kategori `tembus` dan `pintuTerhalang` tidak lebih buruk dari main.
3. **Simulasi bot:** salinan `lintas.js` (tambah jenis `daun`, hitungan `tutupKarenaDaun`, `yield`, dan `macetDaun` = `stuckT > 0,8` dalam 1,2 m dari daun terbuka), 99 bot Sulit, 300 dtk, dua kali, dibanding main:
   - `lintas.daun = 0`;
   - `diam` ≤ main + 0,3 poin persen;
   - `pintuMacet` ≤ main;
   - `macetDaun = 0`;
   - `yield` ≤ 10 per 300 dtk;
   - jumlah `unstick` ≤ 1,1 × main.
4. **Masukan nyata (A3):** pemain tidak menyeberangi daun pada 120 frame, normal maupun dengan hambatan 45 ms; berdiri di busur lalu F buka: perpindahan paksa pemain < 0,05 m; T6 `los` melintang daun = `false`; A4 lobi tidak berubah.
5. **Uji asap:** salinan `asap.sh` dengan port 8854/9354/9454, ditambah F buka → masuk → F tutup → kamar mandi: 0 galat di `__LOGS`. `node --check` untuk tiap berkas yang diubah.
6. Satu lembar kontak (4 gambar: daun 2 daun, 1 daun, kamar mandi, pintu bersudut dikurangi) di `.wt/_shots/pintu/`, dilihat sendiri: visual daun berimpit dengan collider (selisih ≤ 4 cm).

## F. Urutan dan titik commit (hotfix digabung PALING DULU)
0. Langkah A (reproduksi + angka dasar). Tanpa commit. Berhenti bila A6 terpenuhi.
1. **Commit 1** "Pintu: daun terbuka ber-collider (B1–B3, B5–B6) + nav melewati daun": `collide.js`, `nav.js` (1 baris), `main.js` (1 baris). Uji: T1–T6 pada contoh, E4.
2. **Commit 2** "Pintu: fitDoor — arah/sudut/engsel daun yang menimpa benda padat (B4)": `collide.js`. Uji: E1, E2.
3. **Commit 3** "Bot: menutup / melewati daun yang menghalangi (C)": `bots.js`. Uji: E3.
4. Ukur D. Bila ada batas yang lewat: **Commit 4** perbaikan kinerja. Lalu E5, E6.
5. Laporan akhir ke integrator: hash tiap commit, tabel angka main vs branch, daftar `ghost`, hal yang TIDAK diuji.

Aturan eksekutor: tidak mengubah `?v=` dan `HANDOFF.md`; tidak menyentuh `skins.js`, `weapons.js`, `rig.js`, `shapefx/skinfx/fxlib`, `tools/blender/*`; pengait uji hanya di `.wt/_tools`; satu Chrome, `park` saat diam, matikan server dan daemon setelah selesai; tanpa DB.

## G. Risiko dan batas yang diketahui
- Daun kamar mandi (terbuka sejak awal) menonjol 0,9 m ke ruangan. Pemain bisa tertahan sampai menekan F; bot menutupnya saat lewat. Bila E3 buruk karena ini, pilihan cadangan: kamar mandi mulai TERTUTUP (`open0 = 0`). Itu mengubah keputusan §38, jadi tanyakan integrator dulu.
- Daun yang berayun ke luar menahan kendaraan (`vehicles.js` memakai `col.resolve/blocked`). Tidak ditangani.
- Agen yang diam di tempat daun membuat daun tetap tembus sampai ia pergi. Ini disengaja (anti-jepit).
- Offset collider terhadap visual ≤ 3,5 cm ke sisi kusen.
- Jumlah pintu ber-`maxA < 90°` dan pintu yang menimpa benda padat belum saya hitung. HANDOFF §38 hanya menyebut 2 pintu di #463.
- Jarahan yang sudah tergeletak di tempat daun tetap bisa diambil (pengambilan memakai jarak).

## H. Templat paragraf HANDOFF (diisi integrator setelah gabung)
> **§50. Hotfix pintu — daun terbuka ber-collider (26 Nov) — SUDAH di main lokal, `?v=<cap>`; BELUM push.**
> Laporan Steven: pintu terbuka masih bisa ditembus. Akar: `setDoor` hanya mematikan poligon celah; daun terbuka tidak punya collider. Kini tiap daun punya poligon 0,07 m per arah ayun (`collide.js leafFlat`, `D.lp`, tag `leaf`; +<N> poligon, total <N>), nyala/mati lewat `h`, sehingga gerak pemain/bot, peluru, `los`, dan kamera ikut. Daun memadat setelah animasi 0,3 dtk dan tempatnya kosong (`pending`, `col.doorTick` di `main.js`). `fitDoor` (malas, sekali per pintu): arah dicoret <n>, sudut dikurangi <n>, engsel dibalik <n>, `ghost` <n> (daftar: <…>; #463: <…>). Nav melewati `P.leaf`. Bot yang tertahan daun menutup pintunya, atau daun mengalah (`leafYield`).
> **Diuji:** audit 13.934 pintu (daun tembus <0>, celah lolos <…>/<…> sama dengan main, tertutup tembus <0>); bot 99 Sulit 300 dtk ×2 vs main (`diam` <…> vs <…>, `pintuMacet` <…> vs <…>, `yield` <…>, `lintas.daun` <0>); kinerja (`resolve` <+x %>, `bots.update` <+x %>); uji asap 0 galat.
> **Belum diuji:** <ponsel/Hemat, pertandingan penuh, …>.
> **Kekurangan:** daun yang berayun ke luar menahan kendaraan; daun kamar mandi terbuka menghalangi lorong sempit; <ghost>; <lain>.

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/collide.js (`addDoor` :102, `addBathDoor` :115, `doorClear` :158, `setDoor` :174, `resetDoors` :188, `resolve` :393, `step` :475, `inBuilding` :748, ekspor :757)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/bots.js (`steer` di sekitar :1766–1790, `shut` :1372, `doorThink` :1419, `col.step` kedua :1893)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/nav.js (`fineHit` :156, pembuangan cache :168)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/interiors.js (hanya rujukan geometri: `leafPose` :1697, `planSwing` :396, `glassdoor` :909; diharapkan tidak perlu diubah)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/main.js (satu baris `col.doorTick(agents, now)` sebelum `bots.update` :924)
- Alat (di luar repo): /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/audit-bangunan.mjs, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/lintas.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/integ/asap.sh (disalin eksekutor, tidak diubah)