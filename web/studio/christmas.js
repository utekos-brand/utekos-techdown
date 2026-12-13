// Christmas dressing for the lodge: a full spruce with warm string lights, ornaments in the
// Utekos palette (copper, champagne, quiet navy), wrapped gifts and candles on the hearth plinth.
import * as T from 'three';
import {material,finish,mesh,box,hash} from './set-materials.js';

const TREE={x:-.72,z:-2.25,base:.3,height:1.95,radius:.66};
const radiusAt=y=>TREE.radius*Math.pow(T.MathUtils.clamp(1-(y-TREE.base)/TREE.height,0,1),.92);
const up=new T.Vector3(0,1,0);

function placeAlong(o,from,dir,length){
  o.quaternion.setFromUnitVectors(up,dir);
  o.position.copy(from).addScaledVector(dir,length/2);
}

function addTree(group){
  const bark=material('#3b2a1e',{roughness:.95});
  mesh(group,new T.CylinderGeometry(.028,.05,TREE.height+.1,12),bark,TREE.x,TREE.base+TREE.height/2-.05,TREE.z);
  // A dark inner crown so gaps between boughs read as depth, not as the wall behind.
  mesh(group,new T.ConeGeometry(TREE.radius*.62,TREE.height*.92,24,1,true),material('#0d1710',{roughness:1,side:T.DoubleSide}),TREE.x,TREE.base+TREE.height*.46,TREE.z);
  // Stand: a turned oak bowl on the stone floor.
  mesh(group,new T.CylinderGeometry(.24,.19,.24,40),finish('oak'),TREE.x,.12,TREE.z);
  mesh(group,new T.CylinderGeometry(.25,.25,.025,40),material('#2b2118',{roughness:.6}),TREE.x,.245,TREE.z);

  const tiers=20,branches=[],sprigs=[];
  for(let t=0;t<tiers;t++){
    const y=TREE.base+.04+t/(tiers-1)*(TREE.height-.08);
    const r=radiusAt(y)+.07;
    const count=Math.max(6,Math.round(8+r*34));
    for(let k=0;k<count;k++){
      const a=(k+hash(t,k)*.6)/count*Math.PI*2+t*.37;
      const droop=.18+.22*(1-t/tiers)+hash(k,t)*.1;
      const dir=new T.Vector3(Math.cos(a),-droop,Math.sin(a)).normalize();
      const length=r*(.86+hash(t+7,k)*.28);
      branches.push({from:new T.Vector3(TREE.x,y,TREE.z),dir,length});
      const n=Math.max(3,Math.round(length*16));
      for(let s=0;s<n;s++){
        const u=(s+.6)/n;
        const at=new T.Vector3(TREE.x,y,TREE.z).addScaledVector(dir,length*u);
        const side=new T.Vector3(-dir.z,0,dir.x).normalize().multiplyScalar((hash(s,t*31+k)-.5)*1.4);
        const out=dir.clone().add(side).add(new T.Vector3(0,.25+hash(k,s)*.35,0)).normalize();
        sprigs.push({at,out,size:(.10+.11*u)*(.75+hash(s+3,k)*.5)*(.65+.35*Math.min(1,r/.35))});
      }
    }
  }
  const o=new T.Object3D(),c=new T.Color();
  const limb=new T.InstancedMesh(new T.ConeGeometry(.022,1,6,1,true),material('#2c2a1f',{roughness:.9}),branches.length);
  branches.forEach((b,i)=>{placeAlong(o,b.from,b.dir,b.length);o.scale.set(1,b.length,1);o.updateMatrix();limb.setMatrixAt(i,o.matrix);});
  limb.castShadow=limb.receiveShadow=true;group.add(limb);

  // Each bough is two crossed alpha-tested cards painted with needles, so the crown reads as
  // soft fir instead of faceted cones and stays light enough for live recording.
  const map=boughTexture(),needles=new T.MeshStandardMaterial({map,alphaTest:.45,side:T.DoubleSide,roughness:.86,color:'#ffffff'});
  const card=new T.PlaneGeometry(1,1);card.translate(0,.5,0);
  const foliage=new T.InstancedMesh(card,needles,branches.length*2+sprigs.length);
  let n=0;
  const turn=new T.Quaternion();
  for(const b of branches){
    for(const roll of [0,Math.PI/2]){
      o.quaternion.setFromUnitVectors(up,b.dir);
      turn.setFromAxisAngle(up,roll);o.quaternion.multiply(turn);
      o.position.copy(b.from).addScaledVector(b.dir,.04);
      o.scale.set(Math.max(.18,b.length*.78),b.length*1.06,1);o.updateMatrix();
      foliage.setMatrixAt(n,o.matrix);
      const shade=.5+hash(n,91)*.32;foliage.setColorAt(n++,c.setRGB(shade*.86,shade,shade*.9));
    }
  }
  for(const [i,s] of sprigs.entries()){
    o.quaternion.setFromUnitVectors(up,s.out);
    turn.setFromAxisAngle(up,hash(i,7)*Math.PI);o.quaternion.multiply(turn);
    o.position.copy(s.at);o.scale.set(s.size*1.35,s.size*1.8,1);o.updateMatrix();
    foliage.setMatrixAt(n,o.matrix);
    const shade=.46+hash(i,93)*.36;foliage.setColorAt(n++,c.setRGB(shade*.86,shade,shade*.9));
  }
  foliage.count=n;
  foliage.castShadow=foliage.receiveShadow=true;group.add(foliage);
}

function boughTexture(){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d');let run=0;const rand=()=>hash(++run,29);
  ctx.lineCap='round';
  const stem=(x0,y0,x1,y1,w)=>{ctx.strokeStyle='#3d3121';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();};
  stem(128,510,128,8,4);
  const twigs=[[128,8,128,510]];
  for(let k=0;k<9;k++){
    const y=470-k*48,side=k%2?-1:1,len=60+rand()*50;
    const x1=128+side*len,y1=y-40-rand()*30;stem(128,y,x1,y1,2.4);twigs.push([128,y,x1,y1]);
  }
  for(const [x0,y0,x1,y1] of twigs){
    const len=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/len,uy=(y1-y0)/len;
    for(let d=4;d<len;d+=2.2){
      const x=x0+ux*d,y=y0+uy*d,taper=1-.55*d/len;
      for(const side of [-1,1]){
        const l=(9+rand()*7)*taper,a=Math.atan2(uy,ux)+side*(1.0+rand()*.35);
        const g=40+rand()*34;
        ctx.strokeStyle=`rgb(${Math.round(g*.42)},${Math.round(g*.86)},${Math.round(g*.55)})`;
        ctx.lineWidth=1.5+rand()*.9;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke();
      }
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}

function addLights(group){
  const count=300,o=new T.Object3D(),warm=new T.Color('#ffc979');
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.013,8,6),new T.MeshBasicMaterial({color:'#ffffff'}),count);
  const phase=[];
  for(let i=0;i<count;i++){
    const u=i/count,y=TREE.base+.12+u*(TREE.height-.28);
    const a=u*Math.PI*2*11+hash(i,5)*.5;
    const r=radiusAt(y)*(.9+hash(i,8)*.16)+.015;
    o.position.set(TREE.x+Math.cos(a)*r,y+(hash(i,9)-.5)*.05,TREE.z+Math.sin(a)*r);
    o.updateMatrix();bulbs.setMatrixAt(i,o.matrix);
    phase.push(hash(i,17)*Math.PI*2);
    bulbs.setColorAt(i,warm.clone().multiplyScalar(6));
  }
  bulbs.castShadow=false;group.add(bulbs);
  const halo=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({map:haloTexture(),size:.075,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:'#ffb35c',opacity:.55}));
  const pos=new Float32Array(count*3),m=new T.Matrix4(),v=new T.Vector3();
  for(let i=0;i<count;i++){bulbs.getMatrixAt(i,m);v.setFromMatrixPosition(m);pos.set([v.x,v.y,v.z],i*3);}
  halo.geometry.setAttribute('position',new T.BufferAttribute(pos,3));group.add(halo);
  // Two soft fills inside the crown so the needles pick up the bulbs' warmth.
  for(const [y,power] of [[.85,1.1],[1.55,.7]]){
    const glow=new T.PointLight('#ffb764',power,1.6,2);
    glow.position.set(TREE.x,y,TREE.z+.05);group.add(glow);
  }
  const c=new T.Color();
  return t=>{
    for(let i=0;i<count;i++){
      const k=5+1.4*Math.sin(t*1.7+phase[i])+.9*Math.sin(t*4.3+phase[i]*2.3);
      bulbs.setColorAt(i,c.copy(warm).multiplyScalar(k));
    }
    bulbs.instanceColor.needsUpdate=true;
  };
}

function haloTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,220,170,.55)');g.addColorStop(1,'rgba(255,180,90,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(canvas);
}

function addOrnaments(group){
  const copper=material('#c06a33',{metalness:.9,roughness:.22});
  const champagne=material('#dcd1bd',{metalness:.85,roughness:.2});
  const navy=material('#1c1f33',{metalness:.35,roughness:.16});
  const mats=[copper,champagne,navy];
  const ball=new T.SphereGeometry(1,24,16);
  for(let i=0;i<34;i++){
    const u=(i+.5)/34,y=TREE.base+.2+u*(TREE.height-.5);
    const a=i*2.399+hash(i,4)*.4;
    const r=radiusAt(y)*.93+.01,size=.032+hash(i,2)*.018;
    const ornament=mesh(group,ball,mats[i%3],TREE.x+Math.cos(a)*r,y-.03,TREE.z+Math.sin(a)*r);
    ornament.scale.setScalar(size);
  }
  // Brass star on the leader.
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=Math.PI/2+i*Math.PI/5,r=i%2?.045:.11;
    i?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  const star=new T.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2});
  star.center();
  mesh(group,star,material('#e2b878',{metalness:.9,roughness:.25,emissive:'#ffcf86',emissiveIntensity:.35}),TREE.x,TREE.base+TREE.height+.07,TREE.z);
}

function gift(group,x,z,w,h,d,turn,paper,ribbon){
  const g=new T.Group();g.position.set(x,0,z);g.rotation.y=turn;group.add(g);
  box(g,0,h/2+.002,0,w,h,d,paper);
  box(g,0,h/2+.002,0,w+.004,h+.004,.028,ribbon);
  box(g,0,h/2+.002,0,.028,h+.004,d+.004,ribbon);
  for(const side of [-1,1]){
    const loop=mesh(g,new T.TorusGeometry(.034,.009,8,20),ribbon,side*.03,h+.03,0);
    loop.rotation.set(0,Math.PI/2,side*.5);loop.scale.set(1,.75,1);
  }
}

function addGifts(group){
  const navy=material('#1b1e2d',{roughness:.55}),champagne=material('#e7e0d3',{roughness:.6});
  const copper=material('#a4501d',{roughness:.5}),ivory=material('#efe7d8',{roughness:.45,metalness:.1});
  const brass=material('#c9995c',{metalness:.75,roughness:.32});
  for(const [x,z,w,h,d,turn,paper,ribbon] of [
    [-.28,-1.86,.34,.26,.30,.25,navy,brass],
    [-.62,-1.68,.26,.20,.26,-.4,champagne,copper],
    [-1.12,-1.75,.42,.18,.30,.15,copper,ivory],
    [-.97,-1.45,.22,.30,.22,.6,navy,ivory],
    [-1.36,-2.05,.30,.24,.30,-.2,champagne,brass],
    [-.45,-1.42,.18,.14,.18,.9,copper,brass],
  ])gift(group,x,z,w,h,d,turn,paper,ribbon);
}

function addCandles(group){
  const wax=material('#efe6d4',{roughness:.7});
  const flame=new T.MeshBasicMaterial({color:new T.Color('#ffc46b').multiplyScalar(3)});
  for(const [x,h] of [[.62,.24],[.74,.17],[.85,.30]]){
    mesh(group,new T.CylinderGeometry(.034,.036,h,24),wax,x,.23+h/2,-2.42);
    const f=mesh(group,new T.SphereGeometry(.011,10,8),flame,x,.23+h+.022,-2.42);
    f.scale.set(.8,1.9,.8);f.castShadow=false;
  }
  const glow=new T.PointLight('#ffb259',.5,1.4,2);glow.position.set(.74,.62,-2.3);group.add(glow);
}

export function addChristmas(group){
  addTree(group);
  const twinkle=addLights(group);
  addOrnaments(group);
  addGifts(group);
  addCandles(group);
  const fire=group.userData.setTime;
  group.userData.setTime=t=>{fire?.(t);twinkle(t);};
}
