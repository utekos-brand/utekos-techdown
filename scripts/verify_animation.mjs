// Actual GLTFLoader/mixer transport test; texture rendering is checked separately.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Texture,Vector3,PerspectiveCamera,Box3} from 'three';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ProductTimeline} from '../web/timeline.mjs';
import {fitProductView} from '../web/views.mjs';
import {createBackLength} from '../web/back-length.mjs';

const folder=process.argv[2];
const bytes=fs.readFileSync(path.join(folder,'techdown.glb'));
const samples=JSON.parse(fs.readFileSync(path.join(folder,'native-animation-samples.json'),'utf8'));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(()=>({name:'UTEKOS_geometry_validation',loadTexture:()=>Promise.resolve(new Texture())}));
const gltf=await new Promise((resolve,reject)=>loader.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
const timeline=new ProductTimeline(gltf.scene,gltf.animations);
const meshes=new Map();
gltf.scene.traverse(object=>{
  if (!object.isMesh) return;
  const name=object.userData.source_object??object.parent?.userData.source_object;
  if (name) {
    if (!meshes.has(name)) meshes.set(name,[]);
    meshes.get(name).push(object);
  }
});
const tolerance=.00025;
const key=(x,y,z)=>`${x}|${y}|${z}`;
const result=[];
const framing=[];
const vector=new Vector3();
const exported=JSON.parse(fs.readFileSync(path.join(folder,'animation-export.json'),'utf8'));
// En bevegelsesfil (fase B) kontrolleres i alle utvalgte bilder, framover, bakover og med hopp.
const motionFrames=exported.motion?Object.keys(samples).map(Number).sort((a,b)=>a-b):null;
const framed=motionFrames?[motionFrames[0],motionFrames[Math.floor(motionFrames.length/2)],motionFrames.at(-1)]:[1,157,273,478];
const raised=samples[520]?[13,61,135,211,250,289,313,333,346,358,370,378,392,346,400,412,446,455,472,478,488,505,520,416,345,400]:[];
const order=motionFrames?[...motionFrames,...[...motionFrames].reverse(),motionFrames.at(-1),motionFrames[0],framed[1]]
  :[1,49,97,187,265,273,...(samples[345]?[282,300,327,345]:[]),157,1,265,1,...raised];
for(const frame of order) {
  // Blender exports absolute frame / fps times (first key is 1/24, not zero).
  timeline.seek(frame/24);
  gltf.scene.updateMatrixWorld(true);
  if (framed.includes(frame) && samples[frame]) {
    for (const [width,height] of [[1440,900],[390,426]]) {
      const camera=new PerspectiveCamera(34,width/height,.01,100);
      const view=fitProductView(gltf.scene,camera);
      camera.position.fromArray(view.position);camera.lookAt(new Vector3(...view.target));camera.updateMatrixWorld(true);
      const box=new Box3().setFromObject(gltf.scene,true);
      let extent=0;
      for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]) {
        const point=new Vector3(x,y,z).project(camera);
        extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
      }
      assert.ok(extent<1,`Product cropped at ${width}x${height}, frame ${frame}`);
      framing.push({frame,width,height,maximum_projected_extent:extent});
    }
  }
  let maximum=0;
  for (const [name,points] of Object.entries(samples[frame])) {
    const parts=meshes.get(name);
    assert.ok(parts?.length,`Missing actual GLTFLoader geometry: ${name}`);
    const grid=new Map();
    for(const mesh of parts) {
      for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
        mesh.getVertexPosition(i,vector).applyMatrix4(mesh.matrixWorld);
        const cell=key(Math.floor(vector.x/tolerance),Math.floor(vector.y/tolerance),Math.floor(vector.z/tolerance));
        if (!grid.has(cell)) grid.set(cell,[]);
        grid.get(cell).push([vector.x,vector.y,vector.z]);
      }
    }
    for(const point of points) {
      const target=[point[0],point[2],-point[1]];
      const cell=target.map(v=>Math.floor(v/tolerance));
      let best=Infinity;
      for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++) {
        for(const candidate of grid.get(key(cell[0]+x,cell[1]+y,cell[2]+z))??[]) {
          best=Math.min(best,Math.hypot(...target.map((v,i)=>v-candidate[i])));
        }
      }
      assert.ok(best<=tolerance,`${name} frame ${frame}: Three.js differs from native: ${best}`);
      maximum=Math.max(maximum,best);
    }
  }
  result.push({frame,maximum_native_sample_error:maximum});
}
const backLength = createBackLength(gltf.scene, timeline);
if (samples[345]) {
  assert.ok(backLength, 'Missing calibrated body');
  const measurements = [];
  for (let cm = 80; cm <= 152; cm++) {
    backLength.set(cm);
    const measured = backLength.measure();
    assert.ok(Math.abs(measured - cm) < .1, `Expected ${cm} cm, measured ${measured}`);
    measurements.push({cm, measured, frame: timeline.time * 24});
  }
  fs.writeFileSync(path.join(folder,'back-length-validation.json'),JSON.stringify(measurements,null,2)+'\n');
}
timeline.dispose();
fs.writeFileSync(path.join(folder,'three-animation-validation.json'),JSON.stringify({
  status:'PASS',loader:'Actual installed Three.js GLTFLoader and ProductTimeline',motion:exported.motion??null,
  clips:gltf.animations.length,frames:result,framing,
  limits:'Geometry transport test with placeholder textures; not WebGL or visual approval.'},null,2)+'\n');
console.log('Actual GLTFLoader/native samples: PASS, repeated and reverse seeking.');
