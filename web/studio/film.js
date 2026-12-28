import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {blurSettings} from './lens.js';

// Filmbildet legges oppå det ferdige studiobildet: skygge i folder og mot gulv, glød rundt
// lyskilder, vignett og korn. Fargen på plagget er låst, så ingenting her flytter kulør eller
// mellomtoner midt i bildet. Verdiene gir samme bilde i 1080p og 4K.
export const FILM = {
  aoRadius: .14,        // meter rundt et punkt som kan skygge for det
  aoFocus: 2,           // over 1 samler målepunktene nær punktet, så sømmer og folder kommer med
  aoThickness: .2,      // dybdeforskjell som fortsatt regnes som samme gjenstand
  aoStrength: .75,      // eksponent på skyggen; .45 er ren demping av lyset, 0 slår den av
  aoLines: 540,         // skyggekartets korteste side
  bloomLines: 1080,     // glødens arbeidsoppløsning
  bloomThreshold: .95,  // sterkeste fargekanal der gløden begynner: flammer, pærer og blank glans
  bloomKnee: .05,       // myk overgang over terskelen, så glansen ikke blinker i dreiningen
  bloomStrength: .25,
  vignette: .22,        // mørkning helt ute i hjørnene
  grain: .016,          // største utslag per bildepunkt
};
window.FILM = FILM;     // åpen for justering fra konsollen og for målinger

const vertexShader = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const luma = 'dot(c,vec3(.2126,.7152,.0722))';

// Skyggen demper det indirekte lyset. Høylys og lyskilder beholder styrken sin.
// Fire prøver glatter trinnene fra det grovere skyggekartet, så kantene står rolig i dreiningen.
const occlusionShader = {
  uniforms: {tDiffuse: {value: null}, tAO: {value: null}, texel: {value: new T.Vector2()}, strength: {value: 0}, bright: {value: new T.Vector2()}},
  vertexShader,
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse,tAO;uniform vec2 texel,bright;uniform float strength;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      float ao=.25*(texture2D(tAO,vUv+texel).r+texture2D(tAO,vUv-texel).r+texture2D(tAO,vUv+texel*vec2(1.,-1.)).r+texture2D(tAO,vUv+texel*vec2(-1.,1.)).r);
      gl_FragColor=vec4(c*mix(1.,pow(max(ao,.001),strength),1.-smoothstep(bright.x,bright.y,${luma})),1.);
    }`,
};

// Gløden slipper bare gjennom det som er helt lyst i minst én fargekanal. Varme flammer og
// pærer kommer med, mens lyse flater som snø og hvite vegger blir stående.
const highPassShader = `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float luminosityThreshold,smoothWidth;
  void main(){
    vec4 c=texture2D(tDiffuse,vUv);
    gl_FragColor=c*smoothstep(luminosityThreshold,luminosityThreshold+smoothWidth,max(c.r,max(c.g,c.b)));
  }`;

const finishShader = {
  uniforms: {tDiffuse: {value: null}, size: {value: new T.Vector2(1, 1)}, seed: {value: 0}, vignette: {value: 0}, grain: {value: 0}},
  vertexShader,
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 size;uniform float seed,vignette,grain;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      // Midten av bildet er urørt. Mørkningen kommer først mot kantene.
      c*=1.-vignette*smoothstep(.6,1.5,length(vUv*2.-1.));
      // Kornet er like grovt i 1080p og 4K, sterkest i mellomtonene og borte i helt svart.
      float l=${luma};
      vec2 cell=floor(gl_FragCoord.xy*1080./min(size.x,size.y));
      float n=hash(cell+seed*vec2(37.,17.))+hash(cell.yx+seed*vec2(11.,53.)+91.)-1.;
      gl_FragColor=vec4(c+n*grain*smoothstep(0.,.1,l)*(1.-.5*smoothstep(.55,1.,l)),1.);
    }`,
};

// lens er dagens dybdeskarphet. Den brukes uendret når filmbildet er slått av.
export function createFilm(lens, renderer, scene, camera) {
  let width = 1, height = 1, frame = 0, chain;
  const scaled = lines => { const s = Math.min(1, lines / Math.min(width, height)); return [Math.round(width * s), Math.round(height * s)]; };
  const target = options => new T.WebGLRenderTarget(width, height, {depthBuffer: false, ...options});
  const scene3d = options => target({samples: 4, depthBuffer: true, depthTexture: new T.DepthTexture(width, height), ...options});
  function resize() {
    const {beauty, flat, lensed, bloom, finish} = chain;
    for (const item of [beauty, flat, lensed?.beauty, lensed?.flat, lensed?.blurred, lensed?.bokeh]) item?.setSize(width, height);
    bloom.setSize(...scaled(FILM.bloomLines));
    finish.uniforms.size.value.set(width, height);
  }
  function ensure(blur) {
    if (!chain) {
      // Scenen tegnes som på lerretet: samme programmer (three legger AgX og sRGB i hvert materiale
      // for mål merket som XR-mål) og samme åtte bit, så bildet er likt dagens før kjeden starter.
      const beauty = scene3d();
      beauty.isXRRenderTarget = true;
      beauty.texture.colorSpace = renderer.outputColorSpace;
      beauty.texture.internalFormat = 'RGBA8';
      // Skyggen regnes fra dybden i selve bildet, så gjennomsiktige flater og utklipte blader stemmer.
      // Den gjelder settet rundt figuren. Landskap og himmel bak settet er kulisser uten egen skygge.
      const gtao = new GTAOPass(scene, camera, 1, 1);
      gtao.setGBuffer(beauty.depthTexture);
      gtao.setSceneClipBox(new T.Box3(new T.Vector3(-10, -1, -8), new T.Vector3(10, 8, 10)));
      gtao.output = GTAOPass.OUTPUT.Off;
      const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0, 0, 1);
      bloom.materialHighPassFilter.fragmentShader = highPassShader;
      // De groveste lagene er dempet, så gløden blir stående tett rundt lyskilden og ikke som slør.
      bloom.compositeMaterial.uniforms.bloomFactors.value = [1, .7, .4, .12, 0];
      const occlusion = new T.ShaderMaterial(occlusionShader), finish = new T.ShaderMaterial(finishShader);
      occlusion.uniforms.tAO.value = gtao.gtaoMap;
      chain = {beauty, flat: target(), gtao, bloom, occlusion, finish, quad: new FullScreenQuad()};
    }
    // Med uskarphet følger bildet dagens dybdeskarphet: scenen i lineært lys, uskarphet, så AgX.
    if (blur && !chain.lensed) {
      const linear = {type: T.HalfFloatType};
      chain.lensed = {
        beauty: scene3d(linear), flat: target(linear), blurred: target(linear),
        bokeh: new BokehPass(scene, camera, {focus: 4, aperture: .01, maxblur: .01}), output: new OutputPass(),
      };
    } else if (chain.flat.width === width && chain.flat.height === height) return;
    resize();
  }
  function draw(material, target) {
    chain.quad.material = material;
    renderer.setRenderTarget(target);
    chain.quad.render(renderer);
  }
  return {
    setSize(w, h) {
      lens.setSize(w, h);
      width = w; height = h;
    },
    render({film, ...view}) {
      if (!film) { lens.render(view); return; }
      const blur = blurSettings(view.preset, view.power, view.progress, view.focus);
      ensure(blur);
      const {flat, lensed, gtao, bloom, occlusion, finish} = chain;
      const beauty = blur ? lensed.beauty : chain.beauty;
      renderer.setRenderTarget(beauty);
      renderer.render(scene, camera);
      if (FILM.aoStrength > 0) {
        const [w, h] = scaled(FILM.aoLines);
        if (gtao.width !== w || gtao.height !== h) gtao.setSize(w, h);
        gtao.setGBuffer(beauty.depthTexture);
        gtao.updateGtaoMaterial({radius: FILM.aoRadius, distanceExponent: FILM.aoFocus, thickness: FILM.aoThickness});
        gtao.render(renderer);
        occlusion.uniforms.texel.value.set(.5 / w, .5 / h);
      }
      occlusion.uniforms.tDiffuse.value = beauty.texture;
      occlusion.uniforms.strength.value = FILM.aoStrength;
      // Lyshet der skyggen slipper taket: i ferdig bilde, og tilsvarende i lineært lys.
      occlusion.uniforms.bright.value.set(...blur ? [.4, 4] : [.45, .9]);
      draw(occlusion, blur ? lensed.flat : flat);
      if (blur) {
        const {uniforms} = lensed.bokeh;
        uniforms.focus.value = blur.focus;
        uniforms.aperture.value = blur.aperture;
        uniforms.maxblur.value = blur.maxblur;
        lensed.bokeh.render(renderer, lensed.blurred, lensed.flat);
        lensed.output.render(renderer, flat, lensed.blurred);
      }
      if (FILM.bloomStrength > 0) {
        bloom.threshold = FILM.bloomThreshold;
        bloom.highPassUniforms.smoothWidth.value = FILM.bloomKnee;
        bloom.strength = FILM.bloomStrength;
        bloom.render(renderer, null, flat);
      }
      const {uniforms} = finish;
      uniforms.tDiffuse.value = flat.texture;
      uniforms.seed.value = frame = (frame + 1) % 997;
      uniforms.vignette.value = FILM.vignette;
      uniforms.grain.value = FILM.grain;
      draw(finish, null);
    },
  };
}
