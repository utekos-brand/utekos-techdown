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
  if (flag) updates.push(follow(body,flag.meshes,flag.middle,.02),flag.seam);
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
// håndmuffen slutter, i den loddrette sømmen på bærerens høyre side). «Det er ikke et klistremerke. Det "stikker ut" fra
// produktet» (22. desember): nærbildet references/master/19-norsk-flagg/stotte-1.jpg og filmen FLAG_iOS.MOV viser et vevd bånd
// brettet til en løkke, med begge endene sydd inn i sømmen. Løkken står ut fra stoffet og heller litt bakover.
export const FLAG={width:.015,height:.018,above:.05,fromZip:.062,thick:.0005,open:.0011,lean:.42};
function createFlagLabel(model,body,tape,stitches,like) {
  const Vec=body.position.constructor, p=new Vec();
  const near=(mesh,test)=>{
    const out=[];
    for (let i=0;i<mesh.geometry.attributes.position.count;i++) {mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);if (test(p)) out.push(p.clone());}
    return out;
  };
  const low=near(stitches,()=>true).reduce((a,q)=>q.x<a.x ? q : a).y, bottom=low+FLAG.above, y=bottom+FLAG.height/2;
  const outside=surface(body);
  // Omrisset av plagget i høyden til flagget, fra glidelåsen og bakover langs høyre side, fram til sømmen.
  const zip=near(tape,q=>Math.abs(q.y-y)<.008).reduce((a,q)=>!a || q.z<a.z ? q : a,null);
  if (!zip) return null;
  let length=0,last=null,z=zip.z;
  for (;z>-.14 && length<FLAG.fromZip;z-=.0015) {
    const hit=outside(y,z);if (!hit) continue;
    if (last) length+=Math.hypot(hit.x-last.x,z-last.z);
    last={x:hit.x,z};
  }
  if (length<FLAG.fromZip) return null;
  z=last.z;
  const at=(dy,dz)=>{const hit=outside(y+dy,z+dz);return hit && new Vec(hit.x,y+dy,z+dz);};
  const root=at(0,0), above=at(.012,0), below=at(-.012,0), front=at(0,.008), back=at(0,-.008);
  if (!root || !above || !below || !front || !back) return null;
  const up=above.sub(below).normalize(), aft=back.sub(front);aft.addScaledVector(up,-aft.dot(up)).normalize();
  const out=up.clone().cross(aft).normalize();if (out.x>0) out.negate();
  const along=out.clone().multiplyScalar(Math.cos(FLAG.lean)).addScaledVector(aft,Math.sin(FLAG.lean)).normalize();
  const face=along.clone().cross(up).normalize();if (face.z<0) face.negate();
  // Tverrsnittet av løkken sett ovenfra: fra sømmen ut langs forsiden, rundt bretten og tilbake langs baksiden.
  const profile=[], n=14, bend=8, half=FLAG.thick+FLAG.open, wide=s=>FLAG.thick+FLAG.open*Math.min(1,.15+1.25*Math.sqrt(s));
  for (let i=0;i<=n;i++) {const s=i/n;profile.push({s:s*(FLAG.width-half)-.002*(1-s),w:wide(s),u:1-s*.97,nx:0,ny:1});}
  for (let i=1;i<bend;i++) {const a=Math.PI*i/bend;profile.push({s:FLAG.width-half+Math.sin(a)*half,w:Math.cos(a)*wide(1),u:.03*Math.abs(Math.cos(a)),nx:Math.sin(a),ny:Math.cos(a)});}
  for (let i=n;i>=0;i--) {const s=i/n;profile.push({s:s*(FLAG.width-half)-.002*(1-s),w:-wide(s),u:1-s*.97,nx:0,ny:-1});}
  const rows=8, foot=new Vec();
  const place=(q,j,inner)=>{
    const h=j/rows, k=Math.max(0,q.s/FLAG.width), side=q.w-(inner ? q.ny*FLAG.thick : 0), far=q.s-(inner ? q.nx*FLAG.thick : 0);
    // Mykt bånd: løkken bøyer seg svakt bakover, henger litt ytterst og er ikke helt plan.
    foot.copy(root).addScaledVector(up,(h-.5)*FLAG.height-.0009*k*k);
    return foot.addScaledVector(along,far).addScaledVector(face,side-.0016*k*k+.0007*k*Math.sin(h*4-.6)).clone();
  };
  const ribbon=(point,uv,m)=>{
    const position=[],uvs=[],index=[],c=profile.length;
    for (let j=0;j<=m;j++) for (let i=0;i<c;i++) {
      position.push(...point(profile[i],j).toArray());uvs.push(...uv(profile[i],i,j/m));
      if (i<c-1 && j<m) {const o=j*c+i;index.push(o,o+1,o+c,o+1,o+c+1,o+c);}
    }
    return {position,uvs,index};
  };
  const Geometry=like.geometry.constructor, Attribute=body.geometry.index.constructor, Mesh=like.constructor, Texture=body.material.map?.constructor;
  const make=(name,{position,uvs,index},draw)=>{
    const geometry=new Geometry();
    geometry.setAttribute('position',new Attribute(new Float32Array(position),3));
    geometry.setAttribute('uv',new Attribute(new Float32Array(uvs),2));
    geometry.setIndex(index);geometry.computeVertexNormals();
    const material=new body.material.constructor();
    material.name=name+' | vevd bånd';material.roughness=.8;material.metalness=0;material.side=2;
    if (typeof document!=='undefined' && Texture) {
      const map=new Texture(draw());
      map.colorSpace=body.material.map.colorSpace;map.anisotropy=8;map.needsUpdate=true;material.map=map;
    }
    const mesh=new Mesh(geometry,material);
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
    model.add(mesh);
    // Punktene er i verden; modellen kan være flyttet.
    mesh.updateMatrixWorld(true);geometry.applyMatrix4(mesh.matrixWorld.clone().invert());
    return mesh;
  };
  const across=(q,i)=>i/(profile.length-1)*8;
  const meshes=[
    make('Norsk flagg',ribbon((q,j)=>place(q,j,false),(q,i,h)=>[q.u,h],rows),drawFlag),
    make('Norsk flagg, innside',ribbon((q,j)=>place(q,j,true),(q,i,h)=>[across(q,i),h*2],rows),drawThreads),
    ...[0,rows].map(j=>make('Norsk flagg, kant '+(j ? 'oppe' : 'nede'),ribbon((q,e)=>place(q,j,e===1),(q,i,h)=>[across(q,i),h*.2],1),drawThreads))
  ];
  for (const mesh of meshes.slice(1,4)) {mesh.material.map && (mesh.material.map.wrapS=mesh.material.map.wrapT=1000);}
  // Løkken holder lyset borte fra stoffet bak seg: en myk skygge som ligger på stoffet, sterkest inne ved sømmen.
  const shade={position:[],uvs:[],index:[]}, size=10;let whole=true;
  for (let j=0;j<=size;j++) for (let i=0;i<=size;i++) {
    const spot=at((j/size-.56)*FLAG.height*1.7,.004-i/size*.026);
    if (!spot) {whole=false;break;}
    shade.position.push(...spot.addScaledVector(out,.0005).toArray());shade.uvs.push(i/size,j/size);
    if (i<size && j<size) {const o=j*(size+1)+i;shade.index.push(o,o+1,o+size+1,o+1,o+size+2,o+size+1);}
  }
  if (whole && typeof document!=='undefined') {
    const mesh=make('Norsk flagg, skygge',shade,drawShade);
    Object.assign(mesh.material,{transparent:true,depthWrite:false,roughness:1});mesh.castShadow=false;mesh.renderOrder=1;meshes.push(mesh);
  }
  return {meshes,middle:root,seam:sideSeam(model,body,outside,like,low,z)};
}
// Den loddrette sidesømmen som flagget er sydd inn i: en smal, mørk fure fra den vannrette sømmen og opp under ermet.
// Punktene sitter på trekantene i stoffet og flyttes med dem.
function sideSeam(model,body,outside,like,low,z) {
  const Vec=body.position.constructor, points=[];
  for (let y=low+.001;y<low+.34;y+=.004) {
    const a=outside(y,z);if (!a) {if (points.length) break;continue;}
    if (points.length && Math.abs(a.x-points.at(-1).x)>.02) break;
    points.push(a);
  }
  if (points.length<6) return null;
  const Geometry=like.geometry.constructor, Attribute=body.geometry.index.constructor;
  const geometry=new Geometry(), position=new Attribute(new Float32Array(points.length*6),3), index=[], uvs=[];
  for (let i=0;i<points.length-1;i++) {const o=i*2;index.push(o,o+1,o+2,o+1,o+3,o+2);}
  points.forEach((q,i)=>uvs.push(0,i,1,i));
  geometry.setAttribute('position',position);geometry.setAttribute('uv',new Attribute(new Float32Array(uvs),2));geometry.setIndex(index);
  const material=new body.material.constructor();
  material.name='Sidesøm';material.transparent=true;material.depthWrite=false;material.roughness=1;material.metalness=0;material.side=2;
  if (typeof document!=='undefined' && body.material.map) {
    const map=new body.material.map.constructor(drawSeam());
    map.colorSpace=body.material.map.colorSpace;map.wrapT=1000;map.anisotropy=8;map.needsUpdate=true;material.map=map;
  }
  const mesh=new like.constructor(geometry,material);
  mesh.name='Sidesøm';mesh.receiveShadow=true;mesh.frustumCulled=false;model.add(mesh);
  const v=[new Vec(),new Vec(),new Vec()], where=points.map(()=>new Vec()), normal=points.map(()=>new Vec()), e=new Vec(), f=new Vec(), t=new Vec(), w=new Vec();
  const inverse=mesh.matrixWorld.clone();
  return ()=>{
    points.forEach((q,i)=>{
      q.tri.forEach((k,c)=>body.getVertexPosition(k,v[c]).applyMatrix4(body.matrixWorld));
      where[i].set(0,0,0);v.forEach((a,c)=>where[i].addScaledVector(a,q.bary[c]));
      normal[i].crossVectors(e.subVectors(v[1],v[0]),f.subVectors(v[2],v[0])).normalize().multiplyScalar(q.sign);
    });
    mesh.updateMatrixWorld(true);inverse.copy(mesh.matrixWorld).invert();
    points.forEach((q,i)=>{
      t.subVectors(where[Math.min(i+1,points.length-1)],where[Math.max(i-1,0)]).normalize();
      w.crossVectors(t,normal[i]).normalize().multiplyScalar(.004);
      for (const [k,sign] of [[0,1],[1,-1]]) {
        e.copy(where[i]).addScaledVector(normal[i],.0007).addScaledVector(w,sign).applyMatrix4(inverse);
        position.setXYZ(i*2+k,e.x,e.y,e.z);
      }
    });
    position.needsUpdate=true;geometry.computeVertexNormals();
  };
}
// Ytterste stoffpunkt på høyre side (−x) i høyden y og dybden z, med trekanten det ligger på.
function surface(cloth) {
  const Vec=cloth.position.constructor, index=cloth.geometry.index, count=cloth.geometry.attributes.position.count;
  const at=Array.from({length:count},(_,i)=>cloth.getVertexPosition(i,new Vec()).applyMatrix4(cloth.matrixWorld));
  const list=[];
  for (let i=0;i<index.count;i+=3) {const t=[0,1,2].map(k=>index.getX(i+k));const [a,b,c]=t.map(k=>at[k]);
    if (Math.max(a.x,b.x,c.x)<-.05) list.push({tri:t,a,b,c,y0:Math.min(a.y,b.y,c.y),y1:Math.max(a.y,b.y,c.y),z0:Math.min(a.z,b.z,c.z),z1:Math.max(a.z,b.z,c.z)});}
  return (y,z)=>{
    let best=null;
    for (const {tri,a,b,c,y0,y1,z0,z1} of list) {
      if (y<y0-1e-5 || y>y1+1e-5 || z<z0-1e-5 || z>z1+1e-5) continue;
      const d=(b.z-c.z)*(a.y-c.y)+(c.y-b.y)*(a.z-c.z);if (Math.abs(d)<1e-12) continue;
      const u=((b.z-c.z)*(y-c.y)+(c.y-b.y)*(z-c.z))/d, v=((c.z-a.z)*(y-c.y)+(a.y-c.y)*(z-c.z))/d, w=1-u-v;
      if (u<-1e-6 || v<-1e-6 || w<-1e-6) continue;
      const x=u*a.x+v*b.x+w*c.x;
      if (!best || x<best.x) best={x,tri,bary:[u,v,w],sign:b.clone().sub(a).cross(c.clone().sub(a)).x<0 ? 1 : -1};
    }
    return best;
  };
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
// Vrangen og snittkantene av båndet: mørkeblå bunn med tynne, dempede trådender.
function drawThreads() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#1a2747';c.fillRect(0,0,128,128);
  for (let y=0,k=0;y<128;y+=4) for (let x=(y/4%2)*3;x<128;x+=6) {k=(k*37+11)%101;c.fillStyle=k<14 ? '#8f93a3' : k<24 ? '#7a3a34' : k<60 ? '#243560' : '#141d38';c.fillRect(x,y,5,3);}
  return canvas;
}
function drawShade() {
  const n=128,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const c=canvas.getContext('2d'), image=c.createImageData(n,n), soft=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k);};
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const u=x/n, v=y/n, k=soft(0,.17,u)*(1-soft(.2,.95,u))*soft(.05,.35,v)*(1-soft(.68,.97,v));
    image.data.set([3,4,9,255*.8*k],(y*n+x)*4);
  }
  c.putImageData(image,0,0);return canvas;
}
// Sømmen: stoffet trekkes inn mot en smal fure, med ett sting for hver 4 mm.
function drawSeam() {
  const w=64,h=32,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'), image=c.createImageData(w,h);
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const d=Math.abs((x+.5)/w-.5)*8, stitch=.5+.5*Math.cos(y/h*Math.PI*2); // d i mm
    const a=Math.max(.92*Math.exp(-((d/(.38+.12*stitch))**2)),(.34+.14*stitch)*Math.exp(-((d/1.5)**2)));
    image.data.set([4,6,13,255*a],(y*w+x)*4);
  }
  c.putImageData(image,0,0);return canvas;
}
