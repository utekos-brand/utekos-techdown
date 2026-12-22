import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {publishedRoutes} from '../scripts/published_motion.mjs';
import {Vector3} from 'three';
import {armSwing, smoothSwing, filmAt, filmFrames, filmParts, filmTimes, LEAD} from '../web/mode-film.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const routes=publishedRoutes(read('site/index.html'));
const film=name=>filmParts(routes.find(r=>r.name===name).steps);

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
  const expected=available(520/24).map(({route:{name,result,steps}})=>({name,result,
    steps:steps.map(({part,direction,from,to})=>({part,direction,from,to}))}));
  assert.deepEqual(publishedRoutes(outputFiles[0].text),expected);
});
test('hver modusendring går fra hvilestilling til hvilestilling og dekker alle stegene',()=>{
  const ends={'Langform → parkas':[1,273],'Parkas → jakke':[273,345],'Jakke → langform':[345,1],'Parkas → langform':[273,1],
    'Oppjustert':[400,520],'Oppjustert → langform':[520,400],'Stram livet i langform':[346,392]};
  assert.deepEqual(routes.map(r=>r.name).sort(),Object.keys(ends).sort());
  for (const [name,[from,to]] of Object.entries(ends)) {
    const parts=film(name);
    assert.deepEqual([parts[0].from,parts.at(-1).to],[from,to],name);
    parts.slice(1).forEach((p,i)=>assert.equal(p.from,parts[i].to,name));
    for (const s of routes.find(r=>r.name===name).steps.filter(s=>!(s.part==='fold' && s.direction==='down')))
      assert.ok(parts.some(p=>!p.blend && Math.min(p.from,p.to)<=Math.max(1,Math.min(s.from,s.to)) && Math.max(p.from,p.to)>=Math.max(s.from,s.to)),name);
  }
});
test('bevegelsen går aldri fortere enn klippet, og roligere der hendene flytter seg langt',()=>{
  const {frames,steps}=filmFrames(film('Oppjustert'));
  const still=filmTimes(steps,steps.map(()=>0)), fast=filmTimes(steps,steps.map((_,i)=>i===60?.17:0));
  assert.equal(frames.length,still.length);
  still.slice(1).forEach((t,i)=>assert.ok(t-still[i]>=1/24-1e-9));
  assert.ok(fast[61]-fast[60]>=.17/.85-1e-9);
  const f={frames,times:still}, frame=t=>{const {part,u}=filmAt(f,t);return part.from+(part.to-part.from)*u;};
  assert.equal(frame(0),400);assert.equal(frame(LEAD),400);assert.equal(frame(99),520);
  for (let t=0,last=0;t<8;t+=.01) {assert.ok(frame(t)>=last);last=frame(t);}
});
test('jakke til langform lukker ikke fronten underveis',()=>{
  assert.deepEqual(film('Jakke → langform').map(p=>[p.from,p.to,!!p.blend]),[[345,303,false],[303,217,true],[217,1,false]]);
});

test('armen svinges fram bare når fingrene ellers ville gått gjennom fronten',()=>{
  const shoulder=new Vector3(-.17,1.6,0);
  assert.equal(armSwing(shoulder,[new Vector3(-.1,1.7,.25)]),0);
  assert.equal(armSwing(shoulder,[new Vector3(-.3,1.1,0)]),0);
  const hand=new Vector3(-.1,1.1,.02), angle=armSwing(shoulder,[hand]);
  assert.ok(angle>.2 && angle<.5,String(angle));
  assert.ok(hand.z*Math.cos(angle)-(hand.y-1.6)*Math.sin(angle)>.17);
});

test('svingen jevnes ut uten å bli mindre på det verste, og hvilestillingen er urørt',()=>{
  const list=Array.from({length:21},(_,i)=>i===10?.3:0), smooth=smoothSwing(list);
  assert.equal(smooth[0],0);assert.equal(smooth.at(-1),0);
  assert.ok(Math.abs(smooth[10]-.3)<1e-9);
  smooth.slice(1).forEach((v,i)=>assert.ok(Math.abs(v-smooth[i])<.12));
});
