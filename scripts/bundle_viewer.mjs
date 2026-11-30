import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const expected='c8211c69345d2e9949dc7a8ac969380497aa0600a5a8ac6a459c8cd02dd9cb8a';
const hook='\t\t\tentry = {\n\t\t\t\tcount: morphTargetsCount,';
const allocation='const buffer = new Float32Array( width * height * 4 * morphTargetsCount );';
let patched=false;
await build({entryPoints:[path.join(root,'web/viewer.js')],bundle:true,minify:true,
  outfile:process.argv[2],logLevel:'warning',plugins:[{
    name:'verified-three-morph-storage',setup(build) {
      build.onLoad({filter:/[/\\]three[/\\]build[/\\]three\.module\.js$/},args=>{
        const original=fs.readFileSync(args.path,'utf8');
        if(crypto.createHash('sha256').update(original).digest('hex')!==expected) {
          throw new Error('Three.js morph renderer changed; review the storage adapter before rebuilding.');
        }
        if(original.split(hook).length!==2 || original.split(allocation).length!==2) throw new Error('Morph storage hook is not unique');
        patched=true;
        const helper=JSON.stringify(path.join(root,'web/morph-storage.mjs'));
        return {contents:`import {shareMorphStorage,createMorphBuffer} from ${helper};\n`+original.replace(allocation,
          'const buffer = createMorphBuffer(geometry,width*height*4*morphTargetsCount);').replace(hook,
          '\t\t\tshareMorphStorage(geometry,buffer,width,height,morphTargetsCount,vertexDataCount);\n\n'+hook),
          loader:'js'};
      });
      build.onEnd(()=>patched ? undefined : {errors:[{text:'Verified morph storage adapter was not applied'}]});
    },
  }]});
