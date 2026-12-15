// Hytteterrasse · siste kveldssol.
// Sola har akkurat gått ned bak åsen bak oss. Terrassen ligger i skygge, fjellet på den andre siden
// av vannet har fortsatt en stripe lys, og skyvedøren til venstre står på gløtt mot en varm stue.
// Alt er bygget prosedyrisk i Three.js med faste frø, slik at samme tidspunkt gir samme bilde ved
// avspilling, spoling og opptak. Mål i meter. Figuren står i origo og ser mot +Z (kameraet).
//
// Rammeverk for hele miljøet (redigerbare profiler ligger samlet her):
//   - Hytteveggen ligger i x = WALL, terrassens ytterkant i x = EDGE og z = FRONT.
//   - Én formidé går igjen: den avrundede enden på den faste benken (radius ROUND) gjentas i
//     armlenenes forkant og bordkanten.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {hash,noise,material,mesh,box,batch} from './set-materials.js';
import {addJettyAndBoat,addVan,ROOM,PAD,INSIDE} from './hytte-detaljer.js';
import {addStue} from './hytte-stue.js';

export const WALL=-1.52;        // hytteveggens ytterflate
export const EDGE=1.92;         // terrassens ytterkant mot høyre
export const FRONT=-3.3;        // terrassens ytterkant bak figuren
const BACK=7.4;                 // terrassen fortsetter bak kameraet
const CORNER=-2.62;             // hjørnet der hytteveggen svinger inn
const EAVE=2.46;                // underkant takutstikk
const OVERHANG=1.32;            // takutstikkets dybde ut fra veggen
const DOOR={z0:-.62,z1:1.62,h:2.12,open:.62}; // skyvedør: karmåpning og hvor langt fløyen er skjøvet
const BENCH={z0:-2.44,z1:-.96,depth:.5,seat:.44};
const ROUND=.25;                // radius på benkens avrundede ende, gjentatt i armlener og bord
const EYE=new T.Vector3(0,1.06,4.85); // standard kameraposisjon (hel figur, avstand 100)
const LAKE=-10.5;               // vannflaten under terrassedekket
const deg=T.MathUtils.degToRad;

// ---------------------------------------------------------------- teksturer
function canvasTexture(w,h,draw,{repeat=true,color=true}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');draw(ctx,w,h);
  const t=new T.CanvasTexture(c);
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=8;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}
function pixels(w,h,fn,opts){
  return canvasTexture(w,h,(ctx)=>{
    const img=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=(x+y*w)*4,[r,g,b]=fn(x/w,y/h,x,y);
      img.data[k]=r;img.data[k+1]=g;img.data[k+2]=b;img.data[k+3]=255;
    }
    ctx.putImageData(img,0,0);
  },opts);
}
// Langved: fibrene går langs v. Kvister legges sjelden og forskjøvet per bord via UV.
function grain(u,v,seed,{rings=90,knots=0}){
  const warp=noise(u*3+seed,v*2.2)*2.4+noise(u*8,v*5+seed)*.8;
  let k=0;
  if(knots){
    for(let i=0;i<knots;i++){
      const ku=.2+.6*hash(i,seed+3),kv=hash(i,seed+9),du=(u-ku)*5,dv=(v-kv)*1.6;
      const d=du*du+dv*dv;k+=Math.exp(-d*90);
    }
  }
  const line=noise(u*rings+warp*6+k*9,v*3);
  const fine=noise(u*rings*3.1,v*40+warp);
  return {line,fine,warp,k};
}
function textures(){
  // Værgrått terrassebord: sølvgrått med brune porer der fibrene er åpne.
  const deck=pixels(256,1024,(u,v)=>{
    const g=grain(u,v,1,{rings:26,knots:3});
    const s=.80+.14*g.line+.09*g.fine-.05*Math.pow(noise(u*40,v*300),4)*3-.32*g.k;
    const brown=.5+.5*noise(u*6,v*9);
    return [142*s+8*brown,136*s+3*brown,124*s-4*brown];
  });
  const deckBump=pixels(256,1024,(u,v)=>{
    const g=grain(u,v,1,{rings:26,knots:3});
    const crack=Math.pow(Math.max(0,1-Math.abs(noise(u*30,v*6)-.5)*40),2);
    const s=160+60*g.line+40*g.fine-110*crack-70*g.k;return [s,s,s];
  },{color:false});
  const endgrain=pixels(128,128,(u,v)=>{
    const d=Math.hypot(u-.15,v+.6)*38+noise(u*8,v*8)*2;
    const s=.6+.25*Math.sin(d)+.1*noise(u*40,v*40);
    return [118*s,110*s,100*s];
  });
  // Mørk beiset kledning: tett, rett ved, nesten svart med varm undertone.
  const clad=pixels(256,1024,(u,v)=>{
    const g=grain(u,v,7,{rings:34,knots:1});
    const s=.78+.18*g.line+.08*g.fine-.25*g.k;
    return [52*s,45*s,39*s];
  });
  // Oljet eik til møbler: varm, matt silkeglans, rette fibre.
  const oak=pixels(256,1024,(u,v)=>{
    const g=grain(u,v,13,{rings:48});
    const flake=Math.pow(noise(u*90,v*12),6)*.5;
    const s=.82+.16*g.line+.07*g.fine+flake;
    return [168*s,120*s,78*s];
  });
  const oakBump=pixels(256,512,(u,v)=>{const g=grain(u,v,13,{rings:48});const s=150+70*g.line+30*g.fine;return [s,s,s];},{color:false});
  // Innvendig panel (lys furu i varmt lys).
  const pine=pixels(256,1024,(u,v)=>{
    const g=grain(u,v,21,{rings:22,knots:2});
    const s=.84+.13*g.line+.05*g.fine-.3*g.k;
    return [200*s,150*s,98*s];
  });
  // Melert sandfarget utestoff: kast i to toner, svak kypert.
  const fabric=pixels(512,512,(u,v,x,y)=>{
    const warp=Math.sin((x+y)*.9)*.5+.5;
    const melange=hash(x>>1,y)*.5+hash(x,y>>1)*.5;
    const s=.84+.07*warp+.13*(melange-.5)+.05*noise(u*24,v*24);
    return [196*s,180*s,152*s];
  });
  const fabricBump=pixels(256,256,(u,v,x,y)=>{const s=128+70*Math.sin((x+y)*1.8)*Math.sin((x-y)*.9)+30*hash(x,y);return [s,s,s];},{color:false});
  // Granitt med lav og små korn.
  const granite=pixels(512,512,(u,v,x,y)=>{
    const n=noise(u*14,v*14)*.6+noise(u*60,v*60)*.25+hash(x,y)*.3;
    const lichen=Math.max(0,noise(u*9+3,v*9)-.62)*3;
    const s=.66+.42*n;
    return [150*s+40*lichen,146*s+46*lichen,140*s+18*lichen];
  });
  // Børstet stål: fine striper i én retning.
  const brushed=pixels(64,512,(u,v,x,y)=>{const s=150+60*hash(x,7)+30*noise(u*3,v*40);return [s,s,s];},{color:false});
  // Bjørkenever: hvit med mørke, liggende lenticeller.
  const birch=pixels(256,256,(u,v,x,y)=>{
    const dash=Math.pow(Math.max(0,noise(u*3,v*60)-.62)*3,1.5)+Math.pow(Math.max(0,noise(u*9+4,v*130)-.7)*3,2);
    const s=.86+.1*noise(u*20,v*20)-.7*Math.min(1,dash);
    return [222*s,214*s,198*s];
  });
  return {birch,deck,deckBump,endgrain,clad,oak,oakBump,pine,fabric,fabricBump,granite,brushed};
}

// Plan-UV i meter: fibrene følger aksen `along`. Store og små flater får samme skala.
function woodUV(geometry,along='z',scale=1,offset=[0,0]){
  const p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv;
  const axes={x:0,y:1,z:2};
  for(let i=0;i<p.count;i++){
    const v=[p.getX(i),p.getY(i),p.getZ(i)],nn=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))];
    const a=axes[along];
    const cross=[0,1,2].filter(k=>k!==a).sort((k,l)=>nn[k]-nn[l])[0]; // aksen som ligger i flaten
    uv.setXY(i,v[cross]*scale+offset[0],v[a]*scale+offset[1]);
  }
  uv.needsUpdate=true;return geometry;
}
function tint(geometry,color){
  const c=new Float32Array(geometry.attributes.position.count*3);
  for(let i=0;i<c.length;i+=3){c[i]=color.r;c[i+1]=color.g;c[i+2]=color.b;}
  geometry.setAttribute('color',new T.BufferAttribute(c,3));return geometry;
}

// Avrundet planform: rektangel der den ene enden (eller begge) har halvsirkel.
function roundedPlan(length,width,{front=true,back=false,taper=1}={}){
  const s=new T.Shape(),r=width/2,rf=r*taper;
  s.moveTo(0,-r);
  s.lineTo(length-(front?rf:0),-rf);
  if(front)s.absarc(length-rf,0,rf,-Math.PI/2,Math.PI/2,false);else s.lineTo(length,rf);
  s.lineTo(back?r:0,r);
  if(back)s.absarc(r,0,r,Math.PI/2,Math.PI*1.5,false);else s.lineTo(0,-r);
  return s;
}
// Ekstruderer en planform (x fram, y side) til et liggende element med avrundede kanter.
function slab(shape,thickness,bevel=.006,curve=10){
  const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:curve});
  g.rotateX(-Math.PI/2);g.translate(0,bevel,0);
  return g;
}

// ---------------------------------------------------------------- terrassedekket
function addDeck(group,mats){
  const pitch=.127,width=.12,thick=.028;
  const joists=[];for(let z=FRONT;z<=BACK+.01;z+=.6)joists.push(z);
  const lengths=[4,5,6,7,8]; // antall bjelkefelt per bord (2,4–4,8 m)
  const boards=[],ends=[];
  let col=0;
  for(let x=WALL+.01+width/2;x<EDGE-width/2+.001;x+=pitch,col++){
    // Hvert bord starter på et forskjøvet bjelkefelt, så skjøtene aldri ligger på rekke.
    let j=Math.floor(hash(col,4)*4);
    let start=FRONT;
    const segs=[];
    if(j>0){segs.push([FRONT,FRONT+j*.6]);start=FRONT+j*.6;}
    while(start<BACK-.01){
      const n=lengths[Math.floor(hash(col,segs.length+11)*lengths.length)];
      const end=Math.min(BACK,start+n*.6);segs.push([start,end]);start=end;
    }
    for(const [a,b] of segs){
      const L=b-a-.004;
      const g=new RoundedBoxGeometry(width,thick,L,2,.0045);
      woodUV(g,'z',1/1.15,[hash(col,a*7)*3,hash(a*3,col)*9]);
      const shade=.88+.22*hash(col*3,a*5);
      tint(g,new T.Color(shade,shade*(.985+.03*hash(col,a)),shade*(.97+.04*hash(a,col))));
      g.translate(x+(hash(col,a)-.5)*.003,-thick/2,(a+b)/2);
      boards.push(g);
      for(const z of [a+.0022,b-.0022]){
        const e=new T.PlaneGeometry(width-.006,thick-.006);
        if(z>a+.1)e.rotateY(0);else e.rotateY(Math.PI);
        e.translate(x,-thick/2,z+(z>a+.1?.0001:-.0001));
        ends.push(e);
      }
    }
  }
  const deck=mesh(group,mergeGeometries(boards),mats.deck);deck.castShadow=false;
  for(const g of boards)g.dispose();
  const endMesh=mesh(group,mergeGeometries(ends),mats.endgrain);endMesh.castShadow=false;
  for(const g of ends)g.dispose();
  // Bjelkelag og stendere synes i skyggen under kanten. Endeløs bjelke langs ytterkanten.
  for(const z of joists)box(group,(WALL+EDGE)/2,-.028-.074,z,EDGE-WALL-.05,.148,.048,mats.under);
  const fasciaG=new T.BoxGeometry(.022,.17,BACK-FRONT+.04);woodUV(fasciaG,'z',1/1.15,[.3,.1]);
  mesh(group,fasciaG,mats.deck,EDGE+.011,-.085,(FRONT+BACK)/2);
  const frontG=new T.BoxGeometry(EDGE-WALL+.04,.17,.022);woodUV(frontG,'x',1/1.15,[.7,.4]);
  mesh(group,frontG,mats.deck,(WALL+EDGE)/2,-.085,FRONT-.011);
  // Stendere på svaberget med stålsko.
  for(const z of [FRONT+.3,FRONT+2.1,FRONT+3.9,FRONT+5.7])for(const x of [EDGE-.25,.2]){
    const top=-.17,bottom=terrainHeight(x,z)-.05;
    if(top-bottom<.05)continue;
    box(group,x,(top+bottom)/2,z,.098,top-bottom,.098,mats.under);
    box(group,x,bottom+.04,z,.13,.08,.13,mats.steelDark);
  }
}

// ---------------------------------------------------------------- hytteveggen med skyvedør og takutstikk
function addCabin(group,mats,lights){
  const W=WALL;
  // Kledning: stående tømmermannskledning, mørk beis. Bord og lekter, litt variasjon i bredde.
  const boards=[],battens=[];
  let z=CORNER+.02,k=0;
  while(z<BACK){
    const w=.19+.03*hash(k,2);
    const inDoor=z+w>DOOR.z0-.06 && z<DOOR.z1+.06;
    const g=new T.BoxGeometry(.022,inDoor?.25:EAVE+.2,w-.004);
    woodUV(g,'y',1/1.3,[hash(k,1)*4,hash(1,k)*6]);
    const shade=.9+.18*hash(k,5);tint(g,new T.Color(shade,shade,shade));
    g.translate(W-.011,inDoor?DOOR.h+.125+.04:(EAVE+.2)/2-.03,z+w/2);
    boards.push(g);
    if(!inDoor || z>DOOR.z1){
      const b=new T.BoxGeometry(.026,inDoor?.25:EAVE+.2,.05);
      woodUV(b,'y',1/1.3,[hash(k,8)*4,hash(8,k)*6]);tint(b,new T.Color(shade*.94,shade*.94,shade*.94));
      b.translate(W+.012,inDoor?DOOR.h+.125+.04:(EAVE+.2)/2-.03,z+w);battens.push(b);
    }
    z+=w;k++;
  }
  mesh(group,mergeGeometries([...boards,...battens]),mats.clad);
  // Veggen bak kledningen og mot innsiden, med åpningen holdt fri.
  box(group,W-.14,EAVE/2,(CORNER+DOOR.z0)/2,.24,EAVE+.4,DOOR.z0-CORNER,mats.wallCore);
  box(group,W-.14,EAVE/2,(DOOR.z1+BACK)/2,.24,EAVE+.4,BACK-DOOR.z1,mats.wallCore);
  box(group,W-.14,(DOOR.h+EAVE+.4)/2+.04,(DOOR.z0+DOOR.z1)/2,.24,EAVE+.4-DOOR.h,DOOR.z1-DOOR.z0,mats.wallCore);
  // Hjørnet: veggen svinger inn mot gavlen, med hjørnekasse.
  // Gavlen mot vannet har et panoramavindu (ROOM.win); veggen bygges rundt åpningen.
  {const Gz=CORNER-.12,x0=W-5.4,x1=W,wn=ROOM.win,top=EAVE+.2,bot=-.2;
    box(group,(x0+wn.x0)/2,EAVE/2,Gz,wn.x0-x0,EAVE+.4,.24,mats.wallCore);
    box(group,(wn.x1+x1)/2,EAVE/2,Gz,x1-wn.x1,EAVE+.4,.24,mats.wallCore);
    box(group,(wn.x0+wn.x1)/2,(bot+wn.y0)/2,Gz,wn.x1-wn.x0,wn.y0-bot,.24,mats.wallCore);
    box(group,(wn.x0+wn.x1)/2,(wn.y1+top)/2,Gz,wn.x1-wn.x0,top-wn.y1,.24,mats.wallCore);}
  const gable=[];
  for(let i=0;i<16;i++){
    const g=new T.BoxGeometry(.19,EAVE+.2,.022);woodUV(g,'y',1/1.3,[hash(i,30)*4,hash(30,i)*5]);
    const gx=W-.12-i*.195;if(gx>ROOM.win.x0-.1 && gx<ROOM.win.x1+.1)continue;
    g.translate(gx,(EAVE+.2)/2-.03,CORNER-.001);gable.push(g);
  }
  mesh(group,mergeGeometries(gable),mats.clad);
  box(group,W+.012,(EAVE+.2)/2-.03,CORNER+.03,.05,EAVE+.2,.1,mats.clad);
  box(group,W-.05,(EAVE+.2)/2-.03,CORNER-.03,.12,EAVE+.2,.05,mats.clad);
  // Sokkel ned mot fjellet under dekket.
  box(group,W-.1,-.35,(CORNER+BACK)/2,.3,.6,BACK-CORNER,mats.concrete);

  // ---- takutstikk: synlig tykkelse, vindski og underside med panel
  const roofT=.26,roofX0=W-.26,roofX1=W+OVERHANG;
  box(group,(roofX0+roofX1)/2,EAVE+.03+roofT/2,(CORNER-.42+BACK)/2,roofX1-roofX0,roofT,BACK-CORNER+.42,mats.roofCore);
  const soffit=[];
  for(let i=0;i*0.098<roofX1-W;i++){
    const g=new T.BoxGeometry(.094,.016,BACK-CORNER+.38);woodUV(g,'z',1/1.3,[hash(i,40)*3,hash(40,i)*7]);
    g.translate(W+.05+i*.098,EAVE+.022,(CORNER-.4+BACK)/2);soffit.push(g);
  }
  mesh(group,mergeGeometries(soffit),mats.soffit).castShadow=false;
  const fascia=new T.BoxGeometry(.032,.3,BACK-CORNER+.46);woodUV(fascia,'z',1/1.3,[.2,.4]);
  mesh(group,fascia,mats.clad,roofX1+.016,EAVE+.15,(CORNER-.44+BACK)/2);
  const gableFascia=new T.BoxGeometry(roofX1-roofX0+.07,.3,.032);woodUV(gableFascia,'x',1/1.3,[.5,.2]);
  mesh(group,gableFascia,mats.clad,(roofX0+roofX1)/2+.02,EAVE+.15,CORNER-.43);
  // Takrenne i sinkgrått stål med kroker.
  const gutter=mesh(group,new T.CylinderGeometry(.055,.055,BACK-CORNER+.4,16,1,true,0,Math.PI),mats.zinc,roofX1+.09,EAVE+.06,(CORNER-.4+BACK)/2);
  gutter.rotation.set(Math.PI/2,0,Math.PI/2);gutter.material.side=T.DoubleSide;
  // Torvtak: sedum og gress langs kanten bryter silhuetten mot himmelen.
  const sod=[];
  for(let i=0;i<220;i++){
    const zz=CORNER-.4+hash(i,51)*(BACK-CORNER+.4),xx=roofX1-.06-hash(i,52)*.5;
    const g=new T.ConeGeometry(.012+.02*hash(i,53),.05+.09*hash(i,54),5);
    g.rotateZ((hash(i,55)-.5)*.6);g.translate(xx,EAVE+.03+roofT+.03,zz);
    const s=.7+.5*hash(i,56);tint(g,new T.Color(.30*s,.33*s,.18*s));sod.push(g);
  }
  mesh(group,mergeGeometries(sod),mats.sod).castShadow=false;

  // ---- skyvedør: karm, falser, terskel, skinne, fast felt og skjøvet fløy
  const D=DOOR,mid=(D.z0+D.z1)/2,panelW=(D.z1-D.z0)/2+.04;
  const frame=mats.doorFrame;
  box(group,W-.02,D.h+.04,mid,.2,.08,D.z1-D.z0+.16,frame);            // overkarm
  box(group,W-.02,D.h/2,D.z0-.04,.2,D.h+.08,.08,frame);               // sidekarm
  box(group,W-.02,D.h/2,D.z1+.04,.2,D.h+.08,.08,frame);
  box(group,W+.035,.012,mid,.15,.024,D.z1-D.z0+.12,mats.threshold);   // terskel i eik
  box(group,W+.09,.026,mid,.022,.03,D.z1-D.z0+.12,mats.steelDark);    // nedre skinne
  box(group,W+.07,D.h-.005,mid,.05,.03,D.z1-D.z0+.12,mats.steelDark); // øvre skyveskinne
  function leaf(z0,x){
    const leafG=new T.Group();group.add(leafG);
    const t=.052,h=D.h-.04,y=.02+h/2;
    const zc=z0+panelW/2;
    box(leafG,x,y,z0+.035,t,h,.07,frame);
    box(leafG,x,y,z0+panelW-.035,t,h,.07,frame);
    box(leafG,x,.02+.06,zc,t,.12,panelW,frame);
    box(leafG,x,.02+h-.04,zc,t,.08,panelW,frame);
    // Glasslist og glass med synlig kant.
    box(leafG,x+.02,y+.02,zc,.012,h-.2,panelW-.15,mats.glassEdge).castShadow=false;
    const glass=mesh(leafG,new T.PlaneGeometry(panelW-.15,h-.2),mats.glass,x+.027,y+.02,zc);
    glass.rotation.y=Math.PI/2;glass.castShadow=false;glass.receiveShadow=false;
    return {leafG,zc,x};
  }
  const fixed=leaf(D.z1-panelW,W-.03);
  const moving=leaf(D.z0+D.open,W+.035);
  // Håndtak på fløyens forkant: stående stang i børstet stål med to fester.
  const hz=D.z0+D.open+.035;
  mesh(moving.leafG,new T.CylinderGeometry(.011,.011,.38,14),mats.steel,W+.11,1.02,hz);
  for(const y of [.86,1.18]){
    const arm=mesh(moving.leafG,new T.CylinderGeometry(.007,.007,.05,10),mats.steel,W+.085,y,hz);arm.rotation.z=Math.PI/2;
  }
  lights.leaf=moving.leafG;

  // Varmt lys gjennom åpningen: et skrått, smalt felt over bordene. Karmen og fløyen former
  // feltet i skyggekartet. Fargen er varm, men styrken holder fargestikket lokalt.
  const spill=new T.SpotLight('#ffb070',0,0,deg(34),.35,1.35);
  spill.position.set(W-2,1.7,-1.26);spill.target.position.set(1.1,.45,1.5);
  spill.castShadow=true;spill.shadow.mapSize.set(1024,1024);spill.shadow.bias=-.0002;spill.shadow.normalBias=.01;
  spill.shadow.camera.near=.5;spill.shadow.camera.far=9;
  group.add(spill,spill.target);lights.spill=spill;
}

// ---------------------------------------------------------------- fast benk med avrundet ende og vedrom
function addBench(group,mats){
  const {z0,z1,depth,seat}=BENCH,x0=WALL,len=z1-z0;
  // Planform: lengde langs z, avrundet ende ved z1. Shape-koordinater: x langs benken, y inn fra veggen.
  const top=slab(roundedPlan(len,depth,{front:true}),.045,.008,20);
  woodUV(top,'x',1/1.1,[.3,.2]);
  const m=mesh(group,top,mats.oak);m.rotation.y=-Math.PI/2;m.position.set(x0+depth/2,seat-.045,z0);
  // Inntrukket sokkel: følger samme rundingen, 7 cm inn.
  const plinth=slab(roundedPlan(len-.68,depth-.14,{front:false}),seat-.09,.004,20);
  woodUV(plinth,'y',1/1.3,[.1,.5]);
  const p=mesh(group,plinth,mats.clad);p.rotation.y=-Math.PI/2;p.position.set(x0+depth/2-.07+.07,0,z0);
  // Vedrom i enden: åpen nisje under den runde enden, bunnplate, skillevegg og kløyvd bjørkeved
  // med endeveden ut mot dekket.
  const nz0=z1-.66,nz1=z1-.12;
  box(group,x0+.24,.015,(nz0+nz1)/2,.4,.03,nz1-nz0,mats.clad);
  box(group,x0+.24,seat/2-.02,nz0-.01,.4,seat-.09,.025,mats.clad);
  for(let r=0;r<3;r++)for(let c=0;c<5;c++){
    if(r===2 && c>2)continue;
    const z=nz0+.07+c*.098+(r%2)*.045,y=.075+r*.083;
    if(z>nz1-.03)continue;
    const rr=.04+.008*hash(c,r+5),birch=hash(r,c+2)>.3;
    const log=mesh(group,new T.CylinderGeometry(rr,rr*1.04,.32,9,1,true),birch?mats.birch:mats.pineLog,x0+.22,y,z);
    log.rotation.set(hash(c,r)*2,0,Math.PI/2);
    const end=mesh(group,new T.CircleGeometry(rr*.97,9),mats.endgrain,x0+.22+.161,y,z);end.rotation.set(hash(c,r)*2,Math.PI/2,0);
  }
  // Én sammenhengende sittepute som følger rundingen.
  const cushion=slab(roundedPlan(len-.02,depth-.04,{front:true}),.09,.035,20);
  const pos=cushion.attributes.position;
  for(let i=0;i<pos.count;i++){ // svak kompresjon mot midten der man har sittet
    const y=pos.getY(i);if(y<.05)continue;
    const along=pos.getX(i)/len,across=pos.getZ(i)/(depth/2);
    pos.setY(i,y-.012*Math.exp(-Math.pow((along-.62)/.16,2))*(1-across*across)+.004*Math.sin(along*31));
  }
  cushion.computeVertexNormals();woodUV(cushion,'x',1/.5,[0,0]);
  const c=mesh(group,cushion,mats.fabric);c.rotation.y=-Math.PI/2;c.position.set(x0+depth/2,seat,z0+.01);
  // Et sammenbrettet ullpledd og en lue på benken: få, presise spor etter folk.
  const throwG=new RoundedBoxGeometry(.32,.05,.42,3,.02);
  const th=mesh(group,throwG,mats.wool,x0+.26,seat+.11,z0+.45);th.rotation.y=.12;
}

// ---------------------------------------------------------------- loungestol i oljet eik
// Lokale koordinater: forkant mot +z, setet sentrert i x. Armlenet smalner mot den runde forkanten.
function chair(mats,{seed=0}={}){
  const g=new T.Group();
  const W=.7,Dp=.66,seat=.33,arm=.56,rake=deg(14);
  const legT=.042;
  function part(geometry,mat,x,y,z,rx=0,ry=0,rz=0,along='y'){
    woodUV(geometry,along,1/.7,[hash(seed,x*9)*2,hash(z*7,seed)*3]);
    const o=mesh(g,geometry,mat,x,y,z);o.rotation.set(rx,ry,rz);return o;
  }
  for(const side of [-1,1]){
    const x=side*(W/2-.02);
    // Armlen: planform med rund forkant (samme radius-idé som benken), smalner fra 7 til 4,6 cm.
    const armShape=new T.Shape();
    const L=Dp+.06,wb=.07,wf=.046;
    armShape.moveTo(0,-wb/2);armShape.lineTo(L-wf/2,-wf/2);
    armShape.absarc(L-wf/2,0,wf/2,-Math.PI/2,Math.PI/2,false);
    armShape.lineTo(0,wb/2);armShape.closePath();
    const armG=slab(armShape,.03,.008,16);
    woodUV(armG,'x',1/.7,[hash(seed,side)*2,0]);
    const a=mesh(g,armG,mats.oak);a.rotation.y=-Math.PI/2;a.position.set(x,arm-.03,-Dp/2-.03);
    // Fremre bein: tappet inn under armlenet, svakt skråstilt.
    part(new RoundedBoxGeometry(legT,arm-.03,legT*1.15,2,.008),mats.oak,x,(arm-.03)/2,Dp/2-.05,deg(-3));
    // Bakre bein fortsetter som ryggstolpe i én skrå linje.
    part(new RoundedBoxGeometry(legT,.5,legT*1.2,2,.008),mats.oak,x,.25,-Dp/2+.05,deg(6));
    // Sidevange under setet bærer setelistene.
    part(new RoundedBoxGeometry(.03,.07,Dp-.04,2,.008),mats.oak,x-side*.008,seat-.05,0,0,0,0,'z');
  }
  // Fremre og bakre tverrstykke, og fire seteribber som putene hviler på (synlige i glipen).
  part(new RoundedBoxGeometry(W-.06,.07,.03,2,.008),mats.oak,0,seat-.05,Dp/2-.04,0,0,0,'x');
  part(new RoundedBoxGeometry(W-.06,.06,.03,2,.008),mats.oak,0,seat-.06,-Dp/2+.06,0,0,0,'x');
  for(let i=0;i<4;i++)part(new RoundedBoxGeometry(W-.08,.016,.05,1,.004),mats.oak,0,seat-.012,-Dp/2+.14+i*.13,0,0,0,'x');
  // Buet rygg: to bøyde ryggstolper og et laminert, svungent øvre ryggbrett.
  const back=new T.Group();back.position.set(0,seat-.02,-Dp/2+.06);back.rotation.x=-rake;g.add(back);
  for(const side of [-1,1]){
    const post=new RoundedBoxGeometry(.04,.56,.04,2,.008);woodUV(post,'y',1/.7,[hash(seed,side*3),0]);
    const o=mesh(back,post,mats.oak,side*(W/2-.03),.28,0);o.rotation.z=side*deg(1.5);
  }
  const arc=new T.CylinderGeometry(.72,.72,.1,40,1,true,-deg(28),deg(56));
  // Tykkelse på brettet: indre og ytre flate + kanter, laget som en bøyd plate.
  const plate=new T.BoxGeometry(W-.04,.1,.024,24,1,1);const pp=plate.attributes.position;
  for(let i=0;i<pp.count;i++){const x=pp.getX(i);pp.setZ(i,pp.getZ(i)-.11*(1-Math.cos(x/.72))*4.2);}
  plate.computeVertexNormals();woodUV(plate,'x',1/.7,[hash(seed,9),0]);
  mesh(back,plate,mats.oak,0,.52,-.005);arc.dispose();
  // Puter: sete og rygg, melert utestoff. Lett krone på toppen, kompresjon mot rammen, kantbånd.
  const cushion=(w,h,d,crown)=>{
    const c=new RoundedBoxGeometry(w,h,d,5,.028);const p=c.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/(w/2),y=p.getY(i),z=p.getZ(i)/(d/2);
      const dome=(1-x*x*x*x)*(1-z*z*z*z);
      if(y>0)p.setY(i,y+crown*dome);else p.setY(i,y+crown*.25*dome);
      p.setX(i,p.getX(i)*(1-.015*Math.max(0,y/h)));
    }
    c.computeVertexNormals();woodUV(c,'z',1/.45,[hash(seed,w)*2,0]);
    const welt=[];
    for(const yy of [h/2-.004,-h/2+.004]){
      const r=.022,hw=w/2-r*.6,hd=d/2-r*.6;
      const path=new T.CurvePath();
      const pts=[];
      for(let k=0;k<=64;k++){
        const a=k/64*Math.PI*2,cx=Math.cos(a),cz=Math.sin(a);
        const sx=Math.sign(cx)*Math.pow(Math.abs(cx),.18),sz=Math.sign(cz)*Math.pow(Math.abs(cz),.18);
        const px=sx*hw,pz=sz*hd,dome=(1-Math.pow(px/(w/2),4))*(1-Math.pow(pz/(d/2),4));
        pts.push(new T.Vector3(px,yy+(yy>0?crown*dome*.35:0),pz));
      }
      const curve=new T.CatmullRomCurve3(pts,true);
      welt.push(new T.TubeGeometry(curve,96,.0045,6,true));
      path.curves.length=0;
    }
    return {body:c,welt:mergeGeometries(welt)};
  };
  const sc=cushion(W-.1,.11,Dp-.08,.018);
  mesh(g,sc.body,mats.fabric,0,seat+.052,.005);mesh(g,sc.welt,mats.fabricDark,0,seat+.052,.005);
  const bc=cushion(W-.12,.09,.5,.014);
  const bcm=mesh(back,bc.body,mats.fabric,0,.33,.075);bcm.rotation.x=Math.PI/2+deg(4);
  const bwm=mesh(back,bc.welt,mats.fabricDark,0,.33,.075);bwm.rotation.x=Math.PI/2+deg(4);
  return g;
}

// ---------------------------------------------------------------- lite bord, kopper og termokanne
function sideTable(mats){
  const g=new T.Group();
  const r=.24,h=.46;
  // Rund plate med avrundet kant (samme radius som benkenden), dreid profil.
  const prof=[[0,h-.03],[r-.012,h-.03],[r-.003,h-.026],[r,h-.017],[r-.002,h-.006],[r-.01,h],[0,h]].map(([x,y])=>new T.Vector2(x,y));
  const top=new T.LatheGeometry(prof,64);woodUV(top,'x',1/.6,[.4,.2]);
  // Lathe-normaler peker riktig; UV fra planprojeksjon gir fibre over hele platen.
  mesh(g,top,mats.oak);
  // Tre bein i oljet eik, svakt utoverskrådd, med et tynt kryss under.
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.3;
    const leg=new RoundedBoxGeometry(.03,h-.03,.03,2,.007);woodUV(leg,'y',1/.6,[i,0]);
    const o=mesh(g,leg,mats.oak,Math.cos(a)*.14,(h-.03)/2,Math.sin(a)*.14);
    o.rotation.set(Math.sin(a)*deg(5),0,-Math.cos(a)*deg(5));
  }
  const ring=mesh(g,new T.TorusGeometry(.135,.008,8,48),mats.oak,0,.13,0);ring.rotation.x=Math.PI/2;
  return {group:g,top:h};
}
// Dreid kopp: fotring, veggtykkelse, kant, glasur med svak variasjon og en menisk i kaffen.
function cup(mats,{height=.086,radius=.04,belly=0,seed=1}={}){
  const g=new T.Group();
  const h=height,r=radius,wall=.0048,foot=r*.62;
  const outer=y=>r*(.86+.14*Math.pow(y/h,.7))+belly*Math.sin(Math.PI*y/h)*r;
  const pts=[[0,.009],[foot-.006,.009],[r-wall-.004,.012]];
  for(let i=1;i<=10;i++){const y=.012+(h-.014)*i/10;pts.push([outer(y)-wall,y]);}
  pts.push([outer(h)-wall*.4,h+.0006],[outer(h)+.0004,h-.0012]);
  for(let i=10;i>=1;i--){const y=.008+(h-.012)*i/10;pts.push([outer(y),y]);}
  pts.push([foot+.006,.0065],[foot+.002,.0045],[foot,.0002],[foot-.004,0],[foot-.006,.004],[0,.004]);
  const lathe=new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),56);
  // Dreiespor og svak ovalitet: håndlaget, ikke maskinrund.
  const p=lathe.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),rad=Math.hypot(x,z);
    const wob=1+.012*Math.sin(2*a+seed)+.004*Math.sin(3*a+seed*2)+.006*Math.sin(y*260+seed)*(y>.01?1:0);
    p.setXYZ(i,x*wob,y,z*wob);
    // Glasuren er tynnere på kanten og samler seg ved foten.
    const t=y/h,c=new T.Color().setHSL(.11+.01*Math.sin(a*3+seed),.16+.06*t,.38+.08*t-.12*Math.max(0,1-y/.016));
    if(y>h-.003)c.offsetHSL(0,-.04,-.09);
    if(y<.006 && rad>foot-.008)c.setRGB(.55,.45,.36); // uglasert fotring i brent leire
    colors.push(c.r,c.g,c.b);
  }
  lathe.setAttribute('color',new T.Float32BufferAttribute(colors,3));lathe.computeVertexNormals();
  mesh(g,lathe,mats.glaze);
  // Kaffe med menisk: flaten krummer svakt opp mot veggen.
  const hc=h-.016,ri=outer(hc)-wall;
  const liquid=new T.LatheGeometry([[0,hc],[ri*.8,hc],[ri*.95,hc+.0005],[ri,hc+.0016]].map(([x,y])=>new T.Vector2(x,y)),48);
  mesh(g,liquid,mats.coffee).castShadow=false;
  // Hank: flat bøyle med fortykkede overganger mot koppveggen.
  const yA=h*.78,yB=h*.26;
  const curve=new T.CatmullRomCurve3([
    new T.Vector3(outer(yA)-.002,yA,0),new T.Vector3(outer(yA)+.016,yA+.004,0),
    new T.Vector3(outer((yA+yB)/2)+.026,(yA+yB)/2,0),new T.Vector3(outer(yB)+.014,yB-.003,0),new T.Vector3(outer(yB)-.002,yB,0)]);
  const handle=new T.TubeGeometry(curve,32,.0052,10,false);
  handle.scale(1,1,1.55);
  const hc2=[];for(let i=0;i<handle.attributes.position.count;i++)hc2.push(.62,.5,.37);
  handle.setAttribute('color',new T.Float32BufferAttribute(hc2.map((v,i)=>v*(i%3===0?1:1)),3));
  const handleColors=handle.attributes.color;
  for(let i=0;i<handleColors.count;i++){const c=new T.Color().setHSL(.11,.18,.44);handleColors.setXYZ(i,c.r,c.g,c.b);}
  mesh(g,handle,mats.glaze);
  for(const [y,s] of [[yA,1],[yB,.9]]){
    const blob=new T.SphereGeometry(.0085*s,12,8);blob.scale(.7,1.1,1);
    const bc=[];for(let i=0;i<blob.attributes.position.count;i++){const c=new T.Color().setHSL(.11,.18,.44);bc.push(c.r,c.g,c.b);}
    blob.setAttribute('color',new T.Float32BufferAttribute(bc,3));
    mesh(g,blob,mats.glaze,outer(y)+.001,y,0);
  }
  return g;
}
function thermos(mats){
  const g=new T.Group();
  const prof=[[0,0],[.05,0],[.056,.004],[.058,.012],[.058,.15],[.054,.17],[.043,.19],[.036,.196],[.036,.2]].map(([x,y])=>new T.Vector2(x,y));
  const body=new T.LatheGeometry(prof,48);mesh(g,body,mats.thermos);
  // Lokk i to deler: krage og knott, med tydelig skillelinje.
  const lidP=[[0,.226],[.012,.226],[.016,.218],[.034,.212],[.04,.206],[.04,.198],[.0,.198]].map(([x,y])=>new T.Vector2(x,y));
  mesh(g,new T.LatheGeometry(lidP,40),mats.steel);
  mesh(g,new T.TorusGeometry(.0365,.0018,6,40),mats.rubber,0,.199,0).rotation.x=Math.PI/2;
  // Helletut: avflatet trakt ut fra krage.
  const spout=new T.CylinderGeometry(.009,.016,.04,16,1,true);spout.rotateZ(-deg(62));spout.scale(1,1,.7);
  const s=mesh(g,spout,mats.steel,.044,.192,0);s.material.side=T.DoubleSide;
  // Bøylehank bak.
  const curve=new T.CatmullRomCurve3([new T.Vector3(-.04,.185,0),new T.Vector3(-.085,.17,0),new T.Vector3(-.088,.09,0),new T.Vector3(-.058,.05,0)]);
  const handle=new T.TubeGeometry(curve,24,.008,10,false);handle.scale(1,1,1.4);mesh(g,handle,mats.thermosHandle);
  return g;
}

// ---------------------------------------------------------------- terreng: svaberg, lyng, furu, vann og åsrygger
// Høydefunksjon for nærterrenget i ekte meter. Svaberget løfter seg mot hytta og faller mot vannet.
export function terrainHeight(x,z){
  const s=(x-EDGE)*.62-(z-FRONT)*.78;             // avstand ut mot vannet (høyre og framover)
  // Faller jevnt til vannkanten ved s ≈ 33 m og fortsetter under vannflaten.
  const fall=-.42-9.9*T.MathUtils.smoothstep(s,-1,34)-.6*Math.max(0,s-31);
  const dome=.55*Math.sin(x*.21+1.3)*Math.cos(z*.17+.4)+.32*noise(x*.11+20,z*.11+5)+.12*noise(x*.6,z*.6);
  const back=T.MathUtils.smoothstep(-s,0,10)*.9*T.MathUtils.smoothstep(z,-20,-4);   // bakover og inn mot hytta stiger fjellet
  let h=fall+dome*(.35+.65*T.MathUtils.smoothstep(s,0,6))+back;
  // Under dekket og foran hytta ligger berget minst 30 cm under terrassebordene.
  const under=T.MathUtils.smoothstep(x,WALL-1.5,WALL-.3)*(1-T.MathUtils.smoothstep(x,EDGE-.1,EDGE+.5))*T.MathUtils.smoothstep(z,FRONT-.5,FRONT+.1);
  h=T.MathUtils.lerp(h,Math.min(h,-.34-.12*noise(x*.8,z*.8)),under);
  // Under hytta ligger grunnen under gulvet, og utenfor gavlen faller berget bort fra vinduet.
  const sm=T.MathUtils.smoothstep;
  const house=sm(x,ROOM.x0-2.5,ROOM.x0-.6)*(1-sm(x,WALL-.4,WALL+.2))*sm(z,CORNER-9,CORNER-.6);
  h=T.MathUtils.lerp(h,Math.min(h,-.5-.1*(CORNER-z>0?Math.min(CORNER-z,9):0)),house);
  // Oppbygd grusplass for bobilen nedenfor terrassen.
  const pad=sm(x,PAD.x0-1.6,PAD.x0)*(1-sm(x,PAD.x1,PAD.x1+1.8))*sm(z,PAD.z0-1.8,PAD.z0)*(1-sm(z,PAD.z1,PAD.z1+1.6));
  return T.MathUtils.lerp(h,PAD.y,pad);
}
// Komprimerer avstand radielt fra standardøyet slik at fjerne former holder vinkelen innenfor kameraets
// rekkevidde (far = 150). Nært (< 28 m) er uendret og gir ekte parallakse.
function compress(x,y,z){
  const dx=x-EYE.x,dz=z-EYE.z,d=Math.hypot(dx,dz);
  if(d<28)return [x,y,z];
  const dd=28+112*(1-Math.exp(-(d-28)/900));
  const k=dd/d;return [EYE.x+dx*k,EYE.y+(y-EYE.y)*k,EYE.z+dz*k];
}
function hazeColor(color,dist,sky){
  const a=1-Math.exp(-dist/2600);return color.lerp(sky,Math.min(.92,a));
}
const SKY_LOW=new T.Color('#a9b3c8');
function addLand(group,mats){
  // Nærterreng (rutenett i ekte meter), vertex-farger: granitt, lav, lyng i sprekker.
  const nx=150,nz=120,x0=-14,x1=46,z0=-50,z1=9;
  const g=new T.PlaneGeometry(1,1,nx-1,nz-1),p=g.attributes.position,colors=[],c=new T.Color();
  const rock=new T.Color('#c9c3b9'),wet=new T.Color('#6d6a66'),heath=new T.Color('#6a5a46'),moss=new T.Color('#7a7c52');
  for(let r=0;r<nz;r++)for(let k=0;k<nx;k++){
    const i=r*nx+k,u=k/(nx-1),v=r/(nz-1);
    const x=x0+(x1-x0)*Math.pow(u,1),z=z1-(z1-z0)*Math.pow(v,1.25);
    let y=terrainHeight(x,z);
    const veg=noise(x*.35+7,z*.35)*.7+noise(x*1.7,z*1.7)*.3;
    const s=(x-EDGE)*.62-(z-FRONT)*.78;
    // Svaberg: lyse, glattslipte flater med mørkere sprekker der vann renner.
    const crack=Math.pow(Math.max(0,1-Math.abs(noise(x*.9+3,z*.5)-.5)*9),2);
    c.copy(rock).multiplyScalar((.8+.3*noise(x*2.3,z*2.3))*(1-.45*crack));
    if(veg>.52)c.lerp(heath,T.MathUtils.smoothstep(veg,.52,.7));
    if(veg<.3)c.lerp(moss,.35);
    if(s>31)c.lerp(wet,.6);
    const [X,Y,Z]=compress(x,y,z);
    p.setXYZ(i,X,Y,Z);
    hazeColor(c,Math.hypot(x-EYE.x,z-EYE.z),SKY_LOW);
    colors.push(c.r,c.g,c.b);
  }
  g.setIndex(null);
  const idx=[];for(let r=0;r<nz-1;r++)for(let k=0;k<nx-1;k++){const a=r*nx+k;idx.push(a,a+1,a+nx,a+1,a+nx+1,a+nx);}
  g.setIndex(idx);
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)*.25,p.getZ(i)*.25);
  g.computeVertexNormals();
  const land=mesh(group,g,mats.granite);land.castShadow=false;

  // Lyng: lave tuer med varierende farge, tettest i sprekker og langs kanten av dekket.
  const tuft=new T.IcosahedronGeometry(.13,3);{const tp=tuft.attributes.position;for(let i=0;i<tp.count;i++){const k=.65+.55*hash(i,77);tp.setXYZ(i,tp.getX(i)*k,tp.getY(i)*k,tp.getZ(i)*k);}tuft.computeVertexNormals();}tuft.scale(1,.55,1);
  const heather=new T.InstancedMesh(tuft,mats.heather,1400),m=new T.Object3D();
  let n=0;
  for(let i=0;i<7000 && n<1400;i++){
    const x=-6+hash(i,61)*30,z=-26+hash(i,62)*30;
    if(x<EDGE+.15 && z>FRONT-.15 && x>WALL-.3)continue;
    if(x<WALL-.5 && z>CORNER-.2)continue;
    if(x>PAD.x0-.3 && x<PAD.x1+.3 && z>PAD.z0-.3 && z<PAD.z1+.3)continue;
    const veg=noise(x*.35+7,z*.35)*.7+noise(x*1.7,z*1.7)*.3;
    const s=(x-EDGE)*.62-(z-FRONT)*.78;
    if(veg<.46 || s>30)continue;
    const near=Math.min(Math.abs(x-EDGE),Math.abs(z-FRONT));
    if(near>1.2 && hash(i,63)>.55)continue;
    const sc=.45+1.1*hash(i,64);
    m.position.set(x,terrainHeight(x,z)+.02,z);m.rotation.set(0,hash(i,65)*6,0);m.scale.set(sc,sc*(.6+.7*hash(i,66)),sc);
    m.updateMatrix();heather.setMatrixAt(n,m.matrix);
    const col=new T.Color(['#5b4a3e','#4f5737','#6a4f5c','#57503a'][Math.floor(hash(i,67)*4)]).multiplyScalar(.8+.4*hash(i,69));
    heather.setColorAt(n,col);n++;
  }
  heather.count=n;heather.receiveShadow=true;group.add(heather);

  // Vindformede furuer: få, ulike, plassert lavere i hellingen slik at kronene ikke ligger foran lysstripen.
  const pines=[[12.6,-9.6,6.8,.9],[11.5,-19,9.6,.5],[16,-12,10.5,-.5],[7.8,-27,9.2,.35],[19,-6.5,7.2,1.2],[-6.5,-13.5,10,-.25],[24,-18,11,.1]];
  pines.forEach(([x,z,h,lean],i)=>addPine(group,mats,x,terrainHeight(x,z)-.05,z,h,lean,i));

  // Vannet og fjerne åser: vinkler beholdes via komprimering.
  addLakeAndRidges(group,mats);
}
// Furu som tegnet silhuett på kryssede plan: stamme med rødbrun topp, flate, oppbrutte nåleskyer på
// greiner som peker med vinden. Tegnes én gang per frø og belyses av scenens lys (ikke flat fotovegg:
// hvert tre står i ekte dybde og gir parallakse).
const pineCache=new Map();
function pineTexture(seed){
  if(pineCache.has(seed))return pineCache.get(seed);
  const tex=canvasTexture(768,1024,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    const side=hash(seed,1)>.3?1:-1,lean=side*(30+50*hash(seed,8)),cx=w*.5-lean*.4;
    const top=h*.06,trunkAt=t=>[cx+lean*t*t+14*Math.sin(t*4.2+seed)*t,h-t*(h-top)];
    for(let i=0;i<80;i++){
      const t0=i/80,[x0,y0]=trunkAt(t0),[x1,y1]=trunkAt((i+1)/80);
      const r=t0<.5?0:(t0-.5)*2;
      ctx.strokeStyle=`rgb(${Math.round(56+70*r)},${Math.round(46+26*r)},${Math.round(40+14*r)})`;
      ctx.lineWidth=12*(1-t0*.7);ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
    }
    // Krone: 3–5 store, flate nåleskyer i øverste tredjedel, presset til lesiden av vinden.
    const clouds=5+Math.floor(hash(seed,2)*3);
    for(let k=0;k<clouds;k++){
      const t=(k%2?.8:.9)+.06*hash(k,seed+7),[bx,by]=trunkAt(t);
      const off=side*40+(k-(clouds-1)/2)*70+(hash(k,seed+9)-.5)*50,wdt=(150+110*hash(k,seed+4)),hgt=60+40*hash(k,seed+5);
      const mx=bx+off,my=by-6;
      ctx.strokeStyle='rgb(62,48,40)';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(bx,by);ctx.quadraticCurveTo(bx+off*.5,by-4,mx+side*wdt*.3,my);ctx.stroke();
      for(let q=0;q<520;q++){
        const ang=hash(q,k*7+seed)*Math.PI*2,rad=Math.sqrt(hash(q+3,k+seed));
        const px=mx+Math.cos(ang)*rad*wdt*.5,py=my+Math.sin(ang)*rad*hgt*.5;
        const edge=noise(px*.05+seed,py*.05+k);if(rad>.6 && edge<.45)continue;
        const tone=.72+.28*hash(q,k+11)+.35*Math.max(0,(my-py)/hgt);
        ctx.fillStyle=`rgb(${Math.round(58*tone)},${Math.round(76*tone)},${Math.round(52*tone)})`;
        ctx.beginPath();ctx.ellipse(px,py,6+10*hash(q,k+2),4+6*hash(q,k+4),0,0,7);ctx.fill();
      }
      for(let q=0;q<600;q++){
        const ang=-Math.PI*hash(q,k*5+seed+1),rad=.8+.25*hash(q+5,k);
        const px=mx+Math.cos(ang)*rad*wdt*.5,py=my+Math.sin(ang)*rad*hgt*.5;
        const tone=1+.5*hash(q,k+13);
        ctx.strokeStyle=`rgb(${Math.round(66*tone)},${Math.round(88*tone)},${Math.round(60*tone)})`;
        ctx.lineWidth=1.6;const a2=ang+(hash(q,3)-.5)*.9;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.cos(a2)*6,py+Math.sin(a2)*5);ctx.stroke();
      }
    }
  },{repeat:false});
  pineCache.set(seed,tex);return tex;
}
function addPine(group,mats,x,y,z,h,lean,seed){
  const mat=new T.MeshStandardMaterial({map:pineTexture(seed%5),alphaTest:.45,side:T.DoubleSide,roughness:1,color:'#e2e8e4'});
  // Ett plan vendt mot standardkameraet; treet står i ekte dybde og gir parallakse ved kameraflytt.
  const plane=mesh(group,new T.PlaneGeometry(h*.75,h),mat,x,y+h/2,z);
  plane.rotation.y=Math.atan2(EYE.x-x,EYE.z-z);plane.castShadow=false;
}
function addLakeAndRidges(group,mats){
  // Fjerne åsrygger i flere plan. Rygg 1 er fjellet på den andre siden av vannet med lysstripen.
  const layers=[
    {R:2300,crest:[3.2,6.0],shore:-.08,lit:true,color:'#1c2621',seed:2,width:150,haze:.1},
    {R:4800,crest:[4.4,7.6],shore:.18,color:'#4b5868',seed:5,width:150,haze:.35},
    {R:9500,crest:[3.6,6.2],shore:.1,color:'#6f7f98',seed:9,width:150,haze:.5},
    {R:16000,crest:[2.8,4.4],shore:.06,color:'#8e9bb2',seed:13,width:150,haze:.6},
  ];
  const eyeAboveLake=EYE.y-LAKE;
  layers.forEach((L,li)=>{
    const steps=360,pos=[],col=[],idx=[],mpos=[],mcol=[];
    const rows=18;
    for(let s=0;s<=steps;s++){
      const az=deg(-L.width/2+L.width*s/steps);       // 0 = rett fram (−z)
      const a=az*180/Math.PI;
      // Toppunktet: flere skalaer, lys i overgangen, lav mot venstre der hytta skjuler.
      let crest=L.crest[0]+(L.crest[1]-L.crest[0])*(.5+.5*Math.sin(a*.045+L.seed)*Math.cos(a*.021+L.seed*.7));
      crest+=.9*(noise(a*.08+L.seed,1)-.5)+.25*(noise(a*.5,L.seed)-.5);
      // Fjellet bak figuren: en bred, avrundet topp med lysstripen, en lavere kolle til venstre.
      if(li===0)crest+=8.8*Math.exp(-Math.pow((a+3)/19,2))+2.4*Math.exp(-Math.pow((a+34)/9,2))+1.4*(noise(a*.22,7)-.5)+.35*(noise(a*2.6,3)-.5);
      if(li===1)crest+=1.8*(noise(a*.12,3)-.5);
      const shoreAngle=-Math.atan(eyeAboveLake/L.R)*180/Math.PI+L.shore;
      for(let r=0;r<rows;r++){
        const t=r/(rows-1),e=shoreAngle+(crest-shoreAngle)*Math.pow(t,.8);
        const R=L.R;
        const x=EYE.x+Math.sin(az)*R,z=EYE.z-Math.cos(az)*R,y=EYE.y+Math.tan(deg(e))*R;
        const [X,Y,Z]=compress(x,y,z);pos.push(X,Y,Z);
        const base=new T.Color(L.color);
        // Skog i nedre del, berg mot toppen. Lysstripen ligger over 70 % av høyden på rygg 1.
        const rock=T.MathUtils.smoothstep(t+.15*(noise(a*.3,t*4+L.seed)-.5),.55,.85);
        base.lerp(new T.Color(li===0?'#5b5f63':'#6e7c91'),rock*.6);
        // Skogsflekker, bergskorter og bekkefar gir struktur i flaten.
        const mott=noise(a*1.6+L.seed,t*9)*.6+noise(a*5,t*26+L.seed)*.4;
        const gully=Math.pow(Math.max(0,1-Math.abs(Math.sin(a*.9+3*noise(a*.2,t*2)))*6),2)*T.MathUtils.smoothstep(t,.3,.7);
        base.multiplyScalar((li===0?.78:.9)+(li===0?.42:.18)*mott);
        base.lerp(new T.Color(li===0?'#6d6c6a':'#7d8aa0'),gully*(li===0?.45:.2));
        if(L.lit){
          const band=T.MathUtils.smoothstep(t,.2,.3)*(1-T.MathUtils.smoothstep(t,.56,.68))*T.MathUtils.smoothstep(a,-24,-10)*(1-T.MathUtils.smoothstep(a,12,26));
          // Lyset ligger på berg og glisne trær i øvre del, brutt opp av skygger fra kammene.
          const patch=T.MathUtils.smoothstep(noise(a*.55+4,t*7)*.7+noise(a*2.2,t*20)*.3,.28,.55);
          base.lerp(new T.Color('#d8b7a0'),band*(.25+.6*patch));
        }
        base.lerp(new T.Color('#9fa9be'),L.haze*(1-.35*t));
        col.push(base.r,base.g,base.b);
        // Speilbilde: samme form under strandlinjen, mørkere og blåere.
        const er=shoreAngle-(e-shoreAngle)-2*Math.atan(eyeAboveLake/R)*180/Math.PI*.15;
        const ym=EYE.y+Math.tan(deg(er))*R;
        const [MX,MY,MZ]=compress(x,ym,z);mpos.push(MX,MY,MZ);
        const mc=base.clone().lerp(new T.Color('#4a566b'),.3).multiplyScalar(.7);
        mcol.push(mc.r,mc.g,mc.b);
        if(s<steps && r<rows-1){const k=s*rows+r;idx.push(k,k+rows,k+1,k+1,k+rows,k+rows+1);}
      }
    }
    for(const [P,C,mirror] of [[pos,col,false],[mpos,mcol,true]]){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));
      g.setAttribute('color',new T.Float32BufferAttribute(C,3));
      g.setIndex(mirror?idx.map((v,i)=>idx[i-i%3+(2-i%3)]):idx);
      const o=mesh(group,g,mats.far);o.castShadow=o.receiveShadow=false;o.renderOrder=-2+li*0;
    }
  });
  // Vannflaten: gjennomsiktig speil med himmelfarge som tiltar mot horisonten (Fresnel).
  const seg=96,rings=40,pos=[],col=[],idx=[];
  for(let r=0;r<=rings;r++){
    const d=24+(2300-24)*Math.pow(r/rings,2.2);
    for(let s=0;s<=seg;s++){
      const az=deg(-80+160*s/seg);
      const x=EYE.x+Math.sin(az)*d,z=EYE.z-Math.cos(az)*d;
      const [X,Y,Z]=compress(x,LAKE,z);pos.push(X,Y,Z);
      const graze=Math.atan((EYE.y-LAKE)/d);
      const fres=.25+.7*Math.pow(1-Math.min(1,graze/.5),3);
      col.push(fres,0,0);
      if(r<rings && s<seg){const k=r*(seg+1)+s;idx.push(k,k+1,k+seg+1,k+1,k+seg+2,k+seg+1);}
    }
  }
  const wg=new T.BufferGeometry();
  wg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  wg.setAttribute('color',new T.Float32BufferAttribute(col,3));wg.setIndex(idx);
  const water=mesh(group,wg,mats.water);water.castShadow=water.receiveShadow=false;water.renderOrder=1;
}

// ---------------------------------------------------------------- himmel og refleksjonsmiljø
function skyMaterial(){
  return new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,toneMapped:false,
    uniforms:{},
    vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;
    void main(){
      float e=asin(clamp(d.y,-1.,1.));float a=atan(d.x,-d.z);
      // Jordskyggen (kald blå) nederst, Venus-beltet (rosa) over, kveldsblått mot senit.
      vec3 low=vec3(.60,.64,.74),belt=vec3(.80,.70,.70),mid=vec3(.55,.62,.76),top=vec3(.24,.33,.50);
      float t1=smoothstep(.0,.06,e),t2=smoothstep(.06,.22,e),t3=smoothstep(.22,1.1,e);
      vec3 c=mix(low,belt,t1*(1.-t2)*.9+t1*.1);
      c=mix(c,mid,t2);c=mix(c,top,t3);
      // Litt lysere mot vest bak oss (venstre), der sola gikk ned.
      c+=vec3(.06,.03,.0)*smoothstep(.0,1.,-sin(a))*(1.-t3);
      if(e<0.)c=mix(low,vec3(.25,.27,.3),smoothstep(0.,-.2,e));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
}
function environmentMap(renderer){
  // Refleksjonsmiljø for keramikk og stål: himmel, mørk terrasse og en varm dørflate.
  const scene=new T.Scene();
  const sky=new T.Mesh(new T.SphereGeometry(10,48,24),skyMaterial());scene.add(sky);
  const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshBasicMaterial({color:'#2a2826'}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-1;scene.add(floor);
  const door=new T.Mesh(new T.PlaneGeometry(1.1,2),new T.MeshBasicMaterial({color:'#c98a52'}));
  door.position.set(-4,0,0);door.rotation.y=Math.PI/2;scene.add(door);
  const wall=new T.Mesh(new T.PlaneGeometry(14,6),new T.MeshBasicMaterial({color:'#1d1a17'}));
  wall.position.set(-4.05,1,0);wall.rotation.y=Math.PI/2;scene.add(wall);
  const pmrem=new T.PMREMGenerator(renderer);
  const tex=pmrem.fromScene(scene,.02).texture;
  pmrem.dispose();
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  return tex;
}

// ---------------------------------------------------------------- materialer
function makeMaterials(){
  const tx=textures();
  const std=(o)=>new T.MeshStandardMaterial(o);
  const wood=(map,props)=>std({map,roughness:.8,...props});
  return {
    deck:wood(tx.deck,{bumpMap:tx.deckBump,bumpScale:.9,roughness:.88,vertexColors:true}),
    endgrain:wood(tx.endgrain,{roughness:.95}),
    under:material('#3d3934',{roughness:.95}),
    clad:wood(tx.clad,{bumpMap:tx.clad,bumpScale:.4,roughness:.7,vertexColors:true}),
    wallCore:material('#191715',{roughness:.9}),
    concrete:material('#4a4844',{roughness:.95}),
    roofCore:material('#1f1c19',{roughness:.9}),
    soffit:wood(tx.clad,{color:'#9a8c7e',roughness:.8}),
    zinc:material('#6c7073',{metalness:.7,roughness:.45}),
    sod:std({vertexColors:true,roughness:.95}),
    doorFrame:material('#24211e',{roughness:.55}),
    threshold:wood(tx.oak,{roughness:.5}),
    steel:std({color:'#b9bcbd',metalness:1,roughness:.32,roughnessMap:tx.brushed}),
    steelDark:material('#3a3c3d',{metalness:.8,roughness:.45}),
    glass:new T.MeshPhysicalMaterial({color:'#c7d3d8',metalness:0,roughness:.03,transparent:true,opacity:.16,depthWrite:false,envMapIntensity:1.6}),
    glassEdge:material('#6f8f86',{roughness:.2,transparent:true,opacity:.6}),
    insideFloor:wood(tx.oak,{color:'#c9a07a',roughness:.55}),
    pine:wood(tx.pine,{roughness:.7}),
    rug:material('#8a7a66',{roughness:1}),
    wool:std({map:tx.fabric,color:'#8e8a82',roughness:1,bumpMap:tx.fabricBump,bumpScale:.6}),
    brass:material('#a07e4e',{metalness:.85,roughness:.35}),
    lampShade:std({color:'#e8d2b0',emissive:'#ffb46a',emissiveIntensity:1.2,roughness:.9}),
    oak:wood(tx.oak,{bumpMap:tx.oakBump,bumpScale:.25,roughness:.48}),
    birch:std({map:tx.birch,roughness:.9}),
    pineLog:material('#6b4b35',{roughness:.95}),
    fabric:std({map:tx.fabric,roughness:.96,bumpMap:tx.fabricBump,bumpScale:.5}),
    fabricDark:std({map:tx.fabric,color:'#c9bfae',roughness:.95}),
    glaze:new T.MeshPhysicalMaterial({vertexColors:true,roughness:.32,clearcoat:.8,clearcoatRoughness:.18}),
    coffee:new T.MeshPhysicalMaterial({color:'#1e110a',roughness:.06,clearcoat:1}),
    thermos:std({color:'#2f3433',metalness:.55,roughness:.42,roughnessMap:tx.brushed}),
    thermosHandle:material('#252827',{roughness:.6}),
    rubber:material('#151515',{roughness:.8}),
    granite:std({map:tx.granite,vertexColors:true,roughness:.85,bumpMap:tx.granite,bumpScale:1.2}),
    heather:std({roughness:1}),
    bark:std({vertexColors:true,roughness:.95}),
    needles:std({vertexColors:true,roughness:1}),
    far:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false}),
    water:new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,vertexColors:true,
      uniforms:{moment:{value:0}},
      vertexShader:'varying float f;varying vec3 w;void main(){f=color.r;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying float f;varying vec3 w;uniform float moment;
      void main(){
        // Rolig vann: svake krusninger som glir sakte (styrt av tidslinjen), himmel i speilet.
        float rip=sin(w.x*1.7+w.z*.4+moment*.6)*sin(w.z*2.3-moment*.4)*.5+.5;
        vec3 sky=mix(vec3(.30,.35,.44),vec3(.66,.66,.74),f*f);
        float a=clamp(.3+f*.25+.08*rip*f,0.,.65);
        gl_FragColor=vec4(sky*(.96+.06*rip),a);
        #include <colorspace_fragment>
      }`,
    }),
  };
}

// ---------------------------------------------------------------- samlet miljø
// Setepunkt i studioets koordinater (figuren står i origo): x, z på gulvet, yaw i radianer rundt y,
// height = setehøyde. Oppdateres når format eller «Gå inn i hytta» endres; les verdiene når klippet starter.
export const SEAT={x:1.25,y:0,z:-.3,yaw:deg(112),height:.42};

// Som hytteterrasse(), men venter til den bakte stua er hentet.
export async function loadHytteterrasse(renderer){
  const group=hytteterrasse(renderer);
  await group.userData.ready;
  return group;
}

export function hytteterrasse(renderer){
  const group=new T.Group();
  group.name='Hytteterrasse · siste kveldssol';
  const mats=makeMaterials();
  const lights={};
  addDeck(group,mats);
  addCabin(group,mats,lights);
  addBench(group,mats);
  // Den ledige stolen ved figuren er trukket litt ut og vendt mot vannet. Vår stol står i forgrunnen,
  // bare armlenet og den runde forkanten synes. Bordet står mellom, innen rekkevidde.
  const props=new T.Group();props.name='Møbler og bord (flyttbare per format)';
  const free=chair(mats,{seed:1});
  const ours=chair(mats,{seed:2});
  const table=sideTable(mats);
  const cupA=cup(mats,{height:.086,radius:.039,belly:0,seed:1});cupA.position.set(.08,table.top,.07);cupA.rotation.y=deg(-80);
  const cupB=cup(mats,{height:.078,radius:.042,belly:.06,seed:4});cupB.position.set(-.07,table.top,-.07);cupB.rotation.y=deg(150);
  const jug=thermos(mats);jug.position.set(.05,table.top,-.12);jug.rotation.y=deg(205);
  table.group.add(cupA,cupB,jug);
  props.add(free,ours,table.group);
  // Hvert møbel slås sammen per materiale i sin egen lokale ramme (før plassering), slik at det
  // fortsatt kan flyttes per format, men tegnes med langt færre kall.
  for(const piece of [free,ours,table.group]){
    piece.position.set(0,0,0);piece.rotation.set(0,0,0);
    piece.traverse(o=>{if(o.isMesh && o.material.vertexColors && !o.geometry.attributes.color)tint(o.geometry,new T.Color(1,1,1));});
    batch(piece);
  }
  addLand(group,mats);
  const ctx={T,WALL,EDGE,FRONT,BACK,CORNER,EAVE,DOOR,LAKE,EYE,chair,sideTable,cup,thermos,compress,terrainHeight,woodUV,tint,deg};
  const interior=addStue(group,renderer);interior.group.removeFromParent();
  addJettyAndBoat(group,mats,ctx);
  addVan(group,mats,ctx);
  const sky=new T.Mesh(new T.SphereGeometry(146,64,32),skyMaterial());
  sky.position.copy(EYE);sky.castShadow=sky.receiveShadow=false;sky.renderOrder=-10;group.add(sky);

  // Lys: kjølig himmellys fra over vannet, svak varm refleks fra dekket. Ingen sol.
  const skyLight=new T.HemisphereLight('#a7b8d6','#4a4038',1.35);group.add(skyLight);
  const dusk=new T.DirectionalLight('#b8c7e2',.55);dusk.position.set(6,9,-14);group.add(dusk,dusk.target);
  lights.spill.intensity=26;

  // Kontaktskygger under møbler og benk: myke, faste flekker (samme bilde i hvert opptak).
  const blob=canvasTexture(128,128,(ctx,w,h)=>{
    const gr=ctx.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);
    gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
  },{repeat:false,color:false});
  const shadowMat=new T.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false,color:'#000'});
  const blobAt=(parent,sx,sz,y=.001)=>{const m=new T.Mesh(new T.PlaneGeometry(sx,sz),shadowMat);m.rotation.x=-Math.PI/2;m.position.y=y;m.renderOrder=2;parent.add(m);return m;};
  blobAt(free,.95,.95);blobAt(ours,.95,.95);blobAt(table.group,.62,.62);
  blobAt(group,.62,1.6).position.set(WALL+.25,.001,(BENCH.z0+BENCH.z1)/2);


  if(renderer)group.userData.environment=environmentMap(renderer);
  const outside=group.userData.environment;
  // Hvert format har egne plasseringsverdier: hele settet forskyves sideveis (figuren står fast i
  // studioets origo) og møblene samles tettere i de smalere formatene. Verdiene er i settets meter.
  // [settforskyvning x, ledig stol x,z,rot, vår stol x,z,rot, bord x,z]
  const WARM_SKY=new T.Color('#ffc890'),WARM_GROUND=new T.Color('#7a5236');
  const LAYOUT={
    wide:  {set:0,  free:[1.25,-.3,112], ours:[1.5,2.65,195],  table:[1.3,1.5]},
    tall:  {set:.9, free:[-.08,-.62,112],ours:[.05,3.0,190],   table:[-.2,.62]},
    square:{set:.34,free:[.5,-.55,116],  ours:[1.1,2.7,192],   table:[.46,.92]},
  };
  const canvas=renderer?.domElement || document.getElementById('c');
  let lastLayout;
  // «Gå inn i hytta»: 0 = ute på terrassen, 1 = inne i stua. Settet glir sideveis slik at figuren
  // (som står fast i studioets origo) går gjennom skyvedøra. Kan knyttes til tidslinjen.
  function insideAt(t){
    const v=document.getElementById('inside')?.value || '0';
    const p=T.MathUtils.clamp(t/(window.TOTAL||8),0,1),ease=p*p*(3-2*p);
    return v==='in'?ease:v==='out'?1-ease:T.MathUtils.clamp(+v/100,0,1);
  }
  let lastInside=-1;
  function applyLayout(t=0){
    const aspect=canvas.width/canvas.height;
    const key=aspect<.9?'tall':aspect<1.2?'square':'wide';
    const e=insideAt(t);
    if(e!==lastInside || key!==lastLayout){
      lastInside=e;
      // Først rett inn gjennom døra, deretter litt lenger inn i rommet (mot kameraet).
      group.position.x=T.MathUtils.lerp(LAYOUT[key].set,-INSIDE[key],e);
      group.position.z=-INSIDE.z*T.MathUtils.smoothstep(e,.55,1);
      lights.leaf.position.z=(1.16-DOOR.open)*T.MathUtils.smoothstep(e,0,.3);
      interior.setInside(e);
      lights.spill.intensity=26*(1-.6*e);
      skyLight.intensity=1.35*(1-.6*e);dusk.intensity=.55*(1-.95*e);
      // Inne er lyset varmt (ovn, lampe og spotter), ute kjølig himmellys.
      skyLight.color.set('#a7b8d6').lerp(WARM_SKY,e);skyLight.groundColor.set('#4a4038').lerp(WARM_GROUND,e);
      // Inne speiler plagget stua, ute himmelen og terrassen.
      const env=e>.5 && interior.environment?interior.environment:outside;
      if(env){group.userData.environment=env;if(group.parent?.isScene && group.visible && group.parent.environment!==env)group.parent.environment=env;}
      // Setepunkt for klipp der figuren setter seg: den ledige stolen ute, sofaen inne.
      const sofa=interior.meta?.punkter.sofa;
      if(e>.5 && sofa)Object.assign(SEAT,{x:sofa.x+group.position.x,y:0,z:sofa.z+group.position.z,yaw:sofa.yaw,height:sofa.y});
      else{const f=LAYOUT[key].free;Object.assign(SEAT,{x:f[0]+group.position.x,y:0,z:f[1]+group.position.z,yaw:deg(f[2]),height:.42});}
      group.updateMatrixWorld(true);
    }
    if(key===lastLayout)return;lastLayout=key;
    const L=LAYOUT[key];
    free.position.set(L.free[0],0,L.free[1]);free.rotation.y=deg(L.free[2]);
    ours.position.set(L.ours[0],0,L.ours[1]);ours.rotation.y=deg(L.ours[2]);
    table.group.position.set(L.table[0],0,L.table[1]);
    group.updateMatrixWorld(true);
  }
  group.userData.layout=LAYOUT;
  group.userData.setTime=t=>{applyLayout(t);interior.setTime(t);mats.water.uniforms.moment.value=t;};
  // Stua hentes ved siden av; terrassen virker også om filene skulle mangle.
  group.userData.ready=interior.ready.then(()=>{lastInside=-1;applyLayout();},error=>console.warn('Hytteterrasse: stua kunne ikke hentes',error));
  // Gråmodell for komposisjonsvalg: ?gramodell=1 bytter alle flater til nøytral grå.
  if(new URLSearchParams(location.search).get('gramodell')==='1'){
    const grey=new T.MeshStandardMaterial({color:'#9a9a9a',roughness:.9});
    group.traverse(o=>{if(o.isMesh && o!==sky && !o.material.transparent && !o.material.alphaTest && !o.material.isShaderMaterial && o.material!==mats.far)o.material=grey;});
  }
  // Flater som deler et materiale med vertex-farger får hvit farge, så batch() kan slå dem sammen.
  group.traverse(o=>{if(o.isMesh && o.material.vertexColors && !o.geometry.attributes.color)tint(o.geometry,new T.Color(1,1,1));});
  lights.leaf.removeFromParent();
  batch(group);
  // Møblene, skyvefløyen og den bakte stua holdes utenfor sammenslåingen.
  group.add(props,lights.leaf,interior.group);
  if(new URLSearchParams(location.search).get('gramodell')==='1'){
    const grey=new T.MeshStandardMaterial({color:'#9a9a9a',roughness:.9});
    props.traverse(o=>{if(o.isMesh && !o.material.transparent)o.material=grey;});
  }
  applyLayout();
  return group;
}
