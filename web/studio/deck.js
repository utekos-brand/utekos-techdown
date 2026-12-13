import * as T from 'three';
import {finish,box,batch} from './set-materials.js';
import {addFjord} from './fjord.js';
import {addLodge} from './lodge.js';
import {addChristmas} from './christmas.js';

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
export function createSetting(name){
  if(name==='camp'){
    const group=createDeck();
    const dock=box(group,-2.45,-.26,-3.53,4.35,.20,4.25,finish('cedar'));
    dock.rotation.y=.22;
    addFjord(group);
    return batch(group);
  }
  if(name==='lodge'){
    const group=new T.Group();addLodge(group);return batch(group);
  }
  if(name==='jul'){
    const group=new T.Group();addLodge(group,{pendants:false,sideTable:false});addChristmas(group);return batch(group);
  }
  throw new Error('Ukjent studiomiljø: '+name);
}
