import {sizeTable, guide, suggestedSize, pairedSize, validNumber, difference, closestWidths} from './fit.mjs';
import {bodyInputs,preset,measurements,characters,fitMeasurements} from './body.mjs';
import {drape} from './drape.mjs';

const byId = id=>document.getElementById(id);
const sizes = sizeTable(FIT_SIZES);
const state={height:172,index:1,manualSize:false,other:null,style:'parka',mode:'parka',shape:1,tone:'#bc8260',...preset(1),bodyOnly:false,gender:'woman',projection:characters.woman.projection};
const tones=[['Lys','#efd0b4'],['Lys gyllen','#d7a381'],['Mellombrun','#bc8260'],['Brun','#885137'],['Mørk brun','#553126']];
const range=byId('slide'), field=byId('height'), width=byId('width');
let viewer, revision=0, pending=0;
const press=(element,selected)=>element.setAttribute('aria-pressed',String(selected));
function makeButton(parent,label,action){
  const button=document.createElement('button');
  button.setAttribute('aria-label',label);
  button.addEventListener('click',action);
  byId(parent).append(button);
  return button;
}
const buttons=sizes.map((s,i)=>{
  const button=makeButton('choices',s.name+', '+s.guide+' cm',()=>{
    state.bodyOnly=false;
    if(state.other===i)state.other=state.index;
    state.manualSize=true;
    state.index=i;
    update();
  });
  button.textContent=s.name;
  const hint=document.createElement('small');
  hint.textContent=s.guide;
  button.append(hint);
  return button;
});
const shades=tones.map(([name,color])=>{
  const button=makeButton('tones',name,()=>{state.tone=color;update();});
  button.style.setProperty('--tone',color);
  button.append(document.createElement('i'));
  return button;
});
const shapes=[...document.querySelectorAll('[data-shape]')];
const body=bodyInputs(state,update);
const modes=[...document.querySelectorAll('[data-mode]')];
function changeMode(mode,explicit=false){
  const motion=!state.bodyOnly&&state.style!==mode&&(explicit||!matchMedia('(prefers-reduced-motion: reduce)').matches);
  state.bodyOnly=false;
  state.style=mode;
  state.mode=['jacket','parka'].includes(mode)?'parka':'full';
  update(motion, true);
}
for (const button of modes) button.onclick=()=>changeMode(button.dataset.mode);
byId('playMotion').onclick=()=>changeMode(state.style==='full'?'parka':'full',true);
function comparison(){
  const close=drape(sizes[state.index],state).some(r=>r.ease<10);
  if(close&&state.index<sizes.length-1)return state.index+1;
  return pairedSize(state.index,state.height);
}
byId('autoSize').onclick=()=>{
  state.manualSize=false;
  state.other=null;
  update();
};
byId('compare').onclick=()=>{
  state.bodyOnly=false;
  state.other=state.other==null?comparison():null;
  update();
};
byId('other').onchange=e=>{state.other=Number(e.target.value);update();};
byId('help').onclick=()=>byId('guideDialog').showModal();
const gallery=byId('gallery');
const photoUrl=file=>typeof FIT_IMAGES==='undefined'?FIT_PATH+file+'.webp':FIT_IMAGES[file];
const photos=[
  ['techdown','I bruk · håndmuffen på magen'],
  ['techdown-5','I bruk · langform'],
  ['techdown-8','Parkas · forfra'],
  ['techdown-10','Parkas · bakfra'],
  ['techdown-6','Langform · skrått forfra'],
  ['techdown-9','Langform · bakfra'],
];
let current=0;
function showPhoto(index){
  current=(index+photos.length)%photos.length;
  const [file,label]=photos[current];
  byId('photo').src=photoUrl(file);
  byId('photo').alt='Utekos TechDown i Havdyp. '+label;
  byId('caption').textContent=label;
  [...byId('thumbnails').children].forEach((b,i)=>press(b,i===current));
}
byId('galleryOpen').onclick=()=>{
  if(!byId('thumbnails').childElementCount)photos.forEach(([file,label],i)=>{
    const button=makeButton('thumbnails',label,()=>showPhoto(i));
    const img=new Image();
    img.src=photoUrl(file);
    img.alt='';
    button.append(img);
  });
  showPhoto(state.mode==='parka'?0:1);
  gallery.showModal();
};
gallery.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    showPhoto(current+(e.key==='ArrowRight'?1:-1));
  }
};
byId('home').onclick=()=>viewer?.reset();
byId('magnify').onclick=()=>viewer?.zoom();

function setHeight(value){
  const valid=validNumber(value,Number(range.min),Number(range.max))&&Number.isInteger(Number(value));
  byId('h-error').hidden=valid;
  field.setAttribute('aria-invalid',String(!valid));
  if(!valid){
    showGuide();
    return;
  }
  body.setHeight(Number(value));
  update();
}
range.oninput=()=>{field.value=range.value;setHeight(range.value);};
field.oninput=()=>setHeight(field.value);
field.onkeydown=e=>{if(e.key==='Escape'){field.value=String(state.height);setHeight(field.value);}};
function selected(){
  return state.other==null ? [sizes[state.index]]:[sizes[state.index],sizes[state.other]];
}
function compareWidth(){
  let message='';
  const nearby=byId('nearby');
  nearby.replaceChildren();
  const closest=closestWidths(sizes,width.value);
  if(width.value!==''||width.validity.badInput){
    if(!closest.length||!width.validity.valid)message='Skriv inn 25 til 120 cm i hele eller halve centimeter.';
    else {
      message=selected().map(s=>{
        const delta=s.width-Number(width.value);
        return s.name+' er '+(delta===0?'like bred som':difference(delta)+' enn')+' jakken din.';
      }).join(' ');
      if(closest.some(s=>!selected().includes(s))){
        message+=' Nærmest i bredde er '+closest.map(s=>s.name).join(' og ')+'.';
        for(const size of closest.filter(s=>!selected().includes(s))){
          const label='Sammenlign med '+size.name;
          const b=makeButton('nearby',label,()=>{
            state.bodyOnly=false;
            state.other=sizes.indexOf(size);
            update();
            byId('other').focus({preventScroll:true});
            byId('compareRow').scrollIntoView({block:'center'});
          });
          b.textContent=label;
        }
      }
    }
  }
  nearby.hidden=!nearby.childElementCount;
  width.setAttribute('aria-invalid',String(width.validity.badInput||(width.value!==''&&!closest.length)));
  byId('widthDiff').textContent=message;
}
width.oninput=compareWidth;

function showFit(){
  const sizesShown=selected();
  const profiles=sizesShown.map(s=>drape(s,state));
  const headings=byId('fitSizes');
  headings.replaceChildren(headings.firstElementChild);
  for(const size of sizesShown){
    const th=document.createElement('th');
    th.scope='col';th.textContent=size.name;
    headings.append(th);
  }
  byId('fitRows').replaceChildren();
  measurements.forEach(([key,label],i)=>{
    const row=byId('fitRows').insertRow();
    const th=document.createElement('th');
    th.scope='row';th.textContent=label+' · '+state[key]+' cm';
    row.append(th);
    for(const profile of profiles){
      const cell=row.insertCell();
      cell.textContent=profile[i].status;
      cell.classList.toggle('tight',profile[i].ease<10);
    }
  });
  const limited=sizesShown.filter((s,i)=>profiles[i].some(r=>r.ease<=0));
  byId('fitLimit').hidden=state.bodyOnly||!limited.length;
  byId('fitLimit').textContent=limited.map(s=>s.name).join(' og ')+' kan bli for trang. Plagget har en grense for hvor mye det kan utvide seg.';
  byId('fitNote').textContent=limited.length
    ? 'Målene når eller overstiger anslått vidde i '+limited.map(s=>s.name).join(' og ')+'.'+(byId('fallback').hidden?' Plagget vises med maksimal vidde der det strammer.':'')
    : 'Beregnet ut fra figurens mål og plaggvidde med slakk snor.';
  return profiles[0].some(r=>r.ease<10);
}
function showGuide(){
  const close=showFit();
  const active=sizes[state.index], [first,second]=selected();
  const matching=guide(state.height);
  const suggestion=suggestedSize(sizes,state);
  byId('shownSize').textContent=selected().map(s=>s.name).join(' / ');
  byId('autoSize').hidden=!state.manualSize||!suggestion;
  byId('sizeBasis').textContent=second?'Sammenligning på samme figur':state.manualSize?'Du har valgt '+active.name+'.':
    !suggestion?'Viser '+active.name+' utenfor høydeguiden':
    suggestion.limited?'Viser største størrelse. Den kan bli for trang.':
    !matching.includes(state.index)?active.name+' gir mer plass rundt kroppen.':'Ut fra målene dine viser vi '+active.name+'.';
  let text;
  if(!matching.length)text='Høyden din er under 155 cm. Bruk plaggmålene for å sammenligne.';
  else if(matching.length===2)text=state.height+' cm er på grensen mellom '+matching.map(i=>sizes[i].name).join(' og ')+'.';
  else text='Ved '+state.height+' cm viser høydeguiden '+sizes[matching[0]].name+'.';
  if (second&&state.style===state.mode) {
    const change=second[state.mode]-first[state.mode];
    text+=' '+second.name+' er '+Math.abs(change)+' cm '+(change>0?'lengre':'kortere')+' og '+difference(second.width-first.width)+' enn '+first.name+'.';
  } else if (state.style==='full') text+=' Langformen kan gå forbi føttene.';
  else if(close&&state.index<sizes.length-1)text+=' Sammenlign med '+sizes[state.index+1].name+' for mer plass.';
  else if(!close&&matching.length===1 && matching.includes(state.index))text+=' Prøv også '+sizes[pairedSize(state.index,state.height)].name+' for å se forskjellen.';
  byId('guide').textContent=byId('h-error').hidden?text:'Visningen beholder den siste gyldige høyden på '+state.height+' cm.';
  byId('shop').href=active.link;
  byId('shop').querySelector('span').textContent='Kjøp TechDown '+active.name;
  byId('first').textContent=first.name;
  byId('second').hidden=!second;
  byId('second').textContent=second?.name||'';
  byId('numbers').replaceChildren();
  const back=state.style===state.mode?'Rygglengde':'Rygglengde i '+(state.mode==='parka'?'parkas':'langform');
  for (const [key,label] of [[state.mode,back],['width','Brystbredde, flatt'],['arm','Erme fra midt bak']]) {
    const row=byId('numbers').insertRow();
    const heading=document.createElement('th');
    heading.scope='row';heading.textContent=label;
    row.append(heading);
    for (const s of selected())row.insertCell().textContent=s[key]+' cm';
  }
  compareWidth();
}
function fallback(error) {
  console.error('Kunne ikke vise TechDown i 3D',error);
  viewer?.stop();
  byId('controls').hidden=byId('openStudio').hidden=true;
  byId('sizing').hidden=false;
  byId('stage').setAttribute('aria-busy','false');
  byId('fallback').hidden=false;
  for(const id of ['load','model','labels','scale','magnify','home','drag','figureView','playMotion','motionBar','motionNote','garmentModes'])byId(id).hidden=true;
  for(const item of document.querySelectorAll('.appearance,.modes'))item.hidden=true;
  state.bodyOnly=false;
  byId('tryOn').textContent='Se passform';
  viewer=null;
  update();
}
async function draw(motion=false,change=false) {
  const token=++revision;
  const stage=byId('stage');
  try{
    await viewer.set({...state},selected(),motion,change);
    if(token!==revision)return;
    byId('openStudio').hidden=false;
    byId('garmentModes').hidden=state.bodyOnly;
    stage.setAttribute('aria-busy','false');
    byId('load').hidden=true;
  }catch(error){if(token===revision)fallback(error);}
}
function update(motion=false,change=false){
  if(!state.manualSize){
    const suggestion=suggestedSize(sizes,state);
    if(suggestion)state.index=suggestion.index;
    if(state.other===state.index)state.other=comparison();
  }
  range.value=state.height;
  range.setAttribute('aria-valuetext',state.height+' centimeter');
  range.style.setProperty('--percent',(state.height-range.min)*100/(range.max-range.min)+'%');
  modes.forEach(b=>press(b,!state.bodyOnly&&b.dataset.mode===state.style));
  shades.forEach((b,i)=>press(b,tones[i][1]===state.tone));
  shapes.forEach(b=>press(b,Object.entries(fitMeasurements(preset(Number(b.dataset.shape)),state.height)).every(([k,v])=>v===state[k])));
  press(byId('bodyOnly'),state.bodyOnly);press(byId('dressed'),!state.bodyOnly);
  buttons.forEach((b,i)=>{press(b,i===state.index);b.classList.toggle('paired',state.other===i);});
  const two=state.other!=null;
  press(byId('compare'),two);
  byId('compare').querySelector('span').textContent=two?'Vis én':'Sammenlign';
  byId('compareRow').hidden=!two;
  if(two){
    byId('other').replaceChildren(...sizes.flatMap((s,i)=>i===state.index?[]:[new Option(s.name,String(i),false,state.other===i)]));
  }
  showGuide();
  const extra=state.style!==state.mode;
  byId('baseLength').hidden=!extra;
  byId('baseLength').textContent=state.style==='jacket'?'Plaggmål og passform gjelder parkas før oppbrett.':'Plaggmål og passform gjelder langform uten stramming.';
  if(viewer){
    cancelAnimationFrame(pending);
    if(motion||change)draw(motion,change);
    else pending=requestAnimationFrame(()=>draw());
  }
}
update();
byId('retry').onclick=()=>window.location.reload();
byId('model').addEventListener('webglcontextlost',()=>{++revision;fallback(new Error('WebGL-kontekst mistet'));});
import('./viewer.mjs').then(({createViewer})=>{
  viewer=createViewer(FIT_MODELS,sizes[0],FIT_MOTION);
  return draw();
}).catch(fallback);
