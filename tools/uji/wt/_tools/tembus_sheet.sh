#!/bin/bash
# tembus_sheet.sh OUT.jpg "skin:varian:jenis[:pose] ..." — lembar kontak pratinjau toko 8 azimut (0…315°, langkah 45°) per baris.
# Butuh CDP_API; halaman royale.html di menu. Ukuran tangkapan 640×800 → sel 320×400.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; shift; D=$(mktemp -d); L=()
$T/cdp size 640 800 >/dev/null
for spec in $@; do
  IFS=: read sk var kind pose <<< "$spec"
  for az in 0 45 90 135 180 225 270 315; do
    r=$($T/cdp run $T/tembus_foto.js $sk $var $kind $az ${pose:-siaga})
    f=$D/$(printf %s_%s_%s_%s_%03d $sk $var $kind ${pose:-siaga} $az).jpg
    $T/cdp shot $f >/dev/null
    magick $f -resize 320x400 -gravity South -fill white -undercolor '#0009' -pointsize 15 -annotate +0+6 "${sk#char_} $var $kind ${pose:-siaga} ${az}°" $f
    L+=($f)
  done
done
magick montage "${L[@]}" -tile 8x -geometry 320x400+2+2 -background '#111' $OUT
$T/cdp size 1280 720 >/dev/null
rm -rf $D
echo "$OUT ${#L[@]}"
