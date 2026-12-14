import {Vector3, Quaternion, Float32BufferAttribute, MathUtils, Matrix4, Object3D} from 'three';
import {prepareShoulders} from './shoulder.js';

function foldPoint(v,amount,angle=amount*1.67) {
  const height = v.y - 1.745;
  const depth = v.z + .092;
  const weight = MathUtils.smoothstep(height,-.014,.108);
  const y = height * Math.cos(angle) + depth * Math.sin(angle);
  const z = depth * Math.cos(angle) - height * Math.sin(angle);
  v.y += weight * (y * (1-.42*amount) - height - .012*Math.sin(Math.PI*amount) + .022*amount);
  v.z += weight * (z * (1-.54*amount) - depth);
  v.x *= 1 + .22*amount*weight;
  const crown=MathUtils.smoothstep(height,.12,.31);
  v.y-=amount*.036*crown;
  v.z+=amount*.052*crown;
  // The hands lift the rim over the crown before pulling it back (IMG_1373).
  // Maintain clearance around the head through the middle of the gesture.
  v.y+=.058*Math.sin(Math.PI*amount)*crown;
  // As the load leaves the crown, the rear panel settles onto the upper back.
  const rear=MathUtils.smoothstep(-v.z,.095,.25)*amount;
  v.z+=.076*rear;
  v.y-=.060*rear;
  if(amount>0 && weight>0){
    const x=v.x/.089,y=(v.y-1.862)/.166,z=(v.z-.018)/.105;
    const r=Math.hypot(x,y,z);
    if(r>0 && r<1){
      const lift=(1/r-1)*weight*MathUtils.smoothstep(amount,0,.10);
      v.x+=lift*v.x;
      v.y+=lift*(v.y-1.862);
      v.z+=lift*(v.z-.018);
    }
  }
  return v;
}

// Studio-only fold in bind space. Keep the collar seam anchored and move all hood trim with the shell.
function createHood(model) {
  const parts = [];
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    let source = mesh;
    while (source && !source.userData.source_object) source = source.parent;
    if (!/hood/i.test(source?.userData.source_object || mesh.name)) return;
    const geometry = mesh.geometry.clone();
    mesh.geometry = geometry;
    const attribute = geometry.attributes.position;
    const rest = Array.from({length:attribute.count}, (_, i) => new Vector3().fromBufferAttribute(attribute,i));
    const matrix = mesh.matrixWorld.clone();
    const inverse = matrix.clone().invert();
    const positions = new Float32BufferAttribute(attribute.count * 3,3);
    geometry.setAttribute('position',positions);
    const normals = geometry.attributes.normal.clone();
    parts.push({geometry,positions,rest,matrix,inverse,normals});
  });
  if (!parts.length) throw new Error('Hettegeometrien mangler.');
  let previous = -1;
  const v = new Vector3();
  return amount => {
    if (previous === amount) return;
    previous = amount;
    const angle = amount * 1.67;
    for (const {geometry,positions,rest,matrix,inverse,normals} of parts) {
      for (let i=0; i<rest.length; i++) {
        v.copy(rest[i]).applyMatrix4(matrix);
        foldPoint(v,amount,angle);
        v.applyMatrix4(inverse);
        positions.setXYZ(i,v.x,v.y,v.z);
      }
      positions.needsUpdate = true;
      if (amount) geometry.computeVertexNormals();
      else geometry.setAttribute('normal',normals.clone());
    }
  };
}

const point = object => object.getWorldPosition(new Vector3());
const clamp = MathUtils.clamp;
const ramp = (a,b,t) => MathUtils.smoothstep(t,a,b);

function aim(bone,child,target) {
  const pivot = point(bone);
  const current = point(child).sub(pivot).normalize();
  const desired = target.clone().sub(pivot).normalize();
  const rotation = new Quaternion().setFromUnitVectors(current,desired);
  const parent = bone.parent.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
  bone.updateWorldMatrix(false,true);
}

function basis(axis,across) {
  const y = axis.clone().normalize();
  const x = across.clone().addScaledVector(y,-across.dot(y)).normalize();
  const z = new Vector3().crossVectors(x,y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}

function armFor(model,side) {
  const bone = name => model.getObjectByName(name+'_'+side);
  function digit(name){
    const joints=['01','02','03'].map(n=>bone(name+'_'+n));
    const tip=new Object3D();
    const end=point(joints[2]);
    const lastLink=end.clone().sub(point(joints[1])).multiplyScalar(.68);
    tip.position.copy(joints[2].worldToLocal(end.add(lastLink)));
    joints[2].add(tip);
    return {joints,tip};
  }
  return {
    upper:bone('upperarm'), lower:bone('lowerarm'), hand:bone('hand'), twists:['a','b','c'].map(k=>bone('upperarm_twist_'+k)),
    index:bone('index_01'), middle:bone('middle_01'), little:bone('pinky_01'),
    fingers:['index','middle','ring','pinky'].flatMap(name=>['01','02'].map(k=>bone(name+'_'+k))),
    thumbBase:bone('thumb_01'), thumbTip:bone('thumb_03'), indexMiddle:bone('index_02'),
    pinch:[digit('index'),digit('thumb')], badge:[], sign:side==='l'?1:-1
  };
}

function solveArm(arm,goal,direction,weight) {
  if(weight<=0) return;
  const {upper,lower,hand,sign}=arm;
  const shoulder=point(upper), restElbow=point(lower), restWrist=point(hand);
  const upperMatrix=upper.matrixWorld.clone();
  const palmAxis=point(arm.middle).sub(restWrist);
  const across=point(arm.index).sub(point(arm.little));
  const localBasis=hand.getWorldQuaternion(new Quaternion()).invert().multiply(basis(palmAxis,across));

  const wrist=restWrist.clone().lerp(goal,weight);
  const line=wrist.clone().sub(shoulder), axis=line.clone().normalize();
  const a=restElbow.distanceTo(shoulder), b=restElbow.distanceTo(restWrist);
  const d=clamp(line.length(),Math.abs(a-b)+.001,a+b-.001);
  // Elbows spread laterally and stay below the wrists, as in the front take.
  const reachHeight=ramp(1.5,1.96,wrist.y);
  const pole=new Vector3(sign*(.21+.06*reachHeight),-.39+.14*reachHeight,.18);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const reach=(a*a-b*b+d*d)/(2*d);
  const elbow=shoulder.clone().addScaledVector(axis,reach).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-reach*reach)));
  aim(upper,lower,elbow);
  aim(lower,hand,wrist);

  // The export parents the twist links to the clavicle, alongside the upper arm.
  // Propagate both position and rotation about the shoulder to every weighted link and rigid badge layer.
  const delta=upper.matrixWorld.clone().multiply(upperMatrix.invert());
  for(const node of [...arm.twists,...arm.badge]){
    const local=node.parent.matrixWorld.clone().invert().multiply(delta).multiply(node.matrixWorld);
    local.decompose(node.position,node.quaternion,node.scale);
    node.updateWorldMatrix(false,true);
  }
  const knuckles=new Vector3(-sign*.2,.1,1);
  const desired=basis(direction,knuckles).multiply(localBasis.invert());
  const local=hand.parent.getWorldQuaternion(new Quaternion()).invert().multiply(desired);
  hand.quaternion.slerp(local,weight);
  hand.updateWorldMatrix(false,true);
  // Curl toward the palm in world space; the two hands have mirrored bone axes.
  for(const bone of arm.fingers){
    const child=bone.children.find(node=>node.isBone);
    if(!child) continue;
    const digit=point(child).sub(point(bone)).normalize();
    const flex=bone.name.includes('_02_')?1.55:.82;
    const curl=new Vector3(-sign,0,0).addScaledVector(direction,-.82).multiplyScalar(flex*weight);
    const tip=point(bone).add(digit.add(curl).normalize());
    aim(bone,child,tip);
  }
  const thumb=point(arm.thumbTip);
  const pinch=point(arm.indexMiddle).add(new Vector3(sign*.009,-.003,.005));
  aim(arm.thumbBase,arm.thumbTip,thumb.lerp(pinch,weight*.88));
}

// Local measurements from IMG_1373: side take 1:57–2:01, front 5:09–5:12, removal 5:32–5:35.
// Wrist targets lie below the grip point, leaving room for the palm and fingers.
function rimAnchor(model,sign) {
  const target=new Vector3(sign*.096,1.996,.101), v=new Vector3();
  let best=Infinity, selected, vertex;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    let node=mesh;
    while(node && !node.userData.source_object)node=node.parent;
    if(node?.userData.source_object!=='Hood opening | bound fabric edge')return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      const distance=v.distanceToSquared(target);
      if(distance<best){best=distance;selected=mesh;vertex=i;}
    }
  });
  if(!selected)throw Error('Mangler den sydde hettekanten for håndgrepet.');
  return ()=>selected.getVertexPosition(vertex,new Vector3()).applyMatrix4(selected.matrixWorld);
}

function pinchRim(arm,rim,amount){
  if(amount<=0)return;
  for(const [i,{joints,tip}] of arm.pinch.entries()){
    const onCloth=rim.clone();
    onCloth.x+=(i===0?1:-1)*arm.sign*.0035;
    const goal=point(tip).lerp(onCloth,amount);
    for(let pass=0;pass<6 && point(tip).distanceToSquared(goal)>1e-6;pass++){
      for(const joint of [...joints].reverse())aim(joint,tip,goal);
    }
  }
}

export function createHoodPerformance(model,timeline) {
  model.updateWorldMatrix(true,true);
  const rims=[rimAnchor(model,1),rimAnchor(model,-1)];
  const hood=createHood(model);
  const shoulders=prepareShoulders(model);
  const arms=['l','r'].map(side=>armFor(model,side));
  model.traverse(node=>{
    const source=node.userData.source_object;
    if(source && /^(07 \||Badge sewn edge)/.test(source)) arms[0].badge.push(node);
  });
  // Sample the relaxed parkas stance once. During opening, keep the garment tracks
  // from the parkas zipper segment and perform the reference hand gesture independently.
  const poseTime=timeline.time;
  timeline.seek(273/24);
  const stance=[];
  const badges=new Set(arms[0].badge);
  model.traverse(node=>{
    if(node.isBone || badges.has(node)) stance.push([node,node.position.clone(),node.quaternion.clone(),node.scale.clone()]);
  });
  timeline.seek(poseTime);
  const head=model.getObjectByName('head');
  const saved=new Map();
  function save(node) {
    if(!saved.has(node)) saved.set(node,[node.position.clone(),node.quaternion.clone(),node.scale.clone()]);
  }
  return {
    reset() {
      for(const [node,[p,q,s]] of saved){node.position.copy(p);node.quaternion.copy(q);node.scale.copy(s);}
      saved.clear();
      // Only rewind cloth on leaving a hood shot; consecutive hood samples are rest-space evaluations.
    },
    clearCloth(){hood(0);shoulders(false);},
    seek(shot,t) {
      const removing=shot==='off';
      shoulders(true);
      const unzip=removing?ramp(1.65,2.9,t):0;
      timeline.seek((273-56*unzip)/24);
      if(unzip) for(const [node,p,q,s] of stance){
        save(node);node.position.copy(p);node.quaternion.copy(q);node.scale.copy(s);
      }
      model.updateWorldMatrix(true,true);
      const phase=removing?ramp(2.25,3.8,t):1-ramp(2,3.45,t);
      hood(phase);
      const bow=(removing?.08:.135)*Math.sin(Math.PI*ramp(1.30,4.35,t));
      save(head);head.rotateX(bow);head.updateWorldMatrix(false,true);
      for(const arm of arms) {
        for(const node of [arm.upper,arm.lower,arm.hand,arm.thumbBase,...arm.twists,...arm.badge,...arm.fingers,...arm.pinch.flatMap(d=>d.joints)]) save(node);
        const direction=new Vector3(-arm.sign*.50,.84,-.18+phase*.36).normalize();
        const rim=rims[arm.sign>0?0:1]();
        const target=rim.clone().addScaledVector(direction,-.102);
        target.x+=arm.sign*.010;
        let weight;
        if(removing && arm.sign<0){
          // Right hand steadies the front; the left sweeps the rim behind the head.
          target.set(.060-.015*unzip,1.72-.35*unzip,.17+.028*unzip);
          weight=ramp(.45,1.55,t)*(1-ramp(2.75,3.72,t));
        }else{
          const offset=arm.sign>0?.06:0;
          weight=ramp(.5+offset,1.85+offset,t)*(1-ramp(removing?3.86:3.52,removing?4.95:4.52,t));
        }
        solveArm(arm,target,direction,weight);
        if(!removing || arm.sign>0)pinchRim(arm,rim,ramp(.72,.99,weight));
      }
    }
  };
}
