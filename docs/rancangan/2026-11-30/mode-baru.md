Catatan untuk koordinator: sesi ini baca-saja. Saya tidak menjalankan server uji maupun Chrome (peran perancang melarang mengubah keadaan sistem), jadi arena dipilih dari analisis node atas data + `collide.js` + `nav.js` (skrip inline, tanpa berkas keluaran), belum dilihat di game. Satu penyimpangan kecil: saya sempat membuat folder kosong `/private/tmp/claude-642194880/-Users-2403077-Documents-web/a604523a-8416-4fc1-ab46-63ef576c3282/scratchpad/design-mode/` dengan `mkdir`; tidak ada berkas lain yang dibuat atau diubah, tidak ada commit, tidak ada query DB.

## RINGKASAN

- **Tidak ada pertanyaan yang memblokir milestone pertama.** Sembilan keputusan untuk Steven ada di §0, semuanya punya bawaan. Semua angka di rancangan adalah perkiraan; tidak ada yang dibangun atau diukur.
- **Temuan yang menentukan arsitektur:**
  - Satu pertandingan = satu muat halaman (`lobby.js` 827–828 `location.reload()`). Mode boleh mengubah dunia sesukanya (pintu, lampu, loot, bot) tanpa membereskan.
  - 99 bot, loot, dan kendaraan dibuat saat muat (`main.js` 509, 150, 166), sebelum mode dipilih. Mode arena cukup mengaktifkan sebagian bot. Bot yang tidak dipakai dibiarkan `state = 'plane'`; kode yang ada sudah mengabaikannya (tidak digambar, tidak ditembak, tidak berpikir).
  - Batas arena = objek `zone` yang dibekukan di satu lingkaran (`zone.mode = 'final'`, `zone.cur = {x, y, r}`). Dinding ungu, lingkaran minimap, vinyet "di luar", luka di luar batas, dan logika bot kembali ke dalam ikut gratis. `zone.js` tidak diubah.
  - `serve.mjs` sudah mengekspos `ctx`. Runtime mode digantung di `ctx.match`, jadi uji headless jalan tanpa mengubah alat lama.
- **Fondasi:** BR TIDAK dipindah berkas. BR tetap di `main.js` di balik objek `BR = { id: 'br', br: true }` dan ±17 titik kait satu baris; isi `startMatch` lama dibungkus utuh jadi `startBR()`. Mode baru hidup di `web/game/modes/*` dan menerima `env` (API host). Alasan: memindah ±250 baris dari closure 1.000 baris berisiko regresi dan tidak menambah kemampuan. Pemindahan fisik BR ke `modes/br.js` dicatat sebagai pekerjaan opsional paling akhir.
- **Berkas yang disentuh fondasi:** `main.js`, `bots.js`, `player.js`, `lobby.js`, `lobby.css`, `quests.js`, `hooks.js` (komentar), `loot.js` (+`clear`), `vehicles.js` (+`clear`), `audio.js` (+1 ekspor). TIDAK disentuh: `weapons.js`, `icons.js`, `skins.js`, `rig.js`, `hud.js`, `zone.js`, `royale.html`, aset senjata/kostum. Tidak ada tumpang-tindih dengan `wip/senjata-m4d`, `wip/senjata-c7`, `.wt/kostum-m3b`.
- **Mode dan nama orisinal (bawaan):** Tarung Bebas (FFA 10 petarung), Tarung Tim (6 lawan 6), Sabotase Gardu (5 lawan 5, Penyusup vs Penjaga, perangkat "Pengacau", titik "Gardu Barat/Timur", uang ronde "Dana"), Ronda Malam (bertahan gelombang, musuh "Terjangkit": Pejalan, Pelari, Gempal; markas "Pos Ronda", tanda gelombang bunyi kentongan).
- **Arena dari data:** Pasar Delapan (aula #926 11.240 m², 2 lantai, 15 bukaan; pusat (−588, 238), R 85) untuk Tarung; ruko The Prominence (tiga lorong 18–20 m × 160 m; pusat (−5, 1612), R 135) untuk Sabotase Gardu; Sutera Palma rumah #783 (−168, 804), R 85 untuk Ronda Malam. Ruko Crystal 8 DITOLAK: tembok keliling Orlanda membelah arenanya jadi dua bagian yang tidak tersambung (55 % / 29 %).
- **Zombie tanpa sistem render baru di milestone pertama:** Terjangkit = bot cadangan yang didaur ulang. Kerumunan `rig.js` sudah ber-instans + LOD (6 LOD0, 22 LOD1, sisanya ±1,2 rb segitiga), jadi draw call tidak naik. Yang ditambah hanya kait `b.brain`, `b.poseFx`, dan kait pintu di `bots.js`. Batas awal 48 Terjangkit hidup.
- **Koin:** tetap hanya dari misi. Misi lama hanya dihitung dari BR; tiap mode punya templat misi sendiri yang baru muncul setelah mode itu pernah dimainkan (mekanisme `need` yang sudah ada). Plafon koin harian tidak berubah.
- **Eksekusi:** gelombang 1 = alur A `mode-dm` (fondasi + Tarung Bebas + Tarung Tim) sejajar alur B `mode-aset` (alat audit arena, data arena, properti Blender). Gelombang 2 setelah Steven bilang "gabung mode-dm" = alur C `mode-ronda` sejajar alur D `mode-gardu`. Fondasi sudah memuat semua kait bersama supaya C dan D hanya menambah berkas.
- **Risiko terbesar:** (1) batas arena lingkaran kurang pas untuk blok persegi The Prominence (R 135 memuat jalan luar); (2) bot rekan/musuh sulit dibedakan mata di mode tim, ditangani dengan warna seragam per tim + penanda; (3) kualitas bot bertahan/menyerang titik di Sabotase Gardu belum pernah ada padanannya di kode.

## ISI BERKAS RANCANGAN — simpan ke `.wt/_plans/2026-11-30/mode-baru.md`

```markdown
# Mode baru — fondasi mode, Tarung Bebas/Tim, Sabotase Gardu, Ronda Malam (30 Nov 2026)

Permintaan Steven: "mau bisa ada mode lain: zombie, terus kek counter strike, deathmatch". Battle royale tetap mode bawaan dan tidak boleh regresi.
Dasar: main `43f4339`. Semua nomor baris merujuk commit itu. Sesi rancang baca-saja: tidak ada yang dibangun, diukur, atau dilihat di game; semua angka adalah perkiraan.
Aturan tetap: orisinal (tanpa nama, peta, karakter, seni, suara, UI game lain); tanpa flag/env khusus tes; koin uji hanya lewat snippet konsol; ID & harga skin tetap; indeks gedung stabil; commit ke main hanya setelah Steven bilang "gabung <nama>".

## 0. Keputusan untuk Steven (semua punya bawaan; tidak ada yang memblokir alur A)

| # | Pertanyaan | BAWAAN bila tidak dijawab |
|---|---|---|
| 1 | Nama mode | Tarung Bebas · Tarung Tim · Sabotase Gardu · Ronda Malam. Nama ada di satu tabel (`modes/index.js`), mudah diganti |
| 2 | Istilah Sabotase Gardu | Tim Penyusup (menyerang) vs Penjaga (bertahan); perangkat "Pengacau"; titik "Gardu Barat" dan "Gardu Timur"; uang ronde "Dana"; alat jinak "Tang Potong" |
| 3 | Varian zombie pertama | Ronda Malam = bertahan 10 gelombang bersama 3 bot rekan; Terjangkit mendobrak pintu rumah (terdengar). Palang pintu + dorong perabot = milestone berikutnya. Varian lain (Infeksi, Evakuasi) ditunda |
| 4 | Ukuran | Tarung Bebas 10 petarung; Tarung Tim 6 lawan 6; Sabotase Gardu 5 lawan 5; Ronda Malam 4 orang, ≤ 48 Terjangkit sekaligus |
| 5 | Arena | Tarung: Pasar Delapan. Sabotase: ruko The Prominence. Ronda: Sutera Palma. Satu arena per mode dulu |
| 6 | Panjang laga | Tarung Bebas 30 kill atau 8 menit; Tarung Tim 60 kill atau 10 menit; Sabotase menang 5 ronde (tukar sisi setelah ronde 4, maks 9); Ronda 10 gelombang |
| 7 | Hadiah | Koin tetap hanya dari misi. Misi lama dihitung dari BR saja; tiap mode punya misi sendiri. Tanpa koin langsung per laga |
| 8 | Suasana Ronda Malam | Senja berkabut (eksposur + kabut, murah). Malam penuh = pekerjaan terpisah |
| 9 | Urutan setelah Tarung | Ronda Malam dan Sabotase Gardu dikerjakan sejajar. Bila hanya boleh satu: Ronda Malam dulu |

## 1. Temuan

**Struktur pertandingan (`web/game/main.js`)**
- Satu pertandingan per muat halaman: `lobby.js` 827–828 memuat ulang halaman untuk "Main lagi" dan "Kembali ke lobi"; `lobby.hide()` (314) membuang panggung. Tidak ada jalur reset. Akibat: mode boleh mengubah dunia tanpa membereskan.
- Dibuat saat muat, sebelum mode dipilih: `zone` (146), `loot.scatter(1.6)` (150), `vehicles.spawnAll()` (166), 99 bot (509), regu (511–528).
- Bagian khusus BR: `startMatch` (785–802: `applyParty`, `makeFlight`, `planJumps`, pesawat), `zone.update` + pesan (913, 918–921), ekor `kill()` (413–436: peti, regu habis, peringkat, menonton), `summary` (806–816), `eliminated` (452–463).
- Bagian yang sudah umum: `fire`, `hitAgents` (lewati `team` sama dan `state === 'plane'`), `damage`, `explode`, `melee`, `squadTick`, loop HUD.
- Bot `state === 'plane'` tanpa `flight`: `bots.update` (1985–1992) hanya `continue`; `draw` (2015) tidak menggambar; `perceive` (459), `hitAgents` (200), `explode` (385), `doorClear` mengabaikannya. Jadi bot cadangan tidak perlu disentuh.
- `mates`, `matePinObj`, `mateBuf` (692, 711) berukuran 3 rekan sejak muat. Regu pemain di mode apa pun harus ≤ 4 orang.
- `bots.js` melunakkan antar-bot: sebaran ≥ 3,0° (1895), reaksi +0,35 dtk (951), kerusakan × 0,5 (`main.js` 307). Di mode tim ini membuat bot rekan lemah; perlu bisa diatur per mode.
- `bots.js` sudah punya jalur tinju untuk bot tak bersenjata (`fightSeen` 961–968, `steer` 1723–1726, 1862–1872 → `combat.melee`). Itu dasar Terjangkit.
- `roamDest` (730) memilih simpul jalan acak di dalam `zone`; di arena kecil hampir selalu jatuh ke pusat. Perlu kait tujuan per mode.
- Bot tidak saling bertabrakan. Gerombolan akan menumpuk di satu titik bila tidak dipisah.

**Lobi, meta, HUD**
- Chip mode (`lobby.js` 359) statis; teksnya diisi `drawSquad` (552–554). Layar akhir (803–805) berkalimat BR.
- Koin hanya dari misi (`quests.js`; 3 harian + 2 mingguan per periode). Mode yang lebih mudah hanya mempercepat tuntas, tidak menaikkan plafon.
- `hud.js` mengekspos `el` (340). `[hidden] { display: none !important }` berlaku global (`map/alsut3d.css` 32). Elemen BR bisa disembunyikan dan UI mode bisa ditambahkan tanpa mengubah `hud.js`.
- `hud.update` menulis panel zona dari `s.zone`; `vigZone` menyala sendiri bila `outside > 0`.

**Render kerumunan (`map/rig.js` 805, 1358–1513)**
- Tubuh ber-instans per varian × 4 LOD + bayangan; batas `k0: 6` (≤ 11 m, ±11 rb segitiga), `k1: 22` (≤ 42 m, ±4 rb), sisanya ±1,2 rb / ±240. Draw call tidak bergantung jumlah.
- `crowd.setOutfit(i, outfit, look)` bisa dipanggil ulang kapan saja. Tulang rig = `Object3D` biasa dan `rig.updateWorld()` publik, jadi pose tambahan bisa dipasang dari luar tanpa mengubah `rig.js`.

**Pintu dan perabot**
- Daun pintu hanya ada di rumah (`interiors.js` 1704: `if (!L || H.kind) return`). Ruko, aula, lobi menara = bukaan tanpa daun.
- Keadaan pintu satu sumber di `col.doors` (`setDoor`, `doorAhead`, `doorTick`, `fitDoor`). Bot membuka pintu di `steer` (1807–1810).
- Perabot: collider statis dari `furnAdd`; lapisan dinamis ada (`addLayer`/`removeLayer`) tetapi instans perabot belum bisa dipindah. "Dorong perabot" butuh kerja di `furniture.js`; bukan milestone pertama.
- Hanya pemain yang bisa melompati jendela (`player.js` `vaultSpot`). Bot dan Terjangkit masuk lewat pintu.

**Arena (analisis node: `planHomes` + `createCollider` + `wallPlan` + `nav.segFree`, kisi 1,5–2 m)**

| Kandidat | Pusat, R | Isi | Bebas / dalam gedung | LOS acak (semua / > 60 m) | Komponen jalan terbesar |
|---|---|---|---|---|---|
| Pasar Delapan | (−583, 245), 80 | aula #926 + 4 blok 2 lantai | 31 % / 55 % | 12 % / 5 % | 94 % |
| The Prominence | (−5, 1612), 135 | 11 blok ruko 2 lantai (203 unit) + 2 aula | – | 11 % / 6 % (R 110) | 96 % |
| Sutera Palma #783 | (−168, 804), 80 | 32 rumah (12 dua lantai) | – | – | 92 % |
| Ruko Crystal 8 | (−591, 366), 78 | 33 rumah + 29 aula kecil | 66 % / 19 % | 31 % / 18 % | 55 % + 29 % (terbelah tembok) |
| Town Centre | (−354, −56), 95 | campur + 2 menara | 62 % / 24 % | 12 % / 5 % | 87 % |

- Pasar Delapan: aula #926 pusat (−588, 225), 159 × 114 m, tinggi 15,5 m, 15 bukaan, berlantai 2; blok #922, #923 (±(−612, 302)) dan #924, #925 (±(−533, 280)), masing-masing 690–850 m², 2 lantai, 2 pintu. Tidak ada tembok kompleks atau menara di dalam R 85.
- The Prominence: empat pasang deret ruko utara–selatan (#852/#851, #856/#855, #860/#859, #863/#862) panjang 99–148 m; lorong di x ≈ −55, −5, 45 selebar 17,5–20 m, garis pandang lurus 160 m; penutup utara #850, #854, #858, #861; aula #853, #857 di selatan. Lorong hanya tersambung di ujung utara dan selatan. Jarak jalan: (−5, 1508) → (−55, 1650) 166 m; → (45, 1652) 182 m; (−5, 1706) → kedua titik 83–87 m; antar-titik 152 m. Tidak ada menara dalam R 135.
- Sutera Palma #783: rumah 2 lantai 157 m², 3 ruang, pintu (−168,2; 811,4) dan (−169,3; 795,6), kaki tangga (−173,3; 810,2); ujung barat satu deret rumah, lahan terbuka di barat, deret rumah di utara, timur, selatan.
- Rumah bertipe menara punya lift ke atap dan lantai kantor yang tidak terjangkau bot. Arena dipilih tanpa menara.
- Lingkaran kurang pas untuk blok persegi: R 104 memotong sudut The Prominence sehingga lorong tampak terputus; R 135 memuat semuanya tetapi ikut memuat jalan luar.

**Alat uji**
- `serve.mjs` menyuntik `window.__G` dari daftar `NAMES`; `ctx`, `hud`, `lobby`, `bots`, `zone`, `loot`, `vehicles`, `startMatch`, `finish`, `damage`, `kill` sudah ada. Objek baru di `start()` tidak otomatis terlihat, jadi runtime mode digantung di `ctx.match`.
- `integ/asap.sh` terikat main + port 8830. Eksekutor memakai salinan berparameter.
- `lintas.js` (bot diam + lintasan tembus), `m4b-perf.js` (draw call, segitiga, selang rAF), `vwaktu.js` (waktu virtual) dipakai apa adanya.

**Cabang lain**
- `wip/senjata-m4d`, `wip/senjata-c7`: `tools/blender/{weapons,gunkit}.py`, `web/game/assets/weapons/*`, `icons.js`, `weapons.js`.
- `.wt/kostum-m3b` (belum commit): `tools/blender/costume*.py`, `skins.js`, `assets/costumes/*`.
- Rancangan ini tidak menyentuh satu pun berkas itu.

## 2. Perintah (persis)

    R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools
    # alur A (ganti nama/port untuk alur lain: B 8861 9361/9461 · C 8862 9362/9462 · D 8863 9363/9463)
    W=$R/.wt/mode-dm; S=/tmp/sr-mode-dm; mkdir -p $S
    (nohup node $T/serve.mjs $W/web 8860 > $S/serve.log 2>&1 &); (nohup node $T/cdpd.mjs 9360 9460 1280x720 1 > $S/cdpd.log 2>&1 &); export CDP_API=9360
    $T/cdp open http://127.0.0.1:8860/royale.html; $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180; $T/cdp run $T/setup.js
    # garis dasar BR (K0): matikan serve, sajikan $R/web di 8860, ulangi open/wait/setup, lalu:
    $T/cdp run $T/lintas.js 300                       # bot diam, lintasan tembus (halaman segar, Sulit)
    $T/cdp run $T/m4b-perf.js 100 '' 300 alami        # draw call, segitiga, selang rAF (halaman segar)
    $T/mode-asap.sh $R/web 8860 9360 $S/asap-main.jpg # salinan asap.sh berparameter
    $T/cdp run $T/mode-br-tanda.js                    # tanda BR: kunci ringkasan, kunci data-h HUD, teks chip lobi
    # mode
    $T/cdp eval 'window.__G.ctx.setMode("dm"); window.__G.startMatch(); 1'
    $T/cdp run $T/mode-dm-uji.js                      # kriteria D1–D7
    node $T/mode-arena.mjs $W/web pasar8              # audit arena (node, tanpa peramban)
    $T/cdp park
    # akhir sesi: pkill -f "cdpd.mjs 9360"; pkill -f "serve.mjs .*8860"

Alat baru, semua di `.wt/_tools`, berawalan `mode-`; alat lama tidak diubah:
- `mode-asap.sh <web> <port> <api> [gambar]`: isi `integ/asap.sh` dengan path dan port sebagai argumen.
- `mode-br-tanda.js`: mengembalikan JSON { kunci `summary` (lewat `matchHooks.onEnd` yang dibungkus sementara di halaman uji), daftar `data-h` di `#hud`, jumlah anak `#hud`, teks `[data-modeb]`/`[data-modee]`/`[data-startsub]` untuk regu 1 dan 4 }.
- `mode-arena.mjs <web> <arena>`: memuat `interiors.js`, `collide.js`, `walls.js`, `nav.js` dengan stub `three` (pola `audit-lantai.mjs`), menambah rintangan `wallPlan(alsut-props.json)`, membuka semua pintu, lalu mencetak: komponen jalan terbesar (%), tiap titik muncul bebas/terjangkau, matriks saling-terlihat, jarak jalan antar-titik kunci, peta ASCII.
- `mode-dm-uji.js`, `mode-perf.js` (salinan `m4b-perf.js` yang memulai mode tertentu), `mode-lembar.sh` (lembar kontak).

Bila main bergerak selama pengerjaan: jangan rebase sendiri; lapor ke integrator.

## 3. Alur, urutan, titik commit

**Alur A — `mode-dm`** (worktree `.wt/mode-dm`, branch `wip/mode-dm` dari main; serve 8860, cdpd 9360/9460)

| # | Langkah | Commit |
|---|---|---|
| K0 | Rekam garis dasar BR pada main: `mode-asap.sh`, `lintas.js 300` × 2 muat (Sulit), `m4b-perf.js … alami` × 2, `mode-br-tanda.js` | — |
| F1 | `modes/index.js` + stub mode + kait `main.js` (§4.3), tanpa perubahan perilaku | `Mode F1: lapisan mode, BR di balik BR.br (tanpa ubahan perilaku)` |
| F2 | Kait `bots.js` (§4.4), semuanya diam secara bawaan | `Mode F2: kait bot (setRules, respawn, brain, poseFx, pintu)` |
| F3 | `player.js`, `loot.clear`, `vehicles.clear`, `audio.synth`, `modes/sfx.js` (§4.5) | `Mode F3: kait pemain, clear loot/kendaraan, suara mode` |
| F4 | Pemilih mode di lobi, layar akhir, `quests.js`, `hooks.js` (§4.6) | `Mode F4: pemilih mode di lobi, summary.mode, misi per mode` |
| — | Ulangi K0 pada cabang; bandingkan (R1–R8). Gagal → berhenti dan lapor | — |
| D1 | `modes/core.js`, `modes/ui.js`, `modes/modes.css`, `modes/arena/pasar8.js`, `modes/dm.js`: Tarung Bebas bisa dimainkan | `Mode D1: Tarung Bebas di Pasar Delapan` |
| D2 | Pemilih perlengkapan, perlindungan muncul, kamera penyingkir, papan skor, tujuan jelajah bot | `Mode D2: perlengkapan, perlindungan muncul, papan skor` |
| D3 | Tarung Tim | `Mode D3: Tarung Tim 6 lawan 6` |
| D4 | Ukur (D1–D7, R ulang), lembar, `penilaian.txt` | — |

**Alur B — `mode-aset`** (`.wt/mode-aset`, `wip/mode-aset` dari main; serve 8861, cdpd 9361/9461; sejajar dengan A)

| # | Langkah | Commit |
|---|---|---|
| B1 | `mode-arena.mjs`; audit tiga arena; potret 8 sudut per arena dari main (`__T.at`) | — (alat lokal) |
| B2 | `web/game/modes/arena/prominence.js`, `palma.js` menurut format §4.8 | `Mode aset: data arena The Prominence dan Sutera Palma` |
| B3 | `tools/blender/modeprops.py` → `web/game/assets/modes/modeprops.{glb,json}` (§8) | `Mode aset: modeprops v1 (Pengacau, kabinet gardu, kentongan, palang)` |

**Alur C — `mode-ronda`** dan **Alur D — `mode-gardu`**: dimulai dari main setelah "gabung mode-dm" (dan "gabung mode-aset"). Langkah di §6 dan §7. Keduanya sejajar.

Tiap commit diakhiri baris atribusi sesi eksekutor. Commit hanya di branch alurnya.

## 4. Fondasi (alur A, F1–F4)

### 4.1 Berkas baru
- `web/game/modes/index.js`: daftar mode + penyimpanan pilihan.
  - `MODES = { br, dm, tim, gardu, ronda }`; tiap entri `{ id, label, tag, info(n) → { name, sub, start }, soon, create(env) }`. `n` = jumlah anggota regu lobi.
  - `MODE_ORDER`, `storedMode()` (kunci `localStorage` `royale.mode`; tak sah atau `soon` → `'br'`), `saveMode(id)`.
  - `gardu` dan `ronda` terdaftar sejak F1 sebagai stub `soon: true` di berkasnya sendiri (`modes/gardu.js`, `modes/ronda.js`). Alur C dan D hanya mengganti isi berkasnya sendiri; `index.js` tidak mereka sentuh.
- `web/game/modes/core.js`: alat bersama mode arena (§4.8).
- `web/game/modes/ui.js` + `modes.css`: seluruh UI mode (§4.7). CSS dipasang lewat `<link>` yang dibuat `ui.js` (`new URL('./modes.css', import.meta.url)`), jadi `royale.html` tidak disentuh.
- `web/game/modes/sfx.js`: suara mode di atas `audio.synth()`.
- `web/game/modes/arena/<id>.js`: satu berkas per arena.
- Modul baru tidak perlu masuk import map (server mengirim `no-cache`). Semua impor memakai specifier relatif, jadi tetap satu instans modul dengan yang dipetakan import map.

### 4.2 Antarmuka

Aturan mode `M` (hasil `MODES[id].create(env)`; semua bidang opsional; BR = `{ id: 'br', br: true }`):

    M = {
      id, br,
      downs, crates, leave, botDmg,            // false/angka menimpa bawaan BR (tumbang, peti, boleh keluar lewat Esc, pengali luka antar-bot)
      start(),                                  // setelah bagian umum startArena()
      tick(dt, now),                            // tiap frame 'play', sebelum col.doorTick / bots.update
      frame(camera),                            // tiap frame setelah hud.mates: penanda dunia milik mode
      hud(now),                                 // ±20×/dtk, setelah hud.update
      damage(t, amount, part, attacker, w),     // → jumlah baru; ≤ 0 = batal
      kill(t, attacker, w, part),               // menggantikan ekor kill() BR
      specList(),                               // daftar yang boleh ditonton
      prompt(), use(), key(e), lock(), uiOpen(),// teks F · F ditekan (true = dipakai) · tombol (true = dipakai) · bit 1 gerak, bit 2 tembak · UI mode memegang mouse
      pins(list),                               // titik minimap tambahan
      summary(win, base),                       // objek untuk matchHooks.onEnd
    }

API host `env` (dirakit sekali di `main.js`, dekat baris 580):

    env = { D, W, scene, camera, col, zone, loot, bots, vehicles, nades, hud, audio, fx, agents, me, player, combat, homes, inArea, post, sun, hemi,
            now(), diff(), skill(),             // skill() = DIFFICULTY[diff]
            setTeams(groups),                   // [{ team, members }] ; regu yang memuat pemain menjadi mySquad (≤ 4 orang)
            spawn(a, sp, kit),                  // sp = { x, y, z, yaw } ; kit = { w: [jenis…], att, mags, vest, helmet, band, kit, frag, smoke, prot }
            dress(bot, palet),                  // bots.crowd.setOutfit(bot.i, { ...bot.outfit, ...palet }, bot.look)
            finish(win), spectate(a), refreshShadows(pos), stat }

- Bot cadangan tidak punya API: dibiarkan `state = 'plane'`. Mengaktifkan = `env.spawn`.
- `ctx.match = M`, `ctx.setMode(id)` (hanya saat `phase === 'menu'`; dipakai lobi lewat `onMode`, dan uji lewat `__G.ctx.setMode`).

### 4.3 Titik kait `main.js`

| # | Baris | Ubahan |
|---|---|---|
| H1 | 19, 29–35 | impor `giveWeapon` dari `./loot.js`; impor `MODES, MODE_ORDER, storedMode, saveMode` dari `./modes/index.js` |
| H2 | 177 | tambah `const BR = { id: 'br', br: true }; let modeId = storedMode(), M = BR;` |
| H3 | 233 (`fire`) | setelah `shooter.lastShot = now;`: `if (shooter.protUntil) shooter.protUntil = 0;` |
| H4 | 298 (`damage`) | baris baru sesudahnya: `if (M.damage) { amount = M.damage(t, amount, part, attacker, w); if (!(amount > 0)) return; }` |
| H5 | 307 | `: 0.5` → `: (M.botDmg ?? 0.5)` |
| H6 | 323 | `DOWNS && …` → `DOWNS && M.downs !== false && …` |
| H7 | 413–414 (`kill`) | pembuatan peti dibungkus `if (M.crates !== false) { … }` |
| H8 | sebelum 417 | `if (M.kill) { M.kill(t, attacker, w, part); return; }` (kepala `kill` 398–415 tetap umum) |
| H9 | 444 (`specNext`) | `const L = M.specList ? M.specList() : specAll ? agents : mySquad.members` |
| H10 | 536–580 (`ctx`) | tambah `match: null`, `setMode`, `modeKey: (e) => !!(M.key && M.key(e))`, `modeUse: () => !!(M.use && M.use())`, `modeLock: () => (M.lock ? M.lock() : 0)` |
| H11 | 746–751 | `createLobby` menerima `mode: modeId`, `modes` (daftar `{ id, label, tag, soon }`), `modeInfo: (id, n) => (id === 'br' ? null : MODES[id].info(n))`, `onMode: (id) => { modeId = id; saveMode(id); }` |
| H12 | 753, 764 | `specAll` → `(specAll \|\| M.leave)`; 762 tambah `&& !(M.uiOpen && M.uiOpen())` |
| H13 | 785–802 | `startMatch() { phase = 'play'; M = modeId === 'br' ? BR : MODES[modeId].create(env); ctx.match = M; if (M.br) return startBR(); startArena(); }`. `startBR()` = isi lama baris 787–801 tanpa diubah urutannya |
| H14 | 806–816 | setelah `summarySent = true;`: cabang non-BR memanggil `matchHooks.onEnd(M.summary(win, base))`; objek BR ditambah `mode: 'br'` |
| H15 | 913 | `const ev = M.br ? zone.update(dt) : null;`; setelah 923: `if (M.tick) M.tick(dt, now);` |
| H16 | 951, 965, 968, 972 | setelah `hud.mates`: `if (M.frame) M.frame(camera);`; `prompt: (M.prompt && M.prompt()) \|\| (ekspresi lama)`; `pins: M.pins ? M.pins(ekspresi lama) : (ekspresi lama)`; setelah `hud.update(…)`: `if (M.hud) M.hud(now);` |
| H17 | dekat 464 | fungsi baru `spawnAgent`, `setTeams`, `startArena`, objek `env` |

`startArena()` (urutan): `lobby.hide(); hud.show(true); flight = null; plane.visible = false; col.resetDoors(); bots.setDifficulty(diff); loot.clear(); vehicles.clear(); player.reset(); startedAt = now; audio.engineLevel(0); M.start(); matchHooks.onStart({ diff, mode: M.id })`.

`spawnAgent(a, sp, kit)`:
- keluarkan dari `downed`; `alive = true`, `state = 'ground'`, `hp = 100`, `down/prone/crouch = false`, `grounded = true`, `vy = 0`, `reloadEnd/healEnd = 0`, `vestHp/helmetHp = undefined`, `vehicle = null`, `boost = 0`; posisi, `vel`, `yaw`.
- `weapons = [null, null, null]` lalu `giveWeapon` per jenis; `att` dipasang ke senjata slot 0; peluru cadangan = isi magasin × `kit.mags`, dijepit `AMMO_CAP`; obat, granat, rompi, helm; `cur` = slot terisi pertama; `protUntil = now + (kit.prot || 0)`.
- pemain: `spec = null`, `player.respawn(sp.yaw)`, `refreshShadows(a.pos)`; bot: `bots.respawn(a)`; lalu `refreshSquad(a.sq)`.

`setTeams(groups)`: objek `mySquad` dipertahankan (ia `const`, dirujuk di banyak tempat); anggotanya diganti di tempat seperti `applyParty` (772–775: `mates.length = 0`, `sqRows.length = 0`, isi ulang); `squads.length = 1`, regu lain dibuat baru; `a.team`, `a.sq`, `a.slot`, `a.ally` ditulis ulang; `refreshSquad` semua. Tolak (lempar galat) bila regu pemain > 4.

Yang TIDAK digerbang karena sudah aman: pesawat (`flight = null`: semua pemakaian sudah dijaga `if (flight)` atau `me.state === 'plane'`), luka di luar zona (922), `border`, `squadTick`, `zoneCircles`.

### 4.4 Kait `bots.js` (semuanya tidak aktif bila tidak dipakai)

| # | Baris | Ubahan |
|---|---|---|
| B1 | 304–316 | literal `b.ai` dipindah utuh ke `function freshAI()` tepat di atas loop; loop memanggil `b.ai = freshAI()` (urutan panggilan acak tetap) |
| B2 | dekat 262 | `let RULES = {};` dan `const KIT = { go, think, endFight, weapon, equipBest, lvOf, spend, nav, G };` (didefinisikan setelah fungsi-fungsinya ada) |
| B3 | 730 | awal `roamDest`: `if (RULES.roam) { const r = RULES.roam(b); if (r) return r; }` |
| B4 | 951 | `0.35` → `(RULES.botReact ?? 0.35)` |
| B5 | 1639, 1641 | sebelum `warnCover`: `if (RULES.idle && RULES.idle(b, now)) return;`; kecepatan `5` → `(RULES.roamSpd \|\| 5)` |
| B6 | 1726 | `speed = SKILL.sprint` → `speed = b.zSpd \|\| SKILL.sprint` |
| B7 | 1809 | `col.setDoor(D, true, null, now, b)` → `(b.noDoor ? !!(RULES.door && RULES.door(b, D, now)) : col.setDoor(D, true, null, now, b))` |
| B8 | 1895 | `3.0` → `(RULES.botErr ?? 3.0)` |
| B9 | 1995–1997 | setelah baris `b.down`: `if (RULES.freeze) { b.vel.set(0, 0); b.moveSpeed = 0; continue; }`; `think(b, now)` → `if (b.brain) b.brain(b, now, KIT); else think(b, now);` |
| B10 | 2077 | setelah `b.rig.pose(p, pdt);`: `if (b.poseFx) { b.poseFx(b, p, pdt); b.rig.updateWorld(); }` |
| B11 | 2080 | argumen ransel `true` → `!b.noPack` |
| B12 | 1942–1966 | API baru: `setRules(r) { RULES = r \|\| {}; }`, `kit: KIT`, `respawn(b)` |

`respawn(b)`: `b.ai = freshAI(); b.ai.mode = 'roam'; b.ai.next = Math.random() * 0.2; b.posed = false; b.deadT = 0; b.corpseFit = undefined; b.goneAt = 0; b.landAt = null; b.landChute = false; b.pose.dead = false;`.

### 4.5 `player.js`, `loot.js`, `vehicles.js`, `audio.js`
- `player.js` 146 (keydown, setelah `if (!ctx.playing()) return;`): `if (ctx.modeKey && ctx.modeKey(e)) { e.preventDefault(); return; }`. Letaknya sebelum cabang "menonton" supaya tombol mode berlaku saat tersingkir.
- `player.js` 455 (`interact`, baris baru sesudahnya): `if (ctx.modeUse && ctx.modeUse()) return;`.
- `player.js` 1002: `const lk = ctx.modeLock ? ctx.modeLock() : 0;` lalu `spK` bernilai 0 bila `lk & 1`; 1057–1058: tinju/tembak dilewati bila `lk & 2`.
- `player.js` 1213: metode baru `respawn(yaw)` = reset `st` seperti `reset()` (1216–1217) tanpa `applyEquipped`, dengan `yaw`, `pitch: -0.05`, `swim/dive: false`, `breath: 1`; `nadeAbort()`; tutup panel loot; `vm.show(jenis senjata di tangan)`.
- `loot.js` 278: `clear()` = semua `alive = false`, `items.length = 0`, `cans.length = 0`, `grid.clear()`, `dirty = true`.
- `vehicles.js` 1062: `clear()` = sembunyikan `root` semua kendaraan, `list.length = 0`, `blobs.count = 0`. Periksa dulu tidak ada indeks kendaraan lain di modul; kalau ada, kosongkan juga.
- `audio.js`: `export const synth = () => (ok() ? { ctx, tone, burst } : null);`.
- `modes/sfx.js`: `cue(nama, jarak, pan)` untuk `hitung`, `mulai`, `menang`, `kalah`, `muncul`, `beli`, `tolak`, `pasang`, `terpasang`, `bip`, `jinak`, `kentongan`, `geram`, `cakar`, `dobrak`, `jebol`. Semua sintesis dari `tone`/`burst`; ledakan memakai `audio.boom`. Parameter awal tebakan; tiap alur menyetel entri miliknya saja.

### 4.6 Lobi, misi, ringkasan
- `lobby.js` 359: `<div class="lb-mode">` → `<button type="button" class="lb-mode" data-act="mode">`; `lobby.css`: `font: inherit; color: inherit; text-align: left; cursor: pointer` untuk `.lb-mode`.
- `lobby.js`: `let mode = o.mode`; `case 'mode'` membuka modal berisi kartu `.lb-opt` per mode (nama, `tag`; `soon` → `disabled` + "Segera hadir"); `case 'pickmode'` → `mode = d.id; o.onMode(mode); drawSquad()`.
- `drawSquad` 552–554: `const mi = o.modeInfo(mode, n);` bila `mi` ada pakai `mi.name`, `mi.sub`, `mi.start`; bila `null` teks lama persis.
- `showEnd` 803–805: `const E = s.end;` bila ada pakai `E.kicker`, `E.title`, `E.sub`, `E.stats`; bila tidak, jalur lama persis.
- `quests.js` `applyMatch`: `const mode = s.mode || 'br'`. Templat berlaku bila `t.modes === '*'`, atau `t.modes` memuat `mode`, atau (tanpa `t.modes`) `mode === 'br'`. Templat `play` diberi `modes: '*'`. Statistik karier lama hanya naik di BR; mode lain ke `stats.byMode[mode] = { matches, wins, kills }`.
- Templat misi mode (semua ber-`need`, jadi baru masuk undian setelah bidangnya pernah diterima); `EXT_FIELDS` ditambah bidang-bidang itu:

| id | need | modes | Teks | Tingkat [sasaran, koin] |
|---|---|---|---|---|
| `dm_kill` | `dmKills` | dm, tim | "n kill di Tarung" | [10,110] [20,160] [30,230] |
| `dm_top` | `dmPlace` | dm | "Masuk 3 besar Tarung Bebas n kali" | [1,120] [2,180] [3,250] |
| `ronda_wave` | `rondaWave` | ronda | "Bertahan sampai gelombang n" (terbaik) | [3,120] [5,180] [8,250] |
| `ronda_kill` | `rondaKills` | ronda | "Lumpuhkan n Terjangkit" | [40,110] [80,160] [150,230] |
| `gardu_round` | `garduRounds` | gardu | "Menangkan n ronde Sabotase Gardu" | [2,120] [4,180] [6,250] |
| `gardu_obj` | `garduObj` | gardu | "Pasang atau jinakkan Pengacau n kali" | [1,130] [2,180] [3,240] |

- Ringkasan non-BR: `{ mode, win, diff, kills, damage, headshots, weaponKills, matchSec, surviveSec, end: { kicker, title, sub, stats: [[label, nilai], …] }, …bidang mode }`. `rank`/`total` tidak diisi (statistik peringkat BR tidak tersentuh).
- `hooks.js`: komentar `summary.mode` saja.

### 4.7 `modes/ui.js`
`createModeUi(hud)` → dibuat hanya oleh mode non-BR (di BR tidak ada simpul tambahan di `#hud`). Saat dibuat: `hud.el.zone.hidden = hud.el.aliveBox.hidden = hud.el.sqBox.hidden = true`. Semua tulisan DOM lewat pemeriksaan "berubah?", tanpa `backdrop-filter`.

| Komponen | API | Isi |
|---|---|---|
| Bilah atas | `top({ left, right, time, label, tone })` | skor kiri · waktu + label · skor kanan |
| Garis tujuan | `goal(teks)` | satu baris di bawah bilah |
| Spanduk | `banner(besar, kecil, tone, detik)` | "RONDE 3", "GELOMBANG 4" |
| Muncul lagi | `respawn({ by, left, kits, sel })` / `respawn(null)` | penyingkir, hitung mundur, pilihan perlengkapan 1–5 |
| Papan skor | `board(baris \| null)` | nama, K, D, skor; warna tim; tampil selama Tab ditahan |
| Toko | `shop({ dana, kategori, pilihan }) \| shop(null)` | papan-ketik saja: B buka, angka pilih, B tutup |
| Penanda dunia | `marks(list, camera)` | ≤ 8 penanda (rekan tim, titik, perangkat), proyeksi sendiri |
| Peringatan batas | `outside(on)` | "Di luar arena · kembali" |
| Cincin aksi | `hold(teks, k) \| hold(null)` | pasang, jinakkan, palang |

### 4.8 `modes/core.js` dan format arena

    // modes/arena/<id>.js
    export default { id, name, c: [x, y], r, dps,
      spawns: [[x, y, z, yaw], …], sides: { a: [[x, y], …], b: [[x, y], …] }, hot: [[x, y], …],
      sites: { barat: { x, y, r }, timur: { x, y, r } }, posts: { … }, home: { b, doors, stair } }   // bidang khusus mode opsional

- `setupArena(env, A)`: `zone.cur = { x, y, r }; zone.next = null; zone.mode = 'final'; zone.phase` dipilih supaya `zone.def.dps` ≈ `A.dps` (fase 3 = 3/dtk, fase 4 = 5/dtk); `zone.wall.visible = true; zone.place()`.
- `createSpawner(env, A)` → `pick(a, daftar)`: nilai tiap titik = jarak ke musuh terdekat (jenuh di 45 m) − 30 bila terlihat musuh ≤ 60 m (`col.los`) − 40 bila ada agen ≤ 4 m − 15 bila ≤ 20 m dari tempat tumbang terakhir + acak 0–6; ambil terbaik, lalu `col.findFree(x, y, 6, 0.5)`.
- `KITS`: lihat §5. `timer`, `papan(agents)` (baris papan skor), `base(env)` (bidang ringkasan umum).
- Hitung mundur 4 dtk di awal semua mode arena (`lock()` = 3, `RULES.freeze`): interior di sekitar titik muncul sempat dicicil dan shader terkompilasi sebelum bergerak.

## 5. Tarung Bebas dan Tarung Tim (alur A, D1–D3)

**Aturan**
- Tarung Bebas: pemain + 9 bot, semua lawan semua. Menang = 30 kill pertama, atau kill terbanyak saat 8:00. Seri waktu → peringkat menurut kill lalu kematian.
- Tarung Tim: 6 lawan 6. Regu pemain = pemain + rekan lobi (0–3); sisa kursi diisi bot dalam regu ≤ 3 orang. Menang = 60 kill tim, atau unggul saat 10:00.
- Tanpa tumbang (`downs: false`), tanpa peti (`crates: false`), tanpa tembak kawan, boleh keluar lewat Esc (`leave: true`).
- Muncul lagi 3 dtk (Tim 4 dtk). Perlindungan muncul 2,5 dtk; gugur saat menembak (H3). Kill = +25 HP (maks 100).
- Antar-bot: `botDmg: 0.8`, `botErr: 2.2`, `botReact: 0.15`, `roamSpd: 5.6`.

**Mesin keadaan**: `siap (4 dtk, beku)` → `main` → `selesai (2 dtk spanduk)` → `env.finish(win)`.

**Perlengkapan** (`KITS`; tombol 1–5 saat menunggu muncul; bot acak berbobot):

| # | Nama | Slot 0 | Slot pistol | Lain |
|---|---|---|---|---|
| 1 | Serbu | Senapan Garuda | Pistol P9 | 1 granat |
| 2 | Gesit | SMG Kilat | Revolver Kobra | 1 asap |
| 3 | Dobrak | Shotgun Badai | Pistol P9 | 1 granat |
| 4 | Jitu | DMR Elang + scope 4× | Pistol P9 | — |
| 5 | Tekan | SMR Gempa | Pistol P9 | — |

Semua: rompi lv.2, helm lv.1, 2 perban, cadangan 4 magasin.

**Arena Pasar Delapan** (`modes/arena/pasar8.js`): `c: [-588, 238]`, `r: 85`, `dps: 4`.
- Alasan: 55 % ruang dalam aula berkios (jarak dekat), pelataran keliling, empat blok 2 lantai di utara; tanpa tembok kompleks, menara, atau air; satu komponen jalan 94 %; hanya 5 gedung berinterior (ringan).
- `spawns` awal (hasil sampling terjauh, jarak antar-titik ≥ 26 m; 20 dari 91 pasang saling terlihat): (−659, 211), (−513, 255), (−603, 285), (−581, 213), (−649, 265), (−561, 261), (−621, 231), (−593, 251), (−529, 227), (−633, 293), (−577, 301), (−621, 263), (−649, 237), (−563, 233). Titik ber-x antara −660 dan −520 dengan y 205–270 ada di dalam aula.
- `sides` (Tarung Tim): `a` barat = titik ber-x ≤ −621; `b` timur = titik ber-x ≥ −577.
- `hot` = `spawns` + (−588, 238). `RULES.roam(b)` memilih titik `hot` acak yang berjarak 25–90 m dari bot.
- Langkah pertama D1: `mode-arena.mjs … pasar8`; titik yang gagal diganti dari keluaran alat.

**Tim**: `env.setTeams` dengan regu berisi 1 (Bebas) atau ≤ 3–4 (Tim). `env.dress`: tim pemain ungu-emas (`shirt/sleeve '#503EBA'`, `trim '#D29F52'`), lawan jingga-arang (`shirt/sleeve '#b5651d'`, `pants '#26292f'`). Di Tarung Bebas semua bot memakai warna aslinya.

**HUD**: bilah atas (Bebas: "Kamu 12 · Teratas 15 / 30" + waktu; Tim: skor ungu | waktu | skor jingga); papan skor Tab; lapisan muncul lagi; penanda rekan tim ≤ 40 m; `pins` menambah rekan tim di minimap. Kartu senjata, darah, kill feed, kompas, minimap lama tetap.

**Kamera saat tersingkir**: `env.spectate(penyingkir)` selama hitung mundur, lalu `env.spawn`.

**Suara**: `hitung`, `mulai`, `muncul`, `menang`, `kalah`.

**Ringkasan**: `mode: 'dm' | 'tim'`, `dmKills`, `dmPlace` (Bebas), `end.title` "Juara Tarung Bebas" / "Peringkat #n" / "Tim menang" / "Tim kalah", `end.stats` kill, mati, kerusakan, tembakan kepala.

## 6. Sabotase Gardu (alur D; segarkan menurut §14 sebelum mulai)

**Aturan**: 5 lawan 5. Penyusup memasang Pengacau di Gardu Barat atau Gardu Timur; Penjaga mencegah atau menjinakkan. Tanpa muncul lagi di dalam ronde. Menang 5 ronde; tukar sisi setelah ronde 4; 4–4 → ronde penentu. Pemain mulai sebagai Penyusup.

**Mesin keadaan**

    siap(4) → [ beli(12, beku) → aksi(105) → (terpasang → sumbu(40)) → akhir(5) ] × n → tukar sisi(6) → … → selesai
    akhir ronde: semua Penyusup gugur sebelum pasang → Penjaga · semua Penjaga gugur → Penyusup · waktu habis tanpa pasang → Penjaga
                 · Pengacau meledak → Penyusup · Pengacau dijinakkan → Penjaga

**Angka**: pasang tahan F 3,5 dtk di dalam lingkaran gardu (r 6 m); jinakkan tahan F 7 dtk dalam 1,6 m (4 dtk dengan Tang Potong); kena tembak atau bergerak membatalkan.

**Dana**: awal 800; maks 10.000; kill +250; pasang/jinak +300; menang ronde +2.500; kalah +1.400 / 1.800 / 2.200 / 2.600 (beruntun). Selamat = senjata dibawa ke ronde berikut; gugur = kembali ke P9. Tukar sisi = semua kembali ke awal.

| Barang | Dana | Barang | Dana |
|---|---|---|---|
| Revolver Kobra | 500 | Senapan Petir | 2.400 |
| Shotgun Gada | 1.000 | Senapan Garuda | 2.600 |
| SMG Lebah | 1.100 | DMR Elang | 2.900 |
| SMG Kilat | 1.300 | SMR Gempa | 3.600 |
| Shotgun Badai | 1.500 | Runduk Rajawali | 4.200 |
| Rompi lv.1 / lv.2 + helm | 400 / 1.000 | Scope 2× / 4× | 200 / 400 |
| Granat / Asap | 300 / 200 | Magasin panjang | 300 |
| Perban (maks 2) | 100 | Tang Potong (Penjaga) | 300 |

**Arena The Prominence** (`modes/arena/prominence.js`): `c: [-5, 1612]`, `r: 135`, `dps: 5`.
- Alasan: tiga lorong sejajar yang hanya bertemu di ujung = tata letak tiga jalur alami; unit ruko terbuka 4,5 m tiap 5,2 m = ceruk berlindung; tanpa menara.
- Titik muncul Penyusup: jalan selatan sekitar (−5, 1508), sebar x −30…20. Penjaga: jalan utara sekitar (−5, 1706).
- Gardu Barat (−55, 1662), Gardu Timur (45, 1662), r 6. Perkiraan jarak jalan: Penyusup → gardu ±180–195 m (±28 dtk lari), Penjaga → gardu ±75 m (±12 dtk), antar-gardu ±125 m (±19 dtk).
- `posts` Penjaga: 2 per gardu (di ceruk ruko menghadap selatan), 1 di lorong tengah (−5, 1650).

**Tim**: Penyusup = regu pemain (≤ 4) + regu bot sisanya; Penjaga bot = lima regu berisi 1 (tiap bot pemimpin dirinya, tidak mengekor). Seragam: Penyusup jingga-arang, Penjaga ungu-emas; pemain selalu memakai skinnya sendiri.

**Bot** (`RULES` dari `modes/gardu.js`)
- Penyusup: tim memilih satu gardu per ronde; `roam` → titik masuk lorong lalu gardu; pembawa Pengacau yang sampai dan 1,5 dtk tidak melihat musuh → memasang. Setelah terpasang: `roam` → tiga titik jaga di sekitar gardu, lalu `idle`.
- Penjaga: `roam` → posnya; `idle` di pos dengan `a.mode = 'hold'`, `a.holdYaw` menghadap lorong. Setelah terpasang: semua `roam` → Pengacau; yang terdekat dalam 1,6 m dan 1 dtk tidak melihat musuh → menjinakkan.
- Pembawa = pemain bila ia Penyusup; Pengacau jatuh saat pembawanya gugur; rekan mengambil dengan melewatinya.
- Belanja bot: Dana ≥ 2.600 → senapan + rompi; ≥ 1.300 → SMG; selain itu pistol.
- `RULES.freeze` dan `lock() = 3` selama `beli`. `botDmg: 1`, `botErr: 1.8`, `botReact: 0.1`.

**HUD**: bilah atas (ronde Penyusup | waktu | ronde Penjaga) + ikon anggota hidup; garis tujuan; toko (B, hanya saat `beli`); cincin `hold`; penanda dunia gardu dan Pengacau; spanduk awal/akhir ronde; menonton rekan (`specList` = anggota tim yang hidup).

**Suara**: `beli`, `tolak`, `pasang`, `terpasang`, `bip` (selang 1,0 → 0,15 dtk menjelang habis), `jinak`, `audio.boom`, `menang`, `kalah`.

**Aset**: `pengacau`, `gardu_kabinet` dari `modeprops.glb`; lingkaran gardu = cincin cat di tanah (geometri datar, satu draw call).

**Ringkasan**: `mode: 'gardu'`, `garduRounds`, `garduObj`, `end.title` "Menang 5–3" / "Kalah 2–5".

**Langkah**: G0 audit arena + potret → G1 mesin ronde + tim + titik muncul + tanpa muncul lagi → G2 Pengacau (pasang, sumbu, jinak, ledak) → G3 Dana + toko → G4 logika bot → G5 tukar sisi + ringkasan → G6 ukur + lembar. Satu commit per langkah mulai G1.

## 7. Ronda Malam (alur C; segarkan menurut §14 sebelum mulai)

**Varian yang dipertimbangkan**: (a) bertahan gelombang bersama regu bot; (b) Infeksi (satu terjangkit menulari yang lain); (c) Evakuasi lintas kawasan; (d) bertahan di satu rumah dengan palang dan perabot. Dipilih (a) dengan dobrak pintu sebagai inti, karena memakai hampir semua yang sudah ada (bot tinju, pintu, tumbang/pulih). (d) menjadi milestone kedua di atasnya.

**Aturan**: pemain + 3 rekan (rekan lobi dulu, sisanya bot) menjaga Pos Ronda. 10 gelombang. Tumbang/pulih aktif (`downs` bawaan). Kalah bila keempatnya tumbang atau gugur. Menang setelah gelombang 10 bersih.

**Mesin keadaan**: `siap(4)` → `[ kentongan(8) → gelombang n (muncul bertahap sampai kuota; selesai saat semua lumpuh) → jeda(20) ] × 10` → `selesai`.

**Angka gelombang**: kuota = 8 + 6n (14 … 68); hidup sekaligus ≤ min(16 + 4n, 48); Pelari mulai gelombang 3 (15 % → 35 %); Gempal mulai gelombang 5 (1 per 12).

| Jenis | HP | Laju (m/dtk) | Pukulan | Dobrak pintu | Tampilan |
|---|---|---|---|---|---|
| Pejalan | 90 | 2,4 | 14 | 12 per pukulan | skala 1,0 |
| Pelari | 55 | 5,6 | 9 | 8 | skala 0,95, condong |
| Gempal | 420 | 2,0 | 30 | 36 | skala 1,15 |

Pintu rumah: 60 HP; jeda pukulan ±0,9 dtk. Pintu jebol tidak bisa ditutup lagi.

**Poin Ronda**: kill 10 (kepala 15), pulihkan rekan 50, gelombang bersih 100 × n. Belanja di Pos Ronda (F dalam 2,5 m, kapan saja; toko yang sama dengan §4.7): isi peluru 150, P3K 200, Shotgun Badai 500, Senapan Garuda 600, SMR Gempa 1.200, rompi lv.2 400, granat 150. Perlengkapan awal: SMG Kilat + P9, 2 perban; bot rekan: Garuda.

**Arena Sutera Palma** (`modes/arena/palma.js`): `c: [-168, 804]`, `r: 85`, `dps: 3`; `home` = rumah #783 (pintu utara dan selatan, tangga ke lantai 2 = tempat mundur). Pos Ronda (kentongan) di depan pintu utara ±(−168, 814).

**Terjangkit = bot cadangan yang didaur ulang**
- Saat muncul: `env.spawn(b, sp, { w: [] })`; `b.z = jenis`; `b.team = 99`; `b.noDoor = b.noPack = true`; `b.zSpd`; `b.rig.root.scale`; `env.dress` palet pucat (`skin '#8a9578'`, baju kusam gelap); `b.brain = otak`; `b.poseFx = pose`.
- `otak(b, now, KIT)` (tiap ±0,3 dtk): sasaran = manusia berdiri terdekat (yang tumbang hanya bila tidak ada lagi); `a.mode = 'fight'; a.tac = 'melee'; a.target = t; a.losOk = jarak < 14 && selantai && col.los(…)`. Bila tidak `losOk`: `KIT.go(b, tx, ty, b.zSpd, tz)` ulang saat sasaran bergeser > 2,5 m atau `a.nav` kosong. Pukulan sudah dikerjakan `steer` (1862–1872).
- Kerusakan: `M.damage` mengalikan pukulan Tinju menurut jenis (dasar `FIST_DMG` 18) dan mengisi HP awal lewat `b.hp`.
- Pintu: `RULES.door(b, D, now)` mengembalikan `false`, mencatat `b.bash = D`. `otak` yang melihat `b.bash`: `a.nav = null`, menghadap pintu, tiap ±0,9 dtk `b.pose.punch = 1`, kurangi HP pintu (peta `Map` milik mode), `sfx.cue('dobrak', jarak, pan)`. HP ≤ 0 → `D.sy = 0.001` (daun tak tergambar), `col.setDoor(D, true, null, now, b)`, `D.ghost = true`, `sfx.cue('jebol')`. `M.use()` menolak menutup pintu jebol ("Pintu rusak").
- Pose: `poseFx` memutar `armL`/`armR` ke depan (±−1,3 rad) dengan ayun kecil, `chest` condong, `head` miring; Pelari condong lebih jauh. `p.guard` tidak dipakai.
- Pemisah gerombolan (`M.tick`): hash kisi 1 m atas Terjangkit hidup; pasangan < 0,7 m saling dorong setengah selisih; hasil divalidasi `col.guard(…, col.resolve(…))`.
- Titik muncul: cincin 38–62 m dari titik tengah regu, di dalam arena − 4 m, tidak `col.blocked`, tidak terlihat manusia mana pun ≤ 70 m. Pengawas: tidak mendekat 12 dtk dan tidak terlihat → dimunculkan ulang di tempat lain.
- Lumpuh: mayat 6 dtk (`goneAt = now + 6`), lalu kembali ke cadangan (`state = 'plane'`, `alive = true`).
- Bot rekan menembak Terjangkit dengan logika tempur biasa. `RULES` menurunkan berlindung/mengintip untuk sasaran `z` bila hasil uji menunjukkan mereka terlalu pasif (penyetelan di alur ini).

**Suasana senja berkabut** (di `M.start`, sekali; halaman dimuat ulang setelah laga): `sun.intensity × 0,35`, `hemi.intensity × 0,5`, eksposur × 0,8, warna kabut kelabu kehijauan, `camera.far = 260`. Bila post aktif perlu pengali kepekatan kabut: satu baris di `postfx.js` 314 (`* (st.fogK || 1)`) + bidang `fogK` dari `main.js`. Bila hasilnya buruk di lembar: tetap siang.

**HUD**: bilah atas ("Gelombang 4/10" | sisa Terjangkit | Poin); garis tujuan; spanduk gelombang; penanda Pos Ronda; panel regu lama tetap (tumbang/pulih).

**Suara**: `kentongan` (pola ketuk kayu 3-3-1), `geram` (dibatasi 6/dtk, terdekat dulu), `cakar`, `dobrak`, `jebol`.

**Aset**: `kentongan` dari `modeprops.glb`. Tubuh Terjangkit khusus (varian kerumunan baru lewat `characters3.py`) ditunda sampai Steven melihat versi palet + pose.

**Ringkasan**: `mode: 'ronda'`, `rondaWave`, `rondaKills`, `revives`, `end.title` "Ronda selesai" / "Gugur di gelombang n".

**Langkah**: Z0 audit arena + potret + ukur garis dasar → Z1 daur ulang bot + otak + pose + pemisah → Z2 gelombang, titik muncul, kalah/menang → Z3 dobrak pintu → Z4 Poin Ronda + Pos Ronda → Z5 suasana → Z6 ukur + lembar. Milestone kedua (alur terpisah, setelah gerbang): palang pintu (tahan F 2 dtk, +120 HP, dua bilah `palang` ber-instans), lalu dorong perabot.

## 8. Aset dan arena (alur B)
- `tools/blender/modeprops.py` (pola `props.py`; satu mesh berwarna verteks per benda, asal di dasar tengah) → `web/game/assets/modes/modeprops.glb` + `modeprops.json`:
  - `pengacau` (koper pemancar terbuka, antena lipat, lampu indikator; ≤ 1.500 segitiga) + `pengacau_lod1` (≤ 200);
  - `gardu_kabinet` (kabinet panel jalan 1,6 m; ≤ 1.200);
  - `kentongan` (bambu gantung pada tiang; ≤ 800);
  - `palang` (bilah papan 1,8 m; ≤ 60).
- Bentuk dan warna rancangan sendiri: ungu-emas kawasan, tanpa logo atau tulisan merek.
- Perintah: `taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/modeprops.py -t 2 -- --shots`. Pratinjau ke `preview/modes/`.
- Bila GLB gagal dimuat: benda kotak prosedural (mode tetap jalan).

## 9. Anggaran kinerja (perkiraan; diukur di D4, G6, Z0/Z6 dengan alat dan adegan yang sama dengan K0)

| Mode | Agen aktif | CPU AI per frame | Draw call vs BR darat | Segitiga | Frame (Ultra, 1280×720) |
|---|---|---|---|---|---|
| BR (acuan K0) | 99 bot | `bots.update` ±0,7 ms | acuan | acuan | acuan |
| Tarung Bebas / Tim | 9 / 11 bot | ≤ 0,25 ms | ≤ +40 | ≤ acuan + 0,3 jt | median ≤ acuan + 0,3 ms |
| Sabotase Gardu | 9 bot | ≤ 0,25 ms | ≤ +80 (15 blok ruko terbuka) | ≤ acuan + 0,5 jt | median ≤ acuan + 0,6 ms |
| Ronda Malam | 3 bot + ≤ 48 Terjangkit | `bots.update` median ≤ 1,2 ms, p95 ≤ 2,5 ms; `bots.draw` ≤ 0,35 ms; pemisah ≤ 0,1 ms | ≤ +10 (kerumunan tidak menambah) | kerumunan ≤ 260 rb + bayangan ≤ 60 rb | median ≤ acuan + 1,5 ms; p95 ≤ 8,3 ms |

- Semua mode: pengatur kualitas tetap di langkah awalnya selama 60 dtk ukur; konsol 0 baris.
- Cadangan Ronda Malam bila lewat anggaran, berurutan: batas hidup 40; selang `otak` 0,4 dtk; `camera.far` 200.
- Batas 48 dinaikkan ke 64 hanya bila p95 masih ≤ 7,5 ms.

## 10. Kriteria lulus

**BR tidak regresi (setelah F4 dan diulang di D4, G6, Z6; main vs cabang, alat sama)**

| # | Kriteria | Ambang |
|---|---|---|
| R1 | `mode-asap.sh` | fase, urutan kejadian zona, udara, darat sama bentuknya dengan main; `err` 0 |
| R2 | Tanda ringkasan | kunci `summary` = main + `mode`; tidak ada yang hilang |
| R3 | Tanda HUD | daftar `data-h` dan jumlah anak `#hud` identik dengan main |
| R4 | Lobi | tanpa kunci `royale.mode`: teks chip dan tombol Mulai identik untuk regu 1 dan 4 |
| R5 | `lintas.js 300` (Sulit, 2 muat) | `lintas` 0; bot diam dalam ±0,5 poin persen dari main; `unstick` per 1 juta botFrame ≤ main × 1,3 |
| R6 | Hidup 120 dtk setelah mendarat (Sulit) | dalam ±10 dari main (rata-rata 2 muat) |
| R7 | `m4b-perf.js … alami` | draw call +≤ 3; median +≤ 0,3 ms; p90 +≤ 0,5 ms; tingkat grafik sama |
| R8 | Misi | ringkasan BR buatan memberi `applyMatch` hasil identik dengan main (uji node atas `quests.js`) |

**Fondasi**

| # | Kriteria | Ambang |
|---|---|---|
| F-1 | `node --check` semua berkas JS yang berubah | lolos |
| F-2 | Pemilih mode | modal tampil; `gardu`, `ronda` tampil "Segera hadir" dan tidak bisa dipilih; pilihan bertahan setelah muat ulang |
| F-3 | Kait bot diam | tanpa `setRules`: R5–R7 lulus |

**Tarung**

| # | Kriteria | Ambang |
|---|---|---|
| D1 | Mulai | `ctx.setMode('dm'); startMatch()` → ≤ 6 dtk: `me.state === 'ground'` di dalam arena; 9 bot `ground`, 90 bot `plane`; `loot.items` kosong; `vehicles.list` kosong; `zone.mode === 'final'`, `zone.cur.r === 85` |
| D2 | Titik muncul (200 kali) | 100 % bebas (`!col.blocked(x, y, 0.4)`) dan ≥ 6 m di dalam batas; ≥ 12 m dari musuh; ≤ 5 % terlihat musuh ≤ 40 m |
| D3 | Muncul lagi | bot: hidup lagi 3,0 ± 0,3 dtk, ≥ 20 m dari tempat tumbang; pemain: lapisan tampil, lalu hidup dengan perlengkapan terpilih; perlindungan menolak kerusakan 2,5 dtk dan gugur saat menembak |
| D4 | Akhir | skor mencapai batas → `phase === 'end'` ≤ 3 dtk; `summary.mode === 'dm'`; layar akhir memakai `end`; `stats.matches` tidak naik; `stats.byMode.dm.matches` +1 |
| D5 | Mutu bot (300 dtk, Sulit, pemain kebal diam di tepi) | kill antar-bot 3–6 per menit; bot diam ≤ 1,5 %; tidak ada bot > 10 dtk di luar batas; `lintas` 0 |
| D6 | Kinerja | sesuai §9 |
| D7 | Tarung Tim | 6 + 6 aktif; tidak ada kerusakan antar-rekan; tim muncul di sisinya; regu pemain ≤ 4 |

**Sabotase Gardu**: tiap dari lima akhir ronde tercapai lewat uji paksa dan memberi pemenang yang benar; pasang 3,5 ± 0,2 dtk, sumbu 40 ± 0,5 dtk, jinak 7 / 4 ± 0,2 dtk; Dana setelah tiap kejadian sesuai tabel; tukar sisi setelah ronde 4 mengembalikan Dana 800; 20 ronde bot lawan bot (Sedang): Penyusup menang 35–65 %, ≥ 50 % ronde ada pemasangan; kinerja §9; R ulang.

**Ronda Malam**: 48 Terjangkit hidup serentak dalam anggaran §9; tidak ada dua Terjangkit berjarak < 0,35 m lebih dari 1 dtk; pintu 60 HP jebol setelah 5 pukulan Pejalan (±1) dan bunyinya terpicu; tidak ada titik muncul yang terlihat manusia ≤ 70 m (200 contoh); gelombang 1–10 selesai dalam simulasi regu kebal; kalah terpicu saat keempatnya tumbang; R ulang.

**Aset**: `modeprops.glb` ≤ 150 KB; semua nama node ada; segitiga dalam batas §8; pratinjau tanpa logo/tulisan.

## 11. Lembar gerbang dan yang dicoba Steven

Folder `.wt/_shots/2026-11-30/<alur>/gerbang/`. Eksekutor menilai sendiri dulu dan menulis `penilaian.txt`; yang kurang ditulis apa adanya.

| Alur | Lembar | Yang dicoba Steven di pratinjau |
|---|---|---|
| `mode-dm` | `G1-lobi-mode.jpg` (chip + modal) · `G2-pasar8.jpg` (8 sudut arena + batas) · `G3-tarung-bebas.jpg` (bilah, papan skor, muncul lagi, perlindungan) · `G4-tarung-tim.jpg` (seragam dua tim dari 5/15/40 m, penanda rekan) · `G5-tabel.png` (R1–R8, D1–D7, kinerja) | Satu laga BR sampai mendarat (pastikan tidak berubah); pilih Tarung Bebas, main sampai selesai; Tarung Tim dengan 0 dan 3 rekan; "Main lagi" mempertahankan mode |
| `mode-aset` | `A1-prominence.jpg`, `A2-palma.jpg` (8 sudut + peta audit) · `A3-modeprops.jpg` (jajaran benda) | Melihat lembar saja |
| `mode-gardu` | lorong dan gardu, toko, spanduk ronde, Pengacau terpasang, tabel | Satu laga penuh tiap sisi |
| `mode-ronda` | Terjangkit 3 jenis dari 3/10/30 m, gerombolan 48, pintu didobrak (urutan 4 bingkai), suasana siang vs senja, tabel | Bertahan sampai kalah; dengarkan kentongan dan dobrakan |

Pratinjau tanpa DB (pola §53): `cd bff && DB_HOST= LISTEN_ADDR=127.0.0.1:<port> WEB_DIR=../.wt/<alur>/web ./bin/alsut3d-bff`; port dipilih integrator di luar 8765, 8767, 8768, 8857. Koin uji tetap lewat snippet konsol, per origin.

## 12. Rencana eksekusi Opus

| Gelombang | Alur | Worktree · branch (dari main) | serve · cdpd | Bergantung pada | Berkas |
|---|---|---|---|---|---|
| 1 | A `mode-dm` | `.wt/mode-dm` · `wip/mode-dm` | 8860 · 9360/9460 | — | §4 + `modes/{index,core,ui,sfx,dm,gardu(stub),ronda(stub)}.js`, `modes/modes.css`, `modes/arena/pasar8.js` |
| 1 | B `mode-aset` | `.wt/mode-aset` · `wip/mode-aset` | 8861 · 9361/9461 | format §4.8 | `modes/arena/{prominence,palma}.js`, `tools/blender/modeprops.py`, `assets/modes/*`, `preview/modes/*` |
| 2 | C `mode-ronda` | `.wt/mode-ronda` · `wip/mode-ronda` | 8862 · 9362/9462 | "gabung mode-dm", "gabung mode-aset" | `modes/ronda.js`, `modes/arena/palma.js`, entri `sfx.js` miliknya, opsional `postfx.js` 314 + satu bidang di `main.js` |
| 2 | D `mode-gardu` | `.wt/mode-gardu` · `wip/mode-gardu` | 8863 · 9363/9463 | "gabung mode-dm", "gabung mode-aset" | `modes/gardu.js`, `modes/arena/prominence.js`, entri `sfx.js` miliknya |

- Paling banyak 2 eksekutor per gelombang (batas 3 tidak pernah tercapai). A dan B tidak berbagi berkas. C dan D hanya berbagi `sfx.js` (baris berbeda) dan mungkin `ui.js`.
- Bila C atau D butuh mengubah `ui.js`, `core.js`, `bots.js`, `main.js` di luar yang tertulis: berhenti, lapor ke integrator (satu perubahan bersama dikerjakan satu alur saja).
- Aturan eksekutor: commit per bagian hanya di branch-nya; tanpa merge/push; tanpa `HANDOFF.md`; tanpa `?v=` di `royale.html` (dan `royale.html` tidak disentuh sama sekali); satu Blender (`taskpolicy -b nice -n 19 … -t 2`) dan satu Chrome; `park` saat diam; matikan serve + cdpd di akhir; alat baru hanya `.wt/_tools/mode-*`; tanpa DB; tanpa flag/env khusus tes di kode.
- Urutan gabung: `mode-dm` → `mode-aset` → (`mode-ronda`, `mode-gardu` dalam urutan Steven menyetujui). Integrator menjalankan `gabung.sh` + `asap.sh`, lalu R1–R4 pada main.
- Terhadap cabang yang belum di main: tidak ada berkas bersama dengan `wip/senjata-m4d`, `wip/senjata-c7`, `.wt/kostum-m3b`; urutan gabung bebas. Setelah Senjata M4d masuk, tabel `KITS` dan harga tidak perlu diubah (jenis senjata sama).

## 13. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Gerbang di `main.js` mengubah BR tanpa sengaja | R1–R8 setelah F4; `startBR()` = isi lama utuh; bila satu kriteria gagal, kait terkait dicabut dan dilaporkan |
| Rekan dan lawan sulit dibedakan | Seragam per tim + penanda rekan ≤ 40 m + titik minimap; dinilai di G4. Kurang: cincin warna di kaki (satu `InstancedMesh`) |
| Batas lingkaran tidak pas untuk The Prominence | R 135 dulu. Kurang: batas poligon di `core.js` (uji titik-dalam-poligon untuk luka + tujuan bot), `zone.wall` disembunyikan, tirai seperti `border.js` |
| Bot arena berkumpul di pusat atau diam | `RULES.roam` ke titik `hot`; D5 mengukur; `roamSpd` dan daftar `hot` disetel |
| Interior muncul bertahap di awal laga | Hitung mundur 4 dtk beku; bila masih terlihat, kamera awal menghadap luar aula |
| `vehicles.clear()` meninggalkan suara mesin atau indeks | Periksa `vehicles.js` sebelum menulis; cadangan: kendaraan dipindah ke luar arena dan `update` dilewati |
| Terjangkit macet di pintu atau perabot (pengawas `unstick` dirancang untuk bot biasa) | Pengawas mode: 12 dtk tanpa kemajuan dan tak terlihat → muncul ulang; hitung kejadiannya di Z6 |
| Dobrak pintu berbenturan dengan `stuckT`/`repath` di `steer` | `otak` mengosongkan `a.nav` selama `b.bash`; bila tetap berbenturan, tambah `a.stuckT = 0` di kait B7 |
| 48 Terjangkit melewati anggaran | Tangga cadangan §9 |
| Pose `poseFx` tampak kaku | Dinilai di lembar; perbaikan pose tetap di luar `rig.js` |
| Senja berkabut merusak tampilan realistis | Lembar siang vs senja; bawaan mundur ke siang |
| Bot Sabotase Gardu tidak menarik (menumpuk, tidak memasang) | Kriteria 20 ronde bot lawan bot; setel pos, waktu tunggu, pilihan gardu; laporkan apa adanya bila di luar 35–65 % |
| Misi mode terlalu mudah atau sulit | Angka di tabel §4.6 mudah diubah; plafon koin harian tidak terpengaruh |
| Alur "zona banjir" (§53) kelak menyentuh `zone.js` dan `main.js` 913–922 | Kait mode di sana hanya dua baris; mode arena tidak memanggil `zone.update` |
| Main bergerak | Jangan rebase sendiri; lapor |

## 14. Yang harus disegarkan sebelum alur C dan D mulai (setelah fondasi masuk main)
- Semua nomor baris `main.js`, `bots.js`, `player.js` (bergeser oleh F1–F4).
- Nama dan bentuk akhir `env`, `M`, `RULES`, `KIT`, dan komponen `ui.js` (baca kode, bukan rancangan ini).
- Koordinat arena: ganti dengan keluaran `mode-arena.mjs` alur B dan catatan Steven atas lembar A1/A2. Periksa khusus: titik gardu, pos Penjaga, cincin muncul Terjangkit, tembok atau pagar yang tidak terlihat di analisis ini (rintangan `envprops` tidak ikut dihitung di sini).
- Angka kinerja acuan (K0) dan batas Terjangkit.
- Perilaku nyata kait pintu B7 dan `brain` B9 pada bot tak bersenjata (uji kecil sebelum Z1).
- Nama mode dan istilah bila Steven mengubah §0.

## 15. Templat paragraf HANDOFF (diisi integrator)

> **§5x. Mode baru — fondasi + Tarung Bebas/Tim (tanggal) — status: …, `?v=…`**
> - **Fondasi**: BR tetap di `main.js` di balik `BR.br` (… titik kait); mode lain di `web/game/modes/*` lewat `env` (API host) dan `M` (aturan). Satu laga per muat halaman, jadi mode tidak membereskan dunia. Bot cadangan = `state 'plane'`. Batas arena = `zone` dibekukan.
> - **Kait baru**: `bots.setRules/respawn/kit`, `b.brain`, `b.poseFx`, `b.noDoor`; `ctx.modeKey/modeUse/modeLock/setMode/match`; `player.respawn`; `loot.clear`; `vehicles.clear`; `audio.synth`.
> - **Lobi**: chip mode jadi tombol + modal; pilihan di `localStorage royale.mode`; layar akhir memakai `summary.end`.
> - **Misi**: misi lama hanya dari BR; templat `dm_kill`, `dm_top`, `ronda_*`, `gardu_*` muncul setelah modenya dimainkan; `stats.byMode`.
> - **Tarung Bebas**: 10 petarung, 30 kill / 8 menit, muncul lagi 3 dtk, perlindungan 2,5 dtk, lima perlengkapan. **Tarung Tim**: 6 lawan 6, 60 kill / 10 menit. Arena Pasar Delapan (−588, 238) R 85.
> - **BR tidak regresi**: R1 … R8 = …
> - **Ukur**: D1–D7 = …; kinerja Tarung … ms (acuan BR … ms), draw call …
> - **Diuji**: … **Belum diuji**: ponsel/perangkat nyata, laga penuh oleh manusia, … **Kekurangan**: …
> - **Menyimpang dari rancangan**: …
> - **Lembar**: `.wt/_shots/2026-11-30/mode-dm/gerbang/` G1–G5 + `penilaian.txt`. Catatan Steven: …
> - **Berikutnya**: `mode-ronda` (Ronda Malam) dan `mode-gardu` (Sabotase Gardu); `gardu.js`/`ronda.js` masih stub "Segera hadir".
>
> **§5y. Ronda Malam / Sabotase Gardu (tanggal) — status: …** (satu paragraf per mode: aturan dan angka akhir, arena akhir, kait yang dipakai, hasil kriteria §10, kinerja vs §9, kekurangan, lembar, catatan Steven.)
```

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/main.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/bots.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/lobby.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/player.js
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/quests.js

Berkas pendukung yang ikut dibaca untuk rancangan ini: /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/zone.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/hud.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/loot.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/collide.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/interiors.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/rig.js, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/serve.mjs, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/integ/asap.sh.