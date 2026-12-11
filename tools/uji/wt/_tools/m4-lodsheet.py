"""m4-lodsheet.py — alat uji Senjata M4a (agen senjata-m4): render LOD0 | LOD1 | LOD2 tampak samping & 3/4 dari weapons.glb.

  taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P m4-lodsheet.py -t 2 -- \
      --glb <weapons.glb> --out <folder> [--kinds pdw,burst,lmg] [--tag nama]

Cycles CPU 2 thread, 16 sampel + denoise, 640×300. LOD0 = node <jenis> + _mag + bagian bergerak + BUIS tegak (atau optik
bawaan di <jenis>_optic); LOD1/LOD2 = <jenis>_lod1/_lod2 dengan warna verteks. Berkas: <out>/<jenis>_lod<n>_<samping|34>.png
"""
import bpy
import math
import os
import re
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def opt(name, default=None):
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith('--') else True
    return default


GLB, OUT = opt('--glb'), opt('--out')
KINDS = opt('--kinds', 'pdw,burst,lmg').split(',')
TAG = opt('--tag', '')
OPTIC_DEFAULT = {'ar': 'rds', 'burst': 'holo'}
D2R = math.pi / 180
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
base = lambda n: re.sub(r'\.\d{3}$', '', n)
OB = {base(o.name): o for o in bpy.data.objects}
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
scn.cycles.device = 'CPU'
scn.render.threads_mode = 'FIXED'
scn.render.threads = 2
scn.cycles.samples = 16
scn.cycles.use_denoising = True
scn.render.resolution_x, scn.render.resolution_y = 640, 300
scn.render.image_settings.file_format = 'PNG'
try:
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.44, 0.48, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
scn.world = w


def area(name, loc, power, size=1.2, col=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy, ld.size, ld.color = power, size, col
    ob = bpy.data.objects.new(name, ld)
    scn.collection.objects.link(ob)
    ob.location = Vector(loc)
    ob.rotation_euler = (Vector((0, 0.25, 0.08)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


area('key', (0.9, -1.2, 1.1), 60, 1.2, (1, 0.97, 0.92))
area('fill', (-1.2, -0.3, 0.5), 22, 1.2, (0.85, 0.9, 1.0))
area('rim', (-0.4, 1.4, 0.9), 40, 1.0)
vc = bpy.data.materials.new('vc')
vc.use_nodes = True
nt = vc.node_tree
bsdf = nt.nodes['Principled BSDF']
attr = nt.nodes.new('ShaderNodeVertexColor')
nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.48
bsdf.inputs['Metallic'].default_value = 0.35
for n, o in OB.items():
    if o.type == 'MESH' and re.search(r'_lod\d$', n):
        o.data.materials.clear()
        o.data.materials.append(vc)
        if o.data.color_attributes:
            attr.layer_name = o.data.color_attributes[0].name
cd = bpy.data.cameras.new('cam')
cd.lens = 80
cd.sensor_width = 36
cam = bpy.data.objects.new('cam', cd)
scn.collection.objects.link(cam)
scn.camera = cam


def shot(show, path, az, el):
    names = {o.name for o in show}
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_render = o.name not in names
    bpy.context.view_layer.update()
    a, e = az * D2R, el * D2R
    fw = Vector((-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), -math.sin(e)))
    rt = fw.cross(Vector((0, 0, 1))).normalized()
    up = rt.cross(fw)
    pts = [o.matrix_world @ v.co for o in show for v in o.data.vertices]
    us, vs, ws = [p.dot(rt) for p in pts], [p.dot(up) for p in pts], [p.dot(fw) for p in pts]
    c = rt * ((min(us) + max(us)) / 2) + up * ((min(vs) + max(vs)) / 2) + fw * ((min(ws) + max(ws)) / 2)
    asp = scn.render.resolution_x / scn.render.resolution_y
    half = max((max(us) - min(us)) / 2, (max(vs) - min(vs)) / 2 * asp) * 1.08
    dist = half / (18 / cd.lens) + (max(ws) - min(ws)) / 2
    cam.location = c - fw * dist
    cam.rotation_euler = fw.to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)


for kind in KINDS:
    oid = OPTIC_DEFAULT.get(kind)
    lod0 = [o for n, o in OB.items() if o.type == 'MESH' and (n == kind or n.startswith(kind + '_')) and not re.search(r'_lod\d$', n)
            and not n.endswith('_buis_dn') and not (oid and n.endswith('_buis_up'))]
    if oid and kind + '_optic' in OB:
        mp = OB[kind + '_optic'].matrix_world.translation
        for n in ('opt_' + oid, 'opt_' + oid + '_ring'):
            if n in OB:
                OB[n].location = mp
                lod0.append(OB[n])
    sets = [('lod0', lod0)] + [('lod%d' % i, [OB[kind + '_lod%d' % i]]) for i in (1, 2) if kind + '_lod%d' % i in OB]
    for tag, show in sets:
        for vn, az, el in (('samping', 90, 2), ('34', 142, 16)):
            shot(show, os.path.join(OUT, '%s%s_%s_%s.png' % (TAG, kind, tag, vn)), az, el)
    print('[lodsheet]', kind, [t for t, _ in sets], flush=True)
