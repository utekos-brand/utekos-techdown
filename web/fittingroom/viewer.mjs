import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createRig,readSource} from './garment.mjs';
import {controls} from './controls.mjs';
import {collar} from './grade.mjs';
import {createAvatar} from './avatar.mjs';
import {createDressing,loadMotion,motionGrade,waitText,mayPreload} from './motion.mjs';
import {playback,showZip} from './modes.mjs';
import {createStudio} from './studio.mjs';
import {pullHandle} from './pull.mjs';

const el=id=>document.getElementById(id);
function contact(){
  const plane=new THREE.PlaneGeometry(1.06,.12);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 q; void main(){ q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec2 q; void main(){ float r=dot(q,q);gl_FragColor=vec4(.12,.105,.09,(.19*exp(-4.*r)+.31*exp(-17.*r))*(1.-smoothstep(.7,1.,r))); }'
  });
  const mesh=new THREE.Mesh(plane,material);
  mesh.position.z=-.34;
  return mesh;
}

export function createViewer(files,base,motionUrl){
  const canvas=el('model'),stage=el('stage'), ruler=el('scale'), labels=el('labels');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    throw Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].join(' '));
  };
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.54;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new THREE.Scene();
  const pmrem=new THREE.PMREMGenerator(renderer), room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.035).texture;scene.environmentIntensity=1.16;
  pmrem.dispose();room.dispose();
  const lighting=(x,y,z,intensity,color)=>{
    const light=new THREE.DirectionalLight(color,intensity);
    light.position.set(x,y,z);
    scene.add(light);
    return light;
  };
  const main=lighting(-3,4,3,1.55,0xfff5e9);
  const back=lighting(2,2,-3,3.1,0xebf3ff);
  const front=lighting(2,0,4,.38,0xfff5ed);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  const studio=createStudio(scene);
  const shadow=contact();
  scene.add(shadow);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cache=new Map();
  function source(mode){
    if(!cache.has(mode))cache.set(mode,loader.loadAsync(files[mode]).then(readSource));
    return cache.get(mode);
  }
  let generation=0, rigs=[],bounds=[],state,avatar,pending=0,last=0,stopped=false;
  const dressing=createDressing();
  // Sizes change vertex positions only. Keep one set of compiled cloth
  // shaders per source, including while the customer edits the bare figure.
  const surfaces=new Map();
  function prepareGarment(garment,model){
    const materials=surfaces.get(model);
    if(!materials){
      dressing.prepare(garment,false);
      surfaces.set(model,garment.children.map(mesh=>mesh.material));
      return;
    }
    garment.children.forEach((mesh,i)=>{mesh.material=materials[i];});
  }
  let master,loading,waiting=false,warmed=false,noteTimer;
  const motion=playback(),zip=el('zip');
  const pull=pullHandle(canvas,changeZip);
  const bar=el('motionBar'),play=el('playMotion'),note=el('motionNote'),slider=el('progress');
  function message(text){
    clearTimeout(noteTimer);
    note.hidden=!text;note.textContent=text;
  }
  function showTime(){
    const moving=motion.moving;
    play.hidden=state.bodyOnly||moving||waiting;
    bar.hidden=!moving;
    el('zipRow').hidden=!motion.canZip;
    showZip(zip,el('zipValue'),motion);
    if(!moving)return;
    const {begin,end}=motion.interval;
    slider.min=Math.min(begin,end);
    slider.max=Math.max(begin,end);
    slider.value=Math.round(motion.frame);
    slider.style.setProperty('--percent',(motion.frame-slider.min)/(slider.max-slider.min)*100+'%');
    slider.setAttribute('aria-label','Omstilling av TechDown');
    el('step').textContent=motion.label;
    slider.setAttribute('aria-valuetext',motion.label);
    el('pauseMotion').textContent=motion.playing?'Pause':'Fortsett';
  }
  function problem(error){
    console.error('R12-avspilling feilet',error);
    motion.select(state.mode,false);
    if(master)master.mount.visible=false;
    showTime();schedule();
    message('Viser grunnmodellen. Velg modus på nytt for å prøve igjen.');
    noteTimer=setTimeout(()=>message(''),5500);
  }
  function progress(received,total){
    const text=waitText(received,total);
    if(waiting&&note.textContent!==text)message(text);
  }
  // `announce` marks a wait the visitor asked for. The idle preload shares the
  // same download without touching the interface.
  function ensureMotion(announce=true){
    if(master)return Promise.resolve();
    if(announce&&!waiting){
      waiting=true;play.hidden=true;pull.busy(true);
      message(waitText());
    }
    loading??=loadMotion(motionUrl,loader,dressing,progress).then(result=>{
      master=result;master.mount.visible=false;scene.add(master.mount);
    }).finally(()=>{
      loading=null;pull.busy(false);
      if(waiting){waiting=false;message('');}
    });
    return loading;
  }
  function warm(){
    if(warmed||master||loading)return;
    warmed=true;
    if(!mayPreload())return;
    const idle=globalThis.requestIdleCallback??(run=>setTimeout(run,1500));
    setTimeout(()=>idle(()=>{
      if(!stopped&&!master)ensureMotion(false).catch(error=>console.warn('R12 ble ikke forhåndslastet',error));
    },{timeout:4000}),1800);
  }
  async function changeZip(value){
    if(!state||state.bodyOnly||!motion.canZip)return;
    const run=generation;
    motion.zip(value);showTime();schedule();
    try{await ensureMotion();}
    catch(error){if(run===generation)problem(error);return;}
    if(run===generation){showTime();schedule();}
  }
  zip.oninput=()=>changeZip(zip.valueAsNumber);
  el('pauseMotion').onclick=()=>{motion.toggle();showTime();schedule();};
  el('skipMotion').onclick=()=>{motion.finish();showTime();resize();};
  slider.oninput=()=>{motion.scrub(slider.valueAsNumber);showTime();schedule();};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&motion.playing){motion.toggle();showTime();}
  });
  const ui=controls(canvas,stage,schedule);
  const {view,light}=ui;
  function illuminate(){
    const {look,key,fill,rim,ambient,power}=light;
    const sun=look==='sunset',day=look==='daylight';
    main.position.set(...(sun?[-5,1,1.7]:look==='graze'?[-5,1,.35]:look==='soft'?[-1,2,5]:[-3,4,3]));
    main.color.setHex(sun?0xffbc87:day?0xbfe7ff:0xfff5e9);
    front.color.setHex(sun?0xb6cfff:day?0x93cfe6:0xfff5ed);
    main.intensity=1.55*key/50*power/100;
    front.intensity=.38*fill/10*power/100;
    back.intensity=3.1*rim/80*power/100;
    scene.environmentIntensity=1.16*ambient/80*power/100;
  }
  function draw(time){
    pending=0;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(stopped||!rigs.length||!w||!h)return;
    if(view.spin&&last)ui.advance(Math.min(time-last,100)/1000);
    last=view.spin?time:0;
    const angle=THREE.MathUtils.degToRad(view.angle);
    let pose;
    if(motion.playing){
      motion.tick(time);
      if(!motion.moving)resize();
      showTime();
    }
    const moving=master&&!state.bodyOnly&&(motion.moving||motion.opening>0||motion.mode!==state.mode);
    if(master)master.mount.visible=!!moving;
    if(moving){
      try{
        pose=master.seek(motion.frame,angle,state.tone);
        if(view.frame==='whole'){
          const current=bounds.map((b,i)=>{
            const {length}=motionGrade(base,rigs[i].size,pose);
            return {...b,bottom:Math.min(0,b.neck-length/100)};
          });
          ui.resize(current,w/h/rigs.length,h);
        }
      }catch(error){problem(error);return;}
    }
    const pair=rigs.length===2, width=w/rigs.length;
    const total=canvas.clientHeight,margin=stage.offsetTop;
    const span=ui.span,focus=view.focus/100,zoomed=view.zoom>1;
    const tilt=THREE.MathUtils.degToRad(view.tilt);
    camera.left=-span*width/h/2;camera.right=-camera.left;
    // Extend the crop underneath the toolbar without changing pixels per metre.
    camera.top=span*(.5+margin/h);
    camera.bottom=camera.top-span*total/h;
    camera.position.set(0,focus+5*Math.sin(tilt),5*Math.cos(tilt));
    camera.lookAt(0,focus,0);
    camera.updateProjectionMatrix();
    illuminate();
    stage.classList.toggle('detail',zoomed||view.frame==='manual');
    shadow.visible=!zoomed&&Math.abs(view.tilt)<8;
    shadow.quaternion.copy(camera.quaternion);
    // Clip each garment to its own half so close-ups cannot overlap.
    renderer.setScissorTest(pair);
    for(const [i,rig] of rigs.entries()){
      for(const item of rigs)item.group.visible=!moving&&item===rig;
      rig.group.rotation.y=angle;
      const length=state.bodyOnly?0:dressing.select(state,base,rig,bounds[i],angle,pose);
      if(moving)master.place(state,bounds[i],length);
      avatar.group.rotation.y=angle;
      if(state.bodyOnly)avatar.dress();
      else {
        const hem=bounds[i].neck-(moving?length:rig.size[state.mode])/100;
        avatar.dress(hem,bounds[i].neck,motion.opening,rig.size.bottom/base.bottom);
      }
      if(pair)labels.children[i].textContent=rig.size.name+(moving?'':' · '+rig.size[state.mode]+' cm');
      shadow.position.y=state.bodyOnly?0:moving?Math.min(0,bounds[i].neck-length/100):bounds[i].bottom;
      const x=Math.round(i*width),slice=Math.round((i+1)*width)-x;
      studio.frame(camera,slice/total,shadow.position.y,light.look);
      renderer.setViewport(x,0,slice,total);
      if(pair)renderer.setScissor(x,0,slice,total);
      if(moving){
        try{renderer.render(scene,camera);}
        catch(error){problem(error);return;}
      }else renderer.render(scene,camera);
    }
    ruler.hidden=moving||pair||zoomed||Math.abs(view.tilt)>.01||Math.abs(focus-(bounds[0].top+bounds[0].bottom)/2)>.01;
    if(!ruler.hidden){
      ruler.style.top=h*(.5+(focus-state.height/100)/span)+'px';
      ruler.style.height=(h*state.height/100/span)+'px';
      ruler.style.setProperty('--step',h*.05/span+'px');
      el('readout').textContent=state.height+' cm';
    }
    const magnify=el('magnify');
    if(magnify.getAttribute('aria-pressed')!==String(zoomed)){
      magnify.setAttribute('aria-pressed',String(zoomed));
      magnify.title=zoomed?'Vis hele plagget':'Forstørr';
      magnify.setAttribute('aria-label',magnify.title);
    }
    if(pair||state.bodyOnly||view.spin)pull.hide();
    else pull.place(camera,rigs[0],dressing,bounds[0],base,angle,motion,moving,!!master);
    if(view.spin||motion.playing)schedule();
  }
  function schedule(){
    if(!pending&&!stopped)pending=requestAnimationFrame(draw);
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const total=stage.parentElement.clientHeight;
    canvas.style.top=-stage.offsetTop+'px';
    canvas.style.height=total+'px';
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(total*renderer.getPixelRatio())){
      renderer.setSize(w,total,false);
    }
    if(rigs.length)ui.resize(bounds,w/h/rigs.length,h);
    schedule();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  return {
    reset:ui.reset,zoom:ui.zoom,
    stop(){
      stopped=true;pull.hide();
      generation++;
      cancelAnimationFrame(pending);
      observer.disconnect();
      clearTimeout(noteTimer);
      for(const materials of surfaces.values())for(const material of new Set(materials))material.dispose();
      surfaces.clear();
      studio.dispose();
      avatar?.dispose();
    },
    async set(settings,sizes,animate=false,change=false){
      const run=++generation;
      const nextMode=settings.style;
      const turn=change||settings.bodyOnly||motion.mode!==nextMode;
      let failure;
      if(!settings.bodyOnly&&(animate||nextMode!==settings.mode||(!turn&&motion.opening))){
        try{await ensureMotion();}
        catch(error){failure=error;}
        if(run!==generation)return;
      }
      const {gender}=settings;
      if(!cache.has(gender))cache.set(gender,loader.loadAsync(FIT_CAST[gender]).then(g=>g.scene));
      const [model,portrait]=await Promise.all([settings.bodyOnly?null:source(settings.mode),cache.get(gender)]);
      settings.portrait=portrait;
      if(run!==generation)return;
      if(avatar?.gender!==gender){
        if(avatar){scene.remove(avatar.group);avatar.dispose();}
        avatar=createAvatar(portrait,gender);
        scene.add(avatar.group);
      }
      const wearer=avatar.fit(settings);
      state=settings;
      const next=(state.bodyOnly?sizes.slice(0,1):sizes).map(size=>{
        if(state.bodyOnly)return avatar;
        const current=rigs.find(r=>r.size===size&&r.mode===state.mode);
        if(current)return current;
        const r=createRig(model,base,size,state.mode,true);
        prepareGarment(r.garment,model);
        return r;
      });
      for(const r of rigs)if(r.garment&&!next.includes(r)){
        scene.remove(r.group);
        r.dispose();
      }
      for(const r of next)if(!r.group.parent)scene.add(r.group);
      rigs=next;
      labels.hidden=rigs.length===1;
      stage.classList.toggle('pair',!labels.hidden);
      bounds=rigs.map((r,i)=>{
        // Reserve the same headroom and floor in both views. A short person
        // must not become as tall as a tall person just because the coat hides.
        const top=Math.max(2,wearer.head+.14);
        const bottom=Math.min(0,wearer.neck-sizes[i][state.mode]/100);
        if(state.bodyOnly)return {...wearer,top,bottom};
        const fit=r.fit(settings);
        const y=r.garment.position.y;
        const label=labels.children[i];
        label.style.left=(i===0?'25%':'75%');
        label.textContent=settings.style!==settings.mode?r.size.name:r.size.name+' · '+r.size[state.mode]+' cm';
        label.removeAttribute('aria-label');
        return {...fit,top,bottom,head:wearer.head,neck:wearer.neck,badge:y+r.anchors.get('badge').y};
      });
      if(failure)problem(failure);
      else {
        if(turn)motion.select(nextMode,animate&&!state.bodyOnly);
        showTime();message('');
      }
      resize();
      cancelAnimationFrame(pending);
      draw(performance.now());
      if(!failure&&!state.bodyOnly)warm();
    },
  };
}
