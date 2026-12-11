# Evaluasi cepat paket .mhclo: statistik + kecocokan di tubuh m1/f1 + render pratinjau (Workbench).
import bpy, sys, os, json, glob
import numpy as np
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]
TOOLS, MPFB, SYS, OUT = argv[0], argv[1], argv[2], argv[3]
ITEMS = argv[4:]  # folder aset
sys.path.insert(0, TOOLS)
import mhdata
mh = mhdata.MakeHuman(MPFB, SYS)
RACE = {'asian': 0.62, 'caucasian': 0.28, 'african': 0.10}
BODY = {'m1': dict(gender=1.0, age=0.5, muscle=0.66, weight=0.5, height=0.5, proportions=0.62, race=RACE),
        'f1': dict(gender=0.0, age=0.5, muscle=0.55, weight=0.42, height=0.5, proportions=0.66, race=RACE, cup=0.42, firmness=0.7)}
P = {k: mh.build(v) for k, v in BODY.items()}
def tris(faces):
    out = []
    for f in faces:
        v = f[:, 0]
        for i in range(1, len(v) - 1): out.append((v[0], v[i], v[i + 1]))
    return out
body_faces = [f for f, g in zip(mh.F, mh.G) if g == 'body']
bt = tris(body_faces)
bvh = {k: BVHTree.FromPolygons([tuple(p) for p in P[k]], bt) for k in P}
def vnorm(pos, T):
    n = np.zeros_like(pos); T = np.array(T)
    fn = np.cross(pos[T[:, 1]] - pos[T[:, 0]], pos[T[:, 2]] - pos[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
bn = {k: vnorm(P[k], bt) for k in P}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
rows = []
def add_mesh(name, pos, faces, uv, img, loc):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(p[0], -p[2], p[1]) for p in pos], [], [tuple(int(i) for i in f[:, 0]) for f in faces])
    if uv is not None and len(uv):
        ul = me.uv_layers.new(name='uv'); k = 0
        for f in faces:
            for j in range(len(f)): ul.data[k].uv = uv[f[j, 1]]; k += 1
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.location = loc
    m = bpy.data.materials.new(name); m.use_nodes = True
    if img and os.path.exists(img):
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img)
        b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    else:
        m.diffuse_color = (0.75, 0.6, 0.5, 1)
    me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return ob
x = 0.0
for it in ITEMS:
    mc = glob.glob(os.path.join(it, '*.mhclo'))
    if not mc: continue
    info = mh.read_mhclo(mc[0])
    try:
        V, UV, F, _ = mhdata.read_obj(info['obj'])
    except Exception as e:
        rows.append(dict(name=os.path.basename(it), err=str(e))); continue
    mat = mhdata.read_mhmat(info['material']) if info.get('material') and os.path.exists(info['material']) else {}
    tex = {}
    for k, v in mat.items():
        if k.endswith('Texture'):
            try:
                im = bpy.data.images.load(v); tex[k] = [os.path.basename(v), im.size[0], im.size[1], round(os.path.getsize(v) / 1024)]
            except Exception: tex[k] = [os.path.basename(v), 'MISSING']
    T = tris(F); r = dict(name=os.path.basename(it), verts=len(V), tris=len(T), quads=sum(1 for f in F if len(f) == 4), tex=tex, delete=len(info['delete']))
    for bk in P:
        pos, W = mh.fit(info, P[bk])
        if len(pos) != len(V): r['err'] = 'vert mismatch'; break
        # tembus: verteks pakaian yang berada di dalam tubuh (jarak bertanda terhadap permukaan tubuh terdekat)
        pen = 0; deep = 0.0; dmax = 0.0
        for p in pos:
            loc, nrm, idx, d = bvh[bk].find_nearest(tuple(p))
            if loc is None: continue
            s = (np.array(p) - np.array(loc)).dot(np.array(nrm))
            if s < -0.002: pen += 1; deep = max(deep, -s)
            dmax = max(dmax, d)
        r['fit_' + bk] = dict(pen_pct=round(100 * pen / len(pos), 1), deep_mm=round(deep * 1000, 1), maxgap_mm=round(dmax * 1000), h=[round(float(pos[:, 1].min()), 2), round(float(pos[:, 1].max()), 2)])
        dele = np.zeros(len(P[bk]), bool); dele[np.array(sorted(set(info['delete'])), dtype=np.int64)] = True
        bf = [f for f in body_faces if not dele[f[:, 0]].all()]
        add_mesh('b', P[bk], bf, None, None, (x, 0, 0))
        add_mesh(r['name'], pos, F, UV, mat.get('diffuseTexture'), (x, 0, 0))
        x += 1.1
    rows.append(r)
    print('ROW', json.dumps(r), flush=True)
json.dump(rows, open(os.path.join(OUT + '.json'), 'w'), indent=1)
# render: depan + belakang
n = x / 1.1
import math
def cam(name, y, rz):
    c = bpy.data.cameras.new(name); c.type = 'ORTHO'; c.ortho_scale = max(2.1, x + 0.2)
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); o.location = ((x - 1.1) / 2, y, 0.95); o.rotation_euler = (math.radians(90), 0, rz); return o
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_cavity = True; sh.show_shadows = False
sc.render.resolution_x = int(min(4000, 260 * n)); sc.render.resolution_y = int(sc.render.resolution_x * 2.1 / max(2.1, x + 0.2)); sc.render.film_transparent = False
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.25, 0.27, 0.3)
for nm, y, rz in (('front', -8, 0), ('back', 8, math.pi)):
    sc.camera = cam(nm, y, rz); sc.render.filepath = OUT + '_' + nm + '.png'; bpy.ops.render.render(write_still=True)
