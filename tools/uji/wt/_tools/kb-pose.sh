#!/bin/bash
# kb-pose.sh OUT.jpg skin "m1 f1" [pose…] — Kostum bundel §10 pose-<id>.jpg: per varian satu baris pose bernama kb-pose.js
# (bawaan 14: diam siaga bidikA bidikB lari2 lari6 jongkok tiarap terjun payung mobil motor tumbang renang). Kamera ¾ depan dari pinggul;
# rebah = dari atas-samping; udara = ¾ belakang. Butuh CDP_API; halaman di menu. Berkas antara di $G/tmp (bukan /tmp).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
OUT=$1; SK=$2; VARS=${3:-"m1 f1"}; shift 3; POSES=${@:-diam siaga bidikA bidikB lari2 lari6 jongkok tiarap terjun payung mobil motor tumbang renang}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
D=$G/tmp/pose-$$; mkdir -p $D; L=()
TO 20 $T/cdp size 480 600 >/dev/null
for v in $VARS; do for p in $POSES; do
  az=-35; d=3.2; cy=0.25
  case $p in tiarap|tumbang|renang) az=-70; d=2.9; cy=1.2;; terjun|payung) az=150; d=3.3; cy=0.6;; mobil|motor) az=-40; d=3.3; cy=0.2;; esac
  r=$(TO 60 $T/cdp run $T/kb-pose.js $SK $v $p $az $d pinggul $cy ar | tr -d '\n ')
  echo "$r" | grep -q '"err"' && { echo "$v $p: $r"; continue; }
  f=$D/${v}_$p.jpg; TO 20 $T/cdp shot $f >/dev/null
  magick $f -resize 240x300 -gravity South -fill white -undercolor '#0009' -pointsize 12 -annotate +0+4 "${SK#char_} $v $p" $f; L+=($f)
done; done
n=$(echo $POSES | wc -w | tr -d ' ')
magick montage "${L[@]}" -tile ${n}x -geometry 240x300+2+2 -background '#111' -quality 85 $OUT
TO 20 $T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT ${#L[@]}"
