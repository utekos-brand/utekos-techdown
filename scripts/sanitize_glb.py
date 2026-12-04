"""Retain tangents only on textured materials, then prune unreachable buffers.

The Blender exporter adds tangents to untextured bevelled hardware too. Some of
those unused vectors are zero. Remove that unused attribute, not the geometry.
This narrowly scoped writer accepts only this static single-buffer GLB profile.
The animated profile may also carry one baked skeleton (skins with inverse bind matrices).
"""
import json
import struct
import subprocess
import sys
from pathlib import Path

path = Path(sys.argv[1])
assert sys.argv[2:] in ([], ['--animated']), 'Expected static profile or --animated'
animated = sys.argv[2:] == ['--animated']
raw=path.read_bytes()
magic,version,total=struct.unpack_from('<III',raw)
assert magic==0x46546C67 and version==2 and total==len(raw)
length,kind=struct.unpack_from('<II',raw,12)
assert kind==0x4E4F534A
doc=json.loads(raw[20:20+length])
offset=20+length
bin_length,bin_kind=struct.unpack_from('<II',raw,offset)
assert bin_kind==0x004E4942 and offset+8+bin_length==len(raw)
binary=raw[offset+8:]
assert len(doc['buffers'])==1 and (animated or not doc.get('skins')), 'Skins require the animated profile'
assert len(doc.get('skins', [])) <= 1, 'One skeleton expected'
assert bool(doc.get('animations')) == animated, 'Animation requires the explicit animated profile'


def has_texture(value):
    if isinstance(value,dict):
        return any((key.endswith('Texture') and isinstance(v,dict) and 'index' in v) or has_texture(v) for key,v in value.items())
    if isinstance(value,list):return any(has_texture(v) for v in value)
    return False


used=set()
for mesh in doc['meshes']:
    for primitive in mesh['primitives']:
        assert (animated or not primitive.get('targets')) and not primitive.get('extensions')
        material=doc['materials'][primitive['material']]
        attrs=primitive['attributes']
        if not material.get('normalTexture'):attrs.pop('TANGENT',None)
        if not has_texture(material):
            for key in list(attrs):
                if key.startswith('TEXCOORD_'):attrs.pop(key)
        used.update(attrs.values())
        for target in primitive.get('targets', []):
            used.update(target.values())
        if 'indices' in primitive:used.add(primitive['indices'])
for animation in doc.get('animations', []):
    for channel in animation['channels']:
        assert channel['target']['path'] in {'weights', 'translation', 'rotation', 'scale'}
    for sampler in animation['samplers']:
        used.update([sampler['input'], sampler['output']])
for skin in doc.get('skins', []):
    if 'inverseBindMatrices' in skin:
        used.add(skin['inverseBindMatrices'])
accessor_map={old:new for new,old in enumerate(sorted(used))}
accessors=[doc['accessors'][i] for i in sorted(used)]
for mesh in doc['meshes']:
    for primitive in mesh['primitives']:
        primitive['attributes']={k:accessor_map[v] for k,v in primitive['attributes'].items()}
        if 'indices' in primitive:primitive['indices']=accessor_map[primitive['indices']]
        for target in primitive.get('targets', []):
            for key in target:
                target[key] = accessor_map[target[key]]
for animation in doc.get('animations', []):
    for sampler in animation['samplers']:
        sampler['input'] = accessor_map[sampler['input']]
        sampler['output'] = accessor_map[sampler['output']]
for skin in doc.get('skins', []):
    if 'inverseBindMatrices' in skin:
        skin['inverseBindMatrices'] = accessor_map[skin['inverseBindMatrices']]
used_views={a['bufferView'] for a in accessors if 'bufferView' in a}
for accessor in accessors:
    if 'sparse' in accessor:
        assert animated, 'Sparse data requires the animated profile'
        used_views.update(accessor['sparse'][key]['bufferView'] for key in ['indices','values'])
used_views.update(im['bufferView'] for im in doc.get('images',[]) if 'bufferView' in im)
view_map={old:new for new,old in enumerate(sorted(used_views))}
views=[];new_binary=bytearray()
for old in sorted(used_views):
    view=dict(doc['bufferViews'][old]);assert view['buffer']==0
    while len(new_binary)%4:new_binary.append(0)
    start=view.get('byteOffset',0)
    view['byteOffset']=len(new_binary)
    new_binary.extend(binary[start:start+view['byteLength']]);views.append(view)
for accessor in accessors:
    assert animated or ('bufferView' in accessor and not accessor.get('sparse'))
    if 'bufferView' in accessor:
        accessor['bufferView']=view_map[accessor['bufferView']]
    if 'sparse' in accessor:
        for key in ['indices','values']:
            accessor['sparse'][key]['bufferView']=view_map[accessor['sparse'][key]['bufferView']]
for image in doc.get('images',[]):
    if 'bufferView' in image:image['bufferView']=view_map[image['bufferView']]
doc['accessors']=accessors;doc['bufferViews']=views
doc['buffers'][0]['byteLength']=len(new_binary)
while len(new_binary)%4:new_binary.append(0)
j=json.dumps(doc,separators=(',',':'),ensure_ascii=True).encode()
j+=b' '*((-len(j))%4)
result=struct.pack('<III',magic,version,12+8+len(j)+8+len(new_binary))
result+=struct.pack('<II',len(j),0x4E4F534A)+j
result+=struct.pack('<II',len(new_binary),0x004E4942)+new_binary
path.write_bytes(result)
if animated and any(n.get('extras', {}).get('back_length_profile') == 'Liten' for n in doc.get('nodes', [])):
    subprocess.run(['node', Path(__file__).with_name('compress_length_animation.mjs'), path], check=True)
print('Unused tangent attributes removed; geometry, UVs and required tangents retained.')
