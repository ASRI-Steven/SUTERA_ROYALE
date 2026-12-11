#!/bin/bash
# rantai-piring-var.sh — sesudah bangun varian Penari Piring (m1,f1,m2,f2 + lembar; jalankan SESUDAH notifikasi bangun, tanpa menunggu di sini):
# amplop 4 varian → uji m1+f1 (uji-piring.sh semua langkah + bagian/kotak gelap) → nilai §4 → uji beda dini → lembar potongan buta (dilihat SENDIRI).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=${1:-var}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
grep -q "rc=0" $G3/piring/bangun-$SUF.out || { echo "BANGUN $SUF GAGAL"; exit 1; }
node $G3/sk/ukur-piring.mjs $W/web/game/assets/costumes/char_piring m1,f1,m2,f2 > $G3/piring/ukur-$SUF.txt 2>&1
TO 3400 $G3/sk/uji-piring.sh "m1 f1" $SUF > $G3/piring/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-piring.py $SUF "m1 f1" > $G3/piring/nilai-$SUF.txt 2>&1
TO 1800 $G3/sk/dini-piring.sh $SUF > $G3/piring/beda-$SUF.log 2>&1
$G3/sk/buta-piring.sh $SUF > $G3/piring/buta-$SUF.log 2>&1
echo "SELESAI $SUF"
