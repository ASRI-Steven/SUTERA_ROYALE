#!/bin/bash
# tangan_lembar.sh OUT.jpg skin varian — gerbang §1.8 no. 6: genggam dengan / tanpa tulang gripL/R (foto2.js 'nogrip' = bobot genggam
# dinolkan oleh alat) dari jarak orang ketiga (2,4 m) dan dekat (0,75 m, titik tengah kedua tangan), AR siaga & bidik.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; SK=$2; V=${3:-m1}; D=$(mktemp -d); L=()
$T/cdp size 480 600 >/dev/null
for spec in "jauh:-25:2.4:1.25:0.15:0:siaga" "dekat:-15:0.75:1.3:0.08:hands:siaga" "dekatbidik:-15:0.75:1.3:0.08:hands:bidik" "dekatkiri:30:0.7:1.3:0.06:hands:siaga"; do
  IFS=: read nm az d ty cy fw pose <<< "$spec"
  for g in grip nogrip; do
    $T/cdp run $T/foto2.js $SK $V $az $d $ty 0 0 ar $pose $cy $fw 0 $g >/dev/null
    f=$D/${nm}_$g.jpg; $T/cdp shot $f >/dev/null
    lab="DENGAN gripL/R"; [ $g = nogrip ] && lab="TANPA (jari bawaan)"
    magick $f -resize 360x450 -gravity South -fill white -undercolor '#000a' -pointsize 15 -annotate +0+6 "$nm $pose: $lab" $f; L+=($f)
  done
done
magick montage "${L[@]}" -tile 8x -geometry 360x450+2+2 -background '#111' $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT ${#L[@]}"
