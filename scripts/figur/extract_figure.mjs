// Tar mannekengen og skjelettet ut av den publiserte besøksmodellen som ukomprimert glTF, slik at Blender kan lese
// nøyaktig den geometrien og de vektene nettsiden bruker. Plaggets deler tas ikke med.
// Bruk: node scripts/figur/extract_figure.mjs site/liten-<hash>.bin ut/figur-kilde.glb
import fs from 'node:fs';
import {figureOf, readGlb} from './glb.mjs';

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error('Bruk: extract_figure.mjs <liten-*.bin> <ut.glb>');
const model = await readGlb(source), {json, read} = model;
const {material: figureMaterial, node: figureNode, mesh, skin} = figureOf(model);

const chunks = [], accessors = [], bufferViews = [];
let offset = 0;
function add({array, accessor}, target) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - bytes.length % 4) % 4;
  bufferViews.push({buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? {target} : {})});
  chunks.push(bytes, Buffer.alloc(pad)); offset += bytes.length + pad;
  const {bufferView, byteOffset, sparse, ...rest} = accessor;
  accessors.push({...rest, bufferView: bufferViews.length - 1});
  return accessors.length - 1;
}
const primitives = mesh.primitives.filter(p => p.material === figureMaterial).map(p => ({
  attributes: Object.fromEntries(Object.entries(p.attributes).map(([name, index]) => [name, add(read(index), 34962)])),
  indices: add(read(p.indices), 34963), material: 0, mode: p.mode ?? 4,
}));
const out = {
  asset: {version: '2.0', generator: 'utekos extract_figure'},
  scene: 0, scenes: json.scenes,
  nodes: json.nodes.map((n, i) => {
    const {mesh: _mesh, skin: _skin, camera, extensions, ...rest} = n;
    return i === figureNode ? {...rest, mesh: 0, skin: 0} : rest;
  }),
  meshes: [{name: mesh.name, primitives}],
  materials: [json.materials[figureMaterial]],
  skins: [{...skin, inverseBindMatrices: add(read(skin.inverseBindMatrices))}],
  accessors, bufferViews, buffers: [{byteLength: offset}],
};
const text = Buffer.from(JSON.stringify(out)), textPad = (4 - text.length % 4) % 4, body = Buffer.concat(chunks);
const head = Buffer.alloc(12), jsonHead = Buffer.alloc(8), binHead = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + textPad + body.length, 8);
jsonHead.writeUInt32LE(text.length + textPad, 0); jsonHead.writeUInt32LE(0x4e4f534a, 4);
binHead.writeUInt32LE(body.length, 0); binHead.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(target, Buffer.concat([head, jsonHead, text, Buffer.alloc(textPad, 0x20), binHead, body]));
console.log(JSON.stringify({node: json.nodes[figureNode].name, vertices: accessors[primitives[0].attributes.POSITION].count,
  triangles: accessors[primitives[0].indices].count / 3, joints: skin.joints.length, bytes: fs.statSync(target).size}));
