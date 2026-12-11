# uji cepat fungsi bahan baru (sisik, ranting) dengan ctx sintetis — Blender python (numpy)
import sys, numpy as np
sys.path.insert(0, '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/tools/blender')
import costume_tex as TX
n = 20000
rs = np.random.RandomState(1)
u = rs.uniform(0, 0.25, n); v = rs.uniform(0, 0.15, n)
ctx = dict(P=np.stack([u, v + 0.3, np.zeros(n)], 1), N=np.tile([0, 0, 1.0], (n, 1)), uv=np.stack([u, v], 1), q=np.stack([u / 0.25, v / 0.15], 1), ao=np.ones(n), arm=np.zeros(n), src=lambda nm: None)
for nm, kw in (('sisik', dict(col='#8f9470', col2='#6f7652', kuning='#d8c23a', tepi='#4a3020')), ('ranting', dict(col='#b08a55', kulit='#6b4a2c', buku='#4a3220'))):
    o = TX.MATS[nm](ctx, **kw)
    a = o['alb']; lum = a @ np.array([0.2126, 0.7152, 0.0722])
    print(nm, a.shape, 'alb min/med/max', np.round(a.min(0), 3), np.round(np.median(a, 0), 3), np.round(a.max(0), 3), 'rough', round(float(o['rough'].mean()), 3), 'h', None if o.get('h') is None else round(float(np.abs(o['h']).max()), 5),
          'lum p10/p50/p90', np.round(np.percentile(lum, [10, 50, 90]), 4))
