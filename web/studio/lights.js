import {Group, MathUtils, RectAreaLight, SpotLight, Vector3} from 'three';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';

// Percentages refer to the same calibrated lamp in every setup.
const presets = {
  editorial: {key:27, fill:8, left:85, right:65, top:45, graze:10, bounce:7},
  rim:       {key:0, fill:0, left:100, right:85, top:40, graze:0, bounce:0},
  sweep:     {key:84, fill:3, left:75, right:60, top:32, graze:0, bounce:3},
  graze:     {key:8, fill:1, left:33, right:55, top:20, graze:90, bounce:2},
  soft:      {key:82, fill:54, left:50, right:48, top:46, graze:0, bounce:57},
  daylight:  {key:72, fill:72, left:34, right:31, top:34, graze:8, bounce:59},
  sunset:    {key:92, fill:45, left:40, right:54, top:24, graze:14, bounce:46},
};

function positionFromAngles(light, angle, elevation, radius, centerY) {
  const azimuth = MathUtils.degToRad(angle);
  const tilt = MathUtils.degToRad(elevation);
  light.position.set(radius*Math.sin(azimuth)*Math.cos(tilt),
    centerY+radius*Math.sin(tilt), radius*Math.cos(azimuth)*Math.cos(tilt));
}

export function createLightRig(scene, renderer) {
  RectAreaLightUniformsLib.init();
  const group = new Group();
  const center = new Vector3(0,1.02,0);
  scene.add(group);
  function panel(width,height,azimuth,elevation,radius,targetY) {
    const light = new RectAreaLight(0xffffff,0,width,height);
    positionFromAngles(light,azimuth,elevation,radius,targetY);
    // Aim in rig-local space before the whole rig follows the placed garment.
    light.lookAt(0,targetY,0);
    group.add(light);
    return light;
  }
  function spot(cone,penumbra,azimuth,elevation,radius,targetY) {
    const light = new SpotLight(0xffffff,0,0,MathUtils.degToRad(cone),penumbra,2);
    positionFromAngles(light,azimuth,elevation,radius,targetY);
    light.target.position.set(0,targetY,0);
    group.add(light,light.target);
    return light;
  }
  // Narrow rear strips trace the silhouette. A broad front spot and the near-parallel
  // side beam draw separate highlights across the nylon without changing its albedo.
  const key = spot(30,1,-46,30,3.2,center.y);
  const graze = spot(24,.74,-83,8,2.5,.99);
  const fill = panel(1.2,1.65,34,12,2.8,1.13);
  const left = panel(.22,2.4,-150,2,2.4,1.15);
  const right = panel(.22,2.4,150,2,2.4,1.15);
  const top = panel(1.2,.3,180,48,2.2,1.62);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.near=.35;
  key.shadow.camera.far=12;
  key.shadow.normalBias=.008;
  key.shadow.bias=-.0001;

  function illuminate({progress, x, z, power, preset = 'soft', level = presets.soft, space = 'location'}) {
    const scale=power/10000;
    const moving=preset==='sweep';
    const sun=preset==='sunset';
    const tilt=moving?MathUtils.lerp(30,20,progress):sun?14:30;
    const angle=moving?MathUtils.lerp(72,-72,MathUtils.smoothstep(progress,0,1)):sun?-69:-46;
    const fade=moving?MathUtils.smoothstep(progress,0,.14)*(1-MathUtils.smoothstep(progress,.78,1)):1;
    group.position.set(x,0,z);
    positionFromAngles(key,angle,tilt,3.2,center.y);
    const daylight=preset==='daylight';
    key.color.setHex(sun?0xffbc87:daylight?0xbfe7ff:0xffffff);
    fill.color.setHex(sun?0xb6cfff:daylight?0x93cfe6:0xffffff);
    key.intensity=90*level.key*scale*fade;
    fill.intensity=26*level.fill*scale;
    left.intensity=80*level.left*scale;
    right.intensity=80*level.right*scale;
    top.intensity=28*level.top*scale;
    graze.intensity=115*level.graze*scale;
    scene.environmentIntensity=.55*level.bounce*scale;
    renderer.toneMappingExposure=daylight?(space==='studio'?.53:.61):space==='studio'?.42:.61;
  }
  return {illuminate, setVisible(visible){group.visible=visible;}};
}

export function createStudioLights(scene, renderer) {
  const {illuminate, setVisible} = createLightRig(scene, renderer);
  const select = document.getElementById('look');
  const master = document.getElementById('power');
  const masterOutput = document.querySelector('output[for="power"]');
  const knobs = Object.entries(presets.editorial).map(([name]) => {
    const input = document.getElementById('lamp-'+name);
    return {name,input,output:document.querySelector('output[for="'+input.id+'"]')};
  });
  const level = {};
  const stored = new Map();
  let lastSpace, lastPreset;
  function applyLevels(values) {
    for(const {name,input} of knobs) input.value=String(values[name]);
  }
  function update({environment,progress,x,z}) {
    const space = environment==='studio'?'studio':'location';
    if (space !== lastSpace) {
      if(lastSpace) stored.set(lastSpace,{preset:lastPreset,levels:{...level}});
      const previous = stored.get(space);
      const useLinkPreset = !lastSpace && new URLSearchParams(location.search).has('look');
      const preset = previous?.preset || (useLinkPreset?select.value:space==='studio'?'editorial':'soft');
      select.value = preset;
      applyLevels(previous?.levels || presets[preset]);
    } else if (select.value !== lastPreset) {
      applyLevels(presets[select.value]);
    }
    lastSpace=space;
    lastPreset=select.value;
    for (const {name,input,output} of knobs) {
      const percent=input.valueAsNumber;
      if(level[name]!==percent) output.value=percent+' %';
      level[name]=percent;
    }
    const masterText=master.value+' %';
    if(masterOutput.value!==masterText) masterOutput.value=masterText;
    illuminate({progress, x, z, power: master.valueAsNumber, preset: lastPreset, level, space});
  }
  return {update, setVisible, reset(){applyLevels(presets[select.value]);}};
}
