// Modeller for Snapchat Lens Studio: samme tre stillinger som first-view (full lengde, oppjustert, parkas), men
// uten glTF-utvidelser Lens Studio ikke leser. Lens Studio importerer bare KHR_draco_mesh_compression,
// KHR_materials_clearcoat/transmission/sheen/unlit og KHR_texture_transform i tillegg til grunnspesifikasjonen
// (https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/gltf-import, lest 8. desember
// 2026). Derfor:
//   1. build_first_view.mjs  bake bildet (eksakt mot hele modellen)
//      lens_strip.py         valgfritt --no-mannequin: fjern mannekengen (hode og hender) før pakking
//   2. gltfpack -noq          slå sammen materialer og noder uten EXT_meshopt_compression og KHR_mesh_quantization;
//                             PNG-teksturene beholdes (ingen EXT_texture_webp)
//   3. valgfritt -si <andel>  forenklet variant for svakere telefoner (krever visuell kontroll)
//   4. lens_textures.py       teksturbudsjett: største side --max-side (standard 768); merket beholder eksakt farge
//   5. glTF-validator: 0 feil, 0 advarsler, og ingen påkrevd utvidelse utenfor Lens Studios liste
// Lens Studio komprimerer meshen ved pakking (Package Default eller Draco i Inspector). Lens-størrelsen må
// leses i Lens Studio; Snap avviser Lenser over 8 MB og anbefaler under 2 MB.
// Bruk: node scripts/lens_studio.mjs [site/liten-*.bin] [lens-studio] [forenklingsandel, f.eks. 0.5] [--max-side=768]
//       [--no-mannequin]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(ROOT, 'site');
const flags = process.argv.slice(2).filter(a => a.startsWith('--'));
const positional = process.argv.slice(2).filter(a => !a.startsWith('--'));
const maxSideFlag = flags.find(f => f.startsWith('--max-side='));
const noMannequin = flags.includes('--no-mannequin');
assert.ok(flags.every(f => f === maxSideFlag || f === '--no-mannequin'), `Ukjent flagg: ${flags.join(' ')}`);
const maxSide = maxSideFlag ? Number(maxSideFlag.split('=')[1]) : 768;
assert.ok(Number.isInteger(maxSide) && maxSide >= 16, '--max-side må være et heltall på minst 16');
const source = positional[0] ?? (() => {
  const found = fs.readdirSync(site).filter(f => /^liten-[0-9a-f]{12}\.bin$/.test(f));
  assert.equal(found.length, 1, 'Fant ikke én publisert liten-*.bin i site/');
  return path.join(site, found[0]);
})();
const outDir = path.resolve(positional[1] ?? path.join(ROOT, 'lens-studio'));
const simplify = positional[2] ? Number(positional[2]) : null;
assert.ok(simplify === null || (simplify > 0 && simplify < 1), 'Forenklingsandelen må være mellom 0 og 1');
fs.mkdirSync(outDir, {recursive: true});
const run = (cmd, args) => execFileSync(cmd, args, {cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit']}).toString().trim();

const LENS_EXTENSIONS = new Set([
  'KHR_draco_mesh_compression', 'KHR_materials_clearcoat', 'KHR_materials_transmission',
  'KHR_materials_sheen', 'KHR_materials_unlit', 'KHR_texture_transform',
]);
const MODES = [
  {mode: 'full', frame: 1, name: 'forstevisning'},
  {mode: 'oppjustert', frame: 520, name: 'oppjustert'},
  {mode: 'parkas', frame: 273, name: 'parkas'},
];
const suffix = (simplify === null ? '' : `-si${String(simplify).replace('0.', '')}`) + `-t${maxSide}` +
  (noMannequin ? '-nm' : '');
const pattern = new RegExp(`^techdown-liten-lens-[a-z]+${suffix}-[0-9a-f]{12}\\.glb$`);
for (const f of fs.readdirSync(outDir)) if (pattern.test(f)) fs.unlinkSync(path.join(outDir, f));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function readGlbJson(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const length = bytes.readUInt32LE(12);
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(bytes.toString('utf8', 20, 20 + length));
}
function triangleCount(gltf) {
  let triangles = 0;
  for (const mesh of gltf.meshes ?? []) for (const p of mesh.primitives) {
    const accessor = gltf.accessors[p.indices ?? p.attributes.POSITION];
    triangles += Math.floor(accessor.count / 3);
  }
  return triangles;
}

const gltfpackArgs = ['-noq', ...(simplify === null ? [] : ['-si', String(simplify)])];
const models = MODES.map(({mode, frame, name}) => {
  const raw = path.join(outDir, `stage-1-baked-${mode}.glb`);
  const packed = path.join(outDir, `stage-2-lens-${mode}.glb`);
  run(process.execPath, ['scripts/build_first_view.mjs', source, raw, String(frame)]);
  const stripped = noMannequin
    ? JSON.parse(run('uv', ['run', '--locked', 'python', 'scripts/lens_strip.py', raw, raw]))
    : null;
  const shrunk = path.join(outDir, `stage-3-textures-${mode}.glb`);
  run(path.join(ROOT, 'node_modules/.bin/gltfpack'), ['-i', raw, '-o', packed, ...gltfpackArgs]);
  const textures = JSON.parse(run('uv', ['run', '--locked', 'python', 'scripts/lens_textures.py', packed, shrunk,
    '--max-side', String(maxSide)]));
  fs.renameSync(shrunk, packed);
  const validation = run(process.execPath, ['scripts/validate_glb.cjs', packed]);
  assert.match(validation, /0 errors, 0 warnings/, `glTF-validatoren godtok ikke ${mode}: ${validation}`);
  const bytes = fs.readFileSync(packed);
  const gltf = readGlbJson(bytes);
  const required = gltf.extensionsRequired ?? [];
  const unsupported = required.filter(e => !LENS_EXTENSIONS.has(e));
  assert.deepEqual(unsupported, [], `${mode} krever utvidelser Lens Studio ikke leser: ${unsupported.join(', ')}`);
  const mimeTypes = [...new Set((gltf.images ?? []).map(i => i.mimeType))];
  assert.ok(mimeTypes.every(t => t === 'image/png' || t === 'image/jpeg'), `${mode} har teksturer Lens Studio ikke leser: ${mimeTypes}`);
  const file = `techdown-liten-lens-${name}${suffix}-${sha(bytes).slice(0, 12)}.glb`;
  fs.copyFileSync(packed, path.join(outDir, file));
  for (const stage of [raw, packed]) fs.unlinkSync(stage);
  return {mode, frame, file, bytes: bytes.length, sha256: sha(bytes), triangles: triangleCount(gltf),
    materials: gltf.materials?.length ?? 0, meshes: gltf.meshes?.length ?? 0,
    extensionsUsed: gltf.extensionsUsed ?? [], extensionsRequired: required, textureTypes: mimeTypes,
    textures: textures.images.map(({name, from, to, kind}) => ({name, from, to, kind})),
    ...(stripped ? {mannequinRemoved: stripped} : {})};
});
const manifestPath = path.join(outDir, 'manifest.json');
const previous = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const key = `${simplify === null ? 'full' : `simplified-${simplify}`}-t${maxSide}${noMannequin ? '-no-mannequin' : ''}`;
const manifest = {
  source: path.basename(source), sourceSha256: sha(fs.readFileSync(source)),
  lensStudioExtensions: [...LENS_EXTENSIONS],
  variants: {...(previous.sourceSha256 === sha(fs.readFileSync(source)) ? previous.variants : {}),
    [key]: {gltfpack: gltfpackArgs, textureMaxSide: maxSide, mannequin: !noMannequin, models}},
};
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(models.map(({file, bytes, triangles, materials, extensionsRequired, textureTypes}) =>
  ({file, bytes, triangles, materials, extensionsRequired, textureTypes})), null, 2));
