// Geometry check for the actual compressed models. Browser tests exercise the textures separately.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve, join} from 'node:path';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {Box3,Vector3} from 'three';
import {createRig,readSource} from '../web/fittingroom/garment.mjs';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {collar,centreBackHem} from '../web/fittingroom/grade.mjs';
import {geometryOnly} from './fittingroom_geometry.mjs';

const folder=resolve(process.argv[2]);
const files=JSON.parse(readFileSync(join(folder,'../manifest.json')));
const product=JSON.parse(readFileSync(new URL('../product.json',import.meta.url)));
const sizes=sizeTable(JSON.parse(readFileSync(new URL('../'+product.size_specification,import.meta.url))).storrelser);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

for(const [file,expected] of Object.entries(files.files)){
  assert.equal(createHash('sha256').update(readFileSync(join(folder,file))).digest('hex'),expected,file);
}
for(const mode of ['parka','full']){
  const bytes=readFileSync(join(folder,files.models[mode]));
  const source=readSource(await loader.parseAsync(geometryOnly(bytes),''));
  for (const size of sizes) {
    const rig=createRig(source,sizes[0],size,mode);
    const garment=rig.group.children[0];
    const part=n=>garment.children.find(m=>m.name===n.name);
    // A5/A6 er rygglengden midt bak (grade.mjs centreBackHem), ikke til laveste punkt.
    const length=(collar-centreBackHem(part(source.parts.find(p=>p.name.startsWith('01 |'))).geometry.attributes.position.array))*100;
    const muff=part(source.parts.find(p=>p.name.startsWith('05 |'))).geometry.boundingBox.getSize(new Vector3()).y*100;
    assert.ok(Math.abs(size[mode]-length)<.01);
    assert.ok(Math.abs(size.muff-muff)<.01);
    const rigid=source.parts.filter(p=>p.rigid);
    assert.equal(rigid.length,19);
    for(const p of rigid) {
      assert.equal(part(p).geometry,p.geometry);
      assert.deepEqual(part(p).scale.toArray(),[1,1,1]);
      assert.deepEqual(part(p).position,part(rigid.find(q=>q.rigid===p.rigid)).position);
    }
    for(const height of [145,172,210]){
      const {head,bottom}=rig.fit({height,shape:1,tone:'#bc8260'});
      assert.ok(Math.abs(head-height/100)<1e-6);
      assert.ok(Number.isFinite(bottom));
      const box=new Box3().setFromObject(garment,true);
      assert.ok(!box.isEmpty()&&box.getSize(new Vector3()).length()<3);
    }
    console.log([size.name,mode,length.toFixed(2),muff.toFixed(2),rigid.length].join(' '));
    rig.dispose();
  }
}
