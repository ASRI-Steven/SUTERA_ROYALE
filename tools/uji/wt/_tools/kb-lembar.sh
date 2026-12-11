#!/bin/bash
# kb-lembar.sh OUTDIR skin "m1 f1 m2 f2" — Kostum bundel §10: lembar gerbang <nama>.jpg = per varian satu baris {depan, ¾ kiri, samping
# kanan (sisi popor), belakang, ¾ belakang, ¾ atas, kamera laga, dekat kepala, dekat punggung} (pose siaga, senapan ar, panggung
# kb-pose.js; kamera laga = kb-laga-foto.js) + jahit-<nama>.jpg (m1 & f1 dari 1,0 m: punggung tengah, bahu kiri/kanan, sisi kiri/kanan).
# Butuh CDP_API; halaman di menu, Ultra (kb-env.sh muat). Berkas antara di $G/tmp.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
OUT=$1; SK=$2; VARS=${3:-"m1 f1 m2 f2"}; N=${SK#char_}; D=$G/tmp/lembar-$$; mkdir -p $D $OUT; L=(); J=()
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
shot() { TO 20 $T/cdp shot $1 >/dev/null; }
for v in $VARS; do
  TO 20 $T/cdp size 480 640 >/dev/null
  for spec in "depan:0:3.7:1.0:0.12" "34kiri:-40:3.7:1.0:0.12" "kanan:90:3.7:1.0:0.12" "belakang:180:3.7:1.0:0.12" "34bel:145:3.7:1.0:0.12" "34atas:-35:3.3:1.0:1.6" "laga" "kepala:-20:1.05:1.64:0.05" "punggung:165:1.4:1.3:0.12"; do
    IFS=: read nm az d ty cy <<< "$spec"; f=$D/${v}_$nm.jpg
    if [ $nm = laga ]; then
      TO 20 $T/cdp size 1280 720 >/dev/null; TO 60 $T/cdp run $T/kb-pose.js $SK $v siaga 0 3.2 pinggul 0.25 ar >/dev/null
      TO 60 $T/cdp run $T/kb-laga-foto.js 0 1 >/dev/null; TO 30 $T/cdp eval 'window.__KBL' | sed 's/^data:image\/jpeg;base64,//' | base64 -d > $D/laga_full.jpg
      magick $D/laga_full.jpg -gravity center -crop 720x960+0+0 +repage -resize 480x640 $f; TO 20 $T/cdp size 480 640 >/dev/null
    else TO 60 $T/cdp run $T/kb-pose.js $SK $v siaga $az $d $ty $cy ar >/dev/null; shot $f; fi
    magick $f -resize 320x427 -gravity South -fill white -undercolor '#0009' -pointsize 14 -annotate +0+4 "$N $v $nm" $f; L+=($f)
  done
done
magick montage "${L[@]}" -tile 9x -geometry 320x427+2+2 -background '#111' -quality 85 $OUT/$N.jpg
for v in m1 f1; do case " $VARS " in *" $v "*) ;; *) continue;; esac
  for spec in "punggung:180:1.0:1.25:0.05" "bahuKiri:-55:1.0:1.42:0.08" "bahuKanan:55:1.0:1.42:0.08" "sisiKiri:-90:1.0:1.1:0.05" "sisiKanan:90:1.0:1.1:0.05"; do
    IFS=: read nm az d ty cy <<< "$spec"; f=$D/j_${v}_$nm.jpg
    TO 60 $T/cdp run $T/kb-pose.js $SK $v siaga $az $d $ty $cy ar >/dev/null; shot $f
    magick $f -resize 360x480 -gravity South -fill white -undercolor '#0009' -pointsize 14 -annotate +0+4 "$N $v $nm 1,0 m" $f; J+=($f)
  done
done
[ ${#J[@]} -gt 0 ] && magick montage "${J[@]}" -tile 5x -geometry 360x480+2+2 -background '#111' -quality 85 $OUT/jahit-$N.jpg
TO 20 $T/cdp size 1280 720 >/dev/null; rm -rf $D; echo "$OUT/$N.jpg ${#L[@]} · jahit ${#J[@]}"
