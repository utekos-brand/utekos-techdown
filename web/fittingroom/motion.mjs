import * as T from 'three';
import {ProductTimeline} from '../timeline.mjs';
import {createBackLength} from '../back-length.mjs';
import {installZipperClearance} from '../zipper-clearance.mjs';
import {applyClothCreases} from '../studio/cloth-finish.js';
import {grading,rigidGroup,collar,wrist} from './grade.mjs';
import {accessories,trimHead,keepHands} from './figure.mjs';
import {seatHoodTab,hoodTab,hoodShell} from './garment.mjs';

export const limit=273;
export const endpoint=mode=>mode==='full'?1:limit;
export function poseAt(length){
  const lift=T.MathUtils.clamp((152-length)/49,0,1);
  const fold=T.MathUtils.clamp(103-length,0,23);
  // Hem height at the centre back of the Liten master: 0.225 in langform and 0.715
  // in parka (103 cm, scripts/calibrate_liten.py), i.e. collar - length/100 throughout.
  return {lift,fold,hem:T.MathUtils.lerp(.225,.715,lift)+fold/100};
}
export function motionGrade(base,size,pose){
  const scale=grading(base,size,'full',pose.hem);
  // Below the parka seam the additional fold is measured on the Liten
  // master. Grade that part proportionally, without claiming a factory A6.
  const length=T.MathUtils.lerp(size.full,size.parka,pose.lift)-pose.fold*size.parka/base.parka;
  const below=(scale.cuff-collar+length/100)/(wrist-pose.hem);
  const widths=[scale.chest,size.bottom/base.bottom,scale.hood,scale.shoulder];
  if(![...widths,below].every(n=>Number.isFinite(n)&&n>0))throw Error('Ugyldig mål i omstillingen.');
  return {widths,below,length};
}

// A single shared master is rendered once per viewport. Grade in garment space
// after the original morph targets and skeleton have moved the fabric and hands.
const vertexHeader=`
uniform mat3 roomRotation;
uniform vec3 roomOrigin;
uniform vec4 roomSize;
uniform vec2 roomHeight;
uniform vec3 roomY, bodyChest, bodyWaist, bodyHip;
uniform vec4 roomChest, roomWaist, roomHip;
uniform vec3 roomLiftC, roomLiftW, roomLiftH;
uniform float roomNeck, roomHips;
uniform vec3 roomPivot;
uniform vec3 badgeOffset;
vec3 roomGrade(vec3 p){
  float width=mix(roomSize.x,roomSize.y,clamp((1.045-p.y)/(1.045-roomHeight.x),0.,1.));
  p.xz*=width;
  p.y=roomNeck+max(p.y-1.745,0.)*roomSize.z
    +clamp(p.y-1.745,-.7,0.)*roomSize.w+min(p.y-1.045,0.)*roomHeight.y;
  return p;
}
vec3 roomSleeve(vec3 p){
  float drop=(roomNeck-p.y)/roomSize.w;
  float shift=mix(roomLiftC.z,roomLiftW.z,smoothstep(.24,.45,drop));
  shift=mix(shift,roomLiftH.z,smoothstep(.45,.64,drop));
  p.x+=sign(p.x)*shift*smoothstep(.05,.22,drop);
  return p;
}
vec3 roomProfile(vec3 p){
  float waist=smoothstep(roomY.z,roomY.y,p.y);
  float chest=smoothstep(roomY.y,roomY.x,p.y);
  float weight=1.-smoothstep(roomY.x,roomNeck-.04,p.y);
  vec4 shape=mix(mix(roomHip,roomWaist,waist),roomChest,chest);
  vec3 lift=mix(mix(roomLiftH,roomLiftW,waist),roomLiftC,chest);
  float blend=weight*smoothstep(roomY.z-.44,roomY.z-.04,p.y);
  // Broad vertical folds fade near the fastenings and under tension.
  float phi=atan(p.x,p.z+.00001);
  float fold=shape.w*sin(8.*phi+.8*sin(p.y*9.))*smoothstep(.03,.14,abs(p.x));
  vec2 normal=p.xz/max(length(p.xz),.001);
  p.y+=weight*mix(lift.y,lift.x,smoothstep(-.14,.14,p.z));
  vec2 spread=p.xz*(shape.xy-1.)+vec2(0.,shape.z)+normal*fold;
  // The shoulder cap joins the sleeve outside the torso cross section.
  float cap=smoothstep(.155,.23,abs(p.x))*(1.-smoothstep(.17,.26,roomNeck-p.y));
  spread.x=mix(spread.x,sign(p.x)*roomLiftC.z,cap);
  p.xz+=blend*spread;
  return p;
}
vec3 roomPerson(vec3 p){
  // Shape the visible base layer in rest space so the animated bend and
  // hand positions don't get magnified with the torso.
  vec3 shape=mix(bodyHip,bodyWaist,smoothstep(1.13,1.32,position.y));
  shape=mix(shape,bodyChest,smoothstep(1.32,1.53,position.y));
  shape=mix(vec3(roomHips,roomHips,0.),shape,smoothstep(.91,1.13,position.y));
  shape=mix(shape,vec3(1.,1.,0.),smoothstep(1.53,1.68,position.y));
  vec3 torso=vec3(p.x,(p.y-.380124)*roomNeck/1.364876,p.z);
  torso.xz+=position.xz*(shape.xy-1.)+vec2(0.,shape.z);
  return mix(torso,vec3(p.x,roomNeck+p.y-1.745,p.z),smoothstep(1.55,1.71,position.y));
}
`;
export function createDressing(){
  const uniforms={
    roomOrigin:{value:new T.Vector3()},
    roomRotation:{value:new T.Matrix3()},roomSize:{value:new T.Vector4()},roomHeight:{value:new T.Vector2()},
    bodyChest:{value:new T.Vector3()},bodyWaist:{value:new T.Vector3()},bodyHip:{value:new T.Vector3()},
    badgeOffset:{value:new T.Vector3()},
    roomNeck:{value:0},roomY:{value:new T.Vector3()},roomHips:{value:1},
    roomChest:{value:new T.Vector4()},roomWaist:{value:new T.Vector4()},roomHip:{value:new T.Vector4()},
    roomLiftC:{value:new T.Vector3()},roomLiftW:{value:new T.Vector3()},roomLiftH:{value:new T.Vector3()}
  };
  const pivots=new Map();
  const patched=new WeakSet();
  function prepare(model,animated){
    const grouped=new Map();
    model.traverse(mesh=>{
      if(!mesh.isMesh||patched.has(mesh.material))return;
      const name=animated?mesh.userData.name:mesh.name;
      const rigid=rigidGroup(name||'');
      const figure=name?.startsWith('Mannekeng');
      const sleeve=/^(02 |03 |Sleeve stitch)/.test(name);
      const kind=figure?'body':rigid||(sleeve?'sleeve':'cloth');
      const id=mesh.material.uuid+'-'+kind;
      if(grouped.has(id)){mesh.material=grouped.get(id);return;}
      // Materials can be shared between a rigid slider and flexible fabric.
      const material=mesh.material.clone();
      grouped.set(id,material);
      mesh.material=material;
      if(rigid&&!pivots.has(rigid))pivots.set(rigid,{value:new T.Vector3()});
      const transform=animated?'roomGrade(p)':'p';
      const deform=sleeve||rigid==='badge'?'roomSleeve':'roomProfile';
      let expression=deform+'('+transform+')';
      if(rigid)expression='p-roomPivot+'+deform+'('+(animated?'roomGrade(roomPivot)':'roomPivot')+')';
      if(animated&&rigid==='badge')expression='p-roomPivot+roomSleeve(roomGrade(roomPivot+badgeOffset))';
      if(figure)expression=`(abs(position.x)>.157 && position.y>.81 && position.y<1.22)
       ? roomSleeve(roomGrade(p)) : roomPerson(p)`;
      material.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms);
        shader.uniforms.roomPivot=pivots.get(rigid)||{value:new T.Vector3()};
        shader.vertexShader=vertexHeader+shader.vertexShader.replace('#include <project_vertex>',`
          vec3 p=transpose(roomRotation)*((modelMatrix*vec4(transformed,1.)).xyz-roomOrigin);
          vec3 dressed=${expression};
          vec4 mvPosition=viewMatrix*vec4(roomRotation*dressed+roomOrigin,1.);
          gl_Position=projectionMatrix*mvPosition;
        `);
        if(kind==='cloth'){
          // Correct the smooth lighting by the change of surface orientation,
          // keeping original normal maps, quilting and material finish.
          const varying='varying vec3 beforeFit;\n';
          shader.vertexShader=varying+shader.vertexShader.replace('vec3 dressed=',
            'beforeFit=mat3(viewMatrix)*roomRotation*p; vec3 dressed=');
          shader.fragmentShader=varying+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            vec3 oldFace=cross(dFdx(beforeFit),dFdy(beforeFit));
            vec3 newFace=cross(dFdx(vViewPosition),dFdy(vViewPosition));
            if(min(dot(oldFace,oldFace),dot(newFace,newFace))>1.e-18){
              normal=normalize(normal+0.8*(normalize(newFace)-normalize(oldFace)));
            }
          `);
        }
      };
      material.customProgramCacheKey=()=>String(animated)+expression;
      patched.add(material);
    });
    applyClothCreases(model);
  }
  const matrix=new T.Matrix4();
  function select(state,base,rig,bounds,angle,pose){
    const {neck}=bounds;
    const {hips}=state;
    uniforms.roomRotation.value.setFromMatrix4(matrix.makeRotationY(angle));
    uniforms.roomOrigin.value.copy(rig.group.position);
    uniforms.roomNeck.value=neck;
    uniforms.roomHips.value=T.MathUtils.clamp(hips/100,.84,1.18);
    const [c,w,h]=bounds.rings;
    // R12 base-layer envelope at the same three heights, in metres.
    uniforms.bodyChest.value.set(c.bx/.11,c.bz/.10,c.offset);
    uniforms.bodyWaist.value.set(w.bx/.125,w.bz/.095,w.offset);
    uniforms.bodyHip.value.set(h.bx/.15,h.bz/.11,h.offset);
    uniforms.roomY.value.set(c.y,w.y,h.y);
    uniforms.roomSize.value.w=rig.size.arm/base.arm;
    function setRing(r,shape,lift){
      shape.value.set(r.scaleX,r.scaleZ,r.center,r.fold);
      lift.value.set(r.front,r.back,r.arm);
    }
    setRing(c,uniforms.roomChest,uniforms.roomLiftC);
    setRing(w,uniforms.roomWaist,uniforms.roomLiftW);
    setRing(h,uniforms.roomHip,uniforms.roomLiftH);
    if(pose){
      const {widths,below,length}=motionGrade(base,rig.size,pose);
      uniforms.roomSize.value.fromArray(widths);
      uniforms.roomHeight.value.set(pose.hem,below);
      return length;
    }else{
      for(const [kind,point] of rig.anchors)pivots.get(kind)?.value.copy(point).addScaledVector(up,neck-collar);
    }
  }
  const up=new T.Vector3(0,1,0);
  return {prepare,select,pivots,badgeOffset:uniforms.badgeOffset.value};
}

// R12 moves the badge rigidly but skins the sleeve. Track one stitch in
// sleeve space so the three badge layers travel together during elbow bends.
export function sleeveAttachment(sleeve,badge){
  const v=new T.Vector3(),pivot=new T.Vector3();
  const vertex=i=>sleeve.getVertexPosition(i,v).applyMatrix4(sleeve.matrixWorld);
  const center=()=>pivot.copy(badge.point).applyMatrix4(badge.mesh.matrixWorld);
  center();
  let nearest=0,best=Infinity;
  for(let i=0;i<sleeve.geometry.attributes.position.count;i++){
    const d=vertex(i).distanceToSquared(pivot);
    if(d<best){nearest=i;best=d;}
  }
  if(!(best<.01**2))throw Error('Fant ikke festepunkt for armmerket.');
  const rest=vertex(nearest).clone().sub(pivot);
  return offset=>offset.copy(vertex(nearest)).sub(center()).sub(rest);
}

// Text for the wait while the motion master downloads. The file is already
// gzip, so the transfer size matches the bytes counted here closely enough.
export function waitText(received=0,total=0){
  if(!received)return 'Henter bevegelsen …';
  if(total)return 'Henter bevegelsen … '+Math.min(99,Math.round(100*received/total))+' %';
  return 'Henter bevegelsen … '+Math.round(received/1e6)+' MB';
}
export async function readMotion(url,loader,progress){
  const response=await fetch(url);
  if(!response.ok)throw Error('R12 svarte med HTTP '+response.status);
  let body=response.body;
  if(progress){
    const total=Number(response.headers.get('content-length'))||0;
    let received=0;
    body=body.pipeThrough(new TransformStream({transform(chunk,controller){
      received+=chunk.byteLength;
      progress(received,total);
      controller.enqueue(chunk);
    }}));
  }
  const data=await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return loader.parseAsync(data,'');
}
// Fetch ahead only where it costs the visitor nothing they asked to save.
export function mayPreload(connection=globalThis.navigator?.connection){
  return !connection?.saveData&&!/(^|-)[23]g$/.test(connection?.effectiveType??'');
}
export async function loadMotion(url,loader,dressing,progress){
  const {scene,animations}=await readMotion(url,loader,progress);
  return createMotion(scene,animations,dressing,true);
}
export function createMotion(model,animations,dressing,customer=false){
  const timeline=new ProductTimeline(model,animations);
  const back=createBackLength(model,timeline);
  if(!back)throw Error('Mangler ryggmål på R12.');
  if(timeline.duration<520/24-1e-6)throw Error('R12 mangler oppjustert modus.');
  const mount=new T.Group(),wear=accessories(),anchors=[];
  mount.add(model,wear.cap);
  if(!customer)mount.add(wear.boots);
  const align=installZipperClearance(model);
  let skin,head,sleeve;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.frustumCulled=false;
    const name=mesh.userData.name||'';
    if(/^02 .*Left/.test(name))sleeve=mesh;
    const kind=rigidGroup(name);
    if(kind&&/oval sleeve badge|Zipper slider/i.test(name)){
      mesh.geometry.computeBoundingBox();
      anchors.push({kind,mesh,point:mesh.geometry.boundingBox.getCenter(new T.Vector3())});
    }
    if(name.startsWith('Mannekeng')){
      const geo=mesh.geometry,p=geo.attributes.position;
      trimHead(geo);
      if(customer)keepHands(geo);
      let crown=0;
      for(let i=1;i<p.count;i++)if(p.getY(i)>p.getY(crown))crown=i;
      const origin=new T.Vector3().fromBufferAttribute(p,crown);
      head=()=>mesh.getVertexPosition(crown,new T.Vector3()).applyMatrix4(mesh.matrixWorld).sub(origin);
      const colors=new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
      const pants=new T.Color('#34393b'),shoe=new T.Color('#282b2a'),tee=new T.Color('#536b69'),indices=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i);
        if(y>1.745||(Math.abs(x)>.157&&y>.81&&y<1.22))indices.push(i);
        else (y<.50?shoe:y>1.15?tee:pants).toArray(colors.array,3*i);
      }
      geo.setAttribute('color',colors);
      mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
      let previous;
      skin=tone=>{
        if(previous===tone)return;
        const color=new T.Color(tone);
        for(const i of indices)color.toArray(colors.array,3*i);
        colors.needsUpdate=true;previous=tone;
      };
    }
  });
  if(!skin||!sleeve||anchors.length!==5)throw Error('Kontroller mannekeng og festepunkter i R12.');
  let tab,shell;
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(hoodTab(mesh.userData.name))tab=mesh;
    else if(hoodShell(mesh.userData.name))shell=mesh;
  });
  if(tab&&shell)seatHoodTab(tab.geometry,shell.geometry,tab.matrixWorld,shell.matrixWorld);
  timeline.seek(1/24);
  mount.updateMatrixWorld(true);
  const attach=sleeveAttachment(sleeve,anchors.find(a=>a.kind==='badge'));
  dressing.prepare(model,true);
  const headOffset=new T.Vector3();
  const bone=model.getObjectByName('head');
  const rest=bone.getWorldQuaternion(new T.Quaternion()).invert();
  return {mount,seek(frame,angle,tone){
    mount.position.set(0,0,0);
    mount.rotation.y=0;
    mount.updateMatrixWorld(true);
    timeline.seek(frame/24);
    align();
    mount.updateMatrixWorld(true);
    attach(dressing.badgeOffset);
    headOffset.copy(head());
    bone.getWorldQuaternion(wear.cap.quaternion).multiply(rest);
    for(const {kind,mesh,point} of anchors)dressing.pivots.get(kind).value.copy(point).applyMatrix4(mesh.matrixWorld);
    mount.rotation.y=angle;
    skin(tone);
    return poseAt(back.measure());
  },place(state,bounds,length){
    wear.dressHead(state);
    wear.place(state.height/100,T.MathUtils.clamp(state.hips/100,.84,1.18),bounds.neck/1.364876,bounds.neck-length/100);
    wear.cap.position.copy(headOffset);
    wear.cap.position.y+=state.height/100;
  }};
}
