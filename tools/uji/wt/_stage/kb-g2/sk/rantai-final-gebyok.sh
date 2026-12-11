#!/bin/bash
# rantai-final-gebyok.sh — Zirah Gebyok (sufiks akhir), SESUDAH notifikasi bangun final (gebyok/bangun-final.out):
# regresi pustaka (Blender, latar; regresi/G2-gebyok) ∥ uji akhir 4 varian + gerbang2 (fungsi set_jepara) + blokir (Chrome) → uji beda
# kumulatif (beda-akhir-gebyok: 12 terkirim + ranger + layang + piring + gebyok) → kamera-gebyok.txt → ukuran → amplop.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; T=$R/.wt/_tools; S2=$S/gerbang2
W=$R/.wt/kostum-bundel; SUF=akhir
grep -q "rc=0" $G3/gebyok/bangun-final.out || { echo "BANGUN FINAL GAGAL"; exit 1; }
cd $G3
echo "[regresi mulai $(date +%T)]"; ( sk/r1-regresi-gebyok.sh > gebyok/regresi.log 2>&1; echo "[regresi selesai $(date +%T)]" >> gebyok/regresi.log ) &
echo "[akhir $(date +%T)]"; sk/akhir-gebyok.sh $SUF 2>&1 | tail -5
python3 sk/nilai-gebyok.py $SUF "m1 f1 m2 f2" > gebyok/nilai-$SUF.txt 2>&1; cat gebyok/nilai-$SUF.txt
grep -E "^gebyok:|tembus serong|lekuk|kotak gelap|polos|logs akhir|kapsul paha|^kapsul|^tempel|^kamera|^regang|^gerak|^hijau|^bolong" gebyok/$SUF.log | cut -c1-300
echo "[beda $(date +%T)]"; sk/beda-akhir-gebyok.sh "char_ranger char_layang char_piring char_gebyok" 2>&1 | tail -14
for f in beda-tabel.txt beda.jpg siluet.jpg beda-nilai.txt; do [ -f $S2/$f ] && mv $S2/$f $S2/${f%.*}-gebyok.${f##*.}; done
[ -d $S2/beda-panel ] && { rm -rf $S2/beda-panel-gebyok; mv $S2/beda-panel $S2/beda-panel-gebyok; }
python3 sk/kamera-txt.py $S/uji gebyok $SUF $S2/kamera-gebyok.txt
echo "[ukuran $(date +%T)]"; $T/kb-ukuran.sh char_gebyok 2>&1 | tail -8; python3 $R/.wt/_stage/kb-revisi/sk/anggaran.py $W/web/game/assets/costumes char_gebyok
wait
tail -22 gebyok/regresi.log
echo "[amplop $(date +%T)]"; node sk/ukur-gebyok.mjs $W/web/game/assets/costumes/char_gebyok m1,f1,m2,f2 > gebyok/ukur-$SUF.txt 2>&1; grep -E "^==|E[0-9]|mahkota y" gebyok/ukur-$SUF.txt
echo "[selesai $(date +%T)]"
