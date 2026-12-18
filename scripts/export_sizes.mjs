// Eksporterer alle fire størrelser (liten, middels, stor, storre) x 2 moduser (full, parka)
// fra gjeldende R13-visningsmodell i site/ til build/storrelser-r13/, i to profiler:
//   - ukomprimert: gltfpack -noq -kn (bevarer float32 og Lens-kompatibilitet)
//   - nett:        gltfpack -cc -tc -kn + webp_textures.mjs (tapsfri logo, q90 øvrige teksturer)
// Skriver sha256-navngitte GLB-er og manifest.json, og verifiserer validator, farge,
// reimport-bokser og at de 19 stive delene beholder eksakt størrelse.
//
// Bruk: node scripts/export_sizes.mjs [--outdir build/storrelser-r13]
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {Vector3} from 'three';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {readSource, createRig} from '../web/fittingroom/garment.mjs';
import {collar, rigidGroup, centreBackHem} from '../web/fittingroom/grade.mjs';
import {geometryOnly} from './fittingroom_geometry.mjs';
import {visitorSource} from './visitor_source.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PRODUCT = JSON.parse(fs.readFileSync(join(ROOT, 'product.json'), 'utf8'));
const SPEC = JSON.parse(fs.readFileSync(join(ROOT, PRODUCT.size_specification), 'utf8'));
const SIZES = sizeTable(SPEC.storrelser);
const GLTFPACK = join(ROOT, 'node_modules/.bin/gltfpack');
const PYTHON = fs.existsSync(join(ROOT, '.venv/bin/python')) ? join(ROOT, '.venv/bin/python') : 'python3';

function parseJson(b) {
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}

function compose(doc, tail) {
  const json = Buffer.from(JSON.stringify(doc));
  const length = Math.ceil(json.length / 4) * 4;
  const bytes = Buffer.alloc(20 + length + tail.length, 32);
  [0x46546c67, 2, bytes.length, length, 0x4e4f534a].forEach((v, i) => bytes.writeUInt32LE(v, 4 * i));
  json.copy(bytes, 20);
  tail.copy(bytes, 20 + length);
  return bytes;
}

function run(cmd, ...args) {
  return execFileSync(cmd, args, {cwd: ROOT, encoding: 'utf8'}).trim();
}

function gradeBaked(baked, garment, size) {
  const doc = parseJson(baked);
  const tail = Buffer.from(baked.subarray(20 + baked.readUInt32LE(12)));
  const meshes = new Map(garment.children.map(m => [m.name, m]));
  const touched = new Set();
  let count = 0;

  for (const node of doc.nodes) {
    if (node.name && node.name.startsWith('Mannekeng')) {
      delete node.name;
      continue;
    }
    assert.ok(!node.translation && !node.rotation && !node.matrix && !node.scale);
    const part = meshes.get(node.name);
    assert.ok(part, node.name);
    const mesh = doc.meshes[node.mesh];
    assert.equal(mesh.primitives.length, 1);
    if (node.extras?.back_length_profile) node.extras.back_length_profile = size.name;
    const geo = part.geometry;

    for (const key of ['POSITION', 'NORMAL', 'TANGENT']) {
      const id = mesh.primitives[0].attributes[key];
      if (id === undefined) continue;
      const a = doc.accessors[id];
      const view = doc.bufferViews[a.bufferView];
      assert.ok(!view.byteStride && a.componentType === 5126 && !a.sparse && !touched.has(a.bufferView), node.name);
      touched.add(a.bufferView);
      const attr = geo.getAttribute(key.toLowerCase());
      assert.equal(attr.count, a.count);
      const array = attr.array.slice();
      assert.ok(array instanceof Float32Array);
      if (key === 'POSITION') {
        const offset = part.position.toArray();
        for (let j = 0; j < array.length; j++) array[j] += offset[j % 3];
        const box = geo.boundingBox.clone().translate(part.position);
        a.min = box.min.toArray().map(Math.fround);
        a.max = box.max.toArray().map(Math.fround);
      }
      assert.equal(array.byteLength, view.byteLength);
      Buffer.from(array.buffer).copy(tail, 8 + (view.byteOffset || 0) + (a.byteOffset || 0));
    }
    count++;
  }
  assert.equal(count, meshes.size);
  return compose(doc, tail);
}

function checkUncompressed(bytes, mode, size, garment) {
  const doc = parseJson(bytes);
  assert.ok(!doc.extensionsRequired?.length);
  assert.ok(!doc.materials.some(m => m.name?.startsWith('Mannekeng')));
  const nodes = doc.nodes.filter(n => n.mesh !== undefined);
  const bounds = new Map();
  let triangles = 0;
  for (const node of nodes) {
    assert.ok(!node.matrix && !node.rotation && !node.scale && !node.translation);
    const p = doc.meshes[node.mesh].primitives[0];
    const a = doc.accessors[p.attributes.POSITION];
    bounds.set(node.name, {min: a.min, span: a.max.map((v, i) => v - a.min[i])});
    const idx = p.indices !== undefined ? doc.accessors[p.indices].count / 3 : a.count / 3;
    triangles += idx;
  }
  let rigid = 0, centreBackCm = NaN, lowestCm = NaN;
  for (const part of garment.children) {
    const box = bounds.get(part.name);
    assert.ok(box, part.name);
    if (part.name.startsWith('01 |')) {
      // A5/A6 er rygglengden midt bak (grade.mjs centreBackHem), ikke til laveste punkt.
      centreBackCm = (collar - centreBackHem(part.geometry.attributes.position.array)) * 100;
      lowestCm = (collar - box.min[1]) * 100;
      assert.ok(Math.abs(centreBackCm - size[mode]) < 0.01, `rygglengde midt bak ${size.code} ${mode}: ${centreBackCm}`);
    }
    if (part.name.startsWith('05 |')) {
      assert.ok(Math.abs(box.span[1] - size.muff / 100) < 0.0001, `muffe ${size.code} ${mode}`);
    }
    if (rigidGroup(part.name)) {
      const span = part.geometry.boundingBox.getSize(new Vector3()).toArray();
      assert.ok(span.every((n, i) => Math.abs(n - box.span[i]) < 1e-6), part.name);
      rigid++;
    }
  }
  assert.equal(rigid, 19);
  assert.ok(triangles <= PRODUCT.limits.triangles, `triangles ${triangles} > ${PRODUCT.limits.triangles}`);
  return {rigid, triangles, centreBackCm: Number(centreBackCm.toFixed(4)), lowestCm: Number(lowestCm.toFixed(4))};
}

async function checkReimportBounds(bytes, mode, size) {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(geometryOnly(Buffer.from(bytes)), '');
  gltf.scene.updateMatrixWorld(true);
  let bodyMinY = Infinity;
  const bodyXyz = [];
  let muffMinY = Infinity, muffMaxY = -Infinity;
  let triangles = 0;
  gltf.scene.traverse(obj => {
    if (!obj.isMesh) return;
    const pos = obj.geometry.attributes.position;
    triangles += obj.geometry.index ? obj.geometry.index.count / 3 : pos.count / 3;
    const m = obj.material?.name || '';
    const v = new Vector3();
    if (m.startsWith('Havdyp | reference-derived body cloth')) {
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (v.y < bodyMinY) bodyMinY = v.y;
        bodyXyz.push(v.x, v.y, v.z);
      }
    }
    if (m.startsWith('Havdyp | insulated hand muff')) {
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (v.y < muffMinY) muffMinY = v.y;
        if (v.y > muffMaxY) muffMaxY = v.y;
      }
    }
  });
  // Rygglengden måles midt bak, som i masteren og web/back-length.mjs.
  const backCm = (collar - centreBackHem(bodyXyz)) * 100;
  const lowestCm = (collar - bodyMinY) * 100;
  assert.ok(Math.abs(backCm - size[mode]) < 0.05, `reimport rygglengde midt bak ${backCm} vs ${size[mode]}`);
  if (Number.isFinite(muffMinY)) {
    const muffCm = (muffMaxY - muffMinY) * 100;
    assert.ok(Math.abs(muffCm - size.muff) < 0.05, `reimport muff ${muffCm} vs ${size.muff}`);
  }
  return {reimportBackCm: Number(backCm.toFixed(4)), reimportLowestCm: Number(lowestCm.toFixed(4)), reimportTriangles: triangles};
}

function checkColors(glbPath) {
  const py = `
import io, json, struct, sys
from pathlib import Path
from PIL import Image, ImageStat

cfg = json.loads(Path("product.json").read_text())
target = tuple(bytes.fromhex(cfg["colors"]["outer_srgb"][1:]))
logo = tuple(bytes.fromhex(cfg["colors"]["logo_srgb"][1:]))
raw = Path(sys.argv[1]).read_bytes()
size, _ = struct.unpack_from("<II", raw, 12)
doc = json.loads(raw[20:20+size])
bin_data = raw[28+size:]

def encode_srgb(v):
    return 12.92 * v if v <= 0.0031308 else 1.055 * (v ** (1 / 2.4)) - 0.055

def load_tex(pbr):
    tex = doc["textures"][pbr["baseColorTexture"]["index"]]
    src = tex.get("source")
    if src is None:
        src = tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source")
    im = doc["images"][src]
    view = doc["bufferViews"][im["bufferView"]]
    start = view.get("byteOffset", 0)
    return Image.open(io.BytesIO(bin_data[start:start+view["byteLength"]]))

checked = {}
for m in doc["materials"]:
    name = m.get("name", "")
    if name.startswith("Havdyp |") and "inner facing" not in name:
        pbr = m["pbrMetallicRoughness"]
        if "baseColorTexture" in pbr:
            rgb = tuple(ImageStat.Stat(load_tex(pbr).convert("RGB")).median)
            if pbr.get("baseColorFactor", [1,1,1,1]) != [1,1,1,1]:
                raise ValueError("Unexpected color factor: " + name)
        else:
            rgb = tuple(round(encode_srgb(v) * 255) for v in pbr["baseColorFactor"][:3])
        if max(abs(a - b) for a, b in zip(rgb, target)) > 1:
            raise ValueError(f"Outer color mismatch {name}: {rgb} != {target}")
        checked[name] = list(rgb)

logo_mat = next(m for m in doc["materials"] if "original orange SVG artwork" in m["name"])
pbr = logo_mat["pbrMetallicRoughness"]
if pbr.get("baseColorFactor", [1,1,1,1]) != [1,1,1,1]:
    raise ValueError("Unexpected logo baseColorFactor")
if logo_mat.get("alphaMode") != "BLEND":
    raise ValueError("Logo alphaMode != BLEND")
rgba = load_tex(pbr).convert("RGBA")
pixels = rgba.get_flattened_data() if hasattr(rgba, "get_flattened_data") else rgba.getdata()
opaque = {px[:3] for px in pixels if px[3] == 255}
if opaque != {logo}:
    raise ValueError(f"Logo opaque RGB mismatch: {sorted(opaque)[:4]} != {logo}")
print("PASS", json.dumps({"outerMaterials": len(checked), "logoSize": list(rgba.size)}))
`;
  return execFileSync(PYTHON, ['-c', py, glbPath], {cwd: ROOT, encoding: 'utf8'}).trim();
}

function encodeWebpCached(inputPath, outputPath, cache, workDir) {
  const raw = fs.readFileSync(inputPath);
  const jsonLength = raw.readUInt32LE(12);
  const doc = JSON.parse(raw.subarray(20, 20 + jsonLength));
  const bin = raw.subarray(20 + jsonLength + 8, 20 + jsonLength + 8 + raw.readUInt32LE(20 + jsonLength));
  const EXT = 'EXT_texture_webp', MESHOPT = 'EXT_meshopt_compression';
  const LOGO = /^utekos-logo/;
  const slice = (offset = 0, length) => bin.subarray(offset, offset + length);
  const cwebp = (png, flags) => {
    const src = join(workDir, 'cwebp-in.png'), dst = join(workDir, 'cwebp-out.webp');
    fs.writeFileSync(src, png);
    execFileSync('cwebp', ['-quiet', ...flags, src, '-o', dst]);
    return fs.readFileSync(dst);
  };

  const replaced = new Map();
  for (const image of doc.images) {
    assert.equal(image.mimeType, 'image/png', image.name);
    const view = doc.bufferViews[image.bufferView];
    const png = slice(view.byteOffset, view.byteLength);
    const key = (LOGO.test(image.name) ? 'logo:' : 'tex:') + createHash('sha256').update(png).digest('hex');
    let chosen = cache.get(key);
    if (!chosen) {
      const lossless = cwebp(png, ['-lossless', '-exact', '-z', '9']);
      chosen = lossless;
      if (!LOGO.test(image.name)) {
        const lossy = cwebp(png, ['-q', '90', '-sharp_yuv', '-m', '6']);
        if (lossy.length < lossless.length) chosen = lossy;
      }
      cache.set(key, chosen);
    }
    replaced.set(image.bufferView, chosen);
    image.mimeType = 'image/webp';
  }
  for (const texture of doc.textures) {
    texture.extensions = {...texture.extensions, [EXT]: {source: texture.source}};
    delete texture.source;
  }
  doc.extensionsUsed = [...new Set([...(doc.extensionsUsed ?? []), EXT])];
  doc.extensionsRequired = [...new Set([...(doc.extensionsRequired ?? []), EXT])];

  const chunks = [];
  let offset = 0;
  const append = bytes => {
    const pad = (4 - offset % 4) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    const start = offset;
    chunks.push(bytes);
    offset += bytes.length;
    return start;
  };
  for (const [index, view] of doc.bufferViews.entries()) {
    const ext = view.extensions?.[MESHOPT];
    if (ext) {
      assert.equal(ext.buffer, 0);
      ext.byteOffset = append(slice(ext.byteOffset, ext.byteLength));
      continue;
    }
    assert.equal(view.buffer, 0);
    const bytes = replaced.get(index) ?? slice(view.byteOffset, view.byteLength);
    view.byteOffset = append(bytes);
    view.byteLength = bytes.length;
  }
  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc));
  const jsonPadded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
  json.copy(jsonPadded);
  const body = Buffer.concat([...chunks, Buffer.alloc((4 - offset % 4) % 4)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + body.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonPadded.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(outputPath, Buffer.concat([header, jh, jsonPadded, bh, body]));
}

const outIdx = process.argv.indexOf('--outdir');
const outDir = resolve(ROOT, outIdx !== -1 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : 'build/storrelser-r13');
const uncompDir = join(outDir, 'ukomprimert');
const netDir = join(outDir, 'nett');
const workDir = join(outDir, '_work');
fs.mkdirSync(uncompDir, {recursive: true});
fs.mkdirSync(netDir, {recursive: true});
fs.mkdirSync(workDir, {recursive: true});

const source = visitorSource(join(ROOT, 'site'));
const sourceSha = createHash('sha256').update(fs.readFileSync(source)).digest('hex');
const loader = new GLTFLoader();
const manifest = {
  schema: 'utekos-techdown/storrelser-eksport/v1',
  generatedAt: new Date().toISOString(),
  sourceModel: source.replace(ROOT, ''),
  sourceSha256: sourceSha,
  masterBlend: PRODUCT.animation_review.source,
  backLength: 'A5/A6 midt bak: hettesøm (1,745 m) til nedkanten på toppunktene midt bak (|x| < 0,1 mm, z < -4 cm)',
  entries: [],
};

const webpCache = new Map();
for (const [mode, frame] of [['full', 1], ['parka', 273]]) {
  const raw = join(workDir, `${mode}-raw.glb`);
  const tex768 = join(workDir, `${mode}-t768.glb`);
  run(process.execPath, 'scripts/build_first_view.mjs', source, raw, String(frame));
  run(PYTHON, 'scripts/lens_textures.py', raw, tex768, '--max-side', '768');

  const bakedPngFull = fs.readFileSync(raw);
  const bakedPng768 = fs.readFileSync(tex768);
  const src = readSource(await loader.parseAsync(geometryOnly(Buffer.from(bakedPng768)), ''));

  for (const size of SIZES) {
    const rig = createRig(src, SIZES[0], size, mode);
    const garment = rig.group.children[0];

    // 1. Ukomprimert (float32 + 768px PNG, uten mannekeng)
    const stagedUncomp = join(workDir, 'stage-uncomp.glb');
    const tmpUncomp = join(workDir, 'tmp-uncomp.glb');
    fs.writeFileSync(stagedUncomp, gradeBaked(bakedPng768, garment, size));
    run(PYTHON, 'scripts/lens_strip.py', stagedUncomp, stagedUncomp);
    run(GLTFPACK, '-i', stagedUncomp, '-o', tmpUncomp, '-noq', '-kn');
    const uncompBytes = fs.readFileSync(tmpUncomp);
    const uncompSha = createHash('sha256').update(uncompBytes).digest('hex');
    const uncompName = `techdown-${size.code}-r13-${mode}-${uncompSha.slice(0, 12)}.glb`;
    const uncompFile = join(uncompDir, uncompName);
    fs.renameSync(tmpUncomp, uncompFile);

    const valUncomp = run(process.execPath, 'scripts/validate_glb.cjs', uncompFile);
    assert.match(valUncomp, /0 errors, 0 warnings/);
    const colorUncomp = checkColors(uncompFile);
    assert.match(colorUncomp, /PASS/);
    const checkU = checkUncompressed(uncompBytes, mode, size, garment);

    // 2. Nettprofil (full teksturoppløsning -> gltfpack -cc -kn -> WebP via webp_textures.mjs)
    // Kvantisering og meshopt på posisjoner, pluss tapsfri WebP på logo og q90 WebP på øvrige teksturer.
    const stagedNet = join(workDir, 'stage-net.glb');
    const packedNet = join(workDir, 'packed-net.glb');
    const webpNet = join(workDir, 'webp-net.glb');
    fs.writeFileSync(stagedNet, gradeBaked(bakedPngFull, garment, size));
    run(PYTHON, 'scripts/lens_strip.py', stagedNet, stagedNet);
    run(GLTFPACK, '-i', stagedNet, '-o', packedNet, '-cc', '-vp', '16', '-vn', '10', '-kn');
    encodeWebpCached(packedNet, webpNet, webpCache, workDir);
    const netBytes = fs.readFileSync(webpNet);
    const netSha = createHash('sha256').update(netBytes).digest('hex');
    const netName = `techdown-${size.code}-r13-${mode}-nett-${netSha.slice(0, 12)}.glb`;
    const netFile = join(netDir, netName);
    fs.renameSync(webpNet, netFile);

    const valNet = run(process.execPath, 'scripts/validate_glb.cjs', netFile);
    assert.match(valNet, /0 errors, 0 warnings/);
    const colorNet = checkColors(netFile);
    assert.match(colorNet, /PASS/);
    const reimportNet = await checkReimportBounds(netBytes, mode, size);

    manifest.entries.push({
      size: size.code,
      sizeName: size.name,
      mode,
      frame,
      ukomprimert: {
        file: `ukomprimert/${uncompName}`,
        bytes: uncompBytes.length,
        sha256: uncompSha,
        triangles: checkU.triangles,
        rigidParts: checkU.rigid,
        centreBackLengthCm: checkU.centreBackCm,
        lowestPointLengthCm: checkU.lowestCm,
        validator: valUncomp,
        colorCheck: colorUncomp,
      },
      nett: {
        file: `nett/${netName}`,
        bytes: netBytes.length,
        sha256: netSha,
        triangles: reimportNet.reimportTriangles,
        reimportBackLengthCm: reimportNet.reimportBackCm,
        reimportLowestPointLengthCm: reimportNet.reimportLowestCm,
        validator: valNet,
        colorCheck: colorNet,
      },
    });
    console.log(`${size.code} ${mode}: ukomprimert=${uncompBytes.length} B, nett=${netBytes.length} B`);
    rig.dispose();
  }
}

fs.rmSync(workDir, {recursive: true, force: true});
fs.writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Eksportert manifest til', join(outDir, 'manifest.json'));
