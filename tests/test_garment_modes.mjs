import test from 'node:test';
import assert from 'node:assert/strict';
import {playback,frames} from '../web/fittingroom/modes.mjs';
import {motionGrade,poseAt} from '../web/fittingroom/motion.mjs';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {readFileSync} from 'node:fs';

test('All R12 routes play in both directions and only switch clips in long form',()=>{
  for(const from of Object.keys(frames))for(const to of Object.keys(frames)){
    const m=playback();
    m.select(from,false);
    m.select(to);
    let time=0;
    while(m.playing){
      const before=m.frame;
      m.tick(time);time+=20;
      if(Math.abs(before-m.frame)>1){
        assert.ok([1,346,400].some(start=>Math.abs(start-before)<=1));
        assert.ok([1,346,400].includes(m.frame));
      }
      assert.ok(m.frame<=392||m.frame>=400);
      assert.ok(time<16000);
    }
    assert.equal(m.frame,frames[to]);
  }
});

test('Pulls, pauses, scrubbing and mode changes stay local to each actor',()=>{
  const eira=playback(),ask=playback();
  for(const [mode,frame] of [['parka',217],['full',49],['jacket',327]]){
    eira.select(mode,false);eira.zip(100);
    assert.equal(eira.frame,frame);
    eira.zip(0);assert.equal(eira.frame,frames[mode]);
  }
  eira.zip(62);
  ask.select('raised');ask.scrub(173);
  ask.tick(500);assert.equal(ask.frame,173);
  ask.select('waist');assert.equal(ask.interval.end,1);
  ask.finish();assert.equal(ask.frame,392);assert.equal(ask.canZip,false);
  ask.select('raised');ask.scrub(370);ask.select('jacket');
  assert.equal(ask.interval.end,346);assert.equal(eira.opening,62);
  assert.throws(()=>ask.select('unknown'));
});

test('Jacket fold is finite and shortens each size continuously below parka',()=>{
  const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url)));
  const sizes=sizeTable(read(read('product.json').size_specification).storrelser);
  for(const size of sizes){
    let last=size.parka;
    for(let cm=102.75;cm>=80;cm-=.25){
      const {length,below}=motionGrade(sizes[0],size,poseAt(cm));
      assert.ok(length<last&&below>0&&Number.isFinite(below));
      last=length;
    }
  }
});
