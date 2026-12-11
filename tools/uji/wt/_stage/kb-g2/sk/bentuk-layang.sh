#!/bin/bash
# bentuk-layang.sh <nama> '<json layang-bentuk>' — pratinjau bentuk layangan tanpa bangun (alat/layang-bentuk.js pada aset termuat):
# lembar potongan buta m1 (kb-buta-m1.sh) → $G3/lihat/bentuk-layang-<nama>.jpg + tampak utuh siaga belakang/¾/depan & diam belakang
# → $G3/lihat/bentuk-layang-<nama>-utuh.jpg. Bukan baca buta.
N=$1; R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375; D=$G3/lihat/tmp-bentuk-layang; mkdir -p $D
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
$T/kb-env.sh muat >/dev/null
echo "bentuk: $(TO 60 $T/cdp run $G3/alat/layang-bentuk.js "$2" | tr -d '\n ')"
TO 600 $G3/sk/kb-buta-m1.sh $G3/lihat/bentuk-layang-$1.jpg char_layang
L=()
for a in "siaga 180" "siaga 135" "siaga 0" "diam 180" "lari2 150"; do set -- $a
  TO 60 $T/cdp run $T/kb-pose.js char_layang m1 $1 $2 3.0 1.0 0.3 ar >/dev/null; TO 20 $T/cdp shot $D/$1_$2.png >/dev/null
  magick $D/$1_$2.png -crop 520x720+380+0 +repage -resize 50% $D/$1_$2.png; L+=($D/$1_$2.png); done
magick montage "${L[@]}" -tile 5x -geometry +2+2 -background '#111' $G3/lihat/bentuk-layang-$N-utuh.jpg
echo "$G3/lihat/bentuk-layang-$N.jpg $G3/lihat/bentuk-layang-$N-utuh.jpg"
