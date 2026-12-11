#!/bin/bash
# sesudah bangun final (bangun-final.out terisi): regresi pustaka (Blender, latar) ∥ uji akhir 4 varian + gerbang2 + blokir (Chrome) →
# uji beda kumulatif 13 kostum → kamera-ranger.txt → ukuran. Log ringkas ke stdout.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel; T=$R/.wt/_tools
while [ ! -s $G3/bangun-final.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-final.out || { echo "BANGUN FINAL GAGAL"; exit 1; }
cd $G3
echo "[regresi mulai $(date +%T)]"; ( sk/r1-regresi-g2.sh > regresi-g2.log 2>&1; echo "[regresi selesai $(date +%T)]" >> regresi-g2.log ) &
echo "[akhir $(date +%T)]"; sk/akhir-ranger.sh akhir2 2>&1 | tail -5
python3 sk/nilai-ranger.py akhir2 "m1 f1 m2 f2"; grep -E "^ranger:|tembus serong|lekuk|kotak gelap|polos|logs akhir" akhir-ranger.log | cut -c1-300
echo "[beda $(date +%T)]"; sk/beda-akhir.sh "char_ranger" 2>&1 | tail -12
python3 sk/kamera-txt.py $S/uji ranger akhir2 $S/gerbang2/kamera-ranger.txt
echo "[ukuran $(date +%T)]"; $T/kb-ukuran.sh char_ranger 2>&1 | tail -8; python3 $R/.wt/_stage/kb-revisi/sk/anggaran.py $R/.wt/kostum-bundel/web/game/assets/costumes char_ranger
echo "[kapsul rig baru $(date +%T)]"; export CDP_API=9375; $T/kb-env.sh muat >/dev/null
for v in m1 f1; do perl -e 'alarm 300; exec @ARGV' $T/cdp run $G3/sk/kb-kapsul-m.js char_ranger $v '' 'jongkok,mendarat' > $G3/kapsul-m/akhir-$v.json; python3 sk/kapsul-m.py $G3/kapsul-m/akhir-$v.json $v; done
$T/kb-env.sh park >/dev/null 2>&1
wait
cat regresi-g2.log | tail -20
echo "[amplop $(date +%T)]"; node sk/ukur_glb.mjs $R/.wt/kostum-bundel/web/game/assets/costumes/char_ranger m1,f1,m2,f2 > ukur-final.txt 2>&1; grep -E "^==|E6" ukur-final.txt
~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python sk/jarak_glb.py -- $R/.wt/kostum-bundel/web/game/assets/costumes/char_ranger m1,f1,m2,f2 2>&1 | grep -E "^==|tongkat|topi_dalam" | cut -c1-160
echo "[selesai $(date +%T)]"
