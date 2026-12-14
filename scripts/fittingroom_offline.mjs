// Optional single-file review copy with no server or network dependencies.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {verifiedMorphStorage} from './morph_storage_plugin.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=resolve(process.argv[2]);
const manifest=JSON.parse(readFileSync(join(dir,'../manifest.json')));
const data=file=>{
  const buffer=readFileSync(join(dir,file));
  assert.equal(createHash('sha256').update(buffer).digest('hex'),manifest.files[file],file);
  return buffer;
};
const uri=(file,mime)=>'data:'+mime+';base64,'+data(file).toString('base64');
const models=Object.fromEntries(Object.entries(manifest.models).map(([k,file])=>[k,uri(file,'model/gltf-binary')]));
const images=Object.fromEntries(Object.keys(manifest.files).filter(file=>file.endsWith('.webp'))
  .map(file=>[basename(file,'.webp'),uri(file,'image/webp')]));
const product=JSON.parse(readFileSync(join(root,'product.json')));
const spec=JSON.parse(readFileSync(join(root,product.size_specification)));
const result=await build({
  plugins:[verifiedMorphStorage()],
  entryPoints:[join(root,'web/fittingroom/app.mjs')],write:false,format:'iife',
  bundle:true,minify:true,target:'es2022',legalComments:'inline',
  define:{FIT_MOTION:JSON.stringify(uri(manifest.source,'application/gzip')),
    FIT_CAST:JSON.stringify(Object.fromEntries(Object.entries(manifest.characters).map(([key,file])=>[key,uri(file,'model/gltf-binary')]))),
    FIT_PATH:JSON.stringify('./'),FIT_MODELS:JSON.stringify(models),FIT_IMAGES:JSON.stringify(images),FIT_SIZES:JSON.stringify(spec.storrelser)}
});
const css=data('style.css').toString().replace('./sans.woff2',uri('sans.woff2','font/woff2'));
const code=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const file=join(dir,'../Utekos-Fittingroom.html');
const html=data('index.html').toString()
  .replace(/<link rel="preload" [^>]+>/,'')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replaceAll('./wordmark.svg',uri('wordmark.svg','image/svg+xml'))
  .replace('./techdown.webp',images.techdown)
  .replace(/<script type="module" src="[^"]+"><\/script>/,()=>'<script>'+code+'</script>')
  .replace('</head>',()=>'<script type="text/plain" id="font-license">'+data('OFL.txt').toString()+'</script></head>');
assert.ok(html.includes('<script>')&&!html.includes('src="./')&&!html.includes('href="./'));
writeFileSync(file,html);
console.log(file);
