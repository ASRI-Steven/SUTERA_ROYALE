#!/bin/bash
# kb-ukuran.sh [id …] — Kostum bundel §8 ukuran (KB = 1000 B): per kostum per varian GLB / tekstur (albedo+normal+orm) / unduhan saat
# dipakai (costume.json + GLB + 3 tekstur), total folder (4 varian + thumb + json) vs plafon (GLB ≤ 700 KB, tekstur ≤ 550 KB, epik 4 varian
# ≤ 4,4 MB, unduhan ≤ 1,3 MB), dan kumulatif web/game/assets/costumes vs 55 MB + selisih terhadap main (33,3 MB awal alur).
W=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel; D=$W/web/game/assets/costumes
IDS=${@:-$(ls -d $D/char_* | xargs -n1 basename)}
python3 - "$D" $IDS <<'PY'
import os,sys,json
D=sys.argv[1]; ids=sys.argv[2:]
sz=lambda p: os.path.getsize(p) if os.path.exists(p) else 0
tot_all=sum(sz(os.path.join(dp,f)) for dp,_,fs in os.walk(D) for f in fs)
for i in ids:
    d=os.path.join(D,i)
    if not os.path.isdir(d): print(i,'tidak ada'); continue
    J=json.load(open(os.path.join(d,'costume.json')))
    folder=sum(sz(os.path.join(d,f)) for f in os.listdir(d))
    print(f"{i}: folder {folder/1e6:.2f} MB {'LULUS' if folder<=4.4e6 else 'GAGAL'} (epik ≤ 4,4)")
    for v,x in J['variants'].items():
        g=sz(os.path.join(d,x['glb'])); t=sum(sz(os.path.join(d,x[k])) for k in ('albedo','normal','orm')); u=g+t+sz(os.path.join(d,'costume.json'))
        ok='LULUS' if g<=700e3 and t<=550e3 and u<=1.3e6 else 'GAGAL'
        print(f"  {v}: LOD0 {x['tris'][0]} LOD1 {x['tris'][1]} · GLB {g/1e3:.1f} KB · tekstur {t/1e3:.1f} KB · unduhan {u/1e6:.3f} MB · {ok}")
print(f"kumulatif costumes/: {tot_all/1e6:.2f} MB (plafon 55) · selisih vs awal alur 33,3 MB: {tot_all/1e6-33.3:+.2f} MB")
PY
