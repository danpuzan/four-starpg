# Plays Mixamo moves on the hunched smoke wraith (no remodel): for every frame, each Mixamo joint's turn *since the clip's
# first frame* is applied to the matching wraith joint on top of the wraith's own hunched pose, turned to face the
# wraith's way. Legs have nothing to drive (the smoke hides them). Writes one action per clip, renders check frames,
# and exports a GLB with the clips. Usage:
#   blender -b --factory-startup -P tools/blender/retarget_wraith.py -- <wraith.glb> <out.glb> <renders prefix> <clip.fbx>=<name> ...
import bpy, sys, math
from mathutils import Matrix, Vector, Quaternion

args = sys.argv[sys.argv.index('--') + 1:]
WRAITH, OUT, SHOTS = args[0], args[1], args[2]
CLIPS = [a.rsplit('=', 1) for a in args[3:]]
MAP = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Spine2', 'neck': 'Neck', 'head': 'Head',
       'f_clav': 'LeftShoulder', 'f_arm': 'LeftArm', 'f_fore': 'LeftForeArm', 'f_hand': 'LeftHand',
       'b_clav': 'RightShoulder', 'b_arm': 'RightArm', 'b_fore': 'RightForeArm', 'b_hand': 'RightHand'}
# how much of each Mixamo turn the wraith takes: the zombie stands upright, the wraith is hunched, so full-strength
# hips/spine turns stretched it into a tall column at the top of the wind-up
STRENGTH = {'hips': 0.2, 'spine': 0.3, 'chest': 0.4, 'neck': 0.5, 'head': 0.6}
# the death needs the body to actually go down, so it keeps more of the hips/spine turn
STRENGTH_BY_CLIP = {'death': {'hips': 0.6, 'spine': 0.7, 'chest': 0.8, 'neck': 0.8, 'head': 0.8}}
ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'f_clav', 'f_arm', 'f_fore', 'f_hand', 'b_clav', 'b_arm', 'b_fore', 'b_hand']
# the wraith faces about (-0.86, -0.51) in Blender's ground plane; Mixamo characters face -Y
FACE = math.atan2(-0.51, -0.86) - math.atan2(-1, 0)
TURN = Quaternion((0, 0, 1), FACE)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=WRAITH)
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
rest = {n: (rig.matrix_world @ rig.data.bones[n].matrix_local).to_quaternion() for n in ORDER}
sc = bpy.context.scene

def bone_world_q(arm, pb):
    return (arm.matrix_world @ pb.matrix).to_quaternion()

made = []
for path, name in CLIPS:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    src = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE')
    sact = src.animation_data.action
    f0, f1 = int(sact.frame_range[0]), int(sact.frame_range[1])
    pre = lambda n: src.pose.bones.get('mixamorig:' + n) or src.pose.bones.get(n)
    sc.frame_set(f0)
    ref = {w: bone_world_q(src, pre(m)) for w, m in MAP.items()}
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        for w in ORDER:
            m = MAP[w]
            delta = bone_world_q(src, pre(m)) @ ref[w].inverted()
            delta = TURN @ delta @ TURN.inverted()                    # the move, turned to face the wraith's way
            delta = Quaternion().slerp(delta, STRENGTH_BY_CLIP.get(name, STRENGTH).get(w, 1.0))
            want = delta @ rest[w]                                    # applied on top of the wraith's hunch
            pb = rig.pose.bones[w]
            cur = rig.matrix_world.inverted() @ (rig.matrix_world @ pb.matrix)
            loc, _, scale = cur.decompose()
            pb.matrix = Matrix.LocRotScale(loc, (rig.matrix_world.to_quaternion().inverted() @ want), scale)
            bpy.context.view_layer.update()
        for w in ORDER:
            rig.pose.bones[w].keyframe_insert('rotation_quaternion', frame=f - f0 + 1)
    act.use_fake_user = True
    made.append((name, f1 - f0 + 1))
    for o in [o for o in bpy.data.objects if o not in before]:
        bpy.data.objects.remove(o)
print('MADE', made)

# check renders: a few frames of each clip from the front, like the drawing
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 1.25
cam.location = (0.05, -5, 0.6)
cam.rotation_euler = (math.radians(90), 0, 0)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy = 3
sun.rotation_euler = (math.radians(40), 0, math.radians(30))
sc.collection.objects.link(sun)
w = bpy.data.worlds.new('w'); w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.12, 0.14, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.5
sc.world = w
sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.device = 'CPU'
sc.render.resolution_x = 420; sc.render.resolution_y = 420
for name, n in made:
    rig.animation_data.action = bpy.data.actions[name]
    for i, f in enumerate([1, int(n * 0.2), int(n * 0.34), int(n * 0.5), int(n * 0.75)]):
        sc.frame_set(max(1, f))
        sc.render.filepath = '%s_%s_%d.png' % (SHOTS, name, i)
        bpy.ops.render.render(write_still=True)

# export: every clip as its own NLA strip
rig.animation_data.action = None
for name, n in made:
    t = rig.animation_data.nla_tracks.new()
    t.name = name
    t.strips.new(name, 1, bpy.data.actions[name])
    t.mute = True
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85,
                          export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True)
print('DONE')
