import * as T from 'three';
import {navigation} from './camp-camera.mjs';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createSetting} from '../studio/deck.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {loadHytteterrasse,WALL} from '../studio/hytteterrasse.js';
import {setAssetBase} from '../studio/hytte-bakt.js';
import {createFilm} from '../studio/film.js';
import {createDepthOfField} from '../studio/lens.js';
import {sizeTable} from './fit.mjs';
import {collar} from './grade.mjs';
import {characters} from './body.mjs';
import {createRig,readSource} from './garment.mjs';
import {createDressing,readMotion,createMotion,waitText} from './motion.mjs';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {names,playback,showZip} from './modes.mjs';
import {pullHandle} from './pull.mjs';

const el=id=>document.getElementById(id);

const canvas=document.querySelector('canvas'),status=document.querySelector('#status');
const controls=document.querySelector('#tools');
const sizes=sizeTable(FIT_SIZES);
// Hytteterrassen i skumringen er stedet. ?sted=leir viser campingplassen som før, og den brukes
// også der de bakte filene ikke følger med (frittstående fil).
const terrace=Boolean(HYTTE_ASSETS)&&new URLSearchParams(location.search).get('sted')!=='leir';
const sculpted=terrace&&new URLSearchParams(location.search).get('figur')!=='person';
if(terrace){
  document.title='Hytteterrasse ved fjorden · Utekos';
  status.textContent='Laster hytteterrassen …';
  canvas.setAttribute('aria-label',canvas.getAttribute('aria-label').replace('Campingplass','Hytteterrasse'));
  document.querySelector('nav button').textContent='Terrassen';
  document.querySelector('aside').hidden=true;
}
// Lyset på figurene i skumringen, som studioets «Skumring · hytte»: varmt fra hytta forfra,
// kjølig himmel bak og over. Nivået er lavt, så plagget står like mørkt som scenen rundt det.
function duskLight(){
  RectAreaLightUniformsLib.init();
  const group=new T.Group(),rad=T.MathUtils.degToRad;
  const place=(light,azimuth,elevation,radius,y)=>light.position.set(
    radius*Math.sin(rad(azimuth))*Math.cos(rad(elevation)),y+radius*Math.sin(rad(elevation)),
    radius*Math.cos(rad(azimuth))*Math.cos(rad(elevation)));
  // Bredere kjegle enn i studioet: her står to figurer side om side.
  const key=new T.SpotLight('#ffecd8',22,0,rad(44),1,2);
  place(key,-46,30,3.4,1.02);key.target.position.set(0,1.02,0);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  key.shadow.camera.near=.35;key.shadow.camera.far=12;key.shadow.normalBias=.008;key.shadow.bias=-.0001;
  const graze=new T.SpotLight('#ffffff',4,0,rad(34),.74,2);
  place(graze,-83,8,2.7,.99);graze.target.position.set(0,.99,0);
  group.add(key,key.target,graze,graze.target);
  for(const [width,height,azimuth,elevation,radius,y,colour,power] of [
    [1.6,1.65,34,12,2.9,1.13,'#b4c6ea',4.4],[.3,2.4,-150,2,2.5,1.15,'#bccbe8',18],
    [.3,2.4,150,2,2.5,1.15,'#bccbe8',17],[1.7,.3,180,48,2.3,1.62,'#bccbe8',4]]){
    const panel=new T.RectAreaLight(colour,power,width,height);
    place(panel,azimuth,elevation,radius,y);panel.lookAt(0,y,0);group.add(panel);
  }
  return group;
}
// De bakte flatene tar ikke imot skygger i sanntid. En myk kontaktskygge setter figuren på dekket.
function contactShadow(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),fade=g.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'rgba(8,7,9,.6)');fade.addColorStop(.5,'rgba(8,7,9,.27)');fade.addColorStop(1,'rgba(8,7,9,0)');
  g.fillStyle=fade;g.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const shadow=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(.52,.44,1);shadow.renderOrder=2;
  return shadow;
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  // Hytteterrassen er bakt for studioets bilde: AgX med samme eksponering som der.
  renderer.toneMapping=terrace?T.AgXToneMapping:T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=terrace?.61:.84;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.035,180);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.04).texture;
  scene.environmentIntensity=.58;
  room.dispose();pmrem.dispose();
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const sun=new T.DirectionalLight('#ffb569',4.2);
  sun.position.set(2.8,3.45,-8);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-4,top:4,near:.2,far:19});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.006;sun.shadow.bias=-.0002;
  const rim=new T.DirectionalLight('#ffdcbb',1.48);rim.position.set(-1,.55,2);
  const lantern=new T.PointLight('#ffad5a',2,2);lantern.position.set(1.12,.27,.35);
  const tentLight=new T.PointLight('#ff9942',19,5);tentLight.position.set(-4.55,1,-5.72);
  let set=null,lens=null;
  if(terrace){
    setAssetBase(HYTTE_ASSETS);
    scene.background=new T.Color('#7d8aa3');
    scene.add(duskLight());
  }else{
    scene.fog=new T.FogExp2('#c59483',.031);
    scene.add(new T.HemisphereLight('#d5e3ff','#bfa680',1.05),sun,rim,lantern,tentLight,createSetting('camp',{waterfront:true}));
  }
  const [parka,eira,ask,terraceSet]=await Promise.all([...CAMP_ASSETS.map(file=>loader.loadAsync('./'+file)),
    terrace?loadHytteterrasse(renderer):null]);
  if(terraceSet){
    set=terraceSet;scene.add(set);
    // Plagget speiler himmelen og terrassen, ikke et studiorom.
    if(set.userData.environment)scene.environment=set.userData.environment;
    scene.environmentIntensity=.12;
    // Filmbildet (skygge i folder, glød, vignett og korn) der det er maskin til det.
    if(matchMedia('(pointer:fine)').matches)lens=createFilm(createDepthOfField(renderer,scene,camera),renderer,scene,camera);
  }
  const source=readSource(parka);
  function actor(gender,portrait,index,x,z,angle){
    // På hytteterrassen står plagget på mannekenger i grafitt, som i studioet. ?figur=person gir Eira og Ask.
    const state={...characters[gender],gender,portrait:portrait.scene,shape:1,tone:sculpted?'#3d3e44':'#bc8260',sculpted};
    const rig=createRig(source,sizes[0],sizes[index],'parka');
    const shader=createDressing();
    shader.prepare(rig.garment,false);
    const fit=rig.fit(state);
    rig.group.position.set(x,0,z);
    rig.group.rotation.y=angle;
    shader.select(state,sizes[0],rig,{...fit,neck:rig.garment.position.y+collar},angle);
    rig.group.traverse(m=>{if(m.isMesh)m.castShadow=true});
    scene.add(rig.group);
    if(set){const shadow=contactShadow();shadow.position.set(x,.004,z);scene.add(shadow);}
    return {state,rig,angle,shader,bounds:{...fit,neck:rig.garment.position.y+collar},motion:playback()};
  }
  const actors=[actor('woman',eira,1,-.39,.11,.42),actor('man',ask,2,.35,-.12,-.58)];
  const panel=el('wardrobe'),zip=el('campZip'),people=[...panel.querySelectorAll('.person')];
  let selected=actors[0],loading,waiting=false,note=waitText(),error='',frame=0;
  const pull=pullHandle(canvas,changeZip);
  const request=()=>{frame||=requestAnimationFrame(render)};
  // Terrassen ses fra dekket: ikke inn i hytta til venstre, og ikke rundt til baksiden av utsikten.
  const update=navigation(canvas,camera,request,terrace?{turn:[[-.6,1.45],[-.5,.5],[-.6,1.45]],wall:WALL+.4}:undefined);
  const choices=Object.entries(names).map(([key,name])=>{
    const button=document.createElement('button');
    button.textContent=name;button.dataset.mode=key;
    button.onclick=()=>{
      selected.motion.select(key,!matchMedia('(prefers-reduced-motion: reduce)').matches);
      activate();
    };
    el('garments').append(button);
    return button;
  });
  function refresh(){
    const m=selected.motion;
    const active=m.moving||waiting||error;
    people.forEach((button,i)=>button.setAttribute('aria-pressed',String(actors[i]===selected)));
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m.mode)));
    el('transport').hidden=!active;
    el('campStep').textContent=error||(waiting?note:m.label);
    el('stopMotion').hidden=el('endMotion').hidden=waiting||!m.moving;
    el('stopMotion').textContent=m.playing?'Pause':'Fortsett';
    el('zipRow').hidden=!!active||!m.canZip;
    showZip(zip,el('campValue'),m);
    panel.setAttribute('aria-busy',String(waiting));
  }
  async function prepare(){
    // One download and one set of morph buffers. Only the bones, skin
    // colours, uniforms and playback clocks need to differ between people.
    const {scene:model,animations}=await readMotion(CAMP_MOTION,loader,(received,total)=>{
      const text=waitText(received,total);
      if(text===note)return;
      note=text;
      if(waiting)el('campStep').textContent=note;
    });
    const second=clone(model);
    second.traverse(mesh=>{
      // Clearance samples the untrimmed tape, then cuts its index buffer.
      const source=mesh.userData.source_object??mesh.parent?.userData.source_object;
      if(mesh.isMesh&&(mesh.userData.name?.startsWith('Mannekeng')||source?.startsWith('06 | V zipper tape '))){
        mesh.geometry=mesh.geometry.clone();
      }
    });
    const masters=[model,second].map((root,i)=>createMotion(root,animations,actors[i].shader));
    masters.forEach((master,i)=>{
      actors[i].master=master;
      master.mount.visible=false;
      master.mount.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=true;});
      scene.add(master.mount);
    });
  }
  // `announce` marks a wait the visitor asked for. Opening the wardrobe only
  // warms the same download, so nothing in the panel changes for it.
  function activate(announce=true){
    if(announce)error='';
    if(!selected.master){
      if(announce&&!waiting){waiting=true;pull.busy(true);}
      loading??=prepare().catch(reason=>{
        console.error('R12',reason);
        if(!waiting)return;
        error='Kunne ikke laste bevegelsen. Velg modus på nytt.';
        for(const a of actors)a.motion.select('parka',false);
      }).finally(()=>{loading=null;waiting=false;pull.busy(false);refresh();request();});
    }
    refresh();request();
  }
  function changeZip(value){
    selected.motion.zip(value);activate();
  }
  zip.oninput=()=>changeZip(zip.valueAsNumber);
  function select(person){
    selected=person;update.focus(person);refresh();
  }
  people.forEach((b,i)=>b.onclick=()=>select(actors[i]));
  function adjust(open){
    panel.hidden=!open;
    document.body.classList.toggle('adjusting',open);
    el('adjust').setAttribute('aria-expanded',String(open));
    if(open){select(selected);people[actors.indexOf(selected)].focus({preventScroll:true});activate(false);}
    else {update.focus(null);el('adjust').focus({preventScroll:true});}
  }
  el('adjust').onclick=()=>adjust(true);
  el('adjustClose').onclick=()=>adjust(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)adjust(false);});
  el('stopMotion').onclick=()=>{selected.motion.toggle();refresh();request();};
  el('endMotion').onclick=()=>{selected.motion.finish();refresh();request();};
  function render(time){
    frame=0;
    for(const a of actors){
      const {motion,master,rig,state,shader,bounds,angle}=a;
      if(!master)continue;
      const wasMoving=motion.moving;
      motion.tick(time);
      if(wasMoving&&a===selected)refresh();
      if(a.last!==motion.frame){
        const pose=master.seek(motion.frame,angle,state.tone);
        const length=shader.select(state,sizes[0],rig,bounds,angle,pose);
        master.place(state,bounds,length);
        master.mount.position.copy(rig.group.position);
        master.mount.visible=true;rig.group.visible=false;
        a.last=motion.frame;
        if(!motion.playing)renderer.shadowMap.needsUpdate=true;
      }
      if(motion.playing)request();
    }
    set?.userData.setTime?.((time||0)/1000,null);
    if(lens)lens.render({film:true,preset:'off',power:0,progress:0,focus:1});
    else renderer.render(scene,camera);
    const a=selected;
    if(panel.hidden||error)pull.hide();
    else pull.place(camera,a.rig,a.shader,a.bounds,sizes[0],a.angle,a.motion,!!a.master,!!a.master);
  }
  renderer.shadowMap.needsUpdate=true;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    lens?.setSize(canvas.width,canvas.height);
    camera.aspect=w/h;
    update();
  }
  resize();
  cancelAnimationFrame(frame);
  render();
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(update).observe(panel);
  controls.hidden=false;status.hidden=true;
  document.body.classList.add('ready');
}
function unavailable(error){
  console.error(error);
  document.body.classList.remove('ready');controls.hidden=true;status.hidden=false;
  status.textContent='Kunne ikke vise '+(terrace?'hytteterrassen':'campingplassen')+' i 3D. Last siden på nytt eller åpne prøverommet.';
}
canvas.addEventListener('webglcontextlost',unavailable);
start().catch(unavailable);
