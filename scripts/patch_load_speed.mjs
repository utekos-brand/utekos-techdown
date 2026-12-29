// Raskere lasting av forsiden (prosjekteier 22. desember 2026: «tar VELDIG lang tid å lase ferdig»).
// Kjøres på site/index.html etter scripts/patch_guide_release.mjs, siden den publiserte forsiden bare finnes ferdig bygd.
// Skriptet stopper hvis et av stedene ikke finnes nøyaktig så mange ganger som ventet.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
import {editExactly} from './morph_storage_plugin.mjs';

const file = process.argv[2] ?? fileURLToPath(new URL('../site/index.html', import.meta.url));
const site = path.dirname(file);
let html = fs.readFileSync(file, 'utf8');
const wrap = (name, source, result) => transformSync(
  `var ${name}=(()=>{${fs.readFileSync(new URL(source, import.meta.url), 'utf8').replaceAll('export ', '')};return ${result}})();`,
  {minify: true, target: 'es2022'}).code.trim();

const MODEL = 'liten-9ec658289bd7.bin', WALK = 'oppjustert-gange-14b20207db92.bin';
const bytes = fs.statSync(path.join(site, MODEL)).size;
fs.accessSync(path.join(site, WALK));

html = editExactly(html, [
  // Pakkede modellfiler: samme form, 31 → 10 MB og 25 → 9 MB (scripts/pack_motion.mjs).
  ["window.MODEL_URL='liten-2195f1bf7dbf.bin'", `window.MODEL_URL='${MODEL}'`],
  ['"url": "oppjustert-gange-28dc2cb88007.bin"', `"url": "${WALK}"`],
  // Modellen hentes med en gang siden åpnes, ikke først når skriptet er lest.
  ['<link rel="icon" href="data:,">', `<link rel="icon" href="data:,"><link rel="preload" as="fetch" crossorigin href="${MODEL}">`],
  // Alle deler med formnøkler deler samme GPU-program (web/gpu-start.mjs).
  [/getMorph\( gl_VertexID, i, /g, 'getMorph( gl_VertexID, morphTargetIndices[ i ], ', 4],
  ['uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];', 'uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];\n\t\tuniform int morphTargetIndices[ MORPHTARGETS_COUNT ];'],
  ['re=ne!==void 0?ne.length:0,me=0', 're=ne!==void 0?gpuStart.MORPH_SLOTS:0,me=0'],
  ['bt=Mt!==void 0?Mt.length:0,Be=', 'bt=Mt!==void 0?gpuStart.MORPH_SLOTS:0,Be='],
  ['c.getUniforms().setValue(i,"morphTargetInfluences",l)}',
    'c.getUniforms().setValue(i,"morphTargetInfluences",gpuStart.activeMorphs(l).weights),c.getUniforms().setValue(i,"morphTargetIndices",gpuStart.active.indices)}'],
  // Kontrollen låser siden mens hvert program bygges.
  ['lt.setPixelRatio(Math.min(devicePixelRatio,2));', 'lt.debug.checkShaderErrors=!1;lt.setPixelRatio(Math.min(devicePixelRatio,2));'],
  // Nedlasting med fremdrift.
  ['let e=await fetch(i);if(!e.ok)throw new Error("Modellfilen kunne ikke lastes ("+e.status+")");let t=await e.arrayBuffer(),n=typeof DecompressionStream=="function"?await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():Dp(new Uint8Array(t)).buffer;return td.parseAsync(n,"")',
    `let n=await downloadModel(i,{inflate:Dp,...(i===window.MODEL_URL?{bytes:${bytes},onProgress:firstView.progress}:{})});return i===window.MODEL_URL&&firstView.preparing(),td.parseAsync(n,"")`],
  // Programmene bygges samtidig før første bilde. Stillbildet står til 3D-visningen er klar.
  ['DA(window.MODEL_URL).then(Ju).catch(Qu)', 'DA(window.MODEL_URL).then(i=>gpuStart.prepareGpu(lt,()=>Ju(i))).then(()=>{Ft(),firstView.done()}).catch(i=>{firstView.failed(),Qu(i)})'],
  ['</style>\n<header>', `${fs.readFileSync(new URL('../web/first-view.css', import.meta.url), 'utf8')}</style>\n<header>`],
  ['<main id="stage" aria-label="3D-modell">', `<main id="stage" aria-label="3D-modell">${fs.readFileSync(new URL('../web/first-view.html', import.meta.url), 'utf8').trim()}`],
  ['</script><script>(()=>{', `</script><script>(()=>{${wrap('gpuStart', '../web/gpu-start.mjs', '{MORPH_SLOTS,active,activeMorphs,prepareGpu}')}${wrap('downloadModel', '../web/model-download.mjs', 'downloadModel')}${wrap('firstView', '../web/first-view.mjs', 'createFirstView(document)')}`],
]);
fs.writeFileSync(file, html);
console.log('Lasting rettet i ' + file);
