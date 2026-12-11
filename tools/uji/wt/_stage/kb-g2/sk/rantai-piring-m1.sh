#!/bin/bash
# rantai-piring-m1.sh <sufiks> ["<varian…>"] — sesudah bangun m1 Penari Piring (m1,f1): uji (uji-piring.sh) + nilai §4 + amplop GLB + uji beda
# dini sungguhan + lembar potongan buta (dilihat SENDIRI dulu). Varian uji bawaan "m1 f1" (tutup kepala beda per varian).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=$1; VS=${2:-m1 f1}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
grep -q "rc=0" $G3/piring/bangun-$SUF.out || { echo "BANGUN $SUF GAGAL"; exit 1; }
node $G3/sk/ukur-piring.mjs $W/web/game/assets/costumes/char_piring m1,f1 > $G3/piring/ukur-$SUF.txt 2>&1
TO 3000 $G3/sk/uji-piring.sh "$VS" $SUF > $G3/piring/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-piring.py $SUF "$VS" > $G3/piring/nilai-$SUF.txt 2>&1
TO 1800 $G3/sk/dini-piring.sh $SUF > $G3/piring/beda-$SUF.log 2>&1
$G3/sk/buta-piring.sh $SUF > $G3/piring/buta-$SUF.log 2>&1
echo "SELESAI $SUF"
