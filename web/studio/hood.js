import {Vector3, Quaternion, Float32BufferAttribute, MathUtils, Matrix4, Object3D, DoubleSide} from 'three';
import {prepareShoulders} from './shoulder.js';

// Hetta av (referanse IMG_3334–3338): hendene skyver hetta opp og bakover fra tinningene, så slipper de.
// Uten hode i seg faller hetta sammen og blir liggende som en myk bylt i nakken: issen henger ned mot
// ryggen, ytterstoffet vender ut og åpningen med foret ligger inn mot nakken. Første halvdel er en
// vipp bakover rundt kragesømmen; andre halvdel glir over i den sammenfalte bylten.
const HINGE_Y=1.705, HINGE_Z=-.105, TILT=1.40, DEPTH=.24;
const HEAD={y:1.862,z:.018,rx:.089,ry:.166,rz:.105};
const backAt=y=>-.118-.040*MathUtils.smoothstep(HINGE_Y-y,0,.32);
const tilted=new Vector3(), dropped=new Vector3();
function foldPoint(v,amount) {
  if(amount<=0)return v;
  const height=v.y-HINGE_Y, depth=v.z-HINGE_Z;
  const weight=MathUtils.smoothstep(height,-.012,.11);
  if(weight<=0)return v;
  // Vippet bakover: mer jo lenger opp mot issen, så stoffet bøyer seg i en bue.
  const lift=MathUtils.smoothstep(amount,0,.55);
  const theta=TILT*lift*weight*(.85+.15*MathUtils.smoothstep(height,.05,.32));
  const reach=1+.18*Math.sin(Math.PI*lift)*weight;
  const h=height*reach, d=depth*reach;
  tilted.set(v.x*(1+.04*lift*weight),HINGE_Y+h*Math.cos(theta)+d*Math.sin(theta),HINGE_Z+d*Math.cos(theta)-h*Math.sin(theta));
  // Sammenfalt bylt: issen ned, bakpanelet ytterst, åpningen inn mot nakken.
  const y=HINGE_Y+.055-height*.55;
  dropped.set(v.x*1.06,y,backAt(y)-.012-.28*Math.max(0,DEPTH-depth));
  const fall=MathUtils.smoothstep(amount,.45,1)*weight;
  v.copy(tilted).lerp(dropped,fall);
  // Hold stoffet utenfor hodet hele veien.
  const x=v.x/HEAD.rx,yy=(v.y-HEAD.y)/HEAD.ry,z=(v.z-HEAD.z)/HEAD.rz,r=Math.hypot(x,yy,z);
  if(r>0 && r<1.08){
    const push=(1.08/r-1)*weight;
    v.x+=push*v.x;v.y+=push*(v.y-HEAD.y);v.z+=push*(v.z-HEAD.z);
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
    // Den sammenfalte bylten er speilvendt, så begge sider av stoffet må tegnes.
    // clone() tar ikke med shader-hookene (stoffrynker, gulvkontakt), så de kopieres over.
    const twoSided=m=>Object.assign(m.clone(),{side:DoubleSide,onBeforeCompile:m.onBeforeCompile,customProgramCacheKey:m.customProgramCacheKey});
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(twoSided) : twoSided(mesh.material);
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
    for (const {geometry,positions,rest,matrix,inverse,normals} of parts) {
      for (let i=0; i<rest.length; i++) {
        v.copy(rest[i]).applyMatrix4(matrix);
        foldPoint(v,amount);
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

export function armFor(model,side) {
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

export function solveArm(arm,goal,direction,weight) {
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
    // Bare stoffet: hetta nede (1) eller oppe (0), uten armbevegelse. Brukes av sofasekvensen.
    cloth(amount){hood(amount);shoulders(amount>0);},
    seek(shot,t,{frame=273}={}) {
      // Begge hender griper hettekanten ved kinnene, fører den opp over issen og bak, og slipper.
      // Glidelåsen foran står lukket hele tiden (parkas, bilde 273).
      const removing=shot==='off';
      shoulders(true);
      timeline.seek(frame/24);
      model.updateWorldMatrix(true,true);
      const phase=removing?ramp(1.75,3.75,t):1-ramp(1.85,3.85,t);
      hood(phase);
      const bow=.09*Math.sin(Math.PI*ramp(1.2,4.4,t));
      save(head);head.rotateX(bow);head.updateWorldMatrix(false,true);
      for(const arm of arms) {
        for(const node of [arm.upper,arm.lower,arm.hand,arm.thumbBase,...arm.twists,...arm.badge,...arm.fingers,...arm.pinch.flatMap(d=>d.joints)]) save(node);
        // Håndflaten peker inn mot hodet og følger kanten bakover.
        const direction=new Vector3(-arm.sign*.50,.84,-.18+(removing?phase:1-phase)*.30).normalize();
        const rim=rims[arm.sign>0?0:1]();
        const target=rim.clone().addScaledVector(direction,-.102);
        target.x+=arm.sign*.010;
        const offset=arm.sign>0?.05:0;
        // Slipp før kanten er helt bak nakken, slik en person gjør.
        const weight=removing
          ? ramp(.45+offset,1.6+offset,t)*(1-ramp(3.15,4.35,t))
          : ramp(.40+offset,1.50+offset,t)*(1-ramp(3.55,4.75,t));
        solveArm(arm,target,direction,weight);
        pinchRim(arm,rim,ramp(.72,.99,weight));
      }
    }
  };
}
