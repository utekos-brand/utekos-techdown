// Lett førstevisning for landingssider (utekos-v2): bilde 1 fra den publiserte besøksmodellen, uten
// formnøkler og animasjon, med meshopt-geometri og WebP-teksturer. Filnavnet bærer innholdshash, så filen
// kan caches som uforanderlig.
//   1. build_first_view.mjs  bake bilde 1 (eksakt mot hele modellen)
//   2. gltfpack -cc -vp 16 -vn 10  meshopt + kvantisering (16-bit posisjoner: under 0,05 % kantpiksler
//      avviker over 16/255 mot hele modellen; 14-bit ga 0,1 %, målt 6. desember 2026)
//   3. webp_textures.mjs     WebP, merket tapsfritt
//   4. glTF-validator: 0 feil, 0 advarsler
// Bruk: node scripts/first_view.mjs [site/liten-*.bin] [first-view]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(ROOT, 'site');
const source = process.argv[2] ?? (() => {
  const found = fs.readdirSync(site).filter(f => /^liten-[0-9a-f]{12}\.bin$/.test(f));
  assert.equal(found.length, 1, 'Fant ikke én publisert liten-*.bin i site/');
  return path.join(site, found[0]);
})();
const outDir = path.resolve(process.argv[3] ?? path.join(ROOT, 'first-view'));
fs.mkdirSync(outDir, {recursive: true});
const run = (cmd, args) => execFileSync(cmd, args, {cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit']}).toString().trim();

const raw = path.join(outDir, 'stage-1-baked.glb');
const packed = path.join(outDir, 'stage-2-packed.glb');
const final = path.join(outDir, 'stage-3-webp.glb');
const bake = JSON.parse(run(process.execPath, ['scripts/build_first_view.mjs', source, raw]));
run(path.join(ROOT, 'node_modules/.bin/gltfpack'), ['-i', raw, '-o', packed, '-cc', '-vp', '16', '-vn', '10']);
const webp = JSON.parse(run(process.execPath, ['scripts/webp_textures.mjs', packed, final]));
console.log(run(process.execPath, ['scripts/validate_glb.cjs', final]));

const bytes = fs.readFileSync(final);
const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const name = `techdown-liten-forstevisning-${hash}.glb`;
fs.copyFileSync(final, path.join(outDir, name));
const manifest = {
  file: name, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  source: path.basename(source), sourceSha256: crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
  frame: 1, triangles: bake.triangles, vertices: bake.vertices,
  textures: webp.images.map(({name: n, webp: size, mode}) => ({name: n, bytes: size, mode})),
  gltfpack: ['-cc', '-vp', '16', '-vn', '10'],
};
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
