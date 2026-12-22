// Scene-linear adjustment of Havdyp nylon for the film camera. Textured panels
// retain their maps; the zipper, cords, artwork, lining and cuffs use other materials.
const outerCloth = /^Havdyp \| (?:reference-derived (?:body|sleeve) cloth PBR|blue nylon PBR|rear pocket cloth \| reference panel)(?:\.\d+)?$/;
const adjusted = new WeakSet();

// Soft creases of down-filled nylon (references/master/01 and 09): short gathers
// where the quilting pulls the cloth together and a few slack folds between the seams. Only the shading
// normal changes; colour, silhouette and the maps taken from the references are untouched.
const creaseNoise = `
  varying vec3 vCloth;
  float clothHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float clothNoise(vec3 x){
    vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(mix(clothHash(i),clothHash(i+vec3(1,0,0)),f.x),mix(clothHash(i+vec3(0,1,0)),clothHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(clothHash(i+vec3(0,0,1)),clothHash(i+vec3(1,0,1)),f.x),mix(clothHash(i+vec3(0,1,1)),clothHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float clothSeam(float y){
    float near=1.;
    for(int i=0;i<CLOTH_SEAMS;i++)near=min(near,abs(y-clothSeams[i]));
    return exp(-near*near/.0011);
  }
  float clothCreases(vec3 p){
    vec3 q=p+.016*(vec3(clothNoise(p*11.),clothNoise(p*9.+7.),clothNoise(p*10.+3.))-.5);
    // Gathers leave the stitching square to it and die out on the filled chamber.
    float gathers=clothNoise(q*vec3(74.,9.,74.))+.45*clothNoise(q*vec3(135.,17.,135.)+9.);
    // A few long slack folds cross the chambers at a slant.
    vec3 slant=vec3(q.x+.55*q.y,q.y,q.z-.4*q.y);
    float slack=clothNoise(slant*vec3(30.,11.,30.)+21.)*smoothstep(.35,.8,clothNoise(p*vec3(9.,7.,9.)+5.));
    return .0031*gathers*(.10+.90*clothSeam(p.y))+.0036*slack;
  }
`;

// Rest heights of the stitch lines in the model, in metres.
const bodySeams = [.225,.305,.46,.62,.78,.948,1.12,1.269,1.417,1.557,1.685,1.79];
const sleeveSeams = [1.147,1.23,1.331,1.437,1.564];
// The rear pocket is a plain panel. The quilting behind it does not cross its face (M14).
const pocketSeams = [.227,.486];

function addCreases(material) {
  const seams = /rear pocket/.test(material.name) ? pocketSeams : /sleeve/.test(material.name) ? sleeveSeams : bodySeams;
  const declared = `const int CLOTH_SEAMS=${seams.length};
  const float clothSeams[CLOTH_SEAMS]=float[](${seams.map(y => y.toFixed(3)).join()});
`;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vCloth;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCloth=position;');
    shader.fragmentShader = declared + creaseNoise + shader.fragmentShader.replace(
      '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          // Where the skin stretches between a lifted sleeve and the body, the shading normal turns away from the
          // surface and catches the rim lights behind the garment. There the surface itself decides.
          vec3 face=normalize(cross(dx,dy));
          normal=normalize(mix(face,normal,smoothstep(.35,.8,dot(normal,face))));
          vec3 r1=cross(dy,normal),r2=cross(normal,dx);
          float det=dot(dx,r1);
          float here=clothCreases(vCloth);
          float gx=clothCreases(vCloth+dFdx(vCloth))-here,gy=clothCreases(vCloth+dFdy(vCloth))-here;
          normal=normalize(max(abs(det),1.e-12)*normal-sign(det)*(gx*r1+gy*r2));
        }
      `);
  };
  material.customProgramCacheKey = () => key() + '-cloth-creases-' + seams.length;
}

// Run after installFloorContact, which assigns its own shader hook to every material.
export function applyClothCreases(model) {
  const done = new Set();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (const material of [mesh.material].flat()) {
      if (!outerCloth.test(material.name) || done.has(material)) continue;
      done.add(material);
      addCreases(material);
    }
  });
}

export function applyStudioClothFinish(model) {
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!outerCloth.test(material.name) || adjusted.has(material)) continue;
      // Retain the master dye and texture colours under all studio lights.
      material.specularIntensity *= .73;
      adjusted.add(material);
    }
  });
}
