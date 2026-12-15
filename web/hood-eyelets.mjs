import {BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, Mesh, Ray, TorusGeometry, Vector3} from 'three';

const vec=()=>new Vector3();

// Store barycentric anchors on the side panel of the collar. Both eyelets remain on
// that panel when the hood folds or the two halves of the front zipper separate.
function collarAnchor(shell,x,y,fitRim=false){
  const geometry=shell.geometry,index=geometry.index;
  const rest=Array.from({length:geometry.attributes.position.count},(_,i)=>shell.getVertexPosition(i,vec()).applyMatrix4(shell.matrixWorld));
  let best;
  for(let i=0;i<(index?.count||rest.length);i+=3){
    const ids=[i,i+1,i+2].map(j=>index?index.getX(j):j);
    const [a,b,c]=ids.map(j=>rest[j]);
    const ex=b.x-a.x,ey=b.y-a.y,fx=c.x-a.x,fy=c.y-a.y,d=ex*fy-ey*fx;
    if(Math.abs(d)<1e-12)continue;
    const u=((x-a.x)*fy-(y-a.y)*fx)/d,v=(ex*(y-a.y)-ey*(x-a.x))/d;
    if(u<0||v<0||u+v>1)continue;
    const z=a.z+(b.z-a.z)*u+(c.z-a.z)*v;
    if(!best||z>best.z)best={ids,u,v,z,sign:Math.sign(d)};
  }
  if(!best)return null;
  const {ids,u,v,sign}=best,a=vec(),ab=vec(),ac=vec();
  // The centre follows one triangle, but the lower rim spans a fold as the shoulder turns.
  const patch=[],indices=new Map(),points=[];
  if(fitRim){
    const centre=new Vector3(x,y,best.z);
    for(let i=0;i<(index?.count||rest.length);i+=3){
      const face=[i,i+1,i+2].map(j=>index?index.getX(j):j);
      if(!face.some(j=>rest[j].distanceToSquared(centre)<.012**2))continue;
      patch.push(face.map(j=>{
        if(!indices.has(j)){indices.set(j,points.length);points.push(vec());}
        return points[indices.get(j)];
      }));
    }
  }
  const ray=new Ray(),hit=vec(),side=vec(),up=vec();
  const rim=Array.from({length:12},(_,i)=>[.0033*Math.cos(i*Math.PI/6),.0033*Math.sin(i*Math.PI/6)]);
  return (position,normal)=>{
    shell.getVertexPosition(ids[0],a).applyMatrix4(shell.matrixWorld);
    shell.getVertexPosition(ids[1],ab).applyMatrix4(shell.matrixWorld).sub(a);
    shell.getVertexPosition(ids[2],ac).applyMatrix4(shell.matrixWorld).sub(a);
    normal.crossVectors(ab,ac).normalize().multiplyScalar(sign);
    position.copy(a).addScaledVector(ab,u).addScaledVector(ac,v).addScaledVector(normal,.0014);
    if(!fitRim)return;
    for(const [id,j] of indices)shell.getVertexPosition(id,points[j]).applyMatrix4(shell.matrixWorld);
    side.copy(ab).normalize();up.crossVectors(normal,side);
    ray.direction.copy(normal).negate();
    let lift=0;
    for(const [dx,dy] of rim){
      ray.origin.copy(position).addScaledVector(side,dx).addScaledVector(up,dy).addScaledVector(normal,.009);
      for(const [p,q,r] of patch){
        if(ray.intersectTriangle(p,q,r,false,hit))lift=Math.max(lift,.00105+hit.sub(position).dot(normal));
      }
    }
    position.addScaledVector(normal,lift);
  };
}

export function installHoodEyelets(model,nodes,side){
  const shell=nodes.get('01 | continuous quilted body');
  const nativeCord=nodes.get('Hood adjustment cord '+side),lock=nodes.get('Hood cord lock '+side);
  if(!shell||!nativeCord||!lock)return null;
  const upper=collarAnchor(shell,side*.107,1.747),lower=collarAnchor(shell,side*.116,1.714,true);
  if(!upper||!lower)return null;

  const material=lock.material,topRing=new Mesh(new TorusGeometry(.0033,.00083,12,32),material);
  const lowerRing=new Mesh(topRing.geometry,material);
  topRing.name='Øvre malje '+side;lowerRing.name='Nedre malje '+side;
  topRing.userData.source_object='Hood upper eyelet '+side;lowerRing.userData.source_object='Hood lower eyelet '+side;
  // Replace the four straight, square-edged segments of the exported elastic with
  // a round continuous cord running through the lock and into the two eyelets.
  const steps=22,sides=12,geometry=new BufferGeometry(),indices=[];
  const xyz=new Float32BufferAttribute((steps+1)*sides*3,3),normals=new Float32BufferAttribute(xyz.array.length,3);
  geometry.setAttribute('position',xyz);geometry.setAttribute('normal',normals);
  for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geometry.setIndex(indices);
  const cord=new Mesh(geometry,nativeCord.material);
  cord.name=nativeCord.name;cord.userData={...nativeCord.userData,source_object:'Hood adjustment cord '+side};nativeCord.removeFromParent();
  model.add(cord,topRing,lowerRing);
  const top=vec(),bottom=vec(),nt=vec(),nb=vec(),p1=vec(),p2=vec(),p=vec(),tangent=vec(),cross=vec(),radial=vec(),normal=vec(),sideAxis=vec();
  const local=new Matrix4(),parentInverse=new Matrix4(),basis=new Matrix4();
  const axis=new Vector3(0,0,1);
  // Real toggle: rounded barrel perpendicular to the cord with a short protruding plunger.
  const barrel=new CylinderGeometry(.0048,.0048,.0102,32);
  barrel.rotateZ(Math.PI/2);lock.geometry=barrel;lock.matrixAutoUpdate=false;
  const cap=new Mesh(new CylinderGeometry(.0036,.0038,.0023,32),material);
  cap.userData.source_object='Hood cord plunger '+side;
  cap.rotation.z=Math.PI/2;cap.position.x=side*.0059;lock.add(cap);
  for(const object of [cord,lock,topRing,lowerRing]){
    object.frustumCulled=false;object.castShadow=true;object.receiveShadow=true;
  }
  function curve(t){
    const u=1-t;
    p.copy(top).multiplyScalar(u*u*u).addScaledVector(p1,3*u*u*t).addScaledVector(p2,3*u*t*t).addScaledVector(bottom,t*t*t);
    tangent.copy(p1).sub(top).multiplyScalar(3*u*u).addScaledVector(radial.copy(p2).sub(p1),6*u*t)
      .addScaledVector(radial.copy(bottom).sub(p2),3*t*t).normalize();
  }
  return ()=>{
    upper(top,nt);lower(bottom,nb);local.copy(model.matrixWorld).invert();
    top.applyMatrix4(local);bottom.applyMatrix4(local);nt.transformDirection(local);nb.transformDirection(local);
    topRing.position.copy(top);lowerRing.position.copy(bottom);
    topRing.quaternion.setFromUnitVectors(axis,nt);lowerRing.quaternion.setFromUnitVectors(axis,nb);
    p1.copy(top).addScaledVector(nt,.016);p2.copy(bottom).addScaledVector(nb,.016);
    cross.copy(bottom).sub(top).cross(normal.copy(nt).add(nb)).normalize();
    for(let i=0;i<=steps;i++){
      curve(i/steps);sideAxis.crossVectors(tangent,cross).normalize();
      for(let j=0;j<sides;j++){
        const theta=2*Math.PI*j/sides;
        radial.copy(cross).multiplyScalar(Math.cos(theta)).addScaledVector(sideAxis,Math.sin(theta)).normalize();
        const k=i*sides+j;
        xyz.setXYZ(k,p.x+.00129*radial.x,p.y+.00129*radial.y,p.z+.00129*radial.z);
        normals.setXYZ(k,radial.x,radial.y,radial.z);
      }
    }
    xyz.needsUpdate=normals.needsUpdate=true;
    curve(.55);normal.lerpVectors(nt,nb,.55).normalize();sideAxis.crossVectors(tangent,normal).normalize();normal.crossVectors(sideAxis,tangent).normalize();
    basis.makeBasis(sideAxis,tangent,normal).setPosition(p).premultiply(model.matrixWorld);
    parentInverse.copy(lock.parent.matrixWorld).invert();lock.matrix.multiplyMatrices(parentInverse,basis);
    lock.matrixWorldNeedsUpdate=true;lock.updateMatrixWorld(true);
  };
}
