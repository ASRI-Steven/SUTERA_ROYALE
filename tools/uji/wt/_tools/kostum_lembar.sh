#!/bin/bash
# kostum_lembar.sh OUT.jpg skin "m1 f1" — lembar gerbang per kostum: per varian 1 baris = depan, ¾ kiri, samping, belakang, ¾ atas
# (badan penuh), dekat kepala, dekat tangan di senjata. Butuh CDP_API; halaman royale.html di menu. Pakai foto2.js (panggung lobi).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; SP=${FOTO2:-$T/foto2.js}; OUT=$1; SK=$2; VARS=$3; D=$(mktemp -d); L=()
$T/cdp size 480 640 >/dev/null
for v in $VARS; do
  for spec in "depan:0:3.7:1.08:0.12:0:0" "34kiri:-40:3.7:1.08:0.12:0:0" "samping:-90:3.7:1.08:0.12:0:0" "belakang:180:3.7:1.08:0.12:0:0" "34atas:-35:3.3:1.08:1.6:0:0" "kepala:-20:1.05:1.62:0.05:0:0" "tangan:-15:0.75:1.3:0.08:hands:0"; do
    IFS=: read nm az d ty cy fw sd <<< "$spec"
    $T/cdp run $SP $SK $v $az $d $ty 0 0 ar siaga $cy ${fw:-0} ${sd:-0} >/dev/null
    f=$D/${v}_$nm.jpg; $T/cdp shot $f >/dev/null
    magick $f -resize 320x427 -gravity South -fill white -undercolor '#0009' -pointsize 14 -annotate +0+4 "${SK#char_} $v $nm" $f; L+=($f)
  done
done
magick montage "${L[@]}" -tile 7x -geometry 320x427+2+2 -background '#111' $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT ${#L[@]}"
