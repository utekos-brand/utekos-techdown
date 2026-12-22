// Fortsette rett i visningen (prosjekteier 22. desember 2026, liste 6 nr. 3: «Det skal … være mulig å fortsette "på direkten" med valg om
// å justere ulike retninger uten å bytte i menyen»). Når et modusskifte er ferdig, står det piler på plagget for det man kan gjøre videre.
// Hver tilstand kjennes igjen på hvilebildet ruten slutter i. Punktene er i meter på plagget, og side er hvor teksten står.
const long=[
  {route:'Langform → parkas',title:'Kortere',mode:'Parkas',arrow:'up',point:[.12,.46,.17],side:'right'},
  {route:'Oppjustert',title:'Løft nederdelen',mode:'Oppjustert',arrow:'up',point:[.13,.7,.17],side:'right'},
  {route:'Stram livet i langform',title:'Stram livet',mode:'Langform',arrow:'left',point:[-.19,.92,.1],side:'left'},
];
export const NEXT={
  1:long, 346:long, 400:long,
  273:[
    {route:'Parkas → jakke',title:'Kortere',mode:'Jakke',arrow:'up',point:[.12,.83,.17],side:'right'},
    {route:'Parkas → langform',title:'Lengre',mode:'Langform',arrow:'down',point:[-.12,.83,.17],side:'left'},
  ],
  345:[
    {route:'Jakke → parkas',title:'Lengre',mode:'Parkas',arrow:'down',point:[.12,1.02,.17],side:'right'},
    {route:'Jakke → langform',title:'Helt lang',mode:'Langform',arrow:'down',point:[-.12,1.02,.17],side:'left'},
  ],
  520:[{route:'Oppjustert → langform',title:'Senk nederdelen',mode:'Langform',arrow:'down',point:[.12,.58,.17],side:'right'}],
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
export function createChoices({stage,camera,box,Vec,start,pull}) {
  const holder=document.createElement('div');
  holder.className='choices';holder.setAttribute('role','group');holder.setAttribute('aria-label','Velg hva du vil gjøre videre');holder.hidden=true;
  stage.append(holder);
  const p=new Vec();
  let shown=null, items=[], held=null;
  const screen=(x,y,z)=>{p.set(x,y,z).project(camera);return [(p.x+1)/2*stage.clientWidth,(1-p.y)/2*stage.clientHeight];};
  function build(state) {
    shown=state;
    items=(NEXT[state] ?? []).map((choice,i)=>{
      const button=document.createElement('button');
      button.type='button';button.className='choice';button.dataset.side=choice.side;button.dataset.arrow=choice.arrow;
      button.style.setProperty('--wait',i*90+'ms');
      button.innerHTML='<span class="choice-arrow" aria-hidden="true"></span><span class="choice-line" aria-hidden="true"></span><span class="choice-label"><b></b> <small></small></span>';
      button.querySelector('b').textContent=choice.title;button.querySelector('small').textContent=choice.mode;
      const item={choice,button,line:button.children[1],label:button.children[2]};
      let press=null, dragged=false;
      const finish=event=>{
        if (press?.id!==event.pointerId) return;
        press=null;if (held===item) {release();pull.end();}
      };
      button.onpointerdown=event=>{
        if (press || held || !event.isPrimary || event.button!==0) return;
        press={id:event.pointerId,x:event.clientX,y:event.clientY};dragged=false;button.setPointerCapture(event.pointerId);
      };
      button.onpointermove=event=>{
        if (press?.id!==event.pointerId) return;
        const dx=event.clientX-press.x, dy=event.clientY-press.y;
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
      button.onclick=event=>{if (dragged) {dragged=false;return;}start(choice.route,!event.detail);};
      return item;
    });
    holder.replaceChildren(...items.map(i=>i.button));
  }
  // Sirkelen under fingeren står til man slipper, selv om de andre pilene er borte.
  function release() {held=null;stage.classList.remove('pulling');shown=null;items=[];holder.replaceChildren();}
  return {
    release,
    has:state=>!!NEXT[state],
    // Kalles hver gang scenen tegnes; state er hvilebildet, eller null når ingenting skal vises.
    place(state) {
      if (held) {if (!state) {holder.hidden=false;return;}release();pull.end();}
      if (!state || !NEXT[state]) {if (shown!==null) {shown=null;items=[];holder.replaceChildren();}holder.hidden=true;return;}
      holder.hidden=false;if (state!==shown) build(state);
      const width=stage.clientWidth, height=stage.clientHeight;
      let left=1/0, right=-1/0;
      for (const x of [box.min.x,box.max.x]) for (const z of [box.min.z,box.max.z]) {const [at]=screen(x,1,z);left=Math.min(left,at);right=Math.max(right,at);}
      const last={left:-1/0,right:-1/0};
      for (const item of [...items].sort((a,b)=>b.choice.point[1]-a.choice.point[1])) {
        const {choice,button,line,label}=item;
        let [x,y]=screen(...choice.point);
        // Er modellen dreid, bytter teksten side så linjen ikke går tvers over plagget.
        const side=Math.abs(x-(left+right)/2)<8 ? choice.side : x>(left+right)/2 ? 'right' : 'left';
        x=Math.min(width-26,Math.max(26,x));
        y=Math.min(height-30,Math.max(30,y,last[side]+54));last[side]=y;
        const wide=label.offsetWidth, edge=side==='right'
          ? Math.min(Math.max(right+14,x+40),width-wide-6)-x
          : x-Math.max(Math.min(left-14,x-40),wide+6);
        button.dataset.side=side;button.style.top=y+'px';
        line.style.width=Math.max(0,edge-20)+'px';
        const reach=Math.max(20,edge)+wide;
        button.style.width=reach+20+'px';button.style.left=(side==='right' ? x-20 : x-reach)+'px';
      }
    }
  };
}
