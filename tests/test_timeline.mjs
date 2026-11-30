import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationClip, NumberKeyframeTrack, Mesh, BufferGeometry, Float32BufferAttribute} from 'three';
import {ProductTimeline, zipperSegment} from '../web/timeline.mjs';

function fixture() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([0,0,0,1,0,0,0,1,0], 3));
  geometry.morphAttributes.position = [new Float32BufferAttribute([0,0,1,1,0,1,0,1,1], 3)];
  const mesh = new Mesh(geometry);
  const clip = new AnimationClip('Controlled product', 10, [
    new NumberKeyframeTrack('.morphTargetInfluences[0]', [0,5,10], [0,1,0]),
  ]);
  return {mesh, timeline:new ProductTimeline(mesh,[clip])};
}

test('scrubbing drives actual Three.js morphs after reaching either endpoint', () => {
  const {mesh,timeline} = fixture();
  for (const [time,weight] of [[10,0],[5,1],[0,0],[2.5,.5],[10,0],[7.5,.5]]) {
    timeline.seek(time);
    assert.ok(Math.abs(mesh.morphTargetInfluences[0]-weight)<1e-9);
  }
  timeline.dispose();
});
test('forward, reverse, stop and repeated playback remain deterministic', () => {
  const {mesh,timeline} = fixture();
  for(let repeat=0;repeat<3;repeat++) {
    timeline.seek(0); timeline.play(); timeline.tick(5);
    assert.equal(mesh.morphTargetInfluences[0],1);
    timeline.pause(); timeline.tick(1); assert.equal(timeline.time,5);
    timeline.play(); timeline.tick(9); assert.equal(timeline.time,10); assert.equal(timeline.playing,false);
    timeline.play(-1); timeline.tick(5); assert.equal(mesh.morphTargetInfluences[0],1);
    timeline.tick(9); assert.equal(timeline.time,0); assert.equal(timeline.playing,false);
  }
  timeline.dispose();
});
test('invalid animation and times fail explicitly', () => {
  const {mesh,timeline}=fixture();
  assert.throws(()=>new ProductTimeline(mesh,[]),/Missing/);
  assert.throws(()=>timeline.seek(NaN),/Invalid/);
  assert.throws(()=>timeline.tick(-1),/Invalid/);
  assert.throws(()=>timeline.play(0),/Invalid/);
  timeline.seek(-2); assert.equal(timeline.time,0);
  timeline.seek(12); assert.equal(timeline.time,10);
  timeline.dispose();
});

test('a mode button stops exactly at the selected mode when approached from either side', () => {
  const {timeline} = fixture();
  timeline.play(1, 6);
  timeline.tick(8);
  assert.equal(timeline.time, 6);
  assert.equal(timeline.playing, false);
  timeline.seek(10);
  timeline.play(-1, 6);
  timeline.tick(8);
  assert.equal(timeline.time, 6);
  assert.equal(timeline.playing, false);
  assert.equal(zipperSegment(345/24), null);
  timeline.dispose();
});

test('zipper slider stays within the stationary long and parka lengths', () => {
  const long = {closed: 1/24, open: 49/24};
  const parka = {closed: 265/24, open: 217/24};
  for (const frame of [0, 1, 25, 49, 61]) assert.deepEqual(zipperSegment(frame/24), long);
  for (const frame of [62, 157, 204]) assert.equal(zipperSegment(frame/24), null);
  for (const frame of [205, 217, 241, 265, 273]) assert.deepEqual(zipperSegment(frame/24), parka);
});
