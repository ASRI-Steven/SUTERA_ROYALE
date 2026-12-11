#!/bin/bash
# lembar diagnosa Ranger G2 (iterasi m1): 12 sudut dekat (kepala, punggung, tongkat, botol, kaki, lengan) di peramban → $G3/lihat/r-<suf>.jpg
# Pakai: lembar-r.sh <suf> [varian]
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2
export CDP_API=9375; SUF=$1; V=${2:-m1}; D=$G3/tmp/r-$SUF; mkdir -p $D $G3/lihat; L=()
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
$T/kb-env.sh muat >/dev/null; TO 20 $T/cdp size 480 640 >/dev/null
for spec in "kpDepan:-20:0.95:1.66:0.02" "kpKanan:90:0.95:1.66:0.02" "kpBel:180:0.95:1.64:0.04" "kpBel34:145:0.95:1.66:0.08" \
            "punggung:180:1.6:1.25:0.12" "punggung34:150:1.7:1.3:0.15" "depan:-15:3.4:1.0:0.12" "bel34:150:3.4:1.05:0.12" \
            "botol:125:1.1:0.95:0.04" "kaki:-25:1.3:0.45:0.03" "lengan:-60:1.0:1.08:0.04" "dada:-10:1.1:1.38:0.04" \
            "kpBawah:170:0.75:1.70:-0.22" "kpBawah34:215:0.8:1.70:-0.18"; do
  IFS=: read nm az d ty cy <<< "$spec"; f=$D/$nm.jpg
  TO 60 $T/cdp run $T/kb-pose.js char_ranger $V siaga $az $d $ty $cy ar >/dev/null; TO 20 $T/cdp shot $f >/dev/null
  magick $f -resize 360x480 -gravity South -fill white -undercolor '#0009' -pointsize 14 -annotate +0+4 "$V $nm $SUF" $f; L+=($f)
done
magick montage "${L[@]}" -tile 6x -geometry 360x480+2+2 -background '#111' -quality 86 $G3/lihat/r-$SUF.jpg
TO 20 $T/cdp size 1280 720 >/dev/null; $T/kb-env.sh park >/dev/null; rm -rf "${D:?}"; echo "$G3/lihat/r-$SUF.jpg ${#L[@]}"
