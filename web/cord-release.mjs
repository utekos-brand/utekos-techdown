// Hånden legger snorløkken ned i bretten og slipper den (prosjekteier 22. desember 2026, liste 6 nr. 1:
// «Den bare slipper på en merkelig, slurvete måte»). Klippet i modellen (bilde 205–217) er for kort: hendene
// krysser hverandre, og snoren svinger som en stiv pinne gjennom stoffet. Her lages bevegelsen mellom de to stillingene:
// hånden bærer løkken inn over bretten, fingrene åpner seg, snoren faller, og først da går hendene til fronten.
// Ingen import: klassene hentes fra modellen, så modulen også kan legges inn i den bygde siden.
export const RELEASE = {carry:[0,.95], open:[.95,1.3], drop:1.06, leave:[1.38,2.7], end:2.7};
// Runde 6 («Løkken slippes jo veldig plutselig fortsatt, må legges rolig tilbake som et vanlig menneske hadde gjort»):
// etter et drag (calm) holder hånden løkken hele veien tilbake, senker den ned i bretten, åpner fingrene der og løfter hånden
// ut igjen før den går til hempen. Snoren blir gradvis slakk. Den eldre bevegelsen brukes baklengs, når løkken hentes ut.
export const CALM = {carry:[.15,1.85], open:[1.9,2.35], drop:2.1, lift:[2.25,3], leave:[2.65,4.1], end:4.1};
export function createCordRelease(model,timeline,calm=false,from=205,to=217) {
  const T0=calm?CALM:RELEASE;
  const nodes=[], bone={};
  let loop;
  model.traverse(n=>{
    if (n.isBone) bone[n.name]=n;
    if (n.isBone || n.isMesh) nodes.push(n);
    if (n.isMesh && /^Bottom drawcord loop/.test(n.userData.source_object ?? n.parent?.userData.source_object ?? '')) loop=n;
  });
  if (!loop?.isSkinnedMesh || !bone.hand_r || !bone.hand_l) return null;
  const Vec=loop.position.constructor, Quat=loop.quaternion.constructor;
  const smooth=(t,[a,b])=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*x*(x*(6*x-15)+10);};
  const snapshot=()=>nodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),w:n.morphTargetInfluences?.slice()}));
  const wp=n=>n.getWorldPosition(new Vec()), wq=n=>n.getWorldQuaternion(new Quat());
  const write=s=>nodes.forEach((n,i)=>{n.position.copy(s[i].p);n.quaternion.copy(s[i].q);s[i].w?.forEach((v,j)=>{n.morphTargetInfluences[j]=v;});});
  const loopPoints=()=>{
    model.updateMatrixWorld(true);
    return Array.from({length:loop.geometry.attributes.position.count},(_,i)=>loop.getVertexPosition(i,new Vec()).applyMatrix4(loop.matrixWorld));
  };
  const turnWorld=(n,r)=>{ // roterer leddet i verdensrommet
    const parent=wq(n.parent);n.quaternion.premultiply(parent.clone().invert().multiply(r).multiply(parent));n.updateMatrixWorld(true);
  };
  const fingers=side=>nodes.map((n,i)=>n.isBone && new RegExp('^(index|middle|ring|pinky|thumb)_.*_'+side+'$').test(n.name)?i:-1).filter(i=>i>=0);
  const rightFingers=fingers('r'), leftFingers=fingers('l');
  const rightArm=new Set(nodes.map((n,i)=>n.isBone && /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_r$/.test(n.name)?i:-1).filter(i=>i>=0));
  const leftArm=new Set(nodes.map((n,i)=>n.isBone && /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_l$/.test(n.name)?i:-1).filter(i=>i>=0));

  // Festene til stillingene: holder løkken (A), åpne fingre (O), hendene ved fronten (B).
  timeline.seek(161/24);const O=snapshot();
  timeline.seek(157/24);const N=snapshot();   // samme grep nær låsen; håndleddet og mansjetten ligger pent her
  timeline.seek(to/24);const B=snapshot(), loopB=loopPoints();
  timeline.seek(from/24);const A=snapshot(), loopA=loopPoints();
  const moving=nodes.map((_,i)=>i).filter(i=>A[i].p.distanceTo(B[i].p)>1e-6 || A[i].q.angleTo(B[i].q)>1e-5
    || A[i].w?.some((v,j)=>Math.abs(v-B[i].w[j])>1e-6) || rightArm.has(i) || leftArm.has(i));
  write(A);model.updateMatrixWorld(true);

  // Løkkens midtlinje fra låsen til tuppen, og hvert punkts plass rundt den.
  const count=18, lock=new Vec();
  for (let i=0;i<12;i++) lock.addScaledVector(loopA[i],1/12);
  const tip=loopA.reduce((a,b)=>b.distanceTo(lock)>a.distanceTo(lock)?b:a).clone();
  const axis=tip.clone().sub(lock), length2=axis.lengthSq();
  const along=loopA.map(p=>Math.min(1,Math.max(0,p.clone().sub(lock).dot(axis)/length2)));
  const line=Array.from({length:count},(_,k)=>{
    const u=k/(count-1), sum=new Vec();let total=0;
    loopA.forEach((p,i)=>{const w=Math.exp(-(((along[i]-u)/.05)**2));sum.addScaledVector(p.clone().addScaledVector(axis,u-along[i]),w);total+=w;});
    return total>1e-6?sum.multiplyScalar(1/total):lock.clone().addScaledVector(axis,u);
  });
  const at=(points,u,out)=>{const x=u*(count-1),k=Math.min(count-2,Math.floor(x));return out.copy(points[k]).lerp(points[k+1],x-k);};
  const tangent=(points,u,out)=>{const k=Math.min(count-2,Math.floor(u*(count-1)));
    return out.copy(points[Math.min(count-1,k+2)]).sub(points[Math.max(0,k-1)]).normalize();};
  const offsets=loopA.map((p,i)=>p.clone().sub(at(line,along[i],new Vec())));
  const tangents=along.map(u=>tangent(line,u,new Vec()));
  const rest=line.slice(1).map((p,k)=>p.distanceTo(line[k]));
  const held=bone.hand_r.worldToLocal(line[count-1].clone());

  // Hånden inn over bretten: to-leddet armløsning fra stillingen der den holder løkken.
  const solve=(side,goal,turn)=>{
    const upper=bone['upperarm_'+side],lower=bone['lowerarm_'+side],end=bone['hand_'+side];
    const S=wp(upper),E=wp(lower),W=wp(end),hand=turn.clone().multiply(wq(end));
    const a=S.distanceTo(E),b=E.distanceTo(W),dir=goal.clone().sub(S),d=Math.min(dir.length(),(a+b)*.999);dir.normalize();
    const pole=E.clone().sub(S);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const x=(a*a-b*b+d*d)/(2*d), elbow=S.clone().addScaledVector(dir,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)));
    const swing=new Quat().setFromUnitVectors(E.clone().sub(S).normalize(),elbow.clone().sub(S).normalize());
    for (const n of [upper,...['a','b','c'].map(k=>bone['upperarm_twist_'+k+'_'+side])]) if (n) turnWorld(n,swing);
    const E2=wp(lower);
    turnWorld(lower,new Quat().setFromUnitVectors(wp(end).sub(E2).normalize(),goal.clone().sub(E2).normalize()));
    end.quaternion.copy(wq(lower).invert().multiply(hand));end.updateMatrixWorld(true);
  };
  const place=(side,goal,turn)=>{solve(side,goal,turn);return snapshot();};
  const holdAt=(point,near,turn)=>{ // stillingen der tuppen av løkken er i punktet
    write(A);for (const i of rightArm) nodes[i].quaternion.slerpQuaternions(A[i].q,N[i].q,near);
    model.updateMatrixWorld(true);
    const reach=held.clone().applyQuaternion(turn.clone().multiply(wq(bone.hand_r)));
    return place('r',point.clone().sub(reach),turn);
  };
  const pitch=(z,y)=>new Quat().setFromAxisAngle(new Vec(0,0,1),z).premultiply(new Quat().setFromAxisAngle(new Vec(0,1,0),y));
  const lift=holdAt(new Vec(-.125,1.305,.215),.5,pitch(0,0));   // en liten bue opp og inn
  const over=holdAt(new Vec(-.075,1.24,.155),1,pitch(-.1,0)); // rett over bretten
  // På vei til fronten går hendene fra hverandre, så de ikke går gjennom hverandre når de snur.
  const apart=(side,from,goal)=>{
    write(A);for (const i of side==='r'?rightArm:leftArm) nodes[i].quaternion.slerpQuaternions(from[i].q,B[i].q,.5);
    model.updateMatrixWorld(true);return place(side,goal,new Quat());
  };
  // Rolig tilbake: løkkens tupp følger en myk bue inn over bretten og ned i den. Hånden bikker så fingrene peker ned.
  const way=[tip.clone(),new Vec(-.125,1.345,.235),new Vec(-.045,1.32,.16),new Vec(-.045,1.205,.15)], away=new Vec(-.1,1.3,.2);
  const bezier=(k,out)=>{const m=1-k;return out.set(0,0,0).addScaledVector(way[0],m*m*m).addScaledVector(way[1],3*m*m*k).addScaledVector(way[2],3*m*k*k).addScaledVector(way[3],k*k*k);};
  const carryTo=(k,out)=>{ // k: 0–1 inn, out: 0–1 hånden løftes ut igjen
    for (const i of rightArm) nodes[i].quaternion.slerpQuaternions(A[i].q,N[i].q,k);
    bone.upperarm_r.parent.updateMatrixWorld(true);
    const turn=pitch(-.35*k*(1-.6*out),0), goal=bezier(k,new Vec()).lerp(away,out);
    solve('r',goal.sub(held.clone().multiply(bone.hand_r.getWorldScale(new Vec())).applyQuaternion(turn.clone().multiply(wq(bone.hand_r)))),turn);
  };
  write(A);model.updateMatrixWorld(true);carryTo(1,1);const up=snapshot();
  const outR=apart('r',calm?up:over,new Vec(-.27,1.32,.25)), outL=apart('l',A,new Vec(.27,1.32,.25));
  write(A);model.updateMatrixWorld(true);
  // Egen snor uten skjelett mens den er løs.
  const Mesh=Object.getPrototypeOf(loop.constructor), geometry=loop.geometry.clone();
  geometry.morphAttributes={};geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');
  geometry.setAttribute('position',new geometry.index.constructor(new Float32Array(loopA.length*3),3));
  geometry.setAttribute('normal',new geometry.index.constructor(new Float32Array(loopA.length*3),3));
  const cord=new Mesh(geometry,loop.material);
  cord.frustumCulled=false;cord.matrixAutoUpdate=false;cord.visible=false;
  let scene=model;while (scene.parent) scene=scene.parent;
  scene.add(cord);
  let points, before, simulated, history=[], recorded=0;
  let blendFrom=null;
  function reset() {points=line.map(p=>p.clone());before=points.map(p=>p.clone());simulated=0;}
  const step=1/120, v=new Vec();
  function fall(free) {
    // En stram snor er litt strukket, så den blir ikke slapp før hånden har gått en centimeter.
    const slack=calm?smooth(simulated,[T0.carry[0],T0.carry[0]+.9]):0;
    for (let k=1;k<count;k++) {
      if (k===count-1 && !free) continue;
      v.copy(points[k]).sub(before[k]).multiplyScalar(.968);
      before[k].copy(points[k]);points[k].add(v);points[k].y-=9.81*step*step;
    }
    for (let n=0;n<(calm?70:24);n++) for (let k=0;k<count-1;k++) {
      const a=points[k],b=points[k+1],d=v.copy(b).sub(a).length();
      const wa=k===0?0:1, wb=k+1===count-1 && !free?0:1;
      if (!(wa+wb) || d<1e-9) continue;
      v.multiplyScalar((d-rest[k]*(1-.04*slack))/d/(wa+wb));a.addScaledVector(v,wa);b.addScaledVector(v,-wb);
    }
    // Bretten: snoren ligger mellom fôret og den oppbrettede kanten.
    for (let k=2;k<count;k++) {
      const p=points[k], depth=Math.min(1,Math.max(0,(1.19-p.y)/.02));
      if (depth>0) {const z=Math.min(.182,Math.max(.118,p.z));p.z+=(z-p.z)*depth*.5;}
    }
  }
  const q=new Quat(), Q=new Quat(), V=new Vec(), T=new Vec();
  const c1=new Quat(), c2=new Quat();
  const curve=(out,a,b,c,t)=>{c1.slerpQuaternions(a,b,t);c2.slerpQuaternions(b,c,t);out.slerpQuaternions(c1,c2,t);};
  function pose(t) {
    const go=smooth(t,T0.leave), carry=smooth(t,T0.carry);
    const open=smooth(t,T0.open), close=smooth(t,[T0.leave[0]+.35,T0.leave[1]]);
    const left=smooth(t,[T0.leave[0]+.12,T0.leave[1]]);
    for (const i of moving) {
      const n=nodes[i],a=A[i],b=B[i];
      if (rightArm.has(i)) {
        // A → løft → over bretten (en bue), deretter til fronten.
        if (calm) continue;
        q.slerpQuaternions(a.q,lift[i].q,carry);Q.slerpQuaternions(lift[i].q,over[i].q,carry);q.slerp(Q,carry);
        curve(n.quaternion,q,outR[i].q,b.q,go);
      } else if (leftArm.has(i)) calm ? n.quaternion.slerpQuaternions(a.q,outL[i].q,left) : curve(n.quaternion,a.q,outL[i].q,b.q,left);
      else {
        n.position.lerpVectors(a.p,b.p,go);n.quaternion.slerpQuaternions(a.q,b.q,go);
        a.w?.forEach((w,j)=>{n.morphTargetInfluences[j]=w+(b.w[j]-w)*go;});
      }
    }
    if (calm) { // resten av veien til hempen tar hand-hold.mjs
      model.updateMatrixWorld(true);carryTo(carry,smooth(t,T0.lift));
      if (go) for (const i of rightArm) nodes[i].quaternion.slerp(outR[i].q,go);
    }
    for (const i of rightFingers) nodes[i].quaternion.slerp(O[i].q,(!calm?.62:/^(index|thumb)/.test(nodes[i].name)?.45:.12)*open*(1-close));
    const ease=smooth(t,[T0.leave[0],T0.leave[0]+.35]);
    for (const i of leftFingers) nodes[i].quaternion.slerp(O[i].q,.5*ease*(1-close));
    model.updateMatrixWorld(true);
  }
  return {
    duration:T0.end, leave:T0.leave,
    start() {timeline.seek(from/24);write(A);reset();recorded=0;history=[];loop.visible=false;cord.visible=true;},
    // Etter at guiden har byttet steg midt i bevegelsen: snoren er fortsatt løs.
    resume() {loop.visible=false;cord.visible=true;},
    set(t) {
      // Snorens vei lagres første gang, så bevegelsen også kan spilles baklengs (hånden henter løkken ut av bretten).
      while (recorded+step<=t+1e-9) {
        recorded+=step;simulated=recorded;
        const free=simulated>=T0.drop;
        if (!free) {
          pose(simulated);bone.hand_r.localToWorld(points[count-1].copy(held));before[count-1].copy(points[count-1]);
        }
        fall(free);
        // Snoren går fra stram til slakk gradvis, ikke i det øyeblikket hånden begynner å flytte seg.
        const loose=calm?smooth(simulated,[T0.carry[0],T0.carry[0]+.8]):1;
        history.push(points.map((p,k)=>loose<1?points[0].clone().lerp(points[count-1],k/(count-1)).lerp(p,loose):p.clone()));
      }
      pose(t);
      const seen=history[Math.min(history.length,Math.round(t/step))-1] ?? line;
      seen.forEach((p,k)=>points[k].copy(p));
      const settle=smooth(t,[T0.leave[0]+.2,T0.end-.1]), position=geometry.attributes.position;
      offsets.forEach((offset,i)=>{
        at(points,along[i],V);tangent(points,along[i],T);
        V.add(v.copy(offset).applyQuaternion(q.setFromUnitVectors(tangents[i],T))).lerp(loopB[i],settle);
        position.setXYZ(i,V.x,V.y,V.z);
      });
      position.needsUpdate=true;geometry.computeVertexNormals();
    },
    // Mykt fra en annen stilling med samme plagg (bilde 303) til bilde 217, uten å spille klippet imellom.
    blend(frame,k) {
      if (blendFrom?.frame!==frame) {timeline.seek(frame/24);blendFrom={frame,pose:snapshot()};}
      nodes.forEach((n,i)=>{const a=blendFrom.pose[i],b=B[i];
        n.position.lerpVectors(a.p,b.p,k);n.quaternion.slerpQuaternions(a.q,b.q,k);
        a.w?.forEach((w,j)=>{n.morphTargetInfluences[j]=w+(b.w[j]-w)*k;});});
      model.updateMatrixWorld(true);
    },
    // Stillingen i klippet på nytt; tidslinjen skriver bare det som er endret siden sist.
    stop(frame=from) {write(frame===to?B:A);loop.visible=true;cord.visible=false;model.updateMatrixWorld(true);}
  };
}
