import * as T from 'three';
import {addSpruces} from './spruce.js';
import {dusk} from './evening.js';
import {heights} from './aurlandsfjord.js';
import {hash,noise,material,finish,mesh,beam,box} from './set-materials.js';

// Camera looks north from the inner Aurlandsfjord. Mapped distances and elevation use the same
// scale; only the entire landscape is set back to clear the deck and tent in the foreground.
function terrain(group,y,waterfront){
  const nx=265,nz=205;
  const altitude=Uint8Array.from(atob(heights),c=>c.charCodeAt(0));
  const g=new T.PlaneGeometry(1,1,nx-1,nz-1),pos=g.attributes.position;
  const colors=[],color=new T.Color(),normal=new T.Vector3();
  const trees=new T.Color('#283b32'),rock=new T.Color('#5c5d5c'),snow=new T.Color('#d8dedf'),haze=new T.Color('#99a6ae');
  for(let r=0;r<nz;r++)for(let c=0;c<nx;c++){
    const i=r*nx+c,h=8*altitude[i],x=(c/(nx-1)-.5)*16800*.0045,z=-9-r/(nz-1)*14200*.0045;
    // Taper the cut edge of the DEM below water when seen from the dock.
    const edge=waterfront?T.MathUtils.smoothstep(r,0,10):1;
    pos.setXYZ(i,x,y+(h===0?-.24:h*.0045)*edge-.24*(1-edge),z);
  }
  g.computeVertexNormals();
  for(let r=0;r<nz;r++)for(let c=0;c<nx;c++){
    const i=r*nx+c,x=pos.getX(i),z=pos.getZ(i),h=8*altitude[i];
    normal.fromBufferAttribute(g.attributes.normal,i).negate();
    const variation=noise(x*2,z*2),sunlight=Math.max(0,normal.x*.61+normal.y*.48+normal.z*.62);
    // Ray samples in source space bake the broad shadow of the opposing mountainside.
    let shadow=1;
    for(let j=1;j<=24;j+=2){
      if(r+j>=nz || c+j>=nx)break;
      if((altitude[(r+j)*nx+c+j]-altitude[i])*8>j*37){shadow=.51;break;}
    }
    const steep=1-normal.y;
    color.copy(trees).lerp(rock,T.MathUtils.smoothstep(h+340*steep+variation*85,480,900));
    color.lerp(snow,T.MathUtils.smoothstep(h+variation*110-260*steep,895,1060));
    color.multiplyScalar((.48+1.15*sunlight*shadow)*(.82+.33*variation)).lerp(haze,.08+.46*r/nz);
    colors.push(color.r,color.g,color.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const landMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  if(waterfront)landMat.color.setRGB(.63,.62,.78);
  // Small exposed seams and vegetation introduce local contrast between the elevation samples.
  landMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 landscapePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n landscapePos=position;');
    shader.fragmentShader='varying vec3 landscapePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=landscapePos.xz;float band=sin(p.x*13.7+p.y*9.3+2.5*sin(p.x*2.73)+4.*landscapePos.y);
      float grainVariation=sin(p.y*12.24)*sin(p.x*8.3+sin(p.y*3.7))+sin(p.x*4.31+p.y*1.9);
      float stripe=pow(max(0.,band),8.);float fade=1.-smoothstep(.08,.5,fwidth(band));
      diffuseColor.rgb*=1.+(.093*grainVariation-.16*stripe)*fade;
    `);
  };
  // Water pixels are transparent in the sampled terrain, allowing reflections to show through.
  const triangles=[];
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
    if(altitude[a]+altitude[b]+altitude[c]>0)triangles.push(a,b,c);
  }
  g.setIndex(triangles);
  mesh(group,g,landMat).castShadow=false;
  const mirrored=mesh(group,g,landMat);mirrored.castShadow=false;mirrored.scale.y=-1;mirrored.position.y=2*y;
}
function sky(group){
  const geo=new T.SphereGeometry(87,32,20);
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
    float n(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
    void main(){vec3 r=normalize(ray);float h=max(0.,r.y);vec3 sky=mix(vec3(.83,.72,.60),vec3(.22,.44,.61),smoothstep(-.02,.57,h));vec2 p=r.xz/(.13+h)*3.;float cloud=.55*n(p)+.30*n(p*2.3)+.15*n(p*5.7);sky=mix(sky,vec3(.86,.83,.79),smoothstep(.52,.82,cloud)*.51);gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
    }`});mesh(group,geo,mat).castShadow=false;
}
function water(group,y){
  const plane=new T.PlaneGeometry(135,68);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},
    vertexShader:'varying vec3 pos;void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 pos;
    void main(){vec2 p=pos.xz;float l=sin(p.y*11.+sin(p.x*2.1)+sin(p.x*.63+p.y*.78))*.5+.5;
    float detail=1.-smoothstep(.07,.56,fwidth(p.y*11.));float rip=pow(l,8.)*detail;
    float d=smoothstep(4.,40.,-p.y);vec3 c=mix(vec3(.09,.18,.20),vec3(.35,.45,.47),d)+.059*rip;
    gl_FragColor=vec4(c,.65+.32*rip-.20*d);
    #include <colorspace_fragment>
    }`});
  const surface=mesh(group,plane,mat,0,y,-23);surface.rotation.x=-Math.PI/2;surface.castShadow=false;
}
function tent(group,pitch){
  const tent=new T.Group();tent.position.set(pitch.x,-.16,pitch.z);tent.rotation.y=.22;group.add(tent);
  const fabric=finish('cloth').clone();fabric.side=T.DoubleSide;
  const post=material('#513f2e'),cord=material('#a59578');
  // Segmented fabric panels sag along the ridge and form shallow folds between tie points.
  function panel(a,b,c,d,drape){
    const geo=new T.PlaneGeometry(1,1,28,24),p=geo.attributes.position;
    const start=new T.Vector3(...a),end=new T.Vector3(...b),farA=new T.Vector3(...c),farB=new T.Vector3(...d);
    const row=new T.Vector3(),other=new T.Vector3();
    for(let j=0;j<=24;j++)for(let i=0;i<=28;i++){
      const u=i/28,v=j/24;row.lerpVectors(start,end,u);other.lerpVectors(farA,farB,u);row.lerp(other,v);
      row.y-=drape*Math.sin(v*Math.PI)*(.3+.7*Math.sin(u*Math.PI));
      row.z+=.018*Math.sin(u*14*Math.PI+v)*Math.sin(v*Math.PI);
      p.setXYZ(j*29+i,row.x,row.y,row.z);
    }
    geo.computeVertexNormals();mesh(tent,geo,fabric);
  }
  const z0=.6,z1=-2.7;
  for(const side of [-1,1]){
    panel([0,2.43,z0],[side*1.48,1.53,z0],[0,2.43,z1],[side*1.48,1.53,z1],.12);
    panel([side*1.43,1.53,z0],[side*1.43,.05,z0],[side*1.43,1.53,z1],[side*1.43,.05,z1],.07);
    panel([side*.04,2.38,z0],[side*1.43,1.49,z0],[side*1.15,1.03,z0+.08],[side*1.40,.10,z0+.06],.045);
    for(const z of [z0,z1]){beam(tent,[side*1.43,.0,z],[side*1.43,1.55,z],.026,post);
      beam(tent,[side*1.43,1.48,z],[side*2.07,.0,z+.27],.006,cord,6);}
  }
  beam(tent,[0,0,z0],[0,2.47,z0],.038,post);beam(tent,[0,2.42,z0],[0,2.42,z1],.035,post);
  const cap=new T.BufferGeometry();cap.setAttribute('position',new T.Float32BufferAttribute([-1.42,1.53,z1,1.42,1.53,z1,0,2.43,z1],3));
  cap.setAttribute('uv', new T.Float32BufferAttribute([0,0,1,0,.5,1],2));cap.computeVertexNormals();
  mesh(tent,cap,fabric);
  // Turned-down blanket over the timber sleeping platform, inside the canvas shelter.
  box(tent,-.38,.20,-1.54,1.65,.25,1.63,finish('oak'));
  box(tent,-.38,.39,-1.54,1.64,.15,1.62,finish('cloth'));
  box(tent,-.38,.476,-1.10,1.65,.045,.55,material('#595f53'));
  for(const x of [-.8,.03])box(tent,x,.5,-2.09,.64,.13,.31,finish('cloth'));
  panel([-1.42,.06,z1],[1.42,.06,z1],[-1.42,1.53,z1],[1.42,1.53,z1],0);
}
function shore(group){
  // Low wooded headlands connect the trees and grass to the water beneath the deck.
  for(const side of [-1,1]){
    const slope=new T.PlaneGeometry(6,7,36,32);slope.rotateX(-Math.PI/2);
    const p=slope.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),r=(x/3)**2+(z/3.5)**2;
      p.setY(i,-1.13+1.07*Math.max(0,1-r)**.48+(.13*noise(x*2,z*3)));
    }
    slope.computeVertexNormals();mesh(group,slope,finish('slate'),side*4.13,0,-5.24);
  }
  const stone=finish('slate'),moss=finish('travertine'), grass=material('#77775b',{side:T.DoubleSide});
  for(let i=0;i<32;i++){
    const side=i%3?-1:1,x=side*(3.7+hash(i,2)*3),z=-2.4-hash(i,3)*3.8;
    const rock=mesh(group,new T.IcosahedronGeometry(.43,2),i%4?stone:moss,x,-.43,z);
    rock.rotation.set(hash(i,7)*1.6,hash(i,8)*4,hash(i,13)*.4);
    rock.scale.set(1+hash(i,9),.38+hash(i,10)*.62,1);
  }
  const pos=[];
  for(let i=0;i<660;i++){
    const side=i%2?-1:1,x=side*(2.35+hash(i,21)*3.3),z=-2.55-hash(i,22)*2.3;
    const y=-.20+hash(i,24)*.10,h=.15+hash(i,23)*.34;
    for(let j=0;j<3;j++){
      const a=hash(i,j)*6.28;
      pos.push(x-.008,y,z,x+.008,y,z,x+Math.sin(a)*h*.42,y+h,z+Math.cos(a)*h*.4);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();mesh(group,geo,grass);
}
export function addFjord(group,pitch,waterfront=false){
  if(waterfront)dusk(group);
  else {sky(group);water(group,-.81);}
  terrain(group,-.83,waterfront);
  tent(group,pitch);shore(group);addSpruces(group,waterfront);
}
// Distant fjord horizon (day sky + mirrored terrain) for settings that bring
// their own closer water, such as the boat at the pier.
export function fjordHorizon(group){
  sky(group);
  terrain(group,-.83,false);
}
