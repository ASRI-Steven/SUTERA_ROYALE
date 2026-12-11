# jarak minimum antar bagian buatan (pose ikat) + kemiringan batang tongkat (PCA, derajat dari tegak di bidang punggung).
# Pakai: Blender -b --factory-startup --python jarak_glb.py -- <folder kostum> <varian,…>
import sys, json, struct, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; D, VS = a[0], a[1].split(',')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
cj = json.load(open(f'{D}/costume.json'))
PAIRS = [('tongkat_cabang', 'topi_tepi'), ('tongkat_cabang', 'topi'), ('tongkat', 'topi_tepi'), ('tongkat', 'botol'), ('tongkat', 'botol_tutup'),
         ('tongkat', 'botol_tali'), ('sling', 'botol'), ('tongkat_cabang', 'head'), ('topi_dalam', 'head'), ('setangan_segitiga', 'tongkat')]
for v in VS:
    b = open(f'{D}/{v}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n
    bl = struct.unpack('<I', b[o:o + 4])[0]; B = b[o + 8:o + 8 + bl]
    def acc(i):
        x = J['accessors'][i]; vw = J['bufferViews'][x['bufferView']]; off = vw.get('byteOffset', 0) + x.get('byteOffset', 0)
        dt = np.dtype(CT[x['componentType']]); k = NC[x['type']]; st = vw.get('byteStride', 0)
        if st and st != dt.itemsize * k:
            raw = np.frombuffer(B, dtype=np.uint8, count=st * x['count'], offset=off).reshape(x['count'], st)[:, :dt.itemsize * k]
            return np.frombuffer(raw.tobytes(), dtype=dt).reshape(x['count'], k)
        return np.frombuffer(B, dtype=dt, count=x['count'] * k, offset=off).reshape(x['count'], k)
    pr = J['meshes'][0]['primitives'][0]; P = acc(pr['attributes']['POSITION']).astype(np.float64); I = acc(pr['indices']).reshape(-1, 3)
    det = cj['variants'][v]['detail']; parts = {}; k = 0
    for nm, c in det.items(): parts[nm] = P[np.unique(I[k:k + c])]; k += c
    print(f'== {v}: bagian {len(det)} · tris {len(I)}')
    for p1, p2 in PAIRS:
        if p1 in parts and p2 in parts:
            A_, B_ = parts[p1], parts[p2]
            d = np.sqrt(((A_[:, None, :] - B_[None, :, :]) ** 2).sum(-1)); i, j = np.unravel_index(np.argmin(d), d.shape)
            print(f'   {p1:17s} × {p2:12s} min {d[i, j] * 100:5.1f} cm  di {np.round(A_[i], 3).tolist()}')
    if 'tongkat' in parts:
        q = parts['tongkat']; c = q.mean(0); u = np.linalg.svd(q - c)[2][0]; u = u if u[1] > 0 else -u
        print(f'   tongkat: sumbu {np.round(u, 3).tolist()} · miring {np.degrees(np.arctan2(abs(u[0]), u[1])):.1f}° dari tegak (bidang punggung) · y {q[:, 1].min():.3f}…{q[:, 1].max():.3f} · x {q[:, 0].min():.3f}…{q[:, 0].max():.3f}')
