#!/bin/zsh
# Klip §4.7 satu build: muat (benih, hz) → ukur.js mulai ronda → maju F0 frame sejak 'gel' → HUD sembunyi → N potret.
#   klip.sh <port> <hz> <benih> <F0> <N> <x> <y> <w> <h> <dirKeluar>
# TUNDA=<ms> (opsional): tunda sibuk per bots.draw → lintasan main = cabang. Cetak sidik posisi agen di F0 (harus sama antar-build supaya klip sebanding; beda = varian lintasan, ulangi).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
PORT=$1; HZ=$2; SEED=$3; F0=$4; N=$5; X=$6; Y=$7; W=$8; H=$9; OUT=${10}
sleep 4
$D/muat.sh $PORT ronda $SEED $HZ >/dev/null || exit 2
[ -n "$TUNDA" ] && $T/cdp run $D/lambat.js $TUNDA >/dev/null # samakan lintasan antar-build (lihat uji-bocor.sh)
$T/cdp run $D/ukur.js mulai ronda 999999 7200 >/dev/null
$T/cdp run $D/ukur.js maju $F0 >/dev/null
$T/cdp eval '__P.hud(true); 1' >/dev/null
H0=$($T/cdp eval '__U.posHash()')
node $D/klip.mjs $OUT $N $X $Y $W $H >/dev/null
echo "{\"port\":$PORT,\"hz\":$HZ,\"F0\":$F0,\"hpos\":$H0}"
