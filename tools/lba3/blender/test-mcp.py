"""Read-only end-to-end test through the official MCP stdio server."""
import asyncio, json, site, sys
from pathlib import Path
root=Path(__file__).resolve().parents[3]
site.addsitedir(str(root/'.tools/blender-mcp-deps'))
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
async def test():
 params=StdioServerParameters(command=sys.executable,args=[str(root/'tools/lba3/blender/mcp-server.py')],env={'BLENDER_PATH':'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'})
 async with stdio_client(params) as (read,write):
  async with ClientSession(read,write) as session:
   init=await session.initialize()
   tools=await session.list_tools()
   tool=next(t for t in tools.tools if t.name=='execute_blender_code')
   print('MCP_INITIALIZED',init.serverInfo.name,'tools:',len(tools.tools))
   reply=await session.call_tool(tool.name,{'code':'import bpy\nresult = {"version": bpy.app.version_string, "file": bpy.data.filepath, "objects": [o.name for o in bpy.context.scene.objects]}'} )
   print('MCP_TEST',reply.model_dump_json())
   if reply.isError:raise RuntimeError('MCP returned error')
   (root/'doc/lba3/blender-mcp-test.json').write_text(json.dumps({'server':init.serverInfo.model_dump(),'tool_count':len(tools.tools),'read_only_response':reply.model_dump(mode='json')},indent=2),encoding='utf-8')
asyncio.run(test())
