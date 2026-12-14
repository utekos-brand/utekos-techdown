const el=id=>document.getElementById(id);
export const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export const wrap=degrees=>((degrees+180)%360+360)%360-180;

// Keep one vertical scale even when two independent crops share a narrow screen.
export function framing(bounds,aspect,frame,height){
  const top=Math.max(...bounds.map(b=>b.top)), bottom=Math.min(...bounds.map(b=>b.bottom));
  const reserve=bounds.length===2?Math.min(.22,36/height):0;
  const span=Math.max((top-bottom)*1.105/(1-reserve),.86/aspect);
  const center=(top+bottom)/2-reserve*span/2;
  const neck=bounds[0].neck;
  const shot={
    whole:[center,span,span*aspect,-23.5],
    upper:[neck-.24,1.16,.86,-20],
    hood:[neck+.10,.57,.52,-32],
    sleeve:[bounds[0].badge,.41,.40,-90],
    zip:[neck-.04,.43,.44,0]
  }[frame];
  const zoom=clamp(span/Math.max(shot[1],shot[2]/aspect),1,6);
  return {span,center,focus:shot[0],angle:shot[3],zoom,tilt:0};
}

// Directional equivalents of the studio looks. The original room is the neutral reset.
export const looks={
  room:    {key:50,fill:10,rim:80,ambient:80},
  soft:    {key:48,fill:48,rim:28,ambient:94},
  daylight:{key:85,fill:44,rim:53,ambient:76},
  sunset:  {key:100,fill:23,rim:50,ambient:38},
  rim:     {key:10,fill:6,rim:145,ambient:16},
  graze:   {key:132,fill:8,rim:35,ambient:26}
};

export function controls(canvas,stage,schedule){
  const sliders=new Map();
  const view={frame:'whole',angle:0,tilt:0,zoom:1,focus:0,spin:false,period:14};
  const light={look:'room',power:100,...looks.room};
  let bounds=[],aspect=1,span=1,center=0,stageHeight=1;
  function slider(parent,obj,key,label,min,max,step,unit,change){
    const row=document.createElement('div'),title=document.createElement('label');
    const input=document.createElement('input'),value=document.createElement('span');
    row.className='adjust';
    title.htmlFor=input.id='adjust-'+key;
    title.textContent=label;
    Object.assign(input,{type:'range',min,max,step});
    row.append(title,value,input);
    el(parent).append(row);
    const sync=()=>{
      const amount=obj[key];
      input.value=amount;
      input.style.setProperty('--percent',(input.valueAsNumber-input.min)*100/(input.max-input.min)+'%');
      const text=String(input.valueAsNumber).replace('.',',')+unit;
      if(text!==value.textContent){
        value.textContent=text;
        input.setAttribute('aria-valuetext',text);
      }
    };
    sliders.set(key,{input,sync});
    input.oninput=()=>{
      obj[key]=input.valueAsNumber;
      change?.();
      sync();schedule();
    };
    sync();
  }
  function spin(active){
    view.spin=active;
    el('spin').setAttribute('aria-pressed',String(active));
    el('speed').hidden=!active;
    schedule();
  }
  function syncCamera(){
    el('frame').value=view.frame;
    for(const key of ['zoom','angle','tilt','focus','period'])sliders.get(key).sync();
  }
  function manual(){
    view.frame='manual';
    el('frame').value='manual';
  }
  function shot(frame){
    const settings=framing(bounds,aspect,frame,stageHeight);
    view.frame=frame;
    view.focus=Math.round(settings.focus*100);
    view.zoom=settings.zoom;
    view.tilt=0;
    view.angle=settings.angle;
    spin(false);syncCamera();
  }
  function resize(nextBounds,nextAspect,heightPx){
    bounds=nextBounds;aspect=nextAspect;stageHeight=heightPx;
    const base=framing(bounds,aspect,'whole',stageHeight);
    span=base.span;center=base.center;
    const height=sliders.get('focus').input;
    height.min=Math.floor(Math.min(...bounds.map(b=>b.bottom))*100);
    height.max=Math.ceil(Math.max(...bounds.map(b=>b.top))*100);
    if(view.frame!=='manual'){
      const next=framing(bounds,aspect,view.frame,stageHeight);
      view.focus=Math.round(next.focus*100);
      view.zoom=next.zoom;
    }
    view.focus=clamp(view.focus,Number(height.min),Number(height.max));
    syncCamera();
  }
  function setZoom(z,focus){
    const zoom=clamp(z,1,6);
    const height=sliders.get('focus').input;
    view.focus=zoom===1?Math.round(center*100):clamp(Math.round(focus),Number(height.min),Number(height.max));
    view.zoom=zoom;
    manual();syncCamera();schedule();
  }
  function resetLights(look){
    Object.assign(light,looks[look],{look,power:100});
    el('look').value=look;
    for(const key of ['power',...Object.keys(looks.room)])sliders.get(key).sync();
    schedule();
  }
  function reset(){
    view.period=14;
    shot('whole');resetLights('room');
  }
  slider('cameraSliders',view,'zoom','Zoom',1,6,.01,'×',()=>{
    if(view.zoom===1)view.focus=Math.round(center*100);
    manual();syncCamera();
  });
  slider('cameraSliders',view,'angle','Rotasjon',-180,180,1,'°',()=>spin(false));
  slider('cameraSliders',view,'tilt','Kameravinkel',-45,45,1,'°');
  slider('cameraSliders',view,'focus','Kamerahøyde',0,230,1,' cm',manual);
  slider('speed',view,'period','Tid per runde',4,60,1,' s');
  slider('master',light,'power','Samlet lys',0,150,1,' %');
  for(const [key,label] of Object.entries({key:'Hovedlys',fill:'Fylllys',rim:'Kantlys',ambient:'Omgivelseslys'})){
    slider('lamps',light,key,label,0,150,1,' %');
  }
  el('look').onchange=e=>resetLights(e.target.value);
  el('resetLight').onclick=()=>resetLights(light.look);
  el('resetStudio').onclick=reset;
  el('spin').onclick=()=>spin(!view.spin);
  el('frame').onchange=e=>shot(e.target.value);
  function panel(open){
    el('sizing').hidden=open;
    el('controls').hidden=!open;
    el('openStudio').setAttribute('aria-expanded',String(open));
    const target=open?el('closeStudio'):el('openStudio');
    target.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  el('openStudio').onclick=()=>panel(el('controls').hidden);
  el('closeStudio').onclick=()=>panel(false);
  const tabs=[...el('controls').querySelectorAll('.switch button')];
  for(const button of tabs)button.onclick=()=>{
    for(const tab of tabs){
      tab.setAttribute('aria-pressed',String(tab===button));
      el(tab.getAttribute('aria-controls')).hidden=tab!==button;
    }
  };
  el('controls').onkeydown=e=>{if(e.key==='Escape')panel(false);};

  const touches=new Map();
  let drag;
  const distance=(a,b)=>Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  function start(){
    const [a,b]=touches.values();
    drag=a&&{x:a.clientX,y:a.clientY,angle:view.angle,tilt:view.tilt,zoom:view.zoom,focus:view.focus,
      distance:b&&distance(a,b),mid:b&&(a.clientY+b.clientY)/2};
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||touches.size>=2)return;
    spin(false);
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,e);start();
  };
  canvas.onpointermove=e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,e);
    const [a,b]=touches.values();
    if(b){
      const zoom=clamp(drag.zoom*distance(a,b)/drag.distance,1,6);
      const rect=stage.getBoundingClientRect();
      const offset=y=>(y-rect.top)/rect.height-.5;
      setZoom(zoom,drag.focus+100*span*(offset((a.clientY+b.clientY)/2)/zoom-offset(drag.mid)/drag.zoom));
    }else{
      view.angle=wrap(drag.angle+(a.clientX-drag.x)*360/Math.min(600,canvas.clientWidth));
      view.tilt=clamp(drag.tilt+(a.clientY-drag.y)*90/canvas.clientHeight,-45,45);
      syncCamera();schedule();
    }
  };
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{
    if(touches.delete(e.pointerId))start();
  };
  canvas.addEventListener('wheel',e=>{
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    if(!delta||(view.zoom===1&&delta>0&&!e.ctrlKey))return;
    e.preventDefault();
    const zoom=clamp(view.zoom*Math.exp(-delta*(e.ctrlKey?.01:.0018)),1,6);
    const rect=stage.getBoundingClientRect();
    const offset=(e.clientY-rect.top)/rect.height-.5;
    setZoom(zoom,view.focus+100*span*offset*(1/zoom-1/view.zoom));
  },{passive:false});
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      spin(false);view.angle=wrap(view.angle+(e.key==='ArrowLeft'?-15:15));
    }else if(e.key==='ArrowUp'||e.key==='ArrowDown')view.tilt=clamp(view.tilt+(e.key==='ArrowUp'?5:-5),-45,45);
    else if(e.key==='+'||e.key==='='||e.key==='-')setZoom(view.zoom+(e.key==='-'?-.25:.25),view.focus);
    else if(e.key==='Home'||e.key==='Escape')reset();
    else return;
    e.preventDefault();syncCamera();schedule();
  };
  view.angle=-23.5;
  return {view,light,resize,reset,zoom:()=>shot(view.zoom>1?'whole':'upper'),
    get span(){return span/view.zoom;},
    advance(seconds){
      view.angle=wrap(view.angle+seconds*360/view.period);
      sliders.get('angle').sync();
    }
  };
}
