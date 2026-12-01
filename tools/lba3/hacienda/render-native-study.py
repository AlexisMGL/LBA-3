"""Render existing scenery GLBs for reference; never modify those source assets."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[3]
out=root/'assetsSource/lba3/environments/hacienda/tripo-pack-v1/02_rooms/R10/game-design-v3'
report=json.loads((out/'lba2-observations.json').read_text())
for index in [19,20]:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 scene=bpy.context.scene
 scenery=next(s['sceneryIndex'] for s in report['scenes'] if s['index']==index)
 bpy.ops.import_scene.gltf(filepath=str(root/f'www/models/lba2/iso_scenes/{scenery}.glb'))
 meshes=[o for o in scene.objects if o.type=='MESH']
 pts=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
 lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
 center=(lo+hi)/2;span=max(hi.x-lo.x,hi.y-lo.y)
 scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=1200;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
 sh=scene.display.shading;sh.light='STUDIO';sh.color_type='TEXTURE';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.background_type='WORLD'
 scene.world.color=(.3,.3,.3)
 bpy.ops.object.light_add(type='AREA',location=center+Vector((0,0,40)));bpy.context.object.data.energy=25000;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=35
 bpy.ops.object.camera_add(location=center+Vector((span,-span,span)))
 cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=span*1.5;scene.camera=cam
 scene.view_settings.view_transform='Standard'
 scene.render.filepath=str(out/f'lba2-scene-{index}.png');bpy.ops.render.render(write_still=True)
 print('NATIVE_REFERENCE',index,tuple(lo),tuple(hi))
