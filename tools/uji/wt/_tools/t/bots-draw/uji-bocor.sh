#!/bin/zsh
# uji-bocor.sh <port> <hz> <benih> <F0> <tundaMs|0>  → sidik posisi di F0 (alur sama dengan klip.sh, tanpa potret)
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
sleep 4
$D/muat.sh $1 ronda $3 $2 >/dev/null || exit 2
[ "$5" != "0" ] && $T/cdp run $D/lambat.js $5 >/dev/null
$T/cdp run $D/ukur.js mulai ronda 999999 7200 >/dev/null
$T/cdp run $D/ukur.js maju $4 >/dev/null
echo "{\"port\":$1,\"hz\":$2,\"F0\":$4,\"tunda\":$5,\"hpos\":$($T/cdp eval '__U.posHash()')}"
