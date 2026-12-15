import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {FILES, LAYOUT} from '../web/studio/julestue-gaver.js';

const assets = new URL('../assets/studio/', import.meta.url);

function roots(file) {
  const data = fs.readFileSync(new URL(file, assets));
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  return {json, names: json.nodes.map(node => node.name).filter(name => name?.endsWith('_Root'))};
}

test('julestuas gavefiler har alle delene oppsettet plasserer', () => {
  const available = new Set(FILES.flatMap(file => roots(file).names.map(name => name.slice(0, -5))));
  for (const {parts} of LAYOUT) for (const part of parts) assert.ok(available.has(part), `mangler ${part}`);
});

test('gavefilene er lette nok for nettleseren og trygge i three.js', () => {
  let total = 0;
  for (const file of FILES) {
    const {json} = roots(file);
    total += fs.statSync(new URL(file, assets)).size;
    assert.ok(json.extensionsUsed.includes('EXT_meshopt_compression'), `${file} er ikke komprimert`);
    for (const material of json.materials) {
      assert.equal(material.extensions?.KHR_materials_anisotropy, undefined, `${material.name} har anisotropi uten tangenter`);
      for (const slot of [material.normalTexture, material.pbrMetallicRoughness?.baseColorTexture]) {
        assert.ok(!slot || (slot.texCoord ?? 0) < 4, `${material.name} peker på et ugyldig UV-sett`);
      }
    }
  }
  assert.ok(total < 2_000_000, `gavefilene veier ${total} byte`);
});

test('midtgangen rundt figuren er fri for gaver på gulvet', () => {
  for (const {parts, at: [x, z], y = 0} of LAYOUT) {
    if (y === 0 && z > -2) assert.ok(Math.abs(x) >= .6, `${parts[0]} står i midtgangen`);
  }
});
