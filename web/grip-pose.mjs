import {Vector3} from 'three';

// The jacket clip folds the lower cloth with the front closed. Combine its relative
// morphs with the native opening pose so the front can stay open during a deeper lift.
export function createGripPose(model, timeline) {
  const nodes = [];
  model.traverse(node => { if (node.isMesh || node.userData.source_object) nodes.push(node); });
  const snapshot = node => ({
    weights: node.morphTargetInfluences?.slice() ?? [],
    position: node.position.clone(), rotation:node.quaternion.clone()
  });
  const initial = timeline.time;
  timeline.seek(265/24);
  const closed = nodes.map(snapshot);
  timeline.seek(217/24);
  const channels = nodes.map((node,i) => ({
    node, base:closed[i], rigid:!node.position.equals(closed[i].position) || !node.quaternion.equals(closed[i].rotation),
    morph:closed[i].weights.some((v,j)=>Math.abs(v-node.morphTargetInfluences[j])>1e-7)
  })).filter(c=>c.rigid || c.morph);
  timeline.seek(initial);
  let applied = [];
  function clear() {
    for (const {node, weights, position, rotation} of applied) {
      if (weights) weights.forEach((v,i)=>{node.morphTargetInfluences[i]=v;});
      if (position) {node.position.copy(position);node.quaternion.copy(rotation);}
    }
    applied=[];
  }
  return {
    clear,
    set(frame,opening) {
      clear();
      if (!opening) {timeline.seek(frame/24);return;}
      timeline.seek((265-48*opening)/24);
      const front = channels.map(c=>snapshot(c.node));
      timeline.seek(frame/24);
      applied = channels.map(({node,base,rigid,morph},i)=>{
        const saved={node}, target=front[i];
        if (morph) {
          saved.weights=node.morphTargetInfluences.slice();
          target.weights.forEach((v,j)=>{node.morphTargetInfluences[j]+=v-base.weights[j];});
        }
        if (rigid) {
          saved.position=node.position.clone();saved.rotation=node.quaternion.clone();
          node.position.copy(target.position);node.quaternion.copy(target.rotation);
        }
        return saved;
      });
    }
  };
}

// Keep stable vertex indices as the cloth folds. GLTF primitives may sit below
// the named exported object, particularly when different materials share a part.
export function gripAnchors(model) {
  const point = new Vector3();
  const find = (name,score) => {
    let best=-Infinity, selected;
    model.traverse(node=>{
      if (node.userData.source_object!==name) return;
      node.traverse(mesh=>{
        if (!mesh.isMesh) return;
        for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
          mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
          const value=score(point);
          if (value>best) {best=value;selected={mesh,i};}
        }
      });
    });
    if (!selected) throw new Error('Mangler gripepunkt på '+name);
    const {mesh,i}=selected;
    return out=>mesh.getVertexPosition(i,out).applyMatrix4(mesh.matrixWorld);
  };
  // Midtpunktet av hele delen (hempene): ett enkelt punkt kunne velges ulikt på venstre og høyre side
  // (likt laveste punkt), og da sto ringene i ulik høyde mens man dro (prosjekteier 6. desember).
  const centre = name => {
    const parts=[];
    model.traverse(node=>{
      if (node.userData.source_object!==name) return;
      node.traverse(mesh=>{if (mesh.isMesh) parts.push(mesh);});
    });
    if (!parts.length) throw new Error('Mangler gripepunkt på '+name);
    const p=new Vector3();
    return out=>{
      out.set(0,0,0);let n=0;
      for (const mesh of parts) {
        const count=mesh.geometry.attributes.position.count;
        for (let i=0;i<count;i+=4) {out.add(mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld));n++;}
      }
      return out.multiplyScalar(1/Math.max(n,1));
    };
  };
  model.updateMatrixWorld(true);
  const edge=[];
  model.traverse(node=>{
    if (node.userData.source_object!=='01 | continuous quilted body') return;
    node.traverse(mesh=>{
      if (!mesh.isMesh) return;
      for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
        mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
        if (point.y<1 && point.x>.055 && point.x<.135 && point.z>.025) edge.push([mesh,i]);
      }
    });
  });
  const foldPoint=out=>{
    let lowest=Infinity;
    for (const [mesh,i] of edge) {
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      if (point.y<lowest) {lowest=point.y;out.copy(point);}
    }
    return out;
  };
  // Livkanalens høyde leses fra modellen (midt mellom kanalens to sømmer), så gripepunktene følger grunnformen.
  return {
    zip:[-1,1].map(side=>centre('Rubber zipper pull '+side)),
    // Midt foran på nederkanten (Y opp, +Z foran): pilen står midt på plagget, ikke ute på siden.
    hem:[find('Hem lining | open underside',p=>p.z-3*Math.abs(p.x)-.1*p.y)],
    fold:[foldPoint],
    bottom:[find('Bottom drawcord loop',p=>-p.y)],
    waist:[find('Side hem drawcord',p=>-p.y)],
    cord:[find('Side hem drawcord',p=>-p.y)],
    // Oppjustert (prosjekteier 6. desember): hånden lengst unna holder snorlåsen, den andre løfter og trekker.
    raise:[find('Side drawcord toggle',p=>p.y)],
    back:[find('01 | continuous quilted body',p=>-Math.abs(p.y-.72)-Math.abs(p.x)-p.z)]
  };
}
