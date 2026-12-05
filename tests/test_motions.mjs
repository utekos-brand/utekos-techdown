import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationClip, Box3, Vector3, VectorKeyframeTrack, Object3D} from 'three';
import {ProductTimeline} from '../web/timeline.mjs';
import {validateMotions, motionStep, motionDuration, motionBounds, createFloor} from '../web/motions.mjs';

const valid = () => ({id: 'oppjustert-gange', label: 'Oppjustert og gå', url: 'oppjustert-gange-0123456789ab.bin',
  frames: 212, floorY: .3826, steps: [[1, 'Langform'], [5, 'Griper i sidene'], [122, 'Går fire skritt'], [194, 'Står oppjustert']]});

test('motion manifest accepts the built entry and copies it', () => {
  const entry = valid();
  const [copy] = validateMotions([entry]);
  assert.deepEqual(copy, entry);
  assert.notEqual(copy.steps, entry.steps);
  assert.deepEqual(validateMotions([]), []);
});

test('motion manifest rejects unsafe or inconsistent entries', () => {
  for (const change of [
    {id: '../x'}, {id: 'Oppjustert'}, {label: ' '}, {url: 'other-0123456789ab.bin'}, {url: 'oppjustert-gange.glb'},
    {url: 'https://example.com/oppjustert-gange-0123456789ab.bin'}, {frames: 1}, {frames: 2.5}, {floorY: NaN},
    {steps: []}, {steps: [[2, 'Sent']]}, {steps: [[1, 'A'], [1, 'B']]}, {steps: [[1, 'A'], [300, 'Etter slutt']]},
    {steps: [[1, '']]},
  ]) assert.throws(() => validateMotions([{...valid(), ...change}]), undefined, JSON.stringify(change));
  assert.throws(() => validateMotions([valid(), valid()]), /Invalid motion id/);
  assert.throws(() => validateMotions({}), /must be a list/);
});

test('step labels follow exported frame times (frame f at f/24 s)', () => {
  const {steps} = valid();
  assert.equal(motionStep(steps, 0), 'Langform');
  assert.equal(motionStep(steps, 4 / 24), 'Langform');
  assert.equal(motionStep(steps, 5 / 24), 'Griper i sidene');
  assert.equal(motionStep(steps, 121.99 / 24), 'Griper i sidene');
  assert.equal(motionStep(steps, 122 / 24), 'Går fire skritt');
  assert.equal(motionStep(steps, 212 / 24), 'Står oppjustert');
  assert.equal(motionDuration(valid()), 212 / 24);
});

test('bounds cover the whole walk and leave the playhead where it was', () => {
  const node = new Object3D();
  const clip = new AnimationClip('walk', 2, [new VectorKeyframeTrack('.position', [0, 2], [0, 0, 0, 0, 0, 1.4])]);
  const timeline = new ProductTimeline(node, [clip]);
  timeline.seek(.5);
  const bounds = motionBounds(timeline, () => new Box3(node.position.clone(), node.position.clone().add(new Vector3(.4, 1.6, .3))));
  assert.ok(Math.abs(bounds.min.z) < 1e-6 && Math.abs(bounds.max.z - 1.7) < 1e-6, JSON.stringify(bounds));
  assert.equal(timeline.time, .5);
  timeline.dispose();
});

test('floor lies flat at the soles, centred under the walk and wider than it', () => {
  const calls = [];
  const context = {createRadialGradient: () => ({addColorStop: (...a) => calls.push(a)}), fillRect: () => {}, set fillStyle(v) {}};
  const canvas = {getContext: () => context};
  const box = new Box3(new Vector3(-.3, .38, -.2), new Vector3(.3, 2, 1.5));
  const floor = createFloor(.3826, box, () => canvas);
  assert.ok(Math.abs(floor.position.y - .3821) < 1e-9);
  assert.ok(Math.abs(floor.position.z - .65) < 1e-9 && Math.abs(floor.position.x) < 1e-9);
  assert.ok(Math.abs(floor.rotation.x + Math.PI / 2) < 1e-12);
  assert.ok(floor.geometry.parameters.radius >= 1.7 / 2 + .6 - 1e-9);
  assert.equal(floor.material.depthWrite, false);
  assert.equal(calls.at(-1)[1], 'rgba(240,238,233,0)', 'edge fades into the page background');
  floor.geometry.dispose(); floor.material.map.dispose(); floor.material.dispose();
});
