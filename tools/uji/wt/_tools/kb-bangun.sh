#!/bin/bash
# kb-bangun.sh <id> <varian,…> <log-sufiks> [sheet] — Kostum bundel (rancangan 2026-12-04 §1/§7): bangun SATU kostum (salinan bangun_m3b2.sh).
# Blender prioritas rendah -t 2 dari worktree .wt/kostum-bundel; log ke $S/log/<id>-<sufiks>.log, lalu ringkasan log + costume.json.
# Menolak: tanpa id; id kostum lama (10 kostum main) kecuali OUT=$G/regresi/…; bila Blender lain jalan; bila disk < 5 GiB.
# OUT (env) = folder keluaran kostum (bawaan aset worktree). STAGE (env) = all | manifest | mesh (bawaan all).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; S=$R/.wt/_shots/2026-12-04/kostum-bundel; C=~/.cache/senara-digital-twin; G=$R/.wt/_stage/kb
ID=$1; V=$2; SUF=$3; SH=$4; OUTD=${OUT:-$W/web/game/assets/costumes}; ST=${STAGE:-all}
[ -z "$ID" ] || [ -z "$V" ] || [ -z "$SUF" ] && { echo "pakai: kb-bangun.sh <id> <varian,…> <sufiks> [sheet]"; exit 2; }
case ",char_batik,char_garuda,char_gurun,char_kabut,char_malam,char_merahputih,char_ondel,char_rimba,char_samudra,char_tenun," in
  *",$ID,"*) case "$OUTD" in $G/regresi*) ;; *) echo "DITOLAK: $ID kostum lama — hanya boleh ke OUT=$G/regresi/…"; exit 4;; esac;;
esac
case "$ID" in *,*) echo "DITOLAK: satu id saja"; exit 2;; esac
if pgrep -f "Blender.app/Contents/MacOS/Blender" >/dev/null; then echo "DITOLAK: Blender lain sedang jalan — tunggu"; exit 3; fi
FREE=$(df -g /Users/2403077 | awk 'NR==2{print $4}'); [ "$FREE" -lt 5 ] && { echo "DITOLAK: disk bebas ${FREE} GiB < 5"; exit 5; }
mkdir -p $S/log "$OUTD"; LOG=$S/log/$ID-$SUF.log
EXTRA=(); [ -n "$SH" ] && EXTRA=(--sheet $S/sheet)
t0=$(date +%s)
taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b -P $W/tools/blender/costumes.py -t 2 -- \
  --mpfb $C/mpfb-ext/x/data --assets $C/mh-assets/pack --packs $C/packs --out "$OUTD" --work $C/work \
  --only $ID --variants $V --stage $ST "${EXTRA[@]}" > $LOG 2>&1
rc=$?
echo "rc=$rc $(( $(date +%s) - t0 )) dtk  log=$LOG  disk bebas $(df -g /Users/2403077 | awk 'NR==2{print $4}') GiB"
grep -E "Traceback|Error|error:|PERINGATAN" $LOG | head -8
grep -E "lapisan:|pra-decimate|dorong keluar|bagian buatan|LOD[01]:|\.glb|rok berpegas|cull |selesai dalam|kulit|potong|hapus kulit|tas dada" $LOG | sed -e 's/^.*\] //' | cut -c1-400
[ -f "$OUTD/$ID/costume.json" ] && python3 - "$OUTD/$ID/costume.json" <<'PY'
import json,sys
J=json.load(open(sys.argv[1]))
for k,v in J['variants'].items():
    print(k,'tris',v['tris'],'glb',round(v['glbBytes']/1000,1),'KB tex',round(v.get('texBytes',0)/1000,1),'KB pegas',sum(len(c['pts'])-1 for c in v.get('springs',[])),'rantai',len(v.get('springs',[])))
    print('  detail',v['detail'])
print('pocket',J.get('pocket'),'hide',[J.get(k) for k in ('hideHair','hideHelmet','hideVest','hidePack')],'glove',J.get('glove'))
PY
exit $rc
