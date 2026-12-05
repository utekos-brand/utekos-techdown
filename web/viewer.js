import * as THREE from 'three';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {setView, fitProductView, trackPoseBounds, VIEW_PRESETS} from './views.mjs';
import {ProductTimeline, stepLabel, zipperSegment, TRANSFORM_END, RAISED_START, RAISED_END, WAIST_START, WAIST_END, hasRaised, inRaised, inWaist} from './timeline.mjs';
import {installZipperDrag} from './zipper-drag.mjs';
import {createBackLength} from './back-length.mjs';

import {installModeGuide} from './mode-guide.mjs';
import {createWaistAdjustment} from './waist.mjs';
import {installMotions, motionBounds, createFloor} from './motions.mjs';

const scene = new THREE.Scene();
const waistRange = document.querySelector('#waist-range');
let waist;
let loadedModel = null;
let timeline = null;
let backLength = null;
let guide;
let draggableFront = false;
let frames = 0;
let motions = null;
// Lerretet er gjennomsiktig: miljøet og lyssonen bak modellen ligger i siden (template.html).
scene.background = null;
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, .01, 100);
function createRenderer() {
  try { return new THREE.WebGLRenderer({antialias:true, alpha:true}); }
  catch (error) {
    document.querySelector('#status').textContent = 'Denne nettleseren kunne ikke starte 3D-visningen. Du finner plaggmålene i størrelsesguiden.';
    throw error;
  }
}
const renderer = createRenderer();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = window.WEB_EXPOSURE;
const stage = document.querySelector('#stage');
stage.appendChild(renderer.domElement);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
controls.target.set(0,1.03,0);
controls.minDistance = .07;
controls.maxDistance = 8;
let environmentTarget=null;
function rebuildEnvironment() {
  const generator=new THREE.PMREMGenerator(renderer);
  const room=new RoomEnvironment();
  const previous=environmentTarget;
  environmentTarget=generator.fromScene(room,.04);
  scene.environment=environmentTarget.texture;
  previous?.dispose();
  room.dispose();
  generator.dispose();
}
rebuildEnvironment();
scene.environmentIntensity = 1.6;
const rearKey = new THREE.DirectionalLight('#ffffff',2.2);
rearKey.position.set(-2,3,-4);scene.add(rearKey);
const frontFill = new THREE.DirectionalLight('#ffffff',.8);
frontFill.position.set(2,2,3);scene.add(frontFill);
// In the drawcord step, show the internal hardware over the intact front panel.
const cordLayer = 1;
let revealCord = false;
renderer.info.autoReset = false;
const draw = () => {
  renderer.info.reset();
  renderer.render(scene,camera);
  if (revealCord) {
    const mask=camera.layers.mask, background=scene.background, autoClear=renderer.autoClear;
    try {
      renderer.autoClear=false;
      scene.background=null;
      camera.layers.set(cordLayer);
      renderer.clearDepth();
      renderer.render(scene,camera);
    } finally {
      camera.layers.mask=mask;
      scene.background=background;
      renderer.autoClear=autoClear;
    }
  }
  guide?.position();
  frames++;
};
renderer.domElement.addEventListener('webglcontextrestored',()=>{rebuildEnvironment();draw();});
// Safari pauses animation frames in a background window; paint user actions too.
controls.addEventListener('change',draw);
addEventListener('visibilitychange',draw);
let wholeView = 'reset';
let poseBounds;
let framedLength;
function frameGarment() {
  if (!wholeView || !loadedModel) return;
  const motion = motions?.active;
  if (motion) {
    // Hele bevegelsen (figuren går fram) får plass, så kameraet står stille under avspillingen.
    setView(camera, controls, fitProductView(motion.gltf.scene, camera, VIEW_PRESETS[wholeView], motion.bounds));
    return;
  }
  setView(camera, controls, fitProductView(loadedModel, camera, VIEW_PRESETS[wholeView], poseBounds()));
  framedLength = backLength ? Math.round(backLength.measure()) : undefined;
}
setView(camera, controls, VIEW_PRESETS.reset);
controls.addEventListener('start', () => { wholeView = null; });
// Synlige zoomknapper på scenen: kameraet flyttes mot eller fra målpunktet, innenfor kontrollenes grenser.
let zoomAnimation = 0;
function zoomBy(factor) {
  wholeView = null;
  cancelAnimationFrame(zoomAnimation);
  const target = controls.target.clone();
  const from = camera.position.clone().sub(target);
  const to = from.clone().setLength(THREE.MathUtils.clamp(from.length() * factor, controls.minDistance, controls.maxDistance));
  const apply = t => { setView(camera, controls, {position: target.clone().add(from.clone().lerp(to, t)).toArray(), target: target.toArray()}); draw(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(1);
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / 220);
    apply(1 - (1 - t) ** 3);
    if (t < 1) zoomAnimation = requestAnimationFrame(step);
  };
  zoomAnimation = requestAnimationFrame(step);
}
document.querySelector('#zoom-in').onclick = () => zoomBy(.78);
document.querySelector('#zoom-out').onclick = () => zoomBy(1.28);
for (const [name, preset] of Object.entries(VIEW_PRESETS)) {
  document.getElementById(name).onclick = () => {
    if (['reset', 'front', 'back'].includes(name)) {
      wholeView = name;
      frameGarment();
    } else {
      wholeView = null;
      setView(camera, controls, preset);
    }
  };
}
const progress = document.querySelector('#progress');
const raisedRange = document.querySelector('#raised-range');
// Omstillingen og oppjustert modus deler tidslinje, men har hver sin glidebryter.
const transformEnd = () => Math.min(timeline.duration, TRANSFORM_END);
const opening = document.querySelector('#opening');
const lengthRange = document.querySelector('#length-range');
const lengthNumber = document.querySelector('#length-number');
function setLength(value) {
  if (!backLength || !Number.isInteger(value) || value < 80 || value > 152) return;
  backLength.set(value);
  updateMotion();
  draw();
}
lengthRange.oninput = () => setLength(lengthRange.valueAsNumber);
lengthNumber.onfocus = () => {
  timeline?.pause();
  updateMotion();
  lengthNumber.select();
};
lengthNumber.oninput = () => setLength(lengthNumber.valueAsNumber);
lengthNumber.onblur = () => { if (backLength) lengthNumber.value = Math.round(backLength.measure()); };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touchInput = matchMedia('(pointer: coarse)');
const updateMotion = () => {
  if (!timeline) return;
  if (waist && (timeline.time > 0 || timeline.playing) && waist.amount) {
    waist.set(0);
    waistRange.value = '0';
    waistRange.setAttribute('aria-valuetext','Slakk');
  }
  const segment = zipperSegment(timeline.time);
  const fraction = segment
    ? Math.max(0, Math.min(1, (timeline.time - segment.closed) / (segment.open - segment.closed)))
    : timeline.time > 273 / 24 ? 0 : 1;
  opening.disabled = !segment;
  opening.value = String(Math.round(1000 * fraction));
  opening.setAttribute('aria-valuetext', fraction === 0 ? 'Lukket' : fraction === 1 ? 'Åpen' : 'Delvis åpen');
  const raised = inRaised(timeline.time), tightening = inWaist(timeline.time);
  progress.value = String(raised || tightening ? 0 : Math.round(Math.min(1, timeline.time / transformEnd()) * 1000));
  const label = stepLabel(timeline.time,timeline.playing && timeline.direction === -1,hasRaised(timeline));
  progress.setAttribute('aria-valuetext', raised || tightening ? 'Langform' : label);
  if (hasRaised(timeline)) {
    // Livet i langform er ekte animasjon i denne modellen (bilde 346–392).
    const percent = tightening ? Math.round(Math.min(1, (timeline.time - WAIST_START) / (WAIST_END - WAIST_START)) * 100) : 0;
    waistRange.value = String(percent);
    // Skyveren følger tidslinjen, så teksten sier hva som skjer, ikke en prosent av strammingen.
    waistRange.setAttribute('aria-valuetext', percent === 0 ? 'Slakk' : label);
  }
  if (hasRaised(timeline)) {
    raisedRange.value = String(raised ? Math.round((timeline.time - RAISED_START) / (RAISED_END - RAISED_START) * 1000) : 0);
    raisedRange.setAttribute('aria-valuetext', raised ? label : 'Langform');
  }
  document.querySelector('#step').textContent = label;
  document.querySelector('#pause').disabled = !timeline.playing;
  if (backLength) {
    const cm = Math.round(backLength.measure());
    if (wholeView && cm !== framedLength) frameGarment();
    lengthRange.value = cm;
    lengthNumber.value = cm;
    lengthRange.setAttribute('aria-valuetext', cm + ' centimeter');
  }
};
const goTo = time => {
  if (!timeline) return;
  // Fra oppjustert eller livsstramming tilbake til omstillingen: start i langform (bilde 346, 400 og 1 er samme form).
  if (timeline.time > TRANSFORM_END + 1e-6 && time <= TRANSFORM_END) timeline.seek(0);
  if (reducedMotion.matches) { timeline.pause(); timeline.seek(time); }
  else timeline.play(time >= timeline.time ? 1 : -1, time);
  updateMotion(); draw();
};
document.querySelector('#long').onclick = () => goTo(0);
document.querySelector('#parka').onclick = () => { if (timeline) goTo(Math.min(273 / 24, timeline.duration)); };
document.querySelector('#play').onclick = () => {
  if (!timeline) return;
  if (inRaised(timeline.time) || timeline.time >= transformEnd()) timeline.seek(0);
  goTo(transformEnd());
};
document.querySelector('#raised').onclick = () => {
  if (!timeline || !hasRaised(timeline)) return;
  if (!inRaised(timeline.time) || timeline.time >= RAISED_END - 1e-6) timeline.seek(RAISED_START);
  goTo(RAISED_END);
};
raisedRange.oninput = () => {
  if (!timeline || !hasRaised(timeline)) return;
  const part = Number(raisedRange.value) / 1000;
  // Helt til venstre er langform i bilde 0 (samme form som bilde 400), så frontkontrollene virker.
  timeline.pause(); timeline.seek(part === 0 ? 0 : RAISED_START + part * (RAISED_END - RAISED_START));
  updateMotion(); draw();
};
document.querySelector('#pause').onclick = () => { timeline?.pause(); updateMotion(); };
opening.oninput = () => {
  const segment = timeline && zipperSegment(timeline.time);
  if (!segment) return;
  timeline.pause();
  timeline.seek(segment.closed + (segment.open - segment.closed) * Number(opening.value) / 1000);
  updateMotion(); draw();
};
progress.oninput = () => {
  if (!timeline) return;
  timeline.pause(); timeline.seek(Number(progress.value) / 1000 * transformEnd());
  updateMotion(); draw();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) timeline?.pause();
  updateMotion();
});
function showWaist() {
  if (!waist) return;
  timeline.pause();
  timeline.seek(0);
  wholeView = null;
  setView(camera, controls, {position:[-.48,.84,.48],target:[-.085,.916,.016]});
  updateMotion(); draw();
}
document.querySelector('#show-waist').onclick = showWaist;
waistRange.oninput = () => {
  const value = waistRange.valueAsNumber;
  if (timeline && hasRaised(timeline)) {
    timeline.pause();
    // Helt slakk er langform i bilde 0, der hempene og frontskyveren virker (bilde 346 er samme form).
    timeline.seek(value === 0 ? 0 : WAIST_START + value / 100 * (WAIST_END - WAIST_START));
    updateMotion(); draw();
    return;
  }
  if (!waist) return;
  if (timeline.time || timeline.playing) showWaist();
  waist.set(value / 100);
  waistRange.setAttribute('aria-valuetext',value === 0 ? 'Slakk' : value === 100 ? 'Stram' : value + ' prosent');
  updateMotion(); draw();
};
const cordColor = model => model.traverse(mesh => {
  for (const material of [].concat(mesh.material ?? [])) {
    if (/^(Zipper grip cords \| orange braid|Physical zipper cords \| orange from reference)\./.test(material.name)) material.color.set('#e35205');
  }
});
function setupMotions() {
  motions = installMotions({
    motions: window.MOTIONS ?? [],
    elements: {container: document.querySelector('#motions'), buttons: document.querySelector('#motion-buttons'),
      player: document.querySelector('#motion-player'), step: document.querySelector('#motion-step'),
      range: document.querySelector('#motion-range'), play: document.querySelector('#motion-play'),
      leave: document.querySelector('#motion-exit'), status: document.querySelector('#status')},
    load: loadVisitorModel,
    prepare(gltf, motionTimeline, motion) {
      cordColor(gltf.scene);
      const bounds = motionBounds(motionTimeline, trackPoseBounds(gltf.scene));
      return {bounds, floor: createFloor(motion.floorY, bounds)};
    },
    enter(active) {
      if (document.body.classList.contains('guide-active')) document.querySelector('#guide-close').click();
      timeline?.pause();
      revealCord = false;
      loadedModel.visible = false;
      scene.add(active.gltf.scene, active.floor);
      // Med gulv går kameraet aldri under vannrett (føttene står på gulvet).
      controls.maxPolarAngle = Math.PI / 2;
      wholeView = 'reset';
      frameGarment();
    },
    exit(active) {
      scene.remove(active.gltf.scene, active.floor);
      loadedModel.visible = true;
      controls.maxPolarAngle = Math.PI;
      wholeView = 'reset';
      queueMicrotask(() => { frameGarment(); updateHint(); updateMotion(); draw(); });
    },
    redraw: () => draw(),
    reducedMotion,
  });
}
const loaded = gltf => {
  loadedModel = gltf.scene;
  cordColor(loadedModel);
  poseBounds = trackPoseBounds(loadedModel);
  scene.add(gltf.scene);
  if (gltf.animations.length) {
    timeline = new ProductTimeline(gltf.scene, gltf.animations);
    backLength = createBackLength(gltf.scene, timeline);
    if (backLength) {
      // Modellen med mannekeng har livsstrammingen som ekte animasjon; ellers illustreres den i hvilestilling.
      waist = hasRaised(timeline) ? null : createWaistAdjustment(loadedModel);
      document.querySelector('#waist').hidden = !waist && !hasRaised(timeline);
      const cm = Number(new URLSearchParams(location.search).get('cm'));
      if (Number.isInteger(cm) && cm >= 80 && cm <= 152) backLength.set(cm);
      document.querySelector('#length').hidden = false;
      document.querySelector('label[for="progress"]').textContent = 'Hele omstillingen';
    }
    draggableFront = installZipperDrag(renderer.domElement, camera, controls, loadedModel, timeline, () => {
      updateMotion(); draw();
    });
    document.querySelector('#raised-controls').hidden = !hasRaised(timeline);
    document.querySelector('#motion').hidden = false;
    setupMotions();
    document.body.classList.add('motion-enabled');
    updateMotion();
  }
  let triangles=0;
  gltf.scene.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  window.assetStats = {loaded:true,triangles};
  document.querySelector('#status').dataset.loaded = 'true';
  resize();
  frameGarment();
  if (new URLSearchParams(location.search).get('view') === 'waist') showWaist();
  if (backLength) {
    loadedModel.traverse(node=>{
      if (/^Bottom drawcord/.test(node.userData.source_object ?? '')) {
        node.traverse(part=>{if (part.isMesh) part.layers.enable(cordLayer);});
      }
    });
    rearKey.layers.enable(cordLayer);
    frontFill.layers.enable(cordLayer);
    guide = installModeGuide({timeline, model:loadedModel, camera, stage, waist, controls,
      frame(part,anchor) {
        wholeView = null;
        revealCord = part==='bottom';
        if (part === 'bottom' || part === 'waist' || part === 'cord') {
          const side = part !== 'bottom';
          const target = anchor.clone();
          target.y += side ? .025 : .04;
          // Med mannekeng skal hånden og mansjetten også være i bildet.
          const near = hasRaised(timeline) ? .85 : .50;
          const distance = side ? Math.max(near,near*.94/camera.aspect) : Math.max(1.65,.78/camera.aspect);
          const direction = new THREE.Vector3(side ? -.8 : .35,side ? -.05 : .12,side ? .75 : 1).normalize();
          setView(camera, controls, {position:target.clone().addScaledVector(direction,distance).toArray(),target:target.toArray()});
        } else {
          const preset = part==='back'?VIEW_PRESETS.back:VIEW_PRESETS.front;
          setView(camera,controls,fitProductView(loadedModel,camera,preset,poseBounds()));
        }
        draw();
      },
      redraw:() => {updateMotion(); draw();}, saveView:() => {
      const preset = wholeView, amount = waist?.amount ?? 0;
      const view = {position:camera.position.toArray(), target:controls.target.toArray()};
      const waistText = waistRange.getAttribute('aria-valuetext');
      waist?.set(0);
      waistRange.value = '0';
      waistRange.setAttribute('aria-valuetext','Slakk');
      return () => {
        revealCord = false;
        wholeView = preset;
        setView(camera, controls, view);
        waist?.set(amount);
        waistRange.value = String(Math.round(amount * 100));
        if (waistText) waistRange.setAttribute('aria-valuetext',waistText);
      };
    }});
    const route = new URLSearchParams(location.search).get('guide');
    if (new URLSearchParams(location.search).get('view') === 'waist') guide.start(4);
    else if (route !== null || window.START_MODE_GUIDE || (window.MODEL_URL.endsWith('.bin') && !location.search)) guide.start(Number(route));
    document.querySelector('#show-waist').onclick=()=>guide.start(4);
  }
  updateHint();
  draw();
};
const failed = error => {
  document.querySelector('#status').textContent='Kunne ikke åpne modellen: '+error.message;
  window.assetStats = {loaded:false,error:String(error)};
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function loadVisitorModel(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Modellfilen kunne ikke lastes (' + response.status + ')');
  const compressed = await response.arrayBuffer();
  const bytes = typeof DecompressionStream === 'function'
    ? await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : gunzipSync(new Uint8Array(compressed)).buffer;
  return loader.parseAsync(bytes,'');
}
if (window.START_MODE_GUIDE || window.MODEL_URL.endsWith('.bin')) loadVisitorModel(window.MODEL_URL).then(loaded).catch(failed);
else if (window.MODEL_URL) loader.load(window.MODEL_URL,loaded,undefined,failed);
else {
  const bytes = Uint8Array.from(atob(window.MODEL_BASE64),c=>c.charCodeAt(0));
  loader.parse(bytes.buffer,'',loaded,failed);
}
const compactControls = matchMedia('(max-width:600px) and (orientation:portrait), (max-height:500px)');
const extraControls = document.querySelector('#extra-controls');
function updateHint() {
  if (!loadedModel) return;
  const navigation = touchInput.matches ? 'Dra for å rotere · Knip for å zoome' : 'Dra for å rotere · Rull for å zoome';
  document.querySelector('#status').textContent = draggableFront ? navigation + ' · Dra en hempe for å åpne' : navigation;
}
function setControlLayout() {
  extraControls.open = !compactControls.matches;
}
setControlLayout();
compactControls.addEventListener('change', setControlLayout);
touchInput.addEventListener('change', updateHint);
function resize() {
  const width = Math.max(1,stage.clientWidth), height = Math.max(1,stage.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width,height);
  guide?.resize();
  frameGarment();
  draw();
}
new ResizeObserver(resize).observe(stage);
resize();
let lastTime = null;
renderer.setAnimationLoop(time=>{
  const delta = lastTime === null ? 0 : Math.min(.1, Math.max(0, (time-lastTime)/1000));
  lastTime = time;
  controls.update();
  if (motions?.tick(delta)) draw();
  else if (timeline?.playing) { timeline.tick(delta); updateMotion(); draw(); }
});
// Fast kamera for dokumenterte kontrollbilder (three.js-koordinater: Y opp, -Z bak).
window.reviewView = (position,target) => { wholeView = null; setView(camera, controls, {position,target}); draw(); };
window.reviewDiagnostics = () => ({frames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
  loaded:window.assetStats,camera:camera.position.toArray(),target:controls.target.toArray(),
  bounds:loadedModel?new THREE.Box3().setFromObject(loadedModel):null,
  size:renderer.getSize(new THREE.Vector2()).toArray(),visibility:document.visibilityState,
  waist:waist?.amount,
  backLengthCm: backLength?.measure(),
  motion: motions?.active ? {id: motions.active.motion.id, time: motions.active.timeline.time,
    duration: motions.active.timeline.duration, playing: motions.active.timeline.playing,
    step: document.querySelector('#motion-step').textContent} : null,
  animation:timeline?{time:timeline.time,duration:timeline.duration,playing:timeline.playing,step:stepLabel(timeline.time,false,hasRaised(timeline))}:null});
if(location.search.includes('diagnostic')){
  const status=document.createElement('pre');status.style='position:absolute;left:24px;top:110px;z-index:10;font-size:12px;background:#f0eee9;max-width:50vw;white-space:pre-wrap';
  document.body.appendChild(status);
  setInterval(()=>status.textContent=JSON.stringify(window.reviewDiagnostics(),null,2),500);
}
