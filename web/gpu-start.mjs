// Rask oppstart av 3D-motoren, felles for forsiden og filmstudioet.
//
// Three.js lager ett GPU-program per antall formnøkler (morph targets). Plagget har 29 ulike antall, så samme
// materiale ble bygd om og om igjen, og nettleseren sto stille imens. Bevegelsene bruker høyst 7 nøkler om gangen
// per del (målt i animasjonen), så alle deler kan bruke samme program med plass til 32 aktive nøkler.
export const MORPH_SLOTS = 32;
const weights = new Float32Array(MORPH_SLOTS), indices = new Int32Array(MORPH_SLOTS);
export const active = {weights, indices};

// De aktive nøklene med vekt. Er det flere enn 32, beholdes de som betyr mest.
export function activeMorphs(influences) {
  weights.fill(0);
  let used = 0;
  for (let i = 0; i < influences.length; i++) {
    const weight = influences[i];
    if (weight === 0) continue;
    if (used < MORPH_SLOTS) { weights[used] = weight; indices[used++] = i; continue; }
    let least = 0;
    for (let k = 1; k < MORPH_SLOTS; k++) if (Math.abs(weights[k]) < Math.abs(weights[least])) least = k;
    if (Math.abs(weight) > Math.abs(weights[least])) { weights[least] = weight; indices[least] = i; }
  }
  return active;
}

// Kjører draw() uten å tegne, så alle programmene bygges samtidig i bakgrunnen, og venter til de er klare.
// Uten dette bygges de ett og ett mens siden er låst.
export async function prepareGpu(renderer, draw, limit = 10000) {
  const render = renderer.render;
  renderer.render = (scene, camera) => { renderer.compile(scene, camera); };
  try {
    draw();
    renderer.render = () => {};
    const end = performance.now() + limit;
    while (performance.now() < end && renderer.info.programs.some(program => !program.isReady())) {
      await new Promise(done => setTimeout(done, 15));
    }
  } finally {
    renderer.render = render;
  }
}
