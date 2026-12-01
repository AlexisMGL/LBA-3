"""Run a local authored Blender script through the official MCP stdio server."""
import asyncio,json,site,sys
from pathlib import Path
root=Path(__file__).resolve().parents[3]
site.addsitedir(str(root/'.tools/blender-mcp-deps'))
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
async def main():
 script=Path(sys.argv[1]).resolve()
 params=StdioServerParameters(command=sys.executable,args=[str(root/'tools/lba3/blender/mcp-server.py')],env={'BLENDER_PATH':'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'})
 async with stdio_client(params) as (r,w):
  async with ClientSession(r,w) as session:
   await session.initialize()
   code='__file__ = '+repr(str(script))+'\nexec(compile(open(__file__, encoding="utf-8").read(), __file__, "exec"))'
   reply=await session.call_tool('execute_blender_code',{'code':code},read_timeout_seconds=__import__('datetime').timedelta(minutes=15))
   print(reply.model_dump_json())
   if reply.isError or (reply.structuredContent or {}).get('status')=='error':raise SystemExit(1)
asyncio.run(main())
