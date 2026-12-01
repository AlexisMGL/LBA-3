"""Arthur / yellow hoodie: authored garment surfaces over an original Quetch face.
Run via build.cjs. Blender works in a dedicated process. Game axes: Y up, +Z forward.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

SOURCE = Path(__file__).resolve().parent
OUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
base = json.loads((SOURCE / 'references/twinsen_base.json').read_text(encoding='utf-8'))
recipe = json.loads((OUT / 'parameters.json').read_text(encoding='utf-8'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

GOLD = '#e6b943'
DARK_GOLD = '#bc8d2d'
LIGHT_GOLD = '#f3d67d'
DENIM = '#31475b'
THREAD = '#536a7c'
CREAM = '#e8e0c9'
SOLE = '#27343d'
HAIR = '#493125'
SKIN = '#b78465'
objects = []

def rgba(color):
    if isinstance(color, str):
        return tuple(int(color[i:i+2], 16) / 255 for i in (1, 3, 5)) + (1,)
    return tuple(v / 255 for v in color[:3]) + (1,)

material = bpy.data.materials.new('Arthur_palette')
material.use_nodes = True
nodes = material.node_tree.nodes
color_node = nodes.new('ShaderNodeVertexColor')
color_node.layer_name = 'Col'
bsdf = nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value = .86
material.node_tree.links.new(color_node.outputs['Color'], bsdf.inputs['Base Color'])

def p(v):
    x, y, z = v
    return (x * recipe['width'], -z * recipe['depth'], y)

def paint(obj, color, face_colors=None):
    mesh = obj.data
    attr = mesh.color_attributes.get('Col') or mesh.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
    for face in mesh.polygons:
        value = rgba(face_colors[face.index] if face_colors else color)
        for loop in face.loop_indices:
            attr.data[loop].color_srgb = value
    mesh.materials.clear()
    mesh.materials.append(material)

def mesh_object(name, vertices, faces, color, face_colors=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p(v) for v in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    paint(obj, color, face_colors)
    for face in mesh.polygons:
        face.use_smooth = smooth
    obj['arthur_asset'] = True
    objects.append(obj)
    return obj

def ellipse(center, rx, rz, n=16):
    x, y, z = center
    return [(x + math.sin(i * math.tau/n)*rx, y, z + math.cos(i * math.tau/n)*rz) for i in range(n)]

def loft(name, sections, color, n=16, caps=True, smooth=False):
    # Sections are (x, y, z, width, depth); shared rings define a continuous surface.
    vertices = []
    for x, y, z, rx, rz in sections:
        vertices.extend(ellipse((x, y, z), rx, rz, n))
    faces = []
    for k in range(len(sections)-1):
        for i in range(n):
            j = (i+1) % n
            faces.append((k*n+i, k*n+j, (k+1)*n+j, (k+1)*n+i))
    if caps:
        faces.append(tuple(reversed(range(n))))
        faces.append(tuple((len(sections)-1)*n+i for i in range(n)))
    return mesh_object(name, vertices, faces, color, smooth=smooth)

def stroke(name, points, radius, color, segments=6):
    # A small authored seam or cord, converted to a portable polygon mesh.
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 2
    curve.bevel_depth = radius
    curve.bevel_resolution = 0
    curve.resolution_u = 1
    spline = curve.splines.new('POLY')
    spline.points.add(len(points)-1)
    for point, value in zip(spline.points, points):
        point.co = (*p(value), 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.object
    paint(obj, color)
    obj['arthur_asset'] = True
    objects.append(obj)
    return obj

def fuse(name, parts, color, voxel=.008, ratio=.2):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
        objects.remove(obj)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    remesh = obj.modifiers.new('Continuous cloth volume', 'REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = voxel
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    decimate = obj.modifiers.new('LBA silhouette topology', 'DECIMATE')
    decimate.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=decimate.name)
    paint(obj, color)
    for face in obj.data.polygons:
        face.use_smooth = True
    objects.append(obj)
    return obj

# Keep the recognizable Quetch face and hands, remove ponytail, original clothes,
# and all accessories. Face edits soften the jaw without making a different species.
vertices = base['vertices']
faces, colors = [], []
for face, index in zip(base['faces'], base['colors']):
    bones = [base['boneIds'][v] for v in face]
    head = all(b == 14 for b in bones) and index // 16 != 1
    hands = all(b in (5, 7) for b in bones)
    neck = all(b in (3, 14) for b in bones) and index // 16 == 2
    if head or hands or neck:
        faces.append(face)
        colors.append([162, 117, 89] if head and index // 16 == 13 else base['palette'][index*3:index*3+3])
edited = []
for i, v in enumerate(vertices):
    x, y, z = v
    if base['boneIds'][i] == 14 and y < 1.39:
        x = .014 + (x-.014) * .96
    edited.append((x, y, z))
mesh_object('Arthur_Quetch_face_and_hands', edited, faces, SKIN, colors)

# New pullover with shaped chest, an eased hem, and shoulder/sleeve union.
torso = loft('Pullover_body', [(0,.685,.034,.152,.115), (0,.715,.037,.164,.124),
    (0,.79,.041,.178,.139), (0,.96,.037,.183,.142), (0,1.105,.035,.189,.119),
    (0,1.15,.035,.186,.105), (0,1.2,.045,.098,.077), (0,1.221,.05,.068,.064)], GOLD)
parts = [torso]
for sign in (-1,1):
    parts.append(loft('Sleeve', [(sign*.157,1.125,.041,.074,.082),
        (sign*.193,1.073,.042,.076,.079), (sign*.218,.97,.048,.074,.072),
        (sign*.251,.835,.055,.065,.063), (sign*.266,.75,.064,.059,.057),
        (sign*.267,.665,.069,.045,.044)], GOLD, 14))
fuse('Hoodie_continuous_body_and_sleeves', parts, GOLD, .007, .16)
loft('Hoodie_ribbed_hem', [(0,.683,.034,.154,.117),(0,.7,.035,.159,.12),(0,.725,.037,.164,.124)], DARK_GOLD, 20)
for sign in (-1,1):
    loft('Hoodie_wrist_cuff', [(sign*.267,.645,.069,.043,.043),
        (sign*.267,.657,.069,.046,.045),(sign*.267,.683,.068,.046,.045)], DARK_GOLD, 12)
    # Tonal diagonal raglan seam and understated wrinkles, not geometry boxes.
    stroke('Raglan_shoulder_seam', [(sign*.064,1.204,.107),(sign*.122,1.16,.125),
        (sign*.16,1.105,.112),(sign*.174,1.06,.092)], .0018, LIGHT_GOLD)
    stroke('Elbow_fold', [(sign*.207,.835,.099),(sign*.245,.814,.115),(sign*.285,.829,.1)], .0016, DARK_GOLD)
    for i in range(5):
        x = sign*.267 + (i-2)*.012
        stroke('Cuff_knit', [(x,.65,.108),(x,.677,.108)], .0009, LIGHT_GOLD)

# Folded hood, open at the neckline, with a visibly darker lining.
loft('Hood_folded_shell', [(0,1.022,-.104,.037,.021),(0,1.065,-.12,.084,.049),
    (0,1.122,-.10,.13,.076),(0,1.191,-.04,.132,.09),
    (0,1.232,.026,.084,.072)], GOLD, 20, caps=False, smooth=True)
loft('Hood_inner_neckline', [(0,1.212,.03,.079,.069),(0,1.231,.026,.084,.072),
    (0,1.24,.029,.077,.063)], DARK_GOLD, 20, caps=False, smooth=True)
stroke('Hood_back_seam', [(0,1.03,-.126),(0,1.07,-.17),(0,1.14,-.178),(0,1.195,-.129)], .0018, DARK_GOLD)
for sign in (-1,1):
    stroke('Cotton_drawcord', [(sign*.049,1.214,.103),(sign*.052,1.151,.16),
        (sign*.046,1.076+sign*.01,.178)], .003, CREAM)
    stroke('Drawcord_tip', [(sign*.046,1.076+sign*.01,.178),(sign*.046,1.061+sign*.01,.179)], .004, SOLE)

# Kangaroo pocket: a shallow patch following the belly surface, with angled openings.
pocket = [(-.105,.754,.147),(.105,.754,.147),(.119,.823,.148),(.079,.907,.172),(-.079,.907,.172),(-.119,.823,.148),(0,.814,.185)]
mesh_object('Hoodie_kangaroo_pocket', pocket, [(6,i,(i+1)%6) for i in range(6)], '#d5a537', smooth=True)
stroke('Pocket_bottom_seam', [(-.103,.755,.151),(0,.747,.178),(.103,.755,.151)], .0015, LIGHT_GOLD)
for sign in (-1,1):
    stroke('Pocket_hand_opening', [(sign*.08,.905,.175),(sign*.117,.825,.153)], .0025, DARK_GOLD)
# Small cloth label with a simple three-dot motif; no unexplained brand lettering.
mesh_object('Hoodie_woven_label', [(-.116,.739,.139),(-.082,.739,.158),(-.082,.761,.158),(-.116,.761,.139)], [(0,1,2,3)], DENIM)
for x in (-.108,-.099,-.09):
    stroke('Label_stitch', [(x,.747,.158),(x,.753,.158)], .0018, CREAM)

# Newly authored slim trousers, continuous seat and tapered legs.
parts = [loft('Jeans_seat', [(0,.56,.028,.127,.089),(0,.61,.031,.151,.112),(0,.705,.034,.15,.115)], DENIM)]
for sign in (-1,1):
    parts.append(loft('Jeans_leg', [(sign*.1,.65,.031,.079,.105),(sign*.107,.54,.03,.074,.098),
        (sign*.111,.405,.025,.063,.081),(sign*.115,.28,.019,.057,.07),(sign*.12,.097,.013,.048,.054)], DENIM, 12))
fuse('Jeans_continuous_slim_fit', parts, DENIM, .0065, .17)
for sign in (-1,1):
    loft('Jeans_ankle_hem', [(sign*.12,.092,.013,.049,.055),(sign*.12,.112,.013,.049,.055)], THREAD, 12)
    stroke('Jeans_side_seam', [(sign*.172,.59,.024),(sign*.166,.405,.022),(sign*.16,.25,.016),(sign*.162,.113,.013)], .0014, THREAD)
    stroke('Knee_cloth_fold', [(sign*.067,.393,.085),(sign*.11,.385,.106),(sign*.147,.402,.09)], .0015, THREAD)
    x=sign*.12
    loft('Sneaker_dark_outsole', [(x,.009,.027,.068,.128),(x,.023,.027,.07,.132)], SOLE, 20)
    loft('Sneaker_rubber_edge', [(x,.023,.027,.07,.132),(x,.041,.027,.07,.132)], CREAM, 20)
    loft('Sneaker_canvas_upper', [(x,.04,.027,.067,.128),(x,.064,.022,.064,.123),
        (x,.086,-.003,.055,.09),(x,.111,-.019,.043,.062)], CREAM, 20, smooth=True)
    for z,y in ((.046,.102),(.074,.092),(.102,.081)):
        stroke('Sneaker_lace', [(x-.028,y,z-.006),(x+.028,y,z+.006)], .0022, THREAD)
    stroke('Sneaker_yellow_heel_tab', [(x,.051,-.099),(x,.091,-.07)], .005, GOLD)

# Short sculpted crop. Explicitly discard all original ponytail geometry.
hair_vertices=[]
for level in range(4):
    for i in range(20):
        angle=i*math.tau/20
        front=max(0,math.cos(angle))
        if level==0:
            y=1.447+.06*front;rx=.118;rz=.146
        elif level==1:
            y=1.54+.008*math.sin(angle);rx=.122;rz=.142
        elif level==2:
            y=1.586+.009*math.sin(angle);rx=.084;rz=.102
        else:
            y=1.608;rx=.028;rz=.04
        hair_vertices.append((.007+math.sin(angle)*rx+(level*.003),y,.005+math.cos(angle)*rz))
hair_faces=[];hair_colors=[]
hair_shades=['#493125','#50362a','#583b2d','#53372a']
for level in range(3):
    for i in range(20):
        hair_faces.append((level*20+i,level*20+(i+1)%20,(level+1)*20+(i+1)%20,(level+1)*20+i))
        hair_colors.append(hair_shades[(i+level)%len(hair_shades)])
hair_faces.append(tuple(60+i for i in range(20)));hair_colors.append('#53382a')
mesh_object('Hair_short_sculpted_crop', hair_vertices, hair_faces, HAIR, hair_colors)
# Low, angular fringe locks: a short crop rather than a round helmet.
mesh_object('Hair_short_fringe', [(-.089,1.534,.119),(-.041,1.553,.147),(.019,1.552,.152),(.077,1.53,.128),
    (-.066,1.486,.133),(-.017,1.502,.154),(.042,1.49,.145)],
    [(0,4,1),(1,4,5),(1,5,2),(2,5,6),(2,6,3)], '#573a29')
for sign in (-1,1):
    stroke('Hair_sideburn', [(sign*.111,1.482,.059),(sign*.109,1.445,.052)], .008, HAIR)
# Original face is slightly turned; follow its actual eye planes.
stroke('Eyebrow_left', [(-.061,1.45,.19),(-.041,1.458,.202),(-.021,1.452,.205)], .003, HAIR)
stroke('Eyebrow_right', [(.05,1.451,.194),(.07,1.455,.186),(.089,1.448,.173)], .003, HAIR)

# Validate and export only authored character meshes, not the lights/camera.
for obj in objects:
    obj.data.validate()
    obj.data.update()
root=bpy.data.objects.new('Arthur',None)
bpy.context.collection.objects.link(root)
root['stage']='authored static design for review; rig and gameplay not integrated'
root['original_reference']='LBA2 BODY.HQR entry 0: face and hands only'
for obj in objects:
    obj.parent=root
bpy.ops.object.select_all(action='DESELECT')
for obj in objects+[root]: obj.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=str(OUT/'character.glb'),export_format='GLB',use_selection=True,export_yup=True)
triangles=sum(sum(len(p.vertices)-2 for p in obj.data.polygons) for obj in objects)
report={'character':'arthur','skin':recipe['skin'],'stage':'authored-static-review','triangles':triangles,
    'objects':len(objects),'materials':1,'height_m':max((obj.matrix_world@v.co).z for obj in objects for v in obj.data.vertices),
    'original_parts':['Quetch face','hands','neck'],'authored_parts':['hoodie','hood','pocket','drawcords','jeans','sneakers','short hair'],
    'rigged':False,'gameplay_integrated':False}
(OUT/'validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')

scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=32
scene.render.resolution_x=720;scene.render.resolution_y=840;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='Standard'
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.16,.19,.22,1)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.45
center=Vector((0,0,.83))
for name,loc,energy,size in [('Key',(-2.5,-3.5,4),400,4),('Fill',(3,-2,2.7),220,4),('Rim',(1,3,3),380,3)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    obj=bpy.context.object;obj.name=name;obj.data.energy=energy;obj.data.size=size
    obj.rotation_euler=(center-obj.location).to_track_quat('-Z','Y').to_euler()
# Ground supplies a quiet contact shadow for readable soles and proportions.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,.002))
floor=bpy.context.object;floor.name='Review_stage'
mat=bpy.data.materials.new('Stage_slate');mat.diffuse_color=(.11,.14,.17,1);floor.data.materials.append(mat)
bpy.ops.object.camera_add()
camera=bpy.context.object;camera.data.type='ORTHO';camera.data.ortho_scale=1.95;scene.camera=camera
for name,angle in [('front',0),('profile',90),('back',180),('three_quarter',30)]:
    theta=math.radians(angle)
    camera.location=(math.sin(theta)*4,-math.cos(theta)*4,1.5)
    camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(OUT/(name+'.png'))
    bpy.ops.render.render(write_still=True)
# A fifth distance check is part of artistic QA, not a separate delivered skin.
scene.render.resolution_x=384;scene.render.resolution_y=384
camera.data.ortho_scale=2.6;scene.render.filepath=str(OUT/'game_distance.png')
bpy.ops.render.render(write_still=True)
camera.data.ortho_scale=1.95;scene.render.resolution_x=720;scene.render.resolution_y=840
bpy.ops.object.select_all(action='DESELECT')
for obj in objects: obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_location=center
            area.spaces.active.region_3d.view_distance=2.5
            area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'character.blend'))
print('ARTHUR_AUTHORED_REVIEW_COMPLETE',json.dumps(report))
