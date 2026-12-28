import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const ease = x => T.MathUtils.smoothstep(x, 0, 1);

// Camera distance multiplier over the clip. amount is the share of the distance
// removed at the closest point, so "in" and "out" are mirror images in zoom ratio.
export function zoomFactor(move, amount, progress) {
  const near = 1 - amount, far = 1 / near, p = ease(progress);
  const there = 1 - Math.abs(1 - 2 * progress);               // 0 → 1 → 0
  switch (move) {
    case 'in': return T.MathUtils.lerp(1, near, p);
    case 'out': return T.MathUtils.lerp(1, far, p);
    case 'in-out': return T.MathUtils.lerp(1, near, ease(there));
    case 'out-in': return T.MathUtils.lerp(1, far, ease(there));
    default: return 1;
  }
}

// aperture scales blur per metre away from the focus plane; maxblur caps it (share of the frame).
// shift moves the focus plane behind the figure, so the figure itself goes soft.
const PRESETS = {
  soft:     {aperture: .009, maxblur: .007, shift: 0},
  portrait: {aperture: .016, maxblur: .011, shift: 0},
  dream:    {aperture: .035, maxblur: .022, shift: .08},
  'pull-in':  {aperture: .016, maxblur: .016, shift: 5, from: 1, to: 0},
  'pull-out': {aperture: .016, maxblur: .016, shift: 5, from: 0, to: 1},
};

export function blurSettings(preset, power, progress, focus) {
  const base = PRESETS[preset];
  if (!base || power <= 0) return null;
  const pull = 'from' in base ? T.MathUtils.lerp(base.from, base.to, ease(progress)) : 1;
  return {
    focus: focus + base.shift * pull * Math.min(power, 1.5),
    aperture: base.aperture * power,
    maxblur: base.maxblur * power,
  };
}

// three's BokehShader averages every tap in the blur disc, whatever lies there. A sharp figure in
// front of a blurred background is then smeared outwards, which shows as a light rim around the
// garment on a dark set. Here a tap only counts when its own blur disc reaches the pixel, so sharp
// parts stay inside their outline. Same taps, uniforms and blur size as three's shader.
const bokehFragment = `#include <common>
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform float maxblur, aperture, nearClip, farClip, focus, aspect;
#include <packing>
const vec2 TAPS[40] = vec2[40](vec2(0,0.4),vec2(0.15,0.37),vec2(0.29,0.29),vec2(-0.37,0.15),vec2(0.4,0),vec2(0.37,-0.15),vec2(0.29,-0.29),vec2(-0.15,-0.37),vec2(0,-0.4),vec2(-0.15,0.37),vec2(-0.29,0.29),vec2(0.37,0.15),vec2(-0.4,0),vec2(-0.37,-0.15),vec2(-0.29,-0.29),vec2(0.15,-0.37),vec2(0.135,0.333),vec2(-0.333,0.135),vec2(0.333,-0.135),vec2(-0.135,-0.333),vec2(-0.135,0.333),vec2(0.333,0.135),vec2(-0.333,-0.135),vec2(0.135,-0.333),vec2(0.203,0.203),vec2(0.28,0),vec2(0.203,-0.203),vec2(0,-0.28),vec2(-0.203,0.203),vec2(-0.28,0),vec2(-0.203,-0.203),vec2(0,0.28),vec2(0.116,0.116),vec2(0.16,0),vec2(0.116,-0.116),vec2(0,-0.16),vec2(-0.116,0.116),vec2(-0.16,0),vec2(-0.116,-0.116),vec2(0,0.16));
float blurAt(vec2 uv) {
  #if DEPTH_PACKING == 1
  float depth = unpackRGBAToDepth(texture2D(tDepth, uv));
  #else
  float depth = texture2D(tDepth, uv).x;
  #endif
  #if PERSPECTIVE_CAMERA == 1
  float viewZ = perspectiveDepthToViewZ(depth, nearClip, farClip);
  #else
  float viewZ = orthographicDepthToViewZ(depth, nearClip, farClip);
  #endif
  return clamp((focus + viewZ) * aperture, -maxblur, maxblur);
}
void main() {
  vec2 aspectcorrect = vec2(1., aspect);
  float blur = blurAt(vUv), radius = abs(blur);
  vec4 sum = texture2D(tColor, vUv);
  float total = 1.;
  for (int i = 0; i < 40; i++) {
    vec2 uv = vUv + TAPS[i] * aspectcorrect * blur;
    // The tap's own disc (.4 of its blur, as for this pixel) against its distance to this pixel.
    float reach = .4 * abs(blurAt(uv)), away = length(TAPS[i]) * radius;
    float weight = smoothstep(.5 * away, away, reach + 1e-6);
    sum += texture2D(tColor, uv) * weight;
    total += weight;
  }
  gl_FragColor = vec4(sum.rgb / total, 1.);
}`;

export function createBokeh(scene, camera) {
  const pass = new BokehPass(scene, camera, {focus: 4, aperture: .01, maxblur: .01});
  pass.materialBokeh.fragmentShader = bokehFragment;
  pass.materialBokeh.needsUpdate = true;
  return pass;
}

// The sharp frame is rendered at SUPERSAMPLE times the output size, tone mapped, then reduced to the
// canvas with a light unsharp mask: thin zips, seams and quilting stay crisp without stair steps.
export const SUPERSAMPLE = 2;
// Largest supersampled side; UHD frames are already large and get the sharpening alone.
export const MAX_SIDE = 4096;
// Phones and tablets get 1.5× so the frame still keeps pace there.
export const TOUCH_SUPERSAMPLE = 1.5;
export const supersample = (w, h, limit = SUPERSAMPLE) => Math.max(1, Math.min(limit, MAX_SIDE / Math.max(w, h)));
const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const SHARPEN = .35;
const downsampleSharpen = {
  uniforms: {tDiffuse: {value: null}, texel: {value: new T.Vector2()}, amount: {value: SHARPEN}},
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 texel;uniform float amount;varying vec2 vUv;
    void main(){
      vec4 c=texture2D(tDiffuse,vUv);
      vec3 n=texture2D(tDiffuse,vUv+vec2(texel.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(texel.x,0.)).rgb
            +texture2D(tDiffuse,vUv+vec2(0.,texel.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,texel.y)).rgb;
      gl_FragColor=vec4(clamp(c.rgb+amount*(c.rgb-n*.25),0.,1.),c.a);
    }`,
};

export function createDepthOfField(renderer, scene, camera) {
  let composer, bokeh, sharp, sharpPass, width = 1, height = 1;
  function ensureSharp() {
    if (sharp) return;
    const target = new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType});
    sharp = new EffectComposer(renderer, target);
    sharp.setPixelRatio(1);
    sharp.addPass(new RenderPass(scene, camera));
    sharp.addPass(new OutputPass());
    sharpPass = new ShaderPass(downsampleSharpen);
    sharp.addPass(sharpPass);
    resizeSharp();
  }
  function resizeSharp() {
    if (!sharp) return;
    const k = supersample(width, height, touch() ? TOUCH_SUPERSAMPLE : SUPERSAMPLE);
    sharp.setSize(Math.round(width * k), Math.round(height * k));
    // The neighbours sit one output pixel away, whatever the supersampling.
    sharpPass.uniforms.texel.value.set(1 / width, 1 / height);
  }
  function ensure() {
    if (composer) return;
    const target = new T.WebGLRenderTarget(width, height, {type: T.HalfFloatType, samples: 4});
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bokeh = createBokeh(scene, camera);
    composer.addPass(bokeh);
    composer.addPass(new OutputPass());
    composer.setSize(width, height);
  }
  return {
    setSize(w, h) {
      if (w === width && h === height) return;
      width = w; height = h;
      composer?.setSize(w, h);
      resizeSharp();
    },
    render({preset, power, progress, focus}) {
      const settings = blurSettings(preset, power, progress, focus);
      if (!settings) { ensureSharp(); sharp.render(); return; }
      ensure();
      bokeh.uniforms.focus.value = settings.focus;
      bokeh.uniforms.aperture.value = settings.aperture;
      bokeh.uniforms.maxblur.value = settings.maxblur;
      composer.render();
    },
  };
}
