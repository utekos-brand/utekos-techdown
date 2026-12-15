import {BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Vector3} from 'three';

const vec=()=>new Vector3();
const world=(mesh,i)=>mesh.getVertexPosition(i,vec()).applyMatrix4(mesh.matrixWorld);

// The waist cord hangs as a short loop flat against the side of the garment
// (references/master/12). The exported loop stands 2–4 cm out in the air on five
// straight pieces. Its path is laid on the rest cloth and rounded; skinning and every
// morph target are interpolated along it, so the tightening motion stays as authored.
const RINGS=6,SIDES=5,STEPS=54,FACETS=10,RADIUS=.00135,CLEAR=.0016;
const PATH_Z=[.0705,.0630,.0650,.0755,.0800,.0735];

function installSideCord(nodes){
  const cord=nodes.get('Side hem drawcord'),toggle=nodes.get('Side drawcord toggle'),body=nodes.get('01 | continuous quilted body');
  if(!cord||!toggle||!body||cord.geometry.attributes.position.count!==RINGS*SIDES)return;
  const source=cord.geometry,position=source.attributes.position;
  const centre=Array.from({length:RINGS},(_,r)=>{
    const c=vec();for(let i=0;i<SIDES;i++)c.add(world(cord,r*SIDES+i));return c.multiplyScalar(1/SIDES);
  });
  const faces=[],index=body.geometry.index,seen=new Map();
  const corner=i=>{if(!seen.has(i))seen.set(i,world(body,i));return seen.get(i);};
  const lowest=Math.min(...centre.map(c=>c.y))-.02,highest=Math.max(...centre.map(c=>c.y))+.02;
  for(let i=0;i<index.count;i+=3){
    const t=[0,1,2].map(k=>corner(index.getX(i+k)));
    if(t.every(p=>p.y<lowest)||t.every(p=>p.y>highest)||t.every(p=>p.x>-.1)||t.every(p=>Math.abs(p.z-.07)>.05))continue;
    faces.push(t);
  }
  function surface(y,z){
    let outer=Infinity;
    for(const [a,b,c] of faces){
      const ey=b.y-a.y,ez=b.z-a.z,fy=c.y-a.y,fz=c.z-a.z,d=ey*fz-ez*fy;
      if(Math.abs(d)<1e-12)continue;
      const u=((y-a.y)*fz-(z-a.z)*fy)/d,v=(ey*(z-a.z)-ez*(y-a.y))/d;
      if(u>=0&&v>=0&&u+v<=1)outer=Math.min(outer,a.x+u*(b.x-a.x)+v*(c.x-a.x));
    }
    return outer;
  }
  const beside=(y,z)=>Math.min(...[[0,0],[.004,0],[-.004,0],[0,.004],[0,-.004]].map(([p,q])=>surface(y+p,z+q)));
  const laid=centre.map((c,r)=>new Vector3(beside(c.y,PATH_Z[r])-RADIUS-CLEAR,c.y,PATH_Z[r]));
  if(laid.some(p=>!Number.isFinite(p.x)))return;

  // The outlet itself stays in the seam; the barrel follows the two strands through it.
  const middle=laid[0].clone().lerp(laid[1],.4).add(laid[5]).multiplyScalar(.5);
  const barrel=vec(),count=toggle.geometry.attributes.position.count;
  for(let i=0;i<count;i++)barrel.add(world(toggle,i));
  barrel.multiplyScalar(1/count);
  const shift=toggle.worldToLocal(barrel.clone().add(new Vector3(beside(barrel.y,barrel.z)-.0035-barrel.x,0,middle.z-barrel.z)))
    .sub(toggle.worldToLocal(barrel.clone()));
  toggle.geometry=toggle.geometry.clone();toggle.geometry.translate(shift.x,shift.y,shift.z);

  const weights=s=>{ // Catmull–Rom over the six rings, as weights on the rings
    const r=Math.min(RINGS-2,Math.floor(s)),t=s-r,w=new Float64Array(RINGS);
    const spline=[-.5*t+t*t-.5*t**3,1-2.5*t*t+1.5*t**3,.5*t+2*t*t-1.5*t**3,-.5*t*t+.5*t**3];
    spline.forEach((v,k)=>{w[Math.max(0,Math.min(RINGS-1,r+k-1))]+=v;});
    return w;
  };
  const rows=Array.from({length:STEPS+1},(_,k)=>weights(k*(RINGS-1)/STEPS));
  const points=rows.map(w=>laid.reduce((p,c,r)=>p.addScaledVector(c,w[r]),vec()));
  const xyz=[],normals=[],indices=[],tangent=vec(),a=vec(),b=vec(),n=vec(),p=vec(),out=new Vector3(-1,0,0);
  points.forEach((c,k)=>{
    tangent.subVectors(points[Math.min(STEPS,k+1)],points[Math.max(0,k-1)]).normalize();
    a.crossVectors(tangent,out).normalize();b.crossVectors(a,tangent).normalize();
    for(let i=0;i<FACETS;i++){
      const angle=2*Math.PI*i/FACETS;
      n.copy(a).multiplyScalar(Math.cos(angle)).addScaledVector(b,Math.sin(angle));
      cord.worldToLocal(p.copy(c).addScaledVector(n,RADIUS));xyz.push(p.x,p.y,p.z);
      normals.push(n.x,n.y,n.z);
      if(k<STEPS){const q=k*FACETS+i,r=k*FACETS+(i+1)%FACETS;indices.push(q,q+FACETS,r,r,q+FACETS,r+FACETS);}
    }
  });
  const blend=attribute=>{
    const size=attribute.itemSize,values=[];
    for(const w of rows){
      const mean=Array.from({length:size},(_,j)=>{
        let sum=0;
        for(let r=0;r<RINGS;r++)if(w[r])for(let i=0;i<SIDES;i++)sum+=w[r]*attribute.getComponent(r*SIDES+i,j)/SIDES;
        return sum;
      });
      for(let i=0;i<FACETS;i++)values.push(...mean);
    }
    return new Float32BufferAttribute(values,size);
  };
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geometry.setIndex(indices);
  if(source.attributes.skinIndex){
    // All rings hang from the same pair of bones; only their weights vary.
    const bones=[];for(let i=0;i<xyz.length/3;i++)for(let j=0;j<4;j++)bones.push(source.attributes.skinIndex.getComponent(0,j));
    geometry.setAttribute('skinIndex',new Uint16BufferAttribute(bones,4));
    geometry.setAttribute('skinWeight',blend(source.attributes.skinWeight));
  }
  if(source.morphAttributes.position){
    geometry.morphTargetsRelative=source.morphTargetsRelative;
    geometry.morphAttributes.position=source.morphAttributes.position.map(blend);
  }
  cord.geometry=geometry;
}

// The hood is open between the two front zippers (references/master/01 and 04). The
// exported edge binding also crosses the collar there and surfaces in broken lengths.
function trimHoodBinding(nodes){
  for(const name of ['Hood opening | bound fabric edge','04 | hood opening | folded nylon return']){
    const mesh=nodes.get(name);if(!mesh)continue;
    const index=mesh.geometry.index,kept=[];
    const points=Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>world(mesh,i));
    // The crossing part is tied to the front panel and is pulled a metre down as it opens.
    const morphs=mesh.geometry.morphAttributes.position??[],delta=vec();
    const tied=points.map((_,i)=>morphs.some(m=>delta.fromBufferAttribute(m,i).lengthSq()>.01));
    for(let i=0;i<index.count;i+=3){
      const t=[0,1,2].map(k=>index.getX(i+k));
      if(t.some(k=>tied[k])||t.every(k=>points[k].y<1.802&&Math.abs(points[k].x)<.0785))continue;
      kept.push(...t);
    }
    mesh.geometry.setIndex(kept);
  }
}

// The thread ring at each sleeve end lies 7–10 mm outside the cloth, where the other
// eight rings lie on it, and reads as a loose hair around the cuff. The ring on the
// collar edge likewise hangs in the air beside the cloth.
function dropLooseThread(nodes){
  for(const [name,mesh] of nodes)if(/^(Sleeve stitch .* 1\.00|Body seam 1\.745)$/.test(name))mesh.visible=false;
}

// The collar facing surfaces in dark specks above the outer edge; seat it just below.
function seatCollarFacing(nodes){
  const facing=nodes.get('Neck inner facing');if(!facing)return;
  const origin=facing.worldToLocal(vec()),down=facing.worldToLocal(new Vector3(0,-.005,0)).sub(origin);
  facing.geometry.translate(down.x,down.y,down.z);
}

// Call once on the loaded model, before the hood performance takes over the hood parts:
// it swaps their positions for a buffer that stays empty until the first frame.
export function finishGarment(model){
  model.updateWorldMatrix(true,true);
  const nodes=new Map();
  model.traverse(mesh=>{
    const name=mesh.userData.source_object??mesh.parent?.userData.source_object;
    if(mesh.isMesh&&name)nodes.set(name,mesh);
  });
  installSideCord(nodes);
  trimHoodBinding(nodes);
  dropLooseThread(nodes);
  seatCollarFacing(nodes);
}

// Below the last tooth the exported tape sinks in and out of the joining seam and ends
// in torn corners. Cut it square just under the chain; vertices keep their numbering.
export function trimTapeEnds(nodes){
  const teeth=nodes.get('06 | zipper teeth');if(!teeth)return;
  let end=Infinity;
  for(let i=0;i<teeth.geometry.attributes.position.count;i++)end=Math.min(end,world(teeth,i).y);
  for(const side of [-1,1])for(const name of ['06 | V zipper tape '+side,'06 | V zipper tape '+side+' | orange inner binding']){
    const mesh=nodes.get(name);if(!mesh)continue;
    const index=mesh.geometry.index,kept=[];
    const height=Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>world(mesh,i).y);
    for(let i=0;i<index.count;i+=3){
      const t=[0,1,2].map(k=>index.getX(i+k));
      if(Math.min(...t.map(k=>height[k]))>=end-.0012)kept.push(...t);
    }
    mesh.geometry.setIndex(kept);
  }
}
