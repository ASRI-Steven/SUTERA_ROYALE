#!/bin/zsh
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=9376; D=$T/t/bots-draw
sleep 4; $D/muat.sh $1 ronda 2 120 >/dev/null || exit 2
$T/cdp run $D/lambat.js 0.15 >/dev/null; $T/cdp run $D/ukur.js mulai ronda 999999 7200 >/dev/null; $T/cdp run $D/ukur.js maju 450 >/dev/null
$T/cdp run $D/tembak.js 60
