import * as THREE from 'three';
import {characters} from './body.mjs';

// Closed horizontal profiles around the mannequin. Coordinates are metres relative to the sole.
export function profile(rings,material,segments=48,ribs=0) {
  const positions=[],indices=[];
  rings.forEach(([height,width,front,back,center=0],row)=>{
    for(let i=0;i<segments;i++){
      const angle=2*Math.PI*i/segments;
      const rib=ribs&&i%2?ribs:0;
      const depth=(front-back)/2;
      positions.push(center+(width+rib)*Math.sin(angle),height,(front+back)/2+(depth+rib)*Math.cos(angle));
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      if(row)indices.push(a-segments,b-segments,a,a,b-segments,b);
    }
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo,material);
}
// Retain the original crown vertices as animation anchors.
export function trimHead(geo){
  const p=geo.attributes.position;
  const idx=geo.index?.array??Uint32Array.from({length:p.count},(_,i)=>i);
  const keep=[];
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<1.77)keep.push(a,b,c);
  }
  geo.setIndex(keep);
}
// The fitted customer supplies the body. Retain only the articulated fingers
// by the sleeve ends and keep the original vertex indices for animation.
export function keepHands(geo){
  const p=geo.attributes.position,index=geo.index.array,keep=[];
  const hand=i=>Math.abs(p.getX(i))>.157&&p.getY(i)>.81&&p.getY(i)<1.22;
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    if(hand(a)&&hand(b)&&hand(c))keep.push(a,b,c);
  }
  geo.setIndex(keep);
}
// In the master the lower rim of each thumb opening runs a few millimetres
// inside the thumb. Push cuff vertices out along the nearest hand normal so
// the thumb passes through the opening instead of the fabric.
export function clearThumbs(cuff,figure,gap=.003,reach=.02){
  const c=cuff.attributes.position,f=figure.attributes.position;
  if(!figure.attributes.normal)figure.computeVertexNormals();
  const n=figure.attributes.normal,hand=[];
  for(let i=0;i<f.count;i++){
    if(Math.abs(f.getX(i))>.157&&f.getY(i)>.81&&f.getY(i)<1.22)hand.push(i);
  }
  const p=new THREE.Vector3(),h=new THREE.Vector3(),m=new THREE.Vector3();
  // The mannequin is drawn double sided and its stored normals point inwards.
  // Orient them by the majority around each hand's centre rather than trusting the winding.
  const centre=side=>{const o=new THREE.Vector3();let k=0;for(const j of hand)if(Math.sign(f.getX(j))===side){o.add(h.fromBufferAttribute(f,j));k++;}return o.divideScalar(k||1);};
  const centres={'1':centre(1),'-1':centre(-1)};
  let outward=0;
  for(const j of hand){
    h.fromBufferAttribute(f,j).sub(centres[Math.sign(f.getX(j))]);
    outward+=Math.sign(h.dot(m.fromBufferAttribute(n,j)));
  }
  const flip=outward<0?-1:1;
  for(let i=0;i<c.count;i++){
    p.fromBufferAttribute(c,i);
    let best=-1,near=reach*reach;
    for(const j of hand){
      const d=h.fromBufferAttribute(f,j).distanceToSquared(p);
      if(d<near){near=d;best=j;}
    }
    if(best<0)continue;
    h.fromBufferAttribute(f,best);m.fromBufferAttribute(n,best).normalize().multiplyScalar(flip);
    const depth=p.clone().sub(h).dot(m);
    if(depth<gap){p.addScaledVector(m,gap-depth);c.setXYZ(i,p.x,p.y,p.z);}
  }
  c.needsUpdate=true;
  return cuff;
}
// The portraits carry their full hairstyle. Under the raised hood the lining
// presses the back and sides flat, so pull those vertices towards the skull
// on a private copy and leave the fringe and the shared portrait untouched.
export function tuckHair(geometry,back=.23,side=.14,below=.38,nape=.2){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i),tuck=THREE.MathUtils.smoothstep(-z,.008,.085);
    // Long hair below the jaw runs inside the collar instead of over it.
    const low=below*THREE.MathUtils.smoothstep(1.52-y,0,.07);
    // Behind the ears the hood narrows towards the neck; keep the hair inside it.
    const narrow=nape*tuck*THREE.MathUtils.smoothstep(1.585-y,0,.05);
    p.setZ(i,z*(1-back*tuck)*(1-low));
    p.setX(i,p.getX(i)*(1-side*tuck)*(1-low)*(1-narrow));
  }
  p.needsUpdate=true;
  geometry.computeVertexNormals();
  return geometry;
}
// The portrait skin continues into the shoulders. Behind the collar seam the
// garment owns that silhouette, so narrow the hidden slope towards the neck.
export function slimNeck(geometry,seam,amount=.3){
  const p=geometry.attributes.position,{smoothstep}=THREE.MathUtils;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i);
    const f=1-amount*smoothstep(seam+.035-p.getY(i),0,.05)*smoothstep(-z,-.03,.03);
    p.setX(i,p.getX(i)*f);
    p.setZ(i,z*f);
  }
  p.needsUpdate=true;
  geometry.computeVertexNormals();
  return geometry;
}
// A mannequin has no hair to press flat, and the bare skull is wider than the hood where it closes in
// behind the temples. Draw the skull in there; the face keeps its shape.
export function tuckSkull(geometry,crown,amount=.12){
  const p=geometry.attributes.position,{smoothstep}=THREE.MathUtils;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),f=amount*smoothstep(p.getY(i),crown-.13,crown-.07)*smoothstep(-z,-.05,.02);
    p.setX(i,p.getX(i)*(1-f));
    p.setZ(i,z*(1-f));
  }
  p.needsUpdate=true;
  geometry.computeVertexNormals();
  return geometry;
}
const cloth=color=>new THREE.MeshStandardMaterial({color,roughness:.86});
export function accessories(){
  const boots=new THREE.Group(),cap=new THREE.Group();
  const upper=cloth('#423930'),sole=cloth('#1a1a18');
  const boot=new THREE.Group();
  boot.add(profile([[0,.001,.02,.019],[.002,.057,.142,-.105],[.014,.061,.153,-.11],
    [.025,.06,.153,-.11],[.027,.058,.149,-.107]],sole));
  boot.add(profile([[.024,.059,.15,-.108],[.043,.058,.146,-.108],[.065,.057,.123,-.105],
    [.072,.055,.079,-.103],[.098,.053,.029,-.097],[.144,.05,.012,-.095],
    [.15,.049,.012,-.094],[.15,.042,.006,-.089],[.13,.042,.004,-.09]],upper));
  boot.add(profile([[.126,.05,.012,-.095],[.129,.053,.015,-.098],[.145,.053,.015,-.098],
    [.15,.05,.012,-.095]],sole,72,.0008));
  const other=boot.clone();
  boots.add(boot,other);
  let attached,skin,hair,neck;
  function dressHead({portrait,tone,gender,sculpted}){
    if(!portrait)return;
    if(attached!==portrait){
      skin?.dispose();hair?.dispose();neck?.dispose();
      cap.clear();
      const head=portrait.clone();
      for(const name of ['Outfit','Hands','Boots'])head.getObjectByName(name).removeFromParent();
      head.position.y=-characters[gender].height/100;
      head.position.z=-.014;
      head.position.y+=.008;
      const face=head.getObjectByName('Skin');
      // Mannekeng: hodet er støpt i ett materiale, som Atelier-figuren i studioet.
      skin=face.material=sculpted?new THREE.MeshPhysicalMaterial({roughness:.5,clearcoat:.22,clearcoatRoughness:.45}):face.material.clone();
      neck=face.geometry=slimNeck(face.geometry.clone(),characters[gender].height/100-.266);
      const locks=head.getObjectByName('Hair');
      hair=locks.geometry=tuckHair(locks.geometry.clone());
      if(sculpted){
        tuckSkull(neck,characters[gender].height/100);
        locks.visible=false;
        const brow=head.getObjectByName('Brow'),eyes=head.getObjectByName('Eyes');
        if(brow)brow.visible=false;
        if(eyes)eyes.material=skin;
      }
      cap.add(head);attached=portrait;
    }
    // Mannekengen har mørke støvler, som Atelier-figuren. Personene beholder de brune.
    upper.color.set(sculpted?'#17171a':'#423930');
    if(sculpted)skin.color.set(tone);
    else skin.color.set(tone).multiply(new THREE.Color(1.55,2.25,3.25));
  }
  return {cap,boots,dressHead,place(height,shape,ratio,underHem){
    cap.position.y=height;
    boots.visible=underHem>.045;
    boots.children.forEach((shoe,i)=>{
      const side=i?1:-1;
      shoe.position.x=side*.106*shape;
      shoe.rotation.y=side*.11;
      shoe.scale.set(shape,ratio,shape);
    });
  },dispose(){
    boot.children.forEach(m=>m.geometry.dispose());
    skin?.dispose();hair?.dispose();neck?.dispose();sole.dispose();upper.dispose();
  }};
}
