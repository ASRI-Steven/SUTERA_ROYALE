## RINGKASAN
- Dasar: saya hanya membaca diff WIP, `720936e`, `penilaian.txt`, `ondel.jpg`/`kabut.jpg` dan alat uji. Tidak ada yang dijalankan, jadi semua temuan di bawah berasal dari baca kode.
- **Dipertahankan dari WIP:** `KepalaOndel` + `kepala_ondel` (cangkang penuh dan rambut ijuk), `kembang_kelapa(head=H)`, `dalaman_kerah`, `tas_dada` baru (superelips, punggung menempel 4 mm, flap/gesper/cincin D/tali), bahan `ijuk`, `head_tris`, `seams=True` di kedua kostum, dan `apply_seams` (`720936e`).
- **Salah atau berisiko:**
  - `shoulder_tidy` memakai kulit yang sudah dipotong di bawah pakaian, sehingga verteks bahu jubah bisa tertarik ke tepi leher. Jangkauannya (semua y > 1,40) juga terlalu luas dan mengubah permukaan lekuk bahu, jadi `pocket` dan tembus bisa berubah.
  - `dalaman_kerah` memakai selubung cembung selebar bahu dengan bobot dada kaku. Bisa jadi corong lebar, atau kulit bahu tembus saat lengan terangkat.
  - Rantai pegas `tas` dibuang, jadi kabut punya 0 pegas dan `grip.joint` bergeser 21 → 19. `rig.js` aman (`makeSprings` mengembalikan null, `writeGrip` tetap jalan). `gerak.js` baris 118 (`ch.springs.rig.A`) tidak punya penjaga null.
  - `seams` pada lapisan mhclo mengikuti tepi pulau atlas, yang belum tentu jahitan nyata.
- **Masih kurang:**
  - "tepi kayu" topeng belum ada (bibir bawah masih sebahan wajah);
  - bangun ulang 2 kostum × 4 varian dan thumb;
  - semua uji dan lembar gerbang;
  - `pocket` ondel mungkin perlu disetel ulang.
- **Usul lewati:** belahan jubah (celana sudah bermotif sama) dan mata kabut (sudah terbaca di panel dekat `kabut.jpg`; jarak jauh butuh emisi, itu M4). Keduanya dicatat di penilaian.
- **`rig.js`:** tidak perlu diubah.
- **Pertanyaan untuk Steven:** tidak ada yang memblokir. Dua hal diputuskan di gerbang: (a) tas kabut kini kaku, tidak berayun; (b) mata kabut dan belahan jubah dilewati.

## ISI BERKAS RANCANGAN — simpan ke `.wt/_plans/2026-11-26/kostum-poles.md`

# Kostum M3b-1 — POLES perintis `char_ondel` & `char_kabut` (26 Nov 2026)

Induk: `.wt/_plans/2026-11-25/kostum-m3b.md` (§1.2 Mutu, §1.6, §1.7, §1.8). Cacat yang dipoles: `.wt/_shots/2026-11-25/kostum/gerbang/penilaian.txt` no. 2 dan 2b.
Worktree `.wt/kostum-m3b` (`wip/kostum-m3b`, di atas main `66ca986` + `720936e`). Hanya menyentuh `tools/blender/{costumes,costume_parts,costume_tex}.py` dan `web/game/assets/costumes/{char_ondel,char_kabut}/`.
Di luar cakupan: Batik/Garuda, M3b-2, `web/game/skins.js`, `?v=`, `HANDOFF.md`, `web/map/rig.js`.

## 0. Penilaian WIP (3 berkas belum di-commit, +295/−93; dari baca kode, belum dijalankan)

**Pertahankan**
- `KepalaOndel` / `kepala_ondel`: cangkang R(θ, elevasi) = maks(bentuk bulat, kepala asli + 1,2 cm), 36 × 16, menutup sampai tengkuk. Rambut ijuk menutup belakang dan atas. Kumis dan alis 3D. Mengembalikan `H`.
- `kembang_kelapa(head=H)`: pita duduk di cangkang (elevasi 0,50–0,74 rad, +8 mm di atas ijuk di belakang). Akar tangkai di `H.top`.
- `dalaman_kerah`: dalaman gading y 1,30–1,53 + kerah tegak + tepi emas (cocok dengan deskripsi katalog "dalaman gading").
- `tas_dada` baru: punggung tas = permukaan dada + 4 mm lewat sinar. Flap +3 mm, gesper, tali kunci, 2 cincin D, tali bahu berujung di cincin.
- `ijuk` di `costume_tex.py`, `head_tris=(900, 400)`, `seams=True` ×2, `apply_seams` (`720936e`).
- Perkiraan tris:
  - ondel: +≈2.100 (kepala 1.300 vs 520, ijuk 700, dalaman 260, kerah 220, tepi ≈160) dan −2.600 (kulit kepala 3.500 → 900), jadi ≈14,7 rb;
  - kabut: +≈330, jadi ≈13,35 rb.

**Salah / berisiko (periksa atau perbaiki sebelum bangun penuh)**
- R1 `shoulder_tidy` (`costumes.py` ±baris 270):
  - Pohon BVH dibuat dari `parts[0]['faces']`, yaitu kulit SETELAH face di bawah pakaian dibuang (`dele`). `find_nearest(…, 0.12)` bisa menemukan tepi leher, bukan bahu, lalu verteks jubah ditarik ke sana.
  - Seleksi "semua y > 1,40" mencakup seluruh bahu dan lengan atas. Itu mengubah permukaan lekuk bahu yang jadi dasar `pocket=(0.03, 0.03)`.
  - Perbaikan: pohon dari tubuh UTUH (`rt.apply(P, mh.W)` + face `body` sebelum `dele`). Batasi ke verteks yang benar-benar mencuat (jarak > 2 cm, y > 1,44). Log jumlahnya, harapan < 200 verteks. Kalau ribuan, seleksinya salah.
- R2 `dalaman_kerah`:
  - `_skin_hull` pada y 1,45–1,53 selebar bahu, jadi dalaman dan dasar kerah bisa jadi corong lebar.
  - Bobot `('skin',)` / dada kaku, sedangkan kulit bahu ikut lengan. Kulit atau dalaman bisa tembus jubah saat bidik, tiarap, terjun.
  - Kerah memakai satu selubung pada `mean(yk)` untuk semua θ padahal tinggi depan dan belakang beda. Bisa memotong rahang.
  - Kalau terlihat: batasi |x| ≤ 0,10 untuk y > 1,47, dan turunkan puncak dalaman ke 1,50.
- R3 Kabut tanpa pegas:
  - `add_chain('tas')` dibuang, jadi `springs: []`, `grip.joint` 19/20, `costume.json.spring` tetap false.
  - `rig.js` aman dari baca kode: `makeSprings` → null, `writeGrip` tetap dipanggil. Wajib dibuktikan di peramban (jari menutup).
  - `gerak.js` baris 118 `ch.springs.rig.A` tanpa penjaga null. Tambal ALAT (`.wt/_tools`, bukan repo) kalau galat.
- R4 `seams` pada lapisan mhclo mengikuti tepi pulau ATLAS. Garis jahit bisa muncul di tempat ganjil (tengah dada, tengah paha). Bobot albedo ondel naik (sekarang 447–458 KB dari 550).
- R5 Cangkang terbuka di bawah (bibir dalam 8 mm). Dari kamera rendah (tiarap, terjun dari bawah) bagian dalam bisa terlihat. Normal `rambut_ijuk` (grid tanpa wrap) dan `front()` kumis belum pernah dirender.
- R6 Tas berbobot `('skin',)` menurut tinggi (y 1,24–1,36 = baur perut↔dada). Tas ikut melentur. Itu yang membuatnya menempel, tetapi bentuk kotaknya bisa bengkok saat jongkok.

**Kurang**
- "Bertepi kayu" belum ada: tepi wajah ↔ ijuk dan bibir bawah masih sebahan `topeng`.
- GLB, tekstur, thumb belum dibangun. Belum ada uji atau lembar.
- Belahan jubah dan mata kabut belum disentuh. Usul: lewati.

## 1. Langkah eksekutor (berurutan)

Variabel:
```sh
W=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-m3b
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-11-26/kostum
C=~/.cache/senara-digital-twin
export CDP_API=9353
```
Perintah bangun (path cache sudah saya lihat ada, perintahnya belum saya jalankan). Ganti `<id>`, `<v>`, `<stage>`:
```sh
taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b -P $W/tools/blender/costumes.py -t 2 -- \
  --mpfb $C/mpfb-ext/x/data --assets $C/mh-assets/pack --packs $C/packs \
  --out $W/web/game/assets/costumes --work $C/work \
  --only <id> --variants <v> --stage <stage> [--sheet $S/sheet]
```
- Iterasi: `--only char_kabut --variants m1 --stage all`, ±50 dtk. Bahan atau atlas berubah, jadi harus `all`, bukan `mesh`.
- Final per kostum: `--variants m1,f1,m2,f2 --stage all --sheet $S/sheet` (lembar Cycles + `thumb.webp`).
- Sesudah bangun satu varian, pastikan `costume.json` masih memuat 4 varian (`git -C $W diff --stat`).
- Satu Blender saja pada satu waktu. Simpan log ke `$S/log/`.

**L0 — Sebelum mengubah apa pun (aset lama masih di worktree)**
1. `git -C $W add tools/blender && git -C $W commit` → **commit A**: "WIP poles (belum dibangun): kepala_ondel, dalaman_kerah, shoulder_tidy, tas_dada flap/gesper, seams=True".
2. Nyalakan server 8853 + cdpd 9353/9453 (`$T/README.md`), buka `royale.html`, jalankan `setup.js`.
3. Garis dasar dari aset LAMA, simpan ke `$S/dasar/`:
   - `tas_cek.js char_kabut m1` dan `f1` → JSON celah;
   - `tembus.js ondel` dan `kabut` (4 varian × 11 senjata × 16 pose, opsi `rows`) → JSON;
   - `gerak.js metrik char_ondel m1|f1 all` dan `char_kabut m1|f1 all`.
4. Foto "sebelum" yang tidak ada di lembar 25 Nov, lewat `foto2.js` (argumen seperti di `kostum_lembar.sh`):
   - ondel m1/f1: ¾ belakang (az 140 dan −140), dekat kepala dari samping (az −90, d 1,05, ty 1,62) dan belakang (az 180), dekat leher/dada (az 0, d 0,9, ty 1,5), dekat bahu (az −60 dan 120, d 0,9, ty 1,5);
   - kabut m1/f1: dekat tas dari samping (az −90 dan 90, d 0,9, ty 1,3), depan dekat (az 0), ¾ (az −40).
5. `cdp park`.

**L1 — Kabut: tas dada** (lebih kecil; sekaligus menguji `seams` pertama kali)
1. Bangun m1. Baca log: `bagian buatan: tas …, tas_tutup …`, `jahit/aus …`, tris total.
2. Peramban: muat ulang, ulangi foto L0.4, `tas_cek.js`, panel `tangan` (lengan kiri vs tas).
3. Setel bila perlu (R6, celah, flap tidak terbaca, tali tidak sampai ke cincin).
4. Buktikan R3: `costume.json` m1 punya `springs: []` dan `grip.L.joint = 19`. Jari menutup di panel dekat tangan. 0 pesan konsol.
5. → **commit B** (kode): "char_kabut: tas dada menempel + flap/gesper/tali".

**L2 — Ondel: kepala + pita**
1. Tambah tepi kayu, ≤ 250 tris, di `kepala_ondel`:
   - `Mesh('topeng_tepi', …)` = tabung r ≈ 6 mm sepanjang garis rambut `th_h(e)` kiri–atas–kanan + bibir bawah depan (|θ| < 1,3 pada `elmin`);
   - bahan `wood` gelap atau `gold`. Pilih yang terbaca di jarak lobi dan sebutkan pilihannya.
2. Bangun m1 lalu foto. Periksa R5: normal ijuk, kumis menempel di cangkang, mata/alis tidak melar (q = θ/1,3), tidak ada kulit atau rambut asli dari samping, belakang, ¾ atas, dan kamera rendah (tiarap, terjun).
3. Pita: mengikuti lengkung di belakang, tidak melayang lebih dari ±1 cm di atas ijuk.
4. → **commit C** (kode): "char_ondel: kepala bulat bertepi kayu + ijuk; pita mahkota duduk di cangkang".

**L3 — Ondel: kerah/dalaman + bahu**
1. Perbaiki R1 dulu (pohon tubuh utuh, seleksi sempit, log). Bangun m1.
2. Periksa R2 di panel dekat leher, ¾ atas, dan pose bidik/tiarap/terjun (`pose_lembar.sh`).
3. `tembus.js ondel` (m1 dulu). Kalau lobi naik, setel `pocket` di `COSTUMES['char_ondel']` (bukan `rig.js`). Kalau tidak tertolong, cabut `shoulder=True` dan tulis jujur.
4. → **commit D** (kode): "char_ondel: dalaman gading + kerah, ujung jahitan bahu dirapikan".
5. Belahan jubah dilewati, kecuali terlihat sebagai lubang di foto samping baru. Catat di penilaian.

**L4 — `seams` kedua kostum**
1. Lihat panel dekat (dada, lengan, tas, sepatu) pada m1 keduanya.
2. Kalau R4 muncul: matikan per lapisan lewat kunci spec `seams=False` yang dibaca `apply_seams`, atau lewati pulau < N texel.
3. Kalau tekstur ondel > 550 KB: `texq` 76 → 72.
4. → **commit E** hanya bila ada perubahan kode.

**L5 — Bangun final + aset**
1. Kabut 4 varian `--stage all --sheet`, lalu ondel 4 varian `--stage all --sheet`.
2. Periksa anggaran (§2).
3. → **commit F**: "aset char_kabut (poles)". → **commit G**: "aset char_ondel (poles)". Isi masing-masing: GLB, 3 WebP × 4 varian, `costume.json`, `thumb.webp`.

**L6 — Uji penuh (§2), lembar gerbang (§3), `penilaian.txt`**
- `cdp park`, matikan server dan daemon.
- Lapor ke integrator: hash A–G, tabel angka, daftar gambar.
- Eksekutor TIDAK menggabung, TIDAK mengubah `?v=` atau `HANDOFF.md`.

## 2. Kriteria lulus (terukur)

**Anggaran §1.6** (dari `costume.json` + `ls -l`)

| | LOD0 | LOD1 | GLB/varian | tekstur/varian (3 WebP) | 4 varian | unduh saat dipakai |
|---|---|---|---|---|---|---|
| ondel | ≤ 16.000 | ≤ 6.500 | ≤ 700 KB | ≤ 550 KB | ≤ 5 MB | ≤ 1,3 MB |
| kabut | ≤ 14.000 | ≤ 6.500 | ≤ 700 KB | ≤ 550 KB | ≤ 5 MB | ≤ 1,3 MB |

- Tulang tambahan: ondel 16, kabut 2 (≤ 19).
- Pegas ≤ 0,01 ms/frame (`gerak.js biaya`).

**`tembus.js`** (704 kombinasi per kostum)
- ondel: lobi maks ≤ 0,83 cm, seluruh matriks ≤ 1,63 cm, kombinasi > 1 cm ≤ 11.
- kabut: lobi ≤ 0,88 cm, maks ≤ 1,79 cm, kombinasi > 1 cm ≤ 8.
- Alat ini tidak deterministik antar-muat halaman (±0,05–0,1 cm, tercatat di penilaian 25 Nov). Bila lewat ≤ 0,1 cm: ulangi 2 muat halaman, laporkan ketiga angka, lulus bila median ≤ ambang. Lewat > 0,1 cm = gagal, perbaiki.

**`gerak.js metrik`** m1 dan f1, 12 skenario
- Tanpa NaN. Panjang ruas ≤ 1 %. Getar ≤ 0,3 mm/frame². Tenang ≤ 0,6 dtk.
- ondel: tiap sel tembus%, maks%, sentakan tidak lebih buruk dari tabel 25 Nov. Toleransi +0,3 poin persen untuk tembus, +5 % untuk sentakan.
- kabut: 0 rantai. Laporkan "tanpa pegas", penggantinya `tas_cek.js`.

**`tas_cek.js`** kabut m1 dan f1 (diam, bidik, jongkok, tiarap, lari0–7)
- Diam: median ≤ 0,8 cm dan p95 ≤ 1,5 cm (sebelumnya ±3 cm di bawah).
- Semua pose: min ≥ −0,3 cm (tas tidak masuk dada) dan p95 ≤ 2 cm.
- Tabel sebelum → sesudah.

**Asap dan fungsi**
- `asap_kostum.sh` dengan ondel dipakai, lalu kabut dipakai: 0 galat (`err: 0`, log kosong).
- Toko → beli (`beli_kostum.js`) → dipakai → Koleksi.
- `ganti_cepat.js` 10×.
- m2/f2 termuat (`varian-m2f2.jpg`).
- Pertandingan orang ketiga (`laga_kostum.js`): 0 pesan konsol.

**Visual per butir** (dinilai dari lembar; tiap butir "lulus / sebagian / gagal" di `penilaian.txt`)
- O1 kepala:
  - dari samping, belakang, ¾ belakang, ¾ atas tidak ada piksel kulit atau rambut kepala asli;
  - siluet depan membulat (bukan kotak);
  - tepi kayu terbaca di jarak lobi (d = 3,7 m);
  - wajah tetap terbaca ondel: mata bulat, kumis bergulung;
  - kreasi sendiri, tanpa atribut agama.
- O2 pita: dari samping dan belakang mengikuti lengkung kepala. Tidak ada bidang datar atau celah > 1 cm ke ijuk.
- O3 kerah: depan, ¾, ¾ atas, dekat leher tidak memperlihatkan kulit leher atau dada atas pada diam, siaga, bidik. Tidak ada kulit tembus di bahu pada bidik, tiarap, terjun.
- O4 bahu: tidak ada segitiga runcing di ujung jahitan bahu pada depan, belakang, ¾ (m1 dan f1).
- O5 belahan: dilewati, atau "tidak terlihat sebagai lubang dari samping".
- K1 tas:
  - dari samping tidak ada celah terlihat;
  - flap, gesper, dan tali terbaca di panel dekat, dan flap terbaca di jarak lobi;
  - tali menyambung ke cincin;
  - lengan kiri siaga tidak menembus tas.
- K2 mata: dilewati (catat alasannya), kecuali ditemukan cara tanpa emisi.
- J seams: garis jahit terlihat di panel dekat (jubah, celana, jaket, tas, sepatu). Tidak ada garis di tempat ganjil pada badan penuh. Tidak ada di topeng. Kostum tetap menyembunyikan rompi (`hideVest`), dicek di lobi dengan rompi tingkat 3.

## 3. Lembar gerbang — `.wt/_shots/2026-11-26/kostum/gerbang/`

1. `ondel.jpg`, `kabut.jpg` — `kostum_lembar.sh <out> char_ondel "m1 f1"` (7 panel × 2 baris).
2. Sebelum/sesudah (atas = sebelum dari L0.4 atau potongan lembar 25 Nov, bawah = sesudah; m1 dan f1):
   - `ss-ondel-kepala.jpg`: samping, belakang, ¾ belakang ×2, dekat kepala depan/samping/belakang;
   - `ss-ondel-pita.jpg`: dekat samping dan belakang;
   - `ss-ondel-kerah.jpg`: dekat leher depan, ¾, ¾ atas;
   - `ss-ondel-bahu.jpg`: dekat bahu depan dan belakang;
   - `ss-kabut-tas.jpg`: samping kiri dan kanan, depan dekat, ¾ + tabel `tas_cek`;
   - `ss-jahit.jpg`: dekat dada, lengan, tas, sepatu kedua kostum.
3. `pose.jpg` — `pose_lembar.sh <out> char_ondel:m1 char_kabut:m1 char_ondel:f1 char_kabut:f1`.
4. `gerak/` — hanya ondel dan kabut m1 (batik/garuda tidak berubah): lari-samping, lari-belakang, jongkok-depan34, tiarap-samping, terjun-udara, payung-belakang (`gerak_sheet.sh`).
5. `popor-ondel-lobi.jpg` — ulang (bahu berubah): m1 dan f1 × ar/dmr/dbs × 4 azimut.
6. `toko.jpg` — `toko_lembar.sh` (thumb baru).
7. `varian-m2f2.jpg`, `laga-ondel.jpg`, `laga-kabut.jpg`.
8. `penilaian.txt` — jujur. Isi:
   - commit A–G;
   - per butir O1–O5, K1–K2, J: status + apa yang MASIH jelek;
   - tabel anggaran sebelum → sesudah;
   - tembus (termasuk muat ulang bila ada);
   - tabel gerak dan `tas_cek`;
   - hal yang menyimpang dari rancangan ini;
   - hal yang tidak diuji.

## 4. Risiko dan cadangan

| Risiko | Cadangan |
|---|---|
| R1 `shoulder_tidy` merusak bahu atau lekuk popor | persempit seleksi → setel `pocket` → cabut `shoulder=True` (O4 "gagal, ditunda") |
| R2 kerah corong, kulit tembus di bahu | batasi lebar, turunkan dalaman → kerah saja tanpa dalaman, leher jubah dinaikkan lewat `push_out` → minimal: kerah tegak sempit |
| Kepala: bagian dalam terlihat, normal terbalik, kumis melayang | balik urutan kolom ijuk; tutup bawah miring (cincin ke kerah, ≤ 80 tris); kumis memakai `H.pt(θ, e, lift)` langsung |
| Tris ondel > 16 rb | `kepala` 1.300 → 1.000, `rambut_ijuk` 700 → 500, lalu jubah `tris` 5.400 → 5.100 |
| Tekstur > 550 KB karena seams | `texq` 72; kontras benang ×1,55 → ×1,35 |
| R4 jahitan ganjil | `seams=False` per lapisan; terburuk: seams hanya di bagian BL + aus logam, tulis jujur |
| R3 genggam kabut rusak tanpa pegas | kembalikan 1 rantai `tas` berbobot 0 (tulang ada, verteks kaku) supaya indeks seperti semula. `rig.js` TIDAK diubah |
| `gerak.js` galat `springs` null | tambal alat di `.wt/_tools` (penjaga null), sebut di penilaian |
| Tas melentur aneh (R6) | bobot tas 100 % `chest`. Celah saat jongkok boleh ≤ 2 cm |
| Bangun 1 varian menimpa `costume.json` | selalu akhiri dengan bangun 4 varian (L5). Jangan commit aset hasil bangun sebagian |
| Mesin bersama | satu Blender (`-t 2`, `taskpolicy -b nice -n 19`), satu Chrome, `park` saat Blender jalan |

## 5. Templat paragraf HANDOFF §49 (diisi integrator)
```
## 49. Kostum M3b-1 POLES — Ondel-ondel & Kabut Kota (26 Nov) — <status gabung>, `?v=<cap>`; MENUNGGU gerbang visual Steven (ulang)
- **Asal**: polesan yang terputus 25 Nov (`720936e` seams + WIP), dilanjutkan dari `.wt/_plans/2026-11-26/kostum-poles.md`;
  commit `<A>`…`<G>` di `wip/kostum-m3b`, gabung `<hash>`.
- **Ondel**: kepala `kepala_ondel` (cangkang bulat + tepi kayu <bahan> + ijuk) menggantikan `topeng_ondel`; pita mahkota di
  cangkang; dalaman gading + kerah <…>; bahu <dirapikan/ditunda>; belahan jubah <dilewati/…>. `pocket` <tetap/…>.
- **Kabut**: tas dada superelips menempel (celah diam median <…> cm, sebelumnya ±3 cm), flap + gesper + tali; TANPA pegas
  (tas kaku; `grip.joint` 19/20); mata dalam tudung <dilewati, alasan>.
- **Seams**: `COSTUMES.seams` aktif di ondel & kabut (<catatan pengecualian lapisan>). Batik/Garuda tidak dipanggang ulang.
- **Angka**: ondel LOD0 <…>/LOD1 <…>, GLB <…> KB, tekstur <…> KB, 4 varian <…> MB; kabut <…>. tembus ondel lobi <…>/maks <…> cm
  (ambang 0,83/1,63), kabut <…>/<…> (0,88/1,79); gerak <ringkas>; asap 0 galat.
- **Diuji**: <…>  **Belum diuji**: <…>
- **Kekurangan jujur (untuk gerbang)**: <per butir O1–O5, K1–K2, J>
- **Gerbang**: `.wt/_shots/2026-11-26/kostum/gerbang/` (`penilaian.txt`). Keputusan Steven: tas kaku vs berayun; mata kabut.
- **Belum dikerjakan**: M3b-2 (lima kostum), `rig.js`/`skins.js` tidak disentuh.
```

### Critical Files for Implementation
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-m3b/tools/blender/costume_parts.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-m3b/tools/blender/costumes.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-m3b/tools/blender/costume_tex.py
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/tas_cek.js (juga `tembus.js`, `gerak.js`, `kostum_lembar.sh` di folder yang sama)
- /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-11-25/kostum/gerbang/penilaian.txt