// Build in isolation. Only --site installs the verified files under site/fittingroom/.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { visitorSource } from './visitor_source.mjs';
import { verifiedMorphStorage } from './morph_storage_plugin.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = visitorSource(join(root, 'site'));
const web = join(root, 'web/fittingroom');
const install = process.argv.includes('--site');
const storefront = !install && process.argv.includes('--storefront');
const prefix = install || storefront ? '/fittingroom/' : './';
const deliver = join(root, '.deliveries');
fs.mkdirSync(deliver, {recursive:true});
const job = fs.mkdtempSync(join(deliver, 'fittingroom-'));
const out = join(job, 'public');
fs.mkdirSync(out);
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const revision = digest(source);
assert.ok(basename(source).includes(revision.slice(0,12)), 'Kontroller masterfilens innholdshash.');
const run = (command, ...args) => execFileSync(command, args, {cwd:root, encoding:'utf8'});
const models = {};
// Studio and the local route share the same compressed R12 master.
if(!install)fs.copyFileSync(source,join(out,basename(source)));
const cache = join(deliver, 'fittingroom-cache');
fs.mkdirSync(cache, {recursive:true});
const key = createHash('sha256').update([revision, ...['scripts/fittingroom.mjs','scripts/build_first_view.mjs',
  'scripts/webp_textures.mjs','package-lock.json'].map(s=>digest(join(root,s)))].join('-')).digest('hex');
for (const [mode, frame] of [['parka',273],['full',1]]) {
  const cached = join(cache,key+'-'+mode+'.glb');
  if (!fs.existsSync(cached)) {
    const raw = join(job,mode+'-raw.glb'), pack=join(job,mode+'-packed.glb'), final=join(job,mode+'.glb');
    run(process.execPath,'scripts/build_first_view.mjs',source,raw,String(frame));
    // Keep the original named objects so that the patch and each pull can move as a unit.
    run(join(root,'node_modules/.bin/gltfpack'),'-i',raw,'-o',pack,'-kn','-km','-cc','-vp','16','-vn','10','-vtf');
    run(process.execPath,'scripts/webp_textures.mjs',pack,final);
    run(process.execPath,'scripts/validate_glb.cjs',final);
    fs.renameSync(final,cached);
    fs.unlinkSync(pack);
    fs.unlinkSync(raw);
  }
  const name = mode+'-'+digest(cached).slice(0,12)+'.glb';
  fs.copyFileSync(cached, join(out,name));
  console.log(mode,run(process.execPath,'scripts/validate_glb.cjs',join(out,name)).trim());
  fs.renameSync(join(out,'gltf-validation.json'),join(job,mode+'-validation.json'));
  models[mode]=name;
}
for (const file of fs.readdirSync(web).filter(f=>/^(wordmark\.svg|techdown(-\d+)?\.webp)$/.test(f))) {
  fs.copyFileSync(join(web,file),join(out,file));
}
fs.copyFileSync(join(root,'assets/fonts/GoogleSansFlex120pt-Latin.woff2'),join(out,'sans.woff2'));
fs.copyFileSync(join(root,'assets/fonts/OFL.txt'),join(out,'OFL.txt'));
const product = JSON.parse(fs.readFileSync(join(root,'product.json')));
const spec = JSON.parse(fs.readFileSync(join(root,product.size_specification)));
const characters={};
for(const [key,name] of [['woman','EiraStudio'],['man','Ask']]){
  const original=join(root,'assets/characters',name+'.glb');
  const file=name.toLowerCase()+'-'+digest(original).slice(0,12)+'.glb';
  fs.copyFileSync(original,join(out,file));
  characters[key]=file;
}
const result = await build({
  plugins:[verifiedMorphStorage()],
  entryPoints:[join(web,'app.mjs')],outdir:out,format:'esm',splitting:true,bundle:true,
  minify:true,metafile:true,entryNames:'[name]-[hash]',target:'es2022',
  define:{FIT_MODELS:JSON.stringify(Object.fromEntries(Object.entries(models).map(([k,v])=>[k,prefix+v]))),
    FIT_CAST:JSON.stringify(Object.fromEntries(Object.entries(characters).map(([k,v])=>[k,prefix+v]))),
    FIT_MOTION:JSON.stringify((install?'/':prefix)+basename(source)),
    FIT_SIZES:JSON.stringify(spec.storrelser),FIT_PATH:JSON.stringify(prefix)}
});
const entry = Object.keys(result.metafile.outputs).find(file=>/app-.*\.js$/.test(file));
let html=fs.readFileSync(join(web,'index.html'),'utf8').replace('app.mjs',basename(entry))
  .replaceAll('href="./','href="'+prefix).replaceAll('src="./','src="'+prefix);
let css=fs.readFileSync(join(web,'style.css'),'utf8');
if(storefront){
  // The Next.js shell owns navigation. Keep sizing help in the frame.
  html=html.replace(/  <header>[\s\S]*?<\/header>\n/,'')
    .replace('<h1>Finn din størrelse</h1>',`<div class="row"><h1>Finn din størrelse</h1>
        <button id="help" aria-haspopup="dialog" aria-label="Slik fungerer det"><svg><use href="#info"/></svg></button>
      </div>`)
    .replace('<a id="shop" href=','<a id="shop" target="_top" href=');
  assert.ok(!html.includes('<header>')&&html.includes('id="help"')&&html.includes('target="_top"'));
  css=css.trimEnd()+`
/* The storefront supplies the shared header outside the viewer. */
:root{--header:0px}
#help{width:44px;flex-shrink:0;margin:0}
#help svg{width:22px;height:22px}
`;
}
fs.writeFileSync(join(out,'index.html'),html);
fs.writeFileSync(join(out,'style.css'),css);
const files=Object.fromEntries(fs.readdirSync(out).map(file=>[file,digest(join(out,file))]));
fs.writeFileSync(join(job,'manifest.json'),JSON.stringify({source:basename(source),revision,models,characters,files},null,2));
if(install){
  console.log(run(process.execPath,'scripts/verify_fittingroom.mjs',out).trim());
  const destination=join(root,'site/fittingroom');
  fs.mkdirSync(destination,{recursive:true});
  // Replace the entry point last. Older hashed bundles remain available to open tabs.
  for(const file of [...Object.keys(files).filter(f=>f!=='index.html'),'index.html']){
    const target=join(destination,file);
    if(fs.existsSync(target)&&digest(target)===files[file])continue;
    const temp=join(job,'install-'+file);
    fs.copyFileSync(join(out,file),temp);
    fs.renameSync(temp,target);
  }
  console.log(destination);
}else console.log(out);
