import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry, Float32BufferAttribute, Group, Mesh} from 'three';
import {createWaistAdjustment} from '../web/waist.mjs';

test('waist contraction leaves the hem fixed and reverses the lock and free loop', () => {
  const garment = new Group();
  const part = (source_object, points) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    const mesh = new Mesh(geometry);
    mesh.userData.source_object = source_object;
    garment.add(mesh);
    return mesh;
  };
  const body = part('01 | continuous quilted body', [-.18,.912,.04, -.18,.14,.04]);
  const loop = part('Side hem drawcord', [-.185,.912,.045, -.215,.867,.054]);
  const lock = part('Side drawcord toggle', [-.191,.905,.046]);
  const snapshot = () => [body,loop,lock].map(mesh => [...mesh.geometry.attributes.position.array]);
  const rest = snapshot();
  const waist = createWaistAdjustment(garment);
  waist.set(1);
  const [cloth,cord,barrel] = snapshot();
  assert(cloth[0] > rest[0][0] + .03);
  assert.equal(cloth[1], rest[0][1]);
  assert.deepEqual(cloth.slice(3), rest[0].slice(3));
  assert(Math.abs((cord[0] - rest[1][0]) - (barrel[0] - rest[2][0])) < 1e-6);
  assert(cord[3] < rest[1][3] && cord[4] < rest[1][4]);
  waist.set(.5);
  waist.set(0);
  assert.deepEqual(snapshot(),rest);
});

test('raising the back and tightening the side cord can be undone independently', () => {
  const model = new Group();
  function part(name, p) {
    const geom=new BufferGeometry();
    geom.setAttribute('position',new Float32BufferAttribute(p,3));
    const mesh=new Mesh(geom);mesh.userData.source_object=name;model.add(mesh);
    return mesh;
  }
  const body=part('01 | continuous quilted body',[0,.72,-.11,0,1.55,-.11,0,.72,.11]);
  const loop=part('Side hem drawcord',[-.215,.867,.054]);
  part('Side drawcord toggle',[-.19,.905,.046]);
  const attr=body.geometry.attributes.position.array.slice();
  const waist=createWaistAdjustment(model);
  waist.set(0,1);
  const raised=[...body.geometry.attributes.position.array];
  assert(raised[1]>attr[1]+.1);
  assert.deepEqual(raised.slice(3),[...attr.slice(3)]);
  const restLoop=loop.geometry.attributes.position.getX(0);
  waist.set(1,1);
  assert(loop.geometry.attributes.position.getX(0)<restLoop);
  waist.set(0,1);
  assert.deepEqual([...body.geometry.attributes.position.array],raised);
  waist.set(0,0);
  assert.deepEqual(body.geometry.attributes.position.array,attr);
});
