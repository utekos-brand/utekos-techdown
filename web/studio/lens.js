import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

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

export function createDepthOfField(renderer, scene, camera) {
  let composer, bokeh, width = 1, height = 1;
  function ensure() {
    if (composer) return;
    const target = new T.WebGLRenderTarget(width, height, {type: T.HalfFloatType, samples: 4});
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bokeh = new BokehPass(scene, camera, {focus: 4, aperture: .01, maxblur: .01});
    composer.addPass(bokeh);
    composer.addPass(new OutputPass());
    composer.setSize(width, height);
  }
  return {
    setSize(w, h) {
      if (w === width && h === height) return;
      width = w; height = h;
      composer?.setSize(w, h);
    },
    render({preset, power, progress, focus}) {
      const settings = blurSettings(preset, power, progress, focus);
      if (!settings) { renderer.render(scene, camera); return; }
      ensure();
      bokeh.uniforms.focus.value = settings.focus;
      bokeh.uniforms.aperture.value = settings.aperture;
      bokeh.uniforms.maxblur.value = settings.maxblur;
      composer.render();
    },
  };
}
