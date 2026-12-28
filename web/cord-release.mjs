// Hånden legger snorløkken ned i bretten og slipper den der (prosjekteier 22. desember 2026, liste 6 nr. 1:
// «Den bare slipper på en merkelig, slurvete måte», og runde 6: «må legges rolig tilbake som et vanlig menneske hadde gjort»).
// Klippet i modellen (bilde 205–217) er for kort: hendene krysser hverandre, og snoren svinger som en stiv pinne gjennom stoffet.
// Her lages bevegelsen mellom de to stillingene. Målt 27. desember 2026 slapp hånden løkken ved kanten av bretten, og enden
// falt 25 cm. Nå lar hånden løkken gli gjennom fingrene mens den går tilbake mot låsen, så løkken henger fra fingrene. Den
// senkes ned i bretten, foran linningen, og henger alt på plass når fingrene åpner seg. Først da går hendene til fronten.
// Den samme bevegelsen spilles baklengs når løkken hentes ut: fingrene tar løkken ved låsen og glir ut langs den til enden.
// Fra jakke kommer hendene rett fra nederkanten (prosjekteier 28. desember 2026: «en merkelig bevegelse med armene rundt 5 sek,
// like etter å ha sluppet ned»). Før gikk de 27 cm ut til hver side og inn igjen. Nå går venstre hånd rett til låsen og høyre
// rett inn over bretten (direct), en tredel opp til der den ellers løftes (rise), og derfra ned etter løkken.
// Ingen import: klassene hentes fra modellen, så modulen også kan legges inn i den bygde siden.
export const CALM = {carry:[.15,1.75], lower:[1.6,2.9], open:[2.9,3.35], drop:3.1, lift:[3.25,3.9], leave:[3.6,5], end:5, rise:.35};
export function createCordRelease(model,timeline,from=205,to=217) {
  const T0=CALM;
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
  const count=24, lock=new Vec();
  for (let i=0;i<12;i++) lock.addScaledVector(loopA[i],1/12);
  const tip=loopA.reduce((a,b)=>b.distanceTo(lock)>a.distanceTo(lock)?b:a).clone();
  const axis=tip.clone().sub(lock), length2=axis.lengthSq();
  const along=loopA.map(p=>Math.min(1,Math.max(0,p.clone().sub(lock).dot(axis)/length2)));
  const middle=shape=>Array.from({length:count},(_,k)=>{
    const u=k/(count-1), sum=new Vec();let total=0;
    shape.forEach((p,i)=>{const w=Math.exp(-(((along[i]-u)/.05)**2));sum.addScaledVector(shape===loopA?p.clone().addScaledVector(axis,u-along[i]):p,w);total+=w;});
    return total>1e-6?sum.multiplyScalar(1/total):lock.clone().addScaledVector(axis,u);
  });
  const line=middle(loopA), hanging=middle(loopB); // stram i hånden, og hengende i ro nede i bretten
  const rest=line.slice(1).map((p,k)=>p.distanceTo(line[k]));
  const reach=[0];for (const r of rest) reach.push(reach.at(-1)+r);
  const full=reach.at(-1), shrink=hanging.slice(1).reduce((sum,p,k)=>sum+p.distanceTo(hanging[k]),0)/full;
  const held=bone.hand_r.worldToLocal(line[count-1].clone());
  // Snoren regnes som en rett kjede fra låsen. Det lille den avviker fra løkken i klippet, tones ut det første halve sekundet,
  // så ingenting flytter seg i det snoren blir løs.
  const out=line[count-1].clone().sub(line[0]).normalize(), start=reach.map(r=>line[0].clone().addScaledVector(out,r));
  const bow=line.map((p,k)=>p.clone().sub(start[k]));
  const lerp=(list,x,target)=>{const k=Math.min(count-2,Math.floor(x));return target.copy(list[k]).lerp(list[k+1],x-k);};
  const tangent=(points,u,target)=>{const k=Math.min(count-2,Math.floor(u*(count-1)));
    return target.copy(points[Math.min(count-1,k+2)]).sub(points[Math.max(0,k-1)]).normalize();};
  const offsets=loopA.map((p,i)=>p.clone().sub(lerp(line,along[i]*(count-1),new Vec())));
  const tangents=along.map(u=>tangent(start,u,new Vec()));

  // Hånden inn over bretten: to-leddet armløsning fra stillingen der den holder løkken. lift svinger albuen rundt aksen
  // fra skulderen til håndleddet.
  const solve=(side,goal,turn,lift=0)=>{
    const upper=bone['upperarm_'+side],lower=bone['lowerarm_'+side],end=bone['hand_'+side];
    const S=wp(upper),E=wp(lower),W=wp(end),hand=turn.clone().multiply(wq(end));
    const a=S.distanceTo(E),b=E.distanceTo(W),dir=goal.clone().sub(S),d=Math.min(dir.length(),(a+b)*.999);dir.normalize();
    const pole=E.clone().sub(S);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    if (lift) pole.applyQuaternion(new Quat().setFromAxisAngle(dir,lift));
    const x=(a*a-b*b+d*d)/(2*d), elbow=S.clone().addScaledVector(dir,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)));
    const swing=new Quat().setFromUnitVectors(E.clone().sub(S).normalize(),elbow.clone().sub(S).normalize());
    for (const n of [upper,...['a','b','c'].map(k=>bone['upperarm_twist_'+k+'_'+side])]) if (n) turnWorld(n,swing);
    const E2=wp(lower);
    turnWorld(lower,new Quat().setFromUnitVectors(wp(end).sub(E2).normalize(),goal.clone().sub(E2).normalize()));
    end.quaternion.copy(wq(lower).invert().multiply(hand));end.updateMatrixWorld(true);
  };
  const place=(side,goal,turn)=>{solve(side,goal,turn);return snapshot();};
  // På vei til fronten går hendene fra hverandre, så de ikke går gjennom hverandre når de snur.
  const apart=(side,from,goal)=>{
    write(A);for (const i of side==='r'?rightArm:leftArm) nodes[i].quaternion.slerpQuaternions(from[i].q,B[i].q,.5);
    model.updateMatrixWorld(true);return place(side,goal,new Quat());
  };
  // Grepet følger en myk bue fra der løkken er dratt ut, til rett over bretten (above), og senkes så ned i åpningen (inside).
  // Venstre hånd holder låsen, så høyre hånd går ned fire centimeter til høyre for den, med fingrene like foran linningen.
  const rim=hanging[0].y, inside=lerp(hanging,.07*(count-1),new Vec()).add(new Vec(-.036,-.002,.012)), above=inside.clone().add(new Vec(-.008,.14,.022));
  const way=[tip.clone(),new Vec(-.13,tip.y+.04,tip.z-.015),new Vec(-.075,above.y+.045,above.z+.04),above], away=new Vec(-.1,1.3,.2);
  const bezier=(k,target)=>{const m=1-k;return target.set(0,0,0).addScaledVector(way[0],m*m*m).addScaledVector(way[1],3*m*m*k).addScaledVector(way[2],3*m*k*k).addScaledVector(way[3],k*k*k);};
  // Over bretten peker fingrene ned og litt inn mot kroppen, med håndleddet over åpningen, og albuen løftes fram.
  // Da går verken underarmen eller mansjetten gjennom jakkekanten eller bretten.
  const into=new Vec(.3,-.85,-.4).normalize(), still=new Quat(), grip=new Vec(), reachOut=new Vec(), scale=new Vec();
  const carryTo=(t,rise=1)=>{ // høyre arm til tidspunktet t: inn over bretten, ned i åpningen og ut igjen
    const k=smooth(t,T0.carry), down=smooth(t,T0.lower), up=rise*smooth(t,T0.lift), aim=k*(1-up);
    for (const i of rightArm) nodes[i].quaternion.slerpQuaternions(A[i].q,N[i].q,k);
    bone.upperarm_r.parent.updateMatrixWorld(true);
    reachOut.copy(held).multiply(bone.hand_r.getWorldScale(scale)).applyQuaternion(wq(bone.hand_r));
    const turn=still.clone().slerp(new Quat().setFromUnitVectors(grip.copy(reachOut).normalize(),into),aim);
    solve('r',bezier(k,grip).lerp(inside,down).lerp(away,up).sub(reachOut.applyQuaternion(turn)),turn,-.7*aim);
  };
  write(A);model.updateMatrixWorld(true);carryTo(T0.lift[1]);const lifted=snapshot();
  const outR=apart('r',lifted,new Vec(-.27,1.32,.25)), outL=apart('l',A,new Vec(.27,1.32,.25));
  write(A);model.updateMatrixWorld(true);
  // Rett fra nederkanten: venstre hånd ved låsen og høyre over bretten, mens løkken henger i ro nede i bretten.
  const loopAt=nodes.indexOf(loop);
  pose(T0.lift[1],true);const near=snapshot();near[loopAt].w=B[loopAt].w;
  write(near);const loopNear=loopPoints(), nearZ=wp(bone.hand_r).z;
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
  const points=start.map(p=>p.clone()), late=start.map(()=>line[count-1].clone()), pin=line[count-1].clone(), history=[];
  let slid=full, recorded=0;
  let blendFrom=null;
  const step=1/120, v=new Vec();
  // Flytter p til avstanden length fra q, i retningen den alt ligger.
  const put=(p,q,length)=>{const d=v.copy(p).sub(q).length();return d>1e-9?p.copy(q).addScaledVector(v,length/d):p.copy(q).setY(q.y-length);};
  // Der løkken henger i ro nede i bretten, inntil linningen, i høyden y.
  const wall=y=>{
    let k=0;while (k<count-2 && hanging[k+1].y>y) k++;
    const a=hanging[k], b=hanging[k+1];
    return a.z+(b.z-a.z)*Math.min(1,Math.max(0,(a.y-y)/(a.y-b.y || 1)));
  };
  // Hånden beveger seg rolig, så snoren henger i ro hele veien: nesten stram mellom låsen og fingrene, og rett ned fra
  // fingrene. Den nederste delen følger hånden litt etter. Ingenting svinger eller spretter.
  function hang(t) {
    bone.hand_r.localToWorld(pin.copy(held));
    const slack=1+.03*smooth(t,[T0.carry[0],T0.carry[0]+.7]), short=1-(1-shrink)*smooth(t,[T0.carry[0],T0.lower[1]]);
    const far=pin.distanceTo(points[0]);
    // Snoren glir gjennom fingrene mot låsen, aldri helt inn, og ikke tilbake uten at den må.
    slid=Math.min(full*short,Math.max(far,Math.min(slid,Math.max(.03,far*slack))));
    let seg=0;while (seg<count-2 && reach[seg+1]*short<slid) seg++;
    const part=Math.min(1,Math.max(0,(slid-reach[seg]*short)/(rest[seg]*short)));
    const sag=Math.sqrt(Math.max(0,.375*far*(slid-far)));
    for (let k=1;k<count;k++) {
      const p=points[k], below=reach[k]*short-slid;
      if (below<=0) {
        const f=reach[k]*short/slid;
        p.copy(points[0]).lerp(pin,f).y-=sag*4*f*(1-f);late[k].copy(pin);
        continue;
      }
      late[k].lerp(pin,1-Math.exp(-step/(.04+.5*below)));
      p.set(late[k].x,pin.y-below,late[k].z);
      // Nede i bretten henger løkken like foran linningen, der den også henger i ro.
      const depth=Math.min(1,Math.max(0,(rim-p.y)/.03)), z=wall(p.y);
      p.z+=(Math.min(z+.012,Math.max(z,p.z))-p.z)*depth;
      put(p,k===seg+1?pin:points[k-1],(k===seg+1?(1-part)*rest[seg]:rest[k-1])*short);
    }
    return {points:points.map(p=>p.clone()),pin:pin.clone(),at:seg+part};
  }
  const first={points:start,pin:line[count-1],at:count};
  const q=new Quat(), V=new Vec(), T=new Vec(), bend=new Vec();
  // Punktet u (0 ved låsen, 1 i enden) på snoren, som bøyer seg over fingrene.
  const along2=(seen,u)=>{
    const x=u*(count-1), k=Math.min(count-2,Math.floor(x)), part=seen.at-k;
    if (part<=0 || part>=1) return lerp(seen.points,x,V);
    return x-k<part?V.copy(seen.points[k]).lerp(seen.pin,(x-k)/part):V.copy(seen.pin).lerp(seen.points[k+1],(x-k-part)/(1-part));
  };
  function pose(t,direct) { // direct: hendene går ikke ut til fronten, de kommer rett fra nederkanten
    const go=direct?0:smooth(t,T0.leave);
    const open=smooth(t,T0.open), close=direct?0:smooth(t,[T0.leave[0]+.35,T0.leave[1]]);
    const left=direct?0:smooth(t,[T0.leave[0]+.12,T0.leave[1]]);
    for (const i of moving) {
      const n=nodes[i],a=A[i],b=B[i];
      if (rightArm.has(i)) continue;
      if (leftArm.has(i)) n.quaternion.slerpQuaternions(a.q,outL[i].q,left);
      else {
        n.position.lerpVectors(a.p,b.p,go);n.quaternion.slerpQuaternions(a.q,b.q,go);
        a.w?.forEach((w,j)=>{n.morphTargetInfluences[j]=w+(b.w[j]-w)*go;});
      }
    }
    // Resten av veien til hempen tar hand-hold.mjs.
    model.updateMatrixWorld(true);carryTo(t,direct?T0.rise:1);
    if (go) for (const i of rightArm) nodes[i].quaternion.slerp(outR[i].q,go);
    for (const i of rightFingers) nodes[i].quaternion.slerp(O[i].q,(/^(index|thumb)/.test(nodes[i].name)?.45:.12)*open*(1-close));
    const ease=smooth(t,[T0.leave[0],T0.leave[0]+.35]);
    for (const i of leftFingers) nodes[i].quaternion.slerp(O[i].q,.5*ease*(1-close));
    model.updateMatrixWorld(true);
  }
  return {
    duration:T0.end, leave:T0.leave, reach:T0.lift[1],
    // Snorens vei er den samme hver gang, så den regnes ut én gang og brukes begge veier.
    start() {timeline.seek(from/24);write(A);loop.visible=false;cord.visible=true;},
    // Etter at guiden har byttet steg midt i bevegelsen: snoren er fortsatt løs.
    resume() {loop.visible=false;cord.visible=true;},
    set(t,direct) {
      // Lagres første gang, så bevegelsen også kan spilles baklengs (hånden henter løkken ut).
      while (recorded+step<=Math.min(t,T0.drop)+1e-9) {recorded+=step;pose(recorded);history.push(hang(recorded));}
      pose(t,direct);
      const seen=history[Math.min(history.length,Math.round(Math.min(t,T0.drop)/step))-1] ?? first;
      // Løkken henger alt nede i bretten når fingrene åpner seg, og legger seg det siste stykket til ro.
      const settle=smooth(t,[T0.drop-.1,T0.drop+.6]), fade=1-smooth(t,[0,.6]), position=geometry.attributes.position;
      offsets.forEach((offset,i)=>{
        along2(seen,along[i]).addScaledVector(lerp(bow,along[i]*(count-1),bend),fade);tangent(seen.points,along[i],T);
        V.add(v.copy(offset).applyQuaternion(q.setFromUnitVectors(tangents[i],T))).lerp((direct?loopNear:loopB)[i],settle);
        position.setXYZ(i,V.x,V.y,V.z);
      });
      position.needsUpdate=true;geometry.computeVertexNormals();
    },
    // Mykt fra bildet der hendene slipper nederkanten (303) til at venstre hånd holder låsen og høyre står over bretten.
    // grip stiller hendene der de holder kanten, så armene går rett derfra. Derfra hentes løkken ut med set(t,true) fra reach.
    blend(frame,k,grip) {
      if (blendFrom?.frame!==frame) {
        timeline.seek(frame/24);grip?.();model.updateMatrixWorld(true);blendFrom={frame,pose:snapshot(),z:wp(bone.hand_r).z};
      }
      nodes.forEach((n,i)=>{const a=blendFrom.pose[i],b=near[i];
        n.position.lerpVectors(a.p,b.p,k);n.quaternion.slerpQuaternions(a.q,b.q,k);
        a.w?.forEach((w,j)=>{n.morphTargetInfluences[j]=w+(b.w[j]-w)*k;});});
      model.updateMatrixWorld(true);
      // Høyre hånd står nede i bretten når den slipper kanten. Den løftes rett opp og kommer først fram når den er over
      // kanten på bretten; ellers går håndbaken ut gjennom stoffet på veien.
      const wrist=wp(bone.hand_r);wrist.z=blendFrom.z+(nearZ-blendFrom.z)*smooth(k,[.55,1]);
      solve('r',wrist,still);model.updateMatrixWorld(true);
    },
    // Stillingen i klippet på nytt; tidslinjen skriver bare det som er endret siden sist.
    stop(frame=from) {write(frame===to?B:A);loop.visible=true;cord.visible=false;model.updateMatrixWorld(true);}
  };
}
