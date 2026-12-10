import {MathUtils, Float32BufferAttribute, Uint16BufferAttribute} from 'three';

// The resting shoulder cap is part of the torso. Above the armhole it turns with the
// upper arm; below the armhole the side seam stays on the rib cage.
export function prepareShoulders(model) {
  const bindings=[];
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return;
    let source=mesh;
    while(source && !source.userData.source_object) source=source.parent;
    const name=source?.userData.source_object || mesh.name;
    const panel=/^(01 \||Body seam|Chest pocket)/.test(name);
    const sleeve=/quilted sleeve|^Sleeve stitch/.test(name);
    if(!panel && !sleeve) return;
    const geo=mesh.geometry;
    const joints=geo.getAttribute('skinIndex'), weights=geo.getAttribute('skinWeight');
    const correctedJoints=new Uint16BufferAttribute(joints.count*4,4);
    const correctedWeights=new Float32BufferAttribute(weights.count*4,4);
    const names=mesh.skeleton.bones.map(b=>b.name);
    const spine=names.indexOf('spine_03');
    const arm=[names.indexOf('upperarm_l'),names.indexOf('upperarm_r')];
    const forearm=[names.indexOf('lowerarm_l'),names.indexOf('lowerarm_r')];
    const positions=geo.getAttribute('position');
    for(let i=0;i<joints.count;i++){
      const x=positions.getX(i), y=positions.getY(i);
      const side=x>0?0:1;
      if(sleeve){
        const bend=MathUtils.smoothstep(y,1.329,1.436);
        correctedJoints.setXYZW(i,arm[side],forearm[side],0,0);
        correctedWeights.setXYZW(i,bend,1-bend,0,0);
      }else{
        let movesWithArm=false;
        for(let k=0;k<4;k++){
          const id=joints.getComponent(i,k);
          correctedJoints.setComponent(i,k,id);
          correctedWeights.setComponent(i,k,weights.getComponent(i,k));
          if(weights.getComponent(i,k)>0 && /^(upperarm|lowerarm|hand)/.test(names[id])) movesWithArm=true;
        }
        if(!movesWithArm) continue;
        const cap=MathUtils.smoothstep(Math.abs(x),.108,.224)*MathUtils.smoothstep(y,1.46,1.587);
        correctedJoints.setXYZW(i,arm[side],spine,0,0);
        correctedWeights.setXYZW(i,cap,1-cap,0,0);
      }
    }
    bindings.push({geo,joints,weights,correctedJoints,correctedWeights});
  });
  let active=false;
  return enabled=>{
    if(active===enabled) return;
    for(const b of bindings){
      b.geo.setAttribute('skinIndex',enabled?b.correctedJoints:b.joints);
      b.geo.setAttribute('skinWeight',enabled?b.correctedWeights:b.weights);
    }
    active=enabled;
  };
}
