#!/bin/bash
# buta-piring.sh <sufiks> — lembar baca buta Penari Piring (kb-buta-mf.sh, m1 + f1: kepala/dada lobi depan & belakang + kepala/punggung laga)
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
$T/kb-env.sh muat >/dev/null
VARS="m1 f1" perl -e 'alarm shift; exec @ARGV' 900 $G3/sk/kb-buta-mf.sh $G3/lihat/buta-piring-$1.jpg char_piring
$T/kb-env.sh park >/dev/null
