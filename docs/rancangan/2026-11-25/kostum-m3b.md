## RINGKASAN (baca dulu)

**Dua keluaran TIDAK dibuat, dan ini perlu kamu tangani:** sesi saya berjalan dalam mode rancang hanya-baca (larangan keras membuat/mengubah berkas apa pun, termasuk heredoc, worktree, tangkapan layar, `/tmp`). Jadi:
- `.wt/_plans/2026-11-25/kostum-m3b.md` **belum ada**. Isi lengkapnya ada di bawah garis "ISI BERKAS RANCANGAN"; simpan apa adanya ke path itu.
- `.wt/_shots/2026-11-25/kostum/bug-tembus.jpg` **belum ada**. Tidak ada reproduksi bergambar; Chrome/Blender tidak saya jalankan. Lembar kontak "sebelum" menjadi langkah 0.1 eksekutor.

**Status bukti hotfix:** akar masalah diturunkan dari kode `web/map/rig.js` + data `weapons.glb` lewat perhitungan (node, tanpa menulis berkas), BUKAN dari render. Skin di gambar = `char_ondel` berdasarkan kecocokan deskripsi ("Jaket merah berbunga emas delapan kelopak"); gambarnya sendiri tidak saya lihat.

**Akar masalah (1–2 kalimat):** pose pegang senjata di `Rig.pose` menaruh asal senjata di dada (−0,13; 0,02; 0,26) miring 0,55 rad, sehingga popor sepanjang 0,34–0,44 m di belakang gagang berakhir DI DALAM bahu kanan; lalu blok "jangkauan lengan kiri" (masuk di `ffe7086`/`d53b6ee`, Kostum M1) menarik senjata mundur lagi 3–16 cm sepanjang laras supaya telapak kiri mencapai guard. Hasil hitung AR siaga: ujung popor di (−0,13; 0,29; −0,11) ruang dada = 11 cm di belakang sendi bahu. Ini berlaku untuk SEMUA skin dan varian (bukan khusus kostum); bahu tebal hanya memperjelas. Bukan milik Senjata: titik `<jenis>_guard` dan LOD1 tidak berubah di Senjata M3 (guard AR identik sebelum/sesudah `e84da44`, tris LOD1 sama).

**Milestone:** §0 Hotfix (commit pertama, terpisah) → M3b-1 (perintis `char_ondel` + `char_kabut`, alat gerak, perbaikan §43, pilot `gripL/R`) → GERBANG VISUAL STEVEN → M3b-2 (gurun, rimba, merahputih, samudra, tenun) → M3c (gelombang Skin v2 tanpa mech: Ranger, Pendekar Maung, Mang Angklung) → M4 emisi + epik + lengan orang pertama → M5 mech + legendaris + rekan regu (Punggawa, Manta ikut di sini) → M6 toko/penutup.

**Pertanyaan untuk Steven (yang memblokir):**
1. Perbaikan tembus mengubah sikap SEMUA karakter bersenapan (termasuk bot): badan serong ±29° dengan bahu kiri maju, popor di lekuk bahu. Setuju? (Alternatif tanpa serong tidak bisa: lengan kiri kurang 14–36 cm.)
2. Kostum menyembunyikan rompi (termasuk Batik setelah perbaikan) → tingkat rompi tidak terlihat pada pemain berkostum. Boleh?
3. Tujuh kostum × 4 varian menambah repo ±25 MB (sekarang 11 MB untuk 3). Lanjut, atau kuantisasi/berbagi tekstur dulu?

**Berkas yang disentuh alur lain:** `web/map/rig.js` (hotfix; Senjata M4 mungkin menyentuh `GRIP`/`addGearParts`) → hotfix digabung ke main LEBIH DULU, Senjata rebase. `web/game/skins.js` (Skin v2 banyak mengubah) → Kostum hanya menambah `costume: true` per baris, digabung setelah Skin v2 atau sebagai commit satu baris per skin. `weapons.js`, `weapons.json`, `weapons.py`, `lobby.js`, `main.js`: TIDAK disentuh M3b.

---

## ISI BERKAS RANCANGAN — simpan ke `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_plans/2026-11-25/kostum-m3b.md`

# Kostum M3b — rancangan (25 Nov 2026, Fable) untuk eksekutor Opus di `.wt/kostum-m3b` (`wip/kostum-m3b` dari main `afa8fe8`)

Aturan: commit per bagian yang lolos uji; JANGAN ubah `HANDOFF.md` dan cap `?v=` di `web/royale.html`; tanpa flag/env tes di kode game; ID & harga skin tetap; desain orisinal; tidak push. Port: HTTP 8843, CDP 9343, Chrome 9443. Tangkapan: `.wt/_shots/2026-11-25/kostum/`. Alat baru di `.wt/_tools/` dengan nama baru (`tembus.js`, `gerak.js`, `gerak_sheet.sh`); alat lama tidak diubah. Satu Chrome, `park` saat diam, matikan server/daemon di akhir.

Catatan kejujuran: §0 di bawah berasal dari pembacaan kode dan perhitungan, belum dari render. Langkah 0.1 wajib mengonfirmasinya sebelum mengubah kode; bila gambar tidak cocok dengan hitungan, berhenti dan laporkan.

## §0 HOTFIX — senjata menembus bahu/lengan (commit PERTAMA, terpisah)

### 0.0 Temuan
- Skin di laporan Steven: `char_ondel` (skin lama ber-shader, `CHAR_FX.ondel` = 11). Pratinjau toko: `lobby.js preview()` → `stage.preview(id)` → `build(0, skinId)` dengan pose `{ speed 0, armed, aim false, gunKind 'ar' }` dan `spin = 1` (berputar, jadi terlihat dari belakang).
- Kerangka (`rig.js makeBones`): bahu kanan `armR` di ruang dada (−0,20; 0,21; 0); lengan 0,28 + 0,25 m. Tulang `gun` anak `chest`; siaga: posisi (−0,13; 0,02; 0,26), rotasi X 0,55 (moncong turun); bidik: (−0,11; 0,27; 0,22), rotasi 0.
- Asal model senjata = gagang kanan. Panjang di belakang gagang (bbox `<jenis>_lod1` di `weapons.glb`): ar 0,365 · burst 0,34 · dmr 0,44 · sniper 0,43 · lmg 0,40 · shotgun 0,39 · dbs 0,36 · pdw 0,265 · smg 0,08 · pistol 0,05 · revolver 0,06 m.
- Blok jangkauan kiri (`rig.js` ±baris 456–470, `b.gun.position.addScaledVector(_pv, -d * ikW)`) menarik senjata mundur sepanjang laras.
- Hasil hitung pose lobi (dada tegak), ruang dada:

| Senjata | Tarik mundur siaga | Ujung popor siaga (x; y; z) | Tarik bidik | Ujung popor bidik |
|---|---|---|---|---|
| ar | 9,4 cm | −0,13; 0,29; −0,11 | 0,4 cm | −0,11; 0,31; −0,15 |
| burst | 8,1 | −0,13; 0,27; −0,08 | 0,2 | −0,11; 0,31; −0,12 |
| dmr | 15,6 | −0,13; 0,37; −0,23 | 5,4 | −0,11; 0,31; −0,28 |
| sniper | 13,1 | −0,13; 0,35; −0,20 | 3,0 | −0,11; 0,31; −0,24 |
| lmg | 3,4 | −0,13; 0,28; −0,09 | 0 | −0,11; 0,31; −0,18 |
| shotgun | 10,3 | −0,13; 0,31; −0,14 | 0,4 | −0,11; 0,31; −0,18 |
| dbs | 0,9 | −0,13; 0,25; −0,04 | 0 | −0,11; 0,31; −0,14 |
| pdw | 0 | −0,13; 0,19; 0,05 | 0 | −0,11; 0,31; −0,04 |

  Permukaan depan dada di x = −0,13 kira-kira z = +0,10; sendi bahu z = 0. Artinya popor menembus 13–33 cm ke dalam bahu/dada pada siaga, dan pada bidik lewat di atas bahu sampai 12–28 cm di belakangnya. Tanpa tarik mundur pun AR sudah berakhir di (−0,13; 0,24; −0,03), jadi ada DUA sebab: pose dasar dan tarik mundur.
- Bukan sebab: kostum bermodel (terjadi juga pada tubuh v3 polos), `gunKind` lobi (sudah benar), Senjata M3 (guard dan LOD1 tidak berubah), skala senjata lobi.
- Kendala geometri: bila popor ditaruh benar di lekuk bahu tanpa mengubah badan, telapak kiri kurang jangkauan 14–36 cm (ar 23, dmr 36). Karena itu perlu badan serong + tangan kiri boleh mundur di pelindung tangan.

### 0.1 Reproduksi dulu (sebelum mengubah kode)
1. Layani `web/` worktree di 8843, buka lobi, koin lewat snippet console (`localStorage royale.profile.v1` → `coins`).
2. Tulis `.wt/_tools/tembus.js` (lihat 0.4) dan jalankan garis dasar. Simpan JSON ke `.wt/_shots/2026-11-25/kostum/tembus-sebelum.json`.
3. Tangkap pratinjau toko dari 8 azimut (hentikan `spin`, putar `ch.root.rotation.y` 0…315° langkah 45°) untuk `char_ondel`, `char_garuda`, `char_batik`, `char_malam`, `char_default` × m1, f1 dengan `ar`; plus `dmr` dan `shotgun` untuk ondel m1. Gabung: `magick montage … -tile 8x -geometry 320x400+2+2 bug-tembus.jpg`. Lihat dengan Read dan cocokkan dengan tabel 0.0.

### 0.2 Perbaikan — hanya `web/map/rig.js`
Tidak ada perubahan di `weapons.js`, `main.js`, `lobby.js`, aset.

a. **Data popor otomatis.** Di `addGearParts(list)`: untuk `gear` berawalan `gun_`, hitung bbox geometri (sudah diputar ke ruang tulang: +Z depan) → `BUTT[kind] = { z: bb.min.z, y: rata-rata y verteks dengan z < bb.min.z + 0,04 }`. `stockW(kind) = smoothstep(0,12; 0,25; −BUTT.z)` (smg/pistol/revolver = 0 → pose lama utuh; pdw ≈ 1). Tanpa data (halaman peta, GLB gagal) → `stockW = 0`. LOD1 baru dari Senjata M4 otomatis terbaca.

b. **Bobot sikap** `bw = arm × stockW × (1−prone)(1−chute)(1−fall)(1−dead)(1−swim)(1−heal)`, nol saat duduk. Dihaluskan lewat state yang sudah ada (`m.armed` dst.); tambah `m.bw` berpelunak `k(10)` supaya ganti senjata tidak menyentak.

c. **Badan serong.** `θ = 0,50 × bw` rad. `b.chest.rotation.y −= θ` (bahu kiri +X maju ke +Z), `b.neck.rotation.y += 0,5θ`, `b.head.rotation.y += 0,5θ` (kepala tetap menghadap depan). Tinju memakai `chest.rotation.y` hanya saat `1 − arm`, tidak bentrok.

d. **Popor di lekuk bahu.** `b.gun.rotation.order = 'YXZ'` (sekali di `makeBones`; identik dengan urutan lama selama y = 0). Sasaran lekuk K ruang dada: siaga (−0,150; 0,170; 0,095), bidik (−0,140; 0,200; 0,090), `lerp` menurut `aim`; kostum boleh menimpa lewat `costume.json` (`variants.<v>.pocket`, lihat M3b-1). Rotasi senjata: `y = θ`, `x` = rumus lama dengan 0,55 → 0,50. Posisi senjata = `lerp(posisi lama, K − R·B, bw)` dengan `B = (0; BUTT.y; BUTT.z)`; hentak tembak `0,05 × m.fire` dipindah ke arah −laras. Cabang `TUCK`, ganti senjata, tiarap, renang, lempar tetap menimpa seperti sekarang (semuanya sudah `lerp` ke nilai mutlak; tambahkan `lerp(rotation.y → 0)` di cabang yang belum).

e. **Ganti blok tarik mundur.** Urutan menutup kekurangan jangkauan kiri `ex`: (1) bahu kiri maju ≤ 4 cm (tetap); (2) telapak kiri digeser mundur sepanjang laras `s = min(ex sisa, D.l.z − 0,14)` (memegang depan lubang magasin; simpan `m.slide` untuk `rl3Palm` kunci 0/7); (3) sisa terakhir: senjata mundur ≤ 2 cm. Tidak ada lagi tarik tak terbatas.
   Hasil hitung dengan θ 0,5–0,6 dan geser: ar −0,5…−4,5 cm (tercapai), dmr butuh geser ±20 cm dari 25 yang tersedia, sniper ±17 dari 23, shotgun tercapai. Jangkauan kanan 0,35–0,47 m (< 0,53).

f. Kutub siku (`_pole`) kanan/kiri disetel ulang seperlunya supaya siku kanan tidak masuk rusuk; tanpa alokasi baru di `pose`.

Angka θ, K, 0,14 adalah nilai awal hasil hitung; setel dengan `tembus.js` sampai kriteria lulus.

### 0.3 Kriteria lulus (terukur)
Matriks: {tubuh v3 tanpa rompi, rompi 1–3 + ransel, `char_malam`, `char_batik`, `char_garuda`} × {m1, f1, m2, f2} × 11 senjata × pose {lobi siaga; siaga lari 8 fase; jongkok; bidik pitch −0,6/0/+0,6; jongkok bidik; tuck; isi ulang u = 0,3 dan 0,6}. Enam belas skin ber-shader memakai mesh tubuh v3 yang sama, jadi cukup diwakili tubuh v3; satu tangkapan per skin tetap dibuat untuk lembar kontak.
1. Kedalaman tembus senjata→badan (tanpa segitiga tangan) maks ≤ 1,0 cm DAN titik contoh di dalam badan ≤ 1 %, di seluruh matriks. Garis dasar diperkirakan > 10 cm.
2. Celah ujung popor → permukaan badan terdekat 0–3 cm (popor tidak melayang).
3. Pusat telapak kiri → titik guard tergeser ≤ 1,5 cm; telapak kanan → gagang ≤ 1,5 cm.
4. Arah laras dunia vs hadap karakter: selisih yaw ≤ 1° pada bidik dan siaga.
5. Kepala menghadap depan (yaw kepala dunia ≤ 3°).
6. `gripbench.js`: biaya pose 60 rig naik ≤ 0,02 ms.
7. Lembar kontak sesudah (`tembus-sesudah.jpg`, susunan sama dengan `bug-tembus.jpg`) + orang ketiga di pertandingan (diam, lari, jongkok, bidik, tiarap, mobil, terjun→mendarat) tanpa tembus terlihat; 0 pesan konsol; pelacak/kilatan moncong tetap keluar dari moncong.
8. Pistol, revolver, smg: pose identik dengan sebelum (selisih matriks tulang 0).

### 0.4 Alat `tembus.js` (baru, `.wt/_tools/`)
Badan fungsi async untuk `cdp run`. Per kombinasi: bangun karakter (`buildCharacter` + `equipCostume`), pose 12 × `rig.pose(st, 0.1)`, `updateMatrixWorld`. Kuliti badan di CPU (posisi, `skinIndex`, `skinWeight`, matriks tulang × balik pose-diam; tulang 19+ dari `C.springs`), buang segitiga yang bobot terbesarnya `handL/handR`. Titik contoh senjata: ≤ 300 verteks geometri `gun_<jenis>` + 20 titik di sumbu popor→moncong, dibawa ke dunia. Uji titik-di-dalam: paritas sinar ke 3 arah, suara terbanyak (mesh tidak tertutup rapat). Kedalaman = jarak ke segitiga terdekat untuk titik di dalam. Keluaran JSON per kombinasi: `{ depthMaxCm, insidePct, buttGapCm, palmLcm, palmRcm, yawDeg }` + ringkasan terburuk. Murni CPU, tidak butuh frame GPU.

### 0.5 Pembagian dengan alur Senjata
- Akar masalah 100 % di `rig.js` (milik Kostum sejak M1). Senjata tidak perlu mengubah apa pun untuk hotfix.
- Kontrak yang harus dijaga Senjata M4: asal model = gagang kanan; node `<jenis>_guard` = pusat telapak kiri; LOD1 memuat popor sampai ujung belakangnya (dibaca otomatis jadi `BUTT`). Saran tidak wajib: popor dmr/sniper ≤ 0,40 m di belakang gagang.
- Urutan gabung: hotfix dari `wip/kostum-m3b` digabung ke main lebih dulu; Senjata M4 rebase bila menyentuh `rig.js` (`GRIP`) atau `main.js addGearParts`. Setelah Senjata M4 masuk, jalankan ulang `tembus.js` (cukup 2 menit).

## M3b-1 — perintis + alat gerak + perbaikan §43

### 1.1 Alat gerak `gerak.js` + `gerak_sheet.sh` (dikerjakan sebelum kostum baru)
- Panggung: pertandingan dengan kamera bebas `__T.at`, atau panggung lobi; frame manual `dt = 1/60`.
- Skenario (masing-masing 2–4 dtk): diam 3 dtk · mulai lari → lari → berhenti mendadak · jongkok masuk/keluar · tiarap merayap · terjun bebas 3 dtk · payung maju lalu rem · mendarat + guling · putar di tempat 360°/dtk · masuk mobil · `dt` berubah (1/30, 1/144, satu sentakan 0,25 dtk).
- Keluaran gambar: tiap frame ke-4 (15 fps) dari 3 kamera (depan ¾, samping, belakang) → `magick montage -tile 10x` per skenario; ffmpeg tidak terpasang, animasi dibuat `magick -delay 7 -loop 0 f_*.jpg <nama>.webp`.
- Metrik otomatis dari state pegas (`C.springs`) per frame:
  - getar: RMS turunan kedua posisi ujung rantai (ruang karakter) saat diam ≤ 0,3 mm/frame²;
  - tertinggal: jarak ujung → sasaran ≤ `slack` + 1 cm; waktu tenang setelah berhenti ≤ 0,6 dtk;
  - kedip: pergantian pemenang sasaran softmax ≤ 2 kali/dtk per ruas saat lari tetap;
  - tembus: verteks kain di dalam kapsul kaki (`caps` di `costume.json`) ≤ 0,5 %;
  - tanpa NaN, panjang ruas menyimpang ≤ 1 %, stabil di semua `dt`.
- Jalankan dulu untuk `char_batik` dan `char_garuda` yang ada: ini penilaian gerak pertama. Cacat yang ketemu diperbaiki di `stepSprings` sebelum membuat kostum baru.

### 1.2 Perbaikan §43
- **Rompi Batik:** `COSTUMES['char_batik'].hideVest = True` (konsisten dengan malam/garuda), bangun ulang. Lulus: lobi tanpa rompi hijau di slot mana pun.
- **Jarik terbuka saat terjun:** `stepSprings` menerima keadaan udara (`rig.m.fall`, `rig.m.chute`, kecepatan relatif). Saat udara: bobot `follow` kaki diturunkan (kain jadi tabung di antara kaki), tambah percepatan angin berlawanan arah gerak, `slack` × 1,5. Pipeline: tumpang wiron depan 6 cm + lapisan dalam gelap dua sisi (`jarik_dalam`, ≤ 300 tris). Lulus: bukaan depan ≤ 8 cm di filmstrip terjun; kaki tidak terlihat sampai pangkal paha.
- **Sayap Garuda tipis:** dua lapis bulu berselang (offset 2,5 cm), rangka tabung r 1,8 cm, bulu penutup pangkal; +≤ 1.000 tris (LOD0 ≤ 18,5 rb). Lulus: tebal siluet samping ≥ 5 cm di pangkal.
- **Mutu:** daftar periksa per kostum di gerbang — ≥ 3 bagian siluet khas; jahitan/tepi (`seams` di `costume_tex.py`: garis jahit di tepi pulau UV); AO terpanggang; aus tepi logam/kulit; tidak ada bidang polos > 15 % luas layar pada tangkapan badan penuh.

### 1.3 Lekuk bahu per kostum
`costumes.py build_lods`: sinar dari depan pada (x −0,150; y dada +0,170) dan titik bidik → `variants.<v>.pocket = { ready: [x,y,z], aim: [x,y,z] }` (permukaan + 1 cm). `rig.js`: `setCostume` meneruskan ke rig (`rig.pocket`), `pose` memakainya bila ada. Lulus: kriteria §0.3 no. 1–2 untuk tiap kostum baru.

### 1.4 Pilot tulang genggam `gripL/R` (satu kostum: `char_kabut`)
- Kendala: tulang 17–18 dipakai texel palet; kerumunan hanya satu baris tekstur. Maka genggam = tulang tambahan kostum (indeks 19+, dua terakhir setelah rantai pegas; pegas ≤ 17 + 2 genggam), hanya untuk karakter tunggal. Tubuh v3 dasar dan bot TIDAK mendapatkannya.
- Pipeline: `characters3.py Retarget` saat ini melebur ruas jari ke `hand`; untuk kostum, bobot ruas telunjuk–kelingking dialihkan ke `gripL/R` (poros garis buku jari). `costume.json`: `variants.<v>.grip = { L: { joint, pivot, axis, max }, R: {…} }`.
- Runtime `rig.js`: sudut = `max × hw` (bobot IK tangan yang sudah ada); terbuka saat terjun/tanpa senjata. Ditulis di `store.onUpdate` bersama pegas.
- Diputuskan di gerbang: bila tidak terlihat bedanya dari jarak orang ketiga, dibatalkan untuk kostum lain (hemat 2 tulang).

### 1.5 Dua perintis
Sumber yang tersedia di cache: aset sistem + `suits02`, `hats02`, `masks01`, `shoes01` (`pants01`/`dress01`/`suits01` tidak ada → pakai cadangan SYS/BL dari `kostum.md` §1).

| | `char_ondel` (langka) — skin di laporan Steven, baju longgar, bahu lebar | `char_kabut` (biasa) — wakil keluarga taktis |
|---|---|---|
| Lapisan | `PK:donitz_monk_robe` dipotong selutut (`keep`), tekstur ulang; celana SYS di bawahnya | atasan SYS (yang pertama lulus tembus < 2 % dari casualsuit02/04/01) + `PK:donitz_monk_robe_hood` + `SYS:shoes02` |
| BL baru (`costume_parts.py`) | `topeng_ondel` (merah, kumis; wajah kreasi sendiri), `kembang_kelapa` (mahkota radial 12 batang), `selempang_kotak` | `respirator` (dari `PK:joepal_medical_mouth_protection` + 2 tabung), `tas_dada` |
| Tekstur baru (`costume_tex.py`) | `kembang8` (bunga emas 8 kelopak di satin merah), `poleng` (kotak selempang) | `digicam` (loreng digital dua ukuran piksel), `fleece` |
| Pegas | `skirt_rig` 8 rantai × 2 ruas (tepi baju) + 4 rantai kembang kelapa × 1 = 20 → kurangi tepi ke 6 rantai (16 tulang) | 1 rantai tali tas (2) + 2 genggam |
| Sembunyi | rambut, helm, rompi; ransel tetap | rambut, helm, rompi; ransel tetap |
| Tris LOD0 | ≤ 16 rb | ≤ 14 rb |

Di `web/game/skins.js`: tambahkan `costume: true` pada dua baris itu saja (ID, harga, nama tidak berubah). Thumb pra-render dari `--stage sheet`.

### 1.6 Anggaran (per kostum; berlaku juga M3b-2)
- LOD0 ≤ 14 rb (biasa) / 16 rb (langka) tris; LOD1 ≤ 6,5 rb.
- GLB ≤ 700 KB per varian; tekstur ≤ 550 KB per varian; satu kostum (4 varian) ≤ 5 MB; unduhan saat memakai ≤ 1,3 MB.
- Tulang tambahan ≤ 19 (pegas + genggam).
- Pegas ≤ 0,01 ms/frame per karakter; pose ≤ +0,02 ms per 60 rig; unduhan awal game +0 byte.
- Waktu bangun ±50 dtk per kostum × varian (Blender `taskpolicy -b nice -n 19 … -t 2`), keluaran ke `--out` worktree, kerja di `~/.cache/senara-digital-twin/work`.

### 1.7 Uji M3b-1
1. Bangun 2 kostum × 4 varian + bangun ulang batik, garuda; periksa `costume.json` (tris, byte, pegas, pocket).
2. `tembus.js` seluruh matriks + 2 kostum baru.
3. `gerak.js` semua skenario × {batik, garuda, ondel, kabut} × m1, f1; metrik lulus.
4. Peramban: toko (beli lewat koin snippet), koleksi, ganti skin cepat 10× (tidak ada kostum nyangkut; `cosTok`), m2/f2, kembali dari orang pertama ke orang ketiga, aset diblokir → satu `console.warn` + tampilan lama.
5. Pertandingan: terjun → payung → mendarat → lari → jongkok → tiarap → mobil → tumbang; 0 pesan konsol.

### 1.8 GERBANG VISUAL STEVEN (berhenti di sini sampai disetujui)
Serahkan di `.wt/_shots/2026-11-25/kostum/gerbang/`:
1. `tembus-sebelum-sesudah.jpg`: pratinjau toko 8 azimut, ondel + garuda, AR dan DMR, sebelum/sesudah.
2. `ondel.jpg`, `kabut.jpg`: m1 dan f1 × depan, ¾ kiri, samping, belakang, ¾ atas (badan penuh) + dekat kepala + dekat tangan di senjata.
3. `pose.jpg`: tiap perintis × diam, siaga, bidik, lari, jongkok, tiarap, terjun, payung, mobil.
4. `gerak-<kostum>-<skenario>.webp` + filmstrip: lari (samping dan belakang), berhenti mendadak, jongkok, tiarap, terjun, payung untuk batik, garuda, ondel, kabut.
5. `perbaikan43.jpg`: Batik di lobi tanpa rompi; jarik saat terjun sebelum/sesudah; sayap Garuda dari samping sebelum/sesudah.
6. `tangan.jpg`: genggam dengan/tanpa `gripL/R` dari jarak orang ketiga dan dekat.
7. `toko.jpg`: kartu toko dengan thumb baru.
Sertakan penilaian jujur eksekutor per gambar (apa yang masih jelek) dan tabel metrik.

## M3b-2 — lima sisanya (setelah gerbang; catatan Steven diterapkan dulu ke perintis)
Urutan dari yang paling banyak memakai ulang:

| id | Lapisan | BL baru | Tekstur baru | Pegas |
|---|---|---|---|---|
| `char_gurun` | `SYS:male_worksuit01`, `PK:mrgreaterthan_m1_helmet` (pre-decimate → 1,8 rb), bot `PK:culturalibre_male_boots` | `goggle`, `shemagh`, `gaiter` | `digicam` palet pasir, `kanvas` | 1 (ujung shemagh) |
| `char_rimba` | atasan + bawahan SYS | `topi_rimba` berdaun, `ghillie` (strip kartu alfa, potong alfa bukan campur), `matras` | `loreng_organik`, `goni` | 3 × 2 |
| `char_merahputih` | `SYS:male_elegantsuit01`, `SYS:shoes01` | `peci` (hitam polos), `selempang`, `kacu` | `satin` yang ada | 2 |
| `char_samudra` | `PK:matcreator_mc-skinsuit_2022`, `PK:culturalibre_hero_boots_3` (dorong 5 mm) | `masker_selam`, `tabung_bcd`, `pisau_betis` | `neoprene` | 1 × 3 (selang) |
| `char_tenun` | `SYS:male_casualsuit06` | `ikat_kepala`, `selendang`, `sarung_selutut` (pakai `skirt_rig`), `gelang`, `sandal` | `ikat` (belah ketupat bertepi luntur) | 5 |

Batas budaya: Merah Putih = jas putih + selempang merah polos, BUKAN bendera (tidak ada bidang merah-di-atas-putih persegi panjang), tanpa lambang negara; peci polos tanpa simbol. Emisi (kaustik/strobo Samudra) ditunda ke M4.
Uji = §1.7 untuk tiap kostum + uji beda `kostum.md` §5.3 (1 − IoU siluet, ΔE palet) terhadap 10 kostum bermodel. Lembar kontak akhir M3b-2 satu berkas per kostum. `skins.js`: `costume: true` pada lima baris.

## Antrean kostum Skin v2 (gelombang 1)
Pembagian: baris katalog (`skins.js`, ID, harga, reaksi `fxlib`) milik Skin v2; aset `costumes/<id>/` + definisi `COSTUMES` + penanda `costume: true` milik Kostum. Penanda dipasang di commit yang sama dengan asetnya (kalau lebih dulu, `loadCostume` memberi peringatan konsol).
- **M3c (setelah M3b-2, tanpa mech):** `char_ranger` (langka, 1 rantai; paling murah, pakai ulang topi rimba + gaiter) → `char_maung` Pendekar (epik, 2 rantai; loreng kain buatan) → `char_angklung` (epik; rak 3 angklung = 3 rantai pegas, topi kerucut lebar perlu uji tembus kamera).
- **Bersama M5 (butuh driver mekanis):** `char_punggawa` (kayon 1,1 m mech + lentera rantai) dan `char_manta` (jubah sayap 1,6 m mech). Sebelum M5 keduanya bisa dibuat versi statis terlipat bila Skin v2 butuh lebih cepat; sebut jelas "mech menyusul".
- Emisi (lentera, bintik cyan) menunggu M4.

## M4–M6 (garis besar)
- **M4 — emisi + epik + lengan orang pertama.** `em.webp` + `COSTUME_EM_GLSL` (mode alir/sapu/lava/denyut), texel kejadian (tembak, kill, isi ulang); `setVmArms` membaca `costume.json.fp` (+ `fp.glb` bracer ≤ 1.500 tris); kostum neon, empu, magma, es, kencana; Batik naik kelas (prada mengalir). Menyentuh `weapons.js` (lengan orang pertama) → selaraskan dengan Senjata M5. Gerbang visual kedua (emisi dinilai dari gerak).
- **M5 — mekanis + legendaris + rekan regu.** Driver `mech` (sayap buka/tutup, kipas, topeng), `cheer`, dither dekat kamera, rekan regu berkostum (LOD menurut jarak: LOD1 > 12 m, palet `far` > 60 m), aura jadi cadangan; warok, reaktor, Garuda sayap penuh; Punggawa + Manta. Menyentuh `bots.js`/`main.js`.
- **M6 — toko + penutup.** Peragaan berputar/berpose di toko, kartu, kredit; `KHR_mesh_quantization`; berbagi tekstur antar varian bila UV memungkinkan; hapus kode thumb runtime karakter dan aura; metrik lengkap; `char_default` bermodel.

## Risiko
- **Badan serong mengubah semua animasi bersenjata** (lari, jongkok, bot, kamera OTS). Mitigasi: bobot `bw` tunggal, pistol/smg tidak berubah, kriteria 4–5, filmstrip lari bersenjata di gerbang. Cadangan: θ lebih kecil (0,35) + geser tangan lebih besar.
- **Hitungan §0 belum dikonfirmasi render**; permukaan tubuh v3 nyata bisa berbeda beberapa cm dari bentuk dasar yang saya pakai. Langkah 0.1 dan `tembus.js` yang memutuskan angka akhir.
- **Uji titik-di-dalam pada mesh terbuka** (kerah, rok) bisa salah hitung → suara 3 arah + pemeriksaan gambar.
- **Tangan kiri di depan lubang magasin** terlihat janggal pada dmr/sniper → batasi geser, sisanya ditanggung θ; nilai di lembar kontak.
- **Pegas di udara** (angin) bisa bergetar → metrik getar per skenario; cadangan: kunci kain ke kaki saat `fall`.
- **Baju ondel selutut tertarik di antara kaki** → `skirt_rig` terbukti di jarik; cadangan: belahan samping.
- **Tulang genggam** hanya untuk karakter tunggal berkostum → tampilan tangan tidak seragam dengan bot; boleh dibatalkan di gerbang.
- **Ukuran repo** +±25 MB untuk 7 kostum → pertanyaan untuk Steven; kuantisasi dimajukan dari M6 bila diminta.
- **Bentrok gabung:** `rig.js` (Senjata M4), `skins.js` (Skin v2) → urutan di §0.5 dan antrean Skin v2.
- **Topeng ondel** harus kreasi sendiri (bukan salinan foto/karya orang), tanpa atribut agama.
- **Beban mesin Steven:** Blender 2 utas prioritas rendah, satu Chrome, `park`.

## Templat paragraf HANDOFF (diisi integrator; eksekutor tidak mengubah HANDOFF)
```
## 4X. Kostum M3b-1 — hotfix senjata tembus + perintis Ondel-ondel & Kabut Kota (<tgl>) — <status gabung>, `?v=<cap>`; MENUNGGU gerbang visual Steven
- **Hotfix tembus** (`rig.js`, commit `<hash>`): akar = pose dasar menaruh popor di dalam bahu kanan + tarik mundur jangkauan kiri
  (dari `d53b6ee`). Kini: popor di lekuk bahu (`BUTT` dari bbox `gun_<jenis>`, `pocket`), badan serong θ=<…>, tangan kiri
  boleh mundur ≤ <…> cm, tarik mundur ≤ 2 cm. Ukur (`.wt/_tools/tembus.js`): kedalaman maks <sebelum> → <sesudah> cm,
  <n> kombinasi. Pistol/revolver/smg tidak berubah.
- **Alat gerak** (`.wt/_tools/gerak.js`): skenario <…>; metrik getar/tertinggal/kedip/tembus: <angka>.
- **Perbaikan §43**: rompi Batik <…>; jarik saat terjun <…>; sayap Garuda <…>.
- **Perintis**: `char_ondel` (<tris>, <MB>), `char_kabut` (<tris>, <MB>); `gripL/R` <dipakai/dibatalkan>.
- **Menyimpang dari rancangan**: <…>
- **Diuji**: <…>  **Belum diuji**: <…>
- **Kekurangan (untuk gerbang)**: <jujur, per kostum>
- **Belum dikerjakan**: M3b-2 (gurun, rimba, merahputih, samudra, tenun), M3c (ranger, maung, angklung), M4–M6.
```

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/map/rig.js (hotfix: `makeBones`, `Rig.pose` blok senjata/IK ±baris 339–500, `addGearParts`, `setCostume`, `stepSprings`)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costumes.py (`COSTUMES`, `build_lods`, `pocket`, `grip`)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costume_parts.py (bagian BL baru, `skirt_rig`, `add_chain`, `garuda_wings`, `jarik`)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/tools/blender/costume_tex.py (`kembang8`, `digicam`, `ikat`, `seams`)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/skins.js (`costume: true` per baris; milik bersama Skin v2)
- Rujukan baca saja: /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/lobby.js (`build`, `preview`), /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/game/weapons.js (`worldGrips`), /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/README.md, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/docs/rancangan/2026-11-24/kostum.md, /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/docs/rancangan/2026-11-24/skinv2.md §4.3