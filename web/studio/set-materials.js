// Fixed seeds keep the wood, rock and terrain identical on every recording.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function hash(x,y){
  let i=Math.imul(x,374761393)+Math.imul(y,668265263);
  i=Math.imul(i^(i>>>13),1274126177);
  return ((i^(i>>>16))>>>0)/4294967296;
}
export function noise(x,y){
  const ix=Math.floor(x), iy=Math.floor(y);
  let u=x-ix,v=y-iy; u=u*u*(3-2*u);v=v*v*(3-2*v);
  return T.MathUtils.lerp(T.MathUtils.lerp(hash(ix,iy),hash(ix+1,iy),u),
    T.MathUtils.lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);
}

const materials=new Map();
export function material(color,props={}){
  const key=JSON.stringify([color,props]);
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:.85,...props}));
  return materials.get(key);
}

// Grain is drawn along the boards. Planar UVs use scene units so large faces
// preserve the same material scale as small fittings.
const finishes=new Map();
export function finish(kind){
  if(finishes.has(kind))return finishes.get(kind);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const tile=ctx.createImageData(512,512);
  const wood=kind==='oak' || kind==='cedar';
  const colors={oak:[143,102,68],cedar:[139,114,88],slate:[80,79,76],travertine:[169,148,122],cloth:[196,174,138],earth:[238,238,229]};
  const base=colors[kind];
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const u=x/512,v=y/512;
    let shade;
    if(wood){
      const warp=noise(u*3.2,v*6)*3+noise(u*7,v*3)*1.6;
      const grain=noise(u*4,v*110+warp*3),pores=Math.pow(noise(u*17,v*210+warp),3);
      shade=.77+.29*grain+.18*noise(u*2,v*12+warp)-.17*pores+.034*Math.sin((v*58+warp)*Math.PI*2);
    }else if(kind==='earth'){
      shade=.48+.20*noise(u*7,v*7)+.20*noise(u*43,v*43)+.25*hash(x,y);
    }else if(kind==='cloth'){
      shade=.86+.065*Math.sin(x*.9)*Math.sin(y*.94)+.1*noise(u*65,v*65);
    }else{
      const cloud=noise(u*4,v*5)+.46*noise(u*14,v*12)+.2*noise(u*49,v*46);
      const vein=Math.pow(Math.max(0,1-Math.abs(Math.sin(v*11+u*2.1+cloud*3.7))*12),2);
      shade=.69+.32*cloud+.05*noise(x,y)+(kind==='slate'?.14:-.11)*vein;
    }
    const k=(x+y*512)*4;
    for(let c=0;c<3;c++)tile.data[k+c]=base[c]*shade;
    tile.data[k+3]=255;
  }
  ctx.putImageData(tile,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:wood?.003:.008,roughness:kind==='travertine'?.57:wood?.69:.88});
  finishes.set(kind,mat);return mat;
}
export function mesh(group,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);
  o.position.set(x,y,z);o.receiveShadow=o.castShadow=true;group.add(o);return o;
}
export function box(group,x,y,z,w,h,d,mat){
  return mesh(group,new T.BoxGeometry(w,h,d),mat,x,y,z);
}
export function beam(group,from,to,r,mat,sides=10){
  const a=new T.Vector3(...from),b=new T.Vector3(...to);
  const o=mesh(group,new T.CylinderGeometry(r,r,a.distanceTo(b),sides),mat);
  o.position.copy(a).lerp(b,.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());return o;
}
export function batch(group){
  group.updateMatrixWorld(true);
  const groups=new Map(),old=[];
  group.traverse(o=>{
    if(!o.isMesh || o.material.isShaderMaterial || o.isInstancedMesh || o.material.transparent)return;
    // Leave broad indexed terrain shared between the mountain and water reflection.
    if(o.geometry.attributes.position.count>24000)return;
    if(!groups.has(o.material))groups.set(o.material,[]);
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for(const name of Object.keys(g.attributes)) if(!['position','normal','uv','color'].includes(name))g.deleteAttribute(name);
    if(!o.material.vertexColors)g.deleteAttribute('color');
    if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(!g.attributes.normal)g.computeVertexNormals();
    groups.get(o.material).push(g);old.push(o);
  });
  const geometries=new Set(old.map(o=>o.geometry));
  for(const o of old)o.removeFromParent();
  for(const geometry of geometries)geometry.dispose();
  for(const [mat,parts] of groups){
    const geometry=mergeGeometries(parts);
    for(const g of parts)g.dispose();
    mesh(group,geometry,mat);
  }
  return group;
}
