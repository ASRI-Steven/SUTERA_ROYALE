#!/bin/bash
# gerak_sheet.sh <outdir> <skin> <varian> <skenario> <kamera> [maxframe] — filmstrip 15 fps (gerak.js film) → <outdir>/gerak-<kostum>-<skenario>-<kamera>.jpg
# (montage 10 kolom) + .webp beranimasi (magick -delay 7 -loop 0). Butuh CDP_API; halaman royale.html di menu (lobi).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; SK=$2; V=$3; SC=$4; CAM=$5; MAX=${6:-60}
mkdir -p "$OUT"; D=$(mktemp -d); L=(); i=0
$T/cdp size 480 600 >/dev/null
while [ $i -lt $MAX ]; do
  r=$($T/cdp run $T/gerak.js film $SK $V $SC $CAM $i)
  f=$D/$(printf %03d $i).jpg; $T/cdp shot $f >/dev/null
  t=$(echo "$r" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('t','?'))" 2>/dev/null)
  magick $f -resize 240x300 -gravity South -fill white -undercolor '#0009' -pointsize 12 -annotate +0+4 "${SK#char_} $V $SC $CAM t=$t" $f
  L+=($f); i=$((i+1))
  echo "$r" | grep -Eq '"done": ?true' && break
done
N=${SK#char_}
magick montage "${L[@]}" -tile 10x -geometry 240x300+1+1 -background '#111' "$OUT/gerak-$N-$SC-$CAM.jpg"
magick -delay 7 -loop 0 "${L[@]}" -quality 70 "$OUT/gerak-$N-$SC-$CAM.webp"
$T/cdp size 1280 720 >/dev/null
rm -rf $D; echo "$OUT/gerak-$N-$SC-$CAM ($i frame)"
