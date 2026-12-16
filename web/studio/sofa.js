import {Vector3, Quaternion, MathUtils} from 'three';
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


// Ett lukket plagg rundt begge bein. I R13 flyttes stoffet opptil 25 cm når
// snoren strammes. Bruk høyden ETTER formnøklene for å finne kneet, også
// for sømmer, baklomme og løpegang. Ikke bind disse til hvert sitt bein.
const LOWER = /^(01 \||10 \||Body seam|Bottom drawcord|Hem lining)/;

function createLegSkin(model) {
  const parts = [];
  const at = name => model.worldToLocal(point(model.getObjectByName(name)));
  const hip = at('thigh_l').lerp(at('thigh_r'), .5);
  const knee = (at('calf_l').y + at('calf_r').y) / 2;
  const sign = Math.sign(at('thigh_l').x - hip.x);
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    let node = mesh;
    while (node && !node.userData.source_object) node = node.parent;
    if (!LOWER.test(node?.userData.source_object || mesh.name)) return;
    const geometry = mesh.geometry, rest = geometry.attributes.position;
    const ids = ['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']
      .map(name => mesh.skeleton.bones.findIndex(b => b.name === name));
    if (ids.some(i => i < 0)) throw new Error('Mangler bein for sittestillingen.');
    const rows = [];
    for (let i = 0; i < rest.count; i++) {
      if (rest.getY(i) < hip.y) rows.push(i);
    }
    if (rows.length) parts.push({mesh, geometry, ids, rows, rest, posed: rest.clone(), variants: new Map()});
  });

  // Behold skuldervektene som hood.js velger. Bruk egne buffere og lever
  // originalene tilbake både ved baklengs spoling og ved klippbytte.
  function apply(sit, time) {
    for (const part of parts) {
      const {mesh, geometry: g, ids, rows, rest, posed} = part;
      if (part.active && g.attributes.skinIndex === part.active.index) {
        g.setAttribute('skinIndex', part.active.sourceIndex);
        g.setAttribute('skinWeight', part.active.sourceWeight);
      }
      if (!sit) {
        g.setAttribute('position', rest);
        part.active = null;
        continue;
      }
      const {skinIndex: sourceIndex, skinWeight: sourceWeight} = g.attributes;
      let skin = part.variants.get(sourceIndex);
      if (!skin) {
        skin = {sourceIndex, sourceWeight, index: sourceIndex.clone(), weight: sourceWeight.clone()};
        part.variants.set(sourceIndex, skin);
      }
      if (part.active !== skin || part.sit !== sit || part.time !== time) {
        const active = [];
        mesh.morphTargetInfluences?.forEach((w, i) => {
          if (w) active.push({w, delta: g.morphAttributes.position[i]});
        });
        const [pelvis, tl, tr, cl, cr] = ids;
        for (const i of rows) {
          const x = rest.getX(i), y = rest.getY(i);
          let height = y;
          for (const {w, delta} of active) height += w * delta.getY(i);
          const left = ramp(-.22, .22, (x - hip.x) * sign);
          const thigh = ramp(.01, .17, hip.y - height);
          const calf = ramp(-.13, .13, knee - height);
          if (thigh < 1) {
            skin.index.setXYZW(i, pelvis, tl, tr, 0);
            skin.weight.setXYZW(i, 1 - thigh, left * thigh, (1 - left) * thigh, 0);
          } else {
            skin.index.setXYZW(i, tl, tr, cl, cr);
            skin.weight.setXYZW(i, left * (1 - calf), (1 - left) * (1 - calf), left * calf, (1 - left) * calf);
          }
          // Fordel overskuddslengden under kneet før skinning. Foten
          // står nærmere loddrett enn i grunnmodellen. Hold falden over tærne.
          const below = Math.max(0, knee - height) * sit;
          posed.setY(i, y + .366 * below);
          posed.setZ(i, rest.getZ(i) - .062 * below);
        }
        posed.needsUpdate = skin.index.needsUpdate = skin.weight.needsUpdate = true;
        part.sit = sit;
        part.time = time;
      }
      part.active = skin;
      g.setAttribute('position', posed);
      g.setAttribute('skinIndex', skin.index);
      g.setAttribute('skinWeight', skin.weight);
    }
  }
  return {apply};
}

export function createSofaPerformance(model, timeline, hood) {
  model.updateWorldMatrix(true, true);
  const seat = createSeatPose(model);
  const legSkin = createLegSkin(model);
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
      // 1. Hovedanimasjonen: oppfestet (520) til setet, så snoren løsnes og plagget strekkes ut (520 → 400).
      const stretch = ramp(LOOSEN, FULL, p);
      timeline.seek(MathUtils.lerp(520, 400, stretch) / 24);
      model.updateWorldMatrix(true, true);
      // 2. Hetta: nede til steg 9, deretter tas den på med begge hender.
      const hoodOn = p >= HOOD && p < HOOD_END + .02;
      if (hoodOn) hood.seek('on', ramp(HOOD, HOOD_END, p) * 6, {frame: 400});
      else hood.cloth(p < HOOD ? 1 : 0);
      // Lår og legg overtar plagget først når gangen er over; under gangen henger det rett fra hoftene.
      const sit = ramp(TURN, SIT, p);
      legSkin.apply(sit, timeline.time);
      model.updateWorldMatrix(true, true);

      const ankles = legs.reduce((v, leg) => v.add(point(leg.foot)), new Vector3()).multiplyScalar(.5);
      const forward = new Vector3(0, 0, 1);
      const side = new Vector3(1, 0, 0);

      // 3. Veien: snu mot sofaen, gå, snu ryggen til setet, sett seg.
      const front = new Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      // Det bakte setepunktet ligger ved ryggputa. Gi også baklommen
      // klaring mot forkanten når leggen går ned langs sitteputa.
      const seated = new Vector3(s.x, 0, s.z).addScaledVector(front, s.offset ?? 0);
      const approach = seated.clone().addScaledVector(front, .45);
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
        seat.apply({pelvisHeight: s.height, ground: ankles.y - .068, enclosed: true});
        legs.flatMap(leg => [leg.thigh, leg.calf, leg.foot]).forEach((node, i) => {
          node.quaternion.copy(before[i].slerp(node.quaternion.clone(), sit));
          node.updateWorldMatrix(false, true);
        });
        // Føttene står i ro mens hoftene går i bue. En lineær senking
        // av bekkenet presset føttene gjennom gulvet midt i bevegelsen.
        const planted = point(legs[0].foot).lerp(point(legs[1].foot), .5);
        drop = planted.y - ankles.y;
        position.copy(approach).addScaledVector(front, ankles.z - planted.z);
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
