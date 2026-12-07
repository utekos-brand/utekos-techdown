// Lette modeller for landingssider (utekos-v2): tre stillinger fra den publiserte besøksmodellen, uten
// formnøkler og animasjon, med meshopt-geometri og WebP-teksturer. Filnavnene bærer innholdshash, så filene
// kan caches som uforanderlige. Stillingene er de tre modusene butikken beskriver (full lengde, oppjustert
// og parkas); full lengde er førstevisningen og lastes først.
//   1. build_first_view.mjs  bake bildet (eksakt mot hele modellen)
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

// Bildene er slutten av hver bevegelse i hele visningen (web/mode-guide.mjs og web/timeline.mjs).
const MODES = [
  {mode: 'full', frame: 1, name: 'forstevisning'},
  {mode: 'oppjustert', frame: 520, name: 'oppjustert'},
  {mode: 'parkas', frame: 273, name: 'parkas'},
];
for (const f of fs.readdirSync(outDir)) if (/^techdown-liten-[a-z]+-[0-9a-f]{12}\.glb$/.test(f)) fs.unlinkSync(path.join(outDir, f));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const models = MODES.map(({mode, frame, name}) => {
  const raw = path.join(outDir, `stage-1-baked-${mode}.glb`);
  const packed = path.join(outDir, `stage-2-packed-${mode}.glb`);
  const final = path.join(outDir, `stage-3-webp-${mode}.glb`);
  const bake = JSON.parse(run(process.execPath, ['scripts/build_first_view.mjs', source, raw, String(frame)]));
  run(path.join(ROOT, 'node_modules/.bin/gltfpack'), ['-i', raw, '-o', packed, '-cc', '-vp', '16', '-vn', '10']);
  const webp = JSON.parse(run(process.execPath, ['scripts/webp_textures.mjs', packed, final]));
  const validation = run(process.execPath, ['scripts/validate_glb.cjs', final]);
  assert.match(validation, /0 errors, 0 warnings/, `glTF-validatoren godtok ikke ${mode}: ${validation}`);
  const bytes = fs.readFileSync(final);
  const file = `techdown-liten-${name}-${sha(bytes).slice(0, 12)}.glb`;
  fs.copyFileSync(final, path.join(outDir, file));
  for (const stage of [raw, packed, final]) fs.unlinkSync(stage);
  return {mode, frame, file, bytes: bytes.length, sha256: sha(bytes), triangles: bake.triangles, vertices: bake.vertices,
    textures: webp.images.map(({name: n, webp: size, mode: m}) => ({name: n, bytes: size, mode: m}))};
});
const manifest = {
  source: path.basename(source), sourceSha256: sha(fs.readFileSync(source)),
  gltfpack: ['-cc', '-vp', '16', '-vn', '10'], models,
};
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({...manifest, models: models.map(({textures, ...m}) => m)}, null, 2));
