import {drape} from './drape.mjs';

// A2 at the completely slack drawcord, owner measurements 2026-11-28.
const drawcord={liten:115,middels:119,stor:123,storre:136};
const definitions = [
  ['liten','Liten',155,165,'46944403849464'],
  ['middels','Middels',165,175,'46944403882232'],
  ['stor','Stor',175,185,'46944403915000'],
  ['storre','Større',185,Infinity,'48249962135800'],
];
export function sizeTable(source) {
  return definitions.map(([code,name,min,max,variant])=>{
    const {plaggmaal_cm:m, muffehoyde_langs_som_cm:muff, fyll_g:fill}=source[code];
    const values={width:m.A1*2, cord:drawcord[code], arm:m.A3, full:m.A5, parka:m.A6, hood:m.B5, bottom:m.B9*2, muff, fill};
    if(Object.values(values).some(n=>!Number.isFinite(n)||n<=0)) throw Error('Mangler mål for '+name);
    // Større shares Stor's muff. Only the seam height is measured in this pair.
    const muffWidth=(code==='storre'?source.stor.plaggmaal_cm.A1:m.A1)*2;
    return {code,name,min,max,muffWidth,guide:Number.isFinite(max)?min+'–'+max:min+'+',...values,
      link:'https://utekos.no/produkter/utekos-techdown?variant='+variant};
  });
}
export function guide(height) {
  return definitions.flatMap(([, ,min,max],i)=>height>=min&&height<=max?[i]:[]);
}
// Start with the height guide. Move up only if an actual measurement
// reaches the estimated garment circumference. Never invent a larger shell.
export function suggestedSize(sizes,state){
  const first=guide(state.height).at(-1);
  if(first===undefined)return null;
  const index=sizes.findIndex((size,i)=>i>=first&&drape(size,state).every(r=>r.ease>0));
  return {index:index<0?sizes.length-1:index,limited:index<0};
}
export function pairedSize(index,height) {
  if (index===0) return 1;
  if (index===3) return 2;
  return height < definitions[index][2]+5?index-1:index+1;
}
export function validNumber(value,min,max) {
  if(value===''||!Number.isFinite(Number(value)))return false;
  return Number(value)>=min && Number(value)<=max;
}
export function closestWidths(sizes,width) {
  if(!validNumber(width,25,120)||!Number.isInteger(Number(width)*2))return [];
  const distances=sizes.map(s=>Math.abs(s.width-Number(width)));
  const best=Math.min(...distances);
  return sizes.filter((_,index)=>distances[index]===best);
}
export function difference(delta) {
  return delta===0?'Lik bredde':(Math.abs(delta).toLocaleString('nb-NO')+' cm '+(delta>0?'bredere':'smalere'));
}
