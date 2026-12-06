import {Box3, Vector3} from 'three';
import {createGripPose, gripAnchors} from './grip-pose.mjs';
import {installRoutePicker} from './route-picker.mjs';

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
    clip({part:'raise',direction:'up',text:'Hold snorlåsen med hånden lengst unna, og løft nederdelen med den andre, så den ikke subber i bakken.'},400,452),
    clip({part:'cord',direction:'left',text:'Press låsen inn mot plagget og trekk snoren ut, så stillingen holder.'},452,520)]},
  {name:'Stram livet i langform',result:'Livssnoren er stram',steps:[clip(side,0,0)]},
  {name:'Parkas → langform',result:'Langform · 152 cm',steps:[]},
  {name:'Oppjustert → langform',result:'Langform · 152 cm',steps:[
    clip({part:'cord',direction:'right',text:'Trykk på snorlåsen og slakk snoren.'},520,452),
    clip({part:'raise',direction:'down',text:'Senk nederdelen til full lengde.'},452,400)]}
];
transitions[5].steps=[clip(open,265,217),...transitions[2].steps.slice(2)];
const names={zip:'Glidelåshempe',hem:'Nederkant',bottom:'Snorløkke',fold:'Nederkant',back:'Ryggstoff',waist:'Livssnor',
  raise:'Snorlåsen',cord:'Sidesnor'};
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
// Kort tekst ved enden av den stiplede linjen fra gripepunktet, så det er tydelig hva som kan dras.
const calloutTexts={
  zip:{down:'Dra ned',up:'Dra opp'},
  hem:{up:'Løft opp',down:'Trekk ned'},
  bottom:{down:'Trekk ned',up:'Før tilbake'},
  fold:{up:'Dra opp',down:'Dra ned'},
  waist:{left:'Trekk ut'},
  raise:{up:'Løft opp',down:'Senk'},
  cord:{left:'Trekk ut',right:'Slakk'}};
export const calloutText=s=>calloutTexts[s.part]?.[s.direction]??names[s.part];
// Linjen går vannrett fra gripepunktet ut forbi plaggets kant (px i scenen) mot siden med mest plass.
// Returnerer null når ingen side har plass; da vises bare gripepunktet.
export function calloutLayout({gripX,radius=24,boxLeft,boxRight,stageWidth,labelWidth,margin=10,minLine=36}) {
  const right={side:'right',x1:gripX+radius,x2:Math.min(Math.max(boxRight+28,gripX+radius+minLine),stageWidth-labelWidth-margin)};
  const left={side:'left',x1:gripX-radius,x2:Math.max(Math.min(boxLeft-28,gripX-radius-minLine),labelWidth+margin)};
  const fits=c=>c.side==='right'?c.x2-c.x1>=minLine:c.x1-c.x2>=minLine;
  const order=stageWidth-gripX>=gripX?[right,left]:[left,right];
  const best=order.find(fits);
  if (best) return best;
  // Trangt (mobil): kort linje, teksten rett utenfor gripepunktet mot siden med mest plass.
  const short=order[0].side==='right'
    ? {side:'right',x1:gripX+radius,x2:Math.min(gripX+radius+12,stageWidth-labelWidth-margin)}
    : {side:'left',x1:gripX-radius,x2:Math.max(gripX-radius-12,labelWidth+margin)};
  return (short.side==='right'?short.x2>=short.x1+4:short.x1>=short.x2+4)?short:null;
}
export function installModeGuide({timeline,model,camera,stage,waist,controls,redraw,saveView,frame}) {
  const el=id=>document.getElementById(id);
  const panel=el('guide-panel'), select=el('guide-route');
  const pose=createGripPose(model,timeline);
  const time=timeline.time;
  timeline.seek(0);
  const anchors=gripAnchors(model);
  const box=new Box3().setFromObject(model);           // plaggets omriss i langform, for linjens lengde
  timeline.seek(time);
  const point=new Vector3();
  let index=0, fraction=0, originalTime=0, restore, drag=null, done=false;
  const routes=available(timeline.duration);
  const route=()=>routes[select.selectedIndex].route, step=()=>route().steps[index];
  routes.forEach(({route:r,index:i})=>select.add(new Option(r.name,String(i))));
  const picker=installRoutePicker({select,routes,root:panel,label:el('guide-route-label')});
  function apply() {
    const s=step();
    pose.set(s.from+(s.to-s.from)*fraction,s.front && s.front[0]+(s.front[1]-s.front[0])*fraction);
    // Den illustrerte livssnoren gjelder bare «Stram livet i langform»; oppjustert er ekte animasjon.
    waist?.set(s.part==='waist'?fraction:0,0);
    redraw();
  }
  const corner=new Vector3();
  function position() {
    if (panel.hidden || done) {callout.hidden=true;return;}
    const s=step(), w=stage.clientWidth, h=stage.clientHeight;
    const screen=anchors[s.part].map((anchor,i)=>{
      anchor(point).project(camera);
      grips[i].style.left=((point.x+1)*50)+'%';
      grips[i].style.top=((1-point.y)*50)+'%';
      return {x:(point.x+1)/2*w,y:(1-point.y)/2*h};
    });
    let boxLeft=Infinity, boxRight=-Infinity;
    for (const x of [box.min.x,box.max.x]) for (const y of [box.min.y,box.max.y]) for (const z of [box.min.z,box.max.z]) {
      const px=(corner.set(x,y,z).project(camera).x+1)/2*w;
      boxLeft=Math.min(boxLeft,px);boxRight=Math.max(boxRight,px);
    }
    // ved to gripepunkter (glidelåsene) går linjen fra det som ligger nærmest siden med mest plass
    const g=screen.length>1 ? screen.reduce((a,b)=>(w-b.x>=b.x ? b.x>a.x : b.x<a.x)?b:a) : screen[0];
    const layout=calloutLayout({gripX:g.x,radius:Math.max(20,grips[0].offsetWidth/2-4),boxLeft,boxRight,stageWidth:w,labelWidth:calloutLabel.offsetWidth||140});
    callout.hidden=!layout || g.y<0 || g.y>h;
    if (callout.hidden) return;
    callout.dataset.side=layout.side;
    const lineWidth=Math.abs(layout.x2-layout.x1);
    calloutLine.style.width=lineWidth+'px';
    callout.style.top=g.y+'px';
    callout.style.left=(layout.side==='right'?layout.x1:layout.x2-calloutLabel.offsetWidth)+'px';
  }
  function refresh(refit=true) {
    picker.sync();
    const s=step();
    el('guide-title').textContent=done?route().result:(index+1)+' / '+route().steps.length+' · '+names[s.part]+(s.part==='bottom'?' på innsiden':'');
    el('guide-text').textContent=done?'Velg et nytt modusskifte, eller prøv håndgrepet igjen.':s.text;
    el('guide-prev').hidden=!done && index===0;
    el('guide-replay').hidden=!done;
    calloutLabel.textContent=calloutText(s);
    callout.dataset.part=s.part;
    callout.classList.remove('enter');void callout.offsetWidth;callout.classList.add('enter');
    for (const [i,g] of grips.entries()) {
      g.hidden=done || i>=anchors[s.part].length;
      g.textContent='';                 // ringen viser hvor du griper; retningen står ved enden av linjen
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
  const callout=document.createElement('div');callout.className='callout';callout.hidden=true;
  callout.setAttribute('aria-hidden','true');      // teksten står også i gripepunktets etikett og i panelet
  const calloutLine=document.createElement('span');calloutLine.className='callout-line';
  const calloutLabel=document.createElement('span');calloutLabel.className='callout-label';
  callout.append(calloutLine,calloutLabel);stage.append(callout);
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
    picker.close(false);
    release();pose.clear();waist?.set(0,0);timeline.seek(originalTime);
    panel.hidden=true;document.body.classList.remove('guide-active');
    grips.forEach(g=>{g.hidden=true;});callout.hidden=true;restore();redraw();el('guide-start').focus();
  };
  select.onchange=restart;
  el('guide-prev').onclick=()=>{release();if (!done) index=Math.max(0,index-1);done=false;fraction=0;refresh();};
  el('guide-replay').onclick=restart;
  el('guide-start').hidden=false;el('guide-start').onclick=()=>start();
  return {start,position,resize(){if(!panel.hidden){release();refresh();}}};
}
