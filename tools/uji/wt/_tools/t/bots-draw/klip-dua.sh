#!/bin/zsh
# Klip §4.7 akhir: tunda sibuk 0,15 ms per bots.draw (lintasan main = cabang), kamera bawaan ukur.js (utara), benih 2.
# 120 Hz: jendela dari klip-cari (LOS) F0 450, Pelari #5 ±30 m. 60 Hz: cari ulang lalu potret. Potongan 128×96 di sekitar
# Terjangkit teratas.   klip-dua.sh → klip-<hz>-{main,cabang}/ + cari-60.json, satu baris JSON per klip
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw; export TUNDA=0.15
S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-07/bots-draw
kotak() { python3 - $1 <<'PY'
import json, sys
r = json.load(open(sys.argv[1])); r = r.get('value', r); b = r['top'][0]['box']
cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
print(r['start'], int(min(max(0, cx - 64), 1152)), int(min(max(0, cy - 48), 624)), 128, 96)
PY
}
A=(450 517 302 128 96)
for HZ in 120 60; do
  if [ $HZ = 60 ]; then
    sleep 4; $D/muat.sh 8877 ronda 2 60 >/dev/null; $T/cdp run $D/lambat.js $TUNDA >/dev/null
    $T/cdp run $D/ukur.js mulai ronda 999999 7200 >/dev/null
    perl -e 'alarm 590; exec @ARGV' $T/cdp run $D/klip-cari.js 1200 60 > $S/cari-60.json
    A=($(kotak $S/cari-60.json))
  fi
  M=$($D/klip.sh 8877 $HZ 2 $A[1] $HZ $A[2] $A[3] $A[4] $A[5] $S/klip-$HZ-main)
  C=$($D/klip.sh 8876 $HZ 2 $A[1] $HZ $A[2] $A[3] $A[4] $A[5] $S/klip-$HZ-cabang)
  echo "{\"hz\":$HZ,\"F0\":$A[1],\"crop\":[$A[2],$A[3],$A[4],$A[5]],\"main\":$M,\"cabang\":$C}"
done
