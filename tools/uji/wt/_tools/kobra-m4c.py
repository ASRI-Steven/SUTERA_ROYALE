"""kobra-m4c.py — kandidat Kobra baru (Senjata M4c, dibangun ke scratch untuk lembar G2 (e); BELUM di repo).

Disuntikkan oleh kobra-m4c.sh ke salinan tools/blender/weapons.py: fungsi ini memakai pembantu modul weapons.py (put, gk,
p_box, ylathe, …) lalu BUILD['revolver'] diarahkan ke sini. Kontrak M3 tetap: revolver_sight (0, −0,018, 0,111), sumbu laras
z 0,088, sumbu silinder z 0,075 (node revolver_cyl asal (0, 0,031, 0,075), sama persis dengan M3), moncong y 0,2355,
gagang & tangan kiri sama dengan P9 (pistol_palm), pisir hotfix (takik ±2,3 mm, puncak pejera 0,2 mm di bawah garis bidik).
Rangka dibangun ulang: pelat sisi bersudut lunak + jendela silinder bersudut bulat, jembatan atas membulat berparit bidik,
perisai tolak-balik bulat menonjol, laras + selubung batang ejektor satu loft membulat (lug penuh), rusuk berventilasi,
martil bertaji bergerigi di celah rangka.
"""


def build_revolver_m4c():
    B = bmesh.new()
    zbo = 0.088  # sumbu laras = kamar atas silinder
    zc = 0.075   # sumbu silinder
    hw = 0.0130
    # ---- rangka: pelat sisi (setengah lebar hw) bersudut lunak, jendela silinder bersudut bulat, celah martil
    out = [(-0.0185, 0.0470), (-0.0385, 0.0505), (-0.0440, 0.0620), (-0.0425, 0.0800), (-0.0345, 0.0930), (-0.0240, 0.1005),
           (-0.0110, 0.1035), (0.0040, 0.1040), (0.0600, 0.1040), (0.0780, 0.1030), (0.0790, 0.0570), (0.0640, 0.0480)]
    fr = gk.plate(out, 2 * hw, [0.003, 0.007, 0.009, 0.010, 0.010, 0.008, 0.006, 0.002, 0.002, 0.003, 0.004, 0.004], 0.0032, segs=3, tri=False)
    win = gk.ext_x(gk.fillet2d([(0.0085, 0.0525), (0.0535, 0.0525), (0.0535, 0.0975), (0.0085, 0.0975)], [0.004, 0.004, 0.006, 0.006], 4), 0.06)[0]
    slot = gk.ext_x([(-0.0480, 0.0860), (-0.0235, 0.0860), (-0.0235, 0.1120), (-0.0480, 0.1120)], 0.0082)[0]   # celah martil
    fr = gk.cut(fr, [win, slot])
    put(B, fr, 'metal')
    # jembatan atas: loft membulat di atas jendela (puncak 0,1070), parit bidik 3 mm
    ts = gk.loft_se([(-0.0030, 0.1022, 0.0040, 0.0030, 0.0118, 2.6), (0.0040, 0.1025, 0.0045, 0.0030, 0.0122, 2.4),
                     (0.0560, 0.1025, 0.0045, 0.0030, 0.0122, 2.4), (0.0640, 0.1022, 0.0040, 0.0030, 0.0118, 2.6)], 28)
    ts = gk.cut(ts, [gk.box(0.0030, 0.0700, 0.0030, 0.0, 0.0300, 0.1072)])
    put(B, ts, 'metal')
    # perisai tolak-balik: cakram membulat di belakang silinder, menonjol di kedua sisi rangka
    put(B, ylathe([(0.0, 0.0040), (0.0192, 0.0040), (0.0206, 0.0053), (0.0208, 0.0074), (0.0198, 0.0087), (0.0, 0.0087)], 32, zc), 'metal')
    # pisir belakang takik-U (alas sampai rangka; takik ±2,3 mm, puncak 1,2 mm di atas garis bidik seperti hotfix)
    put(B, gk.prof_y([(-0.0070, 0.0990), (0.0070, 0.0990), (0.0070, 0.1122), (0.0023, 0.1122), (0.0023, 0.1095), (-0.0023, 0.1095), (-0.0023, 0.1122),
                      (-0.0070, 0.1122)], -0.0240, -0.0120), 'dark')
    # martil bertaji (posisi turun, puncak taji 3,8 mm di bawah garis bidik) + gerigi taji
    put(B, gk.plate([(-0.0300, 0.0820), (-0.0255, 0.0900), (-0.0248, 0.1000), (-0.0300, 0.1050), (-0.0420, 0.1072), (-0.0560, 0.1060),
                     (-0.0645, 0.1030), (-0.0632, 0.0996), (-0.0530, 0.0990), (-0.0420, 0.0950), (-0.0360, 0.0840)], 0.0072,
                    [0.002, 0.002, 0.003, 0.004, 0.006, 0.006, 0.003, 0.002, 0.006, 0.006, 0.003], 0.0010), 'dark')
    for i in range(5):
        put(B, p_box(0.0074, 0.0009, 0.0007), 'dark', T(0, -0.0470 - i * 0.0030, 0.1068 - i * 0.0004))
    # kait silinder (kiri), baut pelat samping (kanan), lengan engsel silinder (kiri depan)
    put(B, gk.plate([(-0.0300, 0.0780), (-0.0120, 0.0780), (-0.0100, 0.0880), (-0.0280, 0.0900)], 0.0035, 0.002, 0.0010, x0=-(hw + 0.0012)), 'dark')
    for i in range(3):
        put(B, p_box(0.0008, 0.0010, 0.0080), 'dark', T(-(hw + 0.0030), -0.0250 + i * 0.0040, 0.0835))
    for (y, z) in ((-0.0330, 0.0660), (-0.0140, 0.0940), (0.0660, 0.0600)):
        put(B, zturret(gk.screw('slot', 0.0044, 0.0010), (hw + 0.0002, y, z), '+x'), 'steel')
    put(B, gk.plate([(0.0535, 0.0500), (0.0760, 0.0500), (0.0760, 0.0640), (0.0535, 0.0640)], 0.0040, 0.002, 0.0010, x0=-(hw - 0.0010)), 'dark')
    # ---- laras + selubung batang ejektor (lug penuh) satu loft membulat; mahkota & lubang laras; rusuk berventilasi
    zl = 0.0790
    sh = gk.loft_se([(0.0760, zl, 0.0188, 0.0222, 0.0110, 3.0), (0.0870, zl, 0.0188, 0.0214, 0.0098, 2.8), (0.2240, zl, 0.0188, 0.0204, 0.0094, 2.8),
                     (0.2320, zl, 0.0182, 0.0196, 0.0090, 2.6), (0.2355, zl, 0.0172, 0.0186, 0.0084, 2.4)], 32)
    sh = gk.cut(sh, [gk.box(0.0012, 0.1300, 0.0012, sx * 0.0098, 0.1560, 0.0775) for sx in (-1, 1)])   # alur pisah laras / selubung ejektor
    put(B, sh, 'metal')
    put(B, ylathe([(0.0058, 0.2340), (0.0086, 0.2340), (0.0086, 0.2359), (0.0058, 0.2359), (0.0058, 0.2340)], 28, zbo), 'steel')   # mahkota
    put(B, p_cyly(0.0058, 0.0012, 20), 'rubber', T(0, 0.2352, zbo))                                                            # lubang laras
    put(B, p_cyly(0.0030, 0.0030, 14), 'steel', T(0, 0.2365, 0.0650))                                                           # ujung batang ejektor
    for sx in (-1, 1):
        put(B, p_box(0.0006, 0.0012, 0.0180), 'gold', T(sx * 0.0093, 0.2262, 0.0745))                                             # garis identitas
    rb = gk.plate([(0.0760, 0.0960), (0.2300, 0.0960), (0.2300, 0.1030), (0.0760, 0.1045)], 0.0080, 0.0, 0.0008, tri=False)
    rb = gk.cut(rb, [gk.slot_x(0.0900 + i * 0.0330, 0.0900 + i * 0.0330 + 0.0220, 0.1000, 0.0026, 0.0200) for i in range(4)])
    put(B, rb, 'metal')
    put(B, gk.plate([(0.2050, 0.1030), (0.2300, 0.1030), (0.2290, 0.1108), (0.2200, 0.1108)], 0.0030, 0.0, 0.0004), 'dark')   # pejera landai
    put(B, p_box(0.0031, 0.0040, 0.0030), 'red', T(0, 0.2225, 0.1092))
    engrave(B, 'KOBRA', -0.0096, 0.1500, 0.0720, 0.0058)
    # ---- gagang kayu + medali + pelat alas, pelindung pelatuk, pelatuk (sama dengan M3)
    put(B, grip_bm(), 'wood')
    side_disc(B, yc(0.0100) - 0.0010, 0.0100, 0.0162, 0.0085, 'gold', 0.0006, 18)
    put(B, p_box(0.0200, 0.0300, 0.0040, 0.0015), 'metal', T(0, yc(-0.0620) + 0.0010, -0.0630))
    tg = gk.plate([(0.0200, 0.0500), (0.0760, 0.0500), (0.0780, 0.0320), (0.0680, 0.0160), (0.0360, 0.0160), (0.0245, 0.0240)], 0.0110,
                  [0.0, 0.0, 0.008, 0.010, 0.009, 0.004], 0.0028, segs=3, tri=False)
    tg = gk.cut(tg, [gk.ext_x(gk.fillet2d([(0.0300, 0.0195), (0.0735, 0.0195), (0.0730, 0.0470), (0.0280, 0.0470)], [0.007, 0.009, 0.004, 0.004], 5), 0.03)[0]])
    put(B, tg, 'metal')
    put(B, p_chain([(0, 0.053, 0.054), (0, 0.050, 0.044), (0, 0.044, 0.036)], [0.0032, 0.0028, 0.0024], 6), 'steel')
    # ---- silinder 6 kamar (node terpisah, asal di sumbunya) — sama dengan M3
    co = (0, 0.031, zc)
    C = bmesh.new()
    cy = gk.lathe([(0.0, 0.0090), (0.0180, 0.0090), (0.0195, 0.0105), (0.0195, 0.0515), (0.0180, 0.0530), (0.0, 0.0530)], 36)
    cs = []
    for k in range(6):
        a = (90 + 60 * k) * D2R
        cs.append(gk.xf(gk.cyl(0.0048, 0.0600, 14), T(0.0130 * math.cos(a), 0.0, 0.0130 * math.sin(a)) @ Rx(-90)))
        f = a + 30 * D2R
        cs.append(gk.xf(gk.cyl(0.0062, 0.0400, 14), T(0.0228 * math.cos(f), 0.0300, 0.0228 * math.sin(f)) @ Rx(-90)))
        cs.append(gk.xf(gk.box(0.0040, 0.0050, 0.0030, 0.0, 0.0150, 0.0195), Ry(60 * k + 12)))
    put(C, gk.xf(gk.cut(cy, cs), T(0, 0, zc)), 'metal')
    for k in range(6):
        a = (90 + 60 * k) * D2R
        put(C, zturret(gk.cyl(0.0056, 0.0010, 14), (0.0130 * math.cos(a), 0.0090, zc + 0.0130 * math.sin(a)), '-y'), 'gold')
    put(C, zturret(gk.cyl(0.0050, 0.0014, 12), (0, 0.0090, zc), '-y'), 'steel')
    put(C, p_cyly(0.0030, 0.0200, 12), 'steel', T(0, 0.0630, zc))
    shift(C, co)
    wear = [((0, 0.232, zbo), 0.05), ((0, 0.031, zc), 0.07), ((0, -0.060, 0.105), 0.04), ((0, 0.050, 0.030), 0.05), ((0, -0.020, -0.062), 0.05),
            ((0, 0.150, 0.100), 0.06)]
    return dict(body=B, parts=[('revolver_cyl', C, co)], muzzle=(0, 0.2355, zbo), sight=(0, -0.018, 0.111), guard=(-0.026, 0.008, -0.034), wear=wear)
