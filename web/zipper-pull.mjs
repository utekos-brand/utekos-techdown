import {BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Matrix3, Matrix4, Mesh, Path, Shape, TubeGeometry, Vector3} from 'three';

// The pull seen in references/master/05, 06, 07 and 12: a black lacquered tongue hinged in
// the slider's bridge, an orange cord tied to it with a lark's head, and a flat rubber fob.
// Each link hangs under gravity and is turned outwards only as far as the cloth requires.
// Lengths are read from the photographs relative to the 145 mm between the two zipper tops
// (L04 in references/maal/techdown-liten.json); they are not caliper measurements.
const mm=.001;
const HINGE=new Vector3(0,4.5*mm,3.4*mm);
const TONGUE=25.2*mm, CORD=18.3*mm, FOB=17*mm;
const FOB_COLOR='#27293d';

const vec=()=>new Vector3();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

function tongueGeometry(){
  const shape=new Shape();
  shape.moveTo(-1.5,1.7);
  shape.quadraticCurveTo(-2.7,1.7,-2.7,.5);
  shape.lineTo(-2.7,-8.8);
  shape.bezierCurveTo(-2.7,-11,-2.25,-11.5,-2.35,-13.5);
  shape.bezierCurveTo(-2.5,-18,-3.6,-20,-3.6,-23.4);
  shape.quadraticCurveTo(-3.6,-26.1,-1.9,-26.1);
  shape.lineTo(1.9,-26.1);
  shape.quadraticCurveTo(3.6,-26.1,3.6,-23.4);
  shape.bezierCurveTo(3.6,-20,2.5,-18,2.35,-13.5);
  shape.bezierCurveTo(2.25,-11.5,2.7,-11,2.7,-8.8);
  shape.lineTo(2.7,.5);
  shape.quadraticCurveTo(2.7,1.7,1.5,1.7);
  shape.closePath();
  const hole=(half,top,bottom)=>{
    const path=new Path(),r=.6;
    path.moveTo(-half+r,top);path.lineTo(half-r,top);path.quadraticCurveTo(half,top,half,top-r);
    path.lineTo(half,bottom+r);path.quadraticCurveTo(half,bottom,half-r,bottom);
    path.lineTo(-half+r,bottom);path.quadraticCurveTo(-half,bottom,-half,bottom+r);
    path.lineTo(-half,top-r);path.quadraticCurveTo(-half,top,-half+r,top);
    shape.holes.push(path);
  };
  hole(1.4,-.6,-8.2);   // the bridge rises through this slot
  hole(2.75,-21.4,-24.4); // the cord is tied around the bar below this one
  const geometry=new ExtrudeGeometry(shape,{depth:.8,bevelEnabled:true,bevelThickness:.2,bevelSize:.2,bevelOffset:-.2,bevelSegments:3,curveSegments:10});
  geometry.translate(0,0,-.4);geometry.scale(mm,mm,mm);
  return geometry;
}

function cordGeometry(){
  // One cord: up from the fob, around the bar, across the front of itself, and back down.
  const half=[[-.82,-19.4,0],[-.95,-13,0],[-1,-7,.05],[-1.1,-4.2,.5],[-1.45,-1.4,1.65],[-1.7,.7,1.65],[-1.8,1.8,0],
    [-2,.6,-1.65],[-2.6,-1.5,-1.4],[-2.85,-2.9,.5],[-2,-3.4,2.2]];
  const points=[...half,[0,-3.45,2.85],...half.map(([x,y,z])=>[-x,y,z]).reverse()];
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p).multiplyScalar(mm)),false,'centripetal');
  const geometry=new TubeGeometry(curve,150,.95*mm,12);
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*9);
  return geometry;
}

// Replace the modelled ring below the carriage with the bridge that holds the tongue.
// Original vertices keep their indices; only faces of the detached ring are dropped.
function bridgeSlider(slider,local){
  const source=slider.geometry,position=source.attributes.position,normal=source.attributes.normal;
  const verts=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(local));
  const faces=source.index?Array.from(source.index.array):verts.map((_,i)=>i);
  const parent=verts.map((_,i)=>i),find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
  const byPlace=new Map();
  verts.forEach((p,i)=>{
    const key=[p.x,p.y,p.z].map(v=>Math.round(v*1e6)).join();
    if(byPlace.has(key))parent[find(i)]=find(byPlace.get(key));else byPlace.set(key,i);
  });
  for(let i=0;i<faces.length;i+=3){parent[find(faces[i+1])]=find(faces[i]);parent[find(faces[i+2])]=find(faces[i]);}
  const extent=new Map();
  verts.forEach((p,i)=>{
    const e=extent.get(find(i))??{z:Infinity,y:-Infinity};
    e.z=Math.min(e.z,p.z);e.y=Math.max(e.y,p.y);extent.set(find(i),e);
  });
  const ring=i=>{const e=extent.get(find(i));return e.z>2.5*mm&&e.y<1*mm;};
  const kept=[];
  for(let i=0;i<faces.length;i+=3)if(!ring(faces[i]))kept.push(faces[i],faces[i+1],faces[i+2]);

  const arch=new CatmullRomCurve3([[0,7.2,1.2],[0,6.9,3.6],[0,5.2,4.9],[0,2.4,4.9],[0,-.6,3.9],[0,-1.4,1.2]].map(p=>new Vector3(...p).multiplyScalar(mm)));
  const bridge=new TubeGeometry(arch,28,.62*mm,10);
  bridge.scale(1.5,1,1);
  const inverse=local.clone().invert(),normals=new Matrix3().getNormalMatrix(inverse),p=vec();
  const xyz=[],directions=[];
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);xyz.push(p.x,p.y,p.z);
    p.fromBufferAttribute(normal,i);directions.push(p.x,p.y,p.z);
  }
  for(let i=0;i<bridge.attributes.position.count;i++){
    p.fromBufferAttribute(bridge.attributes.position,i).applyMatrix4(inverse);xyz.push(p.x,p.y,p.z);
    p.fromBufferAttribute(bridge.attributes.normal,i).applyMatrix3(normals).normalize();directions.push(p.x,p.y,p.z);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3));
  geometry.setAttribute('normal',new BufferAttribute(new Float32Array(directions),3));
  geometry.setIndex([...kept,...Array.from(bridge.index.array,i=>i+position.count)]);
  bridge.dispose();
  slider.geometry=geometry;
}

// Height of the cloth in front of a vertical plane through the hinge, outwards positive.
// Only triangles that lie below this part of the rail in the rest pose are deformed and read.
const CELL=1.5*mm,SPAN=14,TOP=4,ROWS=56,COLS=2*SPAN+1;
function clothField(colliders,centerline){
  const meshes=colliders.filter(Boolean).map(mesh=>{
    const index=mesh.geometry.index,count=mesh.geometry.attributes.position.count;
    const rest=Array.from({length:count},(_,i)=>mesh.getVertexPosition(i,vec()).applyMatrix4(mesh.matrixWorld));
    const faces=index?Array.from(index.array):rest.map((_,i)=>i);
    return {mesh,rest,faces,place:new Float64Array(count*3),stamp:new Int32Array(count)};
  });
  const patches=new Map(),field=new Float64Array(ROWS*COLS),p=vec();
  let frame=0;
  function patch(n){
    if(patches.has(n))return patches.get(n);
    const c=centerline[n];
    const list=meshes.map(({rest,faces})=>{
      const near=[];
      for(let i=0;i<faces.length;i+=3){
        const a=rest[faces[i]],b=rest[faces[i+1]],d=rest[faces[i+2]];
        const high=Math.max(a.y,b.y,d.y),low=Math.min(a.y,b.y,d.y);
        if(high<c.y-.105||low>c.y+.03)continue;
        const x=(a.x+b.x+d.x)/3,z=(a.z+b.z+d.z)/3;
        if(Math.abs(x-c.x)<.045&&Math.abs(z-c.z)<.09)near.push(faces[i],faces[i+1],faces[i+2]);
      }
      return near;
    });
    patches.set(n,list);
    return list;
  }
  const put=(row,col,o,limit)=>{
    if(row<0||row>=ROWS||col<0||col>=COLS)return;
    if(o>limit+1.6*Math.max(0,(row-TOP)*CELL))return; // another layer, hanging in front
    const k=row*COLS+col;if(o>field[k])field[k]=o;
  };
  function read(n,origin,side,out){
    frame++;field.fill(-Infinity);
    patch(n).forEach((near,m)=>{
      const {mesh,place,stamp}=meshes[m];
      for(const i of near)if(stamp[i]!==frame){
        stamp[i]=frame;
        mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).sub(origin);
        place[3*i]=p.dot(side)/CELL+SPAN;place[3*i+1]=-p.y/CELL+TOP;place[3*i+2]=p.dot(out);
      }
      for(let i=0;i<near.length;i+=3){
        const a=3*near[i],b=3*near[i+1],c=3*near[i+2];
        const ax=place[a],ay=place[a+1],bx=place[b],by=place[b+1],cx=place[c],cy=place[c+1];
        const left=Math.min(ax,bx,cx),right=Math.max(ax,bx,cx),upper=Math.min(ay,by,cy),lower=Math.max(ay,by,cy);
        if(right<0||left>COLS-1||lower<0||upper>ROWS-1)continue;
        if(right-left<1.5||lower-upper<1.5)for(const k of [a,b,c])put(Math.round(place[k+1]),Math.round(place[k]),place[k+2],6*mm);
        const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
        if(Math.abs(det)<1e-9)continue;
        for(let row=Math.max(0,Math.ceil(upper));row<=Math.min(ROWS-1,Math.floor(lower));row++)
          for(let col=Math.max(0,Math.ceil(left));col<=Math.min(COLS-1,Math.floor(right));col++){
            const u=((col-ax)*(cy-ay)-(row-ay)*(cx-ax))/det,v=((bx-ax)*(row-ay)-(by-ay)*(col-ax))/det;
            if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue;
            put(row,col,place[a+2]+u*(place[b+2]-place[a+2])+v*(place[c+2]-place[a+2]),6*mm);
          }
      }
    });
  }
  function height(s,down){
    const x=clamp(s/CELL+SPAN,0,COLS-1.001),y=clamp(down/CELL+TOP,0,ROWS-1.001);
    const col=Math.floor(x),row=Math.floor(y),u=x-col,v=y-row,k=row*COLS+col;
    const a=field[k],b=field[k+1],c=field[k+COLS],d=field[k+COLS+1];
    if(a===-Infinity||b===-Infinity||c===-Infinity||d===-Infinity)return Math.max(a,b,c,d);
    return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;
  }
  return {read,height};
}

// Samples on the reverse of each link: distance along it, half width, depth behind its axis.
// Filled in to one per cell of the field, so a sewn ridge cannot pass between two of them.
const dense=list=>list.flatMap((a,i)=>{
  const b=list[i+1];if(!b)return [a];
  const n=Math.ceil((b[0]-a[0])/1.5);
  return Array.from({length:n},(_,k)=>a.map((v,j)=>v+(b[j]-v)*k/n));
});
const tongueBack=dense([[8,2.7,.6],[13,2.4,.6],[18,3.3,.6],[22,3.4,.9],[25.2,2.9,2.6],[27.4,2.9,2.4]]);
const cordBack=dense([[3,2.9,1.7],[6,2,1],[9,1.9,.95],[12,1.9,.95],[15,1.8,.95],[18.3,1.8,1.2]]);
const fobBack=dense([[1.5,2,1.5],[4,2.9,1.55],[7,3.9,1.55],[10,4.6,1.55],[13,4.8,1.55],[15.5,3.9,1.55],[16.8,2.2,1]]);
const SLACK=.55*mm,PLAY=.14;

export function installZipperPull(model,{slider,cord,grip,emblem},locals,colliders,centerline){
  bridgeSlider(slider,locals.slider);
  const tongue=new Mesh(tongueGeometry(),slider.material);
  tongue.name=slider.name+' tongue';
  tongue.userData={source_object:(slider.userData.source_object??slider.parent?.userData.source_object).replace('Zipper slider','Zipper tongue')};
  model.add(tongue);
  cord.geometry=cordGeometry();
  grip.material=grip.material.clone();
  grip.material.color.set(FOB_COLOR);grip.material.roughness=.72;grip.material.metalness=0;
  for(const mesh of [tongue,cord,grip,emblem]){
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  }
  // The authored fob and its original symbol are scaled together, with the eye at the origin.
  const place=locals.grip,fobPoint=vec();
  let top=-Infinity,bottom=Infinity;
  const toFob=new Matrix4().makeTranslation(0,0,0);
  {
    const frame=new Matrix4().extractRotation(place),centre=vec(),inverse=new Matrix4();
    const count=grip.geometry.attributes.position.count;
    for(let i=0;i<count;i++)centre.add(grip.getVertexPosition(i,fobPoint).applyMatrix4(place));
    centre.multiplyScalar(1/count);
    frame.setPosition(centre);inverse.copy(frame).invert();
    for(let i=0;i<count;i++){
      const y=grip.getVertexPosition(i,fobPoint).applyMatrix4(place).applyMatrix4(inverse).y;
      top=Math.max(top,y);bottom=Math.min(bottom,y);
    }
    const scale=FOB/(top-bottom);
    toFob.makeScale(scale,scale,.85).multiply(new Matrix4().makeTranslation(0,-top,0)).multiply(inverse);
  }
  const gripLocal=toFob.clone().multiply(locals.grip),emblemLocal=toFob.clone().multiply(locals.emblem);
  const cloth=clothField(colliders,centerline);
  const chest=centerline.length===1;
  const hinge=vec(),bar=vec(),eye=vec(),end=vec(),out=vec(),side=vec(),sx=vec(),sy=vec(),sz=vec();
  const along=vec(),across=vec(),front=vec(),normal=vec(),q=vec(),parentInverse=new Matrix4();
  const basis=new Matrix4(),identity=new Matrix4(),trial=new Float64Array(15);

  // Direction of a link turned `angle` out from plumb and `sway` along the garment.
  function direction(angle,sway,target){
    return target.set(0,-Math.cos(angle)*Math.cos(sway),0)
      .addScaledVector(side,Math.cos(angle)*Math.sin(sway)).addScaledVector(out,Math.sin(angle));
  }
  function axes(angle,sway,twist){
    direction(angle,sway,along);
    normal.copy(out).addScaledVector(along,-out.dot(along)).normalize();
    across.crossVectors(normal,along).normalize(); // points along `side` when hanging plumb
    front.copy(normal).multiplyScalar(Math.cos(twist)).addScaledVector(across,-Math.sin(twist));
    across.multiplyScalar(Math.cos(twist)).addScaledVector(normal,Math.sin(twist));
  }
  function clears(start,samples){
    const margin=chest && samples!==tongueBack ? 1.45*mm : SLACK;
    for(const [t,w,depth] of samples)for(let j=-1;j<=1;j+=.5){
      q.copy(start).sub(hinge).addScaledVector(along,t*mm).addScaledVector(across,j*w*mm).addScaledVector(front,-depth*mm);
      if(q.dot(out)<cloth.height(q.dot(side),-q.y)+margin)return false;
    }
    return true;
  }
  // Smallest outward angle that keeps the whole link in front of the cloth.
  function rest(start,samples,minimum,sway,twist){
    const free=angle=>{axes(angle,sway,twist);return clears(start,samples);};
    let angle=minimum;
    if(!free(angle)){
      const step=.04;let low=angle;
      do{low=angle;angle+=step;}while(angle<1.5&&!free(angle));
      let high=angle;
      for(let i=0;i<9;i++){const middle=(low+high)/2;if(free(middle))high=middle;else low=middle;}
      angle=high;
    }
    axes(angle,sway,twist);
    return angle;
  }
  function pose(mesh,origin,local){
    // Right-handed link frame: +Y back towards the hinge, +Z away from the garment.
    sy.copy(along).negate();sx.crossVectors(sy,front);
    basis.makeBasis(sx,sy,front).setPosition(origin);
    for(const [part,offset] of mesh){
      parentInverse.copy(part.parent.matrixWorld).invert();
      part.matrix.multiplyMatrices(parentInverse,basis).multiply(offset);
      part.matrixWorldNeedsUpdate=true;part.updateMatrixWorld(true);
    }
  }
  return (carriage,n)=>{
    hinge.copy(HINGE).applyMatrix4(carriage);
    carriage.extractBasis(sx,sy,sz);
    out.set(sz.x,0,sz.z);
    if(out.lengthSq()<1e-6)out.set(0,0,1);
    out.normalize();side.set(out.z,0,-out.x);
    cloth.read(n,hinge,side,out);
    // Gravity in the carriage: the fork allows some play sideways and cannot pass the housing.
    const roll=Math.atan2(sy.dot(side),sy.y);
    const sway=clamp(0,-roll-PLAY,-roll+PLAY);
    const housing=Math.atan2(sz.y,sz.dot(out));
    const first=rest(hinge,tongueBack,Math.max(0,housing),sway,0);
    bar.copy(hinge).addScaledVector(along,TONGUE);
    pose([[tongue,identity]],hinge);
    // A fold is seldom square to the fob, so let the flat rubber settle against it.
    const reach=(TONGUE+CORD)*Math.cos(first);
    const offset=q.copy(bar).sub(hinge).dot(side);
    let slope=0,weight=0;
    for(let t=2;t<=15;t+=2){
      const a=cloth.height(offset-4.5*mm,reach+t*mm),b=cloth.height(offset+4.5*mm,reach+t*mm);
      if(a!==-Infinity&&b!==-Infinity){slope+=b-a;weight++;}
    }
    const twist=weight?clamp(Math.atan2(slope/weight,9*mm),-.5,.5):0;
    // On a slope that also falls sideways a weight follows the steepest descent.
    const drift=angle=>-clamp(Math.tan(angle)*Math.sin(twist)*Math.cos(twist),-.35,.35);
    const least=rest(bar,cordBack,0,0,twist*.5);
    // The fob outweighs the cord: where a fold props it up it swings the cord out with it.
    // Of the poses in front of the cloth, take the one with the lowest centre of mass.
    const drop=angle=>{
      axes(angle,drift(angle),twist*.5);eye.copy(bar).addScaledVector(along,CORD);
      const cordHeight=CORD*along.y;
      const angleAtEye=rest(eye,fobBack,0,0,twist);
      // At the stop a fob resting on the raised fold may need the cord to swing out too.
      if(chest && angleAtEye>1.2)return angleAtEye;
      return cordHeight+.5*FOB*along.y;
    };
    const step=.05;let best=0,lowest=Infinity;
    for(let i=0;i<=14;i++){trial[i]=drop(least+i*step);if(trial[i]<lowest-1e-9){lowest=trial[i];best=i;}}
    let second=least+best*step;
    if(best>0&&best<14){
      const a=trial[best-1],b=trial[best],c=trial[best+1],bend=a-2*b+c;
      if(bend>1e-12 && a<1 && c<1)second+=step*clamp(.5*(a-c)/bend,-.5,.5);
    }
    rest(bar,cordBack,second,drift(second),twist*.5);
    eye.copy(bar).addScaledVector(along,CORD);
    pose([[cord,identity]],bar);
    const third=rest(eye,fobBack,0,0,twist);
    rest(eye,fobBack,0,drift(third),twist);
    pose([[grip,gripLocal],[emblem,emblemLocal]],eye);
  };
}
