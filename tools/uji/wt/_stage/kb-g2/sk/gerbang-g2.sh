#!/bin/bash
# isi gerbang2 (G2) untuk satu kostum (rancangan induk §10). Pakai: [LANGKAH="lembar pose popor gerak buta muat fungsi"] gerbang-g2.sh <id>
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-04/kostum-bundel; S2=$S/gerbang2
export CDP_API=9375 TMPDIR=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb/tmp; mkdir -p $S2/gerak $TMPDIR
ID=$1; N=${ID#char_}; L=${LANGKAH:-lembar pose popor gerak buta muat toko fungsi}
for st in $L; do $T/kb-env.sh muat >/dev/null; case $st in
  lembar) $T/kb-lembar.sh $S2 $ID "m1 f1 m2 f2" | tail -2;;
  pose) $T/kb-pose.sh $S2/pose-$N.jpg $ID "m1 f1" | tail -1;;
  popor) $T/popor_dekat.sh $S2/popor-$N.jpg $ID "m1 f1" "ar dmr dbs" | tail -1;;
  gerak) for sc in "lari samping" "lari belakang" "jongkok depan34" "terjun udara" "payung belakang"; do set -- $sc; $T/kb-env.sh muat >/dev/null; $T/gerak_sheet.sh $S2/gerak $ID m1 $1 $2 | tail -1; done;;
  buta) $T/kb-buta.sh $S2/buta-$N.jpg $ID | tail -1;;
  muat) echo "muat $N: $($T/kb-muat.sh $ID 5 | tail -1)";;
  toko) $T/kb-toko.sh $S2/toko-$N.jpg $ID | tail -1;;
  fungsi) GB=gerbang2 $T/kb-fungsi.sh $ID "char_batik,char_kabut,char_garuda,char_ondel,char_malam,char_kabut,char_batik,char_garuda,char_kabut,$ID" ${SET:-set_komodo} | tail -4;;
esac; echo "[$st selesai $(date +%H:%M)]"; done
$T/kb-env.sh park >/dev/null; echo SELESAI
