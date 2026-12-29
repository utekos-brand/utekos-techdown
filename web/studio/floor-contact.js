import {Box3, Matrix4, MeshDepthMaterial, RGBADepthPacking, Vector3} from 'three';
import {createHemFloor} from '../hem-floor.mjs';

// Measure the sole at rest, once. The drawcord hangs below it in the long pose.
export function installFloorContact(model) {
  const soles=new Box3(), point=new Vector3();
  const hem=[], cord=[];
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    let source=mesh;
    while(source && !source.userData.source_object)source=source.parent;
    if(['Hem lining | open underside','01 | continuous quilted body'].includes(source?.userData.source_object))hem.push(mesh);
    if(source?.userData.source_object==='Bottom drawcord loop')cord.push(mesh);
    if(!mesh.material.name.startsWith('Mannekeng'))return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      soles.expandByPoint(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
    }
  });
  if(soles.isEmpty())throw new Error('Fant ingen såle på figuren.');
  if(!hem.length)throw new Error('Fant ikke falden for gulvtilpasningen.');
  const {update,attach}=createHemFloor(hem,cord,soles.min.y,point);
  // Kanten måles før figuren flyttes og dreies. Løftet må derfor slås opp i holderens eget rom, ikke i verdensrommet.
  // Holderen slås opp ved hver tegning: gangmodellen (walk.js) måles før den henges i figurfestet.
  const alone=new Matrix4();
  const holder={get value(){return model.parent?.matrixWorld ?? alone;}};
  // Lift the entire 27 cm pocket with the hem. Distribute excess length above
  // its mouth, and release the lift as soon as the animated hem clears the sole.
  function floorShader(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec3 hemAt=(inverse(hemHolder)*modelMatrix*vec4(transformed,1.)).xyz;
      transformed+=inverse(mat3(modelMatrix))*mat3(hemHolder)*hemMove(hemAt,hemAt.y-(${soles.min.y.toFixed(6)}));
      #include <project_vertex>`);
    attach(shader,this.name);
    shader.uniforms.hemHolder=holder;
    shader.vertexShader='uniform mat4 hemHolder;\n'+shader.vertexShader;
  }
  // Snorløkken legges fram på gulvet. Skyggen må få samme flytting, og den styres av navnet på materialet.
  const shadows=new Map();
  const shadowFor=name=>{
    if(!shadows.has(name)){
      const shadow=new MeshDepthMaterial({depthPacking:RGBADepthPacking});
      shadow.name=name;shadow.onBeforeCompile=floorShader;shadows.set(name,shadow);
    }
    return shadows.get(name);
  };
  model.traverse(mesh=>{
    if(!mesh.isMesh || mesh.material.name.startsWith('Mannekeng'))return;
    mesh.material.onBeforeCompile=floorShader;
    mesh.customDepthMaterial=shadowFor(mesh.material.name);
  });
  return {height:soles.min.y,update};
}
