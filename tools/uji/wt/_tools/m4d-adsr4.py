"""m4d-adsr4.py — alat uji Senjata M4d (27 Nov): m4c-adsr4.py + rincian bagian lingkaran r < 4° (derajat dunia) di sekitar garis
bidik ADS yang tertutup view-model, per PITA JARAK (y titik kena di ruang senjata, sumbu laras) dan per node. Memakai rakitan &
sinar pisir-ukur.py (bagian atasnya dijalankan ulang; alat itu sendiri dan m4c-adsr4.py tidak diubah).

  taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P m4d-adsr4.py -t 2 -- \
      --glb <weapons.glb> [--json <weapons.json>] [--kinds dbs,shotgun,lmg] [--r 4] [--step 0.05] [--bands y1,y2]
Pita bawaan (Gada/dbs): popor/tang y < −0,046 · rangka −0,046 ≤ y < 0,118 · laras-manik-tangan y ≥ 0,118 (ruang senjata Blender,
+Y depan). Jenis lain: pita hanya dicetak bila --bands diberikan. Persen pita/node = bagian dari SELURUH lingkaran (kena pertama).
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'pisir-ukur.py')).read()
ns = {'__name__': 'pisir_ukur_lib', '__file__': os.path.join(HERE, 'pisir-ukur.py')}
exec(compile(src[:src.index('\ndef measure(kind):')], 'pisir-ukur.py', 'exec'), ns)
from mathutils import Vector  # noqa: E402

R = float(ns['opt']('--r', 4))
ST = float(ns['opt']('--step', 0.05))
kinds = ns['opt']('--kinds')
kinds = kinds.split(',') if isinstance(kinds, str) else ['shotgun', 'dbs', 'lmg']
bands_opt = ns['opt']('--bands')
BANDS = {'dbs': (-0.046, 0.118)}
base = ns['base']
CLEAR = ns['CLEAR']
for kind in kinds:
    C = ns['Caster'](kind)
    parts = ns['assemble'](kind)
    owner = []  # indeks poligon BVH → nama node (urutan sama dengan build_bvh)
    for o, X in parts:
        owner += [base(o.name)] * len(o.data.polygons)
    bands = tuple(float(v) for v in bands_opt.split(',')) if isinstance(bands_opt, str) else BANDS.get(kind)

    def hit(ax, ay):
        tx, tz = math.tan(ax * ns['D2R']) / C.k, math.tan(ay * ns['D2R']) / C.k
        d = Vector((tx, 1.0, tz)).normalized()
        p = C.eye.copy()
        for _ in range(8):
            loc_, nrm, idx, dist = C.bvh.ray_cast(p, d, 5.0)
            if loc_ is None:
                return None
            if C.mats[idx] not in CLEAR:
                return loc_, idx
            p = loc_ + d * 1e-5
        return None
    n = int(R / ST)
    tot = up = dn = hu = hd = hitn = 0
    per_band, per_node = [0, 0, 0], {}
    for ix in range(-n, n + 1):
        for iy in range(-n, n + 1):
            ax, ay = ix * ST, iy * ST
            if math.hypot(ax, ay) >= R:
                continue
            h = hit(ax, ay)
            tot += 1
            if h is not None:
                hitn += 1
                y = h[0].y
                if bands:
                    per_band[0 if y < bands[0] else 1 if y < bands[1] else 2] += 1
                nd = owner[h[1]] if h[1] < len(owner) else '?'
                per_node[nd] = per_node.get(nd, 0) + 1
            if ay > 0:
                up += 1
                hu += h is not None
            elif ay < 0:
                dn += 1
                hd += h is not None
    pc = lambda v: 100.0 * v / tot
    print('[r4] %-8s r<%.0f°: tertutup %.1f %%  (bawah %.1f %%, atas %.1f %%)  mata y %.4f z %.4f' % (
        ns['NAMES'][kind], R, pc(hitn), 100 * hd / max(1, dn), 100 * hu / max(1, up), C.eye.y, C.eye.z), flush=True)
    if bands:
        print('[r4]   pita: popor/tang (y<%.3f) %.1f %% · rangka %.1f %% · laras-manik-tangan (y≥%.3f) %.1f %%' % (
            bands[0], pc(per_band[0]), pc(per_band[1]), bands[1], pc(per_band[2])), flush=True)
    print('[r4]   node: ' + ' · '.join('%s %.1f %%' % (k, pc(v)) for k, v in sorted(per_node.items(), key=lambda kv: -kv[1])), flush=True)
