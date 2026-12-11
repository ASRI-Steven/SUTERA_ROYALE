# ringkas kb-kapsul-m (rig IK baru) → aturan G2c: kapsul PAHA jongkok/mendarat ≤ median 12 kostum terkirim (tabel laporan-masukan-9des butir 3)
# m1 jongkok 6,49 / mendarat 4,58 · f1 jongkok 3,92 / mendarat 3,74. Pakai: python3 kapsul-m.py <json> <varian>
import json, sys
d = json.load(open(sys.argv[1])); v = sys.argv[2]
if 'pose' not in d: print('kapsul-m', v, d); sys.exit()
M = {'m1': {'jongkok': 6.485, 'mendarat': 4.575}, 'f1': {'jongkok': 3.92, 'mendarat': 3.74}}[v]
for p in ('jongkok', 'mendarat'):
    th = [w for w in d['terburuk'] if w[0] == p and 'thigh' in w[1]]
    mx = th[0] if th else [p, '-', 0.0]
    print(f'  kapsul paha {v} {p}: {mx[2]} ({mx[1]}) ≤ {M[p]} {"LULUS" if mx[2] <= M[p] else "GAGAL"} · maks semua anggota {d["pose"][p]["maksCm"]} ({d["pose"][p]["at"]}) · tanah {d["pose"][p]["tanahCm"]}')
