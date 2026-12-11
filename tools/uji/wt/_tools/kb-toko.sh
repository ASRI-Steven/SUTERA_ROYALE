#!/bin/bash
# kb-toko.sh OUT.jpg id… — Kostum bundel §10 toko.jpg: salinan toko_lembar2.sh (alat lama tidak diubah) dengan berkas antara di
# $G/tmp (bukan mktemp /tmp) dan batas waktu per perintah. Toko tab Karakter: potongan kartu tiap id + panel rincian id terakhir.
# Butuh CDP_API; halaman di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
OUT=$1; shift; D=$G/tmp/toko-$$; mkdir -p $D; L=()
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
TO 20 $T/cdp size 1280 860 >/dev/null
for id in "$@"; do
  TO 60 $T/cdp run $T/toko_kartu.js $id >/dev/null; sleep 1
  TO 20 $T/cdp eval "(() => { const e = document.querySelector('[data-thumb=$id]'); const c = (e.closest('button') || e).getBoundingClientRect(); return [Math.round(c.x), Math.round(c.y), Math.round(c.width), Math.round(c.height)].join(' '); })()" | tr -d '"' > $D/r.txt
  read x y w h < $D/r.txt; TO 20 $T/cdp shot $D/$id.png >/dev/null
  magick $D/$id.png -crop ${w}x${h}+${x}+${y} +repage -resize x300 $D/${id}_c.jpg; L+=($D/${id}_c.jpg)
done
last=${@: -1}
TO 20 $T/cdp eval "(() => { const e = document.querySelector('[data-thumb=$last]'); (e.closest('button') || e).click(); return 1; })()" >/dev/null; sleep 4; TO 20 $T/cdp shot $D/detail.jpg >/dev/null
magick "${L[@]}" +append $D/top.jpg
magick $D/top.jpg \( $D/detail.jpg -resize 1240x \) -background '#111' -append -quality 86 $OUT
TO 20 $T/cdp size 1280 720 >/dev/null; rm -rf $D; echo $OUT
