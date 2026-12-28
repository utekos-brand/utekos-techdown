import * as T from 'three';

// Produktstudio med scenegulv: sømløs mørk hulkil, halvblankt gulv med dempet speiling
// og store lysflater. Alt lys fra settet er nøytralt til svakt kjølig hvitt og treffer
// bare settet – plagget lyses fortsatt bare av riggen i lights.js.

const GULV_RADIUS = 9;      // der gulvet går over i hulkilen (m)
const KIL_RADIUS = 3.2;     // krumningen mellom gulv og vegg (m)
const VEGG_TOPP = 22;       // veggen er svart lenge før toppen (m)
const SEGMENTER = 160;      // delelig med fire, så gulvskive og hulkil deler hjørner
const KAMERA_MIN = .16;     // laveste kamerahøyde over gulvet (m)

// Felles for gulv og vegg: lyset på bakveggen regnes fra verdensposisjonen, så
// overgangen mellom de to flatene er matematisk sømløs.
const FELLES = /* glsl */`
uniform vec3 uFigure;       // figurens plass på gulvet
uniform vec2 uBehind;       // retning fra kamera mot figur (xz)
uniform vec3 uGlow;         // bakveggens lys (lineært)
uniform float uLevel;       // settets lysnivå, styrt av «Miljørefleks»
uniform vec4 uGlowShape;    // bredde, høyde på midten, høydespredning, ujevnhet
float stageHash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float stageNoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(stageHash(i), stageHash(i+vec2(1.,0.)), f.x),
             mix(stageHash(i+vec2(0.,1.)), stageHash(i+vec2(1.,1.)), f.x), f.y);
}
vec3 stageBackdrop(vec3 p){
  vec2 v = p.xz - uFigure.xz;
  float along = dot(v, uBehind);
  float side = v.x*uBehind.y - v.y*uBehind.x;
  float reach = smoothstep(-1.5, 5., along);
  float lateral = exp(-pow(side/uGlowShape.x, 2.));
  float dy = p.y - uGlowShape.y;
  // Faller raskere mot gulvet enn mot taket, som lys fra en lav flate bak figuren.
  float vertical = exp(-pow(dy/(dy < 0. ? uGlowShape.z*1.35 : uGlowShape.z), 2.));
  float uneven = 1. + uGlowShape.w*(stageNoise(vec2(side*.22 + 7., p.y*.3 + along*.05)) - .5);
  return uGlow * (uLevel * reach * lateral * vertical * uneven);
}
`;

// Myk lysflate: lysest i midten, uten skarp kant mot det svarte.
function cardTexture(feather) {
  const w = 64, h = 128, data = new Uint8Array(w*h*4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x+.5)/w*2-1, v = (y+.5)/h*2-1;
    const alpha = Math.pow(Math.max(0, 1-u*u), feather)*Math.pow(Math.max(0, 1-v*v), feather*.45);
    const hot = .55 + .45*Math.exp(-(u*u*1.1 + v*v*.6));
    const k = (x + y*w)*4;
    data[k] = data[k+1] = data[k+2] = 255*hot;
    data[k+3] = 255*alpha;
  }
  const texture = new T.DataTexture(data, w, h, T.RGBAFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Rund lysdis rundt hver lysflate.
function hazeTexture() {
  const n = 64, data = new Uint8Array(n*n*4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x+.5)/n*2-1, v = (y+.5)/n*2-1;
    const fall = Math.pow(Math.max(0, 1-Math.hypot(u, v)), 2.2);
    const k = (x + y*n)*4;
    data[k] = data[k+1] = data[k+2] = data[k+3] = 255*fall;
  }
  const texture = new T.DataTexture(data, n, n, T.RGBAFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createStage() {
  const group = new T.Group();
  group.name = 'Scenegulv';
  const figure = new T.Vector3();
  const shared = {
    uFigure: {value: figure},
    uBehind: {value: new T.Vector2(0, -1)},
    uGlow: {value: new T.Color(.044, .0456, .0492)},
    uLevel: {value: 1},
    uGlowShape: {value: new T.Vector4(3.6, 2.2, 3.0, .16)},
  };

  // Speilbildet tegnes i halv oppløsning med dybde, så uskarpheten kan følge avstanden
  // fra gulvet til det som speiles.
  const mirror = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: 4, generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter});
  mirror.depthTexture = new T.DepthTexture(4, 4);
  const mirrorCamera = new T.PerspectiveCamera();
  const mirrorMatrix = new T.Matrix4();
  const uniforms = {
    ...shared,
    tStageMirror: {value: mirror.texture},
    tStageDepth: {value: mirror.depthTexture},
    uMirrorMatrix: {value: mirrorMatrix},
    uMirrorClip: {value: new T.Vector2(.05, 150)},
    uMirrorTexel: {value: new T.Vector2(1, 1)},
    uMirrorScale: {value: new T.Vector2(1, 1)},
    uStageCam: {value: new T.Vector3()},
    // styrke rett ovenfra, styrke ved streifende blikk, eksponent, ruhet (radianer)
    uReflect: {value: new T.Vector4(.06, .9, 2, .045)},
    // høyden der speilingen er falt til 1/e (m), loddrett strekk av uskarpheten, andelen som aldri tones bort
    uReflectFade: {value: new T.Vector3(1.1, 2.6, .55)},
    uFloorFade: {value: new T.Vector2(4.6, 8.7)},
    // lyskjegle fra flaten over figuren: farge og form (1/radius i x og z)
    uPool: {value: new T.Color(.02, .0207, .0222)},
    uPoolShape: {value: new T.Vector2(1/2.1, 1/1.55)},
    // riggen på gulvet: styrken på blanke glansflekker og på spoter uten skygge
    uRig: {value: new T.Vector2(.5, .3)},
    // riggens lys holdes rundt figuren, som med gitter foran lampene, så bakgrunnen forblir svart (m)
    uReach: {value: 3.1},
    // skyggens mykhet i teksler: ved føttene og per meter fra figuren
    uShadowSoft: {value: new T.Vector2(1.6, 6)},
  };

  const floorMaterial = new T.MeshStandardMaterial({color: '#2c2e33', roughness: .46, metalness: 0, dithering: true});
  floorMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'uniform mat4 uMirrorMatrix;\nvarying vec4 vStageMirror;\nvarying vec3 vStageWorld;\n'
      + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 stageWorld = modelMatrix*vec4(transformed, 1.);
      vStageWorld = stageWorld.xyz;
      vStageMirror = uMirrorMatrix*stageWorld;`);
    let lights = T.ShaderChunk.lights_fragment_begin;
    const swap = (from, to) => {
      if (!lights.includes(from)) console.warn('Scenegulv: fant ikke «' + from.slice(0, 40) + '» i lysløkken.');
      lights = lights.replace(from, to);
    };
    // Hovedlysets skygge blir mykere jo lenger fra figuren den faller.
    swap('getShadow( spotShadowMap[ i ]', 'stageShadow( spotShadowMap[ i ]');
    // Spoter uten skyggekart ville lyst tvers gjennom figuren og dempes derfor på gulvet.
    swap('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX >= NUM_SPOT_LIGHT_SHADOWS )
		directLight.color *= uRig.y;
		#endif`);
    // Flatelysene har verken skygge eller synlig kilde i bildet. På gulvet ville de stått
    // som løse lysflekker, så gulvet tar bare imot spotene.
    swap('#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )', '#if 0');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
      ${FELLES}
      uniform sampler2D tStageMirror;
      uniform sampler2D tStageDepth;
      uniform vec2 uMirrorClip;
      uniform vec2 uMirrorTexel;
      uniform vec2 uMirrorScale;
      uniform vec3 uStageCam;
      uniform vec4 uReflect;
      uniform vec3 uReflectFade;
      uniform vec2 uFloorFade;
      uniform vec3 uPool;
      uniform vec2 uPoolShape;
      uniform vec2 uRig;
      uniform float uReach;
      uniform vec2 uShadowSoft;
      varying vec4 vStageMirror;
      varying vec3 vStageWorld;
      #ifdef USE_SHADOWMAP
      float stageShadow(sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord){
        shadowCoord.xyz /= shadowCoord.w;
        shadowCoord.z += shadowBias;
        bool inside = shadowCoord.x >= 0. && shadowCoord.x <= 1. && shadowCoord.y >= 0. && shadowCoord.y <= 1. && shadowCoord.z <= 1.;
        if(!inside) return 1.;
        vec2 spread = (uShadowSoft.x + uShadowSoft.y*distance(vStageWorld.xz, uFigure.xz))/shadowMapSize;
        float turn = 6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        float lit = 0.;
        for(int i = 0; i < 20; i++){
          float a = float(i)*2.3999632 + turn, r = sqrt((float(i) + .5)/20.);
          lit += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a))*r*spread, shadowCoord.z);
        }
        return mix(1., lit/20., shadowIntensity);
      }
      #endif
      float stageMirrorW(vec2 uv){
        float d = texture2D(tStageDepth, uv).x;
        return uMirrorClip.x*uMirrorClip.y/(uMirrorClip.y - d*(uMirrorClip.y - uMirrorClip.x));
      }
      // Hver prøve teller bare hvis dens egen uskarphet rekker frem til punktet. Slik står
      // det som er nær gulvet skarpt, mens det som er høyt oppe flyter ut og tones bort.
      vec3 stageReflection(){
        vec2 uv = vStageMirror.xy/vStageMirror.w;
        float wP = vStageMirror.w;
        float rough = uReflect.w*(.8 + .4*stageNoise(vStageWorld.xz*1.3));
        float blurHere = rough*(1. - 1./max(stageMirrorW(uv)/wP, 1.));
        vec2 radius = blurHere*uMirrorScale*vec2(1., uReflectFade.y) + uMirrorTexel*1.25;
        float lod = log2(max(1., length(radius/uMirrorTexel)*.3));
        vec3 sum = vec3(0.);
        float total = 0.;
        for(int i = 0; i < 13; i++){
          float r = sqrt(float(i)/12.), a = float(i)*2.3999632;
          vec2 at = uv + vec2(cos(a), sin(a))*r*radius;
          float k = max(stageMirrorW(at)/wP, 1.);
          float blur = rough*(1. - 1./k);
          float weight = i == 0 ? 1. : smoothstep(.55, 1., (blur + 1e-5)/(r*blurHere + 1e-5));
          float height = uStageCam.y*(k - 1.);
          sum += textureLod(tStageMirror, at, lod).rgb*mix(uReflectFade.z, 1., exp(-height/uReflectFade.x))*weight;
          total += weight;
        }
        return sum/total;
      }`)
      .replace('#include <opaque_fragment>', `
      float stageDistance = distance(uStageCam, vStageWorld);
      float stageCos = clamp((uStageCam.y - vStageWorld.y)/stageDistance, 0., 1.);
      float stageGloss = mix(uReflect.x, uReflect.y, pow(1. - stageCos, uReflect.z));
      vec2 stageFoot = (vStageWorld.xz - uFigure.xz)*uPoolShape;
      vec3 stageLit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular*uRig.x;
      vec2 stageAway = (vStageWorld.xz - uFigure.xz)/uReach;
      stageLit *= exp(-dot(stageAway, stageAway));
      stageLit += uPool*(uLevel*exp(-dot(stageFoot, stageFoot)));
      float stageNear = 1. - smoothstep(uFloorFade.x, uFloorFade.y, length(vStageWorld.xz));
      // Langt bak figuren tones speilingen ut, så gulvet går over i hulkilen uten en lys stripe.
      stageGloss *= 1. - smoothstep(1.5, 6.5, dot(vStageWorld.xz - uFigure.xz, uBehind));
      if(stageGloss*stageNear > .002) stageLit += stageReflection()*stageGloss;
      outgoingLight = stageLit*stageNear + stageBackdrop(vStageWorld);
      #include <opaque_fragment>`);
  };
  const disc = new T.CircleGeometry(GULV_RADIUS + .05, SEGMENTER);
  disc.rotateX(-Math.PI/2);
  const floor = new T.Mesh(disc, floorMaterial);
  floor.receiveShadow = true;
  floor.name = 'Scenegulv · gulv';
  group.add(floor);

  // Hulkilen er en omdreiningsflate rundt scenens midte: ingen hjørner eller kanter
  // uansett kameravinkel, og fra utsiden er den nærmeste halvdelen usynlig.
  const profile = [];
  for (let i = 0; i <= 28; i++) {
    const a = i/28*Math.PI/2;
    profile.push(new T.Vector2(GULV_RADIUS + KIL_RADIUS*Math.sin(a), KIL_RADIUS*(1 - Math.cos(a))));
  }
  profile.push(new T.Vector2(GULV_RADIUS + KIL_RADIUS, VEGG_TOPP));
  const wallMaterial = new T.ShaderMaterial({
    uniforms: shared, side: T.BackSide, dithering: true,
    vertexShader: /* glsl */`
      varying vec3 vStageWorld;
      void main(){
        vec4 world = modelMatrix*vec4(position, 1.);
        vStageWorld = world.xyz;
        gl_Position = projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <dithering_pars_fragment>
      ${FELLES}
      varying vec3 vStageWorld;
      void main(){
        gl_FragColor = vec4(stageBackdrop(vStageWorld), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  const wall = new T.Mesh(new T.LatheGeometry(profile, SEGMENTER), wallMaterial);
  wall.name = 'Scenegulv · hulkil';
  group.add(wall);

  // Lysflatene står langt ute på sidene, bak figuren. De er dempet i bildet og lyser
  // sterkere i speilbildet, slik et halvblankt gulv fremhever lyskilder ved streifende blikk.
  // Hele lysgruppen dreier med kameravinkelen, som når lyset rigges om for en ny
  // kamerastilling: flatene blir stående i bildekanten og aldri bak plagget.
  const cardLight = new T.Color(.3, .312, .336), hazeLight = new T.Color(.05, .053, .058);
  const cardMaterial = new T.MeshBasicMaterial({map: cardTexture(1.6), transparent: true, depthWrite: false});
  const stripMaterial = new T.MeshBasicMaterial({map: cardTexture(.7), transparent: true, depthWrite: false});
  const hazeMaterial = new T.MeshBasicMaterial({map: hazeTexture(), transparent: true, depthWrite: false,
    blending: T.AdditiveBlending});
  const cards = new T.Group();
  group.add(cards);
  function card(material, width, height, x, y, z, haze) {
    const face = new T.Mesh(new T.PlaneGeometry(width, height), material);
    face.position.set(x, y, z);
    face.lookAt(0, y, .4);
    face.renderOrder = 2;
    const glow = new T.Mesh(new T.PlaneGeometry(haze, height*1.5), hazeMaterial);
    glow.position.copy(face.position).addScaledVector(face.getWorldDirection(new T.Vector3()), -.05);
    glow.quaternion.copy(face.quaternion);
    glow.renderOrder = 1;
    cards.add(glow, face);
  }
  card(cardMaterial, 1.9, 3.2, -5.0, 1.74, -3.7, 4.4);
  card(cardMaterial, 1.9, 3.2, 6.25, 1.74, -4.5, 4.4);
  // Smalt lysrør innenfor den høyre flaten, synlig som en tynn strek og et skjær i gulvet.
  card(stripMaterial, .07, 2.7, 4.96, 1.5, -5.5, 1.1);
  // Flaten over figuren forklarer lyskjeglen på gulvet. Den vender ned og sees bare i vide utsnitt.
  const overhead = new T.Mesh(new T.PlaneGeometry(2.6, 1.9), cardMaterial);
  overhead.rotation.x = Math.PI/2;
  group.add(overhead);
  const mirrorBoost = 2.4;

  const size = new T.Vector2(), eye = new T.Vector3(), look = new T.Vector3(), up = new T.Vector3();
  let mirroring = false, tracked = false;
  // Kalles før bildet tegnes, så lysgruppen står riktig allerede i første bilde.
  function place(camera, scene) {
    // Et kamera kan ikke stå under scenegulvet. Blikkretningen beholdes.
    if (camera.position.y < KAMERA_MIN) camera.position.y = KAMERA_MIN;
    // «Miljørefleks» er lyset fra rommet rundt plagget. Her er rommet dette settet, så
    // regulatoren demper også lysflatene, bakveggen og lyskjeglen (halvt nivå ved null).
    const level = shared.uLevel.value = 1 - .5*Math.exp(-(scene?.environmentIntensity ?? 1)/.02);
    cardMaterial.color.copy(cardLight).multiplyScalar(level);
    stripMaterial.color.copy(cardLight).multiplyScalar(level*.9);
    hazeMaterial.color.copy(hazeLight).multiplyScalar(level);
    const dx = figure.x - camera.position.x, dz = figure.z - camera.position.z, length = Math.hypot(dx, dz);
    if (length > .05) shared.uBehind.value.set(dx/length, dz/length);
    look.set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (Math.hypot(look.x, look.z) > .05) cards.rotation.y = Math.atan2(-look.x, -look.z);
    overhead.position.set(figure.x, 4.4, figure.z - .2);
  }
  wall.onBeforeRender = (renderer, scene, camera) => { if (!mirroring && !tracked) place(camera, scene); };
  floor.onBeforeRender = (renderer, scene, camera) => {
    // Dybdepasset til uskarpheten og selve speilbildet trenger ikke et nytt speilbilde.
    if (mirroring || scene.overrideMaterial) return;
    if (!tracked) place(camera, scene);
    eye.setFromMatrixPosition(camera.matrixWorld);
    uniforms.uStageCam.value.copy(eye);
    if (eye.y < .02) return;
    const target = renderer.getRenderTarget();
    if (target) size.set(target.width, target.height); else renderer.getDrawingBufferSize(size);
    // Halv oppløsning, og aldri bredere enn 1280: speilingen er uansett myk.
    const scale = Math.min(.5, 1280/Math.max(size.x, size.y));
    const width = Math.max(2, Math.round(size.x*scale)), height = Math.max(2, Math.round(size.y*scale));
    if (mirror.width !== width || mirror.height !== height) mirror.setSize(width, height);
    // Kameraet speilet om gulvplanet y = 0.
    look.set(0, 0, -1).transformDirection(camera.matrixWorld).add(eye);
    up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirrorCamera.position.set(eye.x, -eye.y, eye.z);
    mirrorCamera.up.set(up.x, -up.y, up.z);
    mirrorCamera.lookAt(look.x, -look.y, look.z);
    mirrorCamera.near = camera.near;
    mirrorCamera.far = camera.far;
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorMatrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
      .multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    const projection = camera.projectionMatrix.elements;
    uniforms.uMirrorClip.value.set(camera.near, camera.far);
    uniforms.uMirrorTexel.value.set(1/width, 1/height);
    uniforms.uMirrorScale.value.set(projection[0]/2, projection[5]/2);

    const xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate, matrices = scene.matrixWorldAutoUpdate;
    mirroring = true;
    // Scenen er allerede oppdatert for dette bildet.
    scene.matrixWorldAutoUpdate = false;
    floor.visible = false;
    cardMaterial.color.multiplyScalar(mirrorBoost);
    stripMaterial.color.multiplyScalar(mirrorBoost);
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(mirror);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    scene.matrixWorldAutoUpdate = matrices;
    renderer.setRenderTarget(target);
    cardMaterial.color.multiplyScalar(1/mirrorBoost);
    stripMaterial.color.multiplyScalar(1/mirrorBoost);
    floor.visible = true;
    mirroring = false;
  };

  // Lyset på gulvet og bakveggen følger figuren, som lysriggen gjør.
  group.userData.setTime = (time, position, camera) => {
    if (position) figure.set(position.x, 0, position.z);
    if (camera) { tracked = true; place(camera, group.parent); }
  };
  return group;
}
