# Laporan kostum bundel G3

Arahan: `kostum-bundel-g3.md` (folder ini). Dikerjakan di mesin Jason (lingkungan: `docs/rancangan/2026-12-15/laporan-gebyok-revisi.md`),
cabang `wip/kostum-g3` dari main `f8ebc46`.

## 1. `char_perak` — Perak Kotagede (15 Des 2026)

**Vonis: BELUM LULUS. Jatah awal dan satu putaran revisi habis; menurut §4 arahan nasibnya diputuskan integrator (diterima dengan
penyimpangan atau ditahan).**

Bangun: m1 4 (a1–a4) · varian 1 (v1) · final 1 · revisi m1 2 (r1, r2) · final revisi 1 (final2) · baca buta 3 (v1, final, final2).

### Yang dibangun
- Tekstur baru `filigri` (pola sulur-daun `ukir` berpalet perak, logam menurut relief). Dipakai di jamang.
- Bagian baru: `kerah_kipas` (9 bilah daun dua nada, condong 20°, puncak y 1,74, setengah lebar 0,18), `jamang_filigri` (pelat dahi
  tegak di luar dinding kopiah; juga dipakai sebagai lis kopiah keliling), `bros_filigri`, `rantai_saku` (+ kancing perak).
- Pakai ulang: `peci`, `rambut`, `jarik` (susunan Penari Piring, satu ruas kaku per rantai), `jarik_dalam`, `stagen`, `manset_tangan`,
  tekstur `kotak_sarung`.
- `cull_hidden(keep_hand=)` kini menerima angka (ambang bobot tangan); `True` tetap 0,05. Regresi Batik/Garuda/Maung m1 12/12 identik byte.
- Katalog: baris `char_perak` di `web/game/skins.js` (epik, kriya); `set_perak` sudah terdaftar sebelumnya.

### Angka bangun final revisi (4 varian)
| Baris | Hasil | Vonis |
|---|---|---|
| Regresi pustaka | 12/12 identik | lulus |
| Tembus senjata | lobi 0,1 · maks 0,51 · >1 cm 0 · sel 0 | lulus |
| Hijau lobi dekat | 0 (4 varian) | lulus |
| Hijau badan | m1 3 px · m2 2 px · **f1 24 px · f2 29 px** (payung 45°, jongkok 0°) | **gagal f** |
| Bolong | m1 997 · f1 518 | lulus |
| Kapsul | m1 3,78 / 1,89 / 11,15, tanah 1,92 · f1 3,2 / 0,79 / 9,73, tanah 1,95 | lulus |
| Kapsul paha | m1 3,78 / 3,58 · f1 3,2 / 2,02 | lulus |
| Regang | m1 207 & 3,70 % · f1 197 & 3,46 % | lulus |
| Kamera | m1 39 / 1.843 / 3,2 % · f1 37 / 1.755 / 3,2 % | lulus |
| Amplop | E2 1,857 · E3 −0,233 · E5 1,0 cm · E6 0,145 · E9 10,4 cm · E10 lulus · E4 kosong | lulus |
| Ukuran | 3,19 MB · LOD0 15.761–15.765 · `costumes/` 57,49 MB (+24,19 dari 55) | lulus |
| Fungsi `set_perak` | 3.600, terbeli, terpasang, blokir ok, konsol kosong | lulus |
| Uji beda kumulatif (17 kostum) | aturan (d): tidak ada yang di bawah; **Operator Malam laga tepat di batas** (1−IoU 0,118 · ΔE 11,8 · D 1,19); Kabut laga ΔE 12,7 | lulus tipis |
| Kotak gelap (alat pembungkus saya, di luar lingkup resmi) | kopiah dari belakang: "minor" 7–10 % | catatan |

### Baca buta final revisi (satu sub-agen Sonnet, hanya gambar + prompt)
- Kerah: "kipas abu-abu runcing seperti sirip atau bulu merak", "mirip sayap atau sirip hiu yang tumbuh dari bahu" → kata gagal
  **sayap**, **(ekor) merak**.
- Kopiah: "topi hitam datar" (tidak lagi "kotak"/"helm"). Jamang: "mahkota bergerigi biru keabuan".
- Sarung: "sarung poleng kotak-kotak biru-putih" (tidak lagi "kaus pelaut"), tapi juga "taplak meja".
- Manset: "armor logam krom murahan", menghitam dari sudut lain.
- Keseluruhan: "penjaga atau polisi muda berseragam biru tua", bukan perajin perak.

### Penyimpangan dari lembar §5.7 induk
- Beskap arang nila `#222a4a` (lembar: hitam; tangga dini (ii) `#1e2230` masih gagal uji beda terhadap Operator Malam).
- Sarung poleng kotak nila berlajur perak (lembar: bergaris perak; garis melintang terbaca "kaus pelaut").
- Kerah kipas perak polos dua nada, logam 0,45 (lembar: filigri; pada bilah 5 cm jadi bintik, logam 1 terbaca biru gelap di laga).
- Plastron V perak di dada + manset 9 cm (tambahan, untuk uji beda).
- Pegas 6 (lembar: 12). Epek perak polos.

### Kekurangan yang diketahui
- Hijau badan f1/f2 24–29 px: kulit lengan bawah di atas manset tampak saat lengan terangkat (payung) dan jongkok. Membuang kulit itu
  membuat bolong f1 2.458; mempertahankannya lebih lebar membuat hijau lobi 141 px. Obat yang belum dicoba: sarung tangan + `glove_fore`
  seperti Merah Putih (lembar meminta tangan telanjang).
- Kain dalam bisa menyembul di pinggul depan varian wanita saat bidik (terlihat di gambar uji bolong; tidak dihitung alat).
- Kerah kipas masih terbaca sayap/sirip.

### Tidak diuji
Simpan/pulih profil di uji blokir (`kb-revisi/g1c/profil.js` tidak ada di repo), `anggaran.py` (tidak ada), HP, GPU lemah, laga dengan manusia.

### Paragraf HANDOFF siap tempel
Kostum bundel G3 `char_perak` (Perak Kotagede, `set_perak` 3.600) dibangun di mesin Jason, cabang `wip/kostum-g3`: jatah awal + satu
putaran revisi habis, BELUM lulus penuh. Lulus: regresi 12/12, tembus, bolong, kapsul, kapsul paha, regang, kamera, amplop, ukuran
3,19 MB, fungsi bundel, uji beda (tipis terhadap Operator Malam di laga). Gagal: hijau badan f1/f2 24–29 px (lengan bawah saat payung
dan jongkok); baca buta masih menyebut kerah "sayap/sirip/bulu merak" dan kesan "penjaga/polisi". Menyimpang dari lembar: beskap arang
nila, sarung poleng kotak, kerah perak polos, pegas 6. Rincian: `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md`.

## 2. `char_kawah` — Penjaga Kawah (15 Des 2026)

**Vonis: BELUM LULUS PENUH. Semua baris uji teknis dan uji beda lulus; baca buta final gagal di satu kata ("tanpa wajah"). Jatah awal
habis (m1 4 · final 1 · baca buta 2; bangun varian tidak dipakai). Menurut §4 arahan: integrator memutuskan (satu putaran revisi atau
diterima dengan penyimpangan).**

Bangun: m1 4 (a1–a4; a1 diulang sekali karena crash pipa, lihat di bawah) · final 1 · baca buta 2 (a3, final).

### Yang dibangun
- Tekstur baru: `foil` (kuilt wajik, noda belerang non-logam berbercak dari topeng), `kaca` (ambar gelap bersorot serong + bayangan
  kepala di balik kaca), `jaring` (bongkah belerang di balik jaring tali).
- Bagian baru: `tudung_kawah` (tudung menutup seluruh kepala dan leher), `helm_tepi` (helm pengaman bertepi penuh berusuk),
  `lampu_kepala`, `visor_muka`, `tirai_tengkuk` (1 rantai pegas × 2 ruas), `tabung_gas` (mendatar), `gulungan_selang` (pipih, mengikuti
  lengkung punggung, nozel berayun 1 rantai × 2 ruas), `kantong_belerang`.
- Pakai ulang: `belt_pockets` (sabuk saja), `manset_tangan(flare)`, `gaiter(satu_sisi)`.
- Lapisan: `SYS:male_casualsuit02` atas + celana (lapisan Kabut), `SYS:shoes03`. `glove_fore`, `skin_cut` seluruh kulit kepala dan leher
  (y ≥ 1,50), `seams=False`.
- Perubahan pipa bersama (`costumes.py` `main`): `C3.mark_scalp` hanya dipanggil bila masih ada kulit kepala (kostum tanpa kulit kepala
  membuat `head_metrics` crash). Regresi Batik/Garuda/Maung m1 12/12 identik byte (HEAD `f8ebc46`).
- Katalog: baris `char_kawah` di `web/game/skins.js` (epik, alam); `set_ijen` sudah terdaftar sebelumnya.

### Angka bangun final (4 varian)
| Baris | Hasil | Vonis |
|---|---|---|
| Regresi pustaka | 12/12 identik | lulus |
| Hijau (izin: tidak ada) | dekat 0 · badan 0, keempat varian | lulus |
| Tembus | lobi 0,52 · maks 0,88 · >1 cm 0 · sel 0 | lulus |
| Bolong | m1 565 · f1 162 | lulus |
| Kapsul | m1 2,51 / 0,14 / 8,67 tanah 0 · f1 0,99 / 0 / 7,72 tanah 0 | lulus |
| Kapsul paha | m1 0,47 / 0 · f1 0 / 0 | lulus |
| Regang | m1 164 & 3,67 % · f1 153 & 3,04 % | lulus |
| Kamera | m1 39 / 1.670 / 2,87 % · f1 37 / 1.544 / 2,86 % | lulus |
| Tempel selang | m1 diam 0,46/1,23, pose min −0,05 p95 1,55 · f1 0,56/1,24, min 0,07 p95 1,44 | lulus |
| Gerak pegas | NaN tidak, ruas 0,1 %, tembus 0 % | lulus |
| Amplop | E2 1,878 · E3 −0,212 · E6 0,189 (batas 0,19) · E10 lulus | lulus |
| Ukuran | 2,83 MB; LOD0 11.473–11.496; `costumes/` 60,32 MB (+27,02 dari jatah tambahan 55) | lulus |
| Fungsi `set_ijen` | terbeli, terpasang, blokir ok, konsol kosong, asap laga ok | lulus |
| Uji beda kumulatif (18 kostum) | aturan (d) tanpa gagal; tertipis Gebyok laga 0,052/18,4/1,12 (D min 1,02) | lulus |

Catatan alat: label mentah `padGap GAGAL` (m1/m2 dmr) dan `kotak gelap minor` (tirai 12 %, tudung 11 %, selang ΔL 9) di luar tabel §4.
E4 (tudung 8 verteks ≤ 6 cm dari lekuk popor) dan E5 (tepi helm/visor di kotak pipi kanan, 6,7 cm) tidak nol karena kepala memang
tertutup tudung dan pelindung muka; uji tembus senjata dan kamera lulus.

### Baca buta
- a3: kesan "pemadam kebakaran berhelm kuning dengan selang dan tabung". Gagal: tirai tengkuk krem polos = "kepala manekin/bohlam tanpa
  wajah", visor = "ember, tidak ada wajah" → a4: tirai nila berkuilt berkelim kuning, bayangan kepala di balik kaca.
- final: "pemadam kebakaran atau petugas penyelamat", selang "jelas selang pemadam", tabung "tabung oksigen atau alat pemadam", tirai
  "kerudung penahan panas di tengkuk, atau jaring ikan". **Gagal: "tanpa wajah"** (potongan belakang kepala + ringkasan). Kantong
  belerang terbaca "medali bundar kuning", manset kuning "gumpalan plastisin". Tidak muncul: astronot, penyelam, robot, alien, ular, ban.

### Menyimpang dari lembar §5.8 / arahan §3.2
- **Baju biru keperakan `#6f93d4`, bukan perak.** Tangga gerbang dini (foil hangat + noda, kobalt terang, helm kuning) dipasang sejak a1
  dan tetap gagal terhadap Kabut (ΔE 8,5–10,4) dan Debu Merapi; perak kebiruan pucat (a2) masih gagal terhadap Kabut. Biru pekat lulus.
- Logam foil 0,3 (arahan 0,85): logam tinggi menggelap di laga.
- Tudung menutup seluruh kepala (tidak ada di lembar) supaya hijau 0 tanpa izin.
- Tanpa `dudukan_punggung`: di atas pelat datar gulungan melayang 3–6 cm. Selang jingga polos beralur (bukan jingga-hitam) dengan dua
  tali pengikat.
- Tepi helm 0,046/0,040/0,054 m (E6 0,189).

### Cacat yang diketahui
- Tali pengikat selang sebagian terbenam di lilitan; lilitan bawah-kanan sedikit tertekuk ("bercak hitam dan sobekan" di baca buta).
- Kantong belerang kecil, tidak terbaca kantong jaring.
- Noda lutut membentuk pita melingkar.

### Tidak diuji
Simpan/pulih profil di uji blokir (`profil.js` tidak ada di repo), `anggaran.py` dan `nilai-beda.py` (tidak ada; aturan (d) dihitung dari
tabel), HP, GPU lemah, laga dengan manusia.

### Paragraf HANDOFF siap tempel
`char_kawah` (Penjaga Kawah, epik, alam, `set_ijen` 3.600): baju tahan panas biru keperakan berkuilt bernoda belerang, helm kuning
bertepi + lampu + pelindung muka kaca ambar, tirai tengkuk nila, tabung kobalt mendatar, gulungan selang jingga + nozel berayun, kantong
belerang. 4 varian 2,83 MB, LOD0 ±11,5 rb. Semua baris §4 dan uji beda lulus; baca buta final gagal "tanpa wajah"; menyimpang: warna
baju biru (bukan perak), logam 0,3. Laporan: `docs/rancangan/2026-12-11/laporan-kostum-bundel-g3.md` §2.

## 3. `char_saudagar` — Saudagar Rempah (16 Des 2026)

**Vonis sesudah putaran revisi (lihat "Putaran revisi" di akhir bagian ini): LULUS, jatah bangun terlampaui.** Teks dan angka di bawah ini
sampai "Tidak diuji" adalah keadaan SEBELUM revisi (`5f7c369`).

**Vonis sebelum revisi: BELUM LULUS PENUH. Semua baris uji teknis dan uji beda lulus; baca buta final gagal di satu kata (tanjak dari belakang "topi
bajak laut"). Jatah awal habis (m1 3 · varian 1 · final 1 · baca buta 2), putaran revisi belum dipakai. Menurut §4 arahan: integrator
memutuskan (satu putaran revisi atau diterima dengan penyimpangan).**

### Yang dibangun
- Tekstur baru: `goni_karung` (goni + pita stensil garis tanpa huruf), `pala` (biji cokelat berjaring fuli merah).
- Bagian baru: `tanjak`, `ekor_rompi` (6 rantai pegas × 1 ruas mengikuti paha), `ujung_sabuk` (memakai pegas ekor rompi), `karung`
  (+ telinga simpul, tali silang, enam batang kayu manis), `ikat_pala` (sembilan butir dalam satu ikat di tali dada kiri).
- `rompi_hull(bahu_rapat=)` baru (bawaan False): tali bahu menempel per titik ke kemeja, lis menerus dari panel ke bahu.
- Pakai ulang: `rambut`, `stagen_lilit`, `dudukan_punggung`, `manset_tangan`. Lapisan: `viking_pants` utuh, `casualsuit02` atas,
  `toigo_mj_cloth_shoes` (baru, CC0, tercatat di CREDITS).
- Katalog: baris `char_saudagar` di `web/game/skins.js` (langka, bahari, tanpa bundel).

### Angka bangun final (4 varian)
| Baris | Hasil | Vonis |
|---|---|---|
| Regresi pustaka | 12/12 identik (HEAD `2f5fdf5`) | lulus |
| Hijau (izin kepala, leher, pergelangan, kaki) | dekat 0 · badan maks 2 px, gugus 2 | lulus |
| Tembus | lobi 0,53 · maks 1,32 · >1 cm 5 | lulus |
| Bolong | m1 519 · f1 288 | lulus |
| Kapsul | m1 4,88 / 2,96 / 10,70 tanah 0,67 · f1 2,86 / 0 / 9,61 tanah 1,91 | lulus (m1 udara tipis, batas 3,0) |
| Kapsul paha | m1 3,81 / 2,16 · f1 2,86 / 1,08 | lulus |
| Regang | m1 189 & 3,47 % · f1 140 & 2,73 % | lulus |
| Kamera | m1 41 / 1.815 / 3,00 % · f1 39 / 1.749 / 3,01 % | lulus |
| Tempel pelat punggung | m1 0,69/0,90, pose min 0,37 p95 0,91 · f1 0,73/0,90, min 0,12 p95 0,98 | lulus |
| Amplop | E2 1,924 · E3 −0,262 · E5 1,0 cm (batas 1) · E6 0,160 · E10 lulus | lulus |
| Ukuran | 3,29 MB; LOD0 15.221–15.773; `costumes/` 63,61 MB (+30,31 dari jatah tambahan 55) | lulus |
| Fungsi | beli, pakai, ganti cepat, laga penuh, rekan 4 varian, blokir (satu peringatan), konsol kosong | lulus |
| Uji beda kumulatif (19 kostum) | aturan (d) 18 pasangan tanpa gagal; tertipis Ondel laga 0,127/7,1/1,02 (tepat di D min), Maung laga 0,092/13,2/1,11 | lulus |

Catatan alat: `kotak gelap minor` (rompi dari belakang 12,7–13,8 %, tanjak ΔL 2,5–11) di luar tabel §4. E4: rompi dan lisnya ≤ 6 cm
dari lekuk popor (47–50 verteks); di lembar popor senjata tidak menembus rompi secara kasatmata.

### Baca buta
- a3 (m1): "kurir atau pedagang kartun". Mengganggu: rompi "celemek/overall", kayu manis "dinamit", palet "terlalu mencolok", tali X →
  lis rompi diteruskan ke bahu, kayu manis lebih cokelat dan tak seragam, palet diredam sedikit, tali digelapkan.
- final: "pedagang atau kuli tradisional, mungkin saudagar keliling"; karung "pedagang yang memanggul karung". **Gagal: tanjak dari
  belakang "seperti topi bajak laut atau topi badut", tepinya "telinga kucing"** (dua sudut dinding terlihat dari belakang-atas). Celah
  hitam di pergelangan f1. Tidak muncul: tasbih, rosario, sinterklas, pemulung, Aladdin, jin.

### Menyimpang dari lembar §5.9 / arahan §3.3
- Izin hijau ditambah `kaki`: pergelangan dan punggung kaki terbuka di atas sepatu kain (preseden Piring, Ranger).
- `viking_tunic` tidak dicoba (aturan 1.10 membolehkan langsung `casualsuit02`); kemeja lengan pas, bukan lengan lebar.
- Palet lebih cerah dari niat sesudah baca buta: versi lebih redam (b1) gagal terhadap Maung di laga (0,093/11,0/1,02).

### Cacat yang diketahui
- Takik kecil di lis rompi bahu kanan; tali kulit kiri sebagian terbenam di tali bahu rompi (varian f, tepi bergerigi).
- Mulut manset menyisakan celah gelap tipis saat tangan menekuk (terlihat di f1).
- Karung masuk sampai 1,6 cm ke pelat/rompi di sebagian pose (tertutup karung sendiri).

### Tidak diuji
Simpan/pulih profil di uji blokir, `anggaran.py`, HP, GPU lemah, laga dengan manusia. Uji bundel memakai `set_komodo` (Saudagar tanpa
bundel).

### Putaran revisi (16 Des 2026)
**Yang diubah**
- `tanjak`: tepi atas tidak lagi mengikuti garis tepi bawah (dua sudut sisi = "telinga kucing/bajak laut"); hampir rata dengan satu pucuk,
  dan mangkuk terbuka ditutup kain berlipit dari tepi ke ubun-ubun.
- `rompi_hull(halus=)` baru (bawaan 0): bobot rompi dirata-rata Gauss 2 cm. Memperbaiki dua celah gelap di sisi kanan rompi varian f, cacat
  yang TIDAK tercatat di laporan pertama: bobot bertetangga melompat 0,3 dalam 3 cm sehingga segitiga rompi terlipat saat badan memuntir.
- Takik lis di bahu kanan dihapus; tali kulit `dudukan_punggung(ruas=36)` mengikuti lengkung bahu (bawaan 16), angkat f 3,2 cm.
- Manset pria: permukaan menghadap keluar (`manset_tangan(keluar=True)`), lapis dalam lengan baju. Manset lama = duri gelap di pergelangan m1.

**Angka akhir (4 varian)**
| Baris | Hasil | Vonis |
|---|---|---|
| Regresi pustaka | 12/12 identik (pustaka sama dengan yang dikirim) | lulus |
| Hijau | dekat 0 · badan maks 3 px, gugus 3 (m1) | lulus |
| Tembus | lobi 0,53 · maks nyata 1,27 · >1 cm 8 (termasuk 3 sel artefak) | lulus, lihat catatan |
| Bolong | m1 522 · f1 286 | lulus |
| Kapsul | m1 4,88 / 2,96 / 10,70 tanah 0,67 · f1 2,86 / 0 / 9,61 tanah 1,91 | lulus |
| Regang | m1 169 & 3,02 % · f1 140 & 2,58 % | lulus |
| Kamera | m1 41 / 1.816 / 3,00 % · f1 39 / 1.750 / 3,00 % | lulus |
| Tempel pelat | m1 0,69/0,90 · f1 0,73/0,90 | lulus |
| Amplop | E2 1,926 · E5 1,0 cm (batas 1) · E6 0,160 · E10 lulus | lulus |
| Ukuran | 3,35 MB; LOD0 15.661–16.213; `costumes/` 63,67 MB (+30,37 dari 55) | lulus |
| Fungsi | beli, pakai, ganti cepat, laga, rekan 4 varian, blokir, konsol kosong | lulus |
| Uji beda | 18 pasangan tanpa gagal (d); tertipis Ondel laga 0,125/8,2/1,07, Maung laga 0,091/14,0/1,14 | lulus |

**Catatan tembus**: alat melaporkan maks 3,21 cm (f1 pdw/rl30; juga f2 pdw/rl30 dan f2 pdw/rl60). Diagnosa sinar `tembus-bagian.js`:
ketiganya titik senjata yang sama, 2,6–3,1 cm DI DEPAN kemeja, tanpa permukaan badan di depannya (positif palsu paritas, aturan 1.21).

**Baca buta** (satu, atas bangun sebelum manset pria dipanjangkan 1 cm): "pedagang atau pengembara keliling". Tidak ada kata gagal.
Dikeluhkan: warna terlalu jenuh "kostum maskot", sabuk "seperti ban", tanjak "topi pedagang Tiongkok kuno" (bukan terbaca Melayu), lengan
menggembung, celah hitam di bawah lengan (bayangan).

**Jatah**: m1 2 dari 2 · baca buta 1 dari 1 · final **3 dari 1** (dua tambahan hanya m1+m2, untuk hijau m1 14 px yang timbul karena manset
dihapus di tengah revisi).

**Temuan di luar lingkup**: `manset_tangan` bawaan menghasilkan normal menghadap KE DALAM; terukur di Piring dan Perak, dan pemanggilan yang
sama dipakai Layang dan Kawah. Tidak diubah (kostum terkirim); perbaikannya `keluar=True` + bangun ulang.

**Masih ada**: karung masuk sampai 1,6 cm ke pelat/rompi di sebagian pose; lis rompi bertangga kecil di ujung tali bahu.

### Paragraf HANDOFF siap tempel
Dipakai di HANDOFF §87.

## 4. Perbaikan manset `char_perak` (17 Des 2026)

Pemicu: temuan §87 "manset bernormal ke dalam terbaca gelap" di Layang/Piring/Perak/Kawah. **Temuan itu keliru soal dampaknya.** Normalnya
memang ke dalam (diukur di keempatnya), tetapi bahan kostum dirender dua sisi (`side = 2`), jadi pencahayaannya dikoreksi three.js. Keempat
kostum dibangun ulang dengan `keluar=True`: foto dekat nyaris sama. Hasil bangun itu dibuang.

Cacat Perak yang nyata (pewarnaan per bagian): ujung lengan baju bergerigi, manset logam gelap terbenam sebagian di tangan, lubang di lengan
baju f1 (± 4 cm di atas ujung) dan f2 (± 6,5 cm).

Perubahan: `gelang_lengan` baru di pustaka (gelang kaku di luar lengan baju, cincin dihaluskan); bahan manset dalam 'flat' logam 0,45.
Panjang bibir beda: m 0,3 cm (1,4 cm menyentuh lmg, lobi 1,12 cm), f 2,1 cm; atas m 6 cm, f 8,5 cm. Tiga putaran uji.

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| hijau badan maks px m1/f1/m2/f2 | 3 / 24 / 2 / 29 | 3 / 0 / 2 / 0 |
| tembus senjata lobi / maks (cm) | 0,10 / 0,51 | 0,19 / 1,00 |
| sel > v3 + 0,5 (batas 24) | 0 | 1 (m2 lmg bidikA) |
| LOD0 segitiga | 15.761–15.765 | 16.440–16.442 |

Uji beda terhadap Malam di laga tetap di batas (penyimpangan lama): diukur ulang dua kali pada kondisi sama, ΔE baru 12,4/11,1, lama 11,1/11,2.
Beli bundel, laga penuh, blokir, konsol: lulus. Baca buta tidak diulang; thumbnail toko tidak dibangun ulang (gelang di luar bingkai).
Sisa kecil: secuil manset dalam masih terlihat di punggung tangan varian pria.
