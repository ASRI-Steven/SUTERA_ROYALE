#!/bin/bash
# pasang-mesh-gebyok.sh "<varian…>" — Zirah Gebyok (revisi): salin GLB bangun STAGE=mesh ($G3/piring/out) ke aset worktree + gabung entri varian
# costume.json (rujukan tekstur lama tetap; UV baru → hanya untuk uji geometri/pegas + pratinjau cat-polos). Pulihkan dengan
# cp -p $G3/gebyok/r1/aset/* <aset>/ (aset final putaran pertama).
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; G3=$R/.wt/_stage/kb-g2
A=$W/web/game/assets/costumes/char_gebyok; O=$G3/gebyok/out/char_gebyok
for v in $1; do cp $O/$v.glb $A/$v.glb; done
python3 - $A/costume.json $O/costume.json "$1" <<'PY'
import json, sys
A = json.load(open(sys.argv[1])); O = json.load(open(sys.argv[2]))
for k in sys.argv[3].split():
    v = O['variants'][k]; a = A['variants'][k]
    for f in ('albedo', 'normal', 'orm', 'texBytes'): v[f] = a[f]
    A['variants'][k] = v; print(k, 'tris', v['tris'])
json.dump(A, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
PY
