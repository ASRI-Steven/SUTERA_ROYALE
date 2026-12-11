#!/bin/bash
# revisi Pelayang: folder $G3/beda-akhir-rev-layang (bukan beda-akhir bersama). uji beda kumulatif akhir G2 (BARU=1, semua px dihitung ulang): 12 kostum terkirim + kostum G2 yang lulus + <id baru> → gerbang2/
# beda-tabel.txt, beda.jpg, siluet.jpg, beda-panel/ + nilai aturan integrator. Pakai: beda-akhir.sh "<id G2 baru…>"
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; S2=$R/.wt/_shots/2026-12-04/kostum-bundel/gerbang2; A=$R/.wt/_shots/2026-12-04/kostum-bundel/dasar/ambang.txt
export CDP_API=9375; NEW=$1; O=$G3/beda-akhir-rev-layang; rm -rf $O; mkdir -p $O $S2
IDS="char_batik char_garuda char_gurun char_kabut char_malam char_merahputih char_ondel char_rimba char_samudra char_tenun char_maung char_angklung $NEW"
$T/kb-env.sh muat >/dev/null
BARU=1 AMBANG=$A $T/kb-beda.sh $O "$IDS" > $O/log.txt 2>&1; echo "kb-beda rc=$?"
for f in beda-tabel.txt beda.jpg siluet.jpg; do [ -f $O/$f ] && cp $O/$f $S2/; done
mkdir -p $S2/beda-panel; rm -f $S2/beda-panel/*; cp $O/panel-*.jpg $S2/beda-panel/ 2>/dev/null
python3 $R/.wt/_stage/kb-revisi/sk/nilai-beda.py $O/beda-tabel.txt "$(echo $NEW | sed 's/char_//g')" > $O/nilai.txt; cp $O/nilai.txt $S2/beda-nilai.txt; cat $O/nilai.txt
$T/kb-env.sh park >/dev/null
echo SELESAI
