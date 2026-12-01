"""Import a saved studio revision into a dedicated Blender process; never edit sources."""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

directory = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
data = json.loads((directory / 'mesh.json').read_text(encoding='utf-8'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# Engine Y-up -> Blender Z-up; forward +Z -> -Y. Proper rotation, no mirror.
verts = [(x, -z, y) for x, y, z in data['vertices']]
mesh = bpy.data.meshes.new('LBA2_palette_mesh')
mesh.from_pydata(verts, [], data['faces'])
mesh.update()
if data.get('cornerNormals'):
    custom=[]
    for face,normals in zip(mesh.polygons,data['cornerNormals']):
        face.use_smooth=bool(normals and all(normals))
        for j in range(len(face.vertices)):
            normal=normals[j] if normals and normals[j] else None
            custom.append((normal[0],-normal[2],normal[1]) if normal else tuple(face.normal))
    mesh.normals_split_custom_set(custom)
character = bpy.data.objects.new('character_review', mesh)
bpy.context.collection.objects.link(character)
materials = {}
for face, rgb in zip(mesh.polygons, data['colors']):
    key = tuple(rgb)
    if key not in materials:
        material = bpy.data.materials.new('palette_' + '_'.join(map(str, rgb)))
        material.use_nodes = True
        def linear(v):
            v /= 255
            return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
        color = tuple(linear(v) for v in rgb) + (1,)
        material.diffuse_color = color
        bsdf = material.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = color
        bsdf.inputs['Roughness'].default_value = 1
        materials[key] = len(mesh.materials)
        mesh.materials.append(material)
    face.material_index = materials[key]

image = bpy.data.images.load(str(directory / 'atlas.png'))
image.pack()
atlas = bpy.data.materials.new('LBA2_original_atlas')
atlas.use_nodes = True
nodes = atlas.node_tree.nodes
tex = nodes.new('ShaderNodeTexImage')
tex.image = image
tex.interpolation = 'Closest'
bsdf = nodes.get('Principled BSDF')
atlas.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
atlas.node_tree.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value = 1
atlas_index = len(mesh.materials)
mesh.materials.append(atlas)
uv_layer = mesh.uv_layers.new(name='LBA2_atlas_uv')
for face, uv in zip(mesh.polygons, data['uvs']):
    if uv:
        face.material_index = atlas_index
        for loop, coord in zip(face.loop_indices, uv):
            uv_layer.data[loop].uv = (coord[0], 1 - coord[1])

character['stage'] = 'visual-review; static mesh; no gameplay integration'
character['character_id'] = data.get('characterId', '')
character['skin_id'] = data.get('skinId', 'default')
character['source'] = json.dumps(data['source'])
height = data['bounds'][1][1] - data['bounds'][1][0]
center = Vector((0, 0, height * .52))
scene = bpy.context.scene
# CPU rendering keeps review generation independent of graphics drivers and of
# Eevee's renamed engine identifiers between Blender versions.
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.render.resolution_x = 640
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.world.color = (.17, .19, .21)
scene.view_settings.view_transform = 'Standard'

bpy.ops.object.camera_add()
camera = bpy.context.object
camera.name = 'review_camera'
camera.data.type = 'ORTHO'
camera.data.ortho_scale = max(height * 1.35, .5)
scene.camera = camera
for name, location, energy, size in [
    ('key', (height * 2, -height * 3, height * 4), 350, 4),
    ('fill', (-height * 3, -height, height * 2), 180, 5),
    ('rim', (height, height * 2, height * 3), 220, 3)
]:
    bpy.ops.object.light_add(type='AREA', location=location)
    light = bpy.context.object
    light.name = name
    light.data.energy = energy
    light.data.size = size
    light.rotation_euler = (center - light.location).to_track_quat('-Z', 'Y').to_euler()

for name, angle in [('front', 0), ('profile', 90), ('back', 180), ('three_quarter', 35)]:
    theta = math.radians(angle)
    camera.location = (math.sin(theta) * height * 3, -math.cos(theta) * height * 3, height * .85)
    camera.rotation_euler = (center - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(directory / (name + '.png'))
    bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
character.select_set(True)
bpy.context.view_layer.objects.active = character
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_location = center
            area.spaces.active.region_3d.view_distance = max(height * 2, 1)
            area.spaces.active.shading.type = 'MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(directory / 'character.blend'))
print('LBA3_REVIEW_COMPLETE')
