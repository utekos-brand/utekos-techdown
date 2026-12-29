// Pack the motion file for the web. The shape is unchanged: every morph
// target is stored on a fixed grid (1/32768 m for positions, 1/256 for
// normals, i.e. at most 0.016 mm off), which meshopt and gzip compress far
// better than raw floats. The PNGs are replaced by the published webp files.
// node scripts/pack_motion.mjs inn.bin referanse.glb ut-mappe
// Samme skript som scripts/fittingroom/pack-motion.mjs i nettbutikken.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import meshoptimizer from "meshoptimizer";
import { gunzipSync, gzipSync } from "node:zlib";

const [input, reference, folder] = process.argv.slice(2);
const { MeshoptDecoder, MeshoptEncoder } = meshoptimizer;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const MESHOPT = "EXT_meshopt_compression",
  WEBP = "EXT_texture_webp",
  FLOAT = 5126;
const MORPH = { POSITION: 15, NORMAL: 8 };
// The model itself gets a grid fine enough to be exact for any practical use.
const BASE = { POSITION: 20, NORMAL: 14, TANGENT: 14, TEXCOORD_0: 18, WEIGHTS_0: 16 };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function unpack(file) {
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.toString("utf8", 20, end));
  const decoded = new Map();
  const stored = (start = 0, length) =>
    file.subarray(end + 8 + start, end + 8 + start + length);
  function view(index) {
    if (decoded.has(index)) return decoded.get(index);
    const v = doc.bufferViews[index],
      e = v.extensions?.[MESHOPT];
    let bytes;
    if (e) {
      bytes = new Uint8Array(e.count * e.byteStride);
      const source = stored(e.byteOffset, e.byteLength);
      MeshoptDecoder.decodeGltfBuffer(bytes, e.count, e.byteStride, source, e.mode, e.filter);
    } else bytes = new Uint8Array(stored(v.byteOffset, v.byteLength));
    decoded.set(index, bytes);
    return bytes;
  }
  return { doc, stored, view };
}
const bytes = fs.readFileSync(input);
const { doc, stored, view } = unpack(bytes[0] === 0x1f ? gunzipSync(bytes) : bytes);
const web = unpack(fs.readFileSync(reference));

function read(accessor) {
  assert.equal(accessor.componentType, FLOAT);
  const { count, sparse } = accessor,
    width = WIDTH[accessor.type];
  const out = new Float32Array(width * count);
  if (accessor.bufferView !== undefined) {
    const data = view(accessor.bufferView);
    const floats = new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
    const stride = (doc.bufferViews[accessor.bufferView].byteStride ?? 4 * width) / 4;
    const start = (accessor.byteOffset ?? 0) / 4;
    for (let i = 0; i < count; i++)
      for (let k = 0; k < width; k++) out[width * i + k] = floats[start + i * stride + k];
  }
  if (sparse) {
    assert.equal(width, 3);
    const Index = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array }[
      sparse.indices.componentType
    ];
    const at = new Index(view(sparse.indices.bufferView).buffer, sparse.indices.byteOffset ?? 0, sparse.count);
    const to = new Float32Array(view(sparse.values.bufferView).buffer, sparse.values.byteOffset ?? 0, 3 * sparse.count);
    for (let i = 0; i < sparse.count; i++) out.set(to.subarray(3 * i, 3 * i + 3), 3 * at[i]);
  }
  return out;
}

const chunks = [];
let offset = 0;
function append(data) {
  const pad = (4 - (offset % 4)) % 4;
  chunks.push(Buffer.alloc(pad), Buffer.from(data));
  offset += pad;
  const start = offset;
  offset += data.length;
  return start;
}
const views = [],
  moved = new Map();
function keep(index) {
  if (moved.has(index)) return moved.get(index);
  const v = structuredClone(doc.bufferViews[index]),
    e = v.extensions?.[MESHOPT];
  if (e) e.byteOffset = append(stored(e.byteOffset, e.byteLength));
  else v.byteOffset = append(stored(v.byteOffset, v.byteLength));
  moved.set(index, views.push(v) - 1);
  return moved.get(index);
}

// Which grid each vertex accessor uses, and which accessors are indices.
const grids = new Map(),
  indices = new Set();
for (const { primitives } of doc.meshes)
  for (const { attributes, targets = [], indices: index } of primitives) {
    indices.add(index);
    for (const [name, at] of Object.entries(attributes)) grids.set(at, BASE[name]);
    for (const target of targets)
      for (const [name, at] of Object.entries(target)) {
        assert(MORPH[name], "Unknown morph attribute " + name);
        grids.set(at, MORPH[name]);
      }
  }
function encoded(packed, size, count, byteStride, mode, filter) {
  const ext = { buffer: 0, byteOffset: append(packed), byteLength: packed.length, byteStride, count, mode };
  if (filter) ext.filter = filter;
  const v = { byteLength: size, extensions: { [MESHOPT]: ext } };
  if (mode === "ATTRIBUTES") v.byteStride = byteStride;
  return views.push(v) - 1;
}
for (const [index, accessor] of doc.accessors.entries()) {
  const { count } = accessor;
  if (indices.has(index)) {
    // INDICES keeps the exact triangle and corner order.
    const Index = { 5123: Uint16Array, 5125: Uint32Array }[accessor.componentType];
    const data = view(accessor.bufferView).buffer;
    const list = new Uint8Array(new Index(data, accessor.byteOffset ?? 0, count).slice().buffer);
    const size = Index.BYTES_PER_ELEMENT;
    const packed = MeshoptEncoder.encodeGltfBuffer(list, count, size, "INDICES");
    accessor.bufferView = encoded(packed, list.length, count, size, "INDICES");
    delete accessor.byteOffset;
    continue;
  }
  const bits = grids.get(index);
  if (!bits || accessor.componentType !== FLOAT) {
    assert(!accessor.sparse);
    accessor.bufferView = keep(accessor.bufferView);
    continue;
  }
  const values = read(accessor),
    scale = 2 ** bits,
    width = WIDTH[accessor.type];
  const words = new Int32Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const n = Math.round(values[i] * scale);
    assert(Math.abs(n) < 2 ** 23);
    // EXPONENTIAL filter: 8 bit exponent, 24 bit mantissa.
    words[i] = (-bits << 24) | (n & 0xffffff);
  }
  const source = new Uint8Array(words.buffer),
    stride = 4 * width;
  const packed = MeshoptEncoder.encodeVertexBufferLevel(source, count, stride, 3, 0);
  const check = new Uint8Array(source.length);
  MeshoptDecoder.decodeGltfBuffer(check, count, stride, packed, "ATTRIBUTES", "EXPONENTIAL");
  const result = new Float32Array(check.buffer);
  result.forEach((v, i) => assert(Math.abs(v - values[i]) <= 0.50001 / scale));
  if (accessor.min)
    for (let k = 0; k < width; k++) {
      let min = Infinity,
        max = -Infinity;
      for (let i = k; i < result.length; i += width) {
        min = Math.min(min, result[i]);
        max = Math.max(max, result[i]);
      }
      accessor.min[k] = min;
      accessor.max[k] = max;
    }
  delete accessor.sparse;
  delete accessor.byteOffset;
  accessor.bufferView = encoded(packed, source.length, count, stride, "ATTRIBUTES", "EXPONENTIAL");
}
for (const image of doc.images) {
  const match = web.doc.images.find((i) => i.name === image.name);
  assert(match?.name && match.mimeType === "image/webp", image.name);
  const v = web.doc.bufferViews[match.bufferView];
  const data = web.stored(v.byteOffset, v.byteLength);
  image.mimeType = match.mimeType;
  image.bufferView = views.push({ buffer: 0, byteOffset: append(data), byteLength: data.length }) - 1;
}
for (const texture of doc.textures) {
  texture.extensions = { ...texture.extensions, [WEBP]: { source: texture.source } };
  delete texture.source;
}
for (const key of ["extensionsUsed", "extensionsRequired"])
  doc[key] = [...new Set([...(doc[key] ?? []), MESHOPT, WEBP])];
let fallback = 0;
// Kept meshopt views share the same virtual fallback buffer as the new ones.
for (const v of views) {
  if (!v.extensions?.[MESHOPT]) continue;
  v.buffer = 1;
  v.byteOffset = fallback;
  fallback += Math.ceil(v.byteLength / 4) * 4;
}
doc.bufferViews = views;
doc.buffers = [
  { byteLength: offset },
  { byteLength: fallback, extensions: { [MESHOPT]: { fallback: true } } },
];
const json = Buffer.from(JSON.stringify(doc));
const section = (data, type, fill) => {
  const length = Math.ceil(data.length / 4) * 4,
    out = Buffer.alloc(8 + length, fill);
  out.writeUInt32LE(length, 0);
  out.writeUInt32LE(type, 4);
  data.copy(out, 8);
  return out;
};
const parts = [section(json, 0x4e4f534a, 0x20), section(Buffer.concat(chunks), 0x004e4942, 0)];
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + parts[0].length + parts[1].length, 8);
const file = gzipSync(Buffer.concat([header, ...parts]), { level: 9 });
const hash = createHash("sha256").update(file).digest("hex").slice(0, 12);
const output = join(folder, `${basename(input).match(/^(.+)-[0-9a-f]{12}\.bin$/)[1]}-${hash}.bin`);
fs.writeFileSync(output, file);
console.log(output, bytes.length, "→", file.length);
