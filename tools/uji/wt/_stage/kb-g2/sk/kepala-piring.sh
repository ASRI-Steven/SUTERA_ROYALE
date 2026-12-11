#!/bin/bash
# kepala-piring.sh OUT.jpg "<varian…>" — Penari Piring, pratinjau potongan kepala (tidak dihitung jatah, bukan baca buta): seperti
# kb-buta-mf.sh (kepala lobi depan/belakang 64 px + kepala & punggung laga, × 4 tanpa penghalus) dengan aset yang sedang ada di worktree;
# CAT='<json>' = cat-polos.js (GLB STAGE=mesh: atlas lama tidak cocok → warna datar per bagian). Butuh serve/cdpd 8875/9375.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
OUT=$1; VS=${2:-f1}; D=$G3/coba/kepala/tmp-$$; mkdir -p $D; L=()
crop() { magick $1 -crop ${4}x${5}+$(( $2 - $4/2 ))+$(( $3 - $5/2 )) +repage -filter point -resize 400% -background '#222' -gravity center -extent $(( $4*4 ))x$(( $5*4 )) $6; }
cat_() { [ -n "$CAT" ] && TO 60 $T/cdp run $G3/alat/cat-polos.js "$CAT" >/dev/null; }
$T/kb-env.sh muat >/dev/null; TO 20 $T/cdp size 1280 720 >/dev/null
for v in $VS; do
  for az in 0 180; do
    TO 60 $T/cdp run $T/kb-pose.js char_piring $v siaga $az 4.0 1.0 0.34 ar >/dev/null; cat_; sleep 0.5; TO 20 $T/cdp shot $D/l_$az.png >/dev/null
    read hx hy < <(TO 20 $T/cdp run $T/kb-proj.js lobi | python3 -c "import json,sys; d=json.load(sys.stdin); print(*d['kepala'])")
    crop $D/l_$az.png $hx $hy 64 64 $D/${v}_l_${az}.png; L+=($D/${v}_l_${az}.png)
  done
  TO 60 $T/cdp run $T/kb-pose.js char_piring $v siaga 0 3.2 pinggul 0.25 ar >/dev/null; cat_; sleep 0.5; TO 60 $T/cdp run $T/kb-laga-foto.js 0 0 >/dev/null
  TO 30 $T/cdp eval 'window.__KBL' | sed 's/^data:image\/jpeg;base64,//' | base64 -d > $D/g.jpg
  read hx hy cx cy < <(TO 20 $T/cdp run $T/kb-proj.js laga | python3 -c "import json,sys; d=json.load(sys.stdin); print(*d['kepala'], *d['dada'])")
  crop $D/g.jpg $hx $hy 90 90 $D/${v}_g_kepala.png; L+=($D/${v}_g_kepala.png)
  crop $D/g.jpg $cx $((cy + 20)) 120 140 $D/${v}_g_punggung.png; L+=($D/${v}_g_punggung.png)
done
magick montage "${L[@]}" -tile 4x -geometry 300x300+4+4 -background '#222' -quality 88 $OUT
rm -rf $D; $T/kb-env.sh park >/dev/null; echo "$OUT ${#L[@]}"
