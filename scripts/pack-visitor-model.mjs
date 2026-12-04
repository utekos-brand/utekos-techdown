// Quantize only animation deltas. Keep base surfaces, logo textures and animation timing intact.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import meshoptimizer from 'meshoptimizer';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const [input, output] = process.argv.slice(2);
assert(input && output && input !== output, 'Specify separate source and visitor GLB paths');
const {MeshoptEncoder} = meshoptimizer;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const raw = fs.readFileSync(input);
const jsonEnd = 20 + raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, jsonEnd));
const binary = raw.subarray(jsonEnd + 8);
const ext = 'EXT_meshopt_compression';
const precision = new Map();
for (const mesh of doc.meshes) for (const primitive of mesh.primitives) {
  for (const target of primitive.targets ?? []) for (const [semantic, index] of Object.entries(target)) {
    const a = doc.accessors[index];
    if (a.bufferView === undefined || a.sparse) continue;
    assert(a.type === 'VEC3' && a.componentType === 5126 && !a.byteOffset);
    const exponent = semantic === 'POSITION' ? -17 : -11;
    precision.set(a.bufferView, exponent);
    for (const key of ['min', 'max']) if (a[key]) {
      a[key] = a[key].map(v => Math.round(v / 2**exponent) * 2**exponent);
    }
  }
}
const cordMaterials = doc.materials.filter(m => /^(Zipper grip cords \| orange braid|Physical zipper cords \| orange from reference)\./.test(m.name));
// The construction-based Liten has one cord material: the upper-arm pocket and its cord were removed (2026-12-03).
assert(cordMaterials.length === 1 || cordMaterials.length === 2, `Expected 1 or 2 cord materials, found ${cordMaterials.length}`);
const linear = s => s <= .04045 ? s/12.92 : ((s+.055)/1.055)**2.4;
for (const m of cordMaterials) m.pbrMetallicRoughness.baseColorFactor = [...[227,82,5].map(v=>linear(v/255)),1];

const chunks = [];
let offset = 0, fallbackSize = 0;
function append(bytes) {
  const start = offset, pad = Buffer.alloc((4 - bytes.length % 4) % 4);
  chunks.push(bytes, pad);
  offset += bytes.length + pad.length;
  return start;
}
for (const [index, view] of doc.bufferViews.entries()) {
  const old = view.extensions?.[ext];
  const source = old ?? view;
  const start = source.byteOffset ?? 0;
  let bytes = binary.subarray(start, start + source.byteLength);
  if (!precision.has(index)) {
    source.byteOffset = append(bytes);
    if (old) { view.byteOffset = fallbackSize; fallbackSize += view.byteLength; }
    continue;
  }
  if (old) {
    const decoded = Buffer.alloc(view.byteLength);
    MeshoptDecoder.decodeGltfBuffer(decoded, old.count, old.byteStride, bytes, old.mode, old.filter);
    bytes = decoded;
  }
  const count = bytes.length/12, exponent = precision.get(index), step = 2**exponent;
  const original = new Float32Array(bytes.buffer, bytes.byteOffset, count*3);
  const integers = new Int32Array(original.length);
  for (let i = 0; i < original.length; i++) {
    const q = Math.round(original[i]/step);
    assert(Math.abs(q) < 2**23);
    integers[i] = (exponent << 24) | (q & 0xffffff);
  }
  const packed = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(integers.buffer),count,12,'ATTRIBUTES');
  const check = new Float32Array(original.length);
  MeshoptDecoder.decodeGltfBuffer(new Uint8Array(check.buffer),count,12,packed,'ATTRIBUTES','EXPONENTIAL');
  for (let i = 0; i < check.length; i++) assert(Math.abs(original[i]-check[i]) <= step/2);
  view.extensions = {[ext]: {buffer:0,byteOffset:append(packed),byteLength:packed.length,count,byteStride:12,mode:'ATTRIBUTES',filter:'EXPONENTIAL'}};
  view.buffer = 1;
  view.byteOffset = fallbackSize;
  fallbackSize += view.byteLength;
}
doc.buffers[0].byteLength = offset;
doc.buffers[1].byteLength = fallbackSize;
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.alloc(Math.ceil(json.length/4)*4, 32);
json.copy(padded);
const header = Buffer.from(raw.subarray(0,20)), binHead = Buffer.from(raw.subarray(jsonEnd,jsonEnd+8));
header.writeUInt32LE(28+padded.length+offset,8);
header.writeUInt32LE(padded.length,12);
binHead.writeUInt32LE(offset);
fs.writeFileSync(output,Buffer.concat([header,padded,binHead,...chunks]));
console.log(input,raw.length,'->',output,fs.statSync(output).size);
