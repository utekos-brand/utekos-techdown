import {createHandHold} from './hand-hold.mjs';
import {createCordRelease, CALM} from './cord-release.mjs';
import {gripAnchors} from './grip-pose.mjs';

// Modusendringene som sammenhengende film, lik forsiden når man trykker og lar grepene gå av seg selv. Stegene og grepene (routes)
// leses fra den publiserte forsiden (scripts/published_motion.mjs). Overgangene, tidene og vektene under svarer til enter, advance,
// putDown, pickUp og span i scripts/patch_guide_release.mjs; byggingen stopper hvis de endres der uten å endres her.
export const FPS=24, LEAD=.5, TAIL=.8;
const clamp=x=>Math.min(1,Math.max(0,x));
export const ease=(k,a=0,b=1)=>{k=clamp((k-a)/(b-a));return k*k*k*(k*(6*k-15)+10);};
const span=s=>Math.min(2100,Math.max(1100,Math.abs(s.to-s.from)*25));

// Filmen som en liste av deler med varighet i millisekunder.
export function filmParts({rest,steps}) {
  const parts=[{kind:'enter',ms:850,rest:rest[0],next:steps[0]}];
  steps.forEach((step,i)=>{
    const next=steps[i+1];
    parts.push({kind:'step',ms:step.part==='cord'?2800:step.part==='bottom'?1500:span(step),step});
    if (!next) parts.push({kind:'leave',ms:900,step,rest:rest[1]});
    else if (step.to===205 && next.from===217) parts.push({kind:'putDown',ms:CALM.end*1000,step,next});
    else if (next.from===205) {
      // Fra jakke slipper hendene nederkanten og går rett til snoren; da er veien ut til fronten ikke med.
      if (step.to!==217) parts.push({kind:'unfold',ms:900,step,next});
      parts.push({kind:'pickUp',ms:(step.to!==217?CALM.lift[1]:CALM.end)*850,step,next});
    } else {
      const ms=Math.min(1000,Math.max(550,Math.abs(next.from-step.to)*55)), travel=step.part==='fold' || next.part==='fold';
      parts.push({kind:travel?'travel':'glide',ms:travel?ms*1.25:ms,step,next});
    }
  });
  return parts;
}
export const filmLength=route=>LEAD+TAIL+filmParts(route).reduce((sum,p)=>sum+p.ms,0)/1000;
export function filmAt(parts,seconds) {
  let left=Math.max(0,seconds-LEAD)*1000;
  for (const part of parts) {
    if (left<part.ms) return {part,k:left/part.ms};
    left-=part.ms;
  }
  return {part:parts.at(-1),k:1};
}

// align plasserer glidelåshempene langs glidelåsen. Modellen må stå i origo når filmen lages og når den stilles.
export function createModeFilm(model,timeline,routes,align=()=>{}) {
  const films=new Map(routes.map(r=>[r.name,{length:filmLength(r),parts:filmParts(r)}]));
  const time=timeline.time;
  timeline.seek(0);
  const hold=createHandHold(model,timeline,gripAnchors(model),align);
  timeline.seek(time);
  if (!hold) throw new Error('Modellen mangler hendene som utfører modusendringene.');
  const arms=new Map();
  let made=null;
  let loose=null; // snoren som er løs i bildet som vises
  function clear() {
    if (loose) {hold.forget();timeline.seek(205/FPS);loose.stop(205);loose=null;}
    else hold.clear();
  }
  function pose(frame,weights) {
    clear();
    timeline.seek(frame/FPS);
    // Høyre hånd holder snorlåsen til venstre hånd overtar (bilde 445).
    if (weights.raise) weights={...weights,raise:weights.raise*(1-ease((frame-430)/14))};
    align();hold.set(weights);
    return frame;
  }
  function release() {
    if (!made) {
      let top=model;while (top.parent) top=top.parent;
      const before=new Set(top.children);
      made=createCordRelease(model,timeline);
      if (!made) throw new Error('Modellen mangler snorløkken.');
      // Den løse snoren lages i verdensrommet. I studioet flyttes og snus figuren, og da skal snoren være med.
      for (const cord of top.children.filter(n=>!before.has(n))) {cord.castShadow=cord.receiveShadow=true;(model.parent ?? model).add(cord);}
      made.start();timeline.seek(205/FPS);made.stop(205);
    }
    return made;
  }
  function showCord(seconds,direct) {
    clear();
    const cord=release();
    timeline.seek(205/FPS);cord.resume();loose=cord;cord.set(seconds,direct);
    return cord;
  }
  const draw={
    enter:({rest,next},k)=>pose(rest+(next.from-rest)*ease(k),{[next.part]:ease(k,.45,1)}),
    step:({step},k)=>pose(step.from+(step.to-step.from)*k,{[step.part]:1}),
    leave:({step,rest},k)=>pose(step.to+(rest-step.to)*ease(k,.12,1),{[step.part]:1-ease(k,0,.6)}),
    glide:({step,next},k)=>pose(step.to+(next.from-step.to)*ease(k),{[step.part]:1-ease(k,0,.6),[next.part]:ease(k,.35,1)}),
    travel(part,k) {
      const {step,next}=part;
      if (!arms.has(part)) arms.set(part,hold.travel(()=>pose(step.to,{[step.part]:1}),()=>pose(next.from,{[next.part]:1})));
      const frame=pose(step.to+(next.from-step.to)*ease(k),{});
      arms.get(part)(ease(k));
      return frame;
    },
    // Hånden lar løkken gli gjennom fingrene, senker den ned i bretten, slipper den der og går til hempen.
    putDown(part,k) {
      const cord=showCord(k*CALM.end), away=cord.leave[0]/cord.duration;
      if (k>away) {align();hold.set({zip:ease(k,away+.05,1)});}
      return 205+12*ease(k,away,1);
    },
    unfold({step},k) {
      clear();
      const cord=release();
      loose=cord;cord.blend(step.to,ease(k),()=>{align();hold.set({[step.part]:1});hold.forget();});
      align();
      return step.to+(217-step.to)*ease(k);
    },
    // Motsatt vei, samme bevegelse baklengs: fingrene tar løkken ved låsen og glir ut langs den.
    pickUp({step},k) {
      const direct=step.to!==217;
      showCord((1-k)*(direct?CALM.lift[1]:CALM.end),direct);
      if (!direct) {align();hold.set({zip:1-ease(k,0,.35)});}
      return 217-12*ease(k);
    }
  };
  return {
    clear,
    length:name=>films.get(name).length,
    // Stiller modellen til et tidspunkt i filmen og returnerer bildet i klippet.
    set(name,seconds) {
      const {part,k}=filmAt(films.get(name).parts,seconds);
      return draw[part.kind](part,k);
    }
  };
}
