#!/bin/zsh
# Alur bots-draw (7 Des): muat ulang royale.html di port tertentu dengan mode + benih, pasang lib.js (waktu virtual).
#   muat.sh <port 8876|8877> <mode ronda|br|gardu> [benih=0 → tanpa benih] [hz=120] [step=0]
# Butuh serve-bd.mjs di 8876 (branch) / 8877 (salinan dasar) dan cdpd.mjs di 9376.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376
PORT=$1; MODE=${2:-ronda}; SEED=${3:-0}; HZ=${4:-120}; STEP=${5:-0}
U=http://127.0.0.1:$PORT/royale.html
$T/cdp open $U >/dev/null
if [ "$SEED" = "0" ]; then SS="localStorage.removeItem('bd.seed');"; else SS="localStorage.setItem('bd.seed','$SEED');"; fi
$T/cdp eval "localStorage.setItem('royale.mode','$MODE'); localStorage.setItem('royale.diff','hard'); localStorage.setItem('royale.gfx2','0,0'); $SS 1" >/dev/null
$T/cdp open $U >/dev/null
perl -e 'alarm 200; exec @ARGV' $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null || { echo '{"err":"menu tidak muncul"}'; exit 2; }
$T/cdp run $T/t/bots-draw/lib.js $HZ $STEP
