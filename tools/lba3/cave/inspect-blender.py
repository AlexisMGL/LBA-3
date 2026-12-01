import bpy
result={'scene':bpy.context.scene.name,'source':bpy.data.filepath,'objects':len(bpy.context.scene.objects),'version':bpy.app.version_string}
