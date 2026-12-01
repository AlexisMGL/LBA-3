"""Small deterministic surface-authoring toolkit. Game coordinates: Y up, +Z front."""
import bpy
import json
import math
from pathlib import Path
from mathutils import Vector

class Studio:
    def __init__(self, source, output):
        self.source=Path(source); self.output=Path(output); self.objects=[]
        self.recipe=json.loads((self.output/'parameters.json').read_text(encoding='utf-8'))
        self.base=json.loads((self.source/'references/original_base.json').read_text(encoding='utf-8'))
        bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
        self.material=bpy.data.materials.new('Authored_palette')
        self.material.use_nodes=True
        nodes=self.material.node_tree.nodes
        color=nodes.new('ShaderNodeVertexColor');color.layer_name='Col'
        shader=nodes.get('Principled BSDF');shader.inputs['Roughness'].default_value=.87
        self.material.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])

    @staticmethod
    def p(v): return (v[0],-v[2],v[1])
    @staticmethod
    def rgba(color):
        if isinstance(color,str): return tuple(int(color[i:i+2],16)/255 for i in (1,3,5))+(1,)
        return tuple(v/255 for v in color[:3])+(1,)
    def paint(self,obj,color,colors=None):
        attr=obj.data.color_attributes.get('Col') or obj.data.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
        for face in obj.data.polygons:
            rgb=self.rgba(colors[face.index] if colors else color)
            for loop in face.loop_indices: attr.data[loop].color_srgb=rgb
        obj.data.materials.clear();obj.data.materials.append(self.material)
    def mesh(self,name,vertices,faces,color,colors=None,smooth=False):
        used=sorted({i for face in faces for i in face});mapping={v:i for i,v in enumerate(used)}
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([self.p(vertices[i]) for i in used],[],[tuple(mapping[i] for i in face) for face in faces]);mesh.update()
        obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
        self.paint(obj,color,colors)
        for face in mesh.polygons:face.use_smooth=smooth
        self.objects.append(obj);return obj
    def loft(self,name,rings,color,n=16,caps=True,smooth=False):
        vertices=[];faces=[]
        for x,y,z,rx,rz in rings:
            vertices.extend([(x+math.sin(i*math.tau/n)*rx,y,z+math.cos(i*math.tau/n)*rz) for i in range(n)])
        for level in range(len(rings)-1):
            for i in range(n):faces.append((level*n+i,level*n+(i+1)%n,(level+1)*n+(i+1)%n,(level+1)*n+i))
        if caps:faces.extend([tuple(reversed(range(n))),tuple((len(rings)-1)*n+i for i in range(n))])
        return self.mesh(name,vertices,faces,color,smooth=smooth)
    def stroke(self,name,points,radius,color,closed=False):
        curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.bevel_depth=radius;curve.bevel_resolution=0
        spline=curve.splines.new('POLY');spline.points.add(len(points)-1);spline.use_cyclic_u=closed
        for point,v in zip(spline.points,points):point.co=(*self.p(v),1)
        obj=bpy.data.objects.new(name,curve);bpy.context.collection.objects.link(obj)
        bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
        bpy.ops.object.convert(target='MESH');obj=bpy.context.object;self.paint(obj,color);self.objects.append(obj);return obj
    def hoop(self,name,center,rx,ry,color,radius=.003,n=24):
        x,y,z=center
        return self.stroke(name,[(x+rx*math.cos(i*math.tau/n),y+ry*math.sin(i*math.tau/n),z) for i in range(n)],radius,color,True)
    def box(self,name,center,size,color,bevel=.008):
        bpy.ops.mesh.primitive_cube_add(size=1,location=self.p(center));obj=bpy.context.object;obj.name=name
        obj.dimensions=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        if bevel:
            mod=obj.modifiers.new('Soft cloth corners','BEVEL');mod.width=bevel;mod.segments=1
            bpy.ops.object.modifier_apply(modifier=mod.name)
        self.paint(obj,color);self.objects.append(obj);return obj
    def ellipsoid(self,name,center,size,color):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=self.p(center));obj=bpy.context.object;obj.name=name
        obj.scale=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        self.paint(obj,color);self.objects.append(obj);return obj
    def reference(self,name,predicate,transform=lambda v,b:v,recolor=None):
        base=self.base;faces=[];colors=[]
        vertices=[transform(v,base['boneIds'][i]) for i,v in enumerate(base['vertices'])]
        for f,index in zip(base['faces'],base['colors']):
            if predicate(f,base):
                faces.append(f);rgb=base['palette'][index*3:index*3+3]
                colors.append(recolor(index,rgb) if recolor else rgb)
        if not faces:raise ValueError('Reference selection is empty: '+name)
        return self.mesh(name,vertices,faces,'#888888',colors)
    def fuse(self,name,parts,color,voxel=.009,ratio=.2):
        bpy.ops.object.select_all(action='DESELECT')
        for obj in parts:obj.select_set(True);self.objects.remove(obj)
        bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();obj=bpy.context.object;obj.name=name
        mod=obj.modifiers.new('Continuous tailored volume','REMESH');mod.mode='VOXEL';mod.voxel_size=voxel
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=obj.modifiers.new('Game silhouette','DECIMATE');mod.ratio=ratio;bpy.ops.object.modifier_apply(modifier=mod.name)
        self.paint(obj,color)
        for face in obj.data.polygons:face.use_smooth=True
        self.objects.append(obj);return obj
    def hand(self,sign,y,x,z,color,width=.055):
        # Broad tapered palm with knuckle seams and a tucked thumb.
        self.loft('Hand_palm',[(sign*x,y-.075,z,width*.85,.047),(sign*x,y-.04,z,width,.055),(sign*x,y+.035,z,width*.88,.045)],color,10,smooth=True)
        self.ellipsoid('Hand_thumb',(sign*(x-width*.85),y-.005,z+.035),(.025,.04,.025),color)
        for offset in [-.016,.016]:self.stroke('Finger_crease',[(sign*x+offset,y-.054,z+.046),(sign*x+offset,y-.028,z+.054)],.0015,'#465266')
    def pants(self,waist,hip,width,legx,color):
        parts=[self.loft('Trouser_seat',[(0,waist-.16,0,width*.8,.11),(0,waist,0,width,.13),(0,waist+.025,0,width*.94,.12)],color)]
        for sign in [-1,1]:parts.append(self.loft('Trouser_leg',[(sign*legx,waist-.06,0,width*.44,.11),(sign*legx,(waist+.12)/2,0,width*.34,.09),(sign*legx,.105,0,width*.30,.07)],color,12))
        return self.fuse('Tailored_trousers',parts,color,.007,.18)
    def shoes(self,x,color,sole,scale=1):
        for sign in [-1,1]:
            self.loft('Shoe_sole',[(sign*x,.008,.035,.073*scale,.14*scale),(sign*x,.032,.035,.075*scale,.145*scale)],sole,18)
            self.loft('Shoe_upper',[(sign*x,.032,.035,.073*scale,.14*scale),(sign*x,.067,.03,.07*scale,.13*scale),(sign*x,.125,-.012,.052*scale,.075*scale)],color,18,smooth=True)
    def finish(self,parts_description):
        # Merge for one material / one draw call, retaining all authored vertex colors.
        bpy.ops.object.select_all(action='DESELECT')
        for obj in self.objects:obj.select_set(True)
        bpy.context.view_layer.objects.active=self.objects[0];bpy.ops.object.join();character=bpy.context.object
        character.name=self.recipe['id']+'_'+self.recipe['skin'];character.data.validate();character.data.update()
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        min_z=min(v.co.z for v in character.data.vertices)
        for v in character.data.vertices:v.co.z-=min_z
        character['stage']='authored static design; rig and gameplay not integrated'
        bpy.ops.export_scene.gltf(filepath=str(self.output/'character.glb'),export_format='GLB',use_selection=True,export_yup=True)
        tris=sum(len(p.vertices)-2 for p in character.data.polygons)
        coords=[v.co.copy() for v in character.data.vertices];height=max(v.z for v in coords)
        report={'character':self.recipe['id'],'triangles':tris,'materials':1,'height_m':height,'rigged':False,'gameplay_integrated':False,'authored_parts':parts_description}
        (self.output/'validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=32
        scene.view_settings.view_transform='AgX';scene.render.resolution_x=720;scene.render.resolution_y=840;scene.render.resolution_percentage=100
        scene.render.image_settings.file_format='PNG';scene.world.use_nodes=True
        world=scene.world.node_tree.nodes.get('Background');world.inputs['Color'].default_value=(.16,.19,.22,1);world.inputs['Strength'].default_value=.45
        center=Vector((0,(min(v.y for v in coords)+max(v.y for v in coords))/2,height*.52))
        for name,loc,energy,size in [('Key',(-2.5,-3.5,4),240,4),('Fill',(3,-2,2.7),120,4),('Rim',(1,3,3),190,3)]:
            bpy.ops.object.light_add(type='AREA',location=loc);obj=bpy.context.object;obj.name=name;obj.data.energy=energy;obj.data.size=size
            obj.rotation_euler=(center-obj.location).to_track_quat('-Z','Y').to_euler()
        bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.002));floor=bpy.context.object;floor.name='Review_stage'
        mat=bpy.data.materials.new('Stage_slate');mat.use_nodes=True
        mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.055,.072,.085,1);floor.data.materials.append(mat)
        bpy.ops.object.camera_add();camera=bpy.context.object;camera.data.type='ORTHO';camera.data.ortho_scale=height*1.24;scene.camera=camera
        for name,angle in [('front',0),('profile',90),('back',180),('three_quarter',30)]:
            a=math.radians(angle);camera.location=(math.sin(a)*4,center.y-math.cos(a)*4,height*.9)
            camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=str(self.output/(name+'.png'))
            bpy.ops.render.render(write_still=True)
        scene.render.resolution_x=384;scene.render.resolution_y=384;camera.data.ortho_scale=height*1.65
        scene.render.filepath=str(self.output/'game_distance.png');bpy.ops.render.render(write_still=True)
        camera.data.ortho_scale=height*1.24;scene.render.resolution_x=720;scene.render.resolution_y=840
        bpy.ops.object.select_all(action='DESELECT');character.select_set(True);bpy.context.view_layer.objects.active=character
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.region_3d.view_location=center;area.spaces.active.region_3d.view_distance=height*1.7;area.spaces.active.shading.type='MATERIAL'
        bpy.ops.wm.save_as_mainfile(filepath=str(self.output/'character.blend'))
        print('AUTHORED_CHARACTER_COMPLETE',json.dumps(report))
