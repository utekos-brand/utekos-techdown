"""Represent exact nonzero morph vectors sparsely, without quantization.

Run the explicit animated sanitizer afterwards to prune obsolete dense buffers.
Texture data, base geometry, animation samples and numerical values are retained.
"""
import json
from pathlib import Path
import struct
import sys


def compress(path):
    raw=path.read_bytes()
    length,kind=struct.unpack_from('<II',raw,12)
    assert kind==0x4e4f534a
    doc=json.loads(raw[20:20+length])
    assert doc.get('animations') and not doc.get('skins') and len(doc['buffers'])==1
    binary=bytearray(raw[28+length:])
    targets={index for mesh in doc['meshes'] for primitive in mesh['primitives']
             for target in primitive.get('targets',[]) for index in target.values()}
    changed=[]

    def append(data):
        binary.extend(b'\0'*(-len(binary)%4))
        index=len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(data)})
        binary.extend(data)
        return index

    for index in sorted(targets):
        accessor=doc['accessors'][index]
        assert accessor['type']=='VEC3' and accessor['componentType']==5126
        if 'sparse' in accessor or 'bufferView' not in accessor:
            continue
        view=doc['bufferViews'][accessor['bufferView']]
        assert not view.get('byteStride')
        start=view.get('byteOffset',0)+accessor.get('byteOffset',0)
        data=bytes(binary[start:start+accessor['count']*12])
        nonzero=[i for i,v in enumerate(struct.iter_unpack('<3f',data)) if any(x!=0 for x in v)]
        width=2 if accessor['count']<=65535 else 4
        if len(nonzero)*(12+width)>=len(data):
            continue
        accessor.pop('bufferView')
        accessor.pop('byteOffset',None)
        if nonzero:
            indices=struct.pack('<'+('H' if width==2 else 'I')*len(nonzero),*nonzero)
            values=b''.join(data[i*12:(i+1)*12] for i in nonzero)
            accessor['sparse']={'count':len(nonzero),
                'indices':{'bufferView':append(indices),'componentType':5123 if width==2 else 5125},
                'values':{'bufferView':append(values)}}
        changed.append({'accessor':index,'nonzero':len(nonzero),'count':accessor['count']})
    doc['buffers'][0]['byteLength']=len(binary)
    binary.extend(b'\0'*(-len(binary)%4))
    encoded=json.dumps(doc,separators=(',',':')).encode();encoded+=b' '*(-len(encoded)%4)
    path.write_bytes(struct.pack('<III',0x46546c67,2,28+len(encoded)+len(binary))+
        struct.pack('<II',len(encoded),0x4e4f534a)+encoded+
        struct.pack('<II',len(binary),0x004e4942)+binary)
    (path.parent/'morph-compression.json').write_text(json.dumps({
        'method':'Exact sparse float32 vectors; no quantization or texture changes',
        'changed':changed,'requires_sanitizer':True},indent=2)+'\n')
    print(f'Exact sparse morph vectors: {len(changed)} accessors; prune obsolete views next.')


if __name__=='__main__':compress(Path(sys.argv[1]))
