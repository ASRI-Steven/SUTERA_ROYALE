#!/bin/bash
# G2c ulang (10 Des, sesudah reboot): langkah final yang gagal JALAN 9 Des ±17.49 karena Chrome 9375 mati (ECONNREFUSED), bukan aset.
# Aset final tidak dibangun ulang. Pakai: [BAGIAN="gerbang blokir beda kapsul"] [LANGKAH="gerak buta muat toko fungsi"] ulang-g2c.sh
#   gerbang : sk/gerbang-g2.sh char_ranger hanya langkah sesudah popor → gerbang-ranger-ulang.log
#   blokir  : blokir ulang profil tanpa kostum (f2, halaman segar), seperti akhir-ranger.sh → $S/uji/blokir-ranger-g2.txt
#   beda    : uji beda 13 kostum (sk/beda-akhir.sh) → gerbang2/beda-*
#   kapsul  : kapsul rig baru final m1 & f1 (jongkok, mendarat) → kapsul-m/akhir-*.json
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G2=$R/.wt/_stage/kb-revisi; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel
export CDP_API=9375 TMPDIR=$R/.wt/_stage/kb/tmp; mkdir -p $TMPDIR
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
hidup() { TO 10 $T/cdp eval 1 >/dev/null 2>&1 || { echo "  cdpd 9375 mati → kb-env.sh nyala"; $T/kb-env.sh nyala; }; }
cd $G3
for b in ${BAGIAN:-gerbang blokir beda kapsul}; do hidup; case $b in
  gerbang)
    echo "[gerbang $(date +%T)]"; LANGKAH="${LANGKAH:-gerak buta muat toko fungsi}" sk/gerbang-g2.sh char_ranger > gerbang-ranger-ulang.log 2>&1
    grep -vE "^ |^node:|^\[TypeError|^Node.js|^\}|^$" gerbang-ranger-ulang.log | cut -c1-600
    grep -c ECONNREFUSED gerbang-ranger-ulang.log | sed 's/^/  ECONNREFUSED: /';;
  blokir)
    echo "[blokir $(date +%T)]"; $T/kb-env.sh muat >/dev/null
    { echo "profil awal: $(TO 30 $T/cdp run $G2/g1c/profil.js lihat ranger | tr -d '\n' | cut -c1-300)"
      echo "simpan: $(TO 30 $T/cdp run $G2/g1c/profil.js simpan ranger | tr -d '\n' | cut -c1-300)"
      $T/kb-env.sh muat >/dev/null
      echo "blokir ulang G2 (profil tanpa kostum, halaman segar, f2): $(TO 60 $T/cdp run $T/blokir_kostum.js char_ranger f2 | tr -d '\n ')"
      echo "log: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-400)"
      echo "pulih: $(TO 30 $T/cdp run $G2/g1c/profil.js pulih | tr -d '\n' | cut -c1-300)"
      echo "profil sesudah: $(TO 30 $T/cdp run $G2/g1c/profil.js lihat ranger | tr -d '\n' | cut -c1-300)"; } > $S/uji/blokir-ranger-g2.txt 2>&1
    cut -c1-400 $S/uji/blokir-ranger-g2.txt;;
  beda)
    echo "[beda $(date +%T)]"; sk/beda-akhir.sh "char_ranger" 2>&1 | tail -14;;
  kapsul)
    echo "[kapsul rig baru $(date +%T)]"; $T/kb-env.sh muat >/dev/null
    for v in m1 f1; do TO 300 $T/cdp run $G3/sk/kb-kapsul-m.js char_ranger $v '' 'jongkok,mendarat' > $G3/kapsul-m/akhir-$v.json; python3 sk/kapsul-m.py $G3/kapsul-m/akhir-$v.json $v; done;;
esac; done
$T/kb-env.sh park >/dev/null 2>&1
echo "[selesai $(date +%T)]"
