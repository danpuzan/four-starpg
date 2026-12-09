# Turns Dan's AI-generated smoke boss (Hunyuan 3D Studio export) into a game-ready rigged model:
# cut at the waist (the legs become live smoke in the game), slimmed down, skinned to a simple skeleton,
# textures shrunk to 2K JPEG. Usage:
#   blender -b --factory-startup -P tools/blender/smokeboss.py -- <in.glb> <out.glb> [faces]
import bpy, bmesh, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = args[0], args[1]
FACES = int(args[2]) if len(args) > 2 else 70000
CUT = 0.30          # waist height in the source's units (head top is at 0.906)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC, merge_vertices=True)   # glTF splits vertices at UV seams; rejoin so the mesh is one piece
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# 1) slim down first (cheaper to cut and skin), keeping the UVs so the texture still fits
dec = ob.modifiers.new('dec', 'DECIMATE')
dec.ratio = min(1.0, FACES / len(ob.data.polygons))
bpy.ops.object.modifier_apply(modifier=dec.name)

# 2) cut at the waist: everything below goes (the smoke base, the legs); then drop the tiny smoke crumbs left near the cut
bm = bmesh.new()
bm.from_mesh(ob.data)
geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, CUT), plane_no=(0, 0, 1), clear_inner=True)
seen = set()
for v in bm.verts:
    if v in seen:
        continue
    island, stack = [], [v]
    seen.add(v)
    while stack:
        a = stack.pop()
        island.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen:
                seen.add(b)
                stack.append(b)
    if len(island) < 150 and max(a.co.z for a in island) < CUT + 0.1:   # only smoke crumbs near the cut, never spikes or teeth
        bmesh.ops.delete(bm, geom=island, context='VERTS')
bm.to_mesh(ob.data)
bm.free()
print('FACES after cut', len(ob.data.polygons))

# 3) skeleton, measured off the model (Blender Z up; the face points toward -X/-Y)
J = {
    'hips': (0.13, 0.0, 0.30), 'spine': (0.13, 0.0, 0.46), 'chest': (0.10, 0.0, 0.60), 'upper': (0.05, -0.02, 0.70),
    'neck': (-0.06, -0.09, 0.75), 'head': (-0.18, -0.18, 0.88),
    'f_sh': (0.16, -0.10, 0.72), 'f_el': (0.27, -0.14, 0.60), 'f_ha': (0.03, -0.21, 0.45), 'f_end': (-0.05, -0.23, 0.40),
    'f_tip': (-0.15, -0.20, 0.33),
    'b_sh': (0.02, 0.15, 0.72), 'b_el': (-0.02, 0.25, 0.58), 'b_ha': (-0.05, 0.26, 0.40), 'b_end': (-0.05, 0.27, 0.33),
}
BONES = [  # name, head, tail, parent
    ('hips', 'hips', 'spine', None), ('spine', 'spine', 'chest', 'hips'), ('chest', 'chest', 'upper', 'spine'),
    ('neck', 'upper', 'neck', 'chest'), ('head', 'neck', 'head', 'neck'),
    ('f_clav', 'upper', 'f_sh', 'chest'), ('f_arm', 'f_sh', 'f_el', 'f_clav'), ('f_fore', 'f_el', 'f_ha', 'f_arm'), ('f_hand', 'f_ha', 'f_end', 'f_fore'), ('f_blade', 'f_end', 'f_tip', 'f_hand'),
    ('b_clav', 'upper', 'b_sh', 'chest'), ('b_arm', 'b_sh', 'b_el', 'b_clav'), ('b_fore', 'b_el', 'b_ha', 'b_arm'), ('b_hand', 'b_ha', 'b_end', 'b_fore'),
]
arm = bpy.data.armatures.new('rig')
rig = bpy.data.objects.new('rig', arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for name, h, t, parent in BONES:
    b = arm.edit_bones.new(name)
    b.head, b.tail = Vector(J[h]), Vector(J[t])
    if parent:
        b.parent = arm.edit_bones[parent]
        b.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')

# 4) skin: bone-heat weights are solved on a light copy (the solver gives up on dense AI meshes), then copied
# onto the real mesh from the nearest surface; if even that fails, fall back to distance weights
proxy = ob.copy()
proxy.data = ob.data.copy()
bpy.context.scene.collection.objects.link(proxy)
pd = proxy.modifiers.new('dec', 'DECIMATE')
pd.ratio = min(1.0, 20000 / len(proxy.data.polygons))
bpy.context.view_layer.objects.active = proxy
bpy.ops.object.select_all(action='DESELECT')
proxy.select_set(True)
bpy.ops.object.modifier_apply(modifier=pd.name)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_NAME')   # empty groups, one per bone
dt = ob.modifiers.new('dt', 'DATA_TRANSFER')
dt.object = proxy
dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'
dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = ob
bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True)
bpy.ops.object.modifier_move_to_index(modifier=dt.name, index=0)
bpy.ops.object.modifier_apply(modifier=dt.name)
bpy.data.objects.remove(proxy)
def seg_d(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length
segs = [(n, Vector(J[h]), Vector(J[t])) for n, h, t, _ in BONES]
def distance_weights(verts):
    groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n, _, _, _ in BONES}
    for v in verts:
        for g in v.groups:
            ob.vertex_groups[g.group].remove([v.index])
        ds = sorted((seg_d(v.co, a, b), n) for n, a, b in segs)[:3]
        ws = [(1.0 / max(d, 0.004) ** 4, n) for d, n in ds]
        s = sum(w for w, _ in ws)
        for w, n in ws:
            groups[n].add([v.index], w / s, 'REPLACE')
unweighted = [v for v in ob.data.vertices if not v.groups or sum(g.weight for g in v.groups) < 1e-4]
print('UNWEIGHTED', len(unweighted), 'of', len(ob.data.vertices))
if len(unweighted) > len(ob.data.vertices) * 0.02:
    distance_weights(ob.data.vertices)
    print('used distance weights')
else:
    distance_weights(unweighted)   # a few loose bits the copy missed: give them to the nearest bone

# 5) the normal map was baked for the dense original; on the slimmed mesh it draws dark streaks, so unhook it
for m in bpy.data.materials:
    if m.node_tree:
        for n in [n for n in m.node_tree.nodes if n.type == 'NORMAL_MAP']:
            for l in list(n.outputs[0].links):
                m.node_tree.links.remove(l)
# textures down to 2K, then export (JPEG keeps the file small for the web)
for img in bpy.data.images:
    if img.size[0] > 2048:
        img.scale(2048, 2048)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=85, export_animations=False, export_skins=True)
print('DONE', OUT)
