// Standalone Lens Studio *source* assets. Never open or publish the signed-in Lens project.
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,join,basename} from 'node:path';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Vector3} from 'three';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {readSource,createRig} from '../web/fittingroom/garment.mjs';
import {collar,rigidGroup} from '../web/fittingroom/grade.mjs';
import {geometryOnly} from './fittingroom_geometry.mjs';
import {visitorSource} from './visitor_source.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const source=visitorSource(join(root,'site'));
const revision=createHash('sha256').update(readFileSync(source)).digest('hex');
const release=resolve(process.argv[2],'..');
const manifest=JSON.parse(readFileSync(join(release,'manifest.json')));
assert.equal(manifest.revision,revision,'Choose a web release built from this master.');
const work=mkdtempSync(join(release,'lens-prep-'));
const models=join(work,'models');
mkdirSync(models);
const run=(cmd,...args)=>execFileSync(cmd,args,{cwd:root,encoding:'utf8'}).trim();
const product=JSON.parse(readFileSync(join(root,'product.json')));
const sizes=sizeTable(JSON.parse(readFileSync(join(root,product.size_specification))).storrelser);
const loader=new GLTFLoader();
const report={master:basename(source),revision,models:[]};
const parseJson=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
function compose(doc,tail){
  const json=Buffer.from(JSON.stringify(doc));
  const length=Math.ceil(json.length/4)*4;
  const bytes=Buffer.alloc(20+length+tail.length,32);
  [0x46546c67,2,bytes.length,length,0x4e4f534a].forEach((v,i)=>bytes.writeUInt32LE(v,4*i));
  json.copy(bytes,20);tail.copy(bytes,20+length);
  return bytes;
}
// R12 first-view bakes one primitive per identity node. Refuse incompatible sources.
function grade(baked,garment,size){
  const doc=parseJson(baked), tail=Buffer.from(baked.subarray(20+baked.readUInt32LE(12)));
  const meshes=new Map(garment.children.map(m=>[m.name,m]));
  const touched=new Set();
  let count=0;
  for(const node of doc.nodes){
    if(node.name.startsWith('Mannekeng')){
      // lens_strip removes the mesh by material. Let gltfpack drop the empty node too.
      delete node.name;
      continue;
    }
    assert.ok(!node.translation&&!node.rotation&&!node.matrix&&!node.scale);
    const part=meshes.get(node.name);
    assert.ok(part,node.name);
    const mesh=doc.meshes[node.mesh];
    assert.equal(mesh.primitives.length,1);
    if(node.extras?.back_length_profile)node.extras.back_length_profile=size.name;
    const geo=part.geometry;
    for(const key of ['POSITION','NORMAL','TANGENT']){
      const id=mesh.primitives[0].attributes[key];
      if(id===undefined)continue;
      const a=doc.accessors[id], view=doc.bufferViews[a.bufferView];
      assert.ok(!view.byteStride&&a.componentType===5126&&!a.sparse&&!touched.has(a.bufferView),node.name);
      touched.add(a.bufferView);
      const attr=geo.getAttribute(key.toLowerCase());
      assert.equal(attr.count,a.count);
      const array=attr.array.slice();
      assert.ok(array instanceof Float32Array);
      if(key==='POSITION'){
        const offset=part.position.toArray();
        for(let j=0;j<array.length;j++)array[j]+=offset[j%3];
        const box=geo.boundingBox.clone().translate(part.position);
        a.min=box.min.toArray().map(Math.fround);a.max=box.max.toArray().map(Math.fround);
      }
      assert.equal(array.byteLength,view.byteLength);
      Buffer.from(array.buffer).copy(tail,8+(view.byteOffset||0)+(a.byteOffset||0));
    }
    count++;
  }
  assert.equal(count,meshes.size);
  return compose(doc,tail);
}
function check(bytes,mode,size,garment){
  const doc=parseJson(bytes);
  assert.ok(!doc.extensionsRequired?.length);
  assert.ok(!doc.materials.some(m=>m.name?.startsWith('Mannekeng')));
  const nodes=doc.nodes.filter(n=>n.mesh!==undefined);
  const bounds=new Map();
  for(const node of nodes){
    assert.ok(!node.matrix&&!node.rotation&&!node.scale&&!node.translation);
    const p=doc.meshes[node.mesh].primitives[0];
    const a=doc.accessors[p.attributes.POSITION];
    bounds.set(node.name,{min:a.min,span:a.max.map((v,i)=>v-a.min[i])});
  }
  let rigid=0;
  for(const part of garment.children){
    const box=bounds.get(part.name);
    assert.ok(box,part.name);
    if(part.name.startsWith('01 |'))assert.ok(Math.abs(collar-box.min[1]-size[mode]/100)<.0001);
    if(part.name.startsWith('05 |'))assert.ok(Math.abs(box.span[1]-size.muff/100)<.0001);
    if(rigidGroup(part.name)){
      const span=part.geometry.boundingBox.getSize(new Vector3()).toArray();
      assert.ok(span.every((n,i)=>Math.abs(n-box.span[i])<1e-6),part.name);
      rigid++;
    }
  }
  assert.equal(rigid,19);
  return rigid;
}
for(const [mode,frame] of [['full',1],['parka',273]]){
  const raw=join(work,mode+'.glb'), textured=join(work,mode+'-textures.glb');
  run(process.execPath,'scripts/build_first_view.mjs',source,raw,String(frame));
  run('uv','run','--locked','python','scripts/lens_textures.py',raw,textured,'--max-side','768');
  const baked=readFileSync(textured);
  const src=readSource(await loader.parseAsync(geometryOnly(Buffer.from(baked)),''));
  for(const size of sizes){
    const rig=createRig(src,sizes[0],size,mode);
    const garment=rig.group.children[0];
    const temp=join(work,'stage.glb');
    const name='techdown-'+size.code+'-'+mode+'.glb',file=join(models,name);
    writeFileSync(temp,grade(baked,garment,size));
    run('uv','run','--locked','python','scripts/lens_strip.py',temp,temp);
    run(join(root,'node_modules/.bin/gltfpack'),'-i',temp,'-o',file,'-noq','-kn');
    const validation=run(process.execPath,'scripts/validate_glb.cjs',file);
    assert.match(validation,/0 errors, 0 warnings/);
    renameSync(join(models,'gltf-validation.json'),join(work,name+'.json'));
    const bytes=readFileSync(file);
    const rigid=check(bytes,mode,size,garment);
    report.models.push({size:size.name,mode,frame,variant:new URL(size.link).searchParams.get('variant'),
      name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),rigid,validation});
    console.log(name,bytes.length,rigid,validation);
    rig.dispose();
  }
}
writeFileSync(join(models,'manifest.json'),JSON.stringify(report,null,2));
console.log(models);
