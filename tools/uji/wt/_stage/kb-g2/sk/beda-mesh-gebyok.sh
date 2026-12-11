#!/bin/bash
# beda-mesh-gebyok.sh <folder> — Zirah Gebyok gerbang dini A: topeng NYATA dari bangun STAGE=mesh (tekstur dummy abu) → px/gebyok.json
# (warna tidak berarti; hanya topeng/IoU untuk sim-gebyok.mjs), 15 pembanding px dipakai ulang dari beda-akhir-piring.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; A=$R/.wt/_shots/2026-12-04/kostum-bundel/dasar/ambang.txt
export CDP_API=9375; O=$1; rm -rf $O; mkdir -p $O/px; cp $G3/beda-akhir-piring/px/*.json $O/px/
IDS="char_batik char_garuda char_gurun char_kabut char_malam char_merahputih char_ondel char_rimba char_samudra char_tenun char_maung char_angklung char_ranger char_layang char_piring char_gebyok"
$T/kb-env.sh muat >/dev/null
AMBANG=$A $T/kb-beda.sh $O "$IDS" > $O/log.txt 2>&1; echo "kb-beda rc=$?"
$T/kb-env.sh park >/dev/null; ls -la $O/px/gebyok.json; echo SELESAI
