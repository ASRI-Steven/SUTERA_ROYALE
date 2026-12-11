#!/bin/bash
# c7b-potret.sh — potret kotak senjata per varian (alat lokal). Butuh halaman uji dengan c7b-uji.js terpasang.
# pakai: CDP_API=9374 c7b-potret.sh <folder> <prefix> <jenis> <skin> <ads true|false> <varian...>
#   varian: main | c7 | now | coba:<id>. Keluaran: <folder>/<prefix>-<varian>.png (layar penuh) + -k.png (kotak senjata)
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
OUT=$1; P=$2; K=$3; S=$4; A=$5; shift 5
mkdir -p "$OUT"
BOX=$($T/cdp eval "(async()=>{ const B=__C7B,H=__H,G=__G; if(!window.__VP){const s=document.createElement('style'); s.textContent='#hud, .h-fps, [class^=h-] { display: none !important; }'; document.head.appendChild(s); window.__VP=1;} await H.theme('$S'); await H.gun('$K'); G.player.st.ads=$A; await H.watch($A?60:12); B.varian('main'); const u=B.ukur(); return B.kotakCss(u.kotak).join(','); })()" | tr -d '"')
IFS=, read -r x y w h <<< "$BOX"
for v in "$@"; do
  n=${v/coba:/}
  $T/cdp eval "__C7B.tampil('$v', __V.t/1000)" > /dev/null
  $T/cdp shot "$OUT/$P-$n.png" > /dev/null
  magick "$OUT/$P-$n.png" -crop "${w}x${h}+${x}+${y}" +repage "$OUT/$P-$n-k.png"
done
$T/cdp eval "__C7B.varian('now')" > /dev/null
echo "$BOX"
