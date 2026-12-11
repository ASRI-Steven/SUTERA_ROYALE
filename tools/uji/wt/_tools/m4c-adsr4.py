"""m4c-adsr4.py — alat uji Senjata M4c (agen senjata-m4, 26–27 Nov): bagian lingkaran r < 4° (derajat dunia) di sekitar garis
bidik ADS yang tertutup view-model (kriteria C5 rancangan 2026-11-26 senjata-m4bc). Memakai rakitan & sinar pisir-ukur.py
(kode bagian atasnya dijalankan ulang; alat itu sendiri tidak diubah).

  taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P m4c-adsr4.py -t 2 -- \
      --glb <weapons.glb> [--json <weapons.json>] [--kinds shotgun,dbs,lmg] [--r 4] [--step 0.05]
Cetak per jenis: tertutup % (seluruh lingkaran), setengah bawah %, setengah atas %.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'pisir-ukur.py')).read()
ns = {'__name__': 'pisir_ukur_lib', '__file__': os.path.join(HERE, 'pisir-ukur.py')}
exec(compile(src[:src.index('\ndef measure(kind):')], 'pisir-ukur.py', 'exec'), ns)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
R = float(ns['opt']('--r', 4))
ST = float(ns['opt']('--step', 0.05))
kinds = ns['opt']('--kinds')
kinds = kinds.split(',') if isinstance(kinds, str) else ['shotgun', 'dbs', 'lmg']
for kind in kinds:
    C = ns['Caster'](kind)
    n = int(R / ST)
    tot = up = dn = hu = hd = hit = 0
    for ix in range(-n, n + 1):
        for iy in range(-n, n + 1):
            ax, ay = ix * ST, iy * ST
            if math.hypot(ax, ay) >= R:
                continue
            h = C.hit_w(ax, ay) is not None
            tot += 1
            hit += h
            if ay > 0:
                up += 1
                hu += h
            elif ay < 0:
                dn += 1
                hd += h
    print('[r4] %-8s r<%.0f°: tertutup %.1f %%  (bawah %.1f %%, atas %.1f %%)' % (ns['NAMES'][kind], R, 100 * hit / tot, 100 * hd / max(1, dn), 100 * hu / max(1, up)), flush=True)
