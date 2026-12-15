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
