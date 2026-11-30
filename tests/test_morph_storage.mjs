import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Mesh,Vector3,Box3} from 'three';
import {shareMorphStorage,createMorphBuffer} from '../web/morph-storage.mjs';

function fixture() {
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  geometry.morphAttributes.position=[new Float32BufferAttribute([.1,.2,.3,0,0,0,-0,.4,.5],3)];
  geometry.morphAttributes.normal=[new Float32BufferAttribute([0,.01,0,.02,0,0,0,0,.03],3)];
  return geometry;
}
function pack(geometry) {
  const packed=new Float32Array(32);
  for(let i=0;i<3;i++)for(const [channel,offset]of [['position',0],['normal',4]]) {
    const a=geometry.morphAttributes[channel][0];
    packed.set([a.getX(i),a.getY(i),a.getZ(i)],i*8+offset);
  }
  return packed;
}
test('shared morph views retain exact float32 values, signed zero and CPU bounds',()=>{
  const g=fixture(),mesh=new Mesh(g);mesh.morphTargetInfluences[0]=.35;
  const positions=[0,1,2].map(i=>mesh.getVertexPosition(i,new Vector3()).toArray());
  const bounds=new Box3().setFromObject(mesh,true);
  const expected=Object.fromEntries(Object.entries(g.morphAttributes).map(([name,a])=>[name,[...a[0].array]]));
  const packed=pack(g);shareMorphStorage(g,packed,8,1,1,2);
  for(const [name,values]of Object.entries(expected)) {
    const a=g.morphAttributes[name][0];assert.equal(a.count,3);
    assert.equal(a.data.array.buffer,packed.buffer);
    const actual=[0,1,2].flatMap(i=>[a.getX(i),a.getY(i),a.getZ(i)]);
    actual.forEach((value,i)=>assert.ok(Object.is(value,values[i])));
  }
  assert.deepEqual([0,1,2].map(i=>mesh.getVertexPosition(i,new Vector3()).toArray()),positions);
  assert.ok(new Box3().setFromObject(mesh,true).equals(bounds));
});
test('context restoration can repack already interleaved morphs without changing values',()=>{
  const g=fixture();const first=pack(g);shareMorphStorage(g,first,8,1,1,2);
  assert.equal(createMorphBuffer(g,32).buffer,first.buffer);
  assert.notEqual(createMorphBuffer(g,64).buffer,first.buffer);
  const second=pack(g);assert.deepEqual(second,first);shareMorphStorage(g,second,8,1,1,2);
  assert.equal(g.morphAttributes.position[0].data.array.buffer,second.buffer);
});
test('unsupported normalized attributes fail before replacing source storage',()=>{
  const g=fixture(),a=g.morphAttributes.normal[0];a.normalized=true;
  assert.throws(()=>shareMorphStorage(g,pack(g),8,1,1,2),/Unsupported/);
  assert.equal(g.morphAttributes.normal[0],a);
});
