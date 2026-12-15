import {Matrix4, Vector3} from 'three';

// Maximum depth of a cloth triangle inside an axis-aligned carriage footprint.
// A linear plane reaches its maximum at a triangle vertex, a box corner or an
// intersection of their edges in the carriage's local XY plane.
function clothHeight(a,b,c,box){
  const {left,right,lower,upper}=box;
  if(Math.max(a.x,b.x,c.x)<left||Math.min(a.x,b.x,c.x)>right
    ||Math.max(a.y,b.y,c.y)<lower||Math.min(a.y,b.y,c.y)>upper)return -Infinity;
  let high=-Infinity;
  for(let j=0;j<3;j++){
    const p=j===0?a:j===1?b:c,q=j===0?b:j===1?c:a,dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
    if(p.x>=left&&p.x<=right&&p.y>=lower&&p.y<=upper)high=Math.max(high,p.z);
    for(let k=0;k<2;k++){
      const x=k===0?left:right;
      const t=(x-p.x)/dx,y=p.y+t*dy;
      if(t>=0&&t<=1&&y>=lower&&y<=upper)high=Math.max(high,p.z+t*dz);
    }
    for(let k=0;k<2;k++){
      const y=k===0?lower:upper;
      const t=(y-p.y)/dy,x=p.x+t*dx;
      if(t>=0&&t<=1&&x>=left&&x<=right)high=Math.max(high,p.z+t*dz);
    }
  }
  const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,det=dx*ey-dy*ex;
  if(Math.abs(det)>1e-12)for(let i=0;i<4;i++){
    const x=(i&1)?right:left,y=(i&2)?upper:lower;
    const u=((x-a.x)*ey-(y-a.y)*ex)/det,v=(dx*(y-a.y)-dy*(x-a.x))/det;
    if(u>=0&&v>=0&&u+v<=1)high=Math.max(high,a.z+u*(b.z-a.z)+v*(c.z-a.z));
  }
  return high;
}

export function carriageContact(colliders,centerline,pieces){
  const step=.01,base=centerline[0].y,top=centerline.at(-1).y;
  const fixed=centerline.length===1;
  const row=y=>Math.floor((y-base)/step);
  const surfaces=colliders.filter(Boolean).map(mesh=>{
    const geometry=mesh.geometry,verts=Array.from({length:geometry.attributes.position.count},(_,i)=>
      mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld));
    const rows=new Map(),index=geometry.index,vertices=new Map();
    function vertexRecord(id){
      if(!vertices.has(id))vertices.set(id,{id,p:new Vector3(),stamp:-1});
      return vertices.get(id);
    }
    for(let i=0;i<(index?.count??verts.length);i+=3){
      const ids=[i,i+1,i+2].map(k=>index?index.getX(k):k),points=ids.map(k=>verts[k]);
      const lowest=Math.min(...points.map(p=>p.y)),highest=Math.max(...points.map(p=>p.y));
      if(highest<base-.065||lowest>top+(fixed?.065:.025))continue;
      const y=(highest+lowest)/2;
      const n=centerline.length===1?0:Math.max(0,Math.min(centerline.length-1,Math.round((y-base)/(top-base)*(centerline.length-1))));
      const center=centerline[n];
      if(!points.some(p=>Math.abs(p.x-center.x)<(fixed?.07:.042)&&Math.abs(p.z-center.z)<.07))continue;
      const triangle=ids.map(vertexRecord);
      for(let k=row(lowest)-(fixed?6:1);k<=row(highest)+6;k++){
        if(!rows.has(k))rows.set(k,[]);
        rows.get(k).push(triangle);
      }
    }
    return {mesh,rows,matrix:new Matrix4()};
  });
  // Hull samples are small, flat pieces of a single casting or braid. Splitting
  // them along their length avoids the excessive clearance of one large box.
  const footprints=pieces.map(({mesh,local},i)=>{
    const position=mesh.geometry.attributes.position,unique=new Map();
    for(let k=0;k<position.count;k++){
      const p=new Vector3().fromBufferAttribute(position,k).applyMatrix4(local);
      unique.set([p.x,p.y,p.z].map(v=>Math.round(v*1e6)).join(','),p);
    }
    const verts=[...unique.values()],lo=Math.min(...verts.map(p=>p.y)),hi=Math.max(...verts.map(p=>p.y));
    const slices=Array.from({length:i===0?1:3},()=>[]);
    for(const p of verts)slices[Math.min(slices.length-1,Math.floor((p.y-lo)/(hi-lo)*slices.length))].push(p);
    return slices.filter(s=>s.length).map(points=>({points}));
  });
  const boxes=footprints.flat();
  const relative=new Matrix4(),inverse=new Matrix4(),point=new Vector3();
  let stamp=0;
  return (rawY,carriage,pendant)=>{
    stamp++;
    inverse.copy(carriage).invert();relative.multiplyMatrices(inverse,pendant);
    footprints.forEach((slices,i)=>{
      for(const box of slices){
        box.left=box.lower=box.depth=Infinity;box.right=box.upper=-Infinity;
        for(const original of box.points){
          point.copy(original);if(i)point.applyMatrix4(relative);
          box.left=Math.min(box.left,point.x);box.right=Math.max(box.right,point.x);
          box.lower=Math.min(box.lower,point.y);box.upper=Math.max(box.upper,point.y);
          box.depth=Math.min(box.depth,point.z);
        }
      }
    });
    let lift=0;
    for(const {mesh,rows,matrix} of surfaces){
      const triangles=rows.get(row(rawY));if(!triangles)continue;
      matrix.multiplyMatrices(inverse,mesh.matrixWorld);
      const vertex=record=>{
        if(record.stamp!==stamp){
          mesh.getVertexPosition(record.id,record.p).applyMatrix4(matrix);
          record.stamp=stamp;
        }
        return record.p;
      };
      for(const triangle of triangles){
        const a=vertex(triangle[0]),b=vertex(triangle[1]),c=vertex(triangle[2]);
        for(const box of boxes){
          // Ignore the other, completely detached, side of an already open flap.
          if(Math.min(a.z,b.z,c.z)>box.depth+.016||Math.max(a.z,b.z,c.z)<box.depth-.00015+lift)continue;
          const height=clothHeight(a,b,c,box);
          // The chest slider is sewn in place. A tilted triangle can start in
          // contact and rise above 16 mm when the arm lifts the shoulder cap.
          if(fixed || height-box.depth<.016)lift=Math.max(lift,height-box.depth+.00015);
        }
      }
    }
    return lift;
  };
}
