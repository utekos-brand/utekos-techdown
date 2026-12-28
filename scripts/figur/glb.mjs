// Leser en GLB, også gzip-pakket og med EXT_meshopt_compression, og gir aksessorene som tette tabeller.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {MeshoptDecoder} from 'meshoptimizer';

const SIZE = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
const TYPES = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
const GET = {5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32'};

export async function readGlb(source) {
  await MeshoptDecoder.ready;
  let glb = fs.readFileSync(source);
  if (glb[0] === 0x1f && glb[1] === 0x8b) glb = zlib.gunzipSync(glb);
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  const bin = glb.subarray(28 + jsonLength, 28 + jsonLength + glb.readUInt32LE(20 + jsonLength));
  function view(index) {
    const v = json.bufferViews[index], packed = v.extensions?.EXT_meshopt_compression;
    if (!packed) return {bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride};
    const out = new Uint8Array(packed.count * packed.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, packed.count, packed.byteStride,
      bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength), packed.mode, packed.filter);
    return {bytes: out, stride: packed.byteStride};
  }
  function read(index) {
    const a = json.accessors[index], {bytes, stride} = view(a.bufferView), Type = TYPES[a.componentType], n = SIZE[a.type];
    const step = stride || n * Type.BYTES_PER_ELEMENT, out = new Type(a.count * n);
    const data = new DataView(bytes.buffer, bytes.byteOffset + (a.byteOffset ?? 0));
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = data[GET[a.componentType]](i * step + k * Type.BYTES_PER_ELEMENT, true);
    return {array: out, accessor: a};
  }
  return {json, read};
}

// Mannekengen i en modell: nettet, skinnet og beinnavnene i skinnets rekkefølge.
export function figureOf({json}, prefix = 'Mannekeng') {
  const material = json.materials.findIndex(m => m.name?.startsWith(prefix));
  const node = json.nodes.findIndex(n => n.mesh !== undefined && json.meshes[n.mesh].primitives.some(p => p.material === material));
  if (node < 0) throw new Error('Fant ikke figuren i modellen.');
  const skin = json.skins[json.nodes[node].skin];
  return {material, node, mesh: json.meshes[json.nodes[node].mesh], skin, joints: skin.joints.map(j => json.nodes[j].name)};
}
