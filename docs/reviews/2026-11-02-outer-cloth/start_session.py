"""Start the installed local MCP addon in an isolated authoring instance."""
import bpy
import addon_utils

print('P1 session:', bpy.data.filepath, 'dirty:', bpy.data.is_dirty, flush=True)
addon_utils.enable('blender_mcp', default_set=False)
import blender_mcp

server = getattr(bpy.types, 'blendermcp_server', None)
if server is None:
    server = blender_mcp.BlenderMCPServer()
    bpy.types.blendermcp_server = server
if not server.running:
    server.start()
print('P1 MCP running:', server.running, flush=True)
