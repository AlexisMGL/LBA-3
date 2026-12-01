import bpy,json
from pathlib import Path
from mathutils import Vector
OUT=Path('C:/amgl-pr/lba2remake/assetsSource/lba3/environments/hacienda/cave-v4')
scene=bpy.data.scenes['Hacienda_Grotte_V4'];bpy.context.window.scene=scene
scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=True
scene.render.resolution_x=1300;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
for name,eye,look,size in [('ensemble',(-13,44,40),(15,12,1),41),('rencontre',(8,27,24),(23,9,1),23),('terrasse',(-8,28,24),(10,7,2),24)]:
 scene.camera.location=eye;scene.camera.rotation_euler=(Vector(look)-scene.camera.location).to_track_quat('-Z','Y').to_euler();scene.camera.data.ortho_scale=size
 scene.render.filepath=str(OUT/(name+'.png'));bpy.ops.render.render(write_still=True)
