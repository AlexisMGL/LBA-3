"""Start the unmodified official Blender Lab MCP server installed locally."""
import site
from pathlib import Path
root = Path(__file__).resolve().parents[3]
site.addsitedir(str(root / '.tools/blender-mcp-deps'))
site.addsitedir(str(root / '.tools/blender-mcp-official/mcp'))
from blmcp import main
raise SystemExit(main())
