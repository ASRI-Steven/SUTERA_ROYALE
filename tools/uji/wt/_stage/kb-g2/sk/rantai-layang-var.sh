#!/bin/bash
# rantai-layang-var.sh — sesudah bangun varian Pelayang (m1,f1,m2,f2 + lembar; jalankan SESUDAH notifikasi bangun, tanpa menunggu di sini):
# amplop 4 varian → uji m1+f1 (uji-layang.sh semua langkah + bagian/kotak gelap) → nilai §4 → lembar potongan buta untuk dilihat SENDIRI.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=${1:-var}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
grep -q "rc=0" $G3/layang/bangun-$SUF.out || { echo "BANGUN $SUF GAGAL"; exit 1; }
node $G3/sk/ukur-layang.mjs $W/web/game/assets/costumes/char_layang m1,f1,m2,f2 > $G3/layang/ukur-$SUF.txt 2>&1
TO 3400 $G3/sk/uji-layang.sh "m1 f1" $SUF > $G3/layang/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-layang.py $SUF "m1 f1" > $G3/layang/nilai-$SUF.txt 2>&1
$G3/sk/buta-layang.sh $SUF
echo "SELESAI $SUF"
