"""Exact geometry study for the design, not a finished game environment."""
import bpy,json,math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'assetsSource/lba3/environments/hacienda/tripo-pack-v1/02_rooms/R10/game-design-v3'
d=json.loads((OUT/'level-design.json').read_text())
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.render.resolution_x=1400;sc.render.resolution_y=1100;sc.render.resolution_percentage=100
sh=sc.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.background_type='WORLD';sc.world.color=(.8,.8,.8)
sc.view_settings.view_transform='Standard'
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);return m
stone=mat('Existing masonry warm cream',(.65,.52,.34));floor=mat('Lower dry chamber',(.57,.49,.35));rock=mat('Violet rock',(.29,.25,.37));upper=mat('Upper terrace',(.58,.38,.55));mid=mat('Middle terrace',(.33,.57,.54));water=mat('Water separate',(.12,.43,.49));red=mat('Enemy placement only',(.65,.18,.14));gold=mat('Lever separate',(.91,.65,.18));blue=mat('Optional landing',(.36,.57,.68))
def mesh(name,verts,faces,m):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);o.data.materials.append(m);return o
def box(n,r,z0,z1,m):
 a,b,c,e=r;return mesh(n,[(a,b,z0),(c,b,z0),(c,e,z0),(a,e,z0),(a,b,z1),(c,b,z1),(c,e,z1),(a,e,z1)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
poly=d['outline'];N=len(poly)
mesh('Room footprint',[(x,y,-.8) for x,y in poly]+[(x,y,-.1) for x,y in poly],[tuple(range(N-1,-1,-1)),tuple(range(N,N*2))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],floor)
for s in d['surfaces']:
 a,b,c,e=s['rect']
 if 'height'in s:box(s['id'],s['rect'],-.1,s['height'],upper if s['height']==2.5 else mid)
 else:
  h=[2.5,2.5,1.25,1.25] if s['id']=='ramp_north' else [1.25,0,0,1.25]
  mesh(s['id'],[(a,b,-.1),(c,b,-.1),(c,e,-.1),(a,e,-.1)]+[(x,y,z) for (x,y),z in zip([(a,b),(c,b),(c,e),(a,e)],h)],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mid)
box('Water surface proxy',d['water']['rect'],0,.03,water)
for p in d['optional_platforms']:box(p['id'],p['rect'],0,p['height'],blue)
for o in d['obstacles']:box(o['id'],o['rect'],0,o['height'],rock)
# Back wall only in cutaway; leave portal intervals open. No lettering geometry.
box('North wall west',[5,-.5,10,0],2.5,6.5,rock);box('North wall east',[12.5,-.5,17.5,0],2.5,6.5,rock)
box('Upper doorway lintel',[10,-.5,12.5,0],5.5,6.5,stone)
box('East wall north',[30,5,30.5,11.25],0,4,rock);box('East wall south',[30,13.75,30.5,18.75],0,4,rock)
box('Workshop doorway lintel',[30,11.25,30.5,13.75],3,4,stone)
box('Quay wall north',[-.5,8.75,0,16.25],0,3,rock);box('Quay wall south',[-.5,18.75,0,21.25],0,3,rock)
box('Quay doorway lintel',[-.5,16.25,0,18.75],2.7,3.3,stone)
def marker(n,p,m):
 x,y,z=p;bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=.4,location=(x,y,z+1.1));o=bpy.context.object;o.name=n+' head';o.data.materials.append(m)
 box(n+' reserved actor proxy',[x-.35,y-.25,x+.35,y+.25],z,z+.9,m)
marker('E1',d['combat']['spawn'],red);marker('E2 optional',d['upper_enemy']['spawn'],red)
box('Lever S1',[7.2,2.8,7.8,3.4],2.5,3.3,gold)
# Scale figure at entrance. This is explicitly a scale proxy, not Arthur art.
marker('Player scale proxy',[28.125,12.5,0],blue)
center=Vector((15,12,1.5));bpy.ops.object.camera_add(location=center+Vector((-35,48,40)))
cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=43;sc.camera=cam
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'implantation.blend'))
sc.render.filepath=str(OUT/'implantation.png');bpy.ops.render.render(write_still=True)
