import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NEXT, addRoutes} from '../web/next-choices.mjs';

const names=['Langform → parkas','Parkas → jakke','Jakke → langform','Oppjustert','Stram livet i langform','Parkas → langform','Oppjustert → langform'];
const routes=()=>addRoutes(names.map((name,index)=>({index,route:{name,steps:[{part:'a'},{part:'b'},{part:'c'}]}})));

test('hver pil på plagget fører til en rute som finnes, og aldri til en tilstand uten vei videre',()=>{
  const source=fs.readFileSync(new URL('../scripts/patch_guide_release.mjs',import.meta.url),'utf8');
  const all=new Map(routes().map(r=>[r.route.name,r]));
  for (const [state,choices] of Object.entries(NEXT)) {
    assert.ok(choices.length,'blindvei i '+state);
    for (const {route,length,to} of choices) {
      // «Still lengden» og de ferdige lengdene i egen lengde er ikke ruter: de prøves under.
      if (length) continue;
      if (to) {assert.ok(NEXT[to],'ferdig lengde uten vei videre: '+to);continue;}
      assert.ok(all.has(route),route);
      const end=source.match(new RegExp(`'${route}':\\{rest:\\[(\\d+),(\\d+)\\]`));
      assert.ok(end,'mangler hvilebilder for '+route);
      assert.ok(NEXT[end[2]],route+' ender uten vei videre');
    }
  }
});
test('de to nye rutene får egne numre og riktig retning',()=>{
  const all=routes();
  assert.deepEqual(all.map(r=>r.index),all.map((_,i)=>i));
  assert.equal(all.at(-1).route.steps[0].direction,'right');
});
test('lengden kan stilles fra langform, parkas og jakke, og fra egen lengde kommer man til alle tre ferdige',()=>{
  for (const state of [1,346,400,273,345]) assert.equal(NEXT[state].filter(c=>c.length).length,1,'mangler lengdesirkel i '+state);
  for (const state of [520,392]) assert.equal(NEXT[state].some(c=>c.length),false);
  assert.equal(NEXT.fri.filter(c=>c.length).length,1);
  assert.deepEqual(NEXT.fri.filter(c=>c.to).map(c=>c.to).sort((a,b)=>a-b),[1,273,345]);
});
