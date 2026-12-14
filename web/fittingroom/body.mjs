export const measurements=[
  ['chest','Bryst',68,155,96],['waist','Midje',54,155,82],['hips','Hofter',70,165,100]
];
export function preset(ratio){
  return Object.fromEntries(measurements.map(([key,,,,value])=>[key,Math.round(value*ratio)]));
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
  for(const [key,label,min,max] of measurements){
    const row=document.createElement('div');
    row.className='adjust';
    row.innerHTML='<label for="'+key+'">'+label+'</label><div class="cm"><input type="number" inputmode="numeric" required id="'+key+'" aria-describedby="'+key+'Error"> cm</div>'+
      '<input type="range" aria-label="'+label+' i centimeter" id="'+key+'Range">'+
      '<p class="error" role="alert" hidden id="'+key+'Error">Velg et heltall fra '+min+' til '+max+' cm.</p>';
    el('bodyMeasures').append(row);
    if(key==='chest')row.after(el('projectionRow'));
    const field=el(key),slide=el(key+'Range'),error=el(key+'Error');
    const sync=()=>{
      field.value=slide.value=state[key];
      error.hidden=true;
      field.removeAttribute('aria-invalid');
      slide.style.setProperty('--percent',(state[key]-min)*100/(max-min)+'%');
    };
    for(const input of [field,slide]){
      input.min=min;input.max=max;
      input.oninput=()=>{
        if(!input.validity.valid||!Number.isInteger(input.valueAsNumber)){
          error.hidden=false;
          field.setAttribute('aria-invalid','true');
          return;
        }
        state[key]=input.valueAsNumber;
        state.shape=state.hips/100;
        sync();update();
      };
    }
    field.onkeydown=e=>{if(e.key==='Escape')sync();};
    fields.push(sync);sync();
  }
  function setPreset(ratio){
    Object.assign(state,preset(ratio),{shape:ratio});
    fields.forEach(sync=>sync());update();
  }
  for(const b of document.querySelectorAll('[data-shape]'))b.onclick=()=>setPreset(Number(b.dataset.shape));
  el('personal').ontoggle=()=>{
    state.bodyOnly=el('personal').open;
    update();
  };
  el('bodyOnly').onclick=()=>{state.bodyOnly=true;update();};
  el('dressed').onclick=()=>{state.bodyOnly=false;update();};
  el('tryOn').onclick=()=>{
    const invalid=el('personal').querySelector(':invalid');
    if(invalid){invalid.focus();return;}
    el('personal').open=false;
    el('personal').querySelector('summary').focus({preventScroll:true});
  };
  el('resetBody').onclick=()=>{
    for(const [id,c] of Object.entries(characters))profiles[id]=c.projection;
    Object.assign(state,{gender:'woman',projection:profiles.woman});
    syncProfile();
    Object.assign(state,{height:172,index:1,other:null,tone:'#bc8260'});
    el('height').value=172;el('height').removeAttribute('aria-invalid');el('h-error').hidden=true;
    setPreset(1);
  };
}
