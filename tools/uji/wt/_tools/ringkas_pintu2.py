# Ringkas sim Pintu-2 (alat uji lokal, 27 Nov): python3 ringkas_pintu2.py <dir> <label=pola,...>
# contoh: python3 ringkas_pintu2.py .wt/_shots/pintu2 main=lintas2-main-s1,lintas2-main-s2 hotfix=lintas2-hotfix-s1 L3=lintas2-L3-s1
# Kolom per run: K1 yield, K2 unstick/1jt botFrame, K3 unstickDaun, K4 lintas daun, K5 macetDaun/1jt + episode, K6 tindihDaun (yield/tunda/lain),
# K7 pintuMacet episode, diam %, gantiCepat, bukaUlang3, + tutupDaun, kitar(pembuka)/gagal, daunLuar, fps, botsUpdateMs (kasar).
import json, sys, os
d = sys.argv[1]
groups = []
for g in sys.argv[2:]:
    lab, pats = g.split('=')
    runs = []
    for p in pats.split(','):
        f = os.path.join(d, p + '.json')
        if os.path.exists(f) and os.path.getsize(f) > 0:
            o = json.load(open(f))
            if 'error' not in o: runs.append((p, o))
    groups.append((lab, runs))
def row(p, o):
    pj = o['perJuta']; tr = o['tindihRinci']; yr = o['yieldRinci']
    return {'run': p, 'K1yield': o['yield'], 'yBusur/Blk/Buntu': f"{yr['busur']}/{yr['belakang']}/{yr['buntu']}", 'K2unstick1jt': pj['unstick'], 'unstick': o['unstick'], 'K3unstickDaun': o['unstickDaun'],
            'K4daun': o['jenis'].get('daun', 0), 'lintas': o['lintas'], 'K5macet1jt': pj['macetDaun'], 'macetEp': o['macetDaunEp'], 'K6tindih': o['tindihDaun'], 'tindihY/T/L': f"{tr['yield']}/{tr['tunda']}/{tr['lain']}",
            'K7pmEp': o['pintuMacetEp'], 'diam%': o['diam']['persen'], 'ganti': o['gantiCepat'], 'buka3': o['bukaUlang3'], 'tutupDaun': o['tutupDaun'], 'kitar(pemb)/gagal': f"{o['kitar']}({o['kitarPembuka']})/{o['kitarGagal']}",
            'daunLuar': o['daunLuar'], 'fps': o['fps'], 'bUpdMs': o['botsUpdateMs'], 'botFrames': o['botFrames'], 'sidik': o['sidik']['jarahanHash'] if o.get('sidik') else None}
mean = lambda v: sum(v) / len(v) if v else float('nan')
M = {}
for lab, runs in groups:
    print(f'== {lab}')
    rows = [row(p, o) for p, o in runs]
    for r in rows: print('  ' + ' | '.join(f'{k} {v}' for k, v in r.items()))
    if rows:
        m = {k: round(mean([r[k] for r in rows]), 3) for k in ['K1yield', 'K2unstick1jt', 'K3unstickDaun', 'K4daun', 'K5macet1jt', 'macetEp', 'K6tindih', 'K7pmEp', 'diam%', 'ganti', 'buka3', 'tutupDaun', 'daunLuar', 'bUpdMs', 'fps']}
        M[lab] = m
        print('  rata2 ' + ' | '.join(f'{k} {v}' for k, v in m.items()))
if 'main' in M:
    mm = M['main']
    for lab, m in M.items():
        if lab == 'main': continue
        print(f'-- {lab} vs main: K2 rasio {m["K2unstick1jt"] / mm["K2unstick1jt"]:.3f}, K3 batas {mm["K3unstickDaun"] + 3:.1f}, K5 {m["K5macet1jt"]:.1f}≤{mm["K5macet1jt"]:.1f} & ep {m["macetEp"]}≤{mm["macetEp"]}, '
              f'K7 diam {m["diam%"]}≤{mm["diam%"] + 0.3:.2f}, ganti {m["ganti"]}≤{mm["ganti"] + 3}, buka3 {m["buka3"]}≤{mm["buka3"] + 3}' + (f', K6 {m["K6tindih"]}≤{0.25 * M["hotfix"]["K6tindih"]:.1f}, bUpd rasio vs hotfix {m["bUpdMs"] / M["hotfix"]["bUpdMs"]:.3f}' if 'hotfix' in M and lab != 'hotfix' else ''))
