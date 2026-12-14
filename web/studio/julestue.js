// Julestue: grønn panelt salong med vindu mot blåtime og snø, bygget etter Blender-miljøet
// i ~/blender/utekos-julestue-miljo (samme palett: Signature Green, røkt valnøtt, messing og kobber).
import * as T from 'three';
import {material,mesh,box,hash} from './set-materials.js';

const WALLZ = -3.4; // bakveggens forside

function canvasTexture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}

// Diagonalparkett: vevd mønster av trelags kvadrater, rotert 45 grader i teksturen.
function floorTexture(){
  const tones=['#2e1d10','#362312','#281809','#3d2817','#201207','#453018'];
  return canvasTexture(512,512,(ctx)=>{
    ctx.fillStyle='#17100b';ctx.fillRect(0,0,512,512);
    const S=128,plank=64;
    for(let gy=0;gy<4;gy++)for(let gx=0;gx<4;gx++){
      const horiz=(gx+gy)%2===0;
      for(let k=0;k<2;k++){
        ctx.fillStyle=tones[Math.floor(hash(gx*7+k,gy*13+k*3)*tones.length)];
        if(horiz)ctx.fillRect(gx*S,gy*S+k*plank,S-2,plank-2);
        else ctx.fillRect(gx*S+k*plank,gy*S,plank-2,S-2);
        ctx.strokeStyle='rgba(20,11,5,.55)';ctx.lineWidth=2;
        if(horiz)ctx.strokeRect(gx*S,gy*S+k*plank,S-2,plank-2);
        else ctx.strokeRect(gx*S+k*plank,gy*S,plank-2,S-2);
        ctx.strokeStyle='rgba(90,58,32,.35)';ctx.lineWidth=1;
        for(let g=0;g<5;g++){
          const off=6+hash(gx*3+g,gy*5+k)*52;
          ctx.beginPath();
          if(horiz){ctx.moveTo(gx*S+4,gy*S+k*plank+off);ctx.bezierCurveTo(gx*S+S*.4,gy*S+k*plank+off+3,gx*S+S*.7,gy*S+k*plank+off-3,gx*S+S-4,gy*S+k*plank+off);}
          else{ctx.moveTo(gx*S+k*plank+off,gy*S+4);ctx.bezierCurveTo(gx*S+k*plank+off+3,gy*S+S*.4,gx*S+k*plank+off-3,gy*S+S*.7,gx*S+k*plank+off,gy*S+S-4);}
          ctx.stroke();
        }
      }
    }
  });
}

function rugTexture(){
  return canvasTexture(640,440,(ctx,w,h)=>{
    ctx.fillStyle='#7c7263';ctx.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){
      ctx.fillStyle=hash(i,1)>.5?'rgba(255,250,238,.10)':'rgba(40,34,26,.10)';
      ctx.fillRect(hash(i,2)*w,hash(i,3)*h,1.6,1.6);
    }
    for(let b=0;b<7;b++){
      ctx.fillStyle=`rgba(${120+b*4},${110+b*3},${92+b*2},.16)`;
      ctx.fillRect(0,b*h/7,w,h/7);
    }
    ctx.fillStyle='#8d8271';ctx.fillRect(46,46,w-92,h-92);
    for(let i=0;i<16000;i++){
      ctx.fillStyle=hash(i,7)>.5?'rgba(255,250,238,.08)':'rgba(60,52,40,.08)';
      ctx.fillRect(46+hash(i,8)*(w-92),46+hash(i,9)*(h-92),1.5,1.5);
    }
    ctx.strokeStyle='#5b5244';ctx.lineWidth=9;ctx.strokeRect(20,20,w-40,h-40);
    ctx.strokeStyle='#6e6455';ctx.lineWidth=3;ctx.strokeRect(34,34,w-68,h-68);
    ctx.strokeStyle='#5b5244';ctx.lineWidth=5;ctx.strokeRect(46,46,w-92,h-92);
  });
}

function firTexture(seed){
  return canvasTexture(512,640,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    const cx=w/2;
    ctx.strokeStyle='#3a2a1c';ctx.lineWidth=7;
    ctx.beginPath();ctx.moveTo(cx,h);ctx.lineTo(cx,10);ctx.stroke();
    const levels=88;
    for(let k=0;k<levels;k++){
      const lev=k/levels,yc=22+(h-70)*lev;
      const reach=(30+Math.pow(lev,.8)*215)*(0.55+hash(k,seed)*0.5);
      for(const side of[-1,1]){
        const droop=18+95*lev*(0.5+hash(k,seed+1));
        for(let j=0;j<reach;j+=2.1){
          const u=j/reach;
          const x=cx+side*j, y=yc+ (1-Math.cos(u*Math.PI*0.62))*droop*0.55 + u*u*droop*0.45 + Math.sin(u*9+k)*2.2*u;
          const tone=hash(k*31+j,seed+side);
          ctx.strokeStyle=`rgb(${5+tone*11},${24+tone*26},${15+tone*17})`;
          ctx.lineWidth=1.5+2.8*(1-u)*(.6+hash(k,j)*0.7);
          ctx.beginPath();ctx.moveTo(x,y-3.4*(1-u*.6));ctx.lineTo(x+side*(2+3*u),y+5+7*(1-u));ctx.stroke();
        }
      }
    }
  });
}

function nightTexture(){
  return canvasTexture(640,360,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#081233');g.addColorStop(.45,'#1c3470');g.addColorStop(.78,'#3d5a94');g.addColorStop(1,'#7d93b8');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let i=0;i<320;i++){
      ctx.fillStyle=`rgba(240,244,255,${.25+hash(i,5)*.7})`;
      ctx.fillRect(hash(i,1)*w,hash(i,2)*h*.72,1.4,1.4);
    }
    const moon=ctx.createRadialGradient(w*.66,h*.6,4,w*.66,h*.6,120);
    moon.addColorStop(0,'rgba(226,234,248,.85)');moon.addColorStop(.25,'rgba(190,205,235,.28)');moon.addColorStop(1,'rgba(190,205,235,0)');
    ctx.fillStyle=moon;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#dfe8f6';ctx.beginPath();ctx.arc(w*.66,h*.6,17,0,7);ctx.fill();
  });
}

function panel(group,mat,x0,x1,y0,y1){
  const z=WALLZ+.012;
  box(group,(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,.024,mat); // feltflate
  const t=.045,d=.038,zz=WALLZ+.02;
  box(group,(x0+x1)/2,y0+t/2,zz,x1-x0,t,d,mat);
  box(group,(x0+x1)/2,y1-t/2,zz,x1-x0,t,d,mat);
  box(group,x0+t/2,(y0+y1)/2,zz,t,y1-y0,d,mat);
  box(group,x1-t/2,(y0+y1)/2,zz,t,y1-y0,d,mat);
}

function gift(group,mat,x,z,w,h,d,ry,{ribbon=true,card=null}={}){
  const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;group.add(g);
  box(g,0,h/2,0,w,h,d,mat);
  box(g,0,h+h*.155,0,w+.008,h*.31,d+.008,mat); // lokk med skjørt
  if(ribbon){
    const satin=material('#a3470f',{roughness:.38});
    box(g,0,h/2,0,w+.006,h+.004,.026,satin);
    box(g,0,h/2,0,.026,h+.004,d+.006,satin);
    const bow=mesh(g,new T.TorusGeometry(.026,.007,8,20),satin,-.028,h+.012,-.01);
    bow.rotation.set(1.2,.4,.7);
    const bow2=mesh(g,new T.TorusGeometry(.022,.006,8,20),satin,.03,h+.014,.012);
    bow2.rotation.set(1.5,-.5,-.8);
    mesh(g,new T.SphereGeometry(.011,12,8),satin,0,h+.012,0);
  }
  if(card){
    const c=new T.Group();c.position.set(card.x,h*.28,-(d/2)-.026);c.rotation.x=-.32;g.add(c);
    box(c,0,0,0,.092,.064,.003,material(card.color,{roughness:.5}));
    box(c,0,.004,-.004,.098,.07,.002,material('#0c2b25',{roughness:.55}));
    const band=box(c,0,0,-.006,.006,.07,.002,material('#a3470f',{roughness:.4}));
    band.position.z=-.006;
  }
  return g;
}

export function addJulestue(group){
  const wall=material('#082e26',{roughness:.62});
  const wallInner=material('#0a332a',{roughness:.64});
  const brass=material('#b08d57',{metalness:1,roughness:.3});
  const bronze=material('#4a3a26',{metalness:.85,roughness:.36});
  const stone=material('#1d201f',{roughness:.3});
  const walnut=material('#2b1a0f',{roughness:.42});
  const walnutLight=material('#4a2f1b',{roughness:.5});
  const flames=[];
  const flicker=m=>{flames.push(m);};

  // ---- gulv og teppe
  const floorTex=floorTexture();floorTex.repeat.set(10,10);floorTex.center.set(.5,.5);floorTex.rotation=Math.PI/4;
  const floor=mesh(group,new T.PlaneGeometry(15,11),new T.MeshStandardMaterial({map:floorTex,roughness:.46}),0,-.002,-.8);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const rugTex=rugTexture();
  const rug=box(group,-.15,.008,-.95,3.15,.016,2.05,new T.MeshStandardMaterial({map:rugTex,roughness:.96}));
  rug.castShadow=false;

  // ---- bakvegg med vindusåpning (x -2.6..-1.35, y .55..2.5)
  const W=.16;
  box(group,-3.72,1.8,WALLZ-W/2,2.24,3.6,W,wall);           // venstre for vindu (x -4.84..-2.6)
  box(group,1.63,1.8,WALLZ-W/2,5.94,3.6,W,wall);               // høyre (x -1.34..4.6)
  box(group,-1.95,.275,WALLZ-W/2,1.25,.55,W,wall);             // under vindu
  box(group,-1.95,3.05,WALLZ-W/2,1.25,1.1,W,wall);             // over vindu
  // speilfelt og listverk
  for(const [x0,x1] of [[-4.35,-2.85],[-.95,.05],[.35,1.35],[1.65,2.65],[2.95,3.95]]){
    panel(group,wallInner,x0,x1,1.14,3.12);
    panel(group,wallInner,x0,x1,.24,.88);
  }
  panel(group,wallInner,-2.52,-1.38,.24,.42);
  box(group,.55,.998,WALLZ+.008,9.2,.027,.017,wall);           // brystlist
  box(group,.55,.085,WALLZ+.011,9.2,.17,.022,wall);            // fotlist
  box(group,.55,3.32,WALLZ+.03,9.2,.16,.06,wall);              // taklist-trinn
  box(group,.55,3.47,WALLZ+.05,9.2,.14,.1,wall);
  box(group,0,3.56,-1.2,13,.14,5.2,wall);                      // takflate bakfra

  // ---- vindu: ramme, sprosser, glass, karm
  const fr=material('#0d3a31',{roughness:.55});
  box(group,-1.975,2.522,WALLZ+.02,1.37,.045,.3,fr);
  box(group,-1.975,.528,WALLZ+.02,1.37,.045,.3,fr);
  box(group,-2.628,1.525,WALLZ+.02,.045,2.03,.3,fr);
  box(group,-1.322,1.525,WALLZ+.02,.045,2.03,.3,fr);
  box(group,-1.975,1.525,WALLZ+.06,.032,1.95,.05,fr);
  for(let k=1;k<4;k++)box(group,-1.975,.55+k*(1.95/4),WALLZ+.06,1.25,.022,.05,fr);
  const glass=mesh(group,new T.PlaneGeometry(1.25,1.95),
    new T.MeshPhysicalMaterial({color:'#bcd2e8',transparent:true,opacity:.09,roughness:.06,depthWrite:false}),-1.975,1.525,WALLZ+.1);
  glass.castShadow=false;
  box(group,-1.975,.515,WALLZ+.13,1.44,.035,.34,stone);        // vinduskarm i stein
  box(group,-1.975,.545,WALLZ+.24,1.34,.028,.11,material('#dfe7f2',{roughness:.7})); // snø ytterst i karmen

  // ---- ute: himmel, snødekke, graner, snøfnugg
  const sky=mesh(group,new T.PlaneGeometry(10,5),new T.MeshBasicMaterial({map:nightTexture(),toneMapped:false}),-1.9,1.7,-7.8);
  sky.castShadow=sky.receiveShadow=false;
  const snow=mesh(group,new T.PlaneGeometry(9,4.6),material('#aebfd8',{roughness:.85}),-1.9,-.22,-5.6);
  snow.rotation.x=-Math.PI/2;snow.castShadow=false;
  const firTex=firTexture(4);
  const outMat=new T.MeshStandardMaterial({map:firTex,alphaTest:.32,side:T.DoubleSide,color:'#93a8c8',roughness:.95});
  for(const [x,z,h] of [[-3.1,-5.4,2.6],[-2.2,-6.6,3.4],[-3.9,-7.1,4.0],[-1.3,-6.1,1.9]]){
    for(const a of [.2,1.25]){
      const p=mesh(group,new T.PlaneGeometry(h*.52,h),outMat,x,h/2-.25,z);
      p.rotation.y=a;p.castShadow=false;
    }
  }
  const snowPts=(()=>{
    const n=340,pos=new Float32Array(n*3);
    for(let i=0;i<n;i++){pos[i*3]=-3.6+hash(i,1)*3.4;pos[i*3+1]=hash(i,2)*3.4;pos[i*3+2]=-3.7-hash(i,3)*2.8;}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    const pts=new T.Points(geo,new T.PointsMaterial({color:'#e8eefc',size:.022,transparent:true,opacity:.85,sizeAttenuation:true}));
    group.add(pts);return pts;
  })();

  // ---- gardiner i fløyel (bølget duk, fulllengde)
  const velvet=new T.MeshPhysicalMaterial({color:'#0d3f34',roughness:.92,sheen:1,sheenRoughness:.38,sheenColor:new T.Color('#5f9a86'),side:T.DoubleSide});
  function curtain(cx,w,folds,seed){
    const geo=new T.PlaneGeometry(w,3.3,56,28);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w+.5, v=p.getY(i)/3.3+.5;
      const ph=2*Math.PI*folds*u+.8*Math.sin(3*v+seed);
      const amp=(.022+.05*Math.pow(1-v,.8))*(0.85+0.25*Math.sin(2*Math.PI*u*1.7+seed));
      p.setZ(i,amp*Math.sin(ph)+.012*Math.sin(2*ph+1.2)*(1-v));
      p.setX(i,p.getX(i)+.012*Math.cos(ph)*(1-v));
    }
    geo.computeVertexNormals();
    const m=mesh(group,geo,velvet,cx,1.66,WALLZ+.24);
    return m;
  }
  curtain(-2.98,.62,5.5,.7);
  curtain(-.92,.55,3.5,2.1);

  // ---- krans i vinduet med lys og satengbånd
  const wreathY=1.78;
  const ring=mesh(group,new T.TorusGeometry(.185,.042,12,40),material('#123524',{roughness:.95}),-1.97,wreathY,WALLZ+.17);
  ring.castShadow=false;
  {
    const bulb=new T.InstancedMesh(new T.SphereGeometry(.009,8,6),new T.MeshBasicMaterial({color:'#ffc578',toneMapped:false}),26);
    const o=new T.Object3D();
    for(let i=0;i<26;i++){
      const a=i/26*Math.PI*2+hash(i,3)*.2;
      o.position.set(-1.97+Math.cos(a)*.19,wreathY+Math.sin(a)*.19,WALLZ+.125);
      o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();
      bulb.setMatrixAt(i,o.matrix);
    }
    bulb.castShadow=false;group.add(bulb);
    const satin=material('#a3470f',{roughness:.38});
    box(group,-1.97,(wreathY+.19+2.47)/2,WALLZ+.145,.025,2.47-wreathY-.19,.002,satin);
    box(group,-1.97,wreathY+.185,WALLZ+.17,.05,.03,.09,satin);
  }

  // ---- juletre (edelgran) til venstre, med lyslenke og kuler
  const tree=new T.Group();tree.position.set(-1.22,0,-2.28);group.add(tree);
  mesh(tree,new T.CylinderGeometry(.028,.045,.55,10),material('#3a2a1c',{roughness:.9}),0,.28,0);
  const firMat=new T.MeshStandardMaterial({map:firTexture(9),alphaTest:.3,side:T.DoubleSide,roughness:.92});
  const tiers=6;
  for(let k=0;k<tiers;k++){
    const lev=k/(tiers-1),w=1.62-.95*lev,h=.78;
    const y=.78+k*.30;
    mesh(tree,new T.ConeGeometry(w*.30,h*.94,9),material('#0d2a1c',{roughness:.95}),0,y-.02,0); // mørk kjerne fyller silhuetten
    for(let j=0;j<3;j++){
      const p=mesh(tree,new T.PlaneGeometry(w,h),firMat,(hash(k,j)-.5)*.05,y,(hash(j,k)-.5)*.05);
      p.rotation.y=j*Math.PI/3+hash(k,j+9)*.3;
    }
  }
  const topCone=mesh(tree,new T.ConeGeometry(.17,.42,10),material('#14301f',{roughness:.9}),0,2.22,0);
  { // lyslenke
    const n=430,inst=new T.InstancedMesh(new T.SphereGeometry(.0085,10,8),new T.MeshBasicMaterial({color:'#ffd9a0',toneMapped:false}),n);
    const o=new T.Object3D();
    for(let i=0;i<n;i++){
      const t=hash(i,21),y=.5+t*1.72,fr=(y-.4)/1.95;
      const R=.8*Math.pow(Math.max(.03,1-fr),.8)+.03;
      const r=R*(.45+.5*hash(i,22)),a=hash(i,23)*Math.PI*2;
      o.position.set(Math.cos(a)*r,y,Math.sin(a)*r);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();
      inst.setMatrixAt(i,o.matrix);
    }
    inst.castShadow=false;tree.add(inst);
  }
  const baubleMats=[material('#c46a33',{metalness:1,roughness:.16}),material('#e4dac6',{metalness:.65,roughness:.28}),material('#04372f',{metalness:.1,roughness:.08}),material('#f0eee9',{roughness:.5})];
  for(const mat of baubleMats){
    const n=19,inst=new T.InstancedMesh(new T.SphereGeometry(1,20,14),mat,n);
    const o=new T.Object3D();
    for(let i=0;i<n;i++){
      const t=hash(i*3+mat.color.r*100,31),y=.55+t*1.45,fr=(y-.4)/1.95;
      const R=.8*Math.pow(Math.max(.03,1-fr),.8)+.03;
      const r=R*(.6+.38*hash(i,32)),a=hash(i,33)*Math.PI*2,rad=.026+hash(i,34)*.017*(1-fr*.5);
      o.position.set(Math.cos(a)*r,y-rad-.01,Math.sin(a)*r);o.rotation.set(0,0,0);o.scale.setScalar(rad);o.updateMatrix();
      inst.setMatrixAt(i,o.matrix);
    }
    tree.add(inst);
  }
  { // julespir i messing (ingen stjerne)
    const pts=[[0,0],[.011,.002],[.012,.03],[.008,.036],[.02,.046],[.034,.066],[.037,.082],[.032,.1],[.016,.116],[.009,.124],[.016,.134],[.021,.146],[.007,.2],[.0022,.26],[.0004,.31]]
      .map(p=>new T.Vector2(p[0],p[1]));
    mesh(tree,new T.LatheGeometry(pts,28),brass,0,2.3,0);
    const jute=material('#8c7250',{roughness:.9});
    mesh(tree,new T.CylinderGeometry(.345,.29,.3,28,1,true),jute,0,.15,0);
    for(let i=0;i<9;i++){
      const rr=.293+i*.0058;
      const t=mesh(tree,new T.TorusGeometry(rr,.0085,8,36),jute,0,.018+i*.0315,0);
      t.rotation.x=Math.PI/2;
    }
    const fill=mesh(tree,new T.CylinderGeometry(.33,.33,.02,28),material('#15110d',{roughness:1}),0,.27,0);
    fill.castShadow=false;
  }

  // ---- skjenk i røkt valnøtt med riflet front
  const cred=new T.Group();cred.position.set(1.78,0,-3.12);group.add(cred);
  box(cred,0,.042,.02,2.64,.085,.38,bronze);
  box(cred,0,.295,0,2.62,.42,.42,walnut);
  for(let i=0;i<46;i++){
    const x=-1.26+i*(2.52/45);
    const fl=mesh(cred,new T.CylinderGeometry(.016,.016,.36,8,1,false,Math.PI,Math.PI),walnutLight,x,.29,-.216);
    fl.rotation.y=Math.PI;
  }
  box(cred,0,.505,-.02,2.64,.012,.44,material('#8a4a24',{metalness:1,roughness:.34}));
  box(cred,-.03,.53,0,2.68,.03,.48,stone);
  // kvister på toppen
  for(const [x,z,a] of [[-0.55,.02,.4],[-0.85,.06,2.8],[-0.8,-.1,-.3],[0.25,-.06,3.3]]){
    const s=mesh(cred,new T.PlaneGeometry(.3,.16),firMat,x,.555,z);
    s.rotation.set(-Math.PI/2,0,a);s.castShadow=false;
  }
  // kubbelys på messingfat
  {
    mesh(cred,new T.CylinderGeometry(.17,.175,.014,36),brass,-.72,.552,.02);
    const wax=material('#f0eee9',{roughness:.45});
    const flameMat=new T.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.95,toneMapped:false});
    [[-.05,.03,.036,.23],[.055,.01,.033,.16],[-.015,-.07,.03,.1]].forEach(([dx,dz,r,h],i)=>{
      mesh(cred,new T.CylinderGeometry(r,r,h,24),wax,-.72+dx,.552+h/2,.02+dz);
      const f=mesh(cred,new T.SphereGeometry(.0062,10,8),flameMat,-.72+dx,.552+h+.02,.02+dz);
      f.scale.set(.7,2.1,.7);f.castShadow=false;flicker(f);
    });
    const pl=new T.PointLight('#ff9a3c',2.4,3.2,2);
    pl.position.set(-.72,.85,.02);cred.add(pl);
  }
  // gave og skål med kuler på skjenken
  gift(cred,material('#27293d',{roughness:.55}),.02,.02,.27,.16,.17,-.18,{});
  mesh(cred,new T.CylinderGeometry(.115,.06,.07,30),brass,.55,.575,.0);
  for(const [dx,dz,r,mi] of [[.05,.03,.033,0],[-.05,.02,.033,1],[.01,-.05,.036,3],[0,.005,.038,2]]){
    mesh(cred,new T.SphereGeometry(r,20,14),baubleMats[mi],.55+dx,.63+ (mi===2?.03:0),dz);
  }

  // ---- lampetter: messingplate, opalglass og varmt punktlys
  for(const x of [.42,1.5]){
    box(group,x,1.8,WALLZ+.008,.07,.28,.016,brass);
    const arm=mesh(group,new T.CylinderGeometry(.008,.008,.09,12),brass,x,1.74,WALLZ+.05);
    arm.rotation.x=Math.PI/2;
    mesh(group,new T.CylinderGeometry(.042,.03,.05,20),brass,x,1.83,WALLZ+.095);
    const globe=mesh(group,new T.CapsuleGeometry(.035,.09,6,16),
      new T.MeshStandardMaterial({color:'#f3ede2',roughness:.35,emissive:'#ffc98a',emissiveIntensity:1.5}),x,1.94,WALLZ+.095);
    globe.castShadow=false;
    const pl=new T.PointLight('#ffc98a',2.6,4.5,2);
    pl.position.set(x,1.94,WALLZ+.12);group.add(pl);
  }

  // ---- gaver ved produktet: alle fire paletter, gavekort og småesker
  const champagne=material('#e9e4d8',{roughness:.55});
  const greenM=material('#012622',{roughness:.55});
  const navy=material('#27293d',{roughness:.55});
  const copperM=material('#9a4410',{roughness:.5});
  gift(group,champagne,-1.18,-.62,.44,.26,.28,.32,{card:{x:.07,color:'#0c2b25'}});
  gift(group,greenM,-1.02,.52,.44,.26,.28,-.14,{card:{x:-.08,color:'#b06428'}});
  gift(group,copperM,-1.42,.86,.24,.13,.15,.5,{ribbon:false});
  gift(group,navy,-1.16,-.6,.108,.024,.078,.9,{});
  const med=group.children.at(-1);med.position.y=.345; // småeske oppå champagne-esken
  gift(group,champagne,1.18,-.55,.44,.26,.28,-.38,{card:{x:-.07,color:'#27293d'}});
  gift(group,navy,1.02,.5,.44,.26,.28,.18,{});
  gift(group,greenM,1.38,.9,.108,.024,.078,-.4,{});
  gift(group,navy,.66,-1.02,.34,.2,.22,.35,{});

  // ---- gulvlykter til høyre
  function lantern(x,z,w,h,withLight){
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=-.15;group.add(g);
    box(g,0,.008,0,w+.012,.016,w+.012,bronze);
    box(g,0,h-.007,0,w+.008,.014,w+.008,bronze);
    for(const sx of[-1,1])for(const sz of[-1,1])
      box(g,sx*(w/2-.006),h/2,sz*(w/2-.006),.011,h-.03,.011,bronze);
    const roof=mesh(g,new T.ConeGeometry(w*.78,w*.34,4),bronze,0,h+w*.17,0);
    roof.rotation.y=Math.PI/4;
    box(g,0,h+w*.34+.012,0,.04,.024,.04,bronze);
    const handle=mesh(g,new T.TorusGeometry(.032,.003,8,24,Math.PI),bronze,0,h+w*.34+.035,0);
    const gl=new T.MeshPhysicalMaterial({color:'#d8e4f0',transparent:true,opacity:.1,roughness:.05,depthWrite:false,side:T.DoubleSide});
    for(const [rx,rz,ry] of [[0,-1,0],[0,1,0],[-1,0,Math.PI/2],[1,0,Math.PI/2]]){
      const p=mesh(g,new T.PlaneGeometry(w-.015,h-.03),gl,rx*(w/2-.004),h/2,rz*(w/2-.004));
      p.rotation.y=ry;p.castShadow=false;
    }
    mesh(g,new T.CylinderGeometry(w*.19,w*.19,h*.46,24),material('#f0eee9',{roughness:.45}),0,h*.23+.012,0);
    const f=mesh(g,new T.SphereGeometry(.006,10,8),new T.MeshBasicMaterial({color:'#ffb347',transparent:true,opacity:.95,toneMapped:false}),0,h*.46+.045,0);
    f.scale.set(.7,2.1,.7);f.castShadow=false;flicker(f);
    if(withLight){
      const pl=new T.PointLight('#ff9a3c',1.5,2.6,2);
      pl.position.set(0,h*.55,0);g.add(pl);
    }
    return g;
  }
  lantern(1.42,.42,.22,.44,true);
  lantern(1.28,1.02,.16,.3,false);

  group.userData.setTime=t=>{
    flames.forEach((f,i)=>{f.scale.y=2.1*(1+.10*Math.sin(t*11+i*1.7)+.05*Math.sin(t*23+i*2.3));});
    snowPts.position.y=-.5*((t*.35)%1);
    snowPts.position.x=.12*Math.sin(t*.4);
  };
  return group;
}
