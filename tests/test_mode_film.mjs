import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {checkPlayable, flowOf, FLOW, publishedRoutes} from '../scripts/published_motion.mjs';
import {addRoutes, NEXT} from '../web/next-choices.mjs';
import {ease, filmAt, filmLength, filmParts, LEAD} from '../web/mode-film.mjs';
import {CALM} from '../web/cord-release.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const page=read('site/index.html'), routes=publishedRoutes(page), route=name=>routes.find(r=>r.name===name);
const kinds=name=>filmParts(route(name)).map(p=>p.kind==='step'?p.step.part:p.kind);

test('studioet er bygget med modusendringene som ligger på forsiden nå',()=>{
  const studio=read('site/studio/studio.js');
  const steps=[...studio.matchAll(/part:"\w+",direction:"\w+",from:(\d+),to:(\d+)/g)].map(m=>[+m[1],+m[2]]);
  assert.deepEqual(steps,routes.flatMap(r=>r.steps.map(s=>[s.from,s.to])));
  const model=/liten-[0-9a-f]+\.bin/;
  assert.equal(studio.match(model)[0],read('site/index.html').match(model)[0]);
});
test('stegene kan også leses fra en forside som er bygget fra kildekoden i repoet',async()=>{
  const {build}=await import('esbuild');
  const {available}=await import('../web/mode-guide.mjs');
  const {outputFiles}=await build({entryPoints:[new URL('../web/mode-guide.mjs',import.meta.url).pathname],bundle:true,minify:true,
    external:['three'],format:'esm',write:false,logLevel:'silent'});
  const parts=list=>list.map(({name,steps})=>[name,steps.map(s=>s.part+' '+s.direction)]);
  assert.deepEqual(parts(publishedRoutes(outputFiles[0].text)),parts(addRoutes(available(520/24)).map(r=>r.route)));
});
test('studioet spiller den samme håndføringen som forsiden, og byggingen stopper når den endres der',()=>{
  assert.equal(flowOf(page),FLOW);
  checkPlayable(page);
  assert.throws(()=>checkPlayable(page.replace('function putDown(){','function putDown(){let changed=1;')),/Overgangene på forsiden er endret/);
  assert.throws(()=>checkPlayable(page.replace('var makeCordRelease=','var makeCordRelease=0,')),/cord-release/);
});
test('hver modusendring går fra hvilestilling til hvilestilling, og filmen dekker alle valgene på plagget',()=>{
  const ends={'Langform → parkas':[1,273],'Parkas → jakke':[273,345],'Jakke → langform':[345,1],'Parkas → langform':[273,1],
    'Jakke → parkas':[345,273],'Oppjustert':[400,520],'Oppjustert → langform':[520,400],
    'Stram livet i langform':[346,392],'Slakk livet i langform':[392,346]};
  assert.deepEqual(Object.fromEntries(routes.map(r=>[r.name,r.rest])),ends);
  // Lengdesirkelen og de ferdige lengdene i egen lengde er ikke modusendringer, og har ingen film.
  for (const {route:name} of Object.values(NEXT).flat().filter(c=>c.route)) assert.ok(route(name),name);
  const studio=read('web/studio/studio.js');
  for (const name of Object.keys(ends)) assert.ok(studio.includes(`'${name}'`),name+' kan velges i studioet');
});
test('snorløkken legges ned og hentes opp med hånden, aldri med klippet mellom bilde 205 og 217',()=>{
  assert.deepEqual(kinds('Langform → parkas'),['enter','zip','glide','hem','glide','bottom','putDown','zip','leave']);
  assert.deepEqual(kinds('Parkas → langform'),['enter','zip','pickUp','bottom','glide','hem','glide','zip','leave']);
  assert.deepEqual(kinds('Jakke → langform'),['enter','zip','travel','fold','unfold','pickUp','bottom','glide','hem','glide','zip','leave']);
  assert.deepEqual(kinds('Parkas → jakke'),['enter','zip','travel','fold','travel','zip','leave']);
  const ms=(name,kind)=>filmParts(route(name)).find(p=>p.kind===kind).ms;
  assert.equal(ms('Langform → parkas','putDown'),CALM.end*1000);
  // Løkken hentes ut med den samme bevegelsen baklengs, litt raskere enn den legges ned.
  assert.equal(ms('Parkas → langform','pickUp'),CALM.end*850);
  // Fra jakke går hendene rett fra nederkanten til snoren (prosjekteier 28. desember 2026), uten veien ut til fronten.
  assert.equal(ms('Jakke → langform','pickUp'),CALM.lift[1]*850);
  assert.ok(CALM.lift[1]<CALM.leave[1] && CALM.rise>0 && CALM.rise<1);
});
test('løkken senkes ned i bretten før fingrene slipper, og hånden går først etterpå',()=>{
  const {carry,lower,open,drop,lift,leave,end}=CALM;
  assert.ok(carry[0]<lower[0] && lower[0]<carry[1] && carry[1]<lower[1]);
  assert.ok(lower[1]<=open[0] && open[0]<drop && drop<open[1]);
  assert.ok(drop<lift[0] && lift[0]<leave[0] && leave[1]===end);
  // Senkingen tar over ett sekund: målt 27. desember 2026 falt enden 26 cm på sju bilder da hånden slapp ved kanten.
  assert.ok(lower[1]-lower[0]>=1.2);
});
test('hvert tidspunkt i filmen har én plass, med ro først og sist',()=>{
  for (const r of routes) {
    const parts=filmParts(r), length=filmLength(r);
    assert.deepEqual(filmAt(parts,0),{part:parts[0],k:0});
    assert.equal(filmAt(parts,LEAD).k,0);
    assert.deepEqual(filmAt(parts,length),{part:parts.at(-1),k:1});
    let last=0;
    for (let t=0;t<=length;t+=.02) {const {part,k}=filmAt(parts,t), at=parts.indexOf(part)+k;assert.ok(at>=last && k>=0 && k<=1);last=at;}
  }
  assert.equal(ease(0),0);assert.equal(ease(1),1);assert.equal(ease(.5),.5);assert.equal(ease(.2,.45,1),0);
});
