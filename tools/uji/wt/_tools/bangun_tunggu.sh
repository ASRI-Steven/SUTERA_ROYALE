#!/bin/bash
# bangun_tunggu.sh … — bangun_m3b2.sh, tetapi menunggu (cek tiap 10 dtk) selama Blender alur lain jalan
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
while true; do out=$($T/bangun_m3b2.sh "$@"); [ $? -eq 3 ] || break; sleep 10; done; echo "$out"
