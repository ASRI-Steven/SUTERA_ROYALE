# Banding hasil audit-pintu main vs branch: python3 audit-pintu-banding.py main.json branch.json
import json, sys
a = json.load(open(sys.argv[1])); b = json.load(open(sys.argv[2]))
pa, pb = a['per'], b['per']
reg = [k for k, v in pa.items() if not k.startswith('s') and v['c'] == 1 and pb.get(k, {}).get('c') == 0]
fix = [k for k, v in pa.items() if not k.startswith('s') and v['c'] == 0 and pb.get(k, {}).get('c') == 1]
lol_a = sum(1 for k, v in pa.items() if not k.startswith('s') and v['c'] == 1); lol_b = sum(1 for k in pa if not k.startswith('s') and pa[k]['c'] == 1 and pb.get(k, {}).get('c') == 1)
sreg = []
for k, v in pa.items():
    if k.startswith('s'):
        w = pb.get(k, [])
        for i, x in enumerate(v):
            if x == 1 and (i >= len(w) or w[i] != 1): sreg.append(f'{k}[{i}]')
sa = sum(x == 1 for k, v in pa.items() if k.startswith('s') for x in v); sb = sum(x == 1 for k, v in pb.items() if k.startswith('s') for x in v)
print(json.dumps({'celahLolosMain': lol_a, 'celahLolosMainDanBranch': lol_b, 'regresiCelah': len(reg), 'contohRegresi': reg[:20], 'membaik': len(fix), 'sekatLolosMain': sa, 'sekatLolosBranch': sb, 'regresiSekat': len(sreg), 'contohRegresiSekat': sreg[:20]}, ensure_ascii=False))
