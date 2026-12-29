import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {ProductTimeline} from '../timeline.mjs';
import {installFloorContact} from './floor-contact.js';
import {applyClothCreases, applyStudioClothFinish} from './cloth-finish.js';

// Gange mellom stedene i et miljø. Figuren går med den ekte bevegelsen «Oppjustert og gå» fra
// produktviseren: plagget løftes til oppjustert lengde og figuren går fire skritt, med
// stoffsimulert plagg i hvert bilde. Bevegelsen ligger i en egen modellfil som hentes først når
// et klipp trenger den. Bekkenet flytter seg fram i modellen (rotbevegelse), så figurens feste står
// stille under hele bevegelsen, og kameraet følger bekkenets vei.

const FPS = 24;

// Hvor bekkenet står i forhold til startpunktet, per bilde (x, z i modellens rom, y opp).
function measureTravel(model, timeline, frames) {
  const pelvis = model.getObjectByName('pelvis');
  if (!pelvis) throw new Error('Gangen mangler bekkenbeinet.');
  const point = new T.Vector3(), path = [];
  for (let f = 0; f <= frames; f++) {
    timeline.seek(Math.min(timeline.duration, f / FPS));
    model.updateMatrixWorld(true);
    pelvis.getWorldPosition(point);
    path.push(point.clone());
  }
  const first = path[0].clone();
  for (const p of path) { p.sub(first); p.y = 0; }
  timeline.seek(0);
  return path;
}

export function createWalker(motion) {
  let loading = null, walker = null;
  async function load() {
    if (!motion) throw new Error('Studioet er bygget uten gangebevegelsen.');
    const response = await fetch('../' + motion.url);
    if (!response.ok) throw new Error('Gangen svarte med HTTP ' + response.status);
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {scene: model, animations} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
    const timeline = new ProductTimeline(model, animations);
    if (Math.abs(timeline.duration - motion.frames / FPS) > 1.5 / FPS) throw new Error('Gangen har feil lengde.');
    applyStudioClothFinish(model);
    const contact = installFloorContact(model);
    applyClothCreases(model);
    const mannequin = [];
    model.traverse(m => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      for (const mat of [m.material].flat()) if (mat.name?.startsWith('Mannekeng') && !mannequin.includes(mat)) mannequin.push(mat);
    });
    const travel = measureTravel(model, timeline, motion.frames);
    const walkStart = (motion.steps.find(([, text]) => /går/i.test(text))?.[0] ?? 1) / FPS;
    walker = {
      model, timeline, contact, mannequin, motion,
      duration: timeline.duration,
      ground: contact.height,
      walkStart,
      distance: travel[travel.length - 1].length(),
      // Bekkenets forflytning (modellens rom) ved en tid i bevegelsen, mykt mellom bildene.
      travelAt(time) {
        const f = T.MathUtils.clamp(time * FPS, 0, travel.length - 1), i = Math.min(Math.floor(f), travel.length - 2);
        return travel[i].clone().lerp(travel[i + 1], f - i);
      },
      // Andel av gangen som er gått (0 før første skritt, 1 når figuren står igjen).
      progressAt(time) { return walker.distance ? walker.travelAt(time).length() / walker.distance : 0; },
    };
    return walker;
  }
  return {
    get ready() { return walker; },
    load() { loading ||= load().catch(error => { loading = null; throw error; }); return loading; },
  };
}

// Klippets tid gir tiden i bevegelsen. Et klipp som er kortere enn bevegelsen hopper over starten
// av løftet, så gangen alltid kommer med; et lengre klipp får rolig stillstand før og etter.
export function walkTime(time, total, duration) {
  const lead = Math.max(0, duration - total), pad = Math.max(0, (total - duration) / 2);
  return T.MathUtils.clamp(time + lead - pad, 0, duration);
}
