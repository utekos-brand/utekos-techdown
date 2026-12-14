import {Box3, Group, MathUtils, RectAreaLight, SpotLight, Vector3} from 'three';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';

// Determine the visible front surface in the rest pose, then retain one triangle.
// The same vertices follow subsequent animation, model placement and garment rotation.
function frontAnchor(mesh, forward) {
  const geometry=mesh.geometry;
  const point=new Vector3();
  const vertices=Array.from({length:geometry.attributes.position.count},(_,i)=>
    mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld));
  const bounds=new Box3().setFromPoints(vertices);
  const target=bounds.getCenter(new Vector3());
  const frontmost=vertices.reduce((extreme,v)=>Math.max(extreme,v.dot(forward)),-Infinity);
  target.addScaledVector(forward,frontmost-target.dot(forward));
  const a=new Vector3(),b=new Vector3(),normal=new Vector3();
  const faces=geometry.index, count=faces?faces.count:vertices.length;
  let best=Infinity, triangle;
  for(let i=0;i<count;i+=3){
    const indices=[i,i+1,i+2].map(j=>faces?faces.getX(j):j);
    const [v0,v1,v2]=indices.map(j=>vertices[j]);
    normal.crossVectors(a.subVectors(v1,v0),b.subVectors(v2,v0)).normalize();
    if(normal.dot(forward)<.15)continue;
    const distance=point.copy(v0).add(v1).add(v2).multiplyScalar(1/3).distanceToSquared(target);
    if(distance<best){best=distance;triangle=indices;}
  }
  if(!triangle)throw new Error('Halsdrageren mangler synlig frontflate.');
  return result=>{
    result.set(0,0,0);
    for(const i of triangle)result.add(mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld));
    return result.multiplyScalar(1/3);
  };
}

// The close lens resolves submillimetre threads. Perturb only the surface normal,
// retaining the master albedo, artwork and its original cloth normal map.
function macroNylon(original) {
  const fabric=original.clone();
  fabric.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile.call(original,shader,renderer);
    shader.vertexShader='varying vec2 weaveMeters;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nweaveMeters=position.xy;');
    shader.fragmentShader='varying vec2 weaveMeters;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 threads=weaveMeters*vec2(3125.,2750.);
        vec2 antialias=1.-smoothstep(vec2(.15),vec2(.49),fwidth(threads));
        vec2 phase=6.2831853*threads;
        float height=0.000019*(antialias.x*cos(phase.x)+antialias.y*cos(phase.y))
          +0.000008*antialias.x*antialias.y*cos(.5*phase.x)*cos(.5*phase.y);
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 r1=cross(dy,normal),r2=cross(normal,dx);
        float det=dot(dx,r1);
        normal=normalize(max(abs(det),1.e-12)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));
      `);
  };
  fabric.customProgramCacheKey=()=>original.customProgramCacheKey()+'-macro-nylon-v1';
  return fabric;
}

export function createZipperMacro(model,scene) {
  const rig=new Group();
  rig.name='Makrolys – høyre halsdrager';
  scene.add(rig);rig.visible=false;

  // Distances and intensities suit a 9 mm cord and a 17 mm slider.
  // Keep the two rims stationary. The narrow key passes along the chain so only
  // a band of teeth and coated metal catch the highlight at any one time.
  function lamp(color,degrees,penumbra){
    const light=new SpotLight(color,0,.9,MathUtils.degToRad(degrees),penumbra,2);
    rig.add(light,light.target);
    return light;
  }
  const graze=lamp(0xffecda,8.4,.88);
  const edge=lamp(0xd0dfff,9.8,.84);
  const fill=lamp(0xffeddf,11,.98);
  // A long softbox skims the lower panel and continues beyond the frame edge.
  // Its reflection gives continuity to the nylon between the teeth and hem.
  RectAreaLightUniformsLib.init();
  const strip=new RectAreaLight(0xfff3e7,0,.034,.22);
  rig.add(strip);
  const samples={tip:new Vector3(),track:new Vector3()};
  const center=new Vector3(),right=new Vector3(),up=new Vector3(),axis=new Vector3();
  const worldUp=new Vector3(0,1,0),rotation=model.quaternion.clone();
  const aimPoint=new Vector3(),cameraUp=new Vector3();
  let sampleCord,sampleSlider;
  const nylon=[];
  const finishes=new Map();
  model.traverse(mesh=>{
    if(!mesh.isMesh || !/^Havdyp \| (reference-derived body cloth|blue nylon PBR)/.test(mesh.material.name))return;
    const original=mesh.material;
    if(!finishes.has(original))finishes.set(original,macroNylon(original));
    nylon.push({mesh,original,close:finishes.get(original)});
  });

  function bind(){
    let cord,slider;
    model.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const name=mesh.userData.source_object??mesh.parent?.userData.source_object;
      if(name==='Orange zipper pull cord -1')cord=mesh;
      if(name==='Zipper slider -1')slider=mesh;
    });
    if(!cord || !slider)throw new Error('Fant ikke høyre hovedglider og den oransje halsdrageren.');
    // Both zipper components can move in the world. Use the front of the current
    // model for the initial bind, even if the turntable has already rotated.
    const front=new Vector3(0,0,1).transformDirection(model.matrixWorld);
    sampleCord=frontAnchor(cord,front);sampleSlider=frontAnchor(slider,front);
  }
  function aim(light,x,y,z,target,intensity){
    light.position.set(x,y,z).applyQuaternion(rotation).add(target);
    light.target.position.copy(target);light.intensity=intensity;
  }
  function update(camera,p,aspect,power=1){
    model.updateWorldMatrix(true,true);
    if(!sampleCord)bind();
    sampleCord(samples.tip);sampleSlider(samples.track);
    model.getWorldQuaternion(rotation);
    const t=MathUtils.smootherstep(p,0,1);
    // Rotate around the real pull. Translating both the optical axis and camera
    // leaves room at the left of the recorded frame for the leader and title.
    const azimuth=MathUtils.degToRad(-23+10*t);
    const elevation=MathUtils.degToRad(3+2*t);
    axis.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).applyQuaternion(rotation);
    right.crossVectors(worldUp,axis).normalize();up.crossVectors(axis,right).normalize();
    const roll=MathUtils.degToRad(26);
    right.applyAxisAngle(axis,roll);cameraUp.copy(up).applyAxisAngle(axis,roll);
    const height=Math.max(.079,.101/aspect)*(1-.045*t);
    const width=height*aspect;
    const distance=height/(2*Math.tan(MathUtils.degToRad(camera.getEffectiveFOV()/2)));
    center.copy(samples.tip).addScaledVector(right,-.225*width).addScaledVector(cameraUp,-.045*height);
    camera.position.copy(center).addScaledVector(axis,distance);
    camera.lookAt(center);
    camera.rotateZ(roll);
    camera.updateMatrixWorld(true);
    const reveal=MathUtils.smootherstep(p,0,.145)*power;
    const scan=MathUtils.smootherstep(p,.045,.77);
    // Move the edge of the pool down the chain. The warm key is almost tangent
    // to the nylon while a cooler reflection separates the metal housing.
    aimPoint.set(.002,-.036+.066*scan,.002).applyQuaternion(rotation).add(samples.tip);
    aim(graze,.143,.059,.064,aimPoint,.59*reveal);
    aim(edge,-.101,.087,.068,samples.track,.48*reveal);
    aim(fill,.064,-.055,.138,samples.tip,.055*reveal);
    strip.position.set(.125,-.068,.069).applyQuaternion(rotation).add(samples.tip);
    aimPoint.set(.068,-.069,.01).applyQuaternion(rotation).add(samples.tip);
    strip.lookAt(aimPoint);
    strip.rotateZ(MathUtils.degToRad(-28));
    strip.intensity=86*reveal;
    return samples;
  }
  function setActive(enabled){
    if(rig.visible===enabled)return;
    rig.visible=enabled;
    for(const {mesh,original,close} of nylon)mesh.material=enabled?close:original;
  }
  return {setActive,update};
}
