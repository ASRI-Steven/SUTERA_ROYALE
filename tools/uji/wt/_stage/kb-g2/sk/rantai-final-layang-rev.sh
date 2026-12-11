#!/bin/bash
# rantai-final-layang-rev.sh — revisi Pelayang (suffix rev-akhir), SESUDAH notifikasi bangun final revisi (layang/bangun-final-rev.out):
# regresi pustaka (Blender, latar; regresi/G2-layang) ∥ uji akhir 4 varian + gerbang2 (fungsi set_layang) + blokir (Chrome) → uji beda
# kumulatif (beda-akhir-rev-layang) → kamera-layang.txt → ukuran → amplop + E9.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; T=$R/.wt/_tools; S2=$S/gerbang2
W=$R/.wt/kostum-bundel; SUF=rev-akhir
grep -q "rc=0" $G3/layang/bangun-final-rev.out || { echo "BANGUN FINAL GAGAL"; exit 1; }
cd $G3
echo "[regresi mulai $(date +%T)]"; ( sk/r1-regresi-layang.sh > layang/regresi-rev.log 2>&1; echo "[regresi selesai $(date +%T)]" >> layang/regresi-rev.log ) &
echo "[akhir $(date +%T)]"; sk/akhir-layang-rev.sh $SUF 2>&1 | tail -5
python3 sk/nilai-layang.py $SUF "m1 f1 m2 f2" > layang/nilai-$SUF.txt 2>&1; cat layang/nilai-$SUF.txt
grep -E "^layang:|tembus serong|lekuk|kotak gelap|polos|logs akhir|kapsul paha|^kapsul|^tempel|^kamera|^regang|^gerak|^hijau|^bolong" layang/$SUF.log | cut -c1-300
echo "[beda $(date +%T)]"; sk/beda-akhir-layang.sh "char_ranger char_layang" 2>&1 | tail -12
for f in beda-tabel.txt beda.jpg siluet.jpg beda-nilai.txt; do [ -f $S2/$f ] && mv $S2/$f $S2/${f%.*}-layang.${f##*.}; done
[ -d $S2/beda-panel ] && { rm -rf $S2/beda-panel-layang; mv $S2/beda-panel $S2/beda-panel-layang; }
python3 sk/kamera-txt.py $S/uji layang $SUF $S2/kamera-layang.txt
echo "[ukuran $(date +%T)]"; $T/kb-ukuran.sh char_layang 2>&1 | tail -8; python3 $R/.wt/_stage/kb-revisi/sk/anggaran.py $W/web/game/assets/costumes char_layang
wait
tail -22 layang/regresi-rev.log
echo "[amplop $(date +%T)]"; node sk/ukur-layang.mjs $W/web/game/assets/costumes/char_layang m1,f1,m2,f2 > layang/ukur-$SUF.txt 2>&1; grep -E "^==|E10|E7|dahi" layang/ukur-$SUF.txt
node sk/e9-layang.mjs $W/web/game/assets/costumes/char_layang m1,f1,m2,f2 > layang/e9-$SUF.txt 2>&1; grep -E "^==" layang/e9-$SUF.txt
echo "[selesai $(date +%T)]"
