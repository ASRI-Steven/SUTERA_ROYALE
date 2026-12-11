#!/bin/bash
# tunggu bangun varian selesai → ukur amplop GLB → uji f1/m2/f2 (gerbang dini B: hijau + tembus semua varian; bolong/kapsul/tempel/kamera/
# regang/gerak/bagian f1) → lembar diagnosa f1
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2; D=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/assets/costumes/char_ranger
while [ ! -s $G3/bangun-g2b-var.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-g2b-var.out || { echo "BANGUN GAGAL"; exit 1; }
cd $G3
echo "[ukur $(date +%T)]"; node sk/ukur_glb.mjs $D f1,m2,f2
echo "[lembar $(date +%T)]"; sk/lembar-r.sh g2b-var f1 2>&1 | tail -1
echo "[uji $(date +%T)]"; sk/uji-ranger.sh "f1 m2 f2" g2b-var > uji-g2b-var.log 2>&1; python3 sk/nilai-ranger.py g2b-var "f1 m2 f2"; grep -E "^ranger:|kotak gelap|lekuk|tembus serong" uji-g2b-var.log | cut -c1-300
echo "[selesai $(date +%T)]"
