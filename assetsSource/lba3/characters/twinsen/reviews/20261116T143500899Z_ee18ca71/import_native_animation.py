"""Add the full portable native rig to the dedicated review source, keeping its cameras."""
import bpy
import json
import sys
from pathlib import Path

directory = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.wm.open_mainfile(filepath=str(directory / 'character.blend'))
for obj in list(bpy.data.objects):
    if obj.type == 'MESH':
        bpy.data.objects.remove(obj, do_unlink=True)
bpy.context.scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(directory / 'character-animated.glb'))
rig = next(obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE')
expected = json.loads((directory / 'native-rig.json').read_text(encoding='utf-8'))
assert len(rig.data.bones) == len(expected['bones']), 'Native skeleton was truncated'
walk = next(action for action in bpy.data.actions if action.name == 'walk' or action.name.startswith('walk_'))
rig.animation_data_create()
for track in rig.animation_data.nla_tracks:
    track.mute = True
rig.animation_data.action = walk
if walk.slots:
    rig.animation_data.action_slot = walk.slots[0]
scene = bpy.context.scene
scene.render.fps = 30
scene.frame_start = 1
scene.frame_end = max(2, int(walk.frame_range[1]))
scene.frame_set(1)
rig['animation_source'] = 'Original LBA2 Quetch idle / walk / run, complete hierarchy'
rig['gameplay'] = 'Native LBA model in game; portable GLB for review and reuse'
bpy.ops.file.pack_all()
scene.frame_set(max(2, int(scene.frame_end * .37)))
scene.render.filepath = str(directory / 'animated-export.png')
bpy.ops.render.render(write_still=True)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(directory / 'character.blend'))
(directory / 'animation-export.json').write_text(json.dumps({
    'bones': len(rig.data.bones), 'actions': [action.name for action in bpy.data.actions],
    'active': walk.name, 'fps': scene.render.fps, 'frame_end': scene.frame_end,
    'format': 'Full native Quetch hierarchy; idle, walk, run; in-place clips',
    'game': 'Original native rig, shader and animation runtime'
}, indent=2), encoding='utf-8')
print('NATIVE_ANIMATION_SOURCE_READY')
