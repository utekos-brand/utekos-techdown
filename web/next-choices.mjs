// Fortsette rett i visningen (prosjekteier 22. desember 2026, liste 6 nr. 3: «Det skal … være mulig å fortsette "på direkten" med valg om
// å justere ulike retninger uten å bytte i menyen»). Når et modusskifte er ferdig, står det piler på plagget for det man kan gjøre videre.
// Hver tilstand kjennes igjen på hvilebildet ruten slutter i. Punktene er i meter på plagget, og side er hvor teksten står.
// «Still lengden» (liste 6 nr. 4): sirkelen står på nederkanten og dras opp eller ned. Stillingen «fri» er en egen lengde, og derfra
// kan man også gå rett til en av de tre ferdige. point settes av place() når det er en lengdesirkel.
const length={length:true,title:'Still lengden',mode:'dra opp eller ned',arrow:'both',side:'right'};
const long=[
  {route:'Langform → parkas',title:'Kortere',mode:'Parkas',arrow:'up',point:[.12,.46,.17],side:'right'},
  {route:'Oppjustert',title:'Løft nederdelen',mode:'Oppjustert',arrow:'up',point:[.13,.7,.17],side:'right'},
  {route:'Stram livet i langform',title:'Stram livet',mode:'Langform',arrow:'left',point:[-.19,.92,.1],side:'left'},
  // I langform står «Kortere» rett over nederkanten på høyre side, så lengdesirkelen står midt på med teksten til venstre.
  {...length,x:0,side:'left'},
];
export const NEXT={
  1:long, 346:long, 400:long,
  273:[
    {route:'Parkas → jakke',title:'Kortere',mode:'Jakke',arrow:'up',point:[.12,.83,.17],side:'right'},
    {route:'Parkas → langform',title:'Lengre',mode:'Langform',arrow:'down',point:[-.12,.83,.17],side:'left'},
    length,
  ],
  345:[
    {route:'Jakke → parkas',title:'Lengre',mode:'Parkas',arrow:'down',point:[.12,1.02,.17],side:'right'},
    {route:'Jakke → langform',title:'Helt lang',mode:'Langform',arrow:'down',point:[-.12,1.02,.17],side:'left'},
    length,
  ],
  520:[{route:'Oppjustert → langform',title:'Senk nederdelen',mode:'Langform',arrow:'down',point:[.12,.58,.17],side:'right'}],
  fri:[
    length,
    {to:345,title:'Jakke',mode:'80 cm',arrow:'up',point:[-.19,1.25,.1],side:'left'},
    {to:273,title:'Parkas',mode:'103 cm',arrow:'up',point:[-.19,1.05,.1],side:'left'},
    {to:1,title:'Langform',mode:'152 cm',arrow:'down',point:[-.19,.85,.1],side:'left'},
  ],
  392:[{route:'Slakk livet i langform',title:'Slakk livet',mode:'Langform',arrow:'right',point:[-.19,.9,.1],side:'left'}],
};
// To veier som manglet: jakken rett til parkas, og livet slakt igjen (ellers var «Stram livet» en blindvei).
export function addRoutes(routes) {
  const find=name=>routes.find(r=>r.route.name===name)?.route;
  const jacket=find('Jakke → langform'), coat=find('Langform → parkas'), waist=find('Stram livet i langform');
  if (!jacket || !coat || !waist) return routes;
  const add=route=>routes.push({index:routes.length,route});
  add({name:'Jakke → parkas',result:'Parkas',steps:[...jacket.steps.slice(0,2),{...coat.steps.at(-1)}]});
  add({name:'Slakk livet i langform',result:'Langform',steps:[{...waist.steps[0],direction:'right',from:392,to:346,
    text:'Før sidesnoren inn igjen mot låsen, så blir livet løst.'}]});
  return routes;
}
// Sirklene kan også dras i med en gang («Det skjer ingenting når man drar i noen av "sirklene"», 22. desember kl. 19.25):
// pull.begin starter ruten og sier hvor mange grep den har, pull.move får andelen av hele draget, og pull.end kalles når man slipper.
export function createChoices({stage,camera,box,Vec,start,pull,length:free}) {
  const holder=document.createElement('div');
  holder.className='choices';holder.setAttribute('role','group');holder.setAttribute('aria-label','Velg hva du vil gjøre videre');holder.hidden=true;
  stage.append(holder);
  const p=new Vec();
  let shown=null, items=[], held=null;
  // Hvor mange punkter på skjermen en meter i høyden er, foran på plagget.
  const perMetre=y=>Math.max(40,screen(0,y,.17)[1]-screen(0,y+1,.17)[1]);
  const screen=(x,y,z)=>{p.set(x,y,z).project(camera);return [(p.x+1)/2*stage.clientWidth,(1-p.y)/2*stage.clientHeight];};
  function build(state) {
    shown=state;
    items=(NEXT[state] ?? []).filter(choice=>free || !choice.length && !choice.to).map((choice,i)=>{
      const button=document.createElement('button');
      button.type='button';button.className='choice';button.dataset.side=choice.side;button.dataset.arrow=choice.arrow;
      button.style.setProperty('--wait',i*90+'ms');if (choice.to) button.dataset.tap='';
      button.innerHTML='<span class="choice-arrow" aria-hidden="true"></span><span class="choice-line" aria-hidden="true"></span><span class="choice-label"><b></b> <small></small></span>';
      button.querySelector('b').textContent=choice.title;button.querySelector('small').textContent=choice.mode;
      // På mobil kan lengdesirkelen stå uten tekst: navnet følger med likevel.
      if (choice.length) button.setAttribute('aria-label',choice.title+', '+choice.mode+' eller bruk piltastene');
      const item={choice,button,line:button.children[1],label:button.children[2]};
      let press=null, dragged=false;
      const finish=event=>{
        if (press?.id!==event.pointerId) return;
        press=null;if (held===item) {release();choice.length ? free.end() : pull.end();}
      };
      if (choice.length) button.onkeydown=event=>{
        const step={ArrowUp:-1,ArrowDown:1,PageUp:-5,PageDown:5}[event.key];
        if (!step) return;
        event.preventDefault();free.key(step);
      };
      button.onpointerdown=event=>{
        if (press || held || !event.isPrimary || event.button!==0) return;
        press={id:event.pointerId,x:event.clientX,y:event.clientY};dragged=false;button.setPointerCapture(event.pointerId);
      };
      button.onpointermove=event=>{
        if (press?.id!==event.pointerId) return;
        const dx=event.clientX-press.x, dy=event.clientY-press.y;
        if (choice.length) {
          if (!dragged) {
            if (Math.hypot(dx,dy)<6) return;
            held=item; // før begin(), som tegner scenen på nytt: sirkelen under fingeren skal bli stående
            if (!free.begin()) {held=null;return;}
            dragged=true;press.hem=free.hem();button.classList.add('held','sized');stage.classList.add('pulling');
            for (const other of items) if (other!==item) other.button.remove();
          }
          if (held===item) {free.move(press.hem-dy/perMetre(press.hem));item.label.firstChild.textContent=Math.round(free.cm())+' cm';}
          return;
        }
        if (choice.to) return;
        const along={up:-dy,down:dy,left:-dx,right:dx}[choice.arrow];
        if (!dragged) {
          if (along<6 && Math.hypot(dx,dy)<14) return;
          dragged=true;held=item;
          const steps=pull.begin(choice.route);
          if (!steps) {held=null;return;}
          const r=stage.getBoundingClientRect();
          const room={up:press.y-r.top,down:r.bottom-press.y,left:press.x-r.left,right:r.right-press.x}[choice.arrow]-24;
          press.travel=Math.max(60,Math.min(room,steps*110));button.classList.add('held');stage.classList.add('pulling');
          for (const other of items) if (other!==item) other.button.remove();
        }
        if (held!==item) return;
        const way=Math.min(press.travel,Math.max(0,along)), sign=choice.arrow==='up' || choice.arrow==='left' ? -1 : 1;
        const upright=choice.arrow==='up' || choice.arrow==='down';
        button.style.translate=upright ? `0 ${sign*way}px` : `${sign*way}px 0`;
        pull.move(way/press.travel);
      };
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=finish;
      button.onclick=event=>{
        if (dragged) {dragged=false;return;}
        choice.length ? free.hint() : choice.to ? free.to(choice.to) : start(choice.route,!event.detail);
      };
      return item;
    });
    // Stiller man lengden med piltastene, bygges pilene på nytt for hver centimeter: lengdesirkelen beholder fokus.
    const keep=holder.contains(document.activeElement) && document.activeElement.dataset.arrow==='both';
    holder.replaceChildren(...items.map(i=>i.button));
    if (keep) items.find(i=>i.choice.length)?.button.focus();
  }
  // Sirkelen under fingeren står til man slipper, selv om de andre pilene er borte.
  function release() {held=null;stage.classList.remove('pulling');shown=null;items=[];holder.replaceChildren();}
  return {
    release,
    has:state=>!!NEXT[state],
    // Kalles hver gang scenen tegnes; state er hvilebildet, eller null når ingenting skal vises.
    place(state) {
      if (held && !held.choice.length) {if (!state) {holder.hidden=false;return;}release();pull.end();}
      if (!state || !NEXT[state]) {if (shown!==null) {shown=null;items=[];holder.replaceChildren();}holder.hidden=true;return;}
      holder.hidden=false;if (state!==shown && !held) build(state);
      const width=stage.clientWidth, height=stage.clientHeight;
      let left=1/0, right=-1/0;
      for (const x of [box.min.x,box.max.x]) for (const z of [box.min.z,box.max.z]) {const [at]=screen(x,1,z);left=Math.min(left,at);right=Math.max(right,at);}
      const last={left:-1/0,right:-1/0};
      const high=c=>c.length ? free.hem() : c.point[1];
      for (const item of [...items].sort((a,b)=>high(b.choice)-high(a.choice))) {
        const {choice,button,line,label}=item;
        // Lengdesirkelen står på nederkanten, der den er nå.
        let [x,y]=screen(...(choice.length ? [choice.x ?? .1,free.hem(),.17] : choice.point));
        // Er modellen dreid, bytter teksten side så linjen ikke går tvers over plagget.
        const side=Math.abs(x-(left+right)/2)<8 ? choice.side : x>(left+right)/2 ? 'right' : 'left';
        x=Math.min(width-26,Math.max(26,x));
        y=Math.min(height-30,Math.max(30,y,held ? -1/0 : last[side]+(choice.length ? 46 : 54)));last[side]=y;
        const wide=label.offsetWidth, edge=side==='right'
          ? Math.min(Math.max(right+14,x+40),width-wide-6)-x
          : x-Math.max(Math.min(left-14,x-40),wide+6);
        button.dataset.side=side;button.style.top=y+'px';
        line.style.width=Math.max(0,edge-20)+'px';
        const reach=Math.max(20,edge)+wide;
        button.classList.remove('bare');
        button.style.width=reach+20+'px';button.style.left=(side==='right' ? x-20 : x-reach)+'px';
        // På mobil ligger zoomknappene nede til venstre: kommer teksten til lengdesirkelen borti dem, står sirkelen alene.
        const zoom=choice.length && !held && side==='left' && stage.ownerDocument.querySelector('.zoom')?.getBoundingClientRect();
        if (zoom && zoom.width) {
          const text=label.getBoundingClientRect();
          if (text.left<zoom.right+6 && text.right>zoom.left && text.top<zoom.bottom+4 && text.bottom>zoom.top-4) {
            button.classList.add('bare');button.style.width='40px';button.style.left=x-20+'px';
          }
        }
      }
    }
  };
}
