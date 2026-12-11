#!/bin/bash
# rantai-final-piring.sh — Penari Piring (sufiks akhir), SESUDAH notifikasi bangun final (piring/bangun-final.out):
# regresi pustaka (Blender, latar; regresi/G2-piring) ∥ uji akhir 4 varian + gerbang2 (fungsi set_piring) + blokir (Chrome) → uji beda
# kumulatif (beda-akhir-piring: 12 terkirim + ranger + layang + piring) → kamera-piring.txt → ukuran → amplop.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; T=$R/.wt/_tools; S2=$S/gerbang2
W=$R/.wt/kostum-bundel; SUF=akhir
grep -q "rc=0" $G3/piring/bangun-final.out || { echo "BANGUN FINAL GAGAL"; exit 1; }
cd $G3
echo "[regresi mulai $(date +%T)]"; ( sk/r1-regresi-piring.sh > piring/regresi.log 2>&1; echo "[regresi selesai $(date +%T)]" >> piring/regresi.log ) &
echo "[akhir $(date +%T)]"; sk/akhir-piring.sh $SUF 2>&1 | tail -5
python3 sk/nilai-piring.py $SUF "m1 f1 m2 f2" > piring/nilai-$SUF.txt 2>&1; cat piring/nilai-$SUF.txt
grep -E "^piring:|tembus serong|lekuk|kotak gelap|polos|logs akhir|kapsul paha|^kapsul|^tempel|^kamera|^regang|^gerak|^hijau|^bolong" piring/$SUF.log | cut -c1-300
echo "[beda $(date +%T)]"; sk/beda-akhir-piring.sh "char_ranger char_layang char_piring" 2>&1 | tail -14
for f in beda-tabel.txt beda.jpg siluet.jpg beda-nilai.txt; do [ -f $S2/$f ] && mv $S2/$f $S2/${f%.*}-piring.${f##*.}; done
[ -d $S2/beda-panel ] && { rm -rf $S2/beda-panel-piring; mv $S2/beda-panel $S2/beda-panel-piring; }
python3 sk/kamera-txt.py $S/uji piring $SUF $S2/kamera-piring.txt
echo "[ukuran $(date +%T)]"; $T/kb-ukuran.sh char_piring 2>&1 | tail -8; python3 $R/.wt/_stage/kb-revisi/sk/anggaran.py $W/web/game/assets/costumes char_piring
wait
tail -22 piring/regresi.log
echo "[amplop $(date +%T)]"; node sk/ukur-piring.mjs $W/web/game/assets/costumes/char_piring m1,f1,m2,f2 > piring/ukur-$SUF.txt 2>&1; grep -E "^==|E[0-9]|piring y" piring/ukur-$SUF.txt
echo "[selesai $(date +%T)]"
