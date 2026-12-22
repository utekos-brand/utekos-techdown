// Armmerket er sydd på ermet (prosjekteier 22. desember 2026: «Patchen ligger i løse luften»). I modellen har merket sin egen
// bevegelse, som ikke treffer når armen føres et annet sted enn i klippet. Her følger det stoffet under seg i stedet:
// ermepunktene rundt merket gir plass og retning i hvert bilde. Ingen import: klassene hentes fra modellen.
// Det norske flagget lages og festes på samme måte.
export function createSleeveBadge(model) {
  let sleeve,body,tape,seam;const parts=[];
  model.traverse(n=>{
    const name=n.userData.source_object ?? '';
    if (!n.isMesh) return;
    if (n.isSkinnedMesh && /badge arm quilted sleeve/.test(name)) sleeve=n;
    if (n.isSkinnedMesh && /^01 \| continuous quilted body/.test(name)) body=n;
    if (n.isSkinnedMesh && name==='06 | V zipper tape -1') tape=n;
    if (n.isSkinnedMesh && name==='Body seam 0.995') seam=n;
    if (!n.isSkinnedMesh && /^(07 \||Badge sewn edge)/.test(name)) parts.push(n);
  });
  if (!parts.length) return () => {};
  model.updateMatrixWorld(true);
  const Vec=parts[0].position.constructor;
  const corners=parts.flatMap(n=>{
    const a=n.geometry.attributes.position;
    return Array.from({length:Math.ceil(a.count/9)},(_,i)=>new Vec().fromBufferAttribute(a,i*9).applyMatrix4(n.matrixWorld));
  });
  const middle=corners.reduce((s,p)=>s.add(p),new Vec()).multiplyScalar(1/corners.length);
  const updates=[sleeve && follow(sleeve,parts,middle,Math.max(...corners.map(p=>p.distanceTo(middle)))*1.15)];
  const flag=body && tape && seam && createFlagLabel(model,body,tape,seam,parts[0]);
  if (flag) updates.push(follow(body,[flag.mesh],flag.middle,.02));
  const list=updates.filter(Boolean);
  return () => {model.updateMatrixWorld(true);for (const update of list) update();};
}

// Holder delene (vanlige mesher) fast til stoffet rundt middle: stoffpunktene gir plass og retning i hvert bilde.
function follow(cloth,parts,middle,radius) {
  const Vec=cloth.position.constructor, Matrix=cloth.matrixWorld.constructor;
  const at=(i,out)=>cloth.getVertexPosition(i,out).applyMatrix4(cloth.matrixWorld);
  const patch=[];
  for (let i=0;i<cloth.geometry.attributes.position.count;i++) {const p=at(i,new Vec());if (p.distanceTo(middle)<radius) patch.push({i,p,now:new Vec()});}
  if (patch.length<8) return null;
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
    for (const v of patch) at(v.i,v.now);
    frame(v=>v.now,base);
    for (const {n,m} of own) {
      local.copy(n.parent.matrixWorld).invert().multiply(base).multiply(m).decompose(n.position,n.quaternion,n.scale);
      n.updateMatrixWorld(true);
    }
  };
}

// Det norske flagget (mål L27, eier 10. desember 2026: underkanten 5 cm over den vannrette sømmen der V-glidelåsen og
// håndmuffen slutter, ved den loddrette sømmen på bærerens høyre side). Utformingen følger nærbildet
// references/master/19-norsk-flagg/stotte-1.jpg: en brettet, vevd lapp på ca. 1,5 × 1,8 cm som stikker ut bakover fra sømmen.
export const FLAG={width:.015,height:.018,above:.05,fromZip:.062};
function createFlagLabel(model,body,tape,stitches,like) {
  const Vec=body.position.constructor, p=new Vec();
  const near=(mesh,test)=>{
    const out=[];
    for (let i=0;i<mesh.geometry.attributes.position.count;i++) {mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);if (test(p)) out.push(p.clone());}
    return out;
  };
  const low=near(stitches,()=>true).reduce((a,q)=>q.x<a.x ? q : a).y, bottom=low+FLAG.above, y=bottom+FLAG.height/2;
  // Omrisset av plagget i høyden til flagget, fra glidelåsen og bakover langs høyre side.
  const zip=near(tape,q=>Math.abs(q.y-y)<.008).reduce((a,q)=>!a || q.z<a.z ? q : a,null);
  const ring=near(body,q=>Math.abs(q.y-y)<.014 && q.x<-.08 && q.z<(zip?.z ?? 0)+.004);
  if (!zip || ring.length<8) return null;
  const outer=z=>{ // ytterste stoffpunkt i en smal stripe
    const strip=ring.filter(q=>Math.abs(q.z-z)<.007);
    return strip.length ? Math.min(...strip.map(q=>q.x)) : null;
  };
  const line=[];let length=0,last=null,seam=null;
  for (let z=zip.z;z>-.14;z-=.0015) {
    const x=outer(z);if (x===null) continue;
    if (last) length+=Math.hypot(x-last.x,z-last.z);
    last={x,z};
    if (length>=FLAG.fromZip) {seam ??= length;line.push({x,z,s:length-seam});}
    if (seam!==null && length>seam+FLAG.width*1.3) break;
  }
  if (line.length<4) return null;
  const nx=10, ny=6, position=[], uv=[], index=[];
  for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const s=i/nx*FLAG.width, a=line.findLast(q=>q.s<=s) ?? line[0], b=line.find(q=>q.s>s) ?? line.at(-1);
    const k=b.s>a.s ? (s-a.s)/(b.s-a.s) : 0;
    // Den ytre kanten er brettet og ligger løst: den løfter seg 2 mm fra stoffet.
    position.push(a.x+(b.x-a.x)*k-.0012-.002*(i/nx)**2,bottom+j/ny*FLAG.height,a.z+(b.z-a.z)*k);
    uv.push(1-i/nx,j/ny);
    if (i<nx && j<ny) {const o=j*(nx+1)+i;index.push(o,o+1,o+nx+1,o+1,o+nx+2,o+nx+1);}
  }
  const Geometry=like.geometry.constructor, Attribute=body.geometry.index.constructor, Mesh=like.constructor;
  const geometry=new Geometry();
  geometry.setAttribute('position',new Attribute(new Float32Array(position),3));
  geometry.setAttribute('uv',new Attribute(new Float32Array(uv),2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const material=new body.material.constructor();
  material.name='Norsk flagg | vevd etikett';material.roughness=.75;material.metalness=0;material.side=2;
  if (typeof document!=='undefined') {
    const map=new body.material.map.constructor(drawFlag());
    map.colorSpace=body.material.map.colorSpace;map.anisotropy=8;map.needsUpdate=true;material.map=map;
  }
  const mesh=new Mesh(geometry,material);
  mesh.name='Norsk flagg';mesh.castShadow=mesh.receiveShadow=true;
  model.add(mesh);
  // Punktene er i verden; modellen kan være flyttet.
  mesh.updateMatrixWorld(true);geometry.applyMatrix4(mesh.matrixWorld.clone().invert());
  return {mesh,middle:new Vec(line[0].x,y,line[0].z-FLAG.width/2)};
}
// Andelene er målt på nærbildet. Vevd tråd: skrå ripser i det røde, rette i korset.
function drawFlag() {
  const w=300,h=360,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'), box=(color,x0,x1,y0,y1)=>{c.fillStyle=color;c.fillRect(x0*w,y0*h,(x1-x0)*w,(y1-y0)*h);};
  box('#d2402a',0,1,0,1);
  box('#ece6dc',.3,.6,0,1);box('#ece6dc',0,1,.31,.62);
  box('#1d3468',.36,.545,0,1);box('#1d3468',0,1,.37,.57);
  c.lineWidth=2;
  for (let i=-h;i<w;i+=6) {c.strokeStyle='rgba(0,0,0,.13)';c.beginPath();c.moveTo(i,0);c.lineTo(i+h*.5,h);c.stroke();}
  for (let y=0;y<h;y+=5) {c.strokeStyle='rgba(255,255,255,.07)';c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
  return canvas;
}
