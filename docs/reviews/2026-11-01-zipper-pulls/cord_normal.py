"""Make a portable tangent-space braid detail for the existing cord UVs."""
import math
from pathlib import Path

import bpy

ROOT=Path(bpy.data.filepath).parent.parent
path=ROOT/'assets/textures/zipper-cord-braid-normal.png'
path.parent.mkdir(exist_ok=True)
width,height=512,128


def relief(u,v):
    a=math.tau*(64*u+12*v)
    b=math.tau*(64*u-12*v)
    return .65*max(math.cos(a),math.cos(b))+.075*(math.cos(4*a)+math.cos(4*b))


pixels=[]
for y in range(height):
    v=(y+.5)/height
    for x in range(width):
        u=(x+.5)/width
        du=(relief(u+1/width,v)-relief(u-1/width,v))*width/2
        dv=(relief(u,v+1/height)-relief(u,v-1/height))*height/2
        nx,ny=-du*.0005,-dv*.004
        length=math.sqrt(nx*nx+ny*ny+1)
        pixels.extend((.5+.5*nx/length,.5+.5*ny/length,.5+.5/length,1))
image=bpy.data.images.new('Zipper cord | braid tangent normal',width=width,height=height)
image.colorspace_settings.name='Non-Color'
image.pixels.foreach_set(pixels)
image.filepath_raw=str(path);image.file_format='PNG';image.save();image.pack()
image.filepath='//../assets/textures/zipper-cord-braid-normal.png'
material=bpy.data.materials['Zipper grip cords | orange braid']
shader=next(n for n in material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
texture=material.node_tree.nodes.new('ShaderNodeTexImage');texture.image=image
normal=material.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.65
material.node_tree.links.new(texture.outputs['Color'],normal.inputs['Color'])
material.node_tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])
print('Packed procedural cord braid normal; visual approximation, not measured weave specification')
