#!/bin/bash
# buta-layang.sh <sufiks> — lembar baca buta Pelayang (kb-buta-m1.sh: kepala/dada lobi depan & belakang + kepala/punggung laga, m1)
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; export CDP_API=9375
$T/kb-env.sh muat >/dev/null
perl -e 'alarm shift; exec @ARGV' 600 $G3/sk/kb-buta-m1.sh $G3/lihat/buta-layang-$1.jpg char_layang
$T/kb-env.sh park >/dev/null
