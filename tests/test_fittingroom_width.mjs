import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measurements,preset,scaleBody,torso} from '../web/fittingroom/body.mjs';
import {drape} from '../web/fittingroom/drape.mjs';
import {sizeTable} from '../web/fittingroom/fit.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const sizes=sizeTable(read(read('product.json').size_specification).storrelser);

test('Overall width uses the most recent custom proportions without rounding drift',()=>{
  const body=Object.freeze({chest:91,waist:71,hips:102});
  assert.deepEqual(scaleBody(body,118),{chest:105,waist:82,hips:118});
  for(const anchor of [body,preset(1),preset(.88),preset(1.12),{chest:155,waist:54,hips:90}]){
    for(let hips=70;hips<=165;hips++){
      const scaled=scaleBody(anchor,hips);
      assert.equal(scaled.hips,hips);
      for(const [key,,min,max] of measurements){
        assert.ok(Number.isInteger(scaled[key])&&scaled[key]>=min&&scaled[key]<=max);
        assert.ok(scaled[key]>=scaleBody(anchor,Math.max(70,hips-1))[key]);
      }
    }
    assert.deepEqual(scaleBody(anchor,anchor.hips),anchor);
  }
});

test('Width alters the torso and garment ease at the same height for both figures',()=>{
  for(const gender of ['woman','man']){
    for(const height of [145,172,210]){
      const body={gender,height,projection:4,...preset(1)};
      const broader={...body,...scaleBody(body,120)};
      const sections=torso(broader);
      torso(body).forEach(({y,radii},i)=>{
        assert.equal(y,sections[i].y);
        assert.ok(sections[i].radii[0]>radii[0]);
      });
      for(const size of sizes){
        const before=drape(size,body),after=drape(size,broader);
        assert.ok(after.every((ring,i)=>ring.ease<before[i].ease));
        assert.ok(after.some((ring,i)=>ring.scaleX!==before[i].scaleX));
        assert.ok(drape(size,{...body,...scaleBody(body,165)}).some(r=>r.ease<=0));
      }
    }
  }
});
