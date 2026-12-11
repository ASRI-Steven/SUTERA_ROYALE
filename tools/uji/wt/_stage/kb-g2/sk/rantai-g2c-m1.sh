#!/bin/bash
# G2c: tunggu bangun m1 selesai → ukur/jarak → uji beda (dini) → lembar diagnosa → uji m1 penuh → kapsul rig baru (jongkok, mendarat).
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2; SUF=g2c-m1; A=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/assets/costumes/char_ranger
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
while [ ! -s $G3/bangun-$SUF.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-$SUF.out || { echo "BANGUN GAGAL"; exit 1; }
cd $G3
echo "[ukur $(date +%T)]"; node sk/ukur_glb.mjs $A m1 | head -1; ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python sk/jarak_glb.py -- $A m1 2>&1 | grep -E "^   " | cut -c1-160
echo "[beda $(date +%T)]"; sk/dini-ranger.sh $SUF > beda-$SUF.log 2>&1; tail -22 beda-$SUF.log
echo "[lembar $(date +%T)]"; sk/lembar-r.sh $SUF m1 2>&1 | tail -1
echo "[uji $(date +%T)]"; sk/uji-ranger.sh "m1" $SUF > uji-$SUF.log 2>&1; python3 sk/nilai-ranger.py $SUF "m1"; grep -E "^ranger:|kotak gelap|lekuk|regang m1" uji-$SUF.log | cut -c1-400
echo "[kapsul rig baru $(date +%T)]"; export CDP_API=9375; $T/kb-env.sh muat >/dev/null
perl -e 'alarm 300; exec @ARGV' $T/cdp run $G3/sk/kb-kapsul-m.js char_ranger m1 '' 'jongkok,mendarat' > $G3/kapsul-m/$SUF-m1.json
python3 sk/kapsul-m.py $G3/kapsul-m/$SUF-m1.json m1
$T/kb-env.sh park >/dev/null 2>&1
echo "[selesai $(date +%T)]"
