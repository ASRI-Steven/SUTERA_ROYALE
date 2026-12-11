#!/bin/bash
# coba-beda-piring.sh <tag> [cat…] — Penari Piring, uji cepat peramban (tidak dihitung jatah): halaman segar → kb-pose char_piring m1 diam
# (seperti kb-beda.sh) → cat ulang atlas termuat (bagian:<bagian>:<lama>:<baru> = alat/bagian-cat.js; pilih:<bagian,…>:<lama>:<baru>[:ambang]
# = alat/pilih-cat.js) → kb-beda.js → alat/beda-satu.mjs vs px pembanding beda-piring-m1d (14 kostum). Keluaran $G3/coba/beda-cat/<tag>.json
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
TAG=$1; shift; O=$G3/coba/beda-cat; mkdir -p $O
$T/kb-env.sh muat >/dev/null; TO 20 $T/cdp size 1280 720 >/dev/null
TO 60 $T/cdp run $T/kb-pose.js char_piring ${VAR:-m1} diam 0 3.2 pinggul 0.25 '' >/dev/null
for c in "$@"; do IFS=: read -r k a b d e <<< "$c"
  case $k in bagian) echo "cat $c: $(TO 60 $T/cdp run $G3/alat/bagian-cat.js $a $b $d | tr -d '\n')";;
             pilih) echo "cat $c: $(TO 60 $T/cdp run $G3/alat/pilih-cat.js $a $b $d ${e:-0.10} | tr -d '\n')";; esac
done
TO 120 $T/cdp run $T/kb-beda.js > $O/$TAG.json
node $G3/alat/beda-satu.mjs $O/$TAG.json $G3/beda-piring-m1d/px "maung tenun ondel malam batik garuda angklung layang ranger gurun rimba kabut samudra merahputih"
