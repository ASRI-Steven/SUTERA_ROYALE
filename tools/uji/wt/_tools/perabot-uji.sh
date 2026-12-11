#!/bin/zsh
# Alur ronda-perabot: muat ulang halaman (mode tersimpan), pasang lib.js, jalankan skenario.  perabot-uji.sh <skenario.js> [args…]
# Butuh perabot-serve.mjs di 8873 dan cdpd.mjs di 9373 (lihat t/perabot/). Mode: PERABOT_MODE (bawaan ronda).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9373
MODE=${PERABOT_MODE:-ronda}
$T/cdp open http://127.0.0.1:8873/royale.html >/dev/null
$T/cdp eval "localStorage.setItem('royale.mode','$MODE'); localStorage.setItem('royale.diff','hard'); 1" >/dev/null
$T/cdp open http://127.0.0.1:8873/royale.html >/dev/null
perl -e 'alarm 200; exec @ARGV' $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null || { echo '{"err":"menu tidak muncul"}'; exit 2; }
$T/cdp run $T/t/perabot/lib.js ${PERABOT_HZ:-30} ${PERABOT_STEP:-0} >/dev/null
S=$1; shift
[ -n "$PERABOT_PRE" ] && $T/cdp run $T/t/perabot/$PERABOT_PRE >/dev/null
perl -e 'alarm 610; exec @ARGV' $T/cdp run $T/t/perabot/$S "$@"
