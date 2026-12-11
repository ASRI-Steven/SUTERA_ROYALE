#!/bin/bash
# pose_lembar.sh OUT.jpg "skin:varian ..." — gerbang §1.8 pose.jpg: per kostum 1 baris = diam, siaga, bidik, lari, jongkok, tiarap,
# terjun, payung, mobil (frame tunggal gerak.js film; label: polos→diam tanpa senjata, diam→siaga bersenjata). Butuh CDP_API; halaman di menu (lobi).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; shift; D=$(mktemp -d); L=()
$T/cdp size 480 600 >/dev/null
for kv in $@; do
  IFS=: read SK V <<< "$kv"
  for spec in "polos:depan34:20" "diam:depan34:20" "bidik:depan34:20" "lari:samping:22" "jongkok:depan34:18" "tiarap:depan34:28" "terjun:udara:16" "payung:belakang:16" "mobil:depan34:24"; do
    IFS=: read sc cam fr <<< "$spec"
    $T/cdp run $T/gerak.js film $SK $V $sc $cam 0 >/dev/null
    $T/cdp run $T/gerak.js film $SK $V $sc $cam $fr >/dev/null
    f=$D/${SK}_${V}_$sc.jpg; $T/cdp shot $f >/dev/null
    lab=$sc; [ $sc = polos ] && lab=diam; [ $sc = diam ] && lab=siaga
    magick $f -resize 240x300 -gravity South -fill white -undercolor '#0009' -pointsize 12 -annotate +0+4 "${SK#char_} $V $lab" $f; L+=($f)
  done
done
magick montage "${L[@]}" -tile 9x -geometry 240x300+2+2 -background '#111' $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT ${#L[@]}"
