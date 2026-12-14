import * as T from 'three';
import {torso,characters} from './body.mjs';

const {smoothstep,lerp}=T.MathUtils;
const skinBalance=new T.Color(1.55,2.25,3.25);

// Deform each clothed mesh from its immutable rest pose. Keep the head at
// natural scale and move the hands and sleeves together outside the torso.
export function createAvatar(portrait,gender){
  const group=portrait.clone(),reference=characters[gender];
  const rest=torso({...reference,gender});
  const height0=reference.height/100,neck0=height0-.266;
  const parts=[],materials=[];
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(['Skin','Hands'].includes(mesh.name)){
      mesh.material=mesh.material.clone();
      materials.push(mesh.material);
    }
    if(!['Skin','Hands','Boots','Outfit'].includes(mesh.name))return;
    const original=mesh.geometry.attributes.position;
    mesh.geometry=mesh.geometry.clone();
    parts.push({mesh,original});
  });
  function fit(state){
    const H=state.height/100,neck=H-.266;
    const rings=torso(state);
    const weights=rings.map(({radii,offset},i)=>[radii[0]/rest[i].radii[0],radii[1]/rest[i].radii[1],offset-rest[i].offset]);
    for(const mat of materials)mat.color.set(state.tone).multiply(skinBalance);
    for(const child of group.children)child.position.y=parts.some(p=>p.mesh===child)?0:H-height0;
    for(const {mesh,original} of parts){
      const geo=mesh.geometry,p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=original.getX(i),y=original.getY(i),z=original.getZ(i);
        const level=y/neck0;
        const blend=smoothstep(level,.55,.69);
        const chest=smoothstep(level,.69,.84);
        const neckWeight=smoothstep(level,.86,1);
        const fall=smoothstep(level,.05,.55);
        const value=j=>lerp(lerp(weights[2][j],weights[1][j],blend),weights[0][j],chest);
        const sleeve=mesh.name==='Hands'?1:smoothstep(Math.abs(x),.167,.235)*smoothstep(level,.39,.56);
        const dx=(value(0)-1)*fall*(1-neckWeight);
        const dz=(value(1)-1)*fall*(1-neckWeight);
        const bodyX=x*(1+dx);
        const armX=x+Math.sign(x)*.19*Math.max(-.11,dx,(weights[2][0]-1)*.92*(1-chest));
        const front=smoothstep(z,-.02,.115);
        const bodyZ=z*(1+dz)+value(2)*front*(1-neckWeight);
        const Y=lerp(y*neck/neck0,y+H-height0,neckWeight);
        p.setXYZ(i,lerp(bodyX,armX,sleeve),Y,lerp(bodyZ,z,sleeve));
      }
      p.needsUpdate=true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
    return {top:H,bottom:0,head:H,neck,badge:rings[0].y};
  }
  return {group,fit,gender,mode:'body',dispose(){
    for(const {mesh} of parts)mesh.geometry.dispose();
    for(const mat of materials)mat.dispose();
  }};
}
