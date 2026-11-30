// Check every loaded morph component before/after sharing renderer storage.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Texture} from 'three';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {shareMorphStorage} from '../web/morph-storage.mjs';

const folder=process.argv[2];
const bytes=fs.readFileSync(path.join(folder,'techdown.glb'));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(()=>({name:'MORPH_STORAGE_geometry_only',loadTexture:()=>Promise.resolve(new Texture())}));
const gltf=await new Promise((resolve,reject)=>loader.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
const seen=new Set();let components=0,geometries=0,logicalBytes=0;
gltf.scene.traverse(mesh=>{
  const g=mesh.geometry;
  if(!mesh.isMesh||seen.has(g)||!Object.keys(g.morphAttributes).length)return;
  seen.add(g);geometries++;
  const original=Object.fromEntries(Object.entries(g.morphAttributes).map(([name,a])=>[name,[...a]]));
  const count=(original.position??original.normal??original.color).length;
  const channels=original.color?3:original.normal?2:1;
  const vertices=g.attributes.position.count;
  const width=Math.min(4096,vertices*channels),height=Math.ceil(vertices*channels/width);
  const packed=new Float32Array(width*height*4*count);
  for(const [name,attributes]of Object.entries(original))for(let layer=0;layer<count;layer++) {
    const a=attributes[layer],offset={position:0,normal:4,color:8}[name];
    for(let i=0;i<vertices;i++)packed.set([a.getX(i),a.getY(i),a.getZ(i)],layer*width*height*4+i*channels*4+offset);
    logicalBytes+=a.count*a.itemSize*4;
  }
  shareMorphStorage(g,packed,width,height,count,channels);
  for(const [name,attributes]of Object.entries(original))for(let layer=0;layer<count;layer++) {
    const before=attributes[layer],after=g.morphAttributes[name][layer];
    for(let i=0;i<vertices;i++)for(const axis of ['getX','getY','getZ']) {
      assert.ok(Object.is(before[axis](i),after[axis](i)),`${mesh.name} ${name} layer ${layer} vertex ${i}`);components++;
    }
    assert.equal(after.count,before.count);assert.equal(after.data.array.buffer,packed.buffer);
  }
});
fs.writeFileSync(path.join(folder,'morph-storage-validation.json'),JSON.stringify({status:'PASS',geometries,
  exact_components_checked:components,logical_attribute_bytes_shared:logicalBytes,
  limit:'Actual GLTFLoader values with placeholder textures; browser render/context restoration checked separately.'},null,2)+'\n');
console.log(`Shared morph storage: ${components} exact components in ${geometries} geometries.`);
