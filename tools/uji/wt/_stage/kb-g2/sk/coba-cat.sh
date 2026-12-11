#!/bin/bash
# coba-cat.sh <label> '<json layang-cat>' — cat ulang layangan di atlas termuat (tanpa build) → kb-pose siaga → bagian-px (layangan) → rob.py
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }; BP=~/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13
LY="layangan+layangan_dalam+layangan_rangka+layangan_busur+layangan_tali_busur"; mkdir -p $G3/layang/cat
TO 60 $T/cdp run $G3/alat/layang-cat.js "$2" >/dev/null; TO 20 $T/cdp size 1280 720 >/dev/null; TO 60 $T/cdp run $T/kb-pose.js char_layang m1 siaga >/dev/null
TO 300 $T/cdp run $G3/alat/bagian-px.js "$LY" > $G3/layang/cat/$1.json; $BP $G3/alat/rob.py $G3/layang/cat/$1.json "$1"
