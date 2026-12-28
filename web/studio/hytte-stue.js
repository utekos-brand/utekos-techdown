// Stua innenfor skyvedøra på hytteterrassen. Rommet er bygget i Blender (scripts/hytte/stue.py)
// og bakt i Cycles (scripts/hytte/bake.py): sofa, vedovn, vedstabel, teppe, bord og glassgavl mot
// vannet. Alt lys i rommet er ferdig bakt, så det trenger ingen egne lyskilder. Glans i gulv, stål
// og keramikk kommer fra et refleksjonskart tatt fra figurens plass. Studiolysene lyser figuren.
// Mål i meter, i settets koordinater (x mot høyre, y opp, z mot kameraet).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

import {asset,bake,follow,baked,glowing,glowTexture} from './hytte-bakt.js';

const fireVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fireFragment=`
  uniform float moment,seed,gain;varying vec2 vUv;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
  // Rolig ild: tungene stiger sakte, svaier lavfrekvent og puster i høyden; ingen rask flimring.
  void main(){
    float t=moment,y=vUv.y,x=(vUv.x-.5)*2.;
    float sway=sin(t*.83+seed*2.1)*.07+sin(t*.47+seed*5.3)*.05;
    float breathe=.9+.07*sin(t*1.17+seed*4.)+.05*sin(t*.61+seed*1.7);
    float yy=y/breathe;
    float n=fbm(vec2(x*1.55+seed*7.,yy*2.1-t*.82+seed*3.));
    float lick=fbm(vec2(x*2.5+n*1.1+seed*2.,yy*3.2-t*1.18));
    float xx=x+(lick-.5)*.45*yy+sway*yy*yy;
    float width=mix(.84,.05,pow(clamp(yy,0.,1.),.72));
    float body=smoothstep(width,width*.22,abs(xx));
    float f=body*(n*1.4+.3)*max(0.,1.-yy)*1.7*smoothstep(.02,.24,y);   // foten skjules bak veden
    f*=smoothstep(.12,.5,lick+(1.-yy)*.6);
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
      const sheet=new T.Mesh(new T.PlaneGeometry(w,h),fireSheet(i*1.37+.2,3.4*g));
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
      // Lyset fra ilden puster rolig med flammene (ingen rask flimring).
      const flick=.9+.05*Math.sin(time*1.17+.8)+.035*Math.sin(time*2.3+1.3)+.015*Math.sin(time*4.1);
      fireLight.intensity=(.6+7*state.level)*flick;
      lampLight.intensity=2.2*state.level;
      for(const m of state.sheets){m.uniforms.moment.value=time;m.uniforms.gain.value=m.userData.gain*bake.value;}
      for(const m of state.glows)m.color.copy(m.userData.base).multiplyScalar(bake.value);
      state.candles.forEach((c,i)=>{const k=1+.06*Math.sin(time*2.3+i*2.1)+.03*Math.sin(time*5.1+i);c.scale.set(c.userData.scale.x,c.userData.scale.y*k,c.userData.scale.z);c.rotation.z=.05*Math.sin(time*.9+i*1.7);});
    },
  };
}
