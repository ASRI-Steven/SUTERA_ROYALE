#!/bin/bash
# revisi: suffix rev-akhir, log $SUF.log & gerbang-$SUF.log, fungsi set_layang. uji akhir Pelayang (4 varian, bangun final), berurutan satu Chrome: uji §4 (uji-layang.sh: hijau 4 varian, kb-uji, tempel, kapsul paha,
# bagian/kotak gelap) → gerbang2 → blokir ulang profil tanpa kostum. Log di $G3/layang/, keluaran di gerbang2/ dan uji/.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G2=$R/.wt/_stage/kb-revisi; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel
export CDP_API=9375 TMPDIR=$R/.wt/_stage/kb/tmp; mkdir -p $TMPDIR
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
SUF=${1:-rev-akhir}
$G3/sk/uji-layang.sh "m1 f1 m2 f2" $SUF bolong lekuk tembus kapsul tempel kamera polos regang gerak logs > $G3/layang/$SUF.log 2>&1; echo "[uji $(date +%H:%M)]"
SET=set_layang $G3/sk/gerbang-g2.sh char_layang > $G3/layang/gerbang-$SUF.log 2>&1; echo "[gerbang $(date +%H:%M)]"
$T/kb-env.sh muat >/dev/null
{ echo "simpan: $(TO 30 $T/cdp run $G2/g1c/profil.js simpan layang | tr -d '\n' | cut -c1-300)"
  $T/kb-env.sh muat >/dev/null
  echo "blokir ulang G2 (profil tanpa kostum, halaman segar, f2): $(TO 60 $T/cdp run $T/blokir_kostum.js char_layang f2 | tr -d '\n ')"
  echo "log: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-400)"
  echo "pulih: $(TO 30 $T/cdp run $G2/g1c/profil.js pulih | tr -d '\n' | cut -c1-300)"
  echo "profil sesudah: $(TO 30 $T/cdp run $G2/g1c/profil.js lihat layang | tr -d '\n' | cut -c1-300)"; } > $S/uji/blokir-layang-g2.txt 2>&1; echo "[blokir $(date +%H:%M)]"
$T/kb-env.sh park >/dev/null
echo SELESAI
