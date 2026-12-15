import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {Texture, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {finishGarment} from '../web/garment-trim.mjs';
import {createHoodPerformance} from '../web/studio/hood.js';
import {ProductTimeline} from '../web/timeline.mjs';
import {installZipperClearance} from '../web/zipper-clearance.mjs';

async function open() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({name:'geometry-only', loadTexture:async () => new Texture()}));
  const data = gunzipSync(await readFile(new URL('../site/liten-1b6f02a11ef9.bin', import.meta.url)));
  const {scene, animations} = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.length), '');
  const timeline = new ProductTimeline(scene, animations), nodes = new Map();
  scene.traverse(mesh => {
    const name = mesh.userData.source_object ?? mesh.parent?.userData.source_object;
    if (mesh.isMesh && name) nodes.set(name, mesh);
  });
  return {scene, timeline, nodes};
}
const points = mesh => Array.from({length:mesh.geometry.attributes.position.count}, (_, i) =>
  mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
const corners = mesh => { const p = points(mesh); return Array.from(mesh.geometry.index.array, i => p[i]); };
const apart = (a, cloth) => a.map(p => Math.min(...cloth.map(q => q.distanceTo(p))));

// Same order as web/studio/studio.js: the hood performance replaces the position buffers.
test('The hood keeps its edge binding, and the binding moves with the hood', async () => {
  const {scene, timeline, nodes} = await open(), name = 'Hood opening | bound fabric edge';
  const before = nodes.get(name).geometry.index.count;
  finishGarment(scene);
  const hood = createHoodPerformance(scene, timeline);
  const align = installZipperClearance(scene);
  assert(nodes.get(name).geometry.index.count > before*.5, 'The trim removed the binding itself');
  for (const t of [0, 2.8, 3.1, 5.5]) {
    hood.reset(); hood.seek('off', t); align(); scene.updateMatrixWorld(true);
    const shell = points(nodes.get('04 | hood outer shell'));
    const gap = Math.max(...apart(corners(nodes.get(name)).filter((_, i) => i%31 === 0), shell));
    assert(gap < .025, `The binding is ${(gap*1000).toFixed(0)} mm from the hood at ${t} s`);
  }
});

test('The waist cord lies against the side and every visible sleeve thread lies on its sleeve', async () => {
  const {scene, nodes} = await open();
  finishGarment(scene); scene.updateMatrixWorld(true);
  const gaps = apart(points(nodes.get('Side hem drawcord')), points(nodes.get('01 | continuous quilted body')));
  assert(Math.max(...gaps) < .012, `The cord stands ${(Math.max(...gaps)*1000).toFixed(1)} mm out`);
  for (const [name, mesh] of nodes) {
    const side = name.match(/^Sleeve stitch (.+) \d\.\d\d$/)?.[1];
    if (!side || !mesh.visible) continue;
    const far = Math.max(...apart(points(mesh), points(nodes.get(`02 | ${side} quilted sleeve`))));
    assert(far < .002, `${name} floats ${(far*1000).toFixed(1)} mm from the sleeve`);
  }
});
