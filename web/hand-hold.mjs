// Hendene holder i det som dras (prosjekteier 22. desember 2026: «Den holder jo i ingenting når den skal løfte opp»).
// I klippet er hendene 11–24 cm unna hempene så snart glidelåsen er på vei ned eller opp. Her føres hånden til
// gripepunktet med en to-leddet armløsning oppå klippet. Vekten går fra 0 (klippet) til 1 (holder), så hånden
// kan gå fram og slippe uten hopp. Ingen import: klassene hentes fra modellen (modulen legges i den bygde siden).
export function createHandHold(model,timeline,anchors,align=()=>{}) {
  const bone={}, meshes=[];
  model.traverse(n=>{if (n.isBone) bone[n.name]=n;if (n.isMesh) meshes.push(n);});
  if (!bone.hand_r || !bone.hand_l || !bone.lowerarm_r) return null;
  const Vec=bone.hand_r.position.constructor, Quat=bone.hand_r.quaternion.constructor;
  const wp=n=>n.getWorldPosition(new Vec()), wq=n=>n.getWorldQuaternion(new Quat());
  // Livssnoren holdes øverst ved låsen; enden av løkken henger lenger ned enn armen når.
  const lock=anchors.raise[0], tip=anchors.waist[0], cord=out=>lock(out).lerp(tip(new Vec()),.35);
  const arm={}, fingers={};
  for (const s of ['r','l']) {
    arm[s]=['upperarm','upperarm_twist_a','upperarm_twist_b','upperarm_twist_c','lowerarm','lowerarm_twist_a','lowerarm_twist_b','lowerarm_twist_c','hand']
      .map(k=>bone[k+'_'+s]).filter(Boolean);
    fingers[s]=Object.values(bone).filter(n=>new RegExp('^(index|middle|ring|pinky|thumb)_.*_'+s+'$').test(n.name));
  }
  const all=s=>[...arm[s],...fingers[s]];
  const read=s=>all(s).map(n=>n.quaternion.clone());
  const at=frame=>{timeline.seek(frame/24);model.updateMatrixWorld(true);align();}; // align plasserer hempene langs glidelåsen
  const pinch=s=>wp(bone['index_03_'+s]).lerp(wp(bone['thumb_03_'+s]),.5);
  const time=timeline.time, ref={};
  for (const [name,frame] of [['collar',13],['hip',49],['belly',303],['chest',313]]) {
    at(frame);ref[name]={r:read('r'),l:read('l')};
  }
  at(13);
  const pull={l:anchors.zip[1](new Vec()),r:anchors.zip[0](new Vec())};
  const held={zip:{},fold:{},waist:{},raise:{}};
  for (const s of ['r','l']) held.zip[s]=bone['hand_'+s].worldToLocal(pull[s].clone());
  at(303);
  for (const s of ['r','l']) held.fold[s]=bone['hand_'+s].worldToLocal(pinch(s));
  // Sidesnoren og snorlåsen holdes av høyre hånd, med klippets egen håndstilling.
  for (const [part,frame] of [['waist',367],['raise',420]]) {at(frame);held[part].r=bone.hand_r.worldToLocal(pinch('r'));}
  // Nederkanten 7 cm til hver side for midten: samme punkter på stoffet hele veien.
  const edge={};
  const point=new Vec();
  for (const [s,x] of [['r',-.07],['l',.07]]) {
    let best=-Infinity,mesh,index;
    model.traverse(node=>{
      if (node.userData.source_object!=='Hem lining | open underside') return;
      node.traverse(m=>{
        if (!m.isMesh) return;
        for (let i=0;i<m.geometry.attributes.position.count;i++) {
          m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);
          const value=point.z+point.y-6*Math.abs(point.x-x);
          if (value>best) {best=value;mesh=m;index=i;}
        }
      });
    });
    if (mesh) edge[s]=out=>mesh.getVertexPosition(index,out).applyMatrix4(mesh.matrixWorld);
  }
  timeline.seek(time);model.updateMatrixWorld(true);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const parts={
    zip:{target:s=>anchors.zip[s==='l'?1:0](new Vec()),low:'hip',high:'collar',range:[1.07,1.73]},
    fold:{target:s=>edge[s](new Vec()),low:'belly',high:'chest',range:[1.15,1.5]},
    waist:{target:()=>cord(new Vec())},
    raise:{target:()=>anchors.raise[0](new Vec())}
  };
  const turnWorld=(n,r)=>{const q=wq(n.parent);n.quaternion.premultiply(q.clone().invert().multiply(r).multiply(q));n.updateMatrixWorld(true);};
  function reach(s,part) {
    const {target,low,high,range}=parts[part], goal=target(s);
    const u=range ? clamp((goal.y-range[0])/(range[1]-range[0])) : 0;
    if (range) all(s).forEach((n,i)=>n.quaternion.slerpQuaternions(ref[low][s][i],ref[high][s][i],u));
    const upper=bone['upperarm_'+s], lower=bone['lowerarm_'+s], hand=bone['hand_'+s];
    upper.parent.updateMatrixWorld(true);
    const turn=wq(hand);
    goal.sub(held[part][s].clone().applyQuaternion(turn));
    const S=wp(upper),E=wp(lower),W=wp(hand),a=S.distanceTo(E),b=E.distanceTo(W);
    const dir=goal.clone().sub(S), d=Math.min(dir.length(),(a+b)*.998);dir.normalize();
    const pole=E.clone().sub(S);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const x=(a*a-b*b+d*d)/(2*d), elbow=S.clone().addScaledVector(dir,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)));
    const swing=new Quat().setFromUnitVectors(E.clone().sub(S).normalize(),elbow.clone().sub(S).normalize());
    for (const n of arm[s]) if (n.name.startsWith('upperarm')) turnWorld(n,swing);
    const E2=wp(lower);
    turnWorld(lower,new Quat().setFromUnitVectors(wp(hand).sub(E2).normalize(),S.clone().addScaledVector(dir,d).sub(E2).normalize()));
    hand.quaternion.copy(wq(lower).invert().multiply(turn));hand.updateMatrixWorld(true);
  }
  let saved=null;
  return {
    cord,
    // Midt mellom hendene på nederkanten: der ringen står.
    edge:edge.r && edge.l ? out=>edge.r(out).lerp(edge.l(new Vec()),.5) : null,
    // Etter at noe annet har satt armene helt på nytt.
    forget() {saved=null;},
    clear() {if (saved) for (const s of ['r','l']) all(s).forEach((n,i)=>n.quaternion.copy(saved[s][i]));saved=null;},
    // weights: {zip:0–1, fold:0–1}. Kalles rett etter at klippet er satt til bildet.
    set(weights) {
      const list=Object.entries(weights).filter(([part,w])=>parts[part] && w>0);
      if (!list.length) return;
      model.updateMatrixWorld(true);
      saved={r:read('r'),l:read('l')};
      for (const s of ['r','l']) {
        let mix=saved[s];
        for (const [part,w] of list) {
          if (!held[part][s]) continue;
          all(s).forEach((n,i)=>n.quaternion.copy(saved[s][i]));bone['upperarm_'+s].parent.updateMatrixWorld(true);
          reach(s,part);
          mix=all(s).map((n,i)=>mix[i].clone().slerp(n.quaternion,w));
        }
        all(s).forEach((n,i)=>n.quaternion.copy(mix[i]));
      }
      model.updateMatrixWorld(true);
    },
    // Avstand fra det hånden holder med til gripepunktet (m), til kontroll.
    gap(part) {return ['r','l'].filter(s=>held[part][s]).map(s=>bone['hand_'+s].localToWorld(held[part][s].clone()).distanceTo(parts[part].target(s)));}
  };
}
