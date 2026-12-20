export const measurements=[
  ['chest','Bryst',68,155,96],['waist','Midje',54,155,82],['hips','Hofter',70,165,100]
];
// Limits of this adult rig, not a definition of which bodies are possible.
// Leave measurements that fit the new height untouched. The raw input is
// held separately so dragging back restores even a hand-entered profile.
export function minimums(height){
  return {chest:Math.round(.47*height+4),waist:Math.round(.40*height-1),hips:Math.round(.50*height+3)};
}
export function fitMeasurements(values,height){
  const lower=minimums(height);
  return Object.fromEntries(measurements.map(([key,,,max])=>[
    key,Math.min(max,Math.max(lower[key],values[key]))
  ]));
}

export function preset(ratio){
  return Object.fromEntries(measurements.map(([key,,,,value])=>[key,Math.round(value*ratio)]));
}

// Hip circumference indexes the shared width slider. Always scale the last
// hand-entered measurements, never previous rounded or capped slider values.
export function scaleBody(anchor,hips){
  return Object.fromEntries(measurements.map(([key,,min,max])=>[
    key,Math.max(min,Math.min(max,Math.round(anchor[key]*hips/anchor.hips)))
  ]));
}

// Elliptical cross sections, in metres. Fit the perimeter, not the flat garment width.
export function section(cm,depthRatio){
  const a=cm/100/(Math.PI*(3*(1+depthRatio)-Math.sqrt((3+depthRatio)*(1+3*depthRatio))));
  return [a,a*depthRatio];
}
export const characters={
  woman:{name:'Eira',projection:5,height:168,chest:91,waist:76,hips:98,hipRatio:.71},
  man:{name:'Ask',projection:1,height:182,chest:102,waist:88,hips:102,hipRatio:.77}
};
export function torso({height,chest,waist,hips,gender,projection=0}){
  const neck=height/100-.266;
  const shape=characters[gender];
  // Redistribute the same circumference towards the front. The control is a
  // relative profile, independent of garment size and bra sizing conventions.
  const volume=projection/10;
  return [
    {key:'chest',y:neck*(.845-.018*volume),offset:.008+.028*volume,radii:section(chest,.75+.21*volume)},
    {key:'waist',y:neck*.69,offset:.007,radii:section(waist,.8)},
    {key:'hips',y:neck*.55,offset:-.009,radii:section(hips,shape?.hipRatio??.73)}
  ];
}
export function bodyInputs(state,update){
  const el=id=>document.getElementById(id);
  const fields=[];
  const profiles=Object.fromEntries(Object.entries(characters).map(([id,c])=>[id,c.projection]));
  const slider=el('projection');
  const width=el('bodyWidth'),editor=el('personal');
  const [,,,maxHips]=measurements.find(([key])=>key==='hips');
  width.max=maxHips;
  const read=()=>Object.fromEntries(measurements.map(([key])=>[key,state[key]]));
  let requested=read(),anchor=read();
  function syncWidth(rebase){
    if(rebase)anchor=read();
    const minHips=minimums(state.height).hips;
    width.min=minHips;
    const adjusted=measurements.some(([key])=>requested[key]!==state[key]);
    el('boundsNote').hidden=!adjusted;
    state.shape=state.hips/100;
    width.value=state.hips;
    width.style.setProperty('--percent',(state.hips-minHips)*100/(maxHips-minHips)+'%');
    width.setAttribute('aria-valuetext',measurements.map(([key,label])=>label+' '+state[key]+' cm').join(', '));
    for(const [key] of measurements)el(key+'Value').textContent=state[key];
  }
  syncWidth(true);
  function apply(rebase=false){
    Object.assign(state,fitMeasurements(requested,state.height));
    fields.forEach(sync=>sync());
    syncWidth(rebase);
  }
  width.oninput=()=>{
    requested=scaleBody(anchor,width.valueAsNumber);
    apply();update();
  };
  function syncProfile(){
    for(const b of document.querySelectorAll('[data-gender]'))b.setAttribute('aria-pressed',String(b.dataset.gender===state.gender));
    slider.value=state.projection;
    slider.style.setProperty('--percent',state.projection*10+'%');
    el('profileValue').textContent=state.projection+' / 10';
    slider.setAttribute('aria-valuetext',state.projection+' av 10');
  }
  for(const b of document.querySelectorAll('[data-gender]'))b.onclick=()=>{
    state.gender=b.dataset.gender;
    state.projection=profiles[state.gender];
    syncProfile();update();
  };
  slider.oninput=()=>{
    state.projection=profiles[state.gender]=slider.valueAsNumber;
    syncProfile();update();
  };
  syncProfile();
  for(const [key,label,,max] of measurements){
    const row=document.createElement('div');
    row.className='adjust';
    row.innerHTML='<label for="'+key+'">'+label+'</label><div class="cm"><input type="number" inputmode="numeric" required id="'+key+'" aria-describedby="'+key+'Error"> cm</div>'+
      '<input type="range" aria-label="'+label+' i centimeter" id="'+key+'Range">'+
      '<p class="error" role="alert" hidden id="'+key+'Error"></p>';
    el('bodyMeasures').append(row);
    if(key==='chest')row.after(el('projectionRow'));
    const field=el(key),slide=el(key+'Range'),error=el(key+'Error');
    const sync=()=>{
      const min=minimums(state.height)[key];
      field.min=slide.min=min;
      error.textContent='Velg et heltall fra '+min+' til '+max+' cm.';
      field.value=slide.value=state[key];
      error.hidden=true;
      field.removeAttribute('aria-invalid');
      slide.style.setProperty('--percent',(state[key]-min)*100/(max-min)+'%');
    };
    for(const input of [field,slide]){
      input.max=max;
      input.oninput=()=>{
        if(!input.validity.valid||!Number.isInteger(input.valueAsNumber)){
          error.hidden=false;
          field.setAttribute('aria-invalid','true');
          return;
        }
        requested[key]=state[key]=input.valueAsNumber;
        sync();syncWidth(true);update();
      };
    }
    field.onkeydown=e=>{if(e.key==='Escape')sync();};
    fields.push(sync);sync();
  }
  function setPreset(ratio){
    requested=preset(ratio);
    apply(true);update();
  }
  for(const b of document.querySelectorAll('[data-shape]'))b.onclick=()=>setPreset(Number(b.dataset.shape));
  function showBody(visible){
    state.bodyOnly=visible&&!el('figureView').hidden;
    update();
  }
  editor.ontoggle=()=>{ if(!editor.open&&state.bodyOnly)showBody(false); };
  // Scroll only the fitting room, keeping the shop header outside the iframe still.
  function reveal(first,last){
    const bar=el('figureView');
    const top=(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight+6;
    const start=first.getBoundingClientRect().top;
    if(start<top||last.getBoundingClientRect().bottom>innerHeight)window.scrollBy(0,start-top);
  }
  el('bodyOnly').onclick=()=>{
    showBody(true);
    if(!editor.open)editor.open=true;
    reveal(el('height'),el('bodyWidth'));
  };
  el('dressed').onclick=()=>showBody(false);
  el('tryOn').onclick=()=>{
    const invalid=el('sizing').querySelector('#height:invalid,#bodyMeasures input:invalid');
    if(invalid){invalid.focus({preventScroll:true});reveal(invalid,invalid);return;}
    editor.open=false;
    if(state.bodyOnly)showBody(false);
    const choice=el('choices').querySelector('[aria-pressed="true"]');
    choice.focus({preventScroll:true});
    reveal(document.querySelector('.sizes'),el('fit'));
  };
  el('resetBody').onclick=()=>{
    for(const [id,c] of Object.entries(characters))profiles[id]=c.projection;
    Object.assign(state,{gender:'woman',projection:profiles.woman});
    syncProfile();
    Object.assign(state,{height:172,index:1,manualSize:false,other:null,tone:'#bc8260'});
    el('height').value=172;el('height').removeAttribute('aria-invalid');el('h-error').hidden=true;
    setPreset(1);
  };
  return {setHeight(height){state.height=height;apply();}};
}
