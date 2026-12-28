// Keep the camera inside the clear area of the deck. Use a wider lens for
// overviews instead of retreating behind the tent, furniture or awning.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function view({shot,yaw,pitch,zoom},aspect){
  const fjord=shot===1;
  const focus=fjord?1.18:shot===2?1.44:.9+.58*clamp(zoom-1,0,1);
  const distance=fjord?1.45:clamp((shot===2?2.18:4.18)/zoom,1.22,4.18);
  const halfHeight=fjord?1.45*.33:shot===2?Math.max(.74,.81/aspect):Math.max(1.49,1.29/aspect);
  const fov=clamp(360/Math.PI*Math.atan(halfHeight/(distance*zoom)),13,88);
  const z=fjord?-5.3:0;
  const angle=clamp(pitch,-.12,.88);
  return {fov,focus,z,x:distance*Math.sin(yaw)*Math.cos(angle),
    y:focus+distance*Math.sin(angle),depth:z+distance*Math.cos(yaw)*Math.cos(angle)};
}

// limits: for a place built to be seen from one side (the cabin terrace). turn gives, per shot, the least
// and most the camera may swing in radians; wall is the least x it may reach, so it never enters the cabin.
// Without limits (the camping site) the camera circles all the way round.
export function navigation(canvas,camera,draw,limits){
  const swing=shot=>limits?.turn[shot]??[-Infinity,Infinity];
  const byId=id=>document.getElementById(id);
  const buttons=[...document.querySelectorAll('nav button')];
  const state={shot:0,yaw:0,pitch:.095,zoom:1};
  const points=new Map();
  const min=.58,max=3.4;
  let actor;
  function update(){
    const v=view(state,camera.aspect);
    const origin=actor?.rig.group.position;
    const x=origin?.x??0,z=origin?.z??0;
    camera.position.set(Math.max(v.x+x,limits?.wall??-Infinity),v.y,v.depth+z);
    camera.lookAt(x,v.focus,v.z+z);
    camera.fov=v.fov;
    camera.clearViewOffset();
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    if(actor){
      const panel=byId('wardrobe').getBoundingClientRect();
      const side=canvas.clientHeight<=480;
      const left=side?panel.right:0;
      const w=canvas.clientWidth-left,h=side?canvas.clientHeight:panel.top;
      const half=Math.max(1.28,.57*h/w);
      camera.fov=clamp(360/Math.PI*Math.atan(half/(Math.hypot(v.x,v.depth,v.y-v.focus)*state.zoom)),13,85);
      camera.setViewOffset(w,h,-left,0,canvas.clientWidth,canvas.clientHeight);
    }
    camera.updateProjectionMatrix();
    byId('in').disabled=state.zoom>=max;
    byId('out').disabled=state.zoom<=min;
    draw();
  }
  function preset(shot){
    Object.assign(state,{shot,yaw:clamp(actor?.angle??0,...swing(shot)),pitch:[.095,.018,.016][shot],zoom:1});
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===shot)));
    update();
  }
  function adjust(turn,tilt,factor=1){
    byId('hint').hidden=true;
    state.yaw=clamp(state.yaw+turn,...swing(state.shot));
    state.pitch=clamp(state.pitch+tilt,-.12,.88);
    state.zoom=clamp(state.zoom*factor,min,max);
    update();
  }
  buttons.forEach((b,i)=>b.onclick=()=>preset(i));
  byId('reset').onclick=()=>preset(0);
  byId('in').onclick=()=>adjust(0,0,1.24);
  byId('out').onclick=()=>adjust(0,0,1/1.24);
  canvas.onkeydown=e=>{
    const action={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.065],ArrowDown:[0,-.065],
      '+':[0,0,1.24],'=':[0,0,1.24],'-':[0,0,1/1.24]}[e.key];
    if(!action&&e.key!=='Home')return;
    e.preventDefault();
    if(action)adjust(...action);else preset(0);
  };
  function spread(){
    const [a,b]=points.values();
    return Math.max(6,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    const old=points.get(e.pointerId);
    if(!old)return;
    const span=points.size===2?spread():0;
    points.set(e.pointerId,e);
    if(span)adjust(0,0,spread()/span);
    else adjust((old.clientX-e.clientX)*Math.PI*2/canvas.clientWidth,(e.clientY-old.clientY)*1.65/canvas.clientHeight);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>points.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{
    // Ordinary scrolling must still reach the product cards below the scene.
    if(!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();adjust(0,0,Math.exp(-e.deltaY*.009));
  },{passive:false});
  preset(0);
  update.focus=next=>{actor=next;preset(0);};
  return update;
}
