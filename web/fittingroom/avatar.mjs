import * as T from 'three';
import {torso,characters} from './body.mjs';

const {smoothstep,lerp}=T.MathUtils;
const skinBalance=new T.Color(1.55,2.25,3.25);

// Only the exposed part of the customer's base layer should appear outside
// a closed coat. In particular, do not substitute the mannequin's legs or
// compress the customer's body when they exceed the capacity of a size.
function baseLayer(material,cover){
  material.onBeforeCompile=shader=>{
    shader.uniforms.fitCover=cover;
    const header=`varying vec3 wearer; uniform vec4 fitCover;
      // 1 when the hem falls below the knees and the coat stands open
      // around the shins, 0 when it closes in on the thighs.
      float fitOpen(vec4 cover){
        return 1.-smoothstep(cover.y*.22,cover.y*.34,cover.x);
      }
      float fitReach(vec4 cover){ return .10+.18*fitOpen(cover); }\n`;
    shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wearer=position;
      // A long coat is open below the knees. Keep the legs visible further up
      // inside it, or a low hem shows its lining where the shins should be.
      // Near the hips the coat fits closely, so stop just above the hem there.
      float reach=fitReach(fitCover);
      // Guide trouser fabric inside the opening before it meets the down.
      // The cross-section depends on the garment, including during a fold.
      float tuck=smoothstep(fitCover.x-.32,fitCover.x,position.y)
        *(1.-smoothstep(fitCover.x+reach,fitCover.x+reach+.09,position.y));
      // Draw the legs in only where the coat closes around them. Pulled
      // together under an open hem they read as one dark block.
      transformed.xz*=mix(1.,fitCover.w,tuck*(1.-fitOpen(fitCover)));`);
    shader.fragmentShader=header+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (wearer.y > fitCover.x+fitReach(fitCover)) {
          bool exposed = fitCover.z > 0. && abs(wearer.x) < .155
            && wearer.y > fitCover.y - .64 && wearer.z > -.06;
          if (!exposed) discard;
        }`).replace('#include <opaque_fragment>',`
        float shadow=smoothstep(fitCover.x-.082+.05*fitOpen(fitCover),fitCover.x+.014,wearer.y)
          *(1.-smoothstep(fitCover.x+fitReach(fitCover)-.03,fitCover.x+fitReach(fitCover)+.03,wearer.y));
        outgoingLight*=1.-.63*shadow;
        #include <opaque_fragment>`);
  };
}

// Deform each clothed mesh from its immutable rest pose. Keep the head at
// natural scale and move the hands and sleeves together outside the torso.
export function createAvatar(portrait,gender){
  const group=portrait.clone(),reference=characters[gender];
  const rest=torso({...reference,gender});
  const height0=reference.height/100,neck0=height0-.266;
  const parts=[],materials=[];
  const cover={value:new T.Vector4(3,0,0,1)};
  let hipScale=1;
  const base=new Set(['Outfit','Boots']);
  // Mannekeng (state.sculpted): hode og hender støpt i ett materiale, mørk ull og mørke støvler,
  // uten hår og bryn. Målene og formen er kundens, som for personen.
  const cast=new Set(['Hair','Brow']);
  let sculpted=false;
  function sculpt(){
    sculpted=true;
    for(const mesh of group.children){
      const mat=mesh.material;
      if(mesh.name==='Eyes'){mesh.material=materials[0];continue;}
      if(!['Skin','Hands','Outfit','Boots'].includes(mesh.name))continue;
      mat.map=null;
      if(mesh.name==='Outfit'){mat.color.set('#2b2a2c');mat.roughness=.92;}
      else if(mesh.name==='Boots'){mat.color.set('#1c1714');mat.roughness=.5;}
      else mat.roughness=.5;
      mat.needsUpdate=true;
    }
  }
  // The hood uses the same portrait with tucked hair. The cuff rig supplies
  // articulated fingers. The rest stays in this one body coordinate system.
  function dress(hem,neck,opening=0,width=1){
    const dressed=hem!==undefined;
    for(const mesh of group.children)mesh.visible=(!dressed||base.has(mesh.name))&&!(sculpted&&cast.has(mesh.name));
    // Tuck a whole cross section together. A per-vertex hard stop
    // pinches the outside of each leg at the edge of the coat.
    const tuck=Math.min(1,.85*width/Math.max(.94,hipScale));
    cover.value.set(dressed?hem:3,neck??0,opening,tuck);
  }
  // Centre line of each leg in the rest pose, sampled by height. Growing a leg
  // about its own centre keeps the knee inside the silhouette; growing only
  // the outer half of the cross section made knees bulge sideways.
  const bins=34,legTop=.46,lo=new Float32Array(bins).fill(Infinity),hi=new Float32Array(bins).fill(-Infinity);
  group.updateMatrixWorld(true);
  group.traverse(mesh=>{
    if(!mesh.isMesh||!['Skin','Outfit','Boots'].includes(mesh.name))return;
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const level=p.getY(i)/neck0,x=Math.abs(p.getX(i));
      if(level<0||level>legTop||x<.004)continue;
      const b=Math.min(bins-1,Math.floor(level/legTop*bins));
      lo[b]=Math.min(lo[b],x);hi[b]=Math.max(hi[b],x);
    }
  });
  const centres=[];
  for(let b=0;b<bins;b++)if(lo[b]<hi[b])centres.push([(b+.5)*legTop/bins,(lo[b]+hi[b])/2]);
  const legCentre=level=>{
    if(!centres.length)return .1;
    if(level<=centres[0][0])return centres[0][1];
    for(let k=1;k<centres.length;k++)if(level<=centres[k][0]){
      const [l0,c0]=centres[k-1],[l1,c1]=centres[k];
      return lerp(c0,c1,(level-l0)/(l1-l0));
    }
    return centres.at(-1)[1];
  };
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(base.has(mesh.name)){
      mesh.material=mesh.material.clone();
      baseLayer(mesh.material,cover);
    }
    if(['Skin','Hands'].includes(mesh.name)){
      mesh.material=mesh.material.clone();
      materials.push(mesh.material);
    }
    if(!['Skin','Hands','Boots','Outfit'].includes(mesh.name))return;
    const original=mesh.geometry.attributes.position;
    mesh.geometry=mesh.geometry.clone();
    parts.push({mesh,original});
  });
  function fit(state){
    const H=state.height/100,neck=H-.266;
    const rings=torso(state);
    const weights=rings.map(({radii,offset},i)=>[radii[0]/rest[i].radii[0],radii[1]/rest[i].radii[1],offset-rest[i].offset]);
    hipScale=1+(weights[2][0]-1)*.43;
    if(state.sculpted&&!sculpted)sculpt();
    for(const mat of materials){mat.color.set(state.tone);if(!sculpted)mat.color.multiply(skinBalance);}
    for(const child of group.children)child.position.y=parts.some(p=>p.mesh===child)?0:H-height0;
    for(const {mesh,original} of parts){
      const geo=mesh.geometry,p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=original.getX(i),y=original.getY(i),z=original.getZ(i);
        const level=y/neck0;
        const blend=smoothstep(level,.55,.69);
        const chest=smoothstep(level,.69,.84);
        const neckWeight=smoothstep(level,.86,1);
        const fall=smoothstep(level,.05,.55);
        const value=j=>lerp(lerp(weights[2][j],weights[1][j],blend),weights[0][j],chest);
        const sleeve=mesh.name==='Hands'?1:smoothstep(Math.abs(x),.167,.235)*smoothstep(level,.39,.56);
        const dx=(value(0)-1)*fall*(1-neckWeight);
        const dz=(value(1)-1)*fall*(1-neckWeight);
        // Keep feet on the floor, and grow each leg about its own centre line.
        // Thighs follow the hips; the calf and knee gain much less girth, and
        // the legs move apart only near the hips so the stance stays natural.
        const leg=1-smoothstep(level,.37,.555);
        const centre=Math.sign(x)*legCentre(Math.min(level,legTop));
        const girth=dx*(.35+.65*smoothstep(level,.2,.5));
        const spread=centre*dx*.55*smoothstep(level,.18,.5);
        const legX=centre+(x-centre)*(1+girth)+spread;
        const bodyX=lerp(x+x*dx,legX,leg);
        const armX=x+Math.sign(x)*.19*Math.max(-.11,dx,(weights[2][0]-1)*.92*(1-chest));
        const front=smoothstep(z,-.02,.115);
        const bodyZ=z*(1+dz)+value(2)*front*(1-neckWeight);
        const Y=lerp(y*neck/neck0,y+H-height0,neckWeight);
        p.setXYZ(i,lerp(bodyX,armX,sleeve),Y,lerp(bodyZ,z,sleeve));
      }
      p.needsUpdate=true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
    return {top:H,bottom:0,head:H,neck,badge:rings[0].y};
  }
  return {group,fit,dress,gender,mode:'body',dispose(){
    for(const {mesh} of parts){
      mesh.geometry.dispose();
      if(base.has(mesh.name))mesh.material.dispose();
    }
    for(const mat of materials)mat.dispose();
  }};
}
