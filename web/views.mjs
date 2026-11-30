import {Box3,MathUtils,Vector3} from 'three';

export const VIEW_PRESETS = {
  reset: {position: [1.9, 1.6, 4.5], target: [0, 1.03, 0]},
  front: {position: [0, 1.03, 4.8], target: [0, 1.03, 0]},
  back: {position: [0, 1.03, -4.8], target: [0, 1.03, 0]},
  pocket: {position: [0, .25, -1.1], target: [0, .25, -.09]},
  shoulder: {position: [.62, 1.98, .45], target: [.18, 1.58, .005]},
  badge: {position: [.75, 1.414, .008], target: [.267, 1.414, .008]},
};

// Rigid parts have reusable local bounds. Sample the animated cloth so dragging
// the length slider doesn't traverse every morph component on every frame.
export function trackPoseBounds(model) {
  const parts = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    parts.push(mesh);
  });
  const point = new Vector3(), rigid = new Box3(), result = new Box3();
  return () => {
    model.updateMatrixWorld(true);
    result.makeEmpty();
    for (const mesh of parts) {
      if (!mesh.morphTargetInfluences?.length) {
        result.union(rigid.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
        continue;
      }
      const count = mesh.geometry.attributes.position.count;
      const stride = Math.max(1, Math.floor(count / 256));
      for (let i = 0; i < count; i += stride) {
        result.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
      }
    }
    return result;
  };
}

export function fitProductView(model,camera,preset = VIEW_PRESETS.reset,box = new Box3().setFromObject(model,true)) {
  const center=box.getCenter(new Vector3());
  const half=box.getSize(new Vector3()).multiplyScalar(.5);
  const tangent=Math.tan(MathUtils.degToRad(camera.getEffectiveFOV())/2);
  const direction=new Vector3(...preset.position).sub(new Vector3(...preset.target)).normalize();
  const right=new Vector3().crossVectors(camera.up,direction).normalize();
  const up=new Vector3().crossVectors(direction,right);
  let distance=0;
  for(const x of [-half.x,half.x]) for(const y of [-half.y,half.y]) for(const z of [-half.z,half.z]) {
    const corner=new Vector3(x,y,z);
    const projected=Math.max(Math.abs(corner.dot(up)),Math.abs(corner.dot(right))/camera.aspect);
    distance=Math.max(distance,corner.dot(direction)+1.045*projected/tangent);
  }
  return {position:center.clone().addScaledVector(direction,distance).toArray(),target:center.toArray()};
}

export function setView(camera, controls, view) {
  const enableDamping = controls.enableDamping;
  controls.enableDamping = false;
  try {
    // Consume residual rotation and pan before applying the requested view.
    controls.update();
    camera.position.set(...view.position);
    controls.target.set(...view.target);
    controls.update();
  } finally {
    controls.enableDamping = enableDamping;
  }
}
