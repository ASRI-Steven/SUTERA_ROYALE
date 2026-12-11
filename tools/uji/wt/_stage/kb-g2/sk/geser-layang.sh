#!/bin/bash
# geser-layang.sh <nama> '<json layang-geser>' — pratinjau ukuran/tinggi layangan tanpa bangun: muat halaman, ubah geometri aset termuat
# (alat/layang-geser.js), lalu lembar potongan buta m1 (kb-buta-m1.sh) → $G3/lihat/geser-layang-<nama>.jpg. Bukan baca buta.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
$T/kb-env.sh muat >/dev/null
echo "geser: $(TO 60 $T/cdp run $G3/alat/layang-geser.js "$2" | tr -d '\n ')"
TO 600 $G3/sk/kb-buta-m1.sh $G3/lihat/geser-layang-$1.jpg char_layang
ls -la $G3/lihat/geser-layang-$1.jpg | cut -c30-
