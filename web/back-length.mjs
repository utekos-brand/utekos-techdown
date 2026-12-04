import {Mesh,Vector3} from 'three';
import {TRANSFORM_END, zipperSegment} from './timeline.mjs';

const rear = new Vector3();
function centerBackVertices(root) {
  const vertices = [];
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      rear.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      // In the exported Y-up garment the back faces -Z.
      if (Math.abs(rear.x) < .0001 && rear.z < -.04) vertices.push([mesh, i]);
    }
  });
  if (!vertices.length) throw new Error('Fant ingen målepunkter midt bak.');
  return vertices;
}

function lowestHeight(vertices) {
  let lowest = Infinity;
  for (const [mesh, index] of vertices) {
    // Rygglengden er plaggets mål i oppreist holdning. Formnøklene teller; kroppens bevegelse (hud) gjør ikke.
    Mesh.prototype.getVertexPosition.call(mesh, index, rear).applyMatrix4(mesh.matrixWorld);
    lowest = Math.min(lowest, rear.y);
  }
  return lowest;
}

export function createBackLength(model, timeline) {
  let body, hood;
  model.traverse(object => {
    if (object.userData.back_length_profile === 'Liten') body = object;
    if (object.userData.source_object === '04 | hood outer shell') hood = object;
  });
  if (!body) return null;
  if (!hood) throw new Error('Fant ikke hettesømmen for Liten.');
  model.updateMatrixWorld(true);
  const seam = lowestHeight(centerBackVertices(hood));
  const back = centerBackVertices(body);
  const measure = () => (seam - lowestHeight(back)) * 100;

  function set(cm) {
    if (!Number.isInteger(cm) || cm < 80 || cm > 152) throw new RangeError('Velg 80–152 cm.');
    timeline.pause();
    const fixedLength = cm === 103 || cm === 152;
    if (Math.abs(measure() - cm) < .025 && (!fixedLength || zipperSegment(timeline.time))) return;
    // Rygglengden hører til omstillingen; oppjustert modus etter bilde 345 er en egen bevegelse.
    const end = Math.min(timeline.duration, TRANSFORM_END);
    if (cm === 152 || cm === 103 || cm === 80) {
      timeline.seek(cm === 152 ? 0 : cm === 103 ? 273 / 24 : end);
      return;
    }
    // The lowest visible ring changes during folding, so solve on deformed
    // vertices instead of mapping centimetres linearly onto animation time.
    let start = cm > 103 ? 61 / 24 : 273 / 24;
    let stop = cm > 103 ? 157 / 24 : end;
    for (let i = 0; i < 17; i++) {
      const mid = (start + stop) / 2;
      timeline.seek(mid);
      const length = measure();
      if (Math.abs(length - cm) < .005) break;
      if (length > cm) start = mid;
      else stop = mid;
    }
  }
  return {measure, set};
}
