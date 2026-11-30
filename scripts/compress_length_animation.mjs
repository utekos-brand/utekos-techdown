// Losslessly pack dense position and normal morphs for the longer Liten sequence.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import meshoptimizer from 'meshoptimizer';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const {MeshoptEncoder} = meshoptimizer;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const file = process.argv[2];
const raw = fs.readFileSync(file);
const jsonEnd = 20 + raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, jsonEnd));
const binary = raw.subarray(jsonEnd + 8);
const morphViews = new Set();
for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
  for (const target of prim.targets ?? []) for (const index of Object.values(target)) {
    const a = doc.accessors[index];
    if (a.bufferView !== undefined && !a.sparse && a.type === 'VEC3' && a.componentType === 5126) {
      const view = doc.bufferViews[a.bufferView];
      if (!a.byteOffset && view.byteLength === a.count * 12 && !view.byteStride) morphViews.add(a.bufferView);
    }
  }
}
let offset = 0, decodedSize = 0;
const chunks = [];
function append(data) {
  const start = offset;
  const padding = (4 - data.length % 4) % 4;
  chunks.push(data, Buffer.alloc(padding));
  offset += data.length + padding;
  return start;
}
const ext = 'EXT_meshopt_compression';
for (const [i, view] of doc.bufferViews.entries()) {
  const start = view.byteOffset ?? 0;
  const bytes = binary.subarray(start, start + view.byteLength);
  if (morphViews.has(i)) {
    const count = bytes.length / 12;
    const packed = MeshoptEncoder.encodeGltfBuffer(bytes, count, 12, 'ATTRIBUTES');
    if (packed.length < bytes.length) {
      const decoded = new Uint8Array(bytes.length);
      MeshoptDecoder.decodeGltfBuffer(decoded, count, 12, packed, 'ATTRIBUTES');
      assert(Buffer.from(decoded).equals(bytes), 'Morph compression changed a float');
      view.extensions = {[ext]: {buffer:0, byteOffset:append(packed), byteLength:packed.length,
        byteStride:12, count, mode:'ATTRIBUTES'}};
      view.buffer = 1;
      view.byteOffset = decodedSize;
      decodedSize += bytes.length;
      continue;
    }
  }
  view.byteOffset = append(bytes);
}
assert(decodedSize > 0);
doc.extensionsUsed = [...(doc.extensionsUsed ?? []), ext];
doc.extensionsRequired = [...(doc.extensionsRequired ?? []), ext];
doc.buffers = [{byteLength:offset},{byteLength:decodedSize,extensions:{[ext]:{fallback:true}}}];
const json = Buffer.from(JSON.stringify(doc));
const padding = Buffer.alloc((4-json.length%4)%4,32);
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
header.write('glTF'); header.writeUInt32LE(2,4); header.writeUInt32LE(28+json.length+padding.length+offset,8);
header.writeUInt32LE(json.length+padding.length,12); header.write('JSON',16);
binHeader.writeUInt32LE(offset); binHeader.write('BIN',4);
fs.writeFileSync(file,Buffer.concat([header,json,padding,binHeader,...chunks]));
