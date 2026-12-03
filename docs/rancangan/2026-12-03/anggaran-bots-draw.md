# Anggaran `bots.draw` Ronda Malam — dari 0,42 ms ke ≤ 0,35 ms (3 Des 2026)

Menutup butir "anggaran `bots.draw`" yang tertunda sejak HANDOFF §60 (`HANDOFF.md:2198`, `:2211`) dan disebut "butuh rancangan dulu" di §62–§63 (`HANDOFF.md:2328`, `:2404`). Rujukan riwayat: Karakter v3 §26c (`HANDOFF.md:968–970`), Ronda milestone 1 §59 (`HANDOFF.md:2120`).

Dibaca di checkout main `9941dc8`. Perancang tidak mengubah kode, tidak menjalankan server, peramban, atau Chrome headless, dan tidak mengukur apa pun. **Semua angka hemat di bawah adalah PERKIRAAN dari membaca kode dan dari angka HANDOFF, bukan hasil ukur.** Nomor baris dari commit itu dan selalu disertai nama simbol; bila bergeser, pegang nama simbolnya.

## RINGKASAN

- **Masalah:** di Ronda Malam dengan 48 Terjangkit hidup, `bots.draw` 0,42–0,43 ms per frame (main sebelum milestone 2: 0,36–0,43), batas 0,35 ms (`HANDOFF.md:2198`). Usul lama di HANDOFF: naikkan anggaran ke ±0,45 ms atau batas hidup 40 (`HANDOFF.md:2211`).
- **Ke mana waktunya (dari kode):** hampir seluruhnya `Rig.pose` + `updateWorld` per bot yang dipose frame itu (`bots.js:2131–2183`), lalu `writeRow3`/`shiftRow3` di `crowd.put` (`rig.js:1460–1466`) dan `crowd.flush` (`rig.js:1477–1504`).
- **Kenapa Ronda lebih mahal dari BR pada jumlah sama — empat sebab:**
  1. Terjangkit muncul 38–62 m dari Pos dan berjalan mendekat (`ronda.js:40` `SPAWN_R`), jadi hampir semuanya di pita "pose tiap frame" < 60 m (`bots.js:2124`). Di BR 60 bot tersebar sampai 120 m; sebagian besar dipose tiap 3 frame.
  2. **`updateWorld` dijalankan dua kali** untuk tiap Terjangkit yang dipose: sekali di akhir `Rig.pose` (`rig.js:632`), sekali lagi setelah `poseFx` (`bots.js:2182`), termasuk untuk mayat (pose Ronda langsung `return` bila mati, `ronda.js:215`, tetapi `updateWorld` tetap jalan).
  3. Terjangkit mengepung dari segala arah, jadi banyak yang < 30 m di belakang kamera. Mereka tetap dipose tiap frame walau tak terlihat (`bots.js:2130`, syarat `inF || d < 30`), hanya untuk bayangan.
  4. Mayat tetap tergambar 6 dtk (`ronda.js:40` `CORPSE_T`, `:605`) dan dipose selama 3 dtk pertama (`bots.js:2130`, `b.deadT < 3`). Laju bunuh Ronda tinggi, jadi "48 hidup" berarti 48 + sejumlah mayat yang ikut dipose.
- **Opsi (urut usul):** **A** gabung `updateWorld` ganda (tanpa beda visual) → **B** pose tiap 2 frame untuk 25–60 m, khusus Ronda → **C** pose luar layar < 30 m tiap 3 frame → **D** cadangan: anggaran Ronda 0,45 ms atau `LIVE_MAX` 40.
- **Perkiraan hemat:** A 0,03–0,06 ms; B 0,06–0,12 ms; C 0,02–0,05 ms. A+B ≈ 0,09–0,18 ms → **0,24–0,33 ms**. Ketidakpastiannya besar, karena distribusi jarak dan jumlah bot yang dipose per frame belum pernah diukur. Irisan 0 mengukurnya dulu.
- **Usul:** irisan 0 (ukur dasar + pencacah, tanpa ubah kode game) → A → ukur → B bila masih > 0,35 → C hanya bila masih kurang → D hanya bila A+B+C gagal.
- **Cara ukur:** Chrome sungguhan lewat ekstensi Claude in Chrome, skrip di halaman, rAF waktu virtual (`__step`), ditambah uji mikro "beku" yang memanggil `bots.draw` berulang pada keadaan tetap. **Chrome headless dilarang di mesin ini** (`HANDOFF.md` §60); `.wt/_tools/mode-ronda-perf.mjs` tidak boleh dijalankan, logikanya disalin ke skrip halaman.

## 0. Batas alur

- **Boleh disentuh (eksekutor):**
  - `web/map/rig.js`: hanya `Rig.pose` di sekitar `this.updateWorld()` (`:632`) dan jalan pintas udara (`:260`), untuk kait pasca-pose (opsi A).
  - `web/game/bots.js`: `draw` (`:2111–2202`), khususnya `every` (`:2124`), `posed` (`:2130`), baris `poseFx` (`:2182`).
  - `web/game/modes/ronda.js`: objek `rules` (`:522–534`) untuk bidang pose baru (opsi B/C); `LIVE_MAX` (`:27`) hanya bila opsi D dipilih.
- **Tidak disentuh:** shader, `createCrowd3` selain yang disebut di atas, LOD tubuh/perlengkapan (`LOD3`, `rig.js:805`), `player.js`, mode lain, `?v=` (integrator), `HANDOFF.md` (integrator).
- **BR tidak boleh berubah perilaku:** semua bidang baru di `RULES` (`bots.js:264`) bawaannya = perilaku sekarang. BR = `RULES` kosong.
- **Commit:** usulan per irisan di §3. Eksekutor tidak menjalankan `git commit`/`push` tanpa izin eksplisit pengguna di sesi itu.
- **DB dan server:** tidak ada. Server uji lokal statis (`.wt/_tools/mode-serve.mjs`) dijalankan oleh eksekutor atau pengguna, bukan oleh perancang.
- **Vault:** catatan proyek ini tidak ada di `~/ObsidianVault*` (HANDOFF §61). Sumber kebenaran: `HANDOFF.md` dan `docs/rancangan/`.

## 1. Temuan

### 1.1 Cara angka 0,42 diukur

- `bots.draw(dt, now, camera.position, camera)` dipanggil sekali per frame dari loop utama (`main.js:1089`).
- `.wt/_tools/mode-ronda-perf.mjs` membungkus `G.bots.draw` dengan `performance.now()` sebelum/sesudah (baris `T(G.bots, 'draw', 'dr')`, `:26`) dan melaporkan `drawMed`, `drawP95`, `drawRata`. Skenarionya: `ctx.setMode('ronda')`, mulai di gelombang 10 (`G.M.st.wave = 9` → `liveCap` = 48, `ronda.js:29`), regu kebal, rAF asli + pengatur kualitas aktif, pemanasan 20 dtk, ukur 60 dtk.
- Alat itu memakai `page()` dari `mode-lib.mjs` → `cdp.mjs` yang meluncurkan `--headless=new` (`cdp.mjs:5`). **Terlarang di mesin ini.** Angka 0,42–0,43 berasal dari sebelum larangan (§60), satu mesin, beban lain tidak diketahui. HANDOFF sendiri menyebut semua angka ms "kasar".
- Angka 0,16 ms untuk 60 bot (`HANDOFF.md:970`) diukur 12 Nov dengan rig yang lebih sederhana. Sejak itu `Rig.pose` bertambah popor (`bw`, `rig.js:335–341`, `:373–383`), menempel dinding, renang, obat, dan pose udara. **Angka itu tidak bisa dipakai sebagai pembanding BR hari ini**; irisan 0 mengukur ulang BR dengan alat yang sama.

### 1.2 Teknik yang dulu menurunkan 0,64 → 0,16 ms (§26c)

Dari `HANDOFF.md:966–970` dan kode sekarang:

| Teknik | Tempat |
|---|---|
| Satu tekstur float berisi matriks tulang semua bot (baris = bot) dan atribut instans `aRow` | `SkinStore` `rig.js:826–837`, `patchSkinningChunk` `:811–819` |
| `Rig.pose` tanpa alokasi + `updateWorld()` sendiri (tanpa penelusuran umum three.js) | `rig.js:636–641` |
| Jatah pose menurut jarak: tiap frame < 60 m, tiap 3 frame < 150 m, tiap 6 frame di atasnya, digeser per bot `(drawN + b.i) % every` | `bots.js:2124`, `:2130` |
| Bot luar layar > 30 m tidak dipose; baris matriksnya hanya digeser | `bots.js:2130`, `shiftRow3` `rig.js:853–856` |
| LOD tubuh K-terdekat, perlengkapan berbatas jarak, InstancedMesh dipadatkan | `LOD3` `rig.js:805`, `flush` `:1477–1504` |
| Unggah buffer hanya rentang terpakai dan hanya saat berubah | `upRange3` `rig.js:1357`, `:1494`, `:1499–1500` |

Artinya, alat besarnya (instancing, tekstur tulang, LOD, pembuangan luar layar) sudah terpasang. Sisa ruangnya ada di **berapa kali per frame `Rig.pose` + `updateWorld` dijalankan**, dan Ronda memaksa angka itu mendekati maksimum.

### 1.3 Isi `bots.draw` per bot

Per bot yang terlihat (`bots.js:2115–2198`):

1. Jarak ke kamera, `every`, `inView` (uji bola terhadap frustum, `rig.js:1457`): murah.
2. **Bila `posed`** (`bots.js:2130`):
   - isi masukan pose (`:2136–2178`); `col.ray` untuk menempel dinding hanya bila bersenjata dan < 60 m (`:2175`). Terjangkit tidak bersenjata, jadi tanpa sinar; 3 rekan regu bersenjata, jadi 3 sinar per frame;
   - `b.rig.pose(p, pdt)` (`:2181`) = `Rig.pose` (`rig.js:257–633`): ±15 pemulusan `k()` (`Math.exp`, `rig.js:192`, `:264–281`), ±20 `rotation.set` (tiap set memicu `quaternion.setFromEuler`: 3 sin + 3 cos), kaki (`:293–318`), badan (`:320–346`), lengan (`:347–370`), lalu `updateWorld()` (`:632`);
   - Ronda: `b.poseFx` (`ronda.js:214–226`) menimpa lengan atas/bawah, dada, dan kepala (7 penulisan Euler), lalu **`b.rig.updateWorld()` kedua** (`bots.js:2182`);
   - `updateWorld` (`rig.js:636–641`) = 19 simpul (`makeBones`, `rig.js:22–41`: akar, pinggul, tulang belakang, dada, leher, kepala, 2 × 6 anggota, `gun`), masing-masing `updateMatrix()` (compose) + `multiplyMatrices` 4×4.
3. `crowd.put` (`bots.js:2185` → `rig.js:1460–1476`): bila dipose `writeRow3` (17 tulang × 16 float, `rig.js:839–852`); bila tidak, `shiftRow3` bila akar bergerak (`:853–856`). Terjangkit selalu bergerak, jadi salah satunya jalan tiap frame. Perlengkapan (`addGear`, `:1403–1414`): untuk Terjangkit hanya rambut < 75 m (`noPack`, tanpa helm/rompi/senjata).
4. Setelah loop: `crowd.flush()` (`rig.js:1477–1504`): satu putaran atas `n` slot, sortir sisipan kecil, unggah rentang.

**Taksiran biaya per bot yang dipose, Chrome di Mac (BELUM diukur, urutan besaran saja):** `Rig.pose` tanpa IK ±4–6 µs; satu `updateWorld` ±0,8–1,2 µs; `writeRow3` ±0,2 µs; sisanya ±0,5 µs. Total ±6–8 µs. Dengan ±50 bot dipose per frame (48 hidup + mayat + 3 rekan, dikurangi yang luar layar > 30 m) hasilnya 0,3–0,4 ms, cocok dengan angka terukur 0,36–0,43. Bot yang tidak dipose ±0,3–0,5 µs.

### 1.4 Kenapa Ronda lebih mahal dari BR pada jumlah sama

| Sebab | Bukti kode | Taksiran porsi (perkiraan) |
|---|---|---|
| Hampir semua Terjangkit < 60 m sehingga dipose tiap frame. Muncul 38–62 m dari Pos dan mendekat; laju bunuh tinggi, jadi banyak yang mati sebelum < 25 m | `SPAWN_R` `ronda.js:40`; `every` `bots.js:2124` | sebab terbesar: di BR yang sama banyak bot di pita tiap 3 / tiap 6 frame |
| `updateWorld` ganda untuk tiap Terjangkit (dan mayat) yang dipose | `rig.js:632` + `bots.js:2182`; `ronda.js:215` | ±0,04–0,06 ms |
| Pengepungan: Terjangkit < 30 m di belakang kamera tetap dipose tiap frame | `bots.js:2130` (`inF \|\| d < 30`) | ±0,02–0,07 ms, bergantung posisi pemain |
| Mayat 6 dtk, dipose 3 dtk pertama (jatuh) | `CORPSE_T` `ronda.js:40`, `:605`; `deadT < 3` `bots.js:2130` | tidak diketahui; bergantung laju bunuh |
| Penulisan Euler tambahan di `poseFx` (7 × `setFromEuler`) | `ronda.js:219–225` | ±0,01–0,02 ms |

Yang **tidak** jadi sebab: IK senjata (`rig.js:498` dst., hanya bila `ikW > 0.01`, sedangkan Terjangkit tak bersenjata), sinar `tuck` (hanya bila bersenjata), perlengkapan (Terjangkit hanya berambut), pemisah gerombolan (di `M.tick`, bukan `bots.draw`; HANDOFF §60).

**Selisih 0,36 → 0,42 setelah milestone 2** tidak bisa dijelaskan dari kode `bots.draw`: milestone 2 hanya mengubah sudut lengan di `pose` (`ronda.js:219–222`), sedangkan biayanya sama. Dugaan: derau antar-muat (main sendiri 0,36–0,43) dan distribusi jarak yang berbeda (pemain di posisi lain, laju bunuh lain). Ini alasan irisan 0 mencatat jumlah bot yang dipose per frame, bukan hanya ms.

## 2. Opsi (urut usul)

### Opsi A — satu `updateWorld` per bot (kait pasca-pose)

- **Apa:** `Rig.pose` memanggil kait opsional `this.post(s, dt)` tepat sebelum `this.updateWorld()` (`rig.js:632`, juga jalan pintas udara `:260`). `bots.js` memasang kait sekali per bot bila `b.poseFx` ada; baris `:2182` dihapus. Bila `poseFx` diganti atau dikosongkan mode lain (`gardu.js:360` menulis `a.poseFx = null`), kait ikut tidak berbuat apa-apa karena ia memanggil `b.poseFx` yang berlaku saat itu.
  - Bentuk usulan di `bots.js`, saat bot dibuat: `b.rig.post = (s, dt) => { if (b.poseFx) b.poseFx(b, s, dt); };`. Satu closure per bot seumur hidup, tanpa alokasi per frame.
- **Kenapa aman:** `updateWorld` adalah fungsi murni dari transform lokal; `poseFx` (`ronda.js:214–226`) tidak membaca `matrixWorld` dan hanya membaca `rig.m.punch` yang sudah ditulis `Rig.pose` (`rig.js:277`, `:280`). Urutan "pose → fx → updateWorld" menghasilkan matriks yang **identik bit demi bit** dengan "pose → updateWorld → fx → updateWorld".
- **Perkiraan hemat:** 48 × ±0,8–1,2 µs + mayat ≈ **0,03–0,06 ms**. BR tidak berubah (tak ada `poseFx`).
- **Risiko:** rendah. Satu-satunya jebakan: pemanggil lain `Rig.pose` di luar `bots.js` (pemain, lobi, `buildCharacter3` yang membungkus `rig.pose`, `rig.js:1280–1281`) tidak memasang `post`, jadi perilakunya tetap.
- **Visual:** tidak ada (identik).
- **Irisan:** A1 kait + pemasangan + hapus `:2182` (±8 baris di dua berkas); A2 uji identitas (§4.4) + ukur.

### Opsi B — pita pose "tiap 2 frame" untuk 25–60 m, khusus Ronda

- **Apa:** `every` (`bots.js:2124`) membaca dua ambang dari `RULES` dengan bawaan = perilaku sekarang:
  `const every = de < (RULES.pose1 ?? 60) || (driving && de < 300) ? 1 : de < (RULES.pose2 ?? 60) ? 2 : de < 150 ? 3 : 6;`
  Ronda menambah `pose1: 25, pose2: 60` di `rules` (`ronda.js:522`). BR dan mode lain tidak menyetel, sehingga pita 2 kosong dan perilaku identik.
- **Kenapa tidak tersendat:** akar tetap digeser tiap frame lewat `shiftRow3` (`rig.js:1463–1465`), jadi posisi mulus 120 Hz. Hanya fase anggota badan yang diperbarui 60 Hz. `pdt` mengumpulkan waktu yang terlewat (`bots.js:2132`), jadi kecepatan langkah tidak berubah. Pergeseran `(drawN + b.i)` membagi beban rata antar-frame.
- **Perkiraan hemat:** bila 50–70 % Terjangkit hidup ada di 25–60 m (belum diukur; irisan 0), separuh pose mereka hilang: 0,5–0,7 × 0,5 × 48 × ±5–7 µs (sesudah A) ≈ **0,06–0,12 ms**.
- **Risiko:** rendah–sedang. (1) Kaki bisa tampak "melangkah 60 Hz" pada Pelari (laju 8,5 rad/dtk, `ronda.js:217`) di 25–35 m pada layar 120 Hz. (2) Pukulan (`m.punch` turun 3,4/dtk, `rig.js:280`) tetap benar karena `pdt` terkumpul. (3) Ambang 25 m dihitung setelah zoom (`de`), jadi saat membidik (FOV sempit) bot jauh otomatis pindah ke pita tiap frame. Itu benar.
- **Visual:** anggota badan Terjangkit di 25–60 m dianimasi 60 Hz, bukan 120 Hz. Bila game berjalan ≤ 60 fps (Hemat atau ½ laju), tidak ada beda yang terlihat.
- **Irisan:** B1 ambang `RULES` + nilai Ronda; B2 ukur + klip pembanding untuk Steven (§4.5).

### Opsi C — bot luar layar < 30 m dipose paling sering tiap 3 frame

- **Apa:** syarat `posed` (`bots.js:2130`) memakai `everyOff = Math.max(every, RULES.poseOff ?? 1)` untuk bot `!inF && d < 30`. Ronda menyetel `poseOff: 3`. BR bawaan 1 = identik.
- **Kenapa aman:** bot itu hanya berkontribusi ke pembuat bayangan (`near` < 36 m → `push(shadow…)`, `rig.js:1468`, `:1482`). Saat masuk layar, `every` untuk de < 25 m adalah 1, jadi dipose di frame yang sama ia terlihat. Tidak ada pose basi yang tampak di kamera.
- **Perkiraan hemat:** bergantung berapa Terjangkit < 30 m di belakang pemain. Untuk 5–12 bot: 5–12 × 2/3 × ±5–7 µs ≈ **0,02–0,05 ms**.
- **Risiko:** rendah. Bayangan bot di belakang pemain bergerak 40 Hz. Pemain hampir tidak melihat bayangan karakter di belakangnya kecuali bayangan panjang di layar; Ronda tetap siang (`HANDOFF.md:2119`).
- **Visual:** bayangan saja.
- **Irisan:** C1 satu syarat + nilai Ronda; ukur.

### Opsi D — cadangan tanpa optimasi (pilih satu)

- **D1. Anggaran Ronda 0,45 ms** (BR tetap 0,35): tanpa kerja kode. Pada 120 Hz (8,3 ms) +0,1 ms ≈ 1,2 % frame. Risiko: preseden "mode baru boleh melampaui"; tidak ada sisa untuk fitur Ronda berikutnya (palang bot rekan, dorong perabot).
- **D2. `LIVE_MAX` 48 → 40** (`ronda.js:27`; `liveCap` `:29` mencapai 40 di gelombang 6, bukan 48 di gelombang 8): skala linear 0,42 × 40/48 ≈ **0,35 ms**, tepat di batas tanpa sisa. Mengubah rasa gerombolan dan tingkat kesulitan gelombang 7–10. Alat ukur sudah punya opsi `gel6` (`mode-ronda-perf.mjs:17`).

### Ditolak

- **Berbagi evaluasi pose antar-Terjangkit** (satu pose per jenis/fase, disalin): tiap Terjangkit punya `zT` dan `rig.phase` acak (`ronda.js:131`, `rig.js:248`), kecepatan, condong, dan pukulan sendiri. Menyamakannya membuat gerombolan berjalan serempak (terlihat). Lagi pula matriks dunia tetap harus dihitung per bot karena akar berbeda, jadi yang hemat hanya trig sudut lokal.
- **Pose di GPU / tekstur animasi:** perubahan arsitektur `createCrowd3` dan shader, jauh di atas ukuran masalah (±0,07 ms).
- **Melewati bagian `Rig.pose` yang ditimpa `poseFx` (lengan):** lengan menulis 4 rotasi yang langsung ditimpa (`rig.js:368–369` vs `ronda.js:219–222`). Hemat ±0,3 µs/bot ≈ 0,015 ms dengan cabang baru di jalur panas semua karakter. Tidak sebanding.

## 3. Langkah eksekusi (irisan)

Worktree `.wt/bots-draw`, branch `wip/bots-draw` dari main terbaru. Satu eksekutor.

| Irisan | Isi | Berkas | Lulus bila | Commit usulan |
|---|---|---|---|---|
| 0 | Ukur dasar main: Ronda 48 (3 putaran) + BR 60 bot (3 putaran) + pencacah (§4.3). Tanpa ubah kode game | skrip halaman di `.wt/_tools/t/` | angka + pencacah tersimpan di `dasar.txt`; µs per bot dipose dihitung | — (di luar git) |
| A | kait `post` di `Rig.pose`; pemasangan di `bots.js`; hapus `updateWorld` kedua | `rig.js:260`, `:632`; `bots.js` (pembuatan bot, `:2182`) | uji identitas 0 beda (§4.4); Ronda `drawRata` turun; BR ± derau | "bots.draw: satu updateWorld per bot ber-poseFx" |
| B | `RULES.pose1/pose2`; Ronda 25/60 | `bots.js:2124`; `ronda.js:522` | Ronda `drawRata` ≤ 0,35 (rata-rata 3 putaran); BR identik (pencacah pose sama persis pada benih + waktu virtual sama); klip ke Steven | "Ronda: pita pose tiap 2 frame 25–60 m" |
| C | `RULES.poseOff`; Ronda 3 (hanya bila B belum cukup, atau atas keputusan 3) | `bots.js:2130`; `ronda.js:522` | idem | "Ronda: pose luar layar < 30 m tiap 3 frame" |
| D | hanya bila A+B+C > 0,35: keputusan 4 | `ronda.js:27` atau tidak ada | — | — |
| R | regresi: laga Ronda otomatis sampai layar akhir 0 pesan; BR 1 laga; Gardu 1 laga, semuanya di Chrome sungguhan | — | 0 galat | — |

Urutan wajib: 0 → A → ukur → (B → ukur) → (C → ukur). Berhenti segera setelah ≤ 0,35 tercapai dengan sisa ≥ 0,03 ms; bila kurang dari itu, lanjut satu irisan lagi.

## 4. Cara ukur (Chrome sungguhan, waktu virtual)

**Larangan:** jangan jalankan `mode-ronda-perf.mjs`, `mode-perf.mjs`, `skin4-perf.mjs`, atau apa pun yang memanggil `cdp.mjs` (`--headless=new`, `cdp.mjs:5`). Mesin restart tiga kali saat headless dipakai (HANDOFF §60). Pakai ekstensi Claude in Chrome, satu tab, seperti §61–§63.

### 4.1 Penyiapan

- Server statis: `node .wt/_tools/mode-serve.mjs <web> .wt/_tools/t <port>` (`mode-serve.mjs:5`). Server ini menyuntik `window.__G` lengkap dengan `M`, `mySquad`, `gov` (`mode-serve.mjs:7–9`). `skin5-serve.mjs` tidak punya `M`/`mySquad` (`skin5-serve.mjs:8`), jadi jangan dipakai. A/B: dua proses, main di 8831 dan worktree di 8832, satu tab yang bergantian.
- `localStorage` sama untuk A dan B (setelan grafis seperti `setup()` di `.wt/_tools/t/skin5.js`, `royale.diff='hard'`). Catat `G.gov.step`, `G.post.tier.id`, `G.renderer.getPixelRatio()`, ukuran jendela, `crossOriginIsolated`. Putaran ditolak bila salah satunya berbeda antara A dan B.
- Waktu virtual: salin `manual()` dari `.wt/_tools/t/skin5.js:32–38` (rAF ke antrean; `__step(n, ms)`). Langkah **`ms = 1000/120`**, karena jatah pose dihitung per frame dan sasaran 120 Hz. Panggil `__step` per potong ≤ 120 frame per panggilan `javascript_tool` supaya ekstensi tidak kena batas waktu. Tab tidak perlu terlihat, karena rAF asli tidak dipakai.
- Pemalsu kunci mouse: `lockFake()` (`skin5.js`) supaya menu Jeda tidak terbuka (§61).
- Benih: setel `Math.random` berbenih (salin `SEED` dari `mode-lib.mjs:13`) di halaman **sebelum** `startMatch()`. HANDOFF mencatat hasil bot tetap tidak deterministik; karena itu pencacah (§4.3) dipakai untuk menormalkan.

### 4.2 Skenario Ronda 48 (salin logika `mode-ronda-perf.mjs:21–27`)

1. `G.ctx.setMode('ronda'); G.startMatch();` lalu `setInterval`-pengganti tiap 6 frame virtual: HP regu 100, `me.protUntil = 1e9`, `G.M.st.wave = 9` saat `siap`, pemain dipindah ke titik tetap setelah hitung mundur (`G.col.findFree`), `yaw` dikunci ke satu arah tetap.
2. Pemanasan 2.400 frame virtual (20 dtk). Lalu ukur 7.200 frame (60 dtk); lanjut sampai jumlah Terjangkit hidup ≥ 44 di ≥ 80 % cuplikan.
3. Bungkus `G.bots.draw` dengan `performance.now()` (sama dengan `T()` di alat lama). Laporkan `drawRata` (**metrik anggaran**), `drawMed`, `drawP95`, dan jumlah frame.
4. Tiga putaran A dan tiga putaran B, berselang-seling (A B A B A B), muat ulang tab tiap putaran.

### 4.3 Pencacah (tanpa ubah kode game)

Setelah tiap `bots.draw` (di pembungkus), untuk tiap bot hidup/tergambar:

- **dipose frame ini** = `b.ai.poseT === 0 && b.drawn` (`bots.js:2133` mengenolkan `poseT` hanya saat dipose);
- **jarak** `d` ke `G.camera.position`, dikelompokkan < 25 / 25–60 / 60–150 / > 150 m;
- **di layar** = `b.pos.clone().setY(b.pos.y + 0.9).project(G.camera)` dengan |x|, |y| ≤ 1,1 dan z < 1 (taksiran frustum);
- **mayat** = `!b.alive`; **Terjangkit** = `b.z`.

Simpan rata-rata per frame: dipose total, dipose per pita, dipose luar layar < 30 m, mayat dipose. Turunan: **µs per bot dipose** = `drawRata` ÷ dipose per frame. Angka inilah yang membandingkan BR dan Ronda secara adil, dan yang menguji klaim §1.4.

Opsional, untuk memecah biaya: bungkus `Object.getPrototypeOf(bot.rig).pose` dan `.updateWorld` (prototipe `Rig`) dengan penjumlah waktu. Hanya jumlah total per frame yang dipakai. Durasi per panggilan (µs) di bawah resolusi `performance.now()` bila `crossOriginIsolated` false; laporkan resolusi terkecil yang teramati.

### 4.4 Uji identitas opsi A

Di branch, setelah `bots.draw`, untuk tiap Terjangkit yang dipose frame itu: salin `matrixWorld.elements` ke-19 simpul `b.rig.chain`, panggil `b.rig.updateWorld()`, bandingkan. Lulus = 0 elemen berbeda selama 600 frame. Ini membuktikan satu `updateWorld` sudah final. Tambahan: potret frame yang sama (benih + waktu virtual sama) A vs B, beda piksel = 0 pada area karakter. Bila beda piksel bukan 0, laporkan: kemungkinan dari ketidakdeterministikan bot, bukan dari A.

### 4.5 Uji mikro "beku" (pelengkap, derau rendah)

Setelah skenario mencapai 48 hidup: hentikan `__step`, lalu panggil `G.bots.draw(1/120, G.now, G.camera.position, G.camera)` 2.000 kali dalam satu loop. Keadaan bot, posisi, dan kamera tetap; `poseT`/`drawN` maju seperti biasa sehingga pola jatah pose sama dengan permainan. Laporkan total ÷ 2.000. Ulangi pada keadaan yang sama untuk A dan B (simpan posisi semua agen ke JSON di A, pulihkan di B). Ini metrik pembanding A/B paling tajam; metrik anggaran tetap `drawRata` §4.2.

### 4.6 BR pembanding

Skenario `mode-perf.mjs` (BR, pemain di darat di Pasar Delapan `-588,238`, ±60 bot dalam 120 m) dengan langkah yang sama. Syarat B/C: pencacah pose BR **sama persis** antara main dan branch pada benih + waktu virtual sama (bidang `RULES` tidak disetel di BR). `drawRata` BR ± derau.

### 4.7 Klip visual opsi B untuk Steven

Waktu virtual 120 Hz, kamera diam menghadap gerombolan Pelari dan Pejalan di 25–40 m. `gif_creator` atau 120 potret beruntun (1 dtk) A vs B berdampingan, ditambah satu klip pada 60 Hz (`ms = 1000/60`) sebagai pembanding "apa yang dilihat pemain Hemat". Simpan ke `.wt/_shots/<tgl>/bots-draw/`.

### 4.8 Kriteria lulus

- Ronda 48: `drawRata` rata-rata 3 putaran ≤ **0,35 ms** (atau anggaran baru keputusan 1), dan tidak ada putaran > 0,38.
- BR: `drawRata` tidak naik > 0,02 ms; pencacah pose identik (B/C).
- Laga Ronda otomatis sampai layar akhir, 0 pesan konsol dari game.
- Semua angka ditandai **kasar** (satu mesin, beban lain tidak dikendalikan).

## 5. Keputusan untuk Steven (bawaan dipakai bila tidak dijawab)

| # | Pertanyaan | Bawaan |
|---|---|---|
| 1 | Anggaran `bots.draw` Ronda tetap 0,35 ms, diukur sebagai **rata-rata per frame** (`drawRata`) pada skenario §4.2? (Sejauh ini HANDOFF mencampur median dan rentang) | Ya, 0,35, rata-rata |
| 2 | Terima opsi B: anggota badan Terjangkit di 25–60 m dianimasi 60 Hz pada layar 120 Hz (posisi tetap 120 Hz)? Dinilai dari klip §4.7 | Ya, bila klip tidak menunjukkan langkah tersendat |
| 3 | Opsi C (bayangan bot di belakang pemain 40 Hz) hanya bila A+B belum cukup, atau langsung dipasang untuk sisa ruang? | Hanya bila perlu |
| 4 | Bila A+B+C masih > 0,35: naikkan anggaran Ronda ke 0,45 ms (BR tetap 0,35), atau `LIVE_MAX` 40? | Anggaran Ronda 0,45 (gerombolan 48 dipertahankan) |
| 5 | Pita pose B/C juga untuk BR (hemat di laga 100 bot), sebagai alur terpisah dengan ukur sendiri? | Tidak sekarang; catat sebagai usul |
| 6 | Mayat Terjangkit tetap dipose 3 dtk (animasi jatuh) dan tergambar 6 dtk? | Tetap |

## 6. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| Irisan 0 menunjukkan sebab utama bukan pose (mis. `flush` atau `put` dominan) | Berhenti setelah irisan 0. Tulis temuan, rancang ulang dari pencacah; A tetap aman dikerjakan |
| Derau antar-muat (main 0,36–0,43) lebih besar dari hemat yang dicari | Uji mikro beku §4.5 untuk A/B; 3 putaran berselang-seling; normalkan ke µs per bot dipose |
| Kait `post` lupa dibersihkan saat bot didaur ulang mode lain | Kait memanggil `b.poseFx` saat itu, jadi `poseFx = null` (`gardu.js:360`) cukup |
| Pelari tampak "patah-patah" di 25–35 m dengan B | Turunkan `pose1` ke 35 m (hemat mengecil), atau B hanya untuk Pejalan/Gempal |
| Ambang `de` setelah zoom membuat pita B berubah saat membidik | Disengaja (bidik = dekat). Bila mengganggu, pakai `d` mentah untuk pita 2 |
| Pengatur kualitas turun sendiri di tengah ukur (HANDOFF §62) | Tolak putaran bila `gov.step`/`tier` berubah; catat |
| Ekstensi Chrome kena batas waktu pada potong panjang | `__step` ≤ 120 frame per panggilan; simpan hasil antara ke `window` |
| Jatah pemakaian habis | Tiap irisan utuh dan bisa digabung sendiri; A saja sudah menurunkan biaya tanpa risiko visual |

## 7. Yang BELUM saya verifikasi

- **Tidak ada yang diukur.** Semua µs per bot, porsi per sebab, dan perkiraan hemat adalah taksiran dari membaca kode dan dari angka HANDOFF (0,42–0,43; 0,36–0,43; 0,16 untuk BR 12 Nov).
- Distribusi jarak Terjangkit selama gelombang 8–10, jumlah mayat yang dipose per frame, dan jumlah Terjangkit < 30 m di belakang kamera tidak diketahui; seluruh perkiraan B dan C bergantung padanya.
- Resolusi `performance.now()` di Chrome sungguhan halaman uji (`crossOriginIsolated` kemungkinan false) tidak saya periksa; dugaan: kasar, sehingga hanya rata-rata atas banyak frame yang sah.
- Apakah `Vector3.project` cukup sebagai pengganti `crowd.inView` untuk pencacah (bola 1,8 m vs titik) belum dicek; bedanya hanya di tepi layar.
- `makeBones` menghasilkan 19 simpul di `chain` (dihitung dari `rig.js:22–41`); apakah kostum atau `Rig` lain menambah simpul ke `chain` tidak saya periksa.
- Bagian `Rig.pose` di `rig.js:420–600` (granat, ganti senjata, tiarap, renang, IK, duduk) hanya saya baca syarat cabangnya, tidak baris demi baris. Klaim "Terjangkit tidak masuk IK" bersandar pada `ikW` dan `armed`.
- Nilai `royale.gfx2` dan pengaruh waktu virtual terhadap `governor.js` tidak saya periksa.
- Pemasangan `b.rig.post` "saat bot dibuat": tempat persisnya di `createBots` (`bots.js:255` dst., sekitar `:321–325`) tidak saya tentukan baris demi baris.
- Apakah `mode-serve.mjs` masih cocok dengan `main.js` sekarang (pola sisipan `loadStep(100, 'Siap')`) tidak saya cek.

## 8. Templat paragraf HANDOFF (diisi integrator)

> ## NN. Anggaran `bots.draw` Ronda (tgl) — STATUS, `?v=…`
> - **Dasar (irisan 0, Chrome sungguhan, waktu virtual 120 Hz)**: Ronda 48 `drawRata` … ms (3 putaran: …), dipose/frame … (< 25 m …, 25–60 m …, luar layar < 30 m …, mayat …), µs per bot dipose …; BR 60 bot `drawRata` … ms, dipose/frame …, µs per bot dipose ….
> - **A** (commit …): satu `updateWorld` per bot ber-`poseFx`; uji identitas 0 beda / … frame; Ronda … → … ms; uji mikro beku … → … ms.
> - **B** (commit … / tidak dikerjakan): pita 25–60 m tiap 2 frame (Ronda); Ronda … ms; pencacah BR identik ya/tidak; klip `.wt/_shots/…/bots-draw/` → keputusan Steven ….
> - **C** (commit … / tidak dikerjakan): ….
> - **Hasil**: Ronda 48 `drawRata` … ms (batas …) — LULUS/GAGAL; BR … ms.
> - **Regresi**: laga Ronda otomatis "…", BR, Gardu — … pesan.
> - **Menyimpang / Kekurangan**: ….

### Berkas penting

- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/bots.js` (`draw` `:2111–2202`, `every` `:2124`, `posed` `:2130`, `poseFx` `:2182`, `RULES` `:264`, `setRules` `:2040`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/map/rig.js` (`makeBones` `:22`, `Rig.pose` `:257–633`, `updateWorld` `:636`, `LOD3` `:805`, `writeRow3` `:839`, `shiftRow3` `:853`, `createCrowd3` `:1358`, `put` `:1460`, `flush` `:1477`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/modes/ronda.js` (`LIVE_MAX` `:27`, `liveCap` `:29`, `SPAWN_R`/`CORPSE_T` `:40`, `spawnZ` `:124`, `pose` `:214`, `rules` `:522`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/web/game/main.js` (`:1089` panggilan `bots.draw`)
- `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/.wt/_tools/mode-ronda-perf.mjs`, `mode-lib.mjs`, `mode-serve.mjs`, `t/skin5.js` (logika ukur yang disalin; JANGAN jalankan yang memakai `cdp.mjs`)
- Rujukan: `/Users/a2211292/Documents/Projects/3D/SUTERA_ROYALE/HANDOFF.md` (§26c `:966–970`, §59 `:2120`, §60 `:2198`, `:2211`, §61)
