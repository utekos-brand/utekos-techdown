import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {createAtelier} from '../web/atelier-figure.mjs';

const root = new URL('../', import.meta.url);

// En liten rigg: tre bein på rekke, og en figur med fire punkter. Figuren som skal bindes har beina i en annen
// rekkefølge, slik en egen glTF-fil har.
function rig(names, heights = {rot: 0, legg: 1, hode: 2}) {
  const bones = names.map(name => Object.assign(new T.Bone(), {name}));
  for (const bone of bones) bone.position.y = heights[bone.name] ?? 0;
  const root = new T.Group();
  root.add(...bones);
  root.updateMatrixWorld(true);
  return {root, skeleton: new T.Skeleton(bones)};
}
function skinned(points, joints, weights, {root, skeleton}, name) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints.flat(), 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights.flat(), 4));
  const mesh = new T.SkinnedMesh(geometry, Object.assign(new T.MeshStandardMaterial(), {name}));
  root.add(mesh);
  mesh.bind(skeleton);
  return mesh;
}
const row = (mesh, attribute, i) => [0, 1, 2, 3].map(k => mesh.geometry.attributes[attribute].getComponent(i, k));

function scene({moved = 0, missing = false} = {}) {
  const master = rig(['rot', 'legg', 'hode', 'vri']);
  const original = skinned([[0, 0, 0], [0, 1, 0]], [[0, 0, 0, 0], [1, 3, 0, 0]], [[1, 0, 0, 0], [.6, .4, 0, 0]], master, 'Mannekeng | P3c');
  const own = rig(missing ? ['hode', 'rot', 'ukjent'] : ['hode', 'rot', 'legg'], {rot: 0, legg: 1 + moved, hode: 2});
  // Punkt 0 og 1 ligger på masterens punkter. Punkt 2 er nytt og hører til hodet (figurens bein 0).
  const part = skinned([[0, 0, 0], [0, 1, 0], [0, 2, 0]], [[1, 0, 0, 0], [2, 0, 0, 0], [0, 2, 0, 0]],
    [[1, 0, 0, 0], [1, 0, 0, 0], [.7, .3, 0, 0]], own, 'Atelier | hud');
  return {model: master.root, figure: own.root, original, part};
}

test('Atelier bindes til masterens skjelett etter beinnavn og arver vektene der punktene er masterens', () => {
  const {model, figure, original, part} = scene();
  const atelier = createAtelier(model, figure, T);
  assert.ok(atelier);
  assert.equal(atelier.inherited, 2);
  assert.equal(part.skeleton, original.skeleton);
  assert.equal(part.parent, original.parent);
  // Punktet på håndleddet har fått masterens fordeling, med vribeinet figurens egen fil ikke kjenner.
  assert.deepEqual(row(part, 'skinIndex', 1), [1, 3, 0, 0]);
  assert.deepEqual(row(part, 'skinWeight', 1).map(w => Math.round(w * 10) / 10), [.6, .4, 0, 0]);
  // Det nye punktet beholder sine vekter, med beinnumrene oversatt: hode er 2 og legg er 1 hos masteren.
  assert.deepEqual(row(part, 'skinIndex', 2), [2, 1, 2, 2]);
  assert.deepEqual(row(part, 'skinWeight', 2).map(w => Math.round(w * 10) / 10), [.7, .3, 0, 0]);
});

test('delene regnes som figur av forsiden og studioet, og vises først når en overflate er valgt', () => {
  const {model, figure, part} = scene();
  const atelier = createAtelier(model, figure, T);
  assert.ok(part.material.name.startsWith('Mannekeng'));
  assert.ok(part.material.isMeshPhysicalMaterial);
  assert.equal(part.visible, false);
  atelier.show('stone');
  assert.equal(part.visible, true);
  assert.equal(part.material.color.getHexString(), 'b5aa9d');
  atelier.show('original');
  assert.equal(part.visible, false);
});

test('en figur som ikke passer skjelettet avvises, så den opprinnelige figuren blir stående', () => {
  for (const wrong of [{moved: .01}, {missing: true}]) {
    const {model, figure, part} = scene(wrong);
    assert.equal(createAtelier(model, figure, T), null);
    assert.notEqual(part.parent, model);
  }
});

test('forsiden kobler Atelier inn i hovedmodellen og bevegelsesmodellene, og lappen kan kjøres på nytt', () => {
  const page = fs.readFileSync(new URL('site/index.html', root), 'utf8');
  assert.equal(page.split('/*atelier*/').length, 2);
  assert.equal(page.split('(repairFigure(i.scene),attachAtelier(i.scene),makeSleeveBadge(i.scene))').length, 2);
  assert.equal(page.split('prepare(i,e,t){attachAtelier(i.scene),').length, 2);
  const copy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-')), 'index.html');
  fs.writeFileSync(copy, page);
  execFileSync(process.execPath, [fileURLToPath(new URL('scripts/patch_atelier_front.mjs', root)), copy]);
  assert.equal(fs.readFileSync(copy, 'utf8'), page);
  fs.rmSync(path.dirname(copy), {recursive: true});
});

test('forsiden og studioet laster samme figurfil som ligger i assets', () => {
  const source = fs.readFileSync(new URL('assets/characters/Atelier.glb', root));
  assert.ok(source.equals(fs.readFileSync(new URL('site/studio/assets/atelier.glb', root))));
  assert.match(fs.readFileSync(new URL('site/index.html', root), 'utf8'), /fetch\(["']studio\/assets\/atelier\.glb["']\)/);
});
