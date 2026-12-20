import * as THREE from 'three';
import {collar, wrist, grading, rigidGroup, pivotDelta, isMuff, centreBackHem} from './grade.mjs';
import {applyClothCreases} from '../studio/cloth-finish.js';
import {accessories,trimHead,keepHands,clearThumbs} from './figure.mjs';
import {drape} from './drape.mjs';
import {preset} from './body.mjs';

// gltfpack preserves the named parents. Work in metres and leave the shared source untouched.
function inMetres(mesh) {
  const geometry=mesh.geometry.clone();
  for(const key of ['position','normal','tangent']){
    const a=geometry.getAttribute(key);
    if(!a)continue;
    const dst=new THREE.BufferAttribute(new Float32Array(a.count*a.itemSize),a.itemSize);
    for(let i=0;i<a.count;i++){
      dst.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
      if(a.itemSize===4)dst.setW(i,a.getW(i));
    }
    geometry.setAttribute(key,dst);
  }
  geometry.applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  return geometry;
}

// The rear tab is modelled as a flat plate while the hood curves away below
// it. Lay the plate onto the shell's centre line so it reads as sewn on.
// Both meshes are given with the matrix that takes their vertices to metres.
const identity=new THREE.Matrix4();
export function seatHoodTab(tab,shell,tabMatrix=identity,shellMatrix=identity){
  const e=tabMatrix.elements;
  // Only an axis-aligned placement maps a depth in metres back to the mesh.
  if(!tab||!shell||Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[8])+Math.abs(e[9])>1e-6*Math.abs(e[10]))return false;
  const v=new THREE.Vector3(),box=new THREE.Box3();
  const position=tab.attributes.position,source=shell.attributes.position;
  for(let i=0;i<position.count;i++)box.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(tabMatrix));
  const centre=(box.min.x+box.max.x)/2,step=.004,rows=[];
  for(let i=0;i<source.count;i++){
    v.fromBufferAttribute(source,i).applyMatrix4(shellMatrix);
    if(Math.abs(v.x-centre)>.017||v.z>box.max.z+.04||v.y<box.min.y-.01||v.y>box.max.y+.01)continue;
    const row=Math.round((v.y-box.min.y)/step);
    rows[row]=Math.min(rows[row]??Infinity,v.z);
  }
  const keys=Object.keys(rows).map(Number).sort((a,b)=>a-b);
  if(keys.length<2)return false;
  const surface=y=>{
    const at=(y-box.min.y)/step;
    let low=keys[0],high=keys.at(-1);
    for(const k of keys){if(k<=at)low=k;if(k>=at){high=k;break;}}
    return low===high||at<=low?rows[low]:at>=high?rows[high]:THREE.MathUtils.lerp(rows[low],rows[high],(at-low)/(high-low));
  };
  // Rest on the rearmost crease under the plate, clear of the quilting.
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(tabMatrix);
    position.setZ(i,position.getZ(i)+(surface(v.y)-.0012-box.max.z)/e[10]);
  }
  position.needsUpdate=true;
  tab.computeVertexNormals();
  tab.computeBoundingBox();tab.computeBoundingSphere();
  return true;
}
export const hoodTab=name=>name?.startsWith('Hood rear adjustment tab');
export const hoodShell=name=>name?.startsWith('04 | hood outer shell');

export function readSource(gltf) {
  const parts=[], pivots=new Map();
  let figure, hem, muff;
  // All sizes share one set of materials per file. Install shader hooks only once.
  applyClothCreases(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const original=mesh.parent.userData.name||mesh.userData.name;
    if(!original)throw Error('Modellen mangler delnavn.');
    const geometry=inMetres(mesh);
    const box=geometry.boundingBox;
    if(original.startsWith('Mannekeng')){figure=geometry;return;}
    // The back length is graded at the centre back, not at the lowest point (grade.mjs).
    if(original.startsWith('01 | continuous quilted body'))hem=centreBackHem(geometry.attributes.position.array);
    if(original.startsWith('05 | insulated hand muff'))muff=box;
    const rigid=rigidGroup(original);
    if(rigid&&(/oval sleeve badge|Zipper slider/i.test(original))) {
      pivots.set(rigid,box.getCenter(new THREE.Vector3()).toArray());
    }
    parts.push({geometry,name:original,material:mesh.material,rigid});
  });
  seatHoodTab(parts.find(p=>hoodTab(p.name))?.geometry,parts.find(p=>hoodShell(p.name))?.geometry);
  if(figure)parts.filter(p=>/^03 \| .*cuff with thumb opening/.test(p.name)).forEach(p=>clearThumbs(p.geometry,figure));
  if(!figure||!hem||!muff||pivots.size!==5||parts.some(p=>p.rigid&&!pivots.has(p.rigid))) {
    throw Error('Kontroller figur, rygg, muffe, armmerke og de fire hempene i masteren.');
  }
  return {parts,figure,pivots,hem,muff};
}

function reshape(part,source,size,scale){
  const {geometry,rigid,name,material}=part;
  if(rigid) {
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.fromArray(pivotDelta(source.pivots.get(rigid),scale));
    return mesh;
  }
  const geo=geometry.clone();
  const {position,normal,tangent}=geo.attributes;
  const muff=isMuff(name);
  const mid=(source.muff.min.y+source.muff.max.y)/2;
  // The opening is shorter than the panel. Keep its placement relative to the two horizontal seams.
  const seam=size.muff/100/(source.muff.max.y-source.muff.min.y);
  const v=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const sx=muff?scale.muffWidth:scale.width(y);
    const sy=muff?seam:y>=collar?scale.hood:y>=wrist?scale.shoulder:scale.below;
    const yf=muff?scale.y(mid)+(y-mid)*sy:scale.y(y);
    // Keep the lower seam clear of the padded chamber below the original opening.
    const lift=muff ? .009*Math.max(0,1-(y-source.muff.min.y)/.07) : 0;
    position.setXYZ(i,x*sx,yf,z*scale.width(y)+lift);
    if(normal){
      v.set(normal.getX(i)/sx,normal.getY(i)/sy,normal.getZ(i)/sx).normalize();
      normal.setXYZ(i,v.x,v.y,v.z);
    }
    if(tangent) {
      v.set(tangent.getX(i)*sx,tangent.getY(i)*sy,tangent.getZ(i)*sx).normalize();
      tangent.setXYZ(i,v.x,v.y,v.z);
    }
  }
  geo.computeBoundingSphere();geo.computeBoundingBox();
  return new THREE.Mesh(geo,material);
}

export function createRig(source,base,size,mode,customer=false) {
  const scale=grading(base,size,mode,source.hem);
  scale.muffWidth=size.muffWidth/base.width;
  const group=new THREE.Group(), garment=new THREE.Group();
  const owned=[];
  const anchors=new Map();
  for(const [kind,point] of source.pivots){
    anchors.set(kind,new THREE.Vector3(...point).add(new THREE.Vector3(...pivotDelta(point,scale))));
  }
  for (const part of source.parts) {
    const mesh=reshape(part,source,size,scale);
    if(!part.rigid)owned.push(mesh.geometry);
    mesh.name=part.name;
    garment.add(mesh);
  }
  const geometry=source.figure.clone();
  trimHead(geometry);
  if(customer)keepHands(geometry);
  const original=source.figure.attributes.position;
  const colors=new THREE.BufferAttribute(new Float32Array(original.count*3),3);
  geometry.setAttribute('color',colors);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.78});
  const person=new THREE.Mesh(geometry,material);
  const wear=accessories();
  group.add(garment,person,wear.cap);
  if(!customer)group.add(wear.boots);
  const feet=source.figure.boundingBox.min.y;
  const height0=source.figure.boundingBox.max.y-feet;
  const pants=new THREE.Color('#34393b'), boots=new THREE.Color('#282b2a');
  const top=new THREE.Box3().setFromObject(garment).max.y;
  function fit(state){
    let {height,tone,shape}=state;
    const rings=drape(size,customer?state:{...preset(1),...state});
    shape=THREE.MathUtils.clamp(shape,.84,1.18);
    const skin=new THREE.Color(tone);
    const neck=customer?height/100-.266:height/100-(height0+feet-collar);
    const ratio=neck/(collar-feet);
    garment.position.y=neck-collar;
    wear.dressHead(state);
    wear.place(height/100,shape,ratio,neck+scale.end-collar);
    const position=geometry.attributes.position;
    for(let i=0;i<original.count;i++){
      const x=original.getX(i),y=original.getY(i),z=original.getZ(i);
      const hand=Math.abs(x)>.157 && y>.81 && y<1.22;
      const head=y>1.70;
      // Keep the fingers attached to their cuffs as the sleeve changes length.
      const leg=y<.9?Math.min(1,Math.max(0,(y-feet-.08)/.08)):0;
      const px=hand?x*scale.chest+Math.sign(x)*rings[2].arm:head?x:(x+(x-Math.sign(x)*.103)*.15*leg)*shape;
      // The hand leaves the cuff at the wrist. Below it, follow the sleeve
      // rather than the body length, or the thumb slides out of its opening.
      const py=hand?neck-collar+(y>=wrist?scale.y(y):scale.cuff+(y-wrist)*scale.shoulder):head?neck+(y-collar):ratio*(y-feet);
      const pz=hand?z*scale.chest:head?z:z*shape;
      position.setXYZ(i,px,py,pz);
      const c=head||hand?skin:y<feet+.12?boots:pants;
      colors.setXYZ(i,c.r,c.g,c.b);
    }
    position.needsUpdate=colors.needsUpdate=true;
    geometry.computeBoundingSphere();
    return {rings,top:neck+top-collar,bottom:Math.min(0,neck+scale.end-collar),head:neck+height0+feet-collar};
  }
  return {group,garment,anchors,fit,size,mode,dispose(){
    owned.forEach(geo=>geo.dispose());geometry.dispose();material.dispose();wear.dispose();
  }};
}
