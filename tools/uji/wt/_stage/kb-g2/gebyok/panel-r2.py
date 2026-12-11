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
            yl += list(np.linspace(lo, hi, max(2, int(round((hi - lo) / 0.03)) + 1)))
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
    if ukiran is not None:
        uy, urx, ury, uh = ukiran

        def zb(x, y):   # muka belakang pelat di (x, y): baris tanpa kontur lewat rentang balik, lalu bilinear
            yu = y0 + (y - ybot(x)) / max(ytop(x) - ybot(x), 1e-6) * (y1 - y0)
            a = int(np.clip(np.searchsorted(yv, yu) - 1, 0, ny - 2)); f = (yu - yv[a]) / max(yv[a + 1] - yv[a], 1e-6)
            return (1 - f) * np.interp(x, Bk[a, :, 0], Bk[a, :, 2]) + f * np.interp(x, Bk[a + 1, :, 0], Bk[a + 1, :, 2])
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
    info['ytop'] = ytop
    return out, info
