#!/bin/bash
# foto-cat.sh <out.png> [json] — foto lobi depan / ¾ kiri / belakang (siaga, ar) dari atlas termuat (+ cat layang-cat bila json), potong & gabung
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375; TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
D=$(mktemp -d); [ -n "$2" ] && TO 60 $T/cdp run $G3/alat/layang-cat.js "$2" >/dev/null; TO 20 $T/cdp size 1280 720 >/dev/null
for az in 0 -35 180; do TO 60 $T/cdp run $T/kb-pose.js char_layang m1 siaga $az 4.0 1.0 0.34 ar >/dev/null; TO 20 $T/cdp shot $D/$az.png >/dev/null
  magick $D/$az.png -crop 360x560+460+80 +repage $D/c$az.png; done
magick $D/c0.png $D/c-35.png $D/c180.png +append $1; rm -rf $D; echo $1
