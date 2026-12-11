# ukur amplop dari GLB kostum (Blender python/numpy): per varian & bagian → kotak batas, pusat; E2 puncak, E6 tepi topi dari sumbu kepala,
# E7 pusat botol, E1 (Y 1,35–2,0 → X ≥ −0,34), E3 (Z ≥ −0,38). Pakai: Blender -b --factory-startup --python ukur_glb.py -- <folder kostum> <varian,…>
import sys, json, struct, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; D, VS = a[0], a[1].split(',')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
cj = json.load(open(f'{D}/costume.json'))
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
    bl_names = list(det.keys())[list(det.keys()).index('eye') + 1:]
    BL = np.concatenate([parts[nm] for nm in bl_names])
    head = parts['head']; hy = head[:, 1].max()
    print(f'== {v}: puncak semua {P[:, 1].max():.3f} (E2 ≤ 2,02) · bagian buatan: X min {BL[:, 0].min():.3f} · Z min {BL[:, 2].min():.3f} (E3 ≥ −0,38) · |X| maks {np.abs(BL[:, 0]).max():.3f}')
    e1 = BL[(BL[:, 1] > 1.35) & (BL[:, 1] < 2.0)]; print(f'   E1: Y 1,35–2,0 → X min {e1[:, 0].min():.3f} (≥ −0,34)')
    for nm in ('topi_tepi', 'botol', 'botol_tutup', 'tongkat', 'tongkat_cabang', 'penutup_tengkuk', 'setangan_segitiga'):
        if nm in parts:
            q = parts[nm]; c = q.mean(axis=0)
            print(f'   {nm:18s} x {q[:, 0].min():.3f}…{q[:, 0].max():.3f} y {q[:, 1].min():.3f}…{q[:, 1].max():.3f} z {q[:, 2].min():.3f}…{q[:, 2].max():.3f} · pusat {np.round(c, 3).tolist()}')
    if 'topi_tepi' in parts:
        cr = head[head[:, 1] > hy - 0.10]; zc = 0.5 * (cr[:, 2].min() + cr[:, 2].max())
        q = parts['topi_tepi']; print(f'   E6 tepi topi maks {np.hypot(q[:, 0], q[:, 2] - zc).max():.3f} m dari sumbu kepala (≤ 0,22)')
