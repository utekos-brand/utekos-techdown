import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ProductTimeline} from '../timeline.mjs';
import {createDeck} from './deck.js';
import {createFloor} from '../motions.mjs';
import {createHood,createGrip} from './hood.js';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
for (const id of ['environment','look','shot','format']) {
  if ([...$(id).options].some(o=>o.value===query.get(id))) $(id).value=query.get(id);
}
const canvas=$('c'), status=$('status');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.AgXToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.05,70);
const generator=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
scene.environment=generator.fromScene(room,.04).texture;
room.dispose(); generator.dispose();
scene.environmentIntensity=.4;
function light(color,power,x,y,z) {
  const lamp=new T.DirectionalLight(color,power);
  lamp.position.set(x,y,z);scene.add(lamp);return lamp;
}
const key=light('white',4,-3,4,3), rim=light('white',3,2,3,-2), fill=light('white',1,2,1,3);
key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.012;
Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:16});key.shadow.camera.updateProjectionMatrix();
const floorMaterial=new T.MeshStandardMaterial({color:'#484541',roughness:.93});
const shadowMaterial=new T.ShadowMaterial({opacity:.24});
const floor=new T.Mesh(new T.PlaneGeometry(80,80),floorMaterial);
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const deck=createDeck();scene.add(deck);
const mount=new T.Group();scene.add(mount);
const dimensions={wide:[1920,1080],tall:[1080,1920],square:[1080,1080]};
const frames={parka:[0,273],full:[273,0],raised:[400,520],lower:[520,400]};
const smooth = x => T.MathUtils.smoothstep(x,0,1);
const duration=6;
let timeline,hood,grip,camp,contact,time=0,start=null,raf=0,recorder,downloadUrl;
function setScene() {
  const [width,height]=dimensions[$('format').value];
  renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
  const outdoors=$('environment').value==='camp';
  deck.visible=outdoors;
  scene.background=outdoors?camp:new T.Color('#38393a');
  scene.fog=outdoors?null:new T.FogExp2('#38393a',.135);
  if(outdoors){
    const ratio=camp.image.width/camp.image.height/camera.aspect;
    camp.repeat.set(Math.min(1,1/ratio),Math.min(1,ratio));
    camp.offset.set((1-camp.repeat.x)*.31,(1-camp.repeat.y)/2);
  }
  floor.material=outdoors?shadowMaterial:floorMaterial;
  renderAt(time);
}
function renderAt(t) {
  time=T.MathUtils.clamp(t,0,duration);
  const p=time/duration, progress=smooth((p-.08)/.84);
  const shot=$('shot').value;
  const angle=T.MathUtils.degToRad(+$('angle').value);
  // Solve hand targets in the master's original coordinate system before placing it on set.
  mount.position.set(0,0,0);mount.rotation.y=0;mount.updateMatrixWorld(true);
  grip.reset();
  if(frames[shot]){
    const [a,b]=frames[shot];timeline.seek(T.MathUtils.lerp(a,b,progress)/24);hood(0);
  }else{
    const hold=smooth(p/.22)*smooth((1-p)/.22);
    timeline.seek(14*hold/24);
    const fold=smooth((p-.22)/.56);
    const amount=shot==='off'?fold:1-fold;
    hood(amount);grip.apply(amount,hold);
  }
  mount.updateMatrixWorld(true);
  let ground=Infinity;
  for(const [mesh,indices] of groundSamples){
    for(const i of indices) ground=Math.min(ground,mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld).y);
  }
  mount.position.set(+$('place').value/100*camera.aspect,-ground,+$('depth').value/100);
  contact.position.set(mount.position.x,.002,mount.position.z);
  mount.rotation.y=angle;
  const distance=4.85*+$('distance').value/100;
  camera.position.set(0,1.05,distance);camera.lookAt(0,.99,0);
  const look=$('look').value;
  key.position.x=look==='sweep'?-4+8*p:-3;
  key.color.set(look==='sunset'?'#ffbf85':'#ffffff');
  key.intensity=look==='rim'?1.15:4.4;rim.intensity=look==='rim'?7:3.3;
  fill.intensity=look==='rim'?.45:1.05;
  rim.color.set(look==='sunset'?'#b3cdff':'#ffffff');
  renderer.toneMappingExposure=.5*+$('power').value/100;
  renderer.render(scene,camera);
  $('time').value=time;
}
const groundSamples=[];
const vertex=new T.Vector3();
function endPlayback(){
  cancelAnimationFrame(raf); start=null;$('play').textContent='Spill av';
  if(recorder?.state==='recording') recorder.stop();
}
function tick(now){
  if(start===null) return;
  renderAt((now-start)/1000);
  if(time>=duration) endPlayback(); else raf=requestAnimationFrame(tick);
}
function playback(from){
  start=performance.now()-from*1000;$('play').textContent='Pause';raf=requestAnimationFrame(tick);
}
function record(){
  endPlayback(); renderAt(0);
  let stream;
  try{
    stream=canvas.captureStream(30);
    const mime=['video/mp4;codecs=avc1.42001E','video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
    recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:12000000});
    const chunks=[],filename='techdown-'+$('environment').value+'-'+$('shot').value;
    recorder.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      $('settings').disabled=$('clips').disabled=false;
      if(!chunks.length){status.textContent='Opptaket mangler videodata. Prøv igjen.';return;}
      const type=recorder.mimeType, link=$('download');
      if(downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl=URL.createObjectURL(new Blob(chunks,{type}));
      link.href=downloadUrl;link.download=filename+(type.includes('mp4')?'.mp4':'.webm');
      link.hidden=false;status.textContent='Klippet er klart.';
    };
    recorder.start();$('settings').disabled=$('clips').disabled=true;
    status.textContent='Tar opp seks sekunder …';playback(0);
  }catch(e){stream?.getTracks().forEach(t=>t.stop());status.textContent='Opptak kunne ikke starte. '+e.message;}
}
window.TOTAL=duration;
window.ready=(async()=>{
  const [response,background]=await Promise.all([fetch('../'+MODEL_FILE),new T.TextureLoader().loadAsync('./camping.webp')]);
  if(!response.ok) throw new Error('Modellen svarte med HTTP '+response.status);
  camp=background;camp.colorSpace=T.SRGBColorSpace;
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const {scene:model,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'');
  mount.add(model);timeline=new ProductTimeline(model,animations);
  model.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;}});
  const bounds=new T.Box3().setFromObject(model,true);
  model.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const indices=[];
    const count=mesh.geometry.attributes.position.count;
    for(let i=0;i<count;i+=Math.max(1,Math.floor(count/360))){
      mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld);
      if(vertex.y<bounds.min.y+.4) indices.push(i);
    }
    if(indices.length) groundSamples.push([mesh,indices]);
  });
  if(!groundSamples.length) throw new Error('Fant ingen kontaktflate på modellen.');
  contact=createFloor(0,bounds);contact.scale.set(.56,.48,1);scene.add(contact);
  hood=createHood(model);grip=createGrip(model);
  setScene();window.renderAt=renderAt;
  $('settings').disabled=$('clips').disabled=false;
  $('settings').oninput=setScene;
  $('shot').onchange=()=>{endPlayback();renderAt(0);};
  $('time').oninput=e=>{endPlayback();renderAt(+e.target.value);};
  $('play').onclick=()=>start===null?playback(time>=duration?0:time):endPlayback();
  $('record').onclick=record;
  const supported=typeof MediaRecorder!=='undefined' && typeof canvas.captureStream==='function';
  $('record').disabled=!supported;
  status.textContent=supported?'Klar for opptak.':'Bruk skjermopptak i denne nettleseren.';
})().catch(e=>{status.textContent='Studioet kunne ikke åpnes. '+e.message;throw e;});
