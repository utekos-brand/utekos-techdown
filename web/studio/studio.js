import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ProductTimeline} from '../timeline.mjs';
import {steadyArms} from '../arm-steady.mjs';
import {downloadModel} from '../model-download.mjs';
import {prepareGpu} from '../gpu-start.mjs';
import {createStudioLights} from './lights.js';
import {winterPavilion} from './winter.js';
import {createSetting} from './deck.js';
import {installFloorContact} from './floor-contact.js';
import {createFloor} from '../motions.mjs';
import {createHoodPerformance} from './hood.js';
import {createSofaPerformance} from './sofa.js';
import {createZipperMacro} from './zipper-macro.js';
import {createZipperCallout} from './zipper-callout.js';
import {createClipVoice} from './clip-voice.js';
import {createAudioBus} from './audio-bus.js';
import {createAudioTracks} from './audio-tracks.js';
import {createDepthOfField, zoomFactor} from './lens.js';
import {attachDrag} from './drag.js';
import {applyClothCreases, applyStudioClothFinish} from './cloth-finish.js';
import {installZipperClearance} from '../zipper-clearance.mjs';
import {finishGarment} from '../garment-trim.mjs';
import {createModeFilm} from '../mode-film.mjs';
import {createSleeveBadge} from '../sleeve-badge.mjs';
import {repairFigure} from '../figure-repair.mjs';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
for (const id of ['environment','look','shot','format','framing','figure','duration','zoom-move','zoom-amount','blur']) {
  if ([...$(id).options].some(o=>!o.disabled && o.value===query.get(id))) $(id).value=query.get(id);
}
$('spin').checked=query.get('spin')==='1';
$('uhd').checked=query.get('uhd')==='1';
for(const id of ['period','angle','orbit','distance','place','depth','aim-height','blur-power']){
  if(query.has(id) && Number.isFinite(Number(query.get(id)))) $(id).value=query.get(id);
}
const canvas=$('c'), status=$('status');
let renderer;
try { renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true}); }
catch(error) { status.textContent='3D-visningen krever WebGL 2. Åpne produktvisningen eller bruk en nettleser med maskinvareakselerasjon.'; throw error; }
renderer.debug.checkShaderErrors=false; // Kontrollen låser siden mens hvert program bygges.
renderer.toneMapping=T.AgXToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.05,150);
const generator=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
scene.environment=generator.fromScene(room,.04).texture;
room.dispose(); generator.dispose();
const studioReflection=scene.environment;
const lights=createStudioLights(scene,renderer);
const sets=new Map();
let activeSet, settingRevision=0, pendingSetting=false, settingId;
async function setEnvironment(id) {
  const revision=++settingRevision;
  settingId=id;
  if(activeSet) activeSet.visible=false;
  activeSet=null;
  scene.environment=studioReflection;
  scene.background=new T.Color({studio:'#000000',camp:'#98b5c8',lodge:'#322c24',winter:'#9eafbf',julestue:'#07110c'}[id]);
  contact.visible=id!=='studio';
  const credit=$('credit');
  credit.hidden=!['winter','camp'].includes(id);
  credit.innerHTML=id==='winter'?'Skogfoto og terrassedekke fra <a href="https://polyhaven.com/a/snowy_forest_path_01">Poly Haven</a>.':id==='camp'?'Terreng © Kartverket via Mapzen · bearbeidet · <a href="https://creativecommons.org/licenses/by/4.0/deed.no">CC BY 4.0</a>.':'';
  if(id!=='studio'){
    if(!sets.has(id)){
      const result=id==='winter'?winterPavilion(renderer):createSetting(id);
      sets.set(id,Promise.resolve(result).then(group=>{
        group.visible=false;scene.add(group);return group;
      }));
    }
    try{
      const group=await sets.get(id);
      if(revision!==settingRevision)return;
      activeSet=group;group.visible=true;
      scene.environment=group.userData.environment || studioReflection;
    }catch(error){
      sets.delete(id);
      if(revision!==settingRevision)return;
      throw error;
    }
  }
  syncSeatShot();
}
// Sofaklippet krever et sete i miljøet (Julestuen får det ved neste baking).
function syncSeatShot(){
  const option=$('shot').querySelector('option[value="sofa"]');
  if(!option) return;
  option.disabled=!activeSet?.userData.seat;
  option.title=option.disabled?'Krever et miljø med sete. Julestuen får sofaen ved neste baking.':'';
  if(option.disabled && $('shot').value==='sofa') $('shot').value='hold';
}
const mount=new T.Group();scene.add(mount);
const dimensions={wide:[1920,1080],tall:[1080,1920],square:[1080,1080]};
const frames={sofa:[520,520],sequence:[0,520],hold:[0,0],turn:[0,0],zipper:[0,0]};
const smooth = x => T.MathUtils.smoothstep(x,0,1);
// Modusendringene spilles som på forsiden: stegene hentes derfra når studioet bygges (MODE_ROUTES settes av byggeskriptet).
const modeShots={parka:'Langform → parkas',full:'Parkas → langform',jacket:'Parkas → jakke',unjacket:'Jakke → langform',tocoat:'Jakke → parkas',
  raised:'Oppjustert',lower:'Oppjustert → langform',waist:'Stram livet i langform',slack:'Slakk livet i langform'};
let film, modeShot=null, plainDuration='6';
// Sammenhengende klipp har lengden til alle modusfilmene etter hverandre.
const motionLength=shot=>shot==='sequence'?sequenceShots.reduce((sum,s)=>sum+film.length(modeShots[s]),0):modeShots[shot]?film.length(modeShots[shot]):0;
const clipLength=()=>$('duration').value==='front'?motionLength($('shot').value):+$('duration').value;
// Klippet kan være lengre enn bevegelsen (figuren står stille til slutt), men aldri så kort at bevegelsen må gå fortere.
function syncDuration(){
  const select=$('duration'), shot=$('shot').value, name=modeShots[shot] || (shot==='sequence'?'sequence':null);
  if(!name && !isDetailShot()){
    if(select.value==='front')select.value=plainDuration;
  }
  const own=[...select.options].find(o=>o.value==='front');
  own.hidden=own.disabled=!name;
  const length=motionLength(shot);
  if(name)own.text='Hele bevegelsen · '+length.toLocaleString('nb-NO',{maximumFractionDigits:1})+' sekunder';
  for(const option of select.options)if(option!==own && !option.hidden)option.disabled=+option.value<length;
  if(name && (modeShot!==shot || select.selectedOptions[0]?.disabled)){
    if(modeShot===null && select.value!=='front' && !select.selectedOptions[0]?.hidden)plainDuration=select.value;
    if(modeShot!==null || select.selectedOptions[0]?.disabled || !query.has('duration'))select.value='front';
  }
  modeShot=name?shot:null;
}
// Sammenhengende klipp (eiers steg 1–5) satt sammen av modusfilmene fra forsiden:
// langform → parkas → jakke → parkas → langform → oppjustert. Hver del får plass etter sin egen lengde.
const sequenceShots=['parka','jacket','tocoat','full','raised'];
// Spilles i originalt tempo: er klippet lengre enn bevegelsen, står figuren stille til slutt.
function sequenceAt(seconds){
  const lengths=sequenceShots.map(s=>film.length(modeShots[s]));
  let at=seconds;
  for(let i=0;i<lengths.length;i++){
    if(at<=lengths[i] || i===lengths.length-1)return {name:modeShots[sequenceShots[i]],seconds:Math.min(at,lengths[i])};
    at-=lengths[i];
  }
}
let duration=+$('duration').value || 6, ground, hemContact;
let spinAngle=0, spinTime=0, spinRate=0;
function advanceSpin(now) {
  const elapsed=Math.max(0,now-spinTime);
  if(spinTime)spinAngle=(spinAngle+elapsed*spinRate)%360;
  spinTime=Math.max(spinTime,now);
}
function syncSpin(){
  advanceSpin(performance.now());
  spinRate=$('spin').checked?360/(1000*+$('period').value):0;
  $('period-value').value=$('period').value+' s';
}
function schedule(){
  if(!raf && (spinRate || start!==null))raf=requestAnimationFrame(tick);
}
let timeline,hood,sofa,contact,time=0,start=null,raf=0,recorder,downloadUrl;
let macro, callout, alignZippers, savedControls, playRequest=0;
const bus=createAudioBus();
const voice=createClipVoice('./assets/dual-v-zip-nb.wav',{bus});
const tracks=createAudioTracks({bus,onStatus:text=>{status.textContent=text;}});
const dof=createDepthOfField(renderer,scene,camera);
function syncZoomPreset(){
  const preset=$('zoom-preset'), match=[...preset.options].find(o=>!o.disabled && o.value===$('distance').value);
  preset.value=match?match.value:'custom';
}
$('zoom-preset').addEventListener('input',e=>{if(e.target.value!=='custom')$('distance').value=e.target.value;});
const isDetailShot=()=>$('shot').value==='zipper';
const detailSettings={environment:'studio',look:'macro',duration:String(106/30),framing:'macro',angle:'0',orbit:'0',distance:'100','aim-height':'0',place:'0',depth:'0',spin:false,'zoom-preset':'100','zoom-move':'none',blur:'off','blur-power':'100'};
function syncDetailControls(){
  const active=isDetailShot();
  if(active===Boolean(savedControls))return;
  if(active)savedControls={};
  for(const [id,value] of Object.entries(detailSettings)){
    const control=$(id), key=control.type==='checkbox'?'checked':'value';
    if(active)savedControls[id]=control[key];
    control[key]=active?value:savedControls[id];
    control.disabled=active;
  }
  for(const control of document.querySelectorAll('.lamps input,.lamps button,#period')) control.disabled=active;
  if(!active)savedControls=null;
}
let gpuReady=false;
async function setScene() {
  syncDetailControls();
  syncDuration();
  syncZoomPreset();
  $('blur-power').disabled=$('blur').value==='off' || isDetailShot();
  document.querySelector('output[for="blur-power"]').value=$('blur-power').value+' %';
  const scale=$('uhd').checked?2:1;
  const [width,height]=dimensions[$('format').value].map(n=>n*scale);
  for(const option of $('format').options){
    const size=dimensions[option.value].map(n=>n*scale).join(' × ');
    const label=option.text.split(' · ')[0]+' · '+size;
    if(option.text!==label)option.text=label;
  }
  if(duration!==clipLength()){
    endPlayback();time=time/duration*clipLength();
    duration=clipLength();
  }
  window.TOTAL=duration;$('time').max=duration;
  syncSpin();
  if(canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
  dof.setSize(width,height);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  const id=$('environment').value;
  if(settingId!==id){
    endPlayback();pendingSetting=true;$('clips').disabled=true;
    status.textContent='Klargjør miljø …';
    try{await setEnvironment(id);}
    catch(e){
      status.textContent='Miljøet kunne ikke åpnes. Velg et annet miljø. '+e.message;
      settingId=null;pendingSetting=false;return;
    }
    if(settingId!==id)return;
    pendingSetting=false;$('clips').disabled=false;status.textContent=readyText();
  }
  setFigure();
  if(!pendingSetting){
    if(!gpuReady){
      gpuReady=true;
      await prepareGpu(renderer,()=>renderAt(time,spinAngle));
    }
    renderAt(time,spinAngle);schedule();canvas.parentElement.dataset.ready='true';
  }
}
function supportsRecording(){return typeof MediaRecorder!=='undefined' && typeof canvas.captureStream==='function';}
function readyText(){return supportsRecording()?'Klar for opptak.':'Bruk skjermopptak i denne nettleseren.';}
function renderAt(t,rotation=spinRate*t*1000,followCord=false) {
  time=T.MathUtils.clamp(t,0,duration);
  const p=time/duration, progress=smooth((p-.08)/.84);
  const shot=$('shot').value;
  const detail=shot==='zipper';
  const angle=T.MathUtils.degToRad(+$('angle').value+rotation+(shot==='turn' && !$('spin').checked?48*(progress-.5):0));
  // Solve hand targets in the master's original coordinate system before placing it on set.
  mount.position.set(0,0,0);mount.rotation.y=0;mount.updateMatrixWorld(true);
  film.clear();
  hood.reset();sofa?.reset();
  let frame=0, sofaPlace=null;
  const seat=shot==='sofa'?activeSet?.userData.seat:null;
  if(seat){
    hood.clearCloth();
    sofaPlace=sofa.seek(p,{seat,start:{x:0,z:0,yaw:T.MathUtils.degToRad(+$('angle').value)}});
  }else if(shot==='sequence'){
    sofa?.off();hood.clearCloth();
    const {name,seconds}=sequenceAt(time);
    frame=film.set(name,seconds);
  }else if(modeShots[shot]){
    sofa?.off();hood.clearCloth();
    frame=film.set(modeShots[shot],time);
  }else if(frames[shot]){
    sofa?.off();hood.clearCloth();
    const [a,b]=frames[shot];
    timeline.seek(T.MathUtils.lerp(a,b,progress)/24);
  }else{sofa?.off();hood.seek(shot,p*6);}
  alignZippers();
  mount.updateMatrixWorld(true);
  hemContact.update();
  mount.position.set(+$('place').value/100*camera.aspect,-ground,+$('depth').value/100);
  mount.rotation.y=angle;
  if(sofaPlace){mount.position.set(sofaPlace.x,-ground-sofaPlace.drop,sofaPlace.z);mount.rotation.y=sofaPlace.yaw;}
  contact.position.set(mount.position.x,.002,mount.position.z);
  lights.setVisible(!detail);
  macro.setActive(detail);
  if(detail){
    mount.updateMatrixWorld(true);
    scene.environmentIntensity=0;
    renderer.toneMappingExposure=.42;
    const {tip}=macro.update(camera,p,camera.aspect,$('power').valueAsNumber/100);
    document.querySelector('output[for="power"]').value=$('power').value+' %';
    renderer.render(scene,camera);
    callout.draw(camera,tip,p);
    $('time').value=time;
    return;
  }
  const framing=$('framing').value;
  const grip=followCord && (shot==='parka' || shot==='full')
    ? smooth((frame-133)/24)*smooth((241-frame)/24) : 0;
  const aimY=(framing==='whole'?.99:framing==='upper'?1.63-ground:1.89-ground)+$('aim-height').valueAsNumber/100;
  const follow=framing==='whole'?1-T.MathUtils.smoothstep($('distance').valueAsNumber,35,70):1;
  const aimX=follow*mount.position.x, aimZ=follow*mount.position.z;
  // Keep both elbows inside the portrait frame during the two-handed hood lift.
  const upperDistance=Math.max(2.47,.94/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect));
  const zoom=zoomFactor($('zoom-move').value,+$('zoom-amount').value/100,p);
  const distance=Math.max(.28,({whole:4.85,upper:upperDistance,detail:1.26}[framing])*$('distance').valueAsNumber/100*zoom);
  const orbit=T.MathUtils.degToRad(+$('orbit').value);
  const target=new T.Vector3(aimX,aimY,aimZ);
  const offset=new T.Vector3(distance*Math.sin(orbit),.07,distance*Math.cos(orbit));
  if(grip>0){
    // Approach the fold from above the open front so the hands do not hide one another.
    const focus=new T.Vector3(-.075,1.24,.17).applyQuaternion(mount.quaternion).add(mount.position);
    const closeDistance=camera.aspect<1?2.16:1.05;
    const close=new T.Vector3(.46,.44,1).normalize().multiplyScalar(closeDistance).applyQuaternion(mount.quaternion);
    target.lerp(focus,grip);
    offset.lerp(close,grip);
  }
  if(sofaPlace && seat){
    // Sofaklippet: kameraet følger figuren bort til sofaen og går så nærmere og litt høyere,
    // slik at pakkene og Stapperen foran sofaen ikke skjuler figuren når den sitter.
    const walk=smooth((p-.08)/.3), sit=smooth((p-.36)/.16);
    target.x=T.MathUtils.lerp(target.x,mount.position.x,walk);
    target.z=T.MathUtils.lerp(target.z,mount.position.z,walk);
    target.y=T.MathUtils.lerp(target.y,.78,sit);
    const near=Math.min(distance,(camera.aspect<1?4.4:3.7)*$('distance').valueAsNumber/100);
    const turn=T.MathUtils.lerp(orbit,seat.yaw*.6,sit);
    const len=T.MathUtils.lerp(distance,near,sit);
    offset.set(len*Math.sin(turn),T.MathUtils.lerp(.07,.42,sit),len*Math.cos(turn));
  }
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
  lights.update({environment:$('environment').value,progress:p,x:mount.position.x,z:mount.position.z});
  activeSet?.userData.setTime?.(time);
  dof.render({preset:$('blur').value,power:$('blur-power').valueAsNumber/100,progress:p,focus:camera.position.distanceTo(target)});
  $('time').value=time;
}
const mannequinMaterials=new Map(), mannequinMeshes=[];
const graphite=new T.Color('#535358');
let lastFinish;
function setFigure() {
  const selected=$('figure').value;
  if(selected===lastFinish)return;
  // Only the drawn figure goes away. The rig keeps driving the garment.
  for(const mesh of mannequinMeshes)mesh.visible=selected!=='none';
  for(const [mat,rest] of mannequinMaterials){
    mat.color.copy(selected==='original'?rest.color:graphite);
    mat.roughness=selected==='original'?rest.roughness:.85;
  }
  lastFinish=selected;
}
function endPlayback(){
  playRequest++;
  voice.stop();tracks.stop();
  start=null;$('play').textContent='Spill av';
  if(recorder?.state==='recording') recorder.stop();
}
function tick(now){
  raf=0;advanceSpin(now);
  if(!pendingSetting){
    renderAt(start===null?time:(now-start)/1000,spinAngle);
    if(start!==null && time>=duration)endPlayback();
  }
  schedule();
}
function playback(from){
  start=performance.now()-from*1000;$('play').textContent='Pause';schedule();
}
async function playOrPause(){
  if(start!==null){endPlayback();return;}
  const from=time>=duration?0:time, request=++playRequest;
  try{
    const narrated=isDetailShot();
    if(narrated || tracks.count){
      await Promise.all([narrated?voice.prepare():null,tracks.prepare()]);
      if(request!==playRequest)return;
      if(narrated)voice.play(from);
      tracks.play(from);
    }
    playback(from);
  }catch(e){status.textContent='Avspilling kunne ikke starte. '+e.message;}
}
async function record(){
  endPlayback(); renderAt(0,spinAngle);
  const narrated=isDetailShot(), withSound=narrated || tracks.count>0, request=playRequest;
  let stream;
  try{
    if(withSound){
      await Promise.all([narrated?voice.prepare():null,tracks.prepare()]);
      if(request!==playRequest)return;
    }
    stream=canvas.captureStream(30);
    if(narrated)voice.play(0,{stream});
    if(tracks.count)tracks.play(0,{stream});
    const types=withSound?['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4']:['video/mp4;codecs=avc1.42001E','video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4'];
    const mime=types.find(type=>MediaRecorder.isTypeSupported(type));
    recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:$('uhd').checked?50000000:16000000});
    const chunks=[],filename='techdown-'+$('environment').value+'-'+$('shot').value;
    recorder.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      $('settings').disabled=$('clips').disabled=$('audio').disabled=false;
      if(!chunks.length){status.textContent='Opptaket mangler videodata. Prøv igjen.';return;}
      const type=recorder.mimeType, link=$('download');
      if(downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl=URL.createObjectURL(new Blob(chunks,{type}));
      link.href=downloadUrl;link.download=filename+(type.includes('mp4')?'.mp4':'.webm');
      link.hidden=false;status.textContent='Klippet er klart.';
    };
    recorder.start();$('settings').disabled=$('clips').disabled=$('audio').disabled=true;
    status.textContent='Tar opp '+duration+' sekunder …';playback(0);
  }catch(e){voice.stop();tracks.stop();stream?.getTracks().forEach(t=>t.stop());status.textContent='Opptak kunne ikke starte. '+e.message;}
}
window.TOTAL=duration;
window.ready=(async()=>{
  const data=await downloadModel('../'+MODEL_FILE,{bytes:MODEL_BYTES,onProgress(share){
    const text='Laster modellen … '+Math.round(share*100)+' %';
    if(status.textContent!==text)status.textContent=text;
  }});
  status.textContent='Klargjør modellen …';
  const {scene:model,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'');
  // Ryggen på dukken og ermekantene, som på forsiden.
  repairFigure(model);
  applyStudioClothFinish(model);
  // Armene i klippet går i rykk mens nederkanten løftes; de glattes som på forsiden (web/arm-steady.mjs).
  mount.add(model);timeline=new ProductTimeline(model,steadyArms(animations));
  model.traverse(m=>{
    if(!m.isMesh)return;
    m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
    if(!m.material.name?.startsWith('Mannekeng'))return;
    mannequinMeshes.push(m);
    if(!mannequinMaterials.has(m.material)){
      mannequinMaterials.set(m.material,{color:m.material.color.clone(),roughness:m.material.roughness});
    }
  });
  const bounds=new T.Box3().setFromObject(model,true);
  hemContact=installFloorContact(model);
  ground=hemContact.height;
  applyClothCreases(model);
  contact=createFloor(0,bounds);contact.scale.set(.56,.48,1);scene.add(contact);
  finishGarment(model);
  hood=createHoodPerformance(model,timeline);
  sofa=createSofaPerformance(model,timeline,hood);
  const clearZippers=installZipperClearance(model), followSleeve=createSleeveBadge(model);
  film=createModeFilm(model,timeline,MODE_ROUTES,clearZippers);
  // Armmerket og flagget følger stoffet under seg, som på forsiden.
  alignZippers=()=>{clearZippers();followSleeve();};
  macro=createZipperMacro(model,scene);
  callout=createZipperCallout(renderer);
  await setScene();window.renderAt=renderAt;
  $('settings').disabled=false;
  $('settings').oninput=setScene;
  attachDrag(canvas,$,{enabled:()=>!$('settings').disabled && !isDetailShot()});
  $('reset-light').onclick=()=>{lights.reset();renderAt(time,spinAngle);};
  $('shot').onchange=()=>{endPlayback();time=0;setScene();};
  $('time').oninput=e=>{endPlayback();renderAt(+e.target.value,spinAngle);};
  $('play').onclick=playOrPause;
  $('record').onclick=record;
  $('record').disabled=!supportsRecording();
})().catch(e=>{status.textContent='Studioet kunne ikke åpnes. '+e.message;throw e;});
