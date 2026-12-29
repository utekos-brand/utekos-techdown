// Julestue: grønn panelt salong, bakt i Cycles fra Blender-miljøet ~/blender/utekos-julestue-miljo.
// Rommet tegnes med ferdig bakt lys (per hjørne, lyskart og kvistinstanser), så det trenger ingen
// egne lyskilder. Glans på metall, kuler, stein og gulv kommer fra et refleksjonskart tatt fra
// produktets plass. Studiolysene lyser bare produktet og gir høylys i rommets blanke flater.
// Pakket med scripts/pack_julestue_studio.py; filene ligger i assets/julestue/.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const asset = file => new URL('./assets/julestue/'+file,document.baseURI).href;
const BLENDER_EXPOSURE = 2**.2; // samme eksponering som Blender-forhåndsvisningen

// Felles skala: bakt utstråling × Blender-eksponering, uavhengig av studioets eksponering.
const bake = {value:1};
function follow(renderer){bake.value=BLENDER_EXPOSURE/renderer.toneMappingExposure;}

function patch(material,{uniforms={},fragment,lights=''}){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{bakeScale:bake},uniforms);
    shader.fragmentShader='uniform float bakeScale;\n'+Object.keys(uniforms).map(k=>`uniform ${typeof uniforms[k].value==='number'?'float':'sampler2D'} ${k};\n`).join('')+
      shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+fragment)
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+lights);
  };
  material.customProgramCacheKey=()=>fragment+lights;
  return material;
}

// Bakt diffus: grunnfargen er svart, alt synlig lys kommer fra det bakte (pluss speilglans).
function bakedVertex(info,k,gamma,envMap){
  return patch(new T.MeshStandardMaterial({color:0,roughness:Math.max(info.rough,.06),metalness:0,vertexColors:true,emissive:0xffffff,envMap,envMapIntensity:.6}),
    {uniforms:{bakeK:{value:k}},fragment:`totalEmissiveRadiance = pow(vColor.rgb, vec3(${gamma.toFixed(2)})) * bakeK * bakeScale;`});
}
function metal(info,gamma,envMap){
  const m=new T.MeshStandardMaterial({roughness:Math.max(info.rough,.08),metalness:1,vertexColors:true,envMap});
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`diffuseColor.rgb *= pow(vColor.rgb, vec3(${gamma.toFixed(2)}));`);
  };
  m.customProgramCacheKey=()=>'bakt-metall';
  return m;
}
// direct<1 demper glansen fra studiolysene: gulvet nærmest kamera lå ellers som et hvitt bånd nederst i bildet.
function lightmapped({map,light,k,gamma,envMap,roughness=.6,roughnessMap=null,gloss=.3,direct=1}){
  const m=new T.MeshStandardMaterial({color:0,map,lightMap:light,roughness,roughnessMap,emissive:0xffffff,envMap,envMapIntensity:gloss});
  return patch(m,{uniforms:{bakeK:{value:k}},lights:direct<1?`reflectedLight.directSpecular *= ${direct.toFixed(2)};`:'',fragment:
    `totalEmissiveRadiance = texture2D(map, vMapUv).rgb * pow(texture2D(lightMap, vLightMapUv).rgb, vec3(${gamma.toFixed(2)})) * bakeK * bakeScale;`});
}

function readTwigs(buffer){
  const dv=new DataView(buffer);let o=4;
  const nVar=dv.getUint32(o,true),n=dv.getUint32(o+4,true);o+=8;
  const lo=[0,1,2].map(i=>dv.getFloat32(o+i*4,true)),hi=[3,4,5].map(i=>dv.getFloat32(o+i*4,true));o+=24;
  const counts=[];for(let i=0;i<nVar;i++){counts.push(dv.getUint32(o,true));o+=4;}
  const variants=[];
  for(let i=0;i<nVar;i++){
    const nv=dv.getUint32(o,true),nq=dv.getUint32(o+4,true);o+=8;
    const pos=new Float32Array(buffer,o,nv*3);o+=nv*12;
    const nor=new Float32Array(buffer,o,nv*3);o+=nv*12;
    const col=new Float32Array(buffer,o,nv*3);o+=nv*12;
    const idx=new Uint16Array(buffer,o,nq*3);o+=nq*6;o=(o+3)&~3;
    variants.push({pos,nor,col,idx});
  }
  const q=new Uint16Array(buffer,o,n*3);o+=n*6;
  const axes=['a','u','s'].map(()=>{const v=new Int8Array(buffer,o,n*3);o+=n*3;return v;});
  const scale=new Uint8Array(buffer,o,n);o+=n;o=(o+1)&~1;
  const irr=new Uint16Array(buffer.slice(o,o+n*6));
  return {variants,counts,lo,hi,q,axes,scale,irr};
}
function half(h){
  const s=(h&0x8000)?-1:1,e=(h>>10)&0x1f,f=h&0x3ff;
  return s*(e===0?f/1024*2**-14:e===31?Infinity:(1+f/1024)*2**(e-15));
}

function twigs(group,data){
  const {variants,counts,lo,hi,q,axes,scale,irr}=data;
  const m=new T.Matrix4(),c=new T.Color();
  let start=0;
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  variants.forEach((v,k)=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(v.pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(v.nor,3));
    geo.setAttribute('color',new T.BufferAttribute(v.col,3));
    geo.setIndex(new T.BufferAttribute(v.idx,1));
    const count=counts[k],inst=new T.InstancedMesh(geo,material,count);
    for(let j=0;j<count;j++){
      const i=start+j,p=[0,1,2].map(a=>lo[a]+q[i*3+a]/65535*(hi[a]-lo[a]));
      const sc=scale[i]/255*1.2,[A,U,S]=axes.map(ax=>[ax[i*3]/127*sc,ax[i*3+1]/127*sc,ax[i*3+2]/127*sc]);
      m.set(A[0],U[0],S[0],p[0], A[1],U[1],S[1],p[1], A[2],U[2],S[2],p[2], 0,0,0,1);
      inst.setMatrixAt(j,m);
      inst.setColorAt(j,c.setRGB(half(irr[i*3]),half(irr[i*3+1]),half(irr[i*3+2]),T.LinearSRGBColorSpace));
    }
    start+=count;
    inst.castShadow=inst.receiveShadow=false;
    inst.computeBoundingSphere();
    group.add(inst);
  });
  return material;
}

function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}

export async function loadJulestue(){
  const group=new T.Group();
  const textures=new T.TextureLoader();
  const tex=(name,{color=true,repeat=false}={})=>textures.loadAsync(asset(name)).then(t=>{
    t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=8;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    return t;
  });
  const [meta,gltf,twigBuffer,env,vegg,gulv,teppe,parkett,parkettR,teppeF,veggF,ute]=await Promise.all([
    fetch(asset('julestue.json')).then(r=>{if(!r.ok)throw new Error('julestue.json svarte '+r.status);return r.json();}),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(asset('rom.glb')),
    fetch(asset('kvister.bin')).then(r=>{if(!r.ok)throw new Error('kvister.bin svarte '+r.status);return r.arrayBuffer();}),
    new HDRLoader().loadAsync(asset('miljo-rom.hdr')),
    tex('lys-vegg.webp',{color:false}),tex('lys-gulv.webp',{color:false}),tex('lys-teppe.webp',{color:false}),
    tex('parkett-farge.webp',{repeat:true}),tex('parkett-ruhet.webp',{color:false,repeat:true}),
    tex('teppe-farge.webp'),tex('vegg-farge.webp',{repeat:true}),tex('ute.webp',{color:false}),
  ]);
  env.mapping=T.EquirectangularReflectionMapping;
  // Dekor og Utekos-pakkene ligger i egen, uforenklet fil (eldre pakker hadde dem i rom.glb).
  const pakker=meta.pakker?await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(asset(meta.pakker)):null;
  // Dekor (sofa, puter, bilder) og Utekos-pakkene har hvert sitt farge- og lyskart når de er bakt.
  const kart={};
  await Promise.all(Object.values(meta.materialer).filter(i=>i.kind==='lightmap'&&i.kart!==undefined).map(async i=>{
    kart[i.kart]=await Promise.all([tex(i.kart+'-farge.webp'),tex(i.kart+'-lys.webp',{color:false})]);
  }));
  // Trykk (papirmønster, merkelapper, lokkenes ordmerke) har egen tekstur i full oppløsning; lyset kommer fra pakkenes lyskart.
  const trykk={},ruhet={};
  await Promise.all(Object.entries(meta.materialer).map(async([n,i])=>{
    if(i.kind==='trykk')trykk[n]=await tex(i.fil,{repeat:i.gjentas});
    if(i.ruhet)ruhet[n]=await tex(i.ruhet,{color:false});
  }));
  // Ullflor i teppet: flislagt detalj ganges inn i to skalaer, så teppet har lo på nært hold og ujevn flor på avstand.
  const teppeDetalj=meta.teppeDetalj?await tex(meta.teppeDetalj,{color:false,repeat:true}):null;
  if(meta.materialer.EX_Dekor&&!kart.dekor)kart.dekor=await Promise.all([tex('dekor-farge.webp'),tex('dekor-lys.webp',{color:false})]);
  const {gamma,hjorne,lyskart,utsikt}=meta.koding;
  for(const t of [vegg,gulv,teppe])t.channel=1;

  const room=gltf.scene;
  const paint=o=>{
    const name=o.material.name,info=meta.materialer[name];
    o.castShadow=false;o.receiveShadow=false;
    o.onBeforeRender=follow;
    if(!info)return;
    if(info.kind==='baked')o.material=bakedVertex(info,hjorne,gamma,env);
    else if(info.kind==='metal')o.material=metal(info,gamma,env);
    else if(info.kind==='glass'){
      o.material=new T.MeshPhysicalMaterial({color:'#dfe7ef',roughness:.03,transparent:true,opacity:.1,depthWrite:false,envMap:env,envMapIntensity:.15,side:T.DoubleSide});
      o.renderOrder=2;
    }else if(name==='EX_Vegg')o.material=lightmapped({map:veggF,light:vegg,k:lyskart,gamma,envMap:env,roughness:.6,direct:.1});   // studiolysene ga ellers en lysstripe som fulgte figuren over veggen
    else if(name==='EX_Gulv')o.material=lightmapped({map:parkett,light:gulv,k:lyskart,gamma,envMap:env,roughness:1,roughnessMap:parkettR,gloss:.12,direct:.15});
    else if(name==='EX_Dekor'||name==='EX_DekorGaver'){
      const [map,light]=kart[info.kart||'dekor'];
      const gaver=name==='EX_DekorGaver';
      o.material=lightmapped({map,light,k:lyskart,gamma,envMap:env,roughness:gaver&&ruhet[name]?1:gaver?.6:.75,roughnessMap:ruhet[name]||null,gloss:gaver?.35:.12});
    }
    else if(info.kind==='trykk'){
      const light=kart[info.kart][1].clone();light.channel=1;
      o.material=lightmapped({map:trykk[name],light,k:lyskart,gamma,envMap:env,roughness:Math.max(info.rough,.2),gloss:.3});
    }
    else if(name==='EX_Teppe'){
      o.material=lightmapped({map:teppeF,light:teppe,k:lyskart,gamma,envMap:env,roughness:.95});
      if(teppeDetalj)o.material=patch(o.material,{uniforms:{bakeK:{value:lyskart},teppeDetalj:{value:teppeDetalj}},fragment:
        `totalEmissiveRadiance = texture2D(map, vMapUv).rgb * pow(texture2D(lightMap, vLightMapUv).rgb, vec3(${gamma.toFixed(2)})) * bakeK * bakeScale;
         float lo = texture2D(teppeDetalj, vMapUv * vec2(80.0, 53.0)).r, flor = texture2D(teppeDetalj, vMapUv * vec2(7.0, 4.6) + 0.37).r;
         totalEmissiveRadiance *= (0.72 + 0.56 * lo) * (0.88 + 0.24 * flor);`});
    }
    else if(name==='EX_Ute'){
      const m=new T.MeshBasicMaterial({map:ute});
      m.onBeforeCompile=shader=>{
        shader.uniforms.bakeScale=bake;
        shader.fragmentShader='uniform float bakeScale;\n'+shader.fragmentShader.replace('#include <map_fragment>',
          `diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(${gamma.toFixed(2)})) * ${utsikt.toFixed(3)} * bakeScale;`);
      };
      m.customProgramCacheKey=()=>'bakt-utsikt';
      o.material=m;
    }
  };
  room.traverse(o=>{if(o.isMesh)paint(o);});
  group.add(room);
  if(pakker){pakker.scene.traverse(o=>{if(o.isMesh)paint(o);});group.add(pakker.scene);}

  // Granens, kransens og skjenkens kvister: 7 kvistvarianter som instanser med eget bakt lys.
  const needles=twigs(group,readTwigs(twigBuffer));
  for(const inst of group.children.filter(c=>c.isInstancedMesh))
    inst.onBeforeRender=renderer=>{follow(renderer);needles.color.setScalar(bake.value);};

  // Lyslenker og flammer: små selvlysende pærer på de bakte punktene, med en myk glød rundt.
  const pts=[...meta.punkter.tre,...meta.punkter.krans];
  const bulbs=new T.InstancedMesh(new T.IcosahedronGeometry(.0052,2),new T.MeshBasicMaterial({color:new T.Color(1,.55,.2).multiplyScalar(10)}),pts.length);
  const m=new T.Matrix4(),glowPos=new Float32Array(pts.length*3);
  pts.forEach((p,i)=>{bulbs.setMatrixAt(i,m.makeTranslation(p[0],p[1],p[2]));glowPos.set(p,i*3);});
  bulbs.computeBoundingSphere();group.add(bulbs);
  const glowGeo=new T.BufferGeometry();glowGeo.setAttribute('position',new T.BufferAttribute(glowPos,3));
  const glow=new T.Points(glowGeo,new T.PointsMaterial({map:glowTexture(),color:new T.Color(1,.52,.2).multiplyScalar(4),size:.12,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  glow.renderOrder=3;group.add(glow);
  const flameMat=new T.MeshBasicMaterial({color:new T.Color(1,.42,.1).multiplyScalar(14)});
  const flames=meta.punkter.flammer.map(p=>{
    const f=new T.Mesh(new T.SphereGeometry(.0062,12,8),flameMat);
    f.position.set(p[0],p[1]+.008,p[2]);f.scale.set(.75,2.2,.75);group.add(f);return f;
  });

  // Snø som faller utenfor vinduet (vinduet: x −3,28…−2,13, y 0,61…2,41, vegg i z −2,6).
  const n=260,snowPos=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    const r=(a,b)=>{const x=Math.sin(i*12.9898+a*78.233)*43758.5453;return x-Math.floor(x);};
    snowPos[i*3]=-3.55+r(1)*1.7;snowPos[i*3+1]=.3+r(2)*2.6;snowPos[i*3+2]=-2.75-r(3)*2.2;
  }
  const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(snowPos,3));
  const snow=new T.Points(snowGeo,new T.PointsMaterial({color:'#9fb0cc',size:.018,transparent:true,opacity:.8,depthWrite:false}));
  group.add(snow);

  // Setet i sofaen (fra bakingen) for sofasekvensen; mangler i eldre bakinger uten sofa.
  if(meta.punkter.sete) group.userData.seat=meta.punkter.sete;
  group.userData.setTime=t=>{
    flames.forEach((f,i)=>{f.scale.y=2.2*(1+.10*Math.sin(t*11+i*1.7)+.05*Math.sin(t*23+i*2.3));});
    snow.position.y=-.45*((t*.3)%1);
    snow.position.x=.08*Math.sin(t*.4);
  };
  return group;
}
