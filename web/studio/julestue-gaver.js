// Gavene i julestua: TechDown-bagen, innpakkede gaver og gaveesker fra gavekolleksjonen (fase 02),
// lastet som lette GLB-filer. Filene lages av scripts/build_julestue_gifts.mjs.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const asset=file=>new URL('./assets/'+file,document.baseURI).href;
export const FILES=['julestue-bag.glb','julestue-innpakket.glb','julestue-baand.glb','julestue-esker.glb'];
const BAG_RADIUS=.1205;      // bagens kropp fra aksen, når den ligger
const BOX_L_TOP=.2594;       // lukket gaveeske L
const SIDEBOARD_TOP=.545;
const AMBIENT=2.4;
const FLOOR_CLEARANCE=.018;   // like over teppet (16 mm)

// x, z i meter fra produktet (z mot kamera), dreining i grader mot klokka sett ovenfra.
// Midtgangen |x| < 0,6 holdes fri for figuren og bevegelsene.
export const LAYOUT=[
  // ---- venstre, fra treet og fram
  {parts:['GW_TechDown'],at:[-1.42,-1.15],turn:14},
  {parts:['GW_Small'],at:[-1.45,-1.14],y:.27,turn:-28},
  {parts:['GB_S_FrostedChampagne'],at:[-1.30,-1.12],y:.27,turn:24},
  {parts:['GB_L_QuietLuxury','RB_BoxL'],at:[-.86,-1.45],turn:-6},
  {parts:['GB_L_SignatureGreen'],at:[-1.32,-.42],turn:10},
  {parts:['GW_Medium'],at:[-1.30,-.43],y:BOX_L_TOP,turn:27},
  {parts:['TDBag','RB_Bag04_Upright'],at:[-.74,-.72],turn:12},
  {parts:['GW_Cube'],at:[-.84,-.16],turn:-18},
  // ---- høyre, fra skjenken og fram
  {parts:['GB_L_SignatureCopper'],at:[1.48,-1.25],turn:-20},
  {parts:['GB_S_QuietLuxury'],at:[1.46,-1.26],y:BOX_L_TOP,turn:-48},
  {parts:['GW_Parkas'],at:[.92,-1.05],turn:-10},
  {parts:['GW_Cube'],at:[.96,-1.06],y:.12,turn:22},
  {parts:['GB_L_FrostedChampagne','RB_BoxL'],at:[1.12,-.38],turn:-12},
  {parts:['GW_Medium'],at:[.72,-.52],turn:-32},
  {parts:['TDBag'],at:[.80,.10],turn:20,lying:true},
  // ---- på skjenken
  {parts:['GW_Small'],at:[1.80,-3.10],y:SIDEBOARD_TOP,turn:-10},
];

// Myk kontaktskygge under hver gave som står på gulvet.
function contactTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  // Svart felt tegnet utenfor lerretet; bare den uskarpe skyggen av det havner i teksturen.
  ctx.shadowColor='#000';
  ctx.shadowBlur=22;
  ctx.shadowOffsetX=256;
  ctx.fillRect(26-256,26,76,76);
  return new T.CanvasTexture(canvas);
}

export async function addJulestueGifts(group){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const kits=await Promise.all(FILES.map(file=>loader.loadAsync(asset(file))));
  const parts=new Map();
  for(const {scene} of kits){
    scene.updateMatrixWorld(true);
    scene.traverse(node=>{
      if(node.isMesh){
        // Tapen er nesten gjennomsiktig og skal ikke kaste skygge.
        node.castShadow=!node.material.transparent;
        node.receiveShadow=true;
        // Gavene står utenfor produktets lysrigg: løft omgivelseslyset så skyggesidene ikke blir svarte.
        node.material.envMapIntensity=AMBIENT;
      }
      if(node.name.endsWith('_Root')) parts.set(node.name.slice(0,-5),node);
    });
  }
  const contact=new T.MeshBasicMaterial({map:contactTexture(),transparent:true,opacity:.8,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const gifts=new T.Group();
  gifts.name='Julestue gaver';
  for(const {parts:names,at:[x,z],y=0,turn=0,lying=false} of LAYOUT){
    const spot=new T.Group();
    spot.position.set(x,y,z);
    spot.rotation.y=T.MathUtils.degToRad(turn);
    const body=lying?new T.Group():spot;
    if(lying){
      body.rotation.z=Math.PI/2;
      body.position.y=BAG_RADIUS;
      spot.add(body);
    }
    for(const name of names){
      const part=parts.get(name);
      if(!part) throw new Error('Gavefilene mangler '+name);
      body.add(part.clone());
    }
    gifts.add(spot);
    if(y===0){
      spot.updateMatrixWorld(true);
      const size=new T.Box3().setFromObject(body===spot?body.children[0]:body).getSize(new T.Vector3());
      // Feltet i teksturen er 76 av 128 piksler og litt større enn fotavtrykket (64), så skyggen stikker fram.
      const shade=new T.Mesh(new T.PlaneGeometry(size.x*2,size.z*2),contact);
      shade.rotation.x=-Math.PI/2;
      shade.position.y=FLOOR_CLEARANCE;
      shade.renderOrder=1;
      spot.add(shade);
    }
  }
  group.add(gifts);
  return group;
}
