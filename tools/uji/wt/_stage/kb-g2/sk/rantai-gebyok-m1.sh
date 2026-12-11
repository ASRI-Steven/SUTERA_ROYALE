#!/bin/bash
# rantai-gebyok-m1.sh <sufiks> ["<varian…>"] — sesudah bangun m1 Zirah Gebyok (m1,f1): uji (uji-gebyok.sh) + nilai §4 + amplop GLB + uji beda
# dini sungguhan + lembar potongan buta (dilihat SENDIRI dulu). Varian uji bawaan "m1 f1" (tutup kepala beda per varian).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=$1; VS=${2:-m1 f1}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
grep -q "rc=0" $G3/gebyok/bangun-$SUF.out || { echo "BANGUN $SUF GAGAL"; exit 1; }
node $G3/sk/ukur-gebyok.mjs $W/web/game/assets/costumes/char_gebyok m1,f1 > $G3/gebyok/ukur-$SUF.txt 2>&1
TO 3000 $G3/sk/uji-gebyok.sh "$VS" $SUF > $G3/gebyok/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-gebyok.py $SUF "$VS" > $G3/gebyok/nilai-$SUF.txt 2>&1
TO 1800 $G3/sk/dini-gebyok.sh $SUF > $G3/gebyok/beda-$SUF.log 2>&1
$G3/sk/buta-gebyok.sh $SUF > $G3/gebyok/buta-$SUF.log 2>&1
echo "SELESAI $SUF"
