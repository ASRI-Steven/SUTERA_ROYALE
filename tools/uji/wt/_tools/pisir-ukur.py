"""pisir-ukur.py — alat uji Senjata M4 hotfix pisir (agen senjata-m4). Ukur garis bidik ADS dari weapons.glb, tanpa browser.

  taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P pisir-ukur.py -t 2 -- \
      --glb <weapons.glb> [--json <weapons.json>] [--out <hasil.json>] [--kinds smg,dmr] [--label teks]

Metode: impor GLB, rakit view-model seperti runtime (badan + magasin + bagian bergerak + BUIS tegak / optik bawaan di titik
pasang + fp_hand_r + fp_hand_l_<jenis> di <jenis>_guard), titik mata ADS = <jenis>_sight − ironD (bawaan 0,46) di sumbu laras,
atau opt_<id>_eye − relief untuk optik bawaan (Garuda rds, Petir holo). Kamera view-model 54° vertikal, 16:9; sudut dunia =
sudut VM × k, k = tan(fovAds/2)/tan 27°. Sinar (BVH) menembus bahan 'lens' dan 'glass' (transparan di runtime).

Kriteria (derajat dunia, rancangan .wt/_plans/2026-11-25/senjata-m4.md §0.5):
  K1 sinar pusat layar tidak mengenai view-model
  K2 setengah-atas r<1° tertutup 0 %; r<2° ≤ 20 %                                 (BUIS)
  K3 lebar pejera depan 0,12–0,25° (pindai mendatar 0,1° di bawah garis bidik); tidak ada bagian pejera depan (benda lebih
     jauh dari daun belakang) di setengah-atas r<2°                                (BUIS)
  K4 sasaran 0,5 × 1,7 m dibidik di dada (1,3 m) pada 25/50 m: bagian di atas garis bidik terlihat ≥ 90 %, kepala 100 %
  K5 optik 1×: r<2,5° tertutup 0 % (selain lensa)
  K6 view-model menutup ≤ 12 % layar (grid 480×270 = tiap 4 piksel 1920×1080)
Juga dicetak per node: segitiga + bbox (untuk K8, dibandingkan oleh pisir-banding.py).
"""
import bpy
import json
import math
import os
import re
import sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def opt(name, default=None):
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith('--') else True
    return default


GLB = os.path.abspath(opt('--glb'))
JSN = os.path.abspath(opt('--json', os.path.join(os.path.dirname(GLB), 'weapons.json')))
OUT = opt('--out')
LABEL = opt('--label', os.path.basename(os.path.dirname(GLB)))
D2R = math.pi / 180
TAN27 = math.tan(27 * D2R)
ASP = 16 / 9
FOV_ADS = {'pistol': 62, 'smg': 60, 'ar': 52, 'shotgun': 60, 'dmr': 55, 'sniper': 55, 'lmg': 54, 'revolver': 60, 'burst': 52, 'pdw': 62, 'dbs': 62}
NAMES = {'pistol': 'P9', 'smg': 'Kilat', 'ar': 'Garuda', 'shotgun': 'Badai', 'dmr': 'Elang', 'sniper': 'Rajawali', 'lmg': 'Gempa',
         'revolver': 'Kobra', 'burst': 'Petir', 'pdw': 'Lebah', 'dbs': 'Gada'}
OPTIC_DEFAULT = {'ar': 'rds', 'burst': 'holo'}
HAND_L_OF = {'revolver': 'pistol'}
IRON_D = 0.46
CLEAR = {'lens', 'glass'}
BUIS = ('smg', 'pdw', 'dmr', 'sniper', 'lmg')
kinds_opt = opt('--kinds')
KINDS = kinds_opt.split(',') if isinstance(kinds_opt, str) else list(FOV_ADS)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
bpy.context.view_layer.update()
meta = json.load(open(JSN)) if os.path.exists(JSN) else {'weapons': [], 'optics': {}}
WM = {w['kind']: w for w in meta.get('weapons', [])}
base = lambda n: re.sub(r'\.\d{3}$', '', n)
OB = {base(o.name): o for o in bpy.data.objects}


def node_stats():
    out = {}
    for n, o in sorted(OB.items()):
        if o.type != 'MESH':
            out[n] = dict(type=o.type.lower(), loc=[round(c, 5) for c in o.matrix_world.translation])
            continue
        me = o.data
        M = o.matrix_world
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        if me.vertices:
            P = [M @ v.co for v in me.vertices]
            lo = [min(p[i] for p in P) for i in range(3)]
            hi = [max(p[i] for p in P) for i in range(3)]
        else:
            lo = hi = [0, 0, 0]
        out[n] = dict(type='mesh', tris=tris, lo=[round(c, 5) for c in lo], hi=[round(c, 5) for c in hi])
    return out


def loc(n):
    o = OB.get(n)
    return o.matrix_world.translation.copy() if o else None


def assemble(kind):
    """[(obj, extra matrix)] seperti view-model runtime (pose diam)."""
    oid = OPTIC_DEFAULT.get(kind)
    parts = []
    for n, o in OB.items():
        if o.type != 'MESH':
            continue
        if not (n == kind or n.startswith(kind + '_')):
            continue
        if re.search(r'_lod\d$', n) or n.endswith('_buis_dn') or (oid and n.endswith('_buis_up')):
            continue
        parts.append((o, Matrix.Identity(4)))
    if oid:
        mount = loc(kind + '_optic')
        for n in ('opt_' + oid, 'opt_' + oid + '_ring'):
            if n in OB and OB[n].type == 'MESH':
                parts.append((OB[n], Matrix.Translation(mount)))
    if 'fp_hand_r' in OB:
        parts.append((OB['fp_hand_r'], Matrix.Identity(4)))
    hl = OB.get('fp_hand_l_' + HAND_L_OF.get(kind, kind))
    g = loc(kind + '_guard')
    if hl and g is not None:
        parts.append((hl, Matrix.Translation(g - hl.matrix_world.translation)))
    return parts


def build_bvh(parts):
    V, P, MATS = [], [], []
    for o, X in parts:
        me = o.data
        M = X @ o.matrix_world
        names = [base(m.name) if m else '' for m in me.materials]
        o0 = len(V)
        V += [M @ v.co for v in me.vertices]
        for p in me.polygons:
            P.append(tuple(i + o0 for i in p.vertices))
            MATS.append(names[p.material_index] if names else '')
    return BVHTree.FromPolygons(V, P, all_triangles=False, epsilon=0.0), MATS


def eye_of(kind):
    w = WM.get(kind, {})
    oid = OPTIC_DEFAULT.get(kind)
    if oid:
        om = meta.get('optics', {}).get(oid, {})
        E = loc(kind + '_optic') + loc('opt_' + oid + '_eye')
        D = om.get('relief') or 0.16
    else:
        E = loc(kind + '_sight')
        D = w.get('ironD') or IRON_D
    return E - Vector((0, D, 0)), E, D


class Caster:
    def __init__(self, kind):
        self.kind = kind
        self.bvh, self.mats = build_bvh(assemble(kind))
        self.eye, self.E, self.D = eye_of(kind)
        self.k = math.tan(FOV_ADS[kind] / 2 * D2R) / TAN27

    def hit_vm(self, tx, tz):
        """Sinar VM dengan tangen (tx, tz) → (jarak di sumbu laras, material) atau None."""
        d = Vector((tx, 1.0, tz)).normalized()
        p = self.eye.copy()
        acc = 0.0
        for _ in range(8):
            loc_, nrm, idx, dist = self.bvh.ray_cast(p, d, 5.0)
            if loc_ is None:
                return None
            acc += dist
            if self.mats[idx] not in CLEAR:
                return (acc * d.y, self.mats[idx])
            p = loc_ + d * 1e-5
        return None

    def hit_w(self, ax, ay):
        """Sudut dunia (derajat, x kanan, y atas)."""
        return self.hit_vm(math.tan(ax * D2R) / self.k, math.tan(ay * D2R) / self.k)

    def hit_t(self, X, Y, dist):
        """Titik sasaran (X, Y) meter relatif garis bidik pada jarak dist."""
        return self.hit_vm(X / dist / self.k, Y / dist / self.k)


def frac(hits):
    return 100.0 * sum(1 for h in hits if h) / max(1, len(hits))


def measure(kind):
    C = Caster(kind)
    r = dict(kind=kind, name=NAMES[kind], D=round(C.D, 4), k=round(C.k, 4), fovAds=FOV_ADS[kind])
    # K1: sinar pusat; juga jarak sudut piksel VM pertama di bawah pusat (pindai turun)
    r['K1_center_hit'] = C.hit_w(0, 0) is not None
    clr = None
    for i in range(1, 400):
        if C.hit_w(0, -i * 0.0025):
            clr = i * 0.0025
            break
    r['K1_clear_below_deg'] = clr
    # K2: setengah-atas
    h1, h2, front_up = [], [], 0
    st = 0.02
    n = int(2 / st)
    for ix in range(-n, n + 1):
        for iy in range(1, n + 1):
            ax, ay = ix * st, iy * st - st / 2
            rr = math.hypot(ax, ay)
            if rr >= 2:
                continue
            h = C.hit_w(ax, ay)
            h2.append(h)
            if rr < 1:
                h1.append(h)
            if h and h[0] > C.D + 0.03:
                front_up += 1
    r['K2_up1_pct'] = round(frac(h1), 2)
    r['K2_up2_pct'] = round(frac(h2), 2)
    r['K3_front_above_samples'] = front_up
    # K3: lebar pejera depan (pindai mendatar 0,1° di bawah garis bidik, hanya benda lebih jauh dari daun belakang)
    xs = [i * 0.0025 for i in range(-400, 401)]
    hx = [C.hit_w(x, -0.1) for x in xs]
    far = [bool(h and h[0] > C.D + 0.03) for h in hx]
    i0 = 400
    if far[i0]:
        a = b = i0
        while a > 0 and far[a - 1]:
            a -= 1
        while b < len(xs) - 1 and far[b + 1]:
            b += 1
        r['K3_post_deg'] = round(xs[b] - xs[a] + 0.0025, 4)
        r['K3_post_dist'] = round(hx[i0][0], 3)
    else:
        r['K3_post_deg'] = None
        r['K3_post_dist'] = None
    # K4: sasaran 0,5 × 1,7 m, dada 1,3 m di garis bidik
    for dist in (25, 50):
        up = [C.hit_t(-0.25 + (i + 0.5) * 0.01, (j + 0.5) * 0.01, dist) for i in range(50) for j in range(40)]
        head = [C.hit_t(-0.11 + (i + 0.5) * 0.01, 0.15 + (j + 0.5) * 0.01, dist) for i in range(22) for j in range(25)]
        body = [C.hit_t(-0.25 + (i + 0.5) * 0.02, -1.30 + (j + 0.5) * 0.02, dist) for i in range(25) for j in range(85)]
        r['K4_%d_up_vis' % dist] = round(100 - frac(up), 1)
        r['K4_%d_head_vis' % dist] = round(100 - frac(head), 1)
        r['K4_%d_body_vis' % dist] = round(100 - frac(body), 1)
    # K5: optik 1× r < 2,5°
    if OPTIC_DEFAULT.get(kind):
        h5 = []
        st = 0.025
        n = int(2.5 / st)
        for ix in range(-n, n + 1):
            for iy in range(-n, n + 1):
                ax, ay = ix * st, iy * st
                if math.hypot(ax, ay) < 2.5:
                    h5.append(C.hit_w(ax, ay))
        r['K5_r25_pct'] = round(frac(h5), 3)
    # K6: cakupan layar (grid 480×270)
    cov = 0
    W, H = 480, 270
    for j in range(H):
        tz = (1 - 2 * (j + 0.5) / H) * TAN27
        for i in range(W):
            tx = (2 * (i + 0.5) / W - 1) * TAN27 * ASP
            if C.hit_vm(tx, tz):
                cov += 1
    r['K6_screen_pct'] = round(100.0 * cov / (W * H), 2)
    return r


res = dict(label=LABEL, glb=GLB, version=meta.get('version'), nodes=node_stats(), kinds={})
print('[ukur] %s  v%s  %s' % (LABEL, meta.get('version'), GLB), flush=True)
hdr = '%-9s %5s %5s | %-5s %6s | %6s %6s %3s | %6s | %5s %5s %5s | %5s %5s %5s | %6s | %6s' % (
    'senjata', 'D', 'k', 'K1', 'clr°', 'K2<1', 'K2<2', 'dpn', 'K3°', '25at', '25kp', '25bd', '50at', '50kp', '50bd', 'K5', 'K6%')
print(hdr, flush=True)
for kind in KINDS:
    m = measure(kind)
    res['kinds'][kind] = m
    print('%-9s %5.3f %5.3f | %-5s %6s | %6.2f %6.2f %3d | %6s | %5.1f %5.1f %5.1f | %5.1f %5.1f %5.1f | %6s | %6.2f' % (
        m['name'], m['D'], m['k'], 'kena' if m['K1_center_hit'] else 'bebas', '%.4f' % m['K1_clear_below_deg'] if m['K1_clear_below_deg'] else '-',
        m['K2_up1_pct'], m['K2_up2_pct'], m['K3_front_above_samples'], '%.3f' % m['K3_post_deg'] if m['K3_post_deg'] else '-',
        m['K4_25_up_vis'], m['K4_25_head_vis'], m['K4_25_body_vis'], m['K4_50_up_vis'], m['K4_50_head_vis'], m['K4_50_body_vis'],
        '%.3f' % m['K5_r25_pct'] if 'K5_r25_pct' in m else '-', m['K6_screen_pct']), flush=True)
if OUT and OUT is not True:
    with open(OUT, 'w') as f:
        json.dump(res, f, indent=1)
    print('[ukur] tulis', OUT, flush=True)
