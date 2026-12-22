import {Quaternion, Vector3} from 'three';

// Modusendringene som sammenhengende film. Stegene (routes) kommer fra den publiserte forsiden (scripts/published_motion.mjs).
// Forsiden lar besøkende dra i sitt eget tempo og hopper over bevegelsen mellom to steg. I filmen spilles alt, aldri fortere enn
// klippets 24 bilder per sekund, og roligere der hendene ellers ville farte av sted.
export const FPS=24, LEAD=.5, TAIL=.8, BLEND=.6;
const HAND_SPEED=.85;   // m/s, en rolig armbevegelse
const RESTS=[1,273,345,346,392,400,520];

// Når hendene løftes til eller senkes fra glidelåsene mens fronten er lukket, går de i klippet rett gjennom stoffet. Forsiden
// hopper over disse bildene. I filmen svinges armene fram, akkurat så mye at fingrene går utenpå.
const REACH=[[1,13],[262,282],[339,345]];
const FRONT={x:.215,z:.17}, FINGER=.035;   // brystets halve bredde og dybde, og plass til fingrene, i meter
export const reaching=frame=>REACH.some(([a,b])=>frame>=a && frame<=b);
export function armSwing(shoulder,points) {
  const free=angle=>points.every(p=>{
    const y=p.y-shoulder.y, z=p.z-shoulder.z, x=Math.abs(p.x)/(FRONT.x+FINGER);
    return x>=1 || shoulder.z+z*Math.cos(angle)-y*Math.sin(angle)>=(FRONT.z+FINGER)*Math.sqrt(1-x*x);
  });
  let angle=0;
  while (angle<.6 && !free(angle)) angle+=.01;
  return angle;
}
// Jevner ut svingen over noen bilder uten at toppen blir lavere.
export function smoothSwing(list) {
  const at=(l,i)=>l[Math.min(l.length-1,Math.max(0,i))], near=[-2,-1,0,1,2];
  const wide=list.map((_,i)=>Math.max(...near.map(k=>at(list,i+k))));
  // Filmen begynner og slutter i klippets egen hvilestilling.
  return wide.map((_,i)=>near.reduce((sum,k)=>sum+at(wide,i+k)*(3-Math.abs(k)),0)/9*Math.min(1,i/3,(list.length-1-i)/3));
}

// Deler av filmen: {from,to} spilles av klippet, {from,to,blend:true} er en myk overgang mellom to stillinger.
export function filmParts(source) {
  // Bilde 0 og 1 er samme stilling. Fra jakke slippes kanten i bilde 303. Forsidens drag går videre til 205 og lukker og
  // åpner fronten på nytt underveis. Det er rettet i kilden på Macen, men ikke publisert, og hoppes over i filmen.
  const steps=source.map(s=>({...s,from:Math.max(1,s.from),to:s.part==='fold' && s.from===323?Math.max(303,s.to):Math.max(1,s.to)}));
  const down=steps[0].to<steps[0].from;
  const first=down?RESTS.find(f=>f>=steps[0].from):RESTS.findLast(f=>f<=steps[0].from);
  const last=steps.at(-1).to, end=down?RESTS.findLast(f=>f<=last):RESTS.find(f=>f>=last);
  const parts=[];
  let at=first;
  const play=to=>{if (to!==at) parts.push({from:at,to,seconds:Math.abs(to-at)/FPS});at=to;};
  for (const step of steps) {
    if (Math.abs(step.from-at)>FPS) {
      // Jakke → langform: gå rett til åpen front i parkaslengde.
      const to=step.part==='bottom' && step.from===205?217:step.from;
      parts.push({from:at,to,blend:true,seconds:BLEND});at=to;
    }
    play(step.from);play(step.to);
  }
  play(end);
  // Deler som følger rett etter hverandre i samme retning, er én bevegelse.
  return parts.reduce((list,p)=>{
    const q=list.at(-1);
    if (q && !q.blend && !p.blend && Math.sign(q.to-q.from)===Math.sign(p.to-p.from)) {q.to=p.to;q.seconds+=p.seconds;}
    else list.push({...p});
    return list;
  },[]);
}

// Tidspunktet for hvert bilde i filmen. distances: hvor langt hendene flytter seg (m) fra hvert bilde til det neste.
// Roligere partier går mykt over i hverandre, så farten aldri rykker.
export function filmTimes(steps,distances,speed=HAND_SPEED) {
  const own=distances.map((d,i)=>Math.max(steps[i],d/speed)), at=i=>own[Math.min(own.length-1,Math.max(0,i))];
  const wide=own.map((_,i)=>Math.max(...[-3,-2,-1,0,1,2,3].map(k=>at(i+k))));
  const times=[LEAD];
  own.forEach((_,i)=>{
    let sum=0, total=0;
    for (let k=-3;k<=3;k++) {const w=4-Math.abs(k);sum+=w*wide[Math.min(own.length-1,Math.max(0,i+k))];total+=w;}
    // Bevegelsen starter og stopper mykt.
    const edge=Math.min(i,own.length-1-i);
    times.push(times.at(-1)+sum/total*(1+Math.max(0,1-edge/5)));
  });
  return times;
}

// Deler filmen i bilder: hvilken del, og hvor langt i den.
export function filmFrames(parts) {
  const frames=[{part:parts[0],u:0}], steps=[];
  for (const part of parts) {
    const n=Math.max(1,Math.round(part.seconds*FPS));
    for (let i=1;i<=n;i++) {frames.push({part,u:i/n});steps.push(part.seconds/n);}
  }
  return {frames,steps};
}

export function filmAt({frames,times},seconds) {
  const last=times.length-1;
  if (seconds<=times[0]) return {...frames[0],index:0};
  if (seconds>=times[last]) return {...frames[last],index:last};
  let low=0, high=last;
  while (high-low>1) {const mid=(low+high)>>1;if (times[mid]<=seconds) low=mid;else high=mid;}
  const next=frames[high], from=frames[low].part===next.part?frames[low].u:0;
  const k=(seconds-times[low])/(times[high]-times[low]);
  return {part:next.part,u:from+(next.u-from)*k,index:low+k};
}

export function createModeFilm(model,timeline,routes) {
  const routeOf=new Map(routes.map(r=>[r.name,r])), films=new Map();
  const nodes=[];
  model.traverse(n=>{nodes.push(n);});
  const read=n=>({p:n.position.clone(),q:n.quaternion.clone(),w:n.morphTargetInfluences?.slice()});
  const poses=new Map();
  let applied=[];
  function clear() {
    for (const [n,s] of applied) {n.position.copy(s.p);n.quaternion.copy(s.q);s.w?.forEach((v,i)=>{n.morphTargetInfluences[i]=v;});}
    applied=[];
  }
  const ends=part=>{
    const key=part.from+'-'+part.to;
    if (!poses.has(key)) {
      timeline.seek(part.from/FPS);const a=nodes.map(read);
      timeline.seek(part.to/FPS);const b=nodes.map(read);
      poses.set(key,nodes.map((node,i)=>({node,a:a[i],b:b[i]})).filter(({a,b})=>
        !a.p.equals(b.p) || !a.q.equals(b.q) || a.w?.some((v,j)=>v!==b.w[j])));
    }
    return poses.get(key);
  };
  function pose({part,u}) {
    clear();
    if (!part.blend) {const frame=part.from+(part.to-part.from)*u;timeline.seek(frame/FPS);return frame;}
    const list=ends(part), k=u*u*u*(u*(6*u-15)+10);
    timeline.seek(part.to/FPS);
    applied=list.map(({node})=>[node,read(node)]);
    for (const {node,a,b} of list) {
      node.position.lerpVectors(a.p,b.p,k);node.quaternion.slerpQuaternions(a.q,b.q,k);
      a.w?.forEach((v,i)=>{node.morphTargetInfluences[i]=v+(b.w[i]-v)*k;});
    }
    return part.to;
  }
  const find=name=>model.getObjectByName(name), world=n=>{n.updateWorldMatrix(true,false);return new Vector3().setFromMatrixPosition(n.matrixWorld);};
  const arms=['l','r'].map(side=>({upper:find('upperarm_'+side),
    // Ermet følger tre vribein ved siden av overarmen. De dreies likt om samme skulder.
    bones:['upperarm','upperarm_twist_a','upperarm_twist_b','upperarm_twist_c'].map(n=>find(n+'_'+side)).filter(Boolean),
    points:['hand','index_03','middle_03','pinky_03','thumb_03'].map(n=>find(n+'_'+side)).filter(Boolean)})).filter(a=>a.upper);
  // Dreier overarmene framover om skuldrene, i modellens egne akser.
  function swing(angles) {
    arms.forEach(({upper,bones},i)=>{
      if (!angles[i]) return;
      const turn=upper.parent.getWorldQuaternion(new Quaternion()).invert().multiply(model.getWorldQuaternion(new Quaternion()));
      const forward=new Quaternion().setFromAxisAngle(new Vector3(1,0,0).applyQuaternion(turn),-angles[i]);
      for (const bone of bones) {
        if (!applied.some(([n])=>n===bone)) applied.push([bone,read(bone)]);
        bone.quaternion.premultiply(forward);
      }
    });
  }
  // Hvor langt hver arm må svinges fram i hvert bilde av filmen.
  function swings(frames) {
    const place=n=>model.worldToLocal(world(n)), places=f=>{pose(f);return arms.map(a=>a.points.map(place));};
    const rests=new Map();
    const need=frames.map(f=>{
      const frame=f.part.from+(f.part.to-f.part.from)*f.u;
      if (f.part.blend || !reaching(frame)) return arms.map(()=>0);
      const rest=RESTS.reduce((a,b)=>Math.abs(b-frame)<Math.abs(a-frame)?b:a);
      if (!rests.has(rest)) rests.set(rest,places({part:{from:rest,to:rest},u:0}));
      return places(f).map((points,i)=>{
        // Hengende armer skal henge som før.
        const moved=Math.max(0,...points.map((p,k)=>p.distanceTo(rests.get(rest)[i][k])));
        // Oppe ved kragen holder hendene i glidelåsene og skal bli der.
        const low=Math.min(1,Math.max(0,(1.5-points[0].y)/.15));
        return armSwing(place(arms[i].upper),points)*Math.min(1,moved/.05)*low;
      });
    });
    return arms.map((_,i)=>smoothSwing(need.map(n=>n[i])));
  }
  const tracked=['hand_l','hand_r','head'].map(find).filter(Boolean);
  function film(name) {
    if (!films.has(name)) {
      const {frames,steps}=filmFrames(filmParts(routeOf.get(name).steps)), time=timeline.time;
      const places=frames.map(f=>{pose(f);return tracked.map(world);});
      const reach=swings(frames);
      clear();timeline.seek(time);
      const distances=steps.map((_,i)=>Math.max(0,...places[i+1].map((p,k)=>p.distanceTo(places[i][k]))));
      const times=filmTimes(steps,distances);
      films.set(name,{frames,times,reach,length:times.at(-1)+TAIL});
    }
    return films.get(name);
  }
  return {
    clear,
    length:name=>film(name).length,
    // Stiller modellen til et tidspunkt i filmen og returnerer bildet i klippet.
    set(name,seconds) {
      const f=film(name), at=filmAt(f,seconds), low=Math.floor(at.index), k=at.index-low;
      const frame=pose(at);
      swing(f.reach.map(r=>r[low]+(k?(r[low+1]-r[low])*k:0)));
      return frame;
    }
  };
}
