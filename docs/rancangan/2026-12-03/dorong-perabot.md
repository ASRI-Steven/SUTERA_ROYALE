# Ronda Malam milestone 2b — Dorong perabot (3 Des 2026)

Lanjutan `docs/rancangan/2026-11-30/mode-baru.md` §7 (**RM**) dan Ronda milestone 2 "palang pintu" (HANDOFF §60, §63). RM §7
menjadwalkan "palang pintu (tahan F 2 dtk, +120 HP, dua bilah `palang` ber-instans), lalu dorong perabot" (RM baris 441). Palang
sudah di main. Dorong perabot sengaja ditunda karena "butuh `col.moveFurn`, invalidasi cache `nav.js`, `furniture.moveItem`,
`interiors.js` membuka `frec` → alur sendiri" (HANDOFF §60, baris 2198–2200). Rancangan ini adalah alur sendiri itu.

Dibaca di checkout main `9941dc8`. Perancang tidak mengubah kode, tidak menjalankan server, peramban, Blender, atau DB. Nomor baris
di bawah dari commit itu dan selalu disertai nama simbol; bila bergeser, pegang nama simbolnya. Semua angka (HP, laju, ms) adalah
usulan atau perkiraan; tidak ada yang diukur.

## RINGKASAN

- **Pemain**: di dalam rumah #783, lantai dasar, hadap perabot yang bisa digeser (≤ 1,0 m dari tubuh), **tahan F 0,4 dtk** →
  memegang. Selama memegang: **W = dorong, S = tarik** sepanjang normal muka yang dipegang, 0,6–0,9 m/dtk menurut jenis; tidak
  bisa menembak atau berjalan bebas; **lepas F = letakkan**. Ketuk F tetap perilaku lama (buka/tutup pintu, toko, palang).
- **Ganjal pintu**: perabot yang masuk zona ambang dalam pintu rumah (utara/selatan) terkunci otomatis ke pose ganjal (rapat di
  muka dalam, sejajar pintu). Ganjal = lapis HP ketiga: **palang (luar) → daun pintu → ganjal (dalam)**. Ganjal juga bisa
  menyumbat pintu yang sudah **jebol** — satu-satunya cara menutup pintu jebol (sekarang "tidak bisa ditutup lagi", `ronda.js:4`).
- **Terjangkit**: nav tetap jujur (perabot yang digeser = rintangan sungguhan setelah cache dikosongkan), jadi Terjangkit memilih
  pintu yang terbuka bila ada. Bila jalan buntu (semua pintu tersumbat atau ruang dalam disekat perabot), Terjangkit yang menempel
  perabot yang **pernah digeser** ≥ 1,2 dtk sambil menghadap sasaran mendobraknya. HP 0 → perabot terdorong 0,9 m menjauhi
  penyerang (atau hancur bila tidak muat). Perabot yang tidak pernah digeser tidak bisa didobrak (perilaku lama).
- **Biaya**: gratis (bawaan; keputusan 2). Pembatasnya waktu (jeda 20 dtk) dan jumlah perabot. HP pulih saat gelombang bersih.
- **Berkas bersama yang disentuh** (milestone 2 tidak menyentuh satu pun): `map/collide.js` (+`f.pi`, `moveFurn`, `furnSolid`),
  `game/nav.js` (+`forget`), `map/interiors.js` (+`refresh`, lewati `f.off`), `game/main.js` (+2 kunci di `env`). Sisanya di
  `modes/ronda.js` + 3 entri `modes/sfx.js`. `map/furniture.js` **tidak** disentuh: pengganti visual saat digeser memakai API
  publiknya (`begin/commit/show/hide`, `furniture.js:767`).
- **Jaringan**: tidak ada. Game ini satu klien tanpa netcode; rekan "lobi" adalah bot lokal. Tidak ada yang disimpan antar-laga.
- **Kinerja**: tidak menambah apa pun ke `bots.draw` (yang sudah melewati anggaran, HANDOFF §60 baris 2198). Biaya baru
  terkonsentrasi saat meletakkan perabot (bangun ulang interior #783 dicicil 1,5 ms/frame, pengosongan cache nav, satu pass bayangan).
- **6 langkah**, masing-masing bisa diuji sendiri di Chrome sungguhan lewat skrip di halaman (pola `uji6`, HANDOFF §63). Headless
  dilarang di mesin ini.
- **10 keputusan untuk Steven** di §12; semuanya punya bawaan, tidak ada yang memblokir langkah 0–2.

## 0. Batas alur

- Worktree `.wt/ronda-perabot`, branch `wip/ronda-perabot` dari main terbaru. Server uji `uji6-serve.mjs` (port usulan 8833;
  belum saya periksa kosong). Uji hanya di Chrome sungguhan lewat ekstensi Claude in Chrome (HANDOFF §61, §63). **Chrome headless
  dilarang** (HANDOFF §60 baris 2151–2161: mesin restart tiga kali).
- **Boleh disentuh**: `web/game/modes/ronda.js`; `web/game/modes/sfx.js` (entri `seret`, `tok`, `roboh` saja);
  `web/map/collide.js` (`furnAdd`, dua fungsi baru di samping `addLayer/removeLayer`, objek kembalian); `web/game/nav.js`
  (fungsi baru + objek kembalian); `web/map/interiors.js` (`drawFurn`, loop `update`, objek kembalian); `web/game/main.js` (objek
  `env`, `main.js:694–702`).
- **Tidak disentuh**: `map/furniture.js`, `bots.js`, `player.js`, `hud.js`, `royale.html`, `?v=`, `HANDOFF.md`, `modes/ui.js`,
  `modes/core.js`, `modes/arena/palma.js`, mode lain.
- Aturan: tanpa flag/env khusus tes; pengait uji hanya di `.wt/_tools`; tanpa DB; commit hanya bila pengguna mengizinkan perintah
  itu secara eksplisit (aturan global), tidak pernah push.
- Vault: `~/ObsidianVault` tidak punya folder proyek ini (diperiksa; sama dengan HANDOFF §61 baris 2235). Sumber kebenaran tetap
  `HANDOFF.md` dan `docs/rancangan/`.

## 1. Istilah

| Istilah | Arti |
|---|---|
| **Perabot geser** | Perabot lantai dasar rumah #783 yang jenisnya ada di tabel §4.1 |
| **Memegang** | Keadaan setelah tahan F 0,4 dtk pada perabot geser; pemain terkunci ke satu muka perabot |
| **Dorong / tarik** | Gerak perabot menjauhi / mendekati pemain sepanjang normal muka yang dipegang (W / S) |
| **Zona ambang** | Daerah di dalam rumah ≤ (lebar pintu + 0,6 m) dari tengah muka dalam pintu rumah |
| **Ganjal** | Perabot yang terkunci ke pose rapat di muka dalam pintu rumah; lapis HP ketiga pintu itu |
| **Rintangan ronda** | Perabot yang pernah digeser di laga ini (termasuk ganjal); hanya ini yang bisa didobrak Terjangkit |
| **Terdorong** | Akibat HP rintangan habis: perabot meluncur ≤ 0,9 m menjauhi penyerang |
| **Reyot** | Rintangan yang sudah terdorong di gelombang ini: HP 0, tidak bisa jadi ganjal sampai gelombang bersih |
| **Pengganti** | Salinan visual perabot yang digambar mode selama perabot dipegang (aslinya disembunyikan) |

## 2. Temuan (keadaan kode sekarang)

**Ronda dan palang**
- Semua logika Ronda di `modes/ronda.js`; palang = tahan F 2 dtk di pintu rumah tertutup & belum jebol (`ronda.js:8–12`,
  konstanta `BAR_*` `:39`, `holdTick` `:486–515`). Ketukan < 0,25 dtk tetap membuka pintu (`:492–496`). F dipegang mode lewat
  `M.key` (`:619–627`), yang dipanggil `player.js:147` sebelum tombol lain; `M.use` (`:634–643`) dipanggil `player.js:457`.
- Pintu rumah arena: `homeDoors = col.doors.filter((D) => D.b === H.b && !D.bath)` (`ronda.js:546`). Lebar pintu #783 ±1,7 m
  (komentar `ronda.js:420–421`); koordinat pintu di `arena/palma.js:23`.
- Dobrak: `RULES.door` dipanggil `bots.js:1884` untuk agen `noDoor` saat pintu **tertutup** di depan (`col.doorAhead`, hanya pintu
  `!D.open`, `collide.js:270–273`); Ronda mencatat `b.bash = D` (`ronda.js:528–533`). `otak` memukul tiap ±0,9 dtk dan melepas
  `b.bash` bila `D.open || a.losOk || jauh` (`ronda.js:167–176`, syarat di `:169`). `bash` menghabiskan palang dulu lalu HP
  pintu (`:182–208`); jebol → `col.setDoor(D, true)`, `D.ghost`, semua pendobrak dilepas (`:203–207`).
- Pintu jebol dibuka paksa tiap frame (`ronda.js:571`); pintu berpalang ditolak untuk rekan lewat `RULES.door` (`:531`) dan pemain
  lewat `M.use` (`:641`).
- Pengawas Terjangkit: 12 dtk tanpa mendekat 2 m, tidak mendobrak, tidak terlihat → pindah (`ronda.js:164–166`). Pemisah
  gerombolan memakai `col.resolve` + `col.guard` (`:232–258`).
- Batas palang per gelombang di-reset di `waveClear` (`ronda.js:368`). `M.lock` sekarang 3 hanya saat siap/selesai, 2 saat toko
  (`:655`); di `player.js:1017–1018` bit 1 = tidak bergerak (pengali laju 0), bit 2 = tidak menembak.
- Urutan frame: `M.tick` → `col.doorTick` → `bots.update` → `player.update` (`main.js:1074–1080`). Jadi posisi pemain yang
  ditulis mode di `tick` dipakai `player.update` di frame yang sama.

**Perabot: data, collider, gambar**
- Data perabot rumah = `H.furn` (lantai dasar) dan `H.up.furn` (lantai 2), dibuat `furnish()` saat `planHomes`
  (`interiors.js:374–378`). Tiap entri `{ kind, x, y, rot, w, d, h, room }`. Ukuran bawaan per jenis di `ITEMS`
  (`interiors.js:1010–1014`): sofa 2,0×0,85×0,82; coffee 1,0×0,55×0,42; tv 1,6×0,45×0,55; shelf 1,0×0,36×1,8; plant 0,45²×1,1;
  bed 1,6×2,0×0,55; wardrobe 1,2×0,6×2,0; side 0,45²×0,5; desk 1,2×0,6×0,75; counter 2,2×0,6×0,9; fridge 0,7×0,7×1,8;
  table 1,4×0,85×0,75. Karpet (`rug`) ditambah di depan sofa/ranjang (`:1077–1078`); perlengkapan kamar mandi (`shower`,
  `toilet`, `sink`) ikut masuk `H.furn` (`:375`, `:450–453`).
- **Isi pasti #783 belum diketahui**: rumah ini 3 ruang (RM baris 85), jenis ruang dan perabotnya ditentukan `furnish` dengan
  hash; saya tidak menjalankannya. Langkah 0 mencetaknya.
- Collider perabot rumah dibuat sekali di `addHome` (`collide.js:432–434`, lantai 2 `:447`) lewat `furnAdd` (`:86–94`): satu
  poligon persegi (`table` +0,51 m tiap sisi untuk kursi, `tv` +0,7 m tinggi), `counter` dan `kiosk` dua poligon. Untuk rumah
  `ids` = `null`, jadi **indeks poligonnya tidak dicatat di mana pun**. Poligon tidak menyimpan rujukan balik ke `f`.
- Poligon didaftarkan ke sel kisi 24 m lewat `span` (`collide.js:62–64`, `addPoly` `:68–82`). Yang sudah ada untuk benda
  dinamis: `addLayer`/`addFurnLayer`/`removeLayer` (`:923–941`, slot dipakai ulang lewat `freeIds`). **Tidak ada fungsi untuk
  memindah poligon yang sudah ada.** Pintu memakai trik "jumlah poligon tetap; terbuka = `h −∞`" (`collide.js:95–97`, `setDoor`
  `:314–331`).
- Uji badan: `blocksAgent` (`collide.js:26–31`) mengabaikan poligon di bawah lutut (`G.h < ay + 0,35`). `col.blocked(x, y, r, ay)`
  (`:693`) = uji lingkaran; **tidak ada uji persegi**.
- Gambar: interior rumah dibangun bertahap saat kamera ≤ 85 m (`R_OPEN`/`R_CLOSE`/`BUILD_MS` 1,5 ms, `interiors.js:18`) dengan
  generator `buildGen` (`:1246`); tiap perabot lewat `drawFurn` (`:1553–1554`): model 3D berinstans bila `fb.add` berhasil,
  selain itu kotak yang dipanggang ke mesh interior. Rekaman 3D per rumah di `frec` (`:1180`), dilepas saat interior ditutup
  (`:1795`), dibuat saat selesai dibangun (`:1827`). Objek kembalian `createInteriors` hanya `homes`, `openCount`, `floor`,
  `update` (`:1778–1831`): **tidak ada cara membangun ulang satu rumah dari luar**.
- `furniture.js` menyimpan item sebagai `Float32Array` (`IT` = 16 nilai: pusat, posisi, `rot`, selisih ukuran, warna, model;
  `pushItem` `:590–597`). Model berulang (`md.tile`) menghasilkan beberapa item untuk satu `f` (`:615–622`). API publik:
  `begin(H)`, `B.add(f, Z)`, `commit(B)`, `show(rec, dy)`, `hide(rec)`, `drop(rec)`, `has(kind)` (`:763–773`). Mode bisa membuat
  rekaman sendiri tanpa mengubah berkas ini.
- Bayangan: `renderer.shadowMap.autoUpdate = false` (`map/world.js:440`); peta bayangan hanya dihitung ulang di
  `refreshShadows` (`main.js:127–140`), yang terbuka untuk mode lewat `env.refreshShadows` (`main.js:701`). Kotak proksi perabot
  memberi bayangan (`furniture.js:540`).
- `env` untuk mode (`main.js:694–702`) memuat `col`, `bots`, `homes`, `scene`, tetapi **tidak** `interiors` maupun `furniture`
  (keduanya lokal di `main.js:147–149`).

**Nav dan bot**
- Nav dibuat di `bots.js:260` (`createNav(col, ctx.homes)`) dan terbuka untuk mode lewat `bots.kit.nav` (`KIT`, `bots.js:2035`;
  `kit: KIT`, `:2041`).
- Nav mengabaikan pintu dan daun pintu: "pintu rumah (buka-tutup): selalu bisa dilalui" (`nav.js:156`). Perabot = rintangan biasa.
- Cache nav hanya dikosongkan bila `col.polys.length` berubah, dan saat itu seluruhnya (`nav.js:166–171`). Memindah poligon tanpa
  mengubah panjang larik membuat cache basi; menambah poligon tiap geser mengosongkan seluruh cache (mahal; `interiors.js:1750–1752`
  memesan slot di muka justru untuk menghindarinya). Nav tidak punya pengosongan per daerah. Objek kembalian: `path`, `walkable`,
  `blockedAt`, `cover`, `cellBlocked`, `segFree` (`nav.js:413`).
- Bila `nav.path` gagal, `goLevel` mencoba `viaDoor` (`bots.js:592–596`, `:631–647`): menuju luar pintu rumah sasaran yang
  terdekat, lalu masuk "langsung". Macet: `stuckT` > 1,2 dtk → `repath`/`unstick` (`bots.js:1893–1903`); pengawas 4 dtk
  (`WD_T`, `bots.js:72`, `:1909–1910`).
- Pukulan Tinju: jangkauan `FIST_RANGE` 1,9 m dengan uji `col.los` ke tengah badan (`main.js:565–580`). Perabot rendah (sofa
  0,82 m) **tidak** menghalangi garis pandang 1,1–1,5 m, jadi Terjangkit bisa mencakar manusia yang menempel di balik sofa.

**Lain-lain**
- Satu laga = satu muat halaman ("Main lagi"/"Kembali ke lobi" memanggil `location.reload()`, `lobby.js:878–879`). Mengubah
  `H.furn` selama laga aman.
- Tidak ada netcode: game hanya `fetch` aset/data (`main.js:76`, `weapons.js:19`, `live.js:40`, …); `EventSource` hanya di
  penampil peta (`map/alsut3d.js:696`).
- Tombol yang sudah dipakai di darat (`player.js:183–212`): WASD, Spasi, Shift, C/Ctrl, Z, R, F/E, Q, 1–6, X, V, I, G, T, M, Tab;
  di mode Ronda juga B (tutup toko) dan 1–7 saat toko terbuka (`ronda.js:628–631`). F dan E sama-sama `interact()`
  (`player.js:197`); tahan-F mode hanya mendengarkan `KeyF` (`ronda.js:516`, `:620`).
- Cincin aksi: `ui.hold(teks, k)` (`modes/ui.js:10`, `:196–200`). Suara mode: tabel `CUES` (`modes/sfx.js:8`), `palu`/`patah`
  dari milestone 2 (`:25–26`).

## 3. Perilaku

### 3.1 Pemain: memegang, dorong, tarik, letakkan

1. **Sasaran**: pemain hidup, berdiri, `me.pos.y < 0,5`, `col.inBuilding(me) === 783`, keadaan `kent | gel | jeda` (sama dengan
   `barOpen`, `ronda.js:469`). Sinar datar dari pusat badan searah `yaw` sepanjang 1,35 m (0,35 badan + 1,0) memotong persegi
   perabot geser yang belum `gone`. Yang terdekat = sasaran. Prompt muncul (§8).
2. **Prioritas F** (di `M.key`, sebelum cabang palang): toko (`nearPost`) > pulihkan rekan (`mateDownNear`) > **perabot yang
   dibidik** > pintu palang (`holdable`). Alasan: ganjal berdiri di dalam radius `doorNear` 1,9 m pintunya, jadi tanpa prioritas
   bidik pemain di dalam rumah akan selalu memalang alih-alih memegang ganjal.
3. **Tahan F 0,4 dtk** (cincin "Memegang Lemari"). Ketuk < 0,25 dtk tidak melakukan apa pun pada perabot (pintu tetap lewat
   cabang lama bila tidak ada perabot dibidik). Selama 0,4 dtk itu mode meminta `interiors.refresh(783)` dengan `f.off = true`;
   memegang baru aktif setelah pertukaran mesh selesai (pengganti tampil di frame yang sama dengan hilangnya asli, tanpa ganda).
   Batal: bergerak > 0,6 m, kena serang, tumbang (aturan sama dengan palang, `ronda.js:483–491`).
4. **Memegang**: muka yang dipegang = muka persegi yang normal luarnya paling berlawanan dengan arah pandang. Sumbu gerak `n` =
   normal ke dalam muka itu. Pemain diletakkan rapat di depan muka (jarak pusat badan 0,40 m dari muka; geser samping dijepit ke
   setengah panjang muka), `me.vel` dinolkan, `M.lock()` = 3 (tidak bergerak sendiri, tidak menembak). Mouse tetap memutar
   pandangan.
5. **W ditahan = dorong**: perabot dan pemain maju `v·dt` sepanjang `n`. **S = tarik**: mundur. Tombol dibaca listener
   `keydown/keyup` milik mode (pola `onKeyUp`, `ronda.js:516–517`, `:547`); tombol tidak ditelan, jadi `player.js` tetap
   menerimanya tetapi laju pemain 0 karena bit 1.
6. **Tiap langkah divalidasi** (§3.3). Gagal → berhenti, bunyi `tok` (≤ 1 per 0,5 dtk), prompt menyebut sebabnya.
7. **Lepas F = letakkan**. Lepas otomatis: kena serang, tumbang, keadaan `selesai`, pandangan menyimpang > 75° dari `−n`, pemain
   terdorong > 0,3 m dari tempatnya (mis. oleh pemisah gerombolan).
8. **Saat diletakkan**: `col.moveFurn(f)` sudah mengikuti tiap langkah; `bots.kit.nav.forget(bbox lama ∪ bbox baru + 1 m)`;
   `f.off = false` + `interiors.refresh(783)`; pengganti disembunyikan saat pertukaran selesai; `env.refreshShadows(me.pos)`;
   `S.moved.add(f)`; `f.hp` diisi bila belum (§4.1).

### 3.2 Ganjal pintu

- Saat persegi perabot yang dipegang menyentuh zona ambang pintu rumah `D` (bukan kamar mandi) dan `|n · D.n| > 0,9`, mode
  mencoba pose ganjal: pusat = `D.x, D.y` + `D.n · (D.T + f.d/2 + 0,03)`, sumbu `w` sejajar `D.u`, muka depan menghadap ke dalam.
  Pose ganjal hanya di depan **muka dalam** pintu.
- **Syarat ganjal**: `f.w ≥ D.w − 0,8` (sisa celah tiap sisi ≤ 0,4 m; nav menganggap badan masih menyelip di celah ±0,55 m,
  `nav.js:16`, jadi ambang 0,7 m terlalu longgar); pintu tertutup atau jebol (daun terbuka menempati zona); belum ada ganjal lain
  di pintu itu; perabot tidak `reyot`; pose lulus §3.3.
- Lulus → perabot meluncur ke pose dalam 0,25 dtk, `f.plug = D`, `S.plugs.set(D, f)`, bunyi `seret` + `tok`, kilasan "Pintu
  utara terganjal · Lemari 150". Pemain tetap memegang; S menarik ganjal keluar dari pose (melepas `plug`).
- Gagal syarat → perabot berhenti di batas zona, prompt: "Terlalu kecil untuk mengganjal" / "Tutup pintu dulu" / "Sudah ada
  ganjal" / "Reyot · pulih saat gelombang bersih".
- **Pintu terganjal tidak bisa dibuka**: `M.use` → "Pintu terganjal · geser perabotnya dulu" (pola `ronda.js:641`);
  `RULES.door` mengembalikan `false` untuk rekan (pola `:531`). Palang tetap bisa dipasang dari luar pada pintu yang terganjal
  (syarat palang tidak berubah: tertutup, belum jebol).
- **Zona ambang tanpa ganjal dilarang**: perabot yang tidak memenuhi syarat tidak boleh berhenti di zona ambang mana pun (termasuk
  pintu kamar mandi). Alasan: `fitDoor` menghitung ruang ayun daun sekali per pintu saat pertama dibuka (`collide.js:153–157`),
  jadi perabot yang belakangan ditaruh di busur ayun akan ditembus daun.

### 3.3 Validasi pose (tiap langkah, tiap frame selama memegang)

Poligon perabot sendiri dimatikan selama uji (`col.furnSolid(f, false)`), lalu dinyalakan lagi.
1. Persegi bebas: `k = ceil(w / d)` lingkaran berjari-jari `d/2` di sepanjang sumbu `w` (dibalik bila `d > w`), masing-masing
   `!col.blocked(x, y, r, 0)`. Sudut persegi terpotong ≤ 0,09 m untuk lemari (diterima; keputusan 10 bila terlalu longgar).
2. Semua titik sampel `col.inBuilding === 783` (perabot tidak keluar rumah; ganjal berada di dalam).
3. Tidak ada agen hidup di darat (manusia, rekan, Terjangkit) dengan pusat ≤ 0,35 m dari persegi (kecuali pemain yang memegang).
4. ≥ 1,2 m dari kaki tangga (`A.home.stair`, `arena/palma.js:23`) dan tidak memotong poligon `G.stair` mana pun (uji titik
   sampel; `blocksAgent` sendiri meloloskan kaki tangga, `collide.js:30`).
5. Bukan di zona ambang kecuali pose ganjal sah (§3.2).
6. Langkah pemain: `col.step(me, …, RAD)` tidak terpotong lebih dari 2 cm (tarik ke dinding berhenti).

### 3.4 Terjangkit

- **Nav jujur**: setelah perabot diletakkan, `nav.forget` membuat jalur baru melihat perabot di tempat barunya. Pintu terganjal
  tetap dianggap terbuka oleh nav karena poligon pintu diabaikan (`nav.js:156`) **tetapi** poligon ganjal tidak, jadi sel ambang
  tertutup dan A* memilih pintu lain bila ada. Bila tidak ada, `goLevel` → `viaDoor` membawa Terjangkit ke luar pintu terdekat
  lalu masuk lurus (`bots.js:596`, `:631–647`) — ia menabrak ganjal.
- **Pintu tertutup + ganjal**: `RULES.door` seperti sekarang (`b.bash = D`). `bash` memakai lapis: palang → daun → ganjal.
  Saat daun jebol, pendobrak **tidak** dilepas bila ada ganjal (ubah `ronda.js:207`), dan syarat lepas `:169` menjadi
  `(D.open && !S.plugs.has(D)) || jauh`. `a.losOk` tidak lagi melepas `b.bash` selama ada ganjal (manusia bisa terlihat di atas
  sofa, tetapi jalannya tertutup).
- **Pintu jebol + ganjal / rintangan lain**: `RULES.door` tidak dipanggil untuk pintu terbuka (`collide.js:273`). Di `otak`
  (tiap ±0,3 dtk): untuk tiap `f` di `S.moved` dengan `f.hp > 0`, bila jarak pusat Terjangkit ke persegi ≤ 0,55 m,
  `b.moveSpeed < 0,6`, dan ruas Terjangkit→sasaran memotong persegi (diperlebar 0,35), tambahkan `b.blkT += 0,3`; ≥ 1,2 dtk →
  `b.bashF = f`. Bila `f.plug` dan pintunya belum jebol dan Terjangkit di luar → pakai `b.bash = f.plug` (lapis lengkap).
  Cabang `bashF` dijalankan sebelum cabang `losOk` (pola `:167–176`): menghadap titik terdekat persegi, pukul tiap `BASH_T`.
- **Kerusakan** = nilai `door` jenis (`Z`, `ronda.js:31–35`): Pejalan 12, Pelari 8, Gempal 36 per pukulan.
- **HP 0 → terdorong**: arah = dari penyerang ke pusat perabot, diproyeksikan ke `D.n` untuk ganjal. Meluncur 0,9 m dalam
  0,3 dtk dengan validasi §3.3 (agen di jalurnya menghentikan luncuran, tidak didorong). Bila bisa ≥ 0,5 m: `f.reyot = true`,
  `f.plug = null`, bunyi `roboh`. Bila < 0,5 m: **hancur** — `f.gone = true`, poligon mati permanen (`furnSolid(f, false)`),
  `f.off = true`, bunyi `jebol`. Semua `bash/bashF` yang menunjuk `f` dilepas, `nav.forget` untuk persegi itu.
- Perabot yang **tidak pernah** digeser tetap tidak bisa didobrak (tanpa perubahan perilaku dibanding sekarang). Ini mencegah
  Terjangkit merusak isi rumah secara acak dan menjaga biaya `otak` = O(`S.moved`).
- Pengawas (`ronda.js:166`) sudah mengecualikan `b.bash`; tambahkan `b.bashF`.

### 3.5 Rekan bot

- Tidak menggeser perabot (sama dengan palang: rekan tidak memalang, HANDOFF §60 baris 2200). Keputusan 9.
- Pintu terganjal ditolak lewat `RULES.door`; jalur rekan ikut nav jujur, jadi rekan memutar lewat pintu lain.
- Rekan yang terkurung (mis. di ruang yang disekat pemain) memakai `repath/unstick` yang ada; risiko §11.

### 3.6 Gelombang

- `waveClear` (`ronda.js:362–374`): semua `f` di `S.moved` yang tidak `gone` → `hp = HP penuh`, `reyot = false`. Posisi tidak
  berubah. Ganjal yang tetap berdiri tetap ganjal.
- Memegang boleh di `kent`, `gel`, `jeda`; tidak di `siap`, `selesai`, `akhir`.

## 4. Angka

### 4.1 Jenis perabot

| `kind` | Ukuran `ITEMS` (w×d×h) | Bisa digeser | Ganjal di pintu 1,7 m | HP | Laju (m/dtk) | Catatan |
|---|---|---|---|---|---|---|
| `wardrobe` (lemari) | 1,2×0,6×2,0 | ya | ya | 150 | 0,6 | paling kuat |
| `shelf` (rak) | 1,0×0,36×1,8 | ya | ya (1,0 ≥ 0,9) | 70 | 0,9 | tipis |
| `fridge` (kulkas) | 0,7×0,7×1,8 | ya | tidak (0,7 < 0,9) | 110 | 0,6 | rintangan saja |
| `sofa` | 2,0×0,85×0,82 | ya | ya | 110 | 0,7 | rendah: cakar lewat atas (§2) |
| `table` (meja makan) | 1,4×0,85(+1,02)×0,75 | ya | ya | 70 | 0,8 | collider + kursi (`collide.js:87`) |
| `desk` (meja kerja) | 1,2×0,6×0,75 | ya | ya | 60 | 0,9 | |
| `bed`, `tv`, `coffee`, `side`, `plant` | — | tidak (keputusan 3) | — | — | — | ranjang terlalu besar, sisanya terlalu kecil |
| `counter`, `rug`, `shower`, `toilet`, `sink` | — | tidak | — | — | — | dua poligon / karpet / tetap |

- Ukuran nyata dibaca dari `f.w/f.d/f.h`, bukan `ITEMS` (rumah bisa berbeda). Syarat ganjal memakai `f.w`.
- Hanya `H.furn` (lantai dasar) rumah 783; bukan `H.up.furn` (keputusan 6); perlengkapan kamar mandi dikenali lewat
  `H.bath.fix.includes(f)`.

### 4.2 Lain

| Angka | Nilai | Alasan |
|---|---|---|
| Tahan untuk memegang | 0,4 dtk | lebih pendek dari palang 2 dtk; cukup untuk bangun ulang interior (diukur langkah 0) |
| Ketuk | < 0,25 dtk = tidak memegang | sama dengan `BAR_TAP` |
| Jangkauan bidik | 1,35 m dari pusat badan | `doorNear` 1,9 m terlalu jauh untuk benda |
| Zona ambang | ≤ `D.w` + 0,6 m dari tengah muka dalam | menutup busur ayun daun 0,85 m (`collide.js:121–126`) |
| Luncur terdorong | 0,9 m / 0,3 dtk, minimal 0,5 m | celah ambang 1,2 m lorong (`collide.js:113`) |
| Deteksi menempel | jarak ≤ 0,55 m, laju < 0,6, ≥ 1,2 dtk | `stuckT` bot 1,2 dtk (`bots.js:1895`) |
| Biaya | 0 poin | keputusan 2 |
| HP pulih | penuh saat gelombang bersih | pola `barUsed.clear()` (`ronda.js:368`) |

Contoh: pintu utara palang 120 + daun 60 + lemari 150 = 330 HP → 28 pukulan Pejalan (±25 dtk untuk satu Pejalan, lebih cepat
bila beberapa memukul) atau 10 pukulan Gempal. Palang saja: 15 pukulan Pejalan (HANDOFF §63).

## 5. Antarmuka baru

**`map/collide.js`**
- `furnAdd` (`:86–94`): bila `ids === null` (perabot statis rumah), simpan `f.pi = i` poligon utama dan `G.furn = f`, `G.h0 = h`.
  `addFurnLayer` (menara) tidak berubah.
- `moveFurn(f)`: tulis ulang `polys[f.pi].pts` + kotak dari `f.x, f.y, f.rot, f.w, f.d` dengan rumus yang sama dengan `furnAdd`;
  lepas indeks dari sel lama (pola `removeLayer` `:937`), daftarkan ke sel baru (`span`). Jumlah poligon tetap → cache nav tidak
  dikosongkan seluruhnya. Mengembalikan `[x0, y0, x1, y1]` gabungan lama + baru.
- `furnSolid(f, on)`: `polys[f.pi].h = on ? G.h0 : −∞` (pola pintu `:326`).
- Kedua fungsi masuk objek kembalian (`:960`). Tidak dipanggil siapa pun di BR → perilaku BR identik.

**`game/nav.js`**
- `forget(x0, y0, x1, y1)`: untuk kedua tingkat, nilai sel di kotak ± 2 sel dikembalikan ke `UNK` (bit langkah disimpan di sel
  asal arah baku, jadi tetangga 1 sel juga harus ikut); `reps` sel di kotak dihapus; `fine.clear()` + `indexed.clear()` (indeks
  halus dibangun ulang malas; pengosongan per sel tidak aman karena sel halus dibagi antar-induk lewat cincin `FM`,
  `nav.js:81–99`). Masuk objek kembalian (`:413`). Tersedia untuk mode lewat `bots.kit.nav.forget`.

**`map/interiors.js`**
- `drawFurn` (`:1553`): `if (f.off) return;` di baris pertama (3D dan kotak).
- `refresh(i, done)`: bila rumah `i` terbuka, bangun ulang dengan generator yang sama di slot `job` berikutnya (didahulukan dari
  antrean, setelah `job`/`flJob` yang sedang berjalan); saat selesai **tukar**: buang mesh lama + `furn.drop(frec lama)`, pasang
  yang baru, panggil `done()`. Rumah tertutup → `done()` langsung (akan dibangun dari `H.furn` saat dibuka). Satu permintaan per
  rumah: permintaan baru selama pembangunan menandai "ulang sekali lagi".
- Masuk objek kembalian (`:1778`).

**`game/main.js`**
- `env` (`:694–702`): `+ interiors, furniture`.

**`modes/ronda.js`** (semua logika): `S.moved` (Set), `S.plugs` (Map D → f), `S.grab` ({ f, face, n, t, state }), `S.pushM`
(meter digeser), `S.plugN`, `S.plugHits`, `S.furnBroken`; pengganti visual; cabang baru di `key`, `use`, `prompt`, `lock`,
`tick`, `otak`, `bash`, `rules.door`, `waveClear`. Pengganti: `env.furniture.begin(H)` → `B.add({ ...f, off: false }, 0)`; bila
`true` → `commit` + `show`; tiap langkah geser `hide(rec)`, geser semua item rekaman sebesar `Δ` (indeks `o+0, o+2, o+4, o+6`),
`show(rec)`. Putaran (hanya saat kunci ganjal) = buat rekaman baru. Bila `B.add` `false` atau `furniture` `null`/`disabled` →
pengganti = `Mesh` kotak Lambert seukuran `w×h×d` (warna kayu), +1 draw call selama memegang.

**`modes/sfx.js`**: `seret` (gesek kayu, berulang tiap 0,35 dtk selama bergerak), `tok` (benturan tumpul), `roboh` (luncur +
dentum).

## 6. Jaringan, bot, simpan

- Tidak ada jaringan (§2). Semua keadaan di klien, di `S` mode. Tidak ada sinkronisasi.
- Rekan bot: §3.5. Terjangkit: §3.4. Bot cadangan `plane` tidak terpengaruh.
- Tidak ada yang disimpan: `H.furn` yang diubah hilang saat halaman dimuat ulang di akhir laga (`lobby.js:878–879`). Statistik
  karier tidak berubah. Opsional (keputusan 8): "Perabot digeser" di layar akhir.

## 7. Anggaran kinerja (perkiraan; diukur di langkah 5)

| Bagian | Kapan | Anggaran |
|---|---|---|
| Validasi + `moveFurn` + geser pengganti | tiap frame selama memegang | ≤ 0,15 ms |
| Bidik perabot (sinar vs ≤ 15 persegi) | tiap frame di dalam #783 | ≤ 0,02 ms |
| `otak` tambahan | per pikiran Terjangkit, O(`S.moved`) | ≤ 0,02 ms per frame pada 48 hidup |
| `interiors.refresh(783)` | sekali per pegang + sekali per letak | dicicil `BUILD_MS` 1,5 ms/frame (anggaran lama); jumlah frame diukur |
| `nav.forget` + jalur pertama sesudahnya | per letak | `nav.path` pertama ≤ 3 ms; p95 frame 2 dtk sesudahnya ≤ anggaran Ronda (RM §9: 8,3 ms) |
| `refreshShadows` | per letak | satu pass bayangan; diukur, cadangan: hanya saat jeda |
| Draw call | | +0 (pengganti 3D memakai mesh perabot yang ada) / +1 (pengganti kotak) |
| `bots.draw` | | +0 (sudah gagal 0,42–0,43 ms vs 0,35; tidak diperburuk) |

## 8. UI dan suara

- **Prompt** (lewat `M.prompt`, `ronda.js:644–654`; urutan setelah toko dan rekan tumbang):
  - membidik: "Tahan F: geser Lemari" (+ " · ganjal 150" bila jenisnya bisa mengganjal);
  - memegang: "W dorong · S tarik · lepas F letakkan";
  - di zona ambang, sah: "Pintu utara terganjal · lepas F" ; tidak sah: sebab dari §3.2;
  - terhalang: "Terhalang dinding/perabot/orang/tangga";
  - dekat ganjal (bidik pintu, bukan perabot): "Pintu terganjal · Lemari 112 HP";
  - reyot: "Lemari reyot · pulih saat gelombang bersih".
- **Cincin**: `ui.hold('Memegang Lemari', t/0,4)` lalu `ui.hold(null)`.
- **Kilasan**: "Pintu utara terganjal · Lemari 150", "Ganjal pintu utara tembus!" (nada `bad`, hanya bila pemain ≤ 35 m).
- **Tujuan** (`ui.goal`, `ronda.js:557`): "Jaga Pos Ronda · tahan F di pintu = palang · tahan F di perabot = geser".
- **Suara**: `seret`, `tok`, `roboh` (baru); `dobrak`, `patah` (pukulan ganjal; `patah` saat HP ≤ 50 %), `jebol` (hancur).
- Spanduk `siap` (`ronda.js:669`): petunjuk ditambah "· geser lemari untuk mengganjal pintu".
- HUD lain tidak berubah. Tidak ada penanda dunia baru (ganjal terlihat sebagai perabot itu sendiri).

## 9. Langkah implementasi (masing-masing bisa diuji sendiri)

Semua uji di Chrome sungguhan (§10). Titik commit adalah usulan; commit hanya dengan izin pengguna.

| # | Langkah | Berkas | Uji | Perubahan yang terlihat |
|---|---|---|---|---|
| 0 | Ukur dasar & data, tanpa commit: cetak `homes.get(783).furn` (jenis, ukuran, pose, ruang, layak geser/ganjal), lebar kedua pintu, `furniture.stats`; jalankan ulang skenario palang (`t/u6/palang.js`) dan satu laga Ronda otomatis untuk angka dasar (ms/frame median/p95, `relocated`, macet) | — | P0 | — |
| 1 | Collider: `f.pi`, `moveFurn`, `furnSolid` | `collide.js` | P1 + asap BR + palang | tidak ada |
| 2 | `nav.forget`, `interiors.refresh` + `f.off`, `env.interiors/furniture` | `nav.js`, `interiors.js`, `main.js` | P2 + asap BR | tidak ada |
| 3 | Bidik, pegang, dorong/tarik, letakkan, pengganti, validasi §3.3, prompt/cincin/suara; tanpa ganjal, tanpa Terjangkit | `ronda.js`, `sfx.js` | P3, P8 | pemain bisa menggeser perabot |
| 4 | Ganjal: zona, syarat, kunci pose, `use`/`RULES.door`/prompt, prioritas F vs palang | `ronda.js` | P4 | pintu bisa diganjal |
| 5 | Terjangkit: lapis bash, deteksi menempel, `bashF`, terdorong/hancur, pemulihan gelombang, pengawas | `ronda.js` | P5, P6, P7, P9 | ganjal & rintangan bisa didobrak |
| 6 | Ukur + laga penuh + regresi + lembar | — | P10–P12 | — |

- Langkah 1 dan 2 tidak mengubah perilaku apa pun (fungsi baru tanpa pemanggil; `f.off` tidak pernah di-set) → bisa digabung
  lebih dulu bila langkah 3–5 tertunda.
- Bila langkah 0 menunjukkan #783 tidak punya satu pun perabot dengan `f.w ≥ 0,9` di lantai dasar, berhenti dan lapor (keputusan
  3: buka `bed` atau ubah ambang).

## 10. Kriteria dan skenario uji (Chrome sungguhan, skrip di halaman)

**Cara**: pola HANDOFF §63 — Chrome biasa lewat ekstensi Claude in Chrome, satu tab ke `uji6-serve.mjs` (menyajikan `web/`
worktree), `await import('/__t/uji6.js')` → `init(30)` (waktu virtual 30 Hz dengan render tiap langkah, kunci mouse palsu,
perangkap `error`/`unhandledrejection`/`console.warn|error`), skenario sebagai fungsi async yang menyerahkan giliran (`__run`,
`__step`, `__key`, `__shot`). Berkas baru `.wt/_tools/t/u7/perabot.js` (di luar git). `__G` sudah memuat `homes`, `col`, `bots`,
`M`, dan getter `env` (`uji6-serve.mjs:8–11`), jadi `G.env.interiors`, `G.env.furniture`, `G.bots.kit.nav` terjangkau setelah
langkah 2. Tombol: `__key('KeyF')` … `__key('KeyF', true)`, `__key('KeyW')`. **Tanpa headless. Satu tab. Setiap butir: 0 galat
di perangkap.**

| # | Skenario | Lulus bila |
|---|---|---|
| P0 | Data #783 + dasar | JSON tersimpan: daftar perabot lantai dasar, lebar pintu, palang 5/10/15 pukulan (sama §63), ms/frame laga Ronda |
| P1 | `moveFurn` lemari 1,5 m | `col.blocked` di tempat lama `false`, di tempat baru `true`; `col.los` melewati tempat lama; `furnSolid(false)` → tembus; panjang `col.polys` tidak berubah |
| P2 | `forget` + `refresh` | sebelum `forget` jalur lewat tempat lama ditolak (cache basi), sesudahnya diterima; `refresh` selesai ≤ 40 frame; `furniture.stats.items` tidak pernah turun lalu naik di dua frame berurutan untuk item lain (tanpa kedip); potret sebelum/sesudah |
| P3 | Pegang & geser | ketuk F di perabot: tidak memegang, pintu tidak berubah; tahan 0,4 dtk: memegang, `M.lock()` 3; W 3 dtk lemari: jarak 1,8 ± 0,2 m; menabrak dinding: berhenti, `tok`; S menarik; lepas: `S.moved` berisi lemari, `f.x/f.y` = pose akhir, interior tergambar di pose baru |
| P4 | Ganjal | dorong lemari ke pintu utara: pose ganjal (sumbu sejajar ±1°, jarak muka ≤ 5 cm), `S.plugs.get(N)`; F di pintu → toast "terganjal", pintu tetap tertutup; rekan dipaku di dalam tidak membukanya; kulkas ditolak "Terlalu kecil"; daun terbuka → "Tutup pintu dulu"; tahan F di dalam sambil membidik lemari = memegang (bukan palang) |
| P5 | Lapis dobrak | satu Pejalan, pintu utara palang + lemari 150: bilah 1 jatuh pukulan 5, palang lepas 10, pintu jebol 15, ganjal tembus 28 (±1); lemari terdorong ≥ 0,5 m ke dalam; Terjangkit masuk ≤ 10 dtk sesudahnya |
| P6 | Pintu jebol diganjal | setelah P5 jebol, geser sofa ke pintu itu: ganjal sah; Pejalan memukul sofa 10 kali (110/12) sampai terdorong; tidak ada Terjangkit melintas sebelum itu |
| P7 | Sekat dalam | pemain kebal di ruang dalam, celah sekat disumbat rak; pintu luar terbuka: Terjangkit memukul rak ≤ 3 dtk setelah menempel; 0 Terjangkit macet > 12 dtk di dalam rumah (ukuran `rumah.js` lama) |
| P8 | Larangan | tangga, keluar pintu, menimpa rekan, zona ambang tanpa syarat, lantai 2 (tidak ada prompt), keadaan `siap` (tidak ada prompt) — semua ditolak dengan prompt yang benar |
| P9 | Gelombang | setelah gelombang bersih: HP ganjal penuh, `reyot` hilang, posisi tetap |
| P10 | Laga penuh | skrip laga (pola `mode-ronda-s/laga.js`, pemain diam di Pos Ronda) + di awal menggeser satu ganjal ke tiap pintu: laga sampai layar akhir, 0 galat, `relocated` ≤ dasar × 1,5, macet di dalam rumah 0 |
| P11 | Regresi | `t/u6/palang.js` identik dengan P0; asap BR (`t/u6/br.js`) dan Tarung/Gardu (`t/u6/tarung.js`, `gardu.js`) 0 galat |
| P12 | Kinerja | §7: ms/frame selama memegang, sekitar letak (2 dtk), dan laga P10 vs P0 (median ≤ +0,3 ms, p95 ≤ 8,3 ms); draw call; frame `refresh` |

Lembar gerbang: `.wt/_shots/2026-12-0x/ronda-perabot/` → `pegang.jpg` (memegang lemari, prompt), `ganjal.jpg` (dalam + luar pintu
utara), `dobrak.jpg` (4 bingkai: palang, jebol, ganjal dipukul, terdorong), `penilaian.txt`.

## 11. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Bangun ulang interior #783 lebih dari ±40 frame (pegang terasa lambat) | Ukur di P2. Cadangan: `furniture.js` diberi `setItem(rec, k, on)` untuk menyembunyikan satu item 3D tanpa bangun ulang (butuh izin menyentuh `furniture.js`, di luar batas §0). Perabot kotak (tanpa 3D) tetap butuh bangun ulang |
| `nav.forget` dengan `fine.clear()` memberi lonjakan frame saat 48 Terjangkit mencari jalur | `spend()` sudah membatasi pencarian per frame (`bots.js:593`); ukur P12. Cadangan: pengosongan halus per induk + cincin (lebih rumit) |
| Terjangkit tidak "merasa" menempel (laju bergetar > 0,6 karena pemisah) | Ambang laju dinaikkan ke 1,0 atau dipakai `b.zw` (tidak mendekat 2 m selama 2 dtk) |
| Pemain menyekat diri tanpa celah (semua pintu + sekat) → laga lambat | HP terbatas + Terjangkit mendobrak rintangan apa pun yang pernah digeser; diukur P10 |
| Pemain mengurung rekan bot | Rekan memakai `repath/unstick` yang ada (`bots.js:1893–1903`); diukur P10. Bila rekan macet: rekan yang terkurung > 12 dtk dipindah ke Pos Ronda oleh mode (pola pengawas Terjangkit `ronda.js:164–166`) — tanpa kait baru |
| Terjangkit mencakar lewat atas sofa (jangkauan 1,9 m, `main.js:565`) | Diterima (taktik: berdiri ≥ 1,6 m di belakang ganjal rendah). Keputusan 4 bila tidak diinginkan: hanya `h ≥ 1,2` yang boleh mengganjal |
| Daun pintu ditembus perabot karena `fitDoor` sekali per pintu | Zona ambang dilarang kecuali ganjal; ganjal melarang membuka pintu |
| Lemari keluar lewat celah pintu terbuka dan jatuh di teras | Validasi `inBuilding === 783` per titik sampel |
| Pengganti 3D terlihat berbeda dari asli (model dipilih ulang) | `B.add` memakai `f` yang sama dan hash yang sama (`furniture.js:604–606`), jadi model dan warna sama; P2 membandingkan potret |
| Bayangan lama tertinggal | `refreshShadows` saat letak; cadangan: hanya di jeda |
| Pemain dipindah mode bertabrakan dengan `player.update` | Urutan `M.tick` → `player.update` (`main.js:1074–1080`); `me.vel` dinolkan; diuji P3 |
| Bentrok dengan alur lain di `collide.js`/`interiors.js`/`nav.js` | Hanya fungsi baru + satu baris di `furnAdd`/`drawFurn`; laporkan bila main bergerak |

## 12. Keputusan untuk Steven (bawaan dipakai bila tidak dijawab)

| # | Pertanyaan | Bawaan |
|---|---|---|
| 1 | Cara menggeser: pegang + W/S bebas dengan kunci ganjal otomatis, atau "ganjal otomatis" saja (tahan F 2 dtk di perabot ≤ 4 m dari pintu → perabot meluncur sendiri ke pintu; lebih murah, tanpa dorong bebas) | Pegang + W/S + kunci ganjal |
| 2 | Biaya menggeser/mengganjal | Gratis (palang tetap 100) |
| 3 | Jenis yang bisa digeser | Lemari, rak, kulkas, sofa, meja makan, meja kerja; ranjang, TV, meja kecil, tanaman tidak |
| 4 | Perabot rendah (sofa, meja) boleh jadi ganjal walau Terjangkit bisa mencakar lewat atasnya | Boleh |
| 5 | Terjangkit boleh mendobrak rintangan ronda di mana pun (bukan hanya di pintu) | Ya (mencegah pemain menyekat diri tanpa batas) |
| 6 | Lantai 2 dan tangga | Tidak bisa (lantai dasar saja; tangga dilarang) |
| 7 | Tarik (S) | Ada |
| 8 | Statistik "Perabot digeser / ganjal tembus" di layar akhir | Tidak (hanya di `M.st`) |
| 9 | Rekan bot ikut mengganjal | Tidak (sama dengan palang) |
| 10 | HP dan laju per jenis (§4.1), syarat ganjal `f.w ≥ D.w − 0,8`, luncur 0,9 m | Seperti tabel |

## 13. Yang BELUM saya verifikasi

- Isi `H.furn` rumah #783 (jenis, jumlah, letak) — tidak dijalankan; langkah 0. Kalau tidak ada lemari/rak/sofa di lantai dasar,
  rancangan ganjal tidak berguna di arena ini tanpa keputusan 3.
- Lebar pintu 1,7 m hanya dari komentar `ronda.js:420–421`; nilai `D.w` sebenarnya dicetak langkah 0.
- Lama `buildGen` untuk #783 (berapa frame pada 1,5 ms) — tidak diukur; menentukan rasa "pegang 0,4 dtk".
- Apakah sudut persegi yang terpotong lingkaran (≤ 0,09 m) cukup untuk tidak menembus kusen/sekat — belum dicoba.
- Apakah `col.step` pemain saat ditulis mode (bit kunci 1) meninggalkan sisa laju 1–2 frame (`player.js:1024–1025` meluruh, bukan
  nol) — `me.vel` dinolkan di rancangan, belum dicoba.
- Apakah nav benar-benar menutup sel ambang saat ganjal berdiri (titik wakil celah pintu memakai `RG` 0,24, `nav.js:16`, `:59–74`;
  ganjal di muka dalam, titik celah 0,1 m dari tepi luar) — P4/P5 memeriksa jalur Terjangkit.
- Biaya `refreshShadows` di adegan Ronda.
- Perilaku `repath`/`unstick` rekan di ruang yang tersekat.
- Port 8833 kosong atau tidak.

## 14. Templat paragraf HANDOFF (diisi integrator)

> ## NN. Ronda Malam milestone 2b — dorong perabot (tgl) — STATUS, `?v=…`
> - **Rancangan**: `docs/rancangan/2026-12-03/dorong-perabot.md`; keputusan Steven: ….
> - **Kait baru**: `col.moveFurn/furnSolid` + `f.pi`; `nav.forget`; `interiors.refresh` + `f.off`; `env.interiors/furniture`.
>   BR tidak memanggil satu pun.
> - **Perilaku**: tahan F 0,4 dtk di perabot (lemari, rak, kulkas, sofa, meja) → W dorong / S tarik …; ganjal di muka dalam pintu
>   (`f.w ≥ D.w − 0,8`), lapis palang → daun → ganjal; Terjangkit mendobrak rintangan ronda yang menghalangi; HP pulih tiap
>   gelombang.
> - **Data #783**: perabot lantai dasar …; layak ganjal ….
> - **Uji (Chrome sungguhan)**: P0–P12 = …; pukulan Pejalan palang/pintu/ganjal …/…/…; laga penuh …; 0 galat.
> - **Kinerja**: memegang … ms; `refresh` … frame; jalur pertama setelah `forget` … ms; laga … vs dasar ….
> - **Menyimpang dari rancangan** / **Kekurangan** / **Belum diuji**: … (suara didengar, ponsel, manusia).
> - **Berikutnya**: ….

### Berkas penting

- `web/game/modes/ronda.js` — semua logika mode (palang `:418–517`, `otak` `:150–181`, `bash` `:182–208`, `rules` `:522–534`)
- `web/map/collide.js` — `furnAdd` `:86–94`, `addLayer/removeLayer` `:923–941`, `setDoor` `:314–331`, kembalian `:960`
- `web/game/nav.js` — pengosongan cache `:166–171`, pintu diabaikan `:156`, kembalian `:413`
- `web/map/interiors.js` — `ITEMS` `:1010`, `drawFurn` `:1553`, `frec` `:1180`, loop `update` `:1784–1830`
- `web/map/furniture.js` — `begin/commit/show/hide` `:626–687`, kembalian `:763–773`
- `web/game/main.js` — `env` `:694–702`, urutan frame `:1074–1080`, `melee` `:565–589`
- `web/game/bots.js` — `goLevel/viaDoor` `:584–647`, pintu di `steer` `:1880–1885`, `KIT` `:2035`
- `web/game/modes/arena/palma.js` — `home` `:23`
- `.wt/_tools/t/uji6.js`, `.wt/_tools/uji6-serve.mjs`, `.wt/_tools/t/u6/palang.js` — pegangan uji Chrome sungguhan
