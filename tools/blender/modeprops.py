"""Sutera Royale: properti mode (Sabotase Gardu, Ronda Malam) — Blender headless, satu mesh per node, warna verteks.

Jalankan dari root proyek:
  taskpolicy -b nice -n 19 /opt/homebrew/bin/blender -b --factory-startup -P tools/blender/modeprops.py -t 2 -- [opsi]

Opsi:
  --no-export      lewati ekspor GLB + JSON
  --shots          render pratinjau Cycles preview/modes/modeprops.png (jajaran + dekat Pengacau)
  --samples N      sampel Cycles (default 96)
  --out DIR        folder keluaran GLB/JSON (default web/game/assets/modes)

Kontrak (web/game/assets/modes/modeprops.glb):
  - glTF +Y atas, ukuran nyata (m); origin di tengah bawah benda (y = 0 menyentuh tanah); muka depan ke +Z glTF
    (Blender −Y), jadi benda menghadap pemain yang berdiri di +Z.
  - Satu mesh per node, warna verteks COLOR_0 (linear), satu material polos 'vc' (tanpa tekstur).
  - pengacau (≤ 1.500 segitiga) + pengacau_lod1 (≤ 200): koper pemancar terbuka, dua antena lipat, lampu indikator.
  - gardu_kabinet (≤ 1.200): kabinet panel jalan setinggi 1,6 m di atas umpak beton.
  - kentongan (≤ 800): kentongan bambu tergantung pada tiang kayu berlengan (Pos Ronda).
  - palang (≤ 60): bilah papan 1,8 m (palang pintu; diinstans).
  - modeprops.json: per benda tris, size [lebar X, tinggi Y, dalam Z], dan titik bantu dalam ruang glTF
    (lampu Pengacau untuk kedip, titik pukul kentongan).
Rancangan sendiri: ungu-emas kawasan, tanpa logo, merek, atau tulisan.
"""
import bpy
import bmesh
import json
import math
import os
import sys
import time
import warnings
from mathutils import Matrix, Vector

warnings.filterwarnings('ignore', category=DeprecationWarning)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def opt(name, default=None):
    if name in argv:
        i = argv.index(name)
        if i + 1 < len(argv) and not argv[i + 1].startswith('--'):
            return argv[i + 1]
        return True
    return default


HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.abspath(opt('--out', os.path.join(ROOT, 'web', 'game', 'assets', 'modes')))
PREV = os.path.abspath(os.path.join(ROOT, 'preview', 'modes'))
SAMPLES = int(opt('--samples', 96))
pi = math.pi
D2R = pi / 180
# palet kawasan
UNGU, UNGU_TUA, UNGU_GELAP, UNGU_KUSAM = '#503EBA', '#3D3782', '#2a2550', '#4a4486'
EMAS, EMAS_TUA = '#D29F52', '#a87a35'
LIMIT = {'pengacau': 1500, 'pengacau_lod1': 200, 'gardu_kabinet': 1200, 'kentongan': 800, 'palang': 60}


def log(*a):
    print('[modeprops]', *a, flush=True)


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def Rx(d):
    return Matrix.Rotation(d * D2R, 4, 'X')


def Ry(d):
    return Matrix.Rotation(d * D2R, 4, 'Y')


def Rz(d):
    return Matrix.Rotation(d * D2R, 4, 'Z')


def about_x(deg, y, z):
    """Putar sekitar garis sejajar X yang melewati (y, z) — engsel tutup koper."""
    return T(0, y, z) @ Rx(deg) @ T(0, -y, -z)


# ---------------------------------------------------------------- mesh berwarna (satu warna per face; pola props.py)
class VM:
    def __init__(self):
        self.bm = bmesh.new()
        self.layer = self.bm.faces.layers.int.new('ci')
        self.pal = []

    def ci(self, hexcol):
        if hexcol not in self.pal:
            self.pal.append(hexcol)
        return self.pal.index(hexcol)

    def add(self, src, hexcol, M=None, fc=None):
        if M is not None:
            bmesh.ops.transform(src, matrix=M, verts=src.verts)
            if M.to_3x3().determinant() < 0:
                bmesh.ops.reverse_faces(src, faces=src.faces)
        src.normal_update()
        src.faces.index_update()
        vmap = {v: self.bm.verts.new(v.co) for v in src.verts}
        for f in src.faces:
            try:
                nf = self.bm.faces.new([vmap[v] for v in f.verts])
            except ValueError:
                continue
            nf[self.layer] = self.ci((fc(f) if fc else None) or hexcol)
        src.free()

    def tris(self):
        return sum(len(f.verts) - 2 for f in self.bm.faces)


def drop(bm, pred):
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if pred(f)], context='FACES')


def p_box(sx, sy, sz, bevel=0.0, open_bottom=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, sx * .49, sy * .49, sz * .49), offset_type='OFFSET', segments=1,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    if open_bottom:
        drop(bm, lambda f: f.normal.z < -0.99)
    return bm


def p_cyl(r1, r2, depth, segs=12, caps=True, bottom=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    if caps and not bottom:
        drop(bm, lambda f: f.normal.z < -0.99)
    return bm


def p_tube(a, b, r, segs=6, caps=False):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = p_cyl(r, r, d.length, segs, caps)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.transform(bm, matrix=T(*((a + b) / 2)) @ q.to_matrix().to_4x4(), verts=bm.verts)
    return bm


def p_cone(r, h, segs=4):
    bm = bmesh.new()
    ring = [bm.verts.new((r * math.cos(2 * pi * i / segs + pi / segs), r * math.sin(2 * pi * i / segs + pi / segs), 0)) for i in range(segs)]
    tip = bm.verts.new((0, 0, h))
    for i in range(segs):
        bm.faces.new((ring[i], ring[(i + 1) % segs], tip))
    return bm


def p_ball(r, segs=6, rings=4):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    return bm


# ---------------------------------------------------------------- Pengacau (koper pemancar)
CASE = dict(w=0.48, d=0.34, h=0.13, lid=0.045, open=-104)   # m; open = sudut tutup (derajat, putar X sekitar engsel belakang)
P_LIGHTS = [(0.155, -0.118, 'merah', '#e0392b'), (0.185, -0.118, 'kuning', '#f2a830'), (0.215, -0.118, 'hijau', '#4fc46a')]


def pengacau():
    w, d, h, lt = CASE['w'], CASE['d'], CASE['h'], CASE['lid']
    m = VM()
    # badan koper: cangkang ungu tua, sabuk emas, kaki karet
    m.add(p_box(w, d, h, 0.018), UNGU_TUA, T(0, 0, h / 2 + 0.008))
    m.add(p_box(w + 0.006, d + 0.006, 0.014, 0.003), EMAS, T(0, 0, h + 0.002))
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(p_box(0.04, 0.03, 0.012, open_bottom=True), '#1c1a24', T(sx * (w / 2 - 0.05), sy * (d / 2 - 0.05), 0.006))
    # muka dalam: panel gelap, layar, papan tombol, lampu, sakelar
    top = h + 0.009
    m.add(p_box(w - 0.04, d - 0.04, 0.01, open_bottom=True), '#1b1a26', T(0, 0, top))
    m.add(p_box(0.19, 0.115, 0.01, 0.003, open_bottom=True), '#3a3550', T(-0.1, 0.045, top + 0.006))
    m.add(p_box(0.165, 0.09, 0.006, open_bottom=True), '#2f7a68', T(-0.1, 0.045, top + 0.01))      # layar (hijau redup, tanpa tulisan)
    m.add(p_box(0.12, 0.012, 0.004, open_bottom=True), '#7fe0c0', T(-0.115, 0.06, top + 0.014))    # garis sinyal di layar
    m.add(p_box(0.06, 0.012, 0.004, open_bottom=True), '#7fe0c0', T(-0.075, 0.035, top + 0.014))
    for i in range(3):
        for j in range(4):
            m.add(p_box(0.026, 0.024, 0.01, open_bottom=True), '#c9c4b5' if (i, j) != (2, 3) else EMAS,
                  T(0.075 + i * 0.036, 0.085 - j * 0.032, top + 0.008))
    for x, y, _, c in P_LIGHTS:
        m.add(p_cyl(0.009, 0.009, 0.006, 8, bottom=False), '#26242e', T(x, y, top + 0.008))
        m.add(p_cyl(0.0075, 0.006, 0.008, 8, bottom=False), c, T(x, y, top + 0.014))
    m.add(p_box(0.05, 0.03, 0.012, 0.003, open_bottom=True), '#3a3550', T(-0.12, -0.11, top + 0.006))   # sakelar tuas
    m.add(p_tube((-0.12, -0.11, top + 0.012), (-0.112, -0.096, top + 0.045), 0.004, 6, True), EMAS)
    # kabel melingkar dari layar ke soket antena (ruas tabung)
    pts = [(-0.2, 0.0, top + 0.01), (-0.205, -0.05, top + 0.022), (-0.19, -0.09, top + 0.018), (-0.16, -0.1, top + 0.012)]
    for a, b in zip(pts, pts[1:]):
        m.add(p_tube(a, b, 0.0055, 6), '#151419')
    # gagang depan + dua kancing emas
    m.add(p_box(0.018, 0.02, 0.03, open_bottom=True), '#1c1a24', T(-0.06, -d / 2 - 0.008, h * 0.62))
    m.add(p_box(0.018, 0.02, 0.03, open_bottom=True), '#1c1a24', T(0.06, -d / 2 - 0.008, h * 0.62))
    m.add(p_tube((-0.06, -d / 2 - 0.03, h * 0.66), (0.06, -d / 2 - 0.03, h * 0.66), 0.011, 8, True), '#1c1a24')
    for sx in (-1, 1):
        m.add(p_box(0.03, 0.012, 0.04, 0.003), EMAS, T(sx * 0.16, -d / 2 - 0.004, h * 0.78))
    # tutup terbuka ±104°: cangkang + busa dalam + kisi pemancar emas
    L = about_x(CASE['open'], d / 2, h + 0.009)
    m.add(p_box(w, d, lt, 0.016), UNGU_TUA, L @ T(0, 0, h + 0.009 + lt / 2))
    m.add(p_box(w - 0.05, d - 0.05, 0.008), UNGU_GELAP, L @ T(0, 0, h + 0.006))
    for k in range(5):
        m.add(p_box(0.30, 0.012, 0.006), EMAS if k % 2 == 0 else EMAS_TUA, L @ T(0, -0.08 + k * 0.04, h + 0.0015))
    m.add(p_box(0.012, 0.19, 0.006), EMAS, L @ T(-0.15, 0, h + 0.0015))
    m.add(p_box(0.012, 0.19, 0.006), EMAS, L @ T(0.15, 0, h + 0.0015))
    for sx in (-1, 1):  # engsel
        m.add(p_tube((sx * 0.2 - 0.03, d / 2, h + 0.009), (sx * 0.2 + 0.03, d / 2, h + 0.009), 0.01, 8, True), EMAS_TUA)
    # dua antena lipat: soket emas di sudut belakang, ruas bawah condong, sendi, ruas atas, ujung bola
    for sx in (-1, 1):
        base = Vector((sx * (w / 2 - 0.035), d / 2 - 0.06, top + 0.004))
        knee = base + Vector((sx * 0.07, 0.03, 0.23))
        tip = knee + Vector((sx * 0.1, -0.02, 0.24))
        m.add(p_cyl(0.017, 0.014, 0.024, 8, bottom=False), EMAS, T(*base) @ T(0, 0, 0.012))
        m.add(p_tube(base + Vector((0, 0, 0.02)), knee, 0.0065, 6), '#2b2740')
        m.add(p_ball(0.011, 6, 4), EMAS, T(*knee))
        m.add(p_tube(knee, tip, 0.0042, 6), '#3a3550')
        m.add(p_ball(0.009, 6, 4), '#e0392b' if sx < 0 else EMAS, T(*tip))
    return m


def pengacau_lod1():
    w, d, h, lt = CASE['w'], CASE['d'], CASE['h'], CASE['lid']
    m = VM()
    m.add(p_box(w, d, h + 0.008), UNGU_TUA, T(0, 0, (h + 0.008) / 2))
    m.add(p_box(w + 0.006, d + 0.006, 0.014, open_bottom=True), EMAS, T(0, 0, h + 0.002))
    m.add(p_box(w - 0.04, d - 0.04, 0.01, open_bottom=True), '#1b1a26', T(0, 0, h + 0.009))
    m.add(p_box(0.165, 0.09, 0.006, open_bottom=True), '#2f7a68', T(-0.1, 0.045, h + 0.016))
    m.add(p_box(0.08, 0.02, 0.008, open_bottom=True), '#e0392b', T(0.185, -0.118, h + 0.016))
    L = about_x(CASE['open'], d / 2, h + 0.009)
    m.add(p_box(w, d, lt), UNGU_TUA, L @ T(0, 0, h + 0.009 + lt / 2))
    m.add(p_box(0.30, 0.17, 0.006), EMAS, L @ T(0, 0, h + 0.0015))
    for sx in (-1, 1):
        base = Vector((sx * (w / 2 - 0.035), d / 2 - 0.06, h + 0.013))
        tip = base + Vector((sx * 0.17, 0.01, 0.47))
        m.add(p_tube(base, tip, 0.007, 3), '#2b2740')
    return m


# ---------------------------------------------------------------- kabinet panel jalan (gardu)
def gardu_kabinet():
    m = VM()
    W, D, H0, H = 0.9, 0.45, 0.15, 1.385          # badan; umpak beton H0
    m.add(p_box(W + 0.1, D + 0.08, H0, 0.01, open_bottom=True), '#8f8c86', T(0, 0, H0 / 2))
    m.add(p_box(W, D, H, 0.012, open_bottom=True), UNGU_KUSAM, T(0, 0, H0 + H / 2))
    m.add(p_box(W + 0.008, D + 0.008, 0.035), EMAS, T(0, 0, H0 + H - 0.05))           # sabuk emas atas
    m.add(p_box(W + 0.008, D + 0.008, 0.02), '#2f2a5c', T(0, 0, H0 + 0.03))           # list bawah
    # atap pelindung hujan: miring ke depan, menjorok
    roof = T(0, 0.0, H0 + H + 0.022) @ Rx(-5)
    m.add(p_box(W + 0.12, D + 0.14, 0.04, 0.008), '#2f2a5c', roof)
    m.add(p_box(W + 0.124, 0.02, 0.012), EMAS, roof @ T(0, -(D + 0.14) / 2, -0.012))
    # dua daun pintu (sedikit menonjol, celah di tengah = garis gelap), bingkai gelap
    fy = -D / 2
    m.add(p_box(W - 0.03, 0.006, H - 0.12), '#1f1c33', T(0, fy - 0.001, H0 + H / 2 - 0.01))
    for sx in (-1, 1):
        cx = sx * (W / 4 - 0.002)
        m.add(p_box(W / 2 - 0.035, 0.014, H - 0.16, 0.004), UNGU_KUSAM, T(cx, fy - 0.006, H0 + H / 2 - 0.01))
        # kisi ventilasi bawah: bilah miring
        for k in range(6):
            m.add(p_box(W / 2 - 0.13, 0.016, 0.012), '#1f1c33', T(cx, fy - 0.014, H0 + 0.16 + k * 0.035) @ Rx(35))
        # panel tanda (polos, tanpa tulisan) dan gagang emas
        m.add(p_box(0.16, 0.006, 0.1), '#d8d2c0', T(cx + sx * 0.02, fy - 0.014, H0 + H - 0.3))
        m.add(p_box(0.13, 0.007, 0.018), EMAS, T(cx + sx * 0.02, fy - 0.018, H0 + H - 0.3))
        m.add(p_tube((sx * 0.035, fy - 0.03, H0 + H * 0.5), (sx * 0.035, fy - 0.03, H0 + H * 0.5 + 0.14), 0.008, 6, True), EMAS)
        for zz in (0.25, 1.05):
            m.add(p_cyl(0.012, 0.012, 0.09, 6), '#151419', T(sx * (W / 2 - 0.012), fy - 0.008, H0 + zz))
    # lampu status kecil di atas pintu (hijau) + kisi samping + saluran kabel ke tanah di belakang
    m.add(p_cyl(0.022, 0.018, 0.02, 8, bottom=False), '#1f1c33', T(0, fy - 0.004, H0 + H - 0.12) @ Rx(90))
    m.add(p_ball(0.016, 6, 4), '#4fc46a', T(0, fy - 0.016, H0 + H - 0.12))
    for sx in (-1, 1):
        for k in range(4):
            m.add(p_box(0.012, D - 0.14, 0.014), '#1f1c33', T(sx * (W / 2 + 0.004), 0, H0 + H - 0.24 - k * 0.045))
    m.add(p_tube((0.25, D / 2 + 0.06, 0.0), (0.25, D / 2 + 0.06, H0 + 0.35), 0.045, 8, True), '#5c5a60')
    m.add(p_tube((0.25, D / 2 + 0.06, H0 + 0.33), (0.25, D / 2 - 0.01, H0 + 0.33), 0.04, 8), '#5c5a60')
    return m


# ---------------------------------------------------------------- kentongan (Pos Ronda)
K = dict(post=2.05, arm=1.95, bx=0.42, b0=1.12, b1=1.74, br=0.078)


def kentongan():
    m = VM()
    kayu, kayu_tua, bambu, ruas, tali = '#6b4a2f', '#4c331f', '#c9a35a', '#9c7a3c', '#b89a6a'
    m.add(p_box(0.36, 0.36, 0.12, 0.01, open_bottom=True), '#8f8c86', T(0, 0, 0.06))          # umpak beton
    m.add(p_box(0.11, 0.11, K['post'], 0.012, open_bottom=True), kayu, T(0, 0, 0.12 + K['post'] / 2 - 0.12))
    m.add(p_box(0.13, 0.13, 0.04), EMAS, T(0, 0, K['post'] - 0.05))                          # cincin emas
    m.add(p_cone(0.13, 0.12, 4), UNGU_TUA, T(0, 0, K['post'] - 0.03) @ Rz(0))                # tudung ungu
    m.add(p_box(0.62, 0.075, 0.075, 0.008), kayu, T(0.27, 0, K['arm']))                       # lengan
    m.add(p_tube((0.05, 0, K['arm'] - 0.38), (0.34, 0, K['arm'] - 0.04), 0.022, 6), kayu_tua)  # penyangga miring
    m.add(p_box(0.04, 0.085, 0.085), EMAS, T(0.56, 0, K['arm']))                              # ujung lengan
    # tali gantung + ikatan pita ungu-emas
    bx, b0, b1, br = K['bx'], K['b0'], K['b1'], K['br']
    m.add(p_tube((bx, 0, K['arm'] - 0.035), (bx, 0, b1 + 0.03), 0.008, 5), tali)
    m.add(p_box(0.03, 0.03, 0.03), UNGU, T(bx, 0, b1 + 0.08))
    m.add(p_tube((bx - 0.025, 0, b1 + 0.03), (bx + 0.025, 0, b1 + 0.03), 0.01, 5, True), tali)
    # bambu tegak: badan, ruas, mulut celah gelap di depan (−Y), ujung potong
    L = b1 - b0
    m.add(p_cyl(br, br, L, 14), bambu, T(bx, 0, (b0 + b1) / 2), fc=lambda f: ruas if abs(f.normal.z) > 0.9 else None)
    for z in (b0 + 0.05, b0 + L * 0.5, b1 - 0.05):
        m.add(p_cyl(br + 0.007, br + 0.007, 0.022, 14, caps=False), ruas, T(bx, 0, z))
    m.add(p_box(0.034, 0.03, L * 0.58, 0.004), '#20160d', T(bx, -br + 0.008, (b0 + b1) / 2))
    # pemukul tergantung di sebelahnya (batang + kepala bulat), tali tipis
    sx = 0.2
    m.add(p_tube((sx, 0, K['arm'] - 0.035), (sx, 0, 1.62), 0.004, 4), tali)
    m.add(p_tube((sx, 0, 1.62), (sx + 0.02, 0, 1.30), 0.016, 6, True), kayu_tua)
    m.add(p_ball(0.03, 8, 5), kayu, T(sx + 0.022, 0, 1.29))
    return m


# ---------------------------------------------------------------- palang pintu
def palang():
    m = VM()
    m.add(p_box(1.8, 0.2, 0.035, 0.004), '#8a6a45', fc=lambda f: '#5e4529' if abs(f.normal.x) > 0.9 else None)
    return m


ITEMS = [('pengacau', pengacau), ('pengacau_lod1', pengacau_lod1), ('gardu_kabinet', gardu_kabinet), ('kentongan', kentongan), ('palang', palang)]


# ---------------------------------------------------------------- objek & ekspor (pola props.py)
def vc_material():
    mt = bpy.data.materials.new('vc')
    try:
        mt.use_nodes = True
    except Exception:
        pass
    nt = mt.node_tree
    b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeVertexColor')
    at.layer_name = 'Col'
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6
    b.inputs['Metallic'].default_value = 0.0
    return mt


def make_obj(name, m, mat):
    bm = m.bm
    xs, ys, zs = ([v.co[k] for v in bm.verts] for k in range(3))
    off = Vector((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs)))
    for v in bm.verts:
        v.co += off
    bm.normal_update()
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if not e.is_manifold or e.calc_face_angle(pi) > 40 * D2R:
            e.smooth = False
    tris = m.tris()
    pal = [(*lin(h), 1.0) for h in m.pal]
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ca = me.attributes['ci']
    idx = [d.value for d in ca.data]
    me.attributes.remove(ca)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    flat = [0.0] * (len(me.loops) * 4)
    for p in me.polygons:
        c = pal[idx[p.index]]
        for li in p.loop_indices:
            flat[li * 4:li * 4 + 4] = c
    col.data.foreach_set('color', flat)
    me.color_attributes.active_color = col
    try:
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
    except Exception:
        pass
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, tris, off


def gl(v, off):
    """Titik Blender (sebelum geser origin) → glTF (+Y atas, depan +Z)."""
    p = Vector(v) + off
    return [round(p.x, 3), round(p.z, 3), round(-p.y, 3)]


def build_all():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = vc_material()
    objs, meta, ok = [], [], True
    for name, fn in ITEMS:
        ob, tris, off = make_obj(name, fn(), mat)
        co = [v.co for v in ob.data.vertices]
        mn = Vector([min(c[k] for c in co) for k in range(3)])
        mx = Vector([max(c[k] for c in co) for k in range(3)])
        sz = mx - mn
        d = dict(name=name, tris=tris, limit=LIMIT[name], size=[round(sz.x, 3), round(sz.z, 3), round(sz.y, 3)])
        top = CASE['h'] + 0.009 + 0.022
        if name == 'pengacau':
            d['lights'] = {nm: gl((x, y, top), off) for x, y, nm, _ in P_LIGHTS}
            d['lod1'] = 'pengacau_lod1'
        if name == 'kentongan':
            d['hit'] = gl((K['bx'], -K['br'], (K['b0'] + K['b1']) / 2), off)
        meta.append(d)
        objs.append(ob)
        good = tris <= LIMIT[name]
        ok = ok and good
        log('%-14s tris %5d %s  ukuran (lebar, tinggi, dalam) %s' % (name, tris, 'OK' if good else 'LEWAT BATAS %d' % LIMIT[name], d['size']))
    return objs, meta, ok


def export(objs, meta):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    path = os.path.join(OUT, 'modeprops.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False,
                              export_tangents=False, export_cameras=False, export_lights=False, export_animations=False,
                              export_extras=False, export_draco_mesh_compression_enable=False)
    with open(os.path.join(OUT, 'modeprops.json'), 'w') as f:
        json.dump(dict(items=meta, note='glTF +Y atas; size = [lebar X, tinggi Y, dalam Z] m; origin tengah bawah; muka depan ke +Z; '
                                        'titik bantu (lights, hit) dalam ruang glTF node; warna verteks COLOR_0 linear, material vc'), f, indent=1)
    log('ekspor', path, os.path.getsize(path), 'byte')


# ---------------------------------------------------------------- render pratinjau
def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def area(name, loc, target, size, power, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = power
    ld.size = size
    ld.color = color
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = Vector(loc)
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def sun(rot, energy, angle=0.05):
    ld = bpy.data.lights.new('sun', 'SUN')
    ld.energy = energy
    ld.angle = angle
    so = link(bpy.data.objects.new('sun', ld))
    so.rotation_euler = tuple(r * D2R for r in rot)


def cam_look(loc, target, lens=50):
    cd = bpy.data.cameras.new('cam')
    cd.lens = lens
    cd.clip_start = 0.02
    cd.clip_end = 1000
    cam = link(bpy.data.objects.new('cam', cd))
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam


def render_setup(w, h):
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'METAL'
        scn.cycles.device = 'GPU'
    except Exception as e:
        log('GPU', e)
    scn.cycles.samples = SAMPLES
    scn.cycles.use_denoising = True
    scn.render.resolution_x, scn.render.resolution_y = w, h
    scn.render.resolution_percentage = 100
    try:
        scn.view_settings.view_transform = 'AgX'
        scn.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass


def world(col, strength):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (*lin(col), 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = strength


def floor(col, size=40):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size)
    me = bpy.data.meshes.new('floor')
    bm.to_mesh(me)
    bm.free()
    fm = bpy.data.materials.new('floor')
    try:
        fm.use_nodes = True
    except Exception:
        pass
    fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(col), 1)
    fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
    me.materials.append(fm)
    link(bpy.data.objects.new('floor', me))


def stage(place, cam, w, h, path):
    build_all()
    for name, (x, y, rz) in place.items():
        ob = bpy.data.objects[name]
        ob.location = (x, y, 0)
        ob.rotation_euler = (0, 0, rz * D2R)
    for ob in bpy.data.objects:
        if ob.name not in place:
            ob.hide_render = True
    world('#c9cbd6', 0.75)
    floor('#77766f')
    sun((48, 0, -32), 3.2, 0.05)
    area('fill', (0.2, -4.0, 2.6), (0, 0.3, 0.6), 3.5, 380, (1, 0.97, 0.92))
    render_setup(w, h)
    cam_look(*cam)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def composite(a_path, b_path, out_path):
    import numpy as np
    A, B = bpy.data.images.load(a_path), bpy.data.images.load(b_path)
    (wa, h), (wb, hb) = A.size, B.size
    pa, pb = np.empty(wa * h * 4, np.float32), np.empty(wb * hb * 4, np.float32)
    A.pixels.foreach_get(pa)
    B.pixels.foreach_get(pb)
    out = np.concatenate([pa.reshape(h, wa, 4), pb.reshape(hb, wb, 4)], axis=1)
    out[:, wa - 2:wa + 2, :3] = [int(EMAS[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    out[:, :, 3] = 1.0
    img = bpy.data.images.new('lineup', wa + wb, h, alpha=False)
    img.pixels.foreach_set(out.ravel())
    img.filepath_raw = out_path
    img.file_format = 'PNG'
    img.save()


def shots():
    os.makedirs(PREV, exist_ok=True)
    t0 = time.time()
    a, b = os.path.join(PREV, '_jajaran.png'), os.path.join(PREV, '_pengacau.png')
    # jajaran ukuran nyata: kentongan, kabinet, Pengacau + LOD1, palang tergeletak di depan
    stage({'kentongan': (-1.55, 0.25, 0), 'gardu_kabinet': (-0.25, 0.3, 8), 'pengacau': (0.75, -0.2, -14),
           'pengacau_lod1': (1.45, 0.05, -14), 'palang': (0.0, -0.75, 4)},
          ((0.05, -5.6, 1.75), (0.0, 0.0, 0.85), 40), 1500, 1000, a)
    # dekat: Pengacau dari depan-atas
    stage({'pengacau': (0, 0, -18)}, ((-0.32, -0.92, 0.72), (0.0, 0.03, 0.16), 50), 800, 1000, b)
    out = os.path.join(PREV, 'modeprops.png')
    composite(a, b, out)
    os.remove(a)
    os.remove(b)
    log('pratinjau', out, '%.1fs' % (time.time() - t0))


def main():
    objs, meta, ok = build_all()
    if not ok:
        log('PERINGATAN: ada benda melewati batas segitiga')
    if not opt('--no-export'):
        export(objs, meta)
    if opt('--shots'):
        shots()


main()
