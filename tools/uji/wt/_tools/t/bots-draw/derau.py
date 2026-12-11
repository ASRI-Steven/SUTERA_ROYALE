#!/usr/bin/env python3
# Derau antar-putaran: per putaran drawRata, median blok 600 frame, blok min/maks, dan korelasi blok draw ↔ blok frame
# (blok draw naik bersama blok frame = beban mesin, bukan kode).  derau.py <dir> <label,...>
import json, sys, os, statistics as st
D = sys.argv[1]
for l in sys.argv[2].split(','):
    d = json.load(open(os.path.join(D, l + '.json')))
    bd, bf = d.get('blokDraw') or [], d.get('blokFrame') or []
    r = None
    if len(bd) == len(bf) and len(bd) > 2:
        try: r = st.correlation(bd, bf)
        except Exception: r = None
    print(f"{l:24s} rata {d['drawRata']:.4f} medBlok {st.median(bd):.3f} blok {min(bd):.3f}–{max(bd):.3f} frame {min(bf) if bf else 0:.2f}–{max(bf) if bf else 0:.2f} r(draw,frame) {r if r is None else round(r, 2)}")
