import {Vector2, Vector3} from 'three';
import {zipperSegment} from './timeline.mjs';

// Project each rigid pull's exported travel, including its easing and outward bend.
export function installZipperDrag(canvas, camera, controls, model, timeline, onChange) {
  const handles = [];
  model.traverse(node => {
    if (/^Rubber zipper pull (-1|1)$/.test(node.userData.source_object ?? '')) handles.push(node);
  });
  if (!handles.length) return false;
  const fractions = Array.from({length: 25}, (_, i) => i / 24);
  const paths = new Map();
  const initialTime = timeline.time;
  for (const segment of [zipperSegment(0), zipperSegment(265 / 24)]) {
    if (!segment) continue;
    const points = handles.map(() => []);
    for (const fraction of fractions) {
      timeline.seek(segment.closed + fraction * (segment.open - segment.closed));
      handles.forEach((handle, i) => points[i].push(handle.getWorldPosition(new Vector3())));
    }
    paths.set(segment.closed, points);
  }
  timeline.seek(initialTime);

  let drag = null;
  const project = (world, rect) => {
    const p = world.clone().project(camera);
    return new Vector2(rect.left + (.5 + p.x / 2) * rect.width, rect.top + (.5 - p.y / 2) * rect.height);
  };
  function pick(event) {
    const segment = zipperSegment(timeline.time);
    if (!segment || !paths.has(segment.closed) || document.body.classList.contains('guide-active')
        || document.body.classList.contains('motion-active')) return null;
    const rect = canvas.getBoundingClientRect();
    let radius = event.pointerType === 'touch' ? 26 : 16;
    let match = null;
    handles.forEach((handle, i) => {
      const world = handle.getWorldPosition(new Vector3());
      const view = camera.position.clone().sub(world).normalize();
      const ndc = world.clone().project(camera);
      if (view.z < .45 || Math.abs(ndc.z) > 1) return;
      const point = project(world, rect);
      const distance = Math.hypot(event.clientX - point.x, event.clientY - point.y);
      if (distance > radius) return;
      radius = distance;
      match = {point, segment, path: paths.get(segment.closed)[i]};
    });
    return match;
  }
  canvas.addEventListener('pointerdown', event => {
    if (drag) { event.stopImmediatePropagation(); return; }
    if (event.button !== 0 || !event.isPrimary) return;
    const hit = pick(event);
    if (!hit) return;
    const rect = canvas.getBoundingClientRect();
    const points = hit.path.map(p => project(p, rect));
    if (points[0].distanceTo(points.at(-1)) < 8) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    timeline.pause();
    controls.enabled = false;
    drag = {id: event.pointerId, points, segment: hit.segment,
      offset: hit.point.sub(new Vector2(event.clientX, event.clientY))};
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
    onChange();
  }, true);
  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      if (event.buttons === 0 && event.pointerType === 'mouse') canvas.style.cursor = pick(event) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== drag.id) return;
    event.stopImmediatePropagation();
    const target = new Vector2(event.clientX, event.clientY).add(drag.offset);
    let nearest = Infinity;
    let fraction = 0;
    for (let i = 1; i < drag.points.length; i++) {
      const start = drag.points[i - 1];
      const direction = drag.points[i].clone().sub(start);
      const delta = target.clone().sub(start);
      const lengthSquared = direction.lengthSq();
      if (!lengthSquared) continue;
      const t = Math.max(0, Math.min(1, delta.dot(direction) / lengthSquared));
      const distance = delta.addScaledVector(direction, -t).lengthSq();
      if (distance < nearest) {
        nearest = distance;
        fraction = (i - 1 + t) / (drag.points.length - 1);
      }
    }
    timeline.seek(drag.segment.closed + fraction * (drag.segment.open - drag.segment.closed));
    onChange();
  }, true);
  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return;
    event.stopImmediatePropagation();
    drag = null;
    controls.enabled = true;
    canvas.style.cursor = '';
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, finish, true);
  return true;
}
