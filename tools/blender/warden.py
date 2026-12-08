# The Hollow Warden, built in Blender from Dan's ink drawing (run headless):
#   blender -b -P tools/blender/warden.py -- <out_dir> [ink|lit|both] [export.glb]
# Body: blended metaball muscle masses (with negative balls carving the grooves between muscles), voxel-remeshed and
# smoothed into one organic surface. Mask, horns, spikes, rock growths and the ragged loincloth are separate pieces.
# Two looks: 'ink' = Dan's graphic style (paper background, flat fills, hard black shadow, ink contour lines via
# Freestyle); 'lit' = a moonlit, fully shaded render.
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('.')
LOOK = argv[1] if len(argv) > 1 else 'both'
GLB = argv[2] if len(argv) > 2 else None
random.seed(7)

# ---------- clean scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection

def link(obj):
    col.objects.link(obj)
    return obj

# ---------- body: metaball muscle masses (Blender is Z-up; the Warden faces -Y) ----------
mb = bpy.data.metaballs.new('WardenBody')
mb.resolution = 0.045
mb.render_resolution = 0.045
mb.threshold = 0.6

def ball(co, r, scale=(1, 1, 1), neg=False, stiff=2.0, rot=None):
    e = mb.elements.new(type='ELLIPSOID')
    e.co = co
    e.radius = r
    e.size_x, e.size_y, e.size_z = scale
    e.use_negative = neg
    e.stiffness = stiff
    if rot:
        e.rotation = rot
    return e

def chain(a, b, r0, r1, n=6, scale=(1, 1, 1)):
    a, b = Vector(a), Vector(b)
    for i in range(n):
        t = i / (n - 1)
        ball(a.lerp(b, t), r0 + (r1 - r0) * t, scale)

for s in (-1, 1):
    # legs: a deep squat, knees forward and out, like the drawing
    chain((s * 0.45, -0.02, 1.62), (s * 0.78, -0.58, 1.02), 0.46, 0.34)       # thigh
    ball((s * 0.6, -0.28, 1.35), 0.36, (1, 1.15, 1))                            # quad mass
    ball((s * 0.8, -0.68, 1.0), 0.24)                                            # knee
    chain((s * 0.78, -0.58, 0.98), (s * 0.66, -0.3, 0.22), 0.3, 0.19)          # shin
    ball((s * 0.72, -0.36, 0.7), 0.25, (1, 1, 1.3))                              # calf
    ball((s * 0.66, -0.55, 0.11), 0.2, (1.05, 1.9, 0.6))                         # foot
    for t in range(4):
        ball((s * (0.56 + t * 0.07), -0.92, 0.08), 0.07, (1, 1.2, 0.8))          # toes
    # arms: big shoulders, arms hanging, forearms swelling into huge fists (the drawing's signature)
    ball((s * 1.02, -0.02, 3.05), 0.47)                                          # deltoid
    chain((s * 1.08, 0.0, 2.9), (s * 1.18, -0.06, 2.05), 0.36, 0.31)           # upper arm
    ball((s * 1.05, -0.24, 2.5), 0.27, (1, 1, 1.35))                             # biceps
    ball((s * 1.25, 0.12, 2.5), 0.25, (1, 1, 1.35))                              # triceps
    chain((s * 1.2, -0.08, 1.95), (s * 1.27, -0.26, 1.0), 0.36, 0.44)          # forearm
    ball((s * 1.3, -0.3, 1.45), 0.34, (1, 1, 1.3))                               # forearm bulk
    ball((s * 1.27, -0.32, 0.72), 0.32, (1, 1.15, 1.05))                         # fist
    for t in range(4):
        ball((s * (1.15 + t * 0.08), -0.62, 0.66), 0.08)                         # knuckles

# pelvis, belly, ribcage, chest, the hunched back and short neck
ball((0, 0.02, 1.78), 0.56, (1.35, 0.95, 0.8))
ball((0, -0.12, 2.2), 0.5, (1.1, 0.85, 1.0))
ball((0, 0.02, 2.72), 0.66, (1.5, 1.0, 1.0))
for s in (-1, 1):
    ball((s * 0.4, -0.45, 2.92), 0.4, (1.15, 0.6, 0.8))                          # pecs
    ball((s * 0.68, -0.15, 2.45), 0.32, (0.8, 1, 1.3))                           # lats / serratus
ball((0, 0.2, 3.22), 0.6, (1.7, 1.05, 0.8))                                      # trapezius hump
ball((0, -0.08, 3.38), 0.3)                                                      # neck
# abdominal blocks and the grooves between muscles (negative balls carve them in)
for row in range(3):
    for s in (-1, 1):
        ball((s * 0.17, -0.56, 2.45 - row * 0.22), 0.15, (1, 0.6, 0.8), stiff=3)
ball((0, -0.66, 2.3), 0.05, (0.35, 1, 6), neg=True, stiff=4)                     # linea alba
ball((0, -0.78, 2.98), 0.05, (0.4, 1, 2.5), neg=True, stiff=4)                   # between the pecs
for s in (-1, 1):
    ball((s * 0.42, -0.72, 2.68), 0.05, (5, 1, 0.5), neg=True, stiff=4)          # under the pecs
    ball((s * 1.12, -0.3, 2.05), 0.05, (2.5, 1, 0.6), neg=True, stiff=4)         # elbow crease

body = link(bpy.data.objects.new('WardenBody', mb))
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(body.evaluated_get(dg))
bpy.data.objects.remove(body)
body = link(bpy.data.objects.new('Warden', me))
rem = body.modifiers.new('remesh', 'REMESH')
rem.mode = 'VOXEL'
rem.voxel_size = 0.03
sm = body.modifiers.new('smooth', 'CORRECTIVE_SMOOTH')
sm.factor = 0.6
sm.iterations = 6
sm.use_only_smooth = True
# a little lumpy, stony surface
tex = bpy.data.textures.new('lumps', 'CLOUDS')
tex.noise_scale = 0.35
disp = body.modifiers.new('lumps', 'DISPLACE')
disp.texture = tex
disp.strength = 0.03
for p in body.data.polygons:
    p.use_smooth = True

# ---------- mask, horns, spikes ----------
def obj_from_bm(name, bm):
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    o = link(bpy.data.objects.new(name, m))
    for p in o.data.polygons:
        p.use_smooth = True
    return o

head_c = Vector((0, -0.42, 3.62))
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1.0)
for v in bm.verts:
    x, y, z = v.co
    z *= 1.2
    y *= 0.78
    if y < 0:
        y *= 0.75                      # flat-ish face
    if z < -0.2:
        x *= 1 - (-z - 0.2) * 0.45      # narrows into the jaw
    v.co = Vector((x * 0.42, y * 0.42, z * 0.42)) + head_c
mask = obj_from_bm('Mask', bm)

def tube(name, pts, r0, r1, seg=10):
    """a tapered tube along a list of points (horns, spikes, belt rope)"""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        t = i / (len(pts) - 1)
        bp.radius = r0 + (r1 - r0) * t
    o = link(bpy.data.objects.new(name, cu))
    return o

horns = []
for s in (-1, 1):
    horns.append(tube('Horn', [head_c + Vector((s * 0.2, 0.0, 0.35)), head_c + Vector((s * 0.33, 0.12, 0.75)),
                               head_c + Vector((s * 0.36, 0.38, 1.05))], 0.11, 0.004))
    for i in range(4):
        a = 0.25 - i * 0.2
        base = head_c + Vector((s * 0.36, 0.05, 0.25 - i * 0.18))
        tip = base + Vector((s * math.cos(a) * (0.55 + (0.2 if i == 1 else 0)), 0.15, math.sin(a) * 0.45))
        horns.append(tube('Spike', [base, base.lerp(tip, 0.5) + Vector((0, 0.05, 0.04)), tip], 0.06, 0.003))

# hollow eyes (black sockets with a pale ring of light) and the nostril slit
eyes = []
for s in (-1, 1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.075)
    for v in bm.verts:
        v.co = Vector((v.co.x * 1.3, v.co.y * 0.5, v.co.z)) + head_c + Vector((s * 0.15, -0.31, 0.08))
    eyes.append(obj_from_bm('Eye', bm))
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=10, radius=0.05)
for v in bm.verts:
    v.co = Vector((v.co.x * 0.8, v.co.y * 0.6, v.co.z * 2.4)) + head_c + Vector((0, -0.33, -0.15))
nose = obj_from_bm('Nose', bm)

# rock growths along the shoulders
rocks = []
for (x, y, z, r) in [(-0.85, 0.15, 3.45, 0.16), (-0.55, 0.25, 3.55, 0.12), (0.8, 0.18, 3.48, 0.17), (0.5, 0.3, 3.56, 0.11),
                     (-1.15, 0.05, 3.3, 0.1), (1.18, 0.05, 3.28, 0.12)]:
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts:
        v.co *= random.uniform(0.75, 1.25)
        v.co += Vector((x, y, z))
    o = obj_from_bm('Rock', bm)
    for p in o.data.polygons:
        p.use_smooth = False
    rocks.append(o)

# ragged loincloth: front and back flaps hanging from a rope belt, torn at the hem, falling between the thighs
cloth = []
for front in (-1, 1):
    bm = bmesh.new()
    W, H, nx, ny = 0.75, 0.95, 8, 10
    grid = [[bm.verts.new((0, 0, 0)) for _ in range(nx + 1)] for _ in range(ny + 1)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u = i / nx - 0.5
            t = j / ny
            x = u * W * (1 - t * 0.35)
            z = 2.0 - t * H
            if j == ny:
                z += random.uniform(0, 0.22)   # torn hem
            y = front * (0.55 + 0.1 * t) - front * 0.08 * (u * 2) ** 2
            grid[j][i].co = Vector((x, y, z))
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    o = obj_from_bm('Loincloth', bm)
    o.modifiers.new('thick', 'SOLIDIFY').thickness = 0.015
    cloth.append(o)
belt = tube('Belt', [Vector((math.cos(a) * 0.78, math.sin(a) * 0.62, 2.02)) for a in [i / 12 * math.tau for i in range(13)]], 0.05, 0.05)

# ---------- export for the game (before any render-only materials) ----------
if GLB:
    for o in list(col.objects):
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_apply=True)

# ---------- looks ----------
def ink_mat(name, light, shadow, cut, light_dir=(0.35, -0.55, 0.75)):
    """Dan's graphic look: flat colour where a surface faces the key light, near-black everywhere else"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dirn = nt.nodes.new('ShaderNodeCombineXYZ')
    d = Vector(light_dir).normalized()
    dirn.inputs[0].default_value, dirn.inputs[1].default_value, dirn.inputs[2].default_value = d
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    nt.links.new(dirn.outputs[0], dot.inputs[1])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*shadow, 1)
    ramp.color_ramp.elements[1].position = cut
    ramp.color_ramp.elements[1].color = (*light, 1)
    nt.links.new(dot.outputs['Value'], ramp.inputs[0])
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(ramp.outputs[0], em.inputs[0])
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], out.inputs[0])
    return m

def flat_mat(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*color, 1)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], out.inputs[0])
    return m

def pbr(name, color, rough=0.7, metal=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    return m

def assign(objs, mat):
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(mat)

def setup_camera():
    cam = bpy.data.cameras.new('cam')
    cam.lens = 55
    c = link(bpy.data.objects.new('cam', cam))
    c.location = (3.6, -9.2, 3.0)
    direction = Vector((0, 0, 2.15)) - c.location
    c.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = c

setup_camera()
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 900
scene.render.resolution_y = 1100
scene.render.film_transparent = False
world = bpy.data.worlds.new('world')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']

def render(path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

if LOOK in ('ink', 'both'):
    # paper, flat fills, the hard black shadow, ink lines
    scene.view_settings.view_transform = 'Standard'
    bg.inputs[0].default_value = (0.78, 0.75, 0.68, 1)
    bg.inputs[1].default_value = 1.0
    skin = ink_mat('ink_skin', (0.62, 0.59, 0.55), (0.025, 0.022, 0.028), 0.52)
    bone = ink_mat('ink_bone', (0.86, 0.82, 0.72), (0.22, 0.2, 0.18), 0.15)
    black = flat_mat('ink_black', (0.01, 0.01, 0.012))
    rag = ink_mat('ink_rag', (0.36, 0.3, 0.25), (0.02, 0.018, 0.02), 0.45)
    assign([body] + rocks, skin)
    assign([mask], bone)
    assign(horns + eyes + [nose, belt], black)
    assign(cloth, rag)
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'ABSOLUTE'
    scene.render.line_thickness = 1.6
    ls = scene.view_layers[0].freestyle_settings.linesets[0] if scene.view_layers[0].freestyle_settings.linesets else \
        scene.view_layers[0].freestyle_settings.linesets.new('ink')
    ls.select_by_visibility = True
    ls.select_by_edge_types = True
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.select_external_contour = True
    scene.view_layers[0].freestyle_settings.crease_angle = math.radians(120)
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new('ink')
    ls.linestyle.color = (0, 0, 0)
    ls.linestyle.thickness = 1.6
    render(os.path.join(OUT, 'warden_ink.png'))
    scene.render.use_freestyle = False

if LOOK in ('lit', 'both'):
    # moonlit: cool key from above-left, a cold rim from behind, an ember glow in the chest
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    bg.inputs[0].default_value = (0.012, 0.016, 0.03, 1)
    bg.inputs[1].default_value = 1.0
    assign([body] + rocks, pbr('skin', (0.32, 0.3, 0.28), 0.85))
    assign([mask], pbr('bone', (0.75, 0.7, 0.6), 0.55))
    assign(horns + [nose, belt], pbr('obsidian', (0.02, 0.02, 0.025), 0.25, 0.3))
    assign(eyes, pbr('eyes', (0.9, 0.95, 1.0), 0.5, emit=(0.8, 0.9, 1.0), emit_strength=6))
    assign(cloth, pbr('rag', (0.12, 0.09, 0.07), 0.95))
    def light(kind, loc, energy, color, size=0.5):
        L = bpy.data.lights.new(kind, kind)
        L.energy = energy
        L.color = color
        if kind == 'AREA':
            L.size = size
        o = link(bpy.data.objects.new(kind, L))
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 2.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return o
    light('AREA', (-4, -5, 7), 900, (0.62, 0.72, 1.0), 4)
    light('AREA', (2.5, 5, 5), 1400, (0.55, 0.7, 1.0), 2)
    light('POINT', (0, -1.2, 2.6), 60, (1.0, 0.35, 0.12))
    ground = bpy.data.meshes.new('ground')
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=12)
    bm.to_mesh(ground)
    bm.free()
    g = link(bpy.data.objects.new('ground', ground))
    assign([g], pbr('stone', (0.05, 0.05, 0.055), 0.9))
    render(os.path.join(OUT, 'warden_lit.png'))
print('WARDEN DONE')
