"""Hacienda cave, authored locally through Blender Lab MCP. Seeded, no external assets."""
import bpy, math, random, json, shutil
from pathlib import Path
from mathutils import Vector
ROOT=Path('C:/amgl-pr/lba2remake')
OUT=ROOT/'assetsSource/lba3/environments/hacienda/cave-v4'
D=json.loads((OUT/'level-design.json').read_text(encoding='utf-8'))
rng=random.Random(2147)
print('CAVE_BUILD_BEGIN',flush=True)
previous=bpy.data.scenes.get('Hacienda_Grotte_V4')
if previous:previous.name='Hacienda_Grotte_Previous'
scene=bpy.data.scenes.new('Hacienda_Grotte_V4')
bpy.context.window.scene=scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES';scene.cycles.samples=32
scene.render.resolution_x=1500;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Grotte_world');scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.15,.19,.29,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.5
scene.view_settings.view_transform='Standard'
scene.view_settings.look='Medium High Contrast' if 'Medium High Contrast' in [] else 'None'
cols={}
for name in ['Architecture','Masonry','Rock strata','Fixtures','Native props','Water','Actors review','Ceiling','Cutaway']:
 c=bpy.data.collections.new(name);scene.collection.children.link(c);cols[name]=c
def material(n,c,rough=1,emission=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough
 if emission:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emission
 return m
rock=[material('Roche violette %02d'%i,(.22+i*.015,.18+i*.012,.28+i*.015)) for i in range(8)]
stone=[material('Calcaire chaud %02d'%i,(.48+i*.025,.36+i*.025,.22+i*.02)) for i in range(8)]
paving=[material('Dalle ancienne %02d'%i,(.35+i*.018,.30+i*.016,.23+i*.013)) for i in range(8)]
blue=material('Ceramique bleue LBA',(.075,.25,.36));mortar=material('Mortier en creux',(.25,.235,.23))
iron=material('Fer patine',(.12,.17,.19),.6);gold=material('Laiton',(.55,.35,.12),.5)
moss=material('Mousse discrete',(.17,.23,.12));glow=material('Verre ambre',(.95,.55,.13),.7,2.5)
water=material('Eau apercu seulement',(.045,.29,.36),.28)
def put(o,c):
 for coll in list(o.users_collection):coll.objects.unlink(o)
 cols[c].objects.link(o);return o
def mesh(n,v,f,m,c='Architecture'):
 me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(n,me);cols[c].objects.link(o)
 for mat in (m if isinstance(m,list) else [m]):o.data.materials.append(mat)
 return o
def box(n,r,z,h,m,c='Masonry'):
 x0,y0,x1,y1=r
 o=mesh(n,[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),(x0,y0,z+h),(x1,y0,z+h),(x1,y1,z+h),(x0,y1,z+h)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,c)
 return o
def inside(x,y):
 c=False;p=D['outline']
 for (a,b),(d,e) in zip(p,p[1:]+p[:1]):
  if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a:c=not c
 return c
def within(x,y,r):return r[0]<=x<=r[2] and r[1]<=y<=r[3]
def surface(x,y):
 for s in D['surfaces']:
  if within(x,y,s['rect']):return s
 return None
def zplane(s,x,y):
 if not s:return 0
 if 'height'in s:return s['height']
 return 2.5-(y-6.25)/5 if s['id']=='ramp_north' else 1.25-(x-20)/5
# Course-sized floor geometry, slope tops exactly share the navigation plane.
verts=[];faces=[];face_mats=[]
for row in range(40):
 for col in range(48):
  x=col*.625;y=row*.625
  if not inside(x+.3125,y+.3125):continue
  if within(x+.3125,y+.3125,D['water']['rect']):continue
  s=surface(x+.3125,y+.3125);gap=.012
  corners=[(x+gap,y+gap),(x+.625-gap,y+gap),(x+.625-gap,y+.625-gap),(x+gap,y+.625-gap)]
  n=len(verts);verts.extend([(a,b,-.48) for a,b in corners]+[(a,b,zplane(s,a,b)) for a,b in corners])
  for f in [(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:faces.append(tuple(n+i for i in f));face_mats.append(rng.randrange(8))
o=mesh('Pavage continu et rampes',verts,faces,paving)
for p,i in zip(o.data.polygons,face_mats):p.material_index=i
# Substrate below joints, with real thickness and a water recess.
poly=D['outline'];n=len(poly)
base=mesh('Socle de grotte',[(x,y,-1.5) for x,y in poly]+[(x,y,-.06) for x,y in poly],[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],rock[1])
cut=box('Cutter bassin',[1.875,9.375,6.25,15.625],-.7,2,rock[0])
bpy.context.view_layer.objects.active=base
mod=base.modifiers.new('Bassin reel','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cut;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cut,do_unlink=True)
# Raised terrace retaining courses articulate playable levels.
def masonry_edge(n,p,q,z0,h,depth=.25):
 a=Vector(p);b=Vector(q);d=b-a;L=d.length;t=d.normalized();normal=Vector((t.y,-t.x));rows=max(1,math.ceil(h/.3125))
 for row in range(rows):
  step=1.1;offset=-.55 if row%2 else 0;u=0
  while u<L-.01:
   length=min(L-u,step+(offset if u==0 else 0));mid=a+t*(u+length/2);rz=z0+row*h/rows
   obj=box(n,[-length/2,-depth/2,length/2,depth/2],rz,h/rows-.015,rng.choice(stone));obj.location.x=mid.x;obj.location.y=mid.y;obj.rotation_euler.z=math.atan2(t.y,t.x);u+=length
for name,p,q,z,h in [('Terrasse nord', (5,6.25),(11.25,6.25),0,2.5),('Terrasse nord',(15,6.25),(17.5,6.25),0,2.5),('Nord flanc',(17.5,0),(17.5,6.25),0,2.5),('Coursive sud',(7.5,16.25),(20,16.25),0,1.25),('Coursive nord',(15,12.5),(20,12.5),0,1.25),('Coursive ouest',(7.5,12.5),(7.5,16.25),0,1.25)]:masonry_edge(name,p,q,z,h)
# Sealed structural wall pieces; actual arch apertures applied before stone surrounds.
for i,(p,q) in enumerate(zip(poly,poly[1:]+poly[:1])):
 a=Vector(p);b=Vector(q);t=(b-a).normalized();normal=Vector((t.y,-t.x));L=(b-a).length
 foreground=(p[1]>=18.75 and q[1]>=18.75) or (p[0]<=3.75 and q[0]<=3.75)
 v=[]
 for h in [-1,6.5]:
  for j in [a,b,b+normal*1.2,a+normal*1.2]:v.append((j.x,j.y,h))
 wall=mesh('CUTAWAY_Wall_%02d'%i if foreground else 'Cave_Wall_%02d'%i,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],rock,'Cutaway' if foreground else 'Architecture')
 for face in wall.data.polygons:face.material_index=rng.randrange(len(rock))
 wall.hide_render=foreground
 # The port belongs to this segment if its anchor lies on the segment.
 for port in D['ports']:
  x,y,z=port['pos'];rel=Vector((x,y))-a;u=rel.dot(t)
  if u<-.001 or u>L+.001 or abs(rel.dot(normal))>.01:continue
  radius=port['width']/2;spring=1.9;coords=[(-radius,-.2),(radius,-.2),(radius,spring)]
  coords +=[(radius*math.cos(k*math.pi/16),spring+radius*math.sin(k*math.pi/16)) for k in range(1,17)]
  cv=[]
  for depth in [-1,3]:
   for horizontal,vertical in coords:
    pt=Vector((x,y))+t*horizontal+normal*depth;cv.append((pt.x,pt.y,z+vertical))
  cn=len(coords);cf=[tuple(range(cn-1,-1,-1)),tuple(range(cn,2*cn))]+[(j,(j+1)%cn,(j+1)%cn+cn,j+cn) for j in range(cn)]
  cutter=mesh('Cutter_'+port['id'],cv,cf,rock[0]);bpy.context.view_layer.objects.active=wall
  mod=wall.modifiers.new('Ouverture_'+port['id'],'BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
  wall['opening_id']=port['id'];wall['boolean_applied']=True
  # Voussoir arch, individual tapered stones, no blocked centre.
  for k in range(11):
   lo=k*math.pi/11+.009;hi=(k+1)*math.pi/11-.009;av=[]
   for depth in [-.24,.25]:
    for r,angle in [(radius,lo),(radius+.38,lo),(radius+.38,hi),(radius,hi)]:
     pt=Vector((x,y))+t*(r*math.cos(angle))+normal*depth;av.append((pt.x,pt.y,z+spring+r*math.sin(angle)))
  ar=mesh('Voussoir_'+port['id'],av,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],rng.choice(stone),'Masonry');ar.hide_render=False
  for side in [-1,1]:
   for course in range(6):
    center=Vector((x,y))+t*side*(radius+.19)
    obj=box('Jambage_'+port['id'],[-.19,-.28,.19,.28],z+course*spring/6,spring/6-.012,blue if course==2 else rng.choice(stone));obj.location.x=center.x;obj.location.y=center.y;obj.rotation_euler.z=math.atan2(t.y,t.x);obj.hide_render=False
  # Backed tunnel continues beyond each aperture: destination readable, not a false door.
  center=Vector((x,y))+normal*1.8
  ob=box('Tunnel_'+port['id'],[-radius,-2,radius,2],z-.1,.12,paving[2]);ob.location.x=center.x;ob.location.y=center.y;ob.rotation_euler.z=math.atan2(t.y,t.x)
 # Organic strata grow outward, never onto reserved navigation surfaces.
 if not foreground:
  sections=max(1,round(L/2.2))
  for j in range(sections):
   center=a+(b-a)*(j+.5)/sections+normal*.1
   if any((Vector(port['pos'][:2])-center).length<2.9 for port in D['ports']):continue
   rings=[];count=9;h=6.8+rng.random()*.8;rr=1.6+rng.random()*.5
   for layer in range(8):
    zz=layer*h/7;radius=rr*(.8+.15*math.sin(layer*2.1))+rng.random()*.15
    for k in range(count):
     theta=k*math.tau/count+.08*math.sin(layer);offset=Vector((math.cos(theta),math.sin(theta)))*radius
     # Limit inward intrusion to the wall skin (inside plane is -normal).
     inward=offset.dot(normal)
     inset=.55+.12*math.sin(j*2.3+layer*1.7)
     if inward<-inset:offset+=normal*(-inset-inward)
     rings.append((center.x+offset.x,center.y+offset.y,zz))
   rf=[]
   for layer in range(7):
    for k in range(count):
     aa=layer*count+k;bb=layer*count+(k+1)%count;cc=(layer+1)*count+(k+1)%count;dd=(layer+1)*count+k
     rf.extend([(aa,bb,dd),(bb,cc,dd)])
   rf.extend([tuple(range(count-1,-1,-1)),tuple(range(count*7,count*8))])
   cr=mesh('Strate sculptee',rings,rf,rock,'Rock strata')
   for face in cr.data.polygons:face.material_index=rng.randrange(8)
# Central natural spur, tapered and stratified rather than a block.
r=D['obstacles'][0]['rect'];cx=(r[0]+r[2])/2;cy=(r[1]+r[3])/2
vv=[]
for layer in range(6):
 for k in range(9):
  ang=k*math.tau/9;fac=1-.075*layer;vv.append((cx+math.cos(ang)*1.21*fac,cy+math.sin(ang)*1.53*fac,layer*.75))
ff=[]
for layer in range(5):
 for k in range(9):ff.extend([(layer*9+k,layer*9+(k+1)%9,(layer+1)*9+k),(layer*9+(k+1)%9,(layer+1)*9+(k+1)%9,(layer+1)*9+k)])
ff.append(tuple(range(45,54)))
o=mesh('Eperon naturel',vv,ff,rock,'Rock strata')
for p in o.data.polygons:p.material_index=rng.randrange(8)
for p in D['optional_platforms']:
 box('Plateforme_'+p['id'],p['rect'],-.65,p['height']+.53,stone[3]);r=p['rect'];box('Couronnement_'+p['id'],[r[0]-.04,r[1]-.04,r[2]+.04,r[3]+.04],p['height']-.12,.12,stone[6])
box('WATER_PREVIEW',D['water']['rect'],-.21,.015,water,'Water')
# Narrow blue bands are landmarks in the architecture, never written room banners.
for i in range(18):box('Frise mosaique',[7.5+i*.625,16.27,8.1+i*.625,16.29],.72,.18,blue)
def native(file,name,point,height,heading=0,collection='Native props'):
 before=set(scene.objects);bpy.ops.import_scene.gltf(filepath=str(file));new=set(scene.objects)-before
 bpy.context.view_layer.update();objects=[o for o in new if o.type=='MESH'];pts=[o.matrix_world@Vector(v) for o in objects for v in o.bound_box]
 if not pts:return
 lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)]);s=height/max(.001,hi.z-lo.z)
 group=bpy.data.objects.new(name,None);cols[collection].objects.link(group)
 norm=bpy.data.objects.new(name+'_normalise',None);cols[collection].objects.link(norm);norm.parent=group
 for obj in new:
  if obj.parent not in new:obj.parent=norm
  put(obj,collection)
 norm.scale=(s,s,s);norm.location=(-s*(lo.x+hi.x)/2,-s*(lo.y+hi.y)/2,-s*lo.z)
 group.location=point;group.rotation_euler.z=heading;group['native_source']=str(file.relative_to(ROOT));return group
lib=ROOT/'www/models/lba2/layouts'
for file,name,pt,h,ang in [
 ('CI_102_barrel.glb','Tonneau',(27.5,7.1,0),.95,0),('CA_143_wooden_box.glb','Caisse',(28.1,8.6,0),.78,.3),
 ('DI_015_pot.glb','Jarre',(5.8,4.6,2.5),.58,0),('CA_186_round_funny_chest.glb','Coffre secret',(4.05,9.9,1.25),.6,.2),
 ('CI_026_027_lamp.glb','Lampe',(29.6,10,2.1),.75,0)]:
 if (lib/file).exists():native(lib/file,name,pt,h,ang)
# Lever and gate are separate objects for runtime interaction.
box('Lever_base',[7.2,2.8,7.8,3.4],2.5,.65,stone[4],'Fixtures')
bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=.055,depth=.65,location=(7.5,3.1,3.32));handle=put(bpy.context.object,'Fixtures');handle.name='INTERACT_Lever';handle.data.materials.append(iron);handle.rotation_euler.x=-.6
bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=5,radius=.12,location=(7.5,3.27,3.57));put(bpy.context.object,'Fixtures').data.materials.append(gold)
for port in D['ports']:
 if port['id']=='D09':continue
 x,y,z=port['pos'];group=bpy.data.objects.new('GATE_'+port['id'],None);cols['Fixtures'].objects.link(group)
 for i in range(9):
  xx=x+(i-4)*.26 if port['id']=='D13' else x
  yy=y if port['id']=='D13' else y+(i-4)*.26
  bar=box('Barreau_'+port['id'],[xx-.035,yy-.035,xx+.035,yy+.035],z,2.9,iron,'Fixtures');bar.parent=group
 group['gate_id']=port['id']
for x,y,z in [(28.9,10.7,2),(12.8,.35,4.4),(6.6,3.8,4.8),(7.9,16.2,2.8)]:
 box('Support lanterne',[x-.13,y-.13,x+.13,y+.13],z,.55,iron,'Fixtures');box('Lanterne ambre',[x-.1,y-.1,x+.1,y+.1],z+.1,.3,glow,'Fixtures')
 data=bpy.data.lights.new('Lueur ambre','POINT');data.energy=65;data.color=(1,.65,.29);data.shadow_soft_size=.5;o=bpy.data.objects.new('Lueur ambre',data);cols['Fixtures'].objects.link(o);o.location=(x,y,z+.2)
# Review actors retain their native meshes; runtime loads real skeletons instead.
arthur=ROOT/'assetsSource/lba3/characters/arthur/reviews/20261116T135124625Z_a78bf7cc/character.glb'
if arthur.exists():native(arthur,'REVIEW_Arthur',(27.8,13,0),1.534,math.pi/2,'Actors review')
native(OUT/'references/tralu.glb','REVIEW_Tralu',(21.875,8.75,0),2.345,1,'Actors review')
native(OUT/'references/small-tralu.glb','REVIEW_PetitTralu',(17.5,14.375,1.25),1.224,0,'Actors review')
# A real ceiling exists in the source, deliberately hidden for LBA cutaway play.
ceiling=mesh('CEILING_cutaway',[(x,y,7.5) for x,y in poly]+[(x,y,8.1) for x,y in poly],[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],rock[2],'Ceiling');ceiling.hide_render=True
def area(name,loc,energy,color,size):
 data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.color=color;data.shape='DISK';data.size=size;o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((15,12,0))-o.location).to_track_quat('-Z','Y').to_euler()
area('Ouverture douce',(8,17,22),3500,(.82,.86,1),18)
area('Reflet chaud',(25,7,12),2000,(1,.73,.47),12)
area('Rebond mer',(-6,16,5),1100,(.25,.65,1),10)
camera_data=bpy.data.cameras.new('Camera_LBA');camera=bpy.data.objects.new('Camera_LBA',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera_data.type='ORTHO';camera_data.ortho_scale=41
camera.location=(-13,44,40);camera.rotation_euler=(Vector((15,12,1))-camera.location).to_track_quat('-Z','Y').to_euler()
for screen in bpy.data.screens:
 for area_ui in screen.areas:
  if area_ui.type=='VIEW_3D':area_ui.spaces.active.region_3d.view_perspective='CAMERA';area_ui.spaces.active.shading.type='SOLID'
# Continuous ramp and terrace substrates remain below the paving joints.
for s in D['surfaces']:
 x0,y0,x1,y1=s['rect'];corners=[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
 mesh('Support continu '+s['id'],[(x,y,-.1) for x,y in corners]+[(x,y,zplane(s,x,y)-.03) for x,y in corners],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],paving[2])
bpy.context.view_layer.update()
collisions=[]
for group in [o for o in cols['Native props'].objects if o.name.split('.')[0] in ['Tonneau','Caisse','Jarre','Coffre secret']]:
 pts=[o.matrix_world@Vector(v) for o in group.children_recursive if o.type=='MESH' for v in o.bound_box]
 if pts:collisions.append({'name':group.name,'rect':[min(p.x for p in pts),min(p.y for p in pts),max(p.x for p in pts),max(p.y for p in pts)],'minZ':min(p.z for p in pts),'maxZ':max(p.z for p in pts)})
(OUT/'collisions.json').write_text(json.dumps(collisions,indent=2),encoding='utf-8')
print('CAVE_SOURCE_SAVE',flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'grotte-hacienda.blend'))
# Merge only environment by material for a predictable runtime draw-call budget.
export_objects=[o for o in scene.objects if o.type=='MESH' and not o.hide_render and o not in set(cols['Actors review'].all_objects) and o not in set(cols['Water'].all_objects)]
runtime_collection=bpy.data.collections.new('Runtime optimized');scene.collection.children.link(runtime_collection)
static=[];dynamic=[]
for original in export_objects:
 if (original.parent and original.parent.name.startswith('GATE_')) or original.name.startswith('INTERACT_'):
  dynamic.append(original);continue
 clone=original.copy();clone.data=original.data.copy();clone.parent=None;runtime_collection.objects.link(clone);clone.matrix_world=original.matrix_world.copy();static.append(clone)
for o in scene.objects:o.select_set(False)
for o in static:o.select_set(True)
bpy.context.view_layer.objects.active=static[0];bpy.ops.object.join();merged=bpy.context.object;merged.name='Cave_Static'
for o in dynamic:o.select_set(True)
print('CAVE_EXPORT',flush=True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'cave.glb'),export_format='GLB',use_selection=True,export_apply=True,export_extras=True)
bpy.data.objects.remove(merged,do_unlink=True);bpy.data.collections.remove(runtime_collection)
print('CAVE_EXPORT_COMPLETE',flush=True)
metrics={'revision':'cave-v4','source':'build_cave.py','seed':2147,'objects':len(scene.objects),'meshes':len(export_objects),'triangles':sum(len(o.data.loop_triangles) for o in export_objects),'ports':D['ports'],'runtime':'see doc/lba3/reviews/grotte-v4/runtime-report.json','authoring':'initial construction via official Blender MCP; corrected export and saved source in isolated background Blender after interactive MCP timeout'}
(OUT/'authoring-receipt.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding='utf-8')
result={'blend':str(OUT/'grotte-hacienda.blend'),'glb':str(OUT/'cave.glb'),'objects':len(scene.objects),'status':'geometry exported; render and engine checks pending'}
