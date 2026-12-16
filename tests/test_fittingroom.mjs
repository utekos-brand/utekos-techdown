import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sizeTable,guide,pairedSize,difference,validNumber,closestWidths} from '../web/fittingroom/fit.mjs';
import {grading,rigidGroup,pivotDelta,collar,wrist} from '../web/fittingroom/grade.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const spec=read(read('product.json').size_specification);
const table=sizeTable(spec.storrelser);

test('Preserve the four named TechDown variants and their physical measurements',()=>{
  assert.deepEqual(table.map(s=>[s.name,s.width,s.arm,s.full,s.parka,s.muff,s.fill]),[
    ['Liten',54,83,152,103,14,520],['Middels',56,89,160,114,14,620],
    ['Stor',58,92,162,116,15,720],['Større',64,96,170,118,15,820]
  ]);
  assert.equal(table[2].muffWidth,table[3].muffWidth);
  assert.deepEqual(table.map(s=>new URL(s.link).search),['46944403849464','46944403882232',
    '46944403915000','48249962135800'].map(id=>'?variant='+id));
  assert.throws(()=>sizeTable({...spec.storrelser,liten:{...spec.storrelser.liten,fyll_g:undefined}}));
});
test('Height guidance keeps both sizes at the boundaries and abstains below the guide',()=>{
  assert.deepEqual([145,154,155,165,172,175,185,210].map(guide),[[],[],[0],[0,1],[1],[1,2],[2,3],[3]]);
  for(const index of table.keys())for(let h=145;h<=210;h++){
    const other=pairedSize(index,h);
    assert.equal(Math.abs(other-index),1);
    assert.ok(table[other]);
  }
});
test('Only compare like-for-like flat chest width and reject out-of-range measurements',()=>{
  assert.equal(difference(3),'3 cm bredere');
  assert.equal(difference(-3),'3 cm smalere');
  assert.equal(difference(0),'Lik bredde');
  for(const invalid of ['',NaN,'5cm',-1,125])assert.equal(validNumber(invalid,25,120),false);
  assert.equal(validNumber(56.5,25,120),true);
});
test('Flat jacket comparison keeps tied widths and rejects partial or invalid input',()=>{
  const names=width=>closestWidths(table,width).map(s=>s.name);
  assert.deepEqual(names(56),['Middels']);
  assert.deepEqual(names('55'),['Liten','Middels']);
  assert.deepEqual(names(61),['Stor','Større']);
  assert.deepEqual(names('61.5'),['Større']);
  for(const bad of ['',23,54.7,'1,2',130,NaN])assert.deepEqual(names(bad),[]);
});
test('Anchor neck, cuffs and hem together in full and parka, including the Liten parka correction',()=>{
  for(const size of table)for(const mode of ['full','parka']){
    const hem=mode==='full'?.225:.6994;
    const s=grading(table[0],size,mode,hem);
    assert.ok(Math.abs((collar-s.y(hem))*100-size[mode])<1e-6);
    assert.equal(s.y(collar),collar);
    assert.ok(Math.abs(s.y(wrist)-s.cuff)<1e-8);
    assert.ok(Math.abs(s.width(hem)*table[0].bottom-size.bottom)<1e-6);
    assert.ok(Math.abs(s.width(collar)*table[0].width-size.width)<1e-6);
  }
});
test('All three badge meshes and four separate zipper assemblies have rigid attachment points',()=>{
  for(const n of ['07 | original SVG logo decal','07 | oval sleeve badge','Badge sewn edge'])assert.equal(rigidGroup(n),'badge');
  for(const prefix of ['Orange zipper pull cord','Rubber zipper pull','Zipper pull','Zipper slider']){
    for(const side of [1,-1]){
      assert.equal(rigidGroup('Chest pocket '+side+' | '+prefix+' 1 | P3c'),'chest'+side);
      assert.equal(rigidGroup(prefix+' '+side+' | P3c'),'neck'+side);
    }
  }
  assert.equal(rigidGroup('06 | V zipper tape 1'),null);
  const [x,y,z]=pivotDelta([.1,1.3,-.1],grading(table[0],table[3],'full',.225));
  assert.ok(x>0&&z<0&&y<0);
});
