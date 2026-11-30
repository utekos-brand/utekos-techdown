"""P1 bounded material calibration; run in live Blender through MCP."""
import json
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(bpy.data.filepath).parent.parent
OUT = ROOT / 'docs/reviews/2026-11-02-outer-cloth'
NAMES = [
    'Havdyp | reference-derived body cloth PBR',
    'Havdyp | reference-derived sleeve cloth PBR',
    'Havdyp | rear pocket cloth | reference panel',
    'Havdyp | blue nylon PBR',
]
images = {}
report = []
for name in NAMES:
    mat = bpy.data.materials[name]
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    normal_link = next(l for l in mat.node_tree.links if l.to_node == shader and l.to_socket.name == 'Normal')
    normal = normal_link.from_node
    assert normal.type == 'NORMAL_MAP'
    normal.inputs['Strength'].default_value = .22 if 'reference' in name else .18
    # Thin woven shell: broad satin reflection, no clear coat or metallic layer.
    shader.inputs['IOR'].default_value = 1.46
    shader.inputs['Specular IOR Level'].default_value = .30
    # The installed exporter does not preserve a fractional sheen weight.
    shader.inputs['Sheen Weight'].default_value = 0
    shader.inputs['Sheen Roughness'].default_value = .65
    shader.inputs['Coat Weight'].default_value = 0
    rough_link = next((l for l in mat.node_tree.links if l.to_node == shader and l.to_socket.name == 'Roughness'), None)
    if rough_link:
        texture = rough_link.from_node
        original = texture.image
        if original.name not in images:
            image = original.copy()
            image.name = original.name.replace('.png', '') + ' | P1 satin roughness'
            pixels = np.array(original.pixels[:], dtype=np.float32).reshape(-1, 4)
            # Preserve all spatial variation; move only its response range.
            pixels[:, :3] = .445 + (pixels[:, :3] - .535) * .65
            image.pixels.foreach_set(pixels.ravel())
            image.colorspace_settings.name = 'Non-Color'
            path = ROOT / 'assets/textures' / (original.name.replace('.png', '') + '-p1-roughness.png')
            image.filepath_raw = str(path)
            image.file_format = 'PNG'
            image.save()
            image.pack()
            image.filepath = '//../assets/textures/' + path.name
            images[original.name] = image
        texture.image = images[original.name]
    else:
        shader.inputs['Roughness'].default_value = .46
    report.append({'material': name, 'normal_strength': normal.inputs['Strength'].default_value,
                   'roughness': 'preserved variation centered near .445' if rough_link else .46,
                   'ior': 1.46, 'specular_level': .30, 'sheen': 0})
(OUT / 'material-changes.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report))
