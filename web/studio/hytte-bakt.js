// Felles for hytteterrassens bakte flater (stua og terrassen). Scenene er bygget i Blender og bakt i
// Cycles (scripts/hytte/): grunnfarge, ruhet og ferdig lys ligger i hver sin tekstur, og studioet
// viser grunnfarge × bakt lys. Studiolysene lyser bare figuren.
import * as T from 'three';

// Studioet har filene ved siden av seg. Andre sider (prøverommet) peker hit med setAssetBase.
let assetBase='./assets/hytte/';
export const setAssetBase=value=>{assetBase=value;};
export const asset=file=>new URL(assetBase+file,document.baseURI).href;

// Ett felles «kameranivå» for alt bakt lys. Ute er bildet eksponert et halvt trinn lysere enn inne,
// som i Blender-forhåndsvisningene. Nivået følger studioets eksponering, så lysoppsettet i studioet
// endrer lyset på figuren og ikke det bakte miljøet.
export const OUTSIDE=Math.SQRT2,INSIDE_LEVEL=1;
export const bake={value:1};
let level=OUTSIDE;
export const setLevel=value=>{level=value;};
export const follow=renderer=>{bake.value=level/renderer.toneMappingExposure;};

// Flislagt støy (gråtone) til findetaljer i berget, der den bakte grunnfargen blir for grov på nært hold.
export function detailTexture(size=256,seed=7){
  const data=new Uint8Array(size*size*4),acc=new Float32Array(size*size);
  let s=seed>>>0;const rnd=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let cells=8,amp=.5;cells<=size/2;cells*=2,amp*=.56){
    const grid=Float32Array.from({length:cells*cells},rnd),step=size/cells;
    for(let y=0;y<size;y++){
      const gy=y/step,y0=Math.floor(gy),fy=gy-y0,sy=fy*fy*(3-2*fy);
      for(let x=0;x<size;x++){
        const gx=x/step,x0=Math.floor(gx),fx=gx-x0,sx=fx*fx*(3-2*fx);
        const a=grid[y0%cells*cells+x0%cells],b=grid[y0%cells*cells+(x0+1)%cells];
        const c=grid[(y0+1)%cells*cells+x0%cells],d=grid[(y0+1)%cells*cells+(x0+1)%cells];
        acc[y*size+x]+=amp*((a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy);
      }
    }
  }
  let lo=Infinity,hi=-Infinity;for(const v of acc){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  for(let i=0;i<acc.length;i++){const v=Math.round(255*(acc[i]-lo)/(hi-lo));data[i*4]=data[i*4+1]=data[i*4+2]=v;data[i*4+3]=255;}
  const t=new T.DataTexture(data,size,size,T.RGBAFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  return t;
}

// Bakt flate: grunnfargen er svart, alt synlig lys er grunnfarge × bakt lys (pluss speilglans).
//   fade   = {centre:{value:Vector3}, from, to}: flaten tones ut med avstanden fra et punkt (svaberget
//            går over i det rendrede panoramaet).
//   detail = gråtonetekstur som legger findetaljer i grunnfargen (i verdenskoordinater).
//   open   = bakt lysverdi (kodet, 0–1) for en åpen, fullt belyst flate. Glans og speilinger dempes der
//            det bakte lyset er mørkere (under stoler og bord), ellers lyser himmelen opp skyggene.
export function baked({map,light,rough,k,gamma,envMap,gloss=.5,direct=.25,fade=null,detail=null,open=0}){
  const m=new T.MeshStandardMaterial({color:0,map,lightMap:light,roughness:1,roughnessMap:rough,metalness:0,emissive:0xffffff,envMap,envMapIntensity:gloss,transparent:!!fade});
  const world=!!(fade || detail);
  m.onBeforeCompile=shader=>{
    shader.uniforms.bakeScale=bake;shader.uniforms.bakeK={value:k};
    if(fade){shader.uniforms.fadeAt=fade.centre;shader.uniforms.fadeRange={value:new T.Vector2(fade.from,fade.to)};}
    if(detail)shader.uniforms.detailMap={value:detail};
    if(world)shader.vertexShader='varying vec3 vBakeWorld;\n'+shader.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\n  vBakeWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader='uniform float bakeScale;\nuniform float bakeK;\n'
      +(world?'varying vec3 vBakeWorld;\n':'')+(fade?'uniform vec3 fadeAt;\nuniform vec2 fadeRange;\n':'')+(detail?'uniform sampler2D detailMap;\n':'')
      +shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        ${fade?'diffuseColor.a *= 1. - smoothstep(fadeRange.x, fadeRange.y, distance(vBakeWorld.xz, fadeAt.xz));':''}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 bakedBase = texture2D(map, vMapUv).rgb;
        ${detail?'bakedBase *= mix(.74, 1.26, texture2D(detailMap, vBakeWorld.xz * .83).r * .55 + texture2D(detailMap, vBakeWorld.zx * 3.9).r * .45);':''}
        vec3 bakedCode = texture2D(lightMap, vLightMapUv).rgb;
        float bakedOpen = ${open>0?`smoothstep(${(open*.2).toFixed(3)}, ${open.toFixed(3)}, dot(bakedCode, vec3(.2126, .7152, .0722)))`:'1.'};
        totalEmissiveRadiance = bakedBase * pow(bakedCode, vec3(${gamma.toFixed(2)})) * bakeK * bakeScale;`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.directSpecular *= ${direct.toFixed(2)} * bakedOpen;
        reflectedLight.indirectSpecular *= bakedOpen;`);
  };
  m.customProgramCacheKey=()=>['hytte-bakt',gamma,direct,open,fade?1:0,detail?1:0].join('-');
  return m;
}

// Lysende flate (lampeskjerm, glør, LED-list, spot): samme utstråling som i bakingen.
export function glowing(info,scale=1){
  const base=new T.Color().setRGB(info.farge[0],info.farge[1],info.farge[2],T.LinearSRGBColorSpace).multiplyScalar(info.styrke*scale);
  const m=new T.MeshBasicMaterial({color:base.clone(),side:T.DoubleSide});
  m.userData.base=base;
  return m;
}

// Myk glød rundt en lysflamme.
export function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.5)');g.addColorStop(.5,'rgba(255,255,255,.1)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}
