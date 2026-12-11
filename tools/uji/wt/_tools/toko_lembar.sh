#!/bin/bash
# toko_lembar.sh OUT.jpg — gerbang §1.8 no. 7: Toko tab Karakter, kartu char_kabut & char_ondel (thumb pra-render baru) + panel rincian
# ondel setelah kartunya diklik. Butuh CDP_API; halaman royale.html di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; D=$(mktemp -d)
$T/cdp size 1280 860 >/dev/null
$T/cdp run $T/toko_kartu.js char_kabut >/dev/null; sleep 1; $T/cdp shot $D/a.jpg >/dev/null
$T/cdp run $T/toko_kartu.js char_ondel >/dev/null; sleep 1; $T/cdp shot $D/b.jpg >/dev/null
$T/cdp eval '(() => { const e = document.querySelector("[data-thumb=char_ondel]"); (e.closest("button") || e).click(); return 1; })()' >/dev/null; sleep 4; $T/cdp shot $D/c.jpg >/dev/null
for k in a b; do magick $D/$k.jpg -crop 620x860+660+0 +repage $D/${k}c.jpg; done
magick $D/ac.jpg $D/bc.jpg +append $D/top.jpg
magick $D/top.jpg \( $D/c.jpg -resize 1240x \) -append -quality 86 $OUT
$T/cdp size 1280 720 >/dev/null; rm -rf $D; echo $OUT
