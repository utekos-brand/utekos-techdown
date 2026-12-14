import {torso,section} from './body.mjs';

// Smoothed R12 outer chamber radii (metres), sampled on "01 | continuous
// quilted body" below the neck. Exclude sleeve caps and stitch troughs.
const shell=[
  [.20,.167,.151],[.30,.168,.152],[.40,.176,.163],[.50,.181,.166],
  [.60,.190,.171],[.70,.200,.176],[.80,.194,.171],[.86,.208,.172]
];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const mix=(a,b,t)=>a+(b-a)*t;
function reference(drop){
  const i=shell.findIndex(([d])=>drop<=d);
  if(i<0)return shell.at(-1).slice(1);
  if(i===0)return shell[0].slice(1);
  const [start,x,z]=shell[i-1], [end,u,v]=shell[i];
  const t=(drop-start)/(end-start);
  return [mix(x,u,t),mix(z,v,t)];
}

// The side cord is below the anatomical waist. Interpolate the two flat
// measurements at the wearer's own landmarks. Neither is an inside measure.
function ring(size,state,neck,{key,y,radii,offset}){
  const drop=(neck-y)*83/size.arm;
  const chest=size.width*2;
  const capacity=mix(chest,size.cord,clamp((drop-.26)/(.80-.26),0,1));
  const ease=capacity-state[key];
  const [rx,rz]=reference(drop).map(v=>v*chest/108);
  // A slack shell hangs from the shoulders. As space runs out it follows
  // the wearer's ellipse, loses folds and compresses against the base layer.
  const slack=Math.tanh(Math.max(0,ease)/27);
  const contact=1-slack;
  const fold=.008*slack;
  const loft=.006+.016*Math.tanh(Math.max(0,ease)/17);
  const limit=Math.min(1,capacity/state[key]);
  const [bx,bz]=radii.map(r=>r*limit);
  const [freeX,freeZ]=section(capacity,rz/rx);
  const x=Math.max(bx+loft,freeX*(.94+.06*contact));
  const z=Math.max(bz+loft,freeZ*(.93+.07*contact));
  const center=offset*(.3+.7*contact);
  return {key,y,capacity,ease,fold,center,x,z,rx,rz,bx,bz,offset,
    scaleX:x/rx,scaleZ:z/rz,arm:x-rx,
    status:ease<=0?'Kan bli for trang':ease<10?'Tettsittende':ease<20?'Litt rom':'Romslig'};
}

export function drape(size,state){
  const neck=state.height/100-.266;
  const rings=torso(state).map(point=>ring(size,state,neck,point));
  // Additional path around the front and back consumes vertical length.
  // Keep the collar fixed. Compare each segment with the relaxed R12 profile.
  let previous={y:neck-.06,z:.082,rz:.082,center:0};
  let front=0,back=0;
  for(const r of rings){
    const dy=previous.y-r.y;
    const rest=Math.hypot(dy,r.rz-previous.rz);
    const extra=side=>Math.hypot(dy,r.z-previous.z+side*(r.center-previous.center))-rest;
    front=clamp(front+extra(1),-.006,.035);
    back=clamp(back+extra(-1),-.006,.035);
    r.front=front;r.back=back;
    previous=r;
  }
  return rings;
}
