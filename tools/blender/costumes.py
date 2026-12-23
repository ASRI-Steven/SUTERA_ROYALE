# Kostum karakter Sutera Royale → web/game/assets/costumes/<id>/{costume.json, <varian>.glb, <varian>_{albedo,normal,orm}.webp, thumb.webp}
# Rancangan: docs/rancangan/2026-11-24/kostum.md. Dibaca runtime oleh web/map/rig.js loadCostume / setCostume.
#
# Kostum = mesh ber-kulit pengganti tubuh v3 pada kerangka 17 tulang yang sama:
#   lapisan pakaian MakeHuman CC0 (.mhclo, dari aset sistem atau paket komunitas CC0) yang dipasang ke tubuh tiap varian,
#   + bagian buatan sendiri [BL] (tools/blender/costume_parts.py: blangkon, jarik, keris, plate carrier, sayap, …),
#   + kulit yang tersisa (wajah, leher, tangan, kaki telanjang), semuanya dalam SATU mesh + SATU atlas per varian.
# Warna/motif TIDAK diambil dari tekstur sumber: tiap bagian punya fungsi bahan (tools/blender/costume_tex.py) yang dihitung
# per texel atlas dari posisi pose diam; tekstur sumber hanya menyumbang bayangan lipatan, AO, dan normal.
# Atlas: albedo 2048² (kulit netral × 0,5 seperti tubuh v3; pakaian sudah berwarna × 0,5), normal 1024², ORM 1024²
# (R = AO, G = kekasaran, B = LOGAM). Slot: 0 kulit, 1 tangan (sarung tangan = warna slot), 7 tetap (pakaian).
#
# Sumber (unduh sekali, simpan di luar repo; lihat tools/blender/characters3.py untuk --mpfb dan --assets):
#   paket komunitas CC0: http://files.makehumancommunity.org/asset_packs/<paket>/<paket>_cc0.zip
#   (suits02, masks01, shoes01, pants01) → diekstrak masing-masing ke <packs>/<paket>_cc0/
#
# Pakai:
#   Blender -b --factory-startup -P tools/blender/costumes.py -- --mpfb <…/data> --assets <…/pack> --packs <folder paket> \
#       --out web/game/assets/costumes --work <folder kerja> [--only char_malam,char_batik] [--variants m1,f1] \
#       [--stage all|mesh|sheet] [--sheet <folder png>]
#   --stage all   : tekstur + mesh + costume.json (+ lembar kontak & thumb bila --sheet diberikan)
#   --stage mesh  : mesh + costume.json saja (tekstur tidak dihitung ulang)
#   --stage sheet : hanya lembar kontak/thumb dari hasil "all" yang masih ada di --work
import bpy, sys, os, json, math, glob, time, argparse, shutil, subprocess
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mhdata  # noqa: E402
import characters3 as C3  # noqa: E402
import costume_tex as TX  # noqa: E402
import costume_parts as BLP  # noqa: E402

log = C3.log
BI, BONES, SI = C3.BI, C3.BONES, C3.SI
RES = 2048

# ---------- Katalog (M2: tiga perintis) ----------
# layers: urutan dalam → luar. src 'SYS:<nama>' (aset sistem) | 'PK:<nama>' (paket komunitas). keep: 'top' | 'pants' | None.
# delete: 'all' (hapus tubuh di bawah pakaian) | 'above_hip' | ('above_y', y) | 'none'. pre: decimate awal (segitiga) untuk sumber padat.
# bl(B) → daftar Mesh buatan sendiri. glove: warna sarung tangan (None = tangan telanjang).
M = lambda name, **kw: (name, kw)


def _malam(B):
    return (BLP.nvg(B, M('flat', col='#2c2f35', rough=0.5, metal=0.3), M('flat', col='#0c2216', rough=0.1, metal=0.7), M('nylon', col='#1c1e22'))
            + BLP.plate_carrier(B, M('nylon', col='#4b5148'), M('nylon', col='#4b5148', col_web='#7a7460', web=0.05), M('nylon', col='#3a4038'), M('flat', col='#e09a25', rough=0.55))
            + BLP.belt_pockets(B, M('nylon', col='#6b644f'), M('nylon', col='#3a4038'), M('steel', col='#8a8d92'))
            + BLP.knee_pads(B, M('flat', col='#16171a', rough=0.28), M('nylon', col='#6b644f')))


def _batik(B):
    # blangkon: batik gelap bermotif kecil; pita tepi polos berlipat miring. Jarik: parang besar berlatar krem (kontras dengan kemeja)
    blang = M('batik_parang', latar='#1f140e', motif='#8a6a3a', gelap='#0b0807', emas='#b98a3a', period=0.022, prada=0.2, rough=0.8, coords=lambda c: (c['P'][:, 0] + c['P'][:, 2] * 0.6, c['P'][:, 1]))
    band = M('satin', col='#1c120d', rough=0.72, pleat=30)
    kain = M('batik_parang', latar='#dccb9f', motif='#55300f', period=0.085, prada=0.55, coords=lambda c: (c['q'][:, 0] * 1.19, c['P'][:, 1]))
    wir = M('batik_parang', latar='#dccb9f', motif='#55300f', period=0.085, prada=0.55, k=0.3, coords=lambda c: (c['q'][:, 0] * 0.03, c['P'][:, 1]))
    gold = M('gold', rough=0.32)
    return (BLP.blangkon(B, blang, band) + BLP.jarik(B, kain, wir)
            + BLP.stagen(B, M('cloth', col='#2b1810', weave=0.012, rough=0.85), M('satin', col='#6b1a14', rough=0.5), gold)
            + BLP.keris_kecil(B, M('wood', col='#5b3a1f'), M('gold', rough=0.3, engrave='feather'), M('wood', col='#2b1a10', rough=0.4))
            + BLP.selop(B, M('leather', col='#231510', rough=0.45), M('leather', col='#120c09', rough=0.7))
            + BLP.jarik_dalam(B, M('cloth', col='#1a120d', rough=0.92, grain=0.05)))


def _garuda(B):
    fe = M('feather', base=None, tip='#7a1420')
    gold = M('gold', rough=0.28)
    hem = lambda c: np.minimum(c['q'][:, 1], 1 - c['q'][:, 1]) * 0.5
    return (BLP.garuda_helm(B, M('gold', rough=0.26, engrave='feather'), M('flat', col='#7a1420', rough=0.3, metal=0.2), M('feather', base=None, tip='#8a1826'))
            + BLP.garuda_wings(B, fe, gold)
            + BLP.dodot(B, M('satin', col='#6e1220', border=lambda c: (1 - c['q'][:, 1]) * 0.5, border_w=0.06), M('satin', col='#7c1624', pleat=8, border=lambda c: (1 - c['q'][:, 1]) * 0.55, border_w=0.05), gold))


def _ondel(B):
    # kepala & mahkota kreasi sendiri (bukan salinan foto/karya orang), tanpa atribut agama; selempang kotak = kain sarung buatan
    # tepi topeng emas (bukan kayu gelap): di jarak lobi kayu #6a3f1d tak terbaca di antara wajah merah & ijuk hitam, emas terbaca
    kepala, H = BLP.kepala_ondel(B, M('topeng', kulit='#c8141c'), M('flat', col='#0e0b0b', rough=0.55), M('ijuk'), M('gold', rough=0.32))
    return (kepala
            + BLP.kembang_kelapa(B, M('gold', rough=0.32), M('flat', col='#2f6b2a', rough=0.5), M('bunga'), head=H)
            + BLP.selempang_kotak(B, M('poleng', c1='#151313', c2='#ece4cf', c3='#c4161c', cell=0.03))
            + BLP.dalaman_kerah(B, H, M('satin', col='#efe3c6', rough=0.5), M('gold', rough=0.3)))


def _kabut(B):
    return (BLP.respirator(B, M('rubber', col='#2a2d31'), M('flat', col='#ff6a13', rough=0.45), M('rubber', col='#3b3f44', ribs=5))
            # tas abu sedang + tutup hampir hitam: dua nada terbaca di jarak lobi (render pertama #3f4348/#2f3236 = satu kotak gelap)
            + BLP.tas_dada(B, M('nylon', col='#50555c'), M('nylon', col='#1d1f22'), M('nylon', col='#ff6a13'), M('steel', col='#8a8d92')))


# panel gelap bahu & lutut (pola kabut) untuk setelan satu potong (worksuit): topeng aksen = maks(bahu, lutut)
_BAHU = lambda c: np.clip((c['P'][:, 1] - 1.33) / 0.025, 0, 1) * np.clip((np.abs(c['P'][:, 0]) - 0.11) / 0.025, 0, 1)
_LUTUT = lambda c: np.clip((c['P'][:, 1] - 0.41) / 0.02, 0, 1) * np.clip((0.61 - c['P'][:, 1]) / 0.02, 0, 1) * np.clip((c['N'][:, 2] - 0.15) / 0.2, 0, 1)


def _gurun(B):
    # helm M1 (lapisan mhclo) + kacamata debu + shemagh pasir + gaiter + sabuk; tanpa simbol/merek
    pasir = M('cloth', col='#b7ab92', weave=0.012, rough=0.92)
    return (BLP.helm_m1(B, M('cloth', col='#8a7f6c', weave=0.012, rough=0.75), M('flat', col='#6b6152', rough=0.6), M('nylon', col='#4a4339'))
            + BLP.goggle(B, M('rubber', col='#2b2925'), M('flat', col='#1a1d1c', rough=0.12, metal=0.7), M('nylon', col='#4a4339'))
            + BLP.shemagh(B, pasir)
            + BLP.gaiter(B, M('cloth', col='#8a7f6c', weave=0.012, rough=0.9), M('nylon', col='#4a4339'), 'L', 0.09, 0.36)
            + BLP.gaiter(B, M('cloth', col='#8a7f6c', weave=0.012, rough=0.9), M('nylon', col='#4a4339'), 'R', 0.09, 0.36)
            + BLP.belt_pockets(B, M('nylon', col='#5a5246'), M('nylon', col='#6e655a'), M('steel', col='#8a8d92')))


def _merahputih(B):
    # jas putih + selempang & kacu merah polos + peci hitam polos (batas budaya: bukan bendera, tanpa lambang/teks)
    merah = M('satin', col='#c1121f', rough=0.42, border=lambda c: np.minimum(c['q'][:, 0], 1 - c['q'][:, 0]) * 0.09, border_w=0.004, border_col='#e2a93b')
    return (BLP.peci(B, M('cloth', col='#121113', rough=0.9, grain=0.04))
            + BLP.selempang_polos(B, merah, M('satin', col='#a80f1b', rough=0.45))
            + BLP.kacu(B, M('satin', col='#c1121f', rough=0.42), M('gold', rough=0.3)))


def _samudra(B):
    # penyelam (desain sendiri): masker lensa lebar (bingkai silikon abu terang, lensa kebiruan terang), tabung baja + BCD, corong regulator
    # karet gelap + badan regulator kecil (tanpa bola: iterasi 1 berupa bola kuning bertali = mirip "ball gag", dibuang), selang kaku lewat
    # bahu kiri, pisau betis kiri, pemberat; lapis tudung menutup lubang ubun-ubun; manset sarung tangan menutup sela lengan bawah
    neo = M('neoprene', col='#0f3c66', col2='#0f3c66', panel='#0a2452', garis='#eaf6f6')
    return (BLP.masker_selam(B, M('rubber', col='#9aa8b0', rough=0.5), M('flat', col='#5d8ea3', rough=0.06, metal=0.35), M('rubber', col='#0a2452'), M('rubber', col='#8fa0a8', rough=0.4))
            + BLP.tudung_tutup(B, neo)
            + BLP.kerah_leher(B, neo)   # y0 1,47: perpanjangan ke 1,38 (dicoba) masuk daerah lekuk bahu kanan → pocketOf f1 bidik +7,4 cm, popor melayang 9,8 cm
            + BLP.tabung_bcd(B, M('steel', col='#b8bec4', rough=0.3, metal=0.9), M('flat', col='#22272c', rough=0.5), M('nylon', col='#10161d'),
                             M('steel', col='#6d7278'), M('rubber', col='#14181d', ribs=0), M('rubber', col='#25292e', rough=0.5), M('rubber', col='#f2c418'))
            + BLP.pisau_betis(B, M('rubber', col='#f2c418'), M('rubber', col='#10161d'))
            + BLP.sabuk_pemberat(B, M('nylon', col='#10161d'), M('steel', col='#5b6066', rough=0.6, metal=0.5), M('steel', col='#8a8d92')))


def _rimba(B):
    # pasukan rimba (desain sendiri): topi rimba berdaun, ghillie daun padat (bahu kiri, punggung, tudung leher; bahu kanan kosong),
    # matras gulung di pinggang belakang bawah, gaiter
    return (BLP.topi_rimba(B, M('loreng_organik', cols=('#4d5c2d', '#2c371c', '#59613a', '#3b2d1c'), scale=9.0), M('cloth', col='#2c371c', rough=0.9), M('daun'))
            + BLP.ghillie_rimba(B, M('daun', col='#3f5a26', col2='#4d5c2d'), M('daun', col='#59613a', col2='#6b6b3a', tip='#5a4a26'))
            + BLP.matras(B, M('goni'), M('nylon', col='#2c371c'))
            + BLP.gaiter(B, M('goni', col='#4d4a32', col2='#3b3824'), M('nylon', col='#3b2d1c'), 'L', 0.09, 0.33)
            + BLP.gaiter(B, M('goni', col='#4d4a32', col2='#3b3824'), M('nylon', col='#3b2d1c'), 'R', 0.09, 0.33))


def _tenun(B):
    # tenun ikat (motif & bentuk buatan sendiri, tanpa simbol): sarung selutut ikat berpegas, celana dalam gelap, ikat kepala bersimpul
    # belakang-kiri, selendang di bahu kiri, gelang kuningan, sandal
    ik = M('ikat', period=0.075, coords=lambda c: (c['q'][:, 0] * 1.19, c['P'][:, 1]))
    ikw = M('ikat', period=0.075, coords=lambda c: (c['q'][:, 0] * 0.03, c['P'][:, 1]))
    return (BLP.jarik(B, ik, ikw, y_top=1.045, y_hem=0.47, n=6, seg_ys=[0.95, 0.72, 0.48], tris=1800, tris_w=500, off=0.03)   # off 3 cm: sarung lebih longgar. Setelan pegas (≤ 3): tembus lari 3,47 % (off 1,4 cm) → 3,01 % (off 3 cm) → 2,88 % (8 rantai, tiarap 5 %: dibatalkan, kembali 6 rantai)
            + BLP.jarik_dalam(B, M('cloth', col='#141a33', rough=0.92, grain=0.05))
            + BLP.ikat_kepala(B, M('ikat', period=0.045, coords=lambda c: (c['uv'][:, 0], c['uv'][:, 1] * 3.0)))
            + BLP.selendang(B, M('ikat', period=0.05, nila='#5a2a18', karat='#1d2a5a', coords=lambda c: (c['uv'][:, 0], c['uv'][:, 1])))
            + BLP.gelang(B, M('gold', rough=0.45))
            + BLP.sandal(B, M('leather', col='#3b2416', rough=0.6), M('leather', col='#1b120c', rough=0.7)))


# ---------- Kostum bundel Skin v2 (rancangan 2026-12-04, revisi G1 2026-12-07) ----------
def _maung(B):
    # Pendekar Maung v2 (desain sendiri; batas budaya §2.7: maung = kain loreng bertumpal, tanpa kepala/cakar/ekor hewan): iket hitam
    # berpita loreng + simpul pipih belakang-kiri, atasan pangsi hitam lengan pendek (lapisan) bergulung loreng, selempang kain loreng
    # bahu kiri terselip di stagen, kain pinggul loreng berkelim emas di atas pangsi 3/4 (lapisan), stagen lurik hitam-emas + epek, golok
    # bersarung di pinggang belakang, balut lurik hitam di betis. Dada polos (keputusan c: tanpa lis tengah, kancing, tali melintang)
    # revisi G1c: loreng tak seragam (M1: tiap gigi berbiji tetap, jarak/panjang ±30 %, lebar ±25 %, miring ±10°, ¼ patah/bercabang,
    # goresan meruncing), kain pinggul A-line bertumpang wiru dengan kelim emas 7 mm (M2), iket berlipat timbul + simpul besar + kubah
    # bermotif gelap di atas hitam, kubah tidak lagi ditembus kulit kepala (M3), hulu golok terang bercincin kuningan (M4), gulungan
    # lengan setengah tebal (M5), cat tengkuk dinaikkan (M6)
    ac = (0.3, 0.3, 0.25, 10.0, 0.25)
    lor = lambda **kw: M('loreng_tumpal', porsi=0.78, gigi=(0.40, 0.66), lengkung=0.10, acak=ac, runcing=0.6, **kw)   # gerbang dini A tangga (i): 0,68 → 0,76
    tipis = lambda **kw: M('loreng_tumpal', porsi=0.82, gigi=(0.62, 0.95), lengkung=0.12, acak=ac, runcing=0.45, **kw)   # pita sempit: goresan panjang tipis
    hitam = M('cloth', col='#15161a', weave=0.006, rough=0.9, k=0.0)
    r_kpl = lambda c: np.hypot(c['P'][:, 0], c['P'][:, 2] - B.zc)
    kubah = M('loreng_tumpal', dasar='#15161a', karat='#15161a', belang='#3b2f26', porsi=0.80, gigi=(0.40, 0.66), lengkung=0.10, acak=ac, runcing=0.6,
              aspek=1.25, rough=0.9, seed=7, coords=lambda c: (np.arctan2(c['P'][:, 0], c['P'][:, 2] - B.zc) * r_kpl(c) / 0.036, ((B.yc + 0.13 - c['P'][:, 1]) / 0.045) % 1.0))
    # kubah: lajur loreng 4,5 cm bertumpuk, periode 3,6 cm busur (menyempit ke ubun tanpa berkerut; sambungan di tengah belakang), ΔL* 13
    H = 1.07 - 0.60
    kain = lor(coords=lambda c: (c['q'][:, 0] * 16, 1 - c['q'][:, 1]), kelim=lambda c: (1 - c['q'][:, 1]) * H, kelim_w=(0.004, 0.007, 0.004), ulang=16, aspek=6.5)   # 16 periode bulat di keliling
    out = (BLP.iket(B, kubah, tipis(coords=lambda c: (c['q'][:, 0], c['q'][:, 1]), ulang=24, aspek=1.04), n_per=24, datar=None, belakang=0.052, kulit=0.009,
                    lipatan=((-0.35, 0.32), (-1.3, 0.72), (-2.2, 0.98), (1.3, 0.6)), simpul=(0.036, 0.026, 0.015), simpul2=True, tris_kubah=600)
           + BLP.gulung_lengan(B, tipis(coords=lambda c: (c['q'][:, 0] * 9, c['q'][:, 1]), ulang=9, aspek=1.0), lift=0.003, tebal=0.5)
           + BLP.selempang_kain(B, tipis(coords=lambda c: (c['q'][:, 1] / 0.06, c['q'][:, 0]), kelim=lambda c: np.minimum(c['q'][:, 0], 1 - c['q'][:, 0]) * 0.124,
                                         kelim_w=(0.003, 0.005, 0.003), aspek=2.07))
           + BLP.jarik(B, kain, lor(coords=lambda c: (c['q'][:, 0] * 0.3, 1 - c['q'][:, 1]), kelim=lambda c: (1 - c['q'][:, 1]) * H, kelim_w=(0.004, 0.007, 0.004), aspek=6.4),
                       y_top=1.07, y_hem=0.60, n=6, seg_ys=[0.92, 0.77, 0.61], follow=('thigh', 'thigh'), off=0.025, tris=1300, tris_w=420,   # tangga (iii) + cadangan §7: kelim 0,70 → 0,60
                       kembang=(0.85, 1.27, 1.35), wiru=(0.42, 5, 0.022, 0.035))   # depan tetap jatuhan biasa (tiarap ≤ 2 cm), keliling kelim ≥ 1,15 × atas
           + BLP.jarik_dalam(B, hitam, y_top=1.03, y_knee=0.56)
           + BLP.stagen(B, M('lurik', col='#17181d', col2='#e3b23a', period=0.035, duty=0.06), M('leather', col='#3a2416', rough=0.6), M('gold', rough=0.38), lift=0.012)
           + BLP.golok(B, M('wood', col='#4a2f18', rough=0.5), M('gold', rough=0.38), M('wood', col='#6b4526', rough=0.45), lift=0.012,
                       ujung=(-0.12, 0.985), miring=15.0, panjang=0.26, celah=0.0, cincin_hulu=True))   # 26 cm di atas stagen: ujung tak lagi di jarik, mulut sebelum lengkung pinggul (tempel f1 p95 1,69)
    for S in ('L', 'R'):
        out += BLP.pelat_tungkai(B, M('lurik', col='#1a1b20', col2='#3a3b42', period=0.026, duty=0.34, rough=0.92), None, 'shin', S, 0.09, 0.21, lilit=4, n=12, luar=False, name='balut_kaki_' + S)
    return out


def _angklung(B):
    # Mang Angklung v2 (desain sendiri): rambut cangkang (+ cepol varian f) di bawah dudukuy cetok anyam terang (muka bawah terang, tali
    # dagu polos), kampret putih tanpa kerah (lapisan casualsuit02), rompi lurik hijau (garis tegak) yang mengikuti kaus (ikut='luar',
    # lubang lengan dalam & simetris, tanpa potongan kanan), pelat dudukan bertali kiri saja di atas rompi + pikulan bambu dengan tiga
    # angklung bertingkat yang berayun, sarung poleng hijau-kuning tersampir di pinggang (kelim mengembang berlipit), komprang hitam 3/4
    # (lapisan) berkelim, sandal, gelang rotan di pergelangan kiri
    # revisi G1c: rambut matte bervolume (1,6–2 cm dari kulit kepala di belakang, tengkuk berjumbai, cambang) (A1); tiga angklung lebih besar
    # 0,30/0,38/0,46 m, pasangan tabung besar/kecil 0,94/0,6, tabung Ø ≥ 3 cm berbibir potong terang lebar + lidah dalam sewarna bambu
    # berujung rata (a2: lidah putih terbaca "rumbai/kain dijemur"; runcing = bambu runcing), bambu kering terang, lurik rompi kontras
    # rendah dengan kelim gelap (kotak gelap), ayun lebih longgar (A2); sarung kotak hijau tua bergaris kuning & krem + gulungan pinggang
    # gelap 4 cm sampai y 1,12 menutup kelim kampret di punggung (A3); ujung sarung lepas dari paha (A4, keputusan g): pangkal tepat di
    # bawah gulungan, 27 cm, mekar ke luar → bebas kapsul paha saat
    # terjun/lari; pelat dudukan rotan anyam berlajur cokelat & tali cokelat sedang (A6); manset & lipatan siku bertekstur (A7).
    # G1c-2: sorot helai lebih terang & rapat + jumbai tengkuk 2–2,5 cm (rambut G1c terbaca "botak/helm" pada potongan kecil); gulungan
    # sarung pipih 2 lipatan; kain teratas & gulungan merapat 1,6 cm (muka 1,8 cm dari selubung, G1c 4,1 cm terbaca "ban"), pangkal ujung ikut
    # merapat (tengah/ujung rantai tetap); kelim komprang satu sisi (duri ke kaki seberang)
    qc = lambda c: (c['q'][:, 0], c['q'][:, 1])
    uvm = lambda c: (c['uv'][:, 0], c['uv'][:, 1])
    pel, info = BLP.dudukan_punggung(B, M('anyam', col='#c29a58', col2='#a9824a', gelap='#5a4122', sel=0.016, coords=uvm, pita=(0.07, 0.096, '#6b4a2a')), M('leather', col='#6b4a2a', rough=0.6),
                                      y0=1.30, y1=1.46, hw=0.06, tali='L', w=0.018, depan=1.30, celah=0.016, lift=0.014)   # rompi t 1 cm: pelat & tali 4–6 mm di atas rompi
    rotan = M('cloth', col='#a8854a', rough=0.8)
    kotak = lambda **kw: M('kotak_garis', cell=0.055, **kw)
    lingkar = lambda c: (c['q'][:, 0] * 20 * 0.055, c['uv'][:, 1])   # 20 sel keliling → menyambung di belakang
    return (BLP.rambut(B, M('rambut', col='#3d2e23', gelap='#1f1711', kilap='#7d644e', rough=0.86), cepol=B.var['key'][0] == 'f', kulit=0.009, belakang=0.018,
                       jumbai=(0.020, 0.025), cambang=0.03, nt=56, tris=520)
            + BLP.dudukuy(B, M('anyam', col='#e3cf7a', col2='#cbb55e', gelap='#8a6f2e', coords=qc, pita=(0.12, 0.165, '#a8854a')),
                          M('anyam', col='#d9c574', col2='#c4ab58', gelap='#8a6f2e', coords=qc, ao=0.15), M('wood', col='#a8854a', rough=0.55), rotan,
                          alas=0.016, r_tali=0.003)
            + BLP.rompi_hull(B, M('lurik', col='#5c8f2f', col2='#517f29', period=0.02967, duty=0.3, rough=0.9, arah='keliling', kelim=(1.17, 0.45)), M('anyam', col='#d9c24a', col2='#c4ab48', gelap='#7a6a2a', sel=0.012),
                             y0=1.08, y1=1.47, buka=0.09, leher=1.34, t=0.010, ketiak=1.24, lengan=(0.72, 1.6, 2.3), nb=56, ikut='luar')
            + pel
            + BLP.pikulan_angklung(B, M('bambu', col='#e0c878', col2='#cdb565', buku_col='#8a6a2a', belang=(0.62, 0.8)), M('flat', col='#2e2210', rough=0.85), rotan, info,
                                   mat_buku=M('flat', col='#8a6a2a', rough=0.5), mat_potong=M('flat', col='#f3e7bd', rough=0.6), x0=-0.15, x1=0.235,
                                   tinggi=(0.30, 0.38, 0.46), lebar=(0.088, 0.096, 0.106), xs=(-0.085, 0.035, 0.16),
                                   tabung=((0.0165, 0.015), (0.018, 0.0158), (0.0195, 0.0166)), dinding=0.62,
                                   mat_lidah=M('flat', col='#d9c070', rough=0.75), pasangan=(0.94, 0.6), rata=0.15,
                                   pegas=dict(stiff=14, damp=2.2, grav=0.7, slack=0.10, limit=24))
            + BLP.sarung_sampir(B, kotak(coords=lingkar), y0=0.88, y1=1.12, ujung=2.1, lebar=0.11, panjang=0.27, mat_ujung=kotak(), kembang=0.02, lipit=0.005,
                                paha=False, atas=(1.07, 0.0025), mekar=(0.0435, 0.0755), pinggang=(0.009, -0.007),
                                gulung=(0.04, kotak(coords=lingkar, kali=0.55), ((0.0, -0.007), (0.004, -0.0045), (0.012, -0.004), (0.0135, -0.0065), (0.015, -0.004),
                                        (0.025, -0.004), (0.0265, -0.0065), (0.028, -0.004), (0.035, -0.0045), (0.04, -0.007), (0.043, -0.012))),
                                pegas=dict(stiff=12, damp=2.5, grav=0.6, slack=0.04, limit=40))
            + BLP.sandal(B, M('leather', col='#3b2416', rough=0.6), M('leather', col='#6b4a2a', rough=0.7))
            + BLP.gelang(B, M('wood', col='#9a7440', rough=0.6), sisi='L', dy=(-0.013, -0.027))   # di tepi manset lengan (ujung lengan 1,5 cm di bawah pangkal tangan)
            + sum((BLP.pelat_tungkai(B, M('cloth', col='#0f1013', weave=0.006, rough=0.9), None, 'shin', S, 0.282, 0.330, lift=0.007, n=14, nrow=4,
                                     luar=True, name='kelim_' + S, tris=112, satu_sisi=True) for S in 'LR'), []))   # kelim komprang: muka dalam kelim tak terlihat saat lari (bolong f1)



def _ranger(B):
    # Ranger Komodo (G2, desain sendiri; penjaga taman nasional, BUKAN tentara: tanpa senjata, sarung pistol, logam, atau batang hitam):
    # topi lapangan model kampanye (mahkota berpuncak bercekung empat, bukan kubah helm) hijau toska bertepi datar kaku berpita cokelat
    # (G2c: tanpa penutup tengkuk — baca buta G2/G2b "taplak/handuk ditempel, kaku"; tali keringat menutup celah topi ↔ kepala), rambut
    # cokelat di bawah topi, setangan leher hijau botol (juntai membulat di punggung, simpul kecil di depan), kemeja khaki (lapisan) bersaku
    # dada, lengan digulung, jahitan bahu belakang; tongkat cagak kayu kering bermata bercabang Y besar tegak di punggung kiri (ujung bawah di
    # sabuk belakang) dijepit dua tali pendek (tali bahu kiri berhenti di depan bahu + tali ke sabuk; G2b: tanpa sling dada), sabuk kulit
    # bergesper kuningan, botol minum berbungkus kanvas di sabuk
    # kiri-belakang, celana pendek hijau toska (lapisan) berkelim, lutut telanjang, gaiter kanvas + bot cokelat, pelindung sisik manik
    # abu-zaitun (selaras skin senjata Sisik Komodo) berbingkai kulit di lengan bawah kiri dan kedua tulang kering. Palet dari gerbang dini A
    # (arahan G2 §2, .wt/_stage/kb-g2/beda-dini-ranger.txt) + 2 langkah tangga sesudah uji beda m1: khaki hangat, hijau toska kebiruan (bukan
    # zaitun) supaya jauh dari Rimba, Gurun, dan Batik
    kulit = M('leather', col='#3a2416', rough=0.6)
    sisik = lambda: M('sisik')
    topi = BLP.topi_ranger(B, M('cloth', col='#48858c', weave=0.006, rough=0.9), M('leather', col='#3a2416', rough=0.65),
                           mat_bawah=M('cloth', col='#cdb98d', weave=0.006, rough=0.9))   # muka bawah tepi berlapis krem: topi kain, bukan helm (m1b "helm Brodie")
    out = (BLP.rambut(B, M('rambut', col='#3d2e23', gelap='#1f1711', kilap='#7d644e', rough=0.86), t=0.008, kulit=0.007, cambang=0.03, nt=48, tris=360)
           + topi
           + BLP.setangan_leher(B, M('cloth', col='#1f4a3a', weave=0.005, rough=0.88), mat_kelim=M('cloth', col='#3d7360', weave=0.005, rough=0.88))
           + BLP.saku_dada(B, M('cloth', col='#ad8c46', weave=0.008, rough=0.9), M('cloth', col='#b8964e', weave=0.008, rough=0.9))
           + BLP.tongkat_cagak(B, M('ranting', col='#a8824e', kulit='#5e4128', buku='#4a3220', kulit_p=0.32), kulit, bawah=(0.04, 0.965), garpu=(0.19, 1.71),
                               ikat=(1.46, 1.0), jarak=0.04, r=(0.028, 0.023), cabang=((0.20, 38.0), (0.17, -30.0)), kelok=0.006, hw=0.016, y_ujung=1.50,
                               ns=12, benjol=0.08, taji=((0.30, 64.0, 0.032), (0.53, -60.0, 0.028), (0.75, 66.0, 0.024)), tris=(420, 140, 300, 60))
           # G2b (baca buta final G2 "busur … pemanah"): batang dipendekkan (ujung bawah di sabuk, bukan di pinggul) & lebih tebal (Ø 5/4,2 cm,
           # 12 sisi: sisi gelap tabung tipis 8 sisi + bayangannya terbaca tali busur), kayu sedikit lebih gelap berbercak kulit, cabang Y lebih
           # panjang & lebar, sling dada dibuang → tali bahu pendek (berhenti di depan bahu kiri) + tali pendek ke sabuk; tanpa garis sejajar batang.
           # G2c (baca buta G2b "tongkat atau senapan kayu"): batang lebih tegak (11°, G2b 20°) di punggung kiri, ujung bawah di sabuk antara tulang punggung & botol
           + BLP.gulung_lengan(B, M('cloth', col='#a88a46', weave=0.008, rough=0.9), lift=0.003, tebal=0.5)
           + BLP.belt_pockets(B, M('leather', col='#4a3020', rough=0.6), None, M('gold', rough=0.4), paha='', tebal=0.55)
           + BLP.botol_minum(B, M('cloth', col='#8a7a50', weave=0.006, rough=0.9), M('flat', col='#2e2a22', rough=0.5), kulit))   # di sabuk, di atas sendi pinggul
    for S in ('L', 'R'):
        out += BLP.kelim_celana(B, M('cloth', col='#3e7479', weave=0.008, rough=0.9), S, 0.56)
        out += BLP.gaiter(B, M('cloth', col='#c0a070', weave=0.01, rough=0.9), M('leather', col='#4a3020', rough=0.6), S, 0.09, 0.275, satu_sisi=True)
        out += BLP.pelat_tungkai(B, sisik(), None, 'shin', S, 0.288, 0.41, arc=220.0, lift=0.006, n=12, nrow=6, name='sisik_kaki_' + S, tris=150, satu_sisi=True)
        # bingkai kulit di tepi bawah (sekaligus tali melingkar betis) & tepi atas pelindung; tepi atas hanya busur depan (G2c, rig jongkok
        # IK: cincin penuh di bawah lutut masuk kapsul paha 7,8 cm saat jongkok)
        for i, (yy, busur) in enumerate(((0.279, 360.0), (0.398, 220.0))):
            out += BLP.pelat_tungkai(B, kulit, None, 'shin', S, yy, yy + 0.014, arc=busur, lift=0.0085, n=12, nrow=2, name=f'sisik_tali{i}_{S}', tris=48, satu_sisi=True)
    # pelindung lengan bawah kiri: dari 3,5 cm di atas pangkal tangan sampai 5 cm di bawah siku (tinggi dari bobot kulit varian)
    sk = B.skin; Pk, Ok = sk['rest'], sk['ow']
    hand = Pk[(Ok[:, BI['handL']] > 0.5) & (Pk[:, 0] > 0.1)]; fore = Pk[(Ok[:, BI['foreL']] > 0.5) & (Pk[:, 0] > 0.1)]
    y0 = float(hand[:, 1].max()) + 0.035 if len(hand) else 1.0
    y1 = float(fore[:, 1].max()) - 0.05 if len(fore) else 1.16
    out += BLP.pelat_tungkai(B, sisik(), kulit, 'fore', 'L', y0, y1, lift=0.006, nst=2, n=14, nrow=6, name='sisik_lengan_L', tris=170)
    return out


def _layang(B):
    # Pelayang (G2, desain sendiri; pelayang layangan aduan): layangan belah ketupat di punggung, puncak di bawah kepala (panel miring
    # merah/kuning/biru/merah berjahit putih, tepi krem, layar menggembung; tulang tegak di sisi dalam menyembul di puncak & ujung bawah;
    # busur bambu sendaren + tali busur di muka luar di atas garis terlebar) di pelat
    # dudukan anyaman kecil tanpa tali, tiga ekor pita jingga/hijau/ungu (beda dari panel) sampai lutut, condong ke belakang (rantai bebas), bandana
    # merah bermotif koma + goggle lensa biru gelap di dahi
    # (tali di atas bandana), rambut cokelat di cambang & tengkuk, jaket panel blok (lapisan casualsuit02: biru, kuk biru tua, baji dada merah,
    # manset merah, jahitan putih 9 mm, ripstop), celana pendek merah berkelim krem (casualsuit04 dipotong) di atas legging biru gelap
    # (kulit tungkai berslot celana), gelondong kayu dua nada berlilit benang putih di pinggul kiri-belakang. Palet: gerbang dini A (.wt/_stage/kb-g2/
    # beda-dini-layang.txt) dengan tangga (i)+(ii) sejak bangun pertama; panel & bambu selaras tubuh baru gun_layang (main 5714199)
    uv = lambda c: (c['uv'][:, 0], c['uv'][:, 1])
    ye, ze = BLP.eye_center(B)
    th0 = math.asin(min(0.95, 0.074 / max(ze + 0.02 - B.zc, 0.08))) + 0.04   # sisi bingkai goggle (lihat goggle)
    karet = M('nylon', col='#2a2c30')
    # m1b: kelim depan bandana (yc + 0,052) di tengah goggle → gulungan kelim menembus lensa (garis merah di lensa); kelim dinaikkan ke
    # yc + 0,091 (±1 cm di atas bingkai goggle); koma putih + biru kehitaman lebih rapat (koma putih saja terbaca bintik jamur). m1c: rambut
    # dahi & kulit dahi ≤ 3 mm di belakang lensa (lensa 4 mm di depan kulit di dy +0,055) → dua garis gelap di lensa seperti mata terpejam;
    # lensa dimajukan (depth 0,032, bawaan 0,02) supaya rambut di bawahnya tersembunyi di rongga bingkai. Baca buta m1d: lensa ambar 15 × 5 cm
    # berlekuk hidung menutup dahi dari depan = "topi kuning berbentuk perisai/V" → tepi bawah lurus (hidung 0), lebih pipih (hh 0,022),
    # lensa biru gelap berkilap (pratinjau atlas termuat: terbaca lensa kaca, bukan kain). Baca buta final G2: "topi/helm biru metalik pipih
    # mirip visor" → bingkai karet putih-krem lebih lebar (cincin 10/30 %) mengelilingi lensa, lensa tidak berlogam
    bm = dict(motif2='#1d2233', jarak=0.040)
    out = (BLP.rambut(B, M('rambut', col='#3d2e23', gelap='#1f1711', kilap='#7d644e', rough=0.86), t=0.008, kulit=0.007, cambang=0.03,
                      jumbai=(0.012, 0.02), nt=48, tris=360)
           + BLP.bandana(B, M('bandana', seed=3, **bm), M('bandana', coords=uv, tepi=None, seed=5, **bm), M('bandana', coords=uv, tepi=None, seed=8, **bm),
                         depan=0.091, tali=(ye + 0.055, 0.011, th0, karet))
           + BLP.goggle(B, M('rubber', col='#e6e3da'), M('flat', col='#2f4660', rough=0.22, metal=0.0), karet, dy=0.055, depth=0.032, hh=0.022,
                        hidung=0.0, tali=False, bingkai=(0.10, 0.30, 0.08, 0.25)))
    # pelat dudukan anyaman TANPA tali bahu (tali bahu terbaca ransel/"tas"; m1a: satu tali kiri berhenti di dada terbaca dasi). m1d: pelat
    # 1,18–1,47 ± 6,5 cm menyembul di samping ujung bawah layangan (dada berputar ±29° saat bersenjata) = "kotak emas"/"kain pel" di baca buta
    # → pelat kecil 1,36–1,47 ± 4,5 cm (tempat dua penyangga bertemu, 1,40) tersembunyi di balik layangan, anyaman biru tua dua nada
    dd, inf = BLP.dudukan_punggung(B, M('anyam', col='#34466e', col2='#273556', gelap='#121a2a', sel=0.016, coords=uv),
                                   M('nylon', col='#22304a'), y0=1.36, y1=1.47, hw=0.045, tali='')
    # m1d: k-means 2 kotak gelap (kb-bagian) tidak stabil pada 4 panel ±25 % (kuantil 25/75 % jatuh di batas panel; antarbangun berganti
    # ΔL 19,5 ↔ 3 di belakang, minor 37 ↔ 4,4 % di depan) → biru lebih gelap, sisi dalam kelabu-kusam lebih gelap (desat 0,7, krem 0,05, × 0,75).
    # Revisi (baca buta final G2: "papan" = layangan kaku menyamping menutupi kepala pada sikap bersenjata, "sayap" = segitiga krem polos di
    # potongan punggung): layangan lebih kecil & turun — puncak 1,64 di bawah kepala, terlebar 1,47, ujung 1,04, hw 0,24, tepi bawah cekung
    # pl 1,8 (E10: |x| 0,133 di y 1,35); layar menggembung 1,5 cm (alur tulang tegak di tengah); tulang tegak menyembul 2 cm di puncak & ujung
    # bawah; busur bambu di muka luar tepat di atas terlebar. Panel krem diganti merah: merah/kuning/biru/merah (tanpa putih/krem besar →
    # k-means 2 memisah {merah, kuning} | {biru}, ΔL ≥ 30); garis kipas disesuaikan bentuk baru (luas 21/31/29/19 %). Revisi m1a: merah
    # #e8372c (L 57 terkena cahaya) vs sisanya ΔL 11,7 → init 30/196 & subsampel 11/60 gagal di belakang (rob.py) → merah tua #c62a22
    W4 = ('#c62a22', '#ffd23a', '#1a4fb8', '#c62a22')
    LK = dict(yt=1.64, ym=1.47, yb=1.04, hw=0.24, pu=1.05, pl=1.8)
    LT = dict(warna=W4, hw=LK['hw'], yt=LK['yt'] - LK['ym'], yb=LK['yb'] - LK['ym'], pu=LK['pu'], pl=LK['pl'],
              garis=((0.06, 0.60), (-0.05, 0.05), (-0.17, -0.45)))
    ly, kinf = BLP.layangan(B, M('layang', **LT), M('layang', balik=0.05, balik_desat=0.7, balik_gelap=0.75, **LT),
                            M('wood', col='#c8a25a', rough=0.6), M('wood', col='#9c7434', rough=0.5),
                            M('flat', col='#f2efe6', rough=0.8), inf, **LK, busur=(1.50, 0.05, 0.008), gembung=0.015, tegak=-0.02,
                            tegak_bawah=-0.02, penyangga=((1.40, 1.28), (1.40, 1.52)))   # dua penyangga bertemu di pelat (<)
    out += dd + ly
    out += BLP.ekor_pita(B, [M('cloth', col=c_, weave=0.004, rough=0.75, k=0.0) for c_ in ('#ff8a1f', '#2fb35a', '#8a3fc8')], kinf['bawah'],
                         ujung=((-0.13, -0.54, -0.17), (-0.035, -0.46, -0.178), (0.055, -0.50, -0.165)))   # akar 6 cm lebih rendah: 4 cm lebih pendek
    out += BLP.gulungan_benang(B, M('wood', col='#c8a25a', rough=0.55), M('wood', col='#7a5530', rough=0.6), M('benang'), M('leather', col='#4a3020', rough=0.6))
    for S in ('L', 'R'):
        out += BLP.kelim_celana(B, M('cloth', col='#f2efe6', weave=0.006, rough=0.9), S, 0.58)
    # manset rajut merah dari dalam ujung lengan jaket sampai 1,5 cm melewati batas kulit tangan (m1c: kulit lengan bawah di mulut lengan
    # tampak saat pergelangan menekuk memegang senjata, uji hijau badan/lobi gugus 6 px; diam lengan baju sudah sampai batas itu)
    out += BLP.manset_tangan(B, M('cloth', col='#e8372c', weave=0.004, rough=0.85, k=0.0), overlap=0.03, lift=0.004, tangan=0.015)
    return out


def _piring(B):
    # Penari Piring (G2, desain sendiri; Tari Piring Minangkabau, tanpa lambang): tutup kepala per varian (f tengkuluk: kubah kain + pita
    # lilitan + gulungan kain duduk di ubun-ubun, kedua ujung tumpul melentur ke kiri-kanan, bentang 0,34 m + ekor kain menjuntai menutup
    # belakang kepala sampai tengkuk; m saluak: tiga lipatan bertingkat berbibir emas, bersilang serong, duduk dalam menutup belakang
    # kepala, atap datar + lipatan muka rendah di depan-kiri), rambut cokelat di cambang & tengkuk; baju kurung lembayung bersulam emas di
    # leher & manset (lapisan casualsuit02, matte) + manset emas sampai pangkal tangan; salempang songket bahu KIRI terselip di cawek
    # (ujung tidak ikut lengan kanan); sesamping songket selutut A-line bertumpang wiru berkelim emas di atas celana galembong lembayung
    # tua 3/4 (lapisan viking, seperti Maung/Angklung) berkelim bercincin emas; celana dalam gelap menutup rongga pinggul (uji bolong:
    # pegas sesamping dibekukan saat kamera berputar, m1b tanpa jarik_dalam 1.692 px); cawek emas berepek marun + timang; dua piring
    # porselen putih bermedali kobalt delapan kelopak & berlis emas bertumpuk serong condong di pinggang belakang dalam ikatan kain songket
    # bersimpul kiri berkepala kain padat emas menjuntai; kaki telanjang. Palet: gerbang dini A (.wt/_stage/kb-g2/beda-dini-piring.txt)
    # tangga (i)+(ii) sejak bangun pertama, dinaikkan lagi di m1c (uji beda laga Maung D 1,01 < 1,02): lembayung #7a3d97, songket marun
    # #8a1f2e emas ±47 %; varian: galembong hitam keunguan #1c1424 → lembayung tua #43205c (m1d laga Maung D 0,99 < 1,02; pratinjau atlas
    # termuat .wt/_stage/kb-g2/coba/beda-cat: 1,31)
    marun, emas = '#8a1f2e', '#d6a446'
    H = 1.04 - 0.52
    ulang = 28
    kel = lambda c: (1 - c['q'][:, 1]) * H
    sk = lambda **kw: M('songket', dasar=marun, emas=emas, sel=(0.048, 0.042), **{'garis': 0.006, 'motif': (0.85, 1.35), **kw})
    kain = sk(coords=lambda c: (c['q'][:, 0] * ulang * 0.048, (1 - c['q'][:, 1]) * H), ulang=ulang, kelim=kel)
    wiru = sk(coords=lambda c: (c['q'][:, 0] * 0.022, (1 - c['q'][:, 1]) * H), kelim=kel, seed=3)
    tepi = lambda garis, **kw: M('tepi_emas', col=marun, emas=emas, garis=garis, **kw)
    out = BLP.rambut(B, M('rambut', col='#3d2e23', gelap='#1f1711', kilap='#7d644e', rough=0.86), t=0.008, kulit=0.007, cambang=0.03,
                     jumbai=(0.012, 0.02), nt=48, tris=360)
    if B.var['key'][0] == 'f':
        out += BLP.tengkuluk(B, tepi((), lipat=(0.035, 0.22)), tepi(((0.12, 0.12), (0.88, 0.12))),
                             sk(coords=lambda c: (c['q'][:, 0] * 0.34, c['q'][:, 1] * 0.34), seed=13),   # gulungan songket (m1c laga: gulungan marun polos menyatu dengan kubah → dua tonjolan "telinga")
                             None, belakang=-0.040, tris_kubah=420, bentang=0.30, geser=0.03, turun=(0.06, 0.02), tebal=((0.034, 0.023), (0.068, 0.036)),   # m1d laga: ujung mencuat (rawan telinga/tanduk) → bentang 0,30, tak simetris
                             lilit=((0.0, 0.56, 0.25, 0.0055), (0.46, 1.04, 0.25, 0.0055)), lilit_atas=0.095,   # revisi: baca buta final "helm" (kubah polos licin + ekor sampai tengkuk) → tanpa ekor, tepi belakang naik (rambut tengkuk tampak), dua lilitan songket serong berkelim emas menutup kubah belakang
                             mat_lilit=[sk(coords=lambda c: (c['q'][:, 0] * 0.26, c['q'][:, 1] * 0.045), kelim=lambda c: c['q'][:, 1] * 0.045, seed=s_) for s_ in (17, 19)],
                             simpul=(2.6, 0.35, (0.034, 0.025, 0.015)), mat_simpul=tepi((), lipat=(0.02, 0.3), coords=lambda c: (c['P'][:, 0] + c['P'][:, 1], c['P'][:, 2])),   # simpul marun belakang-kiri + dua ujung pendek berujung emas (pola iket Maung), kontras dengan lilitan songket
                             mat_juntai=tepi(((0.86, 0.14),), lipat=(0.25, 0.15), coords=lambda c: (c['q'][:, 1], c['q'][:, 0])))
    else:
        out += BLP.saluak(B, tepi((), lipat=(0.03, 0.15)), tepi(((0.27, 0.36),)), tepi(((0.1, 0.12), (0.9, 0.12)), coords=lambda c: (c['q'][:, 1], c['q'][:, 0])))
    out += BLP.selempang_kain(B, sk(coords=lambda c: (c['q'][:, 1], (c['q'][:, 0] - 0.5) * 0.116), kelim=lambda c: np.minimum(c['q'][:, 0], 1 - c['q'][:, 0]) * 0.116,
                                    kelim_w=(0.002, 0.005), seed=5), hw=0.058, lengan_y=(1.28, 1.38))   # m1a: kapsul udara f1 3,08 (terjun selempang×armR) → 5,8 cm; m1b: ujung ikut lengan kanan
    out += BLP.jarik(B, kain, wiru, y_top=1.04, y_hem=0.52, n=6, seg_ys=[0.95, 0.75, 0.53], follow=('thigh', 'thigh'), off=0.035, tris=1500, tris_w=420,
                     kembang=(0.85, 1.33, 1.42), wiru=(0.42, 5, 0.022, 0.035), naik=(0.06, 1.5))   # kapsul darat m1 (lari0/4 jarik×betis): m1a 7,07, m1b 7,35 → kelim belakang 0,58
    out += BLP.jarik_dalam(B, M('cloth', col='#43205c', rough=0.92, grain=0.05), y_top=1.0, y_knee=0.80, off=0.02)   # m1a (selubung + 5 mm) kapsul paha f1 4,15
    out += BLP.stagen(B, M('satin', col='#c9963c', rough=0.5), tepi(((0.18, 0.2), (0.82, 0.2))), M('gold', rough=0.38), lift=0.016)
    pr, _inf = BLP.piring_sabuk(B, M('porselen', medali=0.56, bawah=(0.80, 0.26)), sk(coords=lambda c: (c['P'][:, 0], c['P'][:, 1]), seed=9), M('satin', col=emas, rough=0.45),
                                mat_ujung=tepi(((0.84, 0.32),), coords=lambda c: (c['q'][:, 1], c['q'][:, 0])), lift=0.016)   # simpul emas, ujung marun berkepala emas (m1b kotak gelap ¾ kiri minor 5,4 %)
    out += pr
    # manset emas dari dalam ujung lengan baju sampai melewati batas kulit tangan (m1a/m1b: kulit lengan bawah tampak di mulut manset saat
    # pergelangan menekuk memegang senjata, hijau lobi m1 gugus 6–7 px → m 3 cm; f 1,5 cm: tangan f dekat paha, cincin bawah menangkap paha,
    # kapsul udara f1 manset×armR 4,6), 9 cincin (tali busur 5 cincin memotong pergelangan yang menekuk)
    # poles 18 Des: serpihan gelap bergerigi di pangkal tangan (muka manset menghadap ke dalam + angkat 4 mm) → keluar, angkat 2 mm
    out += BLP.manset_tangan(B, M('satin', col='#d6a446', rough=0.45), overlap=0.03, lift=0.002, tangan=0.015 if B.var['key'][0] == 'f' else 0.03,
                             baris=9, tris=200, keluar=True)
    # poles 18 Des: yang bergerigi gelap di pangkal tangan = ujung lengan baju lembayung (bukan manset) → gelang emas kaku di luar ujung lengan (cara Perak §88)
    out += BLP.gelang_lengan(B, M('flat', col='#d6a446', rough=0.38, metal=0.45), M('flat', col='#a87a2c', rough=0.45, metal=0.45),
                             bawah=0.003 if B.var['key'][0] == 'm' else 0.021, atas=0.035 if B.var['key'][0] == 'm' else 0.05)
    for S in 'LR':   # kelim galembong satu sisi (seperti komprang Angklung: tanpa duri ke kaki seberang)
        out += BLP.pelat_tungkai(B, M('cloth', col='#3a1b50', weave=0.006, rough=0.9), M('satin', col='#d6a446', rough=0.45), 'shin', S, 0.282, 0.330,
                                 lift=0.007, n=14, nrow=5, luar=True, name='kelim_' + S, tris=140, satu_sisi=True)   # dua cincin emas 16 mm
    return out


# palet Zirah Gebyok (gerbang dini A, .wt/_stage/kb-g2/beda-dini-gebyok.txt)
GEBYOK = dict(linen='#ece6d6', nila='#3c5f94', jati=('#7a3c1a', '#c0682e', '#eab06a'), lis='#5a2c12', kayu='#b0602e')


def _gebyok(B):
    # Zirah Gebyok (G2, desain sendiri; zirah kayu jati ukir Jepara, tanpa wajah/simbol): pelat dada jati berukir sulur-daun (tekstur ukir,
    # selaras badan gun_jepara) berlis gelap + paku kuningan dua nada, sudut kanan-atas dipotong untuk popor; pelat punggung tiga lame
    # mengikuti lengkung (lame atas berukir rapat, menumpang paling luar) + mahkota kerawang rendah bertepi tumpul condong ke belakang, diikat
    # ke pelat dada dengan tali bahu kulit bergesper kuningan; pauldron kiri dua lapis; pelat lengan bawah & betis; ikat kepala nila
    # berlipat + jamang ukir kecil + visor kayu kerawang (dua bukaan mata sungguhan, sayap pelipis berkisi); stagen nila berlilit dengan
    # ujung lipat + dua rumbai di samping-belakang; kemeja linen, celana nila, bot kulit gelap
    G = GEBYOK
    uv = lambda c: (c['uv'][:, 0], c['uv'][:, 1])
    jati = lambda **kw: M('ukir', coords=uv, dasar=G['jati'][0], relief=G['jati'][1], puncak=G['jati'][2], **kw)
    lis = M('wood', col=G['lis'], rough=0.55)
    paku, paku2 = M('gold', tint='#d6a446', rough=0.3), M('gold', tint='#7a5526', rough=0.5)
    nila = lambda **kw: M('cloth', col=G['nila'], weave=0.006, rough=0.9, k=0.0, **kw)
    ye, ze = BLP.eye_center(B)
    print(f'   gebyok: yc {B.yc:.3f} zc {B.zc:.3f} a {B.a:.3f} b {B.b:.3f} top {B.top:.3f} · mata y {ye:.3f} z {ze:.3f}')
    out = (BLP.rambut(B, M('rambut', col='#3d2e23', gelap='#1f1711', kilap='#7d644e', rough=0.86), t=0.008, kulit=0.007, cambang=0.03,
                      jumbai=(0.012, 0.02), nt=48, tris=360)
           + BLP.bandana(B, nila(), nila(seed=5), nila(seed=8), depan=ye + 0.036 - B.yc)
           + BLP.lipatan_bandana(B, nila(seed=6))
           + BLP.jamang_ukir(B, jati(periode=0.05, daun=0.022, baris=0.03, seed=3), ye + 0.029)
           + BLP.visor_kerawang(B, M('wood', col=G['kayu'], rough=0.5), M('wood', col=G['kayu'], rough=0.6), bawah=-0.019,
                                mata=(0.0125, 0.0525, -0.0105, 0.0105)))
    out += BLP.pelat_dada(B, jati(seed=5), lis, paku, paku2)
    # revisi (keputusan integrator 11 Des): pelat punggung lebar tiga lame (belikat 0,164, ≤ 0,14 di y 1,2–1,35 untuk E10), ukiran timbul
    # di lame atas (tanpa umbo), mahkota rendah (puncak ≤ 1,60) bertepi tumpul, tali bahu kulit + gesper ke pelat dada
    pg, inf = BLP.panel_gebyok(B, jati(seed=7), lis, jati(periode=0.06, daun=0.026, baris=0.045, seed=9), paku, paku2, y0=1.10, y1=1.49,
                               profil=((1.10, 0.15), (1.15, 0.148), (1.19, 0.139), (1.36, 0.138), (1.42, 0.158), (1.49, 0.164)),
                               lame=((1.205, 0.003), (1.29, 0.003)), lengkung=0.025, leher=(0.022, 0.075), bahu=(0.035, 0.12, 0.17),
                               mat_atas=jati(periode=0.08, daun=0.036, baris=0.055, tinggi=0.0018, seed=15), umbo=None, mahkota=(0.12, 0.03, 0.065, 0.022),
                               paku=((-0.128, 1.475), (0.128, 1.475), (-0.122, 1.297), (0.122, 1.297), (-0.118, 1.212), (0.118, 1.212)),
                               mat_tepi=M('gold', tint='#c49a45', rough=0.45))
    out += pg
    out += BLP.tali_bahu(B, M('leather', col='#4a2f18', rough=0.6), paku, paku2, belakang=(0.105, 1.40), puncak=(0.035, 1.62), depan=(0.045, 1.425),
                         hw=0.012, gesper=0.2, n=21, pelat=inf)   # terpaku di lame atas, naik lewat bahu dekat leher (E4) ke balik pelat dada
    hp = math.pi / 2
    out += BLP.pelat_lengan(B, jati(seed=11), lis, 'arm', 'L', 1.375, 1.47, arc=210.0, pusat=hp, lift=0.012, mekar=0.012, n=12, nrow=5, name='pauldron_L1')
    out += BLP.pelat_lengan(B, jati(seed=13), lis, 'arm', 'L', 1.30, 1.385, arc=150.0, pusat=hp, lift=0.009, mekar=0.010, n=12, nrow=4, name='pauldron_L2')
    sk = B.skin; Pk, Ok = sk['rest'], sk['ow']
    for S in 'LR':
        sg = 1 if S == 'L' else -1
        hand = Pk[(Ok[:, BI['hand' + S]] > 0.5) & (Pk[:, 0] * sg > 0.1)]; fore = Pk[(Ok[:, BI['fore' + S]] > 0.5) & (Pk[:, 0] * sg > 0.1)]
        y0 = float(hand[:, 1].max()) + 0.035 if len(hand) else 1.0
        y1 = float(fore[:, 1].max()) - 0.05 if len(fore) else 1.16
        out += BLP.pelat_lengan(B, jati(seed=17 + sg), lis, 'fore', S, y0, y1, arc=200.0, pusat=sg * (hp - 0.35), lift=0.007, n=12, nrow=6, dalam=False, name='pelat_lengan_' + S)
        out += BLP.pelat_tungkai(B, jati(seed=21 + sg), None, 'shin', S, 0.292, 0.432, arc=220.0, lift=0.010, n=12, nrow=6, name='pelat_betis_' + S, tris=150, satu_sisi=True)
        for i, (yy, busur) in enumerate(((0.280, 360.0), (0.428, 220.0))):
            out += BLP.pelat_tungkai(B, lis, None, 'shin', S, yy, yy + 0.014, arc=busur, lift=0.0125, n=12, nrow=2, name=f'betis_lis{i}_{S}', tris=48, satu_sisi=True)
    out += BLP.stagen_lilit(B, M('cloth', col='#2f4a76', weave=0.006, rough=0.9, k=0.0, seed=11), nila(seed=13))   # revisi: kain pipih berlilit + ujung lipat (bukan 'ban')
    out += BLP.rumbai(B, M('cloth', col=G['linen'], weave=0.003, rough=0.85, k=0.0), M('gold', tint='#c9a040', rough=0.35), panjang=0.075,
                      r=(0.006, 0.014), pegas=dict(stiff=28, damp=5.0, grav=0.5, slack=0.03, limit=22))   # pendek: di luar jangkauan kapsul paha (mulai 0,3 panjang paha)
    return out


# palet Perak Kotagede (arahan G3 §2: tangga (ii) arang kebiruan + (iii) sarung nila tua sejak bangun pertama)
# a3 (uji beda dini: Malam depan/belakang/laga, Kabut depan, Merah Putih depan di bawah aturan (d)) → beskap arang nila, sarung nila terang,
# plastron V + manset perak lebar (tangga (i) & (iii))
PERAK = dict(arang='#222a4a', nila='#2c46a0', perak='#c9ced4')


def _perak(B):
    # Perak Kotagede (G3, desain sendiri; perajin perak Kotagede, tanpa lambang): kopiah beludru hitam polos + jamang filigri berpuncak di
    # dahi; kerah kipas perak sembilan bilah di tengkuk (condong ke belakang, terbuka di bawah); beskap arang kebiruan (jas setelan) bermanset
    # perak + bros filigri di dada kiri + rantai saku + kancing perak; sarung pendek nila tua bergaris perak 1,5 cm (A-line + wiru) di atas
    # celana setelan; stagen + timang perak; sepatu kulit hitam
    G = PERAK
    uv = lambda c: (c['uv'][:, 0], c['uv'][:, 1])
    fil = lambda **kw: M('filigri', coords=uv, **kw)
    perak, perak2 = M('gold', tint='#dfe3e8', rough=0.26, dark=0.62), M('gold', tint='#8f969e', rough=0.4, dark=0.6)
    H = 1.04 - 0.72
    # revisi (baca buta: garis melintang biru-putih = 'kaus pelaut') → poleng kotak sarung nila berlajur perak
    sar = lambda co, **kw: M('kotak_sarung', badan=G['nila'], lajur=G['perak'], garis='#141a33', cell=0.07, lebar=0.42, coords=co, **kw)
    out = BLP.rambut(B, M('rambut', col='#1c1715', gelap='#0e0b0a', kilap='#5a4c40', rough=0.8), t=0.008, kulit=0.007, cambang=0.03, jumbai=(0.012, 0.02), nt=48, tris=300)
    out += BLP.peci(B, M('cloth', col='#17171c', rough=0.92, grain=0.05), t=0.019)   # a1: tengkuk & pelipis kulit polos (rawan 'botak') → rambut cangkang, kopiah di luarnya
    out += BLP.jamang_filigri(B, fil(periode=0.05, daun=0.024, baris=0.032, tinggi=0.0012, seed=3), B.yc + 0.032)   # a2: puncak jamang_ukir tenggelam di dinding tegak kopiah → pelat tegak di luar dinding
    out += BLP.jamang_filigri(B, perak2, B.yc + 0.030, tinggi=0.011, puncak=0.0, th=3.1, t=0.0235, tebal=0.0025, condong=0.0, nt=41, nr=2, name='kopiah_lis')   # revisi: kopiah dari belakang 'blok hitam/kotak' → lis perak keliling
    kp, _inf = BLP.kerah_kipas(B, M('flat', col='#e4e8ec', rough=0.32, metal=0.45), M('flat', col='#7f8791', rough=0.4, metal=0.45), perak)   # a4: logam 1 di laga (membelakangi cahaya) terbaca bilah biru gelap → logam 0,45   # a2: filigri pada bilah 5 cm = bintik, kipas terbaca gumpalan → bilah perak polos dua nada berlekuk
    out += kp
    br, gantung = BLP.bros_filigri(B, perak, perak2)
    out += br
    out += BLP.rantai_saku(B, perak, perak2, gantung)
    out += BLP.jarik(B, sar(lambda c: (c['q'][:, 0] * 14 * 0.07, (1 - c['q'][:, 1]) * H)), sar(lambda c: (c['q'][:, 0] * 0.022, (1 - c['q'][:, 1]) * H), seed=3), y_top=1.04, y_hem=0.72, n=6, seg_ys=[0.95, 0.73], follow=('thigh',), off=0.035, tris=1100, tris_w=300,
                     kembang=(0.85, 1.33, 1.42), wiru=(0.42, 4, 0.022, 0.035), naik=(0.04, 1.5))   # v1: kapsul paha f1 jongkok 5,55 (jarik×paha 4,91; Piring 1,82 dengan ruas pertama 0,95–0,75) → satu ruas kaku per rantai (6 pegas); a4: kelim depan mekar → f1 tiarap tanah 3,1 & jongkok 5,48, kain dalam tembus di pinggul f1 (bolong 2.229) → susunan Penari Piring (depan 0,85, off 3,5 cm)   # a3: kapsul paha f1 jongkok 5,73 (wiru×paha kiri) → kelim depan mekar, tumpang naik 3,5 cm
    # v1: f1 bolong 2.282 dengan kain dalam off 2 cm (tembus sarung di pinggul saat bidik); final tanpa kain dalam f: hijau f1/f2 31/20 px → f 1,2 cm
    out += BLP.jarik_dalam(B, M('cloth', col='#22357c', rough=0.92, grain=0.05), y_top=1.0, y_knee=0.80, off=0.02 if B.var['key'][0] == 'm' else 0.012)   # a3: bolong m1 2.060 (rongga pinggul di bawah sarung pendek)
    out += BLP.stagen(B, M('satin', col='#2a3350', rough=0.5), perak2, perak, lift=0.015)   # revisi: epek filigri kecil terbaca 'macan tutul' → perak polos   # a3: timang menyentuh tanah tiarap 2,02 cm
    # manset dalam (menutup kulit pergelangan; a3: hijau badan f1 payung 24 px) berbahan 'flat' seperti kerah kipas: logam 1 = serpihan gelap
    out += BLP.manset_tangan(B, M('flat', col='#c3c9d0', rough=0.4, metal=0.45), overlap=0.06, lift=0.004 if B.var['key'][0] == 'm' else 0.006, tangan=0.024 if B.var['key'][0] == 'm' else 0.02, baris=9, tris=200, keluar=True)
    # gelang perak kaku di LUAR lengan baju (perbaikan 17 Des): menutup ujung lengan baju yang bergerigi & lubang lengan f1 ± 4 cm di atas ujung
    out += BLP.gelang_lengan(B, M('flat', col='#e4e8ec', rough=0.32, metal=0.45), M('flat', col='#7f8791', rough=0.4, metal=0.45),
                             bawah=0.003 if B.var['key'][0] == 'm' else 0.021, atas=0.06 if B.var['key'][0] == 'm' else 0.085)   # m: 1,4 cm = titik senjata lmg masuk rongga bibir gelang kiri (lobi 1,12 cm); f: lubang lengan baju f2 ± 6,5 cm di atas ujung (hijau payung 11 px) → atas 8,5 cm
    return out


KAWAH = dict(foil='#6f93d4', alur='#4a62a0', belerang='#d8b21c', helm='#d9a521', kobalt='#2f6fd0', jingga='#f26a1b', arang='#2b2a28')


def _noda_kawah(c):
    # noda belerang: manset (lengan, 9 cm terbawah), lutut (depan), kelim celana
    P = c['P']; y = P[:, 1]
    arm = c['arm'] if c.get('arm') is not None else np.zeros(len(P))
    manset = (arm > 0.5) * np.clip((1.075 - y) / 0.05, 0, 1)
    lutut = np.clip((y - 0.40) / 0.06, 0, 1) * np.clip((0.62 - y) / 0.06, 0, 1) * np.clip((c['N'][:, 2] + 0.9) / 1.2, 0.45, 1) * (arm < 0.3) * 0.7   # a1: lutut = kotak kuning pejal (bantalan) → tepi berbaur
    kelim = np.clip((0.30 - y) / 0.08, 0, 1) * (arm < 0.3)
    return np.maximum(np.maximum(manset, lutut), kelim)


def _kawah(B):
    # Penjaga Kawah (G3, desain sendiri; penambang/penjaga kawah belerang, TANPA lidah api): helm pengaman kuning belerang bertepi penuh
    # berusuk + lampu kepala berlensa biru muda + pelindung muka penuh kaca ambar-gelap bersorot + tirai tengkuk menyempit berkelim terang;
    # tudung tahan panas arang menutup kepala & leher; baju tahan panas foil hangat berkuilt wajik bernoda belerang (lapisan) + gauntlet
    # (manset mekar bernoda) + spat; tabung gas kobalt MENDATAR di pinggang belakang bertali; gulungan selang jingga tiga lilit terikat di
    # punggung kiri-atas + nozel kuningan berayun; kantong jaring berisi bongkah belerang di sabuk kanan-belakang. Palet = tangga gerbang
    # dini A (arahan G3 §2) dipasang sejak awal: foil hangat + noda, kobalt terang, helm kuning belerang
    G = KAWAH
    arang = M('rubber', col=G['arang'])
    tali = M('nylon', col='#1c1d20')
    kuningan = M('gold', tint='#d9b25a', rough=0.36, dark=0.6)
    out = BLP.tudung_kawah(B, M('cloth', col='#5f7fbc', weave=0.006, rough=0.9, grain=0.05))   # a1: tudung arang = bercak gelap bergerigi di dada (kotak gelap) → senada baju
    hm, inf = BLP.helm_tepi(B, M('flat', col=G['helm'], rough=0.45), M('flat', col='#8a6a14', rough=0.6), M('nylon', col='#1c1d20'))
    out += hm
    out += BLP.lampu_kepala(B, M('flat', col='#26282c', rough=0.5), M('flat', col='#a8dcff', rough=0.12, metal=0.2), inf)
    out += BLP.visor_muka(B, M('kaca', col='#4a2a0a', kilap='#f0b450', langit=0.38, bayang=0.8), M('flat', col='#2a2b30', rough=0.5), inf)
    out += BLP.tirai_tengkuk(B, M('foil', col='#2f4478', alur='#182446', sel=0.035, jahit=0.006, logam=0.0, rough=0.9, k=0.0), M('cloth', col='#d8b21c', weave=0.006, rough=0.9), inf)   # a3 baca buta: tirai krem polos = 'kepala manekin/bohlam tanpa wajah' → kain nila berkuilt berkelim kuning   # a2: tirai abu-cokelat lebar di laga = bidang gelap rata di belakang kepala → lebih sempit, kanvas terang berkelim nila
    # a1: di atas pelat dudukan gulungan melayang (tempel diam 3,2/4,0 m1 · 4,7/6,3 f1) & tali bahu = pita hitam menggantung di dada → tanpa dudukan, bidang gulungan mengikuti punggung
    out += BLP.gulungan_selang(B, M('rubber', col=G['jingga'], rough=0.6, ribs=70), M('nylon', col='#17181a'), kuningan, M('flat', col='#1a1b1e', rough=0.5))
    out += BLP.belt_pockets(B, M('nylon', col='#2a2b2e'), None, M('steel', col='#8a8d92'), paha='', tebal=0.6)
    out += BLP.tabung_gas(B, M('flat', col=G['kobalt'], rough=0.42, metal=0.25), M('flat', col='#dfe6ee', rough=0.45, metal=0.2), kuningan, tali)
    out += BLP.kantong_belerang(B, M('jaring'), tali)
    fo = lambda **kw: M('foil', col=G['foil'], alur=G['alur'], noda=G['belerang'], logam=0.3, **kw)
    # poles 18 Des: serpihan manset kuning menembus sarung tangan di pangkal telapak (5 cm masuk ke tangan) → 2,5 cm, angkat 4 mm, muka keluar
    out += BLP.manset_tangan(B, fo(noda_p=0.7, seed=5), overlap=0.05, lift=0.004, flare=0.012, tangan=0.025, baris=7, tris=160, keluar=True)
    for S in ('L', 'R'):
        out += BLP.gaiter(B, fo(noda_p=0.45, seed=9), tali, S, 0.09, 0.30, satu_sisi=True)
    return out


SAUDAGAR = dict(fuli='#b03c1e', kunyit='#dca32d', pala='#5f3b22', sabuk='#1f4f47')   # diredam sesudah baca buta m1 ("palet mencolok")


def _saudagar(B):
    # Saudagar Rempah (G3, desain sendiri; saudagar rempah Melayu, tanpa lambang/simbol agama/ciri wajah tambahan §2.7): tanjak berpucuk
    # satu miring di depan-kiri, rompi panjang terbuka merah fuli bertepi kunyit di atas kemeja kunyit, sabuk kain hijau
    # tua berlilit + ujung menjuntai, celana lebar cokelat pala, seikat sembilan butir pala berfuli di tali dada kiri; di punggung karung
    # goni dagang bertali silang & berpita stensil (tanpa huruf) + enam batang kayu manis melintang. Palet = tangga gerbang dini A (§2)
    G = SAUDAGAR; f = B.var['key'][0] == 'f'
    kunyit = M('satin', col='#e8b63a', rough=0.5)
    tali = M('leather', col='#5a3a20', rough=0.6)
    rami = M('cloth', col='#d8c28c', weave=0.004, rough=0.92)
    fuli = M('cloth', col=G['fuli'], weave=0.007, rough=0.88, grain=0.06)
    out = BLP.rambut(B, M('rambut', col='#2e221a', gelap='#17110c', kilap='#6a543f', rough=0.86), t=0.008, kulit=0.007, cambang=0.03, jumbai=(0.012, 0.02), nt=48, tris=320)
    tk = lambda garis, col='#8a2318': M('tepi_emas', col=col, emas='#d6a446', garis=garis)
    out += BLP.tanjak(B, tk(((0.93, 0.10),)), tk(((0.86, 0.20),), G['sabuk']), M('cloth', col=G['sabuk'], weave=0.005, rough=0.88), samping=0.034, depan=0.037, rata=0.088, puncak=0.105, lebar=0.6, datar=0.012)
    out += BLP.rompi_hull(B, fuli, kunyit, y0=1.0, y1=1.47, buka=0.13, leher=1.37, t=0.016 if f else 0.010, ketiak=1.25, lengan=(1.0, 1.6, 2.2), nb=56, ikut='luar', tris=1200, tris_lis=380, bahu=(0.055, 0.028), bahu_rapat=True, halus=0.02)
    out += BLP.ekor_rompi(B, fuli, kunyit)
    out += BLP.stagen_lilit(B, M('cloth', col=G['sabuk'], weave=0.006, rough=0.88), M('cloth', col='#286659', weave=0.006, rough=0.88), y0=1.0, y1=1.125, off=0.026)
    out += BLP.ujung_sabuk(B, M('cloth', col=G['sabuk'], weave=0.006, rough=0.88), kunyit)
    dd, _inf = BLP.dudukan_punggung(B, tali, tali, y0=1.18, y1=1.40, hw=0.07, tali='L', w=0.018, celah=0.022 if f else 0.016, lift=0.032 if f else 0.022, ruas=36)
    out += dd
    out += BLP.karung(B, M('goni_karung'), M('cloth', col='#9c7f52', weave=0.004, rough=0.92), M('wood', col='#7a4524', rough=0.7), M('flat', col='#3a1c10', rough=0.9), celah=0.026)
    out += BLP.ikat_pala(B, M('pala', lebar=0.03), M('pala', lebar=0.10), rami)
    if not f:   # lapis dalam lengan baju, ujungnya 5 mm melewati kelim: lengan baju m tertarik saat tangan terangkat → hijau payung 13–14 px tanpa ini / dengan tangan=0.02
        out += BLP.manset_tangan(B, M('cloth', col=G['kunyit'], weave=0.008, rough=0.88), overlap=0.06, lift=0.003, tangan=0.03, baris=9, tris=220, keluar=True)
    return out


NAKHODA = dict(jas='#2b527f', kemeja='#f3ead2', jati='#6b3f1e', marun='#7c1620', gading='#e9d9b0', laut='#26354a', rami='#b98f55', layar='#f4eee0')


def _nakhoda(B):
    # Nakhoda Phinisi (G4, desain sendiri; nakhoda kapal kayu Bugis-Makassar, tanpa lambang/bendera/ciri wajah tambahan §2.7): passapu marun
    # berlis gading dengan satu ujung runcing di depan-kiri + ekor; jas gading hangat terbuka berkelepak cokelat jati & berkancing kuningan di
    # atas kemeja gading; empat lilit tali tambang dari bahu kiri ke pinggul kanan; sarung kotak marun-gading di atas celana biru laut; sabuk
    # kain biru laut; teropong kuningan di pinggul kiri-belakang; di punggung spar jati + layar kanvas tergulung berikat enam, sudut layar
    # menjuntai, katrol + ujung tali. Palet = tangga gerbang dini A (arahan G4 §4: (i) & (iii) sejak awal)
    G = NAKHODA; f = B.var['key'][0] == 'f'
    uv = lambda c: (c['uv'][:, 0], c['uv'][:, 1])
    H = 1.04 - 0.68
    kuningan = M('flat', col='#d9a441', rough=0.28, metal=0.45)
    kulit = M('leather', col='#4a2c17', rough=0.55)
    tl = M('tali', col=G['rami'])
    # a1: kotak_sarung (garis terputus di lajur) terbaca deret tanda tambah putih di atas merah → kotak tenun bergaris utuh (kotak_garis)
    # a2: kotak 8,5 cm merah bergaris tipis terbaca tartan/kilt → kotak besar 15 cm dua nada marun, garis emas tipis (corak sarung Bugis kotak besar)
    # a3: kotak tenun apa pun (lajur × lajur) tetap terbaca tartan/kilt → sarung marun berlajur emas TEGAK saja (7 lajur keliling), tanpa pakan
    sar = lambda co, **kw: M('tepi_emas', col=G['marun'], emas='#d9a441', garis=((0.5, 0.085), (0.34, 0.022), (0.66, 0.022)), coords=co, lipat=(0.9, 0.10), **kw)
    lis = lambda garis, col: M('tepi_emas', col=col, emas='#d9a441', garis=garis)   # revisi: lis gading → emas (baca buta final: 'hampir tanpa ornamen/kilau')
    out = BLP.rambut(B, M('rambut', col='#241a14', gelap='#120d0a', kilap='#5f4b3a', rough=0.86), t=0.008, kulit=0.007, cambang=0.03, jumbai=(0.012, 0.02), nt=48, tris=320)
    out += BLP.passapu(B, M('cloth', col='#6a131c', weave=0.006, rough=0.88, grain=0.08), lis(((0.90, 0.14),), G['marun']), lis(((0.04, 0.10),), G['marun']))
    out += BLP.bros_passapu(B, kuningan)
    out += BLP.kancing_jas(B, kuningan, x=0.036, mekar=0.0)
    out += BLP.tali_silang(B, tl, kulit)
    out += BLP.jarik(B, sar(lambda c: (c['q'][:, 1], (c['q'][:, 0] * 7) % 1.0)), M('cloth', col='#5d1019', weave=0.006, rough=0.88, grain=0.08), y_top=1.04, y_hem=0.68, n=6, seg_ys=[0.95, 0.69],
                     follow=('thigh',), off=0.031 if not f else 0.025, tris=850, tris_w=280, kembang=(0.85, 1.33, 1.42), wiru=(0.42 if not f else 0.95, 4 if not f else 3, 0.017 if not f else 0.010, 0.035), naik=(0.04, 1.5))
    out += BLP.jarik_dalam(B, M('cloth', col=G['laut'], rough=0.92, grain=0.05), y_top=1.0, y_knee=0.80, off=0.012 if f else 0.02)
    out += BLP.stagen_lilit(B, M('cloth', col='#d9c896', weave=0.006, rough=0.88), lis(((0.12, 0.10), (0.88, 0.10)), '#e0d09e'), y0=1.005, y1=1.105, off=0.036, h=0.036, naik=0.045, tutup=-0.03)
    out += BLP.gelang_lengan(B, M('leather', col='#5a361b', rough=0.5), kuningan, bawah=0.003 if not f else 0.021, atas=0.045 if not f else 0.07, lift=0.002, tebal=0.0025)
    out += BLP.manset_tangan(B, M('cloth', col=G['kemeja'], weave=0.006, rough=0.88), overlap=0.06, lift=0.004 if not f else 0.006, tangan=0.024 if not f else 0.02, baris=9, tris=200, keluar=True)
    out += BLP.teropong(B, kuningan, kulit, M('flat', col='#9fd0dc', rough=0.08, metal=0.2))
    # a5: pita marun melilit gulungan terbaca permen/tiang cukur → kelim tali rami tipis
    kv = lambda **kw: M('kanvas', col=G['layar'], **kw)
    out += BLP.layar_gulung(B, kv(coords=lambda c: (c['q'][:, 0] * 0.44, c['uv'][:, 1]), tepi_col='#9a7446', tepi=lambda c: np.abs(((c['q'][:, 0] + c['q'][:, 1] * 6.0) % 1.0) - 0.5) / 0.032 * 0.012), M('wood', col='#7a4824', rough=0.5), tl,
                            kv(tepi_col=G['marun'], tepi=lambda c: np.minimum(np.minimum(c['q'][:, 0], 1 - c['q'][:, 0]) * 0.30, (1 - c['q'][:, 1]) * 0.45) * 0.45), M('wood', col='#5a3218', rough=0.45), kuningan, tris=(1100, 260, 360, 260, 120, 160))
    return out


# a1 (gerbang dini): nila '#141d42' di game = Lab [13, 6, −18], kembar warna gelap Samudra [15, 5, −21] & Perak [17, 5, −16] (belakang 0,112/11,3 = GAGAL)
# → warna gelap digeser ke biru-hijau laut tua (rona, bukan jenuh; aturan 32), pelat & sarung tangan ikut
MANTA = dict(nila='#0d4249', putih='#eef2f0', bintik='#c9f4f2', toska='#19b5a8', pelat='#0a2e35', gelap='#08262b')


CENDRA = dict(marun='#6a1422', marun2='#7e1a2a', lemon='#f0cf3a', jingga='#d9661a', putih='#fbf6e4', zamrud='#0f8a5a', kuning='#e8b21a')


def _cendrawasih(B):
    # Penari Cendrawasih (G4, desain sendiri; KREASI TARI PANGGUNG yang terinspirasi burungnya, arahan induk §5.11 + G4 §5.3): tanpa busana
    # adat Papua, lukis tubuh, rumbai rumput, koteka, tombak. Mahkota bulu rapat + pita zamrud + tiga kawat berkeping; kerah zamrud bulat di
    # atas rompi marun tertutup; epolet surai kiri; kaskade surai punggung asimetris (jingga → kuning lemon → putih, NON-LOGAM, bukan kipas
    # radial, bukan sayap: kata gagal Garuda/merak/malaikat); sabuk kuning; gelang kaki bulu. Kedua jenis kelamin sama, tanpa potongan terbuka
    G = CENDRA
    sur = M('surai', pangkal=G['jingga'], tengah='#eebd24', ujung='#f4dc7c', putih=(0.80, 0.98), jingga=(0.05, 0.50))   # revisi: ujung putih = 'ekor ayam / sikat' → krem lemon, jingga lebih panjang   # a1: putih dari 62 % = jubah bulu putih (malaikat) → putih hanya di ±25 % ujung
    zam = M('flat', col=G['zamrud'], rough=0.18, metal=0.6)
    kun = M('flat', col=G['kuning'], rough=0.28, metal=0.7)   # revisi final (baca buta 3 'langka: tanpa logam'): lis, sabuk, kancing = emas logam
    out = BLP.mahkota_bulu(B, M('kembang8', latar='#0c6b49', kembang='#e8b21a', tengah='#063a28', tepi='#063a28', period=0.06, size=0.36, rough=0.45),   # a3: kopiah jingga di tengkuk terbaca belang → kuning tua
                            kun, zam,   # revisi final: jambul bulu pucat = 'tumpukan daun kusut' → daun emas logam (mahkota)
                           M('flat', col=G['kuning'], rough=0.3, metal=0.6), zam)   # revisi: kawat hitam = antena → emas
    out += BLP.rompi_hull(B, M('kembang8', latar='#0c6b49', kembang='#e8b21a', tengah='#063a28', tepi='#063a28', period=0.075, size=0.36, rough=0.45,
                               coords=lambda c: (c['P'][:, 0] + c['P'][:, 2] * 0.6, c['P'][:, 1])), kun,   # revisi: rompi polos 'celemek plastik' → brokat bunga emas
                             # a2: beda vs Garuda ΔE 10,7–14 (badan marun sama) → rompi zamrud beludru
                           y0=1.02, y1=1.47, leher=1.40, potong_kanan=(-0.07, 1.36), kancing=kun, t=0.009, lis=0.014, tris=1100, tris_lis=380, ikut='luar', bahu=(0.03, 0.011))
    out += BLP.gorget(B, zam, kun)
    out += BLP.stagen(B, kun, M('satin', col=G['marun2'], rough=0.45), zam, lift=0.010)
    out += BLP.epolet_surai(B, sur, zam)
    out += BLP.kaskade_surai(B, sur, zam)
    out += BLP.gelang_kaki_bulu(B, sur, zam)
    return out


def _manta(B):
    # Pari Manta (G4, desain sendiri; penyelam-ksatria bertema pari manta, arahan G4 §5.2): tudung selam nila + dua sirip kepala pipih
    # menjulur ke depan lalu melengkung ke bawah (bukan tegak), kacamata renang kecil berlensa toska, wajah bawah terbuka (tanpa regulator,
    # tanpa masker lebar); baju selam nila berperut putih (putih sampai sisi badan = tangga gerbang dini (i)) berbintik putih-cyan di bahu &
    # punggung; pelat dada nila mengilap berlis toska + celah insang timbul, pauldron kiri dua tingkat, pelat paha; jubah sayap manta
    # terlipat di punggung (atas nila berbintik besar, bawah putih, tepi depan menebal toska) + ekor cambuk; sirip betis terlipat
    G = MANTA
    nol = lambda c: np.zeros(len(c['P']))
    kulit = lambda **kw: M('manta', nila=G['nila'], putih=G['putih'], bintik=G['bintik'], toska=G['toska'], **kw)
    # emisi (rancangan 2026-12-23; wilayah = COSTUMES emis.regions): 0 bintik mengalir dari tulang punggung ke ujung sirip, 1 lis toska & lensa, 2 mutiara
    em_bintik = dict(topeng=lambda c, o: o['bintik'], alir=lambda c: np.abs(c['q'][:, 0] if c.get('q') is not None else c['P'][:, 0]) / 0.66, wilayah=0)
    em_lis = dict(topeng=1.0, alir=lambda c: np.abs(c['P'][:, 0]) / 0.66, wilayah=1)
    lis_e = M('flat', col=G['toska'], rough=0.30, metal=0.45, emis=em_lis)
    mutiara_e = M('flat', col='#a9e4ea', rough=0.22, metal=0.3, emis=dict(topeng=1.0, alir=lambda c: (c['P'][:, 1] - 0.9) / 0.6, wilayah=2))
    neo = kulit(perut=nol, peluang=0.0, rough=0.7)
    pelat = M('flat', col=G['pelat'], rough=0.22, metal=0.55)
    lis = M('flat', col=G['toska'], rough=0.30, metal=0.45)
    karet = M('rubber', col=G['gelap'], rough=0.5)
    mutiara = M('flat', col='#dfe8ee', rough=0.22, metal=0.3)   # a1: pauldron & pelat paha nila di atas nila tidak terbaca → mutiara
    hp = math.pi / 2
    # putaran desain 2 (rancangan 2026-12-23 tambahan, K1–K4): helm buatan mengganti tudung CC0 + tudung_tutup + kerah_leher + sirip_kepala + sirip_tudung
    out = BLP.helm_pari(B, neo, M('rubber', col=G['gelap'], rough=0.4), pelat, lis_e, M('flat', col='#1fb9cf', rough=0.18, metal=0.2, emis=dict(topeng=1.0, alir=lambda c: np.abs(c['P'][:, 0]) / 0.07, wilayah=3)))
    pd = BLP.pelat_dada(B, pelat, lis_e, None, None, y0=1.225, y1=1.44, leher=1.432, th=0.78, paku=(), lengkung=0.05, t=0.010, lis=0.014, tris=420, tris_lis=260)
    out += pd + BLP.insang_dada(B, pd[0], lis_e)
    out += BLP.pelat_lengan(B, pelat, lis_e, 'arm', 'L', 1.375, 1.47, arc=210.0, pusat=hp, lift=0.012, mekar=0.012, n=12, nrow=5, name='pauldron_L1')
    out += BLP.pelat_lengan(B, pelat, lis_e, 'arm', 'L', 1.30, 1.385, arc=150.0, pusat=hp, lift=0.009, mekar=0.010, n=12, nrow=4, name='pauldron_L2')
    for S in ('L', 'R'):
        out += BLP.pelat_tungkai(B, pelat, None, 'thigh', S, 0.585, 0.79, arc=150.0, lift=0.012,   # a2: pelat paha mutiara terbaca celana pendek putih bertepi sobek → nila mengilap, hanya lis toska yang menonjol
                                 n=12, nrow=6, name='pelat_paha_' + S, tris=150, satu_sisi=True)
        for i, yy in enumerate((0.585, 0.776)):   # a3: tepi atas pelat paha f1 tenggelam di pangkal paha (bergerigi) → pelat diturunkan
            out += BLP.pelat_tungkai(B, lis, None, 'thigh', S, yy, yy + 0.014, arc=156.0, lift=0.0145, n=12, nrow=2, name=f'paha_lis{i}_{S}', tris=48, satu_sisi=True)
    out += BLP.jubah_manta(B, kulit(perut=nol, coords=lambda c: (c['q'][:, 0] + 0.5, c['q'][:, 1] + 1.0), sel=0.135, jari=(0.020, 0.028), peluang=0.62, rough=0.28, seed=7, emis=em_bintik, cincin=0.75,
                                 ),   # putaran 2 (P1): tanda bahu putih dibuang (dua baca buta: 'sapuan putih = cacat')
                           # p3: sisi dalam jubah bukan putih rata ('karton') → putih mutiara berusuk (garis rusuk melengkung), tetap terang (penangkal Batman, arahan §5.2)
                           kulit(perut=lambda c: np.ones(len(c['P'])), peluang=0.0, garis=0.0, rough_putih=0.36, ruas=dict(jarak=0.075, y0=0.76, lengkung=-0.9, warna='#7fb3ba')), lis_e, karet, mutiara=mutiara_e, lipat={},
                           mat_perut=M('perut_manta', putih='#bcd9dc', garis=G['toska'], ujung=G['nila'], batas=(0.26, 0.60), rough=0.3, emis=dict(topeng=lambda c, o: 1.0 * o['garis'], alir=lambda c: c['q'][:, 0], wilayah=1)))
    # revisi (baca buta final 'langka: polos, kubah botak, celemek putih, tanpa ornamen'): sirip punggung tudung, deret mutiara jubah, sabuk mutiara + gesper karang
    out += BLP.sabuk_mutiara(B, pelat, mutiara_e, M('flat', col=G['toska'], rough=0.2, metal=0.4, emis=dict(topeng=1.0, wilayah=1)))   # D3: gesper merah muda = 'permen'
    out += BLP.sirip_betis(B, kulit(perut=lambda c: 1 - TX.sstep(0.25, 0.6, c['q'][:, 1]), peluang=0.0), lis)
    return out


COSTUMES = {
    'char_malam': dict(
        name='Operator Malam',
        # celana kargo paket pants01 (cortu_cargo_pants) hanya 392 segitiga dan meninggalkan celah di pinggang → dipakai cadangan
        # rancangan: bawahan aset sistem (celana setelan) + kantong kargo, sabuk, dan sarung pistol buatan sendiri
        layers=[dict(src='SYS:male_casualsuit01', mat=M('ripstop', col='#2a2f38', camo=['#3d4654', '#15171b'], camo_scale=8.0), tris=3600),
                dict(src='SYS:shoes03', kind='shoe', mat=M('leather', col='#17171a', rough=0.5), tris=1300),
                dict(src='PK:culturalibre_hero-heroine_hood_1', mat=M('knit', col='#23252b'), tris=900, prio=1.5)],
        bl=_malam, glove='#0e0e11', hideHair=True, hideHelmet=True, hideVest=True, hidePack=False,
        far=dict(shirt='#1b1c20', sleeve='#1b1c20', pants='#15161a', glove='#0e0e11', cuff='#1b1c20', inner='#1f2126')),
    'char_batik': dict(
        name='Batik Parang',
        layers=[dict(src='SYS:male_casualsuit01', keep='top', delete='above_hip', mat=M('batik_parang', latar='#43240f', motif='#dcc693', period=0.05, prada=0.45), tris=3000, prio=1.15)],
        bl=_batik, glove=None, sole=0.012, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=False,
        far=dict(shirt='#6b3e1e', sleeve='#6b3e1e', pants='#5a3115', glove=None, cuff='#D29F52', inner='#e6d3a3')),
    'char_garuda': dict(
        name='Garuda Emas',
        layers=[dict(src='PK:matcreator_mc-bodysuit-2021', mat=M('satin', col='#5e101c', rough=0.5), tris=2800, pre=12000),
                dict(src='PK:matcreator_mc-scifi-armor_helios', mat=M('gold', rough=0.3, engrave='feather', dark=0.42), tris=5200, pre=20000, offset=0.006, prio=1.2)],
        bl=_garuda, glove='#5a0f1a', hideHair=True, hideHelmet=True, hideVest=True, hidePack=True,
        far=dict(shirt='#d9a23a', sleeve='#d9a23a', pants='#6e1220', glove='#5a0f1a', cuff='#d9a23a', inner='#6e1220')),
    'char_ondel': dict(
        name='Ondel-ondel',
        # jubah biarawan (CC0) dipotong selutut + rok berpegas 6 rantai × 2 ruas; celana & sepatu dari aset sistem. Celana bermotif
        # sama (latar lebih gelap): belahan samping jubah bawaan aset tidak tampak sebagai lubang hitam, betis terbaca kain panjang
        layers=[dict(src='SYS:male_casualsuit01', keep='pants', mat=M('kembang8', latar='#8e1017', kembang='#c08a2e', prada=0.6), tris=1400),
                dict(src='PK:donitz_monk_robe', cut=0.47, drop=(1.2, 0.45), cuff=True, sleeve=0.75, shoulder=True, skirt=dict(name='jubah', ys=[0.95, 0.72, 0.5], follow=('thigh', 'shin'), n=6, off=0.03),
                     mat=M('kembang8', latar='#b3141b', kembang='#e2a93b'), tris=5400, pre=12000, offset=0.004, prio=1.2),
                dict(src='SYS:shoes01', kind='shoe', mat=M('leather', col='#141214', rough=0.5), tris=900)],
        bl=_ondel, glove='#f2ead8', hideHair=True, hideHelmet=True, hideVest=True, hidePack=False, thumbcam=(1.4, 1.3), texq=76, seams=True,
        head_tris=(900, 400),  # kulit kepala/leher/dada atas hampir seluruhnya di dalam cangkang kepala & kerah
        neck_cut=(1.52, 1.66, 0.10),  # kulit leher di bawah kerah dibuang (kepala berputar → kulit tampak di tengkuk)
        pocket=(0.03, 0.03),  # rig.js: + kedalaman lekuk bahu (m) siaga/bidik — kain jubah di bahu kanan tak terukur pocketOf
        far=dict(shirt='#c41a20', sleeve='#c41a20', pants='#8e1017', glove='#f2ead8', cuff='#e8b445', inner='#f1e8d2')),
    'char_kabut': dict(
        name='Kabut Kota',
        # panel gelap bahu & lutut (deskripsi katalog): topeng aksen dari posisi pose diam (bahu: y > 1,33 & |x| > 0,11; lutut: pita
        # tinggi lutut yang menghadap depan)
        layers=[dict(src='SYS:male_casualsuit02', keep='top', mat=M('digicam', cols=('#a7abb0', '#7c8086', '#55595e', '#d0d3d5'), accent='#3a3e44',
                                                                   accent_at=lambda c: np.clip((c['P'][:, 1] - 1.33) / 0.025, 0, 1) * np.clip((np.abs(c['P'][:, 0]) - 0.11) / 0.025, 0, 1)), tris=2600),
                dict(src='SYS:male_casualsuit02', keep='pants', mat=M('digicam', cols=('#8e9297', '#6a6e73', '#46494e', '#b9bcbf'), px=0.012, px2=0.03, accent='#3a3e44',
                                                                     accent_at=lambda c: np.clip((c['P'][:, 1] - 0.41) / 0.02, 0, 1) * np.clip((0.61 - c['P'][:, 1]) / 0.02, 0, 1) * np.clip((c['N'][:, 2] - 0.15) / 0.2, 0, 1)), tris=1800),
                dict(src='PK:joepal_medical_mouth_protection', mat=M('rubber', col='#34383d'), tris=200, offset=0.003, prio=1.5),
                dict(src='PK:donitz_monk_robe_hood', mat=M('fleece', col='#3b3e43', col2='#2e3135'), tris=1800, pre=6000, offset=0.004, prio=1.3),
                dict(src='SYS:shoes02', kind='shoe', mat=M('leather', col='#2b2d31', rough=0.6), tris=1200)],
        bl=_kabut, glove='#3a3d42', grip=True, hideHair=True, hideHelmet=True, hideVest=True, hidePack=False, seams=True,
        # rig.js: + kedalaman lekuk bahu (m) siaga/bidik. Tali tas baru di bahu kanan membuat pocketOf turun 0,57–0,59 cm (siaga) /
        # 0,28–0,31 cm (bidik) dibanding aset 25 Nov → semua senjata bergeser mendekat; ini mengembalikan letak senjata 25 Nov
        pocket=(0.006, 0.003),
        far=dict(shirt='#8a8e93', sleeve='#8a8e93', pants='#7a7e83', glove='#3a3d42', cuff='#ff6a13', inner='#2c2e33')),
    'char_gurun': dict(
        name='Debu Merapi',
        # setelan kerja satu potong (overall + kaus) berloreng digital abu vulkanik-pasir, panel gelap bahu & lutut (seperti kabut);
        # helm tempur buatan bertutup kain anyam (kanvas = cloth weave), bot pendek + gaiter
        layers=[dict(src='SYS:male_worksuit01', mat=M('digicam', cols=('#9a9282', '#6e655a', '#4a4339', '#c9bfa8'), accent='#4a4339',
                                                      accent_at=lambda c: np.maximum(_BAHU(c), _LUTUT(c))), tris=4000),
                # bot tinggi CC0 (culturalibre_male_boots) & helm M1 CC0 dicoba di iterasi 1: pra-decimate merusak bot (berlubang, celana
                # menembus) dan helm tak bisa dipangkas di bawah 10 rb segitiga → bot pendek SYS shoes03 + helm buatan (helm_m1)
                dict(src='SYS:shoes03', kind='shoe', mat=M('leather', col='#6b6152', rough=0.6), tris=1300)],
        bl=_gurun, glove='#4a4339', hideHair=True, hideHelmet=True, hideVest=True, hidePack=False, seams=True,
        head_tris=(1200, 450),  # wajah tertutup kacamata + shemagh + helm
        far=dict(shirt='#9a9282', sleeve='#9a9282', pants='#9a9282', glove='#4a4339', cuff='#6e655a', inner='#3c3731')),
    'char_merahputih': dict(
        name='Merah Putih',
        # jas + celana setelan resmi putih (satin), lis emas tipis di manset; garis sisi celana merah berlis emas (katalog); dada putih
        layers=[dict(src='SYS:male_elegantsuit01', mat=M('satin', col='#f2f0ea', rough=0.55, pleat=0.0,
                                                         border=lambda c: np.where(c['arm'] > 0.5, c['P'][:, 1] - 0.985, 1.0), border_w=0.012, border_col='#d6a446',
                                                         accent='#c1121f', accent_at=lambda c: np.clip((c['N'][:, 0] * np.sign(c['P'][:, 0]) - 0.95) / 0.02, 0, 1) * (c['P'][:, 1] < 0.93) * (c['arm'] < 0.3),  # iterasi 1: 0,82 → lajur selebar setengah kaki
                                                         accent2='#d6a446', accent2_at=lambda c: np.clip(1 - np.abs(c['N'][:, 0] * np.sign(c['P'][:, 0]) - 0.935) / 0.012, 0, 1) * (c['P'][:, 1] < 0.93) * (c['arm'] < 0.3)),
                     tris=5200, pre=9000),
                dict(src='SYS:shoes01', kind='shoe', mat=M('leather', col='#141214', rough=0.45), tris=900)],
        bl=_merahputih, glove='#f2f0ea', glove_fore=True, hideHair=True,  # glove_fore: sela kulit pergelangan (uji kulit hijau m1 52 px)
        hideHelmet=True, hideVest=True, hidePack=False, seams=True,
        hairline=(0.034, 0.03),
        far=dict(shirt='#f2f0ea', sleeve='#c1121f', pants='#f2f0ea', glove='#c1121f', cuff='#e2a93b', inner='#f2f0ea')),
    'char_samudra': dict(
        name='Samudra',
        # baju selam CC0 (pra-decimate 19,6 rb → 10 rb) + tudung CC0 + bot karet CC0; neoprena gradasi biru laut → toska (buih bergerak = M4)
        # (offset 3 mm dicoba 27 Nov untuk titik hijau yang ternyata kulit TELINGA — dibatalkan: dorongan f1 sampai 17 mm di bahu ikut menggeser
        # pocketOf bidik f1 +7,4 cm)
        layers=[dict(src='PK:matcreator_mc-skinsuit_2022', mat=M('neoprene', col='#14607a', col2='#0f3c66', panel='#0a2452', garis='#eaf6f6'), tris=4200, pre=10000),
                dict(src='PK:culturalibre_hero-heroine_hood_1', mat=M('neoprene', col='#0f3c66', col2='#0f3c66', panel='#0a2452', garis='#eaf6f6'), tris=900, prio=1.5),
                dict(src='PK:culturalibre_hero_boots_3', kind='shoe', mat=M('rubber', col='#0a2452', rough=0.55), tris=1000, offset=0.005)],
        bl=_samudra, glove='#0a2452', hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True,
        head_tris=(1500, 500),  # wajah tertutup masker + regulator + tudung
        # kulit kepala di atas 1,77 (di bawah lapis tudung; titik kulit di ubun-ubun pada uji kulit hijau). Kulit leher TIDAK dibuang:
        # dicoba (1,38–1,60) → bagian dalam kulit wajah tampak lewat lubangnya; diganti kerah_leher
        skin_cut=[(1.77, 2.0, 0.2, -0.2)], glove_fore=True,
        far=dict(shirt='#14607a', sleeve='#14607a', pants='#0f3c66', glove='#0a2452', cuff='#eaf6f6', inner='#eaf6f6')),
    'char_rimba': dict(
        name='Rimba',
        # kaus lapangan SYS casualsuit04 (lengan pendek) + celananya, loreng organik 4 warna; panel hijau tua di bahu & lutut (katalog)
        layers=[dict(src='SYS:male_casualsuit04', keep='top', mat=M('loreng_organik', cols=('#4d5c2d', '#2c371c', '#59613a', '#3b2d1c'), accent='#2c371c', accent_at=_BAHU, src_k=0.12), tris=2600),
                dict(src='SYS:male_casualsuit04', keep='pants', mat=M('loreng_organik', cols=('#4d5c2d', '#2c371c', '#59613a', '#3b2d1c'), accent='#2c371c', accent_at=_LUTUT, seed=5, src_k=0.3), tris=1800),
                dict(src='SYS:shoes03', kind='shoe', mat=M('leather', col='#3b2d1c', rough=0.6), tris=1300)],
        bl=_rimba, glove='#3b2d1c', hideHair=True, hideHelmet=True, hideVest=True, hidePack=False, seams=False,
        hairline=(0.034, 0.03),
        pocket=(0.0, 0.025),  # bidik: popor 2,5 cm lebih maju (tanpa ini f1/f2 burst bidikA tembus 4,3–4,9 cm; kaus lengan pendek tipis di bahu kanan)
        far=dict(shirt='#4d5c2d', sleeve='#4d5c2d', pants='#4d5c2d', glove='#3b2d1c', cuff='#2c371c', inner='#59613a')),
    'char_tenun': dict(
        name='Tenun Ikat',
        # kemeja SYS casualsuit06 (atasan, kulit di bawah pinggul tetap — pola Batik) nila polos + pita ikat di dada & manset
        layers=[dict(src='SYS:male_casualsuit06', keep='top', delete='above_hip',
                     mat=M('ikat', base='#1d2a5a', period=0.05, mask=lambda c: np.maximum(np.clip(1 - np.abs(c['P'][:, 1] - 1.33) / 0.035, 0, 1) * (c['arm'] < 0.3),
                                                                                          np.clip((1.40 - c['P'][:, 1]) / 0.03, 0, 1) * (c['arm'] > 0.5))), tris=2200, prio=1.15)],  # 2.200: grup kulit 'hand' 5,2 rb (lengan & betis telanjang)
        bl=_tenun, glove=None, sole=0.012, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=False, seams=False, texq=76,
        far=dict(shirt='#1d2a5a', sleeve='#1d2a5a', pants='#151a33', glove=None, cuff='#a3401f', inner='#e8d9b5')),
    'char_maung': dict(
        name='Pendekar Maung',
        # pangsi 3/4 cokelat tua (celana viking CC0 dipotong di betis; kulit di bawah kelim tetap) + atasan lengan pendek SYS casualsuit06
        # (atasan Tenun; k=0: tekstur sumbernya bersablon logo MakeHuman di dada & punggung → hanya AO yang dipakai). hairline tengkuk −1,2 cm
        # (G1c M6): cat rambut tengkuk ±6,6 → ±2 cm di bawah tepi belakang iket (G1b f1: tengkuk gelap pekat)
        layers=[dict(src='PK:rehmanpolanski_viking_pants', cut=0.30, delete=('above_y', 0.33), mat=M('cloth', col='#3a2012', weave=0.006, rough=0.9, grain=0.1), tris=1200, offset=0.004),
                dict(src='SYS:male_casualsuit06', keep='top', delete='above_hip', mat=M('cloth', col='#15161a', weave=0.006, rough=0.9, k=0.0), tris=2200, prio=1.15)],
        bl=_maung, glove=None, hairline=(0.034, -0.012), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=80,
        skin_cut=[(0.36, 1.03, 0.30, -0.5, ('hips', 'thighL', 'thighR', 'shinL', 'shinR'))],   # kulit pinggul/paha di bawah pangsi (tangan dikecualikan)
        keep_hand=True,  # kain pinggul (off 2,5 cm) menyelubungi tangan di pose diam → punggung tangan ter-cull, berlubang saat bergerak (bolong f1 6.079)
        far=dict(shirt='#15161a', sleeve='#15161a', pants='#3a2012', glove='#c68c66', cuff='#dd5f14', inner='#e3b23a')),
    'char_angklung': dict(
        name='Mang Angklung',
        # kampret = kaus lengan panjang leher bulat SYS casualsuit02 (tanpa kerah, saku, kancing; k=0: tekstur sumbernya berlogo),
        # komprang 3/4 = celana viking CC0 dipotong di betis (seperti Maung); sandal buatan
        layers=[dict(src='PK:rehmanpolanski_viking_pants', cut=0.30, delete=('above_y', 0.33), mat=M('cloth', col='#14161a', weave=0.006, rough=0.9, grain=0.1), tris=1500, offset=0.004),
                dict(src='SYS:male_casualsuit02', keep='top', delete='above_hip', mat=M('cloth', col='#eef0f2', weave=0.008, rough=0.9, k=0.0, manset=0.023, siku=3), tris=2900, prio=1.15,
                     ketiak=9)],   # 2.900: ketiak f1 (bolong) lebih halus; ketiak=9: bobot ketiak dihaluskan (G1c A5)
        bl=_angklung, glove=None, sole=0.012, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, thumbcam=(1.36, 1.25),
        skin_cut=[(0.36, 1.03, 0.30, -0.5, ('hips', 'thighL', 'thighR', 'shinL', 'shinR'))],   # kulit pinggul/paha di bawah komprang (tangan dikecualikan)
        far=dict(shirt='#eef0f2', sleeve='#eef0f2', pants='#14161a', glove='#c68c66', cuff='#d9c24a', inner='#5c8f2f')),
    'char_ranger': dict(
        name='Ranger Komodo',
        # celana pendek = celana SYS casualsuit04 (celana Rimba) dipotong 6 cm di atas lutut (kulit di bawah kelim tetap); kemeja = kaus lengan
        # pendek SYS casualsuit06 (atasan Tenun/Maung; k=0: tekstur sumbernya bersablon logo) + saku dada & setangan leher buatan; bot SYS shoes03
        layers=[dict(src='SYS:male_casualsuit04', keep='pants', cut=0.56, delete=('above_y', 0.58), mat=M('cloth', col='#48858c', weave=0.008, rough=0.9, k=0.3), tris=1200),
                dict(src='SYS:male_casualsuit06', keep='top', delete='above_hip', mat=M('cloth', col='#b8964e', weave=0.008, rough=0.9, k=0.0, kuk=(1.40, 0.9)), tris=2200, prio=1.15),
                dict(src='SYS:shoes03', kind='shoe', mat=M('leather', col='#5a3a22', rough=0.6), tris=1300)],
        bl=_ranger, glove=None, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=80, thumbcam=(1.32, 1.2),
        head_tris=(3000, 1100),  # ubun-ubun di bawah rambut & topi: jatah kulit kepala dipindah ke wajah/leher saja
        skin_cut=[(0.60, 1.03, 0.30, -0.5, ('hips', 'thighL', 'thighR'))],   # kulit pinggul/paha di bawah celana pendek (lutut & tangan tetap)
        far=dict(shirt='#b8964e', sleeve='#b8964e', pants='#48858c', glove='#c68c66', cuff='#8f9470', inner='#1f4a3a')),
    'char_layang': dict(
        name='Pelayang',
        # celana pendek = celana SYS casualsuit04 (celana pendek Ranger) dipotong di 0,58, kulit di bawah kelim tetap; legging = kulit tungkai
        # & pinggul di bawah 0,95 berslot celana (warna palet 'pants' biru gelap, ketat; m1a: celana casualsuit01 utuh sebagai legging longgar &
        # tembus celana pendek); jaket = kaus lengan panjang leher bulat SYS casualsuit02 (atasan Angklung; k=0: tekstur sumbernya berlogo) bertekstur
        # panel blok, didorong 4 mm keluar pinggang celana (m1d baca buta: kuk kuning + biru + baji merah = "kain bendera" → kuk biru tua);
        # sepatu kets SYS shoes02
        layers=[dict(src='SYS:male_casualsuit04', keep='pants', cut=0.58, delete=('above_y', 0.60), mat=M('cloth', col='#d33a2c', weave=0.007, rough=0.9, k=0.3), tris=1000),
                dict(src='SYS:male_casualsuit02', keep='top', delete='above_hip', mat=M('blok', bahu='#1d2f63'), tris=2900, prio=1.15, ketiak=9, offset=0.004),
                dict(src='SYS:shoes02', kind='shoe', mat=M('leather', col='#e6e2d8', rough=0.55), tris=1200)],
        bl=_layang, glove=None, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=80, thumbcam=(1.38, 1.26),
        head_tris=(2800, 1000),  # ubun-ubun di bawah rambut & bandana: jatah kulit kepala dipindah ke wajah/leher saja
        legging=0.95,  # kulit tungkai & pinggul di bawah 0,95 (di bawah ban pinggang celana pendek) = legging: slot celana, warna palet 'pants' katalog
                       # (m1b: batas 0,60 = kelim → kulit paha di atasnya tampak di bawah kelim saat jongkok/45°, uji hijau GAGAL)
        far=dict(shirt='#1f5fd0', sleeve='#1f5fd0', pants='#1a2030', glove='#c68c66', cuff='#e8372c', inner='#ffc83a')),
    'char_piring': dict(
        name='Penari Piring',
        # baju kurung = kaus lengan panjang leher bulat SYS casualsuit02 (atasan Angklung/Layang; k=0: tekstur sumbernya berlogo) bertekstur
        # kurung (lembayung + sulam emas leher/manset/kelim); galembong lembayung tua 3/4 = celana viking CC0 dipotong di betis (seperti Maung &
        # Angklung, kulit di bawah kelim tetap), kaki telanjang
        layers=[dict(src='PK:rehmanpolanski_viking_pants', cut=0.30, delete=('above_y', 0.33), mat=M('cloth', col='#43205c', weave=0.006, rough=0.9, grain=0.1), tris=1300, offset=0.004),
                dict(src='SYS:male_casualsuit02', keep='top', delete='above_hip', mat=M('kurung', col='#7a3d97', rough=0.8), tris=2900, prio=1.15, ketiak=9)],
        bl=_piring, glove=None, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=False, texq=76, thumbcam=(1.32, 1.2),
        head_tris=(2800, 1000),  # ubun-ubun di bawah rambut & tutup kepala: jatah kulit kepala dipindah ke wajah/leher saja
        skin_cut=[(0.36, 1.03, 0.30, -0.5, ('hips', 'thighL', 'thighR', 'shinL', 'shinR'))],   # kulit pinggul/paha di bawah galembong (tangan dikecualikan)
        keep_hand=True,  # sesamping A-line (off 3 cm) menyelubungi tangan di pose diam (seperti Maung)
        far=dict(shirt='#7a3d97', sleeve='#7a3d97', pants='#8a1f2e', glove='#c68c66', cuff='#d6a446', inner='#8a1f2e')),
    'char_gebyok': dict(
        name='Zirah Gebyok',
        # kemeja linen = kaus lengan panjang leher bulat SYS casualsuit02 (atasan Angklung/Layang/Piring; k=0: tekstur sumbernya berlogo);
        # celana nila = celana SYS casualsuit01 (celana Ondel); bot SYS shoes03 kulit gelap
        layers=[dict(src='SYS:male_casualsuit01', keep='pants', mat=M('cloth', col=GEBYOK['nila'], weave=0.012, rough=0.9, k=0.4), tris=1400),
                dict(src='SYS:male_casualsuit02', keep='top', delete='above_hip', mat=M('cloth', col=GEBYOK['linen'], weave=0.012, rough=0.9, k=0.0), tris=2900, prio=1.15, ketiak=9),
                dict(src='SYS:shoes03', kind='shoe', mat=M('leather', col='#2b1d12', rough=0.55), tris=1300)],
        bl=_gebyok, glove='#4a2f18', glove_fore=True, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True,
        texq=80, thumbcam=(1.38, 1.26),
        head_tris=(2800, 1000),  # ubun-ubun di bawah rambut & ikat kepala: jatah kulit kepala dipindah ke wajah/leher saja
        far=dict(shirt='#a8582a', sleeve=GEBYOK['linen'], pants=GEBYOK['nila'], glove='#4a2f18', cuff='#a8582a', inner=GEBYOK['linen'])),
    'char_perak': dict(
        name='Perak Kotagede',
        # beskap = jas + celana setelan SYS elegantsuit01 (lapisan Merah Putih) satin arang kebiruan, manset perak; sepatu kulit hitam
        layers=[dict(src='SYS:male_elegantsuit01', mat=M('satin', col=PERAK['arang'], rough=0.6, pleat=0.0,
                                                         border=lambda c: np.where(c['arm'] > 0.5, c['P'][:, 1] - 0.985, 1.0), border_w=0.09, border_col=PERAK['perak'],
                                                         accent2=PERAK['perak'], accent2_at=lambda c: np.clip((0.024 + 0.11 * (c['P'][:, 1] - 1.10) - np.abs(c['P'][:, 0])) / 0.004, 0, 1) * (c['N'][:, 2] > 0.15) * (c['P'][:, 1] > 1.10) * (c['P'][:, 1] < 1.47) * (c['arm'] < 0.3)),
                     tris=4800, pre=9000),
                dict(src='SYS:shoes01', kind='shoe', mat=M('leather', col='#141214', rough=0.45), tris=900)],
        bl=_perak, glove=None, keep_hand=0.5, hideHair=True,   # r1: bolong f1 2.458 = punggung tangan ter-cull (terselubung sarung + kain dalam di pose diam), seperti Maung/Piring; r2: True (0,05) menyisakan kulit lengan bawah di bawah manset → hijau f1 141/23 px → hanya face berbobot tangan > 0,5
        hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=80, thumbcam=(1.38, 1.26),
        hairline=(0.034, 0.03),
        far=dict(shirt=PERAK['arang'], sleeve=PERAK['arang'], pants=PERAK['nila'], glove='#c68c66', cuff=PERAK['perak'], inner=PERAK['perak'])),
    'char_kawah': dict(
        name='Penjaga Kawah',
        # baju tahan panas = kaus lengan panjang + celana SYS casualsuit02 (lapisan Kabut; atasan k=0: tekstur sumbernya berlogo) berbahan
        # foil kuilt wajik bernoda belerang; bot karet SYS shoes03
        layers=[dict(src='SYS:male_casualsuit02', keep='top', mat=M('foil', col=KAWAH['foil'], alur=KAWAH['alur'], noda=KAWAH['belerang'], noda_at=_noda_kawah, noda_p=0.05, k=0.0, logam=0.3, jahit=0.009), tris=2500, ketiak=9),
                dict(src='SYS:male_casualsuit02', keep='pants', mat=M('foil', col='#648ad0', alur=KAWAH['alur'], noda=KAWAH['belerang'], noda_at=_noda_kawah, noda_p=0.13, k=0.4, seed=2, logam=0.3, jahit=0.009), tris=1700),
                dict(src='SYS:shoes03', kind='shoe', mat=M('rubber', col='#2e2b24', rough=0.6), tris=1200)],
        bl=_kawah, glove='#b9bec4', glove_fore=True, hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=False, texq=80, thumbcam=(1.38, 1.26),
        head_tris=(1200, 450),  # kepala tertutup tudung + helm + pelindung muka
        skin_cut=[(1.50, 2.0, 0.13, -0.5)],   # kulit kepala & leher di bawah tudung dibuang (izin hijau: tidak ada)
        far=dict(shirt=KAWAH['foil'], sleeve=KAWAH['foil'], pants='#648ad0', glove='#b9bec4', cuff=KAWAH['belerang'], inner=KAWAH['helm'])),
    'char_saudagar': dict(
        name='Saudagar Rempah',
        # kemeja = kaus lengan panjang SYS casualsuit02 (k=0: tekstur sumbernya berlogo; viking_tunic tidak dicoba, aturan 1.10); celana lebar =
        # viking_pants utuh; sepatu kain toigo (CC0)
        layers=[dict(src='PK:rehmanpolanski_viking_pants', mat=M('cloth', col=SAUDAGAR['pala'], weave=0.008, rough=0.9, grain=0.1), tris=1500, offset=0.004),
                dict(src='SYS:male_casualsuit02', keep='top', delete='above_hip', mat=M('cloth', col=SAUDAGAR['kunyit'], weave=0.008, rough=0.88, k=0.0, siku=3), tris=2600, prio=1.15, ketiak=9),
                dict(src='PK:toigo_mj_cloth_shoes', kind='shoe', mat=M('cloth', col='#3a2416', weave=0.005, rough=0.85), tris=900)],
        bl=_saudagar, glove=None, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=78, thumbcam=(1.36, 1.25),
        head_tris=(2800, 1000), keep_hand=0.5,
        skin_cut=[(0.20, 1.03, 0.30, -0.5, ('hips', 'thighL', 'thighR', 'shinL', 'shinR'))],
        far=dict(shirt=SAUDAGAR['fuli'], sleeve=SAUDAGAR['kunyit'], pants=SAUDAGAR['pala'], glove='#c68c66', cuff='#e8b63a', inner=SAUDAGAR['kunyit'])),
    'char_nakhoda': dict(
        name='Nakhoda Phinisi',
        # jas terbuka + kemeja menyatu = atasan SYS casualsuit05 (warna per pulau UV, bahan 'jas': empat saku senada jas); celana setelan SYS
        # casualsuit01; sepatu SYS shoes03
        # revisi: jas casualsuit05 (lengan tebal → kotak kamera +4 %, lubang kerah → bolong f1, sobekan ketiak) diganti jas + celana setelan
        # SYS elegantsuit01 (lapisan Merah Putih/Perak) gading, manset emas bertumpal, lajur emas di depan + dua deret kancing kuningan
        layers=[dict(src='SYS:male_elegantsuit01', mat=M('satin', col=NAKHODA['jas'], rough=0.72, pleat=0.0,
                                                         border=lambda c: np.where(c['arm'] > 0.5, c['P'][:, 1] - 0.985, 1.0), border_w=0.07, border_col='#d9a441',
                                                         accent2='#d9a441', accent2_at=lambda c: np.clip((0.017 - np.abs(c['P'][:, 0])) / 0.003, 0, 1) * (c['N'][:, 2] > 0.15) * (c['P'][:, 1] > 1.10) * (c['P'][:, 1] < 1.50) * (c['arm'] < 0.3)),
                     tris=4000, pre=9000),
                dict(src='SYS:shoes01', kind='shoe', mat=M('leather', col='#4a2c17', rough=0.55), tris=900)],
        bl=_nakhoda, glove=None, keep_hand=0.5, hairline=(0.034, 0.03), hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=True, texq=80, thumbcam=(1.36, 1.25),
        head_tris=(2800, 1000),
        far=dict(shirt=NAKHODA['jas'], sleeve=NAKHODA['jas'], pants=NAKHODA['marun'], glove='#c68c66', cuff='#5a361b', inner=NAKHODA['layar'])),
    'char_cendrawasih': dict(
        name='Penari Cendrawasih',
        layers=[dict(src='PK:matcreator_mc-bodysuit-2021', mat=M('satin', col=CENDRA['marun'], rough=0.6), tris=3000, pre=12000)],
        bl=_cendrawasih, glove=CENDRA['marun'], glove_fore=True, hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=False, texq=80, thumbcam=(1.40, 1.3),
        far=dict(shirt=CENDRA['marun'], sleeve=CENDRA['marun'], pants='#4a0e18', glove=CENDRA['marun'], cuff=CENDRA['lemon'], inner=CENDRA['zamrud'])),
    'char_manta': dict(
        name='Pari Manta',
        # tiga lapisan Samudra (baju selam + tudung + bot CC0) dengan bahan 'manta': kembar Samudra dipisah lewat perut putih, pelat, jubah
        layers=[dict(src='PK:matcreator_mc-skinsuit_2022', mat=M('manta', nila=MANTA['nila'], putih=MANTA['putih'], bintik=MANTA['bintik'], toska=MANTA['toska'], y_bintik=(1.18, 1.30), rough=0.72, rough_putih=0.3, logam_perut=0.3,
                                                                y_perut=(0.99, 1.03), tepi_perut='#8fbcc2', ruas=dict(jarak=0.058, y0=1.0, lengkung=1.2, warna='#3f6f78'),
                                                                emis=dict(topeng=lambda c, o: o['bintik'], alir=lambda c: np.abs(c['P'][:, 0]) / 0.66, wilayah=0)), tris=4200, pre=10000, cut_leher=(1.478, 0.085)),
                dict(src='PK:culturalibre_hero_boots_3', kind='shoe', mat=M('rubber', col=MANTA['gelap'], rough=0.55), tris=1000, offset=0.005)],
        bl=_manta, glove=MANTA['gelap'], glove_fore=True, hideHair=True, hideHelmet=True, hideVest=True, hidePack=True, seams=False, texq=80, thumbcam=(1.36, 1.25),
        head_tris=(2800, 1000), skin_cut=[(1.752, 2.0, 0.2, -0.2), (1.478, 1.598, 0.2, -0.5, ('head', 'neck', 'chest')), (1.478, 1.76, 0.2, -0.5, None, 0.02)],   # p3: wajah terbuka → jatah wajah penuh (bibir rusak di 2.000); kulit leher di bawah tudung dibuang   # a3: bercak kulit dahi menembus tudung di atas kacamata → kulit dibuang dari tepi atas kacamata
        # mech (rancangan 2026-12-23): pangkal sayap terangkat (ruas 0) + sirip luar membuka dari lipatan lewat belakang (ruas 2) di lobi (show),
        # saat kill (cheer), dan di udara; tertutup saat bidik, duduk, tiarap, mati
        mech=[dict(chain='sayap' + S, seg=sgm, axis=ax, max=mx, rate=rt, terms=dict(show=1.0, cheer=1.0, air=1.0, aim=-1.0, sit=-2.0, prone=-2.0, dead=-2.0))
              for S, sg in (('L', 1.0), ('R', -1.0)) for sgm, ax, mx, rt in ((0, (0.0, 0.0, sg), 0.15, 4.0), (2, (0.0, -sg, 0.0), 3.3, 3.2))],   # p2: angkat pangkal 0,45 → 0,15 rad (tepi atas jubah tertekuk di bahu = 'robek')
        emis=dict(regions=[dict(mode='flow', c1='#08b8ee', c2='#5fe8ff', speed=0.35, gain=1.7, cheer=1.4),
                           dict(mode='pulse', c1='#19d8c8', c2='#aef7ee', speed=0.25, gain=0.55, cheer=1.6),
                           dict(mode='pulse', c1='#6fe6f2', c2='#d6fbff', speed=0.18, gain=0.7, cheer=1.0),
                           dict(mode='sweep', c1='#18c4e0', c2='#9af6ff', speed=0.22, gain=0.85, cheer=1.4)]),
        far=dict(shirt=MANTA['putih'], sleeve=MANTA['nila'], pants=MANTA['nila'], glove=MANTA['gelap'], cuff=MANTA['toska'], inner=MANTA['putih'])),
}


# ---------- Lapisan mhclo ----------
def find_asset(a, src):
    kind, name = src.split(':', 1)
    if kind == 'SYS':
        d = os.path.join(a.assets, 'clothes', name)
        return d if os.path.isdir(d) else None
    hits = sorted(glob.glob(os.path.join(a.packs, '*', 'clothes', name)))
    return hits[0] if hits else None


def weld_uv(tri, luv):
    """(tri (n,3) indeks verteks, luv (n,3,2)) → faces [(3,2)], uv: indeks uv dibagi oleh sudut ber-(verteks, uv) sama → pulau UV utuh"""
    q = np.round(luv.reshape(-1, 2) * 65536).astype(np.int64)
    key = tri.ravel() * (1 << 40) + q[:, 0] * (1 << 20) + (q[:, 1] & ((1 << 20) - 1))
    _, first, inv = np.unique(key, return_index=True, return_inverse=True)
    uv = luv.reshape(-1, 2)[first]
    ti = inv.reshape(-1, 3)
    return [np.stack([tri[i], ti[i]], axis=1) for i in range(len(tri))], uv


def bary_transfer(src_pos, src_tri, vals, pts):
    """nilai per verteks sumber diinterpolasi ke titik terdekat di permukaan sumber"""
    tree = BVHTree.FromPolygons([tuple(v) for v in src_pos], [tuple(int(i) for i in t) for t in src_tri])
    out = np.zeros((len(pts), vals.shape[1]), dtype=np.float64)
    for i, v in enumerate(pts):
        loc, _, fi, _ = tree.find_nearest(Vector(v))
        ga, gb, gc = src_tri[fi]
        a, b, c = src_pos[ga], src_pos[gb], src_pos[gc]
        v0, v1, v2 = b - a, c - a, np.array(loc) - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = max(d00 * d11 - d01 * d01, 1e-18)
        w1 = (d11 * d20 - d01 * d21) / den; w2 = (d00 * d21 - d01 * d20) / den
        out[i] = vals[ga] * (1 - w1 - w2) + vals[gb] * w1 + vals[gc] * w2
    return out


def load_layer(a, mh, L, P):
    folder = find_asset(a, L['src'])
    if not folder:
        raise RuntimeError(f"aset {L['src']} tidak ditemukan (periksa --assets / --packs)")
    info = mh.read_mhclo(glob.glob(os.path.join(folder, '*.mhclo'))[0])
    V, UV, F, _ = mhdata.read_obj(info['obj'])
    pos, W = mh.fit(info, P)
    if len(pos) != len(V):
        raise RuntimeError(f"{L['src']}: jumlah verteks mhclo {len(pos)} != obj {len(V)}")
    mat = mhdata.read_mhmat(info['material']) if info.get('material') and os.path.exists(info['material']) else {}
    faces = F
    ntri = sum(len(f) - 2 for f in F)
    if L.get('pre') and ntri > L['pre'] * 1.15:  # sumber padat: decimate dulu di pose-A, bobot rig diinterpolasi dari mesh asli
        tris, _ = C3.tri_faces(F)
        T = tris[:, :, 0]; luv = UV[tris[:, :, 1]]
        dp, dtri, duv = C3.decimate('pre_' + info.get('name', 'x'), pos, T, luv, L['pre'] / ntri)
        W = bary_transfer(pos, T, W.astype(np.float64), dp).astype(np.float32)
        W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-9)
        pos = dp; faces, UV = weld_uv(dtri, duv)
        log(f"   pra-decimate {L['src']}: {ntri} → {len(dtri)} segitiga")
    return dict(name=L['src'].split(':', 1)[1], src=L['src'], kind=L.get('kind', 'cloth'), pos=pos, W=W, uv=UV, faces=faces, srcmat=mat, mat=L['mat'],
                delete=np.array(sorted(set(info['delete'])), dtype=np.int64), spec=L, folder=folder, budget=L.get('tris', 2000), prio=L.get('prio', 1.0))


def keep_region(p, keep):
    """saring pulau UV setelan: 'top' = atasan (pulau yang naik ke atas pinggang), 'pants' = sisanya"""
    lab = C3.components(len(p['uv']), p['faces'], col=1)
    y = p['rest'][:, 1]
    sel = np.zeros(len(p['faces']), dtype=bool)
    for Lb in range(lab.max() + 1):
        fm = lab == Lb
        vi = np.unique(np.concatenate([f[:, 0] for f, k in zip(p['faces'], fm) if k]))
        legs = y[vi].max() < 1.15
        sel[fm] = (not legs) if keep == 'top' else legs
    faces = [f for f, k in zip(p['faces'], sel) if k]
    pos, W, uv, faces, vi = C3.compact(p['pos'], p['W'], p['uv'], faces)
    p.update(pos=pos, W=W, uv=uv, faces=faces, rest=p['rest'][vi], ow=p['ow'][vi])


def drop_parts(p, ymin, xspan):
    """buang komponen terhubung lapisan yang seluruhnya di atas ymin dan lebih lebar dari xspan pada pose diam — kapelet (jubah
    bahu) jubah biarawan: popor senapan di lekuk bahu kanan masuk ke kapelet & sisi ketiaknya meregang saat lengan terangkat"""
    F = p['faces']; nv = len(p['rest'])
    par = np.arange(nv)

    def find(x):
        while par[x] != x:
            par[x] = par[par[x]]; x = par[x]
        return x
    for f in F:
        r0 = find(int(f[0, 0]))
        for v in f[1:, 0]:
            r = find(int(v))
            if r != r0:
                par[r] = r0
    roots = np.array([find(v) for v in range(nv)])
    R = p['rest']; drop = []
    for r in np.unique(roots):
        m = roots == r
        if R[m, 1].min() > ymin and np.ptp(R[m, 0]) > xspan:
            drop.append(int(r))
    keep = [f for f in F if int(roots[f[0, 0]]) not in drop]
    pos, W, uv, faces, vi = C3.compact(p['pos'], p['W'], p['uv'], keep)
    p.update(pos=pos, W=W, uv=uv, faces=faces, rest=p['rest'][vi].copy(), ow=p['ow'][vi])
    log(f"   buang komponen {p['name']} (y > {ymin}, lebar > {xspan}): {len(drop)} komponen, {len(F) - len(faces)} face")


def cuff_to_forearm(p):
    """lengan baju lebar: bobot tangan → lengan bawah (manset ikut lengan bawah; telapak berputar di dalam manset tanpa menarik
    kain menjadi segitiga runcing saat tangan memegang senjata)"""
    O = p['ow']; n = 0
    for S in ('L', 'R'):
        h, f = BI['hand' + S], BI['fore' + S]
        n += int((O[:, h] > 0.01).sum()); O[:, f] += O[:, h]; O[:, h] = 0
    log(f"   manset {p['name']}: {n} verteks berbobot tangan dipindah ke lengan bawah")


def sleeve_shrink(p, k, ru=0.058, rl=0.05, ymax=1.42):
    """lengan baju lebar dipersempit ke sumbu lengan pose diam (x = ±0,2, z = 0): jarak radial × k, tidak kurang dari ru (lengan atas)
    / rl (lengan bawah), berbaur ke bentuk asli dekat bahu (ymax). Verteks berbobot lengan atas/bawah > 0,5 (manset sudah di lengan
    bawah). Ondel: popor DMR/AR di lekuk bahu kanan tidak masuk lengan baju kanan (tembus.js: lobi m1 1,5 → 0,8 cm)"""
    P, O = p['rest'], p['ow']; n = 0
    for s, S in ((1, 'L'), (-1, 'R')):
        w = O[:, BI['arm' + S]] + O[:, BI['fore' + S]]
        sel = np.nonzero((w > 0.5) & (P[:, 1] < ymax))[0]
        dx, dz, y = P[sel, 0] - 0.2 * s, P[sel, 2], P[sel, 1]
        r = np.hypot(dx, dz); rmin = np.where(y > 1.21, ru, rl)
        f = np.where(r > rmin, np.maximum(rmin, r * k) / np.maximum(r, 1e-9), 1.0)
        f = f + (1 - f) * np.clip((y - (ymax - 0.06)) / 0.06, 0, 1)
        P[sel, 0] = 0.2 * s + dx * f; P[sel, 2] = dz * f
        n += int((f < 0.999).sum())
    log(f"   lengan baju {p['name']} dipersempit × {k}: {n} verteks")


def shoulder_tidy(p, full, ymin=1.44, dmin=0.02, off=0.008):
    """ujung jahitan bahu & garis leher belakang jubah yang mencuat (terlihat setelah kapelet dibuang) ditarik ke permukaan kulit + off:
    hanya verteks di atas ymin yang berjarak > dmin dari kulit. full = (verteks, face) tubuh UTUH pose diam — kulit yang sudah dibuang
    di bawah pakaian membuat find_nearest menemukan tepi leher, bukan bahu (rancangan poles R1)"""
    tree = BVHTree.FromPolygons([tuple(v) for v in full[0]], full[1])
    R = p['rest']; n = 0; far = 0.0
    for i in np.nonzero(R[:, 1] > ymin)[0]:
        loc, nr, _, d = tree.find_nearest(Vector(R[i]), 0.12)
        if loc is None:
            continue
        loc, nr = np.array(loc), np.array(nr)
        h = float(np.dot(R[i] - loc, nr))
        if h > dmin:
            R[i] = loc + nr * (off + 0.002); n += 1; far = max(far, h)
    log(f"   bahu {p['name']} dirapikan: {n} verteks (y > {ymin}, > {dmin * 100:.0f} cm dari kulit, terjauh {far * 100:.1f} cm) ditarik ke kulit + {off * 1000:.0f} mm")


def neck_cut(var, y0, y1, xmax):
    """kulit leher di bawah kerah tegak (ondel) dibuang. Di pose diam tertutup kerah, tetapi saat kepala berputar terhadap dada
    (28,6° siaga/bidik/lari) kerah — puncaknya ikut kepala supaya tetap di dalam cangkang — bergeser dari kulit leher yang berbobot
    leher MakeHuman (dada↔kepala 1,575–1,695), dan kulit tampak di tengkuk (uji kulit hijau)"""
    sk = next(p for p in var['parts'] if p['kind'] == 'skin')
    R = sk['rest']
    keep = [f for f in sk['faces'] if not ((R[f[:, 0], 1] >= y0).all() and (R[f[:, 0], 1] <= y1).all() and (np.abs(R[f[:, 0], 0]) <= xmax).all())]
    n = len(sk['faces']) - len(keep)
    pos, W, uv, faces, vi = C3.compact(sk['pos'], sk['W'], sk['uv'], keep)
    sk.update(pos=pos, W=W, uv=uv, faces=faces, rest=sk['rest'][vi], ow=sk['ow'][vi], slot=sk['slot'][vi])
    log(f'   kulit leher di bawah kerah dibuang: {n} face (y {y0}–{y1}, |x| ≤ {xmax})')


def skin_cut(var, boxes):
    """kulit di bawah pakaian di kotak (y0, y1, |x| ≤ xmax, z ≥ zmin) dibuang (pola neck_cut): sisa kulit yang tak terbuang cull_hidden
    (terlihat lewat celah sempit antar-lapisan, mis. tepi atas overall ↔ kaus) memberi garis kulit 1–2 px saat berpose. Elemen kelima
    opsional = tupel tulang dominan (revisi G1 kostum bundel): face hanya dibuang bila tulang berbobot terbesar ketiga verteksnya ada di
    tupel itu (kulit pinggul/paha di bawah celana dibuang tanpa memotong tangan yang menggantung di kotak yang sama)"""
    sk = next(p for p in var['parts'] if p['kind'] == 'skin')
    R = sk['rest']; n0 = len(sk['faces'])
    dom = np.argmax(np.asarray(sk['ow'])[:, :len(BONES)], axis=1)
    def inside(f):
        q = R[f[:, 0]]
        return any((q[:, 1] >= b[0]).all() and (q[:, 1] <= b[1]).all() and (np.abs(q[:, 0]) <= b[2]).all() and (q[:, 2] >= b[3]).all()
                   and (len(b) < 5 or b[4] is None or all(BONES[k] in b[4] for k in dom[f[:, 0]]))
                   and (len(b) < 6 or (q[:, 2] <= b[5]).all()) for b in boxes)   # elemen keenam opsional = z maks (Pari Manta p4: kulit belakang kepala di bawah tudung)
    keep = [f for f in sk['faces'] if not inside(f)]
    pos, W, uv, faces, vi = C3.compact(sk['pos'], sk['W'], sk['uv'], keep)
    sk.update(pos=pos, W=W, uv=uv, faces=faces, rest=sk['rest'][vi], ow=sk['ow'][vi], slot=sk['slot'][vi])
    log(f'   kulit di bawah pakaian dibuang: {n0 - len(keep)} face {boxes}')


def cut_below(p, yc):
    """potong pakaian panjang (jubah) di tinggi yc pose diam: face yang seluruhnya di bawah yc dibuang, verteks di bawah yc
    diratakan ke yc (kelim lurus)"""
    R = p['rest']
    keep = [f for f in p['faces'] if R[f[:, 0], 1].max() > yc + 0.005]
    pos, W, uv, faces, vi = C3.compact(p['pos'], p['W'], p['uv'], keep)
    p.update(pos=pos, W=W, uv=uv, faces=faces, rest=p['rest'][vi].copy(), ow=p['ow'][vi])
    low = p['rest'][:, 1] < yc
    p['rest'][low, 1] = yc
    log(f"   potong {p['name']} di y {yc:.2f}: {len(faces)} face, {int(low.sum())} verteks diratakan ke kelim")


def cut_neck(p, yc, rmax):
    """potong garis leher pakaian (Pari Manta p4): face di sekitar sumbu leher (jari-jari mendatar < rmax) yang seluruhnya di atas yc dibuang,
    verteks leher di atas yc diratakan ke yc → kerah CC0 yang bergerigi hilang, tepi lurus tersembunyi di bawah tudung/kerah buatan"""
    R = p['rest']; hi = (R[:, 1] > yc + 0.02) & (np.abs(R[:, 0]) < 0.07)
    z0 = float(R[hi, 2].mean()) if hi.any() else 0.0
    near = np.hypot(R[:, 0], R[:, 2] - z0) < rmax
    keep = [f for f in p['faces'] if not (near[f[:, 0]].all() and R[f[:, 0], 1].min() > yc - 0.005)]
    n0 = len(p['faces'])
    pos, W, uv, faces, vi = C3.compact(p['pos'], p['W'], p['uv'], keep)
    p.update(pos=pos, W=W, uv=uv, faces=faces, rest=p['rest'][vi].copy(), ow=p['ow'][vi])
    R = p['rest']; up = (np.hypot(R[:, 0], R[:, 2] - z0) < rmax) & (R[:, 1] > yc)
    R[up, 1] = yc
    log(f"   potong leher {p['name']} di y {yc:.3f} (sumbu z {z0:.3f}, r < {rmax}): {n0 - len(faces)} face dibuang, {int(up.sum())} verteks diratakan")


def push_out(p, inner, offset):
    """verteks lapisan luar yang menembus / terlalu dekat lapisan dalam (pose diam) digeser keluar sepanjang normal lapisan dalam.
    Zirah bercangkang ganda: sisi yang menghadap tubuh (normal berlawanan) cukup di offset/3 supaya tetap di bawah sisi luarnya."""
    V, F, off = [], [], 0
    for q in inner:
        V.append(q['rest']); F += [tuple(int(i) + off for i in f[:, 0]) for f in q['faces']]; off += len(q['rest'])
    tree = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F)
    tris, _ = C3.tri_faces(p['faces'])
    N = C3.vnormals(p['rest'], tris[:, :, 0])
    n = 0; deep = 0.0
    R = p['rest']
    for i, v in enumerate(R.copy()):
        loc, nr, _, d = tree.find_nearest(Vector(v), 0.03)
        if loc is None:
            continue
        nr = np.array(nr); loc = np.array(loc)
        sd = float(np.dot(v - loc, nr))
        want = offset if float(np.dot(N[i], nr)) > -0.2 else offset / 3
        if sd < want:
            R[i] = v + nr * (want - sd); n += 1; deep = max(deep, -sd)
    log(f"   dorong keluar {p['name']}: {n}/{len(R)} verteks ({100 * n / max(len(R), 1):.1f} %), tembus terdalam {deep * 1000:.1f} mm")
    return n / max(len(R), 1), deep


def build_base(a, mh, cid, key):
    """tubuh varian + lapisan mhclo, di-retarget ke pose diam (tanpa bagian buatan)"""
    S = COSTUMES[cid]; Vd = C3.VARIANTS[key]
    P = mh.build(Vd['macros'])
    J = mh.joints(P)
    top = P[:mh.nbody, 1].max()
    k = (C3.TOP_Y - C3.SHOULDER_Y) / (top - J['l-shoulder'][1])
    P *= k
    J = mh.joints(P)
    layers = [load_layer(a, mh, L, P) for L in S['layers']]
    dele = np.zeros(len(P), dtype=bool)
    hip_y = J['l-upper-leg'][1]
    for c in layers:
        mode = c['spec'].get('delete', 'all')
        if mode == 'none':
            continue
        d = c['delete']
        if mode == 'above_hip':
            d = d[P[d, 1] > hip_y + 0.03]
        elif isinstance(mode, tuple) and mode[0] == 'above_y':  # celana pendek / 3/4: kulit di bawah kelim (y pose-A, kaki ≈ pose diam) dipertahankan
            d = d[P[d, 1] > mode[1]]
        dele[d] = True
    body_faces = [f for f, g in zip(mh.F, mh.G) if g == 'body' and not dele[f[:, 0]].all()]
    pos, W, uv, faces, _ = C3.compact(P, mh.W, mh.UV, body_faces)
    skin_mat = mhdata.read_mhmat(os.path.join(mh.assets, 'skins', Vd['skin'], Vd['skin'] + '.mhmat'))
    parts = [dict(name='skin', kind='skin', pos=pos, W=W, uv=uv, faces=faces, srcmat=skin_mat, mat=None)]
    parts += layers
    eyes = mh.asset('eyes', 'low-poly', P)
    parts.append(dict(name='eyes', kind='eye', pos=eyes['pos'], W=eyes['W'], uv=eyes['uv'], faces=eyes['faces'], mat=None,
                      srcmat=mhdata.read_mhmat(os.path.join(mh.assets, 'eyes', 'materials', Vd['eyes'] + '.mhmat'))))
    br = mh.asset('eyebrows', Vd['brows'], P)
    parts.append(dict(name='brows', kind='brow', pos=br['pos'], W=br['W'], uv=br['uv'], faces=br['faces'], mat=br['material'], srcmat=br['material']))
    shoes = [p for p in parts if p['kind'] == 'shoe']
    sole = max(0.0, -min(p['pos'][:, 1].min() for p in shoes)) if shoes else S.get('sole', 0.0)
    rt = C3.Retarget(mh, P, dict(sole=sole))
    for p in parts:
        p['rest'] = rt.apply(p['pos'], p['W']); p['ow'] = rt.our_weights(p['rest'], p['W'])
    full = None  # tubuh utuh pose diam (sebelum kulit di bawah pakaian dibuang) untuk shoulder_tidy
    for p in layers:
        if p['spec'].get('keep'):
            keep_region(p, p['spec']['keep'])
        if p['spec'].get('cut'):
            cut_below(p, p['spec']['cut'])
        if p['spec'].get('cut_leher'):
            cut_neck(p, *p['spec']['cut_leher'])
        if p['spec'].get('drop'):
            drop_parts(p, *p['spec']['drop'])
        if p['spec'].get('cuff'):
            cuff_to_forearm(p)
        if p['spec'].get('sleeve'):
            sleeve_shrink(p, p['spec']['sleeve'])
        if p['spec'].get('shoulder'):
            if full is None:
                full = (rt.apply(P, mh.W), [tuple(int(i) for i in f[:, 0]) for f, g in zip(mh.F, mh.G) if g == 'body'])
            shoulder_tidy(p, full)
    fit = {}
    for i, p in enumerate(layers):
        if p['spec'].get('offset'):
            fit[p['name']] = push_out(p, [q for q in parts if q['kind'] == 'skin'] + layers[:i], p['spec']['offset'])
    for p in parts:
        n = len(p['rest'])
        p['slot'] = np.full(n, SI['fixed'], dtype=np.int64)
        if p['kind'] == 'skin':
            hand = p['ow'][:, BI['handL']] + p['ow'][:, BI['handR']]
            p['slot'][:] = SI['skin']; p['slot'][hand > 0.5] = SI['hand']
            if S.get('glove_fore'):  # M3b-2: sarung tangan panjang — kulit lengan bawah (sela manset ↔ sarung tangan) berwarna sarung tangan
                fore = p['ow'][:, BI['foreL']] + p['ow'][:, BI['foreR']]
                p['slot'][(hand + fore) > 0.5] = SI['hand']
            if S.get('legging'):  # kostum bundel G2 Pelayang: kulit tungkai & pinggul di bawah y legging = legging ketat (slot celana → warna palet 'pants')
                legs = p['ow'][:, [BI[b + sd] for b in ('thigh', 'shin', 'foot') for sd in ('L', 'R')] + [BI['hips']]].sum(axis=1)
                p['slot'][(legs > 0.5) & (p['rest'][:, 1] < S['legging'])] = SI['pants']
    log(cid, key, f'skala {k:.3f}, sol {sole * 100:.1f} cm, lapisan: ' + ', '.join(f"{p['name']} {sum(len(f) - 2 for f in p['faces'])}" for p in layers))
    return dict(key=key, cid=cid, parts=parts, rt=rt, P=P, k=k, fit=fit)


def add_bl(var):
    S = COSTUMES[var['cid']]
    if not S.get('bl'):
        var['springs'] = []
        return
    B = BLP.Body(var)
    for p in var['parts']:  # lapisan mhclo berok (jubah): bagian bawah pinggang memakai bobot rantai pegas rok (bukan paha/betis)
        sk = p.get('spec', {}).get('skirt') if p.get('spec') else None
        if not sk:
            continue
        wf = BLP.skirt_rig(B, sk['name'], sk['ys'], sk['follow'], n=sk.get('n', 6), off=sk.get('off', 0.02))
        P = p['rest']; O = BLP.wide(p['ow']); W2 = wf(P)
        arm = O[:, [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(axis=1)
        t = np.maximum(BLP.sstep(sk['ys'][0] - 0.02, sk['ys'][0] + 0.1, P[:, 1]), BLP.sstep(0.25, 0.6, arm))
        p['ow'] = (O * t[:, None] + W2 * (1 - t[:, None])).astype(np.float32)
        log(f"   rok berpegas {p['name']}: {int((t < 0.99).sum())} verteks memakai bobot rantai")
    meshes = [m for m in S['bl'](B) if not m.empty()]
    for m in meshes:
        p = m.finish()
        P = p['rest']; ws = p['wspec']
        if ws[0] == 'bone':
            ow = np.zeros((len(P), len(BONES)), dtype=np.float32); ow[:, BI[ws[1]]] = 1
        elif ws[0] == 'fn':
            ow = ws[1](P)
        else:
            # sabuk/ikat pinggang & benda yang menempel padanya: bobot badan menurut tinggi (pinggul ↔ perut ↔ dada), sama dengan
            # pembagian C3.Retarget.our_weights. (Bobot "verteks tubuh terdekat" membuat cincin sabuk berduri saat jongkok/lari.)
            y = P[:, 1] if ws[0] == 'skin' else np.full(len(P), float(ws[1][1]))
            sm = lambda c, d: (lambda t: t * t * (3 - 2 * t))(np.clip((y - (c - d)) / (2 * d), 0, 1))
            s1, s2 = sm(1.08, 0.075), sm(1.28, 0.085)
            ow = np.zeros((len(P), len(BONES)), dtype=np.float32)
            ow[:, BI['hips']] = 1 - s1; ow[:, BI['spine']] = s1 - s1 * s2; ow[:, BI['chest']] = s1 * s2
        p['ow'] = ow.astype(np.float32); p['slot'] = np.full(len(P), SI['fixed'], dtype=np.int64); p['srcmat'] = {}
        var['parts'].append(p)
    var['springs'] = B.springs
    if B.springs or S.get('grip'):
        for p in var['parts']:  # tulang tambahan (pegas, genggam): semua bagian memakai matriks bobot selebar NBW
            p['ow'] = BLP.wide(p['ow'])
    if S.get('grip'):
        add_grip(var, BLP.XB + sum(len(c['pts']) - 1 for c in B.springs))
    log('   bagian buatan:', ', '.join(f"{m.name} {len(np.concatenate(m.T))}" for m in meshes))


GRIP_MAX = 0.6  # rad: jari menutup di sekitar garis buku jari saat menggenggam senjata (runtime: × bobot IK tangan)


def add_grip(var, j0):
    """tulang genggam gripL/R (pilot M3b): bobot ruas telunjuk–kelingking (yang di characters3 dilebur ke 'hand') dipindah ke
    tulang tambahan j0 (kiri) / j0+1 (kanan); poros = rata-rata sendi buku jari (telunjuk–kelingking) pada pose diam, sumbu =
    arah jari × normal telapak (sudut + = menutup ke telapak). Hanya bagian yang membawa bobot MakeHuman (kulit/sarung tangan)."""
    rt = var['rt']; mh = rt.mh; J = rt.J
    out = {}
    for side, S, sg, jj in (('l', 'L', 1.0, j0), ('r', 'R', -1.0, j0 + 1)):
        kn = np.array([J[f'{side}-finger-{fi}-1'] for fi in (2, 3, 4, 5)])
        piv = rt.M[f'hand_{side}'].apply(kn).mean(axis=0)
        ax = np.cross([0.0, -1.0, 0.0], [-sg, 0.0, 0.0]); ax /= np.linalg.norm(ax)
        cols = [mh.bi[f'{n}_0{k}_{side}'] for n in ('index', 'middle', 'ring', 'pinky') for k in (1, 2, 3) if f'{n}_0{k}_{side}' in mh.bi]
        moved = 0
        for p in var['parts']:
            if p.get('W') is None or p.get('bl') or 'ow' not in p:
                continue
            Wm = p['W']
            g = Wm[:, cols].sum(axis=1) / np.maximum(Wm.sum(axis=1), 1e-9)
            hb = BI['hand' + S]
            mv = np.minimum(g, p['ow'][:, hb]).astype(np.float32)
            p['ow'][:, hb] -= mv; p['ow'][:, jj] += mv
            moved += int((mv > 0.05).sum())
        out[S] = dict(joint=int(jj), pivot=[round(float(v), 4) for v in piv], axis=[round(float(v), 4) for v in ax], max=GRIP_MAX)
        log(f"   genggam {S}: tulang {jj}, {moved} verteks, poros {np.round(piv, 3)}")
    var['grip'] = out


# ---------- Buang yang tertutup ----------
def _tree(parts, key, pred):
    V, F, off = [], [], 0
    for p in parts:
        if not pred(p):
            continue
        V.append(p[key]); F += [tuple(int(i) + off for i in f[:, 0]) for f in p['faces']]; off += len(p[key])
    return BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F) if V else None


def cull_hidden(parts, rings=2, dist=0.14, keep_hand=False):
    """seperti C3.cull_hidden, tetapi bagian buatan (hanya ada di pose diam) ikut menutupi: face dibuang bila tertutup di pose
    diam DAN (tertutup pakaian mhclo di pose-A, atau di pose diam ia hanya tertutup berkat bagian buatan). keep_hand: face kulit
    berbobot tangan (> 0,05) tidak pernah dibuang — tangan bergerak lepas dari kain pinggul longgar yang menyelubunginya di pose diam"""
    cl = lambda p: p['kind'] in ('cloth', 'shoe')
    t_rest = _tree(parts, 'rest', cl); t_rest0 = _tree(parts, 'rest', lambda p: cl(p) and not p.get('bl')); t_pos = _tree(parts, 'pos', lambda p: cl(p) and not p.get('bl'))
    H = C3.hemi_dirs()

    def hidden(p, key, t):
        c, n, _ = C3.face_geo(p[key], p['faces'])
        out = np.ones(len(c), dtype=bool)
        if t is None:
            out[:] = False; return out
        for i in range(len(c)):
            y = n[i]; x = C3.nrm(np.cross(y, [0.3, 0.5, 0.81])); z = np.cross(x, y)
            o = Vector(c[i] + y * 0.004)
            for d in H:
                if t.ray_cast(o, Vector(x * d[0] + y * d[1] + z * d[2]), dist)[0] is None:
                    out[i] = False; break
        return out
    for p in parts:
        if p['kind'] not in ('skin', 'cloth', 'shoe') or p.get('bl'):
            continue
        A = hidden(p, 'rest', t_rest); B0 = hidden(p, 'rest', t_rest0); Cc = hidden(p, 'pos', t_pos)
        vis = ~(A & (Cc | ~B0))
        if keep_hand and p['kind'] == 'skin':
            hw = p['ow'][:, BI['handL']] + p['ow'][:, BI['handR']]
            amb = 0.05 if keep_hand is True else float(keep_hand)   # angka (Perak Kotagede G3): ambang bobot tangan; True = 0,05 (perilaku lama)
            vis |= np.array([(hw[f[:, 0]] > amb).any() for f in p['faces']])
        for _ in range(rings):
            vv = np.zeros(len(p['pos']), dtype=bool)
            for f, k in zip(p['faces'], vis):
                if k:
                    vv[f[:, 0]] = True
            vis = np.array([k or vv[f[:, 0]].any() for f, k in zip(p['faces'], vis)])
        keep = [f for f, k in zip(p['faces'], vis) if k]
        before = len(p['faces'])
        if not keep:
            p['faces'] = []; continue
        pos, W, uv, faces, vi = C3.compact(p['pos'], p['W'], p['uv'], keep)
        p.update(pos=pos, W=W, uv=uv, faces=faces, rest=p['rest'][vi], ow=p['ow'][vi], slot=p['slot'][vi])
        log(f"   cull {p['name']}: {before} → {len(faces)} face")


def part_normals(p):
    if 'nrm' in p:
        return p['nrm']
    tris, _ = C3.tri_faces(p['faces'])
    return C3.vnormals(p['rest'], tris[:, :, 0])


def bake_ao(parts, dist=0.22):
    """oklusi sekitar per verteks (pose diam): sinar setengah bola ke semua bagian; bagian buatan (dua sisi) = sisi yang lebih terbuka"""
    t = _tree(parts, 'rest', lambda p: p['kind'] in ('skin', 'cloth', 'shoe'))
    H = C3.hemi_dirs(); wsum = H[:, 1].sum()
    for p in parts:
        if p['kind'] not in ('skin', 'cloth', 'shoe'):
            continue
        N = part_normals(p); P = p['rest']
        ao = np.ones(len(P))

        def one(sign):
            out = np.ones(len(P))
            for i in range(len(P)):
                y = N[i] * sign; x = C3.nrm(np.cross(y, [0.3, 0.5, 0.81])); z = np.cross(x, y)
                o = Vector(P[i] + y * 0.006); occ = 0.0
                for d in H:
                    loc, _n, _f, dd = t.ray_cast(o, Vector(x * d[0] + y * d[1] + z * d[2]), dist)
                    if loc is not None:
                        occ += d[1] * (1 - dd / dist) ** 0.5
                out[i] = 1 - occ / wsum
            return out
        ao = one(1.0)
        if p.get('bl'):
            ao = np.maximum(ao, one(-1.0))
        p['ao'] = np.clip(ao, 0, 1)


# ---------- Atlas & peta ----------
def island_prio(p, vi):
    q = p['rest'][vi]
    if p['kind'] == 'skin':
        return 2.0 if q[:, 1].mean() > 1.5 else 1.25
    if p['kind'] == 'eye':
        return 2.6
    return p.get('prio', 1.0) * (0.85 if p['kind'] == 'shoe' else 1.0)


_IMG = {}


def src_img(path):
    if path not in _IMG:
        _IMG[path] = C3.load_img(path)
    return _IMG[path]


def compose(var, res=RES):
    parts = var['parts']
    tid, bar, pid = C3.raster(parts, res)
    cov = tid >= 0
    alb = np.zeros((res, res, 3), dtype=np.float32); nor = np.zeros((res, res, 3), dtype=np.float32); nor[:] = (0.5, 0.5, 1.0)
    ao = np.ones((res, res), dtype=np.float32); rough = np.full((res, res), 0.8, dtype=np.float32); metal = np.zeros((res, res), dtype=np.float32)
    hgt = np.zeros((res, res), dtype=np.float32); mpt = np.ones((res, res), dtype=np.float32)
    slotmap = -np.ones((res, res), dtype=np.int16); skinm = np.zeros((res, res), dtype=np.float32); scalp = np.zeros((res, res), dtype=np.float32)
    emm = np.zeros((res, res, 3), dtype=np.float32)   # peta emisi (rancangan 2026-12-23): R topeng, G koordinat alir, B wilayah / 3
    ys, xs = np.nonzero(cov)
    side = var['atlas_side']
    seam_on = bool(COSTUMES.get(var['cid'], {}).get('seams'))
    Pmap = np.zeros((res, res, 3), dtype=np.float32) if seam_on else None
    for pi, p in enumerate(parts):
        if 'auv' not in p:
            continue
        sel = pid[ys, xs] == pi
        if not sel.any():
            continue
        y, x = ys[sel], xs[sel]
        t = tid[y, x] - p['tri_base']; b0 = bar[y, x, 0][:, None].astype(np.float64); b1 = bar[y, x, 1][:, None].astype(np.float64); b2 = 1 - b0 - b1
        w = np.concatenate([b0, b1, b2], axis=1)
        tv = p['tris'][t][:, :, 0]
        U = p['uv'][p['tris'][t][:, :, 1]]
        uv = U[:, 0] * b0 + U[:, 1] * b1 + U[:, 2] * b2
        sm = p.get('srcmat') or {}
        tex = {'diffuse': sm.get('diffuseTexture'), 'normal': sm.get('normalmapTexture'), 'ao': sm.get('aomapTexture')}

        def src(name, tex=tex, uv=uv):
            f = tex.get(name)
            if not f or not os.path.exists(f):
                return None
            s = C3.sample(src_img(f), uv[:, 0] % 1.0, uv[:, 1] % 1.0)
            return C3.s2l(s) if name == 'diffuse' else s
        sl = p['slot'][tv]; s = sl[np.arange(len(sl)), np.argmax(w, axis=1)]
        slotmap[y, x] = s
        if p['kind'] in ('skin', 'eye'):
            alb[y, x] = src('diffuse')[:, :3]
            sn = src('normal')
            if sn is not None:
                nor[y, x] = sn[:, :3]
            r = np.array([C3.ROUGH[n] for n in C3.SLOTS])[s]
            if p['kind'] == 'eye':
                r[:] = 0.07
            rough[y, x] = r
            if p['kind'] == 'skin':
                skinm[y, x] = 1.0
                ao[y, x] = 0.6 + 0.4 * (p['ao'][tv] * w).sum(axis=1)
                if 'scalp' in p:
                    scalp[y, x] = (p['scalp'][tv] * w).sum(axis=1)
            continue
        N = part_normals(p)
        Pt = (p['rest'][tv] * w[:, :, None]).sum(axis=1); Nt = (N[tv] * w[:, :, None]).sum(axis=1)
        Nt /= np.maximum(np.linalg.norm(Nt, axis=1, keepdims=True), 1e-9)
        aot = (p['ao'][tv] * w).sum(axis=1)
        sa = src('ao')
        if sa is not None:
            aot = aot * (0.35 + 0.65 * sa[:, 0])
        armw = p['ow'][:, [BI[b] for b in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(axis=1)
        ctx = dict(P=Pt, N=Nt, uv=uv, q=(p['q'][tv] * w[:, :, None]).sum(axis=1) if 'q' in p else None, ao=aot, arm=(armw[tv] * w).sum(axis=1), src=src)
        name, kw = p['mat']
        # emis=dict(topeng=f(ctx, o) → 0..1 | bilangan, alir=f(ctx) → 0..1 | None, wilayah=0..3): bagian menyala, lihat costume.json emis.regions
        em = kw.get('emis')
        if em is not None:
            kw = {k: v for k, v in kw.items() if k != 'emis'}
        o = TX.MATS[name](ctx, **kw)
        if em is not None:
            tp = em.get('topeng', 1.0); al = em.get('alir')
            emm[y, x, 0] = np.clip(tp(ctx, o) if callable(tp) else tp, 0, 1)
            emm[y, x, 1] = np.clip(al(ctx), 0, 1) if al else 0.0
            emm[y, x, 2] = int(em.get('wilayah', 0)) / 3.0
        alb[y, x] = o['alb']; rough[y, x] = np.clip(o['rough'], 0.04, 1); metal[y, x] = np.clip(o['metal'], 0, 1); ao[y, x] = aot
        if seam_on:
            Pmap[y, x] = Pt
        if 'h' in o and o['h'] is not None:
            hgt[y, x] = o['h']
        if 'nor' in o:
            nor[y, x] = o['nor']
        # meter per texel pulau ini (skala seragam per pulau = sisi atlas / res / prioritas)
        mpt[y, x] = side / res / np.array([island_prio(p, np.unique(p['tris'][p['tri_isl'] == ii][:, :, 0])) for ii in np.unique(p['tri_isl'])])[np.searchsorted(np.unique(p['tri_isl']), p['tri_isl'][t])]
    if seam_on:
        apply_seams(parts, pid, alb, rough, hgt, Pmap)
    # relief → normal tangen (x = u, y = v pada larik; gaya OpenGL), ditambahkan ke normal sumber
    dx = np.zeros_like(hgt); dy = np.zeros_like(hgt)
    okx = (pid[:, 2:] == pid[:, :-2]) & (pid[:, 1:-1] >= 0); oky = (pid[2:, :] == pid[:-2, :]) & (pid[1:-1, :] >= 0)
    dx[:, 1:-1] = np.where(okx, (hgt[:, 2:] - hgt[:, :-2]) * 0.5, 0); dy[1:-1, :] = np.where(oky, (hgt[2:, :] - hgt[:-2, :]) * 0.5, 0)
    n = nor * 2 - 1
    n[:, :, 0] -= dx / mpt; n[:, :, 1] -= dy / mpt
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    nor = n * 0.5 + 0.5
    var['maps'] = dict(alb=alb, nor=nor, ao=ao, rough=rough, metal=metal, slot=slotmap, cov=cov, skin=skinm, scalp=scalp, tid=tid, bar=bar, pid=pid, em=emm)
    return var['maps']


SEAM_MATS_WEAR = ('leather', 'steel', 'gold')


def apply_seams(parts, pid, alb, rough, hgt, Pmap):
    """Mutu (rancangan §1.2): garis jahit di tepi pulau UV & aus tepi — hanya kostum ber-COSTUMES.seams (ondel, kabut).
    Jarak texel ke tepi pulau lewat erosi 4-arah (≤ 5 langkah ≈ 9 mm pada 1,7–1,9 mm/texel). Kain (lapisan mhclo 'cloth'/'shoe' dan
    bagian buatan ber-seams): alur 2–3 texel dari tepi + jahitan putus-putus 5,5 mm (benang lebih terang, timbul), tepi 0–1 texel
    sedikit gelap (lipatan). Logam/kulit: tepi 0–1 texel lebih terang & kasar (aus)."""
    for pi, p in enumerate(parts):
        if (p.get('spec') or {}).get('seams') is False:  # lapisan mhclo ber-seams=False (kostum bundel): tanpa jahit & aus
            continue
        mat = p.get('mat') if isinstance(p.get('mat'), tuple) else None
        name = mat[0] if mat else ''
        want = bool(p.get('seams')) if p.get('bl') else (p['kind'] in ('cloth', 'shoe') and name not in ('rubber',))
        wear = name in SEAM_MATS_WEAR
        if not (want or wear):
            continue
        m = pid == pi
        if not m.any():
            continue
        d = np.full(m.shape, 99, dtype=np.int16); cur = m.copy()
        for k in range(5):
            er = cur.copy(); er[1:, :] &= cur[:-1, :]; er[:-1, :] &= cur[1:, :]; er[:, 1:] &= cur[:, :-1]; er[:, :-1] &= cur[:, 1:]
            d[cur & ~er] = k; cur = er
            if not cur.any():
                break
        if want:
            yy, xx = np.nonzero((d == 2) | (d == 3))
            hgt[yy, xx] -= 0.00012
            P = Pmap[yy, xx]
            dash = np.sin((P[:, 0] + P[:, 1] + P[:, 2]) * (2 * math.pi / 0.0055)) > 0.15
            dy, dx = yy[dash], xx[dash]
            alb[dy, dx] = np.clip(alb[dy, dx] * 1.55 + 0.02, 0, 1)
            hgt[dy, dx] += 0.00026
            ey, ex = np.nonzero(d <= 1)
            alb[ey, ex] *= 0.86
        if wear:
            ey, ex = np.nonzero(d <= 1)
            alb[ey, ex] = np.clip(alb[ey, ex] * 1.18, 0, 1); rough[ey, ex] = np.clip(rough[ey, ex] + 0.08, 0.04, 1)
        log(f"   jahit/aus {p['name']}: {'jahit ' if want else ''}{'aus ' if wear else ''}{int(m.sum())} texel")


PY = shutil.which('python3')


MAGICK = shutil.which('magick') or next((p for p in ('/opt/homebrew/bin/magick', '/usr/local/bin/magick') if os.path.exists(p)), None)


def to_webp(png, out, size, q):
    """PNG → WebP lewat Pillow (python3 sistem); tanpa Pillow → ImageMagick (magick); tanpa keduanya → PNG disalin apa adanya
    (lalu costume.json menunjuk .png)"""
    if PY:
        r = subprocess.run([PY, '-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]); s = int(sys.argv[3])\nim = im.resize((s, s), Image.LANCZOS) if im.size[0] != s else im\nim.save(sys.argv[2], "WEBP", quality=int(sys.argv[4]), method=6)',
                            png, out, str(size), str(q)], capture_output=True)
        if r.returncode == 0:
            return os.path.basename(out)
    if MAGICK:
        r = subprocess.run([MAGICK, png, '-filter', 'Lanczos', '-resize', f'{size}x{size}!', '-quality', str(q), '-define', 'webp:method=6', out], capture_output=True)
        if r.returncode == 0:
            return os.path.basename(out)
        log('   PERINGATAN: magick gagal:', r.stderr.decode()[-200:])
    log('   PERINGATAN: Pillow & magick tidak tersedia, tekstur disimpan PNG')
    alt = out.replace('.webp', '.png'); shutil.copy(png, alt)
    return os.path.basename(alt)


def finish_maps(var, prefix):
    Mp = var['maps']; alb, slot, cov = Mp['alb'].copy(), Mp['slot'], Mp['cov']
    lum = alb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    sk = (slot == SI['skin']) | (slot == SI['hand'])
    if sk.any():
        ls = lum[sk]; lo, hi = np.percentile(ls, [45, 92])
        mean = alb[sk][(ls >= lo) & (ls <= hi)].mean(axis=0)
        alb[sk] = alb[sk] / mean * C3.C_NEUTRAL
        sc = Mp['scalp'][..., None] * (0.82 + 0.18 * np.random.default_rng(7).random(Mp['scalp'].shape)[..., None])
        dark = np.minimum(alb, C3.C_NEUTRAL * 1.1) * np.array([0.30, 0.27, 0.26], dtype=np.float32)
        alb = np.where(sk[..., None], alb * (1 - sc) + dark * sc, alb)
        lg = slot == SI['pants']   # kostum bundel G2 Pelayang (legging): kulit berslot celana = kelabu netral (terang kulit tanpa rona) × warna palet
        if lg.any():
            alb[lg] = np.clip(lum[lg] / float(mean @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)), 0.8, 1.15)[:, None] * C3.C_NEUTRAL
    fx = slot == SI['fixed']
    alb[fx] *= C3.C_NEUTRAL
    alb = C3.dilate(np.clip(alb, 0, 1), cov, 10)
    nor = C3.dilate(Mp['nor'], cov, 10)
    rough = Mp['rough'] * (1 - Mp['scalp']) + 0.72 * Mp['scalp']
    orm = C3.dilate(np.stack([Mp['ao'], rough, Mp['metal']], axis=2), cov, 10)
    C3.save_img(prefix + '_albedo.png', C3.l2s(alb)); C3.save_img(prefix + '_normal.png', nor); C3.save_img(prefix + '_orm.png', orm)
    em = Mp.get('em'); ep = prefix + '_em.png'
    if em is not None and float(em[..., 0].max()) > 0.02:
        lit = em[..., 0] > 0.02
        d = C3.dilate(em, lit, 6); d[..., 0] = np.where(lit, em[..., 0], 0.0)   # tepi: topeng 0, alir & wilayah diteruskan (pengecilan 2048 → 512 tidak mencampur wilayah)
        C3.save_img(ep, d)
        log('   peta emisi: %.1f %% atlas' % (100.0 * lit.mean()))
    elif os.path.exists(ep):
        os.remove(ep)
    log('   peta disimpan', prefix)


# ---------- LOD ----------
LOD1 = 0.36


def low_hairline(var, dside, dback):
    """kostum bertutup kepala tanpa mesh rambut (blangkon): garis rambut diturunkan supaya rambut pendek (cambang & tengkuk)
    tampak di bawah tepi tutup kepala, bukan kulit gundul. Telinga (menonjol dari tengkorak) tetap kulit."""
    top, a, zc, b, yc = C3.head_metrics(var)
    skin = next(p for p in var['parts'] if p['kind'] == 'skin')
    P = skin['rest']
    th = np.arctan2(P[:, 0], P[:, 2] - zc); c = np.cos(th)
    front, side, back = yc + 0.058, yc + 0.004 - dside, yc - 0.078 - dback
    line = np.where(c >= 0, side + (front - side) * np.clip(c, 0, 1) ** 1.3, side + (back - side) * np.clip(-c, 0, 1) ** 0.8)
    t = np.clip((P[:, 1] - (line - 0.004)) / 0.016, 0, 1)
    # elipsoid tengkorak: hanya yang menempel di tengkorak (telinga & wajah di luar)
    rr = np.sqrt((P[:, 0] / a) ** 2 + ((P[:, 2] - zc) / b) ** 2)
    ear = np.clip((1.04 - rr) / 0.04, 0, 1) * np.clip((0.35 - c) / 0.2, 0, 1)   # bukan wajah (c besar = depan)
    new = (t * t * (3 - 2 * t)) * (skin['ow'][:, BI['head']] > 0.5) * ear
    skin['scalp'] = np.maximum(skin['scalp'], new)


def fix_stray_weights(ow, tri, sim_min=0.35):
    """bobot nyasar setelah decimate: C3.transfer mengambil titik TERDEKAT di mesh penuh, jadi verteks lengan baju yang (pada pose
    diam) menempel di pinggang bisa mendapat bobot badan (atau sebaliknya) → segitiga tertarik jadi garis gelap dari tangan ke
    pinggul saat lengan diangkat. Verteks yang bobotnya nyaris tak beririsan dengan rata-rata tetangganya disamakan ke tetangga."""
    ow = ow.copy()
    for _ in range(2):
        A = np.zeros_like(ow)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(A, tri[:, a], ow[tri[:, b]]); np.add.at(A, tri[:, b], ow[tri[:, a]])
        na = np.linalg.norm(A, axis=1); no = np.linalg.norm(ow, axis=1)
        sim = (ow * A).sum(axis=1) / np.maximum(na * no, 1e-9)
        bad = (sim < sim_min) & (na > 0)
        if not bad.any():
            break
        ow[bad] = A[bad] / np.maximum(A[bad].sum(axis=1, keepdims=True), 1e-9)
    return ow


def halus_ketiak(ow, tri, pos, n):
    """bobot lapisan baju di pita peralihan lengan atas ↔ badan di bawah bahu (bobot lengan atas 0,03–0,97, y 1,15–1,40) dihaluskan n kali
    (setengah ke rata-rata tetangga): segitiga bawah lengan tidak terlipat terbalik saat lengan diangkat (revisi G1c A5 Angklung: muka
    belakang lengan baju gelap di ketiak kiri, jahit bahuKiri)"""
    ow = ow.copy()
    arm = ow[:, BI['armL']] + ow[:, BI['armR']]
    sel = (arm > 0.03) & (arm < 0.97) & (pos[:, 1] > 1.15) & (pos[:, 1] < 1.40)
    for _ in range(n):
        A = np.zeros_like(ow); c = np.zeros(len(ow))
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(A, tri[:, a], ow[tri[:, b]]); np.add.at(A, tri[:, b], ow[tri[:, a]])
            np.add.at(c, tri[:, a], 1.0); np.add.at(c, tri[:, b], 1.0)
        ow[sel] = 0.5 * ow[sel] + 0.5 * A[sel] / np.maximum(c[sel], 1.0)[:, None]
    return ow / np.maximum(ow.sum(axis=1, keepdims=True), 1e-9)

def build_lods(var):
    lods = [[], []]
    for p in var['parts']:
        if 'auv' not in p or not len(p['faces']):
            continue
        T = p['tris'][:, :, 0]; P = p['rest']
        hn = part_normals(p)
        tree = BVHTree.FromPolygons([tuple(v) for v in P], [tuple(int(i) for i in t) for t in T])
        if p['kind'] == 'skin':
            ishead = P[T].mean(axis=1)[:, 1] > 1.3
            z = P[:, 2]; y = P[:, 1]
            prot = np.clip((z - 0.0) / 0.07, 0, 1) * np.clip((y - 1.6) / 0.03, 0, 1) * np.clip((1.80 - y) / 0.03, 0, 1)
            ht = COSTUMES.get(var['cid'], {}).get('head_tris') or C3.LOD_TARGET['head'][:2]  # kepala tertutup cangkang: jatah kulit kecil
            groups = [('head', ishead, 1 - 0.7 * prot, ht), ('hand', ~ishead, None, None)]
        elif p['kind'] == 'eye':
            groups = [('eye', np.ones(len(T), dtype=bool), None, C3.LOD_TARGET['eye'][:2])]
        else:
            t0 = p.get('budget', 2000)
            groups = [(p['name'], np.ones(len(T), dtype=bool), None, (t0, max(int(p.get('budget1') or t0 * LOD1), 24)))]
        for kind, tm, wts, tg in groups:
            if not tm.any():
                continue
            used = np.unique(T[tm]); rm = -np.ones(len(P), dtype=np.int64); rm[used] = np.arange(len(used))
            sp, st, su = P[used], rm[T[tm]], p['auv'][tm]
            if tg is None:  # tangan + kulit lain yang terbuka (lengan, kaki): jatah menurut luas
                a3 = P[T[tm]]; area = float((0.5 * np.linalg.norm(np.cross(a3[:, 1] - a3[:, 0], a3[:, 2] - a3[:, 0]), axis=1)).sum())
                tg = tuple(C3.LOD_TARGET['hand'][li] + C3.ARM_EXTRA[li] * max(0.0, area - 0.11) * 0.6 for li in (0, 1))
            for li in (0, 1):
                r = min(1.0, tg[li] / len(st))
                dp, dtri, duv = C3.decimate(f"{p['name']}_{kind}_{li}", sp, st, su, r, None if wts is None else wts[used])
                if len(dtri) == 0:
                    continue
                pp = dict(rest=P, ow=p['ow'], slot=p['slot'])
                ow, nor_, slot = C3.transfer(pp, tree, T, hn, dp)
                ow = fix_stray_weights(ow, dtri)
                if p.get('spec', {}).get('ketiak'):
                    ow = halus_ketiak(ow, dtri, dp, p['spec']['ketiak'])
                G = C3.to_gl(dp, dtri, duv, dict(ow=ow, nor=nor_, slot=slot))
                G['kind'] = kind
                lods[li].append(G)
    out = []
    for li, chunks in enumerate(lods):
        off = 0; tri = []
        for c in chunks:
            tri.append(c['tri'] + off); off += len(c['pos'])
        L = dict(pos=np.concatenate([c['pos'] for c in chunks]), nor=np.concatenate([c['nor'] for c in chunks]), uv=np.concatenate([c['uv'] for c in chunks]),
                 ow=np.concatenate([c['ow'] for c in chunks]), slot=np.concatenate([c['slot'] for c in chunks]), tri=np.concatenate(tri))
        log(f"   LOD{li}: {len(L['pos'])} verteks, {len(L['tri'])} segitiga")
        L['detail'] = {c['kind']: int(len(c['tri'])) for c in chunks}
        out.append(L)
    return out


def export_glb(var, lods, out_dir):
    key = var['key']
    g = C3.GLB(); sk = g.skeleton()
    names = []
    for li, L in enumerate(lods):
        j, w = C3.top4(L['ow'])
        g.mesh(f'{key}_lod{li}', L['pos'], L['nor'], L['uv'], L['tri'], j, w, L['slot'], sk)
        names.append(f'{key}_lod{li}')
    size = g.write(os.path.join(out_dir, f'{key}.glb'))
    log(f'   {key}.glb {size / 1024:.0f} KB')
    return names, size


# ---------- Kredit ----------
def credit_of(a, p):
    f = glob.glob(os.path.join(p['folder'], '*.mhclo'))[0]
    meta = {}
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for line in fh:
            s = line.strip().lstrip('#').strip().split(None, 1)
            if len(s) == 2 and s[0].lower() in ('author', 'license', 'homepage', 'name') and s[0].lower() not in meta:
                meta[s[0].lower()] = s[1]
            if line.startswith('verts'):
                break
    pack = os.path.basename(os.path.dirname(os.path.dirname(p['folder']))) if p['src'].startswith('PK:') else 'makehuman_system_assets_cc0'
    base = pack.replace('_cc0', '')
    return dict(asset=p['name'], author=meta.get('author', 'MakeHuman community'), license=meta.get('license', 'CC0'), pack=pack,
                url=f'http://files.makehumancommunity.org/asset_packs/{base}/{pack}.zip', use='geometri pakaian (warna & motif dibuat ulang)')


def write_credits(out_dir):
    rows = {}
    for f in sorted(glob.glob(os.path.join(out_dir, '*', 'costume.json'))):
        J = json.load(open(f))
        for c in J.get('credits', []):
            rows.setdefault((c['asset'], c['author'], c['license'], c['url']), []).append(J['id'])
    L = ['# Kredit aset kostum', '', 'Dibangkitkan oleh `tools/blender/costumes.py` dari `costume.json` tiap kostum. Semua aset pihak ketiga berlisensi CC0',
         '(domain publik; kredit tidak diwajibkan, dicantumkan sebagai penghargaan). Bentuk tubuh, kulit, mata, dan alis: MakeHuman (CC0).',
         'Semua motif (parang, bulu, rajut), warna, dan bagian khas Nusantara (blangkon, jarik, keris, selop, helm berparuh, sayap, dodot,',
         'plate carrier, NVG) adalah buatan sendiri (`tools/blender/costume_parts.py`, `costume_tex.py`).', '',
         '| Aset | Pembuat | Lisensi | Sumber | Dipakai di |', '|---|---|---|---|---|']
    for (asset, author, lic, url), ids in sorted(rows.items()):
        L.append(f'| {asset} | {author} | {lic} | {url} | {", ".join(sorted(set(ids)))} |')
    open(os.path.join(out_dir, 'CREDITS.md'), 'w').write('\n'.join(L) + '\n')


# ---------- Lembar kontak & thumb (Cycles CPU) ----------
def sheet_object(name, L, prefix, tone='#c68c66', glove=None, legging=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in C3.to_bl(L['pos'])], [], [tuple(int(i) for i in t) for t in L['tri']])
    ul = me.uv_layers.new(name='atlas'); ul.data.foreach_set('uv', L['uv'][L['tri'].ravel()].astype(np.float32).ravel())
    cols = np.ones((8, 4))
    cols[0, :3] = C3.hex_lin(tone); cols[1, :3] = C3.hex_lin(glove or tone)
    if legging:   # kulit berslot celana (legging Pelayang) = warna celana palet
        cols[SI['pants'], :3] = C3.hex_lin(legging)
    ca = me.color_attributes.new(name='tint', type='FLOAT_COLOR', domain='POINT'); ca.data.foreach_set('color', cols[L['slot']].astype(np.float32).ravel())
    me.normals_split_custom_set_from_vertices([tuple(v) for v in C3.to_bl(L['nor'])])
    for pl in me.polygons:
        pl.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new(name + '_m'); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')

    def tex(path, cs):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True); n.image.colorspace_settings.name = cs
        return n
    ta, tn, to = tex(prefix + '_albedo.png', 'sRGB'), tex(prefix + '_normal.png', 'Non-Color'), tex(prefix + '_orm.png', 'Non-Color')
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'tint'
    mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
    nt.links.new(ta.outputs['Color'], mul.inputs[0]); nt.links.new(vc.outputs['Color'], mul.inputs[1])
    sc2 = nt.nodes.new('ShaderNodeVectorMath'); sc2.operation = 'SCALE'; sc2.inputs['Scale'].default_value = 1 / C3.C_NEUTRAL
    nt.links.new(mul.outputs['Vector'], sc2.inputs[0])
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sc2.outputs['Vector'], bs.inputs['Base Color'])
    nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'atlas'; nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    me.materials.append(m)
    return ob


def render_sheet(var, lods, prefix, out_dir, thumb=None, glove=None, thumbcam=None, legging=None):
    C3.reset_scene()
    sc = C3.setup_render(520, 940, 20)
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.64, 0.68, 1)
    fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    fo = bpy.data.objects.new('floor', fl); sc.collection.objects.link(fo)
    fm = bpy.data.materials.new('floor'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.36, 0.36, 0.36, 1); fl.materials.append(fm)
    sheet_object('cos', lods[0], prefix, glove=glove, legging=legging)
    tag = f"{var['cid']}_{var['key']}"
    outs = []
    for nm, loc in (('depan', (0, -6, 0.96)), ('kiri', (6, 0, 0.96)), ('belakang', (0, 6, 0.96)), ('serong', (-3.6, -4.8, 1.3))):
        sc.camera = C3.ortho_cam(nm, loc, (0, 0, 0.96), 2.08)
        sc.render.filepath = os.path.join(out_dir, f'{tag}_{nm}.png'); bpy.ops.render.render(write_still=True); outs.append(sc.render.filepath)
    sc.render.resolution_x, sc.render.resolution_y = 640, 640
    sc.camera = C3.persp_cam('dekat', (0.85, -1.55, 1.62), (0, 0, 1.5), 60)
    sc.render.filepath = os.path.join(out_dir, f'{tag}_dekat.png'); bpy.ops.render.render(write_still=True); outs.append(sc.render.filepath)
    if thumb:  # gambar toko: tiga perempat badan, latar transparan
        sc.render.film_transparent = True; fo.hide_render = True
        sc.render.resolution_x, sc.render.resolution_y = 512, 512
        sc.render.image_settings.color_mode = 'RGBA'
        tz, ts = thumbcam or (1.27, 1.12)  # COSTUMES[...]['thumbcam'] = (tinggi sasaran, skala orto): mahkota/hiasan tinggi ikut terbingkai
        sc.camera = C3.ortho_cam('thumb', (2.4, -4.6, tz + 0.23), (0, 0, tz), ts)
        png = os.path.join(out_dir, f'{tag}_thumb.png')
        sc.render.filepath = png; bpy.ops.render.render(write_still=True)
        to_webp(png, thumb, 256, 88)
    return outs


# ---------- utama ----------
def parse_args():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mpfb', required=True); ap.add_argument('--assets', required=True); ap.add_argument('--packs', required=True)
    ap.add_argument('--out', required=True); ap.add_argument('--work', required=True)
    ap.add_argument('--only', default=''); ap.add_argument('--variants', default='m1,f1,m2,f2'); ap.add_argument('--stage', default='all'); ap.add_argument('--sheet', default='')
    return ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def main(a):
    os.makedirs(a.work, exist_ok=True)
    if a.sheet:
        os.makedirs(a.sheet, exist_ok=True)
    C3.island_prio = island_prio  # prioritas texel per bagian kostum
    ids = [k for k in (a.only.split(',') if a.only else COSTUMES.keys()) if k]
    if a.stage == 'manifest':  # hanya bidang tingkat atas costume.json dari COSTUMES (tanpa membangun ulang mesh/tekstur)
        for cid in ids:
            S = COSTUMES[cid]; jp = os.path.join(a.out, cid, 'costume.json')
            if not os.path.exists(jp):
                continue
            J = json.load(open(jp))
            J.update(name=S['name'], hideHair=bool(S.get('hideHair')), hideHelmet=bool(S.get('hideHelmet')), hideVest=bool(S.get('hideVest')),
                     hidePack=bool(S.get('hidePack')), glove=S.get('glove'), far=S.get('far'), pocket=list(S['pocket']) if S.get('pocket') else None,
                     mech=S.get('mech', []), emis=S.get('emis'))
            for k_ in ('mech', 'emis'):   # kostum tanpa mech/emisi: manifest tetap sama byte dengan bangun sebelum 23 Des
                if not J.get(k_):
                    J.pop(k_, None)
            json.dump(J, open(jp, 'w'), indent=1)
            log('manifest', jp)
        return
    mh = mhdata.MakeHuman(a.mpfb, a.assets)
    keys = [k for k in a.variants.split(',') if k in C3.VARIANTS]
    for cid in ids:
        S = COSTUMES[cid]
        odir = os.path.join(a.out, cid); os.makedirs(odir, exist_ok=True)
        jp = os.path.join(odir, 'costume.json')
        J = json.load(open(jp)) if os.path.exists(jp) else {}
        variants = J.get('variants', {}); fits = J.get('fit', {})
        credits = []
        for key in keys:
            t0 = time.time()
            var = build_base(a, mh, cid, key)
            add_bl(var)
            if S.get('neck_cut'):
                neck_cut(var, *S['neck_cut'])
            if S.get('skin_cut'):
                skin_cut(var, S['skin_cut'])
            cull_hidden(var['parts'], keep_hand=S.get('keep_hand', False))
            var['parts'] = [p for p in var['parts'] if len(p['faces'])]
            var['atlas_side'] = C3.build_atlas(var['parts'], res=RES)
            prefix = os.path.join(a.work, f'{cid}_{key}')
            if a.stage == 'all':
                bake_ao(var['parts'])
                sk_ = next((p for p in var['parts'] if p['kind'] == 'skin'), None)
                if sk_ is not None and (sk_['ow'][:, BI['head']] > 0.95).any():   # Penjaga Kawah G3: kulit kepala dibuang seluruhnya (tudung) → tanpa tanda kulit kepala
                    C3.mark_scalp(var)
                if S.get('hairline'):
                    low_hairline(var, *S['hairline'])
                compose(var)
                C3.composite_brows(var, RES)
                finish_maps(var, prefix)
            lods = build_lods(var)
            if a.stage != 'sheet':
                names, size = export_glb(var, lods, odir)
                mv = variants.get(key, {})
                mv.update(glb=f'{key}.glb', lods=names, tris=[int(len(L['tri'])) for L in lods], verts=[int(len(L['pos'])) for L in lods], detail=lods[0]['detail'], glbBytes=size)
                if a.stage == 'all':
                    mv['albedo'] = to_webp(prefix + '_albedo.png', os.path.join(odir, f'{key}_albedo.webp'), 2048, S.get('texq', 84))  # texq: motif rapat → kualitas lebih rendah (≤ 550 KB)
                    mv['normal'] = to_webp(prefix + '_normal.png', os.path.join(odir, f'{key}_normal.webp'), 1024, 88)
                    mv['orm'] = to_webp(prefix + '_orm.png', os.path.join(odir, f'{key}_orm.webp'), 1024, 84)
                    if os.path.exists(prefix + '_em.png') and S.get('emis'):
                        mv['em'] = to_webp(prefix + '_em.png', os.path.join(odir, f'{key}_em.webp'), 512, 92)
                    else:
                        mv.pop('em', None)
                mv['springs'] = var.get('springs', [])
                if var.get('grip'):
                    mv['grip'] = var['grip']
                else:
                    mv.pop('grip', None)
                if a.stage == 'all':
                    mv['texBytes'] = sum(os.path.getsize(os.path.join(odir, mv[k])) for k in ('albedo', 'normal', 'orm', 'em') if mv.get(k))
                variants[key] = mv
                fits[key] = {n: dict(pushed=round(f[0], 4), deepest_mm=round(f[1] * 1000, 1)) for n, f in var['fit'].items()}
                credits = [credit_of(a, p) for p in var['parts'] if p.get('src')] or credits
            if a.sheet and os.path.exists(prefix + '_albedo.png'):
                render_sheet(var, lods, prefix, a.sheet, thumb=os.path.join(odir, 'thumb.webp') if key == keys[0] and a.stage != 'sheet' else None, glove=S.get('glove'), thumbcam=S.get('thumbcam'),
                             legging=S['far']['pants'] if S.get('legging') else None)
            log(f'{cid} {key} selesai dalam {time.time() - t0:.0f} dtk')
        if a.stage != 'sheet':
            J = dict(version=1, id=cid, name=S['name'], bones=BONES, variants={k: variants[k] for k in C3.VARIANTS if k in variants}, pocket=list(S['pocket']) if S.get('pocket') else None,
                     hideHair=bool(S.get('hideHair')), hideHelmet=bool(S.get('hideHelmet')), hideVest=bool(S.get('hideVest')), hidePack=bool(S.get('hidePack')),
                     glove=S.get('glove'), far=S.get('far'), thumb='thumb.webp' if os.path.exists(os.path.join(odir, 'thumb.webp')) else None,
                     spring=any(v.get('springs') for v in variants.values()), mech=S.get('mech', []), emis=S.get('emis'), fp=None, fit=fits, credits=credits or J.get('credits', []),
                     note='glTF: +Y atas, menghadap +Z, kiri = +X; mesh ber-skin pada pose diam rig.js (17 tulang "bones"; JOINTS 19+ = ruas pegas variants.<varian>.springs, lihat rig.js SPR_BASE). _SLOT: 0 kulit, 1 tangan, 7 tetap. Albedo × 0,5 (netral tubuh v3); ORM = AO, kekasaran, logam.')
            for k_ in ('mech', 'emis'):   # kostum tanpa mech/emisi: manifest tetap sama byte dengan bangun sebelum 23 Des
                if not J.get(k_):
                    J.pop(k_, None)
            json.dump(J, open(jp, 'w'), indent=1)
            log('manifest', jp)
    if a.stage != 'sheet':
        write_credits(a.out)


if __name__ == '__main__':
    main(parse_args())
