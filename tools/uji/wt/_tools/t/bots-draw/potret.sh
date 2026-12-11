#!/bin/zsh
# Potret frame yang sama (benih + waktu virtual sama) untuk banding piksel main vs cabang (anggaran-bots-draw §4.4).
#   potret.sh <port> <benih> <frameSetelahGel> <out.png> [x y fx fy]
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
PORT=$1; SEED=$2; F=$3; OUT=$4; shift 4
sleep 6
$D/muat.sh $PORT ronda $SEED >/dev/null || exit 2
$T/cdp run $D/ukur.js mulai ronda 999999 7200 "$@" >/dev/null
$T/cdp run $D/ukur.js maju $F >/dev/null
$T/cdp eval '__P.hud(true); 1' >/dev/null
$T/cdp eval '(async () => { await __P.step(1); return __P.frames; })()' >/dev/null
$T/cdp shot $OUT >/dev/null
$T/cdp eval '({ frames: __P.frames, now: +__G.now.toFixed(3), live: __G.M.st.live, hpos: __U.posHash() })'
