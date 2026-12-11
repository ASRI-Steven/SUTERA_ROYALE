#!/bin/bash
# pisir-varian-u.sh — alat uji Senjata M4 hotfix pisir (agen senjata-m4): bangun varian takik-U terbuka pisir belakang
# (REAR_STYLE) dari salinan weapons.py sebuah worktree ke folder scratch. Repo tidak diubah.
#   pisir-varian-u.sh <worktree> <outdir> [jenis=dmr]
# Hasil: <outdir>/weapons.glb (hanya <jenis> + tangan + granat, --kinds) untuk ditukar di browser (pisir-tukar.js).
set -e
WT=$1; OUT=$2; K=${3:-dmr}
SRC=$OUT/src; mkdir -p $SRC
cp $WT/tools/blender/weapons.py $WT/tools/blender/gunkit.py $SRC/
python3 - "$SRC/weapons.py" "$K" <<'EOF'
import sys
p, k = sys.argv[1], sys.argv[2]
s = open(p).read()
old = "REAR_STYLE = {}"
assert s.count(old) == 1, 'REAR_STYLE tidak ditemukan'
s = s.replace(old, "REAR_STYLE = {%r: 'u'}" % k, 1)
open(p, 'w').write(s)
EOF
t0=$(date +%s)
OMP_NUM_THREADS=2 taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $SRC/weapons.py -t 2 -- \
  --out $OUT --kinds $K > $OUT/log.txt 2>&1
echo "varian $K: $(( $(date +%s) - t0 )) dtk"; grep "\[wpn\]" $OUT/log.txt | grep -v "tangan kiri" | tail -6
