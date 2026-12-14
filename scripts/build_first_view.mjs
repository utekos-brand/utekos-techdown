// Førstevisning for landingssider: plagget og mannekengen slik visningen starter (tidslinjen i 0, bilde 1),
// uten formnøkler, animasjon og skjelett. Bakes fra den publiserte besøksmodellen, så geometri, materialer og
// merket er de samme som i hele visningen. Matematikken følger three.js (WebGLRenderer) for glTF:
//   posisjon = Σ w_j · J_j · IBM_j · (base + Σ v_i · mål_i)       (skinnet; nodens egen transform ignoreres)
//   normal   = Σ w_j · (J_j · IBM_j)₃ₓ₃ · (base + Σ v_i · mål_i)  (normaliseres etterpå)
//   tangent  = Σ w_j · (J_j · IBM_j)₃ₓ₃ · tangent                   (three.js morfer ikke tangenter)
// Animasjonen evalueres i det oppgitte bildet (standard 1), slik AnimationMixer gjør.
// Bruk: node scripts/build_first_view.mjs <liten-*.bin|.glb> <ut.glb> [bilde]
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {Matrix4, Quaternion, Vector3} from 'three';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const [input, output, frameArg = '1'] = process.argv.slice(2);
assert(input && output && input !== output, 'Oppgi kildemodell og utfil');
const FRAME = Number(frameArg);
assert(Number.isFinite(FRAME) && FRAME >= 1, 'Bildet må være et tall fra 1');
const TIME = FRAME / 24;      // Blender eksporterer bilde f som tid f/24 (web/motions.mjs)
await MeshoptDecoder.ready;

let raw = fs.readFileSync(input);
if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
assert.equal(raw.readUInt32LE(0), 0x46546c67, 'Ikke en GLB');
const jsonLength = raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, 20 + jsonLength));
const bin = raw.subarray(20 + jsonLength + 8, 20 + jsonLength + 8 + raw.readUInt32LE(20 + jsonLength));
const MESHOPT = 'EXT_meshopt_compression';

const views = new Map();
function view(index) {
  if (views.has(index)) return views.get(index);
  const v = doc.bufferViews[index];
  const ext = v.extensions?.[MESHOPT];
  let bytes;
  if (ext) {
    assert.equal(ext.buffer, 0);
    bytes = new Uint8Array(ext.count * ext.byteStride);
    const source = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength);
    MeshoptDecoder.decodeGltfBuffer(bytes, ext.count, ext.byteStride, source, ext.mode, ext.filter ?? 'NONE');
  } else {
    assert.equal(v.buffer, 0);
    bytes = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
  }
  views.set(index, bytes);
  return bytes;
}

const COMPONENTS = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
const TYPES = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
const NORMALIZE = {5120: v => Math.max(v / 127, -1), 5121: v => v / 255, 5122: v => Math.max(v / 32767, -1), 5123: v => v / 65535};

function readTyped(bufferView, byteOffset, componentType, count, components) {
  const Type = TYPES[componentType];
  const size = Type.BYTES_PER_ELEMENT;
  const stride = doc.bufferViews[bufferView].byteStride ?? size * components;
  const bytes = view(bufferView);
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Type(count * components);
  const get = {5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32'}[componentType];
  for (let i = 0; i < count; i++) for (let c = 0; c < components; c++) {
    out[i * components + c] = data[get](byteOffset + i * stride + c * size, true);
  }
  return out;
}

// Flyttall for attributter (normaliserte heltall skaleres), heltall for indekser og ledd.
function accessor(index, {asFloat = true} = {}) {
  const a = doc.accessors[index];
  const components = COMPONENTS[a.type];
  let values = a.bufferView === undefined
    ? new TYPES[a.componentType](a.count * components)
    : readTyped(a.bufferView, a.byteOffset ?? 0, a.componentType, a.count, components);
  if (a.sparse) {
    values = values.slice();
    const idx = readTyped(a.sparse.indices.bufferView, a.sparse.indices.byteOffset ?? 0, a.sparse.indices.componentType, a.sparse.count, 1);
    const val = readTyped(a.sparse.values.bufferView, a.sparse.values.byteOffset ?? 0, a.componentType, a.sparse.count, components);
    for (let i = 0; i < a.sparse.count; i++) for (let c = 0; c < components; c++) values[idx[i] * components + c] = val[i * components + c];
  }
  if (!asFloat) return values;
  if (a.componentType === 5126) return values;
  const f = new Float32Array(values.length);
  const n = a.normalized ? NORMALIZE[a.componentType] : v => v;
  for (let i = 0; i < values.length; i++) f[i] = n(values[i]);
  return f;
}

// Tidslinjen i TIME. Før første og etter siste nøkkel klampes verdien, slik three.js gjør. Mellom to nøkler
// brukes samme interpolasjon som three.js: lineær for posisjon, skala og formvekter, slerp for rotasjon.
const animated = new Map();
for (const animation of doc.animations ?? []) for (const channel of animation.channels) {
  const sampler = animation.samplers[channel.sampler];
  assert(sampler.interpolation === 'LINEAR' || sampler.interpolation === 'STEP', 'CUBICSPLINE støttes ikke her');
  const out = accessor(sampler.output);
  const times = accessor(sampler.input);
  const keys = times.length;
  const width = out.length / keys;
  const at = k => Array.from(out.subarray(k * width, (k + 1) * width));
  let value;
  if (TIME <= times[0]) value = at(0);
  else if (TIME >= times[keys - 1]) value = at(keys - 1);
  else {
    let k = 0;
    while (times[k + 1] <= TIME) k++;
    const u = (TIME - times[k]) / (times[k + 1] - times[k]);
    if (sampler.interpolation === 'STEP' || u === 0) value = at(k);
    else if (channel.target.path === 'rotation') {
      value = new Quaternion().fromArray(at(k)).slerp(new Quaternion().fromArray(at(k + 1)), u).toArray();
    } else { const a0 = at(k), a1 = at(k + 1); value = a0.map((v, i) => v + (a1[i] - v) * u); }
  }
  const state = animated.get(channel.target.node) ?? {};
  state[channel.target.path] = value;
  animated.set(channel.target.node, state);
}

const local = doc.nodes.map((node, i) => {
  if (node.matrix) { assert(!animated.has(i)); return new Matrix4().fromArray(node.matrix); }
  const a = animated.get(i) ?? {};
  const t = new Vector3().fromArray(a.translation ?? node.translation ?? [0, 0, 0]);
  const r = new Quaternion().fromArray(a.rotation ?? node.rotation ?? [0, 0, 0, 1]);
  const s = new Vector3().fromArray(a.scale ?? node.scale ?? [1, 1, 1]);
  return new Matrix4().compose(t, r, s);
});
const world = new Array(doc.nodes.length);
(function walk(nodes, parent) {
  for (const i of nodes) {
    world[i] = parent ? parent.clone().multiply(local[i]) : local[i].clone();
    walk(doc.nodes[i].children ?? [], world[i]);
  }
})(doc.scenes[doc.scene ?? 0].nodes, null);

const outViews = [], chunks = [];
let offset = 0;
function append(bytes, target) {
  const pad = (4 - offset % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const v = {buffer: 0, byteOffset: offset, byteLength: bytes.byteLength};
  if (target) v.target = target;
  chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  offset += bytes.byteLength;
  outViews.push(v);
  return outViews.length - 1;
}
const outAccessors = [];
function addAccessor(array, type, target, extra = {}) {
  const componentType = {Float32Array: 5126, Uint32Array: 5125, Uint16Array: 5123, Uint8Array: 5121}[array.constructor.name];
  outAccessors.push({bufferView: append(array, target), componentType, count: array.length / COMPONENTS[type], type, ...extra});
  return outAccessors.length - 1;
}
function bounds(p) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], p[i + c]); max[c] = Math.max(max[c], p[i + c]); }
  return {min, max};
}

// Deler som eier har bedt om å fjerne fra nettbutikkens modeller (14. desember 2026): den løse sidesnoren med
// stopper som henger ved leggen. Besøksmodellen (blender.utekos.no) og Blender-masteren er urørt.
const LEAVE_OUT = ['Side hem drawcord', 'Side drawcord toggle'];

const outNodes = [], outMeshes = [];
const report = {skinned: 0, rigid: 0, primitives: 0, vertices: 0, triangles: 0, morphed: 0, maxMorphShift: 0, leftOut: []};
const m = new Matrix4(), skin = new Matrix4();
const e = skin.elements;
doc.nodes.forEach((node, ni) => {
  if (node.mesh === undefined) return;
  if (LEAVE_OUT.some(prefix => (node.name ?? '').startsWith(prefix))) { report.leftOut.push(node.name); return; }
  const mesh = doc.meshes[node.mesh];
  const weights = animated.get(ni)?.weights ?? mesh.weights ?? [];
  let jointMatrices = null;
  if (node.skin !== undefined) {
    const s = doc.skins[node.skin];
    const ibm = s.inverseBindMatrices === undefined ? null : accessor(s.inverseBindMatrices);
    jointMatrices = s.joints.map((j, k) => world[j].clone().multiply(ibm ? new Matrix4().fromArray(ibm, k * 16) : new Matrix4()));
    report.skinned++;
  } else report.rigid++;
  const primitives = mesh.primitives.map(p => {
    assert((p.mode ?? 4) === 4, 'Bare trekanter støttes');
    const pos = accessor(p.attributes.POSITION).slice();
    const nor = p.attributes.NORMAL === undefined ? null : accessor(p.attributes.NORMAL).slice();
    const tan = p.attributes.TANGENT === undefined ? null : accessor(p.attributes.TANGENT).slice();
    const count = pos.length / 3;
    (p.targets ?? []).forEach((target, k) => {
      const w = weights[k] ?? 0;
      if (!w) return;
      report.morphed++;
      const dp = accessor(target.POSITION);
      for (let i = 0; i < pos.length; i++) { pos[i] += w * dp[i]; report.maxMorphShift = Math.max(report.maxMorphShift, Math.abs(w * dp[i])); }
      if (nor && target.NORMAL !== undefined) { const dn = accessor(target.NORMAL); for (let i = 0; i < nor.length; i++) nor[i] += w * dn[i]; }
    });
    if (jointMatrices) {
      const joints = accessor(p.attributes.JOINTS_0, {asFloat: false});
      const jw = accessor(p.attributes.WEIGHTS_0);
      const v = new Vector3();
      for (let i = 0; i < count; i++) {
        e.fill(0);
        let sum = 0;
        for (let c = 0; c < 4; c++) sum += jw[i * 4 + c];
        assert(sum > 0, 'Punkt uten skinnvekt');
        for (let c = 0; c < 4; c++) {
          const w = jw[i * 4 + c] / sum; // GLTFLoader normaliserer skinnvektene
          if (!w) continue;
          const je = jointMatrices[joints[i * 4 + c]].elements;
          for (let k = 0; k < 16; k++) e[k] += w * je[k];
        }
        v.fromArray(pos, i * 3).applyMatrix4(skin).toArray(pos, i * 3);
        if (nor) v.fromArray(nor, i * 3).transformDirection(skin).toArray(nor, i * 3);
        if (tan) { v.fromArray(tan, i * 4).transformDirection(skin); tan[i * 4] = v.x; tan[i * 4 + 1] = v.y; tan[i * 4 + 2] = v.z; }
      }
    } else {
      m.copy(world[ni]);
      const v = new Vector3();
      for (let i = 0; i < count; i++) {
        v.fromArray(pos, i * 3).applyMatrix4(m).toArray(pos, i * 3);
        if (nor) v.fromArray(nor, i * 3).transformDirection(m).toArray(nor, i * 3);
        if (tan) { v.fromArray(tan, i * 4).transformDirection(m); tan[i * 4] = v.x; tan[i * 4 + 1] = v.y; tan[i * 4 + 2] = v.z; }
      }
      // Speilet node (negativ determinant) ville snudd viklingen; ikke i denne modellen.
      assert(m.determinant() > 0, 'Speilet node: ' + node.name);
    }
    if (nor) for (let i = 0; i < nor.length; i += 3) {
      const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
      nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
    }
    const attributes = {POSITION: addAccessor(pos, 'VEC3', 34962, bounds(pos))};
    if (nor) attributes.NORMAL = addAccessor(nor, 'VEC3', 34962);
    if (tan) attributes.TANGENT = addAccessor(tan, 'VEC4', 34962);
    for (const key of Object.keys(p.attributes).filter(k => k.startsWith('TEXCOORD_'))) attributes[key] = addAccessor(accessor(p.attributes[key]), 'VEC2', 34962);
    const out = {attributes, material: p.material};
    if (p.indices !== undefined) {
      const idx = accessor(p.indices, {asFloat: false});
      out.indices = addAccessor(count > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 'SCALAR', 34963);
      report.triangles += idx.length / 3;
    } else report.triangles += count / 3;
    report.primitives++;
    report.vertices += count;
    return out;
  });
  outMeshes.push({name: mesh.name, primitives});
  const outNode = {name: node.name, mesh: outMeshes.length - 1};
  if (node.extras) outNode.extras = node.extras;
  outNodes.push(outNode);
});

const outImages = (doc.images ?? []).map(img => {
  assert(img.bufferView !== undefined, 'Bilder må ligge i GLB-en');
  return {name: img.name, mimeType: img.mimeType, bufferView: append(view(img.bufferView))};
});

const used = new Set(doc.extensionsUsed ?? []);
used.delete(MESHOPT);
for (const material of doc.materials ?? []) for (const k of Object.keys(material.extensions ?? {})) assert(used.has(k), k);
const result = {
  asset: {version: '2.0', generator: 'utekos-techdown build_first_view.mjs'},
  extensionsUsed: [...used],
  ...(doc.extensionsRequired ? {extensionsRequired: doc.extensionsRequired.filter(x => x !== MESHOPT)} : {}),
  scene: 0,
  scenes: [{name: 'Førstevisning', nodes: outNodes.map((_, i) => i), extras: {first_view: {source: input.split('/').pop(), frame: FRAME}}}],
  nodes: outNodes, meshes: outMeshes, materials: doc.materials, textures: doc.textures, samplers: doc.samplers, images: outImages,
  accessors: outAccessors, bufferViews: outViews, buffers: [{byteLength: offset}],
};
if (!result.extensionsRequired?.length) delete result.extensionsRequired;
const json = Buffer.from(JSON.stringify(result));
const jsonPadded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
json.copy(jsonPadded);
const binPad = (4 - offset % 4) % 4;
const body = Buffer.concat([...chunks, Buffer.alloc(binPad)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + body.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonPadded.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([header, jh, jsonPadded, bh, body]));
console.log(JSON.stringify({...report, bytes: fs.statSync(output).size}));
