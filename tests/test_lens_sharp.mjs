import test from 'node:test';
import assert from 'node:assert/strict';
import {supersample, SUPERSAMPLE, MAX_SIDE} from '../web/studio/lens.js';

test('film frames are supersampled twice, capped for UHD', () => {
  assert.equal(supersample(1920, 1080), SUPERSAMPLE);
  assert.equal(supersample(1080, 1920), SUPERSAMPLE);
  assert.equal(supersample(1080, 1080), SUPERSAMPLE);
  assert.ok(supersample(3840, 2160) >= 1);
  assert.ok(3840 * supersample(3840, 2160) <= MAX_SIDE);
});

test('touch screens get a lighter supersample', async () => {
  const {TOUCH_SUPERSAMPLE} = await import('../web/studio/lens.js');
  assert.equal(supersample(1080, 1920, TOUCH_SUPERSAMPLE), TOUCH_SUPERSAMPLE);
  assert.ok(TOUCH_SUPERSAMPLE < SUPERSAMPLE);
});
