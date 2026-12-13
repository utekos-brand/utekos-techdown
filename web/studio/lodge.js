import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {material,finish,mesh,box,beam,hash} from './set-materials.js';

function fire(group,x,y,z){
  const geo=new T.PlaneGeometry(1.04,.32);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{moment:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float moment;float h(float x){return fract(sin(x*91.41)*47453.21);}
    void main(){float f=0.;for(int i=0;i<13;i++){float s=float(i);float pace=moment*(1.7+h(s)*1.4)+s*9.;float ht=.16+.7*h(s+11.)+.09*sin(pace);float t=v.y/max(.025,ht);float u=v.x-(s+.33+.34*h(s))/13.;u+=t*(.041*sin(2.3*t+pace)+.018*sin(6.7*t-pace*.42));float w=.052*(1.-smoothstep(0.,1.,t))*(.75+.25*sin(t*9.+pace));float a=exp(-2.7*pow(u/max(.0002,w),2.));f=max(f,a*(1.-smoothstep(.46,1.,t)));}float base=exp(-v.y*12.)*smoothstep(0.,.07,v.x)*smoothstep(0.,.07,1.-v.x);gl_FragColor=vec4(mix(vec3(1.,.14,.014),vec3(1.,.76,.33),max(f*.74,base)),smoothstep(.012,.58,max(base,f))*.94);
    #include <colorspace_fragment>
    }`});
  const flames=mesh(group,geo,mat,x,y,z);flames.castShadow=false;
  group.userData.setTime=t=>{mat.uniforms.moment.value=t;};
}
function timberWall(group){
  const oak=finish('oak'),back=material('#3a2b20');
  box(group,-3.16,1.7,-3.41,6.6,3.6,.14,back);
  for(let i=0;i<88;i++){
    const x=-6.42+i*.076;
    const batten=box(group,x,1.68,-3.306,.055,3.52,.056,oak);
    const a=batten.geometry.attributes.uv;
    for(let j=0;j<a.count;j++){
      const u=a.getX(j),v=a.getY(j);
      a.setXY(j,v*1.74+hash(i,3)*.7,u*.19+hash(i,6)*2);
    }
  }
}
export function addLodge(group,{pendants=true,sideTable=true}={}){
  const oak=finish('oak'),stone=finish('travertine'),basalt=finish('slate');
  const bronze=material('#826444',{metalness:.8,roughness:.3}),brass=material('#d0a06a',{metalness:.85,roughness:.27});
  const burnt=material('#191a19'),silk=finish('cloth');
  const book=material('#6a4430'),paper=material('#c6b7a1');
  const amber=material('#fbd3a0',{emissive:'#ffd393',emissiveIntensity:1.4});
  // Large honed slabs with tight joints around the model's feet.
  box(group,0,-.069,-1.5,13,.08,12,material('#776a5b'));
  for(let r=0;r<9;r++)for(let c=0;c<8;c++){
    const slab=box(group,(c-4)*1.84+(r%2)*.92,-.023,3.4-r*1.12,1.837,.044,1.117,stone);
    const uv=slab.geometry.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*1.15+hash(r,c),uv.getY(j)*.7+hash(c,r));
  }
  timberWall(group);
  // Stone hearth wraps around an actual recess. A low soffit and reveal give the opening depth.
  const cx=1.55,w=2.38,z=-3.09,floorY=.36,topY=1.05;
  box(group,cx,1.85,-3.52,w,3.7,.16,basalt);
  box(group,cx,.17,z,w,.38,.67,stone);
  box(group,cx,2.24,z,w,2.38,.67,stone);
  for(const side of [-1,1])box(group,cx+side*(w/2-.095),.71,z,.19,.70,.67,stone);
  box(group,cx,.364,-3.14,w-.36,.026,.65,burnt);
  box(group,cx,1.049,-3.14,w-.36,.028,.62,burnt);
  box(group,cx,topY-.028,-2.76,w-.36,.043,.018,bronze);
  for(let i=0;i<28;i++){
    const log=mesh(group,new T.CylinderGeometry(.042,.058,.22+hash(i,4)*.22,9),material(i%3?'#32302a':'#59412e'),
      cx+(hash(i,9)-.5)*1.3,floorY+.055+hash(i,11)*.043,-3.13+(hash(i,12)-.5)*.25);
    log.rotation.set(1.3,hash(i,13),hash(i,14)*2);
  }
  const hearthGlow=new T.PointLight('#ff963a',1.8,2.2,2);
  hearthGlow.position.set(cx,.58,-3.01);group.add(hearthGlow);
  fire(group,cx,.56,-2.97);
  box(group,4.32,1.7,-3.38,3.3,3.6,.22,material('#8b8476'));
  box(group,cx,.18,-2.52,3.05,.10,.57,stone);
  // Upholstered reading bench with a recessed oak base.
  box(group,-2.12,.19,-2.41,2.47,.30,.65,oak);
  for(let i=0;i<2;i++){
    mesh(group,new RoundedBoxGeometry(1.32,.20,.85,3,.076),silk,-2.78+i*1.35,.405,-2.35);
    const cushion=mesh(group,new RoundedBoxGeometry(1.31,.45,.22,3,.085),silk,-2.78+i*1.35,.69,-2.68);
    cushion.rotation.x=-.12;
  }
  // The pendant's canopy and suspension are visible when the camera pulls back.
  if(pendants)for(const [x,y,r] of [[-.95,1.62,.13],[-1.26,1.94,.16]]){
    beam(group,[x,y,-2.44],[x,3.53,-2.44],.0045,bronze,7);
    mesh(group,new T.CylinderGeometry(.031,.045,.10,18),brass,x,y+r,-2.44);
    const globe=mesh(group,new T.SphereGeometry(r,32,20),amber,x,y,-2.44);globe.castShadow=false;
  }
  // Travertine side table: thick turned base, bevelled lip, two stitched books.
  const tx=-1.16,tz=-1.42;
  if(sideTable){
  mesh(group,new T.CylinderGeometry(.122,.162,.40,40),stone,tx,.2,tz);
  mesh(group,new T.CylinderGeometry(.32,.305,.046,52),stone,tx,.423,tz);
  for(let i=0;i<2;i++){
    const g=new T.Group();g.position.set(tx-.02,.455+i*.031,tz);g.rotation.y=.18+i*.25;group.add(g);
    box(g,0,0,0,.23,.006,.16,book);box(g,0,.013,0,.22,.020,.15,paper);box(g,0,.026,0,.23,.005,.16,book);
  }
  }
  box(group,0,3.53,-.9,13,.2,7.6,oak);
}
