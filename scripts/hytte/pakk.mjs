// Pakker bakte filer fra scripts/hytte/bake.py og landskap.py til assets/studio/hytte/.
//
//   node scripts/hytte/pakk.mjs <ut-mappe fra baking> [<flere mapper>]
//
// Modellene (.glb) komprimeres med gltfpack (meshopt). Posisjoner og UV beholdes som flyttall, slik at
// den bakte UV-atlasen og nodenes plassering er uendret. Teksturer, refleksjonskart og .json kopieres.
// Rådata (.npy, .exr, .blend) blir liggende igjen i ut-mappen.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..');
const target=path.join(root,'assets','studio','hytte');
const gltfpack=path.join(root,'node_modules','.bin','gltfpack');
const sources=process.argv.slice(2);
if(!sources.length){console.error('Bruk: node scripts/hytte/pakk.mjs <ut-mappe> [...]');process.exit(1);}
fs.mkdirSync(target,{recursive:true});
let total=0;
for(const dir of sources){
  for(const file of fs.readdirSync(dir).sort()){
    if(!/^(stue|ute)[-.]/.test(file) || !/\.(glb|webp|hdr|json)$/.test(file))continue;
    const from=path.join(dir,file),to=path.join(target,file);
    if(file.endsWith('.glb'))execFileSync(gltfpack,['-i',from,'-o',to,'-cc','-kn','-km','-kv','-vpf','-vtf'],{stdio:'ignore'});
    else fs.copyFileSync(from,to);
    const size=fs.statSync(to).size;total+=size;
    console.log(file.padEnd(28),(fs.statSync(from).size/1024).toFixed(0).padStart(7),'→',(size/1024).toFixed(0).padStart(6),'kB');
  }
}
console.log('i alt',(total/1048576).toFixed(1),'MB i',path.relative(root,target));
