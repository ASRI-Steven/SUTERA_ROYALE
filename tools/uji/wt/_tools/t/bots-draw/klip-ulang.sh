#!/bin/zsh
# Ulang klip §4.7 sampai sidik posisi F0 main = cabang (varian lintasan per-muat; lihat laporan). Main pertama sudah ada
# di klip-<hz>-main (sidik $7). Bergantian: cabang, main, cabang, … maks 5 percobaan; pasangan cocok diganti nama jadi
# klip-<hz>-main / klip-<hz>-cabang (yang lama → *-x<k>).   klip-ulang.sh <hz> <F0> <x> <y> <w> <h> <sidikMain1> [sidikCabang1]
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; D=$T/t/bots-draw
S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-07/bots-draw
HZ=$1; F0=$2; X=$3; Y=$4; W=$5; H=$6
typeset -A HM HC
HM[$7]=$S/klip-$HZ-main
[ -d $S/klip-$HZ-cabang ] && mv $S/klip-$HZ-cabang $S/klip-$HZ-cabang-x1
[ -n "$8" ] && HC[$8]=$S/klip-$HZ-cabang-x1
for k in 2 3 4 5 6; do
  if (( k % 2 == 0 )); then B=cabang; P=8876; else B=main; P=8877; fi
  O=$S/klip-$HZ-$B-c$k
  h=$($D/klip.sh $P $HZ 2 $F0 $HZ $X $Y $W $H $O | python3 -c 'import json,sys; print(json.loads(sys.stdin.read())["hpos"])')
  echo "{\"hz\":$HZ,\"k\":$k,\"build\":\"$B\",\"hpos\":$h}"
  if [ $B = cabang ]; then HC[$h]=$O; [ -n "$HM[$h]" ] && { M=$HM[$h]; C=$O; break; }
  else HM[$h]=$O; [ -n "$HC[$h]" ] && { M=$O; C=$HC[$h]; break; }; fi
done
[ -z "$M" ] && { echo "{\"hz\":$HZ,\"cocok\":false}"; exit 1; }
[ "$M" != "$S/klip-$HZ-main" ] && { mv $S/klip-$HZ-main $S/klip-$HZ-main-x1; mv $M $S/klip-$HZ-main; }
mv $C $S/klip-$HZ-cabang
echo "{\"hz\":$HZ,\"cocok\":true,\"main\":\"${M:t}\",\"cabang\":\"${C:t}\"}"
