# gambar tekstur sisik (dan ranting) pada kisi uv sintetis 0,15 × 0,12 m → PNG untuk dilihat (Blender python/numpy)
import sys, numpy as np, bpy
sys.path.insert(0, '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-bundel/tools/blender')
import importlib, costume_tex as TX
out = sys.argv[sys.argv.index('--') + 1]
W, H = 450, 360
u, v = np.meshgrid(np.linspace(0, 0.15, W), np.linspace(0, 0.12, H)); u = u.ravel(); v = v.ravel(); n = len(u)
ctx = dict(P=np.stack([u, v + 0.3, np.zeros(n)], 1), N=np.tile([0, 0, 1.0], (n, 1)), uv=np.stack([u, v], 1), q=np.stack([u / 0.15, v / 0.12], 1), ao=np.ones(n), arm=np.zeros(n), src=lambda nm: None)
o = TX.MATS['sisik'](ctx)
a = np.clip(o['alb'], 0, 1); s = np.where(a <= 0.0031308, 12.92 * a, 1.055 * a ** (1 / 2.4) - 0.055)
img = bpy.data.images.new('t', W, H); px = np.concatenate([s, np.ones((n, 1))], 1).astype(np.float32)
img.pixels.foreach_set(px.ravel()); img.filepath_raw = out; img.file_format = 'PNG'; img.save()
print('ok', out)
