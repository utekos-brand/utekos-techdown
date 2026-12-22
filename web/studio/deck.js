import * as T from 'three';
import {finish,box,batch} from './set-materials.js';
import {addFjord} from './fjord.js';
import {addLodge} from './lodge.js';
import {addJulestue} from './julestue.js';
import {addJulestueGifts} from './julestue-gaver.js';
import {addCaravanPitch} from './caravan.js';
import {campsite} from './evening.js';
import {hytteterrasse} from './hytteterrasse.js';

// Foreground in camera space is real geometry so the model, decking and lantern share the light rig.
export function createDeck() {
  const deck=new T.Group();
  const board=new T.BoxGeometry(9,.08,.18);
  for(let i=0;i<28;i++){
    const geometry=board.clone();
    const uv=geometry.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*4.8+i*.23,uv.getY(j)*.38+i*.31);
    const plank=new T.Mesh(geometry,finish('cedar'));
    plank.position.set(0,-.041,2.45-i*.184);plank.receiveShadow=true;deck.add(plank);
  }
  board.dispose();
  const steel=new T.MeshStandardMaterial({color:'#252a27',metalness:.65,roughness:.39});
  const glass=new T.MeshStandardMaterial({color:'#ffdf94',emissive:'#ffb348',emissiveIntensity:1.8});
  const lamp=new T.Group();lamp.position.set(.58,0,-.55);deck.add(lamp);
  function cylinder(top,bottom,height,y,mat){
    const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,height,24),mat);
    mesh.position.y=y;mesh.castShadow=true;lamp.add(mesh);return mesh;
  }
  cylinder(.093,.105,.04,.02,steel);cylinder(.067,.077,.19,.135,glass);
  cylinder(.049,.102,.055,.258,steel);
  for(const x of [-.077,.077]) cylinder(.006,.006,.2,.138,steel).position.x=x;
  const handle=new T.Mesh(new T.TorusGeometry(.072,.005,8,28,Math.PI),steel);
  handle.position.y=.27;lamp.add(handle);
  return deck;
}

// Both sets share the studio camera, actor, lighting console and recording canvas.
export function createSetting(name,{orbit=false,waterfront=false}={}){
  if(name==='camp'){
    const group=createDeck();
    if(waterfront){
      group.children.at(-1).position.set(1.12,0,.35);
      const enamel=new T.MeshStandardMaterial({color:'#345650',roughness:.32});
      const coffee=new T.MeshStandardMaterial({color:'#2b1710'});
      const rim=new T.MeshStandardMaterial({color:'#efeada'});
      for(const [x,z] of [[.92,.5],[1.25,.68]]){
        const cup=new T.Group();
        cup.position.set(x,.05,z);
        const wall=new T.Mesh(new T.CylinderGeometry(.05,.048,.098,24),enamel);
        const lip=new T.Mesh(new T.TorusGeometry(.048,.003,8,32),rim);
        lip.rotation.x=Math.PI/2;lip.position.y=.05;
        const top=new T.Mesh(new T.CircleGeometry(.046,24),coffee);
        top.rotation.x=-Math.PI/2;top.position.y=.05;
        const handle=new T.Mesh(new T.TorusGeometry(.029,.006,8,20),enamel);
        handle.position.x=.049;
        cup.add(wall,lip,top,handle);group.add(cup);
      }
    }
    const pitch=waterfront?{x:-4.59,z:-5.54}:orbit?{x:-5.6,z:-7.3}:{x:-2.45,z:-3.05};
    const dock=box(group,pitch.x,-.26,pitch.z-.48,4.35,.20,4.25,finish('cedar'));
    dock.rotation.y=.22;
    // The pitches extend inland behind the camera and meet the edge of the dock.
    const earth=new T.PlaneGeometry(56,42,76,54);
    earth.rotateX(-Math.PI/2);
    const p=earth.attributes.position, colors=[], color=new T.Color(), grit=new T.Color('#9b9686');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i)+17;
      const variation=Math.sin(x*2.1+z*.8)*Math.cos(z*1.7)+.5*Math.cos(3.4*x-z);
      const gravel=Math.exp(-Math.pow((x-3.5+.3*z)/4,4)-Math.pow((z-4)/4,4));
      color.set('#67714e').lerp(grit,gravel).multiplyScalar(.88+.10*variation);
      colors.push(color.r,color.g,color.b);
      const rise=T.MathUtils.smoothstep(Math.hypot(x,z),20,37);
      const ridge=rise*(2.4+1.5*Math.sin(x*.22)+1.9*Math.cos(z*.31+x*.09));
      const shore=waterfront?-2.42-5.4*T.MathUtils.smoothstep(x,1.45,3.1):-1.6;
      p.setXYZ(i,x,-.065+.012*variation-.6*Math.max(0,shore-z)+ridge,z);
      earth.attributes.uv.setXY(i,x*.72,z*.72);
    }
    earth.setAttribute('color',new T.Float32BufferAttribute(colors,3));earth.computeVertexNormals();
    const soil=finish('earth').clone();soil.vertexColors=true;soil.roughness=1;
    const ground=new T.Mesh(earth,soil);
    ground.receiveShadow=true;group.add(ground);
    addCaravanPitch(group,orbit,waterfront);
    if(waterfront){
      const van=group.children.at(-1);
      van.position.set(5.1,-.046,-4.9);
      van.rotation.y=.88;
      campsite(group);
    }
    addFjord(group,pitch,waterfront);
    return batch(group);
  }
  if(name==='lodge'){
    const group=new T.Group();addLodge(group);return batch(group);
  }
  if(name==='julestue'){
    // Gavene er komprimerte GLB-er og legges til etter sammenslåingen av rommet.
    const group=new T.Group();addJulestue(group);return addJulestueGifts(batch(group));
  }
  // Hytteterrassen lager eget refleksjonsmiljø og hentes med renderer fra studio.js.
  if(name==='hytteterrasse')return hytteterrasse(null);
  throw new Error('Ukjent studiomiljø: '+name);
}
