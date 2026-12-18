import test from 'node:test';
import assert from 'node:assert/strict';
import {fitMeasurements,minimums,preset} from '../web/fittingroom/body.mjs';

test('The adult rig has a rising lower bound on each dimension, with no change to valid measurements',()=>{
  const custom=Object.freeze({chest:105,waist:91,hips:114});
  const narrow=Object.freeze({chest:78,waist:62,hips:82});
  for(let height=155;height<=210;height++){
    const min=minimums(height);
    const applied=fitMeasurements(narrow,height);
    for(const key of Object.keys(min)){
      assert.ok(applied[key]>=min[key]);
      assert.ok(min[key]>=minimums(height-1)[key]);
      assert.ok(Number.isInteger(min[key]));
    }
    assert.deepEqual(fitMeasurements(custom,height),custom);
    assert.deepEqual(fitMeasurements(applied,height),applied);
  }
  assert.deepEqual(fitMeasurements(narrow,210),{chest:103,waist:83,hips:108});
  assert.deepEqual(fitMeasurements(narrow,157),narrow);
  assert.deepEqual(fitMeasurements(preset(1),172),preset(1));
});
