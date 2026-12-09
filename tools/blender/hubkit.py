# The hub town's building kit (Dan 12/09: "a detailed building kit ... as detailed looking buildings and architecture
# as possible"). Builds several house variants and a stone portal arch out of many bevelled parts, gives every face
# box-projected UVs in metres (so tiling textures keep a real size), darkens the lower parts with vertex-color grime,
# and exports one GLB. Materials are placeholders by name; the game swaps in the textured, wet materials:
#   brick, granite, plaster, timber, roof, planks, glow, iron
# Usage:  blender -b --factory-startup -P tools/blender/hubkit.py -- <out.glb>
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
TILE = {'brick': 2.2, 'granite': 1.2, 'plaster': 2.5, 'timber': 1.0, 'roof': 2.0, 'planks': 1.2, 'glow': 1.0, 'iron': 1.0}
for name in TILE:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    MATS[name] = m


def box(name, size, loc, mat, bevel=0.025, rot=(0, 0, 0)):
    """a bevelled box; size and loc in metres (Blender: Z up, the front of a building faces -Y)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0 and min(size) > bevel * 2.5:
        b = o.modifiers.new('bev', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier=b.name)
    o.data.materials.append(MATS[mat])
    return o


def prism(name, pts, depth, mat, axis='x', at=0.0):
    """an extruded flat shape (gable ends): pts in the YZ plane, extruded `depth` along X starting at `at`"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((at, y, z)) for y, z in pts]
    f = bm.faces.new(vs)
    bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [v for v in bm.verts if v not in vs]
    bmesh.ops.translate(bm, verts=moved, vec=(depth, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    return o


def finish(objs, name):
    """join the parts, give every face metre-sized box UVs per its material, add height grime, return the object"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.new('UVMap') if not bm.loops.layers.uv else bm.loops.layers.uv[0]
    names = [m.name.split('.')[0] for m in me.materials]
    for f in bm.faces:
        t = TILE.get(names[f.material_index], 1.5)
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = l.vert.co
            if ax == 0:
                u, v = p.y, p.z
            elif ax == 1:
                u, v = p.x, p.z
            else:
                u, v = p.x, p.y
            l[uv].uv = (u / t, v / t)
    col = bm.loops.layers.color.new('Col')
    for f in bm.faces:
        for l in f.loops:
            z = l.vert.co.z
            k = min(1.0, max(0.0, z / 1.6))
            g = 0.62 + 0.38 * (k * k * (3 - 2 * k))   # damp and dirty near the ground
            l[col] = (g, g, g, 1.0)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    return o


def window(parts, x, z, front_y, w=0.9, h=1.2, frame='granite', shutters=True, out=-1):
    """a framed window on the wall at y = front_y (out = -1: the wall faces -Y)"""
    y = front_y + out * 0.0
    parts.append(box('glass', (w, 0.04, h), (x, y + out * 0.01, z), 'glow', bevel=0))
    t = 0.13
    parts.append(box('fl', (t, 0.16, h + t * 2), (x - w / 2 - t / 2, y + out * 0.06, z), frame))
    parts.append(box('fr', (t, 0.16, h + t * 2), (x + w / 2 + t / 2, y + out * 0.06, z), frame))
    parts.append(box('ft', (w + t * 2, 0.18, t), (x, y + out * 0.07, z + h / 2 + t / 2), frame))
    parts.append(box('sill', (w + t * 3, 0.28, 0.09), (x, y + out * 0.12, z - h / 2 - 0.05), frame))
    # mullion + transom: a cross of thin iron bars
    parts.append(box('mv', (0.04, 0.05, h), (x, y + out * 0.03, z), 'iron', bevel=0))
    parts.append(box('mh', (w, 0.05, 0.04), (x, y + out * 0.03, z + h * 0.15), 'iron', bevel=0))
    if shutters:
        for s in (-1, 1):
            # opened plank shutters, swung back against the wall at an angle
            sx = x + s * (w / 2 + t + 0.28)
            parts.append(box('sh', (0.5, 0.05, h + 0.05), (sx, y + out * 0.12, z), 'planks', bevel=0.01, rot=(0, 0, s * out * 0.35)))


def door(parts, x, front_y, out=-1, w=1.25, h=2.25):
    y = front_y
    parts.append(box('leaf', (w, 0.1, h), (x, y - out * 0.04, h / 2 + 0.2), 'planks', bevel=0.015))
    # studs and two iron straps
    for zz in (0.75, 1.75):
        parts.append(box('strap', (w * 0.9, 0.04, 0.07), (x, y + out * 0.03, zz), 'iron', bevel=0))
    jw = 0.32
    for s in (-1, 1):
        parts.append(box('jamb', (jw, 0.32, h), (x + s * (w / 2 + jw / 2), y + out * 0.08, h / 2 + 0.2), 'granite'))
    # a round arch of seven wedge stones with a keystone
    r = w / 2 + jw / 2
    cz = h + 0.2
    n = 7
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        px, pz = x + math.cos(a) * r, cz + math.sin(a) * r
        big = i == n // 2
        parts.append(box('vouss', (0.3 if not big else 0.38, 0.34 if not big else 0.4, 0.42 if not big else 0.55),
                         (px, y + out * (0.09 if not big else 0.12), pz), 'granite', rot=(0, -(a - math.pi / 2), 0)))
    # the half-moon above the door: dark wood
    parts.append(box('tymp', (w, 0.08, w / 2), (x, y - out * 0.03, cz + w / 4 - 0.05), 'planks', bevel=0))
    parts.append(box('step', (w + 1.0, 0.9, 0.2), (x, y + out * 0.45, 0.1), 'granite'))


def marker(parent, name, loc):
    """an empty the game reads: 'smoke' = a chimney top, 'sconce' = a wall lantern by the door"""
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    e.parent = parent
    return e


def house(name, w, d, floors=2, roof_pitch=40, chimney=True, sign=False, balcony=False, side_stair=False, lean_to=False,
          dormer=False, patches=0, sag=0.0, lean=0.0, seed=0):
    """front faces -Y. Ground floor brick on a stone plinth with corner stones; upper floors plaster with timber framing,
    jutting out a little; a tiled gable roof along X with a ridge cap and a chimney.
    Variety (12/09 review: "repeated, too-perfect buildings"): balcony, outside stair, lean-to shed, dormer, plaster
    patches on the brick, a sagging ridge, a slight lean, moss on the roof."""
    import random
    rnd = random.Random(seed)
    P = []
    first_upper = None
    marks = [('sconce_l', (-1.25, -d / 2 - 0.25, 2.6)), ('sconce_r', (1.25, -d / 2 - 0.25, 2.6))]
    H1 = 3.2
    P.append(box('plinth', (w + 0.24, d + 0.24, 0.5), (0, 0, 0.25), 'granite', bevel=0.05))
    P.append(box('ground', (w, d, H1), (0, 0, H1 / 2 + 0.3), 'brick', bevel=0.02))
    # corner stones (quoins), alternating long and short
    for cx in (-1, 1):
        for cy in (-1, 1):
            zz = 0.5
            i = 0
            while zz < H1 + 0.1:
                long = i % 2 == 0
                lx, ly = (0.55, 0.32) if long else (0.32, 0.55)
                P.append(box('quoin', (lx, ly, 0.38), (cx * (w / 2 - lx / 2 + 0.04), cy * (d / 2 - ly / 2 + 0.04), zz + 0.19), 'granite', bevel=0.03))
                zz += 0.4
                i += 1
    top = H1 + 0.3
    P.append(box('band', (w + 0.18, d + 0.18, 0.2), (0, 0, top + 0.1), 'granite', bevel=0.03))
    top += 0.2
    # ground floor front: a door in the middle, windows either side; back and sides get windows too
    door(P, 0, -d / 2, out=-1)
    for wx in (-w / 2 + 1.35, w / 2 - 1.35):
        if abs(wx) > 1.4:
            window(P, wx, 1.95, -d / 2, out=-1)
    for wx in (-w / 4, w / 4):
        window(P, wx, 1.95, d / 2, out=1, shutters=False)
    # upper floors: plaster, jutting out 0.3 m, timber frame
    jut = 0.3
    H2 = 2.8
    for f in range(floors - 1):
        z0 = top
        W, D = w + jut * 2, d + jut * 2
        if first_upper is None:
            first_upper = (z0, W, D)
        P.append(box('upper', (W, D, H2), (0, 0, z0 + H2 / 2), 'plaster', bevel=0.02))
        # joist ends under the jetty
        k = -W / 2 + 0.3
        while k < W / 2 - 0.2:
            for s in (-1, 1):
                P.append(box('joist', (0.16, 0.34, 0.16), (k, s * (d / 2 + 0.17), z0 - 0.02), 'timber', bevel=0.02))
            k += 0.75
        # timber frame on all four faces: sill and head beams, posts, braces at the ends
        for s in (-1, 1):
            yy = s * (D / 2 + 0.04)
            P.append(box('sillb', (W + 0.05, 0.14, 0.2), (0, yy, z0 + 0.1), 'timber'))
            P.append(box('headb', (W + 0.05, 0.14, 0.2), (0, yy, z0 + H2 - 0.1), 'timber'))
            n = max(3, int(W / 1.3))
            for i in range(n + 1):
                px = -W / 2 + 0.08 + i * (W - 0.16) / n
                P.append(box('post', (0.16, 0.12, H2 - 0.3), (px, yy, z0 + H2 / 2), 'timber'))
            for e in (-1, 1):
                bx = e * (W / 2 - 0.55)
                P.append(box('brace', (0.13, 0.11, 1.45), (bx, yy, z0 + H2 / 2), 'timber', rot=(0, e * 0.6, 0)))
            xx = s * (W / 2 + 0.04)
            P.append(box('sillbx', (0.14, D + 0.05, 0.2), (xx, 0, z0 + 0.1), 'timber'))
            P.append(box('headbx', (0.14, D + 0.05, 0.2), (xx, 0, z0 + H2 - 0.1), 'timber'))
            for i in range(3):
                py = -D / 2 + 0.08 + i * (D - 0.16) / 2
                P.append(box('postx', (0.12, 0.16, H2 - 0.3), (xx, py, z0 + H2 / 2), 'timber'))
        # upper windows: front two, back one, small timber frames
        for wx in (-W / 4, W / 4):
            window(P, wx, z0 + H2 / 2 + 0.1, -D / 2 - 0.02, w=0.8, h=1.0, frame='timber', shutters=True, out=-1)
        window(P, 0, z0 + H2 / 2 + 0.1, D / 2 + 0.02, w=0.8, h=1.0, frame='timber', shutters=False, out=1)
        top = z0 + H2
        w, d = W, D
        jut = 0.0
    # gable roof along X: two tiled slabs with overhang, ridge cap, plaster gable ends with a timber king post
    pitch = math.radians(roof_pitch)
    half = d / 2 + 0.45
    rise = math.tan(pitch) * (d / 2)
    slab = half / math.cos(pitch)
    for s in (-1, 1):
        cy = s * half / 2
        cz = top + rise / 2 - 0.05
        P.append(box('roof', (w + 0.9, slab, 0.18), (0, cy, cz), 'roof', bevel=0.03, rot=(s * pitch, 0, 0)))
        # a row of tile courses: thin steps give the roof a real, shingled silhouette
        rows = int(slab / 0.45)
        for r in range(rows):
            t = (r + 0.5) / rows
            yy = s * (half * t)
            zz = top + rise * (1 - t) + 0.08
            P.append(box('course', (w + 0.92, 0.06, 0.05), (0, yy, zz), 'roof', bevel=0, rot=(s * pitch, 0, 0)))
    P.append(box('ridge', (w + 1.0, 0.3, 0.22), (0, 0, top + rise + 0.08), 'granite', bevel=0.04))
    for e in (-1, 1):
        gx = e * (w / 2)
        P.append(prism('gable', [(-d / 2, top), (d / 2, top), (0, top + rise)], -e * 0.2 if e > 0 else 0.2, 'plaster', at=gx))
        P.append(box('king', (0.16, 0.14, rise * 0.8), (gx + e * 0.06, 0, top + rise * 0.42), 'timber'))
    if chimney:
        cx = w / 2 - 1.1
        P.append(box('chim', (0.75, 0.75, rise + 1.6), (cx, d / 6, top + (rise + 1.6) / 2), 'brick'))
        P.append(box('chimcap', (0.95, 0.95, 0.16), (cx, d / 6, top + rise + 1.65), 'granite'))
        marks.append(('smoke', (cx, d / 6, top + rise + 1.8)))
    if sign:
        # an iron arm with a hanging board at the front corner
        sx = w / 2 - 0.3
        P.append(box('arm', (0.05, 1.1, 0.05), (sx, -d / 2 - 0.55, 3.0), 'iron', bevel=0))
        P.append(box('board', (0.06, 0.8, 0.55), (sx, -d / 2 - 0.85, 2.6), 'planks', bevel=0.01))
    # iron wall-lantern brackets either side of the door (the game puts the flame in)
    for s in (-1, 1):
        P.append(box('bracket', (0.05, 0.3, 0.05), (s * 1.25, -d / 2 - 0.12, 2.75), 'iron', bevel=0))
        P.append(box('lamp', (0.22, 0.22, 0.3), (s * 1.25, -d / 2 - 0.25, 2.6), 'iron', bevel=0.01))
    # ground floor width/depth (before the jetties changed w, d)
    gw, gd = (first_upper[1] - 0.6, first_upper[2] - 0.6) if first_upper else (w, d)
    if balcony and first_upper:
        z0, W, D = first_upper
        bx = rnd.choice([-1, 1]) * (W / 4)
        P.append(box('balc', (2.4, 1.0, 0.12), (bx, -D / 2 - 0.5, z0 + 0.06), 'planks', bevel=0.01))
        for i in range(7):   # railing posts
            P.append(box('bpost', (0.07, 0.07, 0.9), (bx - 1.15 + i * 0.383, -D / 2 - 0.95, z0 + 0.55), 'timber', bevel=0))
        P.append(box('brail', (2.45, 0.1, 0.08), (bx, -D / 2 - 0.95, z0 + 1.0), 'timber', bevel=0))
        for s in (-1, 1):
            P.append(box('bside', (0.08, 1.0, 0.08), (bx + s * 1.18, -D / 2 - 0.5, z0 + 1.0), 'timber', bevel=0))
            P.append(box('bstrut', (0.1, 0.1, 1.1), (bx + s * 1.0, -D / 2 - 0.35, z0 - 0.4), 'timber', bevel=0, rot=(-0.7, 0, 0)))
        P.append(box('bdoor', (0.95, 0.08, 1.9), (bx, -D / 2 - 0.03, z0 + 1.05), 'planks', bevel=0.01))
    if side_stair and first_upper:
        # an outside stone stair along the right wall up to a door on the upper floor
        z0, W, D = first_upper
        n = 9
        for i in range(n):
            P.append(box('stair', (0.5, 1.1, (i + 1) * (z0 / n)), (gw / 2 + 0.05 + 0.5 * (n - i) - 0.25 + 0.6, -0.2, (i + 1) * (z0 / n) / 2),
                         'granite', bevel=0.02))
        P.append(box('landing', (1.3, 1.3, z0), (W / 2 + 0.55, -0.2 + 1.2, z0 / 2), 'granite', bevel=0.03))
        P.append(box('sdoor', (0.08, 0.95, 1.9), (W / 2 + 0.02, 0.6, z0 + 1.0), 'planks', bevel=0.01))
        P.append(box('srail', (4.6, 0.07, 0.07), (gw / 2 + 2.6, -0.75, z0 * 0.55 + 0.85), 'iron', bevel=0, rot=(0, -math.atan(z0 / 4.5), 0)))
    if lean_to:
        # a small shed against the left wall with a single sloping roof
        lw, ld, lh = 1.8, gd * 0.75, 2.3
        lx = -gw / 2 - lw / 2 - 0.02
        P.append(box('shed', (lw, ld, lh), (lx, 0.2, lh / 2), 'planks', bevel=0.015))
        P.append(box('shedroof', (lw + 0.5, ld + 0.5, 0.12), (lx - 0.05, 0.2, lh + 0.25), 'roof', bevel=0.02, rot=(0, -0.3, 0)))
        P.append(box('sheddoor', (0.08, 0.9, 1.7), (lx - lw / 2 - 0.02, 0.2, 0.95), 'timber', bevel=0.01))
    for i in range(patches):
        # bare brick patched with plaster, here and there on the ground floor
        px = rnd.uniform(-gw / 2 + 0.8, gw / 2 - 0.8)
        pz = rnd.uniform(0.9, 2.9)
        if abs(px) < 1.0:
            continue
        P.append(box('patch', (rnd.uniform(0.5, 1.2), 0.03, rnd.uniform(0.4, 0.9)), (px, -gd / 2 - 0.01, pz), 'plaster', bevel=0.005))
    o = finish(P, name)
    me = o.data
    roof_idx = [i for i, m in enumerate(me.materials) if m.name.split('.')[0] == 'roof']
    # moss creeping up from the eaves of the roof, greener near the bottom edge
    col = me.color_attributes.get('Col')
    if col:
        for poly in me.polygons:
            if poly.material_index in roof_idx:
                for li in poly.loop_indices:
                    v = me.vertices[me.loops[li].vertex_index].co
                    k = max(0.0, min(1.0, 1.0 - (abs(v.y) / (d / 2 + 0.45))))   # 0 at the eaves, 1 at the ridge
                    m = (1 - k) * rnd.uniform(0.35, 0.6)
                    c = col.data[li].color
                    col.data[li].color = (c[0] * (1 - m * 0.45), c[1] * (1 - m * 0.15), c[2] * (1 - m * 0.55), 1.0)
    # a sagging ridge and a slight lean: old timber settles
    if sag or lean:
        top_z = max(v.co.z for v in me.vertices)
        for v in me.vertices:
            if v.co.z > H1 + 0.5:
                if sag:
                    k = (v.co.z - (H1 + 0.5)) / max(0.1, top_z - H1 - 0.5)
                    v.co.z -= sag * k * (1 - (2 * v.co.x / (w + 1.0)) ** 2)
                if lean:
                    v.co.x += lean * (v.co.z - H1 - 0.5)
    for n, loc in marks:
        marker(o, n, loc)
    return o


def observatory(name):
    """the town's landmark (12/09 review: 'no landmark or skyline'): a round stone star-tower with string courses,
    narrow lit windows, a battlemented gallery, a ribbed dome and a great armillary sphere on top"""
    P = []
    R = 3.2
    Hh = 17.0
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=R, depth=Hh, location=(0, 0, Hh / 2))
    o = bpy.context.active_object
    o.data.materials.append(MATS['granite'])
    P.append(o)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=R + 0.5, depth=1.0, location=(0, 0, 0.5))
    o = bpy.context.active_object
    o.data.materials.append(MATS['granite'])
    P.append(o)
    for z in (4.5, 9.0, 13.5):   # string courses
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=R + 0.14, depth=0.3, location=(0, 0, z))
        o = bpy.context.active_object
        o.data.materials.append(MATS['granite'])
        P.append(o)
    for i, z in enumerate((3.0, 7.0, 11.5, 15.2)):   # narrow lit windows spiralling up
        a = i * 1.7
        x, y = math.cos(a) * (R + 0.02), math.sin(a) * (R + 0.02)
        P.append(box('slit', (0.32, 0.32, 1.1), (x, y, z), 'glow', bevel=0, rot=(0, 0, a)))
        P.append(box('slitf', (0.55, 0.4, 1.35), (math.cos(a) * (R - 0.05), math.sin(a) * (R - 0.05), z), 'granite', bevel=0.02, rot=(0, 0, a)))
    # the gallery: a wider ring on corbels, with merlons around the edge
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=R + 1.0, depth=0.5, location=(0, 0, Hh + 0.25))
    o = bpy.context.active_object
    o.data.materials.append(MATS['granite'])
    P.append(o)
    for i in range(16):
        a = i / 16 * math.pi * 2
        P.append(box('corbel', (0.5, 0.35, 0.7), (math.cos(a) * (R + 0.5), math.sin(a) * (R + 0.5), Hh - 0.3), 'granite', bevel=0.02, rot=(0, 0, a)))
        if i % 2 == 0:
            P.append(box('merlon', (0.6, 0.45, 0.8), (math.cos(a) * (R + 0.8), math.sin(a) * (R + 0.8), Hh + 0.9), 'granite', bevel=0.03, rot=(0, 0, a)))
    # the dome: ribs of timber over a slate shell
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=R - 0.3, location=(0, 0, Hh + 0.5))
    o = bpy.context.active_object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    o.data.materials.append(MATS['roof'])
    P.append(o)
    for i in range(8):
        a = i / 8 * math.pi * 2
        for k in range(6):
            t = (k + 0.5) / 6 * math.pi / 2
            P.append(box('rib', (0.14, 0.18, 0.55), (math.cos(a) * math.cos(t) * (R - 0.25), math.sin(a) * math.cos(t) * (R - 0.25),
                                                      Hh + 0.5 + math.sin(t) * (R - 0.25)), 'timber', bevel=0, rot=(0, -(math.pi / 2 - t), a)))
    return finish(P, name)


def wall_segment(name, length=8.0, height=5.5, thick=1.4):
    """a stretch of the town wall: battered base, walkway, merlons, a buttress at each end"""
    P = []
    P.append(box('wbase', (length, thick + 0.5, 1.2), (0, 0, 0.6), 'granite', bevel=0.05))
    P.append(box('wall', (length, thick, height), (0, 0, height / 2), 'granite', bevel=0.04))
    P.append(box('walk', (length + 0.1, thick + 0.3, 0.3), (0, 0, height + 0.15), 'granite', bevel=0.03))
    n = int(length / 1.0)
    for i in range(n):
        if i % 2 == 0:
            P.append(box('merlon', (0.8, 0.5, 0.9), (-length / 2 + 0.5 + i * (length - 1.0) / (n - 1), -thick / 2 + 0.25, height + 0.75), 'granite', bevel=0.03))
    for s in (-1, 1):
        P.append(box('butt', (1.0, 1.0, height * 0.75), (s * (length / 2 - 0.5), -thick / 2 - 0.45, height * 0.375), 'granite', bevel=0.04))
    return finish(P, name)


def wall_tower(name, size=4.2, height=9.5):
    P = []
    P.append(box('tbase', (size + 0.6, size + 0.6, 1.4), (0, 0, 0.7), 'granite', bevel=0.05))
    P.append(box('tower', (size, size, height), (0, 0, height / 2), 'granite', bevel=0.05))
    for i in range(4):
        for k in range(3):
            a = i * math.pi / 2
            off = -size / 2 + 0.6 + k * (size - 1.2) / 2
            x = math.cos(a) * (size / 2) - math.sin(a) * off
            y = math.sin(a) * (size / 2) + math.cos(a) * off
            P.append(box('tmerlon', (0.7, 0.7, 1.0), (x, y, height + 0.5), 'granite', bevel=0.03))
    P.append(box('tslit', (0.25, 0.1, 1.0), (0, -size / 2 - 0.02, height * 0.65), 'glow', bevel=0))
    return finish(P, name)


def portal_arch(name):
    """a stone arch for the star portals: stepped plinths, pillars with capitals, a ring of wedge stones, a keystone"""
    P = []
    span = 3.2
    for s in (-1, 1):
        x = s * (span / 2 + 0.45)
        P.append(box('base', (1.2, 1.2, 0.5), (x, 0, 0.25), 'granite', bevel=0.05))
        P.append(box('pillar', (0.85, 0.85, 3.4), (x, 0, 2.2), 'granite', bevel=0.04))
        for k in range(4):   # drum joints
            P.append(box('drum', (0.9, 0.9, 0.06), (x, 0, 0.9 + k * 0.8), 'granite', bevel=0.01))
        P.append(box('capital', (1.15, 1.15, 0.35), (x, 0, 4.05), 'granite', bevel=0.05))
    r = span / 2 + 0.45
    n = 11
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        big = i == n // 2
        P.append(box('vouss', (0.5 if not big else 0.62, 0.9 if not big else 1.0, 0.75 if not big else 0.95),
                     (math.cos(a) * r, 0, 4.2 + math.sin(a) * r), 'granite', bevel=0.04, rot=(0, -(a - math.pi / 2), 0)))
    P.append(box('steps', (span + 2.6, 2.2, 0.22), (0, 0, 0.11), 'granite', bevel=0.04))
    P.append(box('steps2', (span + 1.8, 1.5, 0.2), (0, 0, 0.3), 'granite', bevel=0.04))
    return finish(P, name)


objs = [
    house('house_A', 7.0, 5.6, floors=2, chimney=True, sign=True, balcony=True, patches=3, seed=1),
    house('house_B', 6.0, 5.0, floors=2, roof_pitch=48, chimney=False, side_stair=True, sag=0.18, seed=2),
    house('house_C', 8.0, 5.6, floors=1, roof_pitch=38, chimney=True, lean_to=True, patches=4, sag=0.12, seed=3),
    house('house_D', 5.2, 5.4, floors=3, roof_pitch=50, chimney=True, sign=True, lean=0.025, seed=4),
    house('house_E', 6.5, 5.2, floors=2, roof_pitch=44, chimney=True, patches=5, sag=0.22, lean=-0.02, seed=5),
    house('house_F', 7.5, 6.0, floors=2, roof_pitch=40, chimney=False, balcony=True, lean_to=True, seed=6),
    house('house_G', 5.6, 5.0, floors=2, roof_pitch=52, chimney=True, side_stair=True, sag=0.2, lean=0.03, seed=7),
    house('house_H', 6.8, 5.4, floors=3, roof_pitch=46, chimney=True, balcony=True, patches=2, seed=8),
    portal_arch('portal_arch'),
    observatory('observatory'),
    wall_segment('wall_seg'),
    wall_tower('wall_tower'),
]
# lay them out side by side so they don't overlap in the file (the game places them itself)
for i, o in enumerate(objs):
    o.location.x = i * 14
for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        print('PIECE', o.name, len(o.data.polygons), 'faces', tuple(round(v, 2) for v in o.dimensions))
bpy.ops.object.select_all(action='SELECT')
# Draco-compressed (the game decodes it with lib3d/jsm/libs/draco): a few MB instead of ~14
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE',
                          export_apply=True, export_materials='EXPORT', export_draco_mesh_compression_enable=True,
                          export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
                          export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
                          export_draco_color_quantization=8)
print('DONE', OUT)
