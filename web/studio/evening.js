import * as T from 'three';
import {material,mesh,box,beam,finish,hash} from './set-materials.js';

// Same sun vector for the cloud bank, water highlights and rim light.
const atmosphere=`
  const vec3 sun=vec3(.263,.117,-.957);
  float random2(vec2 p){
    vec3 a=fract(p.xyx*vec3(.103,.113,.137));
    a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
  }
  float noise2(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),
      mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);
  }
  float cloud(vec2 p){
    float c=0.,a=.5;
    for(int j=0;j<5;j++){
      c+=a*noise2(p);p=mat2(1.7,1.17,-1.17,1.7)*p+vec2(7.1,1.3);a*=.5;
    }
    return c;
  }`;

export function dusk(group){
  const vertexShader=`varying vec3 world;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`;
  const horizon=new T.ShaderMaterial({vertexShader,side:T.BackSide,depthWrite:false,fragmentShader:atmosphere+`
    varying vec3 world;
    void main(){
      vec3 ray=normalize(world-cameraPosition);
      float h=max(0.,ray.y),d=length(ray-sun);
      float warm=exp(-d*2.8);
      vec3 dusk=mix(vec3(.61,.38,.30),vec3(1.,.48,.17),warm);
      vec3 col=mix(dusk,vec3(.075,.18,.34),smoothstep(-.03,.51,h));
      vec2 p=ray.xz/(h+.085)*vec2(1.35,2.58);
      float c=cloud(p+1.7*cloud(.85*p));
      vec3 edge=mix(vec3(.94,.58,.37),vec3(.18,.19,.27),smoothstep(.49,.79,c));
      col=mix(col,edge,smoothstep(.37,.65,c)*smoothstep(.015,.14,h)*.84);
      col+=vec3(1.,.53,.16)*(.75*exp(-d*6.)+2.6*exp(-d*40.));
      col+=vec3(2.,2.,1.2)*(1.-smoothstep(.016,.019,d));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`});
  mesh(group,new T.SphereGeometry(91,48,30),horizon).castShadow=false;
  const water=new T.ShaderMaterial({vertexShader,transparent:true,depthWrite:false,fragmentShader:atmosphere+`
    varying vec3 world;
    void main(){
      vec3 ray=normalize(world-cameraPosition);
      vec2 p=world.xz;
      vec2 q=p*vec2(2.4,18.);
      float n=noise2(q+.95*noise2(q*.44))-.5;
      float wave=n+.4*(noise2(q*2.27)-.5);
      float sunLine=abs(ray.x-sun.x+wave*.23);
      float reflection=smoothstep(.6,1.,-ray.z)*exp(-sunLine*12.);
      float glint=pow(max(0.,1.-sunLine*11.),6.)*smoothstep(.12,.34,wave+.18);
      vec3 col=mix(vec3(.027,.09,.105),vec3(.43,.29,.245),smoothstep(0.,42.,-p.y));
      col+=vec3(.06,.075,.09)*wave;
      col+=vec3(1.,.46,.15)*reflection*(.3+.43*wave+glint*1.8);
      gl_FragColor=vec4(col,.61+.27*reflection+.21*wave);
      #include <colorspace_fragment>
    }`});
  const lake=mesh(group,new T.PlaneGeometry(158,82),water,0,-.81,-32);
  lake.rotation.x=-Math.PI/2;lake.castShadow=false;
}

function glowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [r,a] of [[0,1],[.12,.57],[.29,.21],[.55,.075],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(canvas);
}
export function campsite(group){
  const wire=material('#29221c'),wood=finish('oak'),steel=material('#343438',{metalness:.35});
  const bulb=material('#ffe7af',{emissive:'#ffc064',emissiveIntensity:4});
  const glow=new T.SpriteMaterial({map:glowTexture(),color:'#ff963e',transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  function shine(x,y,z,s){
    const halo=new T.Sprite(glow);halo.scale.setScalar(s);halo.position.set(x,y,z);group.add(halo);
  }
  for(const x of [-3.6,3.6])beam(group,[x,-.12,-2.47],[x,3.19,-2.47],.037,wood);
  const cable=x=>[x,2.61+.042*x*x,-2.47];
  for(let i=0;i<24;i++){
    const x=-3.6+i*.3;
    beam(group,cable(x),cable(x+.3),.006,wire,5);
    if(i%2){
      const [,y,z]=cable(x);
      beam(group,[x,y,z],[x,y-.078,z],.014,wire);
      mesh(group,new T.SphereGeometry(.033,12,10),bulb,x,y-.102,z);
      shine(x,y-.102,z,.48);
    }
  }
  shine(1.17,.16,.44,.68);
  // A pair of low, slatted camp chairs around the lantern.
  for(const [x,z,angle] of [[2.05,-.83,-.42],[-2.19,-1.25,.54]]){
    const chair=new T.Group();chair.position.set(x,0,z);chair.rotation.y=angle;group.add(chair);
    for(const s of [-1,1]){
      const a=.307*s;
      beam(chair,[a,.02,.39],[a,.62,-.25],.029,steel);
      beam(chair,[a,.02,-.43],[a,.62,.27],.029,steel);
      beam(chair,[a,.33,-.26],[a,1.04,-.49],.024,steel);
      box(chair,a,.62,0,.089,.032,.68,wood);
      mesh(chair,new T.SphereGeometry(.032,12,8),steel,a,.33,0);
    }
    for(let i=0;i<8;i++){
      box(chair,0,.369+i*.011,-.245+i*.081,.58,.036,.074,wood).rotation.x=-.13;
      box(chair,0,.421+i*.083,-.27-i*.028,.59,.076,.036,wood).rotation.x=-.32;
    }
    const fabric=finish('cloth').clone();fabric.color.set(x>0?'#9daea3':'#b86638');
    const pillow=mesh(chair,new T.SphereGeometry(1,20,16),fabric,0,.62,-.19);
    pillow.scale.set(.275,.199,.109);pillow.rotation.x=-.3;
  }
  // Direction-independent contact shade supplements the long evening shadows.
  const shadow=new T.MeshBasicMaterial({color:'#1a0f0a',transparent:true,map:glow.map,opacity:.76,depthWrite:false});
  for(const [x,z,w,d] of [[-.39,.11,1.05,.83],[.35,-.12,1.05,.83],[1.12,.35,.72,.72],[2.05,-.83,1.7,1.35],[-2.19,-1.25,1.7,1.35]]){
    const plane=mesh(group,new T.PlaneGeometry(w,d),shadow,x,.002,z);
    plane.rotation.x=-Math.PI/2;plane.castShadow=false;
  }
  // Pitched roof and warmly lit windows facing the inland side of the terrace.
  const cabin=new T.Group();group.add(cabin);cabin.position.set(-3,-.08,11);cabin.rotation.y=-.24;
  const siding=material('#774738'),roof=material('#333737');
  box(cabin,0,1.31,0,5.95,2.64,4.14,siding);
  for(let i=-19;i<=19;i++)box(cabin,i*.15,1.32,-2.09,.029,2.62,.034,siding);
  for(const s of [-1,1]){
    box(cabin,0,3.03,s*1.18,6.52,.15,2.75,roof).rotation.x=s*.446;
    for(const x of [s*1.84,s*1.31])for(const y of [1.15,1.79]){
      box(cabin,x,y,-2.13,.58,.71,.11,wire);
      box(cabin,x,y,-2.191,.47,.59,.018,bulb);
    }
  }
  const door=material('#314035');
  box(cabin,0,1.15,-2.16,1.15,2.3,.13,door);
  for(let i=0;i<9;i++)box(cabin,.11*(i-4),.51,-2.24,.096,.92,.04,door);
  box(cabin,.38,1,-2.28,.14,.036,.085,steel);
  for(let i=0;i<3;i++)box(cabin,0,.045-i*.05,-2.42-i*.33,2+i*.24,.16,.38,wood);
  for(const s of [-1,1]){
    box(cabin,s*2.88,1.31,-2.14,.14,2.62,.13,wood);
    box(cabin,s*1.59,.75,-2.2,1.38,.08,.27,wood);
    box(cabin,s*1.59,1.48,-2.24,1.17,.037,.045,wire);
    box(cabin,s*1.59,1.48,-2.24,.042,1.37,.045,wire);
    shine(-3+s*1.58+.52,1.43,8.64+s*.36,2.1);
  }
  box(cabin,0,2.52,-2.2,6.5,.14,.32,wire);
  box(cabin,0,1.59,-2.24,.61,.6,.03,bulb);
  box(cabin,2,3.58,.37,.44,1.8,.44,roof);
  const blades=[],shades=[];
  for(let i=0;i<7300;i++){
    const x=hash(i,124)*27-13.5,z=hash(i,130)*18-4;
    if((Math.abs(x)<4.6&&z<2.57)||Math.abs(x+z*.33)<1.15||z<0&&x>0)continue;
    const shade=.5+hash(i,75)*.6,h=.07+hash(i,66)*.28;
    for(let j=0;j<3;j++){
      const a=6.28*hash(i,j),dx=.015*Math.cos(a),dz=.015*Math.sin(a);
      blades.push(x-dx,-.08,z-dz,x+dx,-.08,z+dz,x+dz*8,h-.08,z+dx*8);
      shades.push(.033,.036,.016,.038,.041,.024,.37*shade,.31*shade,.099*shade);
    }
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  grass.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  grass.computeVertexNormals();
  mesh(group,grass,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.99}));
  for(let i=0;i<82;i++){
    const a=hash(i,4)*Math.PI,r=6+hash(i,5)*8;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.abs(x+z*.29)<3.8)continue;
    const b=mesh(group,new T.IcosahedronGeometry(.32,1),finish('slate'),x,-.14,z);
    b.scale.set(1+hash(i,3),.84+hash(i,6),1);
  }
}
