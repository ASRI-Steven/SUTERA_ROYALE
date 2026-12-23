# Bagian kostum buatan sendiri [BL] (tools/blender/costumes.py): dibangkitkan prosedural di POSE DIAM game dari ukuran tubuh
# tiap varian (cincin badan, elipsoid tengkorak, telapak kaki), jadi pas di m1/f1/m2/f2 tanpa disetel tangan.
# Koordinat: meter, +Y atas, +Z depan, +X = kiri karakter. Semua desain orisinal (tanpa merek/IP, tanpa lambang negara/agama).
#
# Mesh.finish() → dict bagian: rest/pos (n,3), faces [(k,2) → (verteks, uv)], uv (meter), q (parameter ternormalkan untuk bahan),
# nrm (normal halus per kisi), wspec (cara bobot), mat (nama bahan, param), budget (anggaran segitiga LOD0), prio (kerapatan texel).
# wspec: ('bone', nama) kaku 100 % · ('near', titik) kaku ke campuran bobot tubuh di titik itu · ('skin',) bobot tubuh terdekat
#        per verteks · ('fn', f(P) → (n, 17)) rumus sendiri.
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import characters3 as C3

BI = C3.BI
nrm = C3.nrm


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Mesh:
    def __init__(self, name, mat, wspec, tris=None, prio=1.0, tris1=None, seams=False):
        self.name, self.mat, self.wspec, self.tris, self.prio, self.tris1 = name, mat, wspec, tris, prio, tris1  # tris1: jatah LOD1 (bawaan tris × LOD1)
        self.seams = seams  # garis jahit di tepi pulau UV (compose, hanya kostum ber-COSTUMES.seams)
        self.P, self.UV, self.Q, self.T, self.G, self.n, self.ng = [], [], [], [], [], 0, 0

    def _add(self, P, UV, T, Q=None):
        P = np.asarray(P, dtype=np.float64)
        self.P.append(P); self.UV.append(np.asarray(UV, dtype=np.float64)); self.T.append(np.asarray(T, dtype=np.int64) + self.n)
        self.Q.append(np.zeros((len(P), 2)) if Q is None else np.asarray(Q, dtype=np.float64))
        self.G.append(np.full(len(P), self.ng)); self.n += len(P); self.ng += 1

    def grid(self, pts, wrap=False, mask=None, q=None):
        """pts (m, n, 3) baris × kolom. wrap: kolom menyambung (kolom pertama digandakan di jahitan → uv utuh).
        uv = panjang busur rata-rata (meter). q (m, n, 2) opsional; kalau kosong q = (u, v) ternormalkan 0..1."""
        pts = np.asarray(pts, dtype=np.float64)
        if wrap:
            pts = np.concatenate([pts, pts[:, :1]], axis=1)
            if q is not None:
                q = np.concatenate([q, q[:, :1]], axis=1)
            if mask is not None:
                mask = np.asarray(mask)
        m, n = pts.shape[:2]
        du = np.linalg.norm(pts[:, 1:] - pts[:, :-1], axis=2).mean(axis=0); dv = np.linalg.norm(pts[1:] - pts[:-1], axis=2).mean(axis=1)
        u = np.concatenate([[0], np.cumsum(du)]); v = np.concatenate([[0], np.cumsum(dv)])
        UV = np.stack(np.meshgrid(u, v), axis=2).reshape(-1, 2)
        if q is None:
            q = np.stack(np.meshgrid(u / max(u[-1], 1e-9), v / max(v[-1], 1e-9)), axis=2)
        tri = []
        for i in range(m - 1):
            for j in range(n - 1):
                if mask is not None and not mask[i][j]:
                    continue
                a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j
                tri += [(a, b, c), (a, c, d)]
        if tri:
            self._add(pts.reshape(-1, 3), UV, tri, np.asarray(q).reshape(-1, 2))

    def box(self, c, ax, ay, az, taper=1.0, taper_y=None):
        """kotak bersisi rata: pusat c, setengah-sumbu ax, ay, az; taper mengecilkan sisi +az (taper_y: khusus arah ay)"""
        c, ax, ay, az = (np.asarray(v, dtype=np.float64) for v in (c, ax, ay, az))
        ty = taper if taper_y is None else taper_y
        V = [c + sx * ax * (taper if sz > 0 else 1) + sy * ay * (ty if sz > 0 else 1) + sz * az for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
        for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            qd = np.array([V[k] for k in f])
            if np.dot(np.cross(qd[1] - qd[0], qd[3] - qd[0]), qd.mean(axis=0) - c) < 0:
                qd = qd[::-1]
            self.grid(np.array([[qd[0], qd[1]], [qd[3], qd[2]]]))

    def tube(self, path, radius, n=8, caps=True, up=(0, 1, 0)):
        """tabung mengikuti jalur (k, 3); radius skalar atau (k,)"""
        path = np.asarray(path, dtype=np.float64); k = len(path)
        rad = np.broadcast_to(np.asarray(radius, dtype=np.float64), (k,))
        tang = np.gradient(path, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        ref = np.asarray(up, dtype=np.float64)
        rows = []
        for i in range(k):
            x = np.cross(ref, tang[i])
            if np.linalg.norm(x) < 1e-3:
                x = np.cross([1.0, 0, 0], tang[i])
            x = nrm(x); y = np.cross(tang[i], x)
            th = np.arange(n) / n * 2 * math.pi
            rows.append(path[i] + rad[i] * (np.cos(th)[:, None] * x + np.sin(th)[:, None] * y))
        rows = np.array(rows)
        self.grid(rows, wrap=True)
        if caps:
            for row, ctr in ((rows[0], path[0]), (rows[-1], path[-1])):
                self.grid(np.stack([row, np.tile(ctr, (n, 1))]), wrap=True)

    def ellipsoid(self, c, rx, ry, rz, nu=10, nv=6, v0=-math.pi / 2, v1=math.pi / 2, R=None):
        """elipsoid (atau potongannya v0..v1 = lintang); R (3×3) opsional memutar sumbu"""
        uu = np.arange(nu) / nu * 2 * math.pi; vv = np.linspace(v0, v1, nv)
        rows = np.zeros((nv, nu, 3))
        for i, v in enumerate(vv):
            rows[i, :, 0] = rx * math.cos(v) * np.sin(uu); rows[i, :, 1] = ry * math.sin(v); rows[i, :, 2] = rz * math.cos(v) * np.cos(uu)
        if R is not None:
            rows = rows @ np.asarray(R).T
        self.grid(rows + np.asarray(c, dtype=np.float64), wrap=True)

    def leaf(self, root, d, nor, L, w, nu=3, nv=6, bend=0.0, cup=0.0, tip=0.55, base=0.35):
        """bilah berbentuk daun/bulu: dari root sepanjang d (panjang L), lebar maks w, normal bidang nor; bend melengkungkan
        ujung ke arah nor, cup mencekungkan penampang. q = (u −1..1, v 0..1)"""
        root, d, nor = np.asarray(root, dtype=np.float64), nrm(d), np.asarray(nor, dtype=np.float64)
        nor = nrm(nor - d * nor.dot(d)); side = np.cross(d, nor)
        vs = np.linspace(0, 1, nv); us = np.linspace(-1, 1, nu)
        prof = np.where(vs < tip, base + (1 - base) * np.sin(np.clip(vs / tip, 0, 1) * math.pi / 2) ** 0.8, np.sqrt(np.clip(1 - ((vs - tip) / (1 - tip)) ** 2, 0, 1)) * 0.98 + 0.02)
        pts = np.zeros((nv, nu, 3)); q = np.zeros((nv, nu, 2))
        for i, v in enumerate(vs):
            for j, u in enumerate(us):
                pts[i, j] = root + d * (L * v) + side * (0.5 * w * prof[i] * u) + nor * (bend * L * v * v - cup * w * (1 - u * u) * prof[i])
                q[i, j] = (u, v)
        self.grid(pts, q=q)

    def empty(self):
        return self.n == 0

    def finish(self):
        P = np.concatenate(self.P); UV = np.concatenate(self.UV); Q = np.concatenate(self.Q); T = np.concatenate(self.T); G = np.concatenate(self.G)
        # normal halus per kisi (verteks kembar di jahitan satu kisi dilas; antar-kisi tetap tajam)
        key = np.concatenate([G[:, None], np.round(P * 1e5)], axis=1)
        _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        acc = np.zeros((inv.max() + 1, 3))
        for k in range(3):
            np.add.at(acc, inv[T[:, k]], fn)
        N = acc[inv]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        faces = [np.stack([t, t], axis=1) for t in T]
        return dict(name=self.name, kind='cloth', bl=True, rest=P, pos=P.copy(), faces=faces, uv=UV, q=Q, nrm=N, wspec=self.wspec, mat=self.mat,
                    budget=self.tris or len(T), budget1=self.tris1, prio=self.prio, seams=self.seams)


# ---------- konteks ukuran tubuh ----------
class Body:
    def __init__(self, var):
        self.var = var
        self.top, self.a, self.zc, self.b, self.yc = C3.head_metrics(var)
        self.crv = 0.112
        P, O = [], []
        for p in var['parts']:
            if p['kind'] in ('skin', 'cloth', 'shoe'):
                P.append(p['rest']); O.append(p['ow'])
        self.P = np.concatenate(P); self.O = np.concatenate(O)
        self.arms = self.O[:, [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(axis=1)
        V, F, off = [], [], 0
        for p in var['parts']:
            if p['kind'] in ('skin', 'cloth', 'shoe'):
                V.append(p['rest']); F += [tuple(int(i) + off for i in f[:, 0]) for f in p['faces']]; off += len(p['rest'])
        self.tree = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F)
        self.skin = next(p for p in var['parts'] if p['kind'] == 'skin')
        self.springs = []; self.caps = []

    def hull(self, ys, nb=64, band=0.03, arms=False, xmax=0.3):
        """selubung cembung (fungsi penopang) tubuh tanpa lengan di tiap tinggi → (zc (k,), R (k, nb), th (nb,)); sudut 0 = depan"""
        th = -math.pi + (np.arange(nb) + 0.5) * 2 * math.pi / nb
        D = np.stack([np.sin(th), np.cos(th)], axis=1)
        Pb = self.P if arms else self.P[self.arms < 0.35]
        zc = np.zeros(len(ys)); R = np.zeros((len(ys), nb))
        for k, y in enumerate(ys):
            q = Pb[(np.abs(Pb[:, 1] - y) < band) & (np.abs(Pb[:, 0]) < xmax)]
            if len(q) < 4:
                zc[k] = zc[k - 1] if k else 0.0; R[k] = R[k - 1] if k else 0.1
                continue
            zc[k] = 0.5 * (q[:, 2].min() + q[:, 2].max())
            R[k] = (np.stack([q[:, 0], q[:, 2] - zc[k]], axis=1) @ D.T).max(axis=0)
        zc = np.convolve(np.pad(zc, 2, mode='edge'), [0.1, 0.2, 0.4, 0.2, 0.1], mode='valid')
        for _ in range(2):
            R = (np.roll(R, 1, axis=1) + 2 * R + np.roll(R, -1, axis=1)) / 4
            R = np.concatenate([R[:1], (R[:-2] + 2 * R[1:-1] + R[2:]) / 4, R[-1:]])
        return zc, R, th

    def ring_pts(self, ys, zc, R, th, off=0.0):
        rows = np.zeros((len(ys), len(th), 3))
        for k, y in enumerate(ys):
            r = R[k] + (off[k] if np.ndim(off) else off)
            rows[k, :, 0] = r * np.sin(th); rows[k, :, 1] = y; rows[k, :, 2] = zc[k] + r * np.cos(th)
        return rows

    def onto(self, pts, lift, ref=None):
        out, nor = [], []
        for q in np.asarray(pts, dtype=np.float64):
            loc, n, _, _ = self.tree.find_nearest(Vector(q))
            loc = np.array(loc); n = np.array(n)
            if ref is not None and np.dot(n, loc - np.asarray(ref)) < 0:
                n = -n
            out.append(loc + n * lift); nor.append(n)
        return np.array(out), np.array(nor)

    def ray(self, o, d, dist=1.0):
        loc, n, _, _ = self.tree.ray_cast(Vector(o), Vector(d), dist)
        return (None, None) if loc is None else (np.array(loc), np.array(n))

    def around(self, cx, y, cz=0.0, n=14, lift=0.005, rmax=0.2):
        """cincin mengelilingi anggota badan di sumbu (cx, y, cz): sinar dari sumbu ke luar → (titik, normal keluar)"""
        pp, nn = [], []
        for a in np.arange(n) / n * 2 * math.pi:
            d = np.array([math.sin(a), 0.0, math.cos(a)])
            hit, _ = self.ray((cx, y, cz), d, rmax)
            r = 0.07 if hit is None else float(np.linalg.norm(hit - np.array([cx, y, cz])))
            pp.append(np.array([cx, y, cz]) + d * (r + lift)); nn.append(d)
        return np.array(pp), np.array(nn)

    def skull(self, th, ph, t):
        """titik pada elipsoid tengkorak yang ditebalkan t: th = sudut keliling (0 = depan), ph = sudut dari puncak"""
        return np.stack([(self.a + t) * np.sin(ph) * np.sin(th), self.yc + (self.crv + t) * np.cos(ph), self.zc + (self.b + t) * np.sin(ph) * np.cos(th)], axis=-1)

    def skull_shell(self, t, brim, nt=32, nr=8, squash=1.0):
        """kubah mengikuti tengkorak dari puncak sampai garis tepi brim(th) → y; → rows (nr, nt, 3), th"""
        th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
        yb = brim(th)
        ph_max = np.arccos(np.clip((yb - self.yc) / (self.crv + t), -1, 1))
        rows = np.zeros((nr, nt, 3))
        for i in range(nr):
            ph = ph_max * (i / (nr - 1)) if i else np.full(nt, 0.03)
            rows[i] = self.skull(th, ph, t)
            rows[i, :, 1] = self.yc + (rows[i, :, 1] - self.yc) * (squash if i < nr - 1 else 1.0) if squash != 1.0 else rows[i, :, 1]
        return rows, th

    def foot(self, side):
        b = BI['foot' + side]
        F = self.skin['rest'][self.skin['ow'][:, b] > 0.5]
        if len(F) < 8:  # kaki tertutup sepatu: pakai semua bagian
            F = self.P[self.O[:, b] > 0.5]
        return F


def leg_weights(P):
    """bobot kain bawah (jarik, dodot): pinggul di atas, lalu paha/betis kiri-kanan; bagian tengah depan/belakang = campuran
    kedua kaki (rig tanpa tulang rok)"""
    y, x = P[:, 1], P[:, 0]
    O = np.zeros((len(P), len(C3.BONES)))
    hip = sstep(0.78, 0.96, y)
    wl = sstep(-0.075, 0.075, x)
    s = sstep(0.40, 0.58, y)
    f = sstep(0.05, 0.16, y)  # paling bawah tetap ikut betis (bukan telapak)
    O[:, BI['hips']] = hip
    O[:, BI['thighL']] = (1 - hip) * wl * s; O[:, BI['shinL']] = (1 - hip) * wl * (1 - s)
    O[:, BI['thighR']] = (1 - hip) * (1 - wl) * s; O[:, BI['shinR']] = (1 - hip) * (1 - wl) * (1 - s)
    return O.astype(np.float32)


# ---------- Pegas (tulang tambahan; pemecahnya di web/map/rig.js stepSprings) ----------
XB = 19          # indeks tulang tambahan pertama (17–18 = texel palet di tekstur tulang, lihat rig.js SPR_BASE)
NBW = XB + 19    # lebar matriks bobot kostum


def wide(O):
    """bobot (n, 17) → (n, NBW)"""
    O = np.asarray(O, dtype=np.float32)
    return O if O.shape[1] == NBW else np.concatenate([O, np.zeros((len(O), NBW - O.shape[1]), dtype=np.float32)], axis=1)


def add_chain(B, name, parent, pts, **kw):
    """daftarkan satu rantai pegas → indeks tulang ruas pertamanya"""
    j = XB + sum(len(c['pts']) - 1 for c in B.springs)
    assert j + len(pts) - 1 <= NBW, 'tulang pegas melebihi jatah'
    c = dict(name=name, parent=parent, joint=j, pts=[[round(float(v), 4) for v in p] for p in pts])
    c.update(kw)
    if c.get('out') is not None:
        c['out'] = [round(float(v), 4) for v in c['out']]
    B.springs.append(c)
    return j


def skirt_rig(B, name, ys, follow, n=8, off=0.014, stiff=34, damp=5, grav=0.5, limit=125, slack=0.045, blend=0.13, knee=0.07, base='hips'):
    """rok/kain bawah: n rantai mengelilingi pinggul (sudut 0 = depan), ruas di tinggi ys (pangkal → … → tepi bawah), menumbuk
    follow[k] = 'thigh' | 'shin' | None: tulang kaki yang diikuti ruas k (selubung kedua kaki, lihat rig.js). → fungsi bobot(P): pinggul di atas pangkal, lalu dua rantai terdekat (menurut
    sudut) × ruas menurut tinggi"""
    ys = np.asarray(ys, dtype=np.float64)
    zc, R, th = B.hull(ys, nb=64)
    Rd = drape_radii(R, off, taper=0.992)
    fol = [[f + 'L', f + 'R'] if f else [] for f in follow]
    z0 = float(zc[0]); thc = np.arange(n) * 2 * math.pi / n
    first = []
    for c, t in enumerate(thc):
        tt = (t + math.pi) % (2 * math.pi) - math.pi
        pts = [(np.interp(tt, th, Rd[k], period=2 * math.pi) * math.sin(t), ys[k], zc[k] + np.interp(tt, th, Rd[k], period=2 * math.pi) * math.cos(t)) for k in range(len(ys))]
        first.append(add_chain(B, f'{name}{c}', base, pts, stiff=stiff, damp=damp, grav=grav, limit=limit, slack=slack, out=(math.sin(t), 0.0, math.cos(t)), follow=fol))
    nseg = len(ys) - 1

    def weights(P):
        O = np.zeros((len(P), NBW), dtype=np.float32)
        y = P[:, 1]
        a = (np.arctan2(P[:, 0], P[:, 2] - z0) % (2 * math.pi)) / (2 * math.pi / n)
        c0 = np.floor(a).astype(np.int64) % n; f = a - np.floor(a); f = f * f * (3 - 2 * f); c1 = (c0 + 1) % n
        hip = sstep(ys[0] - blend, ys[0] + 0.01, y)
        O[:, BI[base]] = hip
        seg = np.zeros((len(P), nseg))
        for k in range(nseg):  # ruas k menguasai tinggi ys[k] … ys[k+1], berbaur ±knee di sambungan
            up = 1.0 if k == 0 else 1 - sstep(ys[k] - knee, ys[k] + knee, y)
            lo = 1.0 if k == nseg - 1 else sstep(ys[k + 1] - knee, ys[k + 1] + knee, y)
            seg[:, k] = up * lo
        seg /= np.maximum(seg.sum(axis=1, keepdims=True), 1e-9)
        fa = np.asarray(first)
        for k in range(nseg):
            np.add.at(O, (np.arange(len(P)), fa[c0] + k), (1 - hip) * (1 - f) * seg[:, k])
            np.add.at(O, (np.arange(len(P)), fa[c1] + k), (1 - hip) * f * seg[:, k])
        return O
    return weights


def tail_weights(P):
    O = leg_weights(P) * 0.5
    O[:, BI['hips']] += 0.5
    return O


def drape_radii(R, off, taper=0.992, flare=0.0):
    """kain jatuh dari bagian terlebar: jari-jari tiap baris (atas → bawah) tidak menyempit lebih cepat dari `taper` per baris"""
    out = np.zeros_like(R); n = len(R)
    for k in range(n):
        base = R[k] + off
        out[k] = base if k == 0 else np.maximum(base, out[k - 1] * taper)
        out[k] = out[k] + flare * (k / max(n - 1, 1)) ** 2
    return out


# ============================================================ BATIK PARANG ============================================================
def blangkon(B, mat_body, mat_band):
    """blangkon: kubah kain mengikuti kepala, pita wiron di sekeliling tepi, mondolan (simpul) di belakang-bawah"""
    out = []
    t = 0.013
    brim = lambda th: B.yc + np.where(np.cos(th) >= 0, 0.004 + 0.040 * np.clip(np.cos(th), 0, 1) ** 1.2, 0.004 - 0.062 * np.clip(-np.cos(th), 0, 1) ** 0.9)
    m = Mesh('blangkon', mat_body, ('bone', 'head'), prio=1.5)
    rows, th = B.skull_shell(t, brim, nt=36, nr=9)
    # puncak agak rata (khas blangkon) + lipatan tengah sedikit menonjol ke depan
    yt = B.yc + (B.crv + t)
    rows[:, :, 1] = np.minimum(rows[:, :, 1], yt - 0.010 - 0.0 * rows[:, :, 0])
    m.grid(rows, wrap=True)
    # tepi dalam (ketebalan kain)
    rim = np.stack([rows[-1], rows[-1] * [0.93, 1, 1] + [0, -0.004, 0]]); rim[1, :, 2] = B.zc + (rows[-1, :, 2] - B.zc) * 0.93
    m.grid(rim, wrap=True)
    # mondolan
    m.ellipsoid([0, B.yc - 0.048, B.zc - B.b - 0.016], 0.036, 0.027, 0.03, nu=12, nv=6)
    out.append(m)
    # wiron: pita lipatan melingkar di atas tepi, lebih tinggi di depan
    w = Mesh('blangkon_wiron', mat_band, ('bone', 'head'), prio=1.5)
    nt = len(th)
    yb = rows[-1, :, 1]
    hgt = 0.02 + 0.014 * np.clip(np.cos(th), 0, 1) ** 2
    ring = np.zeros((4, nt, 3)); q = np.zeros((4, nt, 2))
    for i, (f, tt) in enumerate(((0.0, t + 0.002), (0.12, t + 0.0075), (0.9, t + 0.0075), (1.0, t + 0.002))):
        y = yb - 0.003 + hgt * f
        ph = np.arccos(np.clip((y - B.yc) / (B.crv + tt), -1, 1))
        ring[i] = B.skull(th, ph, tt); ring[i, :, 1] = y
        q[i, :, 0] = (th + math.pi) / (2 * math.pi); q[i, :, 1] = f
    w.grid(ring, wrap=True, q=q)
    out.append(w)
    return out


def jarik(B, mat, mat_wiron, y_top=1.045, y_hem=0.27, n=8, seg_ys=None, tris=2400, tris_w=700, off=0.014, follow=('thigh', 'shin'),
          kembang=None, wiru=None, naik=None):
    """jarik sebetis (dinaikkan dari semata kaki supaya kaki bebas melangkah): selubung kain jatuh dari pinggul, wiron (lipatan
    akordeon) di depan agak ke kiri.
    Revisi G1c (M2, kain pinggul Maung): kembang = k → kain melebar ke kelim (A-line): jari-jari tiap kolom ≥ jari-jari baris atas ×
    (1 + (k − 1)·f^1,2), f = 0 di y_top … 1 di kelim (keliling kelim ≥ k × keliling atas); k boleh (depan, samping, belakang), dibaurkan
    menurut cos θ (depan < 1 = kelim depan tidak didorong keluar). wiru = (θ, n, lebar, naik): wiron diganti
    tumpang di sudut θ dengan n lipit wiru selebar `lebar` m (lebar jalur tetap), kelim di bawah tumpang naik `naik` m (meluruh halus
    0,3 rad di luar jalur). naik = (dy, p) (kostum bundel G2 Penari Piring): kelim belakang naik dy m, meluruh ((1 − cos θ)/2)^p ke
    depan (sesamping dililit menyerong; betis yang menekuk saat lari tidak masuk kelim belakang, uji kapsul darat)."""
    ys = np.linspace(y_top, y_hem, 34)
    zc, R, th = B.hull(ys, nb=64)
    Rd = drape_radii(R, off, taper=0.990)
    if kembang is not None:
        fy = ((y_top - ys) / (y_top - y_hem))[:, None]
        kk = kembang
        if np.ndim(kembang):   # (depan, samping, belakang) menurut cos θ: depan kecil → kelim depan tetap jatuhan biasa (tiarap)
            cs = np.cos(th); kk = np.where(cs >= 0, kembang[0] * cs + kembang[1] * (1 - cs), kembang[2] * -cs + kembang[1] * (1 + cs))
        Rd = np.maximum(Rd, Rd[:1] * (1 + (kk - 1) * fy ** 1.2))
    rows = B.ring_pts(ys, zc, Rd, th)
    sc = np.ones(len(th)); scw = sc
    if wiru is not None:   # kelim tumpang naik: tiap kolom dimampatkan ke atas, jari-jari & pusat diambil ulang di tinggi barunya
        thw, npl_, lw, naik_w = wiru
        hwa = npl_ * lw / 2 / float(np.mean(Rd[-1]))
        sc = scw = 1 - naik_w / (y_top - y_hem) * sstep(hwa + 0.3, hwa, np.abs(np.angle(np.exp(1j * (th - thw)))))
    if naik is not None:
        sc = sc - naik[0] / (y_top - y_hem) * ((1 - np.cos(th)) / 2) ** naik[1]
    if wiru is not None or naik is not None:
        for j in range(len(th)):
            yj = y_top + (ys - y_top) * sc[j]
            r = np.interp(-yj, -ys, Rd[:, j]); z = np.interp(-yj, -ys, zc)
            rows[:, j] = np.stack([r * math.sin(th[j]), yj, z + r * math.cos(th[j])], axis=1)
    q = np.zeros(rows.shape[:2] + (2,)); q[:, :, 0] = (th + math.pi) / (2 * math.pi); q[:, :, 1] = np.linspace(0, 1, len(ys))[:, None]
    wf = skirt_rig(B, 'jarik', seg_ys or [0.95, 0.53, y_hem + 0.01], follow, n=n, off=off)   # M3b-2: n/seg_ys/tris; kostum bundel: follow (bawaan = perilaku Batik)
    m = Mesh('jarik', mat, ('fn', wf), tris=tris, prio=1.0)
    m.grid(rows, wrap=True, q=q)
    # wiron: jalur selebar 6 → 10 cm, 5 lipatan, menonjol 1 cm; berpusat di sudut +0,22 rad (kiri-depan)
    w = Mesh('jarik_wiron', mat_wiron, ('fn', wf), tris=tris_w, prio=1.0)
    npl, nc = (5, 11) if wiru is None else (wiru[1], 2 * wiru[1] + 1)
    th0 = 0.2 if wiru is None else wiru[0]
    pts = np.zeros((len(ys), nc, 3)); qq = np.zeros((len(ys), nc, 2))
    sw = float(np.min(scw))
    for k, y in enumerate(ys):
        f = k / (len(ys) - 1)
        half = 0.030 + 0.022 * f if wiru is None else npl * wiru[2] / 2
        yk = y if wiru is None else y_top + (y - y_top) * sw
        Rk = Rd[k] if wiru is None else np.array([np.interp(-yk, -ys, Rd[:, jj]) for jj in range(len(th))])
        zk = zc[k] if wiru is None else float(np.interp(-yk, -ys, zc))
        for j in range(nc):
            u = j / (nc - 1) * 2 - 1
            tj = th0 + u * half / 0.17 if wiru is None else th0 + u * half / float(np.interp(th0, th, Rk))
            r = np.interp(tj, th, Rk) + 0.004 + (0.011 if j % 2 else 0.002) + 0.004 * f
            pts[k, j] = (r * math.sin(tj) + 0.004 * (j % 2), yk, zk + r * math.cos(tj))
            qq[k, j] = (j / (nc - 1) * npl, f)
    w.grid(pts, q=qq)
    return [m, w]


def dalam_weights(P):
    """bobot celana dalam: seperti leg_weights, tetapi di bawah selangkangan tiap tabung hanya ikut kakinya sendiri (pembagian
    kiri/kanan tajam di garis tengah) supaya sisi dalam tabung tidak tertarik ke kaki seberang saat kaki terbuka (terjun)"""
    O = leg_weights(P).astype(np.float64)
    y, x = P[:, 1], P[:, 0]
    k = sstep(0.82, 0.9, y)
    w0 = sstep(-0.075, 0.075, x); w1 = sstep(-0.012, 0.012, x); wl = k * w0 + (1 - k) * w1
    hip = O[:, BI['hips']]; s = sstep(0.40, 0.58, y)
    O[:, BI['thighL']] = (1 - hip) * wl * s; O[:, BI['shinL']] = (1 - hip) * wl * (1 - s)
    O[:, BI['thighR']] = (1 - hip) * (1 - wl) * s; O[:, BI['shinR']] = (1 - hip) * (1 - wl) * (1 - s)
    return O.astype(np.float32)


def jarik_dalam(B, mat, y_top=1.0, y_knee=0.47, off=0.005):
    """celana dalam gelap selutut di bawah jarik (§43): yang tampak saat jarik terbuka (terjun, lari lebar, dilihat dari bawah) adalah
    kain gelap, bukan paha/pinggul telanjang. Lingkar panggul dari selubung badan (turun sampai di bawah selangkangan, menutup celah
    di antara paha), lalu tabung per paha mengikuti permukaan paha sampai bawah lutut, bobot pinggul ↔ paha menurut tinggi & sisi
    (dalam_weights) — tidak memakai pegas, jadi tidak pernah membuka. off: jarak lingkar dari selubung (tabung + 1 mm); Penari Piring
    1,5 cm di atas galembong (kapsul paha f1 jongkok)."""
    out = []
    ys = np.linspace(y_top, 0.8, 6)
    zc, R, th = B.hull(ys, nb=48)
    m = Mesh('jarik_dalam', mat, ('fn', dalam_weights), tris=300, prio=0.6)
    m.grid(B.ring_pts(ys, zc, R, th, off), wrap=True)
    for S, sg in (('L', 1), ('R', -1)):
        yy = np.linspace(0.88, y_knee, 7)
        rows = []
        for y in yy:
            pp, nn = B.around(sg * 0.1, y, 0.0, n=12, lift=off + 0.001, rmax=0.16)
            rows.append(pp)
        m.grid(np.array(rows), wrap=True)
    out.append(m)
    return out


def stagen(B, mat_sash, mat_epek, mat_gold, lift=0.0):
    """stagen (ikat pinggang kain lebar) + epek + timang (kepala sabuk emas). lift: tambahan jarak (m) dari badan (kostum bundel: di atas
    sarung ber-off besar)"""
    out = []
    ys = np.linspace(0.985, 1.125, 6)
    zc, R, th = B.hull(ys, nb=48)
    m = Mesh('stagen', mat_sash, ('skin',), tris=500)
    off = 0.019 + lift + 0.003 * np.sin(np.linspace(0, math.pi, len(ys)))
    m.grid(B.ring_pts(ys, zc, R, th, off), wrap=True)
    out.append(m)
    e = Mesh('epek', mat_epek, ('skin',), tris=300)
    ye = np.linspace(1.03, 1.08, 3)
    Re = np.stack([np.array([np.interp(yy, ys, R[:, j]) for j in range(len(th))]) for yy in ye]); ze = np.interp(ye, ys, zc)
    zc2, R2 = ze, Re
    e.grid(B.ring_pts(ye, ze, Re, th, np.array([0.0275, 0.031, 0.0275]) + lift), wrap=True)
    out.append(e)
    j0 = int(np.argmin(np.abs(th)))
    zf = zc2[1] + R2[1][j0] + 0.031 + lift
    g = Mesh('timang', mat_gold, ('near', (0.0, 1.055, zf)), prio=2.0)
    g.box([0, 1.055, zf + 0.004], [0.03, 0, 0], [0, 0.022, 0], [0, 0, 0.006], taper=0.8)
    g.box([0, 1.055, zf + 0.011], [0.016, 0, 0], [0, 0.012, 0], [0, 0, 0.003], taper=0.7)
    out.append(g)
    return out


def keris_kecil(B, mat_wood, mat_gold, mat_hilt):
    """keris kecil terselip di stagen belakang, hulu ke kanan-atas (dilihat dari belakang)"""
    ys = np.array([1.06]); zc, R, th = B.hull(ys, nb=48)
    jb = int(np.argmax(np.abs(th)))
    zb = zc[0] - R[0][jb] - 0.034
    o = np.array([-0.012, 1.085, zb])
    down = nrm([0.50, -0.86, -0.06]); side = nrm(np.cross(down, [0, 0, -1.0])); back = np.cross(side, down)
    out = []
    w = Mesh('keris_warangka', mat_wood, ('near', (0.0, 1.06, zb + 0.03)), prio=1.6)
    # gandar (batang sarung) bagian atas kayu
    w.box(o + down * 0.05, side * 0.017, back * 0.0095, down * 0.05, taper=0.92)
    # warangka (melintang, bentuk perahu): elipsoid pipih
    Rm = np.stack([side, down, back], axis=1)
    w.ellipsoid(o - down * 0.012 + side * 0.008, 0.062, 0.02, 0.012, nu=10, nv=5, R=Rm)
    out.append(w)
    g = Mesh('keris_pendok', mat_gold, ('near', (0.0, 1.06, zb + 0.03)), prio=1.6)
    g.box(o + down * 0.185, side * 0.0155, back * 0.009, down * 0.09, taper=0.55)
    g.tube([o - down * 0.03, o - down * 0.04], 0.012, n=8)  # mendak
    out.append(g)
    h = Mesh('keris_hulu', mat_hilt, ('near', (0.0, 1.06, zb + 0.03)), prio=1.6)
    p0 = o - down * 0.04
    path = [p0, p0 - down * 0.03 - back * 0.002, p0 - down * 0.058 + side * 0.006 - back * 0.008, p0 - down * 0.078 + side * 0.02 - back * 0.012]
    h.tube(path, [0.0105, 0.012, 0.0125, 0.009], n=8)
    out.append(h)
    return out


def selop(B, mat_upper, mat_sole, sole=0.012):
    """selop: sol tipis + penutup depan (jari sampai punggung kaki) + penahan tumit rendah"""
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        F = B.foot(S)
        z0, z1 = F[:, 2].min(), F[:, 2].max(); L = z1 - z0
        zs = np.linspace(z0 - 0.004, z1 + 0.008, 12)
        xc = np.zeros(len(zs)); hw = np.zeros(len(zs)); ht = np.zeros(len(zs))
        for i, z in enumerate(zs):
            q = F[np.abs(F[:, 2] - z) < 0.016]
            if len(q) < 3:
                q = F[np.argsort(np.abs(F[:, 2] - z))[:6]]
            lo = q[q[:, 1] < 0.05]
            lo = lo if len(lo) >= 2 else q
            xc[i] = 0.5 * (lo[:, 0].min() + lo[:, 0].max()); hw[i] = 0.5 * (lo[:, 0].max() - lo[:, 0].min()) + 0.009
            ht[i] = q[:, 1].max()
        hw = np.convolve(np.pad(hw, 1, mode='edge'), [0.25, 0.5, 0.25], mode='valid'); xc = np.convolve(np.pad(xc, 1, mode='edge'), [0.25, 0.5, 0.25], mode='valid')
        end = np.sqrt(np.clip(1 - np.clip(np.abs((zs - 0.5 * (z0 + z1)) / (0.5 * L + 0.008)), 0, 1) ** 4, 0.03, 1))
        hw = np.maximum(hw * end, 0.01)
        so = Mesh('selop_sol_' + S, mat_sole, ('bone', 'foot' + S))
        ring = np.stack([np.stack([xc - hw, np.zeros(len(zs)), zs], axis=1), np.stack([xc + hw, np.zeros(len(zs)), zs], axis=1)], axis=1)  # (k, 2, 3)
        top = ring + [0, sole, 0]
        so.grid(top); so.grid(ring[:, ::-1])
        so.grid(np.stack([ring[:, 0], top[:, 0]], axis=1)); so.grid(np.stack([top[:, 1], ring[:, 1]], axis=1))
        out.append(so)
        up = Mesh('selop_atas_' + S, mat_upper, ('bone', 'foot' + S), prio=1.3)
        sel = zs > z0 + 0.42 * L
        zz = zs[sel]; nphi = 9
        pts = np.zeros((len(zz), nphi, 3))
        for i, z in enumerate(zz):
            k = np.nonzero(sel)[0][i]
            f = (z - zz[0]) / max(zz[-1] - zz[0], 1e-6)
            h = max(ht[k] + 0.013 - sole, 0.02) * (1.0 if f < 0.75 else math.sqrt(max(1 - ((f - 0.75) / 0.25) ** 2, 0.04)))
            for j in range(nphi):
                phi = j / (nphi - 1) * math.pi
                pts[i, j] = (xc[k] + (hw[k] + 0.003) * math.cos(phi) * sg, sole + h * math.sin(phi) ** 0.7, z)
        up.grid(pts)
        out.append(up)
        # penahan tumit rendah (tumit tidak lagi terbuka dari belakang): dinding melingkari sepertiga belakang sol
        K = int(np.searchsorted(zs, z0 + 0.34 * L))
        path = [ring[k, 0] for k in range(K, -1, -1)] + [ring[k, 1] for k in range(0, K + 1)]
        path = np.array(path); n = len(path)
        cen = np.array([xc[:K + 1].mean(), 0.0, zs[:K + 1].mean()])
        hh = 0.008 + 0.036 * np.sin(np.linspace(0, math.pi, n)) ** 0.6
        o = path - cen; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        wall = np.stack([path + [0, sole, 0] + o * 0.003, path + np.stack([0 * hh, sole + hh, 0 * hh], axis=1) + o * 0.006], axis=0)
        hc = Mesh('selop_tumit_' + S, mat_upper, ('bone', 'foot' + S), prio=1.2)
        hc.grid(wall); hc.grid(wall[::-1] - o[None] * 0.004)
        out.append(hc)
    return out


# ============================================================ OPERATOR MALAM ============================================================
def nvg(B, mat_body, mat_lens, mat_strap, t=0.012):
    """NVG dua tabung terangkat di dahi: pita kepala, dudukan, lengan, tabung + lensa, kotak baterai di belakang"""
    out = []
    s = Mesh('nvg_strap', mat_strap, ('bone', 'head'))
    nt = 32
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    yb = B.yc + 0.034 + 0.016 * np.cos(th)
    ring = np.zeros((2, nt, 3))
    for i, dy in enumerate((0.0, 0.026)):
        ph = np.arccos(np.clip((yb + dy - B.yc) / (B.crv + t), -1, 1))
        ring[i] = B.skull(th, ph, t + 0.002)
    s.grid(ring, wrap=True)
    # pita atas kepala (depan → belakang)
    ph = np.linspace(-1.25, 1.25, 11)
    top = np.stack([B.skull(np.where(ph >= 0, 0.0, math.pi), np.abs(ph), t + 0.002) + [dx, 0, 0] for dx in (-0.011, 0.011)], axis=1)
    s.grid(top)
    out.append(s)
    m = Mesh('nvg', mat_body, ('bone', 'head'), prio=1.6)
    zf = B.zc + B.b + t
    yf = B.yc + 0.05
    m.box([0, yf, zf + 0.008], [0.024, 0, 0], [0, 0.02, 0], [0, 0, 0.008])                       # pelat dudukan
    m.box([0, yf + 0.028, zf + 0.014], [0.011, 0, 0], [0, 0.02, 0.004], [0, -0.003, 0.009])      # lengan engsel
    ax = nrm([0, 0.94, 0.34])
    c0 = np.array([0, yf + 0.052, zf + 0.018])
    m.box(c0 + ax * 0.012, [0.036, 0, 0], np.cross(ax, [1, 0, 0]) * 0.014, ax * 0.016)          # jembatan antar-tabung
    for sx in (1, -1):
        p0 = c0 + [sx * 0.033, 0, 0] - ax * 0.012
        m.tube([p0, p0 + ax * 0.042, p0 + ax * 0.044, p0 + ax * 0.07], [0.0185, 0.0185, 0.0215, 0.0215], n=10, caps=False)
        m.tube([p0 - ax * 0.012, p0], [0.014, 0.0185], n=10, caps=False)
    m.box([0, B.yc + 0.02, B.zc - B.b - t - 0.014], [0.03, 0, 0], [0, 0.02, 0], [0, 0, 0.012])    # baterai (penyeimbang)
    out.append(m)
    le = Mesh('nvg_lens', mat_lens, ('bone', 'head'), prio=2.0)
    for sx in (1, -1):
        p0 = c0 + [sx * 0.033, 0, 0] - ax * 0.012
        for pe, rr in ((p0 + ax * 0.068, 0.0195), (p0 - ax * 0.0115, 0.0125)):
            x = np.array([1.0, 0, 0]); y = np.cross(ax, x)
            a = np.arange(10) / 10 * 2 * math.pi
            rim = pe + rr * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y)
            le.grid(np.stack([rim, np.tile(pe, (10, 1))]), wrap=True)
    out.append(le)
    return out


def plate_carrier(B, mat_body, mat_web, mat_pouch, mat_accent):
    """plate carrier: panel depan/belakang berpita MOLLE, tali bahu, cummerbund, 3 kantong magasin, radio, kantong admin, tanda amber"""
    out = []
    ys = np.linspace(1.045, 1.47, 13); nb = 48
    zc, R, th = B.hull(ys, nb=nb, band=0.028, xmax=0.24)
    t = 0.024
    rows = B.ring_pts(ys, zc, R, th, t)
    mask = np.zeros((len(ys) - 1, nb + 1), dtype=bool)
    side = np.zeros_like(mask)
    for k in range(len(ys) - 1):
        ym = 0.5 * (ys[k] + ys[k + 1])
        for j in range(nb):
            tj = 0.5 * (th[j] + th[(j + 1) % nb]) if j < nb - 1 else math.pi
            af = abs(tj); ab = math.pi - af
            if af < 0.98:
                ok = 1.07 < ym < 1.445 - 0.075 * max(0.0, 1 - af / 0.42)
            elif ab < 0.98:
                ok = 1.07 < ym < 1.46 - 0.03 * max(0.0, 1 - ab / 0.35)
            else:
                ok = False
                side[k, j] = 1.075 < ym < 1.25
            mask[k, j] = ok
    m = Mesh('carrier', mat_web, ('bone', 'chest'), tris=1500, prio=1.15)
    m.grid(rows, wrap=True, mask=mask)
    inner = B.ring_pts(ys, zc, R, th, 0.004)
    K, J = mask.shape
    edge = Mesh('carrier_tepi', mat_body, ('bone', 'chest'), tris=700)
    rw = np.concatenate([rows, rows[:, :1]], axis=1); iw = np.concatenate([inner, inner[:, :1]], axis=1)
    for k in range(K):
        for j in range(nb):
            if not mask[k, j]:
                continue
            j1 = j + 1
            for (dk, dj, e) in ((-1, 0, ((k, j), (k, j1))), (1, 0, ((k + 1, j1), (k + 1, j))), (0, -1, ((k + 1, j), (k, j))), (0, 1, ((k, j1), (k + 1, j1)))):
                kk, jj = k + dk, (j + dj) % nb
                if 0 <= kk < K and mask[kk, jj]:
                    continue
                (a0, b0), (a1, b1) = e
                edge.grid(np.array([[rw[a0, b0], rw[a1, b1]], [iw[a0, b0], iw[a1, b1]]]))
    # cummerbund (sabuk sisi) sedikit lebih tipis
    cb = B.ring_pts(ys, zc, R, th, 0.014)
    edge.grid(cb, wrap=True, mask=side)
    fr = lambda th_, y_: rows[int(np.argmin(np.abs(ys - y_))), int(np.argmin(np.abs(th - th_)))]
    for sx in (1, -1):  # tali bahu
        u = np.linspace(0, 1, 13)[:, None]
        p0 = fr(sx * 0.6, 1.43); p1 = fr(sx * (math.pi - 0.6), 1.45)
        mid = np.array([sx * 0.118, 1.61, 0.5 * (p0[2] + p1[2])])
        path = p0 * (1 - u) ** 2 + mid * 2 * u * (1 - u) + p1 * u ** 2
        pp, nn = B.onto(path, 0.017, ref=np.array([0, 1.38, 0.5 * (p0[2] + p1[2])]))
        tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(nn, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        edge.grid(np.stack([pp - sd * 0.03, pp + nn * 0.006 - sd * 0.026, pp + nn * 0.006 + sd * 0.026, pp + sd * 0.03], axis=1))
    out += [m, edge]
    p = Mesh('carrier_kantong', mat_pouch, ('bone', 'chest'), tris=500, prio=1.2)

    def pouch(mesh, th_, y_, w, h, d, taper=0.9):
        c = fr(th_, y_); n_ = nrm(np.array([math.sin(th_), 0, math.cos(th_)])); tx = np.cross([0, 1, 0], n_)
        mesh.box(c + n_ * d * 0.5, tx * w * 0.5, np.array([0, h * 0.5, 0]), n_ * d * 0.5, taper=taper)
        return c, n_, tx
    for q in range(3):  # magasin: badan + tutup
        c, n_, tx = pouch(p, (q - 1) * 0.40, 1.17, 0.068, 0.12, 0.04)
        p.box(c + n_ * 0.043 + [0, 0.035, 0], tx * 0.036, np.array([0, 0.028, 0]), n_ * 0.004)
    pouch(p, 0.36, 1.36, 0.05, 0.09, 0.032)        # radio
    c, n_, tx = pouch(p, 0.36, 1.36, 0.012, 0.012, 0.012)
    p.tube([c + [0.012, 0.045, 0] + n_ * 0.02, c + [0.014, 0.13, 0] + n_ * 0.022], 0.0035, n=5)  # antena
    pouch(p, -0.3, 1.345, 0.09, 0.052, 0.02)       # admin
    for sx in (1, -1):
        pouch(p, sx * 1.42, 1.16, 0.085, 0.11, 0.032)
    out.append(p)
    a = Mesh('carrier_tanda', mat_accent, ('bone', 'chest'), prio=2.0)
    c, n_, tx = pouch(a, -0.3, 1.405, 0.055, 0.02, 0.006, taper=1.0)  # tanda regu amber di dada kanan
    out.append(a)
    return out


def knee_pads(B, mat_pad, mat_strap):
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        cx, cy = 0.1 * sg, 0.505
        nu, nv = 7, 8
        pts = np.zeros((nv, nu, 3)); ok = True
        for i in range(nv):
            for j in range(nu):
                u, v = j / (nu - 1) * 2 - 1, i / (nv - 1) * 2 - 1
                x, y = cx + u * 0.052 * math.sqrt(max(1 - 0.35 * v * v, 0)), cy + v * 0.078
                hit, n = B.ray((x, y, 0.5), (0, 0, -1), 1.0)
                if hit is None:
                    ok = False; hit = np.array([x, y, 0.06])
                dome = (1 - u * u) * (1 - v * v)
                pts[i, j] = hit + np.array([0, 0, 0.007 + 0.016 * dome ** 0.6])
        m = Mesh('lutut_' + S, mat_pad, ('bone', 'shin' + S), prio=1.2)
        m.grid(pts)
        out.append(m)
        s = Mesh('lutut_tali_' + S, mat_strap, ('bone', 'shin' + S))
        for yy in (cy - 0.06, cy - 0.025):
            pp, nn = B.around(cx, yy, 0.0, lift=0.005)
            s.grid(np.stack([pp + [0, -0.011, 0], pp + nn * 0.003, pp + [0, 0.011, 0]], axis=0), wrap=True)
        out.append(s)
    return out


def belt_pockets(B, mat_belt, mat_pocket, mat_buckle, paha='LR', tebal=1.0):
    """sabuk taktis + kantong kargo di paha luar + sarung pistol paha kanan (tali melingkari paha). paha = sisi yang diberi kantong/sarung
    ('LR' bawaan; kostum bundel Ranger '': sabuk saja, tanpa kantong kargo & sarung pistol); tebal = skala jarak sabuk dari badan (bawaan 1;
    Ranger 0,55: sabuk kulit pipih, bukan simpai/ban)"""
    out = []
    ys = np.linspace(0.975, 1.03, 3)
    zc, R, th = B.hull(ys, nb=48)
    b = Mesh('sabuk_taktis', mat_belt, ('skin',), tris=300)
    b.grid(B.ring_pts(ys, zc, R, th, np.array([0.011, 0.014, 0.011]) * tebal if tebal != 1.0 else np.array([0.011, 0.014, 0.011])), wrap=True)
    out.append(b)
    j0 = int(np.argmin(np.abs(th)))
    k = Mesh('sabuk_gesper', mat_buckle, ('near', (0.0, 1.0, zc[1] + R[1][j0])), prio=1.5)
    k.box([0, 1.002, zc[1] + R[1][j0] + (0.017 if tebal == 1.0 else 0.003 + 0.014 * tebal)], [0.026, 0, 0], [0, 0.021, 0], [0, 0, 0.005], taper=0.85)
    out.append(k)
    for S, sg in (('L', 1), ('R', -1)):
        if S not in paha:
            continue
        p = Mesh('kargo_' + S, mat_pocket, ('bone', 'thigh' + S), prio=1.1)
        hit, n = B.ray((sg * 0.5, 0.70, 0.0), (-sg, 0, 0), 1.0)
        if hit is None:
            continue
        if S == 'L':   # kantong kargo: badan + tutup
            p.box(hit + [sg * 0.014, 0, 0], [0, 0, 0.055], [0, 0.07, 0], [sg * 0.016, 0, 0], taper=0.9)
            p.box(hit + [sg * 0.032, 0.045, 0], [0, 0, 0.058], [0, 0.026, 0], [sg * 0.004, 0, 0])
        else:          # sarung pistol paha: pelat + sarung + gagang
            hit2, _ = B.ray((sg * 0.5, 0.76, 0.0), (-sg, 0, 0), 1.0)
            hit = hit if hit2 is None else hit2
            p.box(hit + [sg * 0.008, 0, 0], [0, 0, 0.05], [0, 0.075, 0], [sg * 0.006, 0, 0])
            p.box(hit + [sg * 0.03, -0.012, 0.004], [0, 0.012, 0.03], [0, 0.07, -0.012], [sg * 0.016, 0, 0], taper=0.85)
            p.box(hit + [sg * 0.03, 0.075, -0.016], [0, 0.008, 0.016], [0, 0.03, -0.01], [sg * 0.012, 0, 0], taper=0.8)
            s = Mesh('kargo_tali_' + S, mat_belt, ('bone', 'thigh' + S))
            for yy in (0.80, 0.71):
                pp, nn = B.around(0.1 * sg, yy, 0.0, lift=0.004)
                s.grid(np.stack([pp + [0, -0.013, 0], pp + nn * 0.003, pp + [0, 0.013, 0]], axis=0), wrap=True)
            # tali gantung dari sabuk ke pelat
            s.box([hit[0] + sg * 0.012, 0.9, 0.0], [0, 0, 0.016], [0, 0.085, 0], [sg * 0.003, 0, 0])
            out.append(s)
        out.append(p)
    return out


# ============================================================ GARUDA EMAS ============================================================
def garuda_helm(B, mat_gold, mat_red, mat_feather):
    """helm-mahkota berparuh (burung pemangsa bergaya, desain sendiri): kubah emas, pelindung pipi, paruh-visor di atas
    hidung, jambul bilah bulu menyapu ke belakang, pita dahi merah hati. BUKAN lambang negara: tanpa perisai/pita/simbol."""
    out = []
    t = 0.02
    brim = lambda th: B.yc + np.where(np.cos(th) >= 0.3, 0.040, np.where(np.cos(th) >= -0.2, 0.040 - 0.13 * (0.3 - np.cos(th)) / 0.5, -0.090 + 0.015 * np.clip(-np.cos(th) - 0.2, 0, 1)))
    h = Mesh('helm', mat_gold, ('bone', 'head'), tris=700, prio=1.5)
    rows, th = B.skull_shell(t, brim, nt=36, nr=9)
    h.grid(rows, wrap=True)
    rim = np.stack([rows[-1], rows[-1] * [0.9, 1, 1]]); rim[1, :, 2] = B.zc + (rows[-1, :, 2] - B.zc) * 0.9
    h.grid(rim, wrap=True)
    # paruh: punggung melengkung dari dahi ke depan-bawah, penampang V terbalik, menyempit ke ujung kait
    zf = B.zc + B.b + t; y0 = B.yc + 0.058
    ns, ncol = 8, 5
    pts = np.zeros((ns, ncol, 3))
    for i in range(ns):
        s = i / (ns - 1)
        ctr = np.array([0, y0 - 0.006 * s - 0.062 * s ** 2.4, zf - 0.012 + 0.082 * s - 0.016 * s ** 3])
        w = 0.05 * (1 - s) ** 0.75 + 0.002
        drop = 0.032 * (1 - 0.55 * s)
        for j, u in enumerate(np.linspace(-1, 1, ncol)):
            pts[i, j] = ctr + [u * w, -abs(u) ** 1.3 * drop, -abs(u) * 0.014 * (1 - s)]
    bk = Mesh('paruh', mat_gold, ('bone', 'head'), prio=1.8)
    bk.grid(pts)
    out += [h, bk]
    # pita dahi merah hati (email) + permata dahi
    r = Mesh('helm_pita', mat_red, ('bone', 'head'), prio=1.5)
    nt = 36
    th2 = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    yb = brim(th2)
    ring = np.zeros((2, nt, 3))
    for i, dy in enumerate((0.004, 0.024)):
        ph = np.arccos(np.clip((yb + dy - B.yc) / (B.crv + t + 0.003), -1, 1))
        ring[i] = B.skull(th2, ph, t + 0.003)
    r.grid(ring, wrap=True, mask=(np.cos(np.concatenate([th2, th2[:1]])) > -0.25)[None, :].repeat(1, axis=0))
    out.append(r)
    # jambul: 5 bilah di garis tengah menyapu ke belakang + 2×2 bilah samping dari pelipis
    f = Mesh('jambul', mat_feather, ('bone', 'head'), tris=260, prio=1.3)
    for k, (ph, L, w) in enumerate(((0.55, 0.13, 0.05), (0.2, 0.17, 0.056), (-0.15, 0.2, 0.06), (-0.5, 0.2, 0.058), (-0.85, 0.17, 0.052))):
        root = B.skull(0.0 if ph >= 0 else math.pi, abs(ph), t - 0.004)
        d = nrm([0, 0.62 + 0.25 * ph, -0.78 + 0.1 * ph])
        f.leaf(root, d, [1.0, 0, 0], L, w, nu=3, nv=5, bend=0.0, cup=0.0)
    for sx in (1, -1):
        for k, (dy, L, yaw) in enumerate(((0.035, 0.17, 0.25), (0.005, 0.14, 0.05))):
            root = B.skull(sx * 1.25, 1.2 - dy * 6, t - 0.003)
            d = nrm([sx * 0.22, 0.28 + yaw, -0.93])
            f.leaf(root, d, [sx * 1.0, 0.25, 0.2], L, 0.05, nu=3, nv=5, bend=0.06, cup=0.08)
    out.append(f)
    return out


def garuda_wings(B, mat_feather, mat_gold):
    """sayap terlipat di punggung (statis untuk M2): tiap sisi 3 ruas (pangkal → siku → pergelangan → ujung) dengan bulu
    penutup, sekunder, dan primer menjuntai ke bawah. Lebar total ≤ 0,4 m, puncak ≤ kepala + 0,25 m."""
    out = []
    ys = np.array([1.40]); zc, R, th = B.hull(ys, nb=48, xmax=0.24)
    zb = zc[0] - R[0][int(np.argmax(np.abs(th)))]
    fe = Mesh('sayap_bulu', mat_feather, ('bone', 'chest'), tris=2300, prio=1.0, tris1=480)  # LOD1 total ≤ 6,5 rb
    bo = Mesh('sayap_rangka', mat_gold, ('bone', 'chest'), tris=420, prio=1.2)
    for sg in (1, -1):
        root = np.array([sg * 0.07, 1.40, zb - 0.015])
        elbow = np.array([sg * 0.115, 1.585, zb - 0.085])
        wrist = np.array([sg * 0.165, 1.44, zb - 0.12])
        tipj = np.array([sg * 0.17, 1.22, zb - 0.135])
        bo.tube([root, 0.5 * (root + elbow) + [0, 0.01, -0.01], elbow], [0.024, 0.02, 0.018], n=7)   # rangka tabung r ≥ 1,8 cm (§43)
        bo.tube([elbow, 0.5 * (elbow + wrist) + [sg * 0.008, 0.012, -0.004], wrist], [0.018, 0.016, 0.014], n=7)
        bo.tube([wrist, tipj], [0.014, 0.008], n=6)
        bo.ellipsoid(elbow, 0.025, 0.025, 0.025, nu=8, nv=5)
        bo.ellipsoid(root + [0, 0.0, 0.004], 0.036, 0.045, 0.026, nu=8, nv=5)  # dudukan di punggung
        back = np.array([-sg * 0.10, 0.0, -1.0])
        # primer: dari pergelangan → ujung jari, menjuntai ke bawah; makin ke luar makin panjang
        npr = 8
        for k in range(npr):
            f = k / (npr - 1)
            r0 = wrist * (1 - f) + tipj * f + [0, 0, -0.004 - 0.003 * k]
            d = nrm([sg * (0.03 - 0.07 * f), -1.0, -0.10 + 0.05 * f])
            fe.leaf(r0, d, back, 0.40 + 0.14 * f, 0.062, nu=3, nv=6, bend=-0.02, cup=0.06)
        # sekunder: sepanjang siku → pergelangan
        nse = 7
        for k in range(nse):
            f = (k + 0.5) / nse
            r0 = elbow * (1 - f) + wrist * f + [0, -0.004, -0.010 - 0.002 * k]
            d = nrm([-sg * (0.22 - 0.2 * f), -1.0, -0.06])
            fe.leaf(r0, d, back, 0.36 - 0.05 * abs(f - 0.6), 0.066, nu=3, nv=6, bend=-0.02, cup=0.06)
        # penutup (covert): baris pendek menutupi pangkal bulu, dua lapis
        for lay, (L, off) in enumerate(((0.17, -0.022), (0.11, -0.03))):
            nco = 8
            for k in range(nco):
                f = (k + 0.5) / nco
                seg = (root * (1 - f * 2) + elbow * f * 2) if f < 0.5 else (elbow * (2 - f * 2) + wrist * (f * 2 - 1))
                r0 = seg + [0, 0.012 - 0.012 * lay, off]
                d = nrm([-sg * 0.16 * (1 - f), -1.0, -0.12])
                fe.leaf(r0, d, back, L, 0.058, nu=3, nv=4, bend=-0.03, cup=0.08, tip=0.5)
        # lapis kedua (§43: sayap tipis dari samping): primer & sekunder berselang setengah jarak, 2,5 cm lebih ke belakang
        for k in range(npr - 1):
            f = (k + 0.5) / (npr - 1)
            r0 = wrist * (1 - f) + tipj * f + [0, 0.01, -0.029 - 0.003 * k]
            d = nrm([sg * (0.03 - 0.07 * f), -1.0, -0.13 + 0.05 * f])
            fe.leaf(r0, d, back, 0.34 + 0.12 * f, 0.058, nu=3, nv=5, bend=-0.03, cup=0.07)
        for k in range(nse - 1):
            f = (k + 1.0) / nse
            r0 = elbow * (1 - f) + wrist * f + [0, 0.004, -0.035 - 0.002 * k]
            d = nrm([-sg * (0.22 - 0.2 * f), -1.0, -0.1])
            fe.leaf(r0, d, back, 0.3 - 0.05 * abs(f - 0.6), 0.06, nu=3, nv=5, bend=-0.03, cup=0.07)
        # bulu bahu (skapular) menutup pangkal ke arah tulang belakang
        for k in range(4):
            r0 = root + [-sg * 0.012 * k, 0.03 - 0.03 * k, -0.02]
            fe.leaf(r0, nrm([-sg * 0.25, -1.0, -0.05]), back, 0.2 - 0.02 * k, 0.06, nu=3, nv=4, bend=-0.02, cup=0.08)
        # bulu penutup pangkal (§43): tiga baris pendek mengembang di atas dudukan, menebalkan siluet samping di pangkal
        for lay in range(3):
            for k in range(3):
                r0 = root + [sg * (0.01 + 0.018 * k), 0.05 - 0.02 * lay, -0.018 - 0.016 * lay]
                fe.leaf(r0, nrm([sg * (0.18 + 0.1 * k), -1.0, -0.35 - 0.1 * lay]), back, 0.12 + 0.02 * lay, 0.055, nu=3, nv=4, bend=-0.04, cup=0.1, tip=0.5)
    # goyangan ringan (M3): satu ruas pegas per sayap, berpangkal di dudukan punggung; bobot naik dari pangkal ke ujung
    roots = {}
    for sg in (1, -1):
        r = np.array([sg * 0.07, 1.40, zb - 0.015])
        roots[sg] = (r, add_chain(B, 'sayap' + ('L' if sg > 0 else 'R'), 'chest', [r, r + [sg * 0.10, -0.42, -0.12]], stiff=26, damp=3.5, grav=0.25, slack=0.07, limit=16))

    def wing_w(P):
        O = np.zeros((len(P), NBW), dtype=np.float32)
        for sg in (1, -1):
            r, j = roots[sg]
            m = (P[:, 0] * sg) >= 0
            t = sstep(0.03, 0.30, np.linalg.norm(P - r, axis=1)) * m
            O[:, j] += t; O[:, BI['chest']] += (1 - t) * m
        return O
    fe.wspec = ('fn', wing_w); bo.wspec = ('fn', wing_w)
    out += [fe, bo]
    return out


def dodot(B, mat, mat_tail, mat_gold, y_top=1.04, y_low=0.56, n=8):
    """kain dodot di pinggang: belakang & samping selutut, terbuka meninggi di depan, ekor wiron menjuntai di tengah depan,
    sabuk emas dengan kepala sabuk bundar"""
    out = []
    nb = 56; nrow = 14
    zc0, R0, th = B.hull(np.linspace(y_top, y_low, nrow), nb=nb)
    hem = y_low + (0.88 - y_low) * np.exp(-(th / 0.62) ** 2)
    pts = np.zeros((nrow, nb, 3)); q = np.zeros((nrow, nb, 2))
    for j in range(nb):
        ys = np.linspace(y_top, hem[j], nrow)
        for k, y in enumerate(ys):
            kk = (y_top - y) / (y_top - y_low) * (nrow - 1)
            k0 = int(min(math.floor(kk), nrow - 2)); fr = kk - k0
            r_h = R0[:k0 + 2, j].max() if k0 > 0 else R0[0, j]   # jatuh dari bagian terlebar di atasnya
            r = max(R0[k0, j] * (1 - fr) + R0[k0 + 1, j] * fr, r_h * (0.985 ** (kk - np.argmax(R0[:k0 + 2, j])))) + 0.024 + 0.035 * (k / (nrow - 1)) ** 2
            z = zc0[k0] * (1 - fr) + zc0[k0 + 1] * fr
            pts[k, j] = (r * math.sin(th[j]), y, z + r * math.cos(th[j]))
            q[k, j] = ((th[j] + math.pi) / (2 * math.pi), k / (nrow - 1))
    wf = skirt_rig(B, 'dodot', [0.95, 0.75, 0.53], ('thigh', 'thigh'), n=n, off=0.024)
    m = Mesh('dodot', mat, ('fn', wf), tris=1500)
    m.grid(pts, wrap=True, q=q)
    out.append(m)
    # ekor wiron depan
    w = Mesh('dodot_ekor', mat_tail, ('fn', wf), tris=400)
    ysw = np.linspace(y_top - 0.02, 0.50, 12); nc = 9
    zc1, R1, _ = B.hull(ysw, nb=nb)
    Rd = drape_radii(R1, 0.03, taper=0.99)
    pw = np.zeros((len(ysw), nc, 3)); qw = np.zeros((len(ysw), nc, 2))
    for k, y in enumerate(ysw):
        f = k / (len(ysw) - 1)
        half = 0.04 + 0.03 * f
        for j in range(nc):
            u = j / (nc - 1) * 2 - 1
            tj = u * half / 0.17
            r = np.interp(tj, th, Rd[k]) + 0.012 + (0.012 if j % 2 else 0.0) + 0.01 * f
            pw[k, j] = (r * math.sin(tj), y - 0.02 * f * (1 - abs(u)), zc1[k] + r * math.cos(tj))
            qw[k, j] = (j / (nc - 1) * 4, f)
    w.grid(pw, q=qw)
    out.append(w)
    # sabuk
    yb = np.linspace(y_top - 0.035, y_top + 0.03, 3)
    zc2, R2, _ = B.hull(yb, nb=nb)
    g = Mesh('sabuk', mat_gold, ('skin',), tris=350, prio=1.3)
    g.grid(B.ring_pts(yb, zc2, R2, th, np.array([0.03, 0.034, 0.03])), wrap=True)
    j0 = int(np.argmin(np.abs(th)))
    zf = zc2[1] + R2[1][j0] + 0.036
    out.append(g)
    b = Mesh('sabuk_kepala', mat_gold, ('near', (0.0, y_top, zf - 0.03)), prio=2.0)
    b.ellipsoid([0, y_top - 0.002, zf], 0.04, 0.04, 0.012, nu=12, nv=5)
    out.append(b)
    return out


# ============================================================ ONDEL-ONDEL (M3b) ============================================================
def _smooth2(a, k=1):
    """penghalus 3×3 berulang untuk kisi (m, n) / (m, n, d)"""
    for _ in range(k):
        b = a.copy()
        b[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
        a = b.copy()
        a[:, 1:-1] = (b[:, :-2] + 2 * b[:, 1:-1] + b[:, 2:]) / 4
    return a


def _smooth_wrap(R, k=1):
    """penghalus 3×3 untuk kisi (baris = elevasi, kolom = keliling yang menyambung)"""
    for _ in range(k):
        Rp = np.concatenate([R[:, -1:], R, R[:, :1]], axis=1)
        Rc = (Rp[:, :-2] + 2 * Rp[:, 1:-1] + Rp[:, 2:]) / 4
        Rr = Rc.copy(); Rr[1:-1] = (Rc[:-2] + 2 * Rc[1:-1] + Rc[2:]) / 4
        R = Rr
    return R


class KepalaOndel:
    """bentuk cangkang kepala ondel: jarak radial R(θ, elevasi) dari pusat c; dipakai topeng, rambut ijuk, dan kembang kelapa"""

    def __init__(self, B):
        self.c = np.array([0.0, B.yc - 0.035, B.zc + 0.004])
        self.nt, self.ne = 36, 16
        self.th = (np.arange(self.nt) + 0.5) / self.nt * 2 * math.pi - math.pi  # 0 = depan
        self.E = np.stack([np.linspace(self.elmin(t), 1.45, self.ne) for t in self.th], axis=1)   # (ne, nt)
        D = self.dirs(self.th[None, :], self.E)
        # muka depan b + 4,2 cm & pipi +1,0 cm (WIP b + 5 cm, pipi +1,6 cm): garis bidik SMG (pipi menempel) masuk 1,3 cm ke pipi kanan
        # cangkang (tembus.js ondel m1 smg bidik 0,07 → 1,31 cm)
        rx, ryu, ryd, rzf, rzb = B.a + 0.032, (B.top - self.c[1]) + 0.028, 0.125, B.b + 0.042, B.b + 0.03
        ry = np.where(D[..., 1] > 0, ryu, ryd); rz = np.where(D[..., 2] > 0, rzf, rzb)
        R = 1.0 / np.sqrt((D[..., 0] / rx) ** 2 + (D[..., 1] / ry) ** 2 + (D[..., 2] / rz) ** 2)
        T, E = self.th[None, :], self.E
        g = lambda a, b, sa, sb: np.exp(-(((T - a) / sa) ** 2 + ((E - b) / sb) ** 2))
        # dahi & pipi menggembung, hidung bulat, rahang dibulatkan
        R = R + 0.014 * g(0, 0.5, 0.7, 0.35) + 0.010 * (g(0.75, -0.3, 0.38, 0.3) + g(-0.75, -0.3, 0.38, 0.3)) + 0.02 * g(0, -0.1, 0.17, 0.14) - 0.012 * g(0, -0.98, 0.55, 0.22)
        # kepala asli + 1,2 cm: sinar dari luar ke dalam; kena di bawah dagu/tengkuk (leher, kerah) diabaikan
        need = np.zeros_like(R)
        for i in range(self.ne):
            for j in range(self.nt):
                d = D[i, j]; L = R[i, j] + 0.06
                hit, _n = B.ray(self.c + d * L, -d, L)
                if hit is not None and hit[1] > self.c[1] - 0.15:
                    need[i, j] = np.linalg.norm(hit - self.c) + 0.012
        for _ in range(3):
            R = _smooth_wrap(np.maximum(R, need))
        self.R = np.maximum(R, need)
        self.D = D
        self.top = float(self.R[-1].mean())

    @staticmethod
    def elmin(t):
        return -1.08 + 0.2 * (1 - np.cos(t)) / 2     # rahang (depan) −62° … tengkuk (belakang) −50°

    @staticmethod
    def dirs(th, el):
        th, el = np.broadcast_arrays(th, el)
        return np.stack([np.cos(el) * np.sin(th), np.sin(el), np.cos(el) * np.cos(th)], axis=-1)

    def r_at(self, th, el):
        """R di (θ, elevasi) sembarang: per kolom interpolasi elevasi, lalu antar kolom (keliling menyambung)"""
        th = np.atleast_1d(np.asarray(th, dtype=np.float64)); el = np.broadcast_to(np.asarray(el, dtype=np.float64), th.shape)
        cols = np.array([[np.interp(e, self.E[:, j], self.R[:, j]) for j in range(self.nt)] for e in el])    # (n, nt)
        tt = np.concatenate([self.th - 2 * math.pi, self.th, self.th + 2 * math.pi])
        return np.array([np.interp(((t + math.pi) % (2 * math.pi)) - math.pi, tt, np.tile(cols[k], 3)) for k, t in enumerate(th)])

    def pt(self, th, el, off=0.0):
        r = self.r_at(th, el) + off
        return self.c + r[:, None] * self.dirs(np.atleast_1d(th), np.broadcast_to(el, np.atleast_1d(th).shape))


def kepala_ondel(B, mat_face, mat_dark, mat_ijuk, mat_rim=None):
    """kepala ondel-ondel (kreasi sendiri, tanpa atribut agama): cangkang membulat yang MEMBUNGKUS seluruh kepala — dahi & pipi
    menggembung, hidung bulat, rahang membulat — dari rahang/tengkuk sampai ubun-ubun (jarak = maks(bentuk, kepala asli + 1,2 cm)).
    Wajah dicat bahan 'topeng' (q = θ/1,3 melintang, tinggi dagu→dahi; mata besar & alis), kumis bergulung & alis timbul 3D, bibir
    dalam (ketebalan) di tepi bawah. Rambut ijuk hitam menutup belakang & atas kepala sampai tengkuk dan menjuntai sedikit — dari
    samping & belakang tidak ada kulit/rambut kepala asli. → (meshes, KepalaOndel) untuk kembang_kelapa"""
    out = []
    H = KepalaOndel(B)
    c, R, E, th, D = H.c, H.R, H.E, H.th, H.D
    ne, nt = R.shape
    pts = c + R[..., None] * D
    pole = np.repeat((c + np.array([0, H.top, 0]))[None, None, :], nt, axis=1)
    rows = np.concatenate([pts, pole], axis=0)
    y0 = B.yc - 0.14
    q = np.zeros(rows.shape[:2] + (2,))
    q[..., 0] = th[None, :] / 1.3
    q[..., 1] = np.clip((rows[..., 1] - y0) / 0.21, 0, 0.9)
    m = Mesh('kepala', mat_face, ('bone', 'head'), tris=1300, prio=2.2)
    m.grid(rows, wrap=True, q=q)
    # tepi bawah bertebal (bibir kayu 8 mm ke dalam)
    edge = pts[0]; inset = edge + (np.array([0, edge[:, 1].mean(), c[2]])[None, :] - edge) * np.array([0.1, 0, 0.1])[None, :] + np.array([0, 0.005, 0])
    m.grid(np.stack([inset, edge], axis=0), wrap=True, q=np.repeat(q[:1], 2, axis=0))
    out.append(m)
    # kumis: di depan cangkang setinggi bawah hidung (lingkaran mendatar mengikuti lengkung wajah); alis timbul
    k = Mesh('topeng_kumis', mat_dark, ('bone', 'head'), prio=1.8)
    ym = B.yc - 0.075
    em = math.asin(np.clip((ym - c[1]) / H.r_at(0.0, -0.2)[0], -1, 1))
    Rm = H.r_at(0.0, em)[0] * math.cos(em)

    def front(x, y, lift=0.004):
        e = math.asin(np.clip((y - c[1]) / (Rm + 0.02), -1, 1)); t = math.asin(np.clip(x / max(Rm * math.cos(e), 1e-3), -1, 1))
        return H.pt(t, e, lift)[0]
    for sx in (1, -1):
        path = [front(sx * 0.008, ym), front(sx * 0.045, ym - 0.014, 0.006), front(sx * 0.08, ym - 0.005, 0.006), front(sx * 0.098, ym + 0.018, 0.006), front(sx * 0.088, ym + 0.036, 0.005)]
        k.tube(path, [0.009, 0.013, 0.011, 0.008, 0.005], n=8)
        bp = [front(sx * a, B.yc + 0.03 + 0.008 * (1 - abs(a - 0.045) / 0.035), 0.004) for a in (0.012, 0.045, 0.078)]
        k.tube(bp, [0.005, 0.008, 0.005], n=6)
    out.append(k)
    # rambut ijuk: belakang & atas (keliling |θ| ≥ θh(elevasi)), menjuntai 3 baris di bawah tengkuk, ujung bergerigi
    nh = 22
    th_h = lambda e: 1.28 - 0.7 * np.clip((e + 0.2) / 1.5, 0, 1) ** 1.3
    els = np.concatenate([np.linspace(KepalaOndel.elmin(math.pi), 1.42, 14)])
    hair = []
    for e in els:
        t0 = th_h(e); tt = np.linspace(t0, 2 * math.pi - t0, nh)
        # baris terbawah terangkat +1 cm (memudar ke atas): tepi bawah cangkang di tengkuk hanya ±1 cm dari leher, tanpa ini baris
        # dasar ijuk sejajar kerah dan kerah menembus tirai ijuk (render: pita gading di tengkuk, juga saat kepala lurus)
        hair.append(H.pt(tt, e, 0.012 + 0.010 * sstep(-0.45, -0.85, e)))
    hair = np.array(hair)                                   # (14, nh, 3), baris pertama = tepi tengkuk
    hang = []
    base = hair[0]; out_d = np.stack([np.sin(np.linspace(th_h(els[0]), 2 * math.pi - th_h(els[0]), nh)), np.zeros(nh), np.cos(np.linspace(th_h(els[0]), 2 * math.pi - th_h(els[0]), nh))], axis=1)
    for kk in (3, 2, 1):
        drop = 0.024 * kk + (0.016 * (np.arange(nh) % 2) if kk == 3 else 0)
        hang.append(base + out_d * 0.006 * kk - np.array([0, 1.0, 0]) * drop[..., None] if np.ndim(drop) else base + out_d * 0.006 * kk - np.array([0, drop, 0]))
    rows_h = np.concatenate([np.array(hang), hair], axis=0)
    qh = np.zeros(rows_h.shape[:2] + (2,)); qh[..., 0] = np.linspace(0, 1, nh)[None, :]; qh[..., 1] = np.linspace(0, 1, len(rows_h))[:, None]
    hm = Mesh('rambut_ijuk', mat_ijuk, ('bone', 'head'), tris=700, prio=1.6)
    hm.grid(rows_h, q=qh)
    out.append(hm)
    if mat_rim is not None:
        # tepi topeng (rancangan: "bertepi kayu"; bahan dari pemanggil, ondel = emas): satu tabung tertutup r 6 mm membingkai wajah — bibir bawah di tepi cangkang (|θ| < θh), naik di garis rambut kiri
        # (θ = +θh(e)), melintas ubun-ubun, turun di garis rambut kanan; menutup tepi mentah ijuk & bibir bawah sebahan wajah
        t0 = th_h(-1.0)
        lip = [H.pt(t, KepalaOndel.elmin(t), 0.004)[0] for t in np.linspace(-t0, t0, 9)]
        es = np.linspace(KepalaOndel.elmin(t0), 1.42, 7)[1:]
        left = [H.pt(th_h(e), e, 0.008)[0] for e in es]
        top = [H.pt(t, 1.42, 0.008)[0] for t in np.linspace(th_h(1.42), -th_h(1.42), 4)[1:-1]]
        right = [H.pt(-th_h(e), e, 0.008)[0] for e in es[::-1][:-1]]
        loop = np.array(lip + left + top + right + [lip[0]])
        rm = Mesh('topeng_tepi', mat_rim, ('bone', 'head'), tris=250, prio=1.6)
        rm.tube(loop, 0.006, n=5, caps=False)
        out.append(rm)
    return out, H


def kembang_kelapa(B, mat_band, mat_stick, mat_flower, n_stick=12, head=None):
    """mahkota kembang kelapa: pita emas melingkar di dahi + 12 tangkai memancar dari ubun-ubun (kipas setengah lingkaran
    menghadap depan-atas), tiap ujung bunga kertas berwarna (warna per tangkai dari q.x di bahan 'bunga'). 4 rantai pegas × 1 ruas
    (tiga tangkai per rantai) → tangkai bergoyang saat berlari."""
    out = []
    t = 0.016
    nt = 36
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    yb = B.yc + 0.03 + 0.012 * np.cos(th)
    band = np.zeros((3, nt, 3)); qb = np.zeros((3, nt, 2))
    for i, (dy, tt) in enumerate(((0.0, t), (0.022, t + 0.004), (0.044, t))):
        if head is not None:  # duduk di cangkang kepala ondel: tiga baris elevasi 0,50–0,74 rad (di atas alis)
            # di luar rambut ijuk (+12 mm) di belakang: tepi pita +4 mm, baris tengah +8 mm di atas ijuk (WIP +14 mm: tengah 12 mm)
            band[i] = head.pt(th, 0.5 + 0.12 * i, tt - 0.01 + 0.010 * sstep(0.75, 0.95, np.abs(th)))
        else:
            ph = np.arccos(np.clip((yb + dy - B.yc) / (B.crv + tt), -1, 1))
            band[i] = B.skull(th, ph, tt)
        qb[i, :, 0] = (th + math.pi) / (2 * math.pi); qb[i, :, 1] = i / 2
    mb = Mesh('kembang_pita', mat_band, ('bone', 'head'), prio=1.6)
    mb.grid(band, wrap=True, q=qb)
    out.append(mb)
    # akar tangkai: lingkaran kecil di puncak kepala sedikit ke belakang
    top = np.array([0.0, B.yc + B.crv + t - 0.01, B.zc - 0.015]) if head is None else head.c + np.array([0.0, head.top - 0.006, -0.01])
    st = Mesh('kembang_tangkai', mat_stick, None, prio=1.2)
    fl = Mesh('kembang_bunga', mat_flower, None, tris=900, prio=1.4)
    groups = []
    for k in range(n_stick):
        # air mancur: tangkai mengelilingi ubun-ubun (semua azimut, dua tingkat kemiringan) supaya terbaca dari depan, samping,
        # dan belakang (render pertama: kipas datar menghadap depan, tipis dari samping)
        ph = 2 * math.pi * k / n_stick + 0.13
        el = math.radians(28 if k % 2 == 0 else 52)
        d = nrm([math.sin(el) * math.sin(ph), math.cos(el), math.sin(el) * math.cos(ph) + 0.12])
        root = top + np.array([math.sin(ph) * 0.03, 0.0, math.cos(ph) * 0.03])
        L = 0.2 + 0.035 * (k % 3 == 0) - 0.02 * (k % 2)
        side = nrm(np.cross(d, [0, 1.0, 0]) + np.array([1e-4, 0, 0]))
        mid = root + d * L * 0.55 + nrm(np.array([math.sin(ph), 0, math.cos(ph)])) * 0.015
        tip = root + d * L
        st.tube([root, mid, tip], [0.0038, 0.0032, 0.0026], n=5, caps=False)
        # bunga: bola kecil + 5 kelopak kertas mengelilingi
        q0 = (k + 0.5) / n_stick
        m0 = fl.n
        fl.ellipsoid(tip, 0.016, 0.016, 0.016, nu=8, nv=5)
        for p in range(5):
            ang = p / 5 * 2 * math.pi
            pd = nrm(side * math.cos(ang) + np.cross(d, side) * math.sin(ang) + d * 0.35)
            fl.leaf(tip, pd, d, 0.034, 0.03, nu=3, nv=4, bend=0.1, cup=0.1, tip=0.5)
        for gi in range(len(fl.Q)):
            if gi >= len(fl.Q) - 6:
                fl.Q[gi] = np.stack([np.full(len(fl.Q[gi]), q0), fl.Q[gi][:, 1] if fl.Q[gi].shape[1] > 1 else np.zeros(len(fl.Q[gi]))], axis=1)
        groups.append((int(((ph + math.pi / 4) % (2 * math.pi)) // (math.pi / 2)), root, tip))  # 4 rantai: depan, kiri, belakang, kanan
    # 4 rantai pegas: tiap rantai = rata-rata akar & ujung kelompoknya
    joints = []
    for g in range(4):
        R0 = np.mean([r for gg, r, _ in groups if gg == g], axis=0); T0 = np.mean([tp for gg, _, tp in groups if gg == g], axis=0)
        joints.append((R0, add_chain(B, f'kembang{g}', 'head', [R0, T0], stiff=22, damp=2.6, grav=0.25, slack=0.07, limit=28)))
    gtip = [np.array([tp for gg, _, tp in groups if gg == g]) for g in range(4)]

    def kw(P):
        O = np.zeros((len(P), NBW), dtype=np.float32)
        d2 = np.stack([np.min(np.linalg.norm(P[:, None] - gtip[g][None], axis=2), axis=1) for g in range(4)], axis=1)
        gsel = np.argmin(d2, axis=1)
        r = np.linalg.norm(P - top, axis=1)
        w = sstep(0.04, 0.12, r)
        O[:, BI['head']] = 1 - w
        for g in range(4):
            O[gsel == g, joints[g][1]] += w[gsel == g]
        return O
    st.wspec = ('fn', kw); fl.wspec = ('fn', kw)
    out += [st, fl]
    return out


def _sash_loop(B, a0, a1, z_front, width, lift, n=40):
    """selempang miring: irisan badan oleh bidang lewat bahu (a0) & pinggul seberang (a1) → lingkar (n titik) + normal keluar"""
    a0, a1 = np.asarray(a0, dtype=np.float64), np.asarray(a1, dtype=np.float64)
    c = 0.5 * (a0 + a1); c[2] = z_front
    u = nrm(a0 - a1); u[2] = 0; u = nrm(u)
    z = np.array([0, 0, 1.0])
    pts, nor = [], []
    for k in range(n):
        ang = k / n * 2 * math.pi
        d = nrm(u * math.cos(ang) + z * math.sin(ang))
        hit, nn = B.ray(c + d * 0.6, -d, 0.75)              # dari luar ke dalam: permukaan terluar (termasuk jubah)
        if hit is None:
            hit, nn = c + d * 0.2, d
        pts.append(hit + d * lift); nor.append(d)
    return np.array(pts), np.array(nor), np.cross(u, z)


def selempang_kotak(B, mat, mat_knot=None):
    """selempang kain kotak (poleng) dari bahu kiri ke pinggul kanan, melingkar badan; simpul + dua ujung menjuntai di pinggul kanan"""
    out = []
    p, nrm_, side = _sash_loop(B, (0.115, 1.52, 0.0), (-0.17, 1.0, 0.0), 0.0, 0.085, 0.012)
    m = Mesh('selempang', mat, ('skin',), tris=700, prio=1.1)
    w = 0.045
    pc, nc = np.concatenate([p, p[:1]]), np.concatenate([nrm_, nrm_[:1]])          # lingkar tertutup (baris pertama diulang)
    m.grid(np.stack([pc - side * w, pc - side * w * 0.2 + nc * 0.003, pc + side * w * 0.2 + nc * 0.003, pc + side * w], axis=1))
    out.append(m)
    # simpul & ujung menjuntai di pinggul kanan depan
    k = int(np.argmin(np.linalg.norm(p - np.array([-0.15, 1.02, 0.15]), axis=1)))
    c0 = p[k] + nrm_[k] * 0.012
    kn = Mesh('selempang_simpul', mat_knot or mat, ('near', tuple(p[k])), prio=1.2)
    kn.ellipsoid(c0, 0.035, 0.028, 0.02, nu=10, nv=5)
    for dx, L in ((0.02, 0.2), (-0.025, 0.17)):
        kn.grid(np.array([[c0 + [dx - 0.03, 0, 0], c0 + [dx + 0.03, 0, 0]], [c0 + [dx - 0.035, -L, 0.012], c0 + [dx + 0.035, -L, 0.012]]]))
    out.append(kn)
    return out


def _skin_hull(B, ys, nb=40, band=0.02, yneck=1.47, xneck=0.10):
    """selubung cembung KULIT saja (tanpa lengan) per tinggi — Body.hull memakai semua lapisan (jubah) sehingga terlalu lebar.
    Di atas yneck hanya |x| ≤ xneck (leher, bukan trapezius/bahu): tanpa ini dalaman & pangkal kerah jadi corong selebar bahu
    (render pertama: "sayap" gading di tengkuk, rancangan poles R2)"""
    th = -math.pi + (np.arange(nb) + 0.5) * 2 * math.pi / nb
    Dd = np.stack([np.sin(th), np.cos(th)], axis=1)
    sk = B.skin; P = sk['rest']
    arm = sk['ow'][:, [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(axis=1)
    Pb = P[arm < 0.35]
    zc = np.zeros(len(ys)); R = np.zeros((len(ys), nb))
    for k, y in enumerate(ys):
        q = Pb[(np.abs(Pb[:, 1] - y) < band) & (np.abs(Pb[:, 0]) < (xneck if y > yneck else 0.3))]
        if len(q) < 4:
            zc[k] = zc[k - 1] if k else 0.0; R[k] = R[k - 1] if k else 0.06
            continue
        zc[k] = 0.5 * (q[:, 2].min() + q[:, 2].max())
        R[k] = (np.stack([q[:, 0], q[:, 2] - zc[k]], axis=1) @ Dd.T).max(axis=0)
    for _ in range(2):
        R = (np.roll(R, 1, axis=1) + 2 * R + np.roll(R, -1, axis=1)) / 4
    return zc, R, th


def dalaman_kerah(B, head, mat_inner, mat_trim):
    """dalaman gading (deskripsi katalog: "dalaman gading") di bawah jubah dari dada atas sampai pangkal leher + kerah tegak gading
    bertepi emas sampai masuk ke tepi bawah cangkang kepala — tanpa kapelet, garis leher jubah memperlihatkan kulit dada/leher.
    Bobot: dalaman ikut badan menurut tinggi (seperti kulit), kerah dada <-> kepala seperti kulit leher."""
    out = []
    ys = np.linspace(1.30, 1.50, 6)   # puncak 1,50 (WIP 1,53): pangkal leher, tidak naik ke trapezius
    zc, R, th = _skin_hull(B, ys, nb=40)
    rows = np.zeros((len(ys), len(th), 3))
    for k, y in enumerate(ys):
        r = R[k] + 0.002; rows[k, :, 0] = r * np.sin(th); rows[k, :, 1] = y; rows[k, :, 2] = zc[k] + r * np.cos(th)
    m = Mesh('dalaman', mat_inner, ('skin',), tris=260, prio=1.0, seams=True)
    m.grid(rows, wrap=True)
    out.append(m)
    # kerah: dari pangkal leher (1,50) sampai 1,5 cm di atas tepi bawah cangkang kepala (masuk ke dalam cangkang)
    tb = np.array([head.pt(t, KepalaOndel.elmin(t), 0.0)[0, 1] for t in th])
    ytop = np.minimum(tb + 0.015, 1.70)
    nk = 5
    rk = np.zeros((nk, len(th), 3))
    for k in range(nk):
        f = k / (nk - 1); yk = 1.50 + (ytop - 1.50) * f
        zq, Rq, _ = _skin_hull(B, np.array([float(np.mean(yk))]), nb=40, band=0.025)
        r = Rq[0] + 0.004 + 0.003 * (1 - f)   # kerah tegak sempit (WIP +7..11 mm): tidak menembus tirai ijuk di tengkuk
        rk[k, :, 0] = r * np.sin(th); rk[k, :, 1] = yk; rk[k, :, 2] = zq[0] + r * np.cos(th)

    yh = float(ytop.min()) - 0.005

    def leher(P):  # dada di pangkal → kepala di cincin atas (di dalam cangkang). Baur kulit leher 1,575–1,695 (WIP) = kerah 95 % dada:
        O = np.zeros((len(P), len(C3.BONES)), dtype=np.float32)    # kepala berputar 28,6° saat siaga → puncak kerah keluar di tengkuk
        h = sstep(1.51, yh, P[:, 1])
        O[:, BI['chest']] = 1 - h; O[:, BI['head']] = h
        return O
    kc = Mesh('kerah', mat_inner, ('fn', leher), tris=220, prio=1.2, seams=True)
    kc.grid(rk, wrap=True)
    out.append(kc)
    tr = Mesh('kerah_tepi', mat_trim, ('fn', leher), prio=1.2)   # pita emas di tepi atas & bawah kerah
    cz = float(np.mean(rk[:, :, 2]))
    for a, b in ((rk[nk - 2] + (rk[nk - 1] - rk[nk - 2]) * 0.55, rk[nk - 1]), (rk[0], rk[0] + (rk[1] - rk[0]) * 0.45)):
        o = a.copy(); o[:, 1] = 0; o[:, 2] -= cz
        o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        tr.grid(np.stack([a + o * 0.0015, b + o * 0.0015], axis=0), wrap=True)
    out.append(tr)
    return out


# ============================================================ KABUT KOTA (M3b) ============================================================
def respirator(B, mat_can, mat_ring, mat_valve):
    """dua tabung filter di kiri-kanan mulut (di atas masker kain dari paket CC0) + katup buang di tengah; cincin oranye keselamatan"""
    out = []
    ym = B.yc - 0.105
    # depan masker dari LUAR (sinar dari dalam kepala kena rongga mulut lebih dulu → tabung tertanam di wajah, tertutup tudung)
    hit, n = B.ray((0, ym, B.zc + 0.4), (0, 0, -1), 0.5)
    zf = hit[2] if hit is not None else B.zc + B.b + 0.03
    c = Mesh('respirator_tabung', mat_can, ('bone', 'head'), tris=420, prio=1.6)
    r = Mesh('respirator_cincin', mat_ring, ('bone', 'head'), prio=1.8)
    for sx in (1, -1):  # dua filter di depan-samping mulut, condong ke luar & bawah (tampak di bukaan tudung)
        base = np.array([sx * 0.04, ym - 0.012, zf - 0.006])
        ax = nrm([sx * 0.55, -0.25, 0.8])
        c.tube([base - ax * 0.004, base + ax * 0.03], 0.026, n=12)
        r.tube([base + ax * 0.011, base + ax * 0.019], 0.0275, n=12, caps=False)
        r.tube([base + ax * 0.029, base + ax * 0.0315], 0.021, n=12)
    out += [c, r]
    v = Mesh('respirator_katup', mat_valve, ('bone', 'head'), prio=1.8)
    v.box([0, ym - 0.022, zf + 0.01], [0.016, 0, 0], [0, 0.016, 0], [0, 0, 0.011], taper=0.75)
    out.append(v)
    return out


def _superelips(nu, nv, n=6.0):
    """kisi satuan kotak membulat (superelipsoid |x|^n+|y|^n+|z|^n = 1): nv baris bawah -> atas, nu kolom keliling (0 = depan)"""
    u = np.arange(nu) / nu * 2 * math.pi - math.pi; v = np.linspace(-math.pi / 2 * 0.98, math.pi / 2 * 0.98, nv)
    U, Vv = np.meshgrid(u, v)
    d = np.stack([np.cos(Vv) * np.sin(U), np.sin(Vv), np.cos(Vv) * np.cos(U)], axis=-1)
    return d / (np.sum(np.abs(d) ** n, axis=-1, keepdims=True) ** (1.0 / n)), u, v


def tas_dada(B, mat_bag, mat_flap, mat_strap, mat_buckle, gap=0.006):
    """tas dada (sling) di dada kiri bawah: badan kotak membulat (superelipsoid) yang punggungnya mengikuti dada (celah `gap`), tutup
    (flap) menutup atas & depan atas, gesper baja + tali pengunci, cincin D di sudut atas, tali oranye dari cincin kanan melewati bahu
    kanan ke punggung lalu kembali ke cincin kiri. Kaku terhadap badan (bobot kulit menurut tinggi, tanpa pegas): tidak berayun masuk ke
    dada saat lari/jongkok/tiarap. gap 6 mm (bukan 4): dada jaket di bawah tas membawa ±30 % bobot lengan atas kiri (MakeHuman), jadi
    saat lengan kiri memegang senjata dada jaket naik ±6 mm ke arah tas (tas_cek: 4 mm → celah min −0,36 cm)."""
    out = []
    hx, hy, hz = 0.082, 0.06, 0.027
    cx, cy = 0.075, 1.30

    def zs(x, y):  # permukaan depan badan/jaket di (x, y)
        hit, _n = B.ray((x, y, 0.6), (0, 0, -1), 1.2)
        return hit[2] if hit is not None else 0.1
    # tubuh sempit (f1): pusat tas bergeser ke tengah sampai tepi luarnya masih di depan dada (permukaan di tepi luar setinggi tengah &
    # atas tas tidak > 3 cm di belakang permukaan di pusat). Tanpa ini sudut belakang-luar tas f1 tertarik ke samping rusuk (z 0,06) dan
    # dimasuki jaket berbobot lengan saat lengan kiri memegang senjata (tas_cek2 f1: −1,0 cm)
    zmid = lambda x: min(zs(x, cy), zs(x, cy + hy * 0.6))
    z0 = zmid(cx)
    while cx > 0.05 and zmid(cx + hx * 0.95) < z0 - 0.03:
        cx -= 0.004
    zb = max(zs(cx + a * hx * 0.8, cy + b * hy * 0.8) for a in (-1, 0, 1) for b in (-1, 0, 1))
    c = np.array([cx, cy, zb + gap + hz])
    S, u, v = _superelips(28, 14)
    S = S * np.array([hx, hy, hz])
    P = c + S
    back = np.clip(-S[..., 2] / hz, 0, 1)            # 1 di punggung tas
    for i in range(P.shape[0]):
        for j in range(P.shape[1]):
            if back[i, j] > 0.15:                    # punggung tas menempel ke dada: z = permukaan + gap (dibaurkan ke bentuk bulat),
                zt = max(zs(P[i, j, 0], P[i, j, 1]) + gap, c[2] - hz - 0.06)  # paling jauh 6 cm di belakang bidang punggung
                P[i, j, 2] = P[i, j, 2] + (zt - P[i, j, 2]) * min(1.0, back[i, j] * 1.2)
    C3.log(f'   tas dada: pusat x {cx:.3f} (semula 0,075), bidang punggung z {zb + gap:.3f}')
    bag = Mesh('tas', mat_bag, ('skin',), tris=520, prio=1.3, seams=True)
    bag.grid(P, wrap=True)
    out.append(bag)
    # tutup: salinan +3 mm di bagian atas (v >= 42 %) yang menghadap depan (|u| < 2 rad), seluruh lingkar dekat puncak
    nv, nu = P.shape[:2]
    nn = P - c; nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-9)
    F = P + nn * 0.003
    i0 = int(nv * 0.42)
    mask = np.zeros((nv - 1, nu), dtype=bool)
    for i in range(nv - 1):
        for j in range(nu):
            mask[i, j] = i >= i0 and (abs(u[j]) < 2.0 or i >= nv - 3)
    flap = Mesh('tas_tutup', mat_flap, ('skin',), tris=240, prio=1.3, seams=True)
    flap.grid(F, wrap=True, mask=mask)
    out.append(flap)
    # gesper di tepi bawah tutup (depan tengah) + lidah; cincin D di sudut atas
    jf = int(np.argmin(np.abs(u)))
    gp = F[i0, jf] + np.array([0.0, -0.002, 0.004])
    bk = Mesh('tas_gesper', mat_buckle, ('skin',), prio=1.8)
    bk.box(gp, [0.014, 0, 0], [0, 0.011, 0], [0, 0, 0.003])
    bk.tube([gp + [0, -0.010, 0.002], gp + [0, 0.010, 0.002]], 0.0022, n=6)
    # cincin D berdiri di sudut atas (bidang x–y, pangkal di bawah tutup); WIP: pusat cincin di dalam superelips → tak terlihat
    ring_top = {}
    for sx in (1, -1):
        xr = c[0] + sx * hx * 0.8; yb = c[1] + hy * (1 - 0.8 ** 6) ** (1 / 6) - 0.002; zr = c[2]
        bk.tube([[xr - 0.011, yb, zr], [xr - 0.011, yb + 0.008, zr], [xr - 0.006, yb + 0.015, zr], [xr, yb + 0.017, zr],
                 [xr + 0.006, yb + 0.015, zr], [xr + 0.011, yb + 0.008, zr], [xr + 0.011, yb, zr]], 0.002, n=6, caps=False)  # ujung tertanam di tas
        ring_top[sx] = np.array([xr, yb + 0.017, zr])
    out.append(bk)
    ts = Mesh('tas_tali_kunci', mat_strap, ('skin',), prio=1.4)       # tali pengunci dari tutup ke gesper
    ts.box(gp + [0, 0.018, -0.0025], [0.009, 0, 0], [0, 0.022, 0], [0, 0, 0.0015])
    out.append(ts)
    # tali bahu: dari cincin D kanan (-x) naik melewati bahu kanan, punggung, kembali ke cincin D kiri (+x); ujung menyempit ke cincin
    s = Mesh('tas_tali', mat_strap, ('skin',), tris=420, seams=True)
    a0 = ring_top[-1]; a1 = ring_top[1]
    path = np.array([a0, [-0.1, 1.42, 0.13], [-0.13, 1.53, 0.04], [-0.12, 1.5, -0.08], [-0.02, 1.33, -0.14], [0.11, 1.15, -0.12], [0.17, 1.17, 0.0], a1])
    uu = np.linspace(0, 1, len(path)); u2 = np.linspace(0, 1, 30)
    sm = np.stack([np.interp(u2, uu, path[:, k]) for k in range(3)], axis=1)
    pp, nr = B.onto(sm, 0.010, ref=np.array([0, 1.3, 0]))
    pp[0], pp[-1] = a0, a1
    tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
    sd = np.cross(nr, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
    k = np.arange(len(pp)); wk = np.minimum(1.0, 0.55 + 0.15 * np.minimum(k, k[::-1]))[:, None]   # selebar cincin di kedua ujung
    s.grid(np.stack([pp - sd * 0.019 * wk, pp + nr * 0.004 - sd * 0.017 * wk, pp + nr * 0.004 + sd * 0.017 * wk, pp + sd * 0.019 * wk], axis=1))
    out.append(s)
    return out


# ============================================================ M3b-2: bantu bersama ============================================================
def eye_center(B):
    """pusat kedua mata (pose diam) dari bagian 'eye' MakeHuman: (y, z depan) → (yc_mata, z_depan_mata)"""
    E = next((p['rest'] for p in B.var['parts'] if p['kind'] == 'eye'), None)
    if E is None or not len(E):
        return B.yc - 0.035, B.zc + B.b - 0.01
    return float(E[:, 1].mean()), float(E[:, 2].max())


def chain_w(P, pts, j0, parent, base=0.35, knee=0.03):
    """bobot pita/ekor yang mengikuti satu rantai pegas pts (pose diam; ruas k = tulang j0+k): parameter busur titik terdekat di
    polilinia → induk di pangkal (memudar sepanjang `base` × ruas pertama), ruas k di tengahnya, baur ±knee di sambungan"""
    pts = np.asarray(pts, dtype=np.float64); n = len(pts) - 1
    L = np.linalg.norm(pts[1:] - pts[:-1], axis=1); cum = np.concatenate([[0], np.cumsum(L)])
    best = np.full(len(P), 1e9); s = np.zeros(len(P))
    for k in range(n):
        a, d = pts[k], pts[k + 1] - pts[k]
        t = np.clip(((P - a) @ d) / max(d @ d, 1e-12), 0, 1)
        dist = np.linalg.norm(P - (a + t[:, None] * d), axis=1)
        m = dist < best; best[m] = dist[m]; s[m] = cum[k] + t[m] * L[k]
    O = np.zeros((len(P), NBW), dtype=np.float32)
    wp = 1 - sstep(0.0, base * L[0], s)
    O[:, BI[parent]] = wp
    seg = np.zeros((len(P), n))
    for k in range(n):
        up = 1.0 if k == 0 else 1 - sstep(cum[k] - knee, cum[k] + knee, s)
        lo = 1.0 if k == n - 1 else sstep(cum[k + 1] - knee, cum[k + 1] + knee, s)
        seg[:, k] = up * lo
    seg /= np.maximum(seg.sum(axis=1, keepdims=True), 1e-9)
    for k in range(n):
        O[:, j0 + k] = (1 - wp) * seg[:, k]
    return O


def surface_w(B, pool='all', k=3, lengan=True):
    """bobot = rata-rata bobot k verteks permukaan terdekat (pose diam): bagian yang menempel di pakaian/kulit ikut deformasinya
    (selempang di atas jas, manset di atas kulit lengan). pool 'all' = semua lapisan, 'skin' = kulit saja. lengan=False (rompi
    ikut='luar', revisi G1 kostum bundel): verteks berbobot lengan ≥ 0,25 tidak dipakai dan sisa bobot lengan dibuang (dinormalkan),
    supaya tepi lubang lengan tidak ikut lengan (Angklung a2: regang rompi 31× saat payung, kapsul rompi×lengan 7,8 cm)"""
    from mathutils.kdtree import KDTree
    P = B.skin['rest'] if pool == 'skin' else B.P
    O = B.skin['ow'] if pool == 'skin' else B.O
    if not lengan:
        ai = [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]
        Oa = np.asarray(O, dtype=np.float64)[:, :len(C3.BONES)]
        keep = Oa[:, ai].sum(axis=1) < 0.25
        P = np.asarray(P)[keep]; O = Oa[keep].copy(); O[:, ai] = 0
        O = O / np.maximum(O.sum(axis=1, keepdims=True), 1e-6)
    kd = KDTree(len(P))
    for i, v in enumerate(P):
        kd.insert(Vector(v), i)
    kd.balance()

    def f(Q):
        out = np.zeros((len(Q), len(C3.BONES)), dtype=np.float32)
        for i, q in enumerate(Q):
            hits = kd.find_n(Vector(q), k)
            w = np.array([1.0 / max(d, 1e-4) for _, _, d in hits])
            out[i] = (np.array([O[j][:len(C3.BONES)] for _, j, _ in hits]) * w[:, None]).sum(axis=0) / w.sum()
        return out
    return f


def manset_tangan(B, mat, overlap=0.04, lift=0.004, name='manset', flare=0.0, tangan=0.05, baris=5, tris=120, keluar=False):
    """manset/pangkal sarung tangan (M3b-2 lanjutan): tabung pendek di lengan bawah dari ujung lengan baju (verteks pakaian berbobot
    lengan bawah terendah, + overlap ke dalam lengan baju) sampai pangkal tangan (slot tangan teratas − 1 cm). Menutup sela kulit
    lengan bawah di antara manset & sarung tangan (uji kulit hijau saat bidik). Bobot = verteks kulit terdekat (ikut lengan & pergelangan).
    flare: tambahan angkat (m) yang tumbuh kuadratik ke ujung lengan baju (corong gauntlet; kostum bundel). tangan: ujung bawah tabung =
    verteks kulit berbobot tangan > 0,5 tertinggi − tangan (bawaan 0,05 = masuk ke pangkal sarung tangan; tangan telanjang, kostum bundel
    G2 Pelayang: 0 = berhenti di batas kulit tangan/pergelangan, manset rajut jaket). baris: cincin sepanjang tabung (bawaan 5; Penari
    Piring 9: tali busur antarcincin memotong lengkung pergelangan yang menekuk, kulit punggung pergelangan tembus saat lobiSmg).
    keluar: permukaan menghadap keluar (Saudagar revisi). Bawaan False = urutan lama, normal menghadap KE DALAM (tak terlihat di game: bahan dua sisi; kostum
    terkirim Layang/Piring/Perak/Kawah memakainya, dibiarkan supaya bangun ulangnya identik)"""
    out = []
    sk = B.skin; P, O, sl = sk['rest'], sk['ow'], sk.get('slot')
    for S, sg in (('L', 1), ('R', -1)):
        fo, ha = BI['fore' + S], BI['hand' + S]
        cl = np.concatenate([p['rest'][(p['ow'][:, fo] > 0.5) & (p['rest'][:, 0] * sg > 0.1)] for p in B.var['parts'] if p['kind'] == 'cloth' and not p.get('bl') and len(p['rest'])] or [np.zeros((0, 3))])
        hand = P[(O[:, ha] > 0.5) & (P[:, 0] * sg > 0.1)]
        if not len(cl) or not len(hand):
            continue
        ys = float(cl[:, 1].min()) + overlap; yh = float(hand[:, 1].max()) - tangan   # menutup pangkal tangan (bobot tangan < 0,5 = slot kulit)
        if ys <= yh + 0.01:
            continue
        ax = hand[hand[:, 1] > yh - 0.02]; cx, cz = float(ax[:, 0].mean()), float(ax[:, 2].mean())
        kb = baris - 1
        rows = [B.around(cx + (0.2 * sg - cx) * f, y, cz * (1 - f), n=12, lift=lift + flare * f * f, rmax=0.08)[0] for f, y in ((k / kb, ys - (ys - yh) * (1 - k / kb)) for k in range(baris))]
        m = Mesh(f'{name}_{S}', mat, ('fn', surface_w(B, 'skin', 3)), tris=tris, prio=1.1)
        m.grid(np.array(rows) if keluar else np.array(rows)[::-1], wrap=True)
        out.append(m)
    return out


def gelang_lengan(B, mat, mat_lis, bawah=0.014, atas=0.06, lift=0.004, tebal=0.004, n=18, nrow=6, name='gelang', tris=170, tris_lis=170):
    """gelang lebar kaku di LUAR ujung lengan baju (Perak Kotagede, perbaikan manset): menutup ujung lengan baju yang bergerigi. Cincin
    disampel hanya di dalam lengan baju (di bawahnya sinar mengenai jempol → bibir runcing), jari-jari dihaluskan (Fourier ≤ 2, selubung di
    luar sampel), lalu diteruskan `bawah` m melewati ujung lengan baju ke arah tangan; atas = panjang di atas ujung. Bibir berdinding +
    muka dalam (mat_lis). Kaku ke lengan bawah"""
    out = []
    th = np.arange(n) / n * 2 * math.pi
    A = np.stack([np.ones(n), np.cos(th), np.sin(th), np.cos(2 * th), np.sin(2 * th)], axis=1)
    tr = _arm_tree(B)
    for S, sg in (('L', 1), ('R', -1)):
        fo = BI['fore' + S]
        cl = [p['rest'][(p['ow'][:, fo] > 0.5) & (p['rest'][:, 0] * sg > 0.1)] for p in B.var['parts'] if p['kind'] == 'cloth' and not p.get('bl') and len(p['rest'])]
        cl = np.concatenate(cl) if cl else np.zeros((0, 3))
        if not len(cl):
            continue
        ye = float(cl[:, 1].min())
        C, R = [], []
        ys = np.linspace(ye + 0.008, ye + atas, nrow - 1)
        for y in ys:
            cx, cz = _sumbu_lengan(B, S, y)
            q = _outer_ring(B, y, th, axis=(cx, cz), r0=0.12, rmax=0.06, tree=tr)
            r = np.linalg.norm(q[:, [0, 2]] - np.array([cx, cz]), axis=1)
            h = A @ np.linalg.lstsq(A, r, rcond=None)[0]
            C.append((cx, cz)); R.append(h + max(0.0, float(np.percentile(r - h, 90))) + lift)
        C, R = np.array(C), np.array(R)
        ys = np.concatenate([[ye - bawah], ys]); C = np.concatenate([C[:1] + (C[:1] - C[1:2]) * 0.5, C]); R = np.concatenate([R[:1], R])
        ring = lambda d: np.stack([C[:, :1] + (R + d) * np.sin(th), np.repeat(ys[:, None], n, 1), C[:, 1:] + (R + d) * np.cos(th)], axis=-1)
        lu, da = ring(0.0), ring(-tebal)
        W = ('bone', 'fore' + S)
        m = Mesh(f'{name}_{S}', mat, W, tris=tris, prio=1.2); m.grid(lu, wrap=True)
        li = Mesh(f'{name}_{S}_lis', mat_lis, W, tris=tris_lis, prio=1.2)
        li.grid(np.stack([da[0], lu[0]]), wrap=True); li.grid(np.stack([lu[-1], da[-1]]), wrap=True); li.grid(da[::-1], wrap=True)
        out += [m, li]
    return out


def neck_head_w(y0, y1):
    """bobot leher: dada di bawah y0 → kepala di atas y1 (seperti kulit leher MakeHuman, baur halus)"""
    def f(P):
        O = np.zeros((len(P), len(C3.BONES)), dtype=np.float32)
        h = sstep(y0, y1, P[:, 1]); O[:, BI['chest']] = 1 - h; O[:, BI['head']] = h
        return O
    return f


def _outer_ring(B, y, th, axis=(0.0, 0.0), r0=0.4, rmax=None, lift=0.0, tree=None):
    """titik permukaan TERLUAR (sinar dari luar ke sumbu) pada tinggi y di sudut th (0 = depan, + = kiri) → (n, 3). tree: BVH lain
    (mis. lengan saja, _arm_tree) — bawaan B.tree"""
    out = np.zeros((len(th), 3))
    for k, t in enumerate(th):
        d = np.array([math.sin(t), 0.0, math.cos(t)])
        o = np.array([axis[0], y, axis[1]]) + d * r0
        if tree is None:
            hit, _n = B.ray(o, -d, r0)
        else:
            hit = tree.ray_cast(Vector(o), Vector(-d), r0)[0]
            hit = None if hit is None else np.array(hit)
        r = r0 * 0.25 if hit is None else float(np.linalg.norm((hit - np.array([axis[0], y, axis[1]]))[[0, 2]]))
        if rmax is not None:
            r = min(r, rmax)
        out[k] = (axis[0] + (r + lift) * math.sin(t), y, axis[1] + (r + lift) * math.cos(t))
    return out


def gaiter(B, mat, mat_strap, side, y0, y1, lift=0.008, nst=2, satu_sisi=False):
    """pelindung betis kain (gaiter) satu sisi: tabung dari y0 (menutup bibir sepatu/bot) sampai y1 + `nst` tali melingkar;
    sumbu betis dari pusat titik kulit/sepatu kaki itu di tiap tinggi. side = 'L' (+x) | 'R' (−x). Kaku ke tulang betis.
    satu_sisi=True (kostum bundel G2 Ranger, betis telanjang di atas gaiter): sinar hanya mengenai kaki sisi itu (_kaki_tree), tanpa
    palang ke betis seberang; bawaan False = perilaku lama"""
    sg = 1 if side == 'L' else -1
    out = []
    ys = np.linspace(y0, y1, 7)
    rows = []
    for y in ys:
        q = B.P[(np.abs(B.P[:, 1] - y) < 0.02) & (B.P[:, 0] * sg > 0.02) & (B.arms < 0.3)]
        cx, cz = (float(np.median(q[:, 0])), float(np.median(q[:, 2]))) if len(q) > 8 else (0.1 * sg, 0.0)
        rows.append(_outer_ring(B, y, np.arange(14) / 14 * 2 * math.pi, axis=(cx, cz), r0=0.16, rmax=0.11, lift=lift,
                                tree=_kaki_tree(B, side) if satu_sisi else None))  # permukaan terluar (celana/sepatu)
    rows = np.array(rows)
    # sedikit menggembung di tengah (kain longgar), kelim bawah menutup bibir bot
    ctr = rows.mean(axis=1, keepdims=True); f = np.linspace(0, 1, len(ys))[:, None, None]
    rows = ctr + (rows - ctr) * (1.0 + 0.06 * np.sin(f * math.pi))
    m = Mesh('gaiter_' + side, mat, ('bone', 'shin' + side), tris=240, prio=1.1, seams=True)
    m.grid(rows, wrap=True)
    out.append(m)
    s = Mesh('gaiter_tali_' + side, mat_strap, ('bone', 'shin' + side), prio=1.1)
    for k in range(nst):
        i = 1 + k * max(1, (len(ys) - 3) // max(nst - 1, 1))
        r = rows[i]; c = r.mean(axis=0); o = r - c; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        s.grid(np.stack([r + o * 0.002 + [0, -0.011, 0], r + o * 0.005, r + o * 0.002 + [0, 0.011, 0]], axis=0), wrap=True)
    out.append(s)
    return out


# ============================================================ DEBU MERAPI (M3b-2) ============================================================
def helm_m1(B, mat_shell, mat_rim, mat_strap, t=0.024):
    """helm tempur bertutup kain (cadangan rancangan §11: helm CC0 M1 72 rb segitiga tak bisa dipangkas di bawah 10 rb — jaring
    penutupnya ribuan komponen lepas): kubah mengikuti tengkuk + t, tepi turun di samping & belakang, bibir tepi menebal, tali dagu tipis"""
    out = []
    brim = lambda th: B.yc + np.where(np.cos(th) >= 0, 0.045 - 0.07 * (1 - np.cos(th)) ** 1.5 / 1.0, -0.025 - 0.03 * np.clip(-np.cos(th), 0, 1))
    m = Mesh('helm', mat_shell, ('bone', 'head'), tris=700, prio=1.4, seams=True)
    rows, th = B.skull_shell(t, brim, nt=36, nr=10)
    m.grid(rows, wrap=True)
    out.append(m)
    e = rows[-1]; cz = np.array([0, 0, B.zc])
    o = e - cz; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    rim = Mesh('helm_bibir', mat_rim, ('bone', 'head'), tris=200, prio=1.3)
    rim.grid(np.stack([e + [0, 0.012, 0] + o * 0.002, e + o * 0.008, e + o * 0.006 + [0, -0.006, 0], e + [0, -0.004, 0] - o * 0.008], axis=0), wrap=True)
    out.append(rim)
    ye, ze = eye_center(B)
    st = Mesh('helm_tali', mat_strap, ('bone', 'head'), prio=1.2)
    for sx in (1, -1):
        k = int(np.argmin(np.abs(th - sx * 1.45)))
        a = e[k] + [0, -0.004, 0]
        pts = [a, a + [0, -0.05, 0.015], np.array([sx * 0.045, ye - 0.115, B.zc + B.b * 0.55])]
        pp, nn = B.onto(np.array(pts), 0.004, ref=np.array([0, ye - 0.06, B.zc]))
        pp[0] = a
        st.tube(pp, 0.0045, n=5, caps=False)
    out.append(st)
    return out


def goggle(B, mat_frame, mat_lens, mat_strap, hw=0.074, hh=0.026, depth=0.02, dy=0.0, tali=True, hidung=0.010, bingkai=(0.06, 0.12, 0.05, 0.1)):
    """kacamata debu (turunan nvg, desain sendiri): satu bingkai karet lebar menutup kedua mata — dinding dari kulit wajah ke lensa
    (cembung mengikuti lengkung kepala), lensa gelap mengilap, tali karet melingkar ke belakang di atas helm/kepala (sinar dari luar).
    dy: geser naik dari tinggi mata (kostum bundel: goggle di dahi). tali=False (kostum bundel G2 Pelayang): tanpa tali — talinya dibuat
    bandana() di atas kain bandana, yang tidak ikut disinari; bawaan True = perilaku lama. hidung = dalam lekuk hidung di tengah tepi bawah
    bingkai (bawaan 0,010 = lama; 0 = tepi bawah lurus untuk goggle di dahi). bingkai = lebar cincin bingkai luar (x, y) dan dinding tengah
    (x, y) relatif setengah lebar/tinggi lensa (bawaan (0,06; 0,12; 0,05; 0,1) = lama)"""
    out = []
    ye, ze = eye_center(B)
    ye += dy
    zc = B.zc
    nu = 28
    u = np.arange(nu) / nu * 2 * math.pi
    # garis bingkai: superelips (sudut membulat), sedikit turun di tengah (hidung)
    sx = np.sign(np.cos(u)) * np.abs(np.cos(u)) ** 0.55 * hw
    sy = np.sign(np.sin(u)) * np.abs(np.sin(u)) ** 0.7 * hh - hidung * np.exp(-(sx / 0.022) ** 2) * (np.sin(u) < 0)
    face = np.zeros((nu, 3)); lens = np.zeros((nu, 3))
    R0 = (ze + depth) - zc
    for k in range(nu):
        x, y = sx[k], ye + sy[k]
        hit, _n = B.ray((x, y, zc + 0.4), (0, 0, -1), 0.6)
        zf = hit[2] if hit is not None else ze - 0.01
        face[k] = (x, y, zf + 0.002)
        a = math.asin(np.clip(x / R0, -0.95, 0.95))            # lensa = silinder tegak berpusat di sumbu kepala
        lens[k] = (R0 * math.sin(a), y, zc + R0 * math.cos(a))
        if lens[k, 2] < face[k, 2] + 0.006:
            lens[k, 2] = face[k, 2] + 0.006
    fr = Mesh('goggle', mat_frame, ('bone', 'head'), tris=300, prio=1.6)
    mid = face + (lens - face) * 0.5 + np.array([0, 0, 0.0])
    ring_o = lens + (lens - lens.mean(axis=0)) * np.array([bingkai[0], bingkai[1], 0])[None, :]
    fr.grid(np.stack([face, mid + (lens - lens.mean(axis=0)) * np.array([bingkai[2], bingkai[3], 0])[None, :], ring_o, lens], axis=0), wrap=True)
    out.append(fr)
    le = Mesh('goggle_lensa', mat_lens, ('bone', 'head'), tris=60, prio=1.6)
    c0 = lens.mean(axis=0) + np.array([0, 0, 0.004])
    le.grid(np.stack([lens, np.tile(c0, (nu, 1))]), wrap=True)
    out.append(le)
    if not tali:
        return out
    # tali: dari sisi bingkai (|x| = hw) melingkar ke belakang setinggi mata, di luar helm/kulit (+4 mm)
    st = Mesh('goggle_tali', mat_strap, ('bone', 'head'), tris=120, prio=1.3)
    th = np.linspace(math.asin(min(0.95, hw / R0)), 2 * math.pi - math.asin(min(0.95, hw / R0)), 22)
    ring = _outer_ring(B, ye, th, axis=(0.0, zc), r0=0.3, lift=0.004)
    hb = 0.011
    st.grid(np.stack([ring + [0, -hb, 0], ring + [0, hb, 0]], axis=0))
    out.append(st)
    return out


def shemagh(B, mat, nrow=10, nt=36):
    """shemagh (kain pasir) melilit leher, menutup mulut & hidung sampai di bawah kacamata; menggumpal (lipatan tebal) di pangkal
    leher; ekor menjuntai di punggung-KIRI (bahu kanan bersih untuk popor). Bobot dada → kepala menurut tinggi; ekor = 1 rantai × 2."""
    out = []
    ye, ze = eye_center(B)
    zc = B.zc - 0.02
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    c = np.cos(th)
    # tepi atas: batang hidung di depan (di bawah kacamata), di bawah telinga di samping, tengkuk di belakang
    # belakang naik sampai di bawah bibir helm (yc − 0,045): tanpa ini tengkuk terbuka di antara helm & shemagh (uji kulit hijau)
    # samping naik sampai pelipis/bibir helm (ye − 0,005): uji kulit hijau iterasi 5 — pelipis terbuka di antara helm & shemagh
    ys_ = ye + 0.01   # 27 Nov: + 1,5 cm — sela tipis pelipis/telinga di antara bibir helm & shemagh (garis kulit 2 px, uji kulit hijau f1)
    ytop = np.where(c > 0, ys_ + ((ye - 0.025) - ys_) * np.clip(c, 0, 1) ** 2, ys_ + ((B.yc - 0.045) - ys_) * np.clip(-c, 0, 1) ** 0.7)
    ybot = 1.505 - 0.035 * np.clip(np.cos(th), 0, 1)   # depan turun ke garis leher kaus (sela kulit dada atas f1, uji kulit hijau 27 Nov)
    rows = np.zeros((nrow, nt, 3)); q = np.zeros((nrow, nt, 2))
    rng = np.random.default_rng(11)
    wob = rng.normal(0, 1, (nrow, nt))
    R = np.zeros((nrow, nt)); Y = np.zeros((nrow, nt))
    for i in range(nrow):
        f = i / (nrow - 1)
        for k in range(nt):
            y = ybot[k] + (ytop[k] - ybot[k]) * f
            rmax = 0.115 if y < 1.56 else None
            p = _outer_ring(B, y, [th[k]], axis=(0.0, zc), r0=0.35, rmax=rmax)[0]
            R[i, k] = math.hypot(p[0], p[2] - zc); Y[i, k] = y
        q[i, :, 0] = (th + math.pi) / (2 * math.pi); q[i, :, 1] = f
    # kain tidak masuk ke lekuk wajah: jari-jari = maks tetangga (±2 kolom), lalu dihaluskan
    Rp = np.concatenate([R[:, -2:], R, R[:, :2]], axis=1)
    R = np.max(np.stack([Rp[:, k:k + nt] for k in range(5)]), axis=0)
    R = _smooth_wrap(R, 2)
    for i in range(nrow):
        f = i / (nrow - 1)
        bulk = 0.010 + 0.03 * np.exp(-((f - 0.2) / 0.2) ** 2) + 0.003 * wob[i] * (1 - f) + 0.02 * np.clip(np.cos(th), 0, 1) ** 3 * sstep(0.15, 0.4, f)  # hidung & bibir tidak menembus
        # bahu kanan bersih (rancangan §3.1): gumpalan di depan-kanan bawah dipipihkan — lekuk popor (−0,15; 1,45) tetap > 6 cm dari kain
        bulk = bulk * (1 - 0.8 * np.exp(-((th + 0.95) / 0.55) ** 2) * (1 - sstep(0.35, 0.6, f)))
        r = R[i] + bulk
        rows[i, :, 0] = r * np.sin(th); rows[i, :, 1] = Y[i]; rows[i, :, 2] = zc + r * np.cos(th)
    m = Mesh('shemagh', mat, ('fn', neck_head_w(1.56, 1.66)), tris=700, prio=1.2, seams=True)
    m.grid(rows, wrap=True, q=q)
    out.append(m)
    # ekor di punggung kiri: pita 9 cm menjuntai ±22 cm, 1 rantai × 2 ruas (induk dada)
    k0 = int(np.argmin(np.abs(th - 2.55)))
    top = rows[1, k0] + np.array([0, 0, -0.004])
    pts = [top, top + np.array([0.012, -0.11, -0.018]), top + np.array([0.02, -0.22, -0.02])]
    pts = [pts[0]] + [B.onto([p], 0.02, ref=np.array([0, p[1], 0.0]))[0][0] for p in pts[1:]]
    j0 = add_chain(B, 'shemagh', 'chest', pts, stiff=24, damp=4.0, grav=0.45, slack=0.05, limit=35)
    tl = Mesh('shemagh_ekor', mat, ('fn', lambda P: chain_w(P, pts, j0, 'chest')), tris=200, prio=1.2, seams=True)
    nv = 8; nw = 4
    side = nrm(np.cross(np.array(pts[2]) - np.array(pts[0]), [0, 0, -1.0]))
    path = np.array([np.interp(np.linspace(0, 2, nv), [0, 1, 2], np.array(pts)[:, k]) for k in range(3)]).T
    wv = np.linspace(-1, 1, nw)
    grid = np.array([[path[i] + side * (0.045 - 0.012 * i / (nv - 1)) * w + np.array([0, 0, -0.004 * (1 - w * w)]) for w in wv] for i in range(nv)])
    tl.grid(grid)
    out.append(tl)
    return out


# ============================================================ MERAH PUTIH (M3b-2) ============================================================
# Batas budaya: BUKAN bendera (tanpa bidang persegi merah-di-atas-putih), tanpa lambang/burung/perisai/bintang/teks; peci polos;
# selempang satu warna; merah hanya di selempang, kacu, dan garis sisi celana.
def peci(B, mat, t=0.012):
    """peci hitam polos (beludru): dinding hampir tegak dari tepi setinggi dahi, puncak rata, sedikit lebih tinggi di depan; tanpa simbol"""
    out = []
    brim = lambda th: B.yc + 0.030 + 0.006 * np.cos(th)
    m = Mesh('peci', mat, ('bone', 'head'), tris=360, prio=1.5)
    rows, th = B.skull_shell(t, brim, nt=32, nr=9)
    yt = B.yc + 0.098 + 0.006 * np.cos(th)                       # puncak rata (± 6,5 cm di atas tepi)
    for i in range(len(rows)):
        rows[i, :, 1] = np.minimum(rows[i, :, 1], yt)
    # dinding tegak: baris bawah dari lingkar tepi naik lurus (bukan mengikuti kubah)
    e = rows[-1].copy(); cz = np.array([0, 0, B.zc]); o = e - cz; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    wall = np.stack([e + o * 0.004 + [0, f * (yt - e[:, 1]).mean(), 0] for f in (1.0, 0.66, 0.33, 0.0)], axis=0)
    for k in range(4):
        wall[k, :, 1] = e[:, 1] + (yt - e[:, 1]) * (1 - k / 3)
    top = np.stack([np.tile(np.array([0, yt.mean(), B.zc]), (len(th), 1)), wall[0]], axis=0)
    m.grid(top, wrap=True); m.grid(wall, wrap=True)
    out.append(m)
    return out


def selempang_polos(B, mat, mat_knot, w=0.045):
    """selempang satin merah polos dari bahu KIRI ke pinggul kanan (melingkar badan), simpul di pinggul kanan + dua ujung menjuntai
    (1 rantai × 2 ruas, induk pinggul). Tanpa tulisan/lambang."""
    out = []
    # lift 16 mm + bobot permukaan terdekat (ikut jas): bobot badan menurut tinggi membuat jas f1 menembus selempang di punggung (gerbang 26 Nov)
    p, nrm_, side = _sash_loop(B, (0.115, 1.52, 0.0), (-0.17, 1.0, 0.0), 0.0, 0.085, 0.016)
    m = Mesh('selempang', mat, ('fn', surface_w(B, 'all', 4)), tris=320, prio=1.2, seams=True)
    pc, nc = np.concatenate([p, p[:1]]), np.concatenate([nrm_, nrm_[:1]])
    m.grid(np.stack([pc - side * w, pc - side * w * 0.2 + nc * 0.003, pc + side * w * 0.2 + nc * 0.003, pc + side * w], axis=1))
    out.append(m)
    k = int(np.argmin(np.linalg.norm(p - np.array([-0.15, 1.02, 0.15]), axis=1)))
    c0 = p[k] + nrm_[k] * 0.012
    kn = Mesh('selempang_simpul', mat_knot, ('near', tuple(p[k])), prio=1.2)
    kn.ellipsoid(c0, 0.03, 0.026, 0.018, nu=10, nv=5)
    out.append(kn)
    # ujung pendek (14 cm) & sedikit ke luar: ujung 24 cm masuk paha kanan saat lari (gerak.js m1 tembus lari 3,8 % / maks 20,6 %)
    pts = [c0 + [0, -0.01, 0.006], c0 + [-0.006, -0.075, 0.016], c0 + [-0.01, -0.14, 0.02]]
    j0 = add_chain(B, 'selempang', 'hips', pts, stiff=26, damp=4.0, grav=0.5, slack=0.04, limit=30)
    tl = Mesh('selempang_ujung', mat, ('fn', lambda P: chain_w(P, pts, j0, 'hips')), tris=120, prio=1.2)
    path = np.array([np.interp(np.linspace(0, 2, 8), [0, 1, 2], np.array(pts)[:, a]) for a in range(3)]).T
    for dx, L in ((0.022, 1.0), (-0.02, 0.85)):
        g = np.array([[path[i] + [dx + u * (0.03 + 0.006 * i / 7), 0, 0.003 * (dx > 0)] for u in (-1, 0, 1)] for i in range(int(round(7 * L)) + 1)])
        tl.grid(g)
    out.append(tl)
    return out


def kacu(B, mat, mat_gold):
    """kacu (segitiga kain merah) melingkar di leher di atas kerah, ujung segitiga di dada tengah (1 rantai × 1 ruas, induk dada)
    + 5 kancing emas di tengah depan jas"""
    out = []
    nt = 32
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    ring = [_outer_ring(B, y, th, axis=(0.0, -0.01), r0=0.3, rmax=0.09, lift=0.011) for y in (1.505, 1.545)]   # iterasi 1: tertutup kerah jas
    m = Mesh('kacu', mat, ('fn', neck_head_w(1.58, 1.70)), tris=200, prio=1.3, seams=True)
    # hanya depan & samping (cos θ > −0,05): lingkar penuh memberi trapesium merah di kerah belakang (gerbang 26 Nov)
    m.grid(np.array(ring), wrap=True, mask=(np.cos(np.concatenate([th, th[:1]])) > -0.05)[None, :-1].repeat(1, axis=0))
    out.append(m)
    # segitiga di dada: dari lingkar depan (|θ| < 0,7) turun ke ujung di tengah
    front = ring[0][np.abs(th) < 0.75]
    zc = 0.0
    hit, _n = B.ray((0, 1.40, 0.5), (0, 0, -1), 0.8)
    tip = (hit if hit is not None else np.array([0, 1.40, 0.12])) + np.array([0, 0, 0.01])
    pts = [np.array([0, 1.49, front[:, 2].max()]), tip]
    j0 = add_chain(B, 'kacu', 'chest', pts, stiff=30, damp=5.0, grav=0.4, slack=0.03, limit=25)
    tr = Mesh('kacu_ujung', mat, ('fn', lambda P: chain_w(P, pts, j0, 'chest', base=0.5)), tris=60, prio=1.3)
    rows = []
    for f in np.linspace(0, 1, 5):
        rr = front + (tip - front) * f
        rows.append(rr)
    rows = np.array(rows)
    on, _nn = B.onto(rows.reshape(-1, 3), 0.013, ref=np.array([0, 1.40, -0.1]))
    tr.grid(on.reshape(rows.shape))
    out.append(tr)
    b = Mesh('kancing', mat_gold, ('skin',), tris=120, prio=1.6)
    for y in np.linspace(1.08, 1.32, 5):
        hit, nn = B.ray((0.0, y, 0.5), (0, 0, -1), 0.8)
        if hit is None:
            continue
        b.ellipsoid(hit + np.array([0, 0, 0.004]), 0.008, 0.008, 0.004, nu=8, nv=4)
    out.append(b)
    return out


# ============================================================ SAMUDRA (M3b-2) ============================================================
def masker_selam(B, mat_frame, mat_lens, mat_strap, mat_nose=None):
    """masker selam (turunan goggle): satu lensa lebar + kantong hidung karet di bawah tengah, tali ke belakang tudung"""
    out = goggle(B, mat_frame, mat_lens, mat_strap, hw=0.068, hh=0.032, depth=0.026)
    for m in out:
        m.name = m.name.replace('goggle', 'masker')
    ye, ze = eye_center(B)
    hit, _n = B.ray((0, ye - 0.045, B.zc + 0.4), (0, 0, -1), 0.6)
    zf = hit[2] if hit is not None else ze
    # kantong hidung silikon bening-abu (bukan karet hitam): iterasi 1 terbaca "kumis hitam" dari jauh
    k = Mesh('masker_hidung', mat_nose or mat_frame, ('bone', 'head'), tris=80, prio=1.5)
    k.ellipsoid([0, ye - 0.040, zf + 0.002], 0.016, 0.019, 0.016, nu=10, nv=5)
    out.append(k)
    return out


def tabung_bcd(B, mat_tank, mat_plate, mat_strap, mat_valve, mat_hose, mat_reg, mat_reg2=None):
    """tabung selam di punggung tengah (kaku ke dada) + pelat yang MENGIKUTI lengkung punggung (celah 6 mm) + dua tali bahu SAMA lebar
    + sabuk perut; katup di atas; corong regulator karet gelap pipih di bibir + badan regulator kecil di sisi kanan mulut (aksen kecil)
    + selang kaku dari katup lewat bahu KIRI ke badan regulator (bobot dada → kepala, tanpa pegas). Desain sendiri."""
    out = []
    # pelat: kisi di permukaan punggung (sinar dari belakang) + 6 mm; dua lapis (muka depan menghadap badan, +z)
    xs = np.linspace(-0.065, 0.065, 6); yv = np.linspace(1.10, 1.40, 9)   # punggung tengah (sudut atas ikut belikat/lengan, bawah melengkung ke bokong)
    front = np.zeros((len(yv), len(xs), 3))
    for a, y in enumerate(yv):
        for b, x in enumerate(xs):
            hit, _n = B.ray((x, y, -0.6), (0, 0, 1), 1.0)
            front[a, b] = (x, y, (hit[2] if hit is not None else -0.12) - 0.004)   # 4 mm (6 mm: tempel m1 diam median 0,87 / p95 1,65 cm)
    # tanpa penghalusan: pelat mengikuti punggung di tiap titik kisi (dengan penghalus: tempel p95 diam 1,7–1,9 cm di tepi pelat)
    pl = Mesh('tabung_pelat', mat_plate, ('skin',), tris=140, prio=1.1)   # bobot badan menurut tinggi (= kulit punggung): kaku ke dada → bawah pelat masuk punggung saat badan serong (tempel m1 −2 cm)
    pl.grid(front)                                                   # baris +y, kolom +x → normal +z (ke badan)
    back = front.copy(); back[..., 2] -= 0.008
    pl.grid(back[:, ::-1])                                           # sisi luar (normal −z)
    for e in (np.stack([front[:, 0], back[:, 0]], axis=1), np.stack([back[:, -1], front[:, -1]], axis=1), np.stack([back[0], front[0]], axis=0), np.stack([front[-1], back[-1]], axis=0)):
        pl.grid(e)
    out.append(pl)
    zb = float(back[..., 2].min())
    r = 0.072; c = np.array([0.0, 1.26, zb - 0.004 - r])
    t = Mesh('tabung', mat_tank, ('bone', 'chest'), tris=520, prio=1.2, seams=True)
    t.tube([c + [0, -0.25, 0], c + [0, -0.235, 0], c + [0, -0.1, 0], c + [0, 0.1, 0], c + [0, 0.2, 0], c + [0, 0.25, 0]], [0.05, r, r, r, r * 0.92, 0.045], n=20)
    out.append(t)
    v = Mesh('tabung_katup', mat_valve, ('bone', 'chest'), tris=80, prio=1.5)
    top = c + [0, 0.25, 0]
    v.tube([top, top + [0, 0.035, 0]], 0.018, n=8); v.box(top + [0.0, 0.045, 0], [0.03, 0, 0], [0, 0.012, 0], [0, 0, 0.014])
    out.append(v)
    # tali bahu: dari pelat atas lewat bahu ke depan dada bawah; KIRI & KANAN sama (1,6 cm setengah lebar), lebih ke tengah (|x| 0,075 di depan)
    s = Mesh('tabung_tali', mat_strap, ('skin',), tris=300, prio=1.1)
    for sx in (1, -1):
        w = 0.016
        path = np.array([[sx * 0.06, 1.42, zb + 0.004], [sx * 0.08, 1.53, -0.03], [sx * 0.08, 1.52, 0.06], [sx * 0.075, 1.38, 0.11], [sx * 0.09, 1.16, 0.10]])
        u2 = np.linspace(0, 1, 16); uu = np.linspace(0, 1, len(path))
        sm = np.stack([np.interp(u2, uu, path[:, k]) for k in range(3)], axis=1)
        pp, nr = B.onto(sm, 0.008, ref=np.array([0, 1.3, 0]))
        tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(nr, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        s.grid(np.stack([pp - sd * w, pp + nr * 0.003 - sd * w * 0.8, pp + nr * 0.003 + sd * w * 0.8, pp + sd * w], axis=1))
    ysb = np.linspace(1.10, 1.14, 3); zq, Rq, thq = B.hull(ysb, nb=48)
    s.grid(B.ring_pts(ysb, zq, Rq, thq, np.array([0.012, 0.015, 0.012])), wrap=True)
    out.append(s)
    # regulator: corong karet pipih di bibir (lebar 4,4 cm, tebal 1,2 cm) + badan regulator di sisi kiri mulut
    ye, ze = eye_center(B)
    hit, _n = B.ray((0, ye - 0.095, B.zc + 0.4), (0, 0, -1), 0.6)
    mz = (hit[2] if hit is not None else ze) + 0.004
    mo = np.array([0.0, ye - 0.095, mz])
    rg = Mesh('regulator', mat_reg, ('bone', 'head'), tris=140, prio=1.5)
    rg.ellipsoid(mo + [0, 0, 0.006], 0.022, 0.009, 0.008, nu=12, nv=5)                 # corong pipih
    rg.ellipsoid(mo + [0.030, -0.004, 0.012], 0.017, 0.019, 0.015, nu=10, nv=5)         # badan regulator di sisi KIRI mulut (sisi selang; di kanan
    # masuk sampel lekuk bahu saat bidik → pocketOf f1 bidik +7,4 cm, popor melayang 9,8 cm)
    out.append(rg)
    if mat_reg2 is not None:                                                             # aksen kecil: tombol purge
        ac = Mesh('regulator_tombol', mat_reg2, ('bone', 'head'), prio=1.6)
        ac.ellipsoid(mo + [0.031, -0.004, 0.027], 0.008, 0.008, 0.003, nu=8, nv=4)
        out.append(ac)
    end = mo + [0.030, -0.018, 0.010]
    path = np.array([top + [0.02, 0.04, 0], [0.11, 1.62, zb + 0.02], [0.15, 1.52, 0.03], [0.12, 1.50, 0.10], [0.03, ye - 0.13, mz - 0.005], end])
    u2 = np.linspace(0, 1, 20); uu = np.linspace(0, 1, len(path))
    hp = np.stack([np.interp(u2, uu, path[:, k]) for k in range(3)], axis=1)
    def hose_w(P):
        O = np.zeros((len(P), len(C3.BONES)), dtype=np.float32)
        d = np.linalg.norm(P[:, None, :] - hp[None, :, :], axis=2); i = np.argmin(d, axis=1) / (len(hp) - 1)
        h = sstep(0.55, 0.95, i); O[:, BI['chest']] = 1 - h; O[:, BI['head']] = h
        return O
    hs = Mesh('selang', mat_hose, ('fn', hose_w), tris=330, prio=1.2)
    hs.tube(hp, 0.0095, n=8)
    out.append(hs)
    return out


def kerah_leher(B, mat, y0=1.47, lift=0.003, nt=32, nr=5):
    """kerah leher neoprena tipis di atas permukaan terluar (tudung/kerah baju) dari pangkal leher sampai di bawah dagu (depan) / tengkuk
    (belakang) + 3 mm: menutup sela tudung ↔ kerah baju selam (garis kulit leher pada uji kulit hijau). Bobot dada → kepala."""
    ye, ze = eye_center(B)
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    ytop = np.where(np.cos(th) > 0, ye - 0.14 + 0.0 * th, ye - 0.12)
    rows = np.zeros((nr, nt, 3))
    for i in range(nr):
        f = i / (nr - 1)
        for k, t in enumerate(th):
            y = y0 + (ytop[k] - y0) * f
            rows[i, k] = _outer_ring(B, y, [t], axis=(0.0, B.zc - 0.02), r0=0.3, rmax=0.12 if y < 1.45 else (0.11 if y < 1.53 else 0.095), lift=lift)[0]
    m = Mesh('kerah_leher', mat, ('fn', neck_head_w(1.55, 1.66)), tris=200, prio=1.1)
    m.grid(rows, wrap=True)
    return [m]


def tudung_tutup(B, mat, lift=0.0015, nt=32, nr=9, batas=None, depan=0.032):
    """lapis neoprena tipis di ATAS permukaan terluar kepala (tudung CC0 atau kulit, sinar dari luar ke pusat tengkorak) + 1,5 mm, dari atas
    alis sampai ubun-ubun & tengkuk: lubang tudung (ubun-ubun) tidak memperlihatkan kulit (uji kulit hijau); di atas tudung warnanya sama
    (garis jahit tudung di daerah ini tertutup). Kulit di bawahnya dibuang cull (tertutup bagian buatan)."""
    ye, ze = eye_center(B)
    c = np.array([0.0, B.yc - 0.02, B.zc])
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    # samping & belakang turun sampai di bawah daun telinga (yc − 0,10): kulit telinga menembus tudung CC0 (uji kulit hijau 27 Nov, 5–27 px/sudut)
    ytop = lambda t: np.where(np.cos(t) > 0, (ye + depan) + (B.yc - 0.10 - (ye + depan)) * (1 - np.cos(t)) ** 1.5, B.yc - 0.10 - 0.02 * np.clip(-np.cos(t), 0, 1))
    rows = np.zeros((nr, nt, 3))
    for i in range(nr):
        for k, t in enumerate(th):
            yb = float(ytop(np.array([t]))[0])
            el_b = math.asin(np.clip((yb - c[1]) / 0.11, -0.95, 0.95))
            el = math.pi / 2 - 0.04 - (math.pi / 2 - 0.04 - el_b) * (i / (nr - 1))
            d = np.array([math.cos(el) * math.sin(t), math.sin(el), math.cos(el) * math.cos(t)])
            hit, _n = B.ray(c + d * 0.3, -d, 0.3)
            rows[i, k] = (hit if hit is not None else c + d * 0.12) + d * lift
            if batas is not None:   # Pari Manta a2: sinar baris bawah mengenai bahu/kerah baju → cuping bergerigi sampai dada; jari-jari mendatar dibatasi
                rh = math.hypot(rows[i, k, 0], rows[i, k, 2] - c[2])
                if rh > batas:
                    rows[i, k, 0] *= batas / rh; rows[i, k, 2] = c[2] + (rows[i, k, 2] - c[2]) * batas / rh; rows[i, k, 1] = max(rows[i, k, 1], float(ytop(np.array([t]))[0]))
    m = Mesh('tudung_tutup', mat, ('bone', 'head'), tris=300, prio=1.2)
    m.grid(np.concatenate([np.repeat(rows[:1].mean(axis=1, keepdims=True), nt, axis=1), rows], axis=0), wrap=True)
    return [m]


def pisau_betis(B, mat_sheath, mat_strap):
    """pisau selam bersarung di betis KIRI luar + dua tali melingkar"""
    out = []
    hit, n = B.ray((0.5, 0.30, 0.0), (-1, 0, 0), 1.0)
    if hit is None:
        return out
    p = Mesh('pisau', mat_sheath, ('bone', 'shinL'), tris=120, prio=1.3)
    p.box(hit + [0.010, 0.0, 0.0], [0, 0, 0.02], [0, 0.085, 0], [0.007, 0, 0], taper=0.8, taper_y=1.0)
    p.box(hit + [0.011, 0.105, 0.0], [0, 0, 0.013], [0, 0.028, 0], [0.007, 0, 0])
    out.append(p)
    s = Mesh('pisau_tali', mat_strap, ('bone', 'shinL'), prio=1.1)   # dua tali pendek melintang sarung (iterasi 1: cincin melayang)
    for yy in (0.25, 0.35):
        s.box(hit + [0.022, yy - 0.30, 0.0], [0, 0, 0.03], [0, 0.007, 0], [0.003, 0, 0])
    out.append(s)
    return out


def sabuk_pemberat(B, mat_belt, mat_weight, mat_buckle):
    """sabuk pemberat di pinggul: pita + 4 balok timbal + gesper"""
    out = []
    ys = np.linspace(0.96, 1.005, 3); zc, R, th = B.hull(ys, nb=40)
    b = Mesh('pemberat', mat_belt, ('skin',), tris=150, prio=1.1)
    b.grid(B.ring_pts(ys, zc, R, th, np.array([0.012, 0.015, 0.012])), wrap=True)
    out.append(b)
    w = Mesh('pemberat_balok', mat_weight, ('skin',), tris=100, prio=1.2)
    for a in (0.75, 1.25, -1.25, -0.75):
        j = int(np.argmin(np.abs(th - a))); d = np.array([math.sin(a), 0, math.cos(a)])
        p = np.array([0, 0.983, zc[1]]) + d * (R[1][j] + 0.024); tx = np.cross([0, 1, 0], d)
        w.box(p, tx * 0.022, [0, 0.022, 0], d * 0.009)
    j0 = int(np.argmin(np.abs(th)))
    w.box([0, 0.983, zc[1] + R[1][j0] + 0.022], [0.028, 0, 0], [0, 0.02, 0], [0, 0, 0.006])
    out.append(w)
    return out


# ============================================================ RIMBA (M3b-2) ============================================================
def _hash1(*k):
    n = 0
    for x in k:
        n = (n * 1000003 + int(x) * 2654435761 + 12345) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def topi_rimba(B, mat_crown, mat_band, mat_leaf, n_leaf=12, t=0.012):
    """topi rimba (boonie, desain sendiri): kubah kain mengikuti tengkorak, tepi lebar ±6 cm yang turun ke luar, pita di pangkal kubah
    + 12 daun terselip di pita (mengarah ke atas-belakang)"""
    out = []
    brim = lambda th: B.yc + 0.022 + 0.008 * np.cos(th)
    m = Mesh('topi', mat_crown, ('bone', 'head'), tris=420, prio=1.4)
    rows, th = B.skull_shell(t, brim, nt=32, nr=8)
    rows[:, :, 1] = np.minimum(rows[:, :, 1], B.yc + B.crv + t - 0.012)       # puncak sedikit rata
    m.grid(rows, wrap=True)
    e = rows[-1]; cz = np.array([0.0, 0.0, B.zc]); o = e - cz; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    tepi = np.stack([e, e + o * 0.03 - [0, 0.008, 0], e + o * 0.062 - [0, 0.024, 0]], axis=0)
    m.grid(tepi, wrap=True)
    out.append(m)
    bd = Mesh('topi_pita', mat_band, ('bone', 'head'), prio=1.3)
    band = np.stack([e + o * 0.002 + [0, 0.004, 0], e + o * 0.004 + [0, 0.02, 0]], axis=0)
    bd.grid(band, wrap=True)
    out.append(bd)
    lf = Mesh('topi_daun', mat_leaf, ('bone', 'head'), tris=240, prio=1.2)
    for k in range(n_leaf):
        a = (k + 0.5) / n_leaf * 2 * math.pi - math.pi
        if abs(a) < 0.6:              # depan kosong (pandangan)
            continue
        j = int(np.argmin(np.abs(th - a)))
        root = e[j] + o[j] * 0.006 + [0, 0.012, 0]
        d = nrm(o[j] * 0.35 + np.array([0, 0.9, 0]) + np.array([0, 0, -0.3]))
        L = 0.07 + 0.04 * _hash1(k, 7); w = 0.022 + 0.01 * _hash1(k, 3)
        lf.leaf(root, d, o[j], L, w, nu=3, nv=4, bend=0.12, cup=0.08)
    out.append(lf)
    return out


def _leaf_patch(B, mesh, pts_fn, n, seed, L=(0.10, 0.17), w=(0.03, 0.05), down=0.9, nv=5, out_k=0.12):
    """daun padat bertebaran di permukaan: pts_fn(k, h1, h2) → (titik asal di luar badan, arah sinar ke badan); akar = titik kena + 8 mm
    (iterasi 1 memakai titik terdekat → daun menggumpal di tonjolan punggung). Daun menjuntai (bawah + sedikit keluar), ukuran/arah dari hash"""
    for k in range(n):
        h1, h2, h3, h4 = (_hash1(seed, k, i) for i in range(4))
        o, dr = pts_fn(k, h1, h2)
        hit, nr = B.ray(o, dr, 1.0)
        if hit is None:
            continue
        if np.dot(nr, dr) > 0:
            nr = -nr
        root = hit + nr * 0.008
        d = nrm(np.array([0.3 * (h3 - 0.5), -down, 0.0]) + nr * out_k)
        mesh.leaf(root, d, nr, L[0] + (L[1] - L[0]) * h3, w[0] + (w[1] - w[0]) * h4, nu=3, nv=nv, bend=0.04 + 0.06 * h1, cup=0.06)


def ghillie_rimba(B, mat_leaf, mat_leaf2):
    """ghillie daun padat (rancangan: tanpa potong alfa — bahan kostum di rig.js tanpa alphaTest): rumbai di bahu KIRI, punggung atas, dan
    tudung leher belakang; bahu kanan KOSONG (lekuk popor). Dua nada (dua bahan). 3 rantai pegas × 2 ruas: punggung kiri, punggung kanan-bawah,
    bahu kiri (induk lengan atas kiri). Daun di tiap kelompok berbobot rantai kelompoknya (chain_w); tudung leher kaku (dada → kepala)."""
    out = []
    zbk = lambda x, y: (lambda h: h[2] if h is not None else -0.12)(B.ray((x, y, -0.6), (0, 0, 1), 1.0)[0])
    groups = []
    # punggung kiri (x 0..0,14, y 1,28..1,52)
    pk = [np.array([0.07, 1.50, zbk(0.07, 1.50) - 0.02]), np.array([0.08, 1.38, zbk(0.08, 1.38) - 0.05]), np.array([0.085, 1.26, zbk(0.085, 1.26) - 0.06])]
    groups.append(('ghillie_pk', 'chest', pk, lambda k, a, b: (np.array([0.01 + 0.14 * a, 1.30 + 0.24 * b, -0.6]), np.array([0, 0, 1.0])), 26, 1, 520))
    # punggung kanan-bawah (x −0,13..0, y 1,22..1,40)
    pkb = [np.array([-0.06, 1.40, zbk(-0.06, 1.40) - 0.02]), np.array([-0.07, 1.30, zbk(-0.07, 1.30) - 0.05]), np.array([-0.075, 1.19, zbk(-0.075, 1.19) - 0.06])]
    # x −0,09..0 (bukan −0,13): daun di sisi kanan badan dimasuki popor saat bidik ke atas (tembus f1 burst bidikA 4,6 cm, 27 Nov)
    groups.append(('ghillie_pkb', 'chest', pkb, lambda k, a, b: (np.array([-0.09 + 0.09 * a, 1.20 + 0.2 * b, -0.6]), np.array([0, 0, 1.0])), 18, 2, 380))
    # bahu kiri (di atas lengan atas kiri; induk armL)
    bk = [np.array([0.17, 1.52, 0.0]), np.array([0.21, 1.43, -0.005]), np.array([0.225, 1.34, -0.01])]
    groups.append(('ghillie_bk', 'armL', bk, lambda k, a, b: (np.array([0.12 + 0.1 * a, 1.9, -0.07 + 0.13 * b]), np.array([0, -1.0, 0])), 14, 3, 320))
    for name, par, pts, fn, n, sd, tris in groups:
        j0 = add_chain(B, name, par, pts, stiff=24, damp=4.0, grav=0.4, slack=0.04, limit=35)
        for kk, mat in enumerate((mat_leaf, mat_leaf2)):
            m = Mesh(f'{name}{kk}', mat, ('fn', (lambda P, pts=pts, j0=j0, par=par: chain_w(P, pts, j0, par, base=0.25))), tris=tris // 2, prio=1.0)
            _leaf_patch(B, m, fn, n // 2 + (n % 2) * (1 - kk), sd * 10 + kk)
            if not m.empty():
                out.append(m)
    # tudung leher belakang: daun di tengkuk/leher belakang, kaku dada → kepala
    tu = Mesh('ghillie_tudung', mat_leaf2, ('fn', neck_head_w(1.52, 1.66)), tris=300, prio=1.0)
    _leaf_patch(B, tu, lambda k, a, b: (np.array([-0.07 + 0.14 * a, 1.53 + 0.12 * b, -0.6]), np.array([0, 0, 1.0])), 16, 77, L=(0.07, 0.12), w=(0.025, 0.04))
    out.append(tu)
    return out


def matras(B, mat, mat_strap):
    """matras gulung melintang di pinggang belakang bawah (y ±1,04; di bawah ransel) + 2 tali; kaku (bobot badan menurut tinggi)"""
    out = []
    y = 1.035; r = 0.042
    zs = [B.ray((x, y, -0.6), (0, 0, 1), 1.0)[0] for x in (-0.12, -0.06, 0.0, 0.06, 0.12)]
    zb = min(z[2] for z in zs if z is not None) if any(z is not None for z in zs) else -0.12
    rz = 0.03
    c = np.array([0.0, y, zb - 0.005 - rz])
    # penampang superelips (muka depan rata menempel punggung, celah 5 mm; iterasi 1 bulat: tempel median 0,96 / p95 1,61 cm)
    m = Mesh('matras', mat, ('skin',), tris=220, prio=1.1)
    nphi = 16; ph = np.arange(nphi) / nphi * 2 * math.pi
    sec = np.stack([np.sign(np.sin(ph)) * np.abs(np.sin(ph)) ** 0.3 * r, np.sign(np.cos(ph)) * np.abs(np.cos(ph)) ** 0.3 * rz], axis=1)   # (y, z); pangkat 0,3 = muka depan lebih rata (tempel p95 2,6 → ?)
    rows = []
    zat = lambda x: (lambda h: h[2] if h is not None else zb)(B.ray((x, y, -0.6), (0, 0, 1), 1.0)[0])
    # ±0,13 (bukan ±0,17): pinggang f1 sempit — ujung matras melewati sisi pinggang (tempel f1 min −5 cm)
    for x, k in ((-0.13, 0.85), (-0.12, 1.0), (-0.06, 1.0), (0.0, 1.0), (0.06, 1.0), (0.12, 1.0), (0.13, 0.85)):   # melengkung mengikuti punggung bawah (ujung tidak menjauh)
        cz = min(zat(float(np.clip(x, -0.11, 0.11))), zb + 0.03) - 0.003 - rz
        rows.append(np.stack([np.full(nphi, x), c[1] + sec[:, 0] * k, cz + sec[:, 1] * k], axis=1))
    rows = np.array(rows)[::-1]   # urutan x menurun → normal ke LUAR (urutan naik: normal ke dalam tabung; tempel_cek memilih muka yang salah)
    m.grid(rows, wrap=True)
    for row in (rows[0], rows[-1]):
        m.grid(np.stack([row, np.tile(row.mean(axis=0), (nphi, 1))]), wrap=True)
    out.append(m)
    s = Mesh('matras_tali', mat_strap, ('skin',), tris=80, prio=1.1)
    for x in (-0.075, 0.075):
        a = np.arange(14) / 14 * 2 * math.pi
        czx = min(zat(x), zb + 0.03) - 0.003 - rz
        ring = np.stack([np.full(14, x), c[1] + (r + 0.003) * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.5, czx + (rz + 0.003) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.5], axis=1)
        s.grid(np.stack([ring + [-0.009, 0, 0], ring + [0.009, 0, 0]], axis=0), wrap=True)
    out.append(s)
    return out


# ============================================================ TENUN IKAT (M3b-2) ============================================================
def ikat_kepala(B, mat, t=0.012):
    """ikat kepala kain tenun melingkar di dahi (lebih tinggi di depan) + simpul & ekor di belakang-KIRI (1 rantai × 1 ruas, induk kepala)"""
    out = []
    nt = 36
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    yb = B.yc + 0.028 + 0.016 * np.cos(th)
    ring = np.zeros((3, nt, 3)); q = np.zeros((3, nt, 2))
    for i, (dy, tt) in enumerate(((0.0, t), (0.017, t + 0.004), (0.034, t))):
        ph = np.arccos(np.clip((yb + dy - B.yc) / (B.crv + tt), -1, 1))
        ring[i] = B.skull(th, ph, tt)
        q[i, :, 0] = (th + math.pi) / (2 * math.pi); q[i, :, 1] = i / 2
    m = Mesh('ikat_kepala', mat, ('bone', 'head'), tris=200, prio=1.5)
    m.grid(ring, wrap=True, q=q)
    out.append(m)
    k = int(np.argmin(np.abs(th - 2.5)))                      # belakang-kiri
    c0 = ring[1, k] + nrm(ring[1, k] - np.array([0, ring[1, k][1], B.zc])) * 0.012
    kn = Mesh('ikat_simpul', mat, ('bone', 'head'), prio=1.4)
    kn.ellipsoid(c0, 0.02, 0.018, 0.016, nu=8, nv=5)
    out.append(kn)
    pts = [c0 + [0, -0.01, -0.004], c0 + [0.015, -0.13, -0.03]]
    j0 = add_chain(B, 'ikat_ekor', 'head', pts, stiff=26, damp=4.0, grav=0.45, slack=0.04, limit=35)
    tl = Mesh('ikat_ekor', mat, ('fn', lambda P: chain_w(P, pts, j0, 'head', base=0.2)), tris=60, prio=1.3)
    path = np.array([np.interp(np.linspace(0, 1, 6), [0, 1], np.array(pts)[:, a]) for a in range(3)]).T
    for dx in (0.012, -0.014):
        tl.grid(np.array([[p + [dx + u * 0.018, 0, 0] for u in (-1, 1)] for p in path]))
    out.append(tl)
    return out


def selendang(B, mat, w=0.06):
    """selendang tenun di bahu KIRI: dari dada kiri naik melewati bahu kiri lalu turun di punggung; ujung depan menjuntai (1 rantai × 2 ruas,
    induk dada). Bahu kanan bersih. Bobot = permukaan terdekat (ikut jas/bahu), ujung depan = rantai."""
    out = []
    path = np.array([[0.10, 1.18, 0.16], [0.11, 1.34, 0.14], [0.13, 1.50, 0.07], [0.14, 1.56, -0.01], [0.13, 1.50, -0.09], [0.12, 1.36, -0.13], [0.11, 1.20, -0.14]])
    u2 = np.linspace(0, 1, 22); uu = np.linspace(0, 1, len(path))
    sm = np.stack([np.interp(u2, uu, path[:, k]) for k in range(3)], axis=1)
    pp, nr = B.onto(sm, 0.012, ref=np.array([0.05, 1.35, 0.0]))
    tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
    sd = np.cross(nr, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
    grid = np.stack([pp - sd * w, pp + nr * 0.003 - sd * w * 0.3, pp + nr * 0.003 + sd * w * 0.3, pp + sd * w], axis=1)
    q = np.zeros(grid.shape[:2] + (2,)); q[..., 0] = np.linspace(0, 1, 4)[None, :] * 0.12; q[..., 1] = np.linspace(0, 1, len(pp))[:, None] * 0.9
    pts = [pp[3], pp[1] + [0, -0.06, 0.02], pp[0] + [0, -0.17, 0.03]]
    j0 = add_chain(B, 'selendang', 'chest', pts, stiff=24, damp=4.0, grav=0.45, slack=0.045, limit=35)
    sw = surface_w(B, 'all', 4)
    def wfn(P):
        O = wide(sw(P)); C = chain_w(P, pts, j0, 'chest', base=0.3)
        t = sstep(1.40, 1.30, P[:, 1]) * (P[:, 2] > 0.05)          # ujung depan (di bawah dada atas) ikut rantai
        return (O * (1 - t[:, None]) + C * t[:, None]).astype(np.float32)
    m = Mesh('selendang', mat, ('fn', wfn), tris=420, prio=1.2)
    m.grid(grid, q=q)
    # ujung depan menjuntai lepas dari dada (di depan rantai)
    tail = np.array([pp[0] + [0, -0.06 * k, 0.008 * k] for k in range(1, 4)])
    tg = np.stack([tail - sd[0] * w, tail - sd[0] * w * 0.3, tail + sd[0] * w * 0.3, tail + sd[0] * w], axis=1)
    m.grid(np.concatenate([grid[:1], tg], axis=0)[::-1] if False else np.concatenate([tg[::-1], grid[:1]], axis=0))
    out.append(m)
    return out


def gelang(B, mat, sisi='LR', dy=(0.018, 0.034)):
    """gelang kuningan di kedua pergelangan (2 cincin tiap tangan), KAKU ke lengan bawah (bobot permukaan terdekat dicoba: verteks cincin
    yang jauh dari kulit mendapat bobot pinggul → duri panjang dari pergelangan ke pinggul saat lengan bergerak, f1 27 Nov).
    sisi = 'LR' | 'L' | 'R' (gelang kanan dimasuki genggam pistol/revolver/smg saat bidik pada f1, Angklung). dy = tinggi cincin di
    atas pangkal tangan"""
    out = []
    sk = B.skin; P, O = sk['rest'], sk['ow']
    for S, sg in (('L', 1), ('R', -1)):
        if S not in sisi:
            continue
        hand = P[(O[:, BI['hand' + S]] > 0.5) & (P[:, 0] * sg > 0.1)]
        if not len(hand):
            continue
        m = Mesh('gelang_' + S, mat, ('bone', 'fore' + S), tris=80, prio=1.5)
        yh = float(hand[:, 1].max())
        for d_ in dy:
            y = yh + d_
            q = P[(np.abs(P[:, 1] - y) < 0.012) & (P[:, 0] * sg > 0.1) & (np.abs(P[:, 0]) < 0.32)]
            cx, cz = (float(q[:, 0].mean()), float(q[:, 2].mean())) if len(q) > 4 else (0.2 * sg, 0.0)
            pp, nn = B.around(cx, y, cz, n=12, lift=0.004, rmax=0.045)
            m.grid(np.stack([pp + [0, -0.005, 0], pp + nn * 0.004, pp + [0, 0.005, 0]], axis=0), wrap=True)
        out.append(m)
    return out


def sandal(B, mat_strap, mat_sole, sole=0.012):
    """sandal (turunan selop, terbuka): sol tipis + tali melintang di pangkal jari & punggung kaki + tali tumit tipis"""
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        F = B.foot(S)
        z0, z1 = F[:, 2].min(), F[:, 2].max(); L = z1 - z0
        zs = np.linspace(z0 - 0.004, z1 + 0.008, 12)
        xc = np.zeros(len(zs)); hw = np.zeros(len(zs)); ht = np.zeros(len(zs))
        for i, z in enumerate(zs):
            q = F[np.abs(F[:, 2] - z) < 0.016]
            if len(q) < 3:
                q = F[np.argsort(np.abs(F[:, 2] - z))[:6]]
            lo = q[q[:, 1] < 0.05]; lo = lo if len(lo) >= 2 else q
            xc[i] = 0.5 * (lo[:, 0].min() + lo[:, 0].max()); hw[i] = 0.5 * (lo[:, 0].max() - lo[:, 0].min()) + 0.008
            ht[i] = q[:, 1].max()
        end = np.sqrt(np.clip(1 - np.clip(np.abs((zs - 0.5 * (z0 + z1)) / (0.5 * L + 0.008)), 0, 1) ** 4, 0.03, 1))
        hw = np.maximum(hw * end, 0.01)
        so = Mesh('sandal_sol_' + S, mat_sole, ('bone', 'foot' + S), tris=120)
        ring = np.stack([np.stack([xc - hw, np.zeros(len(zs)), zs], axis=1), np.stack([xc + hw, np.zeros(len(zs)), zs], axis=1)], axis=1)
        top = ring + [0, sole, 0]
        so.grid(top); so.grid(ring[:, ::-1]); so.grid(np.stack([ring[:, 0], top[:, 0]], axis=1)); so.grid(np.stack([top[:, 1], ring[:, 1]], axis=1))
        out.append(so)
        st = Mesh('sandal_tali_' + S, mat_strap, ('bone', 'foot' + S), tris=130, prio=1.3)
        for fz, wdt in ((0.72, 0.016), (0.5, 0.02)):        # pangkal jari, punggung kaki
            k = int(round(fz * (len(zs) - 1))); h = max(ht[k] + 0.006 - sole, 0.015)
            arc = np.array([[xc[k] + (hw[k] + 0.002) * math.cos(p) * sg, sole + h * math.sin(p) ** 0.8, zs[k]] for p in np.linspace(0, math.pi, 9)])
            st.grid(np.stack([arc + [0, 0, -wdt / 2], arc + [0, 0.002, 0], arc + [0, 0, wdt / 2]], axis=0))
        out.append(st)
    return out


# ============================================================ KOSTUM BUNDEL Skin v2: pustaka bersama (rancangan 2026-12-04 §4) ============================================================
def gantung(B, name, parent, pts, base=0.35, knee=0.03, **pegas):
    """benda/kain menggantung pada satu rantai pegas: add_chain + chain_w → (j0, fungsi bobot(P))"""
    j0 = add_chain(B, name, parent, pts, **pegas)
    return j0, (lambda P: chain_w(P, pts, j0, parent, base=base, knee=knee))


def _kulit_kepala(B):
    """BVH kulit tengkorak: muka kulit berbobot kepala > 0,5 tanpa telinga (rr ≤ 1,04 seperti low_hairline, atau di atas yc + 3 cm)"""
    if getattr(B, 'scalp_tree', None) is None:
        sk = B.skin; P = sk['rest']
        rr = np.sqrt((P[:, 0] / B.a) ** 2 + ((P[:, 2] - B.zc) / B.b) ** 2)
        ok = (sk['ow'][:, BI['head']] > 0.5) & ((rr <= 1.04) | (P[:, 1] > B.yc + 0.03))
        F = [tuple(int(i) for i in f[:, 0]) for f in sk['faces'] if ok[f[:, 0]].all()]
        B.scalp_tree = BVHTree.FromPolygons([tuple(v) for v in P], F)
    return B.scalp_tree


def _angkat_kulit(B, P, kulit):
    """titik (…, 3) di sekitar tengkorak didorong keluar (searah dari pusat tengkorak (0, yc, zc)) sampai ≥ `kulit` m di atas kulit kepala
    yang sebenarnya (elipsoid head_metrics meleset sampai ±1 cm: kulit menembus kubah iket G1b = bercak cokelat di puncak)"""
    tree = _kulit_kepala(B); c = np.array([0.0, B.yc, B.zc])
    Q = np.asarray(P, dtype=np.float64).reshape(-1, 3).copy()
    for i, p in enumerate(Q):
        d = p - c; r = float(np.linalg.norm(d))
        if r < 1e-6:
            continue
        u = d / r
        loc, _n, _i, _d = tree.ray_cast(Vector(c + u * 0.3), Vector(-u), 0.3)
        if loc is not None:
            need = float(np.linalg.norm(np.array(loc) - c)) + kulit
            if need > r:
                Q[i] = c + u * need
    return Q.reshape(np.shape(P))


def tutup_kepala(B, t, brim, nt=32, nr=8, squash=1.0, datar=None, kulit=None):
    """tutup kepala kain/anyam (iket, bandana, tanjak, passapu, kuluk, saluak, tengkuluk, kopiah): kubah skull_shell + t dari ubun-ubun
    sampai garis tepi brim(th) → y; ubun-ubun DITUTUP (baris pertama = satu titik puncak; §2.4: ikat kepala terbuka + kulit kepala dicat
    terbaca botak). datar: puncak diratakan di y ≤ puncak − datar. kulit: jarak minimum (m) dari kulit kepala sebenarnya (_angkat_kulit).
    → rows (nr, nt, 3), th"""
    rows, th = B.skull_shell(t, brim, nt=nt, nr=nr, squash=squash)
    rows[0] = rows[0].mean(axis=0)
    if datar is not None:
        rows[:, :, 1] = np.minimum(rows[:, :, 1], rows[0, 0, 1] - datar)
    if kulit is not None:
        rows = _angkat_kulit(B, rows, kulit)
        rows[0] = rows[0].mean(axis=0)
    return rows, th


def rompi_hull(B, mat, mat_lis, y0=1.0, y1=1.47, buka=0.0, leher=1.44, potong_kanan=None, t=0.011, ketiak=1.25, nb=44, nrow=10,
               bahu=(0.03, 0.016), kancing=None, lis=0.016, tris=1300, tris_lis=420, lengan=(0.95, 1.6, 2.25), ikut='hull', bahu_rapat=False, halus=0.0):
    """rompi kain dari selubung badan (pola plate_carrier): tiap kolom sudut θ punya tinggi atas sendiri (tepi halus, bukan tangga
    kisi): garis leher depan `leher` di tengah naik ke y1 pada |θ| ≥ 0,6; lubang lengan U (dasar `ketiak` di |θ| 1,6, naik ke y1 di
    |θ| 0,95 dan 2,25); belakang y1. buka > 0: belahan depan selebar `buka` (m, lurus). potong_kanan = (x, y): kolom depan kanan
    x < x dipotong di y (ruang popor, §2.2 E4). Tali bahu (B.onto) kiri setengah lebar bahu[0], KANAN bahu[1] ≤ 1,6 cm, angkat ≤ 8 mm
    (E4). Lis = baris/kolom tepi selebar `lis` (mat_lis) + dinding tebal. kancing = bahan → simpul tali di tengah depan (rompi
    tertutup). Bobot ('skin',) = badan menurut tinggi. lengan = (sudut tepi depan, sudut dasar, sudut tepi belakang) lubang lengan.
    bahu_rapat (Saudagar G3): tali bahu kisi 7 kolom, tiap titik menempel sendiri ke kemeja (tali lebar rata menembus lengkung bahu).
    halus > 0 (Saudagar revisi): bobot dirata-rata Gauss berjari-jari `halus` m antartitik kisi rompi; bobot permukaan terdekat yang melompat
    (0,3 dalam 3 cm) melipat segitiga rompi saat badan memuntir = celah gelap di sisi kanan varian f.
    ikut='luar' (revisi G1): jari-jari tiap baris = permukaan TERLUAR pakaian/kulit (sinar dari luar, dibatasi selubung) → rompi mengikuti
    kaus, tidak menggembung seperti tempurung di dada varian f; bobot = permukaan terdekat tanpa lengan (surface_w lengan=False, ikut
    deformasi badan kaus)."""
    out = []
    yf = np.linspace(y0, y1, 40)
    zcf, Rf, thf = B.hull(yf, nb=96, band=0.028, xmax=0.24)
    if ikut == 'luar':   # sinar dari luar ke sumbu (mengenai lengan di sisi → dibatasi selubung badan tanpa lengan)
        Rs = Rf.copy()
        for k, y in enumerate(yf):
            for j, a in enumerate(thf):
                d = np.array([math.sin(a), 0.0, math.cos(a)]); c = np.array([0.0, y, zcf[k]])
                hit, _n = B.ray(c + d * 0.4, -d, 0.4)
                if hit is not None:
                    Rs[k, j] = min(Rf[k, j], float(np.linalg.norm((hit - c)[[0, 2]])))
        Rm = (np.roll(Rs, 1, axis=1) + 2 * Rs + np.roll(Rs, -1, axis=1)) / 4
        Rm = np.concatenate([Rm[:1], (Rm[:-2] + 2 * Rm[1:-1] + Rm[2:]) / 4, Rm[-1:]])
        Rf = np.maximum(Rm, Rs)
    Rfr = Rf[:, int(np.argmin(np.abs(thf)))].mean()
    tb = 0.5 * buka / max(Rfr, 0.05) if buka > 0 else 0.0
    if buka > 0:   # kolom dari tepi belahan kiri, lewat punggung, ke tepi belahan kanan; kolom pertama/terakhir selebar lis
        d = lis / max(Rfr, 0.05)
        th = np.concatenate([[tb, tb + d], np.linspace(tb + d, 2 * math.pi - tb - d, nb)[1:-1], [2 * math.pi - tb - d, 2 * math.pi - tb]])
        th = (th + math.pi) % (2 * math.pi) - math.pi
    else:
        th = (np.arange(nb) + 0.5) / nb * 2 * math.pi - math.pi

    def top(a):
        af = abs(a)
        lo, cc, hi = lengan
        if af < lo:
            v = leher + (y1 - leher) * float(sstep(0.0, 0.6, af))
        elif af > hi:
            v = y1
        else:
            v = ketiak + (y1 - ketiak) * (abs(af - cc) / ((cc - lo) if af < cc else (hi - cc))) ** 1.6
        if potong_kanan is not None and af < 1.4 and math.sin(a) * Rfr < potong_kanan[0]:
            v = min(v, potong_kanan[1])
        return v
    tops = np.array([top(a) for a in th])
    nc = len(th)
    rows = np.zeros((nrow, nc, 3)); inner = np.zeros_like(rows)
    for j, a in enumerate(th):
        e = min(lis / max(tops[j] - y0, 0.05), 0.3)
        fr_ = np.concatenate([[0.0, e], np.linspace(e, 1 - e, nrow - 2)[1:-1], [1 - e, 1.0]])
        yj = y0 + (tops[j] - y0) * fr_
        tt = (a + math.pi) % (2 * math.pi) - math.pi
        Rj = np.array([np.interp(tt, thf, Rf[k], period=2 * math.pi) for k in range(len(yf))])
        r = np.interp(yj, yf, Rj); z = np.interp(yj, yf, zcf)
        for k in range(nrow):
            rows[k, j] = ((r[k] + t) * math.sin(a), yj[k], z[k] + (r[k] + t) * math.cos(a))
            inner[k, j] = ((r[k] + 0.003) * math.sin(a), yj[k], z[k] + (r[k] + 0.003) * math.cos(a))
    wrap = buka <= 0
    K = nrow - 1; J = nc if wrap else nc - 1
    edge = np.zeros((K, nc + (1 if wrap else 0)), dtype=bool)
    edge[0, :] = True; edge[K - 1, :] = True
    if not wrap:
        edge[:, 0] = True; edge[:, J - 1] = True
    th_d = 0.8 if bahu_rapat else 0.7
    if bahu_rapat:   # tepi atas tanpa lis di bawah tali bahu: rompi menerus ke bahu, bukan celemek bertali
        for j in range(J):
            a_ = 0.5 * (th[j] + th[(j + 1) % nc]); hw_ = bahu[0] if math.sin(a_) > 0 else bahu[1]
            if min(abs(abs(a_) - th_d), abs(abs(a_) - 2.45)) < max(hw_ - lis, 0.008) / max(Rfr, 0.05) and 0 < j < J - 1:
                edge[K - 1, j] = False
            elif math.sin(a_) < 0 and th_d < abs(a_) < lengan[0] + 0.1:   # sisi luar tali kanan yang sempit: sisa satu kolom lis = takik
                edge[K - 1, j] = False
    ws = ('fn', surface_w(B, 'all', 4, lengan=False)) if ikut == 'luar' else ('skin',)
    if halus > 0 and ikut == 'luar':
        f0 = ws[1]; S_ = rows.reshape(-1, 3).copy(); Ws = f0(S_)

        def rata(Q):
            Q = np.asarray(Q, dtype=np.float64); w = np.exp(-((Q[:, None] - S_[None]) ** 2).sum(axis=2) / halus ** 2)
            return ((w @ Ws + f0(Q)) / (w.sum(axis=1, keepdims=True) + 1)).astype(np.float32)   # jauh dari kisi (tali bahu) = bobot asli
        ws = ('fn', rata)
    m = Mesh('rompi', mat, ws, tris=tris, prio=1.1)
    m.grid(rows, wrap=wrap, mask=~edge)
    li = Mesh('rompi_lis', mat_lis, ws, tris=tris_lis, prio=1.2)
    li.grid(rows, wrap=wrap, mask=edge)
    # dinding tebal: kelim bawah, tepi atas (leher, lubang lengan, punggung), tepi belahan
    for k in (0, K):
        R_ = rows[k]; I_ = inner[k]
        if wrap:
            R_ = np.concatenate([R_, R_[:1]]); I_ = np.concatenate([I_, I_[:1]])
        li.grid(np.stack([R_, I_]) if k == K else np.stack([I_, R_]))
    if not wrap:
        li.grid(np.stack([inner[:, 0], rows[:, 0]], axis=1)); li.grid(np.stack([rows[:, -1], inner[:, -1]], axis=1))
    # tali bahu: dari tepi atas depan (|θ| 0,7) lewat puncak bahu (|x| 0,11) ke tepi atas belakang (|θ| 2,45)
    def at(a):
        j = int(np.argmin(np.abs(((th - a + math.pi) % (2 * math.pi)) - math.pi)))
        return rows[K, j]
    for sx, hw in ((1, bahu[0]), (-1, bahu[1])):
        u = np.linspace(0, 1, 13)[:, None]
        p0 = at(sx * th_d) + [0, -0.012, 0]; p1 = at(sx * 2.45) + [0, -0.012, 0]
        mid = np.array([sx * 0.11, 1.60, 0.5 * (p0[2] + p1[2])])
        path = p0 * (1 - u) ** 2 + mid * 2 * u * (1 - u) + p1 * u ** 2
        lf = t if sx > 0 else min(t, 0.008)
        pp, nn = B.onto(path, lf, ref=np.array([0, 1.38, 0.5 * (p0[2] + p1[2])]))
        pp[0], pp[-1] = p0, p1
        tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(nn, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        if bahu_rapat:
            kol = []
            for c_ in np.linspace(-1, 1, 7):
                o_ = 0.0015 if abs(c_) == 1 else lf
                qq, _ = B.onto(pp + sd * hw * c_, o_, ref=np.array([0, 1.38, 0.5 * (p0[2] + p1[2])]))
                for e_, p_ in ((0, p0), (-1, p1)):
                    qq[e_] = p_ + sd[e_] * hw * c_
                    qq[e_ + 1 if e_ == 0 else -2] = 0.5 * (qq[e_ + 1 if e_ == 0 else -2] + 0.5 * (qq[e_] + qq[e_ + 2 if e_ == 0 else -3]))
                kol.append(qq)
            m.grid(np.stack(kol[1:-1], axis=1))
            li.grid(np.stack(kol[:2], axis=1)); li.grid(np.stack(kol[-2:], axis=1))
            continue
        m.grid(np.stack([pp - sd * hw, pp + nn * 0.003 - sd * hw * 0.8, pp + nn * 0.003 + sd * hw * 0.8, pp + sd * hw], axis=1))
    out += [m, li]
    if kancing is not None and wrap:
        kc = Mesh('rompi_kancing', kancing, ('skin',), tris=160, prio=1.5)
        j0 = int(np.argmin(np.abs(th)))
        for f in np.linspace(0.18, 0.82, 4):
            c = rows[0, j0] + (rows[K, j0] - rows[0, j0]) * f + np.array([0, 0, 0.004])
            kc.ellipsoid(c, 0.009, 0.008, 0.005, nu=8, nv=4)
            kc.tube([c + [0.006, 0.0, 0.002], c + [0.02, -0.004, 0.001]], 0.0028, n=5, caps=False)
        out.append(kc)
    return out


def dudukan_punggung(B, mat_pelat, mat_tali, y0=1.10, y1=1.42, hw=0.065, tali='LR', w=0.016, wR=0.012, lift=0.008, sabuk=None,
                     depan=1.16, nx=6, ny=9, tris=140, tris_tali=300, celah=0.004, ruas=16):
    """pelat dudukan benda punggung (generalisasi pelat + tali tabung_bcd): kisi mengikuti lengkung punggung (sinar dari belakang) dengan
    celah 4 mm, tebal 8 mm, bobot badan menurut tinggi; tali bahu: 'L' kiri saja, 'LR' dua tali (kanan setengah lebar wR ≤ 1,6 cm, angkat
    `lift` ≤ 8 mm, §2.2 E4), '' tanpa tali; depan = tinggi ujung tali di dada (> 1,16: tali berhenti lebih tinggi, mis. di atas rompi);
    sabuk = (y0, y1) sabuk perut opsional; celah = jarak muka depan pelat dari permukaan badan/pakaian (> 4 mm: pelat di atas rompi
    buatan, yang tidak ikut disinari). → (daftar Mesh, info) info: zb = z terjauh muka
    belakang pelat, front = kisi muka depan (ny, nx, 3). ruas = titik sepanjang tali (rapat = ikut lengkung bahu, tidak memotongnya)"""
    out = []
    xs = np.linspace(-hw, hw, nx); yv = np.linspace(y0, y1, ny)
    front = np.zeros((ny, nx, 3))
    for a, y in enumerate(yv):
        for b, x in enumerate(xs):
            hit, _n = B.ray((x, y, -0.6), (0, 0, 1), 1.0)
            front[a, b] = (x, y, (hit[2] if hit is not None else -0.12) - celah)
    pl = Mesh('dudukan_pelat', mat_pelat, ('skin',), tris=tris, prio=1.1)
    pl.grid(front)
    back = front.copy(); back[..., 2] -= 0.008
    pl.grid(back[:, ::-1])
    for e in (np.stack([front[:, 0], back[:, 0]], axis=1), np.stack([back[:, -1], front[:, -1]], axis=1), np.stack([back[0], front[0]], axis=0), np.stack([front[-1], back[-1]], axis=0)):
        pl.grid(e)
    out.append(pl)
    zb = float(back[..., 2].min())
    s = Mesh('dudukan_tali', mat_tali, ('skin',), tris=tris_tali, prio=1.1)
    for sx in ((1, -1) if tali == 'LR' else (1,) if tali == 'L' else ()):
        ww = w if sx > 0 else min(wR, 0.016)
        lf = lift if sx > 0 else min(lift, 0.008)
        path = np.array([[sx * hw * 0.85, y1, zb + 0.004], [sx * 0.08, 1.53, -0.03], [sx * 0.08, 1.52, 0.06], [sx * 0.075, 1.38, 0.11], [sx * 0.09, 1.16, 0.10]])
        u2 = np.linspace(0, 1, ruas); uu = np.linspace(0, 1, len(path))
        sm = np.stack([np.interp(u2, uu, path[:, k]) for k in range(3)], axis=1)
        if depan > 1.16:
            sm = sm[~((sm[:, 2] > 0.0) & (sm[:, 1] < depan))]
        pp, nr = B.onto(sm, lf, ref=np.array([0, 1.3, 0]))
        tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(nr, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        s.grid(np.stack([pp - sd * ww, pp + nr * 0.003 - sd * ww * 0.8, pp + nr * 0.003 + sd * ww * 0.8, pp + sd * ww], axis=1))
    if sabuk is not None:
        ysb = np.linspace(sabuk[0], sabuk[1], 3); zq, Rq, thq = B.hull(ysb, nb=48)
        s.grid(B.ring_pts(ysb, zq, Rq, thq, np.array([0.012, 0.015, 0.012])), wrap=True)
    if not s.empty():
        out.append(s)
    return out, dict(zb=zb, front=front)


def _arm_tree(B):
    """BVH lengan saja (face kulit/pakaian mhclo yang ketiga verteksnya berbobot lengan > 0,5): sinar 'luar' di lengan atas tidak
    mengenai sisi badan (lengan atas hanya 3–4 cm dari badan)"""
    if getattr(B, 'arm_tree', None) is None:
        V, F, off = [], [], 0
        for p in B.var['parts']:
            if p['kind'] in ('skin', 'cloth', 'shoe') and not p.get('bl'):
                a = p['ow'][:, [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(axis=1)
                V.append(p['rest']); F += [tuple(int(i) + off for i in f[:, 0]) for f in p['faces'] if (a[f[:, 0]] > 0.5).all()]; off += len(p['rest'])
        B.arm_tree = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F)
    return B.arm_tree


def _kaki_tree(B, side):
    """BVH tungkai satu sisi (face kulit/pakaian mhclo yang ketiga verteksnya berbobot paha/betis/kaki sisi `side` > 0,5): sinar 'luar'
    di kelim celana tidak mengenai kaki seberang (revisi G1c-2 Angklung: kolom sisi dalam kelim komprang kena celana kaki kanan → duri ±6 cm)"""
    if getattr(B, 'kaki_tree', None) is None:
        B.kaki_tree = {}
    if side not in B.kaki_tree:
        V, F, off = [], [], 0
        for p in B.var['parts']:
            if p['kind'] in ('skin', 'cloth', 'shoe') and not p.get('bl'):
                a = p['ow'][:, [BI[b + side] for b in ('thigh', 'shin', 'foot')]].sum(axis=1)
                V.append(p['rest']); F += [tuple(int(i) + off for i in f[:, 0]) for f in p['faces'] if (a[f[:, 0]] > 0.5).all()]; off += len(p['rest'])
        B.kaki_tree[side] = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F)
    return B.kaki_tree[side]


def pelat_tungkai(B, mat, mat_tali, bone, side, y0, y1, arc=360.0, lift=0.006, nst=2, lilit=0, n=14, nrow=7, luar=None, name=None, tris=None, prio=1.1,
                  tebal=1.0, satu_sisi=False):
    """pelat / balut tungkai satu sisi (turunan gaiter): bone 'fore' | 'arm' | 'shin' | 'thigh', side 'L' (+x) | 'R' (−x) → kaku ke tulang itu.
    'arm' (lengan atas, revisi G1: gulungan lengan baju) dengan luar=True menyinari lengan saja (_arm_tree).
    Lingkar dari sumbu anggota badan di tiap tinggi (pusat titik kulit/pakaian sisi itu): luar=True sinar dari luar ke permukaan terluar
    (di atas celana/sepatu, seperti gaiter), False sinar dari sumbu ke luar (kulit telanjang; bawaan lengan). arc (derajat) = busur
    berpusat di depan anggota badan (360 = balut penuh). lilit > 0 (hanya 360°): balut kain berlilit = `lilit` pita miring bertumpuk
    (tepi naik-turun ±7 mm di sekeliling, berselang 2 mm lebih tebal) alih-alih tabung polos; nst tali melingkar (360°, tanpa lilit).
    tebal = skala tebal tumpukan lilit (selang 2 mm + gembung 1,2 mm; revisi G1c M5: gulungan lengan Maung 0,5). satu_sisi=True (tungkai,
    luar=True): sinar hanya mengenai kaki sisi itu (_kaki_tree), bukan kaki seberang (revisi G1c-2: kelim komprang Angklung tanpa duri)."""
    sg = 1 if side == 'L' else -1
    arm = bone in ('fore', 'arm')
    luar = (not arm) if luar is None else luar
    nm = name or f'{bone}_{side}'
    full = arc >= 359.9
    ang = np.arange(n) / n * 2 * math.pi if full else np.linspace(-math.radians(arc) / 2, math.radians(arc) / 2, n)

    def ring(y, lf):
        sel = (np.abs(B.P[:, 1] - y) < 0.02) & ((B.arms > 0.5) & (B.P[:, 0] * sg > 0.12) if arm else (B.arms < 0.3) & (B.P[:, 0] * sg > 0.02))
        q = B.P[sel]
        cx, cz = (float(np.median(q[:, 0])), float(np.median(q[:, 2]))) if len(q) > 8 else ((0.2 if arm else 0.1) * sg, 0.0)
        if luar:
            tr = _arm_tree(B) if bone == 'arm' else (_kaki_tree(B, side) if satu_sisi else None)
            return _outer_ring(B, y, ang, axis=(cx, cz), r0=0.12 if arm else 0.16, rmax=0.07 if arm else 0.11, lift=lf, tree=tr)
        pts = np.zeros((len(ang), 3))
        for k, a in enumerate(ang):
            d = np.array([math.sin(a), 0.0, math.cos(a)])
            hit, _ = B.ray((cx, y, cz), d, 0.08 if arm else 0.12)
            r = (0.035 if arm else 0.05) if hit is None else float(np.linalg.norm((hit - np.array([cx, y, cz]))[[0, 2]]))
            pts[k] = (cx + (r + lf) * d[0], y, cz + (r + lf) * d[2])
        return pts
    out = []
    m = Mesh(nm, mat, ('bone', bone + side), tris=tris, prio=prio)
    if lilit and full:
        hb = (y1 - y0) / lilit
        for i in range(lilit):
            lf = lift + 0.002 * tebal * (i % 2)
            yb = y0 + i * hb
            tilt = 0.007 * np.sin(ang + 0.9 * sg)
            rows = []
            for f, dl in ((-0.18, 0.0), (0.5, 0.0012 * tebal), (1.18, 0.0)):
                r_ = ring(yb + hb * f, lf + dl)
                r_[:, 1] += tilt
                rows.append(r_)
            m.grid(np.array(rows), wrap=True)
    else:
        rows = np.array([ring(y, lift) for y in np.linspace(y0, y1, nrow)])
        m.grid(rows, wrap=full)
        if mat_tali is not None and full and nst:
            s = Mesh(nm + '_tali', mat_tali, ('bone', bone + side), prio=prio)
            for k in range(nst):
                i = 1 + k * max(1, (nrow - 3) // max(nst - 1, 1))
                r = rows[i]; c = r.mean(axis=0); o = r - c; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
                s.grid(np.stack([r + o * 0.002 + [0, -0.008, 0], r + o * 0.004, r + o * 0.002 + [0, 0.008, 0]], axis=0), wrap=True)
            out.append(s)
    out.insert(0, m)
    return out



# ============================================================ KOSTUM BUNDEL G1 (revisi 2026-12-07): Pendekar Maung, Mang Angklung ============================================================
def iket(B, mat, mat_pita, t=0.010, datar=0.014, pita=0.026, tonjol=0.004, lipat=0.014, lipat_th=0.55, simpul_th=2.6, n_per=18,
         belakang=0.046, kulit=None, lipatan=(), lipatan_h=0.004, simpul=(0.03, 0.021, 0.011), simpul2=False, tris_kubah=420):
    """iket Sunda (desain sendiri): kubah kain menutup kepala penuh (tutup_kepala, ubun-ubun tertutup, puncak diratakan `datar`), pita
    datar setinggi `pita` yang menonjol hanya `tonjol` dari kubah dengan lipatan `lipat` lebih tinggi di depan-KIRI (sudut lipat_th),
    simpul pipih di belakang-kiri (sudut simpul_th) + dua ujung pipih 3,6 × 10 cm (1 rantai × 1 ruas, induk kepala). TANPA pucuk tegak
    (pucuk + ekor tengah belakang G1 terbaca telinga & ekor, §2.7). q pita = (n_per periode di keliling, lintas 0..1). Tanpa lambang.
    Revisi G1c (M3): belakang = turun tepi belakang dari yc + 0,004 (m); kulit = jarak minimum kubah & pita dari kulit kepala sebenarnya
    (_angkat_kulit; None = elipsoid saja); lipatan = daftar (θ, φ) titik pangkal lipatan kain timbul (setinggi lipatan_h, lebar 2,2 →
    1,2 cm) yang menyusuri kubah ke simpul (geodesik); simpul = jari-jari elipsoid simpul (m), simpul2 = gelung kedua di atasnya (simpul
    terbaca dari belakang); tris_kubah = jatah segitiga kubah."""
    out = []
    brim = lambda th: B.yc + np.where(np.cos(th) >= 0, 0.004 + 0.024 * np.clip(np.cos(th), 0, 1) ** 1.2, 0.004 - belakang * np.clip(-np.cos(th), 0, 1) ** 0.9)
    m = Mesh('iket', mat, ('bone', 'head'), tris=tris_kubah, prio=1.4)
    rows, th = tutup_kepala(B, t, brim, nt=36, nr=9, datar=datar, kulit=kulit)
    m.grid(rows, wrap=True)
    out.append(m)
    # pita: dari tepi kubah naik setinggi pita (+ lipatan depan-kiri), menonjol `tonjol` dari kubah; dinding bawah & atas
    nt = len(th); yb = rows[-1, :, 1]
    dth = np.angle(np.exp(1j * (th - lipat_th)))
    hgt = pita + lipat * np.exp(-(dth / 0.42) ** 2)
    ring = np.zeros((4, nt, 3)); q = np.zeros((4, nt, 2))
    for i, (f, tt) in enumerate(((0.0, t + 0.0005), (0.0, t + tonjol), (1.0, t + tonjol), (1.0, t + 0.0005))):
        y = yb - 0.003 + hgt * f
        ph = np.arccos(np.clip((y - B.yc) / (B.crv + tt), -1, 1))
        ring[i] = B.skull(th, ph, tt); ring[i, :, 1] = y
        if kulit is not None:
            ring[i] = _angkat_kulit(B, ring[i], kulit + tt - t)
        q[i, :, 0] = (th + math.pi) / (2 * math.pi) * n_per; q[i, :, 1] = f
    w = Mesh('iket_pita', mat_pita, ('bone', 'head'), tris=240, prio=1.5)
    w.grid(ring, wrap=True, q=q)
    # simpul pipih di pita belakang-kiri
    k = int(np.argmin(np.abs(np.angle(np.exp(1j * (th - simpul_th))))))
    c = 0.5 * (ring[1, k] + ring[2, k]); o = nrm(np.array([c[0], 0.0, c[2] - B.zc])); tg = nrm(np.cross([0.0, 1.0, 0.0], o))
    c0 = c + o * (0.008 if simpul[2] <= 0.011 else 0.004 + 0.6 * simpul[2])
    kn = Mesh('iket_simpul', mat_pita, ('bone', 'head'), tris=80 if not simpul2 else 160, prio=1.4)
    kn.ellipsoid(c0, simpul[0], simpul[1], simpul[2], nu=10, nv=5, R=np.stack([tg, [0.0, 1.0, 0.0], o], axis=1))
    if simpul2:   # gelung kedua (miring 35°, lebih kecil) di atas-dalam simpul: simpul terbaca ikatan kain, bukan kancing bulat
        a2 = math.radians(35); up2 = nrm(np.array([0.0, 1.0, 0.0]) * math.cos(a2) + tg * math.sin(a2)); tg2 = nrm(np.cross(up2, o))
        kn.ellipsoid(c0 - tg * 0.4 * simpul[0] + np.array([0.0, 0.45 * simpul[1], 0.0]) + o * 0.003, 0.7 * simpul[0], 0.62 * simpul[1], 0.8 * simpul[2],
                     nu=10, nv=5, R=np.stack([tg2, up2, o], axis=1))
    out += [w, kn]
    if lipatan:   # lipatan timbul: geodesik dari pangkal (θ, φ) di kubah ke simpul, lima kolom (tepi rata kubah, punggung setinggi lipatan_h)
        lp = Mesh('iket_lipat', mat, ('bone', 'head'), prio=1.4)
        cc = np.array([0.0, B.yc, B.zc]); uk = nrm(c - cc)
        ax = np.array([B.a + t, B.crv + t, B.b + t])
        for th0, ph0 in lipatan:
            us = nrm(B.skull(np.array([th0]), np.array([ph0]), t)[0] - cc)
            om = math.acos(float(np.clip(us @ uk, -1, 1)))
            U = []
            for tau in np.linspace(0.0, 0.9, 12):
                u_ = (math.sin((1 - tau) * om) * us + math.sin(tau * om) * uk) / max(math.sin(om), 1e-6)
                U.append(nrm(u_))
            U = np.array(U)
            S = cc + U / np.sqrt(((U / ax) ** 2).sum(axis=1))[:, None]
            if kulit is not None:
                S = _angkat_kulit(B, S, kulit)
            tang = np.gradient(S, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
            sd = np.cross(U, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
            tau = np.linspace(0.0, 0.9, 12)[:, None]
            hh = lipatan_h * sstep(0.0, 0.28, tau); ww = 0.011 - 0.005 * tau
            G = np.stack([S - sd * ww + U * 0.0005, S - sd * ww * 0.45 + U * (0.0005 + 0.6 * hh), S + U * (0.0005 + hh),
                          S + sd * ww * 0.45 + U * (0.0005 + 0.6 * hh), S + sd * ww + U * 0.0005], axis=1)
            lp.grid(G)
        out.append(lp)
    # dua ujung pipih 3,6 × 10 cm menjuntai dari simpul (satu rantai × 1 ruas)
    pts = [c0 + o * 0.004 + [0, -0.012, 0], c0 + o * 0.022 + [0, -0.105, 0]]
    j0, wf = gantung(B, 'iket_ujung', 'head', pts, base=0.15, stiff=26, damp=4.0, grav=0.45, slack=0.04, limit=35)
    tl = Mesh('iket_ujung', mat_pita, ('fn', wf), tris=80, prio=1.3)
    for dx, L in ((0.016, 1.0), (-0.012, 0.86)):
        g = np.array([[c0 + o * (0.004 + 0.018 * v_) + tg * (dx + u_ * 0.018 + 0.012 * v_ * np.sign(dx)) + np.array([0, -0.012 - 0.093 * v_ * L, 0]) + o * 0.003 * (1 - u_ * u_)
                       for u_ in (-1, 0, 1)] for v_ in np.linspace(0, 1, 5)])
        q2 = np.zeros(g.shape[:2] + (2,)); q2[:, :, 0] = np.linspace(0, 1, 5)[:, None] * 3.0; q2[:, :, 1] = np.array([0.0, 0.5, 1.0])[None, :]
        tl.grid(g, q=q2)
    out.append(tl)
    return out


def rambut(B, mat, t=0.011, depan=0.050, samping=-0.002, tengkuk=-0.095, gel=0.003, cepol=False, tris=360, kulit=None, belakang=None,
           jumbai=None, cambang=None, nt=40, seed=0):
    """rambut cangkang (pustaka bersama: topi yang tidak rapat menutup ubun-ubun): tutup_kepala setebal t, tertutup di ubun-ubun; garis
    tepi depan yc+depan, samping yc+samping (telinga tetap tampak), tengkuk yc+tengkuk, bergelombang halus ±gel (dua sinus, bukan
    gerigi) + dinding tebal ke dalam. Kaku ke kepala. cepol: sanggul elipsoid di tengkuk (varian f). q = (keliling 0..1, ubun → tepi 0..1)
    (bahan `rambut`: helai sepanjang arah jatuh).
    Revisi G1c (A1, Mang Angklung): kulit = jarak minimum dari kulit kepala sebenarnya (_angkat_kulit); belakang = jarak dari kulit kepala
    di belakang & tengkuk (dibaurkan dari `kulit` di depan-atas: rambut bervolume, bukan topi renang); jumbai = (min, maks) m: tepi tengkuk
    berujung runcing tak beraturan (kolom acak berbiji `seed` turun lurus, menggantikan gel di belakang); cambang = turun (m) tepi di depan
    telinga (|θ| ±1,24 rad); dengan kulit, dinding tepi menutup sampai 2 mm di atas kulit kepala (bukan hanya t − 2 mm)."""
    out = []
    rs = np.random.RandomState(seed + 17)

    def brim(th):
        c = np.cos(th)
        y = np.where(c >= 0, samping + (depan - samping) * np.clip(c, 0, 1) ** 1.3, samping + (tengkuk - samping) * np.clip(-c, 0, 1) ** 1.1)
        wg = 1.0 if jumbai is None else sstep(-0.05, 0.25, c)
        y = B.yc + y + gel * wg * (0.6 * np.sin(5 * th + 0.4) + 0.4 * np.sin(9 * th + 1.3))
        if cambang is not None:
            y = y - cambang * np.exp(-((np.abs(th) - 1.24) / 0.1) ** 2)
        return y
    rows, th = tutup_kepala(B, t, brim, nt=nt, nr=8, kulit=kulit)
    nr, nt = rows.shape[:2]
    if belakang is not None:   # jarak dari kulit kepala bertambah ke belakang & ke tengkuk
        jauh = _angkat_kulit(B, rows, belakang)
        w = (sstep(0.1, -0.6, np.cos(th))[None, :] * np.linspace(0, 1, nr)[:, None] ** 0.6)[..., None]
        rows = rows + (jauh - rows) * w
        rows[0] = rows[0].mean(axis=0)
    if jumbai is not None:     # ujung runcing tengkuk: kolom terpilih acak (selang 1–2 kolom) turun lurus 1–1,5 cm (bukan mengikuti kubah → tidak menekuk ke leher)
        L = rs.uniform(0.0, 0.003, nt); k = int(rs.randint(0, 2))
        while k < nt:
            L[k] = rs.uniform(jumbai[0], jumbai[1]); k += 1 + int(rs.randint(1, 3))
        rows[-1, :, 1] -= L * sstep(-0.1, -0.35, np.cos(th))
    q = np.zeros((nr, nt, 2)); q[:, :, 0] = ((th + math.pi) / (2 * math.pi))[None, :]; q[:, :, 1] = np.linspace(0, 1, nr)[:, None]
    m = Mesh('rambut', mat, ('bone', 'head'), tris=tris, prio=1.3)
    m.grid(rows, wrap=True, q=q)
    # dinding tebal: tepi melipat ke dalam (ke tengkorak) dan sedikit naik
    inn = rows[-1].copy(); oc = inn - np.array([0.0, B.yc, B.zc]); oc[:, 1] = 0
    if kulit is None:
        inn = inn - oc / np.maximum(np.linalg.norm(oc, axis=1, keepdims=True), 1e-9) * (t - 0.002) + [0, 0.004, 0]
    else:                      # sampai 2 mm di atas kulit (sinar mendatar dari luar ke sumbu kepala)
        tree = _kulit_kepala(B)
        for i_, p_ in enumerate(inn):
            u_ = oc[i_] / max(float(np.linalg.norm(oc[i_])), 1e-9)
            loc, _n, _i, _d = tree.ray_cast(Vector(p_ + u_ * 0.05), Vector(-u_), 0.2)
            if loc is not None and _d > 0.085:   # tengkuk di bawah tengkorak: sinar tembus leher (> 3,5 cm) → dinding tipis bawaan
                loc = None
            inn[i_] = (np.array(loc) + u_ * 0.002 if loc is not None else p_ - u_ * (t - 0.002)) + [0, 0.004, 0]
    qq = np.zeros((2, nt, 2)); qq[:, :, 0] = q[-1, :, 0]; qq[:, :, 1] = [[1.0], [0.97]]
    m.grid(np.stack([rows[-1], inn]), wrap=True, q=qq)
    out.append(m)
    if cepol:
        cp = Mesh('rambut_cepol', mat, ('bone', 'head'), tris=90, prio=1.2)
        cz = B.zc - B.b - 0.018 - (0.0 if belakang is None else belakang - 0.011)
        if belakang is not None:   # menempel cangkang belakang: muka cepol 1,2 cm masuk dari permukaan rambut di tinggi cepol (G1c: tengkuk melengkung ke depan)
            kb = int(np.argmin(np.cos(th))); yy = rows[:, kb, 1]; o_ = np.argsort(yy)
            cz = float(np.interp(B.yc - 0.075, yy[o_], rows[o_, kb, 2])) - 0.012
        cp.ellipsoid((0.0, B.yc - 0.075, cz), 0.034, 0.028, 0.024, nu=10, nv=6)
        out.append(cp)
    return out


def _rot_x(P, ang, piv):
    """putar titik (n, 3) terhadap sumbu X lewat piv sebesar ang rad (+ = puncak ke depan)"""
    c, s = math.cos(ang), math.sin(ang)
    Q = np.asarray(P, dtype=np.float64) - piv
    return np.stack([Q[..., 0], Q[..., 1] * c - Q[..., 2] * s, Q[..., 1] * s + Q[..., 2] * c], axis=-1) + piv


def dudukuy(B, mat, mat_dalam, mat_lis, mat_tali, r=0.22, h=0.14, miring=12.0, celah=0.008, nt=36, sel=0.024, alas=0.006, r_tali=0.0035):
    """dudukuy cetok (caping anyam Sunda, desain sendiri): kerucut landai Ø 2r setinggi h, dua lapis (muka atas anyam, muka bawah 9 mm di
    bawahnya), bibir tepi rotan, kenop puncak, tali dagu tipis (jari-jari r_tali) menempel pipi (§2.2 E5). Miring ke belakang `miring`
    derajat terhadap pusat kepala. Tinggi duduk dihitung supaya muka bawah ≥ `celah` di atas tengkorak + `alas` (kulit kepala 6 mm; di
    atas cangkang rambut: 16 mm) di semua titik. E6: r ≤ 0,22. q = (keliling, kemiringan) meter dengan keliling = kelipatan bulat `sel`
    (kolom pertama digandakan → anyam menyambung di belakang)."""
    out = []
    piv = np.array([0.0, B.yc + 0.06, B.zc]); ang = -math.radians(miring)
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    # titik tengkorak (+ alas) dalam bingkai topi (dibalik miringnya) → tinggi bidang tepi minimum
    ph = np.linspace(0.0, 1.45, 12)
    S = np.concatenate([B.skull(th, np.full(nt, p_), alas) for p_ in ph])
    Sl = _rot_x(S, -ang, piv)
    rho = np.hypot(Sl[:, 0], Sl[:, 2] - B.zc)
    yb = float(np.max(Sl[:, 1] - (h - 0.009) * (1 - np.clip(rho / r, 0, 1)))) + celah   # muka bawah kerucut = h − 9 mm di sumbu
    def cone(rr, lift):
        return np.stack([rr * np.sin(th), np.full(nt, yb + lift) + h * (1 - rr / r), B.zc + rr * np.cos(th)], axis=-1)
    rs = np.linspace(0.0, r, 7)
    top = np.array([cone(rr, 0.0) for rr in rs]); bot = np.array([cone(rr, -0.009) for rr in rs])
    top = _rot_x(top, ang, piv); bot = _rot_x(bot, ang, piv)
    L = round(2 * math.pi * r * 0.6 / sel) * sel; sl = math.hypot(r, h)
    q = np.zeros((len(rs), nt + 1, 2)); q[:, :, 0] = np.linspace(0, L, nt + 1)[None, :]; q[:, :, 1] = (rs / r * sl)[:, None]
    cl = lambda A: np.concatenate([A, A[:, :1]], axis=1)
    m = Mesh('dudukuy', mat, ('bone', 'head'), tris=380, prio=1.3)
    m.grid(cl(top), q=q)
    out.append(m)
    d = Mesh('dudukuy_dalam', mat_dalam, ('bone', 'head'), tris=200, prio=0.8)
    d.grid(cl(bot)[::-1], q=q[::-1])
    out.append(d)
    # bibir: tabung rotan melingkar di tepi + kenop puncak
    li = Mesh('dudukuy_lis', mat_lis, ('bone', 'head'), tris=260, prio=1.4)
    rim = 0.5 * (top[-1] + bot[-1])
    li.tube(np.concatenate([rim, rim[:2]]), 0.0065, n=6, caps=False)
    ap = top[0, 0]; ax = _rot_x(np.array([[0.0, 1.0, 0.0]]), ang, np.zeros(3))[0]
    li.tube([ap - ax * 0.004, ap + ax * 0.012, ap + ax * 0.03], [0.022, 0.016, 0.004], n=10, caps=True)
    out.append(li)
    # tali dagu: dari muka bawah di atas telinga turun menempel pipi ke bawah dagu
    ye, ze = eye_center(B)
    st = Mesh('dudukuy_tali', mat_tali, ('bone', 'head'), tris=120, prio=1.2)
    for sx in (1, -1):
        k = int(np.argmin(np.abs(th - sx * 1.5)))
        a0 = bot[2, k]
        pts = np.array([a0, np.array([sx * 0.082, ye + 0.02, B.zc + 0.01]), np.array([sx * 0.07, ye - 0.06, B.zc + 0.04]), np.array([sx * 0.035, ye - 0.115, B.zc + B.b * 0.55])])
        u2 = np.linspace(0, 1, 9); uu = np.linspace(0, 1, len(pts))
        sm = np.stack([np.interp(u2, uu, pts[:, k_]) for k_ in range(3)], axis=1)
        pp, nn = B.onto(sm[1:], 0.004, ref=np.array([0, ye - 0.06, B.zc]))
        st.tube(np.concatenate([sm[:1], pp]), r_tali, n=5, caps=False)
    out.append(st)
    return out


def selempang_kain(B, mat, a0=(0.115, 1.52, 0.0), a1=(-0.17, 1.0, 0.0), hw=0.062, lift=0.014, y_potong=1.12, n=48, tris=380, lengan_y=None):
    """selempang kain lebar (turunan selempang_polos TANPA simpul & ujung): lingkar miring bahu KIRI → pinggul kanan, 5 kolom dengan tepi
    terlipat (lebih tebal), muka yang seluruhnya di bawah y_potong dibuang (ujung terselip di tepi atas stagen). Bobot permukaan
    terdekat (ikut kaus). Lingkar dimulai di titik terendah → sambungan motif jatuh di bagian yang dibuang. q = (lintas 0..1,
    sepanjang lingkar dalam meter). lengan_y = (y0, y1) (kostum bundel G2 Penari Piring): di bawah y0 bobot permukaan TANPA lengan
    (surface_w lengan=False), di atas y1 bobot semua lapisan, baur di antaranya: ujung terselip di pinggul kanan tidak ikut lengan kanan
    yang terangkat memegang senjata (m1b: ujung mencuat "bulu/sendok" dari belakang laga)."""
    p, nrm_, side = _sash_loop(B, a0, a1, 0.0, 0.085, lift, n=n)
    k0 = int(np.argmin(p[:, 1])); p = np.roll(p, -k0, axis=0); nrm_ = np.roll(nrm_, -k0, axis=0)
    pc, nc = np.concatenate([p, p[:1]]), np.concatenate([nrm_, nrm_[:1]])
    G = np.stack([pc - side * hw, pc - side * hw * 0.86 + nc * 0.004, pc + nc * 0.003, pc + side * hw * 0.86 + nc * 0.004, pc + side * hw], axis=1)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pc, axis=0), axis=1))])
    q = np.zeros(G.shape[:2] + (2,)); q[:, :, 0] = np.array([0.0, 0.07, 0.5, 0.93, 1.0])[None, :]; q[:, :, 1] = L[:, None]
    mask = np.array([[bool((G[i:i + 2, j:j + 2, 1] >= y_potong).any()) for j in range(G.shape[1] - 1)] for i in range(G.shape[0] - 1)])
    wf = surface_w(B, 'all', 4)
    if lengan_y is not None:
        fa, fb = wf, surface_w(B, 'all', 4, lengan=False)

        def wf(Q):
            h = sstep(lengan_y[0], lengan_y[1], np.asarray(Q)[:, 1])[:, None]
            return (fa(Q) * h + fb(Q) * (1 - h)).astype(np.float32)
    m = Mesh('selempang', mat, ('fn', wf), tris=tris, prio=1.2)
    m.grid(G, q=q, mask=mask)
    return [m]


def golok(B, mat_kayu, mat_kuningan, mat_hulu, ujung=(-0.14, 0.975), miring=19.0, panjang=0.30, hulu_L=0.11, lift=0.0, celah=-0.001, cincin_hulu=False):
    """golok bersarung di pinggang belakang (turunan keris_kecil; desain sendiri): sarung kayu `panjang` meruncing (penampang lonjong pipih
    menghadap belakang, ujung sedikit melengkung ke atas) + 3 gelang kuningan + ujung kuningan; hulu tanduk `hulu_L` melengkung, keluar
    garis pinggul kiri. Ujung sarung di kanan-bawah (`ujung` = (x, y)), mulut di kiri-atas; kemiringan `miring` derajat terhadap sabuk
    (≤ 20°, sejajar arah selempang kiri-atas → kanan-bawah). Terselip di luar stagen/epek: permukaan penopang dihitung dengan rumus
    stagen(lift) (selubung, off radial; epek 1,03–1,08), muka dalam (gelang kuningan termasuk) mengikuti lengkung kuadrat terhadap x
    yang digeser sampai titik terdalam tepat `celah` m dari penopang. Kaku ('near') ke pinggang belakang. cincin_hulu (revisi G1c, M4):
    dua cincin kuningan di pangkal dan ujung hulu (ujung bertutup; bagian 'golok_cincin') → hulu dua nada dilihat dari ¾ kiri."""
    ys = np.linspace(0.985, 1.125, 6); zc, R, th = B.hull(ys, nb=48)
    bk = np.cos(th) < -0.15

    def alas(x, y):          # z permukaan luar stagen/epek di (x, y), seperti stagen(): off radial dari selubung
        y = min(max(y, 0.985), 1.125)
        off = 0.019 + lift + 0.003 * math.sin(math.pi * (y - 0.985) / 0.14)
        if 1.03 <= y <= 1.08:
            off = max(off, float(np.interp(y, [1.03, 1.055, 1.08], [0.0275, 0.031, 0.0275])) + lift)
        Rk = np.array([np.interp(y, ys, R[:, j]) for j in range(len(th))]) + off
        px = (Rk * np.sin(th))[bk]; pz = (float(np.interp(y, ys, zc)) + Rk * np.cos(th))[bk]; o = np.argsort(px)
        return float(np.interp(x, px[o], pz[o]))
    zb = alas(0.0, 1.06) + 0.019 + lift
    a = math.radians(miring)
    d = np.array([math.cos(a), math.sin(a), 0.0]); w = np.array([-math.sin(a), math.cos(a), 0.0]); zn = np.array([0.0, 0.0, -1.0])
    tip = np.array([ujung[0], ujung[1], 0.0])
    hwf = lambda t_: 0.012 + 0.009 * t_ ** 0.6
    htf = lambda t_: 0.006 + 0.003 * t_
    tq = np.linspace(0, 1, 13); G = []
    for t_ in tq:            # muka dalam (+ gelang 1,8 mm) di tiga lajur lebar: z sasaran = penopang terluar − tebal
        c = tip + d * panjang * t_ + w * 0.012 * (1 - t_) ** 2
        G.append(min(alas(c[0] + w[0] * k * hwf(t_), c[1] + w[1] * k * hwf(t_)) for k in (-0.7, 0.0, 0.7)) - htf(t_) - 0.0018)
    xs_ = tip[0] + d[0] * panjang * tq
    zk = np.polyfit(xs_, G, 2); zk[-1] += min(np.array(G) - np.polyval(zk, xs_)) - celah
    xmax = xs_[-1]
    near = ('near', (0.0, 1.06, zb + 0.03))
    ang = -np.arange(8) / 8 * 2 * math.pi        # arah putar → normal ke luar

    def axis(t_):            # t 0 = ujung sarung … 1 = mulut; > 1 = hulu
        c = tip + d * panjang * t_ + w * 0.012 * max(1 - t_, 0) ** 2
        c[2] = float(np.polyval(zk, min(c[0], xmax))) - 0.004 * max(c[0] - xmax, 0) / 0.1
        return c

    def ring(t_, hw_, ht_):
        c = axis(t_)
        return c + np.outer(np.cos(ang), w * hw_) + np.outer(np.sin(ang), zn * ht_)
    s = Mesh('golok_sarung', mat_kayu, near, prio=1.6)
    rows = np.array([ring(t_, hwf(t_), htf(t_)) for t_ in np.linspace(0.05, 1.0, 6)])
    s.grid(rows, wrap=True); s.grid(np.stack([rows[-1], np.tile(axis(1.0), (len(ang), 1))]), wrap=True)   # mulut tertutup
    out = [s]
    g = Mesh('golok_kuningan', mat_kuningan, near, prio=1.7)
    for t_ in (0.3, 0.58, 0.86):
        g.grid(np.array([ring(t_ + dt, hwf(t_) + 0.0018, htf(t_) + 0.0018) for dt in (-0.02, 0.02)]), wrap=True)
    tp = np.array([ring(t_, hwf(t_) + 0.001, htf(t_) + 0.001) for t_ in (0.03, 0.07)])   # urutan t naik seperti sarung: normal keluar
    g.grid(tp, wrap=True); g.grid(np.stack([np.tile(axis(0.0), (len(ang), 1)), tp[0]]), wrap=True)
    g.grid(np.array([ring(1.0 + dt, hwf(1.0) * 0.82, htf(1.0) * 1.05) for dt in (0.0, 0.05)]), wrap=True)   # mendak di mulut sarung
    out.append(g)
    h = Mesh('golok_hulu', mat_hulu, near, prio=1.6)
    path = np.array([axis(1.05 + hulu_L / panjang * uu) + w * (0.02 * uu * uu) for uu in np.linspace(0, 1, 6)])
    h.tube(path, [0.0105, 0.0105, 0.0112, 0.012, 0.0128, 0.011], n=7, caps=True)
    out.append(h)
    if cincin_hulu:   # cincin pangkal (1,3 cm) dan tutup ujung (1,4 cm) di atas hulu, 1,6 mm lebih tebal (bagian sendiri: uji tempel sarung tetap)
        hp = lambda uu: axis(1.05 + hulu_L / panjang * uu) + w * (0.02 * uu * uu)
        ci = Mesh('golok_cincin', mat_kuningan, near, prio=1.7)
        ci.tube([hp(0.0), hp(0.06), hp(0.12)], [0.0122, 0.0124, 0.0122], n=8, caps=False)
        ci.tube([hp(0.87), hp(0.94), hp(1.0) + nrm(hp(1.0) - hp(0.94)) * 0.003], [0.0138, 0.0134, 0.0118], n=8, caps=True)
        out.append(ci)
    return out


def gulung_lengan(B, mat, naik=0.028, turun=0.004, lift=0.005, tebal=1.0):
    """gulungan lengan baju pendek: dua lilitan kain (pelat_tungkai bone 'arm', lilit=2, sinar luar ke lengan saja) di ujung lengan baju
    mhclo — tinggi ujung = verteks pakaian berbobot lengan terendah tiap sisi; y −turun … +naik; tebal → pelat_tungkai"""
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        a_, f_ = BI['arm' + S], BI['fore' + S]
        cl = [p['rest'][((p['ow'][:, a_] + p['ow'][:, f_]) > 0.5) & (p['rest'][:, 0] * sg > 0.1)] for p in B.var['parts'] if p['kind'] == 'cloth' and not p.get('bl') and len(p['rest'])]
        cl = np.concatenate(cl) if cl else np.zeros((0, 3))
        if not len(cl):
            continue
        yh = float(cl[:, 1].min())
        out += pelat_tungkai(B, mat, None, 'arm', S, yh - turun, yh + naik, lilit=2, luar=True, lift=lift, n=14, name='gulung_' + S, prio=1.3, tebal=tebal)
    return out


def _tabung(m, x, z, y0, y1, r, n=8, potong=0.0, buka_th=math.pi, rata=0.0):
    """tabung tegak (bambu) dari y0 ke y1 di (x, z); potong > 0: ujung atas dipotong serong (muka depan turun `potong`, sisi belakang
    tetap = lidah angklung; buka_th = arah potongan, bawaan π = menghadap −z/belakang); tanpa tutup atas. rata > 0: puncak lidah
    datar selebar kolom dengan (0,5 + 0,5·cos) ≤ rata (lidah angklung berujung rata, bukan runcing seperti bambu runcing)"""
    th = np.arange(n) / n * 2 * math.pi
    top = y1 - potong * np.clip(((0.5 + 0.5 * np.cos(th - buka_th)) - rata) / (1.0 - rata), 0.0, 1.0)   # th 0 = +z
    rows = np.zeros((4, n, 3))
    for k, f in enumerate((0.0, 0.33, 0.66, 1.0)):
        yy = y0 + (top - y0) * f
        rows[k] = np.stack([x + r * np.sin(th), yy, z + r * np.cos(th)], axis=1)
    m.grid(rows, wrap=True)
    m.grid(np.stack([rows[0], np.tile([x, y0, z], (n, 1))])[::-1], wrap=True)
    return rows


def _batang(m, a, b, r, n=6):
    """batang (bambu tipis) lurus dari a ke b"""
    m.tube([np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)], r, n=n, caps=True)


def pikulan_angklung(B, mat_bambu, mat_rongga, mat_tali, info, y=1.50, x0=-0.15, x1=0.19, r=0.013, tinggi=(0.24, 0.32, 0.42), lebar=(0.065, 0.075, 0.085),
                     xs=(-0.10, 0.0, 0.10), pegas=None, mat_buku=None, tabung=None, mat_potong=None, dinding=0.78, mat_lidah=None,
                     pasangan=(0.92, 0.68), rata=0.0):
    """pikulan angklung di punggung (pengganti rak G1, desain sendiri): satu galah bambu mendatar (jari-jari r, y, x0…x1, z = min(zb − 0,10;
    −0,265)) + dua penyangga pendek ke pelat dudukan (info dari dudukan_punggung) + ikatan tali; TANPA tiang samping & palang bawah (G1
    terbaca tangga/kandang). Tiga angklung bertingkat (tinggi, lebar, pusat x): rangka dua batang tipis + palang atas miring + tabung dasar
    + dua tabung bunyi berlidah serong (rongga gelap terlihat dari belakang, cincin buku timbul), digantung tali dari galah = 1 rantai × 1
    ruas tiap angklung (induk dada; slack besar supaya ayun terlihat). Galah & penyangga kaku ke dada.
    Revisi G1c (A2): tabung = jari-jari (tabung besar, tabung kecil) per angklung (bawaan 13,5 + 1,5·i / 11,2 + 1·i mm); mat_potong = bahan
    bibir potongan serong + dinding dalam lidah di atas potongan terdalam (bagian `angklung<i>_potong`; rongga gelap hanya di bawahnya; bawaan
    mat_bambu di bagian tabung, seluruh dinding dalam gelap); dinding = rasio jari-jari dalam (bibir (1 − dinding)·r); mat_lidah = bahan
    dinding dalam lidah tersendiri (bagian `angklung<i>_lidah`; bawaan = mat_potong); pasangan = tinggi relatif tabung besar/kecil;
    rata = puncak lidah datar (lihat _tabung)."""
    pegas = pegas or dict(stiff=22, damp=2.6, grav=0.6, slack=0.07, limit=18)
    out = []
    zb = info['zb']; zp = min(zb - 0.10, -0.265)
    f = Mesh('pikulan', mat_bambu, ('bone', 'chest'), prio=1.0)
    f.tube([[x0, y, zp], [0.5 * (x0 + x1), y + 0.002, zp], [x1, y, zp]], r, n=9, caps=True)
    for xx in (-0.05, 0.07):
        _batang(f, [xx, y - 0.004, zp + 0.008], [xx * 0.9, y - 0.07, zb + 0.004], 0.0075, n=6)
    out.append(f)
    tl = Mesh('pikulan_tali', mat_tali, ('bone', 'chest'), prio=1.1)
    for xx in (-0.05, 0.07):
        tl.tube([[xx - 0.011, y, zp], [xx + 0.011, y, zp]], r + 0.0035, n=8, caps=False)
    out.append(tl)
    for i, (H, W, xc) in enumerate(zip(tinggi, lebar, xs)):
        yt = y - r - 0.022; yb_ = yt - H; za = zp
        pts = [np.array([xc, y - r, za]), np.array([xc, yb_, za])]
        j0, wf = gantung(B, f'angklung{i}', 'chest', pts, base=0.05, **pegas)
        g = Mesh(f'angklung{i}_rangka', mat_bambu, ('fn', wf), prio=1.0)
        hw = W / 2
        for sx in (1, -1):
            _batang(g, [xc + sx * hw, yb_ - 0.006, za - 0.002], [xc + sx * hw, yt + 0.004 + 0.008 * sx, za - 0.002], 0.0042, n=5)
        _batang(g, [xc - hw - 0.006, yt - 0.008 + 0.0, za - 0.002], [xc + hw + 0.006, yt + 0.008 + 0.012, za - 0.002], 0.0048, n=5)   # palang atas miring
        _batang(g, [xc - hw - 0.004, yb_, za], [xc + hw + 0.004, yb_, za], 0.011, n=7)                                              # tabung dasar
        out.append(g)
        t = Mesh(f'angklung{i}', mat_bambu, ('fn', wf), prio=1.1)
        dk = Mesh(f'angklung{i}_rongga', mat_rongga, ('fn', wf), prio=0.9)
        bk = Mesh(f'angklung{i}_buku', mat_buku or mat_bambu, ('fn', wf), prio=1.0)
        pt = Mesh(f'angklung{i}_potong', mat_potong, ('fn', wf), prio=1.2) if mat_potong is not None else t
        ld = Mesh(f'angklung{i}_lidah', mat_lidah, ('fn', wf), prio=1.1) if mat_lidah is not None else pt
        rb, rk = tabung[i] if tabung is not None else (0.0135 + 0.0015 * i, 0.0112 + 0.001 * i)
        for (dx, rr, hh) in ((-0.22 * W, rb, pasangan[0]), (0.24 * W, rk, pasangan[1])):
            x_ = xc + dx; y0_ = yb_ + 0.006; y1_ = y0_ + (yt - 0.012 - y0_) * hh
            pot = 0.45 * (y1_ - y0_)
            rows = _tabung(t, x_, za, y0_, y1_, rr, n=9, potong=pot, rata=rata)
            inn = rows.copy(); inn[..., 0] = x_ + (rows[..., 0] - x_) * dinding; inn[..., 2] = za + (rows[..., 2] - za) * dinding
            if mat_potong is None:
                sel = inn[1:]                                               # dinding dalam bagian atas (terlihat lewat potongan)
                dk.grid(sel[:, ::-1], wrap=True)
            else:   # dinding dalam di atas potongan terdalam = lidah terang (bahan potong), di bawahnya rongga gelap
                ring = lambda yy: np.stack([x_ + (rows[0, :, 0] - x_) * dinding, yy, za + (rows[0, :, 2] - za) * dinding], axis=1)
                yc_ = np.full(len(rows[0]), y1_ - pot)
                dk.grid(np.stack([inn[1], ring(yc_)])[:, ::-1], wrap=True)
                ld.grid(np.stack([ring(yc_), ring(0.5 * (yc_ + inn[-1][:, 1])), inn[-1]])[:, ::-1], wrap=True)
            pt.grid(np.stack([rows[-1], inn[-1]]), wrap=True)               # bibir potongan (tebal dinding)
            yk = y0_ + (y1_ - pot - y0_) * 0.42
            bk.grid(np.array([[[x_ + rr * 1.13 * math.sin(a_), yk + dy, za + rr * 1.13 * math.cos(a_)] for a_ in np.arange(9) / 9 * 2 * math.pi] for dy in (-0.004, 0.004)]), wrap=True)
        out += [t, dk, bk] + ([pt] if mat_potong is not None else []) + ([ld] if mat_lidah is not None else [])
        cd = Mesh(f'angklung{i}_tali', mat_tali, ('fn', wf), prio=1.0)
        cd.tube([[xc, y - r * 0.6, za], [xc, yt + 0.012, za - 0.001]], 0.0028, n=4, caps=False)
        out.append(cd)
    return out


def sarung_sampir(B, mat, y0=0.965, y1=1.085, off=0.022, ujung=2.2, lebar=0.11, panjang=0.3, nb=48, mat_ujung=None, kembang=0.0, lipit=0.0, paha=True,
                  gulung=None, atas=None, mekar=None, pegas=None, pinggang=None):
    """sarung poleng tersampir di pinggang (desain sendiri): lingkar kain setinggi y1 − y0 di atas baju (tepi atas bergulung tebal),
    ujung menjuntai di samping-belakang KIRI (sudut `ujung` rad: |x| ≥ 0,12 dan z ≤ −0,08, §2.2 E7) = 1 rantai × 2 ruas (induk
    pinggul, ikut paha kiri). mat_ujung: bahan ujung (bawaan = mat; koordinat motif lingkar memakai q keliling, ujung memakai uv meter).
    kembang = kelim bawah menjauh dari badan (m), lipit = amplitudo gelombang 9 lipatan di kelim (m): terbaca kain, bukan sabuk.
    Revisi G1c: paha=False → ujung tidak mengikuti paha kiri (rantai bebas ikut pinggul, keputusan g); gulung = (tinggi m, bahan): gulungan
    pinggang selebar `tinggi` (bagian `sarung_gulung`, membulat 8 mm di atas kain, tepi atas masuk 1 cm dari selubung = di bawah rompi/baju,
    tidak ada celah dari atas) menggantikan bibir 6 mm; gulung = (tinggi, bahan, profil) dengan profil = ((dy, jarak), …) dari bawah
    gulungan, jarak di atas `off` (G1c-2: gulungan pipih berlipat).
    atas = tinggi pangkal ujung (bawaan y0 + 0,03; mis. tepat di bawah gulungan, jari-jari selubung di tinggi itu + 1,8 cm) atau
    (tinggi, jarak) dengan jarak pengganti 1,8 cm; mekar = (tengah, ujung) jarak ke luar titik rantai (bawaan (0,012, 0,022)); pegas = dict
    parameter rantai (bawaan stiff 26, damp 4, grav 0,5, slack 0,04, limit 45). pinggang = jarak dua baris kain teratas di atas `off`
    (bawaan (0,009, 0,011); G1c-2: kain merapat ke pinggang, gulungan tidak menonjol dari rompi)."""
    out = []
    ys = np.linspace(y0, y1 if gulung is None else y1 - gulung[0] + 0.008, 5)
    zc, R, th = B.hull(ys, nb=nb)
    offs = off + np.array([0.0, 0.002, 0.004, 0.009, 0.011] if pinggang is None else [0.0, 0.002, 0.004, pinggang[0], pinggang[1]])
    if kembang or lipit:
        offs = offs[:, None] + np.array([1.0, 0.45, 0.15, 0.0, 0.0])[:, None] * (kembang + lipit * np.cos(9 * th))[None, :]
    m = Mesh('sarung', mat, ('skin',), tris=420, prio=1.15)
    rows = B.ring_pts(ys, zc, R, th, offs)
    if gulung is None:
        roll = B.ring_pts(np.array([y1, y1 + 0.006, y1 + 0.004]), zc[-1:].repeat(3), R[-1:].repeat(3, axis=0), th, np.array([off + 0.011, off + 0.007, off + 0.002]))
        m.grid(rows, wrap=True); m.grid(roll, wrap=True)
    else:
        m.grid(rows, wrap=True)
        if len(gulung) > 2:   # profil sendiri ((tinggi dari bawah gulungan, jarak di atas `off`), …): gulungan pipih berlipat (G1c-2: bukan "ban")
            pr = np.array(gulung[2], dtype=float)
            yg = y1 - gulung[0] + pr[:, 0]; dg = pr[:, 1]
        else:
            yg = y1 - gulung[0] + np.array([0.0, 0.004, 0.5 * gulung[0], gulung[0] - 0.006, gulung[0], gulung[0] + 0.003])
            dg = np.array([0.009, 0.015, 0.019, 0.018, 0.013, -0.012])
        zg, Rg, _ = B.hull(yg, nb=nb)
        g = Mesh('sarung_gulung', gulung[1], ('skin',), tris=200, prio=1.15)
        g.grid(B.ring_pts(yg, zg, Rg, th, off + dg), wrap=True)   # tepi atas masuk ke bawah rompi
        out.append(g)
    out.append(m)
    # ujung menjuntai
    k = int(np.argmin(np.abs(th - ujung)))
    r0 = R[1, k] + off + 0.014
    o = np.array([math.sin(ujung), 0.0, math.cos(ujung)]); sd = np.array([math.cos(ujung), 0.0, -math.sin(ujung)])
    c0 = np.array([r0 * o[0], y0 + 0.03, zc[1] + r0 * o[2]])
    if atas is not None:
        ya, ja = atas if isinstance(atas, tuple) else (atas, 0.018)
        za, Ra, tha = B.hull(np.array([ya]), nb=nb)
        r0 = Ra[0, int(np.argmin(np.abs(tha - ujung)))] + off + ja
        c0 = np.array([r0 * o[0], ya, za[0] + r0 * o[2]])
    mk = (0.012, 0.022) if mekar is None else mekar
    pts = [c0, c0 + np.array([0, -panjang * 0.5, 0]) + o * mk[0], c0 + np.array([0, -panjang, 0]) + o * mk[1]]
    kw = dict(stiff=26, damp=4.0, grav=0.5, slack=0.04, limit=45) if pegas is None else dict(pegas)
    kw['out'] = tuple(o)
    if paha:
        kw['follow'] = [['thighL'], ['thighL']]
    j0 = add_chain(B, 'sarung_ujung', 'hips', pts, **kw)
    wf = lambda P: chain_w(P, pts, j0, 'hips', base=0.25)
    u = Mesh('sarung_ujung', mat_ujung or mat, ('fn', wf), tris=120, prio=1.15)
    path = np.array([np.interp(np.linspace(0, 2, 9), [0, 1, 2], np.array(pts)[:, a]) for a in range(3)]).T
    us = np.linspace(-1, 1, 4)
    g = np.array([[p + sd * (uu * lebar * 0.5 * (1 + 0.15 * i / 8)) + o * 0.004 * (1 - uu * uu) for uu in us] for i, p in enumerate(path)])
    u.grid(g)
    out.append(u)
    return out


# ============================================================ KOSTUM BUNDEL G2 (arahan 2026-12-09): Ranger Komodo ============================================================
def _tinggi_w(y):
    """bobot badan menurut tinggi (pinggul ↔ perut ↔ dada), sama dengan wspec 'skin'/'near' di costumes.add_bl → (n, 17); costumes.add_bl
    melebarkan ke NBW bila kostum berpegas"""
    y = np.asarray(y, dtype=np.float64)
    sm = lambda c, d: (lambda t: t * t * (3 - 2 * t))(np.clip((y - (c - d)) / (2 * d), 0, 1))
    s1, s2 = sm(1.08, 0.075), sm(1.28, 0.085)
    O = np.zeros((len(y), len(C3.BONES)), dtype=np.float32)
    O[:, BI['hips']] = 1 - s1; O[:, BI['spine']] = s1 - s1 * s2; O[:, BI['chest']] = s1 * s2
    return O


def topi_ranger(B, mat, mat_pita, mat_bawah=None, kulit=0.022, puncak=0.045, lebar=(0.078, 0.068, 0.074), tebal=0.006, turun=0.003, cekung=0.030,
                runcing=0.80, pita=0.024, dalam=0.003, nt=40, tris=(420, 300, 90, 80)):
    """topi lapangan Ranger (turunan topi_rimba, desain sendiri; TANPA daun; bentuk topi kampanye "Montana"): mahkota tegak (separuh bawah
    hampir lurus) lalu meruncing ke puncak `puncak` m di atas ubun-ubun dengan empat cekung diagonal sedalam `cekung` (empat punggung depan,
    belakang, kiri, kanan) — siluet depan bersegitiga/berpuncak, BUKAN kubah helm (baca buta m1b: kubah = "helm Brodie"); `runcing` = porsi
    penyempitan separuh atas. Jarak ≥ `kulit` m dari kulit kepala sebenarnya (_angkat_kulit → di atas cangkang rambut). Tepi DATAR kaku
    selebar lebar = (depan, samping, belakang) m dari pangkal mahkota, bibir turun `turun` m, tebal `tebal` m (muka bawah = mat_bawah); pita
    `pita` m di pangkal mahkota; tali keringat (cincin dalam, warna pita) dari tepi dalam muka bawah sampai `dalam` m di atas kulit kepala
    (di dalam cangkang rambut) menutup celah topi ↔ kepala (G2c: tanpa penutup tengkuk, celah di belakang topi tampak dari bawah).
    §2.2 E6: tepi ≤ 0,22 m dari sumbu kepala (dicatat di log)."""
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    c = np.cos(th)
    yb = B.yc + 0.022 + 0.006 * c
    base = np.stack([(B.a + kulit) * np.sin(th), yb, B.zc + (B.b + kulit) * c], axis=1)
    base = _angkat_kulit(B, base, kulit); base[:, 1] = yb
    ctr = np.array([0.0, 0.0, B.zc])
    y_top = B.top + puncak
    wd = (0.5 - 0.5 * np.cos(4 * th)) ** 3                    # 1 di diagonal (±45°, ±135°)
    rb = np.hypot(base[:, 0], base[:, 2] - B.zc)
    rows = []
    for f in (0.0, 0.18, 0.36, 0.5, 0.62, 0.74, 0.85, 0.93):
        s_ = 1.0 - 0.06 * f if f <= 0.5 else 0.97 * (1.0 - runcing * ((f - 0.5) / 0.5) ** 1.25)
        s_ = s_ - cekung / rb * wd * sstep(0.48, 0.8, f) * (1.0 - sstep(0.9, 1.0, f))
        r = ctr + (base - ctr) * np.stack([s_, np.zeros(nt), s_], axis=1); r[:, 1] = yb + (y_top - yb) * f
        rows.append(r)
    rows = list(_angkat_kulit(B, np.array(rows), kulit))
    rows.append(np.tile(np.array([0.0, y_top, B.zc]), (nt, 1)))      # puncak
    rows = np.array(rows)
    m = Mesh('topi', mat, ('bone', 'head'), tris=tris[0], prio=1.4, seams=True)
    m.grid(rows, wrap=True)
    # tepi datar: dari pangkal mahkota ke luar (lebar menurut arah), bibir turun `turun`; muka atas (luar → dalam: normal ke atas), bibir, muka bawah
    o = base - ctr; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    w = lebar[1] + (lebar[0] - lebar[1]) * np.clip(c, 0, 1) ** 1.2 + (lebar[2] - lebar[1]) * np.clip(-c, 0, 1) ** 1.2
    inner = base - o * 0.003 + np.array([0.0, -0.001, 0.0])
    outer = base + o * w[:, None] + np.array([0.0, -0.001, 0.0]); outer[:, 1] -= turun
    mid = 0.5 * (inner + outer); mid[:, 1] += 0.0012
    rmax = float(np.max(np.hypot(outer[:, 0], outer[:, 2] - B.zc)))
    C3.log(f'   topi ranger: tepi maks {rmax:.3f} m dari sumbu kepala (E6 ≤ 0,22), mahkota {float(rows[-1, 0, 1] - yb.mean()):.3f} m, puncak y {float(rows[-1, 0, 1]):.3f}')
    e = Mesh('topi_tepi', mat, ('bone', 'head'), tris=tris[1], prio=1.4, seams=True)
    e.grid(np.stack([outer, mid, inner]), wrap=True)
    dn = np.array([0.0, -tebal, 0.0])
    e.grid(np.stack([outer + dn, outer]), wrap=True)
    eb = Mesh('topi_bawah', mat_bawah or mat, ('bone', 'head'), tris=tris[1] // 2, prio=1.2)
    eb.grid(np.stack([inner + dn, mid + dn, outer + dn]), wrap=True)
    # pita: cincin di pangkal mahkota, 2,5 mm di luar mahkota
    hgt = float(rows[1, 0, 1] - rows[0, 0, 1])
    lo = rows[0] + o * 0.0025 + np.array([0.0, 0.001, 0.0])
    hi_ = rows[0] + (rows[1] - rows[0]) * min(1.0, pita / max(hgt, 1e-3)) + o * 0.0025
    pb = Mesh('topi_pita', mat_pita, ('bone', 'head'), tris=tris[2], prio=1.4, seams=True)
    pb.grid(np.stack([lo, 0.5 * (lo + hi_) + o * 0.001, hi_]), wrap=True)
    # tali keringat: dalam → luar (normal ke bawah, seperti muka bawah tepi)
    cq = np.array([0.0, B.yc, B.zc]); q0 = inner + dn
    qi = _angkat_kulit(B, cq + (q0 - cq) * 0.5, dalam)
    ib = Mesh('topi_dalam', mat_pita, ('bone', 'head'), tris=tris[3], prio=1.2)
    ib.grid(np.stack([qi, q0]), wrap=True)
    gap = np.linalg.norm(q0 - qi, axis=1)
    C3.log(f'   topi ranger: tali keringat lebar {gap.min() * 100:.1f}…{gap.max() * 100:.1f} cm (belakang {gap[np.argmin(c)] * 100:.1f} cm)')
    return [m, e, eb, pb, ib]


def _kerah(B):
    """tinggi tepi leher pakaian mhclo (atasan) di tengah depan & tengah belakang (|x| < 3 cm) → (y_depan, y_belakang, z_depan, z_belakang)"""
    C = np.concatenate([p['rest'] for p in B.var['parts'] if p['kind'] == 'cloth' and not p.get('bl') and len(p['rest']) and p['rest'][:, 1].max() > 1.3])
    q = C[(np.abs(C[:, 0]) < 0.03) & (C[:, 1] > 1.3)]
    zc = float(np.median(q[:, 2])) if len(q) else 0.0
    fr, bk = q[q[:, 2] > zc], q[q[:, 2] <= zc]
    yf = float(fr[:, 1].max()) if len(fr) else 1.50; yb = float(bk[:, 1].max()) if len(bk) else 1.53
    return yf, yb, float(fr[np.argmax(fr[:, 1]), 2]) if len(fr) else 0.06, float(bk[np.argmax(bk[:, 1]), 2]) if len(bk) else -0.06


def setangan_leher(B, mat, tinggi=0.019, lift=0.006, turun=0.004, segitiga=(0.12, 0.085), simpul=(0.013, 0.013, 0.009), nt=32, tris=(170, 100, 50), mat_kelim=None):
    """setangan leher (bandana, Ranger; tangga G2 (iii)): pita melingkar di leher tepat di atas tepi leher kaus (_kerah, terselip `turun` m)
    setinggi `tinggi`, juntai kain segitiga berujung membulat (sisi cembung, lebar×dalam `segitiga` m, dua lipatan, kelim tepi `mat_kelim`)
    tersambung ke tepi bawah pita di punggung atas — terlihat dari belakang; bukan segitiga lancip polos (baca buta
    m1b: "panah menunjuk ke bawah") atau bundaran polos (lembar m1c: tambalan); simpul kecil di depan TANPA dua ujung terurai (bentuk V/Λ
    terbaca huruf). Bobot: pita ikut kulit leher terdekat (bobot kaus/rambut → kulit tengkuk f1 menembus pita saat bidik, regang
    tiarap); simpul kaku berbobot pita di depan (regang tumbang f1); juntai & kelim ikut permukaan terdekat (kaus punggung)."""
    out = []
    yf, yk, zf, zk = _kerah(B)
    sk = B.skin['rest']
    q = sk[(np.abs(sk[:, 1] - (yf + yk) / 2 - 0.02) < 0.02) & (np.abs(sk[:, 0]) < 0.07)]
    cz = float(np.median(q[:, 2])) if len(q) > 8 else 0.0
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    ybase = yf + (yk - yf) * (0.5 - 0.5 * np.cos(th)) - turun
    rings = []
    for i, dy in enumerate((0.0, tinggi * 0.5, tinggi)):
        rings.append(np.array([_outer_ring(B, float(ybase[k_] + dy), np.array([th[k_]]), axis=(0.0, cz), r0=0.2, rmax=0.085,
                                           lift=lift + (0.0015 if i == 1 else 0.0))[0] for k_ in range(nt)]))
    C3.log(f'   setangan: tepi leher kaus y depan {yf:.3f} belakang {yk:.3f}; pita y {ybase.min():.3f}–{ybase.max() + tinggi:.3f}')
    sw = surface_w(B, 'all', 4)
    swk = surface_w(B, 'skin', 4)
    m = Mesh('setangan', mat, ('fn', swk), tris=tris[0], prio=1.3, seams=True)
    m.grid(np.array(rings), wrap=True)
    out.append(m)
    # juntai punggung: segitiga berujung membulat (sisi cembung) dari tepi bawah pita di belakang, menempel punggung (sinar dari belakang),
    # dua lipatan menuju ujung + kelim tepi lebih terang berjahit (bagian `setangan_kelim`) → terbaca kain bandana, bukan tambalan/panah
    hw, hh = 0.5 * segitiga[0], segitiga[1]
    yt = yk - turun + 0.004
    G = []
    fs = np.linspace(0.0, 1.0, 7); gs = np.linspace(-1.0, 1.0, 9)
    for f in fs:
        row = []
        wf = hw * max(math.cos(f * math.pi / 2), 0.0) ** 0.8 + 1e-4
        for g in gs:
            x = g * wf; yv = yt - hh * f
            hit, _n = B.ray((x, yv, -0.6), (0, 0, 1), 1.0)
            fold = 0.0025 * math.exp(-((abs(g) - 0.45) / 0.18) ** 2) * min(1.0, f * 3)   # dua lipatan
            row.append((x, yv, (hit[2] if hit is not None else -0.12) - lift - 0.003 * (1 - g * g) + fold))
        G.append(row)
    G = np.array(G)
    s = Mesh('setangan_segitiga', mat, ('fn', sw), tris=tris[1], prio=1.3, seams=True)
    s.grid(G[:, ::-1])
    out.append(s)
    if mat_kelim is not None:   # kelim tepi kiri & kanan (selebar ±9 mm, 0,6 mm di atas juntai)
        kl = Mesh('setangan_kelim', mat_kelim, ('fn', sw), tris=60, prio=1.3, seams=True)
        for side in (0, -1):
            e = G[:, side]; i_ = G[:, 1 if side == 0 else -2]
            d = e - i_; d[:, 2] = 0; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            a = e - d * 0.009 + np.array([0.0, 0.0, -0.0006]); b = e + np.array([0.0, 0.0, -0.0006])
            kl.grid(np.stack([a, b], axis=1) if side == 0 else np.stack([b, a], axis=1))
        out.append(kl)
    # simpul depan kecil di pita
    k = int(np.argmin(np.abs(th)))
    c0 = rings[1][k] + np.array([0.012, -0.003, simpul[2] * 0.6])   # simpul kecil bulat sedikit ke kiri (bukan dasi kupu-kupu di tengah)
    wk = swk(rings[1][[(k - 1) % nt, k, (k + 1) % nt]]).mean(axis=0)
    kn = Mesh('setangan_simpul', mat, ('fn', lambda P, w=wk: np.repeat(w[None, :], len(P), axis=0)), tris=tris[2], prio=1.4)
    kn.ellipsoid(c0, simpul[0], simpul[1], simpul[2], nu=10, nv=5)
    out.append(kn)
    return out


def saku_dada(B, mat, mat_tutup, xs=(0.098, -0.098), y=1.325, uk=(0.082, 0.092), tutup=0.034, lift=0.0025, tris=(40, 30)):
    """dua saku dada tempel kemeja lapangan (Ranger): petak `uk` (lebar, tinggi) m di dada di (x, y), menempel kaus (sinar dari depan + lift),
    tutup saku sedikit lebih lebar di sepertiga atas; tepi berjahit (seams). Bobot permukaan terdekat."""
    sw = surface_w(B, 'all', 4)
    out = []
    for i, x0 in enumerate(xs):
        for nm, mt, w, y0, y1, lf in (('saku', mat, uk[0], y - uk[1] / 2, y + uk[1] / 2 - tutup * 0.6, lift), ('saku_tutup', mat_tutup, uk[0] + 0.006, y + uk[1] / 2 - tutup, y + uk[1] / 2 + 0.004, lift + 0.0025)):
            G = []
            for yv in np.linspace(y0, y1, 4):
                row = []
                for xv in np.linspace(x0 - w / 2, x0 + w / 2, 4):
                    hit, n_ = B.ray((xv, yv, 0.6), (0, 0, -1), 1.0)
                    row.append((xv, yv, (hit[2] if hit is not None else 0.1) + lf))
                G.append(row)
            m = Mesh(f'{nm}_{"L" if x0 > 0 else "R"}', mt, ('fn', sw), tris=tris[0] if nm == 'saku' else tris[1], prio=1.3, seams=True)
            m.grid(np.array(G))
            out.append(m)
    return out


def tongkat_cagak(B, mat_kayu, mat_tali, bawah=(-0.165, 0.76), garpu=(0.205, 1.69), cabang=((0.125, 30.0), (0.112, -22.0)), r=(0.0165, 0.0135),
                  jarak=0.042, ikat=(1.47, 0.93), hw=0.015, lift=0.006, kelok=0.004, y_ujung=1.05, ns=8, benjol=0.0, taji=(), tris=(260, 120, 300, 60)):
    """tongkat cagak penjaga komodo (Ranger, desain sendiri; tongkat kayu bercabang, BUKAN senjata — tanpa logam/hitam): batang kayu kering
    dari pinggul kanan-bawah (`bawah` = (x, y) ujung tumpul) ke atas bahu KIRI (`garpu` = titik cabang), sedikit berkelok (±`kelok` m), jari-jari
    r = (bawah, atas); dua cabang Y tak sama (panjang m, sudut° terhadap batang) yang menyebar + mata kayu di pangkal cabang. Garis z lurus terbaik
    di belakang punggung dengan celah ≥ `jarak` (§2.5: ≥ 4 cm). Sling kulit (setengah lebar hw) lewat bahu KIRI menyilang dada ke pinggul kanan
    (lingkar _sash_loop), berhenti di depan pada tinggi `y_ujung` (G2b Ranger: 1,50 = tali bahu pendek, bukan sling dada — batang punggung +
    sling dada terbaca busur yang disandang); batang diikat cincin kulit di tinggi `ikat` = (atas: ke tali bahu, bawah: tali pendek ke sabuk
    belakang). Tabung `ns` sisi; `benjol` = amplitudo benjolan jari-jari (siluet kayu tak rata) + mata kayu menonjol di pangkal `taji` =
    ((t, sudut°, panjang m), …) tunggul ranting terpotong menyamping (G2b: dari jauh batang polos terang bertepi gelap = busur). Kaku
    ('near') ke punggung tengah."""
    A = np.array(bawah, dtype=np.float64); F = np.array(garpu, dtype=np.float64)
    ts = np.linspace(0.0, 1.0, 41)
    xy = A[None] + (F - A)[None] * ts[:, None]
    rt = r[0] + (r[1] - r[0]) * ts
    zq = np.full(len(ts), np.nan)
    for i, (x, y) in enumerate(xy):
        hit, _n = B.ray((x, y, -0.6), (0, 0, 1), 1.0)
        if hit is not None:
            zq[i] = hit[2] - jarak - rt[i] - kelok
    ok = ~np.isnan(zq)
    best = None
    for z0 in np.arange(-0.34, -0.10, 0.002):
        for z1 in np.arange(-0.34, -0.10, 0.002):
            zl = z0 + (z1 - z0) * ts
            if np.all(zl[ok] <= zq[ok]):
                cost = float(np.sum(zq[ok] - zl[ok]))
                if best is None or cost < best[0]:
                    best = (cost, z0, z1)
    z0, z1 = best[1], best[2]
    gap = (zq[ok] + jarak + rt[ok] + kelok) - (z0 + (z1 - z0) * ts[ok]) - rt[ok]
    C3.log(f'   tongkat cagak: z bawah {z0:.3f} atas {z1:.3f}, celah ke punggung min {gap.min() * 100:.1f} / median {np.median(gap) * 100:.1f} cm')
    def axis(t):
        t0 = np.asarray(t, dtype=np.float64); t = np.atleast_1d(t0)
        p = np.stack([A[0] + (F[0] - A[0]) * t, A[1] + (F[1] - A[1]) * t, z0 + (z1 - z0) * t], axis=-1)
        dn = nrm(np.array([-(F[1] - A[1]), F[0] - A[0], 0.0]))
        p = p + dn[None] * (kelok * np.sin(2 * math.pi * 1.3 * t + 0.7))[:, None] + np.array([0.0, 0.0, 1.0])[None] * (0.6 * kelok * np.sin(2 * math.pi * 2.1 * t))[:, None]
        return p[0] if t0.ndim == 0 else p
    zb = 0.5 * (z0 + z1)
    near = ('near', (0.0, 1.22, zb))
    out = []
    tb = np.linspace(-0.012, 1.0, 26 if not benjol else 41)
    path = axis(tb)
    rad = r[0] + (r[1] - r[0]) * np.clip(tb, 0, 1)
    if benjol:                                                # benjolan tak beraturan + mata kayu di pangkal tunggul
        kb_ = 1 + benjol * np.sin(2 * math.pi * 3.1 * tb + 0.4) * np.sin(2 * math.pi * 1.7 * tb + 1.3)
        for t_, _a, _l in taji:
            kb_ += 2.2 * benjol * np.exp(-((tb - t_) / 0.022) ** 2)
        rad = rad * kb_
    rad[0] *= 0.82                                            # ujung bawah tumpul membulat
    k = Mesh('tongkat', mat_kayu, near, tris=tris[0], prio=1.2)
    k.tube(path, rad, n=ns, caps=True)
    d0_ = nrm(np.array([F[0] - A[0], F[1] - A[1], z1 - z0]))
    for t_, ang, L in taji:                                   # tunggul ranting terpotong, menyamping (bidang punggung), sedikit menjauhi badan
        a = math.radians(ang); c, s_ = math.cos(a), math.sin(a)
        dv = nrm(np.array([d0_[0] * c - d0_[1] * s_, d0_[0] * s_ + d0_[1] * c, -0.25]))
        rt = r[0] + (r[1] - r[0]) * t_
        p0 = axis(t_)
        k.tube(np.array([p0 + dv * L * u_ for u_ in (0.0, 0.55, 1.0)]), [0.6 * rt, 0.5 * rt, 0.42 * rt], n=6, caps=True)
    out.append(k)
    # cabang Y (dari sedikit di bawah titik cabang, menyebar, ujung tumpul) + mata kayu di pangkal
    d0 = nrm(np.array([F[0] - A[0], F[1] - A[1], z1 - z0]))
    cb = Mesh('tongkat_cabang', mat_kayu, near, tris=tris[1], prio=1.2)
    Fp = axis(1.0)
    tips = []
    for L, ang in cabang:
        a = math.radians(ang)
        c, s = math.cos(a), math.sin(a)
        dv = nrm(np.array([d0[0] * c + d0[1] * s, -d0[0] * s + d0[1] * c, d0[2] - 0.12]))
        pts = np.array([Fp - d0 * 0.012 + dv * L * u_ + np.array([0.0, 0.006, 0.0]) * math.sin(math.pi * u_) for u_ in np.linspace(0, 1, 6)])
        rr = np.linspace(0.95 * r[1], 0.66 * r[1], 6)
        cb.tube(pts, rr, n=7, caps=True)
        tips.append(pts[-1])
    cb.ellipsoid(Fp + d0 * 0.004, r[1] * 1.28, r[1] * 1.45, r[1] * 1.22, nu=8, nv=5)
    out.append(cb)
    C3.log(f'   tongkat cagak: ujung cabang {np.round(tips[0], 3)} {np.round(tips[1], 3)}, ujung bawah {np.round(path[0], 3)}')
    # sling kulit: dari batang (tinggi ikat atas) lewat bahu KIRI menyilang dada, berhenti di atas sabuk depan-kanan (y_ujung) dengan
    # gelang kulit; ikat bawah = tali pendek dari batang (tinggi ikat bawah) ke sabuk belakang-kanan. Bobot permukaan tanpa lengan
    # (m1a: bobot lengan di bahu → regang 45× saat payung; sling di sisi kanan → kapsul lengan kanan 7,8 cm)
    tA = lambda yv: (yv - A[1]) / (F[1] - A[1])
    U = axis(tA(ikat[0])); Lw = axis(tA(ikat[1]))
    p, nr_, side = _sash_loop(B, (0.115, 1.52, 0.0), (-0.17, 1.0, 0.0), 0.0, 0.085, lift, n=60)
    n_ = len(p); ang = np.arange(n_) / n_ * 2 * math.pi
    back = np.sin(ang) < -0.05
    kU = int(np.argmin(np.where(back & (ang > math.pi * 1.5), np.hypot(p[:, 0] - U[0], p[:, 1] - U[1]), 9.0)))
    idx = []
    for j in range(n_):
        k_ = (kU + j) % n_
        idx.append(k_)
        if np.sin(ang[k_]) > 0.05 and p[k_, 1] < y_ujung:
            break
    pp = p[idx]; nn = nr_[idx]
    gU = U + nrm(pp[0] - U) * (r[1] + 0.004)
    path = np.concatenate([[gU, 0.5 * (gU + pp[0]) + nn[0] * 0.003], pp])
    nrs = np.concatenate([[nn[0], nn[0]], nn])
    tg = np.gradient(path, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
    sd = np.cross(nrs, tg); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
    G = np.stack([path - sd * hw, path + nrs * 0.0025 - sd * hw * 0.75, path + nrs * 0.0025 + sd * hw * 0.75, path + sd * hw], axis=1)
    swf = surface_w(B, 'all', 4, lengan=False)
    def wfn(P):
        P = np.asarray(P, dtype=np.float64)
        a_, b_ = axis(0.0), axis(1.0); u_ = nrm(b_ - a_)
        dd = np.linalg.norm(np.cross(P - a_, u_), axis=1)       # jarak ke sumbu batang
        t_ = 1 - sstep(r[0] + 0.012, r[0] + 0.03, dd)
        return (swf(P) * (1 - t_[:, None]) + _tinggi_w(np.full(len(P), 1.22)) * t_[:, None]).astype(np.float32)
    s = Mesh('sling', mat_tali, ('fn', wfn), tris=tris[2], prio=1.2, seams=True)
    s.grid(G)
    # gelang kulit pengikat ujung depan sling (di atas sabuk) + tali bawah batang → sabuk belakang-kanan
    e0 = path[-1]; t0 = tg[-1]; s0_ = sd[-1]; n0_ = nrs[-1]
    s.box(e0 + n0_ * 0.004, s0_ * (hw + 0.003), t0 * 0.009, n0_ * 0.004)
    hit, _n = B.ray((Lw[0], Lw[1], -0.6), (0, 0, 1), 1.0)
    zb_ = (hit[2] if hit is not None else Lw[2] + 0.05) - 0.009
    tb = np.array([[Lw[0] + 0.0, Lw[1], Lw[2] + r[0] * 0.8], [Lw[0], Lw[1] + 0.002, 0.5 * (Lw[2] + zb_)], [Lw[0], Lw[1], zb_]])
    wv = np.array([0.012, 0.0, 0.0])
    s.grid(np.array([[q - wv, q + wv] for q in tb]))
    out.append(s)
    ci = Mesh('sling_cincin', mat_tali, near, tris=tris[3], prio=1.3)
    for t0, rr in ((tA(ikat[0]), r[0] + (r[1] - r[0]) * tA(ikat[0])), (tA(ikat[1]), r[0] + (r[1] - r[0]) * tA(ikat[1]))):
        ci.tube(axis([t0 - 0.012, t0, t0 + 0.012]), [rr + 0.003, rr + 0.0042, rr + 0.003], n=8, caps=False)
    out.append(ci)
    return out


def kelim_celana(B, mat, side, y, tinggi=0.022, lift=0.006, dalam=0.004, n=16, name=None, tris=72):
    """kelim lipat celana pendek (Ranger): cincin setinggi `tinggi` dari tepi bawah celana (y) setebal `lift` di atas kain (sinar luar ke
    kaki sisi itu saja, _kaki_tree) + bibir bawah mendatar yang menutup celah kain–paha sampai `dalam` m di atas kulit (sinar dari sumbu):
    muka dalam celana tidak terlihat dari bawah (bolong). Kaku ke paha."""
    sg = 1 if side == 'L' else -1
    ang = np.arange(n) / n * 2 * math.pi
    q = B.P[(np.abs(B.P[:, 1] - y) < 0.02) & (B.arms < 0.3) & (B.P[:, 0] * sg > 0.02)]
    cx, cz = (float(np.median(q[:, 0])), float(np.median(q[:, 2]))) if len(q) > 8 else (0.1 * sg, 0.0)
    tr = _kaki_tree(B, side)
    o_ = lambda yy, lf: _outer_ring(B, yy, ang, axis=(cx, cz), r0=0.16, rmax=0.11, lift=lf, tree=tr)
    inn = np.zeros((n, 3))
    for k, a in enumerate(ang):
        d = np.array([math.sin(a), 0.0, math.cos(a)])
        loc = tr.ray_cast(Vector((cx, y - 0.003, cz)), Vector(d), 0.12)[0]
        rr = 0.06 if loc is None else float(np.linalg.norm((np.array(loc) - np.array([cx, y - 0.003, cz]))[[0, 2]]))
        inn[k] = (cx + (rr + dalam) * d[0], y - 0.003, cz + (rr + dalam) * d[2])
    rows = np.array([inn, o_(y - 0.003, lift), o_(y + tinggi * 0.5, lift + 0.0012), o_(y + tinggi, lift)])
    m = Mesh(name or 'kelim_' + side, mat, ('bone', 'thigh' + side), tris=tris, prio=1.2, seams=True)
    m.grid(rows, wrap=True)
    return [m]


def botol_minum(B, mat_badan, mat_tutup, mat_tali, sudut=2.3, y=1.03, uk=(0.034, 0.06, 0.022), celah=0.004, sabuk=(0.975, 1.03, 0.0077), tris=(260, 90, 60)):
    """botol minum berbungkus kanvas (Ranger, desain sendiri) di sabuk KIRI-belakang (§2.2 E7: |x| ≥ 0,12, z ≤ −0,08): badan superelips (`uk`
    setengah sumbu lebar/tinggi/tebal) yang muka dalamnya menempel badan (celah `celah`) dan, di pita sabuk = (y0, y1, jarak sabuk dari selubung
    badan), menempel sabuk (selubung + jarak + celah), leher + tutup gelap (dua nada) + jalur kanvas gelap melintang, tali kulit ke sabuk. Kaku
    ke pinggul (bobot badan menurut tinggi, 'skin'). Di atas sendi pinggul (m1a: botol 0,85–1,0 dimasuki paha kiri saat lari)."""
    out = []
    o = np.array([math.sin(sudut), 0.0, math.cos(sudut)])
    ys = np.array([y]); zc_, R_, th_ = B.hull(ys, nb=64)
    hit, _n = B.ray(np.array([0.0, y, zc_[0]]) + o * 0.5, -o, 0.6)
    s0 = hit if hit is not None else np.array([0.0, y, zc_[0]]) + o * 0.15
    yb_ = np.linspace(sabuk[0], sabuk[1], 5); zb_, Rb_, thb_ = B.hull(yb_, nb=48)
    def sabuk_r(q):               # jari-jari permukaan sabuk (dari sumbu selubung) di tinggi & sudut q, None di luar pita sabuk
        if q[1] < sabuk[0] - 0.014 or q[1] > sabuk[1] + 0.003:   # 1,4 cm di bawah sabuk ikut: bibir bawah botol tidak terselip di balik tepi sabuk (m1c: tempel min −0,5)
            return None, None
        yy = min(max(q[1], sabuk[0]), sabuk[1]); z0 = float(np.interp(yy, yb_, zb_)); a = math.atan2(q[0], q[2] - z0)
        return z0, float(np.interp(yy, yb_, [np.interp(a, thb_, Rb_[k], period=2 * math.pi) for k in range(len(yb_))])) + sabuk[2]
    sd = np.cross([0.0, 1.0, 0.0], o)                         # melintang (kiri-kanan botol)
    c = s0 + o * (celah + uk[2])
    z0c, rbc = sabuk_r(c)
    if rbc is not None:
        c = c + o * max(0.0, rbc + celah + uk[2] - math.hypot(c[0], c[2] - z0c))
    S, u, v = _superelips(22, 13, 4.0)
    P = c + S[..., 0:1] * sd * uk[0] + S[..., 1:2] * np.array([0.0, 1.0, 0.0]) * uk[1] + S[..., 2:3] * o * uk[2]
    inn = np.clip(-S[..., 2], 0, 1)                           # 1 di muka dalam
    for i in range(P.shape[0]):
        for j in range(P.shape[1]):
            if inn[i, j] > 0.2:
                q = P[i, j]
                h2, _ = B.ray(q + o * 0.3, -o, 0.4)
                if h2 is None:
                    continue
                dz = float(np.dot(h2 + o * celah - q, o))
                zz, rr = sabuk_r(q)
                if rr is not None:                            # di pita sabuk: tidak masuk sabuk
                    dz = max(dz, rr + celah - math.hypot(q[0], q[2] - zz))
                P[i, j] = q + o * dz * min(1.0, inn[i, j] * 1.25)
    bd = Mesh('botol', mat_badan, ('skin',), tris=tris[0], prio=1.3, seams=True)
    bd.grid(P, wrap=True)
    out.append(bd)
    # leher & tutup (gelap), jalur kanvas gelap melintang di tengah badan
    top = c + np.array([0.0, uk[1] * 0.97, 0.0])
    tp = Mesh('botol_tutup', mat_tutup, ('skin',), tris=tris[1], prio=1.4)
    tp.tube([top - np.array([0.0, 0.006, 0.0]), top + np.array([0.0, 0.012, 0.0]), top + np.array([0.0, 0.026, 0.0]), top + np.array([0.0, 0.029, 0.0])],
            [0.012, 0.012, 0.0145, 0.011], n=10, caps=True)
    ks = [int(np.argmin(np.abs(P[:, 0, 1] - (c[1] - 0.012 + dy)))) for dy in (-0.011, 0.011)]   # jalur kanvas gelap: dua baris badan, 3,5 % lebih besar
    tp.grid(c + (P[ks] - c) * 1.035, wrap=True)
    out.append(tp)
    # tali kulit dari leher botol ke sabuk
    tl = Mesh('botol_tali', mat_tali, ('skin',), tris=tris[2], prio=1.3)
    a0 = top + o * 0.004 + np.array([0.0, 0.004, 0.0])
    q1 = np.array([s0[0], sabuk[1] - 0.004, s0[2]]); z1_, r1_ = sabuk_r(q1)      # ujung tali di tepi atas sabuk (permukaan sabuk + 2 mm)
    dq = nrm(np.array([q1[0], 0.0, q1[2] - (z1_ if z1_ is not None else 0.0)]))
    a1 = np.array([0.0, q1[1], z1_]) + dq * (r1_ + 0.002) if r1_ is not None else s0 + o * 0.012
    w_ = sd * 0.009
    tl.grid(np.array([[a0 - w_, a0 + w_], [a1 - w_, a1 + w_]]))
    out.append(tl)
    return out


# ============================================================ PELAYANG (kostum bundel G2) ============================================================
def bandana(B, mat, mat_simpul, mat_ujung, t=0.013, kulit=0.012, depan=0.052, samping=0.004, belakang=-0.070, telinga=1.92, nt=40, nr=9,
            simpul_th=2.85, simpul=(0.026, 0.020, 0.012), ujung=((0.016, 1.0), (-0.013, 0.82)), panjang=0.11, lebar=0.040, tali=None, pegas=None):
    """bandana penuh (kostum bundel G2 Pelayang, desain sendiri; aturan G2 1.2): kubah kain dari ubun-ubun (tutup_kepala, ubun tertutup, ≥ `kulit`
    m dari kulit kepala sebenarnya, di atas rambut() yang lebih tipis) sampai garis tepi: dahi yc+depan (di atas goggle dahi), di atas telinga
    yc+samping sampai |θ| = telinga rad (tepi tidak memotong telinga), lalu turun halus ke tengkuk yc+belakang (rambut tengkuk tetap tampak).
    Kelim tepi digulung ke dalam 7 mm (tepi kain tebal), simpul dua gelung di tepi belakang (sudut simpul_th) + dua ujung segitiga menjuntai
    `panjang` m (1 rantai × 1 ruas, induk kepala; ujung = (geser samping, faktor panjang)). q kubah (meter) = (busur keliling di baris itu,
    jarak busur meridian dari kelim) untuk tekstur bandana (motif tidak memampat di ubun-ubun; sambungan di tengah belakang menyambung).
    tali = (y, setengah tinggi, θ0, bahan): tali goggle (goggle(tali=False)) melingkari kepala setinggi y dari sudut θ0 lewat belakang,
    2,5 mm di atas cangkang bandana yang diperpanjang di bawah kelim (di pelipis tali di atas rambut, bukan di kulit)."""
    out = []
    cc = np.array([0.0, B.yc, B.zc])

    def brim(th):
        c = np.cos(th)
        s_ = sstep(telinga, math.pi, np.abs(th))
        return B.yc + np.where(c >= 0, samping + (depan - samping) * np.clip(c, 0, 1) ** 1.3, samping + (belakang - samping) * s_ ** 0.8)
    rows, th = tutup_kepala(B, t, brim, nt=nt, nr=nr, kulit=kulit)
    m_, n_ = rows.shape[:2]
    rr = np.hypot(rows[:, :, 0], rows[:, :, 2] - B.zc)
    dm = np.linalg.norm(np.diff(rows, axis=0), axis=2)
    q = np.zeros((m_, n_, 2)); q[:, :, 0] = th[None, :] * rr
    q[:, :, 1] = np.concatenate([np.cumsum(dm[::-1], axis=0)[::-1], np.zeros((1, n_))], axis=0)
    W = lambda A: np.concatenate([A, A[:, :1]], axis=1)          # kolom pertama digandakan (q keliling menyambung lewat +2π)

    def Wq(Q, r0):
        Q = W(Q); Q[:, -1, 0] = (th[0] + 2 * math.pi) * r0
        return Q
    m = Mesh('bandana', mat, ('bone', 'head'), prio=1.4)
    m.grid(W(rows), q=Wq(q, rr[:, 0]))
    e = rows[-1]; oc = e - cc; oc[:, 1] = 0; oc /= np.maximum(np.linalg.norm(oc, axis=1, keepdims=True), 1e-9)
    lip = np.stack([e, e + np.array([0.0, -0.0025, 0.0]) - oc * 0.002, e + np.array([0.0, -0.002, 0.0]) - oc * 0.007])
    ql = np.zeros((3, n_, 2)); ql[:, :, 0] = q[-1, :, 0][None, :]; ql[:, :, 1] = np.array([0.0, -0.003, -0.007])[:, None]
    m.grid(W(lip), q=Wq(ql, np.full(3, rr[-1, 0])))
    out.append(m)
    k = int(np.argmin(np.abs(np.angle(np.exp(1j * (th - simpul_th))))))
    c = rows[-2, k]; o = nrm(np.array([c[0], 0.0, c[2] - B.zc])); tg = nrm(np.cross([0.0, 1.0, 0.0], o))
    c0 = c + o * (0.6 * simpul[2] + 0.002)
    kn = Mesh('bandana_simpul', mat_simpul, ('bone', 'head'), prio=1.4)
    kn.ellipsoid(c0, simpul[0], simpul[1], simpul[2], nu=10, nv=5, R=np.stack([tg, [0.0, 1.0, 0.0], o], axis=1))
    a2 = math.radians(35); up2 = nrm(np.array([0.0, 1.0, 0.0]) * math.cos(a2) + tg * math.sin(a2)); tg2 = nrm(np.cross(up2, o))
    kn.ellipsoid(c0 - tg * 0.45 * simpul[0] + np.array([0.0, 0.45 * simpul[1], 0.0]) + o * 0.003, 0.65 * simpul[0], 0.6 * simpul[1], 0.8 * simpul[2],
                 nu=10, nv=5, R=np.stack([tg2, up2, o], axis=1))
    out.append(kn)
    pts = [c0 + o * 0.004 + np.array([0.0, -0.010, 0.0]), c0 + o * 0.022 + np.array([0.0, -0.010 - panjang, 0.0])]
    j0, wf = gantung(B, 'bandana_ujung', 'head', pts, base=0.15, **(pegas or dict(stiff=26, damp=4.0, grav=0.45, slack=0.04, limit=35)))
    tl = Mesh('bandana_ujung', mat_ujung, ('fn', wf), prio=1.3)
    for dx, L in ujung:
        g = np.array([[c0 + o * (0.004 + 0.018 * v_ + 0.003 * (1 - u_ * u_)) + tg * (dx + u_ * 0.5 * lebar * (1 - v_) ** 0.9 + 0.010 * v_ * np.sign(dx))
                       + np.array([0.0, -0.010 - panjang * v_ * L, 0.0]) for u_ in (-1, 0, 1)] for v_ in np.linspace(0, 1, 5)])
        tl.grid(g)
    out.append(tl)
    if tali is not None:
        yt_, hb, th0, mt = tali
        ths = np.linspace(th0, 2 * math.pi - th0, 26)

        def shell(y):
            ph = np.full(len(ths), math.acos(float(np.clip((y - B.yc) / (B.crv + t), -1, 1))))
            P = _angkat_kulit(B, B.skull(ths, ph, t), kulit)
            d = P - cc; d[:, 1] = 0; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            return P + d * 0.0025
        st = Mesh('goggle_tali', mt, ('bone', 'head'), prio=1.3)
        st.grid(np.stack([shell(yt_ - hb), shell(yt_ + hb)]))
        out.append(st)
    return out


def layangan(B, mat_muka, mat_dalam, mat_rangka, mat_busur, mat_tali_busur, info, xc=0.0, yt=1.88, ym=1.58, yb=1.10, hw=0.30, pu=1.05, pl=1.2,
             z_bawah=-0.185, miring=8.0, cembung=0.018, tebal=0.005, nu=13, nu_dalam=9, nv=(7, 12), busur=(1.70, 0.075, 0.008), r_rangka=0.0065,
             r_busur=0.008, palang=0.0, tegak=0.06, penyangga=(1.37, 1.44), gembung=0.0, tegak_bawah=0.012):
    """layangan belah ketupat di punggung (kostum bundel G2 Pelayang, desain sendiri; arahan G2 §3.2, rawan 8 & 9): layar dua lapis setebal
    `tebal` — muka luar/belakang (mat_muka) & sisi dalam (mat_dalam, prio 0,5), q = (x, y) lokal (m; y = 0 di tinggi terlebar ym) untuk tekstur
    `layang` — dari puncak yt, terlebar ym (setengah lebar hw), ke ujung bawah yb; tepi cekung seperti layar bertali tepi (setengah lebar
    hw·f^pu di atas, hw·f^pl di bawah; E10: |x| ≤ 0,14 pada y ≤ 1,35); bidang condong `miring`° (atas ke belakang), z muka dalam di ujung bawah
    = z_bawah, ujung sayap `cembung` m lebih dekat ke punggung. Bibir tepi menyambung dua lapis. Rangka bambu HANYA di sisi dalam (tidak
    terlihat dari belakang; tidak ada garis tegak/mendatar di muka luar → tanpa salib): tulang tegak dari `tegak` m di bawah puncak (tidak
    menyembul di atas kepala dari depan) + dua penyangga ke pelat dudukan (info dudukan_punggung) di tinggi `penyangga`; palang terlebar
    ±palang hanya bila palang > 0 (m1a: palang di atas bahu tampak dari depan sebagai batang mendatar di belakang leher → rawan 8). Busur sendaren di MUKA LUAR bagian atas (tidak tampak di atas kepala dari depan → tanpa
    lingkaran cahaya, rawan 9): bambu melengkung dari tepi atas kiri ke kanan di tinggi busur[0], naik busur[1] di tengah, berjarak ≤ busur[2]
    dari layar + tali busur pita 8 mm (§2.3) lurus antara kedua ujung. Semua kaku ke dada.
    gembung > 0 (revisi G2 Pelayang): layar menggembung menjauhi punggung sebesar gembung·sin(π|x|/lebar)·√(lebar/hw) — nol di tulang tegak
    (alur tengah) dan di tepi; busur mengikuti bidang tanpa gembung + gembung·√(1 − u²) supaya tetap melengkung mulus di atas layar.
    tegak / tegak_bawah = jarak ujung atas / bawah tulang tegak dari puncak / ujung bawah (negatif = menyembul). Bawaan = lama.
    → (daftar Mesh, info) info: bawah = ujung bawah muka luar (x, y, z), zin(x, y) = z muka dalam, hwy(y) = setengah lebar"""
    out = []
    tm = math.tan(math.radians(miring))
    hwy = lambda y: hw * (min(1.0, max(0.0, (yt - y) / (yt - ym))) ** pu if y >= ym else min(1.0, max(0.0, (y - yb) / (ym - yb))) ** pl)
    gem = lambda x, y: gembung * math.sin(math.pi * min(1.0, abs(x) / max(hwy(y), 1e-4))) * math.sqrt(hwy(y) / hw) if gembung > 0 else 0.0
    zin0 = lambda x, y: z_bawah - (y - yb) * tm + cembung * min(1.0, (x / hw) ** 2)
    zin = lambda x, y: zin0(x, y) - gem(x, y)
    zo = lambda x, y: zin(x, y) - tebal
    ys = np.concatenate([np.linspace(yt, ym, nv[0]), np.linspace(ym, yb, nv[1])[1:]])

    def lapis(ncol, luar):
        P = np.zeros((len(ys), ncol, 3)); Q = np.zeros((len(ys), ncol, 2))
        for i, y in enumerate(ys):
            h = max(hwy(y), 1e-4)
            for j, f in enumerate(np.linspace(-1.0, 1.0, ncol) if luar else np.linspace(1.0, -1.0, ncol)):
                xl = f * h
                P[i, j] = (xc + xl, y, zo(xl, y) if luar else zin(xl, y)); Q[i, j] = (xl, y - ym)
        return P, Q
    Po, Qo = lapis(nu, True); Pi, Qi = lapis(nu_dalam, False)
    mu = Mesh('layangan', mat_muka, ('bone', 'chest'), prio=1.2)
    mu.grid(Po, q=Qo)
    tepi = lambda P, Q, a, b: (np.concatenate([P[:, a], P[::-1, b]]), np.concatenate([Q[:, a], Q[::-1, b]]))
    eo, eqo = tepi(Po, Qo, -1, 0); ei, _ = tepi(Pi, Qi, 0, -1)                  # garis luar: tepi kiri (+x) turun, tepi kanan naik
    mu.grid(np.stack([eo, ei]), q=np.stack([eqo, eqo]))                          # bibir tepi (tebal layar)
    out.append(mu)
    di = Mesh('layangan_dalam', mat_dalam, ('bone', 'chest'), prio=0.5)
    di.grid(Pi, q=Qi)
    out.append(di)
    rk = Mesh('layangan_rangka', mat_rangka, ('bone', 'chest'), prio=1.0)
    off = r_rangka + 0.0015
    rk.tube([[xc, yt - tegak, zin(0.0, yt - tegak) + off], [xc, yb + tegak_bawah, zin(0.0, yb + tegak_bawah) + off]], r_rangka, n=6, caps=True)
    if palang > 0:
        rk.tube([[xc + x_, ym, zin(x_, ym) + off] for x_ in np.linspace(-palang, palang, 7)], r_rangka * 0.9, n=6, caps=True)
    for yy in penyangga:   # angka = penyangga mendatar setinggi itu; (y pelat, y layangan) = miring (m1c: dua mendatar dari samping = anak tangga)
        yp, yk = (yy, yy) if np.isscalar(yy) else yy
        rk.tube([[xc, yk, zin(0.0, yk) + off], [xc, yp, info['zb'] - 0.003]], r_rangka * 0.85, n=6, caps=True)
    out.append(rk)
    ye_, naik, jarak = busur
    xe = 0.97 * hwy(ye_)
    us = np.linspace(-1.0, 1.0, 13)
    bp = [[xc + u_ * xe, ye_ + naik * (1 - u_ * u_), zin0(u_ * xe, ye_ + naik * (1 - u_ * u_)) - tebal - gembung * math.sqrt(max(0.0, 1 - u_ * u_))
           - jarak * (0.4 + 0.6 * (1 - u_ * u_)) - r_busur] for u_ in us]
    bs = Mesh('layangan_busur', mat_busur, ('bone', 'chest'), prio=1.1)
    bs.tube(bp, r_busur, n=6, caps=True)
    out.append(bs)
    tb = Mesh('layangan_tali_busur', mat_tali_busur, ('bone', 'chest'), prio=1.1)
    tb.grid(np.array([[[xc + u_ * xe * 0.97, ye_ + dy, zo(u_ * xe * 0.97, ye_ + dy) - 0.003] for u_ in np.linspace(-1, 1, 9)] for dy in (0.004, -0.004)]))
    out.append(tb)
    return out, dict(bawah=np.array([xc, yb, zo(0.0, yb)]), zin=zin, hwy=hwy)


def ekor_pita(B, mats, pangkal, xs=(-0.010, 0.0, 0.010), ujung=((-0.13, -0.58, -0.17), (-0.035, -0.50, -0.178), (0.055, -0.54, -0.165)),
              bentuk=((0.37, 0.60, 0.45), (0.69, 0.88, 0.80)), lebar=0.036, nseg=3, nrow=13, takik=0.045, follow=None, induk='chest', pegas=None):
    """ekor layangan (kostum bundel G2 Pelayang): pita-pita mats[i] dari `pangkal` (ujung bawah layangan, + geser xs[i], tiap pita 3 mm lebih ke
    belakang supaya tidak berimpit) ke ujung pangkal + ujung[i] (panjang ±7 %, aturan G2 1.1), melengkung ke belakang: titik ruas k di
    bentuk[k] = (bagian turun, bagian ke samping, bagian ke belakang) → condong ±20° di atas, hampir tegak di bawah (tertiup angin). Ujung
    di ruang dada yang bebas dari kapsul paha/betis di semua pose kb-kapsul (rantai bebas ≈ kaku terhadap dada; diukur dengan matriks dada &
    kapsul per pose: darat ≤ 2,5 cm, udara ≤ 1,4 cm): satu ke balik kaki kanan, satu tengah lebih pendek (tumit kiri saat lari naik ke
    belakang betis), satu sedikit ke kiri (paha kiri saat renang). Rantai BEBAS (follow None; m1a mengikuti paha/betis kiri-kanan: pemenang
    sasaran berganti tiap langkah → kedip 8,6/dtk > 2, dan tetap tembus paha 10,5 cm karena pita menggantung di jalur ayun kaki). Lebar
    menyempit ke pangkal (ikatan), ujung bertakik V sedalam `takik` (ekor walet). Kain tipis satu lembar (bahan dua sisi). q = (lintas
    −1..1, sepanjang 0..1). Pegas setara ujung iket/bandana (m1a stiff 16, damp 2,2: tenang 0,8 dtk)."""
    out = []
    pg = pegas or dict(stiff=26, damp=4.5, grav=0.45, slack=0.04, limit=35)
    fol = [[b + s_ for b in f for s_ in ('L', 'R')] for f in follow] if follow else None
    for i, mt in enumerate(mats):
        p0 = np.asarray(pangkal, dtype=np.float64) + np.array([xs[i], -0.004, -0.003 * i])
        e = np.asarray(pangkal, dtype=np.float64) + np.asarray(ujung[i], dtype=np.float64)
        pts = [p0] + [np.array([p0[0] + b_[1] * (e[0] - p0[0]), p0[1] + b_[0] * (e[1] - p0[1]), p0[2] + b_[2] * (e[2] - p0[2])]) for b_ in bentuk] + [e]
        kw = dict(out=(0.0, 0.0, -1.0), **pg)
        if fol:
            kw['follow'] = fol
        j0 = add_chain(B, f'pita{i}', induk, pts, **kw)
        wf = (lambda P, pts=pts, j0=j0: chain_w(P, pts, j0, induk, base=0.05, knee=0.04))
        m = Mesh(f'pita{i}', mt, ('fn', wf), prio=1.1)
        L = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1))])
        g = np.zeros((nrow, 3, 3)); qq = np.zeros((nrow, 3, 2))
        for r, f in enumerate(np.linspace(0.0, 1.0, nrow)):
            s_ = f * L[-1]; k = min(int(np.searchsorted(L, s_, side='right')) - 1, nseg - 1); t_ = (s_ - L[k]) / max(L[k + 1] - L[k], 1e-9)
            c = np.asarray(pts[k]) * (1 - t_) + np.asarray(pts[k + 1]) * t_
            hw_ = 0.5 * lebar * (0.35 + 0.65 * float(sstep(0.0, 0.12, s_)))
            for j, u_ in enumerate((-1.0, 0.0, 1.0)):
                g[r, j] = c + np.array([u_ * hw_, 0.0, -0.002 * (1 - u_ * u_)])
                if r == nrow - 1 and j == 1:
                    g[r, j, 1] += takik
                qq[r, j] = (u_, f)
        m.grid(g, q=qq)
        out.append(m)
    return out


def gulungan_benang(B, mat_kayu, mat_bibir, mat_benang, mat_tali, sudut=2.35, y=1.02, r=(0.042, 0.030), lebar=0.062, tebal=0.008, celah=0.005,
                    gantung=0.055, n=14):
    """gelondong benang layangan di pinggul KIRI-belakang (kostum bundel G2 Pelayang, desain sendiri; §2.6 dua nada, E7 |x| ≥ 0,12 & z ≤ −0,08,
    letak seperti botol_minum Ranger: di atas sendi pinggul): dua piringan kayu (bibir, cincin luar muka & poros mat_bibir gelap, tengah muka
    mat_kayu terang) berjari-jari r[0]
    setebal `tebal` mengapit lilitan benang putih (mat_benang, jari-jari r[1], sedikit menggembung) selebar `lebar`; sumbu mendatar searah garis
    singgung badan di sudut `sudut` (profil I gelondong + benang putih terlihat dari belakang & samping, bukan kotak), didorong keluar sampai
    semua titik piringan ≥ `celah` dari permukaan badan/pakaian (sinar dari luar); tali pipih dari poros naik `gantung` m ke badan. Kaku ke pinggul."""
    out = []
    o = np.array([math.sin(sudut), 0.0, math.cos(sudut)]); tg = np.array([math.cos(sudut), 0.0, -math.sin(sudut)]); up = np.array([0.0, 1.0, 0.0])
    zc_, R_, th_ = B.hull(np.array([y]), nb=64)
    hit, _n = B.ray(np.array([0.0, y, zc_[0]]) + o * 0.5, -o, 0.6)
    s0 = hit if hit is not None else np.array([0.0, y, zc_[0]]) + o * 0.15
    c = s0 + o * (r[0] + celah)
    ang = np.arange(n) / n * 2 * math.pi
    ring = lambda cc, rr: cc[None, :] + rr * (np.cos(ang)[:, None] * o[None, :] + np.sin(ang)[:, None] * up[None, :])
    for _ in range(3):
        need = 0.0
        for sg in (-1, 1):
            for rr in (r[0], 0.6 * r[0]):
                for p in ring(c + tg * sg * 0.5 * lebar, rr):
                    h, _n = B.ray(p + o * 0.3, -o, 0.5)
                    if h is not None:
                        need = max(need, float(np.dot(h - p, o)) + celah)
        if need <= 1e-4:
            break
        c = c + o * need
    bib = Mesh('gelondong_bibir', mat_bibir, ('bone', 'hips'), prio=1.2)
    muk = Mesh('gelondong', mat_kayu, ('bone', 'hips'), prio=1.2)
    for sg in (-1, 1):   # muka piringan dua nada (m1a kotak gelap 3/4 kiri: nada minor 4,4 %): cincin gelap r0 → 0,62 r0, tengah terang, poros gelap
        co = c + tg * sg * 0.5 * lebar; ci = co - tg * sg * tebal
        bib.grid(np.stack([ring(ci, r[0]), ring(co, r[0])]), wrap=True)
        for cc_ in (co, ci):
            bib.grid(np.stack([ring(cc_, r[0]), ring(cc_, 0.62 * r[0])]), wrap=True)
            muk.grid(np.stack([ring(cc_, 0.62 * r[0]), ring(cc_, 0.24 * r[0])]), wrap=True)
            bib.grid(np.stack([ring(cc_, 0.24 * r[0]), np.tile(cc_, (n, 1))]), wrap=True)
    out += [bib, muk]
    bn = Mesh('benang', mat_benang, ('bone', 'hips'), prio=1.3)
    us = np.linspace(-0.5 * lebar + tebal, 0.5 * lebar - tebal, 5)
    bn.grid(np.stack([ring(c + tg * u_, r[1] * (1.0 + 0.05 * math.sin(math.pi * k / 4))) for k, u_ in enumerate(us)]), wrap=True)
    out.append(bn)
    tl = Mesh('gelondong_tali', mat_tali, ('bone', 'hips'), prio=1.2)
    a0 = c + up * (r[1] * 1.05 + 0.002)
    h1, _n = B.ray(np.array([0.0, y + gantung, zc_[0]]) + o * 0.5, -o, 0.6)
    a1 = (h1 if h1 is not None else s0 + up * gantung) + o * 0.002
    am = 0.5 * (a0 + a1) + o * 0.004
    w_ = tg * 0.007
    tl.grid(np.array([[c - w_, c + w_], [a0 - w_, a0 + w_], [am - w_, am + w_], [a1 - w_, a1 + w_]]))
    out.append(tl)
    return out


# ============================================================ PENARI PIRING (kostum bundel G2) ============================================================
def _cincin_kepala(B, th, yv, tt, kulit=None, t0=0.0):
    """titik pada elipsoid tengkorak + tt di tinggi yv (per kolom θ) → (nt, 3); kulit: jarak minimum dari kulit kepala sebenarnya
    (+ tt − t0, seperti pita iket)"""
    yv = np.asarray(yv, dtype=np.float64)
    ph = np.arccos(np.clip((yv - B.yc) / (B.crv + tt), -1, 1))
    P = B.skull(th, ph, tt); P[:, 1] = yv
    if kulit is not None:
        P = _angkat_kulit(B, P, kulit + tt - t0)
    return P


def _gulungan_kain(X, yc_, zc_, hy, hz, turun=(0.0, 0.0), nl=22, nc=16, lipat=3, kuat=0.10, ujung=0.8, kotak=1.0):
    """gulungan kain melintang (tengkuluk): sumbu x −X[1]..X[0] (X = (kiri, kanan) m, boleh tak sama) pada tinggi yc_ − turun[sisi]·f²,
    z = zc_ (f = x/X[sisi]); penampang superelips (pangkat `kotak`: 1 = elips, < 1 = persegi membulat = kain terlipat pipih, bukan
    sosis) setengah tinggi hy(f) × setengah tebal hz(f) (fungsi), `lipat` lipatan timbul memanjang,
    kedua ujung TUMPUL membulat (tutup elips sepanjang ujung × hy di ujung). → (pts (baris, kolom, 3), q (sepanjang 0..1 dari kanan ke
    kiri, keliling 0..1: 0 atas, 0,25 depan, 0,5 bawah, 0,75 belakang)); normal keluar"""
    he = hy(1.0); rc = ujung * he; xk, xn = X[0] - rc, X[1] - rc
    xs = np.concatenate([-xn - rc * np.cos(np.linspace(0, math.pi / 2, 5))[:-1], np.linspace(-xn, xk, nl),
                         xk + rc * np.cos(np.linspace(math.pi / 2, 0, 5))[1:]])
    ph = np.arange(nc) / nc * 2 * math.pi
    mod = 1 + kuat * np.maximum(0.0, np.cos(lipat * ph)) ** 2
    cy, sz = np.sign(np.cos(ph)) * np.abs(np.cos(ph)) ** kotak, np.sign(np.sin(ph)) * np.abs(np.sin(ph)) ** kotak
    pts = np.zeros((len(xs), nc, 3)); q = np.zeros((len(xs), nc, 2))
    for i, x in enumerate(xs):
        Xs, xe = (X[0], xk) if x >= 0 else (X[1], xn)
        f = min(abs(x), xe) / Xs
        sc = 1.0 if abs(x) <= xe else math.sqrt(max(0.0, 1 - ((abs(x) - xe) / rc) ** 2))
        tr = turun[0] if x >= 0 else turun[1]
        c = np.array([x, yc_ - tr * f * f, zc_])
        pts[i, :, 0] = x; pts[i, :, 1] = c[1] + hy(f) * sc * mod * cy; pts[i, :, 2] = c[2] + hz(f) * sc * mod * sz
        q[i, :, 0] = (x + X[1]) / (X[0] + X[1]); q[i, :, 1] = ph / (2 * math.pi)
    return pts, q


def tengkuluk(B, mat, mat_pita, mat_ujung, mat_ekor=None, t=0.011, kulit=0.018, depan=0.034, samping=0.008, belakang=-0.072, pita=0.032,
              tonjol=0.004, bentang=0.34, geser=0.01, tinggi=0.092, tebal=((0.034, 0.028), (0.068, 0.040)), turun=(0.030, 0.018), lipat=3,
              kotak=0.55, ekor=(0.075, 0.19, 0.60, 0.034, 0.010), ekor_bentuk=(0.16, 0.012), tris_kubah=520, lilit=None, mat_lilit=None,
              lilit_th=1.62, lilit_atas=0.072, simpul=None, mat_simpul=None, mat_juntai=None, juntai=(0.036, 0.10, 0.085)):
    """tengkuluk (Penari Piring varian f, desain sendiri, polos tanpa lambang §2.7): kubah kain menutup kepala penuh (tutup_kepala, ubun-
    ubun tertutup, ≥ kulit dari kulit kepala sebenarnya = di atas cangkang rambut) bertepi depan yc+depan, samping yc+samping, belakang
    yc+belakang; pita lilitan setinggi `pita` m menonjol `tonjol` m di tepi kubah; gulungan kain lebar melintang DUDUK di ubun-ubun
    (sumbu di yc+tinggi, z kepala; tebal depan-belakang di tengah ≈ tengkorak → menutup kubah, menyatu dengan pita, bukan papan melayang)
    sepanjang `bentang` m, digeser `geser` m ke kiri (ujung kiri lebih panjang & lebih turun: tak simetris = kain, bukan tanduk/telinga
    sepasang — rawan 6; ujung kanan menjauhi garis bidik): tebal = ((setengah tinggi tengah, ujung), (setengah tebal depan-belakang
    tengah, ujung)) m, penampang persegi membulat (`kotak`, kain terlipat pipih, bukan sosis), menipis ke ujung hanya dari depan-
    belakang (bukan meruncing), kedua ujung TUMPUL membulat, `lipat` lipatan timbul memanjang, melentur turun turun = (kiri, kanan) m. q pita = (keliling 0..1, lintas 0..1); q gulungan lihat _gulungan_kain. Kaku ke kepala.
    m1c (baca buta m1b: kubah dari belakang "helm/mangkuk terbalik", gulungan tebal 22 cm dari laga "sombrero/topi koki pipih"):
    gulungan setebal 13,6 cm (bukan cakram) + ekor kain (mat_ekor; None = tanpa) menjuntai dari bawah gulungan menutup belakang kubah
    sampai tengkuk: ekor = (puncak di yc + ekor[0], panjang ekor[1] m, setengah sudut lebar ekor[2] rad, menggantung menjauh ekor[3] m
    di kelim, tiga lipatan tegak ±ekor[4] m yang membesar ke bawah); lembar mengikuti kubah (≥ kubah + 6 mm) lalu jatuh lurus, kelim
    sedikit melengkung. q ekor = (lintas 0..1, turun 0..1). ekor_bentuk = (lebar kelim relatif −1 + …, kelim tengah turun m) (bawaan
    (0,16; 0,012) = m1c/m1d: melebar ke kelim; Penari Piring varian: menyempit ke kelim berujung membulat = ujung kain, bukan panel
    persegi tirai/handuk, dan tidak menyembul di samping rahang dari depan).
    Revisi G2 (baca buta final: dari belakang kubah marun polos licin sampai tengkuk + gulungan = "tudung/helm"): lilit = daftar
    lilitan kain serong (u0, u1, tau, tt) yang menutup kubah belakang di antara tepi atas pita dan yc + lilit_atas (u = 0..1 di rentang
    itu), sepanjang θ lilit_th → 2π − lilit_th lewat belakang; batas lilitan miring u += tau·sin θ (lebih tinggi di kiri), menonjol tt m di
    atas kubah dengan kelim bawah membulat (profil tonjol × 0,35 / 1,2 / 0,9 / 0,3 dari tepi bawah ke atas, 24 ruas; lilitan berikut 3 mm
    lebih luar → menumpuk seperti kain dililit), kedua ujung terselip (tonjol → 1,5 mm). mat_lilit = satu bahan atau satu per lilitan
    (bawaan mat_ujung); q lilitan = (sepanjang 0..1, lintas 0 tepi bawah .. 1). simpul = (θ, u, (a, b, c)): simpul ikatan elipsoid +
    gelung kedua (pola iket) di kubah belakang pada sudut θ & tinggi u, dua ujung pendek menjuntai (juntai = (lebar, panjang 1, panjang 2)
    m; 1 rantai × 1 ruas, induk kepala; q = (turun 0..1, lintas 0..1)). Bawaan None = tanpa (perilaku lama)."""
    out = []

    def brim(th):
        c = np.cos(th)
        return B.yc + np.where(c >= 0, samping + (depan - samping) * np.clip(c, 0, 1) ** 1.2, samping + (belakang - samping) * np.clip(-c, 0, 1) ** 0.9)
    m = Mesh('tengkuluk', mat, ('bone', 'head'), tris=tris_kubah, prio=1.4)
    rows, th = tutup_kepala(B, t, brim, nt=40, nr=10, kulit=kulit)
    m.grid(rows, wrap=True)
    out.append(m)
    yb = rows[-1, :, 1]
    ring = np.zeros((4, len(th), 3)); q = np.zeros((4, len(th), 2))
    for i, (f, tt) in enumerate(((0.0, t + 0.0005), (0.0, t + tonjol), (1.0, t + tonjol), (1.0, t + 0.0005))):
        ring[i] = _cincin_kepala(B, th, yb - 0.003 + pita * f, tt, kulit, t)
        q[i, :, 0] = (th + math.pi) / (2 * math.pi); q[i, :, 1] = f
    w = Mesh('tengkuluk_pita', mat_pita, ('bone', 'head'), tris=280, prio=1.5)
    w.grid(ring, wrap=True, q=q)
    out.append(w)
    (h0, h1), (d0, d1) = tebal
    pts, qq = _gulungan_kain((bentang / 2 + geser, bentang / 2 - geser), B.yc + tinggi, B.zc + 0.004, lambda f: h1 + (h0 - h1) * math.sqrt(max(0.0, 1 - f * f)),
                             lambda f: d1 + (d0 - d1) * math.sqrt(max(0.0, 1 - f * f)), turun=turun, lipat=lipat, kotak=kotak)
    u = Mesh('tengkuluk_ujung', mat_ujung, ('bone', 'head'), prio=1.4)
    u.grid(pts, wrap=True, q=qq)
    out.append(u)
    if lilit:
        nb = 25
        s_ = np.linspace(0.0, 1.0, nb)
        th_b = lilit_th + s_ * (2 * math.pi - 2 * lilit_th)
        y_lo = brim(th_b) + pita - 0.004
        y_hi = B.yc + lilit_atas
        g = sstep(0.0, 0.16, s_) * sstep(1.0, 0.84, s_)
        mats = list(mat_lilit) if isinstance(mat_lilit, (list, tuple)) else [mat_lilit or mat_ujung] * len(lilit)
        prof = ((0.0, 0.35), (0.07, 1.2), (0.6, 0.9), (1.0, 0.3))
        for k, (u0, u1, tau, tt) in enumerate(lilit):
            G = np.zeros((len(prof), nb, 3)); q = np.zeros((len(prof), nb, 2))
            for i, (f, of) in enumerate(prof):
                uu = np.clip(u0 + (u1 - u0) * f + tau * np.sin(th_b), -0.05, 1.1)
                P = _cincin_kepala(B, th_b, y_lo + (y_hi - y_lo) * uu, t + 0.0015, kulit, t)
                dP = P - np.array([0.0, B.yc, B.zc])
                G[i] = P + dP / np.linalg.norm(dP, axis=1, keepdims=True) * ((tt * of + 0.003 * k) * g)[:, None]
                q[i, :, 0] = s_; q[i, :, 1] = f
            ln = Mesh(f'tengkuluk_lilit{k}', mats[k], ('bone', 'head'), prio=1.45 + 0.01 * k)
            ln.grid(G, q=q)
            out.append(ln)
    if simpul is not None:
        th_s, u_s, (ra, rb, rc) = simpul
        yl = float(brim(np.array([th_s]))[0]) + pita - 0.004
        c = _cincin_kepala(B, np.array([th_s]), np.array([yl + (B.yc + lilit_atas - yl) * u_s]), t + 0.010, kulit, t)[0]
        o = nrm(np.array([c[0], 0.0, c[2] - B.zc])); tg = nrm(np.cross([0.0, 1.0, 0.0], o))
        c0 = c + o * (0.6 * rc)
        kn = Mesh('tengkuluk_simpul', mat_simpul or mat_ujung, ('bone', 'head'), tris=100, prio=1.5)
        kn.ellipsoid(c0, ra, rb, rc, nu=9, nv=5, R=np.stack([tg, [0.0, 1.0, 0.0], o], axis=1))
        a2 = math.radians(35); up2 = nrm(np.array([0.0, 1.0, 0.0]) * math.cos(a2) + tg * math.sin(a2)); tg2 = nrm(np.cross(up2, o))
        kn.ellipsoid(c0 - tg * 0.4 * ra + np.array([0.0, 0.45 * rb, 0.0]) + o * 0.003, 0.7 * ra, 0.62 * rb, 0.8 * rc, nu=9, nv=5,
                     R=np.stack([tg2, up2, o], axis=1))
        out.append(kn)
        lw, L1, L2 = juntai
        pts = [c0 + o * 0.004 + [0, -0.012, 0], c0 + o * 0.022 + [0, -0.012 - L1, 0]]
        j0, wf = gantung(B, 'tengkuluk_juntai', 'head', pts, base=0.15, stiff=26, damp=4.0, grav=0.45, slack=0.04, limit=35)
        tl = Mesh('tengkuluk_juntai', mat_juntai or mat_simpul or mat_ujung, ('fn', wf), tris=80, prio=1.3)
        for dx, L in ((0.016, L1), (-0.012, L2)):
            gg = np.array([[c0 + o * (0.004 + 0.018 * v_) + tg * (dx + u_ * lw / 2 + 0.012 * v_ * np.sign(dx)) + np.array([0, -0.012 - L * v_, 0])
                            + o * 0.003 * (1 - u_ * u_) for u_ in (-1, 0, 1)] for v_ in np.linspace(0, 1, 5)])
            q2 = np.zeros(gg.shape[:2] + (2,)); q2[:, :, 0] = np.linspace(0, 1, 5)[:, None]; q2[:, :, 1] = np.array([0.0, 0.5, 1.0])[None, :]
            tl.grid(gg, q=q2)
        out.append(tl)
    if mat_ekor is not None:
        y0e, Le, ae, ge, le = ekor
        nu, nv = 13, 9
        tu = math.pi + np.linspace(-ae, ae, nu)
        top = _cincin_kepala(B, tu, np.full(nu, B.yc + y0e), t + 0.006, kulit, t)
        G = np.zeros((nv, nu, 3)); qe = np.zeros((nv, nu, 2))
        for i, v_ in enumerate(np.linspace(0, 1, nv)):
            uu = np.linspace(-1, 1, nu)
            y = B.yc + y0e - Le * v_ - ekor_bentuk[1] * (1 - uu * uu) * v_ ** 2
            d = np.stack([top[:, 0], np.zeros(nu), top[:, 2] - B.zc], axis=1); d /= np.linalg.norm(d, axis=1, keepdims=True)
            P = top + d * (ge * v_ ** 1.3 + le * np.sin(3 * math.pi * (uu + 1) / 2) * (0.25 + 0.75 * v_))[:, None]
            P[:, 0] *= 1 + ekor_bentuk[0] * v_
            P[:, 1] = y
            ys_ = np.clip(y, B.yc - B.crv * 0.95, B.yc + B.crv * 0.95)
            Hs = _cincin_kepala(B, tu, ys_, t + 0.006, kulit, t)
            r_h = np.hypot(Hs[:, 0], Hs[:, 2] - B.zc); r_p = np.hypot(P[:, 0], P[:, 2] - B.zc)
            P[:, [0, 2]] = np.where((r_p < r_h)[:, None], np.stack([Hs[:, 0], Hs[:, 2]], axis=1), P[:, [0, 2]])
            G[i] = P
            qe[i, :, 0] = (uu + 1) / 2; qe[i, :, 1] = v_
        e = Mesh('tengkuluk_ekor', mat_ekor, ('bone', 'head'), prio=1.45)
        e.grid(G, q=qe)
        out.append(e)
    return out


def saluak(B, mat, mat_tingkat, mat_lipat, t=0.012, kulit=0.018, depan=0.030, samping=0.020, belakang=-0.024, tingkat=3, puncak=0.128,
           mekar=(0.003, 0.008, 0.012), bibir=(0.010, 0.007), serong=0.018, atap=(0.010, 0.004), lipat=(0.088, 0.040, 0.42, 20.0),
           tris_atap=200):
    """saluak (Penari Piring varian m, desain sendiri, polos tanpa lambang §2.7): kain kaku berlipat bertingkat — BUKAN kubah helm yang
    menyempit ke atas dan bukan silinder peci. Dinding `tingkat` lipatan dari garis tepi (depan yc+depan, samping yc+samping, belakang
    yc+belakang; tengkuk & cambang berambut tampak) naik ke atap di yc+puncak; tiap tingkat = penampang mendatar garis tepi (di atas
    kulit kepala ≥ kulit) didorong keluar mekar[k]: makin ke atas makin lebar (berundak mekar). Batas antartingkat serong bergantian
    ±serong/2 (tepi bawah: kanan lebih tinggi, kotak pipi kanan E5 lega; tingkat berikut kiri lebih tinggi …) = lilitan kain bersilang,
    bukan cincin mendatar. Tiap tingkat berbibir gulung emas setinggi bibir[0] yang menonjol bibir[1] di kakinya (garis emas ≥ 8 mm).
    Atap = cakram cembung atap[0] m, tepinya menjorok atap[1] m di luar tingkat atas dan menekuk turun 4 mm. Lipatan muka berpuncak
    bulat (lipat = (lebar alas, tinggi, sudut keliling rad (+ = kiri), condong ke belakang °), dua lapis) berdiri di tepi atap
    depan-kiri: siluet tak simetris kain dilipat (bukan sepasang tanduk). q tingkat = (keliling 0..1, lintas 0 bawah .. 1 atas; bibir
    ≈ 0,1–0,45); q atap = (keliling 0..1, 0 pusat .. 1 tepi); q lipatan = (lintas 0..1, naik 0..1). Kaku ke kepala.
    m1c (baca buta m1b: "kue lapis/pagoda, melayang di atas kepala, pentol di puncak"): tepi belakang turun ke yc + belakang (< yc:
    dinding tegak dari lingkar terlebar tengkorak menutup tonjolan belakang kepala, duduk dalam), mekar lebih kecil, lipatan muka lebih
    rendah & lebar, lebih condong."""
    out = []
    nt = 40
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    cth, sth = np.cos(th), np.sin(th)
    y00 = B.yc + np.where(cth >= 0, samping + (depan - samping) * np.clip(cth, 0, 1) ** 1.2,
                          samping + (belakang - samping) * np.clip(-cth, 0, 1) ** 2.0)   # m1c: turun hanya di belakang (E5 pipi kanan tetap lega)
    ytop = B.yc + puncak
    ybatas = [y00 + (ytop - y00) * k / tingkat - (serong * 0.5 * sth * (-1) ** k if k < tingkat else 0.0) for k in range(tingkat + 1)]
    Pb = _cincin_kepala(B, th, np.maximum(ybatas[0], B.yc + 0.004), t, kulit, t)
    d = np.stack([Pb[:, 0], np.zeros(nt), Pb[:, 2] - B.zc], axis=1)
    d /= np.linalg.norm(d, axis=1, keepdims=True)

    def cincin(y, off):
        P = Pb + d * off
        P[:, 1] = y
        return P
    tk = Mesh('saluak_tingkat', mat_tingkat, ('bone', 'head'), tris=240 * tingkat, prio=1.5)
    for k in range(tingkat):
        y0, y1, m_ = ybatas[k], ybatas[k + 1], mekar[k]
        prof = ((y0 - 0.002, m_ - 0.003, 0.0), (y0, m_ + bibir[1], 0.1), (y0 + bibir[0], m_ + bibir[1], 0.45),
                (y0 + bibir[0] + 0.003, m_, 0.55), (y1 + (0.0 if k == tingkat - 1 else 0.004), m_, 1.0))
        ring = np.zeros((len(prof), nt, 3)); q = np.zeros((len(prof), nt, 2))
        for i, (yy, off, qv) in enumerate(prof):
            ring[i] = cincin(yy, off)
            q[i, :, 0] = (th + math.pi) / (2 * math.pi); q[i, :, 1] = qv
        tk.grid(ring, wrap=True, q=q)
    out.append(tk)
    # atap cembung: baris pusat → tepi (seperti tutup_kepala), tepi menjorok lalu menekuk turun
    nr = 7
    E = cincin(ytop, mekar[-1] + atap[1])
    ctr = np.array([0.0, ytop + atap[0], float(np.mean(E[:, 2]))])
    rows = np.zeros((nr + 1, nt, 3)); qa = np.zeros((nr + 1, nt, 2))
    for i in range(nr):
        s = i / (nr - 1)
        rows[i] = ctr + (E - ctr) * s
        rows[i, :, 1] = ytop + atap[0] * (1 - s * s)
        qa[i, :, 0] = (th + math.pi) / (2 * math.pi); qa[i, :, 1] = s
    rows[nr] = cincin(ytop - 0.004, mekar[-1] + atap[1] - 0.001)
    qa[nr, :, 0] = qa[0, :, 0]; qa[nr, :, 1] = 1.0
    rows[0] = rows[0].mean(axis=0)
    m = Mesh('saluak', mat, ('bone', 'head'), tris=tris_atap, prio=1.4)
    m.grid(rows, wrap=True, q=qa)
    out.append(m)
    # lipatan muka: lembar dua lapis berpuncak bulat dari tepi atap di sudut lipat[2], condong ke belakang lipat[3]°
    j = int(np.argmin(np.abs((th - lipat[2] + math.pi) % (2 * math.pi) - math.pi)))
    base = E[j] - d[j] * 0.006 + np.array([0.0, -0.002, 0.0])
    tg = np.array([cth[j], 0.0, -sth[j]])
    up = np.array([0.0, math.cos(math.radians(lipat[3])), 0.0]) - d[j] * math.sin(math.radians(lipat[3]))
    lp = Mesh('saluak_lipat', mat_lipat, ('bone', 'head'), prio=1.5)
    for sisi, tebal in ((1, 0.005), (-1, -0.001)):
        G = np.zeros((7, 7, 3)); qq = np.zeros((7, 7, 2))
        for i, f in enumerate(np.linspace(0, 1, 7)):
            hw = 0.5 * lipat[0] * math.sqrt(max(0.0, 1 - f ** 2.2)) + 0.002
            for jj, uu in enumerate(np.linspace(-1, 1, 7)):
                G[i, jj] = base + up * (lipat[1] * f) + tg * (hw * uu * sisi) + d[j] * (tebal + 0.004 * (1 - uu * uu) * (1 - f))
                qq[i, jj] = ((uu * sisi + 1) / 2, f)
        lp.grid(G, q=qq)
    out.append(lp)
    return out


def piring_sabuk(B, mat_piring, mat_ikat, mat_simpul=None, mat_ujung=None, lift=0.016, R=0.095, piring=((0.035, 1.098, 24.0, 10.0, 0.0), (-0.025, 1.078, 30.0, 10.0, 0.013)),
                 ikat_y=(1.082, 1.126), ikat_x=0.138, simpul=(0.026, 0.020, 0.013), ujung=(0.034, 0.13), nth=18,
                 pegas=dict(stiff=26, damp=4.0, grav=0.5, slack=0.04, limit=35)):
    """dua piring porselen Ø 2R di pinggang belakang (Penari Piring, desain sendiri; rawan 5: BUKAN dua cakram sejajar di bokong). Tiap
    piring = (x, y_bawah, condong°, putar°, tumpuk m): bibir bawah menempel di muka luar cawek (stagen dengan lift yang sama) pada
    (x, y_bawah ≥ 1,06), bagian atas condong menjauhi punggung `condong`°, diputar `putar`° pada sumbu tegak, piring kedua `tumpuk` m di
    luar piring pertama & lebih condong (tidak bersilang) → dua elips bertumpuk serong. Penampang: sumur datar, lereng, sayap, bibir
    membulat 4 mm, muka bawah bercincin kaki (q = (sudut 0..1, q1 0..1 muka atas pusat → bibir, 1..2 muka bawah); bahan `porselen`).
    Ikatan kain: pita setinggi ikat_y dari cawek kiri (x +ikat_x) melingkari muka luar bagian bawah kedua piring ke cawek kanan, simpul di
    kiri + satu ujung kain (lebar ujung[0] × panjang ujung[1] m, 1 rantai × 2 ruas, induk spine) menjuntai di samping-belakang kiri (E7).
    Piring, pita & simpul kaku ke campuran bobot tubuh di tinggi pita ('near'). mat_simpul / mat_ujung: bahan simpul / ujung (bawaan =
    mat_ikat; Penari Piring m1c: simpul emas + ujung marun berkepala emas → kelompok dua nada dari ¾ kiri, m1a/m1b nada minor 5,3–5,4 %:
    corak songket kecil melebur jadi satu nada di jarak lobi). q ujung = (turun 0..1, lintas 0..1). → (meshes, info)"""
    out = []
    ys = np.linspace(0.985, 1.125, 8)
    zc, Rr, th = B.hull(ys, nb=96)

    def muka(x, y):   # titik muka luar cawek (belakang) di (x, y) + normal keluar
        k = float(np.interp(y, ys, np.arange(len(ys)))); k0 = int(min(math.floor(k), len(ys) - 2)); f = k - k0
        r = Rr[k0] * (1 - f) + Rr[k0 + 1] * f + 0.019 + lift + 0.003 * math.sin(math.pi * min(1.0, max(0.0, (y - 0.985) / 0.14)))
        z0 = zc[k0] * (1 - f) + zc[k0 + 1] * f
        px, pz = r * np.sin(th), z0 + r * np.cos(th)
        j = int(np.argmin(np.where(pz < z0, np.abs(px - x), 9.0)))
        return np.array([x, y, pz[j]]), np.array([math.sin(th[j]), 0.0, math.cos(th[j])])
    ym = 0.5 * (ikat_y[0] + ikat_y[1])
    _, n_mid = muka(0.0, ym)
    W = ('near', (0.0, ym, float(muka(0.0, ym)[0][2])))
    # profil (r, h) muka atas pusat → bibir, lalu muka bawah bibir → pusat
    top = ((0.0, 0.0025), (0.03, 0.0022), (0.052, 0.002), (0.060, 0.004), (0.070, 0.0095), (0.078, 0.0122), (0.088, 0.0133), (0.093, 0.0128), (0.095, 0.0110))
    bot = ((0.0942, 0.0092), (0.088, 0.0078), (0.070, 0.0042), (0.056, 0.0012), (0.051, -0.0028), (0.046, -0.0030), (0.042, 0.0), (0.0, 0.0006))
    s_ = R / 0.095
    prof = [(r * s_, h, r / 0.095) for r, h in top] + [(r * s_, h, 2 - r / 0.095) for r, h in bot]
    pm = Mesh('piring', mat_piring, W, prio=1.6)
    ang = np.arange(nth) / nth * 2 * math.pi
    plates = []
    for (x, yb_, cd, pt, tp) in piring:
        Pc, nc_ = muka(x, yb_)
        en = nrm(np.array([nc_[0], 0.0, nc_[2]])); eu = np.array([0.0, 1.0, 0.0])
        a = math.radians(cd)
        eu2 = eu * math.cos(a) + en * math.sin(a); en2 = en * math.cos(a) - eu * math.sin(a)
        b = math.radians(pt); Ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
        eu2, en2 = Ry @ eu2, Ry @ en2
        es = np.cross(eu2, en2)
        c = Pc + eu2 * R + en2 * (0.006 + tp)
        G = np.zeros((len(prof), nth, 3)); q = np.zeros((len(prof), nth, 2))
        for i, (r, h, qv) in enumerate(prof):
            G[i] = c + (es[None] * (r * np.cos(ang))[:, None] - eu2[None] * (r * np.sin(ang))[:, None]) + en2[None] * h   # θ menurun: normal muka atas = en2
            q[i, :, 0] = ang / (2 * math.pi); q[i, :, 1] = qv
        pm.grid(G, wrap=True, q=q)
        plates.append(G.reshape(-1, 3))
    out.append(pm)
    PL = np.concatenate(plates)
    # pita ikatan: dari cawek kiri melingkari muka luar bagian bawah piring ke cawek kanan
    xs = np.linspace(ikat_x, -ikat_x, 23)
    rows = []
    for yy in (ikat_y[0], ym, ikat_y[1]):
        row = []
        for x in xs:
            p, nn = muka(x, yy)
            sel = PL[(np.abs(PL[:, 0] - x) < 0.012) & (np.abs(PL[:, 1] - yy) < 0.022)]
            z = p[2]
            if len(sel):
                z = min(z, float(sel[:, 2].min()) - 0.004)
            row.append([x, yy, z - (0.003 if yy == ym else 0.0) - 0.004])
        rows.append(row)
    rows = np.array(rows)
    for _ in range(3):   # haluskan lengkung pita (tanpa undak tajam di tepi piring)
        rows[:, 1:-1, 2] = np.minimum(rows[:, 1:-1, 2], 0.25 * rows[:, :-2, 2] + 0.5 * rows[:, 1:-1, 2] + 0.25 * rows[:, 2:, 2])
    qi = np.zeros(rows.shape[:2] + (2,)); qi[:, :, 0] = np.linspace(0, 1, rows.shape[1])[None]; qi[:, :, 1] = np.array([0.0, 0.5, 1.0])[:, None]
    ik = Mesh('piring_ikat', mat_ikat, W, tris=160, prio=1.3)
    ik.grid(rows, q=qi)
    out.append(ik)
    # simpul di kiri + ujung menjuntai
    pk, nk = muka(ikat_x, ym)
    tg = nrm(np.cross([0.0, 1.0, 0.0], nk))
    c0 = pk + nk * 0.013
    kn = Mesh('piring_simpul', mat_simpul or mat_ikat, W, tris=120, prio=1.3)
    kn.ellipsoid(c0, simpul[0], simpul[1], simpul[2], nu=10, nv=5, R=np.stack([tg, [0.0, 1.0, 0.0], nk], axis=1))
    out.append(kn)
    pts = [c0 + nk * 0.004 + [0, -0.010, 0], c0 + nk * 0.014 + [0, -0.010 - ujung[1] * 0.5, 0], c0 + nk * 0.022 + [0, -0.010 - ujung[1], 0]]
    j0, wf = gantung(B, 'piring_ujung', 'spine', pts, base=0.15, **pegas)
    tl = Mesh('piring_ujung', mat_ujung or mat_simpul or mat_ikat, ('fn', wf), tris=60, prio=1.3)
    g = np.array([[c0 + nk * (0.004 + 0.018 * v_) + tg * (u_ * ujung[0] / 2 * (1 - 0.15 * v_)) + np.array([0, -0.010 - ujung[1] * v_, 0]) + nk * 0.002 * (1 - u_ * u_)
                   for u_ in (1, 0, -1)] for v_ in np.linspace(0, 1, 6)])
    q2 = np.zeros(g.shape[:2] + (2,)); q2[:, :, 0] = np.linspace(0, 1, 6)[:, None]; q2[:, :, 1] = np.array([0.0, 0.5, 1.0])[None, :]
    tl.grid(g, q=q2)
    out.append(tl)
    return out, dict(piring=[(float(p[:, 1].min()), float(p[:, 1].max()), float(p[:, 0].min()), float(p[:, 0].max()), float(p[:, 2].min())) for p in plates])


# ============================================================ KOSTUM BUNDEL G2: Zirah Gebyok (11 Des) ============================================================
def _kuad(m, qd, keluar):
    """satu quad (4, 3) dengan normal searah `keluar`"""
    qd = np.asarray(qd, dtype=np.float64)
    if np.dot(np.cross(qd[1] - qd[0], qd[3] - qd[0]), keluar) < 0:
        qd = qd[::-1]
    m.grid(np.array([[qd[0], qd[1]], [qd[3], qd[2]]]))


def _kisi_tebal(m, F, Bk, mask, md=None, dalam=True):
    """kisi bertopeng bertebal: F (r, c, 3) muka luar (urutan kolom × baris memberi normal keluar), Bk muka dalam (bentuk sama), mask
    (r−1, c−1) True = sel ada. Muka dalam dibalik (dalam=False: tanpa muka dalam, mis. benda yang menempel); dinding (md, bawaan m) di
    sisi sel yang bertetangga sel kosong / tepi kisi, satu jalur per deret sisi berurutan di garis yang sama (verteks hemat), normal
    keluar dari sel (bukaan kerawang & mata berdinding, tidak setipis kertas)"""
    md = m if md is None else md
    mask = np.asarray(mask, dtype=bool)
    m.grid(F, mask=mask)
    if dalam:
        m.grid(Bk[:, ::-1], mask=mask[:, ::-1])
    R, Cc = mask.shape
    ada = lambda i, j: 0 <= i < R and 0 <= j < Cc and mask[i, j]

    def jalur(idx, keluar):
        P0 = np.array([F[i] for i in idx]); P1 = np.array([Bk[i] for i in idx])
        st = np.stack([P0, P1])
        if np.dot(np.cross(st[0, 1] - st[0, 0], st[1, 0] - st[0, 0]), keluar) < 0:
            st = st[:, ::-1]
        md.grid(st)
    for r in range(R + 1):            # garis baris verteks r: sel di bawahnya (r−1) / di atasnya (r)
        for sel_i, kos_i in ((r, r - 1), (r - 1, r)):
            j = 0
            while j < Cc:
                if ada(sel_i, j) and not ada(kos_i, j):
                    j0 = j
                    while j < Cc and ada(sel_i, j) and not ada(kos_i, j):
                        j += 1
                    jalur([(r, k) for k in range(j0, j + 1)], F[r, j0] - F[min(max(sel_i + (1 if sel_i == r else 0), 0), R), j0])
                else:
                    j += 1
    for c in range(Cc + 1):           # garis kolom verteks c
        for sel_j, kos_j in ((c, c - 1), (c - 1, c)):
            i = 0
            while i < R:
                if ada(i, sel_j) and not ada(i, kos_j):
                    i0 = i
                    while i < R and ada(i, sel_j) and not ada(i, kos_j):
                        i += 1
                    jalur([(k, c) for k in range(i0, i + 1)], F[i0, c] - F[i0, min(max(sel_j + (1 if sel_j == c else 0), 0), Cc)])
                else:
                    i += 1


def _muka_kepala(B, th, ys, r0=0.25):
    """jari-jari permukaan terluar kepala/wajah dari sumbu kepala (0, zc) per sudut th (0 = depan, + = kiri) pada tinggi-tinggi ys
    (sinar dari luar) → (len(ys), len(th))"""
    return np.array([np.linalg.norm((_outer_ring(B, y, th, axis=(0.0, B.zc), r0=r0) - np.array([0.0, y, B.zc]))[:, [0, 2]], axis=1) for y in ys])


def visor_kerawang(B, mat, mat_dinding=None, bawah=-0.017, atas=0.031, jarak=(0.013, 0.009), th=1.0, mata=(0.0125, 0.0525, -0.0095, 0.0095),
                   sel=0.0095, tebal=0.006, sayap=(1.0, 0.75, 1.2, 0.85, 1.25), lubang=(1, 3), tris=None):
    """visor kayu kerawang (Zirah Gebyok G2, turunan goggle; desain sendiri): pita kayu dari pelipis ke pelipis di depan mata, tinggi
    mata+bawah … mata+atas, mengikuti muka (jari-jari terluar wajah per sudut, dimaksimalkan atas tinggi pita lalu dihaluskan) + jarak
    (tengah, tepi). Dua bukaan mata SUNGGUHAN (sel kosong) di |x| mata[0]…mata[1], tinggi mata[2]…mata[3] dari pusat mata; sayap
    pelipis berkisi kerawang geometris: sel sayap selebar `sayap` (relatif, tidak seragam, aturan G2 1.1), sel `lubang` = celah tegak
    dari baris kedua sampai baris kedua dari atas (bilah ≥ 8 mm; tanpa hidung/mulut/alis). Tebal `tebal`, dinding di semua tepi &
    bukaan. Kaku ke kepala. → [Mesh]"""
    ye, ze = eye_center(B)
    zc = B.zc
    ys = np.linspace(ye + bawah, ye + atas, 6)
    t0 = np.linspace(-th, th, 81)
    r = _muka_kepala(B, t0, ys).max(axis=0)
    for _ in range(6):
        r = np.maximum(r, np.convolve(np.pad(r, 2, mode='edge'), np.ones(5) / 5, mode='valid'))
    r = r + jarak[1] + (jarak[0] - jarak[1]) * np.cos(np.clip(t0 / th, -1, 1) * math.pi / 2) ** 2
    Rc = float(np.interp(0.0, t0, r))
    # batas kolom: bukaan mata tepat di |x| mata[0]/mata[1] (sudut dari jari-jari tengah), sayap bersel ±`sel`
    a_in, a_out = math.asin(mata[0] / Rc), math.asin(mata[1] / Rc)
    n_w = len(sayap)
    cw = np.concatenate([[0.0], np.cumsum(sayap)]) / float(np.sum(sayap))
    half = np.concatenate([[0.0, a_in], np.linspace(a_in, a_out, 4)[1:], (a_out + (th - a_out) * cw)[1:]])
    cols = np.concatenate([-half[::-1], half[1:]])
    # batas baris: bukaan mata ye+mata[2] … ye+mata[3]
    yb, yt = ye + bawah, ye + atas
    n_lo = max(1, int(round((mata[2] - bawah) / sel))); n_hi = max(1, int(round((atas - mata[3]) / sel)))
    rows_y = np.concatenate([np.linspace(yb, ye + mata[2], n_lo + 1), np.linspace(ye + mata[2], ye + mata[3], 3)[1:], np.linspace(ye + mata[3], yt, n_hi + 1)[1:]])
    rc = np.interp(cols, t0, r)
    F = np.zeros((len(rows_y), len(cols), 3)); Bk = np.zeros_like(F)
    for i, y in enumerate(rows_y):
        # tepi atas/bawah sedikit melengkung ke belakang (pita mengikuti dahi/pipi, bukan papan datar)
        e = abs((y - 0.5 * (yb + yt)) / (0.5 * (yt - yb)))
        rr = rc - 0.004 * e ** 2
        F[i, :, 0] = rr * np.sin(cols); F[i, :, 1] = y; F[i, :, 2] = zc + rr * np.cos(cols)
        Bk[i, :, 0] = (rr - tebal) * np.sin(cols); Bk[i, :, 1] = y; Bk[i, :, 2] = zc + (rr - tebal) * np.cos(cols)
    R_, C_ = len(rows_y) - 1, len(cols) - 1
    mask = np.ones((R_, C_), dtype=bool)
    xm = 0.5 * (cols[:-1] + cols[1:]); ym = 0.5 * (rows_y[:-1] + rows_y[1:])
    for i in range(R_):
        for j in range(C_):
            ax = abs(math.sin(xm[j]) * Rc)
            if mata[0] < ax < mata[1] and ye + mata[2] < ym[i] < ye + mata[3]:
                mask[i, j] = False   # bukaan mata
            elif abs(xm[j]) > a_out and 0 < i < R_ - 1:
                jw = sum(1 for c_ in half if c_ < abs(xm[j]) and c_ >= a_out) - 1   # indeks sel sayap dari bukaan mata ke pelipis
                if jw in lubang:
                    mask[i, j] = False   # celah kerawang tegak
    m = Mesh('visor_kerawang', mat, ('bone', 'head'), tris=tris, prio=1.6)
    md = Mesh('visor_dinding', mat_dinding, ('bone', 'head'), prio=1.6) if mat_dinding is not None else None
    _kisi_tebal(m, F, Bk, mask, md)
    return [m] + ([md] if md is not None and not md.empty() else [])


def jamang_ukir(B, mat, bawah, tinggi=0.022, puncak=0.020, lebar=0.30, th=1.05, t=0.013, kulit=0.012, angkat=0.004, tebal=0.004, nt=29, nr=4, tris=None):
    """jamang kayu berukir kecil (Zirah Gebyok G2, desain sendiri): pita di atas tepi depan ikat kepala/bandana (cangkang bandana t, kulit
    + angkat), dari y `bawah` setinggi `tinggi`, tepi atas naik membentuk satu puncak runcing di tengah (+puncak, setengah lebar `lebar`
    rad, bukan gunungan berwajah), dari pelipis ke pelipis (|θ| ≤ th). Dinding tepi atas (tebal) & tepi bawah. Kaku ke kepala."""
    ths = np.linspace(-th, th, nt)
    up = bawah + tinggi + puncak * np.clip(1 - np.abs(ths) / lebar, 0, 1) ** 1.6
    up = up - 0.006 * (np.abs(ths) / th) ** 2
    F = np.zeros((nr, nt, 3)); Bk = np.zeros_like(F)
    for k in range(nr):
        yv = bawah + (up - bawah) * k / (nr - 1)
        F[k] = _cincin_kepala(B, ths, yv, t + angkat + tebal, kulit=kulit, t0=t)
        Bk[k] = _cincin_kepala(B, ths, yv, t + angkat, kulit=kulit, t0=t + tebal)
    m = Mesh('jamang_ukir', mat, ('bone', 'head'), tris=tris, prio=1.6)
    _kisi_tebal(m, F, Bk, np.ones((nr - 1, nt - 1), dtype=bool), dalam=False)
    return [m]


def _paku(m, m2, c, n, r=(0.0085, 0.0058), tinggi=0.0042, sisi=6, skala=(1.0, 1.0)):
    """paku kuningan dua nada: cincin ring (m2, gelap) + kubah (m) di titik c bernormal n; sisi/skala (sumbu t1, t2) untuk umbo lonjong"""
    n = nrm(np.asarray(n, dtype=np.float64)); t1 = nrm(np.cross(n, [0.0, 1.0, 0.0] if abs(n[1]) < 0.9 else [1.0, 0.0, 0.0])); t2 = np.cross(n, t1)
    a = np.arange(sisi) / sisi * 2 * math.pi
    ring = lambda rad, h: c + n * h + rad * (skala[0] * np.cos(a)[:, None] * t1 + skala[1] * np.sin(a)[:, None] * t2)
    m2.grid(np.stack([ring(r[0], 0.0005), ring(r[0] * 0.92, 0.0016), ring(r[1], 0.0016)]), wrap=True)
    if sisi > 6:   # kubah umbo lebih bulat
        m.grid(np.stack([ring(r[1], 0.0016), ring(r[1] * 0.86, 0.0016 + tinggi * 0.5), ring(r[1] * 0.55, 0.0016 + tinggi * 0.88), np.tile(c + n * (0.0016 + tinggi), (sisi, 1))]), wrap=True)
    else:
        m.grid(np.stack([ring(r[1], 0.0016), ring(r[1] * 0.7, 0.0016 + tinggi * 0.8), np.tile(c + n * (0.0016 + tinggi), (sisi, 1))]), wrap=True)


def pelat_dada(B, mat, mat_lis, mat_paku, mat_paku2, y0=1.115, y1=1.445, leher=1.415, th=0.95, potong_kanan=(-0.07, 1.36), t=0.012, lis=0.016,
               nb=26, nrow=11, paku=((-0.098, 1.172), (0.098, 1.172), (0.118, 1.405), (-0.04, 1.4), (-0.112, 1.33), (0.0, 1.132)), lengkung=0.035,
               tris=None, tris_lis=None):
    """pelat dada jati berukir (Zirah Gebyok G2, desain sendiri; pola rompi_hull ikut='luar'): busur depan |θ| ≤ th dari y0 ke tepi atas
    (leher di tengah, naik ke y1 di |θ| ≥ 0,55), sudut kanan-atas dipotong untuk popor (kolom x < potong_kanan[0] berhenti di
    potong_kanan[1], §2.2 E4), jari-jari = permukaan TERLUAR pakaian + t (sinar dari luar, dihaluskan), lis tepi gelap selebar `lis` +
    dinding tebal ke dalam (r + 3 mm), paku kuningan dua nada di `paku` (x, y). Bobot = permukaan terdekat tanpa lengan."""
    yf = np.linspace(y0 - 0.01, y1 + 0.01, 34)
    zcf, Rf, thf = B.hull(yf, nb=96, band=0.028, xmax=0.24)
    Rs = Rf.copy()
    for k, y in enumerate(yf):
        for j, a in enumerate(thf):
            if abs(a) > th + 0.25:
                continue
            d = np.array([math.sin(a), 0.0, math.cos(a)]); c = np.array([0.0, y, zcf[k]])
            hit, _n = B.ray(c + d * 0.4, -d, 0.4)
            if hit is not None:
                Rs[k, j] = min(Rf[k, j], float(np.linalg.norm((hit - c)[[0, 2]])))
    Rm = (np.roll(Rs, 1, axis=1) + 2 * Rs + np.roll(Rs, -1, axis=1)) / 4
    Rm = np.concatenate([Rm[:1], (Rm[:-2] + 2 * Rm[1:-1] + Rm[2:]) / 4, Rm[-1:]])
    Rf = np.maximum(Rm, Rs)
    Rfr = Rf[:, int(np.argmin(np.abs(thf)))].mean()
    d0 = lis / max(Rfr, 0.05)
    cols = np.concatenate([[-th, -th + d0], np.linspace(-th + d0, th - d0, nb)[1:-1], [th - d0, th]])

    def top(a):
        v = leher + (y1 - leher) * float(sstep(0.0, 0.55, abs(a)))
        if potong_kanan is not None and math.sin(a) * Rfr < potong_kanan[0]:
            v = min(v, potong_kanan[1])
        return v
    tops = np.array([top(a) for a in cols])
    nc = len(cols)
    rows = np.zeros((nrow, nc, 3)); inner = np.zeros_like(rows)
    Rcol = []
    for j, a in enumerate(cols):
        b0 = y0 + lengkung * (abs(a) / th) ** 2   # tepi bawah melengkung naik ke sisi (zirah dada, bukan celemek persegi)
        e = min(lis / max(tops[j] - b0, 0.05), 0.3)
        fr_ = np.concatenate([[0.0, e], np.linspace(e, 1 - e, nrow - 2)[1:-1], [1 - e, 1.0]])
        yj = b0 + (tops[j] - b0) * fr_
        Rj = np.array([np.interp(a, thf, Rf[k], period=2 * math.pi) for k in range(len(yf))])
        Rcol.append(Rj)
        rr = np.interp(yj, yf, Rj); z = np.interp(yj, yf, zcf)
        for k in range(nrow):
            rows[k, j] = ((rr[k] + t) * math.sin(a), yj[k], z[k] + (rr[k] + t) * math.cos(a))
            inner[k, j] = ((rr[k] + 0.003) * math.sin(a), yj[k], z[k] + (rr[k] + 0.003) * math.cos(a))
    K = nrow - 1; J = nc - 1
    edge = np.zeros((K, J), dtype=bool)
    edge[0, :] = True; edge[K - 1, :] = True; edge[:, 0] = True; edge[:, J - 1] = True
    jc = [j for j in range(J) if abs(tops[j] - tops[j + 1]) > 0.01]   # kolom tangga potongan popor: lis juga
    for j in jc:
        edge[:, j] = edge[:, j] | (np.arange(K) >= K - 2)
    ws = ('fn', surface_w(B, 'all', 4, lengan=False))
    m = Mesh('pelat_dada', mat, ws, tris=tris, prio=1.2)
    m.grid(rows, mask=~edge)
    li = Mesh('pelat_dada_lis', mat_lis, ws, tris=tris_lis, prio=1.25)
    li.grid(rows, mask=edge)
    li.grid(np.stack([inner[0], rows[0]]))                    # dinding kelim bawah
    li.grid(np.stack([rows[K], inner[K]]))                    # dinding tepi atas (leher, potongan popor)
    li.grid(np.stack([inner[:, 0], rows[:, 0]], axis=1)); li.grid(np.stack([rows[:, -1], inner[:, -1]], axis=1))
    out = [m, li]
    if paku:
        pk = Mesh('pelat_dada_paku', mat_paku, ws, prio=1.6); pk2 = Mesh('pelat_dada_paku2', mat_paku2, ws, prio=1.6)
        for (x, y) in paku:
            Ry = lambda a_: float(np.interp(y, yf, np.array([np.interp(a_, thf, Rf[k], period=2 * math.pi) for k in range(len(yf))])))
            lo, hi = -th, th
            for _ in range(28):   # x = (R(θ) + t)·sin θ pada y paku (bukan jari-jari depan; paku tidak boleh lewat tepi pelat)
                mid = 0.5 * (lo + hi)
                lo, hi = (mid, hi) if (Ry(mid) + t) * math.sin(mid) < x else (lo, mid)
            a = 0.5 * (lo + hi)
            lim = th - (0.5 * lis + 0.006) / max(Ry(a), 0.05)
            a = float(np.clip(a, -lim, lim))
            j = int(np.argmin(np.abs(cols - a)))
            if y > tops[j] - 0.012 or y < y0 + lengkung * (abs(a) / th) ** 2 + 0.008:
                continue
            rr = Ry(a)
            z = float(np.interp(y, yf, zcf))
            c = np.array([(rr + t) * math.sin(a), y, z + (rr + t) * math.cos(a)])
            _paku(pk, pk2, c, [math.sin(a), 0.0, math.cos(a)])
        out += [pk, pk2]
    return out


def _dinding_sel(m, F, Bk, keep):
    """dinding di sisi sel yang ada (keep (r−1, c−1)) yang bertetangga sel kosong / tepi kisi: F muka depan, Bk muka belakang (urutan
    sama dengan dinding tepi panel_gebyok lama), satu jalur per deret sisi berurutan di garis yang sama"""
    K, J = keep.shape
    kp = np.pad(keep, 1, constant_values=False)
    for j in range(J + 1):
        for kiri in (True, False):
            run = []
            for k in range(K + 1):
                ok = k < K and (bool(kp[k + 1, j + 1]) and not kp[k + 1, j] if kiri else bool(kp[k + 1, j]) and not kp[k + 1, j + 1])
                if ok:
                    run.append(k)
                elif run:
                    k0, k1 = run[0], run[-1] + 2
                    m.grid(np.stack([F[k0:k1, j], Bk[k0:k1, j]], axis=1) if kiri else np.stack([Bk[k0:k1, j], F[k0:k1, j]], axis=1))
                    run = []
    for k in range(K + 1):
        for bawah in (True, False):
            run = []
            for j in range(J + 1):
                ok = j < J and (bool(kp[k + 1, j + 1]) and not kp[k, j + 1] if bawah else bool(kp[k, j + 1]) and not kp[k + 1, j + 1])
                if ok:
                    run.append(j)
                elif run:
                    j0, j1 = run[0], run[-1] + 2
                    m.grid(np.stack([Bk[k, j0:j1], F[k, j0:j1]], axis=0) if bawah else np.stack([F[k, j0:j1], Bk[k, j0:j1]], axis=0))
                    run = []


def panel_gebyok(B, mat, mat_lis, mat_mahkota, mat_paku, mat_paku2, y0=1.10, y1=1.455, hw=0.132, sempit=0.6, sempit_h=0.17, celah=0.004, tebal=0.012,
                 lis=0.014, belah=0.04, palang=0.05, n_in=3, n_rows=8, umbo=(1.30, 0.036, 0.046, 0.016), mahkota=(0.20, 0.05, 0.118), mahkota_kol=(1.0, 0.7, 1.15, 1.0, 1.45, 1.0, 1.15, 0.7, 1.0),
                 mahkota_baris=(1.0, 1.15, 0.9, 0.8, 1.05, 0.9, 1.0, 1.2), mahkota_lubang=(((1, 2, 3), (1, 3, 5, 7)), ((5,), (3, 5))),
                 paku=((-0.105, 1.432), (0.105, 1.432), (-0.082, 1.24), (0.082, 1.24)), mat_tepi=None, profil=None, lame=None, lengkung=0.0,
                 leher=None, bahu=None, ukiran=None, mat_ukiran=None, mat_atas=None, tris=None, tris_lis=None, tris_m=None):
    """panel gebyok punggung (Zirah Gebyok G2, desain sendiri): pelat jati berukir dengan umbo kuningan lonjong di tengah (`umbo` =
    (y, jari-jari x, jari-jari y, tinggi)); muka belakang tiap baris = selubung cembung (kayu kaku menjembatani alur tulang belakang),
    muka depan TIDAK ada di |x| < belah (alur/celah baju garis tengah tidak ditutup; dinding kanal + tutup ujung). Pelat mengikuti
    lengkung punggung (sinar dari belakang,
    muka depan `celah` dari pakaian, tebal `tebal`; §2.5 menempel ≤ 8 mm), setengah lebar hw (E10: ≤ 0,14 di y 1,2–1,35), menyempit
    ke bawah seperti perisai (× sempit di y0, sepanjang sempit_h), lis tepi gelap + paku kuningan dua nada; bobot permukaan terdekat
    tanpa lengan. Mahkota kerawang (mahkota = (tinggi, condong ke belakang, setengah lebar dasar[, setengah lebar puncak])): dari tepi
    atas panel naik & condong ke belakang (E9: jauh di belakang tengkorak), kolom/baris selebar mahkota_kol/mahkota_baris (relatif, tidak
    seragam, aturan G2 1.1), bukaan bertingkat mahkota_lubang = ((baris…), (kolom…)) (bilah ≥ satu sel), dinding di semua tepi, kaku ke dada.
    Revisi (pelat punggung lebar, keputusan integrator 11 Des):
    - profil = ((y, setengah lebar), …) menggantikan hw/sempit;
    - lame = ((y sambungan, undak), …): tiap segmen menumpang segmen di bawahnya (lis tepi bawah segmen atas + dinding undak; muka belakang
      segmen bawah `undak` m lebih dekat ke badan, kumulatif);
    - kontur: lengkung = tepi bawah naik ke sisi (× (|x|/0,14)²); leher = (dalam, setengah lebar) lekuk tengah tepi atas; bahu = (turun,
      x0, x1) sudut atas luar membulat turun (koordinat y baris direntang ulang per kolom antara tepi bawah dan atas);
    - mat_atas = bahan segmen paling atas (ukiran halus, menumpang paling luar);
    - ukiran = (y, jari-jari x, jari-jari y, tinggi) medali ukir timbul kayu (mat_ukiran, bawaan mat_mahkota) berlis + dinding,
      menggantikan umbo (umbo=None).
    → (daftar Mesh, info)"""
    out = []
    if lame is None:
        yc = y1 - palang
        yv = np.concatenate([[y0, y0 + lis], np.linspace(y0 + lis, yc, n_rows + 2)[1:-1], [yc, yc + lis, y1 - lis, y1]])
        lm = []
    else:
        lm = sorted(tuple(l_) for l_ in (lame if isinstance(lame[0], (tuple, list)) else (lame,)))
        seg = [y0] + [l_[0] for l_ in lm] + [y1]
        yl = [y0]
        for i in range(len(seg) - 1):
            lo, hi = seg[i] + lis, (seg[i + 1] - 0.002) if i < len(seg) - 2 else (seg[i + 1] - lis)
            yl += list(np.linspace(lo, hi, max(2, int(round((hi - lo) / 0.042)) + 1)))
            yl.append(seg[i + 1])
        yv = np.array(yl)
    ny, nx = len(yv), 9 + 2 * n_in
    if profil is not None:
        hwy = np.interp(yv, [p_[0] for p_ in profil], [p_[1] for p_ in profil])
    else:
        hwy = hw * (sempit + (1 - sempit) * sstep(y0, y0 + sempit_h, yv))

    def ybot(x):
        return y0 + lengkung * min(abs(x) / 0.14, 1.0) ** 2

    def ytop(x):
        v = y1
        if leher:
            v -= leher[0] * max(0.0, 1 - (x / leher[1]) ** 2)
        if bahu:
            v -= bahu[0] * float(sstep(bahu[1], bahu[2], abs(x)))
        return v

    def rentang(x, y):   # y baris (tanpa kontur) → y nyata di kolom x
        return ybot(x) + (y - y0) / (y1 - y0) * (ytop(x) - ybot(x))
    F = np.zeros((ny, nx, 3))
    for a, y in enumerate(yv):
        h = hwy[a]
        xs = np.concatenate([[-h, -h + lis], np.linspace(-h + lis, -belah - lis, n_in + 2)[1:-1], [-belah - lis, -belah, 0.0, belah, belah + lis],
                             np.linspace(belah + lis, h - lis, n_in + 2)[1:-1], [h - lis, h]])
        for b, x in enumerate(xs):
            yy = rentang(x, y)
            hit, _n = B.ray((x, yy, -0.6), (0, 0, 1), 1.0)
            F[a, b] = (x, yy, (hit[2] if hit is not None else -0.12) - celah)
    for _ in range(2):   # haluskan lengkung (lipatan baju tidak tercetak di pelat kayu)
        F[:, 1:-1, 2] = np.minimum(F[:, 1:-1, 2], 0.25 * F[:, :-2, 2] + 0.5 * F[:, 1:-1, 2] + 0.25 * F[:, 2:, 2])
        F[1:-1, :, 2] = np.minimum(F[1:-1, :, 2], 0.25 * F[:-2, :, 2] + 0.5 * F[1:-1, :, 2] + 0.25 * F[2:, :, 2])
    Fh = F.copy()
    for a in range(ny):   # muka belakang: selubung cembung per baris (menjembatani alur tulang belakang)
        px_, pz_ = F[a, :, 0], -F[a, :, 2]
        H = []
        for i in range(nx):
            while len(H) >= 2 and (px_[H[-1]] - px_[H[-2]]) * (pz_[i] - pz_[H[-2]]) - (pz_[H[-1]] - pz_[H[-2]]) * (px_[i] - px_[H[-2]]) >= 0:
                H.pop()
            H.append(i)
        Fh[a, :, 2] = -np.interp(px_, px_[H], pz_[H])
    Bk = Fh.copy(); Bk[..., 2] -= tebal
    # muka depan tanpa kanal tengah |x| < belah (2 kolom sel tengah); lis = cincin tepi
    K, J = ny - 1, nx - 1
    jL, jR = nx // 2 - 1, nx // 2 + 1
    depan = np.ones((K, J), dtype=bool); depan[:, jL:jR] = False
    edge = np.zeros((K, J), dtype=bool); edge[0, :] = True; edge[K - 1, :] = True; edge[:, 0] = True; edge[:, J - 1] = True
    atas = np.zeros((K, J), dtype=bool)
    for yj, undak in lm:
        kj = int(np.argmin(np.abs(yv - yj)))   # baris yj = tepi bawah segmen atas
        Bk[:kj, :, 2] += undak                  # segmen bawah lebih tipis, menyusup di bawah segmen atas
        edge[kj - 1, :] = True; edge[kj, :] = True   # dinding undak + lis tepi bawah segmen atas
    if lm and mat_atas is not None:
        atas[int(np.argmin(np.abs(yv - lm[-1][0]))):, :] = True
    ws = ('fn', surface_w(B, 'all', 4, lengan=False))
    m = Mesh('panel_gebyok', mat, ws, tris=tris, prio=1.2)
    m.grid(Bk[:, ::-1], mask=(~edge & ~atas)[:, ::-1])
    if atas.any():
        ma = Mesh('panel_gebyok_atas', mat_atas, ws, prio=1.25)
        ma.grid(Bk[:, ::-1], mask=(~edge & atas)[:, ::-1])
        out.append(ma)
    li = Mesh('panel_gebyok_lis', mat_lis, ws, tris=tris_lis, prio=1.25)
    li.grid(Bk[:, ::-1], mask=edge[:, ::-1])
    li.grid(F, mask=depan)   # muka depan (menghadap punggung; ukuran celah tempel_cek)
    dn = li if mat_tepi is None else Mesh('panel_gebyok_tepi', mat_tepi, ws, prio=1.25)   # dinding tebal (tepi emas: kontras tampak serong)
    _dinding_sel(dn, F, Bk, depan)
    dn.grid(np.stack([Bk[0, jL:jR + 1], F[0, jL:jR + 1]], axis=0)); dn.grid(np.stack([F[-1, jL:jR + 1], Bk[-1, jL:jR + 1]], axis=0))   # tutup ujung kanal
    out += [m, li] + ([dn] if dn is not li else [])

    def zb(x, y):   # muka belakang pelat di (x, y): baris tanpa kontur lewat rentang balik, lalu bilinear
        yu = y0 + (y - ybot(x)) / max(ytop(x) - ybot(x), 1e-6) * (y1 - y0)
        a = int(np.clip(np.searchsorted(yv, yu) - 1, 0, ny - 2)); f = float(np.clip((yu - yv[a]) / max(yv[a + 1] - yv[a], 1e-6), 0, 1))
        return (1 - f) * np.interp(x, Bk[a, :, 0], Bk[a, :, 2]) + f * np.interp(x, Bk[a + 1, :, 0], Bk[a + 1, :, 2])
    if ukiran is not None:
        uy, urx, ury, uh = ukiran
        nr_, nc_ = 7, 11
        Fu = np.zeros((nr_, nc_, 3)); Bu = np.zeros_like(Fu)
        for i, v in enumerate(np.linspace(-0.97, 0.97, nr_)):
            w = urx * math.sqrt(max(1 - v * v, 0.0))
            for j, u in enumerate(np.linspace(-1, 1, nc_)):
                x, y = u * w, uy + v * ury
                z = zb(x, y)
                Fu[i, j] = (x, y, z + 0.0005); Bu[i, j] = (x, y, z - uh)
        ku = np.ones((nr_ - 1, nc_ - 1), dtype=bool)
        eu = np.zeros_like(ku); eu[0, :] = True; eu[-1, :] = True; eu[:, 0] = True; eu[:, -1] = True
        mu = Mesh('panel_gebyok_ukiran', mat_ukiran or mat_mahkota, ws, prio=1.3)
        mu.grid(Bu[:, ::-1], mask=(~eu)[:, ::-1])
        li.grid(Bu[:, ::-1], mask=eu[:, ::-1])   # cincin lis medali
        _dinding_sel(li, Fu, Bu, ku)
        out.append(mu)
    if paku:
        pk = Mesh('panel_gebyok_paku', mat_paku, ws, prio=1.6); pk2 = Mesh('panel_gebyok_paku2', mat_paku2, ws, prio=1.6)
        for (x, y) in paku:   # (x, y tanpa kontur) → verteks kisi terdekat
            a = int(np.argmin(np.abs(yv - y))); b = int(np.argmin(np.abs(F[a, :, 0] - x)))
            _paku(pk, pk2, Bk[a, b] + (np.array([0.0, y - yv[a], 0.0]) if not (lm or lengkung or leher or bahu) else 0.0), [0.0, 0.0, -1.0])
        if umbo is not None:
            uy, ux, uyr, uh = umbo
            a = int(np.argmin(np.abs(yv - uy)))
            c = Bk[a, nx // 2] + np.array([0.0, uy - yv[a], 0.0])
            _paku(pk, pk2, c, [0.0, 0.0, -1.0], r=(1.0, 0.78), tinggi=uh, sisi=20, skala=(ux, uyr))
        out += [pk, pk2]
    info = dict(zb=float(Bk[..., 2].min()), top=Bk[-1])
    if mahkota is not None:
        H, cd, hb, uj = (tuple(mahkota) + (0.0,))[:4]
        nu, nv = len(mahkota_kol), len(mahkota_baris)
        zt = float(Bk[-1, nx // 2, 2]) + 0.002
        yt0 = float(F[-1, nx // 2, 1])
        vs = np.concatenate([[0.0], np.cumsum(mahkota_baris)]) / float(np.sum(mahkota_baris))
        hwv = hb * (1 - vs) ** 0.9 * (1 + 0.35 * vs) + 0.006 * (1 - vs) + uj * vs   # gunungan polos: dasar lebar, menyempit ke puncak (uj: tumpul)
        us = np.concatenate([[0.0], np.cumsum(mahkota_kol)]) / float(np.sum(mahkota_kol)) * 2 - 1
        Fm = np.zeros((nv + 1, nu + 1, 3)); Bm = np.zeros_like(Fm)
        for i, v in enumerate(vs):
            for j, u in enumerate(us):
                x = u * hwv[i]; y = yt0 - 0.004 + v * H
                z = zt - cd * v ** 1.15 - 0.012 * (1 - u * u) * math.sin(math.pi * v)   # sedikit menggembung ke belakang
                Fm[i, j] = (x, y, z - tebal * 0.85); Bm[i, j] = (x, y, z)
        msk = np.ones((nv, nu), dtype=bool)
        for bs, ks in mahkota_lubang:
            for i in bs:
                for j in ks:
                    msk[i, j] = False
        mk = Mesh('mahkota_kerawang', mat_mahkota, ('near', (0.0, 1.44, 0.0)), tris=tris_m, prio=1.3)
        _kisi_tebal(mk, Fm[:, ::-1], Bm[:, ::-1], msk[:, ::-1])
        out.append(mk)
        info['mahkota'] = Fm
    info['ytop'] = ytop; info['muka'] = zb
    return out, info


def _sumbu_lengan(B, side, y):
    sg = 1 if side == 'L' else -1
    sel = (np.abs(B.P[:, 1] - y) < 0.02) & (B.arms > 0.5) & (B.P[:, 0] * sg > 0.12)
    q = B.P[sel]
    return (float(np.median(q[:, 0])), float(np.median(q[:, 2]))) if len(q) > 8 else (0.2 * sg, 0.0)


def pelat_lengan(B, mat, mat_lis, bone, side, y0, y1, arc=200.0, pusat=0.0, lift=0.008, mekar=0.0, tudung=None, n=12, nrow=6, lis_baris=1,
                 tebal=0.005, dalam=True, name=None, tris=None, tris_lis=None, prio=1.2):
    """pelat kayu lengan (Zirah Gebyok G2, pola pelat_tungkai luar=True + _arm_tree): busur `arc` derajat berpusat di sudut `pusat`
    rad (0 = depan, + = kiri, mis. sisi luar lengan kiri +π/2), permukaan terluar lengan (sinar dari luar, hanya geometri lengan) + lift,
    mekar = tambahan jari-jari di tepi bawah (bentuk lonceng pauldron), tudung = (naik, skala) baris puncak tambahan yang menutup bahu,
    lis_baris baris tepi bawah berbahan mat_lis + dinding tebal di tepi bawah & sisi (+ muka dalam bila dalam). Kaku ke tulang bone+side."""
    sg = 1 if side == 'L' else -1
    nm = name or f'pelat_{bone}_{side}'
    ang = pusat + np.linspace(-math.radians(arc) / 2, math.radians(arc) / 2, n)
    tr = _arm_tree(B)
    ys = np.linspace(y0, y1, nrow)
    rows = []
    for y in ys:
        cx, cz = _sumbu_lengan(B, side, y)
        f = min(max((y1 - y) / max(y1 - y0, 1e-6), 0.0), 1.0)
        rows.append(_outer_ring(B, y, ang, axis=(cx, cz), r0=0.12, rmax=0.075, lift=lift + mekar * f ** 1.5, tree=tr))
    rows = np.array(rows)
    if tudung is not None:
        naik, s = tudung
        top = rows[-1]; c = top.mean(axis=0)
        cap = c + (top - c) * s; cap[:, 1] = top[:, 1] + naik
        rows = np.concatenate([rows, cap[None]], axis=0)
    ctr = rows.mean(axis=(0, 1))
    o = rows - ctr; o[..., 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=2, keepdims=True), 1e-9)
    inner = rows - o * tebal
    W = ('bone', bone + side)
    m = Mesh(nm, mat, W, tris=tris, prio=prio)
    K = len(rows) - 1
    mk = np.ones((K, n - 1), dtype=bool); mk[:lis_baris] = False
    m.grid(rows, mask=mk)
    li = Mesh(nm + '_lis', mat_lis, W, tris=tris_lis, prio=prio)
    li.grid(rows, mask=~mk)
    li.grid(np.stack([inner[0], rows[0]]))
    li.grid(np.stack([inner[:, 0], rows[:, 0]], axis=1)); li.grid(np.stack([rows[:, -1], inner[:, -1]], axis=1))
    if dalam:
        li.grid(inner[:, ::-1])
    return [m, li]


def rumbai(B, mat, mat_kepala, sisi=(1, -1), y=0.995, x=0.132, panjang=0.15, r=(0.006, 0.016), lift=0.024, pegas=None, tris=(70, 40)):
    """rumbai sabuk (Zirah Gebyok G2): dua rumbai benang tergantung di samping-belakang sabuk (|x| = x, z ≤ −0,08; §2.2 E7) — kepala
    kuningan kecil + badan rumbai mekar ke bawah (8 sisi, beralur dari tekstur), satu rantai pegas × 1 ruas per rumbai (induk pinggul)"""
    out = []
    zc, R, th = B.hull(np.array([y]), nb=96)
    for s in sisi:
        cand = [(abs(R[0, j] * math.sin(a) - s * x), j) for j, a in enumerate(th) if math.cos(a) < -0.2 and math.sin(a) * s > 0]
        j = min(cand)[1]; a = th[j]
        d = np.array([math.sin(a), 0.0, math.cos(a)])
        c = np.array([0.0, y, zc[0]]) + d * (R[0, j] + lift)
        nmn = 'rumbai_' + ('L' if s > 0 else 'R')
        kp = Mesh(nmn + '_kepala', mat_kepala, ('skin',), tris=tris[1], prio=1.4)
        kp.ellipsoid(c + np.array([0.0, -0.012, 0.0]), 0.011, 0.014, 0.011, nu=8, nv=5)
        out.append(kp)
        p0 = c + np.array([0.0, -0.022, 0.0]); p1 = p0 + np.array([0.0, -panjang, 0.0]) + d * 0.01
        j0, wf = gantung(B, nmn, 'hips', [p0, p1], base=0.12, **(pegas or dict(stiff=24, damp=4.5, grav=0.5, slack=0.03, limit=30)))
        rb = Mesh(nmn, mat, ('fn', wf), tris=tris[0], prio=1.3)
        u = np.linspace(0, 1, 7)
        path = p0[None] + (p1 - p0)[None] * u[:, None]
        rad = r[0] + (r[1] - r[0]) * np.sin(u * math.pi / 2) ** 1.4
        rb.tube(path, rad, n=8, caps=True)
        out.append(rb)
    return out


def tali_bahu(B, mat, mat_gesper, mat_gesper2, sisi=(1, -1), belakang=(0.10, 1.452), puncak=(0.074, 1.62), depan=(0.056, 1.425), hw=0.013,
              lift=0.003, tebal=0.004, gesper=0.3, n=21, pelat=None, lift_p=0.003, tris=None):
    """tali bahu kulit + gesper kuningan (Zirah Gebyok G2 revisi, desain sendiri): dari balik tepi atas pelat punggung (belakang = (|x|, y))
    melewati bahu dekat leher (puncak = titik kendali Bézier (|x|, y)) ke balik tepi atas pelat dada (depan = (|x|, y)); menempel di
    pakaian (B.onto, lift), penampang pipih selebar 2·hw setebal `tebal`; gesper bingkai kuningan dua nada di `gesper` (0..1 dari ujung
    belakang). Tali kanan di puncak |x| ≈ 0,07 → ≥ 6 cm dari lekuk popor (−0,148; 1,54) (§2.2 E4). Bobot permukaan terdekat tanpa lengan.
    pelat = info panel_gebyok (muka, ytop): ujung belakang terpaku DI ATAS pelat punggung (naik tegak lurus di muka pelat `lift_p` m,
    melewati tepi atas, lalu turun ke pakaian dalam 3 cm) — tali terbaca pengikat zirah dari belakang; tanpa pelat = Bézier kuadrat lama."""
    ws = ('fn', surface_w(B, 'all', 4, lengan=False))
    m = Mesh('tali_bahu', mat, ws, tris=tris, prio=1.3)
    g1 = Mesh('tali_bahu_gesper', mat_gesper, ws, prio=1.6); g2 = Mesh('tali_bahu_gesper2', mat_gesper2, ws, prio=1.6)
    for s in sisi:
        hb_, _ = B.ray((s * belakang[0], belakang[1], -0.6), (0.0, 0.0, 1.0), 1.0)
        hf_, _ = B.ray((s * depan[0], depan[1], 0.6), (0.0, 0.0, -1.0), 1.0)
        p0 = hb_ if hb_ is not None else np.array([s * belakang[0], belakang[1], -0.12])
        p1 = hf_ if hf_ is not None else np.array([s * depan[0], depan[1], 0.12])
        mid = np.array([s * puncak[0], puncak[1], 0.5 * (p0[2] + p1[2])])
        u = np.linspace(0.0, 1.0, n)[:, None]
        if pelat is None:
            path = p0 * (1 - u) ** 2 + mid * 2 * u * (1 - u) + p1 * u ** 2
        else:   # kubik: naik tegak di pelat (c1 setinggi tepi atas + 2 cm), lalu lewat puncak ke depan
            c1 = np.array([p0[0], float(pelat['ytop'](p0[0])) + 0.02, p0[2]])
            path = p0 * (1 - u) ** 3 + c1 * 3 * u * (1 - u) ** 2 + mid * 3 * u ** 2 * (1 - u) + p1 * u ** 3
        ref = np.array([0.0, 1.38, 0.5 * (p0[2] + p1[2])])
        pp, nn = B.onto(path, lift, ref=ref)
        if pelat is not None:   # bagian belakang di bawah/dekat tepi atas pelat → di muka pelat, bercampur ke pakaian dalam 3 cm di atas tepi
            for i in range(n):
                x_, y_ = pp[i, 0], pp[i, 1]
                if pp[i, 2] > -0.02:
                    continue
                yt = float(pelat['ytop'](x_)); d = y_ - yt
                if d >= 0.03:
                    continue
                zc_ = float(pelat['muka'](x_, min(y_, yt))) - lift_p
                w_ = float(sstep(0.0, 0.03, d)) if d > 0 else 0.0
                pp[i, 2] = min(pp[i, 2], zc_ * (1 - w_) + pp[i, 2] * w_)
            _paku(g1, g2, pp[0] + np.array([0.0, 0.0, -tebal]), [0.0, 0.0, -1.0], r=(0.0075, 0.005), tinggi=0.0035)
        nn[1:-1] = 0.25 * nn[:-2] + 0.5 * nn[1:-1] + 0.25 * nn[2:]
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        tang = np.gradient(pp, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(nn, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        m.grid(np.stack([pp - sd * hw, pp + nn * tebal - sd * (hw - 0.0015), pp + nn * tebal + sd * (hw - 0.0015), pp + sd * hw], axis=1))
        i = int(round(gesper * (n - 1)))
        c = pp[i] + nn[i] * (tebal + 0.0012); t_, s_, n_ = tang[i], sd[i], nn[i]
        bl, bw, bar, ht = 0.016, hw + 0.003, 0.0045, 0.0015
        for d in (1, -1):
            g1.box(c + t_ * d * (bl - bar / 2), s_ * bw, t_ * bar / 2, n_ * ht)
            g1.box(c + s_ * d * (bw - bar / 2), s_ * bar / 2, t_ * (bl - bar), n_ * ht)
        g2.box(c + n_ * 0.0008, s_ * 0.0016, t_ * bl * 0.85, n_ * 0.0011)   # lidah gesper (nada gelap)
    return [m, g1, g2]


def lipatan_bandana(B, mat, lipatan=((1.75, 1.05), (-1.95, 1.0), (2.55, 0.5)), t=0.013, kulit=0.012, simpul_th=2.85, y_simpul=-0.050,
                    h=0.0045, tris=None):
    """lipatan kain timbul di kubah bandana (Zirah Gebyok G2 revisi; aturan G3 14: kubah kain jangan licin polos): geodesik dari pangkal
    (θ, φ) di kubah (t, kulit sama dengan bandana) ke arah simpul belakang (sudut simpul_th, y = yc + y_simpul), penampang lima kolom
    (tepi rata kubah, punggung setinggi h, lebar 2,4 → 1,2 cm), pola iket(lipatan) Maung. Kaku ke kepala."""
    cc = np.array([0.0, B.yc, B.zc])
    ph_k = math.acos(float(np.clip(y_simpul / (B.crv + t), -1, 1)))
    uk = nrm(B.skull(np.array([simpul_th]), np.array([ph_k]), t)[0] - cc)
    ax = np.array([B.a + t, B.crv + t, B.b + t])
    lp = Mesh('bandana_lipat', mat, ('bone', 'head'), tris=tris, prio=1.4)
    tau = np.linspace(0.0, 0.85, 12)
    for th0, ph0 in lipatan:
        us = nrm(B.skull(np.array([th0]), np.array([ph0]), t)[0] - cc)
        om = math.acos(float(np.clip(us @ uk, -1, 1)))
        U = np.array([nrm((math.sin((1 - a_) * om) * us + math.sin(a_ * om) * uk) / max(math.sin(om), 1e-6)) for a_ in tau])
        S = _angkat_kulit(B, cc + U / np.sqrt(((U / ax) ** 2).sum(axis=1))[:, None], kulit)
        tang = np.gradient(S, axis=0); tang /= np.maximum(np.linalg.norm(tang, axis=1, keepdims=True), 1e-9)
        sd = np.cross(U, tang); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9)
        tt = tau[:, None]
        hh = h * sstep(0.0, 0.25, tt) * (1 - 0.5 * sstep(0.65, 0.85, tt)); ww = 0.012 - 0.006 * tt
        lp.grid(np.stack([S - sd * ww + U * 0.0005, S - sd * ww * 0.45 + U * (0.0005 + 0.6 * hh), S + U * (0.0005 + hh),
                          S + sd * ww * 0.45 + U * (0.0005 + 0.6 * hh), S + sd * ww + U * 0.0005], axis=1))
    return [lp]


def stagen_lilit(B, mat, mat_lapis, y0=0.99, y1=1.12, off=0.012, tebal=0.004, lapis=0.0035, h=0.046, naik=0.06, th0=2.65, ujung=0.55,
                 nb=40, tutup=None):
    """stagen lilit (Zirah Gebyok G2 revisi, aturan G2 1.3: kain pipih merapat, bukan 'ban'/'pelampung'): sabuk kain rata `off` m dari
    selubung badan (tepi atas & bawah bertebal `tebal`, sudut tegas) + satu lilitan luar (mat_lapis) setinggi h, `lapis` m di atas
    sabuk, naik `naik` m sekali keliling (tepi miring terbaca lilitan kain), mulai di sudut th0 (0 = depan, + = kiri, π = belakang) dan
    berakhir di sudut yang sama dengan ujung lipatan segitiga sepanjang `ujung` rad. Bobot kulit."""
    yh = np.linspace(y0, y1, 5)
    zc, R, th = B.hull(yh, nb=nb)
    ym = 0.5 * (y0 + y1)
    ys = np.array([y0, y0, ym, y1, y1])
    zc2 = np.interp(ys, yh, zc); R2 = np.stack([np.array([np.interp(yy, yh, R[:, j]) for j in range(nb)]) for yy in ys])
    m = Mesh('stagen', mat, ('skin',), prio=1.0)
    if tutup is not None:                                        # bibir atas masuk ke badan (Nakhoda: celah 'baki' antara sabuk dan jas dari atas)
        ys = np.append(ys, y1 + 0.004); zc2 = np.append(zc2, zc2[-1]); R2 = np.concatenate([R2, R2[-1:]])
        m.grid(B.ring_pts(ys, zc2, R2, th, np.array([off - tebal, off, off, off, off - tebal, tutup])), wrap=True)
    else:
        m.grid(B.ring_pts(ys, zc2, R2, th, np.array([off - tebal, off, off, off, off - tebal])), wrap=True)
    # lilitan luar: sudut φ dari th0 satu keliling; R & zc diinterpolasi per sudut (periodik) dan per tinggi
    ph = th0 + np.linspace(0.0, 2 * math.pi, nb + 1)
    phw = np.angle(np.exp(1j * ph))
    thp = np.concatenate([th - 2 * math.pi, th, th + 2 * math.pi])

    def pt(a, y, o):
        Ry = np.array([np.interp(y, yh, R[:, j]) for j in range(nb)])
        r = float(np.interp(a, thp, np.concatenate([Ry, Ry, Ry]))) + o
        return np.array([r * math.sin(a), y, float(np.interp(y, yh, zc)) + r * math.cos(a)])
    f = np.linspace(0.0, 1.0, nb + 1)
    yb = y0 + 0.004 + naik * f
    hh = h * np.clip((ph[-1] - ph) / ujung, 0.0, 1.0)
    G = np.zeros((5, nb + 1, 3))
    for k in range(nb + 1):
        a = phw[k]
        G[0, k] = pt(a, yb[k], off); G[1, k] = pt(a, yb[k], off + lapis); G[2, k] = pt(a, yb[k] + 0.5 * hh[k], off + lapis)
        G[3, k] = pt(a, yb[k] + hh[k], off + lapis); G[4, k] = pt(a, yb[k] + hh[k], off)
    ll = Mesh('stagen_lilit', mat_lapis, ('skin',), prio=1.1)
    ll.grid(G)
    ll.grid(np.stack([np.stack([G[0, 0], 0.5 * (G[0, 0] + G[4, 0]), G[4, 0]]), G[1:4, 0]], axis=0))   # tutup pangkal lilitan
    return [m, ll]


# ============================================================ PERAK KOTAGEDE (G3) ============================================================
def kerah_kipas(B, mat, mat2, mat_lis, n=9, y0=1.50, puncak=1.74, hw=0.18, condong=20.0, r0=0.035, lift=0.012, pendek=0.24, tris=520):
    """kerah kipas perak (Perak Kotagede G3, desain sendiri): n bilah berlekuk (daun lebar berujung bulat, bertumpang) memancar dari
    pangkal di tengkuk, bidang kipas condong ke belakang `condong`°, bilah tengah sampai y `puncak`, setengah lebar ≤ hw, bilah samping
    lebih pendek (× 1 − pendek) → terbuka di bawah (bukan cakram utuh). Bilah genap/ganjil dua bahan (mat, mat2), bilah ganjil 3 mm di
    belakang. Pangkal = bonggol lonjong (mat_lis). Kaku ke dada. → (daftar mesh, info)"""
    hit, _n = B.ray((0.0, y0, -0.5), (0, 0, 1), 0.8)
    zb = (float(hit[2]) if hit is not None else -0.09) - lift
    c = np.array([0.0, y0, zb])
    a = math.radians(condong)
    up = np.array([0.0, math.cos(a), -math.sin(a)]); right = np.array([1.0, 0.0, 0.0]); nor = np.cross(right, up)
    R = (puncak - y0) / math.cos(a)
    amax = math.asin(min(0.99, hw / R)); pitch = 2 * amax / (n - 1)
    m = Mesh('kerah_kipas', mat, ('bone', 'chest'), tris=tris * 5 // 9, prio=1.4)
    m2 = Mesh('kerah_kipas2', mat2, ('bone', 'chest'), tris=tris * 4 // 9, prio=1.4)
    for k in range(n):
        f = k / (n - 1) * 2 - 1
        al = f * amax
        d = up * math.cos(al) + right * math.sin(al)
        L = (R - r0) * (1 - pendek * f * f)
        w = 2 * (r0 + 0.66 * L) * math.sin(pitch / 2) * 1.3
        (m if k % 2 == 0 else m2).leaf(c + d * r0 - nor * (0.006 * (k % 2)), d, -nor, L, w, nu=3, nv=7, bend=0.03, cup=0.05, tip=0.7, base=0.45)
    l = Mesh('kerah_kipas_lis', mat_lis, ('bone', 'chest'), tris=48, prio=1.4)
    Rm = np.stack([right, up, -nor], axis=1)
    l.ellipsoid(c + up * (r0 + 0.004) + nor * 0.004, r0 * 1.25, r0 * 0.8, 0.009, nu=8, nv=4, R=Rm)
    zk = B.zc - B.b
    info = dict(c=c, R=R, amax=amax, z_puncak=float(c[2] + up[2] * R), celah_kepala=float(zk - (c[2] + up[2] * (B.yc - y0) / up[1])))
    print(f'   kerah_kipas: pangkal y {y0:.3f} z {zb:.3f} · R {R:.3f} · amax {math.degrees(amax):.1f}° · z puncak {info["z_puncak"]:.3f} · celah ke belakang kepala di yc {info["celah_kepala"] * 100:.1f} cm · yc {B.yc:.3f} top {B.top:.3f}')
    return [m, m2, l], info


def jamang_filigri(B, mat, bawah, tinggi=0.022, puncak=0.043, lebar=0.36, th=1.05, t=0.023, kulit=0.004, tebal=0.004, condong=0.004, nt=29, nr=5, tris=None, name='jamang_filigri'):
    """jamang filigri perak (Perak Kotagede G3, desain sendiri): pelat dahi di luar dinding TEGAK kopiah (jamang_ukir mengikuti kubah
    tengkorak → puncaknya tenggelam di dinding kopiah, bangun a2): garis dasar = cincin kepala di y `bawah` (cangkang t), tiap baris naik
    lurus (x, z tetap) + condong keluar `condong` m di puncak; tepi atas satu puncak tumpul di tengah (+puncak, setengah lebar `lebar`
    rad), dari pelipis ke pelipis (|θ| ≤ th). Kaku ke kepala."""
    ths = np.linspace(-th, th, nt)
    up = bawah + tinggi + puncak * np.clip(1 - np.abs(ths) / lebar, 0, 1) ** 1.3 - 0.006 * (np.abs(ths) / th) ** 2
    yb = np.full(nt, bawah)
    f0 = _cincin_kepala(B, ths, yb, t + tebal, kulit=kulit, t0=t); b0 = _cincin_kepala(B, ths, yb, t, kulit=kulit, t0=t + tebal)
    o = f0 - b0; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    F = np.zeros((nr, nt, 3)); Bk = np.zeros_like(F)
    for k in range(nr):
        f = k / (nr - 1)
        F[k] = f0 + o * condong * f; F[k, :, 1] = bawah + (up - bawah) * f
        Bk[k] = b0 + o * condong * f; Bk[k, :, 1] = F[k, :, 1]
    m = Mesh(name, mat, ('bone', 'head'), tris=tris, prio=1.6)   # name: juga lis kopiah keliling (th ≈ π, puncak 0)
    _kisi_tebal(m, F, Bk, np.ones((nr - 1, nt - 1), dtype=bool), dalam=True)
    return [m]


def bros_filigri(B, mat, mat2, x=0.088, y=1.365, r=0.021, kelopak=6, lift=0.004):
    """bros filigri 3D di dada kiri (Perak Kotagede G3): bonggol lonjong + `kelopak` daun kecil memancar di bidang dada, dua nada.
    → (daftar mesh, titik gantung rantai)"""
    hit, nn = B.ray((x, y, 0.5), (0, 0, -1), 0.8)
    if hit is None:
        hit, nn = np.array([x, y, 0.12]), np.array([0.0, 0.0, 1.0])
    nn = nrm(np.asarray(nn, dtype=np.float64)); nn = nn if nn[2] > 0 else -nn
    c = hit + nn * lift
    ex = nrm(np.cross([0.0, 1.0, 0.0], nn)); ey = np.cross(nn, ex)
    Rm = np.stack([ex, ey, nn], axis=1)
    m = Mesh('bros', mat, ('skin',), tris=110, prio=1.6)
    m.ellipsoid(c + nn * 0.002, r * 0.5, r * 0.62, 0.006, nu=8, nv=4, R=Rm)
    k = Mesh('bros_kelopak', mat2, ('skin',), tris=96, prio=1.6)
    for i in range(kelopak):
        t = (i + 0.5) / kelopak * 2 * math.pi
        d = ex * math.sin(t) + ey * math.cos(t)
        k.leaf(c + d * r * 0.3 + nn * 0.001, d, nn, r * (1.25 if i % 2 == 0 else 0.95), r * 0.62, nu=3, nv=4, bend=-0.12, cup=0.0)
    return [m, k], c - ey * r * 0.9


def rantai_saku(B, mat, mat2, a, b=(0.118, 1.135), turun=0.045, r=0.0028, lift=0.006, n=15, kancing=(1.10, 1.30, 4)):
    """rantai saku perak (Perak Kotagede G3): dari titik a (bawah bros) melengkung turun ke saku jas b = (x, y), merapat ke dada (lift),
    butir kecil dua nada di tiap ruas ketiga; + kancing perak di tengah depan (kancing = (y0, y1, jumlah))."""
    a = np.asarray(a, dtype=np.float64)
    hb, _n = B.ray((b[0], b[1], 0.5), (0, 0, -1), 0.8)
    hb = hb if hb is not None else np.array([b[0], b[1], 0.12])
    ts = np.linspace(0, 1, n)
    raw = a[None] * (1 - ts)[:, None] + hb[None] * ts[:, None]
    raw[:, 1] -= turun * np.sin(math.pi * ts) ** 0.9 * (1 - 0.35 * ts)
    raw[:, 2] += 0.05
    on = []
    for q in raw:
        h, _nn = B.ray((q[0], q[1], 0.5), (0, 0, -1), 0.8)
        on.append((h if h is not None else q) + np.array([0, 0, lift]))
    on = np.array(on); on[0] = a + np.array([0, 0, 0.002])
    m = Mesh('rantai_saku', mat, ('skin',), tris=110, prio=1.6)
    m.tube(on, r, n=5, caps=True)
    k = Mesh('rantai_saku_butir', mat2, ('skin',), tris=70, prio=1.6)
    for i in range(2, n - 1, 3):
        k.ellipsoid(on[i], r * 2.1, r * 2.1, r * 2.1, nu=6, nv=4)
    k.ellipsoid(on[-1] + np.array([0, -0.004, 0.001]), 0.009, 0.011, 0.004, nu=8, nv=4)   # jepit di bibir saku
    bt = Mesh('kancing', mat, ('skin',), tris=96, prio=1.6)
    for y in np.linspace(kancing[0], kancing[1], kancing[2]):
        h, _nn = B.ray((0.0, y, 0.5), (0, 0, -1), 0.8)
        if h is not None:
            bt.ellipsoid(h + np.array([0, 0, 0.004]), 0.008, 0.008, 0.004, nu=8, nv=4)
    return [m, k, bt]


# ============================================================ PENJAGA KAWAH (G3) ============================================================
def tudung_kawah(B, mat, y0=1.44, lift=0.004, nt=40, nr=24, tris=460):
    """tudung tahan panas (Penjaga Kawah G3, desain sendiri): cangkang di atas permukaan terluar kepala, leher, dan pangkal bahu/dada
    (sinar dari luar ke sumbu kepala, + lift) dari ubun-ubun sampai y0 — mantel pendek di atas kerah baju. Menutup SEMUA kulit kepala &
    leher (izin hijau Kawah: tidak ada; kulit kepala di bawahnya dibuang skin_cut). Tonjolan hidung/telinga diratakan (maks dengan rata-rata
    keliling). Bobot dada → kepala seperti kulit leher."""
    ye, ze = eye_center(B)
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    ys = np.linspace(B.top - 0.01, y0, nr)
    zx = B.zc - 0.01
    r = np.zeros((nr, nt))
    for i, y in enumerate(ys):
        rmax = 0.10 if y < 1.47 else (0.072 if y < 1.56 else (0.105 if y < ye - 0.10 else None))   # a1: E4 tudung 10 verteks ≤ 6 cm dari lekuk popor → leher sempit
        ring = _outer_ring(B, y, th, axis=(0.0, zx), r0=0.3, rmax=rmax, lift=0.0)
        r[i] = np.hypot(ring[:, 0], ring[:, 2] - zx)
        if y >= ye - 0.10:
            for _ in range(3):
                r[i] = np.maximum(r[i], (np.roll(r[i], 1) + r[i] + np.roll(r[i], -1)) / 3)
    r += lift
    rows = np.stack([r * np.sin(th)[None], np.repeat(ys[:, None], nt, axis=1), zx + r * np.cos(th)[None]], axis=-1)
    top = np.tile(np.array([0.0, B.top + lift, B.zc]), (1, nt, 1))
    m = Mesh('tudung', mat, ('fn', neck_head_w(1.55, 1.66)), tris=tris, prio=1.1)
    m.grid(np.concatenate([top, rows], axis=0), wrap=True)
    return [m]


def helm_tepi(B, mat, mat_bawah, mat_pita, t=0.027, garis=0.034, lebar=(0.046, 0.040, 0.054), turun=0.010, tebal=0.006, rusuk=0.006, pita=0.020,
              dalam=0.007, nt=40, tris=(620, 300, 110, 90)):
    """helm pengaman bertepi penuh (Penjaga Kawah G3, turunan helm_m1/topi_ranger; desain sendiri): kubah mengikuti tengkorak + t dengan
    rusuk membujur depan-belakang (helm tambang, bukan kubah polos), tepi keliling selebar lebar = (depan, samping, belakang) yang turun
    `turun` di bibirnya, muka bawah tepi = mat_bawah, pita (tali lampu) di pangkal kubah, cincin dalam menutup celah helm ↔ tudung.
    §5.8: tepi ≤ 0,19 m dari sumbu kepala (dicatat di log). → (daftar Mesh, info: rows kubah, th, base, outer, o)"""
    brim = lambda a: B.yc + garis + 0.004 * np.cos(a)
    rows, th = B.skull_shell(t, brim, nt=nt, nr=10)
    yb = rows[-1, :, 1].copy()
    rows = _angkat_kulit(B, rows, t - 0.004); rows[-1, :, 1] = yb
    c0 = np.array([0.0, B.yc, B.zc])
    d = rows - c0; d /= np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-9)
    f = np.linspace(0, 1, len(rows))[:, None]
    rows = rows + d * (rusuk * np.exp(-(rows[..., 0] / 0.017) ** 2) * sstep(0.0, 0.25, f) * (1 - sstep(0.85, 1.0, f)))[..., None]
    rows[0] = rows[0].mean(axis=0)
    m = Mesh('helm', mat, ('bone', 'head'), tris=tris[0], prio=1.4)
    m.grid(rows, wrap=True)
    base = rows[-1]; ctr = np.array([0.0, 0.0, B.zc]); c = np.cos(th)
    o = base - ctr; o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
    w = lebar[1] + (lebar[0] - lebar[1]) * np.clip(c, 0, 1) ** 1.2 + (lebar[2] - lebar[1]) * np.clip(-c, 0, 1) ** 1.2
    inner = base - o * 0.003
    outer = base + o * w[:, None]; outer[:, 1] -= turun
    mid = 0.5 * (inner + outer); mid[:, 1] += 0.002
    rmax = float(np.max(np.hypot(outer[:, 0], outer[:, 2] - B.zc)))
    C3.log(f'   helm tepi: tepi maks {rmax:.3f} m dari sumbu kepala (§5.8 ≤ 0,19), pangkal y {float(yb.mean()):.3f}, puncak y {float(rows[0, 0, 1]):.3f}')
    e = Mesh('helm_tepi', mat, ('bone', 'head'), tris=tris[1], prio=1.4)
    e.grid(np.stack([outer, mid, inner]), wrap=True)
    dn = np.array([0.0, -tebal, 0.0])
    e.grid(np.stack([outer + dn, outer]), wrap=True)
    eb = Mesh('helm_bawah', mat_bawah, ('bone', 'head'), tris=tris[1] // 2, prio=1.2)
    eb.grid(np.stack([inner + dn, mid + dn, outer + dn]), wrap=True)
    hgt = float(np.linalg.norm(rows[-2] - rows[-1], axis=1).mean())
    lo = rows[-1] + o * 0.003 + np.array([0.0, 0.001, 0.0])
    hi_ = rows[-1] + (rows[-2] - rows[-1]) * min(1.0, pita / max(hgt, 1e-3)) + o * 0.003
    pb = Mesh('helm_pita', mat_pita, ('bone', 'head'), tris=tris[2], prio=1.3)
    pb.grid(np.stack([hi_, 0.5 * (lo + hi_) + o * 0.001, lo]), wrap=True)
    q0 = inner + dn
    qi = _angkat_kulit(B, c0 + (q0 - c0) * 0.5, dalam)
    ib = Mesh('helm_dalam', mat_pita, ('bone', 'head'), tris=tris[3], prio=1.1)
    ib.grid(np.stack([qi, q0]), wrap=True)
    return [m, e, eb, pb, ib], dict(rows=rows, th=th, base=base, outer=outer, o=o, tebal=tebal)


def lampu_kepala(B, mat_rumah, mat_lensa, info, naik=2, uk=(0.021, 0.017, 0.012), lensa=0.014):
    """lampu kepala di depan kubah helm_tepi (di atas pita): rumah kotak gelap + lensa bulat biru muda menghadap depan. Kaku ke kepala."""
    rows, th = info['rows'], info['th']
    k = np.argsort(np.abs(th))[:2]
    p = rows[-1 - naik, k].mean(axis=0)
    n = p - np.array([0.0, B.yc, B.zc]); n[0] = 0.0; n = nrm(n)
    up = np.array([0.0, n[2], -n[1]]); x = np.array([1.0, 0.0, 0.0])
    h = Mesh('lampu', mat_rumah, ('bone', 'head'), tris=60, prio=1.5)
    h.box(p + n * uk[2] * 0.8, x * uk[0], up * uk[1], n * uk[2], taper=0.86)
    l = Mesh('lampu_lensa', mat_lensa, ('bone', 'head'), tris=50, prio=1.7)
    l.ellipsoid(p + n * (uk[2] * 1.8), lensa, lensa, 0.005, nu=10, nv=4, R=np.stack([x, up, n], axis=1))
    return [h, l]


def visor_muka(B, mat_kaca, mat_bingkai, info, th=1.30, bawah=-0.135, jarak=0.020, masuk=0.10, lengkung=0.045, nt=17, nr=7, r_bingkai=0.0045, tris=(150, 170)):
    """pelindung muka penuh (Penjaga Kawah G3, desain sendiri): perisai kaca melengkung dari bawah tepi helm sampai bawah dagu (mata +
    bawah), ±th rad memeluk pipi, mengikuti jari-jari terluar muka (maks atas tinggi, dihaluskan) + jarak, tepi bawah masuk `masuk` (porsi)
    ke arah dagu; bingkai gelap keliling + dua engsel di pelipis. Kaku ke kepala. Kisi: baris atas → bawah, kolom kanan → kiri (q u, v)."""
    ye, ze = eye_center(B)
    y_top = float(info['base'][:, 1].min()) - 0.004; y_bot = ye + bawah
    t0 = np.linspace(-th, th, 61)
    r = _muka_kepala(B, t0, np.linspace(y_bot + 0.02, y_top, 8)).max(axis=0)
    for _ in range(6):
        r = np.maximum(r, np.convolve(np.pad(r, 2, mode='edge'), np.ones(5) / 5, mode='valid'))
    cols = np.linspace(-th, th, nt)
    rc = np.interp(cols, t0, r) + jarak
    F = np.zeros((nr, nt, 3))
    yb_ = y_bot + lengkung * np.abs(cols / th) ** 2.2          # a1: kotak gelap 'persegi 0,89' → tepi bawah melengkung (sisi lebih pendek)
    for i in range(nr):
        f = i / (nr - 1)
        rr = rc * (1.0 - masuk * f ** 2)
        F[i, :, 0] = rr * np.sin(cols); F[i, :, 1] = y_top + (yb_ - y_top) * f; F[i, :, 2] = B.zc + rr * np.cos(cols)
    C3.log(f'   visor muka: y {y_bot:.3f}…{y_top:.3f}, jari-jari depan {float(rc[nt // 2]):.3f} m, samping {float(rc[0]):.3f} m')
    m = Mesh('visor', mat_kaca, ('bone', 'head'), tris=tris[0], prio=1.6)
    m.grid(F)
    b = Mesh('visor_bingkai', mat_bingkai, ('bone', 'head'), tris=tris[1], prio=1.3)
    loop = np.concatenate([F[0, :], F[1:, -1], F[-1, -2::-1], F[-2:0:-1, 0], F[:1, 0]])
    b.tube(loop, r_bingkai, n=5, caps=False)
    for p in (F[0, 0], F[0, -1]):
        b.ellipsoid(p + np.array([0.0, -0.012, 0.0]), 0.011, 0.011, 0.011, nu=8, nv=5)
    return [m, b]


def tirai_tengkuk(B, mat, mat_kelim, info, th0=1.0, y1=1.50, lift=0.016, sempit=0.5, bulat=0.05, nrow=8, ncol=11, kelim=0.3, pegas=None, tris=(220, 90)):
    """tirai tengkuk helm (Penjaga Kawah G3; aturan 15 arahan G3): kain dari bawah tepi belakang helm sampai y1, MENYEMPIT ke bawah (setengah
    sudut th0 → th0·(1 − sempit)), ujung bawah membulat (sisi lebih pendek `bulat` m), kelim kontras di sisi & bawah. Mengikuti permukaan
    terluar tengkuk/bahu + lift; satu rantai pegas × 2 ruas (induk kepala)."""
    base = info['base']; th = info['th']
    y_top = float(base[:, 1].min()) - 0.006
    r_top = float(np.hypot(base[:, 0], base[:, 2] - B.zc)[np.argmin(np.cos(th))]) - 0.006
    zx = B.zc - 0.01
    ye, ze = eye_center(B)
    s = np.linspace(-1, 1, ncol)
    P = np.zeros((nrow, ncol, 3))
    for i in range(nrow):
        f = i / (nrow - 1)
        for j, sj in enumerate(s):
            y = y_top + ((y1 + bulat * sj * sj) - y_top) * f
            a = math.pi + sj * th0 * (1 - sempit * f)
            rmax = 0.135 if y < 1.47 else (0.115 if y < 1.53 else (0.105 if y < ye - 0.10 else None))
            q = _outer_ring(B, y, [a], axis=(0.0, zx), r0=0.3, rmax=rmax, lift=0.0)[0]
            rs = float(np.hypot(q[0], q[2] - zx)) + lift
            rr = rs + max(0.0, r_top - rs) * (1 - sstep(0.0, 0.5, f))
            P[i, j] = (rr * math.sin(a), y, zx + rr * math.cos(a))
    for _ in range(2):   # haluskan sepanjang baris (lipatan lembut, bukan tangga)
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    mid = ncol // 2
    pts = [P[0, mid], P[nrow // 2, mid], P[-1, mid]]
    j0, wf = gantung(B, 'tirai', 'head', pts, base=0.2, **(pegas or dict(stiff=28, damp=4.5, grav=0.45, slack=0.03, limit=22)))
    m = Mesh('tirai', mat, ('fn', wf), tris=tris[0], prio=1.2, seams=True)
    m.grid(P)
    # kelim: lajur di sisi kiri, bawah, sisi kanan (0,3 sel), 1,5 mm di luar kain
    def lajur(E, I):
        o = E - np.array([0.0, 0.0, zx]); o[:, 1] = 0; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        return np.stack([E + o * 0.0015, E + (I - E) * kelim + o * 0.0015])
    E = np.concatenate([P[:, 0], P[-1, 1:-1], P[::-1, -1]]); I = np.concatenate([P[:, 1], P[-2, 1:-1], P[::-1, -2]])
    k = Mesh('tirai_kelim', mat_kelim, ('fn', wf), tris=tris[1], prio=1.2)
    k.grid(lajur(E, I))
    return [m, k]


def tabung_gas(B, mat, mat2, mat_katup, mat_tali, y=1.085, r=0.050, hw=0.135, celah=0.006, sabuk_y=1.03, tris=(300, 110, 90, 110)):
    """tabung gas MENDATAR di pinggang belakang (Penjaga Kawah G3, turunan matras; desain sendiri, bukan tabung selam: mendatar, kobalt):
    badan silinder (mat) + tutup kubah di ujung kanan & bahu di ujung kiri (mat2, nada kedua) + leher & katup roda (mat_katup) di ujung kiri
    + dua tali melingkar dan dua tali turun ke sabuk (mat_tali). Kaku (bobot badan di tinggi y)."""
    out = []
    zs = [B.ray((x, y, -0.6), (0, 0, 1), 1.0)[0] for x in (-0.09, -0.045, 0.0, 0.045, 0.09)]
    zb = min(z[2] for z in zs if z is not None) if any(z is not None for z in zs) else -0.12
    c = np.array([0.0, y, zb - celah - r]); X = np.array([1.0, 0.0, 0.0])
    ws = ('near', (0.0, y, zb))
    t = Mesh('tabung_gas', mat, ws, tris=tris[0], prio=1.3)
    t.tube([c + X * x for x in (-hw + 0.024, -hw + 0.07, 0.0, hw - 0.075, hw - 0.032)], r, n=14, caps=False)
    out.append(t)
    k = Mesh('tabung_gas_tutup', mat2, ws, tris=tris[1], prio=1.3)
    k.tube([c + X * x for x in (-hw, -hw + 0.006, -hw + 0.014, -hw + 0.024)], [r * 0.35, r * 0.72, r * 0.94, r * 1.005], n=14, caps=True)
    k.tube([c + X * x for x in (hw - 0.032, hw - 0.021, hw - 0.011, hw - 0.004)], [r * 1.005, r * 0.92, r * 0.66, r * 0.36], n=14, caps=True)
    out.append(k)
    v = Mesh('tabung_gas_katup', mat_katup, ws, tris=tris[2], prio=1.4)
    e = c + X * (hw - 0.006)
    v.tube([e, e + X * 0.022], 0.013, n=8, caps=True)
    a = np.arange(9) / 8 * 2 * math.pi
    v.tube(e + X * 0.03 + np.stack([np.zeros(9), 0.019 * np.cos(a), 0.019 * np.sin(a)], axis=1), 0.0045, n=5, caps=False, up=(1, 0, 0))
    v.tube([e + X * 0.03 + np.array([0.0, 0.019, 0.0]), e + X * 0.03 - np.array([0.0, 0.019, 0.0])], 0.0035, n=4, caps=False, up=(1, 0, 0))
    out.append(v)
    s = Mesh('tabung_gas_tali', mat_tali, ws, tris=tris[3], prio=1.1)
    a = np.arange(14) / 14 * 2 * math.pi
    for x in (-0.06, 0.06):
        ring = c + np.stack([np.full(14, x), (r + 0.003) * np.sin(a), (r + 0.003) * np.cos(a)], axis=1)
        s.grid(np.stack([ring + X * 0.010, ring - X * 0.010]), wrap=True)
        zt = c[2] + r * 0.55
        s.grid(np.array([[[x - 0.010, y - r * 0.8, zt - 0.004], [x + 0.010, y - r * 0.8, zt - 0.004]],
                         [[x - 0.010, sabuk_y - 0.012, zb - 0.012], [x + 0.010, sabuk_y - 0.012, zb - 0.012]]]))
    out.append(s)
    C3.log(f'   tabung gas: sumbu z {c[2]:.3f}, muka belakang z {c[2] - r:.3f} (punggung {zb:.3f})')
    return out


def gulungan_selang(B, mat, mat_ikat, mat_nozel, mat_nozel2, pusat=(0.015, 1.325), R=(0.110, 0.058), lilit=3, r=0.0105, celah=0.002, ikat=(90.0, 270.0), pipih=0.5,
                    nozel=0.085, turun=0.045, pegas=None, tris=(420, 70, 90)):
    """gulungan selang (Penjaga Kawah G3, desain sendiri) di punggung atas: spiral datar `lilit` lilit (jari-jari R[0] → R[1]) pada BIDANG
    yang dicocokkan ke permukaan punggung di bawahnya (kuadrat terkecil atas sinar dari belakang; a1: di atas pelat dudukan datar gulungan
    melayang 3–6 cm) + celah, diikat tali gelap melintang di sudut `ikat` (derajat; atas & bawah = terikat, bukan jari-jari roda); ujung
    luar turun `turun` m lalu nozel logam dua nada sepanjang `nozel` berayun (satu rantai pegas × 2 ruas, induk dada). Kaku ke dada.
    §2.2 E10: |x| ≤ 0,14 di y 1,2–1,35."""
    out = []
    def zr(x, y):
        hit, _n = B.ray((x, y, -0.6), (0, 0, 1), 1.0)
        return hit[2] if hit is not None else np.nan
    n = lilit * 22 + 1
    sj = np.linspace(0, lilit * 2 * math.pi, n)
    rad = R[0] + (R[1] - R[0]) * sj / sj[-1]
    px = pusat[0] + rad * np.cos(math.pi - sj); py = pusat[1] + rad * np.sin(math.pi - sj)
    # a3: bidang datar di punggung melengkung → tempel diam 0,96/1,73 (m1) · 1,47/1,88 (f1) → tiap titik jalur mengikuti permukaan punggung
    # (sinar dari belakang, dihaluskan sepanjang jalur dan antar-lilit), selang PIPIH (tebal × pipih) + bobot permukaan terdekat
    pz = np.array([zr(x, y) for x, y in zip(px, py)])
    pz = np.where(np.isnan(pz), np.nanmin(pz), pz)
    for _ in range(3):
        pz = np.minimum(pz, np.convolve(np.pad(pz, 2, mode='edge'), np.ones(5) / 5, mode='valid'))
    off = celah + r * pipih
    path = np.stack([px, py, pz - off], axis=1)
    co = np.array([float(np.mean(pz)) - off, 0.0, 0.0]); nb = np.array([0.0, 0.0, -1.0])
    zat = lambda x, y: (lambda z: (float(np.mean(pz)) if np.isnan(z) else z) - off)(zr(x, y))
    ws = ('fn', surface_w(B, 'all', 3, lengan=False))
    h = Mesh('selang', mat, ws, tris=tris[0], prio=1.3)
    h.tube(path, r, n=7, caps=True, up=(0, 0, 1))
    for k in range(len(h.P)):
        Pk = h.P[k]; i = np.argmin(np.linalg.norm(Pk[:, None, :2] - path[None, :, :2], axis=2), axis=1)
        Pk[:, 2] = path[i, 2] + (Pk[:, 2] - path[i, 2]) * pipih
    out.append(h)
    ik = Mesh('selang_ikat', mat_ikat, ws, tris=tris[1], prio=1.1)
    rm = 0.5 * (R[0] + R[1]); hr = 0.5 * (R[0] - R[1]) + r + 0.004
    for ad in ikat:
        a = math.radians(ad)
        dr = np.array([math.cos(a), math.sin(a), 0.0]); dt = np.array([-math.sin(a), math.cos(a), 0.0])
        cc = np.array([pusat[0] + rm * dr[0], pusat[1] + rm * dr[1], 0.0]); cc[2] = zat(cc[0], cc[1])
        dr[2] = co[1] * dr[0] + co[2] * dr[1]; dt[2] = co[1] * dt[0] + co[2] * dt[1]
        ik.box(cc + nb * 0.002, dr * hr, dt * 0.010, nb * (r * pipih + 0.004))
    out.append(ik)
    p0 = path[0]; p1 = p0 + np.array([0.0, -turun, -0.004]); p2 = p1 + np.array([0.0, -nozel, -0.004])
    j0, wf = gantung(B, 'nozel', 'chest', [p0, p1, p2], base=0.2, **(pegas or dict(stiff=24, damp=4.5, grav=0.5, slack=0.03, limit=28)))
    g = Mesh('selang_ujung', mat, ('fn', wf), tris=40, prio=1.2)
    g.tube([p0, p1], r, n=7, caps=False)
    out.append(g)
    nz = Mesh('nozel', mat_nozel, ('fn', wf), tris=tris[2], prio=1.4)
    d = nrm(p2 - p1)
    nz.tube([p1 - d * 0.004, p1 + d * 0.012, p1 + d * 0.03, p1 + d * (nozel - 0.012), p2], [r * 1.25, r * 1.25, r * 0.95, r * 0.62, r * 0.78], n=8, caps=True)
    out.append(nz)
    n2 = Mesh('nozel_cincin', mat_nozel2, ('fn', wf), tris=30, prio=1.4)
    n2.tube([p1 + d * 0.012, p1 + d * 0.03], r * 1.32, n=8, caps=True)
    out.append(n2)
    C3.log(f'   gulungan selang: pusat ({pusat[0]:.3f}, {pusat[1]:.3f}, {co[0]:.3f}), miring x {co[1]:.3f} y {co[2]:.3f}, x {pusat[0] - R[0] - r:.3f}…{pusat[0] + R[0] + r:.3f}, nozel sampai y {p2[1]:.3f}')
    return out


def kantong_belerang(B, mat, mat_tali, sudut=-2.2, y=1.0, uk=(0.040, 0.045, 0.032), celah=0.006, sabuk_y=1.03, tris=(240, 60)):
    """kantong jaring berisi bongkah belerang (Penjaga Kawah G3; aturan 16: jaring tampak) di sabuk kanan-belakang: badan membulat berbenjol
    (bahan `jaring`: bongkah kuning di balik jaring tali gelap), leher serut + tali gelap ke sabuk. Kaku (bobot badan di tinggi y)."""
    o = np.array([math.sin(sudut), 0.0, math.cos(sudut)])
    zc_, R_, th_ = B.hull(np.array([y]), nb=64)
    hit, _n = B.ray(np.array([0.0, y, zc_[0]]) + o * 0.5, -o, 0.6)
    s0 = hit if hit is not None else np.array([0.0, y, zc_[0]]) + o * 0.15
    sd = np.cross([0.0, 1.0, 0.0], o)
    c = s0 + o * (celah + uk[2])
    S, u, v = _superelips(18, 11, 2.6)
    U, V = np.meshgrid(u, v)
    benjol = 1.0 + 0.10 * np.sin(3 * U + 0.7) * np.cos(2.5 * V) + 0.07 * np.sin(5 * U - 1.1) * np.sin(4 * V + 0.4)
    ciut = 1.0 - 0.45 * sstep(0.45, 1.0, np.sin(V))            # menyempit ke leher serut di atas
    P = c + (S[..., 0:1] * sd * uk[0] + S[..., 2:3] * o * uk[2]) * (benjol * ciut)[..., None] + S[..., 1:2] * np.array([0.0, 1.0, 0.0]) * uk[1]
    ws = ('near', (float(c[0]), y, float(c[2])))
    m = Mesh('kantong', mat, ws, tris=tris[0], prio=1.4)
    m.grid(P[::-1], wrap=True)
    t = Mesh('kantong_tali', mat_tali, ws, tris=tris[1], prio=1.2)
    top = c + np.array([0.0, uk[1] * 0.95, 0.0])
    a = np.arange(9) / 8 * 2 * math.pi
    t.tube(top + np.stack([0.016 * np.cos(a)[:, None] * sd, 0.016 * np.sin(a)[:, None] * o]).sum(axis=0), 0.004, n=5, caps=False)
    a1 = np.array([s0[0], sabuk_y, s0[2]]) + o * 0.016
    t.tube([top, 0.5 * (top + a1) + o * 0.004, a1], 0.0035, n=5, caps=False)
    C3.log(f'   kantong belerang: pusat ({c[0]:.3f}, {c[1]:.3f}, {c[2]:.3f})')
    return [m, t]


# ============================================================ SAUDAGAR REMPAH (G3) ============================================================
def tanjak(B, mat, mat_lapis, mat_simpul, t=0.012, kulit=0.018, depan=0.028, samping=0.012, belakang=-0.030, rata=0.088, turun=0.018, puncak=0.085,
           puncak_th=0.75, lebar=0.42, condong=0.012, tebal=0.005, datar=None, tris=(600, 420, 260, 80)):
    """tanjak (Saudagar Rempah G3, desain sendiri, polos tanpa lambang §2.7): dinding kain yang naik ke SATU pucuk runcing miring di
    depan-kiri (sudut puncak_th) + tutup kain berlipit yang menyambung tepi dinding ke ubun-ubun + lilitan luar serong (nada kedua) + simpul
    pipih di belakang-kanan. Tepi atas = yc + rata (− turun di belakang), TIDAK mengikuti garis tepi bawah: tepi yang naik di kedua sisi dan
    mangkuk terbuka terbaca "topi bajak laut/telinga kucing" dari belakang (baca buta final). Kaku ke kepala. q dinding/lilitan =
    (keliling 0..1, 0 bawah .. 1 atas)."""
    nt = 48
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    c = np.cos(th)
    y0 = B.yc + np.where(c >= 0, samping + (depan - samping) * np.clip(c, 0, 1) ** 1.2, samping + (belakang - samping) * np.clip(-c, 0, 1) ** 1.6)
    brim = lambda a: np.interp(a, th, y0, period=2 * math.pi)
    rows, _ = tutup_kepala(B, t, brim, nt=nt, nr=9, datar=datar, kulit=kulit)
    Pb = _cincin_kepala(B, th, np.maximum(y0, B.yc + 0.004), t, kulit, t)
    d = np.stack([Pb[:, 0], np.zeros(nt), Pb[:, 2] - B.zc], axis=1); d /= np.linalg.norm(d, axis=1, keepdims=True)
    dth = np.abs(np.angle(np.exp(1j * (th - puncak_th))))
    pk = np.exp(-dth / lebar)
    h = B.yc + rata - turun * np.clip(-c, 0, 1) ** 2 + puncak * pk - y0
    uq = (th + math.pi) / (2 * math.pi)
    # tutup: dari tepi atas dinding ke ubun-ubun, selalu ≥ 4 mm di atas kubah pas-kepala (rows); lipit serong halus
    ya = float(rows[0, 0, 1]) + 0.008; gr = np.array([0.0, 0.1, 0.25, 0.42, 0.6, 0.8, 1.0])   # 576 segitiga; tris di bawah itu = titik pusat termakan decimate (lubang)
    atas = np.zeros((len(gr), nt, 3)); rr = np.hypot(rows[:, :, 0], rows[:, :, 2] - B.zc)
    for i, e in enumerate(gr):
        Q = (Pb + d * (0.003 + 0.6 * tebal + condong * pk)[:, None]) * (1 - e) + np.array([0.0, 0.0, B.zc]) * e
        y = ya + (y0 + h - ya) * (1 - e) ** 2 + 0.004 * np.sin(5 * th + 5 * e) * 6.75 * e * (1 - e) ** 2
        for j in range(nt):
            urut = np.argsort(rr[:, j]); r_ = math.hypot(Q[j, 0], Q[j, 2] - B.zc)
            if 0 < i and r_ <= rr[:, j].max():
                y[j] = max(y[j], float(np.interp(r_, rr[urut, j], rows[urut, j, 1])) + 0.004)
        Q[:, 1] = y if i < len(gr) - 1 else y.max()
        atas[i] = Q
    k = Mesh('tanjak', mat, ('bone', 'head'), tris=tris[0], prio=1.4)
    k.grid(atas, wrap=True, q=np.stack(np.broadcast_arrays(uq[None], np.full((len(gr), 1), 0.5)), axis=2))

    def dinding(nama, m_, prof, hh, jt):
        ring = np.zeros((len(prof), nt, 3)); q = np.zeros((len(prof), nt, 2))
        for i, (f, off) in enumerate(prof):
            ring[i] = Pb + d * (off + condong * pk * f * f)[:, None]
            ring[i, :, 1] = y0 + hh * f
            q[i, :, 0] = uq; q[i, :, 1] = f
        w = Mesh(nama, m_, ('bone', 'head'), tris=jt, prio=1.5)
        w.grid(ring, wrap=True, q=q)
        return w
    o0 = 0.003
    w = dinding('tanjak_dinding', mat, ((-0.02, o0 - 0.004), (-0.02, o0 + tebal), (0.33, o0 + tebal), (0.66, o0 + tebal), (1.0, o0 + tebal), (1.0, o0), (0.4, o0)), h, tris[1])
    h2 = 0.032 + 0.016 * np.sin(th + 0.5)                       # tepi atas serong: lilitan kain, bukan cincin
    l = dinding('tanjak_lilit', mat_lapis, ((-0.08, o0), (-0.08, o0 + tebal + 0.005), (0.5, o0 + tebal + 0.006), (1.0, o0 + tebal + 0.004), (1.0, o0 + tebal - 0.001)), h2, tris[2])
    j = int(np.argmin(np.abs(np.angle(np.exp(1j * (th + 2.5))))))
    p = Pb[j] + d[j] * 0.016; p[1] = y0[j] + 0.016
    tg = nrm(np.cross([0.0, 1.0, 0.0], d[j])); R = np.stack([tg, [0.0, 1.0, 0.0], d[j]], axis=1)
    s = Mesh('tanjak_simpul', mat_simpul, ('bone', 'head'), tris=tris[3], prio=1.4)
    s.ellipsoid(p, 0.026, 0.018, 0.010, nu=10, nv=5, R=R)
    s.leaf(p, -tg * 0.6 + np.array([0.0, -0.8, 0.0]), d[j], 0.06, 0.032, nu=3, nv=4, bend=0.1)
    C3.log(f'   tanjak: pucuk y {float((y0 + h).max()):.3f}, jari-jari maks {float(np.hypot(Pb[:, 0], Pb[:, 2] - B.zc).max()) + condong + tebal:.3f}')
    return [k, w, l, s]


def ekor_rompi(B, mat, mat_lis, y0=1.06, y1=0.72, buka=0.42, buka_bawah=0.75, off=(0.012, 0.045), lis=0.018, nb=40, nr=8, n=6, tris=(620, 180)):
    """bagian bawah rompi panjang (Saudagar Rempah G3): kain terbuka di depan (setengah sudut buka → buka_bawah rad ke kelim) dari bawah
    sabuk sampai y1, melebar ke bawah (off atas → bawah); n rantai pegas × 1 ruas kaku mengikuti paha (pelajaran Penari Piring/Perak: satu
    ruas = kapsul paha lulus); lis kontras di tepi belahan & kelim. q = (lintas 0..1, turun 0..1)."""
    ys = np.linspace(y0, y1, nr)
    zc, R, th = B.hull(ys, nb=64)
    f = np.linspace(0, 1, nr)
    Rd = drape_radii(R, off[0], taper=0.995) + (off[1] - off[0]) * f[:, None] ** 1.3
    u = np.linspace(0, 1, nb); P = np.zeros((nr, nb, 3)); q = np.zeros((nr, nb, 2))
    for k in range(nr):
        tb = buka + (buka_bawah - buka) * f[k]
        a = tb + (2 * math.pi - 2 * tb) * u
        r = np.interp(np.angle(np.exp(1j * a)), th, Rd[k], period=2 * math.pi)
        P[k] = np.stack([r * np.sin(a), np.full(nb, ys[k]), zc[k] + r * np.cos(a)], axis=1)
        q[k] = np.stack([u, np.full(nb, f[k])], axis=1)
    wf = skirt_rig(B, 'rompi', [0.95, y1 + 0.01], ('thigh',), n=n, off=0.035)
    B.rompi_wf = wf                                              # ujung sabuk memakai pegas yang sama (a1: rantai sendiri 10,9 cm di kapsul paha)
    m = Mesh('rompi_ekor', mat, ('fn', wf), tris=tris[0], prio=1.1)
    m.grid(P[::-1], q=q[::-1])
    c = np.stack([np.zeros(nr), ys, zc], axis=1)
    def luar(E, cc, o=0.002):
        d = E - cc; d[:, 1] = 0; return E + o * d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    l = Mesh('rompi_ekor_lis', mat_lis, ('fn', wf), tris=tris[1], prio=1.2)
    for e, i in ((0, 1), (-1, -2)):
        w = P[:, i] - P[:, e]; w = w * (lis / np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9))
        l.grid(np.stack([luar(P[:, e], c), luar(P[:, e] + w, c)], axis=1))
    g = lis / (ys[0] - ys[-1]) * (nr - 1)
    cb = np.tile(c[-1], (nb, 1))
    l.grid(np.stack([luar(P[-1] + (P[-2] - P[-1]) * min(1.0, g), cb), luar(P[-1], cb)]))
    return [m, l]


def karung(B, mat, mat_tali, mat_kayu, mat_ujung, pusat=1.265, uk=(0.125, 0.150, 0.088), celah=0.016, n_kayu=6, r_kayu=0.0115, panjang=0.25, tris=(420, 120, 220, 260)):
    """karung goni dagang membulat di punggung (Saudagar Rempah G3): badan superelips lebih gembung di bawah, muka dalam dipipihkan ke
    punggung; dua telinga simpul di sudut atas; tali silang rapi; di atasnya seikat `n_kayu` batang kayu manis melintang terikat dua tali.
    Kaku (bobot badan di tinggi pusat). §2.2 E10: |x| ≤ 0,14."""
    zs = [B.ray((x, pusat + dy, -0.6), (0, 0, 1), 1.0)[0] for x in (-0.07, 0.0, 0.07) for dy in (-0.10, 0.0, 0.10)]
    zb = min(z[2] for z in zs if z is not None)
    ws = ('near', (0.0, pusat, zb))
    dalam = 0.35
    c = np.array([0.0, pusat, zb - celah - uk[2] * dalam])
    S, u, v = _superelips(26, 15, 2.8)
    def bentuk(sx, sy, sz):
        w = 1.0 + 0.10 * np.clip(-sy, 0, 1) - 0.16 * np.clip(sy, 0, 1) ** 2
        return np.stack([c[0] + uk[0] * sx * w, c[1] + uk[1] * sy, c[2] + uk[2] * np.where(sz > 0, sz * dalam, sz * w)], axis=-1)
    m = Mesh('karung', mat, ws, tris=tris[0], prio=1.3, seams=True)
    m.grid(bentuk(S[..., 0], S[..., 1], S[..., 2]), wrap=True)
    te = Mesh('karung_telinga', mat, ws, tris=tris[1], prio=1.3)
    tl = Mesh('karung_tali', mat_tali, ws, tris=tris[2], prio=1.3)
    for sg in (1, -1):
        p = bentuk(np.array(sg * 0.74), np.array(0.80), np.array(-0.25))
        dr = nrm(np.array([sg * 0.75, 0.75, -0.1]))
        te.ellipsoid(p + dr * 0.006, 0.019, 0.019, 0.017, nu=8, nv=5)
        te.leaf(p + dr * 0.014, dr, np.array([0.0, 0.0, -1.0]), 0.046, 0.044, nu=3, nv=4, cup=0.12)
        te.leaf(p + dr * 0.014, dr, np.array([0.0, 0.0, 1.0]), 0.044, 0.040, nu=3, nv=4, cup=0.12)
        a = np.arange(9) / 8 * 2 * math.pi
        x1 = nrm(np.cross(dr, [0.0, 0.0, 1.0])); x2 = np.cross(dr, x1)
        tl.tube(p + dr * 0.016 + 0.016 * (np.cos(a)[:, None] * x1 + np.sin(a)[:, None] * x2), 0.0045, n=5, caps=False)
        s = np.linspace(-0.80, 0.80, 15)                         # tali silang di muka belakang
        sx = sg * s * 0.92; sy = s * 0.98
        sz = -np.clip(1 - np.abs(sx) ** 2.8 - np.abs(sy) ** 2.8, 0.02, 1) ** (1 / 2.8)
        tl.tube(bentuk(sx, sy, sz) + np.array([0.0, 0.0, -0.003]), 0.0055, n=5, caps=False)
    ky = Mesh('kayu_manis', mat_kayu, ws, tris=tris[3], prio=1.4)
    ku = Mesh('kayu_manis_ujung', mat_ujung, ws, prio=1.4)
    yt = pusat + uk[1] + r_kayu * 0.7; zt = c[2] - uk[2] * 0.30
    pos = [(i - 1) * 2.05 for i in range(3)] + [-1.0, 1.05] + [0.0]
    lap = [0, 0, 0, 1, 1, 2]
    for i in range(n_kayu):
        y = yt + lap[i] * 1.75 * r_kayu; z = zt + pos[i] * r_kayu
        L = panjang * (1.0 - 0.26 * ((i * 37) % 5) / 4); g = 0.010 * ((i % 3) - 1) * (1 if L < 0.24 else 0)   # panjang tak seragam (seragam = "dinamit")
        a, b = np.array([-L / 2 + g, y, z]), np.array([L / 2 + g, y + 0.003 * ((i % 2) * 2 - 1), z])
        ky.tube([a, 0.5 * (a + b), b], r_kayu * (1.0 - 0.08 * (i % 2)), n=7, caps=False)
        for e, dd in ((a, -1.0), (b, 1.0)):                      # ujung gulungan kulit kayu: cakram gelap sedikit ke dalam
            ph = np.arange(7) / 7 * 2 * math.pi
            ring = e + np.stack([np.full(7, -dd * 0.002), r_kayu * np.sin(ph), r_kayu * np.cos(ph)], axis=1)
            ku.grid(np.stack([ring, np.tile(e - np.array([dd * 0.010, 0, 0]), (7, 1))]), wrap=True)
    a = np.arange(11) / 10 * 2 * math.pi
    for x in (-0.06, 0.06):
        tl.tube(np.stack([np.full(11, x), yt + 1.35 * r_kayu + 3.1 * r_kayu * np.sin(a), zt + 3.4 * r_kayu * np.cos(a)], axis=1), 0.005, n=5, caps=False)
    C3.log(f'   karung: z {c[2] - uk[2]:.3f}…{zb - celah:.3f} (punggung {zb:.3f}), kayu manis y {yt:.3f}')
    return [m, te, tl, ky, ku]


def ikat_pala(B, mat, mat_fuli, mat_tali, x=0.088, y=1.375, r=0.013, lift=0.022, tris=(220, 180, 40)):
    """seikat pendek sembilan butir pala di tali selempang dada kiri (Saudagar Rempah G3; arahan §3.3: BUKAN tasbih — gugus rapat tiga
    tingkat yang melebar ke bawah, butir cokelat & berselaput fuli merah berselang, digantung pada satu tali, tidak melingkari leher)."""
    ws = ('fn', surface_w(B, 'all', 3, lengan=False))
    tata = [(-0.5, 0), (0.6, 0.1), (-1.15, 1.35), (0.0, 1.25), (1.15, 1.4), (-0.6, 2.6), (0.6, 2.7), (-0.05, 3.85), (0.1, 0.9)]
    P = np.array([[x + a * 2 * r * 0.92, y - 0.030 - b * 2 * r * 0.80, 0.25] for a, b in tata])
    # menggantung tegak: z dari sinar depan, butir bawah tidak mundur > 1,2 cm dari yang terdepan (dada f1 membuat butir tercerai)
    def zd(px, py):
        hit, _n = B.ray((px, py, 0.6), (0, 0, -1), 1.2)
        return float(hit[2]) if hit is not None else 0.12
    zz = np.array([zd(*p[:2]) for p in P]); Q = P.copy(); Q[:, 2] = np.maximum(zz, zz.max() - 0.012) + lift + r * 0.6
    nn = np.tile([0.0, 0.0, 1.0], (len(P), 1))
    m = [Mesh('pala', mat, ws, tris=tris[0], prio=1.6), Mesh('pala_fuli', mat_fuli, ws, tris=tris[1], prio=1.6)]
    for i, (q, o) in enumerate(zip(Q, nn)):
        q = q + o * (0.010 if i == 8 else 0.0)
        m[i % 2].ellipsoid(q, r * 0.95, r * 1.2, r * 0.95, nu=8, nv=6)
    T = np.array([[x, yy, zd(x, yy) + lift + 0.004] for yy in (y + 0.012, y - 0.012)] + [[x, y - 0.035, Q[:, 2].max()]])
    t = Mesh('pala_tali', mat_tali, ws, tris=tris[2], prio=1.3)
    t.tube(T, 0.0045, n=6, caps=True)
    return m + [t]


def ujung_sabuk(B, mat, mat_lis, th=0.62, y0=1.06, y1=0.80, hw=0.042, lift=0.040):
    """ujung sabuk kain menjuntai di depan-kiri, di luar ekor rompi dan berbobot pegas ekor rompi (panggil sesudah ekor_rompi)"""
    ys = np.linspace(y0, y1, 6); zc, R, tt = B.hull(ys, nb=64); Rd = drape_radii(R, 0.0, taper=0.995)
    o = np.array([math.sin(th), 0.0, math.cos(th)]); tg = np.array([math.cos(th), 0.0, -math.sin(th)])
    C_ = np.array([np.array([0.0, y, zc[k]]) + o * (np.interp(th, tt, Rd[k]) + lift - 0.010 * (1 - k / 5)) for k, y in enumerate(ys)])
    wf = B.rompi_wf
    G = np.array([[C_[k] + tg * u * hw * (0.75 + 0.25 * k / 5) + o * 0.005 * (1 - u * u) for u in (-1, -0.4, 0.4, 1)] for k in range(6)])
    m = Mesh('sabuk_ujung', mat, ('fn', wf), tris=60, prio=1.2); m.grid(G)
    l = Mesh('sabuk_ujung_lis', mat_lis, ('fn', wf), tris=24, prio=1.2); l.grid(np.stack([G[-1] + (G[-2] - G[-1]) * 0.35 + o * 0.002, G[-1] + o * 0.002]))
    return [m, l]


# ============================================================ NAKHODA PHINISI (kostum bundel G4) ============================================================
def passapu(B, mat, mat_lapis, mat_lis, t=0.012, kulit=0.018, depan=0.030, samping=0.008, belakang=-0.045, pucuk_th=0.62, pucuk=0.098, lebar=0.074,
            lilit=((0.004, 0.012, 0.9, 0.036, 0.006), (0.024, 0.014, -1.2, 0.034, 0.011)), tris=(560, 620, 200, 170)):
    """passapu (Nakhoda Phinisi G4, desain sendiri, polos tanpa lambang §2.7): kain kepala yang dilipat kaku: kubah tertutup berlipit serong
    (aturan 30), dua lilitan serong bertebal, SATU ujung kain segitiga runcing berdiri di depan-kiri (sudut pucuk_th), simpul di
    belakang-kanan dengan ekor kain berayun (1 rantai × 2 ruas). lilit = (naik, ayun, fase, tinggi, angkat)."""
    nt = 48; th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi; c = np.cos(th)
    y0 = B.yc + np.where(c >= 0, samping + (depan - samping) * np.clip(c, 0, 1) ** 1.2, samping + (belakang - samping) * np.clip(-c, 0, 1) ** 1.6)
    y0 = np.where((np.sin(th) < -0.15) & (np.cos(th) > -0.45), np.maximum(y0, 1.768), y0)   # E5 (a2: tepi passapu 2,1–2,8 cm di kotak pipi kanan, y ≤ 1,76)
    brim = lambda a: np.interp(a, th, y0, period=2 * math.pi)
    rows, _ = tutup_kepala(B, t, brim, nt=nt, nr=10, kulit=kulit)
    cc = np.array([0.0, B.yc, B.zc]); uq = (th + math.pi) / (2 * math.pi)
    for i in range(1, 10):                                        # lipit serong yang memutar ke arah simpul
        f = i / 9; d = rows[i] - cc; d /= np.linalg.norm(d, axis=1, keepdims=True)
        rows[i] += d * (0.0035 * (1 + np.sin(7 * th + 3.2 * f)) * math.sin(math.pi * min(f, 0.9)))[:, None]
    k = Mesh('passapu', mat, ('bone', 'head'), tris=tris[0], prio=1.4)
    k.grid(rows[::-1], wrap=True, q=np.stack(np.broadcast_arrays(uq[None], np.linspace(0, 1, 10)[:, None]), axis=2))
    li = Mesh('passapu_lilit', mat_lapis, ('bone', 'head'), tris=tris[1], prio=1.5)
    for naik, ayun, fase, tg, ang in lilit:
        yb = y0 - 0.006 + naik + ayun * (0.5 + 0.5 * np.sin(th + fase))
        ring = np.zeros((6, nt, 3)); q = np.zeros((6, nt, 2))
        for i, (f, o) in enumerate(((0.0, 0.0), (0.0, ang), (0.35, ang + 0.003), (0.75, ang + 0.002), (1.0, ang - 0.001), (1.0, ang - 0.005))):
            y = yb + tg * f
            y = np.where((np.sin(th) < -0.15) & (np.cos(th) > -0.45), np.maximum(y, 1.770 + 0.004 * f), y)   # E5: pipi kanan (kotak y ≤ 1,76) bebas lilitan
            Pk = _cincin_kepala(B, th, np.maximum(y, B.yc - 0.05), t, kulit, t); Pk[:, 1] = y
            d = np.stack([Pk[:, 0], np.zeros(nt), Pk[:, 2] - B.zc], axis=1); d /= np.linalg.norm(d, axis=1, keepdims=True)
            ring[i] = Pk + d * o; q[i, :, 0] = uq; q[i, :, 1] = f
        li.grid(ring, wrap=True, q=q)
    # ujung kain: segitiga melengkung dua lapis (muka = mat_lapis berlis, belakang = mat), condong ke kiri-luar
    o = np.array([math.sin(pucuk_th), 0.0, math.cos(pucuk_th)]); tg = np.array([math.cos(pucuk_th), 0.0, -math.sin(pucuk_th)]); up = np.array([0.0, 1.0, 0.0])
    yb = float(brim(pucuk_th)) + 0.030
    P0 = _cincin_kepala(B, np.array([pucuk_th]), np.array([yb]), t, kulit, t)[0]; P0[1] = yb
    G = np.zeros((8, 7, 3)); q = np.zeros((8, 7, 2))
    for i, v in enumerate(np.linspace(0, 1, 8)):
        for j, u in enumerate(np.linspace(-1, 1, 7)):
            hw = lebar * (1 - v) ** 0.85 + 0.0015
            G[i, j] = P0 + tg * (hw * u + 0.030 * v * v) + up * (pucuk * v + 0.004) + o * (0.014 + 0.026 * v - 0.009 * (u * (1 - 0.6 * v)) ** 2)
            q[i, j] = (0.5 + 0.5 * u, v)
    pu = Mesh('passapu_pucuk', mat_lis, ('bone', 'head'), tris=tris[2], prio=1.7)
    pu.grid(G, q=q)
    G2 = G - o * 0.005; pu.grid(G2[:, ::-1], q=q[:, ::-1])
    pu.grid(np.stack([G2[:, 0], G[:, 0]], axis=1)); pu.grid(np.stack([G[:, -1], G2[:, -1]], axis=1))
    # simpul + ekor
    ts = -2.65; ys = float(brim(ts)) + 0.016
    Ps = _cincin_kepala(B, np.array([ts]), np.array([ys]), t, kulit, t)[0]; Ps[1] = ys
    os_ = np.array([math.sin(ts), 0.0, math.cos(ts)]); tt = np.array([math.cos(ts), 0.0, -math.sin(ts)])
    c0 = Ps + os_ * 0.018
    sp = Mesh('passapu_simpul', mat_lapis, ('bone', 'head'), prio=1.4)
    sp.ellipsoid(c0, 0.026, 0.019, 0.012, nu=10, nv=5, R=np.stack([tt, up, os_], axis=1))
    pts = [c0 + os_ * 0.004, c0 + os_ * 0.030 - up * 0.075, c0 + os_ * 0.042 - up * 0.165]
    _j, wf = gantung(B, 'passapu', 'head', pts, stiff=26, damp=4.5, grav=0.45, limit=40, slack=0.04, out=tuple(os_))
    ek = Mesh('passapu_ekor', mat_lis, ('fn', wf), tris=tris[3], prio=1.3)
    for dx, sk in ((0.012, 1.0), (-0.014, 0.78)):
        g = np.zeros((7, 3, 3)); qe = np.zeros((7, 3, 2))
        for r, f in enumerate(np.linspace(0, sk, 7)):
            s2 = f * 2; a_ = int(min(s2, 1.999)); pc = np.asarray(pts[a_]) * (1 - (s2 - a_)) + np.asarray(pts[a_ + 1]) * (s2 - a_)
            for j, u in enumerate((-1, 0, 1)):
                g[r, j] = pc + tt * (dx * (1 + f) + u * (0.010 + 0.012 * f)) + os_ * (0.004 * (1 - u * u) + 0.002 * (dx > 0)); qe[r, j] = (0.5 + 0.5 * u, f / sk)
            if r == 6:
                g[r, 2, 1] -= 0.018
        ek.grid(g, q=qe)
    C3.log(f'   passapu: pucuk y {G[:, :, 1].max():.3f}, jari-jari maks {float(np.hypot(rows[-1][:, 0], rows[-1][:, 2] - B.zc).max()) + 0.02:.3f}')
    return [k, li, pu, sp, ek]


def bros_passapu(B, mat, th=0.30, r=0.020, naik=0.026, t=0.012, kulit=0.018, angkat=0.016):
    """bros kuningan bundar polos bertingkat (Nakhoda Phinisi revisi; tanpa lambang §2.7) di lilitan passapu depan-kiri; kaku ke kepala"""
    nt = 48; tt = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi; c = np.cos(tt)
    y0 = B.yc + np.where(c >= 0, 0.008 + 0.022 * np.clip(c, 0, 1) ** 1.2, 0.008 - 0.053 * np.clip(-c, 0, 1) ** 1.6)
    y = float(np.interp(th, tt, y0)) + naik
    P0 = _cincin_kepala(B, np.array([th]), np.array([y]), t, kulit, t)[0]; P0[1] = y
    o = np.array([math.sin(th), 0.0, math.cos(th)]); tg = np.array([math.cos(th), 0.0, -math.sin(th)]); up = np.array([0.0, 1.0, 0.0])
    m = Mesh('passapu_bros', mat, ('bone', 'head'), tris=120, prio=1.8)
    R = np.stack([tg, up, o], axis=1)
    m.ellipsoid(P0 + o * angkat, r, r, 0.006, nu=12, nv=4, R=R)
    m.ellipsoid(P0 + o * (angkat + 0.005), r * 0.5, r * 0.5, 0.006, nu=8, nv=4, R=R)
    return [m]


def tali_silang(B, mat, mat_ikat, lilit=4, r=0.0088, lift=0.004, y_potong=1.11, n=52, ikat=(0.30, 0.62), tris=(800, 120)):
    """gulungan tali tambang `lilit` lilit berjajar (Nakhoda Phinisi G4) dari bahu KIRI menyilang dada & punggung ke pinggul kanan, ujung
    terselip di sabuk (y_potong); satu kisi bergelombang (penampang = deret setengah lingkaran), dua ikatan kulit di sisi depan. Bobot permukaan tanpa
    lengan (pelajaran sling Ranger)."""
    p, nr_, side = _sash_loop(B, (0.100, 1.52, 0.0), (-0.17, 1.0, 0.0), 0.0, 0.085, lift, n=n)
    k0 = int(np.argmin(p[:, 1])); p = np.roll(p, -k0, axis=0); nr_ = np.roll(nr_, -k0, axis=0)
    pc, nc = np.concatenate([p, p[:1]]), np.concatenate([nr_, nr_[:1]])
    W = lilit * r; m_ = 3 * lilit + 1
    us = np.linspace(-W, W, m_); hh = np.where(np.arange(m_) % 3 == 0, 0.0, 1.2 * r)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pc, axis=0), axis=1))])
    wob = 0.0035 * np.sin(L * 19.0)
    G = np.stack([pc + side[None] * (u + wob)[:, None] + nc * h for u, h in zip(us, hh)], axis=1)
    mask = np.array([[bool((G[i:i + 2, j:j + 2, 1] >= y_potong).any()) for j in range(m_ - 1)] for i in range(len(pc) - 1)])
    wf = surface_w(B, 'all', 4, lengan=False)
    m = Mesh('tali_silang', mat, ('fn', wf), tris=tris[0], prio=1.4)
    m.grid(G, mask=mask)
    ik = Mesh('tali_ikat', mat_ikat, ('fn', wf), tris=tris[1], prio=1.4)
    dp = np.nonzero((pc[:, 2] > 0.02) & (pc[:, 1] > y_potong))[0]; dp = dp[np.argsort(pc[dp, 1])]
    for f in ikat:
        i = int(dp[int(f * (len(dp) - 1))]); tg = nrm(pc[min(i + 1, len(pc) - 1)] - pc[i - 1])
        ring = [pc[i] + side * u + nc[i] * h for u, h in ((-W - 0.003, 0.0), (-W - 0.002, 1.7 * r), (0.0, 2.0 * r), (W + 0.002, 1.7 * r), (W + 0.003, 0.0))]
        ik.grid(np.array([[q + tg * e for q in ring] for e in (-0.011, 0.011)]))
    return [m, ik]


def layar_gulung(B, mat_layar, mat_kayu, mat_tali, mat_sudut, mat_blok, mat_logam, bawah=(-0.165, 0.885), atas=(0.245, 1.885), gulung=(0.075, 0.80),
                 r=0.088, pipih=0.64, celah=0.022, n_ikat=6, sudut=(0.14, 0.62), y_sudut=(0.98, 0.81), tris=(1500, 260, 560, 380, 120, 160)):
    """spar jati dengan layar kanvas tergulung (Nakhoda Phinisi G4, desain sendiri; tanpa bendera): tiang kayu dari pinggul kanan ke atas bahu
    KIRI; gulungan kanvas menggembung tak rata di antara n_ikat ikatan tali, muka dalam pipih; sudut layar menjuntai dari sisi bawah gulungan
    (2 rantai × 2 ruas) berkelim tali; katrol kayu beroda kuningan di ujung atas + ujung tali (1 rantai × 2 ruas). Garis z lurus terbaik di
    belakang punggung, sabuk, dan tutup kepala (E9). Kaku ke punggung (bobot di tinggi 1,22)."""
    A, F = np.array(bawah, dtype=np.float64), np.array(atas, dtype=np.float64); ts = np.linspace(0, 1, 41)
    dxy = nrm(np.array([F[0] - A[0], F[1] - A[1], 0.0])); sd = np.array([dxy[1], -dxy[0], 0.0])     # sd: ke kiri-bawah (+x)
    gl0, gl1 = gulung
    tk = gl0 + (gl1 - gl0) * (np.arange(n_ikat) + 0.35) / (n_ikat - 0.3)
    amp = np.array([1.0, 1.05, 0.97, 1.04, 0.96, 0.92, 0.85])   # revisi: arahan §5 meminta gulungan menggembung tak rata (ringan) & benda punggung ≥ 0,25 m²; sebelumnya:                                           # a4 (baca buta: 'guling/ulat/kepompong') → gulungan rata, ramping, hanya mencekik tipis di ikatan

    def jari(t):
        """jari-jari melintang gulungan di t (mencubit di ikatan, menggembung tak rata di antaranya)"""
        t = np.asarray(t, dtype=np.float64); e = np.clip((t - gl0) / (gl1 - gl0), 0, 1)
        i = np.clip(np.searchsorted(tk, t), 0, n_ikat)
        d = np.min(np.abs(np.atleast_1d(t)[..., None] - tk), axis=-1).reshape(t.shape)
        ujung = np.clip(np.minimum(e / 0.05, (1 - e) / 0.16), 0, 1)
        return r * amp[i] * (0.92 + 0.08 * sstep(0.003, 0.026, d)) * (1 - 0.22 * e) * (0.45 + 0.55 * np.sqrt(ujung))
    rk = 0.0175
    batas = np.full(len(ts), 9.0)
    for i, t in enumerate(ts):
        x, y = A + (F - A) * t
        rs = float(jari(t)) if gl0 <= t <= gl1 else rk
        dalam = rs * pipih * 0.6 if gl0 <= t <= gl1 else rk
        for u in (-0.8, 0.0, 0.8):
            h, _n = B.ray((x + sd[0] * rs * u, y + sd[1] * rs * u, -0.6), (0, 0, 1), 1.0)
            if h is not None and y < 1.56:
                lebih = 0.040 if y < 1.14 else 0.0              # sarung & sabuk buatan di luar lapisan
                batas[i] = min(batas[i], float(h[2]) - celah - lebih - dalam)
        if y > 1.54 and abs(x) - rs < 0.12:
            batas[i] = min(batas[i], B.zc - B.b - 0.030 - 0.035 - dalam)
    best = None
    for z0 in np.arange(-0.34, -0.10, 0.002):
        for z1 in np.arange(-0.34, -0.10, 0.002):
            zl = z0 + (z1 - z0) * ts
            if np.all(zl <= batas):
                cost = float(np.minimum(batas - zl, 0.2).sum())
                if best is None or cost < best[0]:
                    best = (cost, z0, z1)
    z0, z1 = best[1:] if best else (-0.26, -0.28)
    ax = lambda t: np.array([A[0] + (F[0] - A[0]) * t, A[1] + (F[1] - A[1]) * t, z0 + (z1 - z0) * t])
    dr = nrm(ax(1.0) - ax(0.0)); bl = nrm(np.cross(sd, dr)); bl = bl if bl[2] < 0 else -bl                # bl: ke belakang
    ws = ('near', (0.0, 1.22, z0))
    sp = Mesh('spar', mat_kayu, ws, tris=tris[1], prio=1.4)
    sp.tube(np.array([ax(t) for t in (-0.012, 0.0, 0.25, 0.5, 0.75, 0.985, 1.0)]), [0.8 * rk, rk * 1.08, rk * 1.05, rk, 0.95 * rk, 0.86 * rk, 0.7 * rk], n=9)
    nu, tg = 20, np.unique(np.concatenate([np.linspace(gl0, gl1, 35), tk, tk - 0.012, tk + 0.012]))
    ph = np.arange(nu) / nu * 2 * math.pi
    G = np.zeros((len(tg), nu, 3)); q = np.zeros((len(tg), nu, 2))
    for i, t in enumerate(tg):
        rs = float(jari(t)); c, s = np.cos(ph), np.sin(ph)
        lip = 1 + 0.055 * np.cos(5 * ph + 9 * t) + 0.04 * np.cos(3 * ph - 14 * t + 1.0)
        G[i] = ax(t) + (rs * lip * c)[:, None] * sd + (rs * lip * np.where(s > 0, pipih * 1.25, pipih * 0.6) * s)[:, None] * bl
        q[i, :, 0] = ph / (2 * math.pi); q[i, :, 1] = t
    ly = Mesh('layar', mat_layar, ws, tris=tris[0], prio=1.5)
    ly.grid(G, wrap=True, q=q)
    for e, t in ((0, tg[0]), (-1, tg[-1])):                      # tutup ujung gulungan: corong ke spar
        ly.grid(np.stack([G[e], np.array([ax(t) + (g - ax(t)) * (0.9 * rk / max(np.linalg.norm(g - ax(t)), 1e-6)) for g in G[e]])]), wrap=True)
    tl = Mesh('layar_tali', mat_tali, ws, tris=tris[2], prio=1.5)
    for t in tk:
        rs = float(jari(t)); a = np.arange(13) / 12 * 2 * math.pi
        a = np.arange(16) / 16 * 2 * math.pi                    # pita tali dua lilit (kisi bergelombang; tabung rusak saat disederhanakan)
        tl.grid(np.stack([np.array([ax(t) + dr * o_ + (rs + h_) * math.cos(b) * sd + (rs * (pipih * 1.25 if math.sin(b) > 0 else pipih * 0.6) + h_) * math.sin(b) * bl for b in a])
                          for o_, h_ in ((-0.013, 0.001), (-0.0065, 0.008), (0.0, 0.003), (0.0065, 0.008), (0.013, 0.001))]), wrap=True)
        k0 = ax(t) + bl * (rs * pipih * 1.25 + 0.010)
        tl.ellipsoid(k0, 0.013, 0.011, 0.009, nu=7, nv=4)
        # a2: ekor simpul terbaca bintik gelap di potongan dekat → simpul saja
    out = [sp, ly, tl]
    w0 = _tinggi_w([1.22])[0]; B.sudut_ukuran = (0.0, 0.0)
    if sudut:
        # sudut layar yang menjuntai
        nr, nk = 11, 9; H = np.zeros((nr, nk, 3)); qs = np.zeros((nr, nk, 2)); us = np.linspace(0, 1, nk)
        for j, u in enumerate(us):
            t = sudut[0] + (sudut[1] - sudut[0]) * u; rs = float(jari(t))
            p0 = ax(t) + sd * rs * 0.55 + bl * rs * 0.30
            yb = y_sudut[0] + (y_sudut[1] - y_sudut[0]) * sstep(0.0, 0.8, u) + 0.06 * sstep(0.85, 1.0, u)
            for i, f in enumerate(np.linspace(0, 1, nr)):
                lip = 0.011 * math.sin(u * 4.2 * math.pi + 0.6) * f ** 0.7
                H[i, j] = (p0[0] + 0.030 * f * (u - 0.35), p0[1] + (yb - p0[1]) * f, p0[2] + (-0.018 * math.sin(math.pi * min(1.0, f * 1.4)) - 0.012 * f) + lip)
                qs[i, j] = (u, f)
        C_ = []
        for nm, u in (('sudutA', 0.22), ('sudutB', 0.74)):
            j = u * (nk - 1); a, b = int(j), min(int(j) + 1, nk - 1); kol = H[:, a] * (1 - (j - a)) + H[:, b] * (j - a)
            pts = [kol[0], kol[nr // 2], kol[-1]]
            C_.append((pts, *gantung(B, nm, 'spine', pts, base=0.25, knee=0.05, stiff=36, damp=5.5, grav=0.5, limit=20, slack=0.04, out=(0.0, 0.0, -1.0))))
        xa, xb = float(C_[0][0][1][0]), float(C_[1][0][1][0]); w0 = _tinggi_w([1.22])[0]

        def wf(Q):
            Q = np.asarray(Q, dtype=np.float64); k = sstep(xa, xb, Q[:, 0])[:, None]
            O = C_[0][2](Q) * (1 - k) + C_[1][2](Q) * k
            a_ = O[:, BI['spine']].copy(); O[:, :len(w0)] += a_[:, None] * w0; O[:, BI['spine']] -= a_
            return O.astype(np.float32)
        su = Mesh('layar_sudut', mat_sudut, ('fn', wf), tris=tris[3], prio=1.4)
        su.grid(H, q=qs)
        B.sudut_ukuran = (float(np.linalg.norm(H[5, 1:] - H[5, :-1], axis=1).sum()), float((H[0, :, 1] - H[-1, :, 1]).mean()))
        out.append(su)
    # katrol di ujung atas (sisi belakang) + tali berayun
    kt = ax(0.955) + bl * (rk + 0.020) + sd * 0.004
    bk = Mesh('katrol', mat_blok, ws, tris=tris[4], prio=1.6)
    e = np.array([0.0, 1.0, 0.0]); sx = nrm(np.cross(e, bl)); dp = nrm(np.cross(sx, e)); c1 = kt - e * 0.050
    for o_ in (-0.014, 0.014):
        bk.ellipsoid(c1 + sx * o_, 0.0055, 0.040, 0.026, nu=8, nv=6, R=np.stack([sx, e, dp], axis=1))
    lg = Mesh('katrol_roda', mat_logam, ws, tris=tris[5], prio=1.6)
    a = np.arange(12) / 12 * 2 * math.pi; rg = lambda o_, rr: c1 + sx * o_ + rr * (np.cos(a)[:, None] * e + np.sin(a)[:, None] * dp)
    lg.grid(np.stack([rg(-0.008, 0.026), rg(0.0, 0.021), rg(0.008, 0.026)]), wrap=True)
    for o_ in (-0.0205, 0.0205):
        lg.ellipsoid(c1 + sx * o_, 0.004, 0.010, 0.010, nu=8, nv=4, R=np.stack([sx, e, dp], axis=1))
    for t_ in (0.0, 0.985):                                      # cincin kuningan di kedua ujung spar
        rr = rk * (1.14 if t_ == 0 else 0.95) + 0.002
        lg.tube([ax(t_ - 0.002), ax(t_ + 0.028)] if t_ == 0 else [ax(t_ - 0.026), ax(t_ + 0.004)], rr, n=9, caps=False)
    tk_ = Mesh('katrol_tali', mat_tali, ws, tris=90, prio=1.5)
    tk_.tube([ax(0.955) + bl * rk * 0.6, kt, c1 + e * 0.030], 0.0055, n=5)
    out += [bk, lg, tk_]
    p0 = c1 + dp * (0.023 if dp[2] < 0 else -0.023); pts = [p0, p0 - e * 0.11 - np.array([0, 0, 0.004]), p0 - e * 0.22 - np.array([0, 0, 0.003])]
    _j, wt = gantung(B, 'katrol', 'spine', pts, base=0.15, knee=0.04, stiff=34, damp=5.5, grav=0.6, limit=26, slack=0.03, out=(0.0, 0.0, -1.0))   # a4: tali 36 cm tertinggal mendatar saat badan berputar → pendek, kaku, final-1: induk dada → regang tali 32× saat bidik (badan layar ±94 % tulang punggung) → induk kembali ke punggung

    def wt2(Q):
        O = wt(np.asarray(Q, dtype=np.float64)); a_ = O[:, BI['spine']].copy(); O[:, :len(w0)] += a_[:, None] * w0; O[:, BI['spine']] -= a_
        return O.astype(np.float32)
    ut = Mesh('tali_ujung', mat_tali, ('fn', wt2), tris=170, prio=1.4)
    pa = np.array([np.asarray(pts[0]) * (1 - f) + np.asarray(pts[1]) * f for f in np.linspace(0, 1, 5)][:-1] + [np.asarray(pts[1]) * (1 - f) + np.asarray(pts[2]) * f for f in np.linspace(0, 1, 5)])
    ut.tube(pa, 0.0068, n=6); ut.ellipsoid(pa[-1] - e * 0.004, 0.0125, 0.017, 0.0125, nu=7, nv=5)
    out.append(ut)
    zb = min(float(G[..., 2].min()), float(c1[2] - 0.026))
    C3.log(f'   layar gulung: z bawah {z0:.3f} atas {z1:.3f}, terbelakang {zb:.3f}, lebar maks {2 * float(jari(np.linspace(gl0, gl1, 200)).max()):.3f} m, sudut {B.sudut_ukuran[0]:.2f}×{B.sudut_ukuran[1]:.2f} m')
    return out


def teropong(B, mat_logam, mat_kulit, mat_kaca, sudut=2.15, y=1.015, panjang=0.20, r=(0.024, 0.020, 0.0165), miring=28.0, celah=0.006, off=0.036, tris=(300, 120, 40)):
    """teropong kuningan tiga ruas berbalut kulit di pinggul KIRI-belakang (Nakhoda Phinisi G4; E7), digantung miring pada sabuk; off = tebal
    sarung & sabuk buatan di luar lapisan. Kaku ke pinggul."""
    o = np.array([math.sin(sudut), 0.0, math.cos(sudut)]); tg = np.array([math.cos(sudut), 0.0, -math.sin(sudut)]); up = np.array([0.0, 1.0, 0.0])
    zc_, _R, _t = B.hull(np.array([y]), nb=64); a = math.radians(miring); d = -up * math.cos(a) + tg * math.sin(a) * (1 if tg[2] < 0 else -1)
    c0 = np.array([0.0, y + 0.055, zc_[0]]); need = 0.0
    for f in np.linspace(0, 1, 6):
        for s_ in (-r[0], 0, r[0]):
            p = c0 + d * panjang * f + tg * s_
            h, _n = B.ray(p + o * 0.5, -o, 0.6)
            if h is not None:
                need = max(need, float((h - p) @ o))
    c0 = c0 + o * (need + off + celah + r[0]); W = ('bone', 'hips')
    g = Mesh('teropong', mat_logam, W, tris=tris[0], prio=1.6); k = Mesh('teropong_kulit', mat_kulit, W, tris=tris[1], prio=1.6); kc = Mesh('teropong_kaca', mat_kaca, W, tris=tris[2], prio=1.6)
    s = lambda f: c0 + d * panjang * f
    g.tube([s(0.0), s(0.05), s(0.06)], [r[2] + 0.004, r[2] + 0.004, r[2]], n=12)
    g.tube([s(0.06), s(0.26)], r[2], n=12, caps=False)
    g.tube([s(0.26), s(0.27), s(0.30), s(0.31)], [r[2], r[1] + 0.004, r[1] + 0.004, r[1]], n=12, caps=False)
    g.tube([s(0.31), s(0.50), s(0.505), s(0.55)], [r[1], r[1], r[0] + 0.004, r[0] + 0.004], n=12, caps=False)
    k.tube([s(0.55), s(0.90)], r[0] + 0.0015, n=12, caps=False)
    g.tube([s(0.90), s(0.905), s(1.0)], [r[0], r[0] + 0.005, r[0] + 0.006], n=12, caps=False)
    kc.tube([s(0.985), s(0.99)], r[0] + 0.003, n=12)
    for f in (0.40, 0.72):                                       # dua gantungan kulit ke sabuk
        p = s(f); rr = (r[1] if f < 0.5 else r[0]) + 0.004; b = np.arange(11) / 10 * 2 * math.pi; n2 = np.cross(d, o)
        k.grid(np.array([[p + d * e + rr * (math.cos(q) * o + math.sin(q) * n2) for q in b] for e in (-0.007, 0.007)]))
    k.grid(np.array([[s(0.40) - o * r[1] - tg * 0.009, s(0.40) - o * r[1] + tg * 0.009], [np.array([s(0.40)[0], 1.10, s(0.40)[2]]) - o * (r[0] + 0.012) - tg * 0.009, np.array([s(0.40)[0], 1.10, s(0.40)[2]]) - o * (r[0] + 0.012) + tg * 0.009]]))
    return [g, k, kc]


def kancing_jas(B, mat, x=0.062, ys=(1.17, 1.235, 1.30, 1.365), r=0.0125, lift=0.002, mekar=0.10):
    """dua deret kancing kuningan di tepi jas terbuka (Nakhoda Phinisi G4); x melebar ke atas menurut mekar"""
    w0 = surface_w(B, 'all', 3, lengan=False); C_ = []

    def wk(Q):                                                   # tiap kancing kaku: bobot titik tempelnya (a1: regang f1 kancing 88 > 2,5×)
        Q = np.asarray(Q, dtype=np.float64); c = np.array(C_)
        return w0(c[np.argmin(np.linalg.norm(Q[:, None] - c[None], axis=2), axis=1)])
    m = Mesh('kancing', mat, ('fn', wk), prio=1.8)
    for sg in (1, -1):
        for y in ys:
            xx = sg * (x + mekar * (y - ys[0]))
            h, n_ = B.ray((xx, y, 0.6), (0, 0, -1), 1.2)
            if h is None:
                continue
            n_ = n_ if n_[2] > 0 else -n_; t1 = nrm(np.cross([0, 1, 0], n_)); t2 = np.cross(n_, t1)
            C_.append(np.asarray(h, dtype=np.float64))
            m.ellipsoid(h + n_ * lift, r, r, 0.0055, nu=8, nv=4, v0=-0.3, R=np.stack([t1, t2, n_], axis=1))
    return [m]


# ============================================================ KOSTUM BUNDEL G4: Pari Manta ============================================================
def sirip_kepala(B, mat, mat_bawah, t=0.012, th=1.15, ph=0.80, dalam=(0.014, 0.085), turun=0.016, tebal=0.011, nt=21, nr=5, tris=(200, 150)):
    """moncong pari manta di tudung (Pari Manta G4, desain sendiri; arahan G4 §5.2, rawan 11): SATU bilah pipih melintang di dahi dari
    pelipis ke pelipis (sudut keliling ±th, sudut dari puncak ph) — dangkal di tengah (dalam[0]) dan menjulur ke depan menjadi dua cuping
    membulat di kedua ujung (dalam[1]), cuping melengkung turun `turun` m; arah julur ke DEPAN (bukan radial, bukan tegak).
    a2: dua bilah terpisah di sisi atas kepala terbaca telinga kelelawar/tanduk (baca buta: 'Batman, kuat') → satu bilah menyatu seperti
    kepala pari yang lebar. Tepi bawah tidak di bawah y ≈ 1,77 di depan pipi (§2.2 E5). Muka atas = mat (nila), muka bawah = mat_bawah
    (putih). Kaku ke kepala."""
    ths = np.linspace(-th, th, nt)
    top = np.zeros((nr, nt, 3)); bot = np.zeros((nr, nt, 3))
    for j, a in enumerate(ths):
        u = abs(a) / th
        base = B.skull(np.array(a), np.array(ph), t - 0.005)
        # a4 (foto dekat di game): cuping berujung runcing & menukik = tanduk/alis burung hantu → cuping membulat (profil elips ke ujung), hampir datar
        d = (dalam[0] + (dalam[1] - dalam[0]) * float(sstep(0.30, 0.68, u))) * (math.sqrt(max(0.0, 1 - ((u - 0.70) / 0.30) ** 2)) if u > 0.70 else 1.0)
        fw = nrm(np.array([math.sin(a) * 0.30, 0.0, 1.0]))
        for i in range(nr):
            f = i / (nr - 1)
            p = base + fw * (d * f) + np.array([0.0, -turun * (0.35 + 0.65 * u) * f * f, 0.0])
            hb = 0.5 * tebal * (1 - 0.75 * f * f)
            top[i, j] = p + np.array([0.0, hb, 0.0]); bot[i, j] = p - np.array([0.0, hb, 0.0])
    m = Mesh('sirip_kepala', mat, ('bone', 'head'), tris=tris[0], prio=1.4)
    m.grid(top[:, ::-1])
    m.grid(np.stack([top[-1, ::-1], bot[-1, ::-1]]))                       # bibir depan
    for j in (0, -1):
        e = np.stack([top[:, j], bot[:, j]]) if j == 0 else np.stack([bot[:, j], top[:, j]])
        m.grid(e)
    bw = Mesh('sirip_kepala_bawah', mat_bawah, ('bone', 'head'), tris=tris[1], prio=1.2)
    bw.grid(bot)
    return [m, bw]


def kacamata_renang(B, mat_bingkai, mat_lensa, mat_tali, x=0.031, r=(0.021, 0.0145), tebal=0.011, tali=0.008, tris=(150, 60, 110)):
    """kacamata renang kecil (Pari Manta G4, desain sendiri; a4: goggle() satu bingkai berlekuk hidung terbaca topeng berparuh dan kulit
    mata tampak lewat sela bingkai): dua mangkuk lonjong TERTUTUP di depan tiap mata (bingkai karet = dinding dari wajah ke lensa, lensa
    cembung mengilap), jembatan hidung tipis, tali karet melingkar di atas tudung setinggi mata. Kaku ke kepala."""
    ye, ze = eye_center(B)
    zc = B.zc; n = 14
    a = np.arange(n) / n * 2 * math.pi
    fr = Mesh('goggle', mat_bingkai, ('bone', 'head'), tris=tris[0], prio=1.6)
    le = Mesh('goggle_lensa', mat_lensa, ('bone', 'head'), tris=tris[1], prio=1.6)
    tepi = {}
    for sg in (1, -1):
        cx = sg * x
        ring = np.stack([cx + r[0] * np.cos(a) * sg, ye + r[1] * np.sin(a), np.zeros(n)], axis=1)
        face = ring.copy(); lens = ring.copy()
        for k in range(n):
            hit, _n = B.ray((ring[k, 0] * 1.12 - cx * 0.12, ye + (ring[k, 1] - ye) * 1.15, zc + 0.4), (0, 0, -1), 0.6)
            zf = hit[2] if hit is not None else ze - 0.012
            face[k] = (ring[k, 0] * 1.12 - cx * 0.12, ye + (ring[k, 1] - ye) * 1.15, zf - 0.003)
        zl = float(face[:, 2].max()) + tebal
        lens[:, 2] = zl - 0.004 * np.abs(np.cos(a))
        fr.grid(np.stack([face, lens + (lens - lens.mean(axis=0)) * 0.10, lens]), wrap=True)
        le.grid(np.stack([lens, lens * 0.5 + (lens.mean(axis=0) + np.array([0, 0, 0.0045])) * 0.5, np.tile(lens.mean(axis=0) + np.array([0, 0, 0.006]), (n, 1))]), wrap=True)
        tepi[sg] = (lens, zl)
    zb = min(tepi[1][1], tepi[-1][1]) - 0.004
    fr.tube([[-(x - r[0] * 0.8), ye + 0.002, zb], [0.0, ye + 0.004, zb + 0.004], [x - r[0] * 0.8, ye + 0.002, zb]], 0.0035, n=5, caps=False)
    st = Mesh('goggle_tali', mat_tali, ('bone', 'head'), tris=tris[2], prio=1.3)
    R0 = math.hypot(x + r[0], zb - zc)
    a0 = math.atan2(x + r[0] * 0.9, zb - zc)
    th = np.linspace(a0, 2 * math.pi - a0, 22)
    rg = _outer_ring(B, ye, th, axis=(0.0, zc), r0=0.3, lift=0.004)
    rg[0] = (x + r[0] * 0.9, ye, zb - 0.004); rg[-1] = (-(x + r[0] * 0.9), ye, zb - 0.004)
    st.grid(np.stack([rg + [0, -tali, 0], rg + [0, tali, 0]], axis=0))
    return [fr, le, st]


def insang_dada(B, pelat, mat, n=4, x=(0.030, 0.100), y0=1.262, jarak=0.026, naik=0.028, r=0.0058, lift=0.0035, tris=220):
    """celah insang timbul di pelat dada (Pari Manta G4; ornamen geometri ≥ 3 cm §2.9): n rusuk miring per sisi (panjang ±7,5 cm, Ø 1,2 cm
    ≥ 8 mm §2.3) dari dekat garis tengah naik ke luar, di ATAS muka pelat (z muka pelat dari verteks Mesh `pelat` terdekat di bidang XY).
    Bobot = permukaan terdekat tanpa lengan (sama dengan pelat)."""
    PP = np.concatenate(pelat.P)

    def zs(px, py):
        d = np.hypot(PP[:, 0] - px, PP[:, 1] - py); k = np.argsort(d)[:3]; w = 1.0 / np.maximum(d[k], 1e-4)
        return float((PP[k, 2] * w).sum() / w.sum())
    m = Mesh('insang', mat, ('fn', surface_w(B, 'all', 4, lengan=False)), tris=tris, prio=1.5)
    for sg in (1, -1):
        for k in range(n if sg > 0 else n - 1):   # a1: sisi kanan (popor) satu rusuk lebih sedikit & lebih tipis: sel tembus senjata bidik 1,03 cm
            path = []
            for f in np.linspace(0.0, 1.0, 6):
                px = sg * (x[0] + (x[1] - x[0]) * f); py = y0 + k * jarak + naik * f
                path.append([px, py, zs(px, py) + lift])
            m.tube(np.array(path), np.array([r * 0.6, r, r, r, r, r * 0.6]) * (1.0 if sg > 0 else 0.8), n=6, caps=True)
    return [m]


def jubah_manta(B, mat_atas, mat_bawah, mat_tepi, mat_cambuk, yt=1.50, yw=1.14, yb=0.76, hwt=0.15, hww=0.38, sapu=0.225, sapu_x=0.12, dip=0.035,
                tebal=0.006, punuk=0.030, r_tepi=0.011, cambuk=(0.24, 0.0062, 0.004), angkat=0.10, cembung=0.4, gulung=0.035, riak=0.014, nu=25, nv=(12, 17), pegas=None, pegas_ekor=None,
                tris=(1250, 700, 260, 110), mutiara=None, y_mutiara=(1.40, 1.31, 1.22, 1.13, 1.04, 0.95), r_mutiara=0.022, lipat=None, mat_perut=None):
    """jubah sayap pari manta terlipat di punggung (Pari Manta G4, desain sendiri; arahan G4 §5.2 + aturan 34): lembar dua lapis berbentuk
    belah ketupat dari bahu (±hwt, yt) → ujung sayap (±hww, yw) → ekor jubah (0, yb). Tepi depan (atas) cembung, tepi belakang (bawah)
    cekung melengkung (bukan bergerigi → bukan kelelawar). Lembar TIDAK datar: garis tengah menggantung dari belikat (permukaan punggung −
    8 mm di atas, ≥ 4 cm di bawah pinggang, tidak pernah maju lagi ke bawah, §2.5), sayap MENYAPU KE BELAKANG sebesar
    sapu·(1 − exp(−(|x|/sapu_x)^1,6)) (z ≤ −0,26 di |x| ≥ 0,18 → E10; terbelakang ≥ −0,38 → E3), punuk badan pari di tengah atas (muka luar),
    tepi atas cekung `dip` di tengah (di bawah tengkuk). Muka luar/belakang = mat_atas (q = (x, y − yw) meter: nila berbintik), muka dalam =
    mat_bawah (putih, tampak dari depan di luar lengan), bibir tepi menyambung, tepi depan menebal = tabung mat_tepi dari ujung sayap ke
    ujung sayap lewat bahu. Ekor cambuk = tabung tipis mat_cambuk dari ujung jubah turun `cambuk[0]` m (Ø ≥ 8 mm).
    Pegas: sayap kiri & kanan 2 ruas (induk dada), ekor jubah 2 ruas + cambuk 3 ruas dalam SATU rantai (induk rantai harus tulang
    tubuh, rig.js) → 9 tulang, tiga kelompok yang terlihat (sayap, ekor jubah, cambuk). Bagian tengah-atas kaku ke dada."""
    ysm = np.linspace(yt + 0.03, yb - 0.03, 44)
    zb = np.full(len(ysm), np.nan)
    for k, y in enumerate(ysm):
        zs = [h[2] for h in (B.ray((x_, y, -0.6), (0.0, 0.0, 1.0), 0.75)[0] for x_ in (-0.07, -0.035, 0.0, 0.035, 0.07)) if h is not None]
        if zs:
            zb[k] = min(zs)
    for k in range(len(zb)):
        if np.isnan(zb[k]):
            zb[k] = zb[k - 1] if k else -0.12
    gap = 0.008 + 0.042 * (1 - sstep(1.05, 1.22, ysm))
    # a1: ekor jubah sampai y 0,52 di z −0,20 → kapsul darat 11,3 cm (lari: paha berayun ke belakang) → jubah berakhir di y 0,70 dan
    # ekornya terangkat ke belakang `angkat` m (ekor pari), cambuk menggantung dari sana
    zr = np.minimum.accumulate(zb - gap) - angkat * np.clip((1.0 - ysm) / (1.0 - yb), 0, 1)
    zr = np.convolve(np.pad(zr, 3, mode='edge'), [0.06, 0.12, 0.2, 0.24, 0.2, 0.12, 0.06], mode='valid')
    zc = lambda y: float(np.interp(-y, -ysm, zr))
    hw0 = lambda y: (hwt + (hww - hwt) * min(1.0, max(0.0, (yt - y) / (yt - yw))) ** cembung) if y >= yw else max(hww * max(0.0, (y - yb) / (yw - yb)) ** 1.9, 0.011)
    # lipat (rancangan 2026-12-23, mech): jubah dipotong di tali busur tegak x = ±xh; di luar itu = sirip luar yang TERLIPAT ke dalam di
    # atas jubah (pose diam) dan membuka ke samping lewat belakang (costume.json mech, ruas ke-3 rantai sayap)
    LP = dict(xh=0.33, L=0.345, off=(0.013, 0.013), tebal=0.011, r_tepi=0.011, kembung=0.014, turun=0.10, lancip=0.8, tris=(260, 260, 120), **(lipat or {})) if lipat is not None else None
    hw = (lambda y: min(hw0(y), LP['xh'])) if LP else hw0
    S = lambda x: sapu * (1 - math.exp(-(abs(x) / sapu_x) ** 1.6))
    # a2 (baca buta: 'sayap kaku bersudut seperti kertas'): ujung sayap menggulung sedikit ke depan
    # a5 (baca buta 2: 'sayap datar kaku seperti karton terlipat'): kisi lebih rapat + riak lembut di tepi belakang (tiga gelombang per
    # sayap, membesar ke tepi bawah) supaya lembar terbaca daging sirip, bukan papan
    rk = lambda x, y: riak * math.sin(abs(x) / hww * 3.0 * math.pi) * float(sstep(0.10, 0.30, abs(x))) * float(sstep(yw + 0.22, yw - 0.10, y)) * float(sstep(yb, yb + 0.12, y))
    zin = lambda x, y: zc(y) - S(x) + gulung * float(sstep(0.27, hww, abs(x))) ** 2 + rk(x, y)
    zo = lambda x, y: zin(x, y) - tebal - punuk * math.exp(-(x / 0.085) ** 2) * math.exp(-((y - 1.30) / 0.20) ** 2)
    ys = np.concatenate([np.linspace(yt, yw, nv[0]), np.linspace(yw, yb, nv[1])[1:]])

    def lapis(luar):
        P = np.zeros((len(ys), nu, 3)); Q = np.zeros((len(ys), nu, 2))
        for i, y in enumerate(ys):
            h = hw(y)
            for j, f in enumerate(np.linspace(-1.0, 1.0, nu) if luar else np.linspace(1.0, -1.0, nu)):
                xl = f * h
                yy = y - dip * (1 - f * f) * float(sstep(yt - 0.10, yt, y))
                P[i, j] = (xl, yy, zo(xl, y) if luar else zin(xl, y)); Q[i, j] = (xl, yy - yw)
        return P, Q
    Po, Qo = lapis(True); Pi, Qi = lapis(False)
    iw = nv[0] - 1
    pw = pegas or dict(stiff=28, damp=4, grav=0.3, slack=0.04, limit=14)
    if LP:
        xh = LP['xh']; yy_ = np.linspace(yt, yb, 400); inx = [y for y in yy_ if hw0(y) >= xh]
        ych = (max(inx), min(inx)); ymid = 0.5 * (ych[0] + ych[1])   # tali busur engsel: tepi depan (atas) → tepi belakang (bawah)
        r0 = {sg: [np.array([sg * x_, y_, zin(sg * x_, y_) - 0.5 * tebal]) for x_, y_ in ((0.10, 1.38), (0.20, 0.5 * (1.38 + ymid)), (xh, ymid))] for sg in (1, -1)}
        zf = {sg: (lambda x, y, o=LP['off'][0 if sg > 0 else 1]: zo(x, y) - o) for sg in (1, -1)}   # muka dalam sirip terlipat: di belakang muka luar jubah
        rr = {sg: r0[sg] + [np.array([sg * (xh - LP['L']), ymid, zf[sg](sg * (xh - LP['L']), ymid) - 0.5 * LP['tebal']])] for sg in (1, -1)}
        jw = {sg: add_chain(B, 'sayap' + ('L' if sg > 0 else 'R'), 'chest', rr[sg], out=(sg * 0.3, 0.0, -1.0), **pw) for sg in (1, -1)}
    else:
        r0 = {sg: [np.array([sg * x_, y_, zin(sg * x_, y_) - 0.5 * tebal]) for x_, y_ in ((0.10, 1.38), (0.245, 1.25), (hww - 0.01, yw + 0.005))] for sg in (1, -1)}
        jw = {sg: add_chain(B, 'sayap' + ('L' if sg > 0 else 'R'), 'chest', r0[sg], out=(sg * 0.3, 0.0, -1.0), **pw) for sg in (1, -1)}
    ze = zin(0.0, yb) - 0.5 * tebal
    pe = [np.array([0.0, 1.06, zin(0.0, 1.06) - 0.5 * tebal]), np.array([0.0, 0.5 * (1.06 + yb), zin(0.0, 0.5 * (1.06 + yb)) - 0.5 * tebal]), np.array([0.0, yb, ze])]
    # b1: cambuk menggantung tegak sampai betis → kapsul darat 11 cm (paha/betis berayun ke belakang saat lari) → cambuk menjulur ke
    # bawah-BELAKANG (ekor pari terangkat), ujung tidak lewat z −0,372 (E3)
    zu = max(ze - cambuk[0] * 0.49, -0.372); yu = yb - math.sqrt(max(cambuk[0] ** 2 - (ze - zu) ** 2, 1e-4))
    pe += [np.array([0.0, yb + (yu - yb) * f, ze + (zu - ze) * f]) for f in (1 / 3, 2 / 3, 1.0)]
    je = add_chain(B, 'ekor', 'chest', pe, out=(0.0, 0.0, -1.0), **(pegas_ekor or dict(stiff=24, damp=4.5, grav=0.5, slack=0.04, limit=24)))

    def wf(P):
        P = np.asarray(P, dtype=np.float64); x, y = P[:, 0], P[:, 1]
        O = np.zeros((len(P), NBW), dtype=np.float32)
        tw = 1 - sstep(1.00, 1.16, y)
        ww = sstep(0.07, 0.19, np.abs(x)) * sstep(0.80, 1.00, y)
        for sg in (1, -1):
            O += (ww * (x * sg > 0))[:, None] * chain_w(P, r0[sg], jw[sg], 'chest', base=0.5, knee=0.05)
        O += ((1 - ww) * tw)[:, None] * chain_w(P, pe, je, 'chest', base=0.3, knee=0.05)
        O[:, BI['chest']] += (1 - ww) * (1 - tw)
        return O
    W = ('fn', wf)
    mu = Mesh('jubah', mat_atas, W, tris=tris[0], prio=1.3)
    mu.grid(Po, q=Qo)
    tepi = lambda P, Q, a, b: (np.concatenate([P[:, a], P[::-1, b]]), np.concatenate([Q[:, a], Q[::-1, b]]))
    eo, eqo = tepi(Po, Qo, -1, 0); ei, _ = tepi(Pi, Qi, 0, -1)
    mu.grid(np.stack([eo, ei]), q=np.stack([eqo, eqo]))
    di = Mesh('jubah_dalam', mat_bawah, W, tris=tris[1], prio=0.8)
    di.grid(Pi, q=Qi)
    # tepi depan menebal: ujung sayap kanan → bahu kanan → (atas) → bahu kiri → ujung sayap kiri, di antara dua lapis, sedikit ke luar
    mid = 0.5 * (Po + Pi[:, ::-1])
    path = np.concatenate([mid[iw:0:-1, 0], mid[0, :], mid[1:iw + 1, -1]])
    rad = np.full(len(path), r_tepi); kk = np.minimum(np.arange(len(path)), np.arange(len(path))[::-1]); rad *= 0.45 + 0.55 * np.clip(kk / 4.0, 0, 1)
    tp = Mesh('jubah_tepi', mat_tepi, W, tris=tris[2], prio=1.2)
    tp.tube(path, rad, n=6, caps=True)
    cb = Mesh('cambuk', mat_cambuk, W, tris=tris[3], prio=1.2)
    pc = np.array([pe[2] + np.array([0.0, 0.03, 0.0])] + [pe[2] * (1 - f) + pe[5] * f for f in np.linspace(0.0, 1.0, 7)])
    cb.tube(pc, np.linspace(cambuk[1] * 1.6, cambuk[2], len(pc)), n=6, caps=True)
    ekstra = []
    if mutiara is not None:   # revisi (baca buta final: 'polos, tanpa ornamen berlapis'): deret mutiara Ø ≥ 3 cm di tulang punggung jubah, mengecil ke ekor
        mm = Mesh('jubah_mutiara', mutiara, W, tris=44 * len(y_mutiara), prio=1.5)
        for k, y in enumerate(y_mutiara):
            rr = r_mutiara * (1.0 - 0.06 * k)
            mm.ellipsoid([0.0, y, zo(0.0, y) - rr * 0.30], rr, rr, rr * 0.62, nu=10, nv=5)
        ekstra.append(mm)
    if LP:   # sirip luar terlipat: muka A (menghadap belakang saat terlipat = perut putih), muka B (menempel jubah saat terlipat = punggung nila berbintik saat mekar)
        ns, nc = 13, 9
        for sg in (1, -1):
            S_ = 'L' if sg > 0 else 'R'; jb = jw[sg] + 2
            wb = ('fn', lambda P, jb=jb: np.eye(NBW, dtype=np.float32)[np.full(len(P), jb)])
            PA = np.zeros((nc, ns, 3)); PB = np.zeros((nc, ns, 3)); QB = np.zeros((nc, ns, 2)); QA = np.zeros((nc, ns, 2))
            for j, s_ in enumerate(np.linspace(0.0, 1.0, ns)):
                top = ych[0] - LP['turun'] * s_ * s_ - 0.03 * s_; ch = max((ych[0] - ych[1]) * (1 - s_) ** LP['lancip'], 0.014)
                x = sg * (xh - s_ * LP['L'])
                for i, c_ in enumerate(np.linspace(0.0, 1.0, nc)):
                    y = top - ch * c_; zb_ = zf[sg](x, min(max(y, yb + 0.02), yt - 0.02))
                    PB[i, j] = (x, y, zb_); PA[i, j] = (x, y, zb_ - LP['tebal'] - LP['kembung'] * math.sin(math.pi * c_) * (1 - s_) ** 0.6); QB[i, j] = (sg * (xh + s_ * LP['L']), y - yw); QA[i, j] = (s_, c_)
            # kolom: A dilihat dari belakang (−z) → x naik berlawanan dengan B (lihat lapis)
            oa = slice(None) if sg < 0 else slice(None, None, -1)
            ob = slice(None, None, -1) if sg < 0 else slice(None)
            ma = Mesh('sirip_luar_' + S_, mat_perut or mat_bawah, wb, tris=LP['tris'][0], prio=1.2); ma.grid(PA[:, oa], q=QA[:, oa])
            mb = Mesh('sirip_luar_atas_' + S_, mat_atas, wb, tris=LP['tris'][1], prio=1.2); mb.grid(PB[:, ob], q=QB[:, ob])
            mid_ = 0.5 * (PA + PB)
            pth = np.concatenate([mid_[0, :], mid_[1:, -1], mid_[-1, -2::-1]])   # tepi depan → ujung → tepi belakang (engsel terbuka: menempel jubah)
            mt = Mesh('sirip_luar_tepi_' + S_, mat_tepi, wb, tris=LP['tris'][2], prio=1.1); mt.tube(pth, np.full(len(pth), LP['r_tepi']), n=5, caps=True)
            ekstra += [ma, mb, mt]
        C3.log(f"   jubah manta lipat: engsel x ±{xh:.3f}, tali busur y {ych[1]:.3f}–{ych[0]:.3f}, sirip luar {LP['L']:.2f} m → bentang mekar ±{2 * (xh + LP['L']):.2f} m (sebelum angkat)")
    luas = float(sum((hw(a) + hw(b)) * abs(a - b) for a, b in zip(ys[:-1], ys[1:])))
    zmin = min(float(Po[..., 2].min()), float(pc[:, 2].min()))
    C3.log(f'   jubah manta: garis tengah z {zc(yt):.3f} (atas) {zc(1.3):.3f} {zc(1.0):.3f} {zc(yb):.3f} (ekor), terbelakang {zmin:.3f}, z di |x| 0,18 y 1,30 = {zin(0.18, 1.30):.3f}, luas proyeksi ±{luas:.3f} m²')
    return [mu, di, tp, cb] + ekstra


def sirip_tudung(B, mat, mat_tepi, ph=(0.15, 1.55), tinggi=0.032, tebal=0.0065, benam=0.004, n=15, tris=(90, 60)):
    """sirip punggung rendah di garis tengah tudung (Pari Manta G4, revisi: 'kepala kubah botak seperti jamur'): bilah baji dari ubun-ubun
    depan lewat puncak ke tengkuk (sudut elevasi ph[0] di depan → ph[1] di belakang), tinggi maks `tinggi` di sepertiga belakang, punggung
    bilah bertepi tabung mat_tepi. Kaku ke kepala; tidak tegak seperti jengger (tinggi ≤ 3,5 cm, memanjang 20+ cm)."""
    ss = np.linspace(0.0, 1.0, n)
    a = -ph[0] + (ph[0] + ph[1]) * ss   # < 0 = depan (θ 0), > 0 = belakang (θ π)
    ctr = np.array([0.0, B.yc, B.zc])
    luar = np.array([nrm(B.skull(0.0 if x < 0 else math.pi, abs(x), 0.0) - ctr) for x in a])
    dasar = []
    for d in luar:   # r1: pangkal di elipsoid tengkorak tenggelam di dalam tudung (bagian belakang hilang) → pangkal di permukaan TERLUAR (sinar dari luar)
        hit = B.ray(ctr + d * 0.30, -d, 0.30)[0]
        dasar.append((hit if hit is not None else ctr + d * 0.115) - d * benam)
    dasar = np.array(dasar)
    h = tinggi * np.sin(np.clip(ss, 0, 1) ** 1.5 * math.pi) ** 0.7
    punc = dasar + luar * (h + benam + 0.004)[:, None]
    m = Mesh('sirip_tudung', mat, ('bone', 'head'), tris=tris[0], prio=1.4)
    m.grid(np.stack([dasar + [tebal, 0.0, 0.0], punc + [tebal * 0.25, 0.0, 0.0]]))
    m.grid(np.stack([punc - [tebal * 0.25, 0.0, 0.0], dasar - [tebal, 0.0, 0.0]]))
    tp = Mesh('sirip_tudung_tepi', mat_tepi, ('bone', 'head'), tris=tris[1], prio=1.5)
    tp.tube(punc, 0.0042, n=5, caps=True)
    return [m, tp]


def _grid_padat(m, pts, wrap=False, mask=None):
    """Mesh.grid dengan topeng sel, tetapi verteks yang tak dipakai sel mana pun dibuang (bukaan besar: tanpa verteks lepas)"""
    t = Mesh('_', None, None); t.grid(pts, wrap=wrap, mask=mask)
    if not t.P:
        return
    P, UV, Q, T = t.P[0], t.UV[0], t.Q[0], t.T[0]
    pakai = np.unique(T); peta = -np.ones(len(P), dtype=np.int64); peta[pakai] = np.arange(len(pakai))
    m._add(P[pakai], UV[pakai], peta[T], Q[pakai])


def helm_pari(B, mat_tudung, mat_bibir, mat_pelat, mat_lis, mat_visor=None, y0=1.468, lift=0.004, nt=48, nr=30, buka=(0.020, -0.128, 0.78), pangkat=2.6,
              r_bibir=0.0055, tp=0.009, tepi=(0.036, -0.030, -0.062), cuping=(0.95, 0.52, 0.050, -0.108, 0.022), sirip=0.05,
              visor=(-0.019, 0.015, 0.64, 0.007), tris=(620, 260, 420, 320, 130, 70, 150, 60, 110, 90)):
    """helm pari manta (Pari Manta putaran desain 2, desain sendiri; mengganti tudung CC0 + tudung_tutup + kerah_leher + sirip_kepala +
    sirip_tudung): (1) tudung selam HALUS di atas permukaan terluar kepala–leher (pola tudung_kawah: sinar dari luar + lift, y0 = pangkal
    leher) dengan bukaan wajah superelips (buka = (atas, bawah) relatif tinggi mata, setengah lebar sudut; verteks tepi digeser tepat ke
    garis bukaan → tepi mulus) + bibir karet tabung di tepi bukaan; (2) pelat mahkota `tp` m di atas tudung dari ubun-ubun sampai garis
    tepi (tepi = y relatif mata di depan, di belakang telinga, di tengkuk) + lis tabung di tepinya; (3) dua cuping sirip kepala pipih dari
    pelipis ke depan-bawah di sisi pipi (cuping = (sudut pangkal, sudut ujung, y pangkal, y ujung relatif mata, setengah lebar); arahan G4
    §5.2: melengkung depan-bawah, tumpul, tidak tegak; tebal + angkat ≤ 1 cm = E5 pipi kanan) bertepi lis; (4) sirip punggung rendah di garis
    tengah pelat. Bobot tudung dada → kepala (seperti kulit leher), sisanya kaku ke kepala."""
    ye, ze = eye_center(B)
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    ys = np.linspace(B.top - 0.01, y0, nr)
    zx = B.zc - 0.01
    r = np.zeros((nr, nt))
    for i, y in enumerate(ys):
        # = tudung_kawah (E4: leher sempit dekat lekuk popor); p2: 0,072 → 0,105 dilandaikan di 1,56–1,60 (anak tangga di tengkuk = gulungan)
        # p3: di atas 1,60 tanpa batas (batas 0,105 di tengkuk 1,60–1,63 menenggelamkan tudung di bawah kulit = bercak cokelat)
        rmax = 0.10 if y < 1.47 else (0.072 if y < 1.56 else (0.072 + 0.033 * (y - 1.56) / 0.04 if y < 1.60 else None))
        ring = _outer_ring(B, y, th, axis=(0.0, zx), r0=0.3, rmax=rmax, lift=0.0)
        r[i] = np.hypot(ring[:, 0], ring[:, 2] - zx)
        if y >= ye - 0.10:
            for _ in range(3):
                r[i] = np.maximum(r[i], (np.roll(r[i], 1) + r[i] + np.roll(r[i], -1)) / 3)
    dpn = np.cos(th) > 0.2
    for _ in range(2):   # dagu → leher depan: anak tangga di bawah dagu dilandaikan (hanya separuh depan, di atas zona popor)
        for i in range(1, nr - 1):
            if ys[i] >= 1.56:
                r[i, dpn] = np.maximum(r[i, dpn], (r[i - 1, dpn] + r[i, dpn] + r[i + 1, dpn]) / 3)
    r += lift
    dy = ys[0] - ys[1]; dth = th[1] - th[0]

    def rad(t, y):
        t, y = np.broadcast_arrays(np.asarray(t, dtype=np.float64), np.asarray(y, dtype=np.float64))
        fi = np.clip((ys[0] - y) / dy, 0, nr - 1.001); fk = ((t - th[0]) / dth) % nt
        i0 = np.floor(fi).astype(int); k0 = np.floor(fk).astype(int) % nt; a = fi - i0; b = fk - np.floor(fk); k1 = (k0 + 1) % nt
        return (r[i0, k0] * (1 - b) + r[i0, k1] * b) * (1 - a) + (r[i0 + 1, k0] * (1 - b) + r[i0 + 1, k1] * b) * a

    def pos(t, y, d=0.0):
        t, y = np.broadcast_arrays(np.asarray(t, dtype=np.float64), np.asarray(y, dtype=np.float64)); rr = rad(t, y) + d
        return np.stack([rr * np.sin(t), y, zx + rr * np.cos(t)], axis=-1)

    wsp = ('fn', neck_head_w(1.55, 1.66))
    # (1) tudung + bukaan wajah
    TH, YS = np.meshgrid(th, ys)
    yc_, hy, t0 = ye + 0.5 * (buka[0] + buka[1]), 0.5 * (buka[0] - buka[1]), buka[2]
    e = (np.abs(TH) / t0) ** pangkat + (np.abs(YS - yc_) / hy) ** pangkat
    ins = e < 1.0
    sk = np.where(ins, np.maximum(e, 1e-3) ** (-1.0 / pangkat), 1.0)
    rows = pos(TH * sk, yc_ + (YS - yc_) * sk)
    iw = np.concatenate([ins, ins[:, :1]], axis=1)
    mk = ~(iw[:-1, :-1] & iw[:-1, 1:] & iw[1:, 1:] & iw[1:, :-1])
    top = np.tile(np.array([0.0, B.top + lift, B.zc]), (1, nt, 1))
    m = Mesh('tudung', mat_tudung, wsp, tris=tris[0], prio=1.1)
    _grid_padat(m, np.concatenate([top, rows], axis=0), wrap=True, mask=np.concatenate([np.ones((1, nt), dtype=bool), mk], axis=0))
    sa = np.linspace(-0.5 * math.pi, 1.5 * math.pi, 45)
    tb = t0 * np.sign(np.cos(sa)) * np.abs(np.cos(sa)) ** (2 / pangkat); yb = yc_ + hy * np.sign(np.sin(sa)) * np.abs(np.sin(sa)) ** (2 / pangkat)
    lp = Mesh('tudung_bibir', mat_bibir, wsp, tris=tris[1], prio=1.3)
    lp.tube(pos(tb, yb, 0.001), r_bibir, n=6, caps=False, up=(0, 0, 1))
    # p3: kerah pelat kerucut pendek di pangkal leher (garis leher baju selam CC0 bergerigi tertutup; lingkaran rata, bukan sinar per sudut)
    tk = np.concatenate([th, th[:1]]); rk_ = rad(tk, y0 + 0.012)
    kr = Mesh('kerah_pelat', mat_pelat, ('bone', 'chest'), tris=130, prio=1.2)
    kr.grid(np.stack([np.stack([(rk_ + 0.006 + (0.100 - rk_ - 0.006) * f) * np.sin(tk), np.full(len(tk), y0 + 0.012 - 0.047 * f), zx + (rk_ + 0.006 + (0.100 - rk_ - 0.006) * f) * np.cos(tk)], axis=-1) for f in (0.0, 0.5, 1.0)]))
    lp.tube(pos(tk, y0 + 0.014, 0.004), 0.0048, n=6, caps=False)
    out = [m, lp, kr]
    if mat_visor is not None:   # (5) visor pita sempit menyala di depan mata (p2 K4: dua lensa bulat = 'mata boneka'; bukan masker lebar: tinggi 3,4 cm)
        tv = np.linspace(-visor[2], visor[2], 17); yv = ye + np.linspace(visor[1], visor[0], 5)
        rc = float(rad(np.linspace(-0.3, 0.3, 9), ye).max()) + visor[3]
        bl_ = sstep(0.34, visor[2], np.abs(tv)); rv = rc * (1 - bl_) + (rad(tv, ye) + 0.003) * bl_
        V = np.zeros((5, 17, 3))
        for i, y in enumerate(yv):
            rr_ = rv + 0.003 * (1 - (2 * i / 4 - 1) ** 2) * (1 - bl_)
            V[i] = np.stack([rr_ * np.sin(tv), np.full(17, y), zx + rr_ * np.cos(tv)], axis=-1)
        vs_ = Mesh('visor', mat_visor, ('bone', 'head'), tris=tris[8], prio=1.6)
        vs_.grid(V[:, ::-1])
        vb = Mesh('visor_bingkai', mat_bibir, ('bone', 'head'), tris=tris[9], prio=1.6)
        vb.tube(V[4] + [0.0, -0.0015, 0.0], 0.0036, n=5, caps=True)   # p3: hanya bingkai bawah (tepi atas = bibir tudung)
        out += [vs_, vb]
    # (2) pelat mahkota + lis tepi
    c = np.array([0.0, B.yc, B.zc]); at = np.abs(th)
    brim = ye + tepi[0] + (tepi[1] - tepi[0]) * sstep(1.15, 1.75, at) + (tepi[2] - tepi[1]) * sstep(2.2, 2.9, at)
    Yp = np.maximum(YS, brim[None, :])
    luar = lambda P, d: P + (P - c) / np.maximum(np.linalg.norm(P - c, axis=-1, keepdims=True), 1e-9) * d
    prow = luar(pos(TH, Yp), tp)
    atas = YS > brim[None, :]; aw = np.concatenate([atas, atas[:, :1]], axis=1)
    pm = aw[:-1, :-1] & aw[:-1, 1:]
    ptop = np.tile(np.array([0.0, B.top + lift + tp, B.zc]), (1, nt, 1))
    pl = Mesh('helm_pelat', mat_pelat, ('bone', 'head'), tris=tris[2], prio=1.3)
    _grid_padat(pl, np.concatenate([ptop, prow], axis=0), wrap=True, mask=np.concatenate([np.ones((1, nt), dtype=bool), pm], axis=0))
    tl = np.concatenate([th, th[:1]]); bl = np.concatenate([brim, brim[:1]])
    ls = Mesh('helm_lis', mat_lis, ('bone', 'head'), tris=tris[3], prio=1.5)
    ls.tube(luar(pos(tl, bl), tp * 0.5), 0.0065, n=6, caps=False)
    out += [pl, ls]
    # (3) cuping sirip kepala (pelindung pipi)
    n_s, n_u = 11, 5
    for S, sg in (('L', 1.0), ('R', -1.0)):
        ss = np.linspace(0.0, 1.0, n_s)
        tc = cuping[0] + (cuping[1] - cuping[0]) * ss ** 1.3; yc2 = ye + cuping[2] + (cuping[3] - cuping[2]) * ss ** 0.85
        w = cuping[4] * np.where(ss < 0.55, 0.62 + 0.38 * np.sin(np.clip(ss / 0.55, 0, 1) * math.pi / 2), np.sqrt(np.clip(1 - ((ss - 0.55) / 0.45) ** 2, 0, 1)) * 0.93 + 0.07)
        rr = 0.10; dt_ = np.gradient(tc) * rr; dy_ = np.gradient(yc2); ln = np.maximum(np.hypot(dt_, dy_), 1e-9)
        nt_, ny_ = -dy_ / ln, dt_ / ln   # melintang jalur, di ruang (busur, y)
        us = np.linspace(-1.0, 1.0, n_u)
        T = tc[:, None] + nt_[:, None] * w[:, None] * us[None, :] / rr; Y = yc2[:, None] + ny_[:, None] * w[:, None] * us[None, :]
        ang = 0.0055 + 0.0035 * ss[:, None] + 0.0 * us[None, :]
        tb_ = 0.0045 * (1 - 0.55 * us[None, :] ** 2) * (1 - 0.5 * ss[:, None] ** 3)
        dlm = pos(sg * T, Y, ang); lr = pos(sg * T, Y, ang + tb_)
        cp = Mesh('cuping_' + S, mat_pelat, ('bone', 'head'), tris=tris[4], prio=1.5)
        cp.grid(lr if sg > 0 else lr[:, ::-1]); cp.grid(dlm[:, ::-1] if sg > 0 else dlm)
        tepi_ = np.concatenate([lr[:, 0], lr[-1, 1:-1], lr[::-1, -1]], axis=0)
        ct = Mesh('cuping_lis_' + S, mat_lis, ('bone', 'head'), tris=tris[5], prio=1.6)
        ct.tube((tepi_ + np.concatenate([dlm[:, 0], dlm[-1, 1:-1], dlm[::-1, -1]], axis=0)) * 0.5, 0.0034, n=5, caps=True, up=(0, 0, 1))
        out += [cp, ct]
    # (4) sirip punggung di garis tengah pelat
    kd = (nt // 2 - 1, nt // 2); kb = (0, nt - 1)
    yb_ = float(brim[0]) + 0.012
    ib = [i for i in range(nr) if ys[i] > yb_]
    dep = [0.5 * (prow[i, kd[0]] + prow[i, kd[1]]) for i in (2, 1, 0)]
    blk = [0.5 * (prow[i, kb[0]] + prow[i, kb[1]]) for i in ib]
    dasar = np.array(dep + [ptop[0, 0]] + blk); dasar[:, 0] = 0.0
    sl = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(dasar, axis=0), axis=1))]); sl /= sl[-1]
    hh = sirip * np.sin(np.clip(sl, 0, 1) ** 1.4 * math.pi) ** 0.75
    ld = (dasar - c) / np.linalg.norm(dasar - c, axis=1, keepdims=True); ld[:, 0] = 0.0
    punc = dasar + ld * hh[:, None]; das2 = dasar - ld * 0.003
    sp = Mesh('helm_sirip', mat_pelat, ('bone', 'head'), tris=tris[6], prio=1.4)
    sp.grid(np.stack([das2 + [0.008, 0.0, 0.0], punc + [0.002, 0.0, 0.0]]))
    sp.grid(np.stack([punc - [0.002, 0.0, 0.0], das2 - [0.008, 0.0, 0.0]]))
    st = Mesh('helm_sirip_tepi', mat_lis, ('bone', 'head'), tris=tris[7], prio=1.5)
    st.tube(punc, 0.0042, n=5, caps=True)
    out += [sp, st]
    print(f'     helm_pari: mata y {ye:.3f} · bukaan y {ye + buka[1]:.3f}..{ye + buka[0]:.3f} · tepi pelat depan {ye + tepi[0]:.3f} · puncak {B.top:.3f}')
    return out


def sabuk_mutiara(B, mat_sabuk, mat_mutiara, mat_gesper, y=(0.975, 1.02), sudut=(0.62, 1.12, 1.62, -1.62, -1.12, -0.62, 2.45, -2.45), r=0.017, tris=(160, 330, 70)):
    """sabuk pemberat bermutiara (Pari Manta G4, revisi: perut putih terbaca celemek → sabuk gelap memotong bidang putih di pinggul): pita
    + mutiara bulat Ø ≥ 3 cm di `sudut` keliling + gesper kerang bundar di tengah depan (mat_gesper = karang merah muda, aksen bundel
    Terumbu Raja)"""
    ys = np.linspace(y[0], y[1], 3); zc, R, th = B.hull(ys, nb=40)
    b = Mesh('sabuk', mat_sabuk, ('skin',), tris=tris[0], prio=1.1)
    b.grid(B.ring_pts(ys, zc, R, th, np.array([0.012, 0.016, 0.012])), wrap=True)
    ym = 0.5 * (y[0] + y[1])
    w = Mesh('sabuk_mutiara', mat_mutiara, ('skin',), tris=tris[1], prio=1.3)
    for a in sudut:
        j = int(np.argmin(np.abs(th - a))); d = np.array([math.sin(a), 0.0, math.cos(a)])
        w.ellipsoid(np.array([0.0, ym, zc[1]]) + d * (R[1][j] + 0.020), r, r, r, nu=10, nv=6)
    j0 = int(np.argmin(np.abs(th)))
    g = Mesh('sabuk_gesper', mat_gesper, ('skin',), tris=tris[2], prio=1.4)
    g.ellipsoid([0.0, ym, zc[1] + R[1][j0] + 0.020], 0.030, 0.026, 0.012, nu=12, nv=6)
    return [b, w, g]


def sirip_betis(B, mat, mat_ikat, y=0.34, panjang=0.17, lebar=0.07, lift=0.008, sudut=1.72, tris=(60, 40)):
    """sirip betis terlipat (Pari Manta G4): di sisi LUAR tiap betis (sudut keliling ±`sudut`) satu bilah sirip pipih dua lapis mengarah ke
    bawah-belakang + kancing pangkal kecil (mat_ikat). a1: pita ikat melingkar betis di y 0,40 menumbuk paha saat jongkok (kapsul paha
    8,65 cm) → tanpa pita, sirip di sisi luar & lebih rendah. Kaku ke betis."""
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        a = sg * sudut
        p = _outer_ring(B, y, [a], axis=(sg * 0.1, 0.0), r0=0.16, rmax=0.11, lift=lift, tree=_kaki_tree(B, S))[0]
        d0 = np.array([math.sin(a), 0.0, math.cos(a)])
        m = Mesh('sirip_betis_' + S, mat, ('bone', 'shin' + S), tris=tris[0], prio=1.2)
        for k, (L, dz) in enumerate(((panjang, 0.0), (panjang * 0.72, 0.006))):
            m.leaf(p + d0 * dz + np.array([0.0, 0.02, 0.0]), nrm(np.array([0.0, -1.0, -0.30]) + d0 * 0.22), np.cross(d0, [0.0, 1.0, 0.0]) * sg, L, lebar * (1.0 - 0.2 * k), nu=3, nv=6, bend=0.0, cup=0.04, tip=0.5, base=0.45)
        out.append(m)
        kc = Mesh('sirip_ikat_' + S, mat_ikat, ('bone', 'shin' + S), tris=tris[1], prio=1.3)
        kc.ellipsoid(p + d0 * 0.004 + np.array([0.0, 0.022, 0.0]), 0.014, 0.014, 0.014, nu=8, nv=5, R=np.stack([np.cross(d0, [0.0, 1.0, 0.0]), [0.0, 1.0, 0.0], d0 * 0.5], axis=1))
        out.append(kc)
    return out


# ---------- KOSTUM BUNDEL G4: Penari Cendrawasih ----------
def _bilah_jalur(m, path, w, hint, cup=0.05, tip=0.45, base=0.30, nu=3, pilin=0.0):
    """bilah bulu panjang mengikuti jalur lengkung path (k, 3): lebar maks w, profil daun (pangkal `base` → penuh di `tip` → lancip),
    bidang bilah menghadap `hint`, penampang cekung `cup`, dipilin `pilin` rad sepanjang jalur. q = (u −1..1, v 0..1)"""
    path = np.asarray(path, dtype=np.float64); k = len(path)
    tg = np.gradient(path, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
    vs = np.linspace(0, 1, k); us = np.linspace(-1, 1, nu)
    prof = np.where(vs < tip, base + (1 - base) * np.sin(np.clip(vs / tip, 0, 1) * math.pi / 2) ** 0.8, np.sqrt(np.clip(1 - ((vs - tip) / (1 - tip)) ** 2, 0, 1)) * 0.94 + 0.06)
    pts = np.zeros((k, nu, 3)); q = np.zeros((k, nu, 2))
    for i in range(k):
        side = np.cross(tg[i], hint)
        if np.linalg.norm(side) < 1e-4:
            side = np.cross(tg[i], [1.0, 0.0, 0.0])
        side = nrm(side); nor = np.cross(side, tg[i])
        a = pilin * vs[i]
        side, nor = side * math.cos(a) + nor * math.sin(a), nor * math.cos(a) - side * math.sin(a)
        for j, u in enumerate(us):
            pts[i, j] = path[i] + side * (0.5 * w * prof[i] * u) - nor * (cup * w * (1 - u * u) * prof[i])
            q[i, j] = (u, vs[i])
    m.grid(pts, q=q)
    return pts


def kaskade_surai(B, mat, mat_pangkal, y0=1.27, puncak=(1.60, 1.54, 1.46), s_puncak=(0.38, 0.40, 0.43), n=(16, 15, 13), x_ujung=(-0.21, 0.355), z_ujung=(-0.33, -0.372),
                  lebar=(0.074, 0.066, 0.058), nv=11, pegas=None, tris=(2300, 90)):
    """kaskade surai punggung ASIMETRIS (Penari Cendrawasih G4, desain sendiri; arahan induk §5.11 + G4 §5.3): tiga lapis bilah bulu panjang
    naik dari satu pangkal di antara belikat (y0), melengkung seperti air mancur (puncak busur ≤ 1,62) lalu jatuh ke belakang-KIRI
    (x ujung condong ke +x). Tiap bilah = lintasan balistik: y(s) = y0 + a·s − b·s², x menjauh lambat (s^1,35: di y 1,2–1,35 saat naik
    |x| ≤ 0,14 → E10), z cepat ke belakang (saat jatuh melewati y 1,2–1,35 z ≤ −0,26 → E10; terbelakang ≥ −0,38 → E3). Lapis 0 terpanjang
    & terluar, lapis 2 terpendek & paling atas. Bukan kipas radial simetris, bukan sayap (kata gagal: Garuda, merak, malaikat).
    Pegas: 4 rantai × 2 ruas (induk dada) menurut kuartil arah jatuh; bobot chain_w tiap bilah ke rantai kelompoknya."""
    zs = [h[2] for h in (B.ray((x_, y0, -0.6), (0.0, 0.0, 1.0), 0.75)[0] for x_ in (-0.03, 0.0, 0.03)) if h is not None]
    zb = (min(zs) if zs else -0.12) - 0.012
    root = np.array([0.012, y0, zb])
    paths = []
    for L in range(3):
        for k in range(n[L]):
            f = (k + 0.5 + 0.35 * (_hash1(L, k, 7) - 0.5)) / n[L]
            ya = puncak[L] - 0.03 * _hash1(L, k, 11); sp = s_puncak[L] + 0.025 * (_hash1(L, k, 13) - 0.5)
            b = (ya - y0) / sp ** 2; a = 2 * b * sp
            xe = x_ujung[0] + (x_ujung[1] - x_ujung[0]) * f ** 0.85
            ze = z_ujung[0] + (z_ujung[1] - z_ujung[0]) * (1 - abs(2 * f - 1)) - 0.010 * L
            ze = max(ze, -0.360)   # a2: pilin bilah menambah ±1 cm → E3 terlanggar (−0,385)
            x0 = root[0] + 0.030 * (2 * f - 1); z0 = root[2] - 0.006 * L
            ss = np.linspace(0.0, 1.0, nv) ** 0.9
            P = np.stack([x0 + (xe - x0) * ss ** 1.35, y0 + a * ss - b * ss ** 2, z0 + (ze - z0) * (1 - (1 - ss) ** 2.6)], axis=1)
            paths.append((L, f, P))
    grp = lambda f: min(3, int(f * 4))
    pw = pegas or dict(stiff=20, damp=3.6, grav=0.4, slack=0.05, limit=18)
    ch = {}
    for g in range(4):
        Pm = np.mean([P for _L, f, P in paths if grp(f) == g], axis=0)
        pts = [root.copy(), Pm[int(nv * 0.5)], Pm[-1]]
        ch[g] = (pts, add_chain(B, f'surai{g}', 'chest', pts, out=(0.3, 0.0, -1.0), **pw))
    out = []; sel = np.zeros((140, 160), dtype=bool)
    for g in range(4):
        pts, j = ch[g]
        m = Mesh(f'surai{g}', mat, ('fn', (lambda P, pts=pts, j=j: chain_w(P, pts, j, 'chest', base=0.30, knee=0.05))), tris=tris[0] // 4, prio=1.2)
        for L, f, P in paths:
            if grp(f) != g:
                continue
            G = _bilah_jalur(m, P, lebar[L] * (0.9 + 0.2 * _hash1(L, int(f * 97), 3)), np.array([0.25 * (2 * f - 1), 0.35, -1.0]), cup=0.06, pilin=1.5 * (_hash1(L, int(f * 97), 5) - 0.5))
            for i in range(len(G) - 1):   # luas proyeksi belakang (bidang xy), kisi 1 cm
                for t in np.linspace(0, 1, 6):
                    row = G[i] * (1 - t) + G[i + 1] * t
                    for u in np.linspace(0, 1, 7):
                        p = row[0] * (1 - u) + row[-1] * u
                        ix, iy = int((p[0] + 0.6) * 100), int((p[1] - 0.5) * 100)
                        if 0 <= ix < 140 and 0 <= iy < 160:
                            sel[ix, iy] = True
        out.append(m)
    pk = Mesh('surai_pangkal', mat_pangkal, ('bone', 'chest'), tris=tris[1], prio=1.4)
    pk.ellipsoid(root + np.array([0.0, -0.005, 0.004]), 0.040, 0.050, 0.022, nu=10, nv=6)
    allp = np.concatenate([P for _L, _f, P in paths])
    C3.log(f'   kaskade surai: pangkal {root.round(3).tolist()}, {len(paths)} bilah, puncak {allp[:, 1].max():.3f}, bawah {allp[:, 1].min():.3f}, x {allp[:, 0].min():.3f}…{allp[:, 0].max():.3f}, '
           f'terbelakang {allp[:, 2].min():.3f}, luas proyeksi ±{sel.sum() * 1e-4:.3f} m²')
    return out + [pk]


def mahkota_bulu(B, mat_dasar, mat_bulu, mat_pita, mat_kawat, mat_keping, t=0.015, depan=0.046, kawat=((-0.034, 0.105, -0.42), (0.0, 0.125, 0.0), (0.034, 0.105, 0.42)),
                 r_kawat=0.0043, keping=0.020, tris=(420, 760, 110, 130, 110)):
    """mahkota bulu (Penari Cendrawasih G4, desain sendiri): kopiah rapat mengikuti tengkorak sampai tengkuk (menutup ubun-ubun), empat baris
    bulu pendek menyisir ke belakang di atasnya, pita zamrud di dahi, dan TIGA kawat tegak Ø ≥ 8 mm melengkung ke belakang berujung keping
    pipih (bukan antena kembar, bukan mahkota putri). kawat = (x pangkal, panjang, condong samping). Pegas: 3 rantai × 1 ruas (induk kepala)."""
    brim = lambda th: B.yc + np.where(np.cos(th) >= -0.32, depan, np.where(np.cos(th) >= -0.72, depan - 0.13 * (-0.32 - np.cos(th)) / 0.4, -0.084 + 0.012 * np.clip(-np.cos(th) - 0.72, 0, 1)))   # c2: pita di kotak pipi kanan (E5) → tepi baru turun di belakang telinga
    out = []
    cap = Mesh('mahkota', mat_dasar, ('bone', 'head'), tris=tris[0], prio=1.5)
    rows, th = B.skull_shell(t, brim, nt=32, nr=9)
    cap.grid(rows, wrap=True)
    rim = np.stack([rows[-1], rows[-1] * [0.93, 1, 1]]); rim[1, :, 2] = B.zc + (rows[-1, :, 2] - B.zc) * 0.93
    cap.grid(rim, wrap=True)
    out.append(cap)
    fe = Mesh('mahkota_bulu', mat_bulu, ('bone', 'head'), tris=tris[1], prio=1.3)
    # baca buta 2: bulu di belakang kepala = 'gumpalan adonan / sarang kusut' → bulu hanya jambul di ubun-ubun; belakang kepala = kopiah bersih bermotif
    for r, (ph, nk, L) in enumerate(((0.30, 5, 0.080), (0.66, 8, 0.085))):   # revisi final: dua baris daun besar yang jelas
        for k in range(nk):
            # a4 (lembar baca buta): baris bulu simetris kiri-kanan terbaca 'wajah' di belakang kepala → arah, panjang, dan letak diacak
            a = (k + 0.5 * (r % 2) + 0.22 * (_hash1(r, k, 21) - 0.5)) / nk * 2 * math.pi - math.pi
            root = B.skull(a, ph + 0.04 * (_hash1(r, k, 22) - 0.5), t + 0.002)
            if root[1] < float(brim(np.array([a]))[0]) + 0.018:
                continue
            rad = nrm(root - np.array([0.0, B.yc, B.zc]))
            d = np.array([0.18 * (_hash1(r, k, 23) - 0.5), 0.10, -1.0]); d = nrm(d - rad * d.dot(rad) * 0.93)   # revisi: bulu berdiri = bayangan gelap 'kusut, berlubang' → rebah rapat seperti sisik
            fe.leaf(root, d, rad, L * (0.95 + 0.1 * _hash1(r, k, 24)), 0.070, nu=3, nv=4, bend=0.04, cup=0.05, tip=0.5, base=0.5)
    out.append(fe)
    pt = Mesh('mahkota_pita', mat_pita, ('bone', 'head'), tris=tris[2], prio=1.6)
    nt = 36
    th2 = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    yb = brim(th2)
    ring = np.zeros((3, nt, 3))
    for i, (dy, tt) in enumerate(((0.002, t + 0.003), (0.013, t + 0.0065), (0.024, t + 0.003))):
        ph = np.arccos(np.clip((yb + dy - B.yc) / (B.crv + tt), -1, 1))
        ring[i] = B.skull(th2, ph, tt)
    pt.grid(ring, wrap=True)
    out.append(pt)
    top = np.array([0.0, B.yc + B.crv + t - 0.006, B.zc - 0.030])
    kw = Mesh('mahkota_kawat', mat_kawat, None, tris=tris[3], prio=1.2)
    kp = Mesh('mahkota_keping', mat_keping, None, tris=tris[4], prio=1.4)
    rantai = []
    for k, (x0, L, sm) in enumerate(kawat):
        root = top + np.array([x0, -0.004 * abs(x0) / 0.03, 0.0])
        d0 = nrm(np.array([sm * 0.45, 0.50, -0.85])); d1 = nrm(np.array([sm * 0.85, -0.30, -0.95]))   # revisi (baca buta 1: 'antena serangga' kuat) → kawat rebah menyisir ke belakang, bukan tegak
        path = [root]
        for s in np.linspace(0.0, 1.0, 7)[1:]:
            path.append(path[-1] + nrm(d0 * (1 - s) + d1 * s) * (L / 6))
        path = np.array(path)
        kw.tube(path, np.linspace(r_kawat * 1.15, r_kawat, len(path)), n=6, caps=False)
        dt = nrm(path[-1] - path[-2])
        ex = nrm(np.cross(dt, [1.0, 0.0, 0.0])); ey = np.cross(dt, ex)
        kp.ellipsoid(path[-1] + dt * keping * 0.7, keping * 0.78, keping, 0.0045, nu=10, nv=5, R=np.stack([ey, dt, ex], axis=1))
        rantai.append((path, add_chain(B, f'kawat{k}', 'head', [path[0], path[-1] + dt * keping], stiff=24, damp=2.8, grav=0.2, slack=0.06, limit=24)))

    def wk(P):
        P = np.asarray(P, dtype=np.float64)
        O = np.zeros((len(P), NBW), dtype=np.float32)
        d2 = np.stack([np.min(np.linalg.norm(P[:, None] - pa[None], axis=2), axis=1) for pa, _j in rantai], axis=1)
        gs = np.argmin(d2, axis=1)
        for g, (pa, j) in enumerate(rantai):
            m = gs == g
            w = sstep(0.012, 0.075, np.linalg.norm(P - pa[0], axis=1)) * m
            O[:, j] += w; O[:, BI['head']] += (1 - w) * m
        return O
    kw.wspec = ('fn', wk); kp.wspec = ('fn', wk)
    out += [kw, kp]
    C3.log(f'   mahkota bulu: yc {B.yc:.3f} zc {B.zc:.3f} a {B.a:.3f} b {B.b:.3f} tepi depan y {B.yc + depan:.3f}, puncak kawat {max(float(pa[:, 1].max()) for pa, _j in rantai) + keping * 1.7:.3f}')
    return out


def epolet_surai(B, mat, mat_pangkal, x=0.158, z=-0.012, n=9, panjang=(0.17, 0.23), lebar=0.050, kanan=3, pegas=None, tris=(330, 60, 90)):
    """epolet surai (Penari Cendrawasih G4): bahu KIRI = sejumput bilah bulu dari puncak bahu, mengembang ke luar-belakang lalu jatuh menutup
    lengan atas (induk lengan atas kiri, 1 rantai × 2 ruas); bahu KANAN = `kanan` bilah pendek DI BELAKANG garis bahu (z < −0,03, kaku ke
    dada; separuh depan bahu kanan bersih, §2.2 E4)."""
    out = []
    hit = B.ray((x, 1.9, z), (0.0, -1.0, 0.0), 0.7)[0]
    root = (hit if hit is not None else np.array([x, 1.47, z])) + np.array([0.0, 0.010, 0.0])
    pts = [root, root + np.array([0.070, -0.075, -0.030]), root + np.array([0.095, -0.200, -0.045])]
    j = add_chain(B, 'epolet', 'armL', pts, out=(1.0, 0.0, -0.2), **(pegas or dict(stiff=26, damp=3.6, grav=0.35, slack=0.05, limit=16)))
    m = Mesh('epolet_surai', mat, ('fn', (lambda P: chain_w(P, pts, j, 'armL', base=0.30, knee=0.04))), tris=tris[0], prio=1.3)
    for k in range(n):
        f = k / (n - 1)
        a = math.radians(-55 + 215 * f)   # 0 = ke luar (+x), 90 = ke belakang
        L = panjang[0] + (panjang[1] - panjang[0]) * math.sin(f * math.pi) ** 0.7
        out_d = np.array([math.cos(a), 0.0, -math.sin(a)])
        path = [root + out_d * 0.012]
        for s in np.linspace(0.0, 1.0, 8)[1:]:
            d = nrm(out_d * (0.95 - 0.80 * s) + np.array([0.0, 0.30 - 1.25 * s, 0.0]))
            path.append(path[-1] + d * (L / 7))
        _bilah_jalur(m, np.array(path), lebar, out_d + np.array([0.0, 0.6, 0.0]), cup=0.07, tip=0.5, base=0.4)
    out.append(m)
    pk = Mesh('epolet_pangkal', mat_pangkal, ('bone', 'armL'), tris=tris[1], prio=1.4)
    pk.ellipsoid(root + np.array([0.0, -0.002, 0.0]), 0.030, 0.014, 0.030, nu=10, nv=5)
    out.append(pk)
    if kanan:
        hr = B.ray((-x + 0.012, 1.9, -0.052), (0.0, -1.0, 0.0), 0.7)[0]
        rr = (hr if hr is not None else np.array([-x, 1.46, -0.052])) + np.array([0.0, 0.006, 0.0])
        mr = Mesh('epolet_kanan', mat, ('bone', 'chest'), tris=tris[2], prio=1.2)
        for k in range(kanan):
            a = math.radians(35 + 40 * k)   # 0 = ke luar (−x), 90 = ke belakang
            out_d = np.array([-math.cos(a), 0.0, -math.sin(a)])
            path = [rr + out_d * 0.008]
            for s in np.linspace(0.0, 1.0, 6)[1:]:
                path.append(path[-1] + nrm(out_d * (0.9 - 0.7 * s) + np.array([0.0, 0.2 - 1.2 * s, 0.0])) * (0.11 / 5))
            _bilah_jalur(mr, np.array(path), lebar * 0.8, out_d + np.array([0.0, 0.6, 0.0]), cup=0.07, tip=0.5, base=0.4)
        out.append(mr)
    return out


def gelang_kaki_bulu(B, mat, mat_ikat, y=0.215, n=9, panjang=0.085, lebar=0.046, lift=0.006, tris=(110, 60)):
    """gelang kaki bulu (Penari Cendrawasih G4): pita ikat melingkar di atas mata kaki + `n` bilah bulu pendek jatuh ke bawah-luar. Kaku ke
    betis."""
    out = []
    for S, sg in (('L', 1), ('R', -1)):
        th = (np.arange(16) + 0.5) / 16 * 2 * math.pi - math.pi
        tree = _kaki_tree(B, S)
        r0 = _outer_ring(B, y, th, axis=(sg * 0.1, 0.0), r0=0.16, rmax=0.085, lift=lift, tree=tree)
        r1 = _outer_ring(B, y + 0.022, th, axis=(sg * 0.1, 0.0), r0=0.16, rmax=0.085, lift=lift, tree=tree)
        ik = Mesh('gelang_kaki_' + S, mat_ikat, ('bone', 'shin' + S), tris=tris[1], prio=1.3)
        ik.grid(np.stack([r0, 0.5 * (r0 + r1) + (0.5 * (r0 + r1) - np.array([r0[:, 0].mean(), 0.0, r0[:, 2].mean()])) * [0.06, 0.0, 0.06], r1]), wrap=True)
        out.append(ik)
        m = Mesh('bulu_kaki_' + S, mat, ('bone', 'shin' + S), tris=tris[0], prio=1.2)
        ctr = np.array([r0[:, 0].mean(), y, r0[:, 2].mean()])
        for k in range(n):
            a = (k + 0.5) / n * 2 * math.pi - math.pi
            p = _outer_ring(B, y + 0.004, [a], axis=(sg * 0.1, 0.0), r0=0.16, rmax=0.085, lift=lift + 0.003, tree=tree)[0]
            rad = nrm((p - ctr) * [1.0, 0.0, 1.0])
            m.leaf(p, nrm(np.array([0.0, -1.0, 0.0]) + rad * 0.42), rad, panjang * (0.85 + 0.3 * _hash1(k, sg, 2)), lebar, nu=3, nv=4, bend=0.10, cup=0.08, tip=0.5, base=0.5)
        out.append(m)
    return out


def gorget(B, mat, mat_lis, r=(0.088, 0.106, 0.124, 0.142), yg=(1.505, 1.478, 1.448, 1.412), lift=0.019, depan=0.86, sisi=0.30, potong=0.80, potong_depan=0.58, nt=40, r_lis=0.0042, tris=(300, 150)):
    """kerah lebar bulat (Penari Cendrawasih G4; a1: pelat_dada pendek terbaca kemben) melingkari pangkal leher dan rebah di bahu, dada atas,
    dan belikat: empat cincin konsentris ditempelkan ke permukaan terdekat (+lift), lis tabung di tepi luar. Kolom yang masuk 6,5 cm dari
    lekuk popor bahu kanan-depan dibuang (§2.2 E4) → takik di kanan depan. Bobot = permukaan terdekat tanpa lengan."""
    th = (np.arange(nt) + 0.5) / nt * 2 * math.pi - math.pi
    P = np.zeros((len(r), nt, 3))
    for i, (ri, yi) in enumerate(zip(r, yg)):
        # a2: kapsul gorget×lengan 7,8 cm (udara 7,1) → kerah menyempit di atas bahu (lonjong depan-belakang)
        re = r[0] + (ri - r[0]) * (1 - sisi * np.sin(th) ** 2)
        g = np.stack([re * np.sin(th), np.full(nt, yi + (ri - re) * 0.25), re * np.cos(th) * np.where(np.cos(th) > 0, depan, 1.0) - 0.012], axis=1)
        ctr0 = np.array([0.0, 1.34, -0.012])
        for j in range(nt):   # c7: titik terdekat jatuh ke kulit di BAWAH baju → sinar dari luar ke dalam (permukaan terluar)
            d = nrm(g[j] - ctr0)
            hit = B.ray(g[j] + d * 0.25, -d, 0.5)[0]
            P[i, j] = (hit if hit is not None else g[j]) + d * (lift - 0.002 * i)
        for _ in range(2):   # c6: tempelan titik terdekat bergerigi → dihaluskan melingkar
            P[i] = 0.25 * np.roll(P[i], 1, axis=0) + 0.5 * P[i] + 0.25 * np.roll(P[i], -1, axis=0)
    for i in range(1, len(r)):   # cincin tidak boleh naik lagi ke luar (rebah)
        P[i, :, 1] = np.minimum(P[i, :, 1], P[i - 1, :, 1] - 0.004)
    lek = np.array([[-0.148, 1.54], [-0.122, 1.543]])
    # a3: padGap popor gagal (kerah menebalkan lekuk bahu kanan) dan kapsul kerah×lengan → kolom yang cincin terluarnya masuk zona
    # lekuk popor dibuang utuh (kerah terbuka di bahu kanan-depan); dengan `sisi` besar kerah = lidah depan + lidah belakang + tali bahu kiri
    # a4: kapsul gorget_lis×lengan kiri 7,6 cm (udara 7,0; batas 3,0) walau kerah disempitkan → kerah TIDAK melewati puncak bahu:
    # dua lidah terpisah (depan dan belakang), kolom |sin θ| > `potong` dibuang di kedua sisi (zona lekuk popor ikut terbuang)
    ws = ('fn', surface_w(B, 'all', 4, lengan=False))
    m = Mesh('gorget', mat, ws, tris=tris[0], prio=1.5)
    ls = Mesh('gorget_lis', mat_lis, ws, tris=tris[1], prio=1.6)
    P[0, :, 1] = np.minimum(P[0, :, 1], 1.515)
    ctr = np.array([0.0, 1.47, -0.012]); nb = 0
    for depan_ in (True, False):
        idx = [j for j in np.argsort(np.sin(th) if depan_ else -np.sin(th)) if (np.cos(th[j]) > 0) == depan_ and abs(math.sin(th[j])) <= (potong_depan if depan_ else potong)]
        G = P[:, idx]; nb += len(idx)
        # ujung lidah membulat: cincin luar ditarik ke dalam di tepi kiri-kanan
        f = 1 - 0.75 * (np.abs(np.linspace(-1, 1, len(idx))) ** 3)
        for i in range(1, len(r)):
            G[i] = G[0] + (G[i] - G[0]) * f[:, None]
        m.grid(G)
        dal = G[-1] + (ctr - G[-1]) * [0.05, 0.0, 0.05] + [0.0, -0.008, 0.0]
        m.grid(np.stack([G[-1], dal]))
        ls.tube(np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]), r_lis, n=5, caps=True)
    G = P
    C3.log(f'   gorget: dua lidah, {nb}/{nt} kolom dipakai, y tepi luar {G[-1][:, 1].min():.3f}…{G[-1][:, 1].max():.3f}, z {G[-1][:, 2].min():.3f}…{G[-1][:, 2].max():.3f}')
    return [m, ls]
