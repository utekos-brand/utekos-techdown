// Hytteterrassens utvidelser: stua innenfor skyvedøra, holmen med naust, brygge og båt, og bobilen
// på grusplassen nedenfor terrassen. Alt er prosedyrisk med faste frø. Mål i meter, i settets
// koordinater (hytteveggen i x = -1,52, figuren i origo når den står ute).
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hash,material,mesh,box} from './set-materials.js';

// Stua: innvendige mål. Panoramavinduet i gavlen (win) vender mot vannet.
export const ROOM={x0:-6.6,x1:-1.78,z0:-2.5,z1:7.3,h:2.5,win:{x0:-6.0,x1:-2.3,y0:.3,y1:2.28}};
// Settets sideforskyvning når figuren står inne i stua.
export const INSIDE_X=4.0;
// Oppbygd grusplass for bobilen.
export const PAD={x0:4.4,x1:11.6,z0:-21.6,z1:-16.2,y:-2.6};

const sm=T.MathUtils.smoothstep;

// ---------------------------------------------------------------- stua
export function addInterior(group,mats,c){
  const {DOOR,chair,sideTable,cup,woodUV,deg}=c;
  const R=ROOM,inside=new T.Group();inside.name='Stue';group.add(inside);
  const M={
    plaster:material('#d9d2c6',{roughness:.95}),
    stone:new T.MeshStandardMaterial({color:'#8d8f8c',roughness:.55,metalness:.05}),
    soot:material('#141210',{roughness:1}),
    beam:new T.MeshStandardMaterial({map:mats.oak.map,color:'#5a4634',roughness:.7}),
    frame:material('#1b1917',{roughness:.5}),
    ember:new T.MeshBasicMaterial({color:'#ff7a2a'}),
    flame:new T.MeshBasicMaterial({color:'#ffb45a',transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}),
    flameCore:new T.MeshBasicMaterial({color:'#fff1c4',transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}),
    ceramic:new T.MeshPhysicalMaterial({color:'#b9b2a4',roughness:.45,clearcoat:.5,clearcoatRoughness:.3}),
    ceramicDark:new T.MeshPhysicalMaterial({color:'#2e3531',roughness:.4,clearcoat:.6}),
    linen:new T.MeshStandardMaterial({map:mats.fabric.map,color:'#d8cfbf',roughness:1,bumpMap:mats.fabric.bumpMap,bumpScale:.5}),
    rug:new T.MeshStandardMaterial({map:mats.fabric.map,color:'#b9ab95',roughness:1,bumpMap:mats.fabric.bumpMap,bumpScale:1.2}),
  };
  const wallMat=new T.MeshStandardMaterial({map:mats.pine.map,color:'#a99a88',roughness:.8});
  const floorMat=new T.MeshStandardMaterial({map:mats.oak.map,color:'#9c8166',roughness:.7,bumpMap:mats.oak.bumpMap,bumpScale:.2});
  const plane=(w,h,along,scale=1/1.2,off=[.1,.3])=>{const g=new T.PlaneGeometry(w,h);woodUV(g,along,scale,off);return g;};
  // Gulv i bred eik, tak i lys furu med mørke bjelker.
  {const g=plane(R.x1-R.x0,R.z1-R.z0,'x');g.rotateX(-Math.PI/2);woodUV(g,'z',1/1.2,[.2,.6]);
    mesh(inside,g,floorMat,(R.x0+R.x1)/2,.03,(R.z0+R.z1)/2).castShadow=false;}
  {const g=new T.PlaneGeometry(R.x1-R.x0,R.z1-R.z0);g.rotateX(Math.PI/2);woodUV(g,'z',1/1.2,[.4,.1]);
    mesh(inside,g,wallMat,(R.x0+R.x1)/2,R.h,(R.z0+R.z1)/2).castShadow=false;}
  for(let z=R.z0+.7;z<R.z1;z+=1.45)box(inside,(R.x0+R.x1)/2,R.h-.09,z,R.x1-R.x0,.18,.13,M.beam);
  // Vegger: venstre og bak i furupanel.
  {const g=plane(R.z1-R.z0,R.h,'y');g.rotateY(Math.PI/2);mesh(inside,g,wallMat,R.x0,R.h/2,(R.z0+R.z1)/2);}
  {const g=plane(R.x1-R.x0,R.h,'y');g.rotateY(Math.PI);mesh(inside,g,wallMat,(R.x0+R.x1)/2,R.h/2,R.z1);}
  // Veggen mot terrassen, med åpningen for skyvedøra.
  const wallX=(z0,z1,y0,y1)=>{const g=plane(z1-z0,y1-y0,'y',1/1.2,[hash(z0,3),.2]);g.rotateY(-Math.PI/2);mesh(inside,g,wallMat,R.x1,(y0+y1)/2,(z0+z1)/2);};
  wallX(R.z0,DOOR.z0-.08,0,R.h);wallX(DOOR.z1+.08,R.z1,0,R.h);wallX(DOOR.z0-.08,DOOR.z1+.08,DOOR.h+.08,R.h);
  // Gavlen med panoramavinduet: panel rundt, mørk karm, to slanke sprosser, glass og eikebenk.
  const w=R.win,wallZ=(x0,x1,y0,y1)=>{if(x1-x0<.01||y1-y0<.01)return;const g=plane(x1-x0,y1-y0,'y',1/1.2,[hash(x0,5),.6]);mesh(inside,g,wallMat,(x0+x1)/2,(y0+y1)/2,R.z0);};
  wallZ(R.x0,w.x0,0,R.h);wallZ(w.x1,R.x1,0,R.h);wallZ(w.x0,w.x1,0,w.y0);wallZ(w.x0,w.x1,w.y1,R.h);
  const wc=(w.x0+w.x1)/2,wy=(w.y0+w.y1)/2;
  box(inside,wc,w.y1+.03,R.z0-.08,w.x1-w.x0+.12,.06,.2,M.frame);
  box(inside,wc,w.y0-.02,R.z0-.08,w.x1-w.x0+.12,.04,.2,M.frame);
  for(const x of [w.x0-.03,w.x1+.03])box(inside,x,wy,R.z0-.08,.06,w.y1-w.y0+.12,.2,M.frame);
  for(const k of [1,2])box(inside,w.x0+(w.x1-w.x0)*k/3,wy,R.z0-.1,.035,w.y1-w.y0,.07,M.frame);
  const glass=mesh(inside,new T.PlaneGeometry(w.x1-w.x0,w.y1-w.y0),mats.glass,wc,wy,R.z0-.1);glass.castShadow=glass.receiveShadow=false;
  {const g=new RoundedBoxGeometry(w.x1-w.x0+.1,.05,.42,2,.012);woodUV(g,'x',1/1.1,[.3,.2]);mesh(inside,g,mats.oak,wc,w.y0+.005,R.z0+.2);}

  // Hjørnepeis: pusset murkropp med klebersteinsbenk og åpent ildsted, vendt inn mot rommet.
  const hearth=new T.Group();hearth.position.set(R.x0+.62,0,R.z0+.62);hearth.rotation.y=deg(45);inside.add(hearth);
  // Lokalt: +z peker inn i rommet. Murkroppen er 1,25 bred og 0,7 dyp.
  box(hearth,0,R.h/2,-.42,1.25,R.h,.7,M.plaster);
  mesh(hearth,new RoundedBoxGeometry(1.7,.34,1.05,3,.03),M.stone,0,.17,-.12);
  box(hearth,0,.74,-.2,.82,.72,.3,M.soot);                      // ildstedets nisje
  for(const x of [-.47,.47])box(hearth,x,.74,.06,.12,.8,.26,M.stone);
  box(hearth,0,1.17,.06,1.06,.1,.26,M.stone);
  // Ved i ildstedet og glør under.
  for(let i=0;i<4;i++){const l=mesh(hearth,new T.CylinderGeometry(.045,.05,.5,10),mats.pineLog,(i-1.5)*.1,.42+.05*(i%2),.06);l.rotation.set(Math.PI/2,0,deg(70+hash(i,90)*40));}
  mesh(hearth,new T.BoxGeometry(.5,.02,.2),M.ember,0,.385,.06);
  const flames=[];
  for(let i=0;i<7;i++){
    const f=new T.Mesh(new T.ConeGeometry(.07+.04*hash(i,91),.34+.2*hash(i,92),7,1,true),i%3?M.flame:M.flameCore);
    f.position.set((hash(i,93)-.5)*.42,.58+.08*hash(i,94),.06+.06*(hash(i,95)-.5));f.userData={y:f.position.y,p:hash(i,96)*6.28,s:.8+.5*hash(i,97)};
    hearth.add(f);flames.push(f);
  }
  const fire=new T.PointLight('#ff9448',0,7.5,1.5);fire.position.set(0,.75,.25);hearth.add(fire);
  // Vedstabel i nisje ved siden av peisen: bjørk med never, endeved mot rommet.
  for(let r=0;r<5;r++)for(let k=0;k<4;k++){
    const rad=.05+.012*hash(r,k+100);
    const l=mesh(inside,new T.CylinderGeometry(rad,rad,.34,10),mats.birch,R.x0+.19,.1+r*.105,R.z0+1.75+k*.115+(r%2)*.05);l.rotation.z=Math.PI/2;
    const e=mesh(inside,new T.CircleGeometry(rad,10),mats.endgrain,R.x0+.361,.1+r*.105,R.z0+1.75+k*.115+(r%2)*.05);e.rotation.y=Math.PI/2;e.castShadow=false;
  }
  for(const z of [R.z0+1.66,R.z0+2.24])box(inside,R.x0+.2,.33,z,.4,.66,.03,M.frame);
  box(inside,R.x0+.2,.66,R.z0+1.95,.4,.03,.61,M.frame);

  // Sittegruppe: to lenestoler i samme formspråk som ute, bord med kopper, stort ullteppe.
  box(inside,-4.25,.038,-.55,3.5,.016,2.7,M.rug).castShadow=false;
  const a=chair(mats,{seed:5});a.position.set(-5.25,0,-.35);a.rotation.y=deg(70);inside.add(a);
  const b=chair(mats,{seed:6});b.position.set(-2.95,0,-1.45);b.rotation.y=deg(-28);inside.add(b);
  const t=sideTable(mats);t.group.position.set(-4.15,0,-1.5);inside.add(t.group);
  const c1=cup(mats,{height:.086,radius:.039,belly:0,seed:7});c1.position.set(.09,t.top,.05);c1.rotation.y=deg(40);
  const c2=cup(mats,{height:.078,radius:.042,belly:.06,seed:9});c2.position.set(-.08,t.top,-.06);c2.rotation.y=deg(200);
  t.group.add(c1,c2);
  // Pledd over armlenet og en liten stabel bøker på vindusbenken.
  mesh(inside,new RoundedBoxGeometry(.5,.05,.36,3,.02),M.linen,-3.02,.66,-1.12).rotation.y=deg(-28);
  for(let i=0;i<3;i++)mesh(inside,new RoundedBoxGeometry(.24-.02*i,.028,.17,2,.004),i%2?M.ceramicDark:M.linen,-2.75,w.y0+.045+i*.03,R.z0+.2).rotation.y=deg(8*i-6);
  // Skjenk i eik ved terrasseveggen med to dreide vaser og en bordlampe.
  {const g=new RoundedBoxGeometry(.42,.62,1.5,3,.02);woodUV(g,'z',1/1.1,[.6,.1]);mesh(inside,g,mats.oak,R.x1-.24,.36,-1.55);}
  box(inside,R.x1-.24,.03,-1.55,.36,.06,1.4,M.frame);
  const vase=(x,z,h,r,m)=>{const pts=[];for(let i=0;i<=14;i++){const v=i/14;pts.push(new T.Vector2(r*(.55+.6*Math.sin(v*2.6))*(1-.5*sm(v,.7,1)),h*v));}mesh(inside,new T.LatheGeometry(pts,28),m,x,.67,z);};
  vase(R.x1-.24,-2.05,.34,.085,M.ceramic);vase(R.x1-.26,-1.83,.2,.07,M.ceramicDark);
  mesh(inside,new T.CylinderGeometry(.05,.07,.2,16),mats.brass,R.x1-.24,.77,-1.1);
  const shade=mesh(inside,new T.CylinderGeometry(.11,.15,.2,24,1,true),mats.lampShade,R.x1-.24,.97,-1.1);shade.castShadow=false;
  const table=new T.PointLight('#ffb36b',5,1.8,1.2);table.position.set(R.x1-.3,1.0,-1.1);inside.add(table);
  // Stålampe bak stolen ved vinduet.
  mesh(inside,new T.CylinderGeometry(.012,.014,1.45,10),mats.brass,-2.45,.73,-2.05).castShadow=false;
  mesh(inside,new T.CylinderGeometry(.15,.15,.02,20),mats.brass,-2.45,.04,-2.05);
  mesh(inside,new T.CylinderGeometry(.15,.21,.26,28,1,true),mats.lampShade,-2.45,1.5,-2.05).castShadow=false;
  const floor=new T.PointLight('#ffb36b',0,5,1.3);floor.position.set(-2.5,1.42,-1.95);inside.add(floor);
  // Romlys: holdes kort og svakt når figuren står ute, slik at det ikke farger plagget gjennom veggen.
  const room=new T.PointLight('#ffa860',6,2.4,1.1);room.position.set(-4.1,1.95,-.6);inside.add(room);

  let level=0;
  return {
    setInside(e){
      level=sm(e,.25,.85);
      room.intensity=T.MathUtils.lerp(6,13,level);room.distance=T.MathUtils.lerp(2.4,9,level);
      floor.intensity=9*level;table.distance=T.MathUtils.lerp(1.8,4,level);
    },
    // Ilden følger tidslinjen: samme tidspunkt gir samme flamme.
    setTime(time){
      const flick=.82+.1*Math.sin(time*9.1)+.08*Math.sin(time*14.7+1.3);
      fire.intensity=(1.2+15*level)*flick;
      for(const f of flames){const u=f.userData,k=.75+.35*Math.sin(time*7*u.s+u.p);f.scale.set(1,k,1);f.position.y=u.y+.08*k;f.rotation.y=time*u.s;}
    },
  };
}

// ---------------------------------------------------------------- holme med naust, brygge og båt
export function addJettyAndBoat(group,mats,c){
  const {LAKE,EYE,compress,woodUV,deg}=c;
  // Holmen ligger ca. 88 m ute, litt til høyre for figuren. Nærmere vannkant skjules av terrassekanten.
  const az=deg(2),dist=88,cx=EYE.x+dist*Math.sin(az),cz=EYE.z-dist*Math.cos(az);
  const G=new T.Group();G.name='Holme med naust, brygge og båt';group.add(G);
  const M={
    rock:new T.MeshStandardMaterial({color:'#7d7a74',roughness:.9,map:mats.granite.map}),
    mahogany:new T.MeshPhysicalMaterial({map:mats.oak.map,color:'#7a3a1e',roughness:.28,clearcoat:1,clearcoatRoughness:.12}),
    hull:new T.MeshPhysicalMaterial({color:'#f1ece2',roughness:.3,clearcoat:.8}),
    waterline:material('#1c2b3a',{roughness:.4}),
    seat:material('#e4d9c5',{roughness:.9}),
    chrome:new T.MeshStandardMaterial({color:'#d8dadb',metalness:1,roughness:.2}),
    lantern:new T.MeshBasicMaterial({color:'#ffc98a'}),
    sod:material('#4f5a36',{roughness:1}),
  };
  // Holmen: lav, slipt bergkolle.
  {const g=new T.SphereGeometry(1,48,18,0,Math.PI*2,0,Math.PI/2),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.22*Math.sin(x*5.1+z*3.3)+.12*Math.sin(z*9.7);p.setXYZ(i,x*13*n,y*1.5*(.8+.3*Math.sin(x*4+1)),z*8*n);}
    g.computeVertexNormals();const uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*.2,p.getZ(i)*.2);
    mesh(G,g,M.rock,0,-.25,0);}
  // Naust: mørk stående kledning som hytta, torvtak, port mot vannet og en lykt.
  const nx=-3.2,nz=-.6,nw=4.6,nl=6.6,nh=2.3;
  {const g=new T.BoxGeometry(nw,nh,nl);woodUV(g,'y',1/1.3,[.2,.4]);mesh(G,g,mats.clad,nx,1.0+nh/2,nz);}
  {const s=new T.Shape();s.moveTo(-nw/2-.35,0);s.lineTo(0,1.55);s.lineTo(nw/2+.35,0);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:nl+.6,bevelEnabled:false});mesh(G,g,M.sod,nx,1.0+nh,nz-nl/2-.3);}
  box(G,nx,1.0+1.0,nz+nl/2+.02,2.6,2.0,.05,mats.doorFrame);
  mesh(G,new T.SphereGeometry(.1,10,8),M.lantern,nx+1.75,1.0+1.85,nz+nl/2+.12);
  // Brygge: planker på tvers, bærebjelker og pæler, ut fra berget mot kameraet og høyre.
  const J=new T.Group();J.position.set(2.2,0,3.2);J.rotation.y=deg(-38);G.add(J);
  const jl=13,jw=1.9,jy=.62;
  for(let i=0;i*0.16<jl;i++){const g=new T.BoxGeometry(.145,.04,jw);woodUV(g,'z',1/1.2,[hash(i,120)*3,hash(120,i)*5]);mesh(J,g,mats.deck,i*.16,jy,0);}
  for(const z of [-.7,.7])box(J,jl/2,jy-.1,z,jl,.16,.1,mats.under);
  for(let i=0;i<6;i++)for(const z of [-.85,.85])mesh(J,new T.CylinderGeometry(.09,.1,2.4,10),mats.pineLog,.6+i*2.4,jy-.75,z);
  for(const x of [4,9,12.6])mesh(J,new T.CylinderGeometry(.05,.05,.18,10),M.chrome,x,jy+.1,.8);
  // Båt: klassisk dagcruiser i lakkert mahogni, 7,4 m, fortøyd langs brygga.
  const B=new T.Group();B.position.set(7.6,0,2.35);J.add(B);
  const L=7.4,n=26,ring=14,pos=[],idx=[];
  const beam=t=>1.18*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.18+.12)*.5+.0),.9)*(1-Math.pow(sm(t,.55,1),2.2));
  for(let i=0;i<=n;i++){const t=i/n,x=(t-.5)*L,b=Math.max(.02,beam(t)),sheer=.78+.22*sm(t,.5,1),keel=.12*sm(t,.8,1);
    for(let k=0;k<=ring;k++){const a=Math.PI*k/ring,ca=Math.cos(a),sa=Math.sin(a);
      pos.push(x,sheer-(sheer-keel)*Math.pow(sa,.7)+.0,b*ca*Math.pow(1-.25*sa,1));}}
  for(let i=0;i<n;i++)for(let k=0;k<ring;k++){const a=i*(ring+1)+k;idx.push(a,a+ring+1,a+1,a+1,a+ring+1,a+ring+2);}
  {const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    const uv=new Float32Array(pos.length/3*2);for(let i=0;i<pos.length/3;i++){uv[i*2]=pos[i*3]*.3;uv[i*2+1]=pos[i*3+1]*.6;}g.setAttribute('uv',new T.BufferAttribute(uv,2));
    const h=mesh(B,g,M.mahogany,0,-.3,0);h.material.side=T.DoubleSide;}
  // Dekk: fordekk i mahogni, cockpit med lyse seter, frontrute i krom og glass.
  const deckShape=new T.Shape();
  for(let i=0;i<=n;i++){const t=i/n;deckShape[i?'lineTo':'moveTo']((t-.5)*L,Math.max(.02,beam(t))*.97);}
  for(let i=n;i>=0;i--){const t=i/n;deckShape.lineTo((t-.5)*L,-Math.max(.02,beam(t))*.97);}
  {const hole=new T.Path();hole.moveTo(-2.6,-.78);hole.lineTo(.7,-.84);hole.lineTo(.7,.84);hole.lineTo(-2.6,.78);hole.closePath();deckShape.holes.push(hole);
    const g=new T.ExtrudeGeometry(deckShape,{depth:.03,bevelEnabled:false});g.rotateX(-Math.PI/2);
    const p=g.attributes.position;for(let i=0;i<p.count;i++){const t=p.getX(i)/L+.5;p.setY(i,p.getY(i)+.48+.22*sm(t,.5,1));}
    g.computeVertexNormals();woodUV(g,'x',1/1.1,[.1,.5]);mesh(B,g,M.mahogany);}
  box(B,-1.0,.1,0,3.2,.04,1.6,mats.under);
  for(const x of [-2.2,-.2]){mesh(B,new RoundedBoxGeometry(.55,.2,1.5,3,.06),M.seat,x,.3,0);mesh(B,new RoundedBoxGeometry(.16,.5,1.5,3,.06),M.seat,x-.26,.5,0);}
  {const ws=mesh(B,new T.PlaneGeometry(1.6,.42),mats.glass,.82,.86,0);ws.rotation.set(0,Math.PI/2,0);ws.rotateX(deg(-28));ws.castShadow=false;
    const fr=mesh(B,new T.BoxGeometry(.03,.03,1.64),M.chrome,.92,1.05,0);fr.castShadow=false;box(B,.74,.68,0,.03,.03,1.66,M.chrome);}
  mesh(B,new T.CylinderGeometry(.012,.012,.5,8),M.chrome,3.3,.95,0);
  // Mørk, myk flate på vannet under holmen: enkel kontakt og antydet speiling.
  const shadow=mesh(G,new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:'#10161c',transparent:true,opacity:.35,depthWrite:false}),1.5,.03,1.2);
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(17,13,1);shadow.renderOrder=3;shadow.castShadow=false;
  // Plassering med samme avstandskomprimering som vannet, slik at vinkel og størrelse stemmer.
  const [X,Y,Z]=compress(cx,LAKE,cz),k=Math.hypot(X-EYE.x,Z-EYE.z)/dist;
  G.position.set(X,Y,Z);G.scale.setScalar(k);G.rotation.y=deg(150);
  G.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  G.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- svart bobil på grusplassen
export function addVan(group,mats,c){
  const {deg}=c;
  const V=new T.Group();V.name='Bobil';group.add(V);
  const M={
    paint:new T.MeshPhysicalMaterial({color:'#101216',metalness:.3,roughness:.3,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.6}),
    glass:new T.MeshPhysicalMaterial({color:'#33424f',metalness:.9,roughness:.08,clearcoat:1,envMapIntensity:2.2}),
    plastic:material('#17181a',{roughness:.7}),
    alu:new T.MeshStandardMaterial({color:'#d6d9db',metalness:.55,roughness:.35}),
    rubber:material('#0d0d0d',{roughness:.9}),
    gravel:new T.MeshStandardMaterial({color:'#8b877f',roughness:1,map:mats.granite.map}),
    lamp:material('#d9dde0',{roughness:.2,metalness:.4}),
    tail:material('#5a0d0d',{roughness:.3}),
    stoneEdge:new T.MeshStandardMaterial({color:'#6f6c66',roughness:.95,map:mats.granite.map}),
  };
  // Grusdekke og en lav kant i naturstein rundt plassen.
  {const g=new T.PlaneGeometry(PAD.x1-PAD.x0+1,PAD.z1-PAD.z0+1,1,1);g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6,uv.getY(i)*4);
    mesh(group,g,M.gravel,(PAD.x0+PAD.x1)/2,PAD.y+.02,(PAD.z0+PAD.z1)/2).castShadow=false;}
  for(let i=0;i<26;i++){const u=i/25,x=PAD.x0-.4+u*(PAD.x1-PAD.x0+.8),s=.22+.16*hash(i,140);
    mesh(group,new T.DodecahedronGeometry(s,1),M.stoneEdge,x,PAD.y+.05,PAD.z1+.55+.15*hash(i,141)).rotation.set(hash(i,142)*3,hash(i,143)*3,0);}
  const Lv=5.99,W=2.05,wb=[.98,4.74],wr=.37;
  // Karosseri: sideprofil med høyt tak, skrå frontrute og kort panser, ekstrudert i bredden.
  const s=new T.Shape();
  s.moveTo(.06,.4);s.lineTo(wb[0]-.5,.4);s.absarc(wb[0],.42,.5,Math.PI,0,true);
  s.lineTo(wb[1]-.5,.4);s.absarc(wb[1],.42,.5,Math.PI,0,true);
  s.lineTo(5.86,.4);s.quadraticCurveTo(5.99,.42,5.99,.62);s.lineTo(5.97,1.02);
  s.quadraticCurveTo(5.95,1.2,5.72,1.3);s.lineTo(5.36,1.46);s.lineTo(4.84,2.3);
  s.quadraticCurveTo(4.7,2.56,4.3,2.6);s.lineTo(.3,2.62);s.quadraticCurveTo(.03,2.62,.02,2.4);s.lineTo(0,.6);s.quadraticCurveTo(0,.4,.06,.4);
  {const g=new T.ExtrudeGeometry(s,{depth:W-.16,bevelEnabled:true,bevelThickness:.08,bevelSize:.07,bevelSegments:5,curveSegments:14});
    g.translate(0,0,-(W-.16)/2);mesh(V,g,M.paint);}
  const panel=(pts,z,mat,t=.012)=>{const sh=new T.Shape();pts.forEach(([x,y],i)=>sh[i?'lineTo':'moveTo'](x,y));sh.closePath();
    const g=new T.ExtrudeGeometry(sh,{depth:t,bevelEnabled:false});g.translate(0,0,z>0?z:z-t);return mesh(V,g,mat);};
  for(const side of [1,-1]){
    const z=side*(W/2+.001);
    panel([[.28,1.46],[2.92,1.46],[2.92,2.27],[.28,2.27]],z,M.glass);              // stort sidefelt bak
    panel([[3.12,1.42],[3.98,1.42],[3.98,2.18],[3.12,2.18]],z,M.glass);            // vindu i skyvedøra
    panel([[3.07,1.37],[4.03,1.37],[4.03,2.23],[3.07,2.23]],z-side*.004,M.plastic);
    panel([[4.3,1.5],[5.2,1.5],[4.83,2.2],[4.3,2.2]],z,M.glass);                   // førerhus
    panel([[.3,1.33],[2.88,1.33],[2.88,1.4],[.3,1.4]],z+side*.01,M.alu,.02);       // lys list under sidefeltet
    panel([[1.5,.46],[4.36,.46],[4.36,.8],[1.5,.8]],z+side*.008,M.plastic,.02);    // nedre støtlist
    for(const x of [4.08,4.24])panel([[x,1.12],[x+.1,1.12],[x+.1,1.3],[x,1.3]],z+side*.01,M.plastic,.03);
    // Skillelinjer mellom dører.
    for(const x of [3.02,4.14,5.24])panel([[x,.5],[x+.012,.5],[x+.012,2.3],[x,2.3]],z+side*.002,M.plastic,.004);
    // Hjul: dekk og femeket lettmetallfelg.
    for(const x of wb){
      const tire=mesh(V,new T.TorusGeometry(wr-.09,.105,14,36),M.rubber,x,wr,side*(W/2-.14));
      const rim=mesh(V,new T.CylinderGeometry(wr-.12,wr-.12,.2,28),M.alu,x,wr,side*(W/2-.16));rim.rotation.x=Math.PI/2;
      for(let k=0;k<5;k++){const sp=mesh(V,new T.BoxGeometry(.05,wr-.14,.03),M.alu,x+Math.sin(k*1.2566)*(wr-.14)/2,wr+Math.cos(k*1.2566)*(wr-.14)/2,side*(W/2-.05));sp.rotation.z=-k*1.2566;}
      mesh(V,new T.CylinderGeometry(.19,.19,.04,20),M.rubber,x,wr,side*(W/2-.075)).rotation.x=Math.PI/2;
      void tire;
    }
    // Speil.
    box(V,5.12,1.62,side*(W/2+.2),.1,.3,.2,M.plastic);box(V,5.1,1.5,side*(W/2+.08),.05,.05,.22,M.plastic);
  }
  // Markise i børstet aluminium langs takkanten og trinn under skyvedøra (mot kameraet).
  {const g=new RoundedBoxGeometry(3.9,.12,.14,3,.04);mesh(V,g,M.alu,2.55,2.6,W/2+.02);}
  box(V,3.55,.3,W/2+.12,.8,.04,.26,M.alu);
  // Frontrute, lykter og støtfanger.
  {const g=new T.PlaneGeometry(W-.36,1.0);const ws=mesh(V,g,M.glass,5.13,1.9,0);ws.rotation.set(0,Math.PI/2,0);ws.rotateX(-Math.atan2(.52,.84));ws.position.x+=.02;}
  for(const z of [-.72,.72]){box(V,5.93,1.08,z,.06,.2,.34,M.lamp);box(V,.0,1.3,z*1.25,.04,.5,.12,M.tail);}
  box(V,5.9,.58,0,.2,.3,W-.1,M.plastic);box(V,.05,.55,0,.14,.26,W-.1,M.plastic);
  // Kontaktskygge under bilen.
  const sh=mesh(V,new T.PlaneGeometry(Lv+1,W+1.1),new T.MeshBasicMaterial({color:'#000',transparent:true,opacity:.5,depthWrite:false}),Lv/2,.03,0);
  sh.rotation.x=-Math.PI/2;sh.castShadow=false;sh.renderOrder=2;
  // Plassert med siden og skyvedøra mot kameraet, fronten mot høyre og lett dreid mot oss.
  V.position.set((PAD.x0+PAD.x1)/2-Lv/2+.15,PAD.y+.02,(PAD.z0+PAD.z1)/2-.5);
  V.rotation.y=deg(-12);
  V.updateMatrixWorld(true);
}
