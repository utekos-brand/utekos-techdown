import {Vector3} from 'three';
import {collar} from './grade.mjs';

const up=new Vector3(0,1,0);
// The paired sliders move together. Keep the touch target between them and
// measure the drag in projected centimetres so zoom does not change its range.
export function pullHandle(canvas,change){
  const handle=document.createElement('button');
  handle.className='zipPull';
  handle.hidden=true;
  handle.type='button';
  handle.title='Dra ned for å åpne eller opp for å lukke';
  handle.setAttribute('aria-label','Åpne eller lukk glidelåsen');
  handle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9 5-5 5 5m-10 6 5 5 5-5"/></svg>';
  canvas.after(handle);
  let drag,travel,value;
  handle.onpointerdown=e=>{
    if(e.button||drag)return;
    handle.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,y:e.clientY,start:value,travel};
  };
  handle.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const delta=e.clientY-drag.y;
    if(Math.abs(delta)>3)drag.moved=true;
    if(drag.moved)change(Math.round(Math.min(100,Math.max(0,drag.start+100*delta/drag.travel))));
  };
  handle.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved)change(value>50?0:100);
    drag=null;
  };
  handle.onpointercancel=handle.onlostpointercapture=()=>{drag=null;};
  handle.onclick=e=>{if(e.detail===0)change(value>50?0:100);};
  return {
    hide(){handle.hidden=true;},
    busy(waiting){handle.classList.toggle('busy',!!waiting);},
    // Until the garment itself can move, `settled` is false and the handle
    // carries the chosen opening so a drag answers under the finger at once.
    place(camera,rig,dressing,bounds,base,angle,motion,animated,settled=true){
      const origin=rig.group.position;
      const front=new Vector3(0,0,1).applyAxisAngle(up,angle);
      const sight=camera.position.clone().sub(origin).normalize();
      if(!motion.canZip||sight.dot(front)<.42){handle.hidden=true;return;}
      const point=dressing.pivots.get('neck1').value.clone()
        .lerp(dressing.pivots.get('neck-1').value,.5);
      if(animated){
        point.y=bounds.neck+(point.y-collar)*rig.size.arm/base.arm;
        point.z*=rig.size.width/base.width;
      }
      point.y-=.043;
      point.applyAxisAngle(up,angle).add(origin);
      const lower=point.clone().addScaledVector(up,-.43).project(camera);
      point.project(camera);
      const h=canvas.clientHeight,w=canvas.clientWidth;
      handle.hidden=Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1;
      handle.style.left=canvas.offsetLeft+w*(.5+point.x/2)+'px';
      travel=Math.max(56,(point.y-lower.y)*h/2);
      value=motion.opening;
      handle.style.top=canvas.offsetTop+h*(.5-point.y/2)+(settled?0:travel*value/100)+'px';
    }
  };
}
