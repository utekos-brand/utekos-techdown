import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {drape} from '../web/fittingroom/drape.mjs';
import {measurements,preset,torso} from '../web/fittingroom/body.mjs';
import {sleeveAttachment} from '../web/fittingroom/motion.mjs';
import {BufferGeometry,Float32BufferAttribute,Mesh,Vector3} from 'three';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const sizes=sizeTable(read(read('product.json').size_specification).storrelser);
const state={height:172,...preset(1)};

test('Profiles change frontal depth at a fixed measurement for both adults and all sizes',()=>{
  for(const gender of ['woman','man']){
    for(const chest of [68,96,113,155]){
      const variants=[0,5,10].map(projection=>({...state,gender,chest,projection}));
      let depth=0;
      for(const body of variants){
        const {offset,radii:[x,z]}=torso(body)[0];
        const cm=100*Math.PI*(3*(x+z)-Math.sqrt((3*x+z)*(x+3*z)));
        assert.ok(Math.abs(cm-chest)<.0001);
        assert.ok(z+offset>depth);
        depth=z+offset;
      }
      for(const size of sizes){
        const rings=variants.map(body=>drape(size,body)[0]);
        for(const ring of rings)assert.ok(Number.isFinite(ring.scaleX+ring.scaleZ+ring.center));
        assert.ok(rings[2].center+rings[2].z>rings[0].center+rings[0].z);
      }
    }
  }
  assert.notDeepEqual(torso({...state,gender:'woman'})[2].radii,torso({...state,gender:'man'})[2].radii);
});

test('R12 places each circumference at the same height as the avatar, above the slack cord',()=>{
  assert.deepEqual(sizes.map(s=>s.cord),[115,119,123,136]);
  for(const size of sizes){
    for(let height=145;height<=210;height++){
      const body={...state,height};
      const sections=torso(body);
      drape(size,body).forEach((r,i)=>{
        assert.equal(r.y,sections[i].y);
        assert.equal(r.key,sections[i].key);
        assert.ok(r.capacity>=2*size.width&&r.capacity<=size.cord);
        assert.equal(r.ease,r.capacity-body[r.key]);
      });
    }
    assert.ok(drape(size,{...state,height:205})[2].capacity>drape(size,state)[2].capacity);
  }
});
test('Only the edited zone changes its horizontal fit. Slack decreases as circumference increases',()=>{
  for(const s of sizes){
    const neutral=drape(s,state);
    for(const [i,[key,,min,max]] of measurements.entries()){
      let last;
      for(let cm=min;cm<=max;cm++){
        const rings=drape(s,{...state,[key]:cm});
        for(const [j,r] of rings.entries()){
          if(i===j)continue;
          assert.equal(r.x,neutral[j].x);
          assert.equal(r.z,neutral[j].z);
          assert.equal(r.fold,neutral[j].fold);
        }
        const r=rings[i];
        if(last){
          assert.ok(r.fold<=last.fold);
          assert.ok(r.x>=last.x-1e-9);
          assert.ok(r.z>=last.z-1e-9);
          if(last.ease<=0){
            assert.ok(Math.abs(r.x-last.x)<1e-9);
            assert.ok(Math.abs(r.z-last.z)<1e-9);
            assert.equal(r.status,'Kan bli for trang');
          }
        }
        if(r.ease>=0){
          assert.ok(r.x>=r.bx+.005);
          assert.ok(r.z>=r.bz+.005);
        }
        last=r;
      }
      assert.ok(drape(s,{...state,[key]:min})[i].x<last.x);
    }
  }
});
test('Same wearer has different clearance, folds and drape across sizes',()=>{
  const profiles=sizes.map(size=>drape(size,{height:172,chest:109,waist:106,hips:114}));
  assert.deepEqual(profiles[0].map(r=>r.status),['Kan bli for trang','Tettsittende','Kan bli for trang']);
  assert.deepEqual(profiles[3].map(r=>r.status),['Litt rom','Romslig','Litt rom']);
  for(const i of [0,1,2]){
    for(const j of [0,1,2]){
      const a=profiles[j][i],b=profiles[j+1][i];
      assert.ok(b.ease>a.ease);
      assert.ok(b.fold>=a.fold);
      assert.notEqual(b.scaleX,a.scaleX);
      assert.notEqual(b.scaleZ,a.scaleZ);
    }
  }
});
test('Extreme valid proportions keep shoulder, side and hem movement bounded',()=>{
  for(const s of sizes)for(const height of [145,172,210])for(const chest of [68,155])
    for(const waist of [54,155])for(const hips of [70,165]){
      for(const r of drape(s,{height,chest,waist,hips})){
        for(const v of [r.scaleX,r.scaleZ])assert.ok(v>.85&&v<1.25);
        for(const v of [r.front,r.back])assert.ok(v>=-.006&&v<=.035);
        assert.ok(Math.abs(r.arm)<.041);
      }
    }
});
test('Badge assembly follows the sleeve stitch, cancelling independent drift',()=>{
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute([.3,1.5,0,.264,1.53,0],3));
  const sleeve=new Mesh(geo),badge={mesh:new Mesh(),point:new Vector3(.263,1.53,0)};
  const track=sleeveAttachment(sleeve,badge);
  const delta=new Vector3();
  assert.equal(track(delta).length(),0);
  sleeve.position.set(.02,-.005,.01);sleeve.updateMatrixWorld();
  badge.mesh.position.set(.028,.014,.004);badge.mesh.updateMatrixWorld();
  assert.ok(track(delta).distanceTo(new Vector3(-.008,-.019,.006))<1e-6);
  assert.throws(()=>sleeveAttachment(sleeve,badge),/festepunkt/);
});
