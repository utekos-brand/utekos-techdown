import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ProductTimeline } from '../../../timeline.mjs';
import { createFloor } from '../../../motions.mjs';
import { finishGarment } from '../../../garment-trim.mjs';
import { installZipperClearance } from '../../../zipper-clearance.mjs';
import { createSofaPerformance } from '../../sofa.js';
import { createHoodPerformance } from '../../hood.js';
import { installFloorContact } from '../../floor-contact.js';
import { loadJulestue } from '../../julestue.js';
import { createLightRig } from '../../lights.js';
import { applyClothCreases, applyStudioClothFinish } from '../../cloth-finish.js';
import { clamp, clips, type Clip, type View } from './options';

async function loadModel(signal: AbortSignal) {
  const response = await fetch(process.env.NEXT_PUBLIC_MODEL!, { signal });
  if (!response.ok || !response.body) throw new Error('TechDown ' + response.status);
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  signal.throwIfAborted();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
}

function dispose(root: T.Object3D) {
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  root.traverse(obj => {
    if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
    if (obj instanceof T.Light && obj.shadow) obj.shadow.dispose();
    if (obj instanceof T.Mesh || obj instanceof T.Points) {
      obj.geometry.dispose();
      if (obj instanceof T.InstancedMesh) obj.dispose();
      for (const mat of [obj.material].flat()) materials.add(mat);
    }
  });
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value instanceof T.Texture) textures.add(value);
    mat.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

export async function openScene(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(29, 1, .05, 100);
  const mount = new T.Group();
  scene.add(mount);
  renderer.toneMapping = T.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.background = new T.Color('#081a12');
  signal.addEventListener('abort', () => {
    dispose(scene);
    renderer.dispose();
  }, { once: true });

  const [{ scene: model, animations }, room] = await Promise.all([
    loadModel(signal).then(gltf => {
      if (signal.aborted) dispose(gltf.scene);
      else mount.add(gltf.scene);
      return gltf;
    }),
    loadJulestue('/studio/assets/julestue/').then(group => {
      if (signal.aborted) dispose(group);
      else scene.add(group);
      return group;
    }),
  ]);
  signal.throwIfAborted();
  const seat = room.userData.seat;
  if (!seat) throw new Error('Julestuen mangler sete.');
  const lights = createLightRig(scene, renderer);
  const pmrem = new T.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const reflection = pmrem.fromScene(studio, .04);
  signal.addEventListener('abort', () => reflection.dispose(), { once: true });
  scene.environment = reflection.texture;
  studio.dispose();
  pmrem.dispose();

  applyStudioClothFinish(model);
  const motion = new ProductTimeline(model, animations);
  signal.addEventListener('abort', () => motion.dispose(), { once: true });
  model.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return;
    obj.frustumCulled = false;
    obj.castShadow = obj.receiveShadow = true;
    if (obj.material.name?.startsWith('Mannekeng')) {
      obj.material.color.set('#535358');
      obj.material.roughness = .85;
    }
  });
  const bounds = new T.Box3().setFromObject(model, true);
  const hem = installFloorContact(model);
  applyClothCreases(model);
  finishGarment(model);
  const hood = createHoodPerformance(model, motion);
  const sofa = createSofaPerformance(model, motion, hood);
  const align = installZipperClearance(model);
  const contact = createFloor(0, bounds);
  contact.scale.set(.53, .41, 1);
  scene.add(contact);
  const cushion = contact.clone();
  cushion.scale.set(.44, .23, 1);
  scene.add(cushion);

  const { lerp, smoothstep, degToRad } = T.MathUtils;
  const frames = { parka: [0, 273], jacket: [273, 345], raise: [400, 520] };
  const target = new T.Vector3();
  let pose = '';
  function render(clip: Clip, time: number, view: View) {
    const p = time / clips[clip].duration;
    const sit = clip === 'sofa' ? smoothstep(p, .40, .51) : 0;
    if (pose !== clip + time) {
      pose = clip + time;
      mount.position.set(0, 0, 0);
      mount.rotation.y = 0;
      mount.updateMatrixWorld(true);
      hood.reset();
      sofa.reset();
      hood.clearCloth();
      let place = { x: 0, z: 0, drop: 0, yaw: -.22 };
      if (clip === 'sofa') {
        place = sofa.seek(p, { seat, start: place });
      } else {
        sofa.off();
        const [from, to] = frames[clip];
        motion.seek(lerp(from, to, smoothstep(p, .04, .96)) / 24);
      }
      align();
      mount.updateMatrixWorld(true);
      hem.update();
      mount.position.set(place.x, -hem.height - place.drop, place.z);
      mount.rotation.y = place.yaw;
      contact.position.set(place.x + Math.sin(place.yaw) * sit * .43, .012,
        place.z + Math.cos(place.yaw) * sit * .43);
      cushion.visible = sit > .88;
      cushion.position.set(place.x, .384, place.z);
      cushion.rotation.z = place.yaw;
      room.userData.setTime(time);
    }
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio, 2, 1850 / Math.max(w, h));
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    const aspect = camera.aspect = w / h;
    const wide = smoothstep(aspect, .82, 1.85);
    const orbit = degToRad(view.angle + 17 * sit);
    const away = smoothstep(Math.abs(view.angle), 0, 32);
    const zoom = clamp(view.zoom / 100, .85, 1.85);
    const spread = wide * (1 - away) * (1 - smoothstep(zoom, 1, 1.45));
    const compact = 1 - smoothstep(h, 520, 790);
    const distance = Math.max(2.1 / aspect, lerp(5.35, 4.72 + spread * 1.04, sit) + .4 * compact) / zoom;
    const offset = lerp(.13, .73, spread) * sit;
    target.set(mount.position.x - offset * Math.cos(orbit),
      lerp(.69, .56 + spread * .34, sit) - .1 * compact, mount.position.z + offset * Math.sin(orbit));
    target.y = lerp(target.y, .68, smoothstep(zoom, 1, 1.65));
    camera.position.set(distance * Math.sin(orbit), lerp(.52, .97, sit), distance * Math.cos(orbit)).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    lights.illuminate({ progress: p, power: view.light, x: mount.position.x, z: mount.position.z });
    renderer.render(scene, camera);
  }
  return { render };
}
