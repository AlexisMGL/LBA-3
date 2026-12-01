"""Inspect original brick volumes, separate from replacement prop GLBs."""
import bpy,json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[3];out=root/'assetsSource/lba3/environments/hacienda/tripo-pack-v1/02_rooms/R10/game-design-v3'
for index in [19,20]:
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 d=json.loads((out/f'native-grid-{index}.json').read_text());vs=[];faces=[]
 for cube in d['cubes']:
  a,z0,b=cube['min'];c,z1,e=cube['max'];n=len(vs)
  vs.extend([(a,b,z0),(c,b,z0),(c,e,z0),(a,e,z0),(a,b,z1),(c,b,z1),(c,e,z1),(a,e,z1)])
  faces.extend([tuple(n+i for i in f) for f in [(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])
 me=bpy.data.meshes.new('Original occupied brick columns');me.from_pydata(vs,[],faces);me.update();o=bpy.data.objects.new('Native grid volumes',me);bpy.context.scene.collection.objects.link(o)
 m=bpy.data.materials.new('Neutral inspection');m.diffuse_color=(.46,.39,.31,1);o.data.materials.append(m)
 sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.render.resolution_x=1200;sc.render.resolution_y=1000;sc.render.resolution_percentage=100
 sh=sc.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.background_type='WORLD';sc.world.color=(.12,.16,.18)
 center=Vector((20,20,3));bpy.ops.object.camera_add(location=center+Vector((-42,48,48)));cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=59;sc.camera=cam
 sc.render.filepath=str(out/f'native-grid-{index}.png');bpy.ops.render.render(write_still=True)
