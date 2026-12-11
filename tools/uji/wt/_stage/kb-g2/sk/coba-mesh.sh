#!/bin/bash
# coba-mesh.sh <sufiks> — Pelayang: bangun STAGE=mesh (tanpa tekstur, tidak dihitung jatah) ke $G3/layang/out, salin GLB + entri varian m1
# ke folder aset worktree (tekstur m1 lama tetap; UV tidak cocok → hanya untuk uji geometri/pegas/slot: kapsul, gerak, hijau), lalu uji.
# Pakai: coba-mesh.sh <sufiks> [langkah: kapsul gerak hijau; bawaan kapsul gerak]
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; T=$R/.wt/_tools; G3=$R/.wt/_stage/kb-g2; S=$R/.wt/_shots/2026-12-04/kostum-bundel/uji
export CDP_API=9375; SUF=$1; shift; ST=" ${@:-kapsul gerak} "; TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
OUT=$G3/layang/out STAGE=mesh TO 580 $T/kb-bangun.sh char_layang m1 $SUF 2>&1 | grep -E "rc=|Traceback|Error|LOD0|tris" | cut -c1-200
A=$W/web/game/assets/costumes/char_layang; O=$G3/layang/out/char_layang
cp $O/m1.glb $A/m1.glb
python3 - $A/costume.json $O/costume.json <<'PY'
import json, sys
A = json.load(open(sys.argv[1])); O = json.load(open(sys.argv[2]))
v = O['variants']['m1']; a = A['variants']['m1']
for k in ('albedo', 'normal', 'orm', 'texBytes'): v[k] = a[k]
A['variants']['m1'] = v; A['far'] = O['far']
json.dump(A, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
print('costume.json digabung (tris', v['tris'], ')')
PY
$T/kb-env.sh muat >/dev/null
case "$ST" in *" hijau "*) IZIN=kepala,leher,pergelangan $R/.wt/_stage/kb-revisi/sk/hijau.sh char_layang m1 $SUF;; esac
case "$ST" in *" kapsul "*)
TO 300 $T/cdp run $T/kb-kapsul.js char_layang m1 > $S/layang-kapsul-m1-$SUF.json
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print('kapsul',d.get('vonis'),{k:(v['maksCm'],v['at']) for k,v in d.get('kelompok',{}).items()},'tanah tiarap',d.get('tanahTiarapCm'),'terburuk',d.get('terburuk',[])[:5]) if 'vonis' in d else print('kapsul',d)" $S/layang-kapsul-m1-$SUF.json
TO 300 $T/cdp run $T/gerak.js metrik char_layang m1 all > $S/layang-gerak-m1-$SUF.json
python3 - $S/layang-gerak-m1-$SUF.json <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
if 'res' not in d: print('gerak', d); sys.exit()
r = {x['sc']: x for x in d['res']}
pen = {k: (r[k].get('penPct'), r[k].get('penMaxPct')) for k in ('diam', 'lari') if k in r}
print('gerak rantai', d['chains'], 'NaN', any(x.get('nan') for x in d['res']), 'ruas%', max(x['lenDevPct'] for x in d['res']), 'getar', r['diam'].get('jitterMm'), 'tenang', r['lari'].get('settleS'), 'kedip', r['lari'].get('flickPerS'), 'pingpong', r['lari'].get('pingPongPerS'), 'tembus diam/lari', pen)
PY
;; esac
$T/kb-env.sh park >/dev/null
