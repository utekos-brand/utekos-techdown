import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';

const asset = file => new URL('./assets/'+file,document.baseURI).href;

// 90° × 57.6° of the 17k capture, centered along the snowy path.
// Project the original spherical coordinates to maintain perspective across lenses.
function forestHorizon(map) {
  const vertices=[], uv=[], triangles=[];
  const columns=64, rows=32;
  for(let j=0;j<=rows;j++){
    const v=j/rows, elevation=(v-.5)*T.MathUtils.degToRad(57.6);
    for(let i=0;i<=columns;i++){
      const u=i/columns, a=(u-.5)*Math.PI/2, r=85*Math.cos(elevation);
      vertices.push(r*Math.sin(a),1.6+85*Math.sin(elevation),-r*Math.cos(a));
      uv.push(u,v);
      if(i<columns && j<rows){
        const k=j*(columns+1)+i;
        triangles.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(triangles);
  return new T.Mesh(geo,new T.MeshBasicMaterial({map,toneMapped:false}));
}

export async function winterPavilion(renderer) {
  const loader=new T.TextureLoader();
  const [photo,color,normal,roughness,lightMap]=await Promise.all([
    'winter-forest.webp','larch-color.webp','larch-normal.webp','larch-roughness.webp',
  ].map(name=>loader.loadAsync(asset(name))).concat(new HDRLoader().loadAsync(asset('winter-light.hdr'))));
  const group=new T.Group();photo.colorSpace=color.colorSpace=T.SRGBColorSpace;
  lightMap.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);
  group.userData.environment=pmrem.fromEquirectangular(lightMap).texture;
  pmrem.dispose();lightMap.dispose();
  group.add(forestHorizon(photo));
  const grain=[color,normal,roughness];
  for(const texture of grain){
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
    texture.repeat.set(3.1,2);
  }
  const floor=new T.Mesh(new T.PlaneGeometry(9,6),new T.MeshStandardMaterial({
    map:color,normalMap:normal,roughnessMap:roughness,color:'#aa967e',normalScale:new T.Vector2(.6,.6),
  }));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0,.2);floor.receiveShadow=true;group.add(floor);
  const brass=new T.MeshStandardMaterial({color:'#8f7651',metalness:.8,roughness:.34});
  const steel=new T.MeshStandardMaterial({color:'#303330',metalness:.66,roughness:.42});
  function beam(w,h,d,x,y,z,material){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  // A low bronze rail keeps the forest visible above the edge of the platform.
  for(const x of [-4,-2.7,-1.35,0,1.35,2.7,4]) beam(.024,.62,.024,x,.31,-2.55,brass);
  beam(8.05,.03,.034,0,.62,-2.55,brass);
  for(const h of [.18,.34,.49]) beam(8,.004,.004,0,h,-2.55,steel);
  // Cedar soaking tub, standing seams, steel hoops and a recessed waterline.
  const tub=new T.Group();tub.position.set(-1.65,.01,-1.42);group.add(tub);
  const slat=new T.BoxGeometry(.081,.77,.042);
  const stave=new T.InstancedMesh(slat,new T.MeshStandardMaterial({color:'#866448',roughness:.72}),62);
  const transform=new T.Object3D();
  for(let i=0;i<62;i++){
    const a=i*2*Math.PI/62;
    transform.position.set(.8*Math.sin(a),.386,.8*Math.cos(a));
    transform.rotation.y=a;transform.updateMatrix();stave.setMatrixAt(i,transform.matrix);
    stave.setColorAt(i,new T.Color().setScalar(.72+.28*(Math.sin(4.9*i)*.5+.5)));
  }
  stave.castShadow=stave.receiveShadow=true;tub.add(stave);
  function ring(radius,tube,y,material){
    const mesh=new T.Mesh(new T.TorusGeometry(radius,tube,10,120),material);
    mesh.rotation.x=Math.PI/2;mesh.position.y=y;tub.add(mesh);
  }
  ring(.8,.037,.771,new T.MeshStandardMaterial({color:'#977b58',roughness:.46}));
  for(const h of [.16,.59]){
    const band=new T.Mesh(new T.CylinderGeometry(.827,.827,.031,96,1,true),steel);
    band.position.y=h;tub.add(band);
  }
  const water=new T.Mesh(new T.CircleGeometry(.788,100),new T.MeshPhysicalMaterial({
    color:'#37635d',metalness:.25,roughness:.11,clearcoat:1,envMapIntensity:1.4,
  }));
  water.rotation.x=-Math.PI/2;water.position.y=.743;tub.add(water);
  return group;
}
