"""Exercise buffer remapping and the explicit static/animated profile boundary."""
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


def fixture(path):
    chunks = [struct.pack('<9f',0,0,0,1,0,0,0,1,0), struct.pack('<12f',*([0.]*12)),
              struct.pack('<3H',0,1,2), struct.pack('<9f',0,0,1,0,0,0,0,0,0),
              struct.pack('<2f',0,1), struct.pack('<2f',0,1)]
    binary = bytearray()
    views = []
    for chunk in chunks:
        binary.extend(b'\0'*(-len(binary)%4))
        views.append({'buffer':0,'byteOffset':len(binary),'byteLength':len(chunk)})
        binary.extend(chunk)
    accessors = [{'bufferView':i,'componentType':5123 if i==2 else 5126,
                  'count':3 if i in [0,2,3] else 2 if i>=4 else 3,
                  'type':'VEC3' if i in [0,3] else 'VEC4' if i==1 else 'SCALAR'} for i in range(6)]
    doc = {'asset':{'version':'2.0'},'buffers':[{'byteLength':len(binary)}],
           'bufferViews':views,'accessors':accessors,'materials':[{}],
           'meshes':[{'primitives':[{'attributes':{'POSITION':0,'TANGENT':1},'indices':2,
                                   'material':0,'targets':[{'POSITION':3}]}]}],
           'nodes':[{'mesh':0}], 'animations':[{'samplers':[{'input':4,'output':5}],
                          'channels':[{'sampler':0,'target':{'node':0,'path':'weights'}}]}]}
    encoded=json.dumps(doc).encode();encoded+=b' '*(-len(encoded)%4)
    binary.extend(b'\0'*(-len(binary)%4))
    path.write_bytes(struct.pack('<III',0x46546c67,2,28+len(encoded)+len(binary))+
                     struct.pack('<II',len(encoded),0x4e4f534a)+encoded+
                     struct.pack('<II',len(binary),0x004e4942)+binary)


class SanitizeTests(unittest.TestCase):
    def test_sparse_morph_encoding_preserves_exact_nonzero_values(self):
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/'test.glb';fixture(file)
            subprocess.run([sys.executable,ROOT/'scripts/compress_morphs.py',file],check=True,capture_output=True)
            subprocess.run([sys.executable,ROOT/'scripts/sanitize_glb.py',file,'--animated'],check=True,capture_output=True)
            raw=file.read_bytes();size=struct.unpack_from('<I',raw,12)[0]
            doc=json.loads(raw[20:20+size]);binary=raw[28+size:]
            index=doc['meshes'][0]['primitives'][0]['targets'][0]['POSITION']
            accessor=doc['accessors'][index]
            self.assertNotIn('bufferView',accessor)
            sparse=accessor['sparse'];self.assertEqual(sparse['count'],1)
            ids=doc['bufferViews'][sparse['indices']['bufferView']]
            values=doc['bufferViews'][sparse['values']['bufferView']]
            self.assertEqual(struct.unpack_from('<H',binary,ids['byteOffset'])[0],0)
            self.assertEqual(struct.unpack_from('<3f',binary,values['byteOffset']),(0.,0.,1.))

    def test_static_profile_rejects_animation_without_mutation(self):
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/'test.glb';fixture(file);before=file.read_bytes()
            result=subprocess.run([sys.executable,ROOT/'scripts/sanitize_glb.py',file],capture_output=True)
            self.assertNotEqual(result.returncode,0)
            self.assertEqual(file.read_bytes(),before)

    def test_explicit_animation_profile_preserves_targets_and_sampler_bytes(self):
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/'test.glb';fixture(file)
            subprocess.run([sys.executable,ROOT/'scripts/sanitize_glb.py',file,'--animated'],check=True,capture_output=True)
            raw=file.read_bytes();size=struct.unpack_from('<I',raw,12)[0]
            doc=json.loads(raw[20:20+size]);binary=raw[28+size:]
            primitive=doc['meshes'][0]['primitives'][0]
            self.assertNotIn('TANGENT',primitive['attributes'])
            self.assertEqual(len(doc['accessors']),5)
            indexes=[primitive['targets'][0]['POSITION'],doc['animations'][0]['samplers'][0]['input'],
                     doc['animations'][0]['samplers'][0]['output']]
            self.assertEqual(indexes,[2,3,4])
            for index in indexes[1:]:
                view=doc['bufferViews'][doc['accessors'][index]['bufferView']]
                self.assertEqual(struct.unpack_from('<2f',binary,view['byteOffset']),(0.,1.))


if __name__=='__main__':unittest.main()
