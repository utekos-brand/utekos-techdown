import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {setView, VIEW_PRESETS} from './views.mjs';

const scene = new THREE.Scene();
let loadedModel = null;
let frames = 0;
scene.background = new THREE.Color('#f0eee9');
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, .01, 100);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = window.WEB_EXPOSURE;
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
controls.target.set(0,1.03,0);
controls.minDistance = .07;
controls.maxDistance = 8;
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room,.04).texture;
scene.environmentIntensity = 1.6;
const rearKey = new THREE.DirectionalLight('#ffffff',2.2);
rearKey.position.set(-2,3,-4);scene.add(rearKey);
const frontFill = new THREE.DirectionalLight('#ffffff',.8);
frontFill.position.set(2,2,3);scene.add(frontFill);
room.dispose();
const draw = () => { renderer.render(scene,camera); frames++; };
// Safari pauses animation frames in a background window; paint user actions too.
controls.addEventListener('change',draw);
addEventListener('visibilitychange',draw);
const reset = () => setView(camera, controls, VIEW_PRESETS.reset);
reset();
document.querySelector('#reset').onclick = reset;
document.querySelector('#front').onclick = () => setView(camera, controls, VIEW_PRESETS.front);
document.querySelector('#back').onclick = () => setView(camera, controls, VIEW_PRESETS.back);
const focusPocket = () => setView(camera, controls, VIEW_PRESETS.pocket);
document.querySelector('#pocket').onclick = focusPocket;
const focusShoulder = () => setView(camera, controls, VIEW_PRESETS.shoulder);
document.querySelector('#shoulder').onclick = focusShoulder;
const bytes = Uint8Array.from(atob(window.MODEL_BASE64),c=>c.charCodeAt(0));
new GLTFLoader().parse(bytes.buffer,'',gltf => {
  loadedModel = gltf.scene;
  scene.add(gltf.scene);
  let triangles=0;
  gltf.scene.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  window.assetStats = {loaded:true,triangles};
  document.querySelector('#status').textContent = 'Dra for å rotere · Høyreklikk og dra for å flytte · Rull for å zoome';
  document.querySelector('#status').dataset.loaded = 'true';
  reset();
  draw();
},error => {
  document.querySelector('#status').textContent='Kunne ikke åpne modellen: '+error.message;
  window.assetStats = {loaded:false,error:String(error)};
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw();});
renderer.setAnimationLoop(()=>{controls.update();});
window.reviewDiagnostics = () => ({frames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
  loaded:window.assetStats,camera:camera.position.toArray(),target:controls.target.toArray(),
  bounds:loadedModel?new THREE.Box3().setFromObject(loadedModel):null,
  size:renderer.getSize(new THREE.Vector2()).toArray(),visibility:document.visibilityState});
if(location.search.includes('diagnostic')){
  const status=document.createElement('pre');status.style='position:absolute;left:24px;top:110px;z-index:10;font-size:12px;background:#f0eee9;max-width:50vw;white-space:pre-wrap';
  document.body.appendChild(status);
  setInterval(()=>status.textContent=JSON.stringify(window.reviewDiagnostics(),null,2),500);
}
