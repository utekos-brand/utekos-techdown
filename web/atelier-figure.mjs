import {Color, MeshPhysicalMaterial, Vector3} from 'three';

// Atelier-mannekengen er et eget nett (scripts/figur/build_atelier.py) som bindes til masterens skjelett etter
// beinnavn. Masteren, riggen og plagget røres ikke, og den opprinnelige figuren ligger igjen som valg.
const FINISHES={
  atelier:{skin:{color:'#3d3e44',roughness:.5,clearcoat:.22},wool:{color:'#24262c',sheen:'#5a5e6b'},boot:{color:'#0c0c0d',roughness:.4,clearcoat:.3}},
  stone:{skin:{color:'#b5aa9d',roughness:.56,clearcoat:.16},wool:{color:'#2b2a2c',sheen:'#6a655f'},boot:{color:'#2f221a',roughness:.46,clearcoat:.25}},
};
const PART={'Atelier | hud':'skin','Atelier | ull':'wool','Atelier | støvel':'boot'};

function material(part) {
  if(part==='wool') return new MeshPhysicalMaterial({roughness:.94,metalness:0,sheen:1,sheenRoughness:.55});
  return new MeshPhysicalMaterial({metalness:0,clearcoatRoughness:.42});
}

// Returnerer null når figuren ikke passer skjelettet; da beholdes den opprinnelige figuren.
export function createAtelier(model,figure) {
  let original;
  model.traverse(node=>{if(node.isSkinnedMesh && node.material.name?.startsWith('Mannekeng')) original??=node;});
  const parts=[];
  figure.traverse(node=>{if(node.isSkinnedMesh) parts.push(node);});
  if(!original || !parts.length) return null;
  const index=new Map(original.skeleton.bones.map((bone,i)=>[bone.name,i]));
  const here=new Vector3(), there=new Vector3();
  for(const [i,bone] of parts[0].skeleton.bones.entries()){
    const j=index.get(bone.name);
    if(j===undefined) return null;
    here.setFromMatrixPosition(parts[0].skeleton.boneInverses[i].clone().invert());
    there.setFromMatrixPosition(original.skeleton.boneInverses[j].clone().invert());
    if(here.distanceTo(there)>.001) return null;
  }
  const materials={skin:material('skin'),wool:material('wool'),boot:material('boot')};
  for(const part of parts){
    const order=part.skeleton.bones.map(bone=>index.get(bone.name)), joints=part.geometry.attributes.skinIndex;
    for(let i=0;i<joints.count;i++) joints.setXYZW(i,order[joints.getX(i)],order[joints.getY(i)],order[joints.getZ(i)],order[joints.getW(i)]);
    joints.needsUpdate=true;
    part.material=materials[PART[part.material.name]] ?? materials.skin;
    part.castShadow=part.receiveShadow=true;
    part.frustumCulled=false;
    part.visible=false;
    original.parent.add(part);
    part.position.copy(original.position);part.quaternion.copy(original.quaternion);part.scale.copy(original.scale);
    part.bind(original.skeleton,original.bindMatrix);
  }
  return {
    parts,
    show(finish) {
      const look=FINISHES[finish];
      for(const part of parts) part.visible=Boolean(look);
      if(!look) return;
      for(const [name,mat] of Object.entries(materials)){
        const {color,sheen,...rest}=look[name];
        mat.color.set(color);
        if(sheen) mat.sheenColor=new Color(sheen);
        Object.assign(mat,rest);
      }
    },
  };
}
