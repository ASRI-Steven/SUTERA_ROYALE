#!/bin/zsh
# Satu putaran ukur bots-draw: muat ulang → ukur.js mulai → maju sampai selesai → hasil (+ beku) → JSON.
#   jalan.sh <port> <ronda|br> <benih> <label> [warm] [meas] [beku=2000|0]
# Keluaran: $OUT/<label>.json (hasil) dan $OUT/<label>.beku.json; OUT bawaan .wt/_stage/bots-draw/ukur
# jalan2.sh = jalan.sh + PRE=<berkas.js> dijalankan setelah muat (sebelum ukur.js mulai), mis. tanpa-b.js
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376
D=$T/t/bots-draw; OUT=${OUT:-/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/bots-draw/ukur}
mkdir -p $OUT
PORT=$1; MODE=$2; SEED=$3; LABEL=$4; WARM=${5:-}; MEAS=${6:-7200}; BEKU=${7:-2000}
[ -z "$WARM" ] && { [ "$MODE" = "br" ] && WARM=7200 || WARM=2400; }
sleep 6 # jeda antar-muat (§60)
$D/muat.sh $PORT $MODE $SEED >/dev/null || { echo "{\"err\":\"muat gagal $LABEL\"}"; exit 2; }
[ -n "$PRE" ] && $T/cdp run $D/$PRE >/dev/null
LOAD=$(uptime | sed 's/.*averages: //')
perl -e 'alarm 300; exec @ARGV' $T/cdp run $D/ukur.js mulai $MODE $WARM $MEAS > $OUT/$LABEL.mulai.json || { echo "{\"err\":\"mulai gagal $LABEL\"}"; exit 2; }
for i in $(seq 1 40); do
  R=$(perl -e 'alarm 300; exec @ARGV' $T/cdp run $D/ukur.js maju 1200 | tr -d '\n ')
  echo "$R" | grep -q '"phase":"selesai"' && break
  echo "$R" | grep -q '"phase"' || { echo "{\"err\":\"maju gagal $LABEL\",\"r\":$R}"; exit 2; }
done
perl -e 'alarm 120; exec @ARGV' $T/cdp run $D/ukur.js hasil > $OUT/$LABEL.json
if [ "$BEKU" != "0" ]; then perl -e 'alarm 200; exec @ARGV' $T/cdp run $D/ukur.js beku $BEKU > $OUT/$LABEL.beku.json; fi
LOAD2=$(uptime | sed 's/.*averages: //')
python3 - "$OUT/$LABEL.json" "$OUT/$LABEL.beku.json" "$LABEL" "$LOAD" "$LOAD2" <<'EOF'
import json, sys, os
d = json.load(open(sys.argv[1]))
b = json.load(open(sys.argv[2])) if os.path.exists(sys.argv[2]) else {}
pf = d['perFrame']
print(json.dumps({'label': sys.argv[3], 'drawRata': d['drawRata'], 'med': d['drawMed'], 'p95': d['drawP95'], 'posed': pf['posed'], 'posedB': pf['posedB'], 'off30p': pf['posedOff30'], 'corpseP': pf['posedCorpse'],
  'live': d['live'], 'live44': d['live44'], 'us': d['usPerPosed'], 'beku': b.get('msPerCall'), 'bekuUs': b.get('usPerPosed'), 'bekuPosed': b.get('posedPerCall'),
  'step': d['step'], 'tier': d['tier'], 'dpr': d['dpr'], 'size': d['size'], 'errs': d['errs']['logs'] + d['errs']['rafErr'], 'load': [sys.argv[4], sys.argv[5]]}))
EOF
