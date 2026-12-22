import test from 'node:test';
import assert from 'node:assert/strict';
import {walkTime} from '../web/studio/walk.js';

const D = 212 / 24; // «Oppjustert og gå»: løft, fire skritt og stillstand

test('a short clip skips the start of the lift so the four steps are always in it', () => {
  assert.equal(walkTime(0, 6, D), D - 6);
  assert.equal(walkTime(6, 6, D), D);
  // Gangen (fra bilde 122) ligger inne i klippet.
  assert.ok(walkTime(0, 6, D) < 122 / 24);
});

test('a long clip holds still before and after the motion', () => {
  const total = 16, pad = (total - D) / 2;
  assert.equal(walkTime(0, total, D), 0);
  assert.equal(walkTime(pad, total, D), 0);
  assert.equal(walkTime(total, total, D), D);
  assert.ok(Math.abs(walkTime(total / 2, total, D) - D / 2) < 1e-9);
});

test('a clip as long as the motion plays it in real time', () => {
  for (const t of [0, 1, 4.4, D]) assert.ok(Math.abs(walkTime(t, D, D) - t) < 1e-9);
});
