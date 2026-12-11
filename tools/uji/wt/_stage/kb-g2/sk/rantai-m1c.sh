#!/bin/bash
# tunggu bangun m1c selesai → uji beda (dini) → lembar diagnosa → uji m1 → potongan baca buta (m1)
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2
while [ ! -s $G3/bangun-m1c.out ]; do sleep 3; done
grep -q "rc=0" $G3/bangun-m1c.out || { echo "BANGUN GAGAL"; exit 1; }
cd $G3
echo "[beda $(date +%T)]"; sk/dini-ranger.sh m1c > beda-m1c.log 2>&1; tail -22 beda-m1c.log
echo "[lembar $(date +%T)]"; sk/lembar-r.sh m1c m1 2>&1 | tail -1
echo "[uji $(date +%T)]"; sk/uji-ranger.sh "m1" m1c > uji-m1c.log 2>&1; python3 sk/nilai-ranger.py m1c "m1"; grep -E "^ranger:|kotak gelap|lekuk" uji-m1c.log | cut -c1-300
echo "[buta $(date +%T)]"; export CDP_API=9375; /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/kb-env.sh muat >/dev/null 2>&1; sk/kb-buta-m1.sh $G3/lihat/buta-ranger-m1c.jpg char_ranger 2>&1 | tail -1
/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/kb-env.sh park >/dev/null 2>&1
echo "[selesai $(date +%T)]"
