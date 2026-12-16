import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Box3, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {ProductTimeline} from '../web/timeline.mjs';
import {createHoodPerformance} from '../web/studio/hood.js';
import {createSofaPerformance} from '../web/studio/sofa.js';
import {installFloorContact} from '../web/studio/floor-contact.js';

test('Sofaen keeps the shared hem below the knees and restores the original R13 mesh', async t => {
  // Decode the actual studio GLB in Node. No raster or GPU is needed to sample skinned vertices.
  const file = readFileSync('site/index.html','utf8').match(/liten-[a-f0-9]{12}\.bin/)[0];
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({width:1, height:1});
  t.after(() => {delete globalThis.self; delete globalThis.createImageBitmap;});
  const bytes = gunzipSync(readFileSync('site/'+file));
  const {scene:model,animations} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const timeline = new ProductTimeline(model,animations);
  model.updateMatrixWorld(true);
  const ground = installFloorContact(model).height;
  const hood = createHoodPerformance(model,timeline);
  const sofa = createSofaPerformance(model,timeline,hood);
  const seat = JSON.parse(readFileSync('assets/studio/julestue/julestue.json')).punkter.sete;
  let hem, body;
  model.traverse(node => {
    if (node.userData.source_object === 'Hem lining | open underside') hem = node;
    if (node.userData.source_object === '01 | continuous quilted body') body = node;
  });
  const original = {...body.geometry.attributes};
  function pose(p) {
    hood.reset();
    sofa.reset();
    hood.clearCloth();
    const {drop} = sofa.seek(p,{seat,start:{x:0,z:0,yaw:0}});
    const knee = model.getObjectByName('calf_l').getWorldPosition(new Vector3());
    const ankle = model.getObjectByName('foot_l').getWorldPosition(new Vector3());
    const edge = new Box3().setFromObject(hem,true);
    const centre = edge.getCenter(new Vector3());
    assert.ok(Math.abs(ankle.z-knee.z) < .10, 'shin nearly vertical at '+p);
    assert.ok(Math.abs(centre.z-knee.z) < .14, 'hem follows shin at '+p);
    assert.ok(knee.y-centre.y > .12, 'hem below knees at '+p);
    assert.ok(edge.min.y-ground-drop > 0, 'hem above floor at '+p);
    assert.ok(edge.max.x-edge.min.x < .47, 'continuous tube at '+p);
    return centre;
  }
  for (const p of [.42,.45,.47,.49]) {
    hood.reset();
    sofa.reset();
    hood.clearCloth();
    const {drop} = sofa.seek(p,{seat,start:{x:0,z:0,yaw:0}});
    const ankle = model.getObjectByName('foot_l').getWorldPosition(new Vector3());
    assert.ok(Math.abs(ankle.y - ground - drop - .068) < .003, 'foot on floor at '+p);
  }
  const extended = pose(1);
  const raised = pose(.5);
  assert.ok(raised.y-extended.y > .10);
  for (const p of [.56,.60,.62,.64,.66,.72,.81,.9]) pose(p);
  assert.ok(extended.distanceTo(pose(1)) < 1e-5);
  hood.reset();
  sofa.reset();
  sofa.off();
  hood.clearCloth();
  for (const key of ['position','skinWeight','skinIndex']) assert.equal(body.geometry.attributes[key],original[key]);
  timeline.dispose();
});
