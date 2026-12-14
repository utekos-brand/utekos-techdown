import {Box3, MeshDepthMaterial, RGBADepthPacking, Vector3} from 'three';

// Measure the sole at rest, once. The drawcord hangs below it in the long pose.
export function installFloorContact(model, {inModelSpace=false}={}) {
  const soles=new Box3(), point=new Vector3();
  const hem=[];
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    let source=mesh;
    while(source && !source.userData.source_object)source=source.parent;
    if(source?.userData.source_object==='Hem lining | open underside')hem.push(mesh);
    if(!mesh.material.name.startsWith('Mannekeng'))return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      soles.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
    }
  });
  if(soles.isEmpty())throw new Error('Fant ingen såle på figuren.');
  if(!hem.length)throw new Error('Fant ikke falden for gulvtilpasningen.');
  const lift={value:0};
  function update(){
    let low=Infinity;
    for(const mesh of hem){
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        low=Math.min(low,mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).y);
      }
    }
    lift.value=Math.max(0,soles.min.y+.002-low);
  }
  update();
  // Lift the entire 27 cm pocket with the hem. Distribute excess length above
  // its mouth, and release the lift as soon as the animated hem clears the sole.
  function floorShader(shader){
    shader.uniforms.hemLift=lift;
    shader.vertexShader='uniform float hemLift;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec3 studioWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      float floorHeight=${inModelSpace?soles.min.y.toFixed(6):'0.0'};
      float aboveFloor=studioWorld.y-floorHeight;
      float lifted=aboveFloor+hemLift*(1.-smoothstep(.28,.79,aboveFloor+hemLift));
      transformed+=inverse(mat3(modelMatrix))*vec3(0.,max(.001,lifted)-aboveFloor,0.);
      #include <project_vertex>`);
  }
  const shadow=new MeshDepthMaterial({depthPacking:RGBADepthPacking});
  shadow.onBeforeCompile=floorShader;
  model.traverse(mesh=>{
    if(!mesh.isMesh || mesh.material.name.startsWith('Mannekeng'))return;
    mesh.material.onBeforeCompile=floorShader;
    mesh.customDepthMaterial=shadow;
  });
  return {height:soles.min.y,update};
}
