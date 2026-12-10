import {Box3, MeshDepthMaterial, RGBADepthPacking, Vector3} from 'three';

// Measure the sole at rest, once. The drawcord hangs below it in the long pose.
export function installFloorContact(model) {
  const soles=new Box3(), point=new Vector3();
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.material.name.startsWith('Mannekeng'))return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      soles.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
    }
  });
  if(soles.isEmpty())throw new Error('Fant ingen såle på figuren.');

  // Ease the bottom of the long garment onto the set. Apply the same continuous
  // world-space deformation after skinning for the camera and its shadow.
  function floorShader(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec3 studioWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      if(studioWorld.y < .22){
        float u=clamp((studioWorld.y+.22)/.44,0.,1.);
        float surface=.002+.218*u*u;
        transformed+=inverse(mat3(modelMatrix))*vec3(0.,surface-studioWorld.y,0.);
      }
      #include <project_vertex>`);
  }
  const shadow=new MeshDepthMaterial({depthPacking:RGBADepthPacking});
  shadow.onBeforeCompile=floorShader;
  model.traverse(mesh=>{
    if(!mesh.isMesh || mesh.material.name.startsWith('Mannekeng'))return;
    mesh.material.onBeforeCompile=floorShader;
    mesh.customDepthMaterial=shadow;
  });
  return soles.min.y;
}
