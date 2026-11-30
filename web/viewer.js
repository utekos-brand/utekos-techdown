import * as THREE from 'three';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {setView, fitProductView, trackPoseBounds, VIEW_PRESETS} from './views.mjs';
import {ProductTimeline, stepLabel, zipperSegment} from './timeline.mjs';
import {installZipperDrag} from './zipper-drag.mjs';
import {createBackLength} from './back-length.mjs';

import {installModeGuide} from './mode-guide.mjs';
import {createWaistAdjustment} from './waist.mjs';

const scene = new THREE.Scene();
const waistRange = document.querySelector('#waist-range');
let waist;
let loadedModel = null;
let timeline = null;
let backLength = null;
let guide;
let draggableFront = false;
let frames = 0;
scene.background = new THREE.Color('#f0eee9');
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, .01, 100);
function createRenderer() {
  try { return new THREE.WebGLRenderer({antialias:true}); }
  catch (error) {
    document.querySelector('#status').textContent = 'Denne nettleseren kunne ikke starte 3D-visningen. Du finner plaggmålene i størrelsesguiden.';
    throw error;
  }
}
const renderer = createRenderer();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  setView(camera, controls, fitProductView(loadedModel, camera, VIEW_PRESETS[wholeView], poseBounds()));
  framedLength = backLength ? Math.round(backLength.measure()) : undefined;
}
setView(camera, controls, VIEW_PRESETS.reset);
controls.addEventListener('start', () => { wholeView = null; });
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
  progress.value = String(Math.round(timeline.time / timeline.duration * 1000));
  const label = stepLabel(timeline.time,timeline.playing && timeline.direction === -1);
  progress.setAttribute('aria-valuetext', label);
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
  if (reducedMotion.matches) { timeline.pause(); timeline.seek(time); }
  else timeline.play(time >= timeline.time ? 1 : -1, time);
  updateMotion(); draw();
};
document.querySelector('#long').onclick = () => goTo(0);
document.querySelector('#parka').onclick = () => { if (timeline) goTo(Math.min(273 / 24, timeline.duration)); };
document.querySelector('#play').onclick = () => {
  if (!timeline) return;
  if (timeline.time >= timeline.duration) timeline.seek(0);
  goTo(timeline.duration);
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
  timeline.pause(); timeline.seek(Number(progress.value) / 1000 * timeline.duration);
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
  if (!waist) return;
  if (timeline.time || timeline.playing) showWaist();
  waist.set(value / 100);
  waistRange.setAttribute('aria-valuetext',value === 0 ? 'Slakk' : value === 100 ? 'Stram' : value + ' prosent');
  updateMotion(); draw();
};
const loaded = gltf => {
  loadedModel = gltf.scene;
  loadedModel.traverse(mesh => {
    for (const material of [].concat(mesh.material ?? [])) {
      if (/^(Zipper grip cords \| orange braid|Physical zipper cords \| orange from reference)\./.test(material.name)) material.color.set('#e35205');
    }
  });
  poseBounds = trackPoseBounds(loadedModel);
  scene.add(gltf.scene);
  if (gltf.animations.length) {
    timeline = new ProductTimeline(gltf.scene, gltf.animations);
    backLength = createBackLength(gltf.scene, timeline);
    if (backLength) {
      waist = createWaistAdjustment(loadedModel);
      document.querySelector('#waist').hidden = !waist;
      const cm = Number(new URLSearchParams(location.search).get('cm'));
      if (Number.isInteger(cm) && cm >= 80 && cm <= 152) backLength.set(cm);
      document.querySelector('#length').hidden = false;
      document.querySelector('label[for="progress"]').textContent = 'Hele omstillingen';
    }
    draggableFront = installZipperDrag(renderer.domElement, camera, controls, loadedModel, timeline, () => {
      updateMotion(); draw();
    });
    document.querySelector('#motion').hidden = false;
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
        if (part === 'bottom' || part === 'waist') {
          const side = part === 'waist';
          const target = anchor.clone();
          target.y += side ? .025 : .04;
          const distance = side ? Math.max(.50,.47/camera.aspect) : Math.max(1.65,.78/camera.aspect);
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
  if (timeline?.playing) { timeline.tick(delta); updateMotion(); draw(); }
});
window.reviewDiagnostics = () => ({frames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
  loaded:window.assetStats,camera:camera.position.toArray(),target:controls.target.toArray(),
  bounds:loadedModel?new THREE.Box3().setFromObject(loadedModel):null,
  size:renderer.getSize(new THREE.Vector2()).toArray(),visibility:document.visibilityState,
  waist:waist?.amount,
  backLengthCm: backLength?.measure(),
  animation:timeline?{time:timeline.time,duration:timeline.duration,playing:timeline.playing,step:stepLabel(timeline.time)}:null});
if(location.search.includes('diagnostic')){
  const status=document.createElement('pre');status.style='position:absolute;left:24px;top:110px;z-index:10;font-size:12px;background:#f0eee9;max-width:50vw;white-space:pre-wrap';
  document.body.appendChild(status);
  setInterval(()=>status.textContent=JSON.stringify(window.reviewDiagnostics(),null,2),500);
}
