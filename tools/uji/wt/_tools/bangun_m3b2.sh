#!/bin/bash
# bangun_m3b2.sh <id> <varian,…> <log-sufiks> [sheet] — Kostum M3b-2: bangun satu kostum (Blender prioritas rendah, -t 2) di worktree
# .wt/kostum-m3b, log ke $S/log/<id>-<sufiks>.log, lalu ringkasan (lapisan, pra-decimate, dorong, bagian buatan, LOD, KB, waktu).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-m3b; S=$R/.wt/_shots/2026-11-26/kostum-m3b2; C=~/.cache/senara-digital-twin
ID=$1; V=$2; SUF=$3; SH=$4; LOG=$S/log/$ID-$SUF.log
if pgrep -f "Blender.app/Contents/MacOS/Blender" >/dev/null; then echo "Blender lain sedang jalan — tunggu"; exit 3; fi
EXTRA=(); [ -n "$SH" ] && EXTRA=(--sheet $S/sheet)
t0=$(date +%s)
taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b -P $W/tools/blender/costumes.py -t 2 -- \
  --mpfb $C/mpfb-ext/x/data --assets $C/mh-assets/pack --packs $C/packs --out ${OUT_COS:-$W/web/game/assets/costumes} --work $C/work \
  --only $ID --variants $V --stage all "${EXTRA[@]}" > $LOG 2>&1
rc=$?
echo "rc=$rc $(( $(date +%s) - t0 )) dtk  log=$LOG"
grep -E "Traceback|Error|error:" $LOG | head -5
grep -E "lapisan:|pra-decimate|dorong keluar|bagian buatan|LOD[01]:|\.glb|rok berpegas|tas dada|selesai dalam|kulit leher|genggam" $LOG | sed -e 's/^.*\] //' | cut -c1-400
python3 - "${OUT_COS:-$W/web/game/assets/costumes}/$ID/costume.json" <<'PY'
import json,sys
J=json.load(open(sys.argv[1]))
for k,v in J['variants'].items():
    print(k,'tris',v['tris'],'glb',round(v['glbBytes']/1000,1),'KB tex',round(v.get('texBytes',0)/1000,1),'KB pegas',sum(len(c['pts'])-1 for c in v.get('springs',[])))
    print('  detail',v['detail'])
PY
# M3b-2 lanjutan (27 Nov): OUT_COS = folder kostum pementasan (scratchpad/webuji); aset worktree hanya diganti saat lulus (salin_lulus.sh)
