import {test} from 'node:test';
import assert from 'node:assert/strict';
import {framing,wrap,looks} from '../web/fittingroom/controls.mjs';

const first={top:1.83,bottom:0,neck:1.455,badge:1.233};
const second={top:1.84,bottom:-.165,neck:1.455,badge:1.211};
test('Two full garments keep a common scale and leave space for their labels',()=>{
  for(const [w,h] of [[320,160],[390,290],[801,600],[1240,560]]){
    const aspect=w/h/2;
    const {span,center,zoom}=framing([first,second],aspect,'whole',h);
    assert.equal(zoom,1);
    assert.ok(span*aspect>=.86-1e-9);
    assert.ok(center+span/2>=second.top);
    assert.ok((second.bottom-center+span/2)*h/span>30);
    for(const frame of ['whole','upper','hood','zip','sleeve']){
      const a=framing([first,second],aspect,frame,h);
      const b=framing([second,first],aspect,frame,h);
      assert.equal(a.span/a.zoom,b.span/b.zoom);
      assert.ok(a.zoom>=1&&a.zoom<=6);
    }
  }
});
test('Camera crops follow height without modifying model dimensions',()=>{
  const taller=Object.fromEntries(Object.entries(first).map(([k,v])=>[k,v+.25]));
  for(const frame of ['hood','zip','upper','sleeve']){
    const small=framing([first],1.3,frame,600),big=framing([taller],1.3,frame,600);
    assert.ok(Math.abs(big.focus-small.focus-.25)<1e-8);
    assert.ok(small.zoom>1);
    assert.equal(small.tilt,0);
  }
  assert.equal(framing([first],1,'sleeve',600).focus,first.badge);
});
test('Pointer rotation wraps continuously and light presets fit their controls',()=>{
  assert.equal(wrap(-181),179);
  assert.equal(wrap(720+34),34);
  for(const preset of Object.values(looks)){
    assert.deepEqual(Object.keys(preset),['key','fill','rim','ambient']);
    for(const level of Object.values(preset))assert.ok(level>=0&&level<=150);
  }
});
