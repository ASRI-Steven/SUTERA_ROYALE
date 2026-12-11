#!/bin/bash
# gerbang dini A sungguhan (sesudah bangun m1): uji beda 12 kostum terkirim (px akhir Piring dipakai ulang, termasuk ranger + layang + piring) + char_gebyok (px baru) → tabel +
# nilai aturan integrator (GAGAL bila D < D min atau ((1−IoU) < 0,12 dan ΔE < 11,8)) + tanda dini ((1−IoU) < 0,125 dan ΔE < 16,5).
# Pakai: dini-gebyok.sh <sufiks>
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; A=$R/.wt/_shots/2026-12-04/kostum-bundel/dasar/ambang.txt
export CDP_API=9375; SUF=$1; O=$G3/beda-gebyok-$SUF; mkdir -p $O/px
OLD="char_batik char_garuda char_gurun char_kabut char_malam char_merahputih char_ondel char_rimba char_samudra char_tenun char_maung char_angklung char_ranger char_layang char_piring"
cp -n $G3/beda-akhir-piring/px/*.json $O/px/ 2>/dev/null
rm -f $O/px/gebyok.json
$T/kb-env.sh muat >/dev/null
AMBANG=$A $T/kb-beda.sh $O "$OLD char_gebyok" > $O/log.txt 2>&1
python3 $R/.wt/_stage/kb-revisi/sk/nilai-beda.py $O/beda-tabel.txt "gebyok" > $O/nilai.txt
python3 - $O/beda-tabel.txt >> $O/nilai.txt <<'PY'
import sys,re
V=['depan','samping','belakang','laga']; n=0
for l in open(sys.argv[1]).read().splitlines():
    m=re.match(r'^(\S+)↔(\S+)\s+(.*)$',l)
    if not m or 'gebyok' not in (m.group(1),m.group(2)): continue
    cells=re.findall(r'([\d.]+)/([\d.]+)/([\d.]+)',m.group(3))
    s=[f"{v} {a}/{b}/{c}" + (' <dini' if float(a)<0.125 and float(b)<16.5 else '') for v,(a,b,c) in zip(V,cells)]
    print(f"{m.group(1)}↔{m.group(2)}: "+' · '.join(s)); n+=sum(float(a)<0.125 and float(b)<16.5 for a,b,c in cells)
print('di bawah sasaran dini (1−IoU < 0,125 dan ΔE < 16,5):', n)
PY
cat $O/nilai.txt
$T/kb-env.sh park >/dev/null
