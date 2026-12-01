"""Render local LBA2 silhouette references only; no model or game asset is produced."""
import bpy, json, sys, math
from pathlib import Path
from mathutils import Vector
root = Path(sys.argv[sys.argv.index('--') + 1])
models = json.loads((root / 'native-models.json').read_text())
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for i, data in enumerate(models):
    offset = (i - 2) * 2.3
    mesh = bpy.data.meshes.new(data['label'])
    mesh.from_pydata([(x + offset, -z, y) for x,y,z in data['vertices']], [], data['faces'])
    mesh.update()
    obj = bpy.data.objects.new(data['label'], mesh)
    bpy.context.collection.objects.link(obj)
    mats = {}
    for face, color in zip(mesh.polygons, data['colors']):
        key = tuple(color)
        if key not in mats:
            mat = bpy.data.materials.new(str(key))
            mat.use_nodes=True
            mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = tuple((v/255)**2.2 for v in color) + (1,)
            obj.data.materials.append(mat)
            mats[key] = len(obj.data.materials)-1
        face.material_index = mats[key]
    if data.get('uvs'):
        atlas=bpy.data.materials.new('native_atlas')
        atlas.use_nodes=True
        tex=atlas.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(root / (str(data['id'])+'.png')))
        tex.interpolation='Closest'
        atlas.node_tree.links.new(tex.outputs['Color'],atlas.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
        atlas_id=len(mesh.materials)
        mesh.materials.append(atlas)
        uv_layer=mesh.uv_layers.new()
        for face,uv in zip(mesh.polygons,data['uvs']):
            if uv:
                face.material_index=atlas_id
                for loop,coord in zip(face.loop_indices,uv):
                    uv_layer.data[loop].uv=(coord[0],1-coord[1])
    bpy.ops.object.text_add(location=(offset-.7,-.7,-.26), rotation=(math.radians(70),0,0))
    text=bpy.context.object
    text.data.body=data['label']
    text.data.size=.15
scene = bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.render.resolution_x=1900
scene.render.resolution_y=650
scene.render.resolution_percentage=100
scene.world.color=(.45,.45,.45)
scene.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(1,-12,4))
camera=bpy.context.object
camera.rotation_euler=(Vector((0,0,.8))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'
camera.data.ortho_scale=12
scene.camera=camera
for location,energy in [((0,-4,6),1700),((-5,-1,4),800)]:
    bpy.ops.object.light_add(type='AREA',location=location)
    light=bpy.context.object
    light.data.energy=energy
    light.data.size=6
    light.rotation_euler=(Vector((0,0,.7))-light.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(root/'native-reference.png')
bpy.ops.render.render(write_still=True)
