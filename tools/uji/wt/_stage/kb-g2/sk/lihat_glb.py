# pratinjau geometri cepat (workbench, tanpa tekstur) dari GLB kostum, bagian diwarnai menurut 'detail' costume.json:
# depan, kanan, belakang, kiri, ¾ belakang, kepala dekat → PNG.  Blender -b --factory-startup --python lihat_glb.py -- <glb> <costume.json> <varian> <keluar_prefix>
import bpy, sys, math, json, struct, colorsys
import numpy as np, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
glb, cjp, var, out = a[0], a[1], a[2], a[3]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
b = open(glb, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n
bl = struct.unpack('<I', b[o:o + 4])[0]; B = b[o + 8:o + 8 + bl]
def acc(i):
    a_ = J['accessors'][i]; v = J['bufferViews'][a_['bufferView']]; off = v.get('byteOffset', 0) + a_.get('byteOffset', 0)
    dt = np.dtype(CT[a_['componentType']]); k = NC[a_['type']]; st = v.get('byteStride', 0)
    if st and st != dt.itemsize * k:
        raw = np.frombuffer(B, dtype=np.uint8, count=st * a_['count'], offset=off).reshape(a_['count'], st)[:, :dt.itemsize * k]
        return np.frombuffer(raw.tobytes(), dtype=dt).reshape(a_['count'], k)
    return np.frombuffer(B, dtype=dt, count=a_['count'] * k, offset=off).reshape(a_['count'], k)
pr = J['meshes'][0]['primitives'][0]
P = acc(pr['attributes']['POSITION']).astype(np.float64); I = acc(pr['indices']).reshape(-1, 3)
det = json.load(open(cjp))['variants'][var]['detail']
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('k'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [tuple(int(i) for i in t) for t in I])
ob = bpy.data.objects.new('k', me); bpy.context.scene.collection.objects.link(ob)
names = list(det.keys()); mi = np.zeros(len(I), dtype=np.int64); k = 0
for j, (nm, cnt) in enumerate(det.items()):
    mi[k:k + cnt] = j; k += cnt
for j, nm in enumerate(names):
    m = bpy.data.materials.new(nm)
    if nm in ('head', 'hand'):
        c = (0.78, 0.55, 0.42)
    else:
        h = (j * 0.61803) % 1.0; c = colorsys.hsv_to_rgb(h, 0.45, 0.85)
    m.diffuse_color = (*c, 1.0); me.materials.append(m)
me.polygons.foreach_set('material_index', mi.astype(np.int32))
for pl in me.polygons:
    pl.use_smooth = True
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_cavity = True; sc.display.shading.show_shadows = False
w = bpy.data.worlds.new('w'); sc.world = w
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
def shot(name, loc, tgt, ortho=None, res=(420, 760)):
    sc.render.resolution_x, sc.render.resolution_y = res
    co.location = loc
    co.rotation_euler = mathutils.Vector([tgt[i] - loc[i] for i in range(3)]).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cam.type = 'ORTHO'; cam.ortho_scale = ortho
    else:
        cam.type = 'PERSP'; cam.lens = 50
    sc.render.filepath = f'{out}_{name}.png'; bpy.ops.render.render(write_still=True)
shot('depan', (0, 6, 1.0), (0, 0, 1.0), 2.15)
shot('kanan', (-6, 0, 1.0), (0, 0, 1.0), 2.15)
shot('belakang', (0, -6, 1.0), (0, 0, 1.0), 2.15)
shot('kiri', (6, 0, 1.0), (0, 0, 1.0), 2.15)
shot('bel34', (2.4, -3.0, 1.6), (0, 0, 1.15), None)
shot('kepala', (0.55, 0.85, 1.78), (0, 0, 1.7), None, (500, 500))
shot('kepalaBel', (-0.55, -0.85, 1.75), (0, 0, 1.62), None, (500, 500))
# G2c: tengkuk dari belakang-bawah & datar (celah topi ↔ kepala tanpa penutup tengkuk); glTF −z = punggung → Blender +y
shot('tengkukBawah', (0.18, 0.72, 1.48), (0, 0, 1.70), None, (500, 500))
shot('tengkukDatar', (0.0, 0.95, 1.70), (0, 0, 1.68), None, (500, 500))
