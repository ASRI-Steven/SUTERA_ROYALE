#!/bin/bash
# gerak_tenun_m3b2.sh — enam filmstrip gerbang §10 untuk kostum berpegas (bash: argumen dipecah benar; zsh tidak memecah "$sc")
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-11-26/kostum-m3b2/gerbang/gerak
ID=${1:-char_tenun}; V=${2:-m1}
for sc in "lari samping 40" "lari belakang 40" "jongkok depan34 45" "tiarap samping 48" "terjun udara 45" "payung belakang 46"; do
  set -- $sc; $T/gerak_sheet.sh $G $ID $V $1 $2 $3 | tail -1
done
