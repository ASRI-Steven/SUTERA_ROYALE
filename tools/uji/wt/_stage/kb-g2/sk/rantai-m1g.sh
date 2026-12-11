#!/bin/bash
# G2b: tunggu bangun m1 <suf> selesai → uji beda (dini) → lembar diagnosa → uji m1 penuh → potongan baca buta (m1). Pakai: rantai-m1g.sh <suf>
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2; SUF=$1
while [ ! -s $G3/bangun-$SUF.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-$SUF.out || { echo "BANGUN GAGAL"; exit 1; }
cd $G3
echo "[ukur $(date +%T)]"; node sk/ukur_glb.mjs /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/assets/costumes/char_ranger m1; node sk/sling_glb.mjs /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/web/game/assets/costumes/char_ranger m1 sling,tongkat
echo "[beda $(date +%T)]"; sk/dini-ranger.sh $SUF > beda-$SUF.log 2>&1; tail -22 beda-$SUF.log
echo "[lembar $(date +%T)]"; sk/lembar-r.sh $SUF m1 2>&1 | tail -1
echo "[uji $(date +%T)]"; sk/uji-ranger.sh "m1" $SUF > uji-$SUF.log 2>&1; python3 sk/nilai-ranger.py $SUF "m1"; grep -E "^ranger:|kotak gelap|lekuk|regang m1" uji-$SUF.log | cut -c1-400
echo "[buta $(date +%T)]"; export CDP_API=9375; /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/kb-env.sh muat >/dev/null 2>&1; sk/kb-buta-m1.sh $G3/lihat/buta-ranger-$SUF.jpg char_ranger 2>&1 | tail -1
/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/kb-env.sh park >/dev/null 2>&1
echo "[selesai $(date +%T)]"
