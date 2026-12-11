# ringkas baris §4 (tabel revisi + keputusan G1c (a)(c)(d)) dari JSON uji Zirah Gebyok: python3 nilai-ranger.py <sufiks> "<varian…>"
import json, os, sys, glob
U = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-04/kostum-bundel/uji'; N = 'gebyok'
SUF, VS = sys.argv[1], sys.argv[2].split()
J = lambda f: json.load(open(f)) if os.path.exists(f) else None
ok = lambda b: '✓' if b else '✗'
print(f'BARIS §4 — char_gebyok, build {SUF}')
for v in VS:
    for tag, f in (('hijauDekat', 'dekat'), ('hijau', 'badan'), ('hijauLobi', 'lobi')):
        a, b = J(f'{U}/{N}-{tag}-{v}-{SUF}.json'), J(f'{U}/{N}-{tag}2-{v}-{SUF}.json')
        if a: print(f'  hijau {f:5} {v}: ketat total {a.get("total")} maks {a.get("maksPx", "")} gugus {a.get("maksGugus", "")}' + (f' → +pergelangan total {b.get("total")}' if b else ''))
t = J(f'{U}/{N}-tembus-{SUF}.json')
if t:
    C = t['cols']; r = [x for x in t['rows'] if x[0] == N]
    lob = [x for x in r if x[2] in ('lobi',)]
    print('  tembus baris', len(r), 'maks', max(x[4] for x in r) if r else None)
for v in VS:
    for k, lim in (('bolong', None), ('kapsul', None), ('regang', None), ('kamera', None), ('gerak', None)):
        d = J(f'{U}/{N}-{k}-{v}-{SUF}.json')
        if not d: continue
        if k == 'bolong': print(f'  bolong {v}: total {d.get("total")} maks {d.get("maks")} (m1 ≤ 1.439, f1 ≤ 1.576)')
        if k == 'kapsul': print(f'  kapsul {v}: ' + ' · '.join(f'{g} {o["maksCm"]} ({o["at"]})' for g, o in d.get('kelompok', {}).items()) + f' · tiarap tanah {d.get("tanahTiarapCm")} (≤ 7,0 / 3,0 M / 11,5 / 2,0)')
        if k == 'regang': print(f'  regang {v}: >2,5× {d.get("gt25NonPegas")} · >1,8× {d.get("gt18NonPegasPct")} % (m1 ≤ 218 & 4,17 · f1 ≤ 237 & 3,71)')
        if k == 'kamera': print(f'  kamera {v}: jarak {d.get("minJarakPx")} · kotak {d.get("maksKotakPx")} · tutupan {d.get("maksTutupanPct")} % (m1 ≥ 38/≤ 2.051 · f1 ≥ 37/≤ 2.007 · ≤ 3,97)')
        if k == 'gerak':
            try:
                r = {x['sc']: x for x in d['res']}
                print(f'  gerak {v}: NaN {any(x["nan"] for x in d["res"])} ruas {max(x["lenDevPct"] for x in d["res"])} % getar {r["diam"].get("jitterMm")} tenang {r["lari"].get("settleS")} kedip {r["lari"].get("flickPerS")} lag {max(x["lagCm"] for x in d["res"])} tembus {max(x["penMaxPct"] for x in d["res"])} %')
            except Exception as e: print(f'  gerak {v}: rantai {d.get("chains")} (tanpa pegas: {type(e).__name__})')
    for nm in ('panel_gebyok,panel_gebyok_lis',):
        tp = J(f'{U}/{N}-tempel-{nm}-{v}-{SUF}.json')
        if tp and tp.get('rest'):
            P = [k for k in tp if k not in ('back', 'tris', 'rest')]
            print(f'  tempel {nm} {v}: diam {tp["rest"]["medCm"]}/{tp["rest"]["p95Cm"]} · semua min {min(tp[k]["minCm"] for k in P if tp[k])} p95 {max(tp[k]["p95Cm"] for k in P if tp[k])}' + (' (info; syarat min ≥ −0,3)' if nm == 'piring' else ' (≤ 0,8/1,5 · ≥ −0,3/≤ 2,0)'))
    ta = J(f'{U}/{N}-tempelacuan-{v}-{SUF}.json')
    if ta and ta.get('rest'):
        P = [k for k in ta if isinstance(ta[k], dict) and 'minCm' in ta[k] and k != 'rest']
        print(f'  tempel acuan tegak {v}: diam {ta["rest"]["medCm"]}/{ta["rest"]["p95Cm"]} · semua min {min(ta[k]["minCm"] for k in P)} p95 {max(ta[k]["p95Cm"] for k in P)} · tanpa acuan {ta["rest"]["nAcuanKosong"]}–{max(ta[k]["nAcuanKosong"] for k in P)}/{ta["back"]} (≤ 0,8/1,5 · ≥ −0,3/≤ 2,0)')
