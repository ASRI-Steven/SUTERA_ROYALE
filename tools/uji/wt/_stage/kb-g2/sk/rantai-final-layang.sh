#!/bin/bash
# rantai-final-layang.sh — SESUDAH notifikasi bangun final Pelayang (tanpa menunggu di sini): regresi pustaka (Blender, latar) ∥ uji akhir
# 4 varian + gerbang2 + blokir (Chrome) → uji beda kumulatif (12 terkirim + Ranger + Pelayang) → kamera-layang.txt → ukuran → amplop.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; T=$R/.wt/_tools; S2=$S/gerbang2
grep -q "rc=0" $G3/layang/bangun-final.out || { echo "BANGUN FINAL GAGAL"; exit 1; }
cd $G3
echo "[regresi mulai $(date +%T)]"; ( sk/r1-regresi-g2.sh > layang/regresi.log 2>&1; echo "[regresi selesai $(date +%T)]" >> layang/regresi.log ) &
echo "[akhir $(date +%T)]"; sk/akhir-layang.sh akhir 2>&1 | tail -5
python3 sk/nilai-layang.py akhir "m1 f1 m2 f2" > layang/nilai-akhir.txt 2>&1; cat layang/nilai-akhir.txt
grep -E "^layang:|tembus serong|lekuk|kotak gelap|polos|logs akhir|kapsul paha|^kapsul|^tempel|^kamera|^regang|^gerak|^hijau|^bolong" layang/akhir.log | cut -c1-300
echo "[beda $(date +%T)]"; sk/beda-akhir.sh "char_ranger char_layang" 2>&1 | tail -12
for f in beda-tabel.txt beda.jpg siluet.jpg beda-nilai.txt; do [ -f $S2/$f ] && mv $S2/$f $S2/${f%.*}-layang.${f##*.}; done
[ -d $S2/beda-panel ] && { rm -rf $S2/beda-panel-layang; mv $S2/beda-panel $S2/beda-panel-layang; }
python3 sk/kamera-txt.py $S/uji layang akhir $S2/kamera-layang.txt
echo "[ukuran $(date +%T)]"; $T/kb-ukuran.sh char_layang 2>&1 | tail -8; python3 $R/.wt/_stage/kb-revisi/sk/anggaran.py $R/.wt/kostum-bundel/web/game/assets/costumes char_layang
wait
tail -22 layang/regresi.log
echo "[amplop $(date +%T)]"; node sk/ukur-layang.mjs $R/.wt/kostum-bundel/web/game/assets/costumes/char_layang m1,f1,m2,f2 > layang/ukur-akhir.txt 2>&1; grep -E "^==|E10|E7|dahi" layang/ukur-akhir.txt
echo "[selesai $(date +%T)]"
