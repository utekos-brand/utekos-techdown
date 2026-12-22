import {Box3, Matrix4, Quaternion, Vector3} from 'three';

import {trimTapeEnds} from './garment-trim.mjs';
import {installHoodEyelets} from './hood-eyelets.mjs';
import {carriageContact} from './zipper-contact.mjs';
import {installZipperPull} from './zipper-pull.mjs';

const vec=()=>new Vector3();
const Y=new Vector3(0,1,0);
const unit=new Vector3(1,1,1);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// On the garment the closed carriage stops at the collar edge (references/master/01 and 05).
// The exported travel ends short of it; the surplus is absorbed over the first 5 cm.
const COLLAR_STOP=.014,COLLAR_RUN=.05;
const FRONT_TURN=1.2;

// Find a point on the OUTER half of the tape. The inner half follows the
// opening front flap, which is not the carriage rail once the zipper opens.
function railSections(tape,side,start,end,count){
  const geometry=tape.geometry,index=geometry.index;
  const rest=Array.from({length:geometry.attributes.position.count},(_,i)=>tape.getVertexPosition(i,vec()).applyMatrix4(tape.matrixWorld));
  const sections=[];
  const triangles=[];
  for(let k=0;k<(index?.count||rest.length);k+=3){
    const ids=[k,k+1,k+2].map(i=>index?index.getX(i):i);
    const points=ids.map(i=>rest[i]);
    const ys=points.map(p=>p.y);
    triangles.push({ids,points,low:Math.min(...ys),high:Math.max(...ys)});
  }
  for(let row=0;row<count;row++){
    const y=start+(end-start)*(count===1?0:row/(count-1));
    const tris=[];
    let left=Infinity,right=-Infinity;
    for(const {ids,points,low,high} of triangles){
      if(low>y||high<y)continue;
      for(let j=0;j<3;j++){
        const a=points[j],b=points[(j+1)%3];
        if((a.y-y)*(b.y-y)>0 || a.y===b.y)continue;
        const x=a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
        left=Math.min(left,x);right=Math.max(right,x);
      }
      tris.push({ids,points});
    }
    const middle=(left+right)/2,x=middle+side*(right-left)*.25;
    let best;
    for(const {ids,points:[a,b,c]} of tris){
      const ab=b.clone().sub(a),ac=c.clone().sub(a);
      const den=ab.x*ac.y-ab.y*ac.x;
      if(Math.abs(den)<1e-12)continue;
      const u=((x-a.x)*ac.y-(y-a.y)*ac.x)/den;
      const v=(ab.x*(y-a.y)-ab.y*(x-a.x))/den;
      if(u<-.0001||v<-.0001||u+v>1.0001)continue;
      const z=a.z+u*ab.z+v*ac.z;
      if(best && z<=best.z)continue;
      const normal=ab.clone().cross(ac).normalize();
      const sign=normal.z<0?-1:1;normal.multiplyScalar(sign);
      // Coordinate derivatives of a point travelling upwards in the rest tape plane.
      const along=Y.clone().addScaledVector(normal,-normal.y).normalize();
      const across=along.clone().cross(normal);
      const w=along.dot(ab),h=along.dot(ac),det=ab.lengthSq()*ac.lengthSq()-ab.dot(ac)**2;
      const du=(w*ac.lengthSq()-h*ab.dot(ac))/det;
      const dv=(h*ab.lengthSq()-w*ab.dot(ac))/det;
      best={ids,u,v,sign,du,dv,z,offset:(middle-x)/Math.max(.2,across.x)};
    }
    if(!best)throw new Error('Fant ikke feste på glidelåsbåndet ved '+y.toFixed(4));
    sections.push(best);
  }
  return sections;
}

function attachment(model,nodes,side,chest){
  const prefix=chest?'Chest pocket '+side+' | ':'',id=chest?1:side;
  const tape=nodes.get(chest?prefix+'woven zipper tapes':'06 | V zipper tape '+side);
  const slider=nodes.get(prefix+'Zipper slider '+id);
  const cord=nodes.get(prefix+'Orange zipper pull cord '+id);
  const grip=nodes.get(prefix+'Rubber zipper pull '+id);
  const emblem=nodes.get(prefix+'Zipper pull '+id+' | original Utekos symbol');
  if(!tape||!slider||!cord||!grip||!emblem)return null;
  const center=new Box3().setFromObject(slider,true).getCenter(vec());
  const restRotation=slider.getWorldQuaternion(new Quaternion());
  const restBasis=new Matrix4().compose(center,restRotation,unit).invert();
  const point=vec();
  const local=mesh=>restBasis.clone().multiply(mesh.matrixWorld);
  const locals={slider:local(slider),grip:local(grip),emblem:local(emblem)};
  const bottom=chest?center.y:Math.max(new Box3().setFromObject(tape,true).min.y+.002,1.118);
  const closed=chest?center.y:center.y+COLLAR_STOP;
  const sections=railSections(tape,side,bottom,closed,chest?1:150);
  const rawCenter=slider.worldToLocal(center.clone());
  const authored=new Matrix4(), transform=new Matrix4(), inverseParent=new Matrix4();
  const a=vec(),ab=vec(),ac=vec(),x=vec(),y=vec(),z=vec(),aPos=vec(),bPos=vec();
  const rotationA=new Quaternion(),rotationB=new Quaternion();
  function sample(section,target,quaternion){
    const [i,j,k]=section.ids;
    tape.getVertexPosition(i,a).applyMatrix4(tape.matrixWorld);
    tape.getVertexPosition(j,ab).applyMatrix4(tape.matrixWorld).sub(a);
    tape.getVertexPosition(k,ac).applyMatrix4(tape.matrixWorld).sub(a);
    z.crossVectors(ab,ac).normalize().multiplyScalar(section.sign);
    y.copy(ab).multiplyScalar(section.du).addScaledVector(ac,section.dv).normalize();
    x.crossVectors(y,z).normalize();y.crossVectors(z,x).normalize();
    target.copy(a).addScaledVector(ab,section.u).addScaledVector(ac,section.v)
      .addScaledVector(x,section.offset).addScaledVector(z,.0052);
    quaternion.setFromRotationMatrix(transform.makeBasis(x,y,z));
  }
  const centerline=sections.map(section=>{
    sample(section,aPos,rotationA);return aPos.clone();
  });
  const adjacent=chest?prefix+'narrow sewn fabric welts':'06 | V zipper tape '+side+' | orange inner binding';
  const facing=chest?null:[...nodes].find(([name])=>name.startsWith('Neck inner facing'))?.[1];
  const contact=carriageContact([tape,nodes.get('01 | continuous quilted body'),nodes.get(adjacent),facing],centerline,[{mesh:slider,local:locals.slider}]);
  const hang=installZipperPull(model,{slider,cord,grip,emblem},locals,[tape,nodes.get('01 | continuous quilted body'),nodes.get(adjacent),
    nodes.get(chest?prefix+'closed staggered polymer teeth':'06 | zipper teeth'),nodes.get('05 | insulated hand muff')],centerline);
  const qBefore=new Quaternion(),qAfter=new Quaternion(),probeQ=new Quaternion();
  const before=vec(),after=vec(),probePos=vec(),axisY=vec(),axisZ=vec(),axisX=vec();
  function railAt(n,target,rotation){
    const i=Math.floor(n);
    sample(sections[i],target,rotation);
    if(n>i){
      sample(sections[i+1],probePos,probeQ);
      target.lerp(probePos,n-i);rotation.slerp(probeQ,n-i);
    }
  }
  slider.matrixAutoUpdate=false;
  return ()=>{
    // AnimationMixer still writes the authored position/quaternion/scale. Its carriage height
    // supplies travel on the rail while the deformed tape supplies the actual world transform.
    authored.compose(slider.position,slider.quaternion,slider.scale);
    const rawY=point.copy(rawCenter).applyMatrix4(authored).y;
    // With the front closed the orange facing is inside the garment; keep it from
    // showing through the chain where the tape is pinched by the quilting seams.
    if(!chest&&nodes.get(adjacent))nodes.get(adjacent).visible=rawY<center.y-.000001;
    const rise=COLLAR_STOP*Math.max(0,1-(center.y-rawY)/COLLAR_RUN)**2;
    const railY=chest?center.y:clamp(rawY+rise,bottom,closed);
    const n=chest?0:(railY-bottom)/(closed-bottom)*(sections.length-1);
    const i=Math.floor(n);
    sample(sections[i],aPos,rotationA);
    if(n>i){sample(sections[i+1],bPos,rotationB);aPos.lerp(bPos,n-i);rotationA.slerp(rotationB,n-i);}
    const low=chest?0:clamp((bottom+.085-rawY)/.078,0,1);
    const travel=chest?0:clamp((center.y-rawY)/.045,0,1)*clamp((rawY-bottom)/.038,0,1);
    if(travel>0){
      railAt(Math.max(0,n-2),before,qBefore);
      railAt(Math.min(sections.length-1,n+2),after,qAfter);
      axisY.subVectors(after,before).normalize();
      axisZ.set(0,0,1).applyQuaternion(qBefore.slerp(qAfter,.5));
      axisX.crossVectors(axisY,axisZ).normalize();
      axisZ.crossVectors(axisX,axisY).normalize();
      qBefore.setFromRotationMatrix(transform.makeBasis(axisX,axisY,axisZ));
      rotationA.slerp(qBefore,travel);
      aPos.lerp(before.lerp(after,.5),travel);
    }
    if(low>0){
      // The last carriage holds both tapes together, so it faces the front of the garment
      // rather than following the outer tape around the side (references/master/06).
      y.set(0,1,0).applyQuaternion(rotationA);
      z.set(0,0,1).applyQuaternion(rotationA).addScaledVector(axisZ.set(0,0,1).transformDirection(model.matrixWorld),FRONT_TURN*low).normalize();
      x.crossVectors(y,z).normalize();y.crossVectors(z,x).normalize();
      rotationA.setFromRotationMatrix(transform.makeBasis(x,y,z));
    }
    z.set(0,0,1).applyQuaternion(rotationA);
    x.set(side,0,0).applyQuaternion(rotationA);
    aPos.addScaledVector(z,.002*low+.0008*travel).addScaledVector(x,.0016*travel);
    transform.compose(aPos,rotationA,unit);
    if(chest || (rawY<center.y-.000001 && rawY>bottom+.006)){
      const adjustment=contact(railY,transform,transform);
      if(adjustment>0){
        z.set(0,0,1).applyQuaternion(rotationA).multiplyScalar(adjustment);
        transform.elements[12]+=z.x;transform.elements[13]+=z.y;transform.elements[14]+=z.z;
      }
    }
    inverseParent.copy(slider.parent.matrixWorld).invert();
    slider.matrix.multiplyMatrices(inverseParent,transform).multiply(locals.slider);
    slider.matrixWorldNeedsUpdate=true;slider.updateMatrixWorld(true);
    hang(transform,Math.round(n));
  };
}

export function installZipperClearance(model){
  model.updateWorldMatrix(true,true);
  const nodes=new Map();
  model.traverse(mesh=>{
    const name=mesh.userData.source_object??mesh.parent?.userData.source_object;
    if(mesh.isMesh && name)nodes.set(name,mesh);
  });
  const assemblies=[];
  for(const side of [-1,1])for(const chest of [false,true]){
    const update=attachment(model,nodes,side,chest);
    if(update)assemblies.push(update);
  }
  for(const side of [-1,1]){
    const update=installHoodEyelets(model,nodes,side);
    if(update)assemblies.push(update);
  }
  trimTapeEnds(nodes);
  return ()=>{
    model.updateWorldMatrix(true,true);
    for(const update of assemblies)update();
  };
}
