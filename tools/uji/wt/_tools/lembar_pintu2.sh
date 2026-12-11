#!/bin/zsh
# Lembar kontak Pintu-2 (alat uji lokal, 27 Nov): lembar_pintu2.sh <keluaran.jpg> <id:label> [<id:label> ...]
# Per pintu: pintu_lembar.js (buka, padatkan daun, kamera bebas, garis merah = collider daun, hijau = garis engsel visual) lalu shot;
# digabung dengan magick montage. Butuh CDP_API, halaman pintu2 dimuat + setup.js.
T=${0:A:h}; OUT=$1; shift; L=/private/tmp/claude-642194880/-Users-2403077-Documents-web/75db66c2-e797-4deb-8ca3-283787ca6830/scratchpad/pintu2; F=()
for it in "$@"; do id=${it%%:*}; lb=${it#*:}; f=$L/lembar-$id.jpg
  echo "$id $($T/cdp run $T/pintu_lembar.js $id | tr -d '\n ')"; $T/cdp shot $f >/dev/null; F+=(-label "D$id $lb" $f); done
magick montage $F -tile 2x -geometry 640x360+4+4 -pointsize 22 $OUT && echo "lembar → $OUT"
