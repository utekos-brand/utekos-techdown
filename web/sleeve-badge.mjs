// Armmerket er sydd på ermet (prosjekteier 22. desember 2026: «Patchen ligger i løse luften»). I modellen har merket sin egen
// bevegelse, som ikke treffer når armen føres et annet sted enn i klippet. Her følger det stoffet under seg i stedet:
// ermepunktene rundt merket gir plass og retning i hvert bilde. Ingen import: klassene hentes fra modellen.
export function createSleeveBadge(model) {
  let sleeve;const parts=[];
  model.traverse(n=>{
    const name=n.userData.source_object ?? '';
    if (!n.isMesh) return;
    if (n.isSkinnedMesh && /badge arm quilted sleeve/.test(name)) sleeve=n;
    if (!n.isSkinnedMesh && /^(07 \||Badge sewn edge)/.test(name)) parts.push(n);
  });
  if (!sleeve || !parts.length) return () => {};
  const Vec=sleeve.position.constructor, Matrix=sleeve.matrixWorld.constructor;
  model.updateMatrixWorld(true);
  const corners=parts.flatMap(n=>{
    const a=n.geometry.attributes.position;
    return Array.from({length:Math.ceil(a.count/9)},(_,i)=>new Vec().fromBufferAttribute(a,i*9).applyMatrix4(n.matrixWorld));
  });
  const middle=corners.reduce((s,p)=>s.add(p),new Vec()).multiplyScalar(1/corners.length);
  const radius=Math.max(...corners.map(p=>p.distanceTo(middle)));
  const at=(i,out)=>sleeve.getVertexPosition(i,out).applyMatrix4(sleeve.matrixWorld);
  const patch=[];
  for (let i=0;i<sleeve.geometry.attributes.position.count;i++) {const p=at(i,new Vec());if (p.distanceTo(middle)<radius*1.15) patch.push({i,p,now:new Vec()});}
  if (patch.length<12) return () => {};
  const centre=patch.reduce((s,{p})=>s.add(p),new Vec()).multiplyScalar(1/patch.length);
  const up=new Vec(0,1,0), side=new Vec(0,0,1);
  for (const v of patch) {v.p.sub(centre);v.u=v.p.dot(up);v.s=v.p.dot(side);}
  const c=new Vec(), x=new Vec(), y=new Vec(), z=new Vec(), t=new Vec();
  const frame=(read,out)=>{
    c.set(0,0,0);y.set(0,0,0);z.set(0,0,0);
    for (const v of patch) c.add(read(v));
    c.multiplyScalar(1/patch.length);
    for (const v of patch) {t.copy(read(v)).sub(c);y.addScaledVector(t,v.u);z.addScaledVector(t,v.s);}
    y.normalize();z.addScaledVector(y,-z.dot(y)).normalize();x.crossVectors(y,z);
    return out.makeBasis(x,y,z).setPosition(c);
  };
  const inverse=frame(v=>v.p.add(centre),new Matrix()).invert();
  const own=parts.map(n=>({n,m:inverse.clone().multiply(n.matrixWorld)}));
  const base=new Matrix(), local=new Matrix();
  return () => {
    model.updateMatrixWorld(true);
    for (const v of patch) at(v.i,v.now);
    frame(v=>v.now,base);
    for (const {n,m} of own) {
      local.copy(n.parent.matrixWorld).invert().multiply(base).multiply(m).decompose(n.position,n.quaternion,n.scale);
      n.updateMatrixWorld(true);
    }
  };
}
