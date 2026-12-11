#!/bin/bash
# kb-beda.sh OUTDIR "id …" — Kostum bundel §7 uji beda: tiap kostum m1 (pose diam tanpa senjata, panggung kb-pose.js) → kb-beda.js
# (topeng + palet 4 tampak) disimpan OUTDIR/px/<nama>.json (dipakai ulang bila ada, kecuali BARU=1) → kb-beda.mjs → beda-tabel.txt,
# beda.jpg (foto), siluet.jpg (siluet hitam depan + belakang). AMBANG=<ambang.txt> = mode banding (GAGAL/PERINGATAN); tanpa AMBANG =
# mode K0 (tulis ambang dari pasangan kostum lama). Butuh CDP_API; halaman di menu. Berkas antara di OUTDIR (bukan /tmp).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; IDS=$2
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
mkdir -p $OUT/px; TO 20 $T/cdp size 1280 720 >/dev/null
for id in $IDS; do n=${id#char_}
  [ -s $OUT/px/$n.json ] && [ -z "$BARU" ] && continue
  TO 60 $T/cdp run $T/kb-pose.js $id m1 diam 0 3.2 pinggul 0.25 '' >/dev/null
  TO 120 $T/cdp run $T/kb-beda.js > $OUT/px/$n.json
  grep -q '"err"' $OUT/px/$n.json && { echo "$id: $(head -c 300 $OUT/px/$n.json)"; rm -f $OUT/px/$n.json; }
done
node $T/kb-beda.mjs $OUT "$IDS" ${AMBANG:+--ambang $AMBANG}
