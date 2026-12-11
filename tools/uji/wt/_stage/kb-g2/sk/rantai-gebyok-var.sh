#!/bin/bash
# rantai-gebyok-var.sh — sesudah bangun varian Zirah Gebyok (m1,f1,m2,f2 + lembar; jalankan SESUDAH notifikasi bangun, tanpa menunggu di sini):
# amplop 4 varian → uji m1+f1 (uji-gebyok.sh semua langkah + bagian/kotak gelap) → nilai §4 → uji beda dini → lembar potongan buta (dilihat SENDIRI).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2; SUF=${1:-var}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
grep -q "rc=0" $G3/gebyok/bangun-$SUF.out || { echo "BANGUN $SUF GAGAL"; exit 1; }
node $G3/sk/ukur-gebyok.mjs $W/web/game/assets/costumes/char_gebyok m1,f1,m2,f2 > $G3/gebyok/ukur-$SUF.txt 2>&1
TO 3400 $G3/sk/uji-gebyok.sh "m1 f1" $SUF > $G3/gebyok/uji-$SUF.log 2>&1
python3 $G3/sk/nilai-gebyok.py $SUF "m1 f1" > $G3/gebyok/nilai-$SUF.txt 2>&1
TO 1800 $G3/sk/dini-gebyok.sh $SUF > $G3/gebyok/beda-$SUF.log 2>&1
$G3/sk/buta-gebyok.sh $SUF > $G3/gebyok/buta-$SUF.log 2>&1
echo "SELESAI $SUF"
