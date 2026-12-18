import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {endpoint,motionGrade,poseAt} from '../web/fittingroom/motion.mjs';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {collar,wrist} from '../web/fittingroom/grade.mjs';
import {section,measurements,preset} from '../web/fittingroom/body.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const sizes=sizeTable(read(read('product.json').size_specification).storrelser);
test('R12 sizing keeps every projection finite from long form to parka',()=>{
  assert.equal(endpoint('full'),1);
  assert.equal(endpoint('parka'),273);
  for(const size of sizes){
    let previous=Infinity;
    for(let cm=152;cm>=103;cm-=.5){
      const pose=poseAt(cm);
      const {widths,below,length}=motionGrade(sizes[0],size,pose);
      assert.ok(widths.every(v=>Number.isFinite(v)&&v>0));
      assert.ok(length<=previous);
      const bottom=collar+(wrist-collar)*widths[3]+(pose.hem-wrist)*below;
      assert.ok(Math.abs(100*(collar-bottom)-length)<1e-6);
      if(cm===152)assert.equal(length,size.full);
      if(cm===103)assert.equal(length,size.parka);
      previous=length;
    }
  }
  assert.throws(()=>motionGrade(sizes[0],{...sizes[1],bottom:undefined},poseAt(120)),/Ugyldig/);
});
test('Personal dimensions determine separate closed cross sections in metres',()=>{
  for(const [key,,min,max] of measurements){
    for(const ratio of [.88,1,1.12])assert.ok(preset(ratio)[key]>=min&&preset(ratio)[key]<=max);
    for(const cm of [min,preset(1)[key],max]){
      for(const ratio of [.73,.75,.8]){
        const [a,b]=section(cm,ratio);
        let sum=0;
        for(let i=0;i<64;i++){
          const t=i*Math.PI/32,next=(i+1)*Math.PI/32;
          sum+=Math.hypot(a*(Math.sin(t)-Math.sin(next)),b*(Math.cos(t)-Math.cos(next)));
        }
        assert.ok(Math.abs(sum*100-cm)<.1);
      }
    }
  }
});
