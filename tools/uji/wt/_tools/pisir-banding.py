"""pisir-banding.py — alat uji Senjata M4 hotfix pisir (agen senjata-m4): bandingkan dua keluaran pisir-ukur.py (--out).
  python3 pisir-banding.py <sebelum.json> <sesudah.json>
Cetak: node hilang/baru, node mesh yang segitiganya berubah > 1 % atau bbox bergeser > 0,5 mm (K8), dan tabel K1–K6
berdampingan."""
import json
import sys

A, B = (json.load(open(p)) for p in sys.argv[1:3])
na, nb = A['nodes'], B['nodes']
print('versi', A.get('version'), '→', B.get('version'))
hil = sorted(set(na) - set(nb))
bar = sorted(set(nb) - set(na))
print('node hilang:', hil or '-')
print('node baru  :', bar or '-')
optbuis = lambda n: n.startswith('opt_') or n.endswith('_buis_up') or n.endswith('_buis_dn')
ubah = []
for n in sorted(set(na) & set(nb)):
    a, b = na[n], nb[n]
    if a['type'] != 'mesh':
        dl = max(abs(x - y) for x, y in zip(a['loc'], b['loc']))
        if dl > 1e-5:
            ubah.append((n, 'titik bergeser %.2f mm' % (dl * 1000), optbuis(n)))
        continue
    dt = (b['tris'] - a['tris']) / max(1, a['tris'])
    db = max(max(abs(x - y) for x, y in zip(a['lo'], b['lo'])), max(abs(x - y) for x, y in zip(a['hi'], b['hi'])))
    if abs(dt) > 0.01 or db > 0.0005 or a['tris'] != b['tris']:
        ubah.append((n, 'tris %d → %d (%+.2f %%), bbox maks Δ %.2f mm' % (a['tris'], b['tris'], dt * 100, db * 1000), optbuis(n),
                     abs(dt) > 0.01 or db > 0.0005))
print('node berubah (optik/BUIS ditandai *, melewati batas K8 ditandai !):')
for u in ubah:
    print('  %s%s %-22s %s' % ('*' if u[2] else ' ', '!' if (len(u) > 3 and u[3]) else ' ', u[0], u[1]))
print()
keys = [('K1_center_hit', 'K1 kena'), ('K2_up1_pct', 'K2<1°'), ('K2_up2_pct', 'K2<2°'), ('K3_front_above_samples', 'K3 dpn↑'),
        ('K3_post_deg', 'K3 tiang°'), ('K4_25_up_vis', '25m atas'), ('K4_25_head_vis', '25m kpl'), ('K4_50_up_vis', '50m atas'),
        ('K4_50_head_vis', '50m kpl'), ('K5_r25_pct', 'K5'), ('K6_screen_pct', 'K6 %')]
print('%-9s ' % 'senjata' + ' '.join('%-15s' % h for _, h in keys))
for k in A['kinds']:
    a, b = A['kinds'][k], B['kinds'].get(k, {})
    f = lambda v: '-' if v is None else ('ya' if v is True else 'tidak' if v is False else ('%g' % v))
    print('%-9s ' % a['name'] + ' '.join('%-15s' % ('%s→%s' % (f(a.get(c)), f(b.get(c)))) for c, _ in keys))
