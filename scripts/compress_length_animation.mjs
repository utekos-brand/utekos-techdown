// Losslessly pack morph vectors and animation samples for the longer Liten sequence.
// Dense and sparse morph vectors, and float animation samples, are meshopt-encoded only when
// decoding returns every byte unchanged.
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
const morphViews = new Map();          // bufferView -> element size in bytes
const users = new Map();
const use = (view, role) => users.set(view, [...(users.get(view) ?? []), role]);
doc.accessors.forEach((a, i) => {
  if (a.bufferView !== undefined) use(a.bufferView, i);
  if (a.sparse) for (const key of ['indices', 'values']) use(a.sparse[key].bufferView, `${i}.${key}`);
});
const candidate = (viewIndex, bytesPerElement, count) => {
  const view = doc.bufferViews[viewIndex];
  if (users.get(viewIndex)?.length === 1 && !view.byteStride && view.byteLength === bytesPerElement * count)
    morphViews.set(viewIndex, bytesPerElement);
};
const width = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
  for (const target of prim.targets ?? []) for (const index of Object.values(target)) {
    const a = doc.accessors[index];
    if (a.type !== 'VEC3' || a.componentType !== 5126 || a.byteOffset) continue;
    if (a.bufferView !== undefined && !a.sparse) candidate(a.bufferView, 12, a.count);
    if (a.sparse && a.bufferView === undefined) candidate(a.sparse.values.bufferView, 12, a.sparse.count);
  }
}
for (const animation of doc.animations ?? []) for (const sampler of animation.samplers) {
  for (const index of [sampler.input, sampler.output]) {
    const a = doc.accessors[index];
    if (a.componentType === 5126 && !a.sparse && !a.byteOffset && a.bufferView !== undefined)
      candidate(a.bufferView, 4 * width[a.type], a.count);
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
    const stride = morphViews.get(i);
    const count = bytes.length / stride;
    const packed = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, 'ATTRIBUTES');
    if (packed.length < bytes.length) {
      const decoded = new Uint8Array(bytes.length);
      MeshoptDecoder.decodeGltfBuffer(decoded, count, stride, packed, 'ATTRIBUTES');
      assert(Buffer.from(decoded).equals(bytes), 'Morph or animation compression changed a float');
      view.extensions = {[ext]: {buffer:0, byteOffset:append(packed), byteLength:packed.length,
        byteStride:stride, count, mode:'ATTRIBUTES'}};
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
