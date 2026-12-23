# Bahan & motif kostum (tools/blender/costumes.py) — murni numpy, dihitung per texel atlas. Semua motif buatan sendiri
# (parang, bulu, rajut, ripstop, anyaman): tidak ada tekstur pihak ketiga selain peta sumber aset MakeHuman CC0 (dipakai
# hanya sebagai bayangan lipatan / AO / normal; warnanya ditentukan ulang di sini).
#
# Fungsi bahan: fn(ctx, **param) → dict(alb (n,3) linear, rough (n,), metal (n,), h (n,) tinggi relief dalam meter [opsional],
# nor (n,3) normal tangen dari peta sumber [opsional]). ctx (per texel):
#   P, N   : posisi & normal pada pose diam game (meter; +Y atas, +Z depan, +X kiri karakter)
#   uv     : uv sumber bagian itu (bagian buatan sendiri: uv dalam METER), q: parameter ternormalkan bagian buatan (atau None)
#   ao     : oklusi sekitar per verteks (0..1), arm: bobot lengan (0..1), src(nama) → sampel peta sumber ('diffuse', 'normal', 'ao')
import math
import numpy as np


def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)
    if t.ndim == 1 and np.ndim(a) + np.ndim(b) > 1:
        t = t[:, None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


# ---------- derau ----------
def _hash(i, j, k=0, seed=0):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 974711) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def vnoise(x, y, z=None, seed=0):
    """derau nilai halus 2D/3D → 0..1"""
    z = np.zeros_like(x) if z is None else z
    xi, yi, zi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fy, fz = x - xi, y - yi, z - zi
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    out = 0
    for dz in (0, 1):
        for dy in (0, 1):
            for dx in (0, 1):
                w = (fx if dx else 1 - fx) * (fy if dy else 1 - fy) * (fz if dz else 1 - fz)
                out = out + w * _hash(xi + dx, yi + dy, zi + dz, seed)
    return out


def fbm(P, scale, octaves=4, seed=0):
    x, y, z = P[:, 0] * scale, P[:, 1] * scale, P[:, 2] * scale
    a, s, out, tot = 0.5, 1.0, 0, 0
    for o in range(octaves):
        out = out + a * vnoise(x * s, y * s, z * s, seed + o * 17); tot += a; a *= 0.5; s *= 2.03
    return out / tot


# ---------- koordinat permukaan ----------
def wrap_coords(ctx, R=0.17, arm_r=0.05):
    """(a, y): a = busur keliling (m) — badan/kaki mengelilingi sumbu Y; lengan mengelilingi sumbu lengannya sendiri"""
    P = ctx['P']
    a_body = np.arctan2(P[:, 0], P[:, 2]) * R
    sx = np.sign(P[:, 0])
    a_arm = np.arctan2((P[:, 0] - sx * 0.2) * sx, P[:, 2]) * arm_r * 1.6 + sx * 0.3
    arm = ctx.get('arm')
    if arm is None:
        return a_body, P[:, 1]
    return np.where(arm > 0.5, a_arm, a_body), P[:, 1]


def wrap_int(ctx, period, R=0.17, arm_r=0.05):
    """wrap_coords dengan jumlah periode BULAT di keliling (kostum bundel §2.6): busur = sudut × R', R' = n·period/2π dengan
    n = round(2πR/period), jadi motif berperiode `period` menyambung di garis tengah punggung (θ = ±π) dan di sisi dalam lengan.
    Assert: n ≥ 2 dan R' tidak bergeser > 25 % dari R (motif tidak terdistorsi)."""
    def fit(r):
        n = int(round(2 * math.pi * r / period))
        r2 = n * period / (2 * math.pi)
        assert n >= 2 and abs(r2 / r - 1) <= 0.25, f'wrap_int: periode {period} m tidak bisa bulat di keliling 2π·{r:.3f} m'
        assert abs(2 * math.pi * r2 / period - n) < 1e-9
        return r2
    Rb, Ra = fit(R), fit(arm_r * 1.6)
    P = ctx['P']
    a_body = np.arctan2(P[:, 0], P[:, 2]) * Rb
    sx = np.sign(P[:, 0])
    a_arm = np.arctan2((P[:, 0] - sx * 0.2) * sx, P[:, 2]) * Ra + sx * 0.3
    arm = ctx.get('arm')
    if arm is None:
        return a_body, P[:, 1]
    return np.where(arm > 0.5, a_arm, a_body), P[:, 1]


def shade(ctx, k=0.6, norm=True):
    """bayangan lipatan dari kecerahan diffuse sumber (dinormalkan ke rata-rata 1) × AO; tanpa sumber → AO saja"""
    s = ctx['src']('diffuse')
    ao = ctx['ao']
    if s is None:
        return 0.55 + 0.45 * ao
    lum = s[:, :3] @ np.array([0.2126, 0.7152, 0.0722])
    lum = lum / max(float(np.median(lum)), 1e-3) if norm else lum
    return (1 - k + k * np.clip(lum, 0.25, 1.6)) * (0.55 + 0.45 * ao)


def _out(ctx, alb, rough, metal=0.0, h=None, use_src_normal=True):
    n = len(ctx['P'])
    o = dict(alb=np.clip(alb, 0, 1), rough=np.broadcast_to(np.asarray(rough, dtype=np.float64), (n,)).copy(), metal=np.broadcast_to(np.asarray(metal, dtype=np.float64), (n,)).copy())
    if h is not None:
        o['h'] = h
    if use_src_normal:
        sn = ctx['src']('normal')
        if sn is not None:
            o['nor'] = sn[:, :3]
    return o


# ---------- kain polos ----------
def cloth(ctx, col='#333333', col2=None, rough=0.9, k=0.6, grain=0.08, weave=0.0, seed=0, manset=None, siku=0, kuk=None):
    """kain polos. manset = lebar (m) manset di ujung lengan baju; siku = jumlah lipatan di lekuk siku (revisi G1c A7, kampret Angklung:
    lengan tidak "sosis"): garis bayang + undak di normal, dari bobot lengan (ctx['arm']) dan tinggi pose diam, tanpa geometri.
    kuk = (y, kali) (kostum bundel G2 Ranger, kemeja lapangan): bahu belakang (punggung di atas y, bukan lengan) dikali `kali` + garis jahit
    melintang di y (punggung baju tidak polos datar); None = perilaku lama"""
    P = ctx['P']
    c = lin(col)
    f = fbm(P, 9.0, 3, seed)
    alb = c[None] * (1 - grain + 2 * grain * f)[:, None]
    if col2 is not None:  # belang lembut (kain pudar / dua warna benang)
        alb = mix(alb, lin(col2)[None] * np.ones((len(P), 1)), sstep(0.45, 0.75, fbm(P, 3.0, 3, seed + 5)) * 0.6)
    alb = alb * shade(ctx, k)[:, None]
    h = None
    if weave > 0:
        a, y = wrap_coords(ctx)
        h = 0.00025 * (np.sin(a * 2 * math.pi / weave) * np.sin(y * 2 * math.pi / weave))
    if manset is not None or siku:
        h = np.zeros(len(P)) if h is None else h
        gl = np.zeros(len(P))
        for sg in (1, -1):
            s = (ctx['arm'] > 0.5) & (P[:, 0] * sg > 0.12)
            if s.sum() < 50:
                continue
            ye, yt = np.percentile(P[s, 1], 0.5), np.percentile(P[s, 1], 99.5)
            d = P[:, 1] - ye
            if manset is not None:   # manset: undak 0,6 mm, garis bayang di tepi atas, jahitan putus-putus 4 mm di atas ujung
                h = h + np.where(s & (d < manset), 0.0006, 0.0)
                gl = np.maximum(gl, s * sstep(0.0022, 0.0006, np.abs(d - manset)) * 0.45)
                gl = np.maximum(gl, s * sstep(0.0012, 0.0004, np.abs(d - 0.004)) * (np.sin(np.arctan2(P[:, 0] - sg * 0.2, P[:, 2]) * 38) > 0.2) * 0.12)
            if siku:   # lipatan siku: garis melengkung di sisi depan-dalam lekuk siku
                ys = ye + 0.46 * (yt - ye)
                mid = s & (np.abs(P[:, 1] - ys) < 0.03)
                cx = float(np.median(P[mid, 0])) if mid.sum() > 8 else sg * 0.2
                u = np.clip((P[:, 0] - cx) / 0.04, -1, 1)
                dep = sstep(0.0, 0.45, ctx['N'][:, 2])
                for kk in range(siku):
                    yk = ys + (kk - (siku - 1) / 2) * 0.014 + 0.007 * u * u
                    ln = s * dep * sstep(0.0024, 0.0007, np.abs(P[:, 1] - yk)) * (1 - 0.3 * kk / max(siku - 1, 1))
                    gl = np.maximum(gl, ln * 0.32)
                    h = h - 0.0005 * ln
        alb = alb * (1 - gl)[:, None]
    if kuk is not None:
        h = np.zeros(len(P)) if h is None else h
        bk = (ctx['N'][:, 2] < -0.05) & (ctx['arm'] < 0.3)
        up = bk & (P[:, 1] > kuk[0])
        alb = alb * np.where(up, kuk[1], 1.0)[:, None]
        sm = bk * sstep(0.0026, 0.0008, np.abs(P[:, 1] - kuk[0]))
        st = bk * sstep(0.0012, 0.0004, np.abs(P[:, 1] - kuk[0] + 0.005)) * (np.sin(P[:, 0] * 2 * math.pi / 0.006) > 0.2)
        alb = alb * (1 - 0.35 * sm - 0.15 * st)[:, None]
        h = h - 0.0005 * sm + 0.0002 * up
    return _out(ctx, alb, rough + 0.06 * (f - 0.5), 0.0, h)


def ripstop(ctx, col='#1b1c20', rough=0.88, cell=0.012, seed=0, camo=None, camo_scale=9.0):
    """kain taktis: kisi benang penguat tipis. camo = [warna, warna]: loreng bercak (dua lapis derau) di atas warna dasar"""
    a, y = wrap_coords(ctx)
    g = np.maximum(np.abs(((a / cell) % 1) - 0.5), np.abs(((y / cell) % 1) - 0.5))
    line = sstep(0.40, 0.48, g)
    f = fbm(ctx['P'], 11.0, 3, seed)
    base = np.repeat(lin(col)[None], len(f), axis=0)
    for k, c in enumerate(camo or []):
        n = fbm(ctx['P'] * np.array([1.0, 0.55, 1.0]), camo_scale * (1 + 0.45 * k), 3, seed + 31 + 13 * k)
        base = mix(base, lin(c)[None], sstep(0.52 + 0.03 * k, 0.56 + 0.03 * k, n))
    alb = base * (0.9 + 0.2 * f)[:, None] * (1 + 0.22 * line)[:, None] * shade(ctx, 0.65)[:, None]
    return _out(ctx, alb, rough - 0.05 * line, 0.0, 0.00035 * line)


def knit(ctx, col='#17181b', rough=0.95, rib=0.009, center=(0.0, 0.0), seed=0):
    """rajut berusuk (balaclava): rusuk tegak mengelilingi kepala"""
    P = ctx['P']
    th = np.arctan2(P[:, 0] - center[0], P[:, 2] - center[1]) * 0.1
    r = 0.5 + 0.5 * np.sin(th * 2 * math.pi / rib)
    st = 0.5 + 0.5 * np.sin(P[:, 1] * 2 * math.pi / (rib * 0.6))
    f = fbm(P, 20.0, 2, seed)
    alb = lin(col)[None] * ((0.72 + 0.4 * r) * (0.93 + 0.1 * st) * (0.9 + 0.2 * f))[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0007 * r + 0.00015 * st, use_src_normal=False)


def leather(ctx, col='#1a1614', rough=0.55, k=0.5, seed=0):
    P = ctx['P']
    f = fbm(P, 35.0, 3, seed); g = fbm(P, 140.0, 2, seed + 3)
    alb = lin(col)[None] * (0.85 + 0.3 * f)[:, None] * shade(ctx, k)[:, None]
    return _out(ctx, alb, rough + 0.2 * (f - 0.5), 0.0, 0.0002 * g)


def nylon(ctx, col='#1f2126', col_web='#15161a', rough=0.82, web=0.0, seed=0):
    """cordura rompi; web > 0: pita MOLLE mendatar tiap `web` meter (lebar separuhnya), dijahit tegak tiap 3,8 cm"""
    P = ctx['P']
    f = fbm(P, 60.0, 2, seed)
    wv = np.sin(P[:, 0] * 2 * math.pi / 0.004) * np.sin(P[:, 1] * 2 * math.pi / 0.004)
    alb = lin(col)[None] * (0.86 + 0.28 * f)[:, None]
    h = 0.00012 * wv
    if web > 0:
        band = sstep(0.0, 0.08, 0.25 - np.abs(((P[:, 1] / web) % 1) - 0.5))
        a = np.arctan2(P[:, 0], P[:, 2]) * 0.17
        stitch = sstep(0.42, 0.47, np.abs(((a / 0.038) % 1) - 0.5)) * band
        alb = mix(alb, lin(col_web)[None] * (0.9 + 0.2 * f)[:, None], band)
        alb = alb * (1 - 0.45 * stitch)[:, None]
        h = h + 0.0012 * band - 0.0008 * stitch
    alb = alb * (0.5 + 0.5 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, h, use_src_normal=False)


def flat(ctx, col='#808080', rough=0.5, metal=0.0, edge=0.0, seed=0):
    """bahan keras polos (plastik, logam cat, kaca gelap): sedikit variasi + AO"""
    f = fbm(ctx['P'], 30.0, 3, seed)
    alb = lin(col)[None] * (0.92 + 0.16 * f)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.12 * (f - 0.5), metal, None, use_src_normal=False)


# ---------- logam ----------
GOLD = np.array([1.0, 0.72, 0.29])


def gold(ctx, tint=None, rough=0.3, dark=0.5, engrave=None, k=0.55, seed=0, accent=None, accent_at=None):
    """emas (logam = 1): warna dasar F0 emas; celah (AO rendah / diffuse sumber gelap) digelapkan seperti patina.
    engrave='feather' → ukiran sisik bulu bertumpuk; accent (heks) + accent_at(ctx) → topeng 0..1 email berwarna (non-logam)"""
    P = ctx['P']
    c = GOLD if tint is None else lin(tint)
    f = fbm(P, 22.0, 3, seed)
    s = ctx['src']('diffuse')
    cav = ctx['ao'].copy()
    if s is not None:  # diffuse sumber zirah: panel terang, celah & alur gelap → dipakai sebagai topeng alur
        lum = s[:, :3] @ np.array([0.2126, 0.7152, 0.0722])
        lum = lum / max(float(np.percentile(lum, 75)), 1e-3)
        cav = cav * np.clip(0.35 + 0.65 * np.clip(lum, 0, 1.15), 0, 1)
    h = None
    r = rough + 0.16 * (f - 0.5)
    alb = c[None] * (0.9 + 0.14 * f)[:, None]
    if engrave == 'feather':
        a, y = wrap_coords(ctx, 0.2)
        sc = 0.034
        row = np.floor(y / (sc * 0.62)); u = a / sc + 0.5 * (row % 2)
        fx = (u % 1) - 0.5; fy = (y / (sc * 0.62)) % 1
        d = np.sqrt(fx * fx * 4 + (fy - 1.0) ** 2 * 0.9)  # sisik: busur setengah lingkaran membuka ke bawah
        scale = sstep(0.95, 0.8, d); rim = sstep(0.62, 0.8, d) * scale
        quill = sstep(0.06, 0.02, np.abs(fx)) * sstep(0.2, 0.5, fy)
        h = 0.0011 * scale * (1 - 0.6 * fy) + 0.0005 * rim + 0.0004 * quill
        alb = alb * (0.78 + 0.22 * scale + 0.1 * rim)[:, None]
        r = r + 0.1 * (1 - scale) - 0.06 * rim
    alb = alb * (dark + (1 - dark) * np.clip(cav, 0, 1))[:, None]
    metal = np.ones(len(P))
    if accent is not None and accent_at is not None:
        m = np.clip(accent_at(ctx), 0, 1)
        ca = lin(accent)[None] * (0.85 + 0.3 * f)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
        alb = mix(alb, ca, m); metal = 1 - m; r = mix(r, 0.34, m)
    return _out(ctx, alb, r + 0.25 * (1 - np.clip(cav, 0, 1)) * (0 if s is None else 1), metal, h, use_src_normal=False)


def steel(ctx, col='#2a2c30', rough=0.42, metal=0.85, seed=0):
    f = fbm(ctx['P'], 40.0, 3, seed)
    alb = lin(col)[None] * (0.85 + 0.3 * f)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.2 * (f - 0.5), metal, None, use_src_normal=False)


# ---------- batik parang (motif buatan) ----------
def parang_field(a, y, period=0.075, ang=math.radians(45)):
    """→ topeng 0..1: lidah (pita bergelombang menerus di tiap jalur miring, bertakik tiap gelombang seperti deret kait
    parang), inti (garis tengah pita), mata (titik di tiap perut gelombang), mlinjon (belah ketupat di jalur pemisah),
    garis (tepi jalur). Jalur miring `ang` dari mendatar, lebar `period`."""
    ca, sa = math.cos(ang), math.sin(ang)
    u = (a * ca + y * sa) / period          # melintang jalur
    v = (-a * sa + y * ca)                  # sepanjang jalur (m)
    ui = np.floor(u); uf = u - ui
    strip = 0.2
    sm = uf < strip
    L2 = period * 0.36
    dv = ((v / L2 + 0.5 * (ui % 2)) % 1) - 0.5
    du = (uf / strip) - 0.5
    dia = sstep(0.5, 0.38, np.abs(dv) + np.abs(du)) * sm
    dia_in = sstep(0.2, 0.1, np.abs(dv) + np.abs(du)) * sm
    edge = sstep(0.035, 0.012, np.abs(uf - strip)) + sstep(0.035, 0.012, np.minimum(uf, 1 - uf))
    w = (uf - strip) / (1 - strip)          # 0..1 melintang jalur utama
    L = period * 0.95
    tv = v / L + 0.5 * (ui % 2)
    tf = tv % 1
    cx = 0.5 + 0.2 * np.sin(tv * 2 * math.pi)
    th = 0.2 + 0.05 * np.cos(tv * 4 * math.pi)
    d = np.abs(w - cx)
    body = sstep(th, th * 0.72, d)
    # takik miring tiap gelombang → pita terputus jadi deret kait
    notch = sstep(0.055, 0.03, np.abs(tf - 0.5 + (w - 0.5) * 0.35))
    body = body * (1 - notch) * (~sm)
    core = sstep(0.05, 0.02, d) * (1 - notch) * (~sm)
    ex, ey = w - (0.5 + 0.2 * np.sin(2 * math.pi * 0.25) * np.where(tf < 0.5, 1, -1)), (tf - np.where(tf < 0.5, 0.25, 0.75)) * (L / (period * (1 - strip)))
    eye = sstep(0.085, 0.05, np.sqrt(ex * ex + ey * ey)) * (~sm)
    return dict(lidah=np.clip(body, 0, 1), inti=np.clip(core, 0, 1), mata=eye, mlinjon=dia, mlinjon_in=dia_in, garis=np.clip(edge, 0, 1), t=v, jalur=ui)


def batik_parang(ctx, latar='#4a2812', motif='#e2cfa0', gelap='#1c1210', emas='#c8963c', period=0.075, rough=0.78, k=0.55, coords=None, prada=0.5, seed=0):
    """batik parang: latar (sogan atau krem), pita kait `motif` bertepi gelap dengan mata, mlinjon di jalur pemisah, garis jalur
    & inti pita berprada emas (prada = kadar 0..1)"""
    a, y = coords(ctx) if coords else wrap_coords(ctx)
    F = parang_field(a, y, period)
    P = ctx['P']
    f = fbm(P, 14.0, 3, seed)
    n = len(P)
    cl, cm, cg = lin(latar), lin(motif), lin(gelap)
    alb = np.tile(cl, (n, 1)) * (0.86 + 0.28 * f)[:, None]
    outline = np.clip(sstep(0.0, 0.45, F['lidah']) - sstep(0.55, 0.95, F['lidah']), 0, 1)
    alb = mix(alb, cm[None] * (0.9 + 0.18 * f)[:, None], sstep(0.55, 0.95, F['lidah']))
    alb = mix(alb, np.tile(cg, (n, 1)), outline * 0.9)
    alb = mix(alb, np.tile(cg, (n, 1)), F['mata'] * 0.95)
    alb = mix(alb, np.tile(cm, (n, 1)), F['mlinjon'] * 0.92)
    alb = mix(alb, np.tile(cg, (n, 1)), F['mlinjon_in'])
    g = np.clip(F['garis'] + F['inti'] * 0.9, 0, 1) * prada
    alb = mix(alb, np.tile(lin(emas), (n, 1)), g)
    alb = alb * shade(ctx, k)[:, None]
    return _out(ctx, alb, rough - 0.4 * g + 0.08 * (f - 0.5), g * 0.9, 0.00035 * g + 0.00012 * F['lidah'])


# ---------- bagian buatan: bahan berbasis parameter q ----------
def feather(ctx, base='#d9a23a', tip='#7a1420', rough=0.36, metal=1.0, seed=0):
    """bulu sayap (q = (u −1..1 melintang, v 0 pangkal..1 ujung)): tangkai timbul, alur barbula miring, ujung merah hati"""
    q = ctx['q']
    u, v = q[:, 0], q[:, 1]
    P = ctx['P']
    f = fbm(P, 30.0, 3, seed)
    rachis = sstep(0.11, 0.03, np.abs(u))
    barb = 0.5 + 0.5 * np.sin((v * 46.0 - np.abs(u) * 9.0) * math.pi)
    tipm = sstep(0.72, 0.98, v + 0.12 * np.abs(u))
    c = GOLD if base is None else lin(base)
    alb = c[None] * (0.8 + 0.12 * f + 0.14 * barb)[:, None]
    alb = mix(alb, lin(tip)[None] * (0.8 + 0.3 * barb)[:, None], tipm * 0.92)
    alb = mix(alb, (GOLD * 1.0)[None] * np.ones((len(u), 1)), rachis * 0.8)
    edge = sstep(0.75, 1.0, np.abs(u))
    alb = alb * (1 - 0.35 * edge)[:, None] * (0.5 + 0.5 * ctx['ao'])[:, None]
    m = metal * (1 - 0.85 * tipm * (1 - rachis))
    return _out(ctx, alb, rough + 0.12 * (1 - barb) + 0.25 * tipm, m, 0.0012 * rachis + 0.0004 * barb * (1 - rachis), use_src_normal=False)


def satin(ctx, col='#7a1420', rough=0.46, border=None, border_w=0.05, border_col='#c8963c', seed=0, pleat=0.0, accent=None, accent_at=None, accent2=None, accent2_at=None):
    """satin/sutra; border: fungsi(ctx) → jarak ke tepi kain (m) → pita tepi emas bermotif tumpal (segitiga) buatan"""
    P = ctx['P']
    f = fbm(P, 6.0, 3, seed)
    n = len(P)
    alb = lin(col)[None] * (0.82 + 0.36 * f)[:, None]
    metal = np.zeros(n); r = rough + 0.12 * (f - 0.5); h = np.zeros(n)
    if pleat > 0 and ctx.get('q') is not None:
        pl = np.sin(ctx['q'][:, 0] * math.pi * pleat)
        alb = alb * (0.8 + 0.2 * pl)[:, None]; h = h + 0.0015 * pl
    if border is not None:
        d = border(ctx)
        a, _y = wrap_coords(ctx)
        band = sstep(border_w, border_w * 0.9, d)
        tri = np.abs(((a / (border_w * 0.8)) % 1) - 0.5) * 2          # tumpal: deret segitiga menghadap ke dalam
        tum = sstep(0.0, 0.08, (1 - d / border_w) - tri) * band
        line = sstep(border_w * 1.25, border_w * 1.1, d) * (1 - band) + sstep(0.012, 0.004, d)
        g = np.clip(tum + line, 0, 1)
        alb = mix(alb, lin(border_col)[None] * (0.9 + 0.2 * f)[:, None], g)
        metal = g * 0.95; r = mix(r, 0.34, g); h = h + 0.0004 * g
    if accent is not None and accent_at is not None:  # M3b-2: lajur warna (mis. garis sisi celana merah) dari topeng accent_at(ctx) 0..1
        mk = np.clip(accent_at(ctx), 0, 1)
        alb = mix(alb, lin(accent)[None] * (0.85 + 0.25 * f)[:, None], mk); r = mix(r, rough, mk)
    if accent2 is not None and accent2_at is not None:  # … dan lis logam (emas) di tepinya
        mk = np.clip(accent2_at(ctx), 0, 1)
        alb = mix(alb, lin(accent2)[None] * (0.9 + 0.2 * f)[:, None], mk); metal = np.maximum(metal, mk * 0.95); r = mix(r, 0.34, mk)
    alb = alb * shade(ctx, 0.5)[:, None]
    return _out(ctx, alb, r, metal, h, use_src_normal=False)


def wood(ctx, col='#5b3a1f', rough=0.5, seed=0):
    P = ctx['P']
    g = fbm(P * np.array([1.0, 0.18, 1.0]), 90.0, 3, seed)
    ring = 0.5 + 0.5 * np.sin(g * 26.0)
    alb = lin(col)[None] * (0.7 + 0.45 * ring)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.1 * ring, 0.0, 0.0002 * ring, use_src_normal=False)


# ---------- Ondel-ondel (M3b) ----------
def kembang8(ctx, latar='#b3141b', kembang='#e2a93b', tengah='#7a0d12', tepi='#5a0a0e', period=0.09, size=0.36, rough=0.42, prada=0.85, coords=None, seed=0):
    """satin merah berbunga emas delapan kelopak (motif buatan): kisi bunga berselang, kelopak = |cos 4θ| (8 cuping), cakram tengah
    merah tua, garis tepi kelopak gelap, daun kecil di antara bunga. Bunga = emas (logam prada), latar satin."""
    a, y = coords(ctx) if coords else wrap_coords(ctx)
    P = ctx['P']; n = len(P)
    f = fbm(P, 6.0, 3, seed)
    row = np.floor(y / period); u = a / period + 0.5 * (row % 2)
    fx = ((u % 1) - 0.5) * period; fy = (((y / period) % 1) - 0.5) * period
    r = np.sqrt(fx * fx + fy * fy) / period; th = np.arctan2(fy, fx)
    lob = 0.5 + 0.5 * np.abs(np.cos(4 * th)) ** 0.7
    petal = sstep(size * lob * 1.02, size * lob * 0.86, r)
    edge = np.clip(sstep(size * lob * 1.06, size * lob * 0.98, r) - petal, 0, 1) + sstep(0.012, 0.0, np.abs(r - size * 0.42)) * petal * 0.6
    vein = sstep(0.06, 0.0, np.abs(np.sin(4 * th))) * sstep(size * 0.95, size * 0.3, r) * petal
    disc = sstep(size * 0.3, size * 0.22, r)
    # daun kecil di sela (titik tengah antar-bunga)
    gx = (((u + 0.5) % 1) - 0.5) * period; gy = ((((y / period) + 0.5) % 1) - 0.5) * period
    leaf = sstep(0.17, 0.12, np.sqrt((gx / 1.6) ** 2 + gy ** 2) / period)
    alb = np.tile(lin(latar), (n, 1)) * (0.82 + 0.3 * f)[:, None]
    gold = np.tile(lin(kembang), (n, 1)) * (0.85 + 0.25 * f)[:, None]
    alb = mix(alb, gold * (1 - 0.25 * vein)[:, None], petal)
    alb = mix(alb, np.tile(lin(tepi), (n, 1)), np.clip(edge, 0, 1) * 0.85)
    alb = mix(alb, np.tile(lin(tengah), (n, 1)), disc)
    alb = mix(alb, gold * 0.8, leaf * 0.9)
    alb = alb * shade(ctx, 0.5)[:, None]
    g = np.clip((petal * (1 - disc) + leaf * 0.9) * prada, 0, 1)
    return _out(ctx, alb, mix(rough, 0.3, g), g * 0.9, 0.0004 * petal + 0.0002 * leaf - 0.0002 * edge, use_src_normal=True)


def poleng(ctx, c1='#121212', c2='#e9e2cf', c3='#b3141b', cell=0.028, rough=0.85, seed=0):
    """kain kotak-kotak selempang (sarung kotak buatan): dua lajur benang bersilang (gelap/gading) + garis merah tipis tiap 3 kotak,
    tenunan polos halus. Koordinat = uv bagian buatan (meter)."""
    u, v = ctx['uv'][:, 0], ctx['uv'][:, 1]
    P = ctx['P']; n = len(P)
    f = fbm(P, 18.0, 2, seed)
    bu = ((u / cell) % 1) < 0.5; bv = ((v / cell) % 1) < 0.5
    k = (bu.astype(np.float64) + bv.astype(np.float64)) / 2.0           # 0 / 0,5 / 1 → gading / campuran / gelap
    alb = mix(np.tile(lin(c2), (n, 1)), np.tile(lin(c1), (n, 1)), k)
    red = sstep(0.06, 0.03, np.minimum(np.abs(((u / (cell * 3)) % 1) - 0.5), np.abs(((v / (cell * 3)) % 1) - 0.5)))
    alb = mix(alb, np.tile(lin(c3), (n, 1)), red * 0.9)
    wv = 0.5 + 0.5 * np.sin(u * 2 * math.pi / 0.0016) * np.sin(v * 2 * math.pi / 0.0016)
    alb = alb * (0.88 + 0.18 * f + 0.06 * wv)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0002 * wv, use_src_normal=False)


def topeng(ctx, kulit='#c8141c', putih='#f2ead8', hitam='#141010', bibir='#7a0a10', emas='#e2a93b', rough=0.32, seed=0):
    """topeng kayu bercat (wajah buatan sendiri, bukan salinan karya orang): q = (u −1..1 melintang, v 0 dagu..1 dahi). Mata besar
    putih berpupil, alis tebal melengkung, pipi lebih terang, bibir senyum, garis emas di tepi dahi. Cat kilap di atas serat kayu."""
    q = ctx['q']; u, v = q[:, 0], q[:, 1]
    P = ctx['P']; n = len(P)
    f = fbm(P, 30.0, 3, seed); grain = fbm(P * np.array([1.0, 6.0, 1.0]), 60.0, 2, seed + 3)
    alb = np.tile(lin(kulit), (n, 1)) * (0.86 + 0.2 * f + 0.05 * grain)[:, None]
    cheek = sstep(0.26, 0.1, np.sqrt((np.abs(u) - 0.5) ** 2 + ((v - 0.42) * 1.3) ** 2))
    alb = alb * (1 + 0.18 * cheek)[:, None]
    for sx in (-1, 1):
        ex, ey = u - sx * 0.36, (v - 0.62) * 1.25
        eye = sstep(0.17, 0.15, np.sqrt(ex * ex * 0.75 + ey * ey))
        pupil = sstep(0.07, 0.055, np.sqrt((ex + sx * 0.015) ** 2 + (ey + 0.01) ** 2))
        rim = np.clip(sstep(0.2, 0.18, np.sqrt(ex * ex * 0.75 + ey * ey)) - eye, 0, 1)
        brow = sstep(0.045, 0.025, np.abs((v - 0.8) - 0.12 * np.cos((u - sx * 0.36) * 4.2) + 0.05)) * sstep(0.32, 0.22, np.abs(u - sx * 0.36))
        alb = mix(alb, np.tile(lin(putih), (n, 1)), eye)
        alb = mix(alb, np.tile(lin(hitam), (n, 1)), np.clip(pupil + rim + brow, 0, 1))
    smile = sstep(0.035, 0.015, np.abs((v - 0.17) - 0.22 * u * u)) * sstep(0.42, 0.34, np.abs(u))
    alb = mix(alb, np.tile(lin(bibir), (n, 1)), smile)
    band = sstep(0.93, 0.95, v)
    alb = mix(alb, np.tile(lin(emas), (n, 1)), band)
    alb = alb * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.1 * (f - 0.5), band * 0.9, 0.0003 * grain, use_src_normal=False)


# ---------- Kabut Kota (M3b) ----------
def digicam(ctx, cols=('#9a9ea3', '#6e7277', '#4a4e53', '#c9ccce'), px=0.011, px2=0.028, accent=None, accent_at=None, rough=0.86, seed=0):
    """loreng digital abu beton (buatan): dua ukuran piksel — gumpal besar (px2) dan serpih kecil (px) dari derau berkuantisasi,
    di atas kain rajut halus. accent (heks) + accent_at(ctx) → topeng 0..1 warna aksen (oranye keselamatan)."""
    a, y = wrap_coords(ctx)
    P = ctx['P']; n = len(P)
    def cellnoise(sz, sd):
        i = np.floor(a / sz); j = np.floor(y / sz)
        return vnoise(i * 0.37, j * 0.37, np.zeros_like(i), sd)
    big = cellnoise(px2, seed + 3); small = cellnoise(px, seed + 9)
    m = 0.55 * big + 0.45 * small
    c = [np.tile(lin(h), (n, 1)) for h in cols]
    alb = c[0]
    alb = mix(alb, c[1], (m > 0.5).astype(np.float64))
    alb = mix(alb, c[2], (m > 0.64).astype(np.float64))
    alb = mix(alb, c[3], (m < 0.3).astype(np.float64))
    f = fbm(P, 40.0, 2, seed)
    knitv = 0.5 + 0.5 * np.sin(a * 2 * math.pi / 0.003) * np.sin(y * 2 * math.pi / 0.0022)
    alb = alb * (0.9 + 0.12 * f + 0.05 * knitv)[:, None] * shade(ctx, 0.55)[:, None]
    if accent is not None and accent_at is not None:
        mk = np.clip(accent_at(ctx), 0, 1)
        alb = mix(alb, np.tile(lin(accent), (n, 1)) * (0.85 + 0.2 * f)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None], mk)
    return _out(ctx, alb, rough, 0.0, 0.00018 * knitv)


def fleece(ctx, col='#3b3e43', col2=None, rough=0.97, pile=0.004, seed=0):
    """fleece/polar (buatan): bulu halus berkontras rendah (derau sangat rapat + gumpal lembut), tanpa kilap"""
    P = ctx['P']; n = len(P)
    f = fbm(P, 160.0, 2, seed); g = fbm(P, 22.0, 3, seed + 5)
    alb = np.tile(lin(col), (n, 1)) * (0.88 + 0.1 * f + 0.1 * g)[:, None]
    if col2:
        alb = mix(alb, np.tile(lin(col2), (n, 1)), sstep(0.55, 0.7, g) * 0.5)
    alb = alb * shade(ctx, 0.6)[:, None]
    return _out(ctx, alb, rough, 0.0, pile * 0.1 * f)


def rubber(ctx, col='#1d1f22', rough=0.62, ribs=0.0, seed=0):
    """karet/plastik matte (respirator): sedikit derau + rusuk melingkar opsional (q.v)"""
    P = ctx['P']; n = len(P)
    f = fbm(P, 50.0, 3, seed)
    h = None
    alb = np.tile(lin(col), (n, 1)) * (0.88 + 0.2 * f)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    if ribs and ctx.get('q') is not None:
        rb = 0.5 + 0.5 * np.sin(ctx['q'][:, 1] * 2 * math.pi * ribs)
        alb = alb * (0.85 + 0.2 * rb)[:, None]; h = 0.0006 * rb
    return _out(ctx, alb, rough + 0.1 * (f - 0.5), 0.0, h, use_src_normal=False)


def bunga(ctx, palette=('#e4262c', '#f28c1c', '#f6d02c', '#3aa845', '#2b7bd6', '#c2348f'), rough=0.6, seed=0):
    """bunga kertas kembang kelapa: warna per tangkai dari q.x (indeks/12), pelangi berulang; kertas krep beralur halus"""
    q = ctx['q']; P = ctx['P']; n = len(P)
    idx = np.floor(q[:, 0] * 12 + 1e-6).astype(np.int64) % len(palette)
    pal = np.array([lin(h) for h in palette])
    f = fbm(P, 90.0, 2, seed)
    crepe = 0.5 + 0.5 * np.sin(q[:, 1] * 2 * math.pi * 9)
    alb = pal[idx] * (0.82 + 0.18 * f + 0.08 * crepe)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0003 * crepe, use_src_normal=False)


def ijuk(ctx, col='#100c0a', col2='#2b1e15', rough=0.9, seed=0):
    """rambut ijuk (serat aren) hitam kecokelatan untuk kepala ondel: helai searah q.y (atas → bawah), variasi per helai dari q.x"""
    q = ctx['q']; P = ctx['P']; n = len(P)
    f = fbm(P, 50.0, 2, seed)
    strand = 0.5 + 0.5 * np.sin(q[:, 0] * 2 * math.pi * 90 + 3.0 * fbm(P * np.array([1.0, 0.2, 1.0]), 40.0, 2, seed + 5))
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), np.clip(strand * 0.6 + 0.4 * f, 0, 1) * 0.7)
    alb = alb * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough - 0.1 * strand, 0.0, 0.0005 * strand, use_src_normal=False)



# ---------- Samudra (M3b-2) ----------
def neoprene(ctx, col='#14607a', col2='#0f3c66', panel='#0a2452', garis='#eaf6f6', y0=0.45, y1=1.55, rough=0.6, seed=0):
    """neoprena selam (buatan): dasar karet halus berbutir, gradasi vertikal col2 (bawah) → col (atas) menurut P.y, panel sisi gelap
    (normal menghadap samping), jahitan flatlock terang (zig-zag) di batas panel. Tanpa emisi (kaustik/buih = M4)."""
    P, N = ctx['P'], ctx['N']; n = len(P)
    f = fbm(P, 60.0, 3, seed); g = fbm(P, 9.0, 2, seed + 4)
    t = sstep(y0, y1, P[:, 1] + 0.06 * (g - 0.5))
    alb = mix(np.tile(lin(col2), (n, 1)), np.tile(lin(col), (n, 1)), t) * (0.9 + 0.16 * f)[:, None]
    side = np.abs(N[:, 0])
    pm = sstep(0.68, 0.74, side) * (ctx['arm'] < 0.5)
    alb = mix(alb, np.tile(lin(panel), (n, 1)) * (0.9 + 0.16 * f)[:, None], pm)
    a, y = wrap_coords(ctx)
    zig = np.abs(((y / 0.008) % 1) - 0.5) * 2
    seam = sstep(0.035, 0.012, np.abs(side - 0.71) - 0.012 * zig) * (ctx['arm'] < 0.5)
    alb = mix(alb, np.tile(lin(garis), (n, 1)), seam * 0.85)
    alb = alb * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.08 * (f - 0.5) - 0.1 * seam, 0.0, 0.0002 * f + 0.0004 * seam, use_src_normal=False)


# ---------- Rimba (M3b-2) ----------
def loreng_organik(ctx, cols=('#4d5c2d', '#2c371c', '#59613a', '#3b2d1c'), scale=6.0, accent=None, accent_at=None, rough=0.88, seed=0, src_k=0.55):
    """loreng hutan bertepi lengkung (buatan): tiga lapis bercak fbm berambang (besar → kecil) di atas warna dasar, tepi tajam-lengkung,
    di atas kain berbutir; accent (heks) + accent_at(ctx) → panel gelap (bahu/lutut) seperti digicam."""
    P = ctx['P']; n = len(P)
    Q = P * np.array([1.0, 0.62, 1.0])
    alb = np.tile(lin(cols[0]), (n, 1))
    for k, (sc, th) in enumerate(((scale, 0.56), (scale * 1.7, 0.6), (scale * 3.1, 0.66))):
        m = fbm(Q + 0.37 * k, sc, 3, seed + 11 * k + 3)
        alb = mix(alb, np.tile(lin(cols[1 + k]), (n, 1)), sstep(th - 0.012, th + 0.012, m))
    f = fbm(P, 45.0, 2, seed + 40)
    a, y = wrap_coords(ctx)
    wv = 0.5 + 0.5 * np.sin(a * 2 * math.pi / 0.0032) * np.sin(y * 2 * math.pi / 0.0032)
    alb = alb * (0.9 + 0.12 * f + 0.04 * wv)[:, None] * shade(ctx, src_k)[:, None]   # src_k kecil: sablon logo kaus sumber tidak tembus
    if accent is not None and accent_at is not None:
        mk = np.clip(accent_at(ctx), 0, 1)
        alb = mix(alb, np.tile(lin(accent), (n, 1)) * (0.85 + 0.2 * f)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None], mk)
    return _out(ctx, alb, rough + 0.05 * (f - 0.5), 0.0, 0.00015 * wv)


def goni(ctx, col='#6f6142', col2='#4c4129', rough=0.95, cell=0.0045, seed=0):
    """karung goni (buatan): anyaman kasar dua arah (benang lungsin & pakan bergantian) + serat acak; uv bagian buatan (meter)"""
    u, v = ctx['uv'][:, 0], ctx['uv'][:, 1]
    P = ctx['P']; n = len(P)
    iu, iv = np.floor(u / cell), np.floor(v / cell)
    over = ((iu + iv) % 2).astype(np.float64)
    fu, fv = (u / cell) % 1, (v / cell) % 1
    thread = np.where(over > 0.5, np.sin(fu * math.pi), np.sin(fv * math.pi))
    fib = fbm(P * np.array([1.0, 3.0, 1.0]), 70.0, 2, seed + 5)
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), np.clip(0.6 * fbm(P, 12.0, 3, seed) + 0.4 * fib, 0, 1))
    alb = alb * (0.72 + 0.32 * thread)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough - 0.05 * thread, 0.0, 0.0005 * thread + 0.0002 * fib, use_src_normal=False)


def daun(ctx, col='#3f5a26', col2='#5d6b2e', tip='#6b5a2e', rough=0.75, seed=0):
    """daun/pita ghillie (buatan): dua nada per helai dari q.x (u) + tulang daun + ujung kecokelatan; q = (u −1..1, v 0..1)"""
    q = ctx['q']; P = ctx['P']; n = len(P)
    u, v = q[:, 0], q[:, 1]
    f = fbm(P, 25.0, 3, seed)
    tone = (fbm(P, 6.0, 2, seed + 9) > 0.5).astype(np.float64)
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), tone)
    alb = mix(alb, np.tile(lin(tip), (n, 1)), sstep(0.7, 1.0, v) * 0.7)
    rib = sstep(0.12, 0.03, np.abs(u))
    alb = alb * (0.82 + 0.2 * f + 0.12 * rib)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0003 * rib, use_src_normal=False)


# ---------- Tenun Ikat (M3b-2) ----------
def ikat(ctx, nila='#1d2a5a', karat='#a3401f', krem='#e8d9b5', period=0.07, luntur=0.12, coords=None, mask=None, base=None, rough=0.86, seed=0):
    """tenun ikat (buatan): belah ketupat bertingkat (krem di tengah → karat → nila) berselang per baris; tepi LUNTUR = ambang motif digeser
    derau yang memanjang searah lungsin (sumbu y) → tepi bergerigi halus searah benang. coords(ctx) → (a, y) seperti batik_parang;
    mask(ctx) 0..1 + base (heks): motif hanya di pita (mis. dada/manset), sisanya kain polos `base`."""
    a, y = coords(ctx) if coords else wrap_coords(ctx)
    P = ctx['P']; n = len(P)
    row = np.floor(y / (period * 0.75)); u = a / period + 0.5 * (row % 2)
    fx = (u % 1) - 0.5; fy = ((y / (period * 0.75)) % 1) - 0.5
    d = np.abs(fx) * 2 + np.abs(fy) * 2                                   # 0 pusat … 1 sudut ketupat
    jit = (fbm(np.stack([a * 1.0, y * 0.12, P[:, 2] * 0.0], axis=1), 60.0, 3, seed + 3) - 0.5) * 2 * luntur   # derau searah lungsin
    dd = d + jit
    lv = np.where(dd < 0.28, 0, np.where(dd < 0.52, 1, np.where(dd < 0.62, 2, np.where(dd < 0.8, 1, 3))))   # bertingkat: krem/karat/krem tipis/karat/nila
    pal = np.array([lin(krem), lin(karat), lin(krem), lin(nila)])
    alb = pal[lv]
    f = fbm(P, 40.0, 2, seed)
    wv = 0.5 + 0.5 * np.sin(a * 2 * math.pi / 0.0026) * np.sin(y * 2 * math.pi / 0.0026)
    if mask is not None:
        mk = np.clip(mask(ctx), 0, 1)
        alb = mix(np.tile(lin(base or nila), (n, 1)), alb, mk)
    alb = alb * (0.88 + 0.14 * f + 0.05 * wv)[:, None] * shade(ctx, 0.25)[:, None]
    return _out(ctx, alb, rough + 0.05 * (f - 0.5), 0.0, 0.0002 * wv)


# ---------- Kostum bundel Skin v2 (rancangan 2026-12-04, revisi G1 2026-12-07) ----------
def lurik(ctx, col='#ead9b8', col2='#3a2416', period=0.022, duty=0.3, rough=0.88, grain=0.08, seed=0, arah='y', kelim=None):
    """kain lurik: garis melintang menurut tinggi (stagen, balut): lajur gelap selebar duty × period, tepi lembut + serat.
    arah='keliling' (rompi Angklung): garis tegak menurut busur keliling badan (wrap_coords); period 2π·0,17/n menyambung di punggung.
    kelim = (y, kali): kain di bawah tinggi y (m, pose ikat) dikali `kali` → lajur kelim lebih gelap, tepi 3 mm (revisi G1c)"""
    P = ctx['P']; n = len(P)
    f = fbm(P, 9.0, 3, seed)
    u = wrap_coords(ctx)[0] if arah == 'keliling' else P[:, 1]
    d = np.abs(((u / period) % 1.0) - 0.5) * 2
    t = 1 - sstep(duty - 0.06, duty + 0.06, d)
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), t)
    alb = alb * (1 - grain + 2 * grain * f)[:, None] * shade(ctx, 0.5)[:, None]
    if kelim is not None:
        alb = alb * (1 - (1 - kelim[1]) * sstep(kelim[0] + 0.0015, kelim[0] - 0.0015, P[:, 1]))[:, None]
    return _out(ctx, alb, rough + 0.06 * (f - 0.5), 0.0)


def anyam(ctx, col='#cfae66', col2='#b08d4a', gelap='#4a3418', sel=0.024, coords=None, rough=0.78, seed=0, pita=None, ao=0.4):
    """anyaman bambu/pandan (buatan, Mang Angklung): bilah selebar sel/√2 menyilang ±45°, atas-bawah bergantian (dua nada: arah satu
    lebih terang), celah gelap di tepi bilah, serat memanjang. Koordinat (a, y): bawaan wrap_int(sel) → menyambung di punggung; untuk
    bagian buatan berkisi lepas (topi) berikan coords=lambda c: (c['uv'][:, 0], c['uv'][:, 1]). pita = (y0, y1, warna): lajur anyaman
    berwarna lain pada koordinat y [y0, y1] (dua nada terbaca dari jauh, §2.6). ao = kekuatan penggelapan AO (bawaan 0,4; muka bawah
    dudukuy 0,15 supaya tidak membingkai wajah gelap)."""
    P = ctx['P']; n = len(P)
    a, y = coords(ctx) if coords else wrap_int(ctx, sel)
    u, v = (a + y) / sel, (a - y) / sel
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu, v - iv
    top = ((iu + iv) % 2).astype(np.float64)                               # 1: bilah arah u di atas
    prof = np.where(top > 0.5, np.sin(np.clip(fv, 0, 1) * math.pi), np.sin(np.clip(fu, 0, 1) * math.pi))   # penampang bilah yang di atas
    gap = sstep(0.16, 0.0, np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)))
    fib = fbm(np.stack([np.where(top > 0.5, u * 0.08, v * 0.08), np.where(top > 0.5, v * 3.0, u * 3.0), P[:, 2] * 0.0], axis=1), 9.0, 2, seed + 2)
    f = fbm(P, 14.0, 2, seed)
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), 1 - top)
    if pita is not None:
        alb = mix(alb, alb * (lin(pita[2]) / np.maximum(lin(col), 1e-3))[None], sstep(pita[0] - 0.004, pita[0], y) * sstep(pita[1] + 0.004, pita[1], y))
    alb = alb * (0.8 + 0.2 * prof + 0.12 * (fib - 0.5) + 0.1 * (f - 0.5))[:, None]
    alb = mix(alb, np.tile(lin(gelap), (n, 1)), gap * 0.8)
    alb = alb * (1 - ao + ao * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.08 * gap, 0.0, 0.0007 * prof - 0.0005 * gap, use_src_normal=False)


def bambu(ctx, col='#d6bd4c', col2='#a9a53e', buku=0.11, rough=0.42, coords=None, seed=0, belang=(0.55, 0.75), buku_col='#5a4a1c'):
    """bambu kuning berbuku (buatan, pikulan & angklung): serat memanjang, belang hijau sesekali, buku tiap `buku` m = cincin gelap tipis +
    pita terang di atasnya + punggung timbul; mengilap. Koordinat bawaan uv bagian buatan (u keliling, v sepanjang tabung, meter).
    belang = ambang fbm belang col2 (lebih rendah = belang lebih luas)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    fb = (v / buku + 0.37 * fbm(P, 3.0, 2, seed + 7)) % 1.0
    ring = sstep(0.035, 0.0, np.minimum(fb, 1 - fb))
    pale = sstep(0.0, 0.03, fb) * sstep(0.12, 0.05, fb)
    fib = fbm(np.stack([u * 40.0, v * 1.2, P[:, 0] * 0.0], axis=1), 6.0, 3, seed + 3)
    gr = sstep(belang[0], belang[1], fbm(np.stack([u * 6.0, v * 0.8, P[:, 2] * 0.0], axis=1), 3.0, 2, seed + 5))
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), gr * 0.75)
    alb = alb * (0.86 + 0.22 * fib)[:, None]
    alb = mix(alb, alb * 1.25 + 0.03, pale * 0.6)
    alb = mix(alb, np.tile(lin(buku_col), (n, 1)), ring * 0.85)
    alb = alb * (0.62 + 0.38 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.25 * ring + 0.05 * (fib - 0.5), 0.0, 0.0006 * ring + 0.0001 * fib, use_src_normal=False)


def _tabel_gigi(N, acak, lengkung, seed, putar):
    """tabel gigi loreng acak berbiji tetap (revisi G1c M1): N baris (geser pusat, faktor panjang, faktor lebar, tan miring, lengkung,
    jenis 0 utuh / 1 patah / 2 bercabang, letak patah/cabang t). Dua gigi berturut-turut tidak boleh serupa (beda panjang < 15 % dan
    jenis sama) → tidak pernah ada tiga gigi serupa berturut-turut; putar = tabel melingkar (gigi terakhir juga dibanding gigi pertama)"""
    jr, pj, lb, mr, pt = acak
    rs = np.random.RandomState(seed)
    T = np.zeros((N, 7))
    mirip = lambda a, b: abs(a[1] - b[1]) < 0.15 and a[5] == b[5]
    for k in range(N):
        for _ in range(60):
            u = rs.uniform(size=7)
            r = [(u[0] - 0.5) * jr, 1 + (2 * u[1] - 1) * pj, 1 + (2 * u[2] - 1) * lb, math.tan(math.radians((2 * u[3] - 1) * mr)),
                 (2 * u[4] - 1) * lengkung, 0.0 if u[5] >= pt else (1.0 if u[5] < pt / 2 else 2.0), 0.38 + 0.22 * u[6]]
            if (k == 0 or not mirip(r, T[k - 1])) and not (putar and k == N - 1 and mirip(r, T[0])):
                break
        T[k] = r
    return T


def loreng_tumpal(ctx, dasar='#dd5f14', karat='#a3400e', belang='#121214', emas='#e3b23a', coords=None, porsi=0.68, gigi=(0.45, 0.78),
                  ganda=0.3, lengkung=0.06, kelim=None, kelim_w=(0.005, 0.012, 0.005), bulu=0.018, rough=0.86, seed=0,
                  acak=None, aspek=2.0, ulang=None, runcing=1.1):
    """kain loreng bertumpal (Pendekar Maung v2, motif buatan, bukan kulit hewan): gigi belang meruncing bergantian dari DUA tepi kain
    (tumpal saling kait, berselang setengah periode), sedikit melengkung, periode teratur; panjang gigi berulang 4 langkah dalam rentang
    `gigi` (porsi lebar kain); ±`ganda` gigi "ganda" (celah jingga di tengah); tepi berbulu halus ala ikat (geser per benang `bulu`
    periode); dasar jingga bergradasi ke karat di pangkal gigi (dekat tepi); TANPA bercak fbm besar. coords(ctx) → (s, v): s = posisi
    sepanjang kain dalam PERIODE (bilangan bulat periode di keliling → menyambung), v = 0..1 lintas kain (0 = tepi bawah). porsi = porsi
    jingga di luar kelim (lebar pangkal gigi dihitung darinya). kelim(ctx) → jarak (m) ke tepi berkelim: garis hitam + pita emas +
    garis hitam selebar kelim_w (m).
    acak = (jarak, panjang, lebar, miring°, patah) (revisi G1c M1; None = gigi teratur di atas): tiap gigi berbiji tetap dari tabel
    _tabel_gigi — pusat bergeser ±jarak/2 periode (jarak antargigi ±jarak), panjang ±panjang × rerata `gigi`, lebar ±lebar, miring
    ±miring° (aspek = lebar kain / panjang periode, m/m, mengubah miring jadi geser s per v), lengkung acak ±lengkung, porsi `patah`
    gigi patah (celah melintang → dua goresan) atau bercabang (dua goresan pendek); `ganda` tidak dipakai. ulang = jumlah periode di
    keliling (koordinat melingkar: tabel berulang tiap `ulang` → menyambung); None = tabel 97 gigi. runcing = pangkat penampang
    (1 − t)^runcing (1,1 = segitiga; < 1 = goresan yang meruncing di ujung)."""
    P = ctx['P']; n = len(P)
    s, v = coords(ctx) if coords else (ctx['q'][:, 0], ctx['q'][:, 1])
    Lt = gigi[0] + (gigi[1] - gigi[0]) * np.array([1.0, 0.2, 0.62, 0.0])
    b = min((1 - porsi) / (2 * Lt.mean() / 2.1) * 1.03, 0.9)            # luas gigi (1 − t)^1,1 = b·L/2,1; dua gigi per periode
    thr = fbm(np.stack([v * 300.0, np.floor(s * 4.0) * 1.7, np.zeros(n)], axis=1), 1.0, 2, seed + 1) - 0.5
    s2 = s + bulu * 2.0 * thr                                            # tepi berbulu: tiap benang (lintas v) bergeser sepanjang s

    def teeth(ss, vv, off, k_off):
        k = np.floor(ss + off); x = ss + off - k - 0.5
        ki = k.astype(np.int64)
        L = Lt[(ki + k_off) % 4]
        t = np.clip(vv / L, 0, 1)
        xc = lengkung * np.where(ki % 2 == 0, 1.0, -1.0) * t * t
        hw = 0.5 * b * (1 - t) ** 1.1 * (vv < L)
        dx = np.abs(x - xc)
        core = sstep(0.012, -0.012, dx - hw)
        gd = (_hash(ki, k_off, 7, seed) < ganda) & (t < 0.8)
        gap = sstep(0.16 * hw + 0.012, 0.16 * hw, dx) * gd * (hw > 0.03)
        return core * (1 - gap)

    def teeth_acak(ss, vv, off, T):
        N = len(T); Lm = float(np.mean(gigi))
        bw = min((1 - porsi) / (2 * Lm / (1 + runcing)) * 1.03, 0.9)
        kr = int(math.ceil(abs(acak[0]) / 2 + lengkung + math.tan(math.radians(acak[3])) * Lm * (1 + acak[1]) * aspek + 1.5 * bw * (1 + acak[2])))
        k0 = np.floor(ss + off); out = np.zeros(len(ss))
        for dk in range(-kr, kr + 1):
            k = k0 + dk; R = T[k.astype(np.int64) % N]
            dc, fl, fw, tg, lk, jn, tq = (R[:, i] for i in range(7))
            L = Lm * fl
            t = np.clip(vv / L, 0, 1)
            hw = 0.5 * bw * fw * (1 - t) ** runcing * (vv < L)
            x = ss + off - k - 0.5 - (dc + lk * t * t + tg * vv * aspek)
            # patah: pangkal meruncing sebelum tq, ujung jadi goresan pendek terpisah, tergeser ke samping (tanpa palang melintang)
            ptg = jn == 1
            hq = 0.5 * bw * fw * (1 - tq) ** runcing
            x = x - np.where(ptg & (t > tq), np.sign(lk + 1e-9) * 2.2 * hq, 0.0)
            hw = np.where(ptg, hw * np.where(t < tq, np.clip((tq - t) / 0.14, 0, 1), np.clip((t - tq - 0.07) / 0.12, 0, 1)) ** 0.6, hw)
            # bercabang: dari tq membelah jadi dua cabang meruncing yang merenggang (bentuk Y)
            cab = (jn == 2) & (t > tq)
            r = np.clip((t - tq) / np.maximum(1 - tq, 1e-3), 0, 1)
            sp = np.where(cab, 1.3 * hq * r ** 0.8, 0.0)
            hw = np.where(cab, hw * (1 - 0.45 * np.clip(r / 0.25, 0, 1)), hw)
            out = np.maximum(out, np.maximum(sstep(0.012, -0.012, np.abs(x - sp) - hw), sstep(0.012, -0.012, np.abs(x + sp) - hw)) * (hw > 0))
        return out
    if acak is None:
        blk = np.maximum(teeth(s2, v, 0.0, 0), teeth(s2, 1 - v, 0.5, 2))
    else:
        N = ulang or 97
        s2 = s + bulu * 2.0 * (fbm(np.stack([v * 300.0, s * 2.0, np.zeros(n)], axis=1), 1.0, 2, seed + 1) - 0.5)   # tanpa garis tegak tiap ¼ periode
        blk = np.maximum(teeth_acak(s2, v, 0.0, _tabel_gigi(N, acak, lengkung, seed + 101, ulang is not None)),
                         teeth_acak(s2, 1 - v, 0.5, _tabel_gigi(N, acak, lengkung, seed + 202, ulang is not None)))
    f = fbm(P, 30.0, 2, seed + 5)
    base = mix(np.tile(lin(dasar), (n, 1)), np.tile(lin(karat), (n, 1)), 0.55 * sstep(0.3, 0.0, np.minimum(v, 1 - v)))
    alb = mix(base, np.tile(lin(belang), (n, 1)), blk)
    au, ay = wrap_coords(ctx)
    wv = 0.5 + 0.5 * np.sin(au * 2 * math.pi / 0.003) * np.sin(ay * 2 * math.pi / 0.003)
    h = 0.00022 * wv
    if kelim is not None:
        dk = kelim(ctx); k0, k1, k2 = kelim_w
        gold = sstep(k0 - 0.001, k0 + 0.001, dk) * sstep(k0 + k1 + 0.001, k0 + k1 - 0.001, dk)
        band = sstep(k0 + k1 + k2 + 0.001, k0 + k1 + k2 - 0.001, dk)
        alb = mix(alb, np.tile(lin(belang), (n, 1)), band)
        alb = mix(alb, np.tile(lin(emas), (n, 1)) * (0.92 + 0.12 * f)[:, None], gold)
        h = h + 0.0003 * band
    alb = alb * (0.92 + 0.06 * f + 0.05 * wv)[:, None] * shade(ctx, 0.45)[:, None]
    return _out(ctx, alb, rough + 0.05 * (f - 0.5), 0.0, h)


def kotak_sarung(ctx, badan='#3f7a34', lajur='#d9c24a', garis='#17301c', cell=0.085, lebar=0.4, garis_w=0.007, coords=None, rough=0.84, seed=0):
    """sarung poleng kotak besar (Mang Angklung v2, buatan): latar `badan`, lajur `lajur` selebar `lebar` × sel di dua arah yang MENGGELAP
    di persilangan (dua lajur bertumpuk), garis gelap `garis_w` di tengah latar; tenunan halus. coords(ctx) → (a, y) meter (bawaan uv
    bagian buatan)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    fu, fv = (u / cell) % 1.0, (v / cell) % 1.0
    e = 0.012
    su = sstep(lebar / 2 + e, lebar / 2 - e, np.abs(fu - 0.5)); sv = sstep(lebar / 2 + e, lebar / 2 - e, np.abs(fv - 0.5))
    gw = garis_w / cell / 2
    gu = sstep(gw + e * 0.5, gw - e * 0.5, np.minimum(fu, 1 - fu)); gv = sstep(gw + e * 0.5, gw - e * 0.5, np.minimum(fv, 1 - fv))
    f = fbm(P, 18.0, 2, seed)
    alb = mix(np.tile(lin(badan), (n, 1)), np.tile(lin(lajur), (n, 1)), np.maximum(su, sv))
    alb = mix(alb, np.tile(lin(lajur), (n, 1)) * 0.55, su * sv)
    alb = mix(alb, np.tile(lin(garis), (n, 1)), np.maximum(gu, gv) * (1 - np.maximum(su, sv)))
    wv = 0.5 + 0.5 * np.sin(u * 2 * math.pi / 0.0018) * np.sin(v * 2 * math.pi / 0.0018)
    alb = alb * (0.9 + 0.14 * f + 0.06 * wv)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.04 * (f - 0.5), 0.0, 0.0002 * wv, use_src_normal=False)


def kotak_garis(ctx, dasar='#24452a', garis=(('#d9c24a', 0.0, 0.005), ('#e6dcb4', 0.011, 0.0028), ('#e6dcb4', -0.011, 0.0028)), cell=0.055,
                coords=None, rough=0.86, kali=1.0, seed=0):
    """sarung kotak bergaris (Mang Angklung revisi G1c A3, buatan): dasar `dasar`, garis tipis (warna, letak dari tengah sel m, lebar m) di
    lungsin DAN pakan tiap `cell` m; tenunan: warna = rata-rata benang lungsin & pakan (garis × dasar = setengah nada, garis × garis = nada
    penuh, seperti kain kotak tenun), kepar halus di normal; kali = pengali albedo (gulungan pinggang lebih gelap). coords(ctx) → (a, y) m
    (bawaan uv bagian buatan)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])

    def benang(s):
        d = ((s / cell + 0.5) % 1.0 - 0.5) * cell
        c = np.tile(lin(dasar), (n, 1))
        for col, pos, w in garis:
            c = mix(c, np.tile(lin(col), (n, 1)), sstep(w / 2 + 0.0007, w / 2 - 0.0007, np.abs(d - pos)))
        return c
    tw = 0.5 + 0.5 * np.sin((u + v) * 2 * math.pi / 0.0026)
    alb = benang(u) * (0.5 + 0.08 * (tw - 0.5))[:, None] + benang(v) * (0.5 - 0.08 * (tw - 0.5))[:, None]
    f = fbm(P, 18.0, 2, seed)
    alb = alb * kali * (0.92 + 0.12 * f)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.04 * (f - 0.5), 0.0, 0.00012 * tw, use_src_normal=False)

def rambut(ctx, col='#17120f', kilap='#6a5a4c', coords=None, rough=0.5, seed=0, gelap=None):
    """rambut cangkang (buatan): helai halus sepanjang arah jatuh (coords → (u keliling 0..1, v ubun-ubun → tepi 0..1)), pita kilap lebar
    di sepertiga atas (lebih licin), ujung helai di tepi sedikit lebih terang. gelap = warna helai gelap (revisi G1c A1): matte TANPA pita
    kilap, gumpal helai 1–1,5 cm (dasar `col`, helai gelap, sorot helai `kilap`), alur helai timbul di normal; G1c-2: sorot helai lebih
    rapat dan terang (pada potongan kecil rambut G1c terbaca gumpalan/helm), ujung helai di tepi tengkuk sedikit terang, jalinan ±1,3 cm
    terang-gelap (×0,7–1,3) dan AO lebih ringan supaya helai tetap terbaca di bawah bayangan dudukuy"""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['q'][:, 0], ctx['q'][:, 1])
    if gelap is not None:
        hs = fbm(np.stack([u * 150.0, v * 5.0, np.zeros(n)], axis=1), 1.0, 3, seed)          # helai ±4 mm
        hg = fbm(np.stack([u * 48.0, v * 2.2, np.zeros(n)], axis=1), 1.0, 2, seed + 3)        # gumpal ±1,2 cm
        alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(gelap), (n, 1)), np.clip(sstep(0.52, 0.3, hs) * 0.6 + sstep(0.5, 0.3, hg) * 0.3, 0, 1))
        alb = mix(alb, np.tile(lin(kilap), (n, 1)), sstep(0.46, 0.6, hs) * sstep(0.22, 0.45, hg) * 0.9)
        alb = mix(alb, np.tile(lin(kilap), (n, 1)) * 0.85, sstep(0.82, 0.97, v) * 0.35)
        hk = fbm(np.stack([u * 22.0, v * 1.2, np.zeros(n)], axis=1), 1.0, 2, seed + 5)         # jalinan ±1,3 cm: terbaca pada skala kecil
        alb = alb * (0.7 + 0.6 * sstep(0.3, 0.7, hk))[:, None] * (0.75 + 0.25 * ctx['ao'])[:, None]
        return _out(ctx, alb, rough + 0.05 * (hs - 0.5), 0.0, 0.0005 * hs + 0.0004 * hg, use_src_normal=False)
    hl = fbm(np.stack([u * 420.0, v * 7.0, np.zeros(n)], axis=1), 1.0, 3, seed)
    hl2 = fbm(np.stack([u * 140.0, v * 3.0, np.zeros(n)], axis=1), 1.0, 2, seed + 3)
    band = sstep(0.16, 0.3, v) * sstep(0.52, 0.36, v) * (0.6 + 0.4 * hl2)
    alb = np.tile(lin(col), (n, 1)) * (0.75 + 0.5 * hl)[:, None]
    alb = mix(alb, np.tile(lin(kilap), (n, 1)) * (0.8 + 0.4 * hl)[:, None], band * 0.55)
    alb = mix(alb, alb * 1.35, sstep(0.85, 1.0, v) * 0.6)
    alb = alb * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough - 0.12 * band + 0.08 * (hl - 0.5), 0.0, 0.00025 * hl + 0.0002 * hl2, use_src_normal=False)


# ---------- Kostum bundel G2 (arahan 2026-12-09): Ranger Komodo ----------
def sisik(ctx, col='#8f9470', col2='#767c58', kuning='#b9aa5c', celah='#4a4b38', tepi='#4a3020', manik=0.012, kuning_p=0.10, tepi_w=0.010,
          acak=0.8, rough=0.6, coords=None, seed=0):
    """sisik manik komodo (Ranger, buatan; selaras skin senjata 'Sisik Komodo'): manik bulat berselang baris (sarang lebah) ±`manik` m, pusat
    bergeser ±acak/2 jarak dan jari-jari ±20 % berbiji tetap (aturan G2 1.1: tidak seragam), abu-zaitun dua nada + ±kuning_p manik kuning pudar,
    celah gelap di antara manik (kubah timbul di normal, manik lebih licin), tepi kulit selebar `tepi_w` m di tepi bagian (q 0/1). Koordinat
    bawaan uv bagian buatan (u keliling, v sepanjang; meter)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    dy = manik * 0.866
    bd = np.full(n, 9.0); bc = np.zeros(n, dtype=np.int64); br = np.zeros(n, dtype=np.int64); r0 = np.floor(v / dy).astype(np.int64)
    for dr in (-1, 0, 1):
        row = r0 + dr; off = 0.5 * (row % 2)
        c0 = np.floor(u / manik - off).astype(np.int64)
        for dc in (-1, 0, 1):
            cc = c0 + dc
            hx, hy, hs = _hash(cc, row, 1, seed) - 0.5, _hash(cc, row, 2, seed) - 0.5, _hash(cc, row, 3, seed)
            cx = (cc + off + 0.5 + acak * 0.5 * hx) * manik; cy = (row + 0.5 + acak * 0.5 * hy) * dy
            d = np.hypot(u - cx, v - cy) / (0.5 * manik * (0.8 + 0.4 * hs))
            m = d < bd; bd[m] = d[m]; bc[m] = cc[m]; br[m] = row[m]
    bead = sstep(1.0, 0.86, bd); dome = np.sqrt(np.clip(1 - bd * bd, 0, 1))
    ht = _hash(bc, br, 5, seed + 3)   # nada per manik dari (kolom, baris) 2D: hash indeks linear berpola diagonal (lajur kuning = 'rajutan')
    base = np.where((ht < kuning_p)[:, None], lin(kuning)[None], np.where((ht < kuning_p + 0.36)[:, None], lin(col2)[None], lin(col)[None]))
    f = fbm(P, 40.0, 2, seed)
    alb = mix(np.tile(lin(celah), (n, 1)), base * (0.80 + 0.26 * dome)[:, None] * (0.93 + 0.14 * f)[:, None], bead)
    h = 0.0007 * dome * bead - 0.0002 * (1 - bead)
    r = 0.92 + (rough - 0.92) * bead * dome
    q = ctx.get('q')
    if q is not None:
        ev = np.minimum(q[:, 1], 1 - q[:, 1]) * max(float(np.ptp(v)), 1e-3)
        te = sstep(tepi_w + 0.0012, tepi_w - 0.0012, ev)
        alb = mix(alb, np.tile(lin(tepi), (n, 1)) * (0.85 + 0.25 * f)[:, None], te); h = h * (1 - te) + 0.0004 * te; r = r * (1 - te) + 0.55 * te
    alb = alb * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, r, 0.0, h, use_src_normal=False)


def ranting(ctx, col='#b08a55', kulit='#6b4a2c', buku='#4a3220', kulit_p=0.28, jarak=0.085, rough=0.62, coords=None, seed=0):
    """tongkat kayu kering (Ranger, buatan): serat memanjang terang, sisa kulit kayu (bercak memanjang lebih gelap & kasar, ±kulit_p luas)
    dan mata kayu lonjong gelap per ruas berjarak `jarak` ±30 % berbiji tetap (aturan G2 1.1) di sudut acak — dua nada, tanpa logam/hitam.
    G2b: sisa kulit berupa bercak/gelang ±11 cm dari derau 3D posisi (bukan lajur memanjang satu sisi — baca buta G2: lajur gelap sepanjang
    batang = tali busur; tanpa kampuh u); mata kayu lebih rapat & besar. Koordinat bawaan uv bagian buatan (u keliling, v sepanjang; meter)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    fib = fbm(np.stack([u * 90.0, v * 2.0, np.zeros(n)], axis=1), 1.0, 3, seed)
    alb = np.tile(lin(col), (n, 1)) * (0.84 + 0.3 * fib)[:, None]
    bk = fbm(P, 9.0, 3, seed + 5)   # G2b-2: bercak kulit dari posisi 3D (tanpa kampuh u; ±11 cm → gelang kulit terlihat dari jauh)
    th = np.quantile(bk, 1 - kulit_p) if n > 50 else 0.55
    bark = sstep(th - 0.02, th + 0.02, bk)
    alb = mix(alb, np.tile(lin(kulit), (n, 1)) * (0.8 + 0.35 * fbm(np.stack([u * 60.0, v * 9.0, np.zeros(n)], axis=1), 1.0, 2, seed + 9))[:, None], bark)
    C = max(float(np.ptp(u)), 0.03)
    sg = np.floor(v / jarak).astype(np.int64)
    kn = np.zeros(n)
    for ds in (-1, 0, 1):
        s_ = sg + ds
        vc = (s_ + 0.5 + 0.6 * (_hash(s_, 11, 0, seed) - 0.5)) * jarak
        uc = _hash(s_, 12, 0, seed) * C
        du = ((u - uc + 0.5 * C) % C) - 0.5 * C; dv = v - vc
        sz = 0.8 + 0.4 * _hash(s_, 13, 0, seed)
        d = np.hypot(du / (0.0105 * sz), dv / (0.016 * sz))
        kn = np.maximum(kn, sstep(1.0, 0.75, d) * (0.55 + 0.45 * sstep(0.3, 0.7, d)))
    alb = mix(alb, np.tile(lin(buku), (n, 1)), kn * 0.9)
    alb = alb * (0.62 + 0.38 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.2 * bark + 0.1 * kn, 0.0, 0.0003 * fib - 0.0004 * kn + 0.0002 * bark, use_src_normal=False)


# ---------- Kostum bundel G2 (arahan 2026-12-09): Pelayang ----------
def _putus(t, period=0.009):
    """tusuk jahit putus-putus sepanjang koordinat t (m) → 0..1"""
    return sstep(-0.25, 0.25, np.sin(t * 2 * math.pi / period))


def _ripstop(a, y, sel):
    """kisi ripstop halus (sel m) → 0..1 di garis benang penguat"""
    g = np.maximum(np.abs(((a / sel) % 1) - 0.5), np.abs(((y / sel) % 1) - 0.5))
    return sstep(0.38, 0.47, g)


def blok(ctx, dasar='#1f5fd0', bahu='#ffc83a', aksen='#e8372c', manset='#e8372c', jahit='#f4f1e8', bahu_y=1.40, bahu_miring=0.05,
         lengan_bahu=1.36, aksen_a=(0.20, 1.18), aksen_b=(-0.05, 1.38), sisi=1.30, manset_w=0.045, jahit_w=0.009, sel=0.008, grain=0.05,
         rough=0.8, k=0.0, seed=0):
    """jaket panel blok (Pelayang, buatan): blok warna datar besar yang tidak seragam (bukan papan catur, aturan G2 1.1) — kuk bahu `bahu`
    bertepi miring y = bahu_y + bahu_miring·x/0,2 (menyambung keliling; lengan: tutup bahu di atas lengan_bahu), baji `aksen` di dada kiri
    di atas garis miring aksen_a → aksen_b (depan saja, |θ| < sisi rad), sisa badan & lengan `dasar`, manset `manset` selebar manset_w di
    ujung lengan. Tiap batas blok dijahit pita putih selebar jahit_w (≥ 8 mm, §2.3) bertusuk putus-putus; kisi ripstop halus `sel` m
    (±3 % warna, timbul di normal); k = bayangan lipatan dari diffuse sumber (0 = AO saja: tekstur sumber casualsuit02 berlogo)."""
    P = ctx['P']; n = len(P); x, y = P[:, 0], P[:, 1]
    arm = ctx.get('arm'); arm = np.zeros(n) if arm is None else arm
    sl = arm > 0.5
    yk = bahu_y + bahu_miring * x / 0.2
    kuk = np.where(sl, y > lengan_bahu, y > yk)
    dk = np.where(sl, np.abs(y - lengan_bahu), np.abs(y - yk) / math.sqrt(1 + (bahu_miring / 0.2) ** 2))
    th = np.arctan2(x, P[:, 2] + 0.01); r = np.hypot(x, P[:, 2] + 0.01)
    depan = (~sl) & (np.abs(th) < sisi)
    m = (aksen_b[1] - aksen_a[1]) / (aksen_b[0] - aksen_a[0])
    yl = aksen_a[1] + m * (x - aksen_a[0])
    baji = depan & (y > yl) & (~kuk)
    dl = np.where(depan & (y < yk + jahit_w), np.abs(y - yl) / math.sqrt(1 + m * m), 9.0)
    ds = np.where((~sl) & (x > 0) & (y > yl - jahit_w) & (y < yk + jahit_w), np.abs(np.abs(th) - sisi) * r, 9.0)
    cuff = np.zeros(n, dtype=bool); dc = np.full(n, 9.0)
    for sg in (1, -1):
        s = sl & (x * sg > 0.12)
        if s.sum() < 50:
            continue
        ye = np.percentile(y[s], 0.5)
        cuff |= s & (y - ye < manset_w)
        dc = np.where(s, np.abs(y - ye - manset_w), dc)
    alb = np.tile(lin(dasar), (n, 1))
    alb[kuk] = lin(bahu); alb[baji] = lin(aksen); alb[cuff] = lin(manset)
    d = np.minimum(np.minimum(dk, dl), np.minimum(ds, dc))
    seam = sstep(0.5 * jahit_w + 0.0008, 0.5 * jahit_w - 0.0008, d)
    a, yy = wrap_coords(ctx)
    tus = _putus(a + yy, 0.008) * sstep(0.0018, 0.0006, d)
    f = fbm(P, 9.0, 3, seed)
    rs = _ripstop(a, yy, sel)
    alb = alb * (1 - grain + 2 * grain * f)[:, None] * (1 + 0.03 * rs)[:, None]
    alb = mix(alb, np.tile(lin(jahit), (n, 1)) * (1 - 0.3 * tus)[:, None], seam)
    alb = alb * shade(ctx, k)[:, None]
    h = 0.0002 * rs + 0.0004 * seam - 0.0003 * tus
    return _out(ctx, alb, rough - 0.05 * rs + 0.04 * (f - 0.5), 0.0, h)


def layang(ctx, warna=('#e8372c', '#ffd23a', '#1f5fd0', '#f4f1e8'), jahit='#fff8e8', tepi='#f2ead2', garis=((0.08, 0.70), (-0.08, 0.05), (-0.25, -0.55)),
           hw=0.30, yt=0.30, yb=-0.48, pu=1.05, pl=1.2, jahit_w=0.009, tepi_w=0.014, balik=0.0, sel=0.007, rough=0.72, seed=0,
           balik_desat=0.35, balik_gelap=1.0):
    """kain layangan (Pelayang, buatan): q = (x, y) lokal layangan (m; x + = kiri karakter, y = 0 di tinggi terlebar, puncak yt, ujung bawah yb;
    setengah lebar hw·f^pu (atas) / hw·f^pl (bawah) seperti layangan()). Empat panel miring `warna` dibatasi tiga garis yl = c + m·xl yang
    tidak sejajar dan bertemu di luar tepi kanan (kipas, bukan lajur bendera; aturan G2 1.1; rawan 8: tidak ada garis tegak/mendatar di
    tengah → tanpa salib), tiap batas dijahit pita putih selebar
    jahit_w bertusuk putus-putus; tepi berlapis `tepi` selebar tepi_w mengikuti garis luar + tusuk di sisi dalamnya; ripstop halus. balik > 0:
    sisi dalam (warna dicampur ke kelabu rata-ratanya sebesar balik_desat, lalu ke krem sebesar balik, dikali balik_gelap; tanpa tusuk)."""
    P = ctx['P']; n = len(P)
    xl, yl = ctx['q'][:, 0], ctx['q'][:, 1]
    b = np.zeros(n, dtype=np.int64); dg = np.full(n, 9.0); tg = np.zeros(n)
    for c, m in garis:
        s = yl < c + m * xl; b += s
        dd = np.abs(yl - c - m * xl) / math.sqrt(1 + m * m)
        w = dd < dg; dg[w] = dd[w]; tg[w] = ((xl + m * (yl - c)) / math.sqrt(1 + m * m))[w]
    alb = np.stack([lin(w_) for w_ in warna])[np.clip(b, 0, len(warna) - 1)]
    up = yl >= 0
    f_ = np.where(up, np.clip((yt - yl) / yt, 0, 1), np.clip((yl - yb) / -yb, 0, 1))
    hwy = np.where(up, hw * f_ ** pu, hw * f_ ** pl)
    dh = np.where(up, hw * pu * np.maximum(f_, 1e-3) ** (pu - 1) / yt, hw * pl * np.maximum(f_, 1e-3) ** (pl - 1) / -yb)
    de = (hwy - np.abs(xl)) / np.sqrt(1 + dh * dh)
    f = fbm(P, 11.0, 3, seed)
    rs = _ripstop(xl + yl, xl - yl, sel)
    alb = alb * (0.94 + 0.12 * f)[:, None] * (1 + 0.04 * rs)[:, None]
    seam = sstep(0.5 * jahit_w + 0.0008, 0.5 * jahit_w - 0.0008, dg)
    te = sstep(tepi_w + 0.0008, tepi_w - 0.0008, de)
    tus = 0.0
    if balik <= 0:
        tus = np.maximum(_putus(tg, 0.009) * sstep(0.0018, 0.0006, dg), _putus(yl + np.abs(xl), 0.009) * sstep(0.0018, 0.0006, np.abs(de - tepi_w - 0.004)))
    alb = mix(alb, np.tile(lin(jahit), (n, 1)), seam)
    alb = mix(alb, np.tile(lin(tepi), (n, 1)) * (0.92 + 0.1 * f)[:, None], te)
    alb = alb * (1 - 0.3 * tus)[:, None] if balik <= 0 else alb
    if balik > 0:
        g = alb.mean(axis=1, keepdims=True)
        alb = mix(mix(alb, np.tile(g, (1, 3)), balik_desat), np.tile(lin('#efe6cf'), (n, 1)), balik) * balik_gelap
    alb = alb * (0.7 + 0.3 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.06 * (f - 0.5) - 0.06 * te, 0.0, 0.0002 * rs + 0.0004 * seam + 0.0005 * te - 0.0002 * (tus if balik <= 0 else 0),
                use_src_normal=False)


def bandana(ctx, dasar='#cc2b2b', motif='#f2efe6', ukuran=0.026, jarak=0.05, acak=0.3, tepi=(0.012, 0.010), coords=None, rough=0.86, seed=0,
            motif2=None, bagian2=0.45):
    """bandana (Pelayang, buatan): kain polos `dasar` + motif koma (kepala bulat + ekor meruncing melengkung, panjang ±ukuran m ≥ 2,5 cm, §2.3)
    tersebar berjarak `jarak` dengan pusat ±acak/2, ukuran ±25 % dan arah acak berbiji tetap (bukan kisi seragam, aturan G2 1.1) + pita
    tepi `motif` selebar tepi[0] m berjarak tepi[1] m dari kelim (tepi=None: tanpa pita). Koordinat bawaan q bagian buatan dalam meter
    (bandana(): busur keliling, jarak dari kelim); coords(ctx) → (u, v) meter untuk simpul/ujung (uv). motif2: sebagian koma (±bagian2, acak
    per sel) berwarna motif2 (paisley dua warna; m1b: koma putih saja di kubah merah terbaca bintik jamur)."""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['q'][:, 0], ctx['q'][:, 1])
    i0, j0 = np.floor(u / jarak).astype(np.int64), np.floor(v / jarak).astype(np.int64)
    best = np.zeros(n); best2 = np.zeros(n)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0 + di, j0 + dj
            cx = (i + 0.5 + acak * (_hash(i, j, 1, seed) - 0.5)) * jarak; cy = (j + 0.5 + acak * (_hash(i, j, 2, seed) - 0.5)) * jarak
            sz = ukuran * (0.75 + 0.5 * _hash(i, j, 3, seed)); an = _hash(i, j, 4, seed) * 2 * math.pi
            du, dv = u - cx, v - cy
            ax = du * np.cos(an) + dv * np.sin(an); ay = -du * np.sin(an) + dv * np.cos(an)
            head = sstep(0.0012, -0.0004, np.hypot(ax + 0.2 * sz, ay) - 0.3 * sz)          # kepala bulat Ø 0,6 × ukuran
            t = np.clip((ax + 0.2 * sz) / (0.7 * sz), 0, 1)                                  # ekor meruncing & melengkung (koma)
            tail = sstep(0.0012, -0.0004, np.abs(ay - 0.15 * sz * t * t) - 0.3 * sz * (1 - t) ** 1.3) * (ax > -0.2 * sz) * (ax < 0.5 * sz)
            cell = np.maximum(head, tail)
            if motif2 is None:
                best = np.maximum(best, cell)
            else:
                k2 = _hash(i, j, 5, seed) < bagian2
                best = np.maximum(best, np.where(k2, 0.0, cell)); best2 = np.maximum(best2, np.where(k2, cell, 0.0))
    alb = mix(np.tile(lin(dasar), (n, 1)), np.tile(lin(motif), (n, 1)), best * 0.92)
    if motif2 is not None:
        alb = mix(alb, np.tile(lin(motif2), (n, 1)), best2 * 0.92)
        best = np.maximum(best, best2)
    band = 0.0
    if tepi is not None:
        band = sstep(tepi[1] - 0.0008, tepi[1] + 0.0008, v) * sstep(tepi[1] + tepi[0] + 0.0008, tepi[1] + tepi[0] - 0.0008, v)
        alb = mix(alb, np.tile(lin(motif), (n, 1)), band * 0.9)
    f = fbm(P, 9.0, 3, seed + 1)
    alb = alb * (0.9 + 0.2 * f)[:, None] * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.06 * (f - 0.5), 0.0, 0.0002 * np.maximum(best, band), use_src_normal=False)


def benang(ctx, col='#f2efe6', col2='#c9c0aa', period=0.0028, rough=0.9, coords=None, seed=0):
    """lilitan benang layangan (Pelayang, buatan): helai melingkar rapat tegak lurus sumbu gelondong (v = sepanjang sumbu, meter) dengan
    alur gelap tipis + silang lilitan miring tiap ±2 cm (bukan garis seragam penuh)"""
    P = ctx['P']; n = len(P)
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    g = np.abs(np.sin((v + 0.12 * u) * math.pi / period))
    x2 = np.abs(np.sin((v - 0.35 * u) * math.pi / 0.021))
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), 0.55 * sstep(0.35, 0.0, g) + 0.25 * sstep(0.12, 0.0, x2))
    f = fbm(P, 30.0, 2, seed)
    alb = alb * (0.92 + 0.12 * f)[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.00025 * (1 - sstep(0.35, 0.0, g)), use_src_normal=False)

# ---------- Penari Piring (kostum bundel G2) ----------
def _geser_kisi(N, acak, seed):
    """geser garis kisi berbiji (lebar sel 1 + d[k+1] − d[k], ±2·acak) dengan dua sel berturut-turut tidak serupa (beda lebar ≥ 0,06)
    → tidak ada tiga sel serupa berturut-turut; tabel melingkar N"""
    rs = np.random.RandomState(seed)
    d = np.zeros(N)
    for k in range(N):
        for _ in range(60):
            d[k] = rs.uniform(-acak, acak)
            if k < 2 or abs((d[k] - d[k - 1]) - (d[k - 1] - d[k - 2])) >= 0.06:
                break
    return d


def _sel_kisi(x, d):
    """posisi x (satuan sel) pada kisi bergeser d (tabel melingkar) → (indeks sel, posisi lokal 0..1, jarak ke garis terdekat, satuan sel)"""
    N = len(d); k0 = np.floor(x).astype(np.int64)
    pos = lambda k: k + d[np.mod(k, N)]
    c = k0 - 1
    for o in (0, 1):
        c = np.where(pos(k0 + o) <= x, k0 + o, c)
    p0, p1 = pos(c), pos(c + 1)
    return c, (x - p0) / np.maximum(p1 - p0, 1e-6), np.minimum(x - p0, p1 - x)


def songket(ctx, dasar='#8a1f2e', emas='#d6a446', gelap='#4a0d17', coords=None, sel=(0.048, 0.042), garis=0.0048, acak=0.13, ulang=None,
            motif=(0.75, 1.25), kelim=None, kelim_w=(0.0025, 0.0065), weave=0.0035, rough=0.8, seed=0):
    """songket (Penari Piring, buatan): kisi belah ketupat benang emas di atas marun. Garis kisi dua arah diagonal selebar `garis` m;
    sel = (diagonal mendatar, diagonal tegak) m (≥ 3 cm); tiap garis kisi bergeser ±acak sel berbiji (lebar sel ±25 %, tak ada tiga sel
    serupa berturut-turut, _geser_kisi); di tiap sel satu motif emas kecil bergiliran 4 jenis (belah ketupat padat, belah ketupat berongga,
    titik, belah ketupat kecil; giliran (cu + 2·cw) mod 4 → tetangga mendatar, tegak & diagonal selalu beda jenis) berukuran × motif[0]..
    motif[1] berbiji. Tanpa bintang, salib, bulan sabit. Benang emas = logam berkilau, timbul tipis + bayang marun gelap di tepinya; dasar
    bertenun halus. coords(ctx) → (s, v) METER (s sepanjang keliling/panjang kain, v tegak/lintas). ulang = jumlah sel mendatar di keliling
    (s menyambung tiap ulang·sel[0]; tabel geser berulang tiap ulang → menyambung); None = tabel 61. kelim(ctx) → jarak (m) ke tepi
    berkelim: pita emas kelim_w[1] dibatasi garis marun gelap kelim_w[0] (≤ 0,8 cm, aturan G2 1.3)."""
    P = ctx['P']; n = len(P)
    s, v = coords(ctx) if coords else wrap_coords(ctx)
    sx, sy = sel
    u = s / sx + v / sy; w = s / sx - v / sy
    N = ulang if ulang else 61
    cu, fu, du = _sel_kisi(u, _geser_kisi(N, acak, seed + 31))
    cw, fw, dw = _sel_kisi(w, _geser_kisi(N, acak, seed + 57))
    D = 1.0 / math.sqrt(sx ** -2 + sy ** -2)                       # jarak tegak lurus antargaris per satuan sel
    dl = np.minimum(du, dw) * D
    lines = sstep(garis / 2 + 0.0007, garis / 2 - 0.0007, dl)
    halo = sstep(garis / 2 + 0.0022, garis / 2, dl) * (1 - lines)
    t = np.mod(cu + 2 * cw, 4)
    hk = _hash(np.mod(cu, N), np.mod(cw, N), 7, seed)
    sz = motif[0] + (motif[1] - motif[0]) * hk
    cheb = np.maximum(np.abs(fu - 0.5), np.abs(fw - 0.5))
    rad = np.hypot(fu - 0.5, fw - 0.5)
    aa = 0.035
    mot = np.where(t == 0, sstep(0.20 * sz + aa, 0.20 * sz - aa, cheb),
          np.where(t == 1, sstep(0.07 + aa, 0.07 - aa, np.abs(cheb - 0.25 * sz)),
          np.where(t == 2, sstep(0.13 * sz + aa, 0.13 * sz - aa, rad), sstep(0.12 * sz + aa, 0.12 * sz - aa, cheb))))
    g = np.clip(np.maximum(lines, mot), 0, 1)
    band = np.zeros(n)
    if kelim is not None:
        dk = kelim(ctx)
        band = sstep(kelim_w[1] + 0.0006, kelim_w[1] - 0.0006, dk)
        dark = sstep(kelim_w[1] + kelim_w[0] + 0.0006, kelim_w[1] + kelim_w[0] - 0.0006, dk) * (1 - band)
        g = np.maximum(g * (1 - dark), band)
        halo = np.maximum(halo * (1 - dark), dark)
    f = fbm(P, 9.0, 3, seed)
    wv = 0.0 if weave <= 0 else np.sin(s * 2 * math.pi / weave) * np.sin(v * 2 * math.pi / weave)
    base = lin(dasar)[None] * (0.9 + 0.2 * f + 0.04 * wv)[:, None]
    base = mix(base, np.tile(lin(gelap), (n, 1)), 0.75 * halo)
    gold = lin(emas)[None] * (0.88 + 0.24 * f)[:, None]
    alb = mix(base, gold, g)
    alb = alb * (0.55 + 0.45 * ctx['ao'])[:, None]
    h = 0.00035 * g + 0.0001 * wv * (1 - g)
    return _out(ctx, alb, mix(np.full(n, rough), 0.36, g), 0.92 * g, h, use_src_normal=False)


def porselen(ctx, putih='#f3f1ea', kobalt='#1f3f9a', kobalt2='#3a64c2', emas='#d6a446', medali=0.50, kelopak=8, lis=(0.855, 0.035), bibir=0.965,
             kaki='#c9c6bd', bawah=None, rough=0.2, seed=0):
    """porselen piring (Penari Piring, buatan): q = (sudut 0..1, jari-jari): q1 0..1 = muka atas (0 pusat, 1 bibir), 1..2 = muka bawah
    (2 = pusat bawah). Muka atas: medali kobalt `kelopak` kelopak membulat (ujung kelopak di medali × jari-jari piring, lekuk antarkelopak
    0,62×) bergradasi kobalt terang ke ujung, TANPA garis jari-jari, angka, atau lubang tengah (bukan roda/jam/CD); lis emas di sayap
    (lis = (letak, lebar) porsi jari-jari); bibir (q1 ≥ bibir) lebih terang & berkilap. Muka bawah putih + cincin kaki kelabu tipis;
    bawah = (letak, lebar) porsi jari-jari: pita kobalt di muka bawah (m1c: dari ¾ kiri lobi yang tampak hanya muka bawah putih yang
    menyembul di balik pinggang, kotak gelap nada minor 4–5 %)."""
    P = ctx['P']; n = len(P)
    q = ctx['q']; th = q[:, 0] * 2 * math.pi; r = q[:, 1]
    top = r <= 1.0
    rho = medali * (0.62 + 0.38 * np.abs(np.cos(kelopak / 2 * th)) ** 0.7)
    pet = top * sstep(rho + 0.012, rho - 0.012, r)
    grad = sstep(0.1, 1.0, r / np.maximum(rho, 1e-3))
    gl = top * sstep(lis[1] / 2 + 0.006, lis[1] / 2 - 0.006, np.abs(r - lis[0]))
    rim = top * sstep(bibir - 0.01, bibir + 0.01, r)
    foot = (~top) * sstep(0.025, 0.008, np.abs((2 - r) - 0.52))
    f = fbm(P, 40.0, 2, seed)
    alb = np.tile(lin(putih), (n, 1)) * (0.97 + 0.03 * f)[:, None]
    alb = mix(alb, np.tile(lin(kaki), (n, 1)), 0.6 * foot)
    if bawah is not None:
        alb = mix(alb, np.tile(lin(kobalt), (n, 1)), (~top) * sstep(bawah[1] / 2 + 0.01, bawah[1] / 2 - 0.01, np.abs((2 - r) - bawah[0])))
    cob = mix(np.tile(lin(kobalt), (n, 1)), np.tile(lin(kobalt2), (n, 1)), grad * 0.7)
    alb = mix(alb, cob, pet)
    alb = mix(alb, np.tile(lin(emas), (n, 1)), gl)
    alb = alb * (1 + 0.04 * rim)[:, None] * (0.72 + 0.28 * ctx['ao'])[:, None]
    rgh = np.full(n, rough) - 0.06 * rim
    return _out(ctx, alb, mix(rgh, 0.32, gl), 0.92 * gl, 0.0001 * gl, use_src_normal=False)


def kurung(ctx, col='#74388e', emas='#d6a446', motif='#5a2470', manset=0.03, leher=0.024, kelim=0.03, period=0.017, weave=0.007, grain=0.06,
           rough=0.62, k=0.0, seed=0):
    """baju kurung lembayung (Penari Piring, lapisan casualsuit02): kain berkilap lembut bertenun halus + sulam emas: pita `manset` m di
    ujung lengan, `leher` m di garis leher, `kelim` m di kelim bawah. Pita = emas logam berisi deret belah ketupat kecil `motif` berjarak
    ±25 % & berukuran ±25 % berbiji (aturan G2 1.1), dibatasi garis bayang tipis di tepi dalam. Garis leher = y tertinggi kaus per sudut
    mengelilingi leher; kelim = y terendah per sudut keliling badan; manset dari bobot lengan (seperti blok). k = bayangan lipatan dari
    diffuse sumber (0 = AO saja: tekstur sumber casualsuit02 berlogo)."""
    P = ctx['P']; n = len(P); x, y, z = P[:, 0], P[:, 1], P[:, 2]
    arm = ctx.get('arm'); arm = np.zeros(n) if arm is None else arm
    sl = arm > 0.5
    D = np.full(n, 9.0); A = np.zeros(n); Wb = np.zeros(n)
    for sg in (1, -1):   # manset
        s = sl & (x * sg > 0.12)
        if s.sum() < 50:
            continue
        ye = np.percentile(y[s], 0.5)
        cx = float(np.median(x[s & (y < ye + 0.05)])); cz = float(np.median(z[s & (y < ye + 0.05)]))
        m = s & (y - ye < manset + 0.01)
        D = np.where(m, y - ye, D); A = np.where(m, np.arctan2(x - cx, z - cz) * 0.035, A); Wb = np.where(m, manset, Wb)
    nk = (~sl) & (y > 1.36) & (np.abs(x) < 0.13)   # garis leher
    if nk.sum() > 50:
        top = nk & (y > 1.44) & (np.abs(x) < 0.06)
        zn = 0.5 * (z[top].min() + z[top].max()) if top.sum() > 8 else float(np.median(z[nk]))
        tn = np.arctan2(x, z - zn); b = np.clip(((tn + math.pi) / (2 * math.pi) * 48).astype(np.int64), 0, 47)
        ym = np.full(48, -9.0); np.maximum.at(ym, b[nk], y[nk])
        ym = np.where(ym < 0, np.max(ym), ym); ym = np.minimum(ym, np.maximum(np.roll(ym, 1), np.roll(ym, -1)) + 0.01)
        dn = ym[b] - y
        m = nk & (dn < leher + 0.01) & (dn < D)
        D = np.where(m, dn, D); A = np.where(m, tn * 0.07, A); Wb = np.where(m, leher, Wb)
    lo = (~sl) & (y < 1.15)   # kelim
    if lo.sum() > 50 and kelim:
        tb = np.arctan2(x, z); b = np.clip(((tb + math.pi) / (2 * math.pi) * 48).astype(np.int64), 0, 47)
        yl = np.full(48, 9.0); np.minimum.at(yl, b[lo], y[lo]); yl = np.where(yl > 5, np.min(yl), yl)
        dh = y - yl[b]
        m = lo & (dh < kelim + 0.01) & (dh < D)
        D = np.where(m, dh, D); A = np.where(m, tb * 0.17, A); Wb = np.where(m, kelim, Wb)
    band = (Wb > 0) * sstep(Wb + 0.0008, Wb - 0.0008, D)
    edge = (Wb > 0) * sstep(Wb + 0.0026, Wb + 0.0008, D) * (1 - band)
    kk = np.floor(A / period).astype(np.int64)
    dmd = np.zeros(n)
    for o in (-1, 0, 1):
        kq = kk + o
        hc = _hash(kq, 3, 11, seed); hs = _hash(kq, 5, 13, seed)
        c = (kq + 0.5 + 0.5 * (hc - 0.5)) * period
        rr = (0.30 + 0.15 * hs) * np.maximum(Wb, 1e-3) * 0.9
        dmd = np.maximum(dmd, sstep(rr + 0.0006, rr - 0.0006, np.abs(A - c) * 1.25 + np.abs(D - Wb * 0.5)))
    dmd = dmd * band
    f = fbm(P, 9.0, 3, seed)
    a2, y2 = wrap_coords(ctx)
    wv = np.sin(a2 * 2 * math.pi / weave) * np.sin(y2 * 2 * math.pi / weave) if weave > 0 else 0.0
    alb = lin(col)[None] * (1 - grain + 2 * grain * f + 0.03 * wv)[:, None]
    alb = alb * (1 - 0.35 * edge)[:, None]
    gold = lin(emas)[None] * (0.88 + 0.24 * f)[:, None]
    alb = mix(alb, gold, band * (1 - dmd))
    alb = mix(alb, np.tile(lin(motif), (n, 1)), dmd)
    alb = alb * shade(ctx, k)[:, None]
    g = band * (1 - dmd)
    h = 0.0003 * band - 0.0001 * dmd + 0.00008 * wv
    return _out(ctx, alb, mix(rough + 0.05 * (f - 0.5), 0.36, g), 0.9 * g, h)


def tepi_emas(ctx, col='#8a1f2e', emas='#d6a446', coords=None, garis=(), weave=0.006, grain=0.06, rough=0.85, lipat=None, seed=0):
    """kain polos bertepi garis emas (tutup kepala Penari Piring, ikatan piring): dasar `col` bertenun halus + garis emas logam pada
    v ∈ garis = ((letak, lebar), …) (coords(ctx) → (s, v), satuan v bebas, sama dengan letak/lebar; bawaan q); lipat = (periode, kuat):
    bayang lipatan kain melintang s (garis lembut, bukan motif)."""
    P = ctx['P']; n = len(P)
    s, v = coords(ctx) if coords else (ctx['q'][:, 0], ctx['q'][:, 1])
    g = np.zeros(n)
    for c, wd in garis:
        g = np.maximum(g, sstep(wd / 2 + 0.06 * wd + 1e-4, wd / 2 - 0.06 * wd, np.abs(v - c)))
    f = fbm(P, 9.0, 3, seed)
    a2, y2 = wrap_coords(ctx)
    wv = np.sin(a2 * 2 * math.pi / weave) * np.sin(y2 * 2 * math.pi / weave) if weave > 0 else 0.0
    alb = lin(col)[None] * (1 - grain + 2 * grain * f + 0.03 * wv)[:, None]
    if lipat is not None:
        per, kuat = lipat
        fl = 0.5 + 0.5 * np.sin(s * 2 * math.pi / per + 1.7 * vnoise(s * 9.0, v * 3.0, seed=seed + 3))
        alb = alb * (1 - kuat * (1 - fl))[:, None]
    gold = lin(emas)[None] * (0.88 + 0.24 * f)[:, None]
    alb = mix(alb, gold, g) * (0.55 + 0.45 * ctx['ao'])[:, None]
    return _out(ctx, alb, mix(np.full(n, rough), 0.36, g), 0.92 * g, 0.0003 * g + 0.00008 * wv, use_src_normal=False)



def ukir(ctx, dasar='#553017', relief='#8e4f26', puncak='#d2a25c', celah='#1c0f07', urat='#6e4120', coords=None, periode=0.11, daun=0.05,
         baris=0.078, acak=0.25, lis=None, lis_w=0.012, lis_col='#3d2311', rough=(0.72, 0.55, 0.35), tinggi=0.0012, seed=0):
    """ukir Jepara (Zirah Gebyok G2, desain sendiri; selaras badan gun_jepara: jati tua, relief sulur madu, celah gelap, kilap lilin di
    puncak): sulur meliuk sepanjang s (amplitudo 0,16·baris) dalam baris setinggi `baris` m (lebar baris & periode berbiji ±acak, tabel
    _geser_kisi → tidak ada tiga unsur serupa berturut-turut), satu daun tiap setengah periode berselang kiri-kanan, panjang daun
    `daun` × 0,8..1,2 berbiji, sudut 45..68° dari batang, bertulang, + satu daun kecil (× 0,72) di sisi seberang tiap sel; celah gelap ±2,5 mm mengelilingi relief; dasar cokelat gelap berserat.
    Kilap lilin hanya di puncak relief (rough = (celah/dasar, relief, puncak)); tinggi relief → normal (tanpa normal sumber).
    coords(ctx) → (s, v) METER (bawaan wrap_coords). lis(ctx) → jarak (m) ke tepi: lajur lis_w berwarna lis_col (bingkai gelap, tanpa
    relief)."""
    P = ctx['P']; n = len(P)
    s, v = coords(ctx) if coords else wrap_coords(ctx)
    s = np.asarray(s, dtype=np.float64) + 0.0; v = np.asarray(v, dtype=np.float64) + 0.0
    dr = _geser_kisi(53, acak * 0.6, seed + 11)
    row0, _, _ = _sel_kisi(v / baris, dr)
    posk = lambda k: (k + dr[np.mod(k, len(dr))]) * baris
    ph = np.array([_hash(int(k), 3, 0, seed) for k in range(64)]) * 2 * math.pi
    hp = periode / 2
    ds = _geser_kisi(61, acak, seed + 5)
    amp = 0.16 * baris
    rs = np.random.RandomState(seed + 17)
    sz = np.empty(67)
    for k in range(67):
        for _ in range(60):
            sz[k] = rs.uniform(0.8, 1.2)
            if k < 2 or abs((sz[k] - sz[k - 1]) - (sz[k - 1] - sz[k - 2])) >= 0.05:
                break
    ang_t = rs.uniform(math.radians(45), math.radians(68), 71)
    leaf = np.zeros(n); vein = np.zeros(n); gl = np.zeros(n); pk = np.zeros(n); stem = np.zeros(n); gs = np.zeros(n); pks = np.zeros(n)
    for o_r in (-1, 0, 1):
        row = row0 + o_r
        vr = v - 0.5 * (posk(row) + posk(row + 1))
        so = s + ph[np.mod(row, 64)] / (2 * math.pi) * periode
        ph2 = ph[np.mod(row + 7, 64)]
        vine = lambda x: amp * np.sin(2 * math.pi * x / periode + ph2)
        vc = vine(so)
        cell, _, _ = _sel_kisi(so / hp, ds)
        for o in (-1, 0, 1):
            c = cell + o
            for kd, (dsb, fz) in enumerate(((0.12, 1.0), (0.62, 0.72))):
                sb = (c + ds[np.mod(c, len(ds))]) * hp + dsb * hp
                vb = vine(sb)
                sg = np.where(np.mod(c + row, 2) == 0, 1.0, -1.0) * (1 - 2 * kd)
                L = daun * fz * sz[np.mod(c * 7 + row * 3 + kd * 29, 67)]
                a0 = 2 * math.pi * amp / periode * np.cos(2 * math.pi * sb / periode + ph2)
                th = np.arctan(a0) + sg * ang_t[np.mod(c * 5 + row + kd * 13, 71)]
                dx, dy = so - sb, vr - vb
                a = dx * np.cos(th) + dy * np.sin(th); b = -dx * np.sin(th) + dy * np.cos(th)
                t = a / L
                hw = 0.26 * L * np.sin(math.pi * np.clip(t, 0, 1) ** 0.8) * (1 - 0.2 * np.clip(t, 0, 1)) + 1e-4
                e = np.where((t > -0.05) & (t < 1.05), np.abs(b - sg * 0.05 * L * np.sin(math.pi * np.clip(t, 0, 1)) ** 2) / hw, 9.0)
                m = (1 - sstep(0.82, 1.0, e)) * sstep(-0.02, 0.04, t) * (1 - sstep(0.97, 1.03, t))
                leaf = np.maximum(leaf, m)
                vein = np.maximum(vein, m * (1 - sstep(0.07, 0.13, e)) * (1 - sstep(0.75, 0.9, t)))
                gl = np.maximum(gl, sstep(0.9, 1.0, e) * (1 - sstep(1.25, 1.4, e)) * sstep(-0.08, 0.0, t) * (1 - sstep(1.0, 1.1, t)))
                pk = np.maximum(pk, m * sstep(0.15, 0.8, 1 - e) * (1 - sstep(0.5, 0.95, t)))
        ws = 0.0055 * (0.8 + 0.4 * vnoise(so * 9.0, row * 1.3, seed=seed + 2))
        dv = np.abs(vr - vc)
        stem = np.maximum(stem, 1 - sstep(ws * 0.85, ws, dv))
        gs = np.maximum(gs, sstep(ws * 0.9, ws, dv) * (1 - sstep(ws + 0.0022, ws + 0.0032, dv)))
        pks = np.maximum(pks, (1 - sstep(ws * 0.85, ws, dv)) * sstep(0.2, 1.0, 1 - dv / ws))
    r = np.maximum(stem, leaf)
    cel = np.maximum(gs, gl) * (1 - r)
    pk = np.maximum(pk, pks)
    f = fbm(P, 14.0, 3, seed)
    gr = 0.5 + 0.5 * np.sin(s * 2 * math.pi / 0.006 + 5.0 * vnoise(s * 30.0, v * 140.0, seed=seed + 4))
    if lis is not None:
        band = 1 - sstep(lis_w * 0.85, lis_w, lis(ctx))
        r = r * (1 - band); cel = cel * (1 - band); pk = pk * (1 - band); vein = vein * (1 - band)
    else:
        band = np.zeros(n)
    gnd = lin(dasar)[None] * (0.82 + 0.3 * f + 0.08 * gr)[:, None]
    rel = mix(lin(relief)[None] * (0.9 + 0.1 * gr)[:, None], lin(puncak)[None], 0.75 * pk)
    col = mix(gnd, rel, r)
    col = mix(col, lin(urat)[None], 0.6 * vein)
    col = mix(col, lin(celah)[None], 0.92 * cel)
    col = mix(col, lin(lis_col)[None] * (0.85 + 0.25 * f + 0.1 * gr)[:, None], band)
    col = col * (0.6 + 0.4 * ctx['ao'])[:, None]
    rr = mix(np.full(n, rough[0]), rough[1], r)
    rr = mix(rr, rough[2], pk)
    h = tinggi * (0.75 * r + 0.35 * pk) - 0.0004 * cel + 0.00006 * gr
    return _out(ctx, col, rr, 0.0, h, use_src_normal=False)


def filigri(ctx, dasar='#69717c', relief='#c9ced4', puncak='#f5f7f9', celah='#15171c', urat='#8d949c', coords=None, periode=0.15, daun=0.07,
            baris=0.09, logam=(0.6, 1.0), rough=(0.5, 0.28, 0.2), tinggi=0.0016, seed=0, **kw):
    """filigri perak (Perak Kotagede G3, desain sendiri; selaras badan gun_perak: dasar perak oksidasi kelabu, kawat & daun perak terang
    timbul): pola sulur-daun `ukir` berukuran daun 6–8 cm dengan palet perak; logam = (dasar, relief), kasar = (dasar, relief, puncak).
    Tanpa lubang (bukan renda). coords(ctx) → (s, v) METER seperti `ukir`."""
    o = ukir(ctx, dasar=dasar, relief=relief, puncak=puncak, celah=celah, urat=urat, coords=coords, periode=periode, daun=daun, baris=baris,
             rough=rough, tinggi=tinggi, seed=seed, **kw)
    r = np.clip(np.asarray(o['h']) / (0.75 * tinggi), 0, 1)
    o['metal'] = logam[0] + (logam[1] - logam[0]) * r
    return o


def foil(ctx, col='#cfc8b4', alur='#7b7566', sel=0.07, jahit=0.013, logam=0.6, rough=0.42, noda='#d8b21c', noda_at=None, noda_p=0.0, tinggi=0.0014, k=0.45, seed=0):
    """kain tahan panas beraluminium (Penjaga Kawah G3, desain sendiri): kuilt wajik `sel` m (jahitan serong dua arah, jumlah periode bulat
    di keliling → menyambung di punggung), bantalan menggembung (tinggi → normal), kerut halus; logam `logam`, kasar ≥ 0,38 (tidak memutih
    di matahari). Noda belerang kuning NON-logam berbercak: noda_at(ctx) → 0..1 (porsi per texel) + noda_p (porsi dasar di mana saja)."""
    P = ctx['P']
    a, y = wrap_int(ctx, sel)
    f1 = (a + y) / sel; f2 = (a - y) / sel
    e = np.minimum(np.abs(f1 - np.round(f1)), np.abs(f2 - np.round(f2))) * sel
    puff = sstep(0.0, jahit, e)
    kerut = fbm(P, 90.0, 3, seed)
    alb = mix(lin(alur)[None], lin(col)[None], puff) * (0.86 + 0.28 * kerut)[:, None] * shade(ctx, k)[:, None]
    m = np.zeros(len(P)) if noda_at is None else np.clip(noda_at(ctx), 0, 1)
    bercak = fbm(P, 22.0, 4, seed + 7)
    nd = sstep(0.42, 0.58, bercak + (m + noda_p - 0.5) * 0.9)
    alb = mix(alb, lin(noda)[None] * (0.78 + 0.44 * fbm(P, 60.0, 3, seed + 3))[:, None] * (0.6 + 0.4 * ctx['ao'])[:, None], nd)
    return _out(ctx, alb, rough + (0.9 - rough) * nd + 0.1 * (kerut - 0.5), logam * (1 - nd), tinggi * puff * (1 - 0.5 * nd), use_src_normal=False)


def kaca(ctx, col='#2a1606', kilap='#d99a3c', rough=0.1, metal=0.35, pita=((0.42, 0.075, 1.0), (0.66, 0.03, 0.6)), miring=0.55, langit=0.22, bayang=0.0, seed=0):
    """kaca pelindung muka (Penjaga Kawah G3): ambar gelap + sorot serong (pita = (letak, lebar, kuat) pada u·0,9 + v·miring) + gradasi
    lebih terang ke atas (pantulan langit) — dua nada, bukan bidang hitam rata. Butuh q (kisi: u melintang, v ke bawah)."""
    q = ctx['q']; u, v = q[:, 0], q[:, 1]
    d = u * 0.9 + v * miring
    s = sum(kk * np.exp(-((d - c) / w) ** 2) for c, w, kk in pita)
    t = np.clip(langit * (1 - v) + 0.85 * s, 0, 1)
    if bayang:   # bayangan kepala di balik kaca (lonjong gelap di tengah + pita mata lebih gelap): kaca tembus pandang, bukan ember/tanpa wajah
        kep = 1 - sstep(0.75, 1.0, np.hypot((u - 0.5) / 0.30, (v - 0.50) / 0.46))
        mata = np.exp(-((v - 0.40) / 0.07) ** 2) * (1 - sstep(0.16, 0.24, np.abs(u - 0.5)))
        t = t * (1 - bayang * np.clip(0.55 * kep + 0.45 * mata, 0, 1))
    alb = mix(lin(col)[None], lin(kilap)[None], t) * (0.7 + 0.3 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.15 * t, metal, None, use_src_normal=False)


def jaring(ctx, col='#e6c51c', col2='#a8860c', tali='#2b2118', sel=0.016, lebar=0.0024, rough=0.88, seed=0):
    """kantong jaring berisi bongkah belerang (Penjaga Kawah G3): bongkah kuning belerang matte berfaset (derau) di balik jaring tali gelap
    bersel wajik `sel` m (uv METER), tali timbul."""
    P = ctx['P']; uv = ctx['uv']
    f1 = (uv[:, 0] + uv[:, 1]) / sel; f2 = (uv[:, 0] - uv[:, 1]) / sel
    e = np.minimum(np.abs(f1 - np.round(f1)), np.abs(f2 - np.round(f2))) * sel
    net = 1 - sstep(lebar * 0.5, lebar, e)
    f = fbm(P, 45.0, 3, seed)
    alb = mix(lin(col2)[None], lin(col)[None], sstep(0.3, 0.7, f)) * (0.6 + 0.4 * ctx['ao'])[:, None]
    alb = mix(alb, lin(tali)[None] * np.ones((len(P), 1)), net)
    return _out(ctx, alb, rough, 0.0, 0.0009 * net, use_src_normal=False)


def goni_karung(ctx, col='#b08f5c', col2='#7d6238', cat='#7a2a1c', pita=((0.40, 0.035), (0.50, 0.012)), seed=0, **kw):
    """karung dagang (Saudagar Rempah G3): goni + pita stensil melintang (garis cat polos TANPA huruf; pita = (letak q.v, setengah lebar))"""
    o = goni(ctx, col=col, col2=col2, seed=seed, **kw)
    v = ctx['q'][:, 1]
    m = np.zeros(len(v))
    for c, w in pita:
        m = np.maximum(m, 1 - sstep(w * 0.85, w, np.abs(v - c)))
    m = m * sstep(0.25, 0.5, fbm(ctx['P'], 60.0, 3, seed + 4)) * 0.85
    o['alb'] = mix(o['alb'], lin(cat)[None] * (0.6 + 0.4 * ctx['ao'])[:, None], m)
    return o


def pala(ctx, col='#6b4020', fuli='#c22a1c', lebar=0.07, rough=0.6, seed=0):
    """biji pala cokelat berselaput fuli merah (jaring merah tak beraturan dari punggung derau), timbul"""
    P = ctx['P']
    a, b = fbm(P, 75.0, 2, seed), fbm(P + 3.7, 75.0, 2, seed + 11)
    e = np.minimum(np.abs(a - 0.5), np.abs(b - 0.5))
    n = 1 - sstep(lebar * 0.5, lebar, e)
    alb = mix(lin(col)[None] * (0.8 + 0.4 * a)[:, None], lin(fuli)[None], n) * (0.6 + 0.4 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0008 * n, use_src_normal=False)


# ---------- Nakhoda Phinisi (kostum bundel G4) ----------
def tali(ctx, col='#b98f55', col2='#7d5a30', period=0.016, miring=0.9, rough=0.92, coords=None, seed=0):
    """tali tambang rami berpilin: untai miring terhadap sumbu tali (u = melintang/keliling, v = sepanjang, meter), alur antaruntai gelap,
    serat halus"""
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    P = ctx['P']; n = len(P)
    g = np.abs(np.sin((v + miring * u) * math.pi / period))
    f = fbm(P, 45.0, 3, seed); s = 0.5 + 0.5 * np.sin((v + miring * u) * 2 * math.pi / (period * 0.19))
    alb = mix(np.tile(lin(col2), (n, 1)), np.tile(lin(col), (n, 1)), sstep(0.05, 0.55, g))
    alb = alb * (0.80 + 0.26 * f + 0.10 * s)[:, None] * (0.5 + 0.5 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, 0.0011 * sstep(0.0, 0.8, g), use_src_normal=False)


def kanvas(ctx, col='#f1e9d4', col2='#d9c9a2', jahit='#a88a58', lajur=0.11, coords=None, rough=0.9, tepi=None, tepi_col='#b98f55', seed=0):
    """kanvas layar: lajur kain selebar `lajur` m berjahitan rangkap (sepanjang v), pudar dan noda air laut lembut; tepi(ctx) → jarak ke
    tepi kain (m): kelim tali rami 1,2 cm"""
    u, v = coords(ctx) if coords else (ctx['uv'][:, 0], ctx['uv'][:, 1])
    P = ctx['P']; n = len(P)
    f = fbm(P, 7.0, 4, seed); g = fbm(P, 40.0, 2, seed + 3)
    alb = mix(np.tile(lin(col), (n, 1)), np.tile(lin(col2), (n, 1)), sstep(0.42, 0.78, f) * 0.75)
    d = np.abs(((u / lajur) % 1) - 0.5) * lajur
    ln = np.maximum(sstep(0.0022, 0.0008, np.abs(d - 0.004)), 0.0)
    alb = mix(alb, np.tile(lin(jahit), (n, 1)), ln * 0.75)
    h = 0.0004 * sstep(0.006, 0.004, d) - 0.0004 * ln
    if tepi is not None:
        e = tepi(ctx); b = sstep(0.013, 0.011, e)
        alb = mix(alb, np.tile(lin(tepi_col), (n, 1)) * (0.75 + 0.35 * np.abs(np.sin((u + v) * math.pi / 0.014)))[:, None], b); h = h + 0.0012 * b
    alb = alb * (0.90 + 0.16 * g)[:, None] * (0.45 + 0.55 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough, 0.0, h, use_src_normal=False)


def jas(ctx, col='#d8c79c', kemeja='#f3ead2', kelepak='#6b3f1e', lis='#c99a3c', weave=0.008, rough=0.86, grain=0.07, seed=0):
    """jas terbuka male_casualsuit05 (atasan): warna per pulau UV sumber — kemeja dalam + kerahnya, kelepak/lajur depan, dan badan jas + empat
    saku (senada, saku tanpa garis gelap). Diffuse sumber (kemeja bergaris, jas zaitun) tidak dipakai; AO & normal sumber dipakai"""
    P = ctx['P']; n = len(P)
    x = (ctx['uv'][:, 0] % 1.0) * 1100; y = (1 - ctx['uv'][:, 1] % 1.0) * 1100
    kot = lambda a, b, c, d: (x >= a) & (x <= c) & (y >= b) & (y <= d)
    km = kot(636, 8, 764, 334) | kot(916, 278, 1056, 612) | kot(8, 132, 228, 244) | kot(668, 612, 880, 694)
    kl = kot(340, 56, 444, 302) | kot(776, 86, 880, 330)
    f = fbm(P, 9.0, 3, seed)
    alb = np.tile(lin(col), (n, 1))
    alb[kl] = lin(kelepak); alb[km] = lin(kemeja)
    a, yy = wrap_coords(ctx)
    h = 0.00025 * np.sin(a * 2 * math.pi / weave) * np.sin(yy * 2 * math.pi / weave)
    alb = alb * (1 - grain + 2 * grain * f)[:, None] * (0.5 + 0.5 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.06 * (f - 0.5) - 0.12 * km, 0.0, h)

def manta(ctx, nila='#141d42', putih='#eef2f0', bintik='#c9f4f2', toska='#19b5a8', perut=None, coords=None, sel=0.105, jari=(0.013, 0.019), peluang=0.55,
          y_bintik=None, garis=0.8, rough=0.5, rough_putih=0.42, tanda=None, seed=0, cincin=0.0, y_perut=(0.88, 0.93), ruas=None, tepi_perut=None, logam_perut=0.0):
    """kulit pari manta (Pari Manta G4, buatan): punggung nila tua, perut putih (bawaan: menurut normal — depan & sisi badan/kaki putih,
    belakang, puncak bahu, dan lengan nila; batas bergelombang bergaris toska), bintik putih-cyan bulat jarang di daerah nila (kisi `sel` m
    berjitter, jari-jari `jari`, peluang per sel; y_bintik = (y0, y1) membatasi bintik ke P.y di atasnya). perut(ctx) → 0..1 mengganti
    aturan normal (bagian buatan: q); coords(ctx) → (a, b) meter mengganti koordinat lilit untuk bintik."""
    P, N = ctx['P'], ctx['N']; n = len(P)
    f = fbm(P, 60.0, 3, seed); g = fbm(P, 7.0, 2, seed + 3)
    if perut is None:
        arm = ctx.get('arm'); arm = np.zeros(n) if arm is None else arm
        # a1: putih di semua muka depan + sisi (badan & kaki) terbaca celemek/baju kodok → panel perut saja: dada lebar menyempit ke
        # selangkangan (perut pari), kaki & sisi badan nila
        y = P[:, 1]; hwp = 0.040 + 0.115 * sstep(0.93, 1.30, y) - 0.05 * sstep(1.36, 1.47, y)
        ed = np.clip((hwp - np.abs(P[:, 0])) / np.maximum(hwp, 1e-3), 0, 1)
        w = sstep(0.0, 0.014, hwp - np.abs(P[:, 0]) + 0.012 * (g - 0.5)) * sstep(-0.05, 0.12, N[:, 2]) * sstep(y_perut[0], y_perut[1], y) * (1 - sstep(1.44, 1.48, y)) * (1 - sstep(0.35, 0.6, arm))
    else:
        w = np.clip(np.asarray(perut(ctx), dtype=np.float64), 0, 1); ed = np.ones(n)
    a, b = coords(ctx) if coords is not None else wrap_coords(ctx)
    i = np.floor(a / sel).astype(np.int64); j = np.floor(b / sel).astype(np.int64)
    h1, h2, h3, h4 = (_hash(i, j, k_, seed) for k_ in (1, 2, 3, 4))
    r = jari[0] + (jari[1] - jari[0]) * h3
    mj = np.maximum(sel * 0.5 - r - 0.004, 0.0)
    d = np.hypot(a - ((i + 0.5) * sel + (h1 - 0.5) * 2 * mj), b - ((j + 0.5) * sel + (h2 - 0.5) * 2 * mj))
    sp = (h4 < peluang) * sstep(r, r - 0.0035, d)
    if cincin:   # r1 (baca buta: 'bintik oval datar'): cincin tipis di luar tiap bintik (pola bertingkat)
        sp = np.maximum(sp, cincin * (h4 < peluang) * sstep(0.0045, 0.0015, np.abs(d - r * 1.55)))
    if y_bintik is not None:
        sp = sp * sstep(y_bintik[0], y_bintik[1], P[:, 1])
    alb = np.tile(lin(nila), (n, 1)) * (0.86 + 0.24 * f)[:, None]
    alb = mix(alb, np.tile(lin(bintik), (n, 1)), sp * 0.95)
    if tanda is not None:
        td = np.clip(np.asarray(tanda(ctx), dtype=np.float64), 0, 1)
        alb = mix(alb, np.tile(lin(putih), (n, 1)) * (0.94 + 0.08 * f)[:, None], td * (1 - sp))
    pw = np.tile(lin(putih), (n, 1)) * (0.94 + 0.08 * f)[:, None]; lr_ = np.zeros(n)
    if tepi_perut is not None:   # putaran 2: perut bukan bidang putih rata (celemek) → memudar ke kelabu-toska di tepi panel
        pw = mix(np.tile(lin(tepi_perut), (n, 1)) * (0.94 + 0.08 * f)[:, None], pw, sstep(0.0, 0.6, ed))
    if ruas is not None:   # pelat perut beruas: garis ruas melengkung (naik di sisi) + tiap ruas sedikit lebih gelap ke tepi bawahnya
        fr_ = ((P[:, 1] + ruas.get('lengkung', 1.2) * P[:, 0] ** 2 - ruas.get('y0', 1.0)) / ruas.get('jarak', 0.058)) % 1.0
        lr_ = sstep(0.10, 0.04, np.minimum(fr_, 1 - fr_)) * w
        pw = pw * (0.84 + 0.16 * fr_)[:, None]
        pw = mix(pw, np.tile(lin(ruas.get('warna', '#3f6f78')), (n, 1)), lr_ * 0.85)
    alb = mix(alb, pw, w)
    ln = sstep(0.55, 0.95, 1 - np.abs(2 * w - 1)) * garis
    alb = mix(alb, np.tile(lin(toska), (n, 1)), ln)
    alb = alb * (0.55 + 0.45 * ctx['ao'])[:, None]
    o = _out(ctx, alb, rough + (rough_putih - rough) * w + 0.08 * (f - 0.5), logam_perut * w * (1 - lr_), 0.0002 * f - 0.0006 * lr_, use_src_normal=False)
    o['bintik'] = sp * (1 - w); o['garis'] = ln   # topeng untuk emisi (costumes.py compose, kunci emis)
    return o



def perut_manta(ctx, putih='#eef2f0', garis='#19b5a8', n=5, s0=0.13, jarak=0.085, lebar=0.012, rough=0.42, seed=0, ujung=None, batas=(0.50, 0.80)):
    """perut sirip pari manta (Pari Manta mech; q = (s 0 engsel..1 ujung, c 0 tepi depan..1 tepi belakang)): putih dengan `n` celah insang
    toska melengkung dekat engsel (garis ≥ 9 mm), ujung sirip sedikit kelabu. o['garis'] = topeng celah (emisi)."""
    q = ctx['q']; sp, c = q[:, 0], q[:, 1]; m = len(sp)
    f = fbm(ctx['P'], 40.0, 3, seed)
    ln = np.zeros(m)
    for k in range(n):
        sk = s0 + jarak * k + 0.22 * (c - 0.5) ** 2
        ln = np.maximum(ln, sstep(lebar, lebar * 0.45, np.abs(sp - sk)) * sstep(0.16 + 0.03 * k, 0.24 + 0.03 * k, c) * sstep(0.86 - 0.03 * k, 0.78 - 0.03 * k, c))
    alb = np.tile(lin(putih), (m, 1)) * (0.93 + 0.09 * f)[:, None] * (1 - 0.22 * sstep(0.55, 1.0, sp))[:, None]
    alb = mix(alb, np.tile(lin(garis), (m, 1)), ln)
    if ujung is not None:   # h3: ujung sirip nila (perut pari: putih bertepi gelap) → saat terlipat tidak ada silang putih di tulang punggung
        g = fbm(ctx['P'], 9.0, 2, seed + 5); w = sstep(batas[0], batas[1], sp + 0.10 * (g - 0.5) + 0.10 * np.abs(c - 0.5))
        alb = mix(alb, np.tile(lin(ujung), (m, 1)) * (0.86 + 0.24 * f)[:, None], w)
        alb = mix(alb, np.tile(lin(garis), (m, 1)), sstep(0.55, 0.95, 1 - np.abs(2 * w - 1)) * 0.8)
    alb = alb * (0.6 + 0.4 * ctx['ao'])[:, None]
    o = _out(ctx, alb, rough + 0.06 * (f - 0.5) - 0.1 * ln, 0.0, -0.0006 * ln, use_src_normal=False)
    o['garis'] = ln
    return o


def surai(ctx, pangkal='#d9661a', tengah='#f0cf3a', ujung='#fbf6e4', gelap='#8a4a0e', putih=(0.62, 0.80), jingga=(0.04, 0.30), rough=0.55, serat=26.0, seed=0):
    """surai bulu cendrawasih (Penari Cendrawasih G4; q = (u −1..1 melintang, v 0 pangkal..1 ujung)): NON-LOGAM, jingga di pangkal → kuning
    lemon → putih di ≥ 25 % ujung, serat barbula halus sepanjang bilah, tangkai tipis lebih terang, tepi sedikit lebih gelap"""
    q = ctx['q']; u, v = q[:, 0], q[:, 1]
    P = ctx['P']
    f = fbm(P, 22.0, 3, seed)
    c = mix(lin(pangkal)[None] * np.ones((len(u), 1)), lin(tengah)[None] * np.ones((len(u), 1)), sstep(jingga[0], jingga[1], v))
    c = mix(c, lin(ujung)[None] * np.ones((len(u), 1)), sstep(putih[0], putih[1], v + 0.05 * (f - 0.5)))
    brb = 0.5 + 0.5 * np.sin((np.abs(u) * serat * 0.5 + v * serat * 2.2 + 2.0 * f) * math.pi)
    rachis = sstep(0.10, 0.03, np.abs(u))
    edge = sstep(0.70, 1.0, np.abs(u))
    alb = c * (0.84 + 0.10 * f + 0.12 * brb)[:, None]
    alb = mix(alb, lin(gelap)[None] * np.ones((len(u), 1)), 0.22 * edge * (1 - sstep(putih[0], putih[1], v)))
    alb = mix(alb, np.clip(c * 1.18, 0, 1), rachis * 0.6)
    alb = alb * (0.62 + 0.38 * ctx['ao'])[:, None]
    return _out(ctx, alb, rough + 0.10 * (1 - brb), 0.0, 0.0010 * rachis + 0.0004 * brb * (1 - rachis), use_src_normal=False)


MATS = dict(ijuk=ijuk, bunga=bunga, cloth=cloth, ripstop=ripstop, knit=knit, leather=leather, nylon=nylon, flat=flat, gold=gold, steel=steel,
            batik_parang=batik_parang, feather=feather, satin=satin, wood=wood, kembang8=kembang8, poleng=poleng, topeng=topeng,
            digicam=digicam, fleece=fleece, rubber=rubber, neoprene=neoprene, loreng_organik=loreng_organik, goni=goni, daun=daun, ikat=ikat,
            lurik=lurik, anyam=anyam, bambu=bambu, loreng_tumpal=loreng_tumpal, kotak_sarung=kotak_sarung, rambut=rambut,
            kotak_garis=kotak_garis, sisik=sisik, ranting=ranting, blok=blok, layang=layang, bandana=bandana, benang=benang,
            songket=songket, porselen=porselen, kurung=kurung, tepi_emas=tepi_emas, ukir=ukir, filigri=filigri, foil=foil, kaca=kaca, jaring=jaring, goni_karung=goni_karung, pala=pala, tali=tali, kanvas=kanvas, jas=jas, manta=manta, surai=surai, perut_manta=perut_manta)
