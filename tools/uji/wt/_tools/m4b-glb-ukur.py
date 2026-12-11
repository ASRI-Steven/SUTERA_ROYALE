"""m4b-glb-ukur.py — alat uji Senjata M4b (agen senjata-m4, 26 Nov). python3 murni, tanpa Blender.

  python3 m4b-glb-ukur.py <weapons.glb> [--ref <weapons.glb pembanding>] [--json hasil.json] [--nodes pdw_lod1,…]

Membaca potongan JSON GLB: per node mesh = segitiga (jumlah indeks / 3), byte Draco (bufferView
KHR_draco_mesh_compression, atau byte accessor bila tanpa Draco), B/segitiga, bbox (min/max accessor POSITION + translasi
node). Total per kelompok: LOD0 senjata (<jenis>, _mag, bagian bergerak, _buis_*), LOD1 (<jenis>_lod1), LOD2 (<jenis>_lod2),
optik, tangan, granat, lain-lain. Dengan --ref: node yang hilang, dan node LOD0 yang segitiganya berubah > 1 % atau bbox-nya
bergeser > 0,5 mm (kriteria L2 rancangan 2026-11-26 senjata-m4bc §4).
"""
import json
import os
import re
import struct
import sys

KINDS = ['pistol', 'smg', 'ar', 'shotgun', 'dmr', 'sniper', 'lmg', 'revolver', 'burst', 'pdw', 'dbs']
PARTS = {'shotgun_pump': 'shotgun', 'dmr_bolt': 'dmr', 'sniper_bolt': 'sniper', 'revolver_cyl': 'revolver', 'dbs_brk': 'dbs'}


def read_glb(path):
    b = open(path, 'rb').read()
    magic, ver, total = struct.unpack_from('<III', b, 0)
    assert magic == 0x46546C67, 'bukan GLB'
    clen, ctype = struct.unpack_from('<II', b, 12)
    J = json.loads(b[20:20 + clen].decode('utf8'))
    return J, len(b), clen


def group_of(name):
    if re.search(r'_lod1$', name):
        k = name[:-5]
        return 'LOD1' if k in KINDS else 'optik' if k.startswith('opt_') else 'granat' if k in ('frag', 'smoke') else 'lain'
    if re.search(r'_lod2$', name):
        return 'LOD2'
    if name.startswith('fp_'):
        return 'tangan'
    if name.startswith('opt_'):
        return 'optik'
    if name in ('frag', 'smoke'):
        return 'granat'
    base = PARTS.get(name) or name.split('_')[0]
    if base in KINDS:
        return 'LOD0'
    return 'lain'


def measure(path):
    J, size, jlen = read_glb(path)
    acc, bvs = J.get('accessors', []), J.get('bufferViews', [])
    out = {}
    for n in J.get('nodes', []):
        if 'mesh' not in n:
            continue
        me = J['meshes'][n['mesh']]
        tris, byt = 0, 0
        lo, hi = [1e9] * 3, [-1e9] * 3
        t = n.get('translation', [0, 0, 0])
        for p in me['primitives']:
            ia = p.get('indices')
            cnt = acc[ia]['count'] if ia is not None else acc[p['attributes']['POSITION']]['count']
            tris += cnt // 3
            dr = (p.get('extensions') or {}).get('KHR_draco_mesh_compression')
            if dr:
                byt += bvs[dr['bufferView']]['byteLength']
            else:
                for a in list(p['attributes'].values()) + ([ia] if ia is not None else []):
                    bv = acc[a].get('bufferView')
                    if bv is not None:
                        byt += bvs[bv]['byteLength']
            pa = acc[p['attributes']['POSITION']]
            if 'min' in pa:
                for i in range(3):
                    lo[i] = min(lo[i], pa['min'][i] + t[i])
                    hi[i] = max(hi[i], pa['max'][i] + t[i])
        out[n['name']] = dict(tris=tris, bytes=byt, bbox=[lo, hi], verts=sum(acc[p['attributes']['POSITION']]['count'] for p in me['primitives']))
    names = [n['name'] for n in J.get('nodes', [])]
    return dict(path=path, size=size, json=jlen, nodes=out, names=names)


def kb(x):
    return '%.1f' % (x / 1000)


def main():
    a = sys.argv[1:]
    glb = a[0]
    ref = a[a.index('--ref') + 1] if '--ref' in a else None
    jout = a[a.index('--json') + 1] if '--json' in a else None
    M = measure(glb)
    N = M['nodes']
    G = {}
    for nm, r in N.items():
        g = group_of(nm)
        s = G.setdefault(g, [0, 0, 0])
        s[0] += r['tris']
        s[1] += r['bytes']
        s[2] += 1
    print('GLB %s: %d byte (%.3f MB), JSON %d byte, mesh %d byte' % (glb, M['size'], M['size'] / 1e6, M['json'], sum(r['bytes'] for r in N.values())))
    print('%-8s %6s %9s %8s' % ('kelompok', 'node', 'segitiga', 'KB'))
    for g in ('LOD0', 'LOD1', 'LOD2', 'optik', 'tangan', 'granat', 'lain'):
        if g in G:
            print('%-8s %6d %9d %8s' % (g, G[g][2], G[g][0], kb(G[g][1])))
    print('\nper senjata: LOD0 (badan+bagian) | LOD1 tris / KB / B/tri / verteks | LOD2 tris / KB / B/tri / verteks')
    rows = []
    for k in KINDS:
        l0t = sum(r['tris'] for nm, r in N.items() if group_of(nm) == 'LOD0' and (nm == k or nm.startswith(k + '_') or PARTS.get(nm) == k))
        l0b = sum(r['bytes'] for nm, r in N.items() if group_of(nm) == 'LOD0' and (nm == k or nm.startswith(k + '_') or PARTS.get(nm) == k))
        L1, L2 = N.get(k + '_lod1'), N.get(k + '_lod2')
        f = lambda L: ('%5d %6s %5.1f %6d' % (L['tris'], kb(L['bytes']), L['bytes'] / max(1, L['tris']), L['verts'])) if L else '    -      -     -      -'
        print('%-9s %6d %7s | %s | %s' % (k, l0t, kb(l0b), f(L1), f(L2)))
        rows.append(dict(kind=k, lod0=dict(tris=l0t, bytes=l0b), lod1=L1 and dict(tris=L1['tris'], bytes=L1['bytes'], verts=L1['verts']),
                         lod2=L2 and dict(tris=L2['tris'], bytes=L2['bytes'], verts=L2['verts'])))
    res = dict(glb=glb, size=M['size'], json=M['json'], groups=G, kinds=rows)
    if ref:
        R = measure(ref)
        miss = [n for n in R['names'] if n not in M['names']]
        new = [n for n in M['names'] if n not in R['names']]
        bad = []
        for nm, r0 in R['nodes'].items():
            if group_of(nm) != 'LOD0' or nm not in N:
                continue
            r1 = N[nm]
            dt = abs(r1['tris'] - r0['tris']) / max(1, r0['tris'])
            db = max(abs(r1['bbox'][i][j] - r0['bbox'][i][j]) for i in range(2) for j in range(3))
            if dt > 0.01 or db > 0.0005:
                bad.append('%s tris %d→%d (%.2f %%) bbox Δmaks %.2f mm' % (nm, r0['tris'], r1['tris'], 100 * dt, db * 1000))
        print('\nbanding dengan %s (%d byte → %d byte, %+d)' % (ref, R['size'], M['size'], M['size'] - R['size']))
        print('  node pembanding yang hilang: %s' % (miss or 'tidak ada'))
        print('  node baru: %s' % (new or 'tidak ada'))
        print('  LOD0 berubah (>1 %% tris / >0,5 mm bbox): %s' % (bad or 'tidak ada'))
        res['ref'] = dict(path=ref, size=R['size'], missing=miss, new=new, lod0_changed=bad)
    if jout:
        with open(jout, 'w') as f:
            json.dump(res, f, indent=1)


if __name__ == '__main__':
    main()
