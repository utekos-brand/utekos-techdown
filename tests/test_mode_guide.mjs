import test from 'node:test';
import assert from 'node:assert/strict';
import {transitions, available} from '../web/mode-guide.mjs';

test('the visitor controls the opening, lift, drawcord and closure in order',()=>{
  assert.deepEqual(transitions[0].steps.map(s=>s.part),['zip','hem','bottom','zip']);
  assert.deepEqual(transitions[1].steps.map(s=>s.front),[undefined,[1,1],[1,0]]);
  for (const {steps} of transitions) for (const {from,to,direction} of steps) {
    // Each step stays inside one segment: the transformation (0–345) or raised mode (400–520).
    const transform=[from,to].every(f=>Number.isInteger(f) && f>=0 && f<=345);
    const raised=[from,to].every(f=>Number.isInteger(f) && f>=400 && f<=520);
    assert.ok(transform || raised, `${from}–${to}`);
    assert.ok(['up','down','left','right'].includes(direction));
  }
});

test('raised mode: one hand holds the cord lock while the other lifts and pulls the cord, and it reverses back to long form',()=>{
  const raised=transitions.find(r=>r.name==='Oppjustert'), back=transitions.find(r=>r.name==='Oppjustert → langform');
  assert.deepEqual(raised.steps.map(s=>[s.part,s.from,s.to]),[['raise',400,452],['cord',452,520]]);
  assert.deepEqual(back.steps.map(s=>[s.part,s.from,s.to]),[['cord',520,452],['raise',452,400]]);
  assert.ok(raised.steps.every(s=>s.part!=='waist' && s.part!=='back'), 'no illustrated waist or back gathering');
});

test('raised routes are offered only when the model carries frames 400–520',()=>{
  const names=d=>available(d).map(r=>r.route.name);
  assert.ok(!names(345/24).includes('Oppjustert'));
  assert.ok(names(345/24).includes('Stram livet i langform'));
  assert.ok(names(520/24).includes('Oppjustert') && names(520/24).includes('Oppjustert → langform'));
  assert.deepEqual(available(520/24).map(r=>r.index),transitions.map((_,i)=>i));
});

test('with the mannequin model the waist is tightened by real animation, otherwise illustrated at rest',()=>{
  const waist=d=>available(d).find(r=>r.route.name==='Stram livet i langform').route.steps.map(s=>[s.part,s.from,s.to]);
  assert.deepEqual(waist(345/24),[['waist',0,0]]);
  assert.deepEqual(waist(520/24),[['waist',346,392]]);
});

import {BufferGeometry, Float32BufferAttribute, Group, Mesh, VectorKeyframeTrack, AnimationClip, NumberKeyframeTrack} from 'three';
import {ProductTimeline} from '../web/timeline.mjs';
import {createGripPose} from '../web/grip-pose.mjs';

test('deeper folding preserves an open panel and restores native animation when released',()=>{
  const model=new Group(), geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute([0,0,0],3));
  geo.morphAttributes.position=[new Float32BufferAttribute([0,0,.2],3),new Float32BufferAttribute([0,.2,0],3)];
  geo.morphTargetsRelative=true;
  const mesh=new Mesh(geo);mesh.name='cloth';model.add(mesh);
  const pull=new Group();pull.name='pull';pull.userData.source_object='Rubber zipper pull 1';model.add(pull);
  const times=[0,217/24,265/24,273/24,345/24];
  const clip=new AnimationClip('Liten',345/24,[
    new NumberKeyframeTrack('cloth.morphTargetInfluences',times,[0,0, 1,0, 0,0, 0,0, 0,1]),
    new VectorKeyframeTrack('pull.position',times,[0,1,0, 0,0,0, 0,1,0, 0,1,0, 0,1,0])
  ]);
  const timeline=new ProductTimeline(model,[clip]), pose=createGripPose(model,timeline);
  for (const f of [1,.5,1,0]) {
    pose.set(345,f);
    assert(Math.abs(mesh.morphTargetInfluences[0]-f)<1e-5);
    assert(Math.abs(mesh.morphTargetInfluences[1]-1)<1e-5);
    assert(Math.abs(pull.position.y-(1-f))<1e-5);
  }
  pose.set(345,1);pose.clear();timeline.seek(0);
  assert.deepEqual(mesh.morphTargetInfluences,[0,0]);
  assert.equal(pull.position.y,1);
});

test('a model with the mannequin opens, folds and closes natively from parka to jacket',()=>{
  const route=name=>available(520/24).find(r=>r.route.name===name).route.steps;
  assert.deepEqual(route('Parkas → jakke').map(s=>[s.part,s.from,s.to,s.front]),
    [['zip',281,297,undefined],['fold',303,323,undefined],['zip',327,345,undefined]]);
  assert.deepEqual(route('Jakke → langform').slice(0,2).map(s=>[s.part,s.from,s.to,s.front]),
    [['zip',345,327,undefined],['fold',323,303,undefined]]);
  // Uten mannekeng åpnes fronten ved siden av tidslinjen, som før.
  assert.deepEqual(available(345/24).find(r=>r.route.name==='Parkas → jakke').route.steps.map(s=>s.front),[undefined,[1,1],[1,0]]);
});

test('every guide step has a short callout text for its dashed line', async () => {
  const {transitions, calloutText} = await import('../web/mode-guide.mjs');
  for (const route of transitions) for (const step of route.steps) {
    const text = calloutText(step);
    assert.ok(typeof text === 'string' && text.length > 3 && text.length <= 14 && !text.includes('·'), `${route.name}: ${step.part}/${step.direction} → ${text}`);
  }
  assert.equal(calloutText({part:'zip',direction:'down'}), 'Dra ned');
});

test('callout line leaves the garment toward the side with room, and gives up when nothing fits', async () => {
  const {calloutLayout} = await import('../web/mode-guide.mjs');
  const base = {radius:24, boxLeft:300, boxRight:500, stageWidth:1000, labelWidth:180};
  const right = calloutLayout({...base, gripX:440});
  assert.equal(right.side, 'right');
  assert.equal(right.x1, 464);
  assert.equal(right.x2, 528, 'ends 28 px outside the garment');
  const left = calloutLayout({...base, gripX:700, boxLeft:560, boxRight:760});
  assert.equal(left.side, 'left');
  assert.ok(left.x2 <= 560 - 28 && left.x2 >= 180 + 10);
  const clamped = calloutLayout({...base, gripX:400, boxRight:950});
  assert.equal(clamped.x2, 1000 - 180 - 10, 'label stays inside the stage');
  assert.equal(calloutLayout({...base, gripX:180, boxLeft:0, boxRight:360, stageWidth:360}), null);
});

test('the route picker groups every available route with a title and a summary for the accordion', async () => {
  const {routeCards, ROUTE_INFO} = await import('../web/route-picker.mjs');
  for (const duration of [273/24, 345/24, 520/24]) {
    const routes = available(duration);
    const cards = routeCards(routes);
    const values = cards.flatMap(g => g.items.map(i => i.value)).sort((a, b) => a - b);
    assert.deepEqual(values, routes.map((_, i) => i), 'every route appears exactly once');
    for (const g of cards) for (const item of g.items) {
      assert.ok(ROUTE_INFO[item.name], `copy for ${item.name}`);
      assert.ok(item.title && item.summary);
      assert.ok(!/cm|grep/.test(item.title), 'no lengths or grip counts in the titles');
    }
  }
  assert.deepEqual(routeCards(available(520/24)).map(g => g.label), ['Bytt lengde', 'Juster i langform']);
});

test('on a narrow stage the callout falls back to a short line beside the grip', async () => {
  const {calloutLayout} = await import('../web/mode-guide.mjs');
  // tekst på to linjer (112 px) får plass på vanlig vis ved siden av plagget
  assert.ok(calloutLayout({gripX:210, radius:24, boxLeft:110, boxRight:262, stageWidth:375, labelWidth:112}));
  // ingen side har 36 px linje: kort linje mot siden med mest plass, teksten innenfor scenen
  const narrow = calloutLayout({gripX:190, radius:24, boxLeft:100, boxRight:280, stageWidth:375, labelWidth:150});
  assert.deepEqual(narrow, {side:'left', x1:166, x2:160});
});

test('route results name the mode without lengths in centimetres', () => {
  for (const r of transitions) assert.ok(!/\d\s*cm/.test(r.result), r.result);
});
