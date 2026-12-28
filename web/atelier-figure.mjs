// Atelier-mannekengen er et eget nett (scripts/figur/build_atelier.py) som bindes til masterens skjelett etter
// beinnavn. Masteren, riggen og plagget røres ikke, og den opprinnelige figuren ligger igjen som valg.
// Ingen import: klassene hentes fra modellen, så samme fil brukes i studioet og i den bygde forsiden.
export const FINISHES={
  atelier:{skin:{color:'#3d3e44',roughness:.5,clearcoat:.22},wool:{color:'#24262c',sheen:'#5a5e6b'},boot:{color:'#0c0c0d',roughness:.4,clearcoat:.3}},
  stone:{skin:{color:'#b5aa9d',roughness:.56,clearcoat:.16},wool:{color:'#2b2a2c',sheen:'#6a655f'},boot:{color:'#2f221a',roughness:.46,clearcoat:.25}},
};
const PART={'Atelier | hud':'skin','Atelier | ull':'wool','Atelier | støvel':'boot'};
// Navnet begynner på «Mannekeng», så gulvkontakt og falløft regner delene som figur og ikke som plagg.
const NAME={skin:'Mannekeng | Atelier hud',wool:'Mannekeng | Atelier ull',boot:'Mannekeng | Atelier støvel'};
const NEAR=5e-5, CELL=1e-3, DOUBLE_SIDE=2; // three.DoubleSide

// Der et punkt ligger urørt, arves vektene fra figuren slik den står nå. På forsiden har web/figure-repair.mjs fordelt
// håndleddets vridning langs underarmen; uten dette ville hånden vri seg ut av mansjetten. Andre punkter får beinnumrene
// oversatt etter navn.
function bindWeights(part,original,order) {
  const from=original.geometry.attributes, to=part.geometry.attributes, cells=new Map();
  const cell=(x,y,z)=>`${Math.round(x/CELL)},${Math.round(y/CELL)},${Math.round(z/CELL)}`;
  for(let i=0;i<from.position.count;i++){
    const key=cell(from.position.getX(i),from.position.getY(i),from.position.getZ(i));
    (cells.get(key) ?? cells.set(key,[]).get(key)).push(i);
  }
  let inherited=0;
  for(let i=0;i<to.position.count;i++){
    const x=to.position.getX(i), y=to.position.getY(i), z=to.position.getZ(i);
    let twin=-1;
    for(let dx=-CELL;dx<=CELL && twin<0;dx+=CELL) for(let dy=-CELL;dy<=CELL && twin<0;dy+=CELL) for(let dz=-CELL;dz<=CELL && twin<0;dz+=CELL){
      for(const j of cells.get(cell(x+dx,y+dy,z+dz)) ?? []){
        if(Math.hypot(x-from.position.getX(j),y-from.position.getY(j),z-from.position.getZ(j))<NEAR){twin=j;break;}
      }
    }
    for(let k=0;k<4;k++){
      if(twin<0) to.skinIndex.setComponent(i,k,order[to.skinIndex.getComponent(i,k)]);
      else {
        to.skinIndex.setComponent(i,k,from.skinIndex.getComponent(twin,k));
        to.skinWeight.setComponent(i,k,from.skinWeight.getComponent(twin,k));
      }
    }
    if(twin>=0) inherited++;
  }
  to.skinIndex.needsUpdate=to.skinWeight.needsUpdate=true;
  return inherited;
}

// Returnerer null når figuren ikke passer skjelettet; da beholdes den opprinnelige figuren.
export function createAtelier(model,figure,{MeshPhysicalMaterial}={}) {
  let original;
  model.traverse(node=>{
    if(node.isSkinnedMesh && node.material.name?.startsWith('Mannekeng')) original??=node;
    if(node.material?.isMeshPhysicalMaterial) MeshPhysicalMaterial??=node.material.constructor;
  });
  const parts=[];
  figure.traverse(node=>{if(node.isSkinnedMesh) parts.push(node);});
  if(!original || !parts.length) return null;
  const Vector3=model.position.constructor, Color=original.material.color.constructor;
  const Material=MeshPhysicalMaterial ?? original.material.constructor;
  const index=new Map(original.skeleton.bones.map((bone,i)=>[bone.name,i]));
  const here=new Vector3(), there=new Vector3();
  for(const [i,bone] of parts[0].skeleton.bones.entries()){
    const j=index.get(bone.name);
    if(j===undefined) return null;
    here.setFromMatrixPosition(parts[0].skeleton.boneInverses[i].clone().invert());
    there.setFromMatrixPosition(original.skeleton.boneInverses[j].clone().invert());
    if(here.distanceTo(there)>.001) return null;
  }
  const materials=Object.fromEntries(Object.entries(NAME).map(([part,name])=>{
    const made=new Material({metalness:0,roughness:.94});
    made.name=name;
    if(made.isMeshPhysicalMaterial) Object.assign(made,part==='wool' ? {sheen:1,sheenRoughness:.55} : {clearcoatRoughness:.42});
    // Skaftet er åpent øverst. Uten innsiden ser man tvers gjennom støvelen og ned på gulvet.
    if(part==='boot') made.side=DOUBLE_SIDE;
    return [part,made];
  }));
  let inherited=0;
  for(const part of parts){
    inherited+=bindWeights(part,original,part.skeleton.bones.map(bone=>index.get(bone.name)));
    part.material=materials[PART[part.material.name]] ?? materials.skin;
    part.castShadow=part.receiveShadow=true;
    part.frustumCulled=false;
    part.visible=false;
    original.parent.add(part);
    part.position.copy(original.position);part.quaternion.copy(original.quaternion);part.scale.copy(original.scale);
    part.bind(original.skeleton,original.bindMatrix);
  }
  return {
    parts,original,inherited,
    show(finish) {
      const look=FINISHES[finish];
      for(const part of parts) part.visible=Boolean(look);
      if(!look) return;
      for(const [name,mat] of Object.entries(materials)){
        const {color,sheen,clearcoat,...rest}=look[name];
        mat.color.set(color);
        if(mat.isMeshPhysicalMaterial){
          if(sheen) mat.sheenColor=new Color(sheen);
          if(clearcoat!==undefined) mat.clearcoat=clearcoat;
        }
        Object.assign(mat,rest);
      }
    },
  };
}
