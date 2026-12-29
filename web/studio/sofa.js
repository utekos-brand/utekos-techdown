import {Vector3, Quaternion, MathUtils, Matrix4, BufferAttribute} from 'three';
import {createSeatPose} from './seat.js';
import {armFor, solveArm} from './hood.js';

// Sofasekvensen (eiers liste, steg 6–11): fra oppfestet modus går figuren bort til sofaen, snur seg og
// setter seg, løsner snoren og strekker ut til fullengde, tar på hetta, lener seg rolig bakover og
// hviler hendene i muffen. Referanse: eiers videoer IMG_3333–3356.
//
// Som hood.js og seat.js spiller den hovedanimasjonen (modusbytter, bilde 400–520) uendret og legger
// bein-, rygg- og armstillinger oppå. Plagget er skinnet til samme skjelett og følger med.
// Alt løses i modellens eget rom (mount i origo, uten dreining); studio.js plasserer og dreier etterpå
// med place(): posisjon på gulvet, retning og hvor mye bekkenet senkes.

const ramp = (a, b, t) => MathUtils.smoothstep(t, a, b);
const point = object => object.getWorldPosition(new Vector3());

// Andeler av klippet. Summen av fasene går fra 0 til 1.
const STAND = .05, WALK = .33, TURN = .41, SIT = .50, LOOSEN = .53, FULL = .66, HOOD = .69, HOOD_END = .82, LEAN = .84;
export const SOFA_PHASES = {STAND, WALK, TURN, SIT, LOOSEN, FULL, HOOD, HOOD_END, LEAN};

function rotateWorld(bone, axis, angle) {
  if (!angle) return;
  const parent = bone.parent.getWorldQuaternion(new Quaternion());
  const turn = new Quaternion().setFromAxisAngle(axis, angle);
  bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
  bone.updateWorldMatrix(false, true);
}

function angleTo(from, to) {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return from + d;
}

// Midtpunktet av en sydd muffåpning, skinnet med plagget.
function openingAnchor(model, sourceName) {
  let selected, vertex;
  const v = new Vector3(), sum = new Vector3();
  model.traverse(mesh => {
    if (!mesh.isMesh || selected) return;
    let node = mesh;
    while (node && !node.userData.source_object) node = node.parent;
    if (node?.userData.source_object !== sourceName) return;
    const count = mesh.geometry.attributes.position.count;
    for (let i = 0; i < count; i++) sum.add(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
    sum.divideScalar(count);
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      const d = mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).distanceToSquared(sum);
      if (d < best) { best = d; vertex = i; }
    }
    selected = mesh;
  });
  if (!selected) throw new Error('Mangler muffåpningen ' + sourceName + '.');
  return () => selected.getVertexPosition(vertex, new Vector3()).applyMatrix4(selected.matrixWorld);
}


// Plagget er under hoftene skinnet til bekkenet og lårene (ca. 60/20/20), ikke til leggene, så det
// står som et skjørt når figuren setter seg. Mens sofasekvensen spilles, vektes nedre del om til
// lår og legg på hver side, slik at posen følger beina; midtsømmen deles likt. Originalvektene
// legges tilbake for alle andre klipp.
const NOT_LEGS = /sleeve|cuff|muff|^Sleeve stitch|^Muff|^04 \||^Hood/i;

function createLegSkin(model, timeline) {
  let meshes = null;
  // Hvor mye hvert punkt skal følge låret og leggen regnes ut én gang, i oppfestet modus (bilde 520) med figuren
  // i hvilestilling, i modellens eget rom. Selve vektene bygges oppå de vektene plagget har i øyeblikket, siden
  // skuldrene (shoulder.js) bytter vekter når hetta tas av og på.
  function prepare() {
    if (meshes) return;
    meshes = [];
    timeline.seek(400 / 24);   // fullengde: posen henger da ned forbi knærne, så punktene under kneet følger leggen
    model.updateWorldMatrix(true, true);
    const toModel = new Matrix4().copy(model.matrixWorld).invert();
    const at = name => model.getObjectByName(name).getWorldPosition(new Vector3()).applyMatrix4(toModel);
    const thighL = at('thigh_l'), thighR = at('thigh_r');
    const hip = thighL.clone().add(thighR).multiplyScalar(.5);
    const knee = (at('calf_l').y + at('calf_r').y) / 2;
    const left = Math.sign(thighL.x - thighR.x) || 1;
    const v = new Vector3();
    model.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      let node = mesh;
      while (node && !node.userData.source_object) node = node.parent;
      const name = node?.userData.source_object || mesh.name;
      if (/^Mannekeng/.test(name) || NOT_LEGS.test(name)) return;
      const bones = mesh.skeleton.bones, idx = n => bones.findIndex(b => b.name === n);
      const ids = [idx('thigh_l'), idx('calf_l'), idx('thigh_r'), idx('calf_r')];
      if (ids.some(i => i < 0)) return;
      const toWorld = new Matrix4().multiplyMatrices(toModel, mesh.matrixWorld);
      const count = mesh.geometry.attributes.position.count;
      const factor = new Float32Array(count * 5); // f, lår v, legg v, lår h, legg h
      let changed = 0;
      for (let i = 0; i < count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(toWorld);
        const f = MathUtils.smoothstep(hip.y - v.y, .02, .14) * (1 - MathUtils.smoothstep(Math.abs(v.x - hip.x), .26, .34));
        if (f <= 0) continue;
        changed++;
        const l = MathUtils.smoothstep((v.x - hip.x) * left, -.035, .035), lower = MathUtils.smoothstep(knee - v.y, -.05, .05);
        factor.set([f, l * (1 - lower), l * lower, (1 - l) * (1 - lower), (1 - l) * lower], i * 5);
      }
      if (changed) meshes.push({geometry: mesh.geometry, ids, factor, derived: new Map(), sources: new Map()});
    });
  }
  function derive(m, sourceIndex, sourceWeight) {
    const count = sourceIndex.count, index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const f = m.factor[i * 5], map = new Map();
      for (let k = 0; k < 4; k++) {
        const w = sourceWeight.getComponent(i, k) * (1 - f), id = sourceIndex.getComponent(i, k);
        if (w > 0) map.set(id, (map.get(id) || 0) + w);
      }
      if (f > 0) for (let k = 0; k < 4; k++) {
        const w = m.factor[i * 5 + 1 + k] * f;
        if (w > 0) map.set(m.ids[k], (map.get(m.ids[k]) || 0) + w);
      }
      const top = [...map].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((t, [, w]) => t + w, 0) || 1;
      top.forEach(([bone, w], k) => { index[i * 4 + k] = bone; weight[i * 4 + k] = w / sum; });
    }
    return [new BufferAttribute(index, 4), new BufferAttribute(weight, 4)];
  }
  function apply(on) {
    for (const m of meshes || []) {
      const g = m.geometry, index = g.attributes.skinIndex, weight = g.attributes.skinWeight;
      const source = m.sources.get(index);
      if (on && !source) {
        if (!m.derived.has(index)) {
          const [di, dw] = derive(m, index, weight);
          m.derived.set(index, [di, dw]);
          m.sources.set(di, [index, weight]);
        }
        const [di, dw] = m.derived.get(index);
        g.setAttribute('skinIndex', di); g.setAttribute('skinWeight', dw);
      } else if (!on && source) {
        g.setAttribute('skinIndex', source[0]); g.setAttribute('skinWeight', source[1]);
      }
    }
  }
  return {prepare, apply};
}

export function createSofaPerformance(model, timeline, hood) {
  model.updateWorldMatrix(true, true);
  const seat = createSeatPose(model);
  const legSkin = createLegSkin(model, timeline);
  const bone = name => model.getObjectByName(name);
  const legs = ['l', 'r'].map(side => ({sign: side === 'l' ? 1 : -1, thigh: bone('thigh_' + side), calf: bone('calf_' + side), foot: bone('foot_' + side)}));
  const spine = ['spine_01', 'spine_02', 'spine_03'].map(bone);
  const head = bone('head');
  const arms = ['l', 'r'].map(side => armFor(model, side));
  model.traverse(node => {
    const source = node.userData.source_object;
    if (source && /^(07 \||Badge sewn edge)/.test(source)) arms[0].badge.push(node);
  });
  const openings = [openingAnchor(model, 'Muff side opening 1'), openingAnchor(model, 'Muff side opening -1')];
  const muffCenter = openingAnchor(model, '05 | insulated hand muff');
  const saved = new Map();
  const save = node => { if (!saved.has(node)) saved.set(node, [node.position.clone(), node.quaternion.clone(), node.scale.clone()]); };

  // Gangen: korte skritt, slik plagget tillater i oppfestet modus (IMG_3341–3342).
  const STEP = .16;
  function walkLegs(phase, amount, side) {
    for (const leg of legs) {
      const swing = Math.sin(phase + (leg.sign > 0 ? 0 : Math.PI));
      const forwardSwing = Math.max(0, Math.cos(phase + (leg.sign > 0 ? 0 : Math.PI)));
      save(leg.thigh); save(leg.calf);
      rotateWorld(leg.thigh, side, -MathUtils.degToRad(7) * swing * amount);
      rotateWorld(leg.calf, side, MathUtils.degToRad(12) * forwardSwing * amount);
    }
  }

  return {
    // Av når et annet klipp vises, så plagget får tilbake sine opprinnelige vekter.
    off() { legSkin.apply(false); },
    reset() {
      seat.reset();
      for (const [node, [p, q, s]] of saved) { node.position.copy(p); node.quaternion.copy(q); node.scale.copy(s); }
      saved.clear();
    },
    // seat = {x, z, yaw, height}: setets midtpunkt på gulvet i verdensrom, retningen figuren ser når den
    // sitter (0 = mot +z), og bekkenets høyde over gulvet. start = {x, z, yaw} der figuren står ved start.
    // Returnerer {x, z, yaw, drop}: hvor modellen skal stå, dreining og hvor mye den senkes.
    seek(p, {seat: s, start}) {
      legSkin.prepare();
      // 1. Hovedanimasjonen: oppfestet (520) til setet, så snoren løsnes og plagget strekkes ut (520 → 400).
      const stretch = ramp(LOOSEN, FULL, p);
      timeline.seek(MathUtils.lerp(520, 400, stretch) / 24);
      model.updateWorldMatrix(true, true);
      // 2. Hetta: nede til steg 9, deretter tas den på med begge hender.
      const hoodOn = p >= HOOD && p < HOOD_END + .02;
      if (hoodOn) hood.seek('on', ramp(HOOD, HOOD_END, p) * 6, {frame: 400});
      else hood.cloth(p < HOOD ? 1 : 0);
      // Lår og legg overtar plagget først når gangen er over; under gangen henger det rett fra hoftene.
      legSkin.apply(p >= TURN);
      model.updateWorldMatrix(true, true);

      const ankles = legs.reduce((v, leg) => v.add(point(leg.foot)), new Vector3()).multiplyScalar(.5);
      const forward = new Vector3(0, 0, 1);
      const side = new Vector3(1, 0, 0);

      // 3. Veien: snu mot sofaen, gå, snu ryggen til setet, sett seg.
      const front = new Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      const approach = new Vector3(s.x, 0, s.z).addScaledVector(front, .40);
      const from = new Vector3(start.x, 0, start.z);
      const path = approach.clone().sub(from);
      const distance = path.length();
      const heading = Math.atan2(path.x, path.z);
      const walk = ramp(STAND, WALK, p);
      const turnToPath = ramp(STAND, STAND + .06, p);
      const turnToSeat = ramp(WALK - .02, TURN, p);
      let yaw = MathUtils.lerp(start.yaw, angleTo(start.yaw, heading), turnToPath);
      yaw = MathUtils.lerp(yaw, angleTo(yaw, s.yaw), turnToSeat);
      const position = from.clone().addScaledVector(path, walk);
      const sit = ramp(TURN, SIT, p);
      position.lerp(new Vector3(s.x, 0, s.z), sit);

      // Skritt: gangen under veien, og to små tråkk på stedet mens figuren snur seg.
      const steps = Math.max(2, Math.round(distance / STEP));
      const stepping = (p > STAND && p < TURN) ? 1 - sit : 0;
      const phase = Math.PI * (steps * walk + 2 * turnToSeat);
      const moving = Math.min(ramp(STAND, STAND + .03, p), 1 - ramp(TURN - .02, TURN, p));
      if (stepping > 0) walkLegs(phase, moving, side);

      // 4. Sittestilling, blandet inn mens bekkenet senkes.
      let drop = 0;
      if (sit > 0) {
        const before = legs.flatMap(leg => [leg.thigh, leg.calf, leg.foot]).map(node => node.quaternion.clone());
        drop = seat.apply({pelvisHeight: s.height, ground: ankles.y - .068}) * sit;
        legs.flatMap(leg => [leg.thigh, leg.calf, leg.foot]).forEach((node, i) => {
          node.quaternion.copy(before[i].slerp(node.quaternion.clone(), sit));
          node.updateWorldMatrix(false, true);
        });
        // Overkroppen bøyer seg litt fram mens den setter seg, og retter seg opp igjen.
        const bend = .16 * Math.sin(Math.PI * sit);
        for (const b of spine) { save(b); rotateWorld(b, side, bend / spine.length); }
      }

      // 5. Lene seg rolig bakover mot ryggputa, hodet følger halvveis.
      const lean = ramp(LEAN, LEAN + .08, p);
      if (lean > 0) {
        for (const b of spine) { save(b); rotateWorld(b, side, -MathUtils.degToRad(17) * lean / spine.length); }
        save(head); rotateWorld(head, side, MathUtils.degToRad(6) * lean);
      }
      model.updateWorldMatrix(true, true);

      // 6. Hendene: snoren løsnes ved kanten (steg 8), så hviler hendene i muffen (steg 11).
      const loosen = ramp(SIT, SIT + .015, p) * (1 - ramp(LOOSEN + .07, LOOSEN + .10, p));
      const rest = ramp(LEAN + .02, LEAN + .10, p);
      const center = muffCenter();
      for (const [i, arm] of arms.entries()) {
        const weight = Math.max(loosen, rest);
        if (weight <= 0) continue;
        for (const node of [arm.upper, arm.lower, arm.hand, arm.thumbBase, ...arm.twists, ...arm.badge, ...arm.fingers, ...arm.pinch.flatMap(d => d.joints)]) save(node);
        let goal, direction;
        if (rest >= loosen) {
          const opening = openings[i]();
          goal = opening.clone().lerp(center, .35).addScaledVector(side, arm.sign * .015);
          direction = center.clone().sub(opening).setY(0).normalize();
        } else {
          // Snoren sitter i nedre kant foran; hendene drar den ut mot sidene.
          const knee = point(legs[i].calf);
          goal = knee.clone().addScaledVector(forward, .10).addScaledVector(side, arm.sign * (.04 + .06 * ramp(SIT + .01, LOOSEN + .06, p)));
          direction = new Vector3(-arm.sign * .3, -.6, .5).normalize();
        }
        solveArm(arm, goal, direction, weight);
      }
      model.updateWorldMatrix(true, true);
      return {x: position.x, z: position.z, yaw, drop};
    }
  };
}
