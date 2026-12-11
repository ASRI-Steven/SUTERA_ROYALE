#!/bin/zsh
# Regresi R (anggaran-bots-draw §3): laga Ronda otomatis sampai layar akhir (perabot/laga.js), asap BR (perabot/br.js),
# asap Gardu (perabot/mode.js 60 dtk). Tanpa benih, waktu virtual 30 Hz seperti alur perabot 4 Des.
#   uji-r.sh <port> <ronda|br|gardu> <label>   → JSON lengkap di $OUT/r-<label>.json, ringkasan satu baris ke stdout
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
OUT=${OUT:-/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/bots-draw/ukur}
PORT=$1; MODE=$2; LABEL=$3
sleep 6
$D/muat.sh $PORT $MODE 0 30 0 >/dev/null || { echo "{\"err\":\"muat gagal $LABEL\"}"; exit 2; }
F=$OUT/r-$LABEL.json
case $MODE in
  ronda) for i in $(seq 1 15); do perl -e 'alarm 590; exec @ARGV' $T/cdp run $T/t/perabot/laga.js 4000 > $F; grep -q '"done": true' $F && break; done ;;
  br) perl -e 'alarm 590; exec @ARGV' $T/cdp run $T/t/perabot/br.js > $F ;;
  gardu) perl -e 'alarm 590; exec @ARGV' $T/cdp run $T/t/perabot/mode.js 60 > $F ;;
esac
$T/cdp eval '({ logs: (window.__LOGS || []).length, last: (window.__LOGS || []).slice(-3) })' > $OUT/r-$LABEL.logs.json
python3 - "$F" "$LABEL" "$OUT/r-$LABEL.logs.json" <<'EOF'
import json, sys
d = json.load(open(sys.argv[1])); g = json.load(open(sys.argv[3]))
e = d.get('errs', {})
keep = {k: d.get(k) for k in ['done', 'frames', 'gameS', 'state', 'wave', 'cleared', 'killed', 'stuck', 'mode', 'modeId', 'phase', 's', 'lulus', 'walk', 'kills'] if k in d}
if d.get('end'): keep['end'] = d['end'].get('title')
print(json.dumps({'label': sys.argv[2], **keep, 'logs': e.get('logs'), 'rafErr': e.get('rafErr'), 'logsAkhir': g.get('logs'), 'list': e.get('list', [])[:2]}, ensure_ascii=False))
EOF
