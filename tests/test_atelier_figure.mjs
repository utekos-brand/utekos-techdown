import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {figureOf, readGlb} from '../scripts/figur/glb.mjs';

const site = new URL('../site/', import.meta.url);
const model = fs.readFileSync(new URL('index.html', site), 'utf8').match(/liten-[0-9a-f]+\.bin/)[0];
const master = await readGlb(new URL(model, site)), atelier = await readGlb(new URL('../assets/characters/Atelier.glb', import.meta.url));
const before = figureOf(master), after = figureOf(atelier, 'Atelier');

// Bindestillingen til hvert bein, lest fra den inverse bindematrisen (stiv transformasjon).
function restPoints({read}, figure) {
  const m = read(figure.skin.inverseBindMatrices).array, points = new Map();
  for (const [i, name] of figure.joints.entries()) {
    const o = i * 16, t = [m[o + 12], m[o + 13], m[o + 14]];
    points.set(name, [0, 1, 2].map(k => -(m[o + k * 4] * t[0] + m[o + k * 4 + 1] * t[1] + m[o + k * 4 + 2] * t[2])
      / (m[o + k * 4] ** 2 + m[o + k * 4 + 1] ** 2 + m[o + k * 4 + 2] ** 2)));
  }
  return points;
}
function vertices({read}, figure) {
  return figure.mesh.primitives.map(p => ({
    material: p.material, position: read(p.attributes.POSITION).array,
    joints: read(p.attributes.JOINTS_0).array, weights: read(p.attributes.WEIGHTS_0).array,
  }));
}

test('Atelier-figuren bruker masterens skjelett i samme bindestilling', () => {
  assert.deepEqual([...after.joints].sort(), [...before.joints].sort());
  const a = restPoints(master, before), b = restPoints(atelier, after);
  for (const [name, p] of a) {
    const q = b.get(name), miss = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    assert.ok(miss < 1e-4, `${name} er flyttet ${(miss * 1000).toFixed(2)} mm`);
  }
});

test('hendene er masterens hender, punkt for punkt', () => {
  // Rutenett på 1 mm; et punkt regnes som uendret når masteren har et punkt nærmere enn 0,05 mm.
  const cell = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`, grid = new Map();
  for (const part of vertices(master, before)) {
    for (let i = 0; i < part.position.length; i += 3) {
      const id = cell(part.position[i], part.position[i + 1], part.position[i + 2]);
      if (!grid.has(id)) grid.set(id, []);
      grid.get(id).push(i, part.position);
    }
  }
  function known(p, i) {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const near = grid.get(cell(p[i] + dx / 1000, p[i + 1] + dy / 1000, p[i + 2] + dz / 1000)) ?? [];
      for (let k = 0; k < near.length; k += 2) {
        const j = near[k], q = near[k + 1];
        if (Math.hypot(p[i] - q[j], p[i + 1] - q[j + 1], p[i + 2] - q[j + 2]) < 5e-5) return true;
      }
    }
    return false;
  }
  const hands = new Set(after.joints.flatMap((name, i) => /^(hand|index|middle|ring|pinky|thumb)/.test(name) ? [i] : []));
  let checked = 0;
  for (const part of vertices(atelier, after)) {
    for (let v = 0; v < part.position.length / 3; v++) {
      let lead = 0;
      for (let k = 1; k < 4; k++) if (part.weights[v * 4 + k] > part.weights[v * 4 + lead]) lead = k;
      if (!hands.has(part.joints[v * 4 + lead])) continue;
      assert.ok(known(part.position, v * 3), 'et håndpunkt er flyttet');
      checked++;
    }
  }
  assert.ok(checked > 2000, `bare ${checked} håndpunkter funnet`);
});

test('figuren er lett nok for nettet og har de tre flatene studioet farger', () => {
  const names = atelier.json.materials.map(m => m.name).sort();
  assert.deepEqual(names, ['Atelier | hud', 'Atelier | støvel', 'Atelier | ull']);
  const parts = vertices(atelier, after);
  const triangles = after.mesh.primitives.reduce((sum, p) => sum + atelier.json.accessors[p.indices].count / 3, 0);
  assert.ok(triangles < 32000, `${triangles} trekanter`);
  for (const part of parts) {
    for (let v = 0; v < part.weights.length; v += 4) {
      const sum = part.weights[v] + part.weights[v + 1] + part.weights[v + 2] + part.weights[v + 3];
      assert.ok(Math.abs(sum - 1) < 1e-3, 'vektene summerer ikke til 1');
    }
  }
  assert.ok(fs.statSync(new URL('../assets/characters/Atelier.glb', import.meta.url)).size < 1_200_000);
});
