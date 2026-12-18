import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BufferGeometry,Float32BufferAttribute,Mesh,Group} from 'three';
import {createAvatar} from '../web/fittingroom/avatar.mjs';
import {characters,preset} from '../web/fittingroom/body.mjs';
import {sizeTable,suggestedSize} from '../web/fittingroom/fit.mjs';
import {keepHands} from '../web/fittingroom/figure.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const sizes=sizeTable(read(read('product.json').size_specification).storrelser);

test('Height and all three circumferences influence the size shown on the same customer',()=>{
  const base={height:157,...preset(.82),gender:'woman',projection:5};
  assert.deepEqual(suggestedSize(sizes,base),{index:0,limited:false});
  for(const [key,cm] of [['chest',108],['waist',111],['hips',113]]){
    assert.deepEqual(suggestedSize(sizes,{...base,[key]:cm}),{index:1,limited:false});
  }
  assert.deepEqual(suggestedSize(sizes,{...base,height:181}),{index:2,limited:false});
  assert.equal(suggestedSize(sizes,{...base,height:145}),null);
  assert.deepEqual(suggestedSize(sizes,{...base,hips:165}),{index:3,limited:true});
});

test('Changing coat or opening it never replaces or rescales the underlying outfit and boots',()=>{
  for(const gender of Object.keys(characters)){
    const portrait=new Group();
    for(const name of ['Skin','Hands','Outfit','Boots']){
      const geo=new BufferGeometry();
      geo.setAttribute('position',new Float32BufferAttribute([.12,.09,0,.17,.75,.1,.06,1.2,.1],3));
      const part=new Mesh(geo);part.name=name;portrait.add(part);
    }
    const person=createAvatar(portrait,gender);
    const coords=name=>Array.from(person.group.getObjectByName(name).geometry.attributes.position.array);
    const narrow={...characters[gender],...preset(.82),gender,height:157,tone:'#bc8260'};
    person.fit(narrow);
    const slim=coords('Outfit');
    for(const height of [145,157,188,210]){
      const state={...narrow,height,...preset(1.12)};
      const fit=person.fit(state);
      const outfit=coords('Outfit'),boots=coords('Boots');
      assert.notDeepEqual(outfit,slim);
      assert.equal(fit.head,height/100);
      for(const size of sizes)for(const opening of [0,75]){
        person.dress(fit.neck-size.parka/100,fit.neck,opening);
        assert.deepEqual(coords('Outfit'),outfit);
        assert.deepEqual(coords('Boots'),boots);
        assert.deepEqual(person.group.children.filter(m=>m.visible).map(m=>m.name),['Outfit','Boots']);
      }
      person.dress();
      assert.ok(person.group.children.every(m=>m.visible));
      assert.deepEqual(coords('Outfit'),outfit);
    }
    person.dispose();
  }
});

test('The sleeve rig retains fingers but cannot draw its stock mannequin over the wearer',()=>{
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([.21,.91,0,.19,.98,0,.2,.95,.02,0,.96,0,0,.2,0,.04,.4,0],3));
  g.setIndex([0,1,2,3,4,5,0,2,3]);
  keepHands(g);
  assert.deepEqual(Array.from(g.index.array),[0,1,2]);
  assert.equal(g.attributes.position.count,6);
});
