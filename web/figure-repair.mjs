// Retter to feil i den eksporterte modellen når siden lastes (prosjekteier 22. desember 2026, liste 6 nr. 7 og 8). Alt regnes ut i
// hvilestillingen; skjelettet flytter resultatet, så det koster ingenting per bilde. Ingen import: klassene hentes fra modellen.
// 1. «Dukken har hakkete rygg»: sidene av kroppen er klippet bort langs trekantene og tettet med en vifte som følger den hakkete kanten.
//    Viften og de nærmeste radene legges glatt mellom huden rundt.
// 2. «Enden på ermene er ødelagt»: ermet sluttet 2–6 mm utenfor mansjetten, mansjetten stakk ut gjennom ermet når håndleddet bøyes, og
//    tråden i sømmen lå igjen i luften etter at ermet ble samlet inn. Ermet er nå sydd til mansjetten, og trådene ligger på stoffet.
let Vector3, Attribute;
const smooth=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v);};

function weld({position}) {
  const first=new Map();
  return Array.from({length:position.count},(_,i)=>{
    const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*1e5)).join();
    if (!first.has(key)) first.set(key,i);
    return first.get(key);
  });
}
function links(index,same) {
  const near=new Map(), join=(a,b)=>(near.get(a) ?? near.set(a,new Set()).get(a)).add(b);
  for (let i=0;i<index.count;i+=3) for (let k=0;k<3;k++) {
    const a=same[index.getX(i+k)], b=same[index.getX(i+(k+1)%3)];
    if (a!==b) {join(a,b);join(b,a);}
  }
  return new Map([...near].map(([v,set])=>[v,[...set]]));
}
const read=(attribute,i)=>Array.from({length:attribute.itemSize},(_,k)=>attribute.getComponent(i,k));
// Vekten per bein for et punkt, og tilbake til de fire største.
function boneWeights({skinIndex,skinWeight},i) {
  const out=new Map();
  for (let k=0;k<4;k++) {const w=skinWeight.getComponent(i,k), b=skinIndex.getComponent(i,k);if (w>0) out.set(b,(out.get(b) ?? 0)+w);}
  return out;
}
function setWeights({skinIndex,skinWeight},i,weights) {
  const top=[...weights].filter(([,w])=>w>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4), sum=top.reduce((s,[,w])=>s+w,0);
  for (let k=0;k<4;k++) {skinIndex.setComponent(i,k,top[k]?.[0] ?? 0);skinWeight.setComponent(i,k,top[k] ? top[k][1]/sum : 0);}
}
function blend(...parts) {
  const out=new Map();
  for (const [weights,share] of parts) for (const [b,w] of weights) out.set(b,(out.get(b) ?? 0)+w*share);
  return out;
}
// Nye normaler for punktene i touched, beregnet av alle flatene rundt og like på begge sider av en teksturskjøt.
function shade({position,normal},index,same,touched) {
  const sum=new Map([...touched].map(v=>[v,new Vector3()])), p=[0,1,2].map(()=>new Vector3()), n=new Vector3(), e=new Vector3();
  for (let i=0;i<index.count;i+=3) {
    const ids=[0,1,2].map(k=>same[index.getX(i+k)]);
    if (!ids.some(v=>sum.has(v))) continue;
    ids.forEach((v,k)=>p[k].fromBufferAttribute(position,v));
    n.subVectors(p[1],p[0]).cross(e.subVectors(p[2],p[0]));
    for (const v of ids) sum.get(v)?.add(n);
  }
  for (let i=0;i<position.count;i++) {const s=sum.get(same[i]);if (s?.lengthSq()) {s.normalize();normal.setXYZ(i,s.x,s.y,s.z);}}
  normal.needsUpdate=true;
}
// Løser min Σ|L^power x|² for de frie punktene med konjugerte gradienter; naboene utenfor ligger fast.
function relax(rows,free,values,enough=1e-16) {
  const id=new Map([...free].map((v,i)=>[v,i])), n=id.size, size=values.values().next().value.length;
  const terms=rows.map(([v,near])=>[[v,1],...near.map(b=>[b,-1/near.length])]);
  const own=terms.map(t=>t.filter(([v])=>id.has(v)).map(([v,c])=>[id.get(v),c]));
  // Leddene ligger på rad i flate lister: dette kjøres mange ganger mens siden åpnes.
  const start=new Uint32Array(own.length+1), spot=[], share=[];
  own.forEach((row,j)=>{for (const [i,c] of row) {spot.push(i);share.push(c);}start[j+1]=spot.length;});
  const at=Uint32Array.from(spot), by=Float64Array.from(share), y=new Float64Array(n);
  const apply=x=>{
    y.fill(0);
    for (let j=0;j<own.length;j++) {
      let s=0;for (let k=start[j];k<start[j+1];k++) s+=by[k]*x[at[k]];
      for (let k=start[j];k<start[j+1];k++) y[at[k]]+=by[k]*s;
    }
    return y;
  };
  const dot=(a,b)=>{let s=0;for (let i=0;i<n;i++) s+=a[i]*b[i];return s;};
  const out=new Map([...free].map(v=>[v,new Array(size)]));
  for (let k=0;k<size;k++) {
    const x=Float64Array.from([...free],v=>values.get(v)[k]), r=new Float64Array(n);
    terms.forEach((row,j)=>{let s=0;for (const [v,c] of row) s+=c*values.get(v)[k];for (const [i,c] of own[j]) r[i]-=c*s;});
    let p=r.slice(), rr=dot(r,r);
    for (let round=0;round<400 && rr>enough;round++) {
      const q=apply(p), a=rr/dot(p,q);
      for (let i=0;i<n;i++) {x[i]+=a*p[i];r[i]-=a*q[i];}
      const next=dot(r,r);for (let i=0;i<n;i++) p[i]=r[i]+next/rr*p[i];rr=next;
    }
    for (const [v,i] of id) out.get(v)[k]=x[i];
  }
  return out;
}

const WIDER=3; // så mange rader av den opprinnelige huden rundt den hakkete kanten legges også glatt
export function smoothSides(mesh) {
  const g=mesh.geometry=mesh.geometry.clone(), a=g.attributes, same=weld(a), near=links(g.index,same);
  const hubs=[...near].filter(([,n])=>n.length>50).map(([v])=>v);
  if (hubs.length!==2) return false;
  const touched=new Set();
  for (const hub of hubs) {
    const count=near.get(hub).length, free=new Set([hub]), step=from=>{
      const out=new Set();for (const v of from) for (const b of near.get(v)) if (!free.has(b)) out.add(b);return out;
    };
    let layer=step(free);
    while (layer.size===count) {for (const v of layer) free.add(v);layer=step(layer);} // viften og kanten den sitter i
    for (let k=0;k<WIDER;k++) {for (const v of layer) free.add(v);layer=step(layer);}
    const rim=[...layer], rows=[...free,...rim].map(v=>[v,near.get(v)]), all=new Set(rows.flatMap(([v,n])=>[v,...n]));
    const place=relax(rows,free,new Map([...all].map(v=>[v,read(a.position,v)])));
    const bones=[...new Set([...all].flatMap(v=>[...boneWeights(a,v)].filter(([,w])=>w>.01).map(([b])=>b)))];
    const share=relax(rows.slice(0,free.size),free,new Map([...all].map(v=>{const w=boneWeights(a,v);return [v,bones.map(b=>w.get(b) ?? 0)];})),1e-7);
    for (let i=0;i<same.length;i++) if (free.has(same[i])) {
      a.position.setXYZ(i,...place.get(same[i]));
      setWeights(a,i,new Map(bones.map((b,k)=>[b,Math.max(0,share.get(same[i])[k])])));
    }
    for (const v of [...free,...rim]) touched.add(v);
  }
  shade(a,g.index,same,touched);
  return true;
}

// Hendene vris opptil 150° om underarmen. Modellen tar hele vridningen i håndleddet, så mansjetten snøres sammen og revner. To ekstra bein
// fordeler den langs underarmen, slik en ekte underarm gjør. De regner seg ut fra håndens stilling hver gang skjelettet oppdateres.
export function shareTwist(skeleton,side) {
  const bone=name=>skeleton.bones.findIndex(b=>b.name===name+'_'+side), h=bone('hand'), l=bone('lowerarm');
  if (h<0 || l<0) return null;
  const hand=skeleton.bones[h], lower=skeleton.bones[l], Matrix=lower.matrix.constructor, Quaternion=lower.quaternion.constructor;
  const local=new Matrix().multiplyMatrices(skeleton.boneInverses[l],skeleton.boneInverses[h].clone().invert());
  const place=new Vector3(), rest=new Quaternion(), size=new Vector3();local.decompose(place,rest,size);rest.invert();
  const axis=place.clone().normalize(), turn=new Quaternion();
  const extra=[1/3,2/3].map((share,k)=>{
    const b=new lower.constructor();b.name=`forearm_twist_${k+1}_${side}`;b.position.copy(place);
    const pose=()=>{
      turn.copy(hand.quaternion).multiply(rest);
      let angle=2*Math.atan2(turn.x*axis.x+turn.y*axis.y+turn.z*axis.z,turn.w);
      if (angle>Math.PI) angle-=2*Math.PI;else if (angle<-Math.PI) angle+=2*Math.PI;
      b.position.copy(hand.position);b.quaternion.setFromAxisAngle(axis,angle*share);
    };
    for (const name of ['updateMatrixWorld','updateWorldMatrix']) {const update=b[name];b[name]=function(...args) {pose();update.apply(this,args);};}
    lower.add(b);return b;
  });
  const inverse=new Matrix().makeTranslation(-place.x,-place.y,-place.z).multiply(skeleton.boneInverses[l]);
  const wider=new skeleton.constructor([...skeleton.bones,...extra],[...skeleton.boneInverses.map(m=>m.clone()),inverse.clone(),inverse.clone()]);
  const [t1,t2]=[wider.bones.length-2,wider.bones.length-1];
  const wrist=new Vector3().setFromMatrixPosition(skeleton.boneInverses[h].clone().invert());
  const up=new Vector3().setFromMatrixPosition(skeleton.boneInverses[l].clone().invert()).sub(wrist), length=up.length();up.normalize();
  const p=new Vector3();
  const bind=mesh=>{
    if (!mesh.skeleton.bones.every((b,i)=>b===wider.bones[i])) return false;
    const a=mesh.geometry.attributes;
    for (let i=0;i<a.position.count;i++) {
      const weights=boneWeights(a,i), whole=(weights.get(l) ?? 0)+(weights.get(h) ?? 0);
      if (whole<1e-4) continue;
      const far=p.fromBufferAttribute(a.position,i).applyMatrix4(mesh.bindMatrix).sub(wrist).dot(up);
      if (far<-.02) continue;
      // 0 ved midten av underarmen, to tredeler ved håndleddet og hele vridningen i hånden.
      const part=far>.012 ? 2*(1-Math.min(1,(far-.012)/(length*.7))) : 2+1-smooth(-.02,.012,far);
      const line=[l,t1,t2,h], k=Math.min(2,Math.floor(part)), add=(b,w)=>weights.set(b,(weights.get(b) ?? 0)+w);
      weights.delete(l);weights.delete(h);add(line[k],whole*(1-part+k));add(line[k+1],whole*(part-k));
      setWeights(a,i,weights);
    }
    mesh.bind(wider,mesh.bindMatrix);
    return true;
  };
  return {bind,skeleton:wider};
}

const TURN=64; // retninger rundt armen
const REACH=.045; // så langt opp ermet trekkes inn mot mansjetten
const LAP=.002; // mansjetten ligger så langt innenfor ermet der den går opp i det
const BITE=.0012; // ermekanten går så langt inn i mansjetten, så det ikke blir en glipe
const angle=(x,z)=>Math.atan2(z,x)/(2*Math.PI)*TURN;
// Verdien i en ring av TURN tall, med glatt overgang mellom dem.
const around=(ring,t)=>{t=(t%TURN+TURN)%TURN;const i=Math.floor(t);return ring[i]+(ring[(i+1)%TURN]-ring[i])*(t-i);};
function soften(ring,times) {
  for (let k=0;k<times;k++) ring=ring.map((v,i)=>(ring[(i+TURN-1)%TURN]+2*v+ring[(i+1)%TURN])/4);
  return ring;
}
// Snitter flaten med vannrette plan: for hver retning gis punktet lengst ut i høyden level(t), med vekter fra trekanten.
function section(mesh,centre,level,turns) {
  const g=mesh.geometry, {position}=g.attributes, index=g.index, out=new Array(turns).fill(null);
  const heights=Array.from({length:turns},(_,t)=>level(t*TURN/turns)), low=Math.min(...heights), high=Math.max(...heights);
  for (let i=0;i<index.count;i+=3) {
    const v=[0,1,2].map(k=>index.getX(i+k)), y=v.map(b=>position.getY(b));
    if (Math.max(...y)<low || Math.min(...y)>high) continue;
    const x=v.map(b=>position.getX(b)-centre.x), z=v.map(b=>position.getZ(b)-centre.z);
    let t=x.map((_,k)=>angle(x[k],z[k])*turns/TURN);t=t.map(q=>q-Math.round((q-t[0])/turns)*turns);
    for (let k=Math.floor(Math.min(...t));k<=Math.ceil(Math.max(...t));k++) {
      const turn=(k%turns+turns)%turns, dx=Math.cos(k/turns*2*Math.PI), dz=Math.sin(k/turns*2*Math.PI);
      // Punktet på trekanten der tverretningen er null og høyden er riktig.
      const s=x.map((_,j)=>-x[j]*dz+z[j]*dx), h=y.map(q=>q-heights[turn]);
      const c=[s[1]*h[2]-s[2]*h[1],s[2]*h[0]-s[0]*h[2],s[0]*h[1]-s[1]*h[0]], sum=c[0]+c[1]+c[2];
      if (Math.abs(sum)<1e-16) continue;
      const w=c.map(q=>q/sum);if (w.some(q=>q<-1e-5)) continue;
      const r=w.reduce((q,b,j)=>q+b*(x[j]*dx+z[j]*dz),0);
      if (r>0 && (!out[turn] || r>out[turn].r)) out[turn]={r,v,w};
    }
  }
  return out;
}
function fill(ring,pick) {
  const known=ring.map((q,i)=>q && [i,pick(q)]).filter(Boolean), n=ring.length;
  if (!known.length) return null;
  return ring.map((q,i)=>q ? pick(q) : known.reduce((best,k)=>{const d=Math.min((k[0]-i+n)%n,(i-k[0]+n)%n);return d<best[0] ? [d,k[1]] : best;},[n])[1]);
}

export function sewSleeve(sleeve,cuff,seams,twist,side) {
  const g=sleeve.geometry=sleeve.geometry.clone(), c=cuff.geometry=cuff.geometry.clone(), a=g.attributes, b=c.attributes;
  const same=weld(a), cuffSame=weld(b);
  const use=new Map();
  for (let i=0;i<g.index.count;i+=3) for (let k=0;k<3;k++) {
    const p=same[g.index.getX(i+k)], q=same[g.index.getX(i+(k+1)%3)], key=p<q ? p+'_'+q : q+'_'+p;
    if (p!==q) use.set(key,(use.get(key) ?? 0)+1);
  }
  const rim=new Set([...use].filter(([,n])=>n===1).flatMap(([key])=>key.split('_').map(Number)));
  if (rim.size<16) return false;
  const centre=new Vector3(), p=new Vector3();
  for (const v of rim) centre.add(p.fromBufferAttribute(a.position,v));
  centre.divideScalar(rim.size);
  const ring=[...rim].map(v=>{p.fromBufferAttribute(a.position,v).sub(centre);return {t:angle(p.x,p.z),y:p.y+centre.y,r:Math.hypot(p.x,p.z)};}).sort((q,s)=>q.t-s.t);
  const along=key=>Array.from({length:TURN},(_,t)=>{
    if (t>TURN/2) t-=TURN;
    let k=ring.findIndex(q=>q.t>=t);const hi=ring[k<0 ? 0 : k], lo=ring[k<=0 ? ring.length-1 : k-1];
    const span=((hi.t-lo.t)%TURN+TURN)%TURN || 1;return lo[key]+(hi[key]-lo[key])*(((t-lo.t)%TURN+TURN)%TURN)/span;
  });
  const edge=soften(along('y'),6), wide=along('r');
  // Mansjettens utside like under ermekanten er sømlinjen.
  const cut=fill(section(cuff,centre,t=>around(edge,t)-.003,TURN),q=>q);
  if (!cut) return false;
  const tight=soften(cut.map(q=>q.r),2);

  const moved=new Set();
  for (let i=0;i<a.position.count;i++) {
    const x=a.position.getX(i)-centre.x, z=a.position.getZ(i)-centre.z, t=angle(x,z), up=a.position.getY(i)-around(edge,t);
    if (up>REACH) continue;
    const k=1-smooth(0,REACH,up), r=Math.hypot(x,z), to=r-(around(wide,t)-around(tight,t)+BITE)*k;
    a.position.setX(i,centre.x+x*to/r);a.position.setZ(i,centre.z+z*to/r);
    if (rim.has(same[i])) a.position.setY(i,around(edge,t));
    moved.add(same[i]);
  }
  shade(a,g.index,same,moved);
  const inner=new Set();
  for (let i=0;i<b.position.count;i++) {
    const x=b.position.getX(i)-centre.x, z=b.position.getZ(i)-centre.z, t=angle(x,z), up=b.position.getY(i)-around(edge,t);
    if (up<.0015) continue;
    // Over sømmen ligger mansjetten innenfor ermet.
    const r=Math.hypot(x,z), tuck=smooth(.0015,.007,up), to=Math.min(r,r+(around(tight,t)-LAP-Math.max(r,around(tight,t)-LAP))*tuck);
    b.position.setX(i,centre.x+x*to/r);b.position.setZ(i,centre.z+z*to/r);
    inner.add(cuffSame[i]);
  }
  shade(b,c.index,cuffSame,inner);
  mendCuff(cuff,centre,side);
  twist.bind(sleeve);twist.bind(cuff);
  for (const seam of seams) {seam.bind(sleeve.skeleton,sleeve.bindMatrix);laySeam(sleeve,seam,centre,edge);}
  return true;
}

const TORN=[265,355].map(v=>v/360*TURN); // her er håndenden av mansjetten revet: på lillefingersiden, speilvendt på høyre arm
const HIGH=.034; // og så langt opp
const THICK=.0012;
// Legger den revne delen av mansjetten som en jevn bue mellom det hele stoffet på hver side, i samme avstand fra kanten.
function mendCuff(cuff,centre,side) {
  const c=cuff.geometry, {position,normal}=c.attributes, same=weld(c.attributes);
  const [from,to]=side==='l' ? TORN : [TURN/2-TORN[1]+TURN,TURN/2-TORN[0]+TURN], span=to-from;
  const low=new Array(TURN).fill(Infinity), spots=[];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i)-centre.x, z=position.getZ(i)-centre.z, y=position.getY(i), t=angle(x,z), k=(Math.round(t)+TURN)%TURN;
    low[k]=Math.min(low[k],y);spots.push({i,x,z,y,t});
  }
  // Der stoffet har få punkter, treffer noen retninger bare et punkt lenger opp. De får høyden til kanten ved siden av.
  const old=soften(fill(low.map((y,t)=>y<Math.min(...[-3,-2,-1,1,2,3].map(d=>low[(t+d+TURN)%TURN]))+.004 ? y : null),y=>y),1);
  // Kubisk bue med samme helling som stoffet utenfor i begge ender.
  const bridge=(ring,t)=>{
    const at=q=>around(ring,q), u=(t-from)/span, a=at(from), b=at(to), da=(a-at(from-3))/3*span, db=(at(to+3)-b)/3*span;
    return (2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*da+(3*u*u-2*u**3)*b+(u**3-u*u)*db;
  };
  const within=t=>{t=((t-from)%TURN+TURN)%TURN;return t<=span ? from+t : null;};
  const edge=old.map((y,t)=>{const q=within(t);return q===null ? y : bridge(old,q);});
  const rings=new Map(), ring=up=>{
    const key=Math.round(up*1000);
    if (!rings.has(key)) rings.set(key,fill(section(cuff,centre,t=>around(edge,t)+Math.max(.5,key)/1000,TURN),q=>q.r));
    return rings.get(key);
  };
  const touched=new Set(), moves=[];
  for (const {i,x,z,y,t} of spots) {
    const q=within(t);if (q===null) continue;
    const up=Math.max(0,y-around(old,t)), k=1-smooth(HIGH-.01,HIGH,up);if (!k) continue;
    const r=Math.hypot(x,z), out=normal.getX(i)*x+normal.getZ(i)*z>0, height=y+(around(edge,t)-around(old,t))*(1-smooth(0,HIGH,up));
    const goal=ring(height-around(edge,t));if (!goal) return;
    moves.push([i,x/r,z/r,r+(bridge(goal,q)-(out ? 0 : THICK)-r)*k,height]);touched.add(same[i]);
  }
  for (const [i,x,z,r,y] of moves) position.setXYZ(i,centre.x+x*r,y,centre.z+z*r);
  shade(c.attributes,c.index,same,touched);
}

const SIDES=5, TURNS=128, THREAD=.00055, FINE=.0003; // FINE: trådene oppe på ermet skal bare så vidt synes i sømmen
// Tråden følger sin egen, glattede linje rundt ermet og legges oppå stoffet, med stoffets vekter.
function laySeam(sleeve,seam,armEnd,edge) {
  const {position}=seam.geometry.attributes, box=new Vector3(), p=new Vector3(), list=[];
  for (let i=0;i<position.count;i++) box.add(p.fromBufferAttribute(position,i));
  box.divideScalar(position.count);
  const last=Math.abs(box.y-armEnd.y)<.02, centre=last ? armEnd : box, thread=last ? THREAD : FINE;
  let sum=new Array(TURN).fill(0), n=new Array(TURN).fill(0);
  for (let i=0;i<position.count;i++) {
    const t=(Math.round(angle(position.getX(i)-centre.x,position.getZ(i)-centre.z))+TURN)%TURN;sum[t]+=position.getY(i);n[t]++;
  }
  const line=last ? edge.map(y=>y+.004) : soften(fill(sum.map((s,t)=>n[t] ? s/n[t] : null),q=>q),30);
  const hits=fill(section(sleeve,centre,t=>around(line,t),TURNS),q=>q);
  if (!hits) return;
  const cloth=sleeve.geometry.attributes, at=[], out={p:[],n:[],j:[],w:[],i:[]};
  hits.forEach(hit=>{
    const q=new Vector3(), normal=new Vector3();
    hit.v.forEach((v,k)=>{q.addScaledVector(p.fromBufferAttribute(cloth.position,v),hit.w[k]);normal.addScaledVector(p.fromBufferAttribute(cloth.normal,v),hit.w[k]);});
    if (normal.x*(q.x-centre.x)+normal.z*(q.z-centre.z)<0) normal.negate();
    at.push({q,normal:normal.normalize(),weights:blend(...hit.v.map((v,k)=>[boneWeights(cloth,v),Math.max(0,hit.w[k])]))});
  });
  const along=new Vector3(), side=new Vector3(), dir=new Vector3();
  at.forEach(({q,normal,weights},t)=>{
    along.subVectors(at[(t+1)%TURNS].q,at[(t+TURNS-1)%TURNS].q).normalize();side.crossVectors(along,normal).normalize();
    const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4), all=top.reduce((s,[,w])=>s+w,0);
    for (let k=0;k<SIDES;k++) {
      const u=k/SIDES*2*Math.PI;dir.copy(normal).multiplyScalar(Math.cos(u)).addScaledVector(side,Math.sin(u));
      out.p.push(...p.copy(q).addScaledVector(normal,thread*(last ? .35 : 0)).addScaledVector(dir,thread).toArray());out.n.push(...dir.toArray());
      for (let j=0;j<4;j++) {out.j.push(top[j]?.[0] ?? 0);out.w.push(top[j] ? top[j][1]/all : 0);}
      const b=t*SIDES, c=(t+1)%TURNS*SIDES, l=(k+1)%SIDES;
      out.i.push(b+k,b+l,c+k,b+l,c+l,c+k);
    }
  });
  const g=seam.geometry=seam.geometry.clone();
  for (const name of Object.keys(g.attributes)) g.deleteAttribute(name);
  g.setAttribute('position',new Attribute(new Float32Array(out.p),3));g.setAttribute('normal',new Attribute(new Float32Array(out.n),3));
  g.setAttribute('skinIndex',new Attribute(new Uint16Array(out.j),4));g.setAttribute('skinWeight',new Attribute(new Float32Array(out.w),4));
  g.setIndex(out.i);g.computeBoundingSphere();g.computeBoundingBox();
}

export function repairFigure(scene) {
  const all=[];scene.traverse(o=>{if (o.isSkinnedMesh) all.push(o);});
  if (!all.length) return {sides:false,sleeves:0};
  Vector3=scene.position.constructor;Attribute=all[0].geometry.index.constructor;
  const find=pattern=>all.filter(o=>pattern.test(o.name));
  const done={sides:false,sleeves:0}, [figure]=all.filter(o=>o.material.name.startsWith('Mannekeng'));
  if (figure) done.sides=smoothSides(figure);
  let skeleton=null;
  for (const [arm,side] of [['Left','l'],['Right','r']]) {
    const [sleeve]=find(new RegExp(`${arm}.*quilted_sleeve`)), [cuff]=find(new RegExp(`${arm}.*cuff_with`));
    if (!sleeve || !cuff) continue;
    const twist=shareTwist(skeleton ?? sleeve.skeleton,side);
    if (!twist) continue;
    skeleton=twist.skeleton;
    if (sewSleeve(sleeve,cuff,find(new RegExp(`^Sleeve_stitch_${arm}`)),twist,side)) done.sleeves++;
    if (figure) {if (!done.sides) figure.geometry=figure.geometry.clone();twist.bind(figure);}
  }
  return done;
}
