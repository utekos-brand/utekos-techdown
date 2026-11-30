import test from 'node:test';
import assert from 'node:assert/strict';
import {transitions} from '../web/mode-guide.mjs';

test('the visitor controls the opening, lift, drawcord and closure in order',()=>{
  assert.deepEqual(transitions[0].steps.map(s=>s.part),['zip','hem','bottom','zip']);
  assert.deepEqual(transitions[1].steps.map(s=>s.front),[undefined,[1,1],[1,0]]);
  for (const {steps} of transitions) for (const {from,to,direction} of steps) {
    for (const f of [from,to]) assert.ok(Number.isInteger(f) && f>=0 && f<=345);
    assert.ok(['up','down','left','right'].includes(direction));
  }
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
