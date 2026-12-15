// Hytteterrassens utvidelser: holmen med naust, brygge og båt, og bobilen på grusplassen nedenfor
// terrassen. Stua innenfor skyvedøra ligger i hytte-stue.js (bygget og bakt i Blender). Alt er prosedyrisk med faste frø. Mål i meter, i settets
// koordinater (hytteveggen i x = -1,52, figuren i origo når den står ute).
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hash,material,mesh,box} from './set-materials.js';

// Stua: innvendige mål (samme som i scripts/hytte/stue.py). Gavlen mot vannet er glass fra gulv til tak.
export const ROOM={x0:-6.6,x1:-1.78,z0:-2.5,z1:7.3,h:2.75,win:{x0:-6.48,x1:-1.9,y0:0,y1:2.6}};
// Der figuren står inne i stua, per format (settets x), og hvor langt inn i rommet (settets z).
export const INSIDE={wide:-3.4,tall:-3.15,square:-3.5,z:.9};
// Oppbygd grusplass for bobilen.
export const PAD={x0:4.4,x1:11.6,z0:-21.6,z1:-16.2,y:-2.6};

const sm=T.MathUtils.smoothstep;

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
