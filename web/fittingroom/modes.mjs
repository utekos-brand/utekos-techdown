import {stepLabel,TRANSFORM_END,WAIST_START,WAIST_END,RAISED_START,RAISED_END} from '../timeline.mjs';

export const frames={full:1,parka:273,jacket:TRANSFORM_END*24,waist:WAIST_END*24,raised:RAISED_END*24};
export const names={full:'Langform',parka:'Parkas',jacket:'Jakke',waist:'Stram livet',raised:'Oppjustert'};
const start=f=>f>=RAISED_START*24?RAISED_START*24:f>=WAIST_START*24?WAIST_START*24:1;
const pulls={full:[13,49],parka:[265,217],jacket:[339,327]};

// The waist and lift clips both start in long form. Never play through the
// cut between jacket and waist, even when interrupted halfway through a fold.
export function playback(){
  let frame=frames.parka,mode='parka',parts=[],previous,paused=false,opening=0;
  function finish(){
    frame=frames[mode];parts=[];previous=undefined;paused=false;opening=0;
  }
  return {
    get frame(){return frame;},get mode(){return mode;},get opening(){return opening;},
    get moving(){return !!parts.length;},get playing(){return !!parts.length&&!paused;},
    get canZip(){return !parts.length&&!!pulls[mode];},
    get label(){return parts.length?stepLabel(frame/24,parts[0].end<frame,true):names[mode];},
    get interval(){return parts[0];},
    select(next,animate=true){
      if(!Object.hasOwn(frames,next))throw Error('Ukjent plaggmodus');
      mode=next;parts=[];previous=undefined;paused=false;opening=0;
      const from=start(frame),to=frames[next],base=start(to);
      function add(a,b){if(a!==b)parts.push({begin:a,end:b});}
      if(from!==base){add(frame,from);add(base,to);}
      else add(frame,to);
      if(!animate||!parts.length)finish();
      else frame=parts[0].begin;
    },
    zip(value){
      if(!this.canZip)return;
      const [closed,open]=pulls[mode];
      opening=Math.max(0,Math.min(100,value));
      frame=opening?closed+(open-closed)*opening/100:frames[mode];
    },
    scrub(value){
      const {begin,end}=parts[0];
      frame=Math.max(Math.min(begin,end),Math.min(Math.max(begin,end),value));
      paused=true;
    },
    toggle(){paused=!paused;previous=undefined;},
    finish,
    tick(time){
      if(!this.playing)return;
      const delta=Math.min(180,Math.max(0,time-(previous??time)));
      previous=time;
      const distance=parts[0].end-frame;
      const step=delta*.05;
      if(Math.abs(distance)>step)frame+=Math.sign(distance)*step;
      else {
        parts.shift();
        if(parts.length)frame=parts[0].begin;
        else finish();
      }
    }
  };
}

export function showZip(input,output,motion){
  input.disabled=!motion.canZip;
  input.value=String(Math.round(motion.opening));
  input.style.setProperty('--percent',input.value+'%');
  const text=motion.canZip?(motion.opening?input.value+' % åpen':'Lukket'):'–';
  output.textContent=text;
  input.setAttribute('aria-valuetext',text);
}
