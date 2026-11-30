import {Float32BufferAttribute, Vector3} from 'three';

// The outlet sits at the joining seam on the wearer's right. Deform around that
// seam in garment space, so its stitching, lock and loose loop stay together.
export function createWaistAdjustment(model) {
  const parts = [];
  const point = new Vector3(), rest = new Vector3();
  let loopFound = false, lockFound = false, bodyFound = false;
  model.updateMatrixWorld(true);
  model.traverse(node => {
    const name = node.userData.source_object;
    if (!name) return;
    const loop = name === 'Side hem drawcord', lock = name === 'Side drawcord toggle';
    const body = name === '01 | continuous quilted body';
    const lower = body || /^(Body seam |Lower section joining seam |10 \| rear pocket|Hem lining|Bottom drawcord)/.test(name);
    if (!loop && !lock && !lower && !/^(05 \| insulated hand muff|Muff )/.test(name)) return;
    node.traverse(mesh => {
      if (!mesh.isMesh) return;
      const geom = mesh.geometry, pos = geom.attributes.position;
      const original = new Float32Array(pos.count * 3);
      const indices = [], differences = [], gathers = [];
      for (let i = 0; i < pos.count; i++) {
        rest.fromBufferAttribute(pos,i).toArray(original,i*3);
        point.copy(rest).applyMatrix4(mesh.matrixWorld);
        const height = (point.y-.912)/.135;
        // Illustrative back gathering for the uncalibrated raised setting.
        const back = Math.max(0,Math.min(1,(-point.z+.015)/.095));
        const below = Math.max(0,Math.min(1,(.96-point.y)/.22));
        const gather = lower ? back*below : 0;
        if (Math.abs(height) >= 1 && !gather) continue;
        const baseY = point.y;
        const raised = point.clone();
        raised.y += gather*(.13+.015*Math.sin(24*baseY));
        raised.z -= gather*.014*Math.cos(30*baseY);
        mesh.worldToLocal(raised).sub(rest).toArray(gathers,gathers.length);
        const weight = Math.max(0,1-height*height)**2;
        if (lock || loop) {
          // The barrel travels with the outlet; pulling lengthens the free bight.
          const free = loop ? Math.max(0,Math.min(1,(.907-point.y)/.042)) : 0;
          point.x += .038 - .066*free;
          point.z -= .009;
          point.y -= .018*free;
        } else {
          const angle = Math.atan2(point.z/.105,point.x/.18);
          const compression = weight * (.20 + .025*Math.cos(16*angle));
          point.x *= 1-compression;
          point.z *= 1-compression;
        }
        mesh.worldToLocal(point).sub(rest);
        indices.push(i);
        differences.push(point.x,point.y,point.z);
      }
      if (!indices.length) return;
      loopFound ||= loop; lockFound ||= lock; bodyFound ||= body;
      const attr = new Float32BufferAttribute(original.slice(),3);
      geom.setAttribute('position',attr);
      parts.push({attr, original, indices, differences, gathers});
    });
  });
  if (!loopFound || !lockFound || !bodyFound) return null;
  let amount = 0, lift = 0;
  return {
    get amount() { return amount; },
    get lift() { return lift; },
    set(value, raised = lift) {
      if (amount === value && lift === raised) return;
      lift = raised;
      amount = value;
      for (const {attr,original,indices,differences,gathers} of parts) {
        for (let n=0; n<indices.length; n++) {
          const i=indices[n]*3;
          for(let axis=0;axis<3;axis++) attr.array[i+axis] = original[i+axis] + value*differences[n*3+axis] + lift*gathers[n*3+axis];
        }
        attr.needsUpdate = true;
      }
    }
  };
}
