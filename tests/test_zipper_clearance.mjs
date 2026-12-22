import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import {Box3, Ray, Texture, Triangle, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {ProductTimeline} from '../web/timeline.mjs';
import {installZipperClearance} from '../web/zipper-clearance.mjs';

// One measured face on the outboard rail beside each carriage at the start of
// R9's raised sequence. These witnesses are independent of the attachment solver.
const rails = [
  ['06 | V zipper tape -1', 'Zipper slider -1', [61,68,69]],
  ['06 | V zipper tape 1', 'Zipper slider 1', [1332,1333,1340]],
  ['Chest pocket -1 | woven zipper tapes', 'Chest pocket -1 | Zipper slider 1', [8,13,9]],
  ['Chest pocket 1 | woven zipper tapes', 'Chest pocket 1 | Zipper slider 1', [116,117,121]],
];

function tapeWitness(tape, indices, center) {
  const triangle = new Triangle();
  function sample() {
    [triangle.a, triangle.b, triangle.c].forEach((p, i) => {
      tape.getVertexPosition(indices[i], p).applyMatrix4(tape.matrixWorld);
    });
    return triangle;
  }
  const weights = sample().getBarycoord(center, new Vector3());
  const lift = center.clone().sub(triangle.a).dot(triangle.getNormal(new Vector3()));
  return () => {
    sample();
    return triangle.getNormal(new Vector3()).multiplyScalar(lift)
      .addScaledVector(triangle.a, weights.x)
      .addScaledVector(triangle.b, weights.y)
      .addScaledVector(triangle.c, weights.z);
  };
}

async function openR9() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({name:'geometry-only', loadTexture:async () => new Texture()}));
  const data = gunzipSync(await readFile(new URL('../site/liten-1b6f02a11ef9.bin', import.meta.url)));
  const {scene, animations} = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.length), '');
  const timeline = new ProductTimeline(scene, animations);
  const update = installZipperClearance(scene);
  const meshes = new Map();
  scene.traverse(mesh => {
    if (mesh.isMesh) meshes.set(mesh.userData.source_object ?? mesh.parent?.userData.source_object, mesh);
  });
  const seek = frame => { timeline.seek(frame/24); update(); };
  return {meshes, seek, timeline};
}

test('R9 front and pocket sliders follow the raised tape and return to identical poses after seeking', async () => {
  const {meshes, seek, timeline} = await openR9();
  seek(400);
  const sliders = rails.map(([rail, name, ids]) => {
    const mesh = meshes.get(name);
    const center = new Box3().setFromObject(mesh, true).getCenter(new Vector3());
    return {name, mesh, rest:center, local:mesh.worldToLocal(center.clone()), expected:tapeWitness(meshes.get(rail), ids, center)};
  });
  const poses = new Map();
  for (const frame of [400,416,452,478,520,478,416,400,452,452,520]) {
    seek(frame);
    const matrices = [];
    for (const {mesh, name, local, rest, expected} of sliders) {
      const witness = expected();
      if (frame === 416) assert.ok(witness.distanceTo(rest) > .02, name+' fixture must exercise tape deformation');
      const error = mesh.localToWorld(local.clone()).distanceTo(witness);
      // The witness samples a neighbouring face on flexible cloth, not the rigid carriage.
      // Allow up to its working standoff (5.2 mm) as the two local normals diverge.
      assert.ok(error < .0052, `${name} at frame ${frame}: ${(error*1000).toFixed(2)} mm off the deformed rail`);
      matrices.push(mesh.matrixWorld.toArray());
    }
    if (poses.has(frame)) assert.deepEqual(matrices, poses.get(frame), 'pose depends on seek history at frame '+frame);
    else poses.set(frame, matrices);
  }
  timeline.dispose();
});

test('closing the right front zipper clears the outer cloth at frame 254', async () => {
  const {meshes, seek, timeline} = await openR9();
  seek(254);
  const body = meshes.get('01 | continuous quilted body');
  const slider = meshes.get('Zipper slider -1');
  function vertex(mesh, index) {
    return mesh.getVertexPosition(index, new Vector3()).applyMatrix4(mesh.matrixWorld);
  }

  // Local patch on either side of the fold beside the wearer's right carriage.
  // With the contact lift disabled, three underside vertices re-enter this fold.
  const patch = [[27461,27462,27591], [30716,27592,30720], [30716,27463,27592]]
    .map(ids => new Triangle(...ids.map(i => vertex(body, i))));
  for (const index of [137,138,139]) {
    const underside = vertex(slider, index);
    const ray = new Ray(new Vector3(underside.x, underside.y, 1), new Vector3(0,0,-1));
    const hits = patch.map(({a,b,c}) => ray.intersectTriangle(a,b,c,false,new Vector3())).filter(Boolean);
    assert.ok(hits.length, 'witness vertex '+index+' must project onto the deformed outer cloth');
    const clearance = underside.z - Math.max(...hits.map(hit => hit.z));
    assert.ok(clearance >= -1e-6, `slider vertex ${index} penetrates the outer cloth by ${(-clearance*1000).toFixed(2)} mm`);
  }
  timeline.dispose();
});
