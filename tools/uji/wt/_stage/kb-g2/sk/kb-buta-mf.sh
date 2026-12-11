#!/bin/bash
# kb-buta-mf.sh OUT.jpg skin (VARS="m1 f1": salinan kb-buta-m1.sh dengan varian dari env; Penari Piring: tutup kepala beda per varian) — Kostum bundel §8 baca-buta: potongan kepala, dada (depan), punggung pada skala piksel SEBENARNYA — kamera
# lobi anggota (1280×720, 4,0 m, fov 34 lobi) dan kamera laga (kb-laga-foto.js, 1280×720, fov 75) — diperbesar 4× tanpa penghalus
# (-filter point), m1 dan f1, TANPA label/teks → OUT.jpg untuk pembaca buta. Butuh CDP_API; halaman di menu (Ultra). Antara di $G/tmp.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
OUT=$1; SK=$2; D=$G/tmp/buta-$$; mkdir -p $D; L=()
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
crop() { # crop <src> <cx> <cy> <w> <h> <dst>
  magick $1 -crop ${4}x${5}+$(( $2 - $4/2 ))+$(( $3 - $5/2 )) +repage -filter point -resize 400% -background '#222' -gravity center -extent $(( $4*4 ))x$(( $5*4 )) $6; }
TO 20 $T/cdp size 1280 720 >/dev/null
for v in ${VARS:-m1}; do
  for az in 0 180; do
    TO 60 $T/cdp run $T/kb-pose.js $SK $v siaga $az 4.0 1.0 0.34 ar >/dev/null; TO 20 $T/cdp shot $D/l_$az.png >/dev/null
    read hx hy cx cy < <(TO 20 $T/cdp run $T/kb-proj.js lobi | python3 -c "import json,sys; d=json.load(sys.stdin); print(*d['kepala'], *d['dada'])")
    crop $D/l_$az.png $hx $hy 64 64 $D/${v}_l_${az}_kepala.png; L+=($D/${v}_l_${az}_kepala.png)
    crop $D/l_$az.png $cx $((cy + 10)) 90 90 $D/${v}_l_${az}_dada.png; L+=($D/${v}_l_${az}_dada.png)
  done
  TO 60 $T/cdp run $T/kb-pose.js $SK $v siaga 0 3.2 pinggul 0.25 ar >/dev/null; TO 60 $T/cdp run $T/kb-laga-foto.js 0 0 >/dev/null
  TO 30 $T/cdp eval 'window.__KBL' | sed 's/^data:image\/jpeg;base64,//' | base64 -d > $D/g.jpg
  read hx hy cx cy < <(TO 20 $T/cdp run $T/kb-proj.js laga | python3 -c "import json,sys; d=json.load(sys.stdin); print(*d['kepala'], *d['dada'])")
  crop $D/g.jpg $hx $hy 90 90 $D/${v}_g_kepala.png; L+=($D/${v}_g_kepala.png)
  crop $D/g.jpg $cx $((cy + 20)) 120 140 $D/${v}_g_punggung.png; L+=($D/${v}_g_punggung.png)
done
magick montage "${L[@]}" -tile 6x -geometry 360x360+4+4 -background '#222' -quality 88 $OUT
rm -rf $D; echo "$OUT ${#L[@]}"
