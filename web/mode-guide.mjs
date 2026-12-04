import {Vector3} from 'three';
import {createGripPose, gripAnchors} from './grip-pose.mjs';

const open = {part:'zip',direction:'down',text:'Dra en av hempene ned for å åpne frontpanelet.'};
const close = {part:'zip',direction:'up',text:'Dra hempen opp for å lukke frontpanelet.'};
const lift = {part:'hem',direction:'up',text:'Grip nederkanten og løft den inn mot hoften.'};
const tighten = {part:'bottom',direction:'down',text:'Snoren vises gjennom stoffet. Trekk løkken ned for å stramme.'};
const side = {part:'waist',direction:'left',text:'Dra sidesnoren ut mot venstre og se livet trekke seg sammen.'};
const clip = (action,from,to,extra={})=>({...action,from,to,...extra});
export const transitions = [
  {name:'Langform → parkas',result:'Parkas · 103 cm',steps:[
    clip(open,1,49),clip(lift,61,157),clip(tighten,169,205),clip(close,217,273)]},
  {name:'Parkas → jakke',result:'Jakke · 80 cm',steps:[
    clip(open,265,217),clip({...lift,part:'fold'},273,345,{front:[1,1]}),clip(close,345,345,{front:[1,0]})]},
  {name:'Jakke → langform',result:'Langform · 152 cm',steps:[
    clip(open,345,345,{front:[0,1]}),clip({part:'fold',direction:'down',text:'Trekk nederkanten ned til parkaslengde.'},345,273,{front:[1,1]}),
    clip({part:'bottom',direction:'up',text:'Snoren vises gjennom stoffet. Før løkken tilbake mot låsen for å gi slakk.'},205,169),
    clip({part:'hem',direction:'down',text:'Trekk den innvendige nederkanten ned til full lengde.'},157,61),clip(close,49,0)]},
  // Oppjustert (prosjekteiers beskrivelse 2. desember 2026): løft nederdelen i sidene, stram sidesnoren.
  {name:'Oppjustert',result:'Oppjustert · sidesnoren holder nederdelen oppe',steps:[
    clip({part:'raise',direction:'up',text:'Ta tak i begge sidene og løft nederdelen, så den ikke subber i bakken.'},400,455),
    clip({part:'cord',direction:'left',text:'Hold med den ene hånden og trekk sidesnoren ut, så stillingen holder.'},455,520)]},
  {name:'Stram livet i langform',result:'Livssnoren er stram',steps:[clip(side,0,0)]},
  {name:'Parkas → langform',result:'Langform · 152 cm',steps:[]},
  {name:'Oppjustert → langform',result:'Langform · 152 cm',steps:[
    clip({part:'cord',direction:'right',text:'Ta tak i sidene og slakk sidesnoren.'},520,455),
    clip({part:'raise',direction:'down',text:'Senk nederdelen til full lengde.'},455,400)]}
];
transitions[5].steps=[clip(open,265,217),...transitions[2].steps.slice(2)];
const arrows={up:'↑',down:'↓',left:'←',right:'→'};
const names={zip:'Glidelåshempe',hem:'Nederkant',bottom:'Snorløkke',fold:'Nederkant',back:'Ryggstoff',waist:'Livssnor',
  raise:'Sidene',cord:'Sidesnor'};
// Ruter i oppjustert modus krever bilde 400–520 (modellen med mannekeng). Den modellen har også
// livsstrammingen som ekte animasjon med hånd i bilde 346–392; ellers illustreres den i hvilestilling.
const nativeWaist=[clip({...side,text:'Ta sidesnoren med høyre hånd og dra den ut. Livet strammes inn mot kroppen.'},346,392)];
// Samme modell har parkas → jakke med hender i bilde 273–345: glidelåsene åpnes (281–297), kanten dras
// høyere opp på innsiden (303–323) og glidelåsene lukkes (327–339); hendene slippes ned til 345. Uten mannekeng folder klippet med
// lukket front, og fronten åpnes ved siden av tidslinjen (front).
const nativeSteps={
  'Parkas → jakke':[clip(open,281,297),
    clip({...lift,part:'fold',text:'Grip kanten på innsiden og dra den høyere opp mot brystet.'},303,323),clip(close,327,345)],
  'Jakke → langform':[clip(open,345,327),clip({part:'fold',direction:'down',text:'Trekk nederkanten ned til parkaslengde.'},323,303),
    ...transitions[2].steps.slice(2)],
  'Stram livet i langform':nativeWaist};
export const available = duration => transitions.map((route,index)=>({index,
    route:nativeSteps[route.name] && duration>=520/24-1e-6 ? {...route,steps:nativeSteps[route.name]} : route}))
  .filter(({route})=>route.steps.every(s=>Math.max(s.from,s.to)/24<=duration+1e-6));
const clamp=x=>Math.min(1,Math.max(0,x));
export function installModeGuide({timeline,model,camera,stage,waist,controls,redraw,saveView,frame}) {
  const el=id=>document.getElementById(id);
  const panel=el('guide-panel'), select=el('guide-route');
  const pose=createGripPose(model,timeline);
  const time=timeline.time;
  timeline.seek(0);
  const anchors=gripAnchors(model);
  timeline.seek(time);
  const point=new Vector3();
  let index=0, fraction=0, originalTime=0, restore, drag=null, done=false;
  const routes=available(timeline.duration);
  const route=()=>routes[select.selectedIndex].route, step=()=>route().steps[index];
  routes.forEach(({route:r,index:i})=>select.add(new Option(r.name,String(i))));
  function apply() {
    const s=step();
    pose.set(s.from+(s.to-s.from)*fraction,s.front && s.front[0]+(s.front[1]-s.front[0])*fraction);
    // Den illustrerte livssnoren gjelder bare «Stram livet i langform»; oppjustert er ekte animasjon.
    waist?.set(s.part==='waist'?fraction:0,0);
    redraw();
  }
  function position() {
    if (panel.hidden || done) return;
    const s=step();
    anchors[s.part].forEach((anchor,i)=>{
      anchor(point).project(camera);
      grips[i].style.left=((point.x+1)*50)+'%';
      grips[i].style.top=((1-point.y)*50)+'%';
    });
  }
  function refresh(refit=true) {
    const s=step();
    el('guide-title').textContent=done?route().result:(index+1)+' / '+route().steps.length+' · '+names[s.part]+(s.part==='bottom'?' på innsiden':'');
    el('guide-text').textContent=done?'Velg et nytt modusskifte, eller prøv håndgrepet igjen.':s.text;
    el('guide-prev').hidden=!done && index===0;
    el('guide-replay').hidden=!done;
    for (const [i,g] of grips.entries()) {
      g.hidden=done || i>=anchors[s.part].length;
      g.textContent=arrows[s.direction];
      g.setAttribute('aria-label',names[s.part]+' · '+s.text);
      g.dataset.direction=s.direction;
      g.dataset.part=s.part;
    }
    apply();
    if (refit) frame(done?'result':s.part,anchors[s.part][0](point).clone());
    position();
  }
  function finishStep() {
    if (fraction<.995) return;
    if (index+1===route().steps.length) {done=true;fraction=1;}
    else {index++;fraction=0;}
    refresh();
  }
  function release() {
    if (!drag) return;
    const {g,id}=drag;drag=null;
    if (g.hasPointerCapture(id)) g.releasePointerCapture(id);
    controls.enabled=true;
  }
  const grips=Array.from({length:2},()=>{
    const g=document.createElement('button');g.type='button';g.className='grip';g.hidden=true;
    stage.append(g);
    g.onpointerdown=e=>{
      if (drag || !e.isPrimary || e.button!==0) return;
      e.preventDefault();g.setPointerCapture(e.pointerId);
      controls.enabled=false;
      const rect=stage.getBoundingClientRect(), d=step().direction;
      // Keep full travel reachable on short displays and when the hem starts near an edge.
      const space=d==='left'?e.clientX-rect.left:d==='right'?rect.right-e.clientX:d==='down'?rect.bottom-e.clientY:e.clientY-rect.top;
      const travel=Math.max(28,Math.min(space-6,['left','right'].includes(d)?rect.width*.22:rect.height*(step().part==='bottom'?.13:.30),210));
      drag={g,id:e.pointerId,x:e.clientX,y:e.clientY,initial:fraction,travel,d};
    };
    g.onpointermove=e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const delta=drag.d==='left'?drag.x-e.clientX:drag.d==='right'?e.clientX-drag.x:drag.d==='up'?drag.y-e.clientY:e.clientY-drag.y;
      fraction=clamp(drag.initial+delta/drag.travel);
      apply();
    };
    g.onpointerup=e=>{if (drag?.id===e.pointerId) {release();finishStep();}};
    g.onlostpointercapture=g.onpointercancel=e=>{if(drag?.id===e.pointerId) release();};
    g.onkeydown=e=>{
      if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key)) return;
      e.preventDefault();
      const forward={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[step().direction];
      fraction=clamp(fraction+(['Enter',' ',forward].includes(e.key)?.1:-.1));
      apply();finishStep();
    };
    return g;
  });
  function restart() {release();index=0;fraction=0;done=false;refresh();}
  function start(i=0) {
    if (panel.hidden) {
      originalTime=timeline.time;timeline.pause();restore=saveView();
      panel.hidden=false;document.body.classList.add('guide-active');
    }
    select.selectedIndex=Math.max(0,routes.findIndex(r=>r.index===i));
    restart();
  }
  el('guide-close').onclick=()=>{
    release();pose.clear();waist?.set(0,0);timeline.seek(originalTime);
    panel.hidden=true;document.body.classList.remove('guide-active');
    grips.forEach(g=>{g.hidden=true;});restore();redraw();el('guide-start').focus();
  };
  select.onchange=restart;
  el('guide-prev').onclick=()=>{release();if (!done) index=Math.max(0,index-1);done=false;fraction=0;refresh();};
  el('guide-replay').onclick=restart;
  el('guide-start').hidden=false;el('guide-start').onclick=()=>start();
  return {start,position,resize(){if(!panel.hidden){release();refresh();}}};
}
