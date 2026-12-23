import test from 'node:test';
import assert from 'node:assert/strict';
import {activeMorphs, prepareGpu, MORPH_SLOTS} from '../web/gpu-start.mjs';

test('aktive formnøkler pakkes med riktig nummer og vekt, uten rester fra forrige del', () => {
  activeMorphs([.5, .5, .5]);
  const {weights, indices} = activeMorphs([0, 0, -.25, 0, 1]);
  assert.deepEqual([...weights.slice(0, 3)], [-.25, 1, 0]);
  assert.deepEqual([...indices.slice(0, 2)], [2, 4]);
});

test('de tyngste nøklene beholdes når det er flere enn det er plass til', () => {
  const influences = Array.from({length: MORPH_SLOTS + 3}, (_, i) => i < 3 ? .01 : 1);
  const {weights, indices} = activeMorphs(influences);
  assert.ok(weights.every(weight => weight === 1));
  assert.deepEqual([...indices].sort((a, b) => a - b), Array.from({length: MORPH_SLOTS}, (_, i) => i + 3));
});

test('klargjøringen venter på programmene og gir tilbake tegningen, også ved feil', async () => {
  let checks = 0, compiled = 0, drawn = 0;
  const render = () => { drawn++; };
  const renderer = {render, compile() { compiled++; }, info: {programs: [{isReady: () => ++checks > 2}]}};
  await prepareGpu(renderer, () => renderer.render());
  assert.deepEqual([compiled, drawn, checks > 2, renderer.render === render], [1, 0, true, true]);
  await assert.rejects(prepareGpu(renderer, () => { throw new Error('nei'); }));
  assert.equal(renderer.render, render);
});
