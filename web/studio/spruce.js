// Spruce silhouettes built from drooping branchlets. Crossed cutouts keep individual needles
// readable in a wide shot without hundreds of thousands of animated leaf triangles.
import * as T from 'three';
import {hash} from './set-materials.js';

function spruceTexture(seed){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=700;
  const ctx=canvas.getContext('2d');
  let run=seed;
  const rand=()=>hash(++run,seed);
  ctx.strokeStyle='#4f4837';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(191,696);ctx.lineTo(192,16);ctx.stroke();
  for(let k=0;k<126;k++){
    const level=k/126,cy=27+570*level+rand()*9,side=k%2?-1:1;
    const length=(5+Math.pow(level,.78)*158)*(.55+rand()*.56),tipDown=5+36*level*(.45+rand());
    const phase=rand()*5;
    for(let j=0;j<length;j+=1.65){
      const u=j/length,x=192+side*j,y=cy+u*tipDown+(1-Math.cos(u*Math.PI))*4+Math.sin(u*8+phase)*4*u;
      const size=(1-u*.69)*(5+22*level)*(.58+rand()*.95);
      const shade=34+rand()*20+(side<0?10:0)+14*Math.sin(phase+u*4);
      ctx.strokeStyle='rgb('+[shade*.81,shade*1.08,shade*.92].map(Math.round)+')';
      ctx.lineWidth=1+size*.13;
      ctx.beginPath();ctx.moveTo(x,y-size*.21);ctx.quadraticCurveTo(x+side*size*.48,y+size*.7,x+side*(size*.5+rand()*3),y+size*(.87+rand()*.75));ctx.stroke();
      ctx.strokeStyle='rgba(140,151,121,.36)';ctx.lineWidth=.85;
      ctx.beginPath();ctx.moveTo(x,y+.2);ctx.lineTo(x+side*3.2,y+3);ctx.stroke();
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function addSpruces(group,waterfront=false){
  const sites=[[3.45,-4.05,3.24],[4.61,-4.98,4.03],[3.25,-6.54,2.54],[2.19,-6.64,2.8],
    [2.55,-5.94,1.78],[2.92,-6.08,2.13],[5.32,-6.56,4.95],[-4.18,-6.57,4.25],[-3.52,-7.5,3.22]];
  // Inland treeline wraps around the pitches when the visitor orbits the garment.
  if(waterfront){
    sites.length=0;
    for(let i=0;i<180;i++){
      const angle=-.15+3.47*hash(i,74),r=12+hash(i,75)*15;
      sites.push([Math.cos(angle)*r,Math.sin(angle)*r,5+hash(i,76)*9]);
    }
    for(let i=0;i<42;i++){
      const side=i%2?-1:1;
      sites.push([side*(7.1+hash(i,40)*7),-6.2+hash(i,41)*10,4+hash(i,42)*6]);
    }
  }
  for(let i=0;i<74;i++){
    const angle=-.52+4.12*hash(i,31);
    const radius=13+12*hash(i,43);
    if(!waterfront||Math.sin(angle)*radius>-3)sites.push([Math.cos(angle)*radius,Math.sin(angle)*radius,3.6+5.7*hash(i,51)]);
  }
  for(let seed=0;seed<2;seed++){
    const map=spruceTexture(seed+12),mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.32,toneMapped:false});
    const local=sites.filter((_,i)=>i%2===seed);
    const forest=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,local.length*2);
    const o=new T.Object3D();let n=0;
    for(const [x,z,h] of local){
      for(const angle of [.05,1.16]){
        o.position.set(x,-.38+h*.5,z);o.rotation.y=angle;o.scale.set(h*.53,h,1);o.updateMatrix();
        forest.setMatrixAt(n++,o.matrix);
      }
    }
    group.add(forest);
  }
}
