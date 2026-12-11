#!/bin/zsh
# Klip §4.7 lengkap (satu benih): per laju (120 lalu 60 Hz) cari jendela 1 dtk di main (8877) dengan klip-cari.js,
# lalu potret main dan cabang (8876) pada F0 dan potongan layar yang sama (klip.sh). Cetak satu baris JSON per laju.
#   klip-semua.sh [benih=2]   → .wt/_shots/2026-12-07/bots-draw/klip-<hz>-{main,cabang}/ + cari-<hz>.json
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-07/bots-draw
SEED=${1:-2}
for HZ in 120 60; do
  sleep 4
  $D/muat.sh 8877 ronda $SEED $HZ >/dev/null || { echo "{\"err\":\"muat gagal $HZ\"}"; continue; }
  [ -n "$TUNDA" ] && $T/cdp run $D/lambat.js $TUNDA >/dev/null
  $T/cdp run $D/ukur.js mulai ronda 999999 7200 >/dev/null
  perl -e 'alarm 590; exec @ARGV' $T/cdp run $D/klip-cari.js $((HZ * 20)) $HZ > $S/cari-$HZ.json
  A=($(python3 - $S/cari-$HZ.json <<'EOF'
import json, sys
r = json.load(open(sys.argv[1])); r = r.get('value', r)
top = r['top'] or [{'box': r['box']}]
b = [min(t['box'][0] for t in top), min(t['box'][1] for t in top), max(t['box'][2] for t in top), max(t['box'][3] for t in top)]
c = top[0]['box']; cx, cy = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2
x0, y0, x1, y1 = max(0, b[0] - 24), max(0, b[1] - 24), min(1280, b[2] + 24), min(720, b[3] + 24)
if x1 - x0 > 480: x0 = min(max(0, cx - 240), 800); x1 = x0 + 480
if y1 - y0 > 240: y0 = min(max(0, cy - 120), 480); y1 = y0 + 240
print(r['start'], int(x0), int(y0), int(x1 - x0) // 2 * 2, int(y1 - y0) // 2 * 2)
EOF
))
  M=$($D/klip.sh 8877 $HZ $SEED $A[1] $HZ $A[2] $A[3] $A[4] $A[5] $S/klip-$HZ-main)
  C=$($D/klip.sh 8876 $HZ $SEED $A[1] $HZ $A[2] $A[3] $A[4] $A[5] $S/klip-$HZ-cabang)
  echo "{\"hz\":$HZ,\"seed\":$SEED,\"F0\":$A[1],\"crop\":[$A[2],$A[3],$A[4],$A[5]],\"main\":$M,\"cabang\":$C}"
done
