#!/bin/bash
# kobra-m4c.sh — alat uji Senjata M4a (agen senjata-m4): bangun kandidat Kobra M4c (kobra-m4c.py) dari salinan weapons.py
# sebuah worktree ke folder scratch. Repo tidak diubah.   kobra-m4c.sh <worktree> <outdir> [opsi weapons.py tambahan…]
set -e
WT=$1; OUT=$2; shift 2
SRC=$OUT/src; mkdir -p $SRC
cp $WT/tools/blender/weapons.py $WT/tools/blender/gunkit.py $SRC/
python3 - "$SRC/weapons.py" "$(dirname $0)/kobra-m4c.py" <<'PY'
import sys
p, k = sys.argv[1], sys.argv[2]
s = open(p).read()
f = open(k).read()
f = f[f.index('def build_revolver_m4c'):]
anchor = "BUILD = {'pistol': build_pistol"
assert s.count(anchor) == 1
s = s.replace(anchor, f + '\n\n' + anchor, 1)
old = "'revolver': build_revolver,"
assert s.count(old) == 1
s = s.replace(old, "'revolver': build_revolver_m4c,", 1)
open(p, 'w').write(s)
PY
t0=$(date +%s)
OMP_NUM_THREADS=2 taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $SRC/weapons.py -t 2 -- \
  --out $OUT --kinds revolver "$@" > $OUT/log.txt 2>&1
echo "Kobra M4c: $(( $(date +%s) - t0 )) dtk"; grep "\[wpn\]" $OUT/log.txt | grep -v "tangan" | tail -5; grep -i "traceback\|error" $OUT/log.txt | head -3
