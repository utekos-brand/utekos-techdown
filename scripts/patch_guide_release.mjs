// Snorsteg i modusguiden: et sluppet drag skal alltid fullføres, og hånden skal slippe snoren og gå videre
// (prosjekteier 22. desember 2026, liste 6 nr. 1). Kjøres på siden slik den var i a50d25b.
// Kilden til den publiserte forsiden (snorgrep og 3D-terreng) er ikke i repoet, bare den bygde siden.
// Rettelsen gjøres derfor i site/index.html. Skriptet stopper hvis et av stedene ikke finnes nøyaktig én gang.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';

const file = process.argv[2] ?? fileURLToPath(new URL('../site/index.html', import.meta.url));
let html = fs.readFileSync(file, 'utf8');
const minify = code => transformSync(code, {minify:true, target:'es2022'}).code.trim();
const source = fs.readFileSync(new URL('../web/cord-release.mjs', import.meta.url), 'utf8').replaceAll('export ', '');
const release = minify(`var makeCordRelease=(()=>{${source};return createCordRelease})();`);
const holdSource = fs.readFileSync(new URL('../web/hand-hold.mjs', import.meta.url), 'utf8').replaceAll('export ', '');
const handHold = minify(`var makeHandHold=(()=>{${holdSource};return createHandHold})();`);
const badge = minify(`var makeSleeveBadge=(()=>{${fs.readFileSync(new URL('../web/sleeve-badge.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return createSleeveBadge})();`);
const repair = minify(`var repairFigure=(()=>{${fs.readFileSync(new URL('../web/figure-repair.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return repairFigure})();`);
const hemFloor = minify(`var hemFloor=(()=>{${fs.readFileSync(new URL('../web/hem-floor.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return {createHemFloor}})(),hemCords=[];`);
const steady = minify(`var steadyArms=(()=>{${fs.readFileSync(new URL('../web/arm-steady.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return steadyArms})();`);
const freeLength = minify(`var freeLength=(()=>{${fs.readFileSync(new URL('../web/free-length.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return {createFreeLength,foldBody,FOLD_HEAD,snap,NAMED,uniforms}})(),hemFold=freeLength.uniforms();`);
const next = minify(`var nextChoices=(()=>{${fs.readFileSync(new URL('../web/next-choices.mjs', import.meta.url), 'utf8').replaceAll('export ', '')};return {addRoutes,createChoices}})();`);
// Navnene fra den bygde guiden: b=steg, y=andel, T=animasjon, Oe=gripepunkter, t=kamera, r=kontroller, o=tegn, te=oppdater, N=plasser,
// f=klippets stilling, g=ankere, M=ruter, MA=plasserer hempene, E=ferdig, ne=etikett.
//
// Årsaken til at hver overgang var trøblete (prosjekteier 22. desember 2026): stegene begynte før hendene hadde grepet og sluttet
// etter at de hadde sluppet, og bevegelsen mellom to steg var klippet bort. Nå er et steg bare selve draget, fra hånden holder til den
// slipper. Det imellom (glide) spilles av seg selv: hendene slipper, går til neste grep og tar tak, og kameraet følger mykt med.
const grips = {
  'Langform → parkas':{rest:[1,273],at:[[13,49],0,0,[217,265]]},
  'Parkas → jakke':{rest:[273,345],at:[[281,297],[303,323],[327,339]]},
  'Jakke → langform':{rest:[345,1],at:[[339,327],[323,303],0,0,[49,13]]},
  'Parkas → langform':{rest:[273,1],at:[[265,217],0,0,[49,13]]},
  'Oppjustert':{rest:[400,520],at:[[416,452],[460,488]]},
  'Oppjustert → langform':{rest:[520,400],at:[[488,460],[452,416]]},
  'Stram livet i langform':{rest:[346,392],at:[[358,378]]},
  'Jakke → parkas':{rest:[345,273],at:[[339,327],[323,303],[297,281]]},
  'Slakk livet i langform':{rest:[392,346],at:[[378,358]]},
};
const flow = `var choices=null,hold=null,flow=null,rel,relAt=0,len=null,lenLong=1;
if(l&&i.duration>=520/24-1e-6){
  let was=i.time;
  hold=makeHandHold(e,i,g,()=>MA?.());
  if(hold?.edge)g.fold=[hold.edge];
  if(hold)g.waist=[hold.cord];
  let plan=${JSON.stringify(grips)};
  for(let X of M){let q=plan[X.route.name];if(!q||!hold)continue;
    X.route={...X.route,rest:q.rest,steps:X.route.steps.map((z,k)=>q.at[k]?{...z,from:q.at[k][0],to:q.at[k][1]}:z)}}
  // Nederkanten i langform, som den trinnløse lengden regnes fra (web/free-length.mjs).
  if(hold){
    let low=1/0,sole=1/0,at=new I;i.seek(1/24);e.updateMatrixWorld(!0);
    e.traverse(z=>{
      if(!z.isMesh||z.material.name.startsWith("Zippers"))return;
      let body=z.material.name.startsWith("Mannekeng");
      for(let k=0;k<z.geometry.attributes.position.count;k+=2){let y=z.getVertexPosition(k,at).applyMatrix4(z.matrixWorld).y;body?sole=Math.min(sole,y):low=Math.min(low,y)}
    });
    if(low<sole&&sole<1/0)len=freeLength.createFreeLength(hemFold,low,sole);
  }
  i.seek(was);
  if(hold)choices=nextChoices.createChoices({stage:n,camera:t,box:m,Vec:I,start:(X,q)=>go(X,q,!0),pull:{begin:grab,move(q){if(pulled)pulled.want=q*S().steps.length},end:letGo},
    length:len&&{begin:lenBegin,move:lenMove,end:lenEnd,to:lenTo,key:lenKey,hint:lenHint,hem:()=>len.on?len.hem:len.hemAt(S().rest?.[1]),cm:()=>len.cm}});
}
// Trinnløs lengde: sirkelen på nederkanten dras opp eller ned, og plagget står i den lengden man slipper på. Nær en av de tre
// ferdige lengdene blir det den, med hvilestillingen fra klippet.
function lenSay(){h("guide-title").textContent="Egen lengde \\xB7 "+Math.round(len.cm)+" cm";h("guide-text").textContent="Dra sirkelen nederst p\\xE5 plagget opp eller ned, eller trykk p\\xE5 en av de ferdige lengdene."}
function lenHint(){h("guide-text").textContent="Dra sirkelen opp eller ned for \\xE5 stille lengden akkurat som du vil, fra 80 til 152 cm."}
function lenBegin(){
  if(flow||!E||T||!len)return!1;
  if(!len.on){
    let F=S().rest?.[1],cm=F===273?103:F===345?80:[1,346,400].includes(F)?152:0;
    if(!cm)return!1;
    lenLong=cm===152?F:1;len.set(cm);
  }
  V();lenSay();return!0;
}
function lenMove(hem){len.lift(hem);V();lenSay()}
function lenNamed(F){
  let k=M.findIndex(X=>X.route.rest?.[1]===F);len.off();
  if(k<0){V();return}
  d.selectedIndex=k;b=S().steps.length-1;y=1;E=!0;te(!1);
}
function lenEnd(near){let to=freeLength.snap(len.cm,near);if(to)lenNamed(to===152?lenLong:freeLength.NAMED[to]);else{V();lenSay();N()}}
function lenTo(F){
  if(flow||T||!len?.on)return;
  let a=len.cm,z=F===273?103:F===345?80:152;
  flow={};r.enabled=!1;
  run(Math.min(1100,350+Math.abs(z-a)*12),k=>{len.set(a+(z-a)*ease(k));V();lenSay()},()=>{endFlow();lenNamed(F===1?lenLong:F)});
}
function lenKey(step){if(!lenBegin())return;len.set(Math.round(len.cm)+step);lenEnd(.01)}
function pose(F,w,front){
  hold?.clear();f.set(F,front);if(!hold)return;
  // Høyre hånd holder snorlåsen til venstre hånd overtar (bilde 445).
  if(w.raise)w={...w,raise:w.raise*(1-ease((F-430)/14))};
  MA?.();hold.set(w);
}
function ease(k,a=0,b=1){k=zu((k-a)/(b-a));return k*k*k*(k*(6*k-15)+10)}
function view(){return{p:t.position.clone(),g:r.target.clone()}}
function camera(q){t.position.copy(q.p);r.target.copy(q.g);return r.update()}
function between(A,B,q){
  let c=A.g.clone().lerp(B.g,q),d=A.p.clone().sub(A.g),j=B.p.clone().sub(B.g),reach=d.length()**(1-q)*j.length()**q;
  return camera({g:c,p:c.clone().addScaledVector(d.normalize().lerp(j.normalize(),q).normalize(),reach)});
}
function hide(){ne.hidden=!0;Oe.forEach(X=>{X.style.opacity="0";X.style.pointerEvents="none"})}
function endFlow(){
  if(relAt){hold?.forget();rel?.stop(relAt);relAt=0}
  if(!flow)return;
  let q=flow;flow=null;q.fix?.();r.enabled=!0;if(q.far)camera(q.far);
  Oe.forEach(X=>{X.style.opacity="";X.style.pointerEvents=""});
}
function run(ms,draw,then){
  let first=performance.now(),move=now=>{
    let k=ms?zu((now-first)/ms):1;draw(k);
    if(k<1)T=requestAnimationFrame(move);else{T=0;then()}
  };
  draw(0); // ellers vises neste stegs stilling i ett bilde før bevegelsen begynner
  T=requestAnimationFrame(move);
}
function arrive(){endFlow();V();N()}
function calm(){return matchMedia("(prefers-reduced-motion: reduce)").matches||!S().rest||!hold}
// Neste steg: bytt tekst og kamera med en gang, men la kameraet gå mykt dit mens hendene flytter seg.
function turn(){let near=view();b++;y=0;te();flow.near=near;flow.far=view();camera(near);hide();hold.clear()}
// Fra near/from: guiden fortsetter fra forrige hvilestilling, så verken plagget, armene eller kameraet hopper.
function enter(near,from,then){
  if(calm()){then?.();return}
  let X=R(),rest=S().rest[0],mix=from!=null&&from!==rest?tween(from,rest):null,cut=mix?.25:0;
  $();flow={};r.enabled=!1;
  if(near){flow.near=near;flow.far=view();camera(near)}
  if(mix)flow.fix=()=>mix(1);
  hide();
  run(mix?1300:near?1150:850,k=>{
    if(k<cut)mix(ease(k/cut));
    else{
      if(flow.fix){flow.fix();flow.fix=null}
      let q=(k-cut)/(1-cut);pose(rest+(X.from-rest)*ease(q),{[X.part]:ease(q,.45,1)});
    }
    near&&between(near,flow.far,ease(k))||o();
  },()=>{arrive();then?.()});
}
// Myk overgang mellom to hvilestillinger som er laget hver for seg i klippet (langform finnes i bilde 1, 346 og 400).
function tween(from,to){
  let list=[],snap=()=>list.map(z=>({p:z.position.clone(),q:z.quaternion.clone(),w:z.morphTargetInfluences?.slice()}));
  e.traverse(z=>{list.push(z)});pose(from,{});let A=snap();pose(to,{});let B=snap();
  return k=>list.forEach((z,j)=>{
    z.position.lerpVectors(A[j].p,B[j].p,k);z.quaternion.slerpQuaternions(A[j].q,B[j].q,k);
    A[j].w?.forEach((w,h)=>{z.morphTargetInfluences[h]=w+(B[j].w[h]-w)*k});
  });
}
// Man drar i en sirkel på plagget: grepene i ruten følger fingeren etter hverandre, og hendene går selv fra det ene til det neste.
// Slipper man, fullføres grepene man har dratt gjennom, og ringen for det neste står klar som vanlig.
var pulled=null;
// Trykker man på en sirkel uten å dra, går hele modusskiftet av seg selv, slik teksten sier. Tar man over underveis, stopper det ved neste grep.
var auto=null;
["pointerdown","keydown"].forEach(X=>document.addEventListener(X,()=>{if(auto){auto=null;say()}},!0));
function playOn(){
  let mine=auto,tick=()=>{
    if(!mine||auto!==mine)return;
    if(E&&!flow||u.hidden){auto=null;return}
    if(!flow&&b>=mine.until){auto=null;say();return}
    if(!flow&&!T&&!v&&!E)Ie();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function say(){E||(h("guide-text").textContent=pulled?"Fortsett \\xE5 dra.":told(R()))}
// Man kan velge selv: dra, eller trykke og se grepet gå av seg selv. Sies ved første grep og står alltid på merkelappen.
function told(X){return X.text+(b===0&&!auto?" Eller trykk p\\xE5 \\xAB"+$v(X)+"\\xBB, s\\xE5 g\\xE5r det av seg selv.":"")}
function grab(name){
  if(flow||!E)return 0;
  go(name);if(E)return 0;
  let mine=pulled={want:0},last=performance.now();say();
  let tick=now=>{
    if(pulled!==mine)return;
    let dt=Math.min(.05,Math.max(0,(now-last)/1e3));last=now;
    if(!flow&&!T&&!v&&!E){
      let goal=zu(mine.want-b),most=D()?dt*1e3/(R().part==="cord"?2200:1300):dt*2e3/span();
      if(goal>y+.001){
        y=zu(y+Math.min(most,(goal-y)*(1-Math.exp(-dt*24))+.002));V();
        if(y>=.995){y=1;H()}
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return S().steps.length;
}
function letGo(){
  if(!pulled)return;
  // Det man har dratt, blir gjort, også når man slipper før hendene har rukket fram.
  let until=Math.ceil(pulled.want-.05);pulled=null;
  auto=!E&&until>b?{until}:null;say();
  if(!flow&&!T&&!v&&!E&&y>.05)y<.995?Ie():H();
  playOn();
}
// En pil på plagget er valgt: samme rute som i menyen, men rett fra stillingen plagget står i.
function go(name,keys,whole){
  let k=M.findIndex(X=>X.route.name===name);if(k<0||flow||!E)return;
  let from=S().rest?.[1],near=view();
  auto=whole?{}:null;d.selectedIndex=k;b=0;y=0;E=!1;$();te();enter(near,from,()=>{keys&&Oe[0].focus()});playOn();
}
function advance(){
  let z=R(),X=S().steps[b+1];
  if(calm())return!1;
  $();flow={};r.enabled=!1;hide();
  if(!X){
    let rest=S().rest[1];flow.near=view();E=!0;y=1;te();flow.far=view();camera(flow.near);hide();
    run(900,k=>{pose(z.to+(rest-z.to)*ease(k,.12,1),{[z.part]:1-ease(k,0,.6)});between(flow.near,flow.far,ease(k))||o()},arrive);
    return!0;
  }
  if((z.to===205&&X.from===217||X.from===205)&&rel===undefined){hold.clear();rel=makeCordRelease(e,i);V();hide()}
  if(rel&&z.to===205&&X.from===217)putDown();
  else if(rel&&X.from===205)pickUp(z);
  else{
    turn();let ms=Math.min(1000,Math.max(550,Math.abs(X.from-z.to)*55));
    let arms=(z.part==="fold"||X.part==="fold")&&hold.travel(()=>pose(z.to,{[z.part]:1}),()=>pose(X.from,{[X.part]:1}));
    if(arms)run(ms*1.25,k=>{pose(z.to+(X.from-z.to)*ease(k),{});arms(ease(k));between(flow.near,flow.far,ease(k))||o()},arrive);
    else run(ms,k=>{pose(z.to+(X.from-z.to)*ease(k),{[z.part]:1-ease(k,0,.6),[X.part]:ease(k,.35,1)});between(flow.near,flow.far,ease(k))||o()},arrive);
  }
  return!0;
}
// Hånden lar løkken gli gjennom fingrene, senker den ned i bretten og slipper den der. Så går hendene til hempene.
function putDown(){
  hold.clear();f.clear();rel.start();relAt=205;
  let away=rel.leave[0]/rel.duration;
  run(rel.duration*1e3,k=>{
    if(!flow.far&&k>=away){rel.stop(217);turn();rel.resume();relAt=217}
    hold.forget();rel.set(k*rel.duration);
    if(k>away){MA?.();hold.set({zip:ease(k,away+.05,1)})}
    flow.far&&between(flow.near,flow.far,ease(k,away,1))||o();
  },arrive);
}
// Motsatt vei, samme bevegelse baklengs: hendene slipper det forrige, fingrene tar løkken ved låsen og glir ut langs den.
// Fra jakke (fold) går hendene rett fra nederkanten til snoren, uten veien ut til fronten.
function pickUp(z){
  let part=z.part,fold=z.to!==217,T=fold?rel.reach:rel.duration,go=()=>{
    hold.clear();f.clear();rel.start();relAt=205;rel.set(T,fold);
    run(T*850,k=>{
      hold.forget();rel.set((1-k)*T,fold);
      if(!fold){MA?.();hold.set({zip:1-ease(k,0,.35)})}
      between(flow.near,flow.far,ease(k,0,.6))||o();
    },arrive);
  };
  turn();
  if(!fold){go();return}
  relAt=205;
  run(900,k=>{hold.forget();rel.blend(z.to,ease(k),()=>{MA?.();hold.set({[part]:1});hold.forget()});MA?.();o()},go);
}
`;
// Hvor langt gripepunktet flytter seg på skjermen gjennom steget. Stillheten før og etter bevegelsen går av seg selv.
const follow = `function span(){let z=R();return Math.min(2100,Math.max(1100,Math.abs(z.to-z.from)*25))}
function follow(way,space){
  let z=R(),n1=24,path=[],top=-1/0,start=0,side=way==="left"||way==="right",sign=way==="left"||way==="up"?-1:1;
  for(let k=0;k<=n1;k++){
    let q=k/n1;pose(z.from+(z.to-z.from)*q,{},z.front&&z.front[0]+(z.front[1]-z.front[0])*q);e.updateMatrixWorld(!0);
    g[z.part][0](p).project(t);
    let at=sign*(side?(p.x+1)/2*n.clientWidth:(1-p.y)/2*n.clientHeight);
    if(!k)start=at;top=Math.max(top,at-start);path.push(top);
  }
  pose(z.from+(z.to-z.from)*y,{[z.part]:1},z.front&&z.front[0]+(z.front[1]-z.front[0])*y);
  let where=q=>{let k=Math.min(n1-1,Math.floor(q*n1));return path[k]+(path[k+1]-path[k])*(q*n1-k)};
  let way0=y,here=where(y),left=top-here,scale=Math.min(1,Math.max(28,space)/Math.max(1,left));
  if(left*scale<60&&space>60)scale=60/Math.max(1,left);
  if(top<30)return moved=>zu(way0+moved/90);
  return moved=>{
    if(moved<=0&&!y)return 0;
    let want=here+moved/scale;
    if(want>=top-4)return 1;
    let k=path.findIndex(at=>at>want);
    if(k<=0)return 0;
    return(k-1+(want-path[k-1])/(path[k]-path[k-1]))/n1;
  };
}
function chase(){
  if(v.raf)return;
  let last=performance.now(),mine=v;
  let run=now=>{
    if(v!==mine)return;
    let dt=Math.min(.05,Math.max(0,(now-last)/1e3)),gap=v.goal-y;last=now;
    let most=dt*3e3/span();
    y=zu(y+Math.max(-most,Math.min(most,gap*(1-Math.exp(-dt*24)))));
    if(Math.abs(v.goal-y)<.002)y=v.goal;
    V();
    if(y>=.995){y=1;$();H();return}
    if(y===v.goal){v.raf=0;return}
    v.raf=requestAnimationFrame(run);
  };
  v.raf=requestAnimationFrame(run);
}
`;
const edits = [
  // Forlater man hvilestillingen, er den egne lengden borte; står man i den, sier teksten det.
  ['function te(z=!0){F.sync();', 'function te(z=!0){E||len?.off();F.sync();'],
  ['V(),z&&c(E?"result":X.part,g[X.part][0](p).clone()),N()}', 'V(),z&&c(E?"result":X.part,g[X.part][0](p).clone()),N(),len?.on&&lenSay()}'],
  // Kanten legger seg på gulvet og blir der når plagget trekkes ned til langform (web/hem-floor.mjs, samme rettelse i web/studio/floor-contact.js).
  ['function _A(i,{inModelSpace:e=!1}={}){', () => `${hemFloor}${freeLength}function _A(i,{inModelSpace:e=!1}={}){`],
  ['h?.userData.source_object==="Hem lining | open underside"&&s.push(l)', '["Hem lining | open underside","01 | continuous quilted body"].includes(h?.userData.source_object)&&s.push(l),h?.userData.source_object==="Bottom drawcord loop"&&hemCords.push(l)'],
  ['let r={value:0};function o(){let l=1/0;for(let h of s)for(let u=0;u<h.geometry.attributes.position.count;u++)l=Math.min(l,h.getVertexPosition(u,n).applyMatrix4(h.matrixWorld).y);r.value=Math.max(0,t.min.y+.002-l)}o();',
    'let{update:o,attach:r}=hemFloor.createHemFloor(s,hemCords,t.min.y,n);'],
  ['l.uniforms.hemLift=r,l.vertexShader=`uniform float hemLift;\n`+l.vertexShader', 'l.vertexShader=l.vertexShader'],
  [`      float aboveFloor=studioWorld.y-floorHeight;
      float lifted=aboveFloor+hemLift*(1.-smoothstep(.28,.79,aboveFloor+hemLift));
      transformed+=inverse(mat3(modelMatrix))*vec3(0.,max(.001,lifted)-aboveFloor,0.);
      #include <project_vertex>\`)}`,
    `\${freeLength.foldBody(!this.isMeshDepthMaterial)}
      vec3 foldLift=hemMove(studioWorld,studioWorld.y-floorHeight);foldLift.y*=foldKeep;
      transformed+=inverse(mat3(modelMatrix))*foldLift;
      #include <project_vertex>\`),r(l,this.name),l.uniforms.foldCut=hemFold.cut,l.uniforms.foldKeep=hemFold.keep,l.vertexShader=freeLength.FOLD_HEAD+l.vertexShader}`],
  // Snorens skygge følger den samme bevegelsen.
  ['return c.onBeforeCompile=a,i.traverse(', 'let hardware=c.clone();return hardware.name="Zippers and hardware | shadow",hardware.onBeforeCompile=c.onBeforeCompile=a,i.traverse('],
  ['l.customDepthMaterial=c)', 'l.customDepthMaterial=l.material.name.startsWith("Zippers and hardware")?hardware:c)'],
  // Slippes løkken etter at draget har begynt, går resten av seg selv (før: først fra 82 %).
  // Gjelder alle grep: et trykk uten drag spiller også grepet, så ingen blir stående fast («Stopper på "Dra ned"», runde 4).
  ['le=v.pull&&(!v.moved||y>=.82);', 'le=!v.moved||y>.05||v.goal>.05;'],
  // Mister nettleseren pekeren underveis (berøring, pekeplate), fullføres grepet på samme måte.
  ['X=>{v?.id===X.pointerId&&($(),N())}',
    'X=>{if(v?.id!==X.pointerId)return;let le=y>.05||v.goal>.05;$(),le?y<.995?Ie():H():N()}'],
  // Endrer vinduet størrelse underveis (adresselinjen på mobil), fortsetter bevegelsen.
  ['resize(){u.hidden||($(),te())}', 'resize(){if(u.hidden)return;let z=(!flow||!flow.far&&y>=.995)&&(!!T||!!v&&y>.05);$(),te(),z&&(y<.995?Ie():H())}'],
  // Neste steg begynte mens hånden ennå holdt snoren (bilde 205/169). Nå begynner det etter at den har sluppet (217/157).
  ['t[e-1]?.part==="bottom"?{...i,from:i.from===157?169:205}:', 't[e-1]?.part==="bottom"?i:'],
  // Hånden legger løkken ned i bretten, slipper den og går til fronten før guiden går videre (web/cord-release.mjs).
  // Halvveis byttes steget, og kameraet trekker seg mykt ut mens hendene flytter seg.
  ['function H(){y<.995||(b+1===', 'function H(){if(y<.995||advance())return;(b+1==='],
  // Ryggen på dukken og ermekantene rettes først (web/figure-repair.mjs), så merket og flagget festes til det ferdige stoffet.
  // Armmerket følger ermet hver gang scenen tegnes, også når lengden og livet justeres (web/sleeve-badge.mjs).
  ['MA=Vu(i.scene),', 'MA=(z=>{let X=Vu(i.scene);return()=>{X(),z()}})((repairFigure(i.scene),makeSleeveBadge(i.scene))),'],
  // «Ikke link til filmstudio oppe til høyre. Link til prøverommet på utekos.no/fittingroom» (22. desember, kl. 18.05).
  ['<a class="return-link" href="/studio/">Filmstudio →</a>', '<a class="return-link" href="https://utekos.no/fittingroom">Prøverom →</a>'],
  // Armene glattes i klippet når modellen lastes, før tidslinjen lages (web/arm-steady.mjs).
  ['ye=new Lr(i.scene,i.animations),', 'ye=new Lr(i.scene,steadyArms(i.animations)),'],
  ['function dA({timeline:i,model:e,', () => `${repair}${next}${badge}${steady}${release}${handHold}function dA({timeline:i,model:e,`],
  ['function $(){if(cancelAnimationFrame(T)', () => `${flow}function $(){if(cancelAnimationFrame(T),endFlow()`],
  // Ved ferdig modusskifte vises hvilestillingen, ellers holder hendene i det som dras.
  ['function V(){let z=R();f.set(z.from+(z.to-z.from)*y,z.front&&z.front[0]+(z.front[1]-z.front[0])*y),',
    'function V(){let z=R();E&&S().rest?pose(len?.on?lenLong:S().rest[1],{}):pose(z.from+(z.to-z.from)*y,{[z.part]:1},z.front&&z.front[0]+(z.front[1]-z.front[0])*y),'],
  ['F.close(!1),$(),f.clear()', 'F.close(!1),pulled=auto=null,choices?.release(),$(),len?.off(),hold?.clear(),f.clear()'],
  // Når modusskiftet er ferdig, står pilene for veien videre på plagget (web/next-choices.mjs).
  ['M=Jv(i.duration,l),', 'M=(z=>l&&i.duration>=520/24-1e-6?nextChoices.addRoutes(z):z)(Jv(i.duration,l)),'],
  ['"Velg et nytt modusskifte, eller pr\\xF8v h\\xE5ndgrepet igjen."',
    'choices?.has(S().rest?.[1])?"Dra i en pil p\\xE5 plagget for \\xE5 fortsette, eller trykk p\\xE5 den, s\\xE5 g\\xE5r det av seg selv.":"Velg et nytt modusskifte, eller pr\\xF8v h\\xE5ndgrepet igjen."'],
  [':X.text,h("guide-prev")', ':pulled?"Fortsett \\xE5 dra.":told(X),h("guide-prev")'],
  ['waist:{left:"Trekk ut"}', 'waist:{left:"Trekk ut",right:"Slakk"}'],
  ['"Stram livet i langform":{group:1,title:"Stram livet",', () => `"Slakk livet i langform":{group:1,title:"Slakk livet",summary:"F\\xF8r sidesnoren inn igjen, s\\xE5 livet blir l\\xF8st."},"Jakke \\u2192 parkas":{group:0,title:"Jakke til parkas",summary:"Slipp kanten ned ett trinn og lukk fronten igjen."},"Stram livet i langform":{group:1,title:"Stram livet",`],
  ['</style>\n<header>', () => `${fs.readFileSync(new URL('../web/next-choices.css', import.meta.url), 'utf8')}</style>\n<header>`],
  ['function we(){$(),b=0,y=0,E=!1,te()}', 'function we(){pulled=auto=null,choices?.release(),b=0,y=0,E=!1,$(),te(),enter()}'],
  ['if(v||!X.isPrimary||X.button!==0)return;$(),X.preventDefault(),z.setPointerCapture', 'if(v||flow||pulled||!X.isPrimary||X.button!==0)return;$(),X.preventDefault(),z.setPointerCapture'],
  ['.includes(X.key))return;X.preventDefault(),$();let le=', '.includes(X.key)||flow||pulled)return;X.preventDefault(),$();let le='],
  ['function N(){if(u.hidden||E){', 'function N(){choices?.place(E&&!flow&&!u.hidden?len?.on?"fri":S().rest?.[1]:null);if(u.hidden||E||flow){'],
  // Når grepet spilles av seg selv, følger ringen med, men teksten er borte.
  ['if(D()){let{x:j,y:q}=ce[0];', 'if(T&&!v){ne.hidden=!0;return}if(D()){let{x:j,y:q}=ce[0];'],
  ['be.textContent="",be.setAttribute("aria-label"', 'be.style.opacity="",be.textContent="",be.setAttribute("aria-label"'],
  // Er løkken dratt helt ut, slipper hånden med en gang, også om knappen fortsatt holdes inne.
  // De andre grepene følger pekeren langs hempens egen vei på skjermen, så den kan dras helt ned (før: slutt etter 3/4).
  ['y=zu(v.initial+le/v.travel),V()}',
    'v.track?(v.goal=v.track(le),chase()):(y=zu(v.initial+le/v.travel),V(),v.pull&&y>=.995&&($(),H()))}'],
  ['initial:y,travel:W,d:ce,pull:qe,moved:!1}', 'initial:y,travel:W,d:ce,pull:qe,moved:!1,track:qe?null:follow(ce,be-6)}'],
  ['function Ie(){if(T||v||E||!D())return;', () => `${follow}function Ie(){if(T||v||E||pulled)return;`],
  ['?0:R().part==="cord"?2800:1500;', '?0:D()?R().part==="cord"?2800:1500:Math.max(250,(1-z)*span());'],
  ['y=le?zu(z+(be-X)/le):1,V()', 'y=le?zu(D()?z+(be-X)/le:z+(1-z)*(be-X)/le):1,V()'],
  // Teksten ved ringen («Dra ned») kan trykkes på og dras i, på samme måte som ringen.
  ['me.disabled=!D()', 'me.disabled=!1'],
  ['me.onclick=Ie;', 'me.onclick=Ie,me.onpointerdown=X=>Oe[0].onpointerdown(X);'],
  ['.callout[data-side=above] .callout-label{pointer-events:auto;touch-action:manipulation}',
    '.callout .callout-label{pointer-events:auto;touch-action:none;cursor:grab}'],
];
for (const [from, to] of edits) {
  if (html.split(from).length !== 2) throw new Error('Fant ikke stedet nøyaktig én gang: ' + from);
  html = html.replace(from, typeof to === 'function' ? to : () => to);
}
fs.writeFileSync(file, html);
console.log(`${edits.length} rettelser i ${file}`);
