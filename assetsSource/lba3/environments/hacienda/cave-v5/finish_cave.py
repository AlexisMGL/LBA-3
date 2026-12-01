"""Texture the authored cave with the original LBA2 cave pixels, preserving V4."""
import bpy,json,shutil,math
from pathlib import Path
from mathutils import Vector
ROOT=Path('C:/amgl-pr/lba2remake');OUT=ROOT/'assetsSource/lba3/environments/hacienda/cave-v5';BASE=OUT.parent/'cave-v4'
scene=bpy.context.scene
if not scene.name.startswith('Hacienda_Grotte'):raise RuntimeError('Open the authored cave scene before applying this pass')
def texture_mat(name,role):
 mat=bpy.data.materials.new(name);mat.use_nodes=True;nodes=mat.node_tree.nodes;links=mat.node_tree.links;bsdf=nodes.get('Principled BSDF')
 for suffix,target,color in [('albedo','Base Color','sRGB'),('roughness','Roughness','Non-Color'),('normal','Normal','Non-Color')]:
  image=bpy.data.images.load(str(OUT/f'textures/{role}-{suffix}.png'),check_existing=False);image.colorspace_settings.name=color;image.pack()
  tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.interpolation='Linear';tex.extension='REPEAT'
  if suffix=='normal':
   normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.5;links.new(tex.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],bsdf.inputs[target])
  else:links.new(tex.outputs['Color'],bsdf.inputs[target])
 return mat
ground=texture_mat('LBA2 grotte — terre et gravier','floor');rock=texture_mat('LBA2 grotte — roche brute','rock')
floor_objects=[];rock_objects=[]
for obj in scene.objects:
 if obj.type!='MESH':continue
 if obj.name.startswith('Pavage continu') or obj.name.startswith('Support continu'):floor_objects.append(obj)
 if obj.name.startswith(('Strate sculptee','Cave_Wall','CUTAWAY_Wall','Eperon naturel','Socle de grotte')):rock_objects.append(obj)
for obj in floor_objects+rock_objects:
 is_floor=obj in floor_objects;mat=ground if is_floor else rock
 obj.data.materials.clear();obj.data.materials.append(mat)
 uv=obj.data.uv_layers.active or obj.data.uv_layers.new(name='Native_cave_UV')
 for poly in obj.data.polygons:
  poly.material_index=0
  for li in poly.loop_indices:
   vertex=obj.matrix_world@obj.data.vertices[obj.data.loops[li].vertex_index].co
   if is_floor and abs(poly.normal.z)>.5:uv.data[li].uv=(vertex.x/30,vertex.y/25)
   elif is_floor:uv.data[li].uv=((vertex.y if abs(poly.normal.x)>abs(poly.normal.y) else vertex.x)/30,vertex.z/25)
   else:
    normal=poly.normal
    uv.data[li].uv=((vertex.y if abs(normal.x)>abs(normal.y) else vertex.x)/5,vertex.z/5)
# The old per-tile joints should not remain in a natural continuous rock floor.
for obj in floor_objects:
 if not obj.name.startswith('Pavage continu'):continue
 for v in obj.data.vertices:
  for axis in [0,1]:
   nearest=round(v.co[axis]/.625)*.625
   if abs(v.co[axis]-nearest)<.02:v.co[axis]=nearest
 obj.data.update()
scene.name='Hacienda_Grotte_V5'
bpy.context.view_layer.update()
for f in ['level-design.json','collisions.json']:shutil.copyfile(BASE/f,OUT/f)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'grotte-hacienda.blend'))
excluded={'Actors review','Water','Ceiling','Cutaway'}
export_objects=[o for o in scene.objects if o.type=='MESH' and not o.hide_render and not any(c.name.split('.')[0] in excluded for c in o.users_collection)]
collection=bpy.data.collections.new('Runtime V5');scene.collection.children.link(collection);copies=[];dynamic=[]
for o in export_objects:
 if (o.parent and o.parent.name.startswith('GATE_')) or o.name.startswith('INTERACT_'):dynamic.append(o);continue
 duplicate=o.copy();duplicate.data=o.data.copy();duplicate.parent=None;collection.objects.link(duplicate);duplicate.matrix_world=o.matrix_world.copy();copies.append(duplicate)
for o in scene.objects:o.select_set(False)
for o in copies:o.select_set(True)
bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join();merged=bpy.context.object;merged.name='Cave_Static'
for o in dynamic:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'cave.glb'),export_format='GLB',use_selection=True,export_apply=True,export_extras=True)
bpy.data.objects.remove(merged,do_unlink=True);bpy.data.collections.remove(collection)
(OUT/'authoring-receipt.json').write_text(json.dumps({'revision':'cave-v5','source':'finish_cave.py','base':'../cave-v4/grotte-hacienda.blend','floor_meshes':len(floor_objects),'rock_meshes':len(rock_objects),'texture_provenance':'textures/provenance.json','source_saved':True,'exported':True},indent=2),encoding='utf-8')
result={'source':str(OUT/'grotte-hacienda.blend'),'export':str(OUT/'cave.glb'),'floor_meshes':len(floor_objects),'rock_meshes':len(rock_objects)}
