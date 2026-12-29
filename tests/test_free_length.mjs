import test from 'node:test';
import assert from 'node:assert/strict';
import {MARKS, NAMED, OFF, FOLD_R, hemOf, cmOf, snap, uniforms, createFreeLength} from '../web/free-length.mjs';

test('de tre ferdige lengdene treffer nederkanten i klippet, og alt imellom er jevnt',()=>{
  for (const [cm,hem] of MARKS) {assert.ok(Math.abs(hemOf(cm)-hem)<1e-9);assert.ok(Math.abs(cmOf(hem)-cm)<1e-9);}
  let last=hemOf(152);
  for (let cm=151;cm>=80;cm--) {const hem=hemOf(cm);assert.ok(hem>last && hem-last<.012,'hopp ved '+cm);assert.ok(Math.abs(cmOf(hem)-cm)<1e-9);last=hem;}
});
test('lengden holdes innenfor 80–152 cm',()=>{
  assert.equal(cmOf(-1),152);assert.equal(cmOf(3),80);assert.equal(hemOf(200),0);assert.equal(hemOf(10),.72);
});
test('nær en ferdig lengde blir det den, ellers står lengden der man slapp',()=>{
  assert.equal(snap(103.9),103);assert.equal(snap(151),152);assert.equal(snap(81.5),80);assert.equal(snap(118),null);assert.equal(snap(105),null);
  assert.deepEqual(Object.keys(NAMED).map(Number).sort(),MARKS.map(m=>m[0]).sort());
});
test('bretten står en radius over nederkanten, og er borte når lengden slås av',()=>{
  const fold=uniforms(), length=createFreeLength(fold,.225,.38);
  assert.equal(length.on,false);assert.equal(length.hem,.38);
  length.set(118);assert.equal(length.on,true);assert.equal(length.cm,118);
  assert.ok(Math.abs(fold.cut.value-(.225+hemOf(118)+FOLD_R))<1e-9);assert.equal(fold.keep.value,0);
  length.set(20);assert.equal(length.cm,80);
  assert.ok(Math.abs(length.hemAt(273)-.701)<1e-9);assert.equal(length.hemAt(1),.38);
  length.off();assert.equal(length.on,false);assert.equal(fold.cut.value,OFF);assert.equal(fold.keep.value,1);
});
test('på gulvet er plagget i langform, og løftet fra hem-floor avtar jevnt til nederkanten er fri av gulvet',()=>{
  const fold=uniforms(), length=createFreeLength(fold,.225,.38);
  length.lift(.38);assert.equal(length.cm,152);assert.equal(fold.keep.value,1);
  length.lift(.2);assert.equal(length.cm,152);
  length.lift(.42);assert.ok(length.cm<137 && length.cm>130);assert.equal(fold.keep.value,0);assert.ok(Math.abs(length.hem-.42)<1e-9);
  let last=1;
  for (let cm=152;cm>=130;cm--) {length.set(cm);assert.ok(fold.keep.value<=last);last=fold.keep.value;assert.ok(length.hem>=.38);}
  assert.equal(last,0);
});
