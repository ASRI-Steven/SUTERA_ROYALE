#!/bin/bash
# popor_dekat.sh OUT.jpg skin "m1 f1" "ar dmr dbs" — close-up popor di lekuk bahu kanan pada pratinjau toko (tembus_foto.js, pose lobi siaga):
# per varian × jenis: azimut 300°, 330°, 30°, 60° dari jarak 1,1 m setinggi bahu. Butuh CDP_API; halaman di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; SK=$2; VARS=${3:-"m1 f1"}; KINDS=${4:-"ar dmr dbs"}; D=$(mktemp -d); L=()
$T/cdp size 560 640 >/dev/null
for v in $VARS; do for k in $KINDS; do for az in 300 330 30 60; do
  $T/cdp run $T/tembus_foto.js $SK $v $k $az siaga 1.1 1.42 >/dev/null
  f=$D/${v}_${k}_$az.jpg; $T/cdp shot $f >/dev/null
  magick $f -resize 280x320 -gravity South -fill white -undercolor '#000a' -pointsize 13 -annotate +0+4 "${SK#char_} $v $k ${az}°" $f; L+=($f)
done; done; done
magick montage "${L[@]}" -tile 8x -geometry 280x320+2+2 -background '#111' $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT ${#L[@]}"
