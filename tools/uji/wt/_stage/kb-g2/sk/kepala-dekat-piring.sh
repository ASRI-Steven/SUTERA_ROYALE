#!/bin/bash
# kepala-dekat-piring.sh <out.jpg> [varian] — Penari Piring revisi tengkuluk: foto dekat kepala (siaga, ar) az 180 / 145 / −145 / 90 / 0
# setinggi kepala + dua sudut atas-belakang (gaya laga), cat-polos bila CAT='<json>'. Pratinjau geometri (bukan angka, bukan baca buta).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375; TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
OUT=$1; V=${2:-f1}; D=$G3/coba/kepala/dekat-$$; mkdir -p $D; L=()
$T/kb-env.sh muat >/dev/null; TO 20 $T/cdp size 1280 720 >/dev/null
for s in "180 1.3 0.05" "145 1.3 0.05" "-145 1.3 0.05" "90 1.3 0.05" "0 1.3 0.05" "180 1.6 0.75" "150 1.6 0.75"; do set -- $s
  TO 60 $T/cdp run $T/kb-pose.js char_piring $V siaga $1 $2 1.62 $3 ar >/dev/null; [ -n "$CAT" ] && TO 60 $T/cdp run $G3/alat/cat-polos.js "$CAT" >/dev/null
  sleep 0.6; TO 20 $T/cdp shot $D/a.png >/dev/null; magick $D/a.png -gravity center -crop 360x360+0+0 +repage $D/k$((${#L[@]})).png; L+=($D/k$((${#L[@]})).png)
done
magick montage "${L[@]}" -tile 4x -geometry 360x360+3+3 -background '#222' -quality 90 $OUT; rm -rf $D; $T/kb-env.sh park >/dev/null; echo $OUT
