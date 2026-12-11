# rob.py <bagian-px.json> [label] — kotak gelap layangan: hasil alat (k-means kb-bagian) + ketahanan (init kuantil 12–38 % × 62–88 %)
import json, sys, numpy as np
d = json.load(open(sys.argv[1])); lab_ = sys.argv[2] if len(sys.argv) > 2 else ''
def km2(px, C, it=20):
    for _ in range(it):
        k = (((px - C[1]) ** 2).sum(1) < ((px - C[0]) ** 2).sum(1)).astype(int)
        C = [px[k == j].mean(0) if (k == j).any() else C[j] for j in (0, 1)]
    cnt = np.bincount(k, minlength=2); return abs(C[0][0] - C[1][0]), 100 * cnt.min() / cnt.sum()
out = []
for key, arr in d['DUMP'].items():
    cam = key.split('|')[0]; px = np.array(arr, float); s = px[np.argsort(px[:, 0], kind='stable')]
    nd = list(d['bagian'].values())[0][cam]['nada']; fails = 0; worst = (99, 99); tot = 0
    for q0 in np.linspace(0.12, 0.38, 14):
        for q1 in np.linspace(0.62, 0.88, 14):
            r = km2(px, [s[int(len(px) * q0)].copy(), s[int(len(px) * q1)].copy()]); tot += 1
            if r[0] < 12 or r[1] < 15: fails += 1; worst = min(worst, r)
    rng = np.random.default_rng(7); bf = 0; bw = (99, 99)
    for t in range(60):  # gangguan piksel: subsampel acak 85 % lalu init kuantil 25/75 seperti alat
        sub = px[rng.random(len(px)) < 0.85]; ss = sub[np.argsort(sub[:, 0], kind='stable')]
        r = km2(sub, [ss[int(len(sub) * 0.25)].copy(), ss[int(len(sub) * 0.75)].copy()])
        if r[0] < 12 or r[1] < 15: bf += 1; bw = min(bw, r)
    out.append('%s %s/%s g%d b%d' % (cam.replace('lobi-', ''), nd['dL'], nd['minor'], fails, bf))
print('%-28s' % lab_, ' · '.join(out), '· vonis', d.get('vonisKotak'))
