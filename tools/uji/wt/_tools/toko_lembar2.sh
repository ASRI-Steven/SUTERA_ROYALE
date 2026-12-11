#!/bin/bash
# toko_lembar2.sh OUT.jpg id… — seperti toko_lembar.sh tetapi daftar kostum bebas (toko_lembar.sh memaku kabut/ondel): Toko tab Karakter,
# potongan kartu tiap id (thumb pra-render) + panel rincian id terakhir setelah kartunya diklik. Butuh CDP_API; halaman di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; shift; D=$(mktemp -d); L=()
$T/cdp size 1280 860 >/dev/null
for id in "$@"; do
  $T/cdp run $T/toko_kartu.js $id >/dev/null; sleep 1
  $T/cdp eval "(() => { const e = document.querySelector('[data-thumb=$id]'); const c = (e.closest('button') || e).getBoundingClientRect(); return [Math.round(c.x), Math.round(c.y), Math.round(c.width), Math.round(c.height)].join(' '); })()" | tr -d '"' > $D/r.txt
  read x y w h < $D/r.txt; $T/cdp shot $D/$id.png >/dev/null
  magick $D/$id.png -crop ${w}x${h}+${x}+${y} +repage -resize x300 $D/${id}_c.jpg; L+=($D/${id}_c.jpg)
done
last=${@: -1}
$T/cdp eval "(() => { const e = document.querySelector('[data-thumb=$last]'); (e.closest('button') || e).click(); return 1; })()" >/dev/null; sleep 4; $T/cdp shot $D/detail.jpg >/dev/null
magick "${L[@]}" +append $D/top.jpg
magick $D/top.jpg \( $D/detail.jpg -resize 1240x \) -background '#111' -append -quality 86 $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo $OUT
