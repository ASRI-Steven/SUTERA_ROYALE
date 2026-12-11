#!/bin/bash
# gripsheet.sh OUT.jpg COLS "kind:view:pose:variant ..." — lembar kontak close-up pegangan (CDP_API harus di-set)
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; C=$2; shift 2; D=$(mktemp -d); i=0; L=()
for spec in $@; do IFS=: read k v p var <<< "$spec"; $T/cdp run $T/gripshot.js $k $v ${p:-siaga} ${var:-m1} >/dev/null; f=$D/$(printf %02d $i).jpg; $T/cdp shot $f >/dev/null; magick $f -gravity South -fill white -undercolor '#0009' -pointsize 26 -annotate +0+8 "$k $v ${p:-siaga} ${var:-m1}" $f; L+=($f); i=$((i+1)); done
magick montage "${L[@]}" -tile ${C}x -geometry 640x360+3+3 $OUT; rm -rf $D
