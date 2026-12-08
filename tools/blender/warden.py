# The Hollow Warden, built in Blender from Dan's ink drawing (run headless):
#   blender -b -P tools/blender/warden.py -- <out_dir> [ink|lit|front|all] [export.glb]
# Proportions are measured off the drawing: P(px, py, depth) turns a pixel of the upright 1512x2016 photo into
# Blender units (Z up, the Warden faces -Y). 'front' renders an orthographic view that lines up with the photo,
# so the two can be overlaid to check the fit.
# Body: blended metaball muscle masses (negative balls carve the grooves between muscles), voxel-remeshed and
# smoothed into one surface. Looks: 'ink' = Dan's graphic style (paper, flat light and hard black shadow, tapered
# pen lines on silhouettes AND in the muscle grooves); 'lit' = moonlit, with ember cracks glowing through the skin.
import bpy, bmesh, math, sys, os, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('.')
LOOK = argv[1] if len(argv) > 1 else 'all'
GLB = argv[2] if len(argv) > 2 else None
random.seed(7)

S = 0.0028          # Blender units per photo pixel (horn tip y=220 to toe y=1860 = 4.6 units)
CX, FLOOR = 760, 1860

def P(px, py, d=0.0):
    return Vector(((px - CX) * S, d, (FLOOR - py) * S))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection
def link(o):
    col.objects.link(o)
    return o

# Dan's own linework goes onto the model: a camera framed exactly like the upright photo projects the drawing onto
# every surface (UV Project), so his contour lines, hatching and the mask's detail land on the 3D form.
SKETCH = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'proto3d-real', 'art', 'warden-sketch.jpg'))
proj_data = bpy.data.cameras.new('projector')
proj_data.type = 'ORTHO'
proj_data.ortho_scale = 2016 * S
projector = link(bpy.data.objects.new('projector', proj_data))
projector.location = ((756 - CX) * S, -30, (FLOOR - 1008) * S)
projector.rotation_euler = (math.pi / 2, 0, 0)

def project(o):
    o.data.uv_layers.new(name='UVMap')
    m = o.modifiers.new('drawing', 'UV_PROJECT')
    m.uv_layer = 'UVMap'
    m.projector_count = 1
    m.projectors[0].object = projector
    m.aspect_x, m.aspect_y = 1512, 2016

# ---------- body: metaball muscle masses ----------
mb = bpy.data.metaballs.new('WardenBody')
mb.resolution = mb.render_resolution = 0.035
mb.threshold = 0.6

def ball(co, r, scale=(1, 1, 1), neg=False, stiff=2.0):
    e = mb.elements.new(type='ELLIPSOID')
    e.co, e.radius, e.use_negative, e.stiffness = co, r, neg, stiff
    e.size_x, e.size_y, e.size_z = scale
    return e

def chain(a, b, r0, r1, n=14, scale=(1, 1, 1)):
    for i in range(n):
        t = i / (n - 1)
        ball(a.lerp(b, t), r0 + (r1 - r0) * t, scale)

# torso: wide hunched shoulders, a heavy trapezius hump the head sinks into, a narrow waist
ball(P(760, 960, 0.02), 0.52, (1.5, 0.95, 0.85))                  # pelvis
ball(P(770, 835, -0.12), 0.46, (1.3, 0.9, 1.05))                  # belly
ball(P(765, 705, 0.0), 0.64, (1.62, 1.0, 1.0))                    # ribcage
ball(P(760, 560, 0.22), 0.6, (1.95, 1.05, 0.75))                  # trapezius hump
ball(P(750, 545, -0.12), 0.3)                                     # neck
for side, x in ((-1, 655), (1, 870)):
    ball(P(x, 668, -0.36), 0.4, (1.25, 0.62, 0.85))               # pecs
    ball(P(760 + side * 180, 770, 0.04), 0.36, (0.85, 1.0, 1.4))  # lats / serratus
for row, y in enumerate((745, 805, 865)):
    for x in (718, 812):
        ball(P(x, y, -0.44), 0.21, (1.0, 0.62, 0.8), stiff=1.8)    # abdominal blocks
# grooves carved between muscles (their edges become ink lines)
ball(P(765, 800, -0.72), 0.06, (0.35, 1.2, 4.5), neg=True, stiff=4)   # linea alba
ball(P(765, 670, -0.75), 0.06, (0.4, 1.2, 2.2), neg=True, stiff=4)    # between the pecs
for x in (655, 870):
    ball(P(x, 722, -0.62), 0.06, (3.6, 1.2, 0.5), neg=True, stiff=4)  # under each pec
for y in (775, 835):
    ball(P(765, y, -0.66), 0.05, (2.6, 1.2, 0.35), neg=True, stiff=4) # between ab rows

# arms: big deltoids, arms hanging wide of the body, forearms swelling into huge fists (the drawing's signature).
# The arms stand clear of the torso, leaving the two oval gaps Dan pointed out.
for side, d, ua, el, fa, wr, fist, kn in (
        (-1, (440, 640), (430, 665), (392, 905), (375, 1080), (425, 1255), (455, 1362), 1428),
        (1, (1070, 632), (1075, 655), (1122, 885), (1150, 1060), (1168, 1232), (1172, 1312), 1372)):
    ball(P(*d, 0.0), 0.44)                                        # deltoid
    chain(P(*ua, 0.0), P(*el, -0.02), 0.27, 0.23)                 # upper arm
    ball(P(ua[0] + side * -15, 780, -0.2), 0.27, (1, 1, 1.35))    # biceps
    ball(P(ua[0] + side * 20, 790, 0.18), 0.26, (1, 1, 1.35))     # triceps
    chain(P(*el, -0.04), P(*wr, -0.12), 0.25, 0.3)                # forearm, widening toward the hand
    ball(P(*fa, -0.08), 0.33, (1.05, 1.0, 1.4))                   # forearm bulk
    ball(P(*fist, -0.16), 0.34, (1.0, 1.12, 1.1))                 # fist
    for k in range(4):
        ball(P(fist[0] - 55 + k * 37, kn, -0.38), 0.11)            # knuckles
    ball(P(el[0], el[1] + 5, -0.32), 0.05, (2.4, 1.2, 0.6), neg=True, stiff=4)   # elbow crease

# legs: a wide crouch, knees out, the right foot planted forward, the left set back
for side, hip, knee, ankle, foot in (
        (-1, P(640, 985, 0.0), P(565, 1138, -0.55), P(735, 1480, 0.2), P(750, 1520, -0.05)),
        (1, P(880, 985, 0.0), P(962, 1128, -0.5), P(1120, 1740, -0.55), P(1140, 1790, -0.85))):
    ankle.z, foot.z = 0.24, 0.1
    knee.z = 1.32                                                 # a real squat: knees low and forward
    chain(hip, knee, 0.36, 0.27)                                  # thigh
    ball(hip.lerp(knee, 0.45) + Vector((0, -0.2, 0)), 0.38, (1, 1, 1.15))   # quad mass
    ball(knee + Vector((0, -0.08, 0)), 0.26)                      # knee
    chain(knee, ankle, 0.31, 0.22)                                # shin
    ball(knee.lerp(ankle, 0.33) + Vector((0, 0.16, 0)), 0.33, (1, 1, 1.4))   # calf
    ball(foot, 0.27, (1.1, 1.9, 0.62))                            # foot
    for k in range(4):
        ball(foot + Vector((side * (-0.12 + k * 0.08), -0.36, -0.02)), 0.085, (1, 1.2, 0.8))   # toes

body = link(bpy.data.objects.new('WardenBody', mb))
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(body.evaluated_get(dg))
bpy.data.objects.remove(body)
body = link(bpy.data.objects.new('Warden', me))
rem = body.modifiers.new('remesh', 'REMESH')
rem.mode, rem.voxel_size = 'VOXEL', 0.02
sm = body.modifiers.new('smooth', 'CORRECTIVE_SMOOTH')
sm.factor, sm.iterations, sm.use_only_smooth = 0.55, 8, True
project(body)
for p in body.data.polygons:
    p.use_smooth = True

# ---------- mask: bone, brow ridge, cheek ridges, a groove down the middle, a nostril slit ----------
def from_bm(name, bm, smooth=True):
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    o = link(bpy.data.objects.new(name, m))
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o

HC = P(745, 405, -0.5)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=48, radius=1.0)
for v in bm.verts:
    x, y, z = v.co
    front = max(0.0, -y)
    y *= 0.8
    if y < 0:
        y *= 0.72                                                   # a flatter face
    if z < -0.15:
        x *= 1 - (-z - 0.15) * 0.5                                  # narrows into the jaw
    y -= front * 0.12 * math.exp(-((z - 0.32) / 0.1) ** 2)         # brow ridge
    y -= front * 0.08 * math.exp(-((z + 0.05) / 0.12) ** 2) * min(1, abs(x) * 3)   # cheek ridges
    y += front * 0.05 * math.exp(-(x / 0.05) ** 2) * (1 if z > 0.1 else 0)        # groove up the forehead
    y -= front * 0.1 * math.exp(-(x / 0.12) ** 2) * math.exp(-((z + 0.15) / 0.18) ** 2)   # nose bridge
    v.co = Vector((x * 0.25, y * 0.25, z * 0.33)) + HC
mask = from_bm('Mask', bm)
mask.modifiers.new('sub', 'SUBSURF').levels = 1
project(mask)

def tube(name, pts, r0, r1):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = 1.0, 4, True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = sp.bezier_points[i]
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = r0 + (r1 - r0) * (i / (len(pts) - 1)) ** 0.8
    return link(bpy.data.objects.new(name, cu))

black_parts = []
for side, base, mid, tip in ((-1, (700, 300), (640, 250), (600, 232)), (1, (785, 295), (820, 240), (812, 218))):
    black_parts.append(tube('Horn', [P(*base, -0.45), P(*mid, -0.4) + Vector((0, 0.12, 0)), P(*tip, -0.2) + Vector((0, 0.3, 0))], 0.075, 0.004))
    for k, (y, reach) in enumerate(((330, 150), (360, 190), (395, 165), (425, 130))):
        x0 = 745 + side * 105
        base3 = P(x0, y, -0.4)
        tip3 = P(x0 + side * reach, y - 12, -0.25)
        black_parts.append(tube('Spike', [base3, base3.lerp(tip3, 0.5) + Vector((0, 0.04, 0.03)), tip3], 0.05, 0.003))
socket_parts = []
for ex, ey in ((700, 412), (792, 407)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=0.05)
    for v in bm.verts:
        v.co = Vector((v.co.x * 1.35, v.co.y * 0.4, v.co.z * 1.05)) + P(ex, ey, -0.72)
    socket_parts.append(from_bm('Eye', bm))
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=10, radius=0.03)
for v in bm.verts:
    v.co = Vector((v.co.x * 0.9, v.co.y * 0.5, v.co.z * 2.6)) + P(745, 482, -0.75)
black_parts.append(from_bm('Nostril', bm))

# rock growths along the shoulders, and the cloth
rocks = []
for (px, py, r) in ((520, 540, 0.12), (585, 515, 0.09), (930, 520, 0.11), (985, 545, 0.1), (455, 585, 0.08), (1040, 580, 0.09)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts:
        v.co = v.co * random.uniform(0.75, 1.2) + P(px, py, 0.12)
    rocks.append(from_bm('Rock', bm, smooth=False))
    project(rocks[-1])

cloth = []
for front in (-1, 1):
    bm = bmesh.new()
    nx, ny = 10, 12
    grid = [[None] * (nx + 1) for _ in range(ny + 1)]
    for j in range(ny + 1):
        t = j / ny
        for i in range(nx + 1):
            u = i / nx - 0.5
            w = 0.78 * (1 - t * 0.3)
            x = u * w
            z = (FLOOR - 905) * S - t * (1200 - 905) * S * (1.0 if front < 0 else 0.85)
            if j == ny:
                z += random.uniform(0.0, 0.2)                          # torn hem
            y = front * (0.5 + 0.12 * t) - front * 0.32 * (u * 2) ** 2 + random.uniform(-0.01, 0.01)
            grid[j][i] = bm.verts.new((x, y, z))
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    o = from_bm('Loincloth', bm)
    o.modifiers.new('thick', 'SOLIDIFY').thickness = 0.012
    project(o)
    cloth.append(o)
belt = tube('Belt', [Vector((math.cos(a) * 0.82, math.sin(a) * 0.6, (FLOOR - 900) * S)) for a in [i / 16 * math.tau for i in range(17)]], 0.045, 0.045)
black_parts.append(belt)

if GLB:
    for o in list(col.objects):
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_apply=True)

# ---------- materials ----------
def nodes_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree

SKETCH_IMG = bpy.data.images.load(SKETCH) if os.path.exists(SKETCH) else None

def drawing_ink(nt):
    """0..1: how much of Dan's ink line sits on this point of the surface (the photo projected from the front).
    The photo is stored sideways (its EXIF says rotate 90), so the upright UV is turned into the stored one."""
    if SKETCH_IMG is None:
        return None
    uv = nt.nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'UVMap'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(uv.outputs['UV'], sep.inputs[0])
    one_minus = nt.nodes.new('ShaderNodeMath')
    one_minus.operation = 'SUBTRACT'
    one_minus.inputs[0].default_value = 1.0
    nt.links.new(sep.outputs['Y'], one_minus.inputs[1])
    comb = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(one_minus.outputs[0], comb.inputs[0])
    nt.links.new(sep.outputs['X'], comb.inputs[1])
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = SKETCH_IMG
    img.interpolation = 'Cubic'
    img.extension = 'CLIP'
    nt.links.new(comb.outputs[0], img.inputs['Vector'])
    bw = nt.nodes.new('ShaderNodeRGBToBW')
    nt.links.new(img.outputs['Color'], bw.inputs[0])
    rng = nt.nodes.new('ShaderNodeMapRange')   # dark pen ink -> 1, paper -> 0
    rng.inputs['From Min'].default_value = 0.05
    rng.inputs['From Max'].default_value = 0.14
    rng.inputs['To Min'].default_value = 1.0
    rng.inputs['To Max'].default_value = 0.0
    nt.links.new(bw.outputs[0], rng.inputs['Value'])
    return rng.outputs['Result']

def ink_mat(name, light, shadow, cut, light_dir=(0.3, -0.75, 0.6), crack=False, lines=True):
    """flat colour where the surface faces the key light, near-black elsewhere, with Dan's own pen lines on top"""
    m, nt = nodes_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dirn = nt.nodes.new('ShaderNodeCombineXYZ')
    d = Vector(light_dir).normalized()
    for k in range(3):
        dirn.inputs[k].default_value = d[k]
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    nt.links.new(dirn.outputs[0], dot.inputs[1])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    e0, e1 = ramp.color_ramp.elements
    e0.position, e0.color = 0.0, (*shadow, 1)
    e1.position, e1.color = cut, (*light, 1)
    nt.links.new(dot.outputs['Value'], ramp.inputs[0])
    col_out = ramp.outputs[0]
    if crack:
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = 3.2
        cr = nt.nodes.new('ShaderNodeMath')
        cr.operation = 'LESS_THAN'
        cr.inputs[1].default_value = 0.018
        nt.links.new(vor.outputs['Distance'], cr.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs[7].default_value = (0.01, 0.01, 0.012, 1)
        nt.links.new(cr.outputs[0], mix.inputs[0])
        nt.links.new(col_out, mix.inputs[6])
        col_out = mix.outputs[2]
    ink = drawing_ink(nt) if lines else None
    if ink:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs[7].default_value = (0.008, 0.008, 0.01, 1)
        nt.links.new(ink, mix.inputs[0])
        nt.links.new(col_out, mix.inputs[6])
        col_out = mix.outputs[2]
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(col_out, em.inputs[0])
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], out.inputs[0])
    return m

def flat_mat(name, color, strength=1.0):
    m, nt = nodes_mat(name)
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*color, 1)
    em.inputs[1].default_value = strength
    nt.links.new(em.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    return m

def stone_skin():
    """moonlit look: grey stone-flesh, ember cracks glowing through it"""
    m = bpy.data.materials.new('stone_skin')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.09, 0.085, 0.08, 1)
    b.inputs['Roughness'].default_value = 0.8
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs['Scale'].default_value = 3.2
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (1.0, 0.32, 0.06, 1)
    ramp.color_ramp.elements[1].position = 0.008
    ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    nt.links.new(vor.outputs['Distance'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 3.0
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 9
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    # Dan's pen lines become dark creases in the stone (colour and a little relief)
    ink = drawing_ink(nt)
    if ink:
        dark = nt.nodes.new('ShaderNodeMix')
        dark.data_type = 'RGBA'
        dark.inputs[6].default_value = (0.09, 0.085, 0.08, 1)
        dark.inputs[7].default_value = (0.015, 0.012, 0.012, 1)
        nt.links.new(ink, dark.inputs[0])
        nt.links.new(dark.outputs[2], b.inputs['Base Color'])
        crease = nt.nodes.new('ShaderNodeBump')
        crease.invert = True
        crease.inputs['Strength'].default_value = 0.35
        nt.links.new(ink, crease.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], crease.inputs['Normal'])
        nt.links.new(crease.outputs['Normal'], b.inputs['Normal'])
    return m

def lined_pbr(name, color, rough):
    """a lit material that also carries Dan's pen lines (the mask)"""
    m = pbr(name, color, rough)
    nt = m.node_tree
    ink = drawing_ink(nt)
    if ink:
        dark = nt.nodes.new('ShaderNodeMix')
        dark.data_type = 'RGBA'
        dark.inputs[6].default_value = (*color, 1)
        dark.inputs[7].default_value = (0.02, 0.018, 0.016, 1)
        nt.links.new(ink, dark.inputs[0])
        nt.links.new(dark.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def pbr(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m

def assign(objs, mat):
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(mat)

# ---------- render setup ----------
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = True
world = bpy.data.worlds.new('world')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
cam_data = bpy.data.cameras.new('cam')
cam = link(bpy.data.objects.new('cam', cam_data))
scene.camera = cam

def aim(loc, target):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def pen_lines(thick=2.2):
    """tapered, slightly wobbly pen strokes on silhouettes, creases and in the muscle grooves"""
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'ABSOLUTE'
    fs = scene.view_layers[0].freestyle_settings
    fs.use_culling = True
    fs.use_smoothness = True
    fs.crease_angle = math.radians(125)
    fs.use_suggestive_contours = False   # tried: speckles the skin with noise
    fs.use_ridges_and_valleys = False
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new('pen')
    ls.select_by_visibility = ls.select_by_edge_types = True
    ls.select_silhouette = ls.select_border = ls.select_crease = ls.select_contour = ls.select_external_contour = True
    ls.select_suggestive_contour = False
    ls.select_ridge_valley = False
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new('pen')
    st = ls.linestyle
    st.color = (0.0, 0.0, 0.0)
    st.thickness = thick
    st.chaining = 'PLAIN'
    st.use_same_object = False
    if not st.thickness_modifiers:
        taper = st.thickness_modifiers.new('taper', 'ALONG_STROKE')
        taper.mapping = 'CURVE'
        curve = taper.curve
        pts = curve.curves[0].points
        pts[0].location = (0.0, 0.15)
        pts[1].location = (1.0, 0.15)
        pts.new(0.5, 1.0)
        curve.update()
        st.thickness_modifiers.new('calli', 'CALLIGRAPHY').thickness_min = thick * 0.4
        st.geometry_modifiers.new('wobble', 'SPATIAL_NOISE').amplitude = 0.6

def render(path, x=900, y=1100, samples=24):
    scene.render.resolution_x, scene.render.resolution_y = x, y
    scene.cycles.samples = samples
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

def ink_look():
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    bg.inputs[0].default_value = (0.8, 0.77, 0.7, 1)
    assign([body], ink_mat('ink_skin', (0.66, 0.63, 0.58), (0.02, 0.018, 0.022), 0.5))
    assign(rocks, ink_mat('ink_rock', (0.5, 0.48, 0.45), (0.02, 0.018, 0.022), 0.45))
    assign([mask], ink_mat('ink_bone', (0.9, 0.86, 0.76), (0.3, 0.27, 0.23), -0.1))
    assign(black_parts, flat_mat('ink_black', (0.008, 0.008, 0.01)))
    assign(socket_parts, flat_mat('ink_socket', (0.92, 0.9, 0.84)))   # hollow white eyes, like the drawing
    assign(cloth, ink_mat('ink_rag', (0.42, 0.36, 0.3), (0.02, 0.018, 0.02), 0.4))

if LOOK in ('front', 'all'):
    # orthographic, framed exactly like the photo, for an overlay check
    ink_look()
    pen_lines(1.6)
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 2016 * S
    aim((0, -30, (FLOOR - 1008) * S), (0, 0, (FLOOR - 1008) * S))
    cam.location.x = (756 - CX) * S
    render(os.path.join(OUT, 'warden_front.png'), 756, 1008, 8)

if LOOK in ('ink', 'all'):
    ink_look()
    pen_lines(2.4)
    cam_data.type = 'PERSP'
    cam_data.lens = 50
    aim((3.2, -9.0, 4.2), (0.1, 0, 2.3))
    render(os.path.join(OUT, 'warden_ink.png'), 900, 1100, 16)

if LOOK in ('lit', 'all'):
    scene.render.use_freestyle = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Punchy'
    bg.inputs[0].default_value = (0.006, 0.009, 0.02, 1)
    assign([body] + rocks, stone_skin())
    assign([mask], lined_pbr('bone', (0.72, 0.67, 0.56), 0.5))
    assign(black_parts, pbr('obsidian', (0.012, 0.012, 0.016), 0.22, 0.2))
    assign(socket_parts, pbr('eyes', (1, 1, 1), 0.5, emit=(0.75, 0.88, 1.0), strength=14))
    assign(cloth, lined_pbr('rag', (0.12, 0.09, 0.07), 0.95))
    def light(kind, loc, energy, color, size=1.0, target=(0, 0, 2.2)):
        L = bpy.data.lights.new(kind, kind)
        L.energy, L.color = energy, color
        if kind == 'AREA':
            L.size = size
        o = link(bpy.data.objects.new(kind, L))
        o.location = loc
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('AREA', (-5, -6, 8), 1100, (0.55, 0.66, 1.0), 5)       # moon key
    light('AREA', (3, 6, 6), 2600, (0.5, 0.68, 1.0), 2)          # cold rim from behind
    light('AREA', (-4, 4, 3), 900, (0.45, 0.6, 1.0), 2)          # second rim
    light('POINT', (0, -1.6, 0.4), 220, (1.0, 0.42, 0.12))       # ember glow from the ground
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=14)
    g = from_bm('ground', bm)
    assign([g], pbr('stone', (0.03, 0.03, 0.035), 0.85))
    cam_data.type = 'PERSP'
    cam_data.lens = 45
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 8.5
    cam_data.dof.aperture_fstop = 2.8
    aim((2.6, -8.0, 1.6), (0.0, 0, 2.5))                           # low angle, looking up at it
    render(os.path.join(OUT, 'warden_lit.png'), 900, 1100, 48)
print('WARDEN DONE')
