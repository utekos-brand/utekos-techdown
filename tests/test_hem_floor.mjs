import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3, Mesh, BufferGeometry, Float32BufferAttribute} from 'three';
import {createHemFloor} from '../web/hem-floor.mjs';

const ring = height => {
  const at = [];
  for (let k = 0; k < 128; k++) {
    const a = k / 128 * 2 * Math.PI;
    at.push(.2 * Math.sin(a), height(a), .15 * Math.cos(a));
  }
  const mesh = new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)));
  mesh.updateMatrixWorld(true);
  return mesh;
};
const values = floor => {
  const shader = {uniforms:{}, vertexShader:'void main(){}'};
  floor.attach(shader);
  return shader.uniforms;
};

test('ytterstoffet bestemmer løftet selv om fôret henger høyere', () => {
  const {hemLift} = values(createHemFloor([ring(() => .13), ring(() => -.05)], [], 0, new Vector3()));
  for (const y of hemLift.value) assert.ok(Math.abs(y - .052) < 1e-6);
});

test('hver side av kanten løftes for seg, og ingen del over gulvet løftes', () => {
  const {hemLift} = values(createHemFloor([ring(a => Math.cos(a) * .02)], [], 0, new Vector3()));
  const front = hemLift.value[16], back = hemLift.value[0];
  assert.equal(front, 0);
  assert.ok(back > .02 && back < .023);
});

test('bare snoren legges fram på gulvet', () => {
  const floor = createHemFloor([ring(() => 0)], [ring(() => -.05)], 0, new Vector3());
  const cord = {uniforms:{}, vertexShader:''}, cloth = {uniforms:{}, vertexShader:''};
  floor.attach(cord, 'Zippers and hardware | graphite.001');
  floor.attach(cloth, 'Havdyp | body cloth');
  assert.equal(cord.uniforms.hemCord.value, 1);
  assert.equal(cloth.uniforms.hemCord.value, 0);
});

test('forsiden bruker samme gulvtilpasning', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.match(html, /hemFloor\.createHemFloor\(s,hemCords,/);
  assert.match(html, /hemMove\(studioWorld,studioWorld\.y-floorHeight\)/);
});
