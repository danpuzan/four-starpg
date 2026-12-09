# Packs Dan's slime homunculus (Hunyuan 3D model rigged on Mixamo) and its Mixamo clips into one game GLB:
# the skinned model from the first FBX, every other FBX's motion added as a named animation.
# Usage: blender -b --factory-startup -P tools/blender/slime.py -- <out.glb> <skin.fbx>=<name> <clip.fbx>=<name> ...
import bpy, sys

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
pairs = [a.rsplit('=', 1) for a in args[1:]]

bpy.ops.wm.read_factory_settings(use_empty=True)
rig = None
for i, (path, name) in enumerate(pairs):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    act = arm.animation_data.action
    act.name = name
    act.use_fake_user = True
    if i == 0:
        rig = arm
        rig.name = 'slime'
    else:
        for o in new:
            bpy.data.objects.remove(o)
# every clip as its own NLA strip so the exporter writes each one as a separate animation
rig.animation_data.action = None
for act in [a for a in bpy.data.actions]:
    track = rig.animation_data.nla_tracks.new()
    track.name = act.name
    track.strips.new(act.name, int(act.frame_range[0]), act)
    track.mute = True
for img in bpy.data.images:
    if img.size[0] > 2048:
        img.scale(2048, 2048)
print('CLIPS', [(a.name, tuple(a.frame_range)) for a in bpy.data.actions])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=85,
                          export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True)
print('DONE')
