import {Vector3, Quaternion} from 'three';

// Studio-only seated pose, in the same spirit as the hood performance in hood.js:
// the master animation (standing mode changes, frames 1–520) is played unchanged,
// then the leg bones are aimed into a relaxed seated position. The garment is
// skinned to the same skeleton, so the lower body follows the legs while the
// torso, hands and garment length animation keep working in every mode.
// The pelvis drop itself is handled by the caller through the mount offset
// (see `drop`), so the seated figure rests on the same seat height in all shots.
const point = object => object.getWorldPosition(new Vector3());

function aim(bone, child, target) {
  const pivot = point(bone);
  const current = point(child).sub(pivot).normalize();
  const desired = target.clone().sub(pivot).normalize();
  const rotation = new Quaternion().setFromUnitVectors(current, desired);
  const parent = bone.parent.getWorldQuaternion(new Quaternion());
  bone.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
  bone.updateWorldMatrix(false, true);
}

export function createSeatPose(model) {
  model.updateWorldMatrix(true, true);
  const legs = ['l', 'r'].map(side => {
    const bone = name => model.getObjectByName(`${name}_${side}`);
    const thigh = bone('thigh'), calf = bone('calf'), foot = bone('foot'), ball = bone('ball');
    if (!thigh || !calf || !foot || !ball) throw new Error(`Sittposen mangler beinbein for side ${side}.`);
    return {side, sign: side === 'l' ? 1 : -1, thigh, calf, foot, ball};
  });
  // Standing pelvis height above the soles decides how far the mount must be
  // lowered for the pelvis to rest on the seat. Measured once, at rest.
  const hipY = legs.reduce((sum, leg) => sum + point(leg.thigh).y, 0) / legs.length;
  const saved = new Map();
  function save(node) {
    if (!saved.has(node)) saved.set(node, [node.position.clone(), node.quaternion.clone(), node.scale.clone()]);
  }
  return {
    // Pelvis target height above the boat floor (world y of the seat surface
    // plus the flesh below the pelvis bone), set by the caller via drop below.
    drop: 0,
    reset() {
      for (const [node, [p, q, s]] of saved) { node.position.copy(p); node.quaternion.copy(q); node.scale.copy(s); }
      saved.clear();
    },
    apply({pelvisHeight = 0.485, ground = 0, enclosed = false} = {}) {
      const seatedDrop = hipY - ground - pelvisHeight;
      this.drop = seatedDrop;
      model.updateWorldMatrix(true, true);
      // Facing is read from the figure itself (ankle → ball), so the pose stays
      // correct even if the exporter changes root orientation.
      const ankleMid = legs.reduce((v, leg) => v.add(point(leg.foot)), new Vector3()).multiplyScalar(.5);
      const ballMid = legs.reduce((v, leg) => v.add(point(leg.ball)), new Vector3()).multiplyScalar(.5);
      const forward = ballMid.sub(ankleMid); forward.y = 0; forward.normalize();
      const sideDir = new Vector3().crossVectors(new Vector3(0, 1, 0), forward).normalize();
      for (const leg of legs) {
        for (const node of [leg.thigh, leg.calf, leg.foot]) save(node);
        const hip = point(leg.thigh);
        // Relaxed seat: thighs almost horizontal, knees slightly apart,
        // shins angled forward to the soleboards, feet flat.
        const knee = hip.clone()
          .addScaledVector(forward, .37)
          .addScaledVector(sideDir, leg.sign * (enclosed ? -.012 : .10));
        knee.y -= .05;
        aim(leg.thigh, leg.calf, knee);
        // In the closed garment both shins drop from the knee. A target offset
        // from the already rotated ankle keeps the lower leg almost horizontal.
        const origin = point(enclosed ? leg.calf : leg.foot);
        const ankleTarget = origin
          .addScaledVector(forward, enclosed ? .045 : .21)
          .addScaledVector(sideDir, enclosed ? 0 : -leg.sign * .02);
        ankleTarget.y -= .31;
        aim(leg.calf, leg.foot, ankleTarget);
        const ballGoal = point(leg.foot)
          .addScaledVector(forward, .13);
        ballGoal.y -= .055;
        aim(leg.foot, leg.ball, ballGoal);
        leg.thigh.updateWorldMatrix(false, true);
      }
      model.updateWorldMatrix(true, true);
      return seatedDrop;
    }
  };
}
