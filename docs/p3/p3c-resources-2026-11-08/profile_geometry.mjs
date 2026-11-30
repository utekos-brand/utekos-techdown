import fs from 'node:fs';
import {Texture} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const data=fs.readFileSync('animation/techdown.glb');
const loader=new GLTFLoader();
loader.register(()=>({name:'PROFILE_geometry_only',loadTexture:()=>Promise.resolve(new Texture())}));
const gltf=await new Promise((res,rej)=>loader.parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'',res,rej));
const result=[];const seen=new Set();
gltf.scene.traverse(mesh=>{
 if(!mesh.isMesh||seen.has(mesh.geometry))return;seen.add(mesh.geometry);
 const g=mesh.geometry;const targets=Object.values(g.morphAttributes).flat();if(!targets.length)return;
 const count=g.attributes.position.count;const moving=new Uint8Array(count);
 for(const a of targets)for(let i=0;i<count;i++)if(a.getX(i)!==0||a.getY(i)!==0||a.getZ(i)!==0)moving[i]=1;
 const staticVertices=new Set(),activeVertices=new Set();let staticTriangles=0,activeTriangles=0;
 const size=g.index?.count??count;
 for(let i=0;i<size;i+=3){const ids=[0,1,2].map(j=>g.index?g.index.getX(i+j):i+j);const active=ids.some(i=>moving[i]);for(const id of ids)(active?activeVertices:staticVertices).add(id);if(active)activeTriangles++;else staticTriangles++;}
 const stride=targets.reduce((n,a)=>n+a.itemSize*a.array.BYTES_PER_ELEMENT,0);
 result.push({name:mesh.name,vertices:count,staticVertices:staticVertices.size,activeVertices:activeVertices.size,staticTriangles,activeTriangles,morphBytes:count*stride,potentialMorphSavings:(count-activeVertices.size)*stride});
});
const report={meshes:result,potentialMorphSavings:result.reduce((n,m)=>n+m.potentialMorphSavings,0)};
fs.writeFileSync('docs/p3/p3c-resources-2026-11-08/geometry-profile.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({potentialMorphSavings:report.potentialMorphSavings,largest:result.filter(x=>x.potentialMorphSavings>100000).sort((a,b)=>b.potentialMorphSavings-a.potentialMorphSavings)},null,2));
