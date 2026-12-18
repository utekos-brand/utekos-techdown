// Bake a second portrait once, outside the browser. Both source figures
// are Utekos adaptations of the CC0 MakeHuman meshes in assets/characters.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {BufferGeometry, BufferAttribute, MathUtils, Vector3} from 'three';
import {validateBytes} from 'gltf-validator';
function open(file,sha){
  const b=readFileSync(file);
  assert.ok(createHash('sha256').update(b).digest('hex').startsWith(sha));
  const end=20+b.readUInt32LE(12);
  const doc=JSON.parse(b.subarray(20,end));
  return {doc,views:doc.bufferViews.map(v=>b.subarray(end+8+v.byteOffset,end+8+v.byteOffset+v.byteLength))};
}
const {doc,views}=open('assets/characters/Eira.glb','1e9493ed0fe9');
const detail=open(process.argv[2],'5eee5cfbff71');
const mesh=(model,name)=>model.meshes.find(m=>m.name===name).primitives[0];
// Retain the later fitted neck and shoulders and use the higher-resolution eyes.
const eyes=mesh(detail.doc,'Eyes');
for(const id of [eyes.indices,...Object.values(eyes.attributes)]){
  const a=detail.doc.accessors[id];
  assert.equal(doc.accessors[id].bufferView,a.bufferView);
  doc.accessors[id]=a;
  views[a.bufferView]=detail.views[a.bufferView];
}
// The detailed mesh uses a separate pupil island. Project both irises onto
// the colour texture used by the later low-poly portrait instead.
const coords=id=>{
  const b=views[doc.accessors[id].bufferView];
  return new Float32Array(b.buffer,b.byteOffset,b.length/4);
};
const xyz=coords(eyes.attributes.POSITION),uv=coords(eyes.attributes.TEXCOORD_0);
for(let i=0;i<xyz.length/3;i++){
  const [x,y]=xyz.subarray(i*3,i*3+2);
  const dx=x-Math.sign(x)*.0287;
  uv[i*2]=(x<0?.295:.705)+MathUtils.clamp(dx*20,-.22,.22);
  uv[i*2+1]=(x<0?.705:.295)-MathUtils.clamp((y-1.5705)*20,-.22,.22);
}
function edit(name,transform){
  const {attributes,indices}=mesh(doc,name);
  const array=(id,C=Float32Array)=>{
    const b=views[doc.accessors[id].bufferView];
    return new C(b.buffer,b.byteOffset,b.length/C.BYTES_PER_ELEMENT);
  };
  const geo=new BufferGeometry(),p=new BufferAttribute(array(attributes.POSITION),3);
  const keys=[],normals=new Map();
  geo.setAttribute('position',p);
  geo.setIndex(new BufferAttribute(array(indices,Uint16Array),1));
  for(let i=0;i<p.count;i++){
    const pos=[p.getX(i),p.getY(i),p.getZ(i)];
    keys.push(pos.join(','));
    p.setXYZ(i,...transform(...pos));
  }
  geo.computeVertexNormals();
  const n=geo.attributes.normal;
  keys.forEach((k,i)=>normals.set(k,(normals.get(k)??new Vector3()).add(new Vector3().fromBufferAttribute(n,i))));
  keys.forEach((k,i)=>n.setXYZ(i,...normals.get(k).clone().normalize().toArray()));
  array(attributes.NORMAL).set(n.array);
  for(const [attribute,buffer] of [[attributes.POSITION,p],[attributes.NORMAL,n]]){
    const a=doc.accessors[attribute];
    const points=Array.from({length:buffer.count},(_,i)=>new Vector3().fromBufferAttribute(buffer,i));
    for(const op of ['min','max'])a[op]=[0,1,2].map(axis=>Math[op](...points.map(v=>v.getComponent(axis))));
  }
}
const ramp=MathUtils.smoothstep, bell=x=>Math.exp(-x*x);
const relax=(x,y,z)=>bell((Math.abs(x)-.018)/.021)*bell((y-1.586)/.012)*ramp(z,.048,.08);
edit('Skin',(x,y,z)=>{
  const face=ramp(z,.054,.088),d=Math.abs(x);
  const corner=bell((d-.023)/.014)*bell((y-1.509)/.015)*face;
  const cheek=bell((d-.043)/.021)*bell((y-1.538)/.023)*face;
  return [x*(1+.028*corner),y+.0038*corner+.002*cheek+.002*relax(x,y,z),z+.0018*cheek];
});
edit('Brow',(x,y,z)=>[x,y+.005*relax(x,y,z)-.0025*ramp(Math.abs(x),.026,.046),z]);
edit('Hair',(x,y,z)=>{
  // Sweep the low fringe up and away from both eyes. Keep the skull cap
  // and the lower strands behind the hood unchanged.
  const fringe=ramp(z,.035,.09)*(1-ramp(Math.abs(x),.043,.08));
  const sweep=fringe*(1-ramp(y,1.575,1.667));
  return [x-.013*sweep,y+Math.max(0,1.597-y)*.94*fringe+.007*sweep,z-.006*sweep];
});
const material=name=>doc.materials[mesh(doc,name).material].pbrMetallicRoughness;
material('Hair').baseColorFactor=[.104,.048,.027,1];
const brow=doc.materials[mesh(doc,'Brow').material];
brow.alphaMode='BLEND';
delete brow.alphaCutoff;
brow.emissiveFactor=[.035,.014,.006];
brow.pbrMetallicRoughness.baseColorFactor=[.46,.33,.26,.72];
material('Eyes').baseColorFactor=[.67,.53,.54,1];
doc.asset.generator='Utekos · Eira Studio 02';
let size=0;
const chunks=[];
for(const [i,b] of views.entries()){
  const padding=Buffer.alloc((4-b.length%4)%4);
  Object.assign(doc.bufferViews[i],{byteOffset:size,byteLength:b.length});
  chunks.push(b,padding);
  size+=b.length+padding.length;
}
doc.buffers[0].byteLength=size;
const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
const ints=(...a)=>Buffer.from(new Uint32Array(a).buffer);
const len=json.length+pad.length;
const file=Buffer.concat([ints(0x46546c67,2,28+len+size,len,0x4e4f534a),json,pad,ints(size,0x004e4942),...chunks]);
const {issues}=await validateBytes(file);
console.log('Studio glTF',issues.numErrors,issues.numWarnings,issues.messages.slice(0,2));
assert.equal(issues.numErrors+issues.numWarnings,0);
writeFileSync('assets/characters/EiraStudio.glb',file);
