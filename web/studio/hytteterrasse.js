// Hytteterrasse · siste kveldssol.
// Sola har akkurat gått ned bak åsen bak oss. Terrassen ligger i skygge, fjellet på den andre siden
// av fjorden har fortsatt en stripe lys, og skyvedøra til venstre står på gløtt mot en varm stue.
//
// Miljøet er bygget i Blender (scripts/hytte/) og bakt i Cycles, og settes sammen her av tre lag:
//   1. Nært: terrassen med hyttevegg, benk, ved, lykter, hvilestoler og bord, og svaberget rundt.
//      Ekte geometri med ferdig bakt lys (ute-dekk, ute-terrasse, ute-utemobler, ute-terreng).
//   2. Fjernt: vik, brygge med båt, nes med svart bobil, granskog, fjord og fjell. Rendret i Cycles
//      som et panorama fra kameraets plass (ute-panorama-*.webp, 180° × 40°) og vist på en kuppel
//      som følger kameraet. Vannflaten har en egen maske, så speilingene kan leve rolig.
//   3. Inne: stua bak skyvedøra (hytte-stue.js), som figuren kan gå inn i.
// Figuren står i studioets origo og ser mot +Z (kameraet). Settet forskyves rundt figuren: sideveis
// per format, og gjennom døra når «Gå inn i hytta» brukes. Alt følger tidslinjen, så samme tidspunkt
// gir samme bilde ved avspilling, spoling og opptak. Mål i meter.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {asset,bake,follow,setLevel,OUTSIDE,INSIDE_LEVEL,baked,glowing,glowTexture,detailTexture} from './hytte-bakt.js';
import {addStue} from './hytte-stue.js';

export const WALL=-1.52;        // hytteveggens ytterflate
export const EDGE=3.4;          // terrassens ytterkant mot høyre
export const FRONT=-3.3;        // terrassens ytterkant bak figuren, mot vannet
const EYE=new T.Vector3(0,1.06,4.85); // kameraets plass i settet (hel figur, avstand 100): panoramaet er rendret herfra
const deg=T.MathUtils.degToRad;

// Hvert format forskyver hele settet sideveis (figuren står fast i studioets origo). 16:9 er
// hovedformatet: der står settet som det er bygget.
const LAYOUT={wide:{set:0},tall:{set:.9},square:{set:.34}};
// Figurens plass i settet når den står inne i stua (x per format, og litt inn i rommet i z).
const INSIDE={wide:-3.4,tall:-3.15,square:-3.5,z:.9};

// Setepunkt i studioets koordinater: x, z på gulvet, yaw i radianer rundt y (0 = vendt mot kameraet),
// height = setehøyde. Hvilestolen ute, sofaen inne. Samme verdier ligger i group.userData.seat.
export const SEAT={x:1.09,y:0,z:-1.66,yaw:deg(168),height:.36};

// ---------------------------------------------------------------- himmel, fjord og speiling
// Panoramaet er delt i to fliser (venstre og høyre halvdel), så ingen tekstur er bredere enn 4096.
const SKY=`
  uniform sampler2D stripA,stripB,waterMask,full;
  uniform vec3 span;                       // stripens bredde, nedre og øvre høydevinkel (radianer)
  uniform float stripK,stripGamma,bakeScale,moment,lakeDrop;
  vec3 skyColor(vec3 d,float ripple){
    float el=asin(clamp(d.y,-1.,1.));
    vec3 far=texture2D(full,vec2(atan(d.z,d.x)*.15915494+.5,el*.31830989+.5)).rgb;
    vec2 uv=vec2(atan(d.x,-d.z)/span.x+.5,(el-span.y)/(span.z-span.y));
    float inside=smoothstep(0.,.012,uv.x)*smoothstep(1.,.988,uv.x)*smoothstep(0.,.03,uv.y)*smoothstep(1.,.97,uv.y);
    uv=clamp(uv,0.,1.);
    // Rolig krusning: speilbildet i vannet vugger litt, i ujevne striper som følger perspektivet
    // (avstanden langs vannflaten) og dør ut mot horisonten.
    float reach=lakeDrop/max(tan(-el),.004);
    float water=texture2D(waterMask,uv).r*ripple*(1.-smoothstep(60.,350.,reach));
    float s=log(reach)*9.,q=atan(d.x,-d.z)*22.;
    float wave=sin(s*7.+q*1.3+moment*1.4+2.*sin(q*.7+s*.9+moment*.3))*.5+sin(s*13.-q*2.1-moment*2.1+1.7*sin(q*1.9-s*1.3))*.3+sin(s*23.+q*4.3+moment*2.9)*.2;
    uv.y+=water*wave*.0011;
    vec3 a=texture2D(stripA,vec2(uv.x*2.,uv.y)).rgb,b=texture2D(stripB,vec2(uv.x*2.-1.,uv.y)).rgb;
    vec3 near=pow(mix(a,b,step(.5,uv.x)),vec3(stripGamma))*stripK*(1.+water*wave*.03);
    return mix(far,near,inside)*bakeScale;
  }`;

function skyUniforms(){
  return {stripA:{value:null},stripB:{value:null},waterMask:{value:null},full:{value:null},
    span:{value:new T.Vector3(Math.PI,deg(-14),deg(26))},stripK:{value:1},stripGamma:{value:2.2},bakeScale:bake,moment:{value:0},lakeDrop:{value:4.26}};
}

// Kuppelen følger kameraet og ligger alltid bakerst.
function domeMaterial(uniforms){
  return new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
    fragmentShader:SKY+`
      varying vec3 vDir;
      void main(){
        gl_FragColor=vec4(skyColor(normalize(vDir),1.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
}

// Glass i skyvedør og lykter: speiler himmelen og fjorden, mest i flat vinkel, og slipper resten gjennom.
function glassMaterial(uniforms,gain){
  return new T.ShaderMaterial({uniforms:{...uniforms,glassGain:gain},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 vPos,vNormal;void main(){vec4 w=modelMatrix*vec4(position,1.);vPos=w.xyz;vNormal=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:SKY+`
      uniform float glassGain;
      varying vec3 vPos,vNormal;
      void main(){
        vec3 v=normalize(vPos-cameraPosition),n=normalize(vNormal);
        if(dot(n,v)>0.)n=-n;
        float f=(.05+.95*pow(1.-max(dot(-v,n),0.),5.))*glassGain;
        float alpha=1.-(1.-f)*.9;
        gl_FragColor=vec4(skyColor(reflect(v,n),0.)*f/alpha,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
}

// ---------------------------------------------------------------- samlet miljø
// Som hytteterrasse(), men venter til de bakte filene er hentet.
export async function loadHytteterrasse(renderer){
  const group=hytteterrasse(renderer);
  await group.userData.ready;
  return group;
}

export function hytteterrasse(renderer){
  const group=new T.Group();
  group.name='Hytteterrasse · siste kveldssol';
  const sky=skyUniforms();
  const glassGain={value:1};
  const fadeCentre={value:EYE.clone()};
  const state={meta:null,env:null,leaf:[],glows:[],candles:[],sprites:[]};

  const dome=new T.Mesh(new T.SphereGeometry(90,48,24),domeMaterial(sky));
  dome.name='Himmel, fjord og fjell (panorama)';
  dome.frustumCulled=false;dome.renderOrder=-10;dome.castShadow=dome.receiveShadow=false;dome.onBeforeRender=follow;dome.visible=false;
  group.add(dome);
  const outside=new T.Group();outside.name='Terrasse (bakt i Blender)';group.add(outside);
  const interior=addStue(group,renderer);

  // Lys på figuren: kjølig himmellys fra over vannet, varmt skjær fra stua gjennom døra og fra
  // spotten i takutstikket. De bakte flatene har lyset sitt fra før.
  const skyLight=new T.HemisphereLight('#a7b8d6','#4a4038',1.35);group.add(skyLight);
  const dusk=new T.DirectionalLight('#b8c7e2',.55);dusk.position.set(6,9,-14);group.add(dusk,dusk.target);
  const spill=new T.SpotLight('#ffb070',26,0,deg(34),.35,1.35);
  spill.position.set(WALL-2,1.7,-1.26);spill.target.position.set(1.1,.45,1.5);
  spill.castShadow=true;spill.shadow.mapSize.set(1024,1024);spill.shadow.bias=-.0002;spill.shadow.normalBias=.01;
  spill.shadow.camera.near=.5;spill.shadow.camera.far=9;
  group.add(spill,spill.target);
  const eave=new T.SpotLight('#ffc890',9,0,deg(56),.9,1.5);
  eave.position.set(WALL+.62,2.5,.5);eave.target.position.set(WALL+.9,0,.5);eave.castShadow=false;
  group.add(eave,eave.target);
  const WARM_SKY=new T.Color('#ffc890'),WARM_GROUND=new T.Color('#7a5236');

  const ready=(async()=>{
    const textures=new T.TextureLoader();
    const tex=(name,color)=>textures.loadAsync(asset(name)).then(t=>{t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.anisotropy=8;return t;});
    const strip=name=>textures.loadAsync(asset(name)).then(t=>{t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=4;return t;});
    const json=name=>fetch(asset(name)).then(r=>{if(!r.ok)throw new Error(name+' svarte '+r.status);return r.json();});
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const names=['dekk','terrasse','utemobler','terreng'];
    const [meta,pano,full,probe,stripA,stripB,mask,extra,...parts]=await Promise.all([
      json('ute.json'),json('ute-panorama.json'),
      new HDRLoader().loadAsync(asset('ute-himmel.hdr')),new HDRLoader().loadAsync(asset('ute-miljo.hdr')),
      strip('ute-panorama-0.webp'),strip('ute-panorama-1.webp'),strip('ute-vann.webp'),
      loader.loadAsync(asset('ute-lys.glb')),
      ...names.flatMap(n=>[loader.loadAsync(asset(`ute-${n}.glb`)),tex(`ute-${n}-farge.webp`,true),tex(`ute-${n}-lys.webp`,false),tex(`ute-${n}-ruhet.webp`,false)]),
    ]);
    state.meta=meta;
    // Himmel og fjord.
    full.wrapS=T.RepeatWrapping;full.needsUpdate=true;
    mask.generateMipmaps=false;mask.minFilter=T.LinearFilter;
    Object.assign(sky.stripA,{value:stripA});Object.assign(sky.stripB,{value:stripB});
    sky.waterMask.value=mask;sky.full.value=full;
    sky.span.value.set(pano.bredde,pano.ned,pano.opp);sky.stripK.value=pano.k;sky.stripGamma.value=pano.gamma;
    if(pano.eye && pano.lake!==undefined)sky.lakeDrop.value=pano.eye[2]-pano.lake;
    dome.visible=true;
    // Refleksjoner på figuren og i de bakte flatene: tatt fra figurens plass på terrassen.
    probe.mapping=T.EquirectangularReflectionMapping;
    let envMap=probe;
    if(renderer){
      const generator=new T.PMREMGenerator(renderer);
      envMap=generator.fromEquirectangular(probe).texture;generator.dispose();probe.dispose();
    }
    state.env=envMap;
    // Bakte flater.
    const gamma=meta.koding.gamma,detail=detailTexture();
    const look={dekk:{gloss:.5,direct:0,open:.42},terrasse:{gloss:.5,direct:.1,open:.35},utemobler:{gloss:.4,direct:.3,open:.25},
      terreng:{gloss:.22,direct:.12,detail,fade:{centre:fadeCentre,from:meta.naer-2.4,to:meta.naer-.45}}};
    names.forEach((n,i)=>{
      const [gltf,map,light,rough]=parts.slice(i*4,i*4+4);
      const material=baked({map,light,rough,k:meta.grupper[n].k,gamma,envMap,...look[n]});
      gltf.scene.traverse(o=>{
        if(!o.isMesh)return;
        o.material=material;o.castShadow=false;o.receiveShadow=false;o.onBeforeRender=follow;
        if(n==='terreng')o.renderOrder=-5;
      });
      outside.add(gltf.scene);
    });
    // Skyvefløy, glass, spotter og lysflammer.
    const steel=new T.MeshStandardMaterial({color:'#0b0b0c',roughness:.42,metalness:.85,envMap,envMapIntensity:.8});
    const glass=glassMaterial(sky,glassGain);
    const cache=new Map();
    extra.scene.traverse(o=>{
      if(o.name.startsWith('dorblad')){o.userData.z=o.position.z;state.leaf.push(o);}
      if(!o.isMesh)return;
      o.castShadow=false;o.receiveShadow=false;o.onBeforeRender=follow;
      const name=o.material.name,info=meta.materialer[name];
      if(name==='Glass ute'){o.material=glass;o.renderOrder=4;return;}
      if(!info){o.material=steel;return;}
      if(!cache.has(name)){const m=glowing(info,name==='Lysflamme'?.35:.45);cache.set(name,m);state.glows.push(m);}
      o.material=cache.get(name);
      if(name==='Lysflamme'){o.userData.scale=o.scale.clone();state.candles.push(o);}
    });
    outside.add(extra.scene);
    const glowMap=glowTexture();
    for(const f of meta.punkter.flammer.filter(f=>f.lys)){
      const material=new T.SpriteMaterial({map:glowMap,color:new T.Color(1,.55,.2),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
      const s=new T.Sprite(material);
      s.position.set(f.p[0],f.p[1]+.03,f.p[2]);s.scale.setScalar(.24);s.renderOrder=5;outside.add(s);state.sprites.push(material);
    }
    outside.updateMatrixWorld(true);
  })();

  const canvas=renderer?.domElement || document.getElementById('c');
  // «Gå inn i hytta»: 0 = ute på terrassen, 1 = inne i stua. Settet står fast; figuren flyttes til
  // stedet, og kameraet følger med. «Går inn/ut i løpet av klippet» lar figuren gå gjennom døra med
  // den ekte gangebevegelsen (walk.js), så figuren beveger seg fysisk fra terrassen inn i stua.
  function insideAt(t){
    const v=document.getElementById('inside')?.value || '0';
    const p=T.MathUtils.clamp(t/(window.TOTAL||8),0,1),ease=p*p*(3-2*p);
    return v==='in'?ease:v==='out'?1-ease:T.MathUtils.clamp(+v/100,0,1);
  }
  const layoutKey=aspect=>aspect<.9?'tall':aspect<1.2?'square':'wide';
  // Gangen går rett gjennom den åpne skyvedøra: start et halvt skritt fra veggen og fire skritt
  // fram (bevegelsen er 1,35 m), så figuren står godt inne i stua, eller ute på terrassen.
  const DOOR_Z=-.1;
  // Kameraet står skrått foran figuren, så fjorden sees gjennom glassveggen (inn) eller bak kameraet
  // ligger terrassen (ut). orbit er vinkelen ut fra gangretningen.
  const WALK={in:{x:WALL+.55,yaw:-Math.PI/2,orbit:.6},out:{x:WALL-.8,yaw:Math.PI/2,orbit:-.6}};
  group.userData.figure=(t,aspect)=>{
    const key=layoutKey(aspect||(canvas?canvas.width/canvas.height:16/9)),set=LAYOUT[key].set;
    const v=document.getElementById('inside')?.value || '0';
    if(WALK[v])return {walk:true,x:set+WALK[v].x,z:DOOR_Z,yaw:WALK[v].yaw,orbit:WALK[v].orbit};
    const e=insideAt(t);
    return {walk:false,x:e*(INSIDE[key]+set),z:INSIDE.z*T.MathUtils.smoothstep(e,.55,1)};
  };
  let lastInside=-1,lastLayout,lastMode;
  function applyLayout(t=0,figure=null){
    const aspect=canvas?canvas.width/canvas.height:16/9;
    const key=layoutKey(aspect);
    const v=document.getElementById('inside')?.value || '0';
    const walking=Boolean(WALK[v] && figure);
    // Hvor langt inn figuren er: under gange regnet fra der figuren faktisk står i forhold til døra.
    const e=walking?1-T.MathUtils.smoothstep(figure.x-LAYOUT[key].set,WALL-.45,WALL+.45):insideAt(t);
    if(e===lastInside && key===lastLayout && v===lastMode)return;
    lastInside=e;lastLayout=key;lastMode=v;
    group.position.set(LAYOUT[key].set,0,0);
    fadeCentre.value.copy(EYE).add(group.position);
    // Skyvefløyen står helt åpen når figuren skal gjennom døra.
    const slide=(state.meta?.dor.gang ?? .54)*(WALK[v]?1:T.MathUtils.smoothstep(e,0,.3));
    for(const o of state.leaf)o.position.z=o.userData.z+slide;
    interior.setInside(e);
    // Kameraet eksponerer for der figuren står: et halvt trinn lysere ute enn inne.
    const indoors=T.MathUtils.smoothstep(e,.35,.8);
    setLevel(T.MathUtils.lerp(OUTSIDE,INSIDE_LEVEL,indoors));
    group.userData.indoors=indoors;
    glassGain.value=1-.8*indoors;
    spill.intensity=26*(1-.6*e);eave.intensity=9*(1-e);
    skyLight.intensity=1.35*(1-.6*e);dusk.intensity=.55*(1-.95*e);
    // Inne er lyset varmt (ovn, lampe og spotter), ute kjølig himmellys.
    skyLight.color.set('#a7b8d6').lerp(WARM_SKY,e);skyLight.groundColor.set('#4a4038').lerp(WARM_GROUND,e);
    // Inne speiler plagget stua, ute himmelen og terrassen.
    const env=e>.5 && interior.environment?interior.environment:state.env;
    if(env){group.userData.environment=env;if(group.parent?.isScene && group.visible && group.parent.environment!==env)group.parent.environment=env;}
    // Setepunkt for klipp der figuren setter seg: hvilestolen ute, sofaen inne.
    const sofa=interior.meta?.punkter.sofa,chair=state.meta?.sete;
    if(e>.5 && sofa)Object.assign(SEAT,{x:sofa.x+group.position.x,z:sofa.z+group.position.z,yaw:sofa.yaw,height:sofa.y});
    else if(chair)Object.assign(SEAT,{x:chair.x+group.position.x,z:chair.z+group.position.z,yaw:chair.yaw,height:chair.height});
    group.userData.seat={x:SEAT.x,z:SEAT.z,yaw:SEAT.yaw,height:SEAT.height};
    group.updateMatrixWorld(true);
  }
  group.userData.layout=LAYOUT;
  group.userData.seat={x:SEAT.x,z:SEAT.z,yaw:SEAT.yaw,height:SEAT.height};
  group.userData.setTime=(t,figure)=>{
    applyLayout(t,figure);interior.setTime(t);
    sky.moment.value=t;
    for(const m of state.glows)m.color.copy(m.userData.base).multiplyScalar(bake.value);
    for(const m of state.sprites)m.color.setRGB(1,.55,.2).multiplyScalar(1.6*bake.value);
    state.candles.forEach((c,i)=>{const k=1+.06*Math.sin(t*2.3+i*2.1)+.03*Math.sin(t*5.1+i);c.scale.set(c.userData.scale.x,c.userData.scale.y*k,c.userData.scale.z);c.rotation.z=.05*Math.sin(t*.9+i*1.7);});
  };
  // Terrassen og stua hentes ved siden av hverandre. Feiler én fil, feiler hele miljøet,
  // slik at studioet melder fra og prøver på nytt neste gang i stedet for å vise et halvt sett.
  group.userData.ready=Promise.all([ready,interior.ready]).then(()=>{lastInside=-1;applyLayout();});
  applyLayout();
  return group;
}
