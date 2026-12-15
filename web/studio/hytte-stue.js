// Stua innenfor skyvedøra på hytteterrassen. Rommet er bygget i Blender (scripts/hytte/stue.py)
// og bakt i Cycles (scripts/hytte/bake.py): sofa, vedovn, vedstabel, teppe, bord og glassgavl mot
// vannet. Alt lys i rommet er ferdig bakt, så det trenger ingen egne lyskilder. Glans i gulv, stål
// og keramikk kommer fra et refleksjonskart tatt fra figurens plass. Studiolysene lyser figuren.
// Mål i meter, i settets koordinater (x mot høyre, y opp, z mot kameraet).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const asset=file=>new URL('./assets/hytte/'+file,document.baseURI).href;
// Samme lysnivå som Blender-forhåndsvisningen (eksponering 0), uavhengig av studioets eksponering.
const LEVEL=1;
const bake={value:1};
const follow=renderer=>{bake.value=LEVEL/renderer.toneMappingExposure;};

// Bakt flate: grunnfargen er svart, alt synlig lys er grunnfarge × bakt lys (pluss speilglans).
function baked({map,light,rough,k,gamma,envMap,gloss=.5,direct=.25}){
  const m=new T.MeshStandardMaterial({color:0,map,lightMap:light,roughness:1,roughnessMap:rough,metalness:0,emissive:0xffffff,envMap,envMapIntensity:gloss});
  m.onBeforeCompile=shader=>{
    shader.uniforms.bakeScale=bake;shader.uniforms.bakeK={value:k};
    shader.fragmentShader='uniform float bakeScale;\nuniform float bakeK;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance = texture2D(map, vMapUv).rgb * pow(texture2D(lightMap, vLightMapUv).rgb, vec3(${gamma.toFixed(2)})) * bakeK * bakeScale;`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.directSpecular *= ${direct.toFixed(2)};`);
  };
  m.customProgramCacheKey=()=>'hytte-bakt-'+gamma+'-'+direct;
  return m;
}

// Lysende flate (lampeskjerm, glør, LED-list): samme utstråling som i bakingen.
function glowing(info,scale=1){
  const base=new T.Color().setRGB(info.farge[0],info.farge[1],info.farge[2],T.LinearSRGBColorSpace).multiplyScalar(info.styrke*scale);
  const m=new T.MeshBasicMaterial({color:base.clone(),side:T.DoubleSide});
  m.userData.base=base;
  return m;
}

const fireVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fireFragment=`
  uniform float moment,seed,gain;varying vec2 vUv;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
  void main(){
    float y=vUv.y;
    float n=fbm(vec2(vUv.x*3.1+seed*7.,y*2.3-moment*1.9+seed*3.));
    float lick=fbm(vec2(vUv.x*5.+seed*2.,y*4.-moment*3.1));
    float x=(vUv.x-.5)*2.+(lick-.5)*.55*y;
    float width=mix(.82,.04,pow(y,.75));
    float body=smoothstep(width,width*.2,abs(x));
    float f=body*(n*1.5+.28)*(1.-y)*1.7*smoothstep(0.,.07,y);
    vec3 col=mix(vec3(1.,.13,.01),vec3(1.,.5,.07),smoothstep(.2,.6,f));
    col=mix(col,vec3(1.,.86,.55),smoothstep(.65,1.15,f));
    float a=smoothstep(.1,.42,f);
    gl_FragColor=vec4(col*a*gain,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function fireSheet(seed,gain){
  const m=new T.ShaderMaterial({vertexShader:fireVertex,fragmentShader:fireFragment,uniforms:{moment:{value:0},seed:{value:seed},gain:{value:gain}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  m.userData.gain=gain;
  return m;
}

function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.5)');g.addColorStop(.5,'rgba(255,255,255,.1)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}

// Henter og bygger stua. Returnerer gruppen (tom til filene er hentet), et løfte og styringen.
export function addStue(group,renderer){
  const inside=new T.Group();inside.name='Stue (bakt i Blender)';group.add(inside);
  const state={level:0,fire:null,sheets:[],candles:[],glows:[],env:null,meta:null};
  const fireLight=new T.PointLight('#ff8a3c',0,6,1.6);fireLight.castShadow=false;inside.add(fireLight);
  const lampLight=new T.PointLight('#ffb070',0,5,1.5);lampLight.castShadow=false;inside.add(lampLight);

  const ready=(async()=>{
    const textures=new T.TextureLoader();
    const tex=(name,color)=>textures.loadAsync(asset(name)).then(t=>{t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.anisotropy=8;return t;});
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const names=['rom','mobler'];
    const [meta,hdr,extra,...parts]=await Promise.all([
      fetch(asset('stue.json')).then(r=>{if(!r.ok)throw new Error('stue.json svarte '+r.status);return r.json();}),
      new HDRLoader().loadAsync(asset('stue-miljo.hdr')),
      loader.loadAsync(asset('stue-lys.glb')),
      ...names.flatMap(n=>[loader.loadAsync(asset(`stue-${n}.glb`)),tex(`stue-${n}-farge.webp`,true),tex(`stue-${n}-lys.webp`,false),tex(`stue-${n}-ruhet.webp`,false)]),
    ]);
    state.meta=meta;
    hdr.mapping=T.EquirectangularReflectionMapping;
    let envMap=hdr;
    if(renderer){
      const generator=new T.PMREMGenerator(renderer);
      envMap=generator.fromEquirectangular(hdr).texture;generator.dispose();hdr.dispose();
      state.env=envMap;
    }
    const gamma=meta.koding.gamma;
    names.forEach((n,i)=>{
      const [gltf,map,light,rough]=parts.slice(i*4,i*4+4);
      const material=baked({map,light,rough,k:meta.grupper[n].k,gamma,envMap,gloss:n==='rom'?.55:.4,direct:n==='rom'?.2:.3});
      gltf.scene.traverse(o=>{
        if(!o.isMesh)return;
        o.material=material;o.castShadow=false;o.receiveShadow=false;o.onBeforeRender=follow;
      });
      inside.add(gltf.scene);
    });
    // Lysende flater, flammer og ovnsglass.
    const steel=new T.MeshStandardMaterial({color:'#050505',roughness:.5,envMap,envMapIntensity:.4});
    const glass=new T.MeshPhysicalMaterial({color:'#1a1410',roughness:.06,transparent:true,opacity:.22,depthWrite:false,envMap,envMapIntensity:.5,side:T.DoubleSide});
    const cache=new Map();
    extra.scene.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=false;o.receiveShadow=false;
      const name=o.material.name,info=meta.materialer[name];
      if(name==='Flamme'){o.visible=false;return;}
      if(name==='Statist'){o.material=glass;o.renderOrder=4;return;}
      if(!info){o.material=steel;return;}
      if(!cache.has(name)){const m=glowing(info,name==='Lysflamme'?.35:name==='Spot'?.5:1);cache.set(name,m);state.glows.push(m);}
      o.material=cache.get(name);
      if(name==='Lysflamme'){o.userData.scale=o.scale.clone();state.candles.push(o);}
    });
    extra.scene.traverse(o=>{if(o.isMesh)o.onBeforeRender=follow;});
    inside.add(extra.scene);

    // Bålet i ovnen: tre flak med prosedyrisk flamme, vendt ut gjennom glassdøra.
    const P=meta.punkter,O=meta.ovn;
    const fire=new T.Group();fire.position.set(O.x,.62,O.z);fire.rotation.y=Math.atan2(O.fx,O.fz);inside.add(fire);
    [[0,0,0,.34,.4,1],[-.05,.0,.05,.26,.33,.8],[.06,0,-.05,.24,.3,.7]].forEach(([x,y,z,w,h,g],i)=>{
      const sheet=new T.Mesh(new T.PlaneGeometry(w,h),fireSheet(i*1.37+.2,5.5*g));
      sheet.position.set(x,y+h/2,z);sheet.rotation.y=(i-1)*.5;sheet.renderOrder=3;fire.add(sheet);state.sheets.push(sheet.material);
    });
    fireLight.position.set(P.bal[0]+O.fx*.25,P.bal[1],P.bal[2]+O.fz*.25);
    lampLight.position.set(meta.rom.x0+.67,1.4,-.92);
    // Myk glød rundt lysflammene på bordet.
    const glowMap=glowTexture();
    for(const f of P.flammer.filter(f=>f.lys)){
      const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:new T.Color(1,.55,.2).multiplyScalar(2.2),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      s.position.set(f.p[0],f.p[1]+.02,f.p[2]);s.scale.setScalar(.16);s.renderOrder=3;inside.add(s);
    }
    // Glassgavlen: tre ruter mellom de svarte profilene, med en svak speiling av rommet.
    const pane=new T.MeshPhysicalMaterial({color:'#cfd8e2',roughness:.03,transparent:true,opacity:.07,depthWrite:false,envMap,envMapIntensity:.35});
    const R=meta.rom,xs=[R.x0+.12,-4.99,-3.39,R.x1-.12];
    for(let i=0;i<3;i++){
      const g=new T.Mesh(new T.PlaneGeometry(xs[i+1]-xs[i]-.05,R.h-.22),pane);
      g.position.set((xs[i]+xs[i+1])/2,.06+(R.h-.22)/2,R.z0+.05);g.castShadow=g.receiveShadow=false;g.renderOrder=2;inside.add(g);
    }
    inside.updateMatrixWorld(true);
    return meta;
  })();

  return {
    group:inside,ready,
    get environment(){return state.env;},
    get meta(){return state.meta;},
    // e = 0 ute på terrassen, 1 inne i stua.
    setInside(e){state.level=T.MathUtils.smoothstep(e,.3,.9);},
    // Ilden følger tidslinjen: samme tidspunkt gir samme flamme.
    setTime(time){
      const flick=.84+.09*Math.sin(time*9.1)+.07*Math.sin(time*14.7+1.3);
      fireLight.intensity=(.6+7*state.level)*flick;
      lampLight.intensity=2.2*state.level;
      for(const m of state.sheets){m.uniforms.moment.value=time;m.uniforms.gain.value=m.userData.gain*bake.value;}
      for(const m of state.glows)m.color.copy(m.userData.base).multiplyScalar(bake.value);
      state.candles.forEach((c,i)=>{const k=1+.12*Math.sin(time*10.3+i*2.1)+.06*Math.sin(time*23.1+i);c.scale.set(c.userData.scale.x,c.userData.scale.y*k,c.userData.scale.z);});
    },
  };
}
