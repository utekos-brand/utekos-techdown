import {Vector3, Quaternion, Float32BufferAttribute, MathUtils} from 'three';

// Studio-only fold in bind space. Keep the collar seam anchored and move all hood trim with the shell.
export function createHood(model) {
  const parts = [];
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    let source = mesh;
    while (source && !source.userData.source_object) source = source.parent;
    if (!/hood/i.test(source?.userData.source_object || mesh.name)) return;
    const geometry = mesh.geometry.clone();
    mesh.geometry = geometry;
    const attribute = geometry.attributes.position;
    const rest = Array.from({length:attribute.count}, (_, i) => new Vector3().fromBufferAttribute(attribute,i));
    const matrix = mesh.matrixWorld.clone();
    const inverse = matrix.clone().invert();
    const positions = new Float32BufferAttribute(attribute.count * 3,3);
    geometry.setAttribute('position',positions);
    const normals = geometry.attributes.normal.clone();
    parts.push({geometry,positions,rest,matrix,inverse,normals});
  });
  if (!parts.length) throw new Error('Hettegeometrien mangler.');
  let previous = -1;
  const v = new Vector3();
  return amount => {
    if (previous === amount) return;
    previous = amount;
    const angle = amount * 1.96;
    for (const {geometry,positions,rest,matrix,inverse,normals} of parts) {
      for (let i=0; i<rest.length; i++) {
        v.copy(rest[i]).applyMatrix4(matrix);
        const height = v.y - 1.745;
        const depth = v.z + .092;
        const weight = MathUtils.smoothstep(height,-.014,.108);
        const y = height * Math.cos(angle) + depth * Math.sin(angle);
        const z = depth * Math.cos(angle) - height * Math.sin(angle);
        v.y += weight * (y * (1-.42*amount) - height + .105*Math.sin(Math.PI*amount));
        v.z += weight * (z * (1-.49*amount) - depth);
        v.x *= 1 + .22*amount*weight;
        v.applyMatrix4(inverse);
        positions.setXYZ(i,v.x,v.y,v.z);
      }
      positions.needsUpdate = true;
      if (amount) geometry.computeVertexNormals();
      else geometry.setAttribute('normal',normals.clone());
    }
  };
}

// Aim both wrists at the sides of the rim. The master supplies the approach and release poses.
export function createGrip(model) {
  const arms = ['l','r'].map(side => ['upperarm','lowerarm','hand'].map(name=>model.getObjectByName(name+'_'+side)));
  const saved = new Map();
  const point = node => node.getWorldPosition(new Vector3());
  return {
    reset() { for (const [bone,q] of saved) bone.quaternion.copy(q); saved.clear(); },
    apply(fold,weight) {
      if (!weight) return;
      for (const [upper,lower,hand] of arms) {
        const initial = point(hand);
        const side = Math.sign(point(upper).x);
        const goal = new Vector3(side*.147,1.89+.17*Math.sin(fold*Math.PI)-.105*fold,.135-.32*fold);
        goal.lerp(initial,1-weight);
        for (const joint of [upper,lower]) saved.set(joint,joint.quaternion.clone());
        for (let i=0;i<6;i++) for (const joint of [lower,upper]) {
          const origin = point(joint);
          const parentQ = joint.parent.getWorldQuaternion(new Quaternion());
          const delta = new Quaternion().setFromUnitVectors(point(hand).sub(origin).normalize(),goal.clone().sub(origin).normalize());
          joint.quaternion.premultiply(parentQ.clone().invert().multiply(delta).multiply(parentQ));
          joint.updateMatrixWorld(true);
        }
      }
    }
  };
}
