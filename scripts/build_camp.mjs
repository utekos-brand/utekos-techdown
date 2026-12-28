import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {verifiedMorphStorage} from './morph_storage_plugin.mjs';

const out=resolve(process.argv[2]||'site/fittingroom');
const read=file=>JSON.parse(readFileSync(file));
const sizes=read(read('product.json').size_specification).storrelser;
const character=name=>{
  const sum=createHash('sha256').update(readFileSync('assets/characters/'+name+'.glb')).digest('hex');
  return name.toLowerCase()+'-'+sum.slice(0,12)+'.glb';
};
// Scenen bruker fortsatt Eira 01 (se assets/characters/README.md). Den fila ligger i utmappen.
const files=['parka-6a742ed807c2.glb','eira-1e9493ed0fe9.glb',character('Ask')];
for(const file of files)if(!existsSync(join(out,file)))throw Error('Mangler modell '+file);
const offline=process.argv[3];
const motion='liten-2195f1bf7dbf.bin';
const motionFile=existsSync(join(out,motion))?motion:'../'+motion;
if(createHash('sha256').update(readFileSync(join(out,motionFile))).digest('hex').slice(0,12)!==motion.slice(6,18))throw Error('Feil R12-fil');
const embed=(file,type)=>'data:'+type+';base64,'+readFileSync(join(out,file)).toString('base64');
const entryPoint='web/fittingroom/camp.mjs';
const source=offline?{stdin:{
  contents:readFileSync(entryPoint,'utf8').replace("loader.loadAsync('./'+file)",'loader.loadAsync(file)'),
  resolveDir:resolve('web/fittingroom'),sourcefile:'camp.mjs'
}}:{entryPoints:[entryPoint]};
const result=await build({
  ...source,outdir:out,format:offline?'iife':'esm',write:!offline,bundle:true,
  plugins:[verifiedMorphStorage()],minify:true,metafile:true,entryNames:'camp-[hash]',target:'es2022',
  define:{CAMP_MOTION:JSON.stringify(offline?embed(motionFile,'application/octet-stream'):motionFile),
    CAMP_ASSETS:JSON.stringify(offline?files.map(file=>embed(file,'model/gltf-binary')):files),FIT_SIZES:JSON.stringify(sizes),
    // Hytteterrassens bakte filer ligger hos studioet på samme nettsted. Den frittstående fila har dem ikke.
    HYTTE_ASSETS:JSON.stringify(offline?'':'../studio/assets/hytte/')}
});
const template=readFileSync('web/fittingroom/camp.html','utf8');
if(offline){
  const code=result.outputFiles[0].text.replaceAll('</script','<\\/script');
  const html=template.replace('./sans.woff2',embed('sans.woff2','font/woff2'))
    .replace('href="/fittingroom/"','href="./Fittingroom-plaggmodus.html"')
    .replace(/<script type="module" src="[^"]+"><\/script>/,()=>'<script>'+code+'</script>')
    .replace('</main>',()=>'</main><script type="text/plain" id="font-license">'+readFileSync(join(out,'OFL.txt'),'utf8')+'</script>');
  writeFileSync(offline,html);
}else{
  const entry=basename(Object.keys(result.metafile.outputs)[0]);
  writeFileSync(join(out,'camp.html'),template.replace('camp.mjs',entry));
  console.log(entry);
}
