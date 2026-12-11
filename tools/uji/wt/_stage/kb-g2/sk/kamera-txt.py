# kamera-<nama>.txt untuk gerbang1c dari JSON kb-kamera (uji/<nama>-kamera-<v>-<suf>.json). Pakai: kamera-txt.py <uji> <nama> <suf> <keluar>
import json, sys
U, N, SUF, OUT = sys.argv[1:5]
L = [f"KAMERA LAGA (kb-kamera.js: orang ketiga 1280×720, pose siaga/lari2/jongkok/bidikA4/bidikB4) — gerbang 2 char_{N} (build {SUF})",
     "Ambang §4 revisi + G1c (a): jarak titik bidik ≥ v3 varian sama − 1 (m1 ≥ 38, f1 ≥ 37); kotak tengah ≤ terburuk {v3, kostum terkirim} (m1 2.051, f1 2.007); tutupan ≤ 3,97 %.",
     "Pembanding f1 (8 Des G1c, alat sama): v3 1.390 · Samudra 1.405 · Rimba 1.472 · Tenun 1.518 · Garuda 1.526 · Batik 1.687 · Malam 2.007; Maung 1.609 · Angklung 1.763.", ""]
for v, lim in (('m1', (38, 2051)), ('f1', (37, 2007))):
    d = json.load(open(f'{U}/{N}-kamera-{v}-{SUF}.json'))
    ok = d['minJarakPx'] >= lim[0] and d['maksKotakPx'] <= lim[1] and d['maksTutupanPct'] <= 3.97
    L.append(f"{v}: minJarak {d['minJarakPx']} px · kotak tengah maks {d['maksKotakPx']} px · tutupan maks {d['maksTutupanPct']} % → {'LULUS' if ok else 'GAGAL'}")
    for p in d['pose']: L.append(f"   {p['pose']:<8} jarak {p['jarakPx']:>4} px · kotak {p['kotakTengahPx']:>5} px · tutupan {p['tutupanPct']} %")
open(OUT, 'w').write('\n'.join(L) + '\n'); print('\n'.join(L[4:]))
