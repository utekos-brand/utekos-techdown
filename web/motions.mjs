import {Box3, CanvasTexture, CircleGeometry, Mesh, MeshBasicMaterial, SRGBColorSpace} from 'three';
import {ProductTimeline} from './timeline.mjs';

// Bevegelser (fase B) ligger i egne modellfiler som lastes først når besøkende velger dem. Hver fil har
// bildene 1..frames (24 bilder per sekund; Blender eksporterer bilde f som tid f/24), et gulv ved
// fotsålene (floorY, three.js Y opp) og steg [bilde, tekst] i stigende rekkefølge fra bilde 1.
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const URL_PATTERN = /^[a-z0-9-]+-[0-9a-f]{12}\.bin$/;

export function validateMotions(list) {
  if (!Array.isArray(list)) throw new Error('MOTIONS must be a list');
  const ids = new Set();
  return list.map(entry => {
    const {id, label, url, frames, floorY, steps} = entry ?? {};
    if (typeof id !== 'string' || !ID.test(id) || ids.has(id)) throw new Error(`Invalid motion id: ${id}`);
    ids.add(id);
    if (typeof label !== 'string' || !label.trim()) throw new Error(`Missing label: ${id}`);
    if (typeof url !== 'string' || !URL_PATTERN.test(url) || !url.startsWith(id + '-')) throw new Error(`Invalid motion file: ${id}`);
    if (!Number.isInteger(frames) || frames < 2) throw new Error(`Invalid frame count: ${id}`);
    if (!Number.isFinite(floorY)) throw new Error(`Invalid floor: ${id}`);
    if (!Array.isArray(steps) || !steps.length || steps[0][0] !== 1) throw new Error(`Steps must start at frame 1: ${id}`);
    let previous = 0;
    for (const step of steps) {
      if (!Array.isArray(step) || !Number.isInteger(step[0]) || step[0] <= previous || step[0] > frames
          || typeof step[1] !== 'string' || !step[1].trim()) throw new Error(`Invalid step in ${id}`);
      previous = step[0];
    }
    return {id, label, url, frames, floorY, steps: steps.map(([frame, text]) => [frame, text])};
  });
}

// Steget som gjelder ved en tid (sekunder). Før første bilde gjelder første steg.
export function motionStep(steps, time) {
  const frame = time * 24 + 1e-6;
  let label = steps[0][1];
  for (const [start, text] of steps) if (frame >= start) label = text;
  return label;
}

export const motionDuration = motion => motion.frames / 24;

// Hele bevegelsen skal få plass i bildet (figuren går fram): omrisset samles over tidslinjen.
export function motionBounds(timeline, poseBounds, samples = 16) {
  const box = new Box3(), time = timeline.time;
  for (let i = 0; i <= samples; i++) {
    timeline.seek(timeline.duration * i / samples);
    box.union(poseBounds());
  }
  timeline.seek(time);
  return box;
}

// Et rolig gulv under hele bevegelsen: en myk skygge som glir over i bakgrunnen. Kameraet stopper ved
// vannrett, så gulvet sees aldri nedenfra.
export function createFloor(floorY, box, makeCanvas = () => document.createElement('canvas')) {
  const canvas = makeCanvas();
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  // mørk, myk kontaktskygge som glir over i den mørke maritime bakgrunnen
  gradient.addColorStop(0, 'rgba(6,9,16,0.55)');
  gradient.addColorStop(0.5, 'rgba(6,9,16,0.25)');
  gradient.addColorStop(1, 'rgba(6,9,16,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + .6;
  const floor = new Mesh(new CircleGeometry(radius, 64),
    new MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, toneMapped: false}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((box.min.x + box.max.x) / 2, floorY - .0005, (box.min.z + box.max.z) / 2);
  floor.renderOrder = -1;
  floor.name = 'Gulv';
  return floor;
}

// Knappene for bevegelsene og spilleren. load(url) gir en GLTF; enter/exit bytter mellom plagget og bevegelsen.
export function installMotions({motions, elements, load, prepare, enter, exit, redraw, reducedMotion}) {
  const list = validateMotions(motions);
  if (!list.length) return null;
  const {container, buttons, player, step, range, play, leave, status} = elements;
  const cache = new Map();
  let active = null;
  container.hidden = false;
  function update() {
    if (!active) return;
    const {timeline, motion} = active;
    const label = motionStep(motion.steps, timeline.time);
    step.textContent = label;
    range.value = String(Math.round(timeline.time / timeline.duration * 1000));
    range.setAttribute('aria-valuetext', label);
    play.textContent = timeline.playing ? 'Stopp' : timeline.time >= timeline.duration - 1e-6 ? 'Spill på nytt' : 'Spill av';
  }
  async function open(motion, button) {
    if (active?.motion.id === motion.id) return;
    for (const b of buttons.children) b.disabled = true;
    status.textContent = 'Laster bevegelsen …';
    try {
      if (!cache.has(motion.id)) {
        const gltf = await load(motion.url);
        if (!gltf.animations.length) throw new Error('Bevegelsen mangler animasjon');
        const timeline = new ProductTimeline(gltf.scene, gltf.animations);
        // Tidslinjen må dekke alle bildene i manifestet (float32-tid kan ligge rett under).
        if (Math.abs(timeline.duration - motionDuration(motion)) > 1.5 / 24) throw new Error('Bevegelsen har feil lengde');
        cache.set(motion.id, {motion, gltf, timeline, ...prepare(gltf, timeline, motion)});
      }
      if (active) exit(active);
      active = cache.get(motion.id);
      active.timeline.seek(0);
      enter(active);
      player.hidden = false;
      document.body.classList.add('motion-active');
      for (const b of buttons.children) b.setAttribute('aria-pressed', String(b === button));
      if (!reducedMotion.matches) active.timeline.play(1);
      status.textContent = motion.label;
    } catch (error) {
      status.textContent = 'Kunne ikke laste bevegelsen: ' + error.message;
    } finally {
      for (const b of buttons.children) b.disabled = false;
      update(); redraw();
    }
  }
  function close() {
    if (!active) return;
    active.timeline.pause();
    exit(active);
    active = null;
    player.hidden = true;
    document.body.classList.remove('motion-active');
    for (const b of buttons.children) b.setAttribute('aria-pressed', 'false');
    redraw();
  }
  for (const motion of list) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = motion.label;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => open(motion, button);
    buttons.appendChild(button);
  }
  play.onclick = () => {
    if (!active) return;
    const {timeline} = active;
    if (timeline.playing) timeline.pause();
    else {
      if (timeline.time >= timeline.duration - 1e-6) timeline.seek(0);
      if (reducedMotion.matches) timeline.seek(timeline.duration);
      else timeline.play(1);
    }
    update(); redraw();
  };
  range.oninput = () => {
    if (!active) return;
    active.timeline.pause();
    active.timeline.seek(Number(range.value) / 1000 * active.timeline.duration);
    update(); redraw();
  };
  leave.onclick = close;
  document.addEventListener('visibilitychange', () => { if (document.hidden) active?.timeline.pause(); update(); });
  return {
    get active() { return active; },
    tick(delta) {
      if (!active?.timeline.playing) return false;
      active.timeline.tick(delta);
      update();
      return true;
    },
    close,
    update,
  };
}
