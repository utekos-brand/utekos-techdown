import test from 'node:test';
import assert from 'node:assert/strict';
import {attachDrag, wrapAngle} from '../web/studio/drag.js';

function setup(options = {}) {
  const stage = new EventTarget(), slider = {value: '-12'}, calls = {turn: 0, hold: []};
  Object.assign(stage, {clientWidth: 720, dataset: {}, setPointerCapture() {}});
  attachDrag(stage, slider, {onTurn: () => calls.turn++, onHold: v => calls.hold.push(v), ...options});
  const send = (type, clientX = 0, extra = {}) =>
    stage.dispatchEvent(Object.assign(new Event(type), {pointerId: 1, isPrimary: true, button: 0, clientX, ...extra}));
  return {stage, slider, calls, send};
}

test('vinkelen holder seg i området til Startvinkel', () => {
  assert.deepEqual([0, 179, 180, 181, -180, -181, 540, -900].map(wrapAngle), [0, 179, -180, -179, -180, 179, -180, -180]);
});

test('vannrett drag dreier plagget, og slipp stopper dreiingen', () => {
  const {stage, slider, calls, send} = setup();
  send('pointermove', 50);
  assert.equal(slider.value, '-12');
  send('pointerdown', 100); send('pointermove', 280);
  assert.equal(slider.value, 78);
  assert.ok('turning' in stage.dataset);
  send('pointerup', 280); send('lostpointercapture', 280); send('pointermove', 400);
  assert.equal(slider.value, 78);
  assert.deepEqual(calls, {turn: 1, hold: [true, false]});
});

test('finger nummer to og høyre musknapp dreier ikke', () => {
  const {slider, send} = setup();
  send('pointerdown', 0, {button: 2}); send('pointermove', 100);
  assert.equal(slider.value, '-12');
  send('pointerdown', 0);
  send('pointerdown', 300, {pointerId: 2, isPrimary: false}); send('pointermove', 500, {pointerId: 2, isPrimary: false});
  assert.equal(slider.value, '-12');
});

test('når siden ruller, slipper plagget', () => {
  const {slider, calls, send} = setup();
  send('pointerdown', 0); send('pointercancel'); send('pointermove', 100);
  assert.equal(slider.value, '-12');
  assert.deepEqual(calls.hold, [true, false]);
});

test('ingen dreiing under opptak eller detaljfilm', () => {
  const {slider, send} = setup({enabled: () => false});
  send('pointerdown', 0); send('pointermove', 100);
  assert.equal(slider.value, '-12');
});
