#!/bin/bash
# G2c: tunggu bangun varian (f1/m2/f2) → ukur/jarak → lembar f1 → uji f1/m2/f2 → kapsul rig baru f1 (jongkok, mendarat)
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2; SUF=g2c-var; A=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/assets/costumes/char_ranger
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
while [ ! -s $G3/bangun-$SUF.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-$SUF.out || { echo "BANGUN GAGAL"; exit 1; }
cd $G3
echo "[ukur $(date +%T)]"; node sk/ukur_glb.mjs $A f1,m2,f2 | grep "^=="; ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python sk/jarak_glb.py -- $A f1,m2,f2 2>&1 | grep -E "^==|tongkat|topi_dalam" | cut -c1-160
echo "[lembar $(date +%T)]"; sk/lembar-r.sh $SUF f1 2>&1 | tail -1
echo "[uji $(date +%T)]"; sk/uji-ranger.sh "f1 m2 f2" $SUF > uji-$SUF.log 2>&1; python3 sk/nilai-ranger.py $SUF "f1 m2 f2"; grep -E "^ranger:|kotak gelap|lekuk|tembus serong" uji-$SUF.log | cut -c1-300
echo "[kapsul rig baru $(date +%T)]"; export CDP_API=9375; $T/kb-env.sh muat >/dev/null
perl -e 'alarm 300; exec @ARGV' $T/cdp run $G3/sk/kb-kapsul-m.js char_ranger f1 '' 'jongkok,mendarat' > $G3/kapsul-m/$SUF-f1.json
python3 sk/kapsul-m.py $G3/kapsul-m/$SUF-f1.json f1
$T/kb-env.sh park >/dev/null 2>&1
echo "[selesai $(date +%T)]"
