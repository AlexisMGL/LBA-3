"""Build a character-specific biped and in-place clips from authored sources.

Run through build-animated.cjs. No LBA actor, rig or source review is overwritten.
Blender Z is up, -Y is the character's forward direction.
"""
import bpy
import importlib.util
import json
import math
import runpy
import sys
from pathlib import Path

spec=json.loads(Path(sys.argv[sys.argv.index('--')+1]).read_text(encoding='utf-8'))
source=Path(spec['source']);out=Path(spec['output']);profile=spec['profile'];cid=spec['character']
if cid=='arthur':
    bpy.ops.wm.open_mainfile(filepath=str(source/'character.blend'))
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name!='Review_stage']
else:
    module_spec=importlib.util.spec_from_file_location('authoring',str(source/'authoring.py'))
    module=importlib.util.module_from_spec(module_spec);sys.modules['authoring']=module;module_spec.loader.exec_module(module)
    captured=[]
    module.Studio.finish=lambda self,description:captured.extend(self.objects)
    sys.argv=['blender','--',str(out)]
    runpy.run_path(str(source/'build_character.py'),run_name='__main__')
    objects=captured
assert objects
for obj in objects:
    world=obj.matrix_world.copy();obj.parent=None;obj.matrix_world=world
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.vertex_groups.clear()

hip=profile['hip'];knee=profile['knee'];ankle=.11;lx=profile['leg_x']
shoulder=profile['shoulder'];elbow=profile['elbow'];wrist=profile['wrist']
ax=profile['arm_x'];az=profile['arm_z'];height=profile['height']
data=bpy.data.armatures.new(cid+'_biped');rig=bpy.data.objects.new(cid+'_rig',data)
bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
def bone(name,head,tail,parent=None):
    b=data.edit_bones.new(name);b.head=head;b.tail=tail
    if parent:b.parent=data.edit_bones[parent]
bone('root',(0,0,0),(0,0,.15))
bone('pelvis',(0,0,hip),(0,0,hip+.12),'root')
bone('spine',(0,0,hip+.12),(0,0,shoulder),'pelvis')
bone('head',(0,0,shoulder),(0,0,height),'spine')
for sign,side in [(-1,'L'),(1,'R')]:
    bone('thigh.'+side,(sign*lx,0,hip),(sign*lx,0,knee),'pelvis')
    bone('shin.'+side,(sign*lx,0,knee),(sign*lx,0,ankle),'thigh.'+side)
    bone('foot.'+side,(sign*lx,0,ankle),(sign*lx,-.12,.05),'shin.'+side)
    bone('upper_arm.'+side,(sign*ax[0],-az,shoulder),(sign*ax[1],-az,elbow),'spine')
    bone('forearm.'+side,(sign*ax[1],-az,elbow),(sign*ax[2],-az,wrist),'upper_arm.'+side)
    bone('hand.'+side,(sign*ax[2],-az,wrist),(sign*ax[2],-az,wrist-.09),'forearm.'+side)
bpy.ops.object.mode_set(mode='OBJECT')

def smooth(a,b,v):
    t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)
def chain(y,upper,lower,joint,band):
    t=smooth(joint-band,joint+band,y);return {upper:t,lower:1-t}
for obj in objects:
    name=obj.name.lower()
    groups={b.name:obj.vertex_groups.new(name=b.name) for b in data.bones}
    for v in obj.data.vertices:
        x,ny,y=v.co;z=-ny;side='R' if x>0 else 'L'
        weights={'spine':1.0}
        trouser=any(t in name for t in ('trouser','jeans'))
        shoe=any(t in name for t in ('shoe','sneaker','lace'))
        arm=any(t in name for t in ('sleeve','forearm','hand_','thumb','finger','wrist','elbow','cuff_knit')) and not trouser
        if cid=='arthur' and 'quetch_face_and_hands' in name:
            arm=y<.9 and abs(x)>.15
        if shoe:
            weights={'foot.'+side:1}
        elif trouser:
            weights=chain(y,'thigh.'+side,'shin.'+side,knee,.07)
            foot=1-smooth(ankle-.035,ankle+.035,y)
            weights={k:w*(1-foot) for k,w in weights.items()};weights['foot.'+side]=foot
            pelvis=smooth(hip-.12,hip+.015,y)
            weights={k:w*(1-pelvis) for k,w in weights.items()};weights['pelvis']=pelvis
        elif arm or (cid=='arthur' and 'hoodie_continuous' in name and abs(x)>.14 and y<1.15):
            weights=chain(y,'upper_arm.'+side,'forearm.'+side,elbow,.055)
            hand=1-smooth(wrist-.025,wrist+.025,y)
            weights={k:w*(1-hand) for k,w in weights.items()};weights['hand.'+side]=hand
            if cid=='arthur' and 'hoodie_continuous' in name:
                arm_weight=smooth(.14,.205,abs(x))
                weights={k:w*arm_weight for k,w in weights.items()};weights['spine']=1-arm_weight
        elif y<hip and cid in ('bernie','zimer'):
            # Soft coat tails follow the nearby thigh, while the waist stays fixed.
            tail=(1-smooth(hip-.24,hip+.015,y))*.65
            weights={'pelvis':1-tail,'thigh.'+side:tail}
        elif y>shoulder and not any(t in name for t in ('collar','hood','strap')):
            weights={'head':1}
        for name_,weight in weights.items():
            if weight>0:groups[name_].add([v.index],weight,'REPLACE')
    mod=obj.modifiers.new('Character_biped','ARMATURE');mod.object=rig
    obj.parent=rig

# A shared material keeps draw calls low. Named groups retain garment provenance.
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();mesh=bpy.context.object
mesh.name=cid+'_skinned_mesh';mesh.data.validate();mesh.data.update()
scene=bpy.context.scene;scene.render.fps=24
rig.animation_data_create()
for name in ('idle','walk'):
    action=bpy.data.actions.new(name);rig.animation_data.action=action
    for frame in range(25):
        phase=frame/24*math.tau;walk=name=='walk'
        for b in rig.pose.bones:b.rotation_mode='XYZ';b.rotation_euler=(0,0,0);b.location=(0,0,0)
        # Lower the pelvis at full stride so the straight stance leg plants its
        # sole, instead of lifting both feet as the legs swing forward/back.
        rig.pose.bones['root'].location.y=-(hip-ankle)*(1-math.cos(.37*math.sin(phase))) if walk else .002*math.sin(phase)
        for sign,side in [(-1,'L'),(1,'R')]:
            swing=math.sin(phase)*sign
            thigh=.37*swing if walk else 0
            bend=max(0,-swing)*.55 if walk else 0
            rig.pose.bones['thigh.'+side].rotation_euler.x=thigh
            rig.pose.bones['shin.'+side].rotation_euler.x=-bend
            rig.pose.bones['foot.'+side].rotation_euler.x=-thigh+bend
            rig.pose.bones['upper_arm.'+side].rotation_euler.x=-.24*swing if walk else 0
            rig.pose.bones['forearm.'+side].rotation_euler.x=-.07-abs(swing)*.07 if walk else 0
        for b in rig.pose.bones:
            b.keyframe_insert(data_path='rotation_euler',frame=frame,group=b.name)
            if b.name=='root':b.keyframe_insert(data_path='location',frame=frame,group=b.name)
    track=rig.animation_data.nla_tracks.new();track.name=name
    strip=track.strips.new(name,0,action);strip.action_frame_start=0;strip.action_frame_end=24
    track.mute=False
    rig.animation_data.action=None
for track in rig.animation_data.nla_tracks:track.mute=False
scene.frame_set(0)
for b in rig.pose.bones:b.rotation_euler=(0,0,0);b.location=(0,0,0)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);mesh.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(out/'character.glb'),export_format='GLB',use_selection=True,
    export_yup=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'character.blend'))
(out/'rig-report.json').write_text(json.dumps({'character':cid,'profile':profile,'bones':len(data.bones),
    'clips':['idle','walk'],'root_motion':False,'stage':'animated prologue pedestrian; no combat or interaction controller'},indent=2),encoding='utf-8')
print('ANIMATED_CHARACTER_EXPORTED',cid)
