import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const expected='c8211c69345d2e9949dc7a8ac969380497aa0600a5a8ac6a459c8cd02dd9cb8a';
const hook='\t\t\tentry = {\n\t\t\t\tcount: morphTargetsCount,';
const allocation='const buffer = new Float32Array( width * height * 4 * morphTargetsCount );';

// slots: alle deler med formnøkler deler samme GPU-program (se web/gpu-start.mjs).
const slotEdits=[
  // Antallet i programmet er fast, uansett hvor mange nøkler delen har.
  [/(\( morphAttribute !== undefined \) \? )morphAttribute\.length( : 0;)(?=\n\n\t\t(?:\tconst|let) (?:materialProperties|morphTextureStride))/g,'$1MORPH_SLOTS$2',2],
  [/getMorph\( gl_VertexID, i, /g,'getMorph( gl_VertexID, morphTargetIndices[ i ], ',4],
  ['uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];',
    'uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];\\n\\t\\tuniform int morphTargetIndices[ MORPHTARGETS_COUNT ];',1],
  ["program.getUniforms().setValue( gl, 'morphTargetInfluences', objectInfluences );",
    "const active = activeMorphs( objectInfluences );\n\t\t\tprogram.getUniforms().setValue( gl, 'morphTargetInfluences', active.weights );\n\t\t\tprogram.getUniforms().setValue( gl, 'morphTargetIndices', active.indices );",1],
];
export function editExactly(text,edits) {
  for(const [from,to,times=1] of edits) {
    const found=typeof from==='string' ? text.split(from).length-1 : [...text.matchAll(from)].length;
    if(found!==times) throw new Error(`Fant ${found} steder, ventet ${times}: ${from}`);
    text=typeof from==='string' ? text.split(from).join(to) : text.replace(from,to);
  }
  return text;
}

export function verifiedMorphStorage({slots=false}={}) {
  let patched=false;
  return {
    name:'verified-three-morph-storage',setup(build) {
      build.onLoad({filter:/[/\\]three[/\\]build[/\\]three\.module\.js$/},args=>{
        const original=fs.readFileSync(args.path,'utf8');
        if(crypto.createHash('sha256').update(original).digest('hex')!==expected) {
          throw new Error('Three.js morph renderer changed; review the storage adapter before rebuilding.');
        }
        if(original.split(hook).length!==2 || original.split(allocation).length!==2) throw new Error('Morph storage hook is not unique');
        patched=true;
        const helper=JSON.stringify(path.join(root,'web/morph-storage.mjs'));
        const source=slots ? `import {activeMorphs,MORPH_SLOTS} from ${JSON.stringify(path.join(root,'web/gpu-start.mjs'))};\n`+editExactly(original,slotEdits) : original;
        return {contents:`import {shareMorphStorage,createMorphBuffer} from ${helper};\n`+source.replace(allocation,
          'const buffer = createMorphBuffer(geometry,width*height*4*morphTargetsCount);').replace(hook,
          '\t\t\tshareMorphStorage(geometry,buffer,width,height,morphTargetsCount,vertexDataCount);\n\n'+hook),
          loader:'js'};
      });
      build.onEnd(()=>patched ? undefined : {errors:[{text:'Verified morph storage adapter was not applied'}]});
    },
  };
}
