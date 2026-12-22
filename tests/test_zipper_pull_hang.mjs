import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {Ray, Texture, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {ProductTimeline} from '../web/timeline.mjs';
import {installZipperClearance} from '../web/zipper-clearance.mjs';

// The fob hangs under gravity: it either rests on the cloth or hangs plumb in front of it.
// It may never enter the cloth (10 December films) and never stand off it at an angle
// (11 December films). The garment mesh itself is the witness, not the solver's height field.
const RESTING = .0045, PLUMB = 8, BURIED = .0006;
const fobs = [
  ['Rubber zipper pull 1', 'Orange zipper pull cord 1'],
  ['Rubber zipper pull -1', 'Orange zipper pull cord -1'],
  ['Chest pocket 1 | Rubber zipper pull 1', 'Chest pocket 1 | Orange zipper pull cord 1'],
  ['Chest pocket -1 | Rubber zipper pull 1', 'Chest pocket -1 | Orange zipper pull cord 1'],
];
const cloth = /^(01 \| continuous quilted body|05 \| insulated hand muff|06 \| V zipper tape (-1|1)|Chest pocket (-1|1) \| (narrow sewn fabric welts|woven zipper tapes))$/;

async function open() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({name:'geometry-only', loadTexture:async () => new Texture()}));
  const data = gunzipSync(await readFile(new URL('../site/liten-1b6f02a11ef9.bin', import.meta.url)));
  const {scene, animations} = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.length), '');
  const timeline = new ProductTimeline(scene, animations);
  const update = installZipperClearance(scene);
  const meshes = new Map();
  scene.traverse(mesh => {
    const name = mesh.userData.source_object ?? mesh.parent?.userData.source_object;
    if (mesh.isMesh && !meshes.has(name)) meshes.set(name, mesh);
  });
  return {meshes, timeline, seek(frame){ timeline.seek(frame/24); update(); scene.updateMatrixWorld(true); }};
}
const points = mesh => Array.from({length:mesh.geometry.attributes.position.count}, (_, i) =>
  mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));

function triangles(meshes) {
  const all = [];
  for (const [name, mesh] of meshes) if (cloth.test(name)) {
    const p = points(mesh), index = mesh.geometry.index;
    for (let i = 0; i < index.count; i += 3) all.push([p[index.getX(i)], p[index.getX(i+1)], p[index.getX(i+2)]]);
  }
  return all;
}

test('every zipper fob rests on the cloth or hangs plumb, and never enters it', async () => {
  const {meshes, seek, timeline} = await open();
  const problems = [];
  for (const frame of [0, 24, 60, 100, 150, 200, 254, 273, 400, 440, 478, 520]) {
    seek(frame);
    const faces = triangles(meshes);
    for (const [fobName, cordName] of fobs) {
      const fob = points(meshes.get(fobName)), cord = points(meshes.get(cordName));
      const mean = list => list.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(list.length);
      const centre = mean(fob), top = mean(cord);
      const reach = fob.reduce((r, p) => Math.max(r, p.distanceTo(centre)), 0);
      const near = faces.filter(([a, b, c]) => Math.min(a.distanceTo(centre), b.distanceTo(centre), c.distanceTo(centre)) < reach + .03);
      // Outward: the mean facing of nearby cloth, flattened to the horizontal plane.
      const out = new Vector3(), e = new Vector3(), f = new Vector3();
      for (const [a, b, c] of near) out.add(e.subVectors(b, a).cross(f.subVectors(c, a)));
      out.y = 0; out.normalize();
      let least = Infinity;
      const ray = new Ray(), hit = new Vector3(), back = out.clone().negate();
      for (const p of fob) {
        ray.origin.copy(p).addScaledVector(out, .02); ray.direction.copy(back);
        for (const [a, b, c] of near) if (ray.intersectTriangle(a, b, c, false, hit)) {
          const gap = p.clone().sub(hit).dot(out);
          if (gap > -.02) least = Math.min(least, gap);
        }
      }
      const tilt = Math.acos(Math.min(1, top.clone().sub(centre).normalize().y)) * 180 / Math.PI;
      const label = `${fobName} @${frame}: gap ${(least*1000).toFixed(1)} mm, tilt ${tilt.toFixed(0)}°`;
      if (least < -BURIED) problems.push('inne i stoffet: ' + label);
      else if (least > RESTING && tilt > PLUMB) problems.push('svever: ' + label);
    }
  }
  timeline.dispose();
  assert.deepEqual(problems, []);
});

// Relative to its carriage the fob may swing no further than the carriage itself has moved,
// plus 3 mm for the cloth moving underneath. A still carriage therefore has a still pull.
test('the pull follows the zipper without jumping between film frames', async () => {
  const {meshes, seek, timeline} = await open();
  const names = fobs.map(([fob]) => fob), sliders = ['Zipper slider 1','Zipper slider -1','Chest pocket 1 | Zipper slider 1','Chest pocket -1 | Zipper slider 1'];
  const centre = name => { const list = points(meshes.get(name)); return list.reduce((s, p) => s.add(p), new Vector3()).divideScalar(list.length); };
  let previous, before; const jumps = [];
  for (let frame = 0; frame <= 273; frame += .5) {
    seek(frame);
    const carriages = sliders.map(centre), now = names.map((name, i) => centre(name).sub(carriages[i]));
    if (previous) now.forEach((p, i) => { const d = p.distanceTo(previous[i]); if (d > .003 + carriages[i].distanceTo(before[i])) jumps.push(`${names[i]} @${frame}: ${(d*1000).toFixed(1)} mm`); });
    previous = now; before = carriages;
  }
  timeline.dispose();
  assert.deepEqual(jumps, []);
});
