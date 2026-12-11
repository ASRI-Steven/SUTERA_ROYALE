#!/bin/bash
# G2 uji akhir Ranger (4 varian, bangun final), berurutan satu Chrome: uji §4 (kamera sebelum gerak, gerak terakhir) → gerbang2 →
# blokir ulang profil tanpa kostum → uji beda 13 kostum. Log di $G3/, keluaran di gerbang2/ dan uji/.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G2=$R/.wt/_stage/kb-revisi; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; S2=$S/gerbang2
export CDP_API=9375 TMPDIR=$R/.wt/_stage/kb/tmp; mkdir -p $S2 $TMPDIR
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
SUF=${1:-akhir2}
$G3/sk/uji-ranger.sh "m1 f1 m2 f2" $SUF bolong lekuk tembus kapsul tempel kamera polos regang gerak logs > $G3/akhir-ranger.log 2>&1; echo "[uji $(date +%H:%M)]"
$G3/sk/gerbang-g2.sh char_ranger > $G3/gerbang-ranger.log 2>&1; echo "[gerbang $(date +%H:%M)]"
$T/kb-env.sh muat >/dev/null
{ echo "simpan: $(TO 30 $T/cdp run $G2/g1c/profil.js simpan ranger | tr -d '\n' | cut -c1-300)"
  $T/kb-env.sh muat >/dev/null
  echo "blokir ulang G2 (profil tanpa kostum, halaman segar, f2): $(TO 60 $T/cdp run $T/blokir_kostum.js char_ranger f2 | tr -d '\n ')"
  echo "log: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-400)"
  echo "pulih: $(TO 30 $T/cdp run $G2/g1c/profil.js pulih | tr -d '\n' | cut -c1-300)"
  echo "profil sesudah: $(TO 30 $T/cdp run $G2/g1c/profil.js lihat ranger | tr -d '\n' | cut -c1-300)"; } > $S/uji/blokir-ranger-g2.txt 2>&1; echo "[blokir $(date +%H:%M)]"
$T/kb-env.sh park >/dev/null
echo SELESAI
