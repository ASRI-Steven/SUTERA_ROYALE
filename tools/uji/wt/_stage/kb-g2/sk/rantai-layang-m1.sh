#!/bin/bash
# rantai-layang-m1.sh <sufiks> — sesudah bangun m1 Pelayang: uji lengkap m1 (uji-layang.sh) + nilai §4 + amplop GLB + uji beda dini sungguhan.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=$1
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
TO 3000 $G3/sk/uji-layang.sh "m1" $SUF > $G3/layang/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-layang.py $SUF "m1" > $G3/layang/nilai-$SUF.txt 2>&1
node $G3/sk/ukur-layang.mjs $W/web/game/assets/costumes/char_layang m1 > $G3/layang/ukur-$SUF.txt 2>&1
TO 1800 $G3/sk/dini-layang.sh $SUF > $G3/layang/beda-$SUF.log 2>&1
echo "SELESAI $SUF"
