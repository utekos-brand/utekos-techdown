import fs from 'node:fs';
import sharp from 'sharp';
import {form,fit,bounds,asset} from './shape.mjs';
import * as T from 'three';
import assert from 'node:assert/strict';

for(const sex of ['female','male']){
 const f=sex==='female',id=f?'Eira':'Ask',m=form(sex);
 const top=bounds(m.faces.flat().map(([i])=>m.pts[i]))[1][1];
 const height=f?1.68:1.82;
 const shoes=fit(m,'clothes/shoes03'),bottom=bounds(shoes.pts)[1][0];
 const doc={asset:{version:'2.0',generator:'Utekos · '+id+' 01',copyright:'MakeHuman Community CC0 1.0, adapted for Utekos'},scene:0,scenes:[{name:id,nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],bufferViews:[],accessors:[]};
 function pose(name,[x,y,z]){
   const side=Math.sign(x),ax=Math.abs(x);
   const hand=name==='Hands';
   if(hand||name==='Outfit'){
     const shoulder=f?4.9:6.1,sx=f?1.72:2.02;
     const weight=hand?1:T.MathUtils.smoothstep(ax,sx-.35,sx+.64)*T.MathUtils.smoothstep(y,.15,1.48);
     const a=.46*weight,u=ax-sx,v=y-shoulder;
     x=side*(sx+u*Math.cos(a)+v*Math.sin(a));
     y=shoulder+v*Math.cos(a)-u*Math.sin(a);
     const bend=.46*weight,elbow=shoulder-(f?2.8:3.1);
     if(y<elbow){
       const d=y-elbow,w=z-.4;
       y=elbow+d*Math.cos(bend)-w*Math.sin(bend);
       z=.4+d*Math.sin(bend)+w*Math.cos(bend);
     }
   }
   const t=T.MathUtils.smoothstep(top-y,1.9,3.6);
   const dy=T.MathUtils.lerp((y-top)*(f?.102:.101),(y-top)*height/(top-bottom),t);
   const depth=z-(f?.45:.50)+T.MathUtils.smoothstep(-dy,.17,.33)*.24;
   if(name==='Skin'){
     const taper=T.MathUtils.smoothstep(-dy,.245,.332);
     return [T.MathUtils.lerp(x*.099,Math.tanh(x)*.04,taper),dy+height,
       T.MathUtils.lerp(depth*.099,Math.tanh(depth)*.046,taper)];
   }
   return [x*.099,dy+height,depth*.099];
 }
 const buffers=[];
 let size=0;
 function add(data){
   const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
   const pad=(4-b.length%4)%4;
   buffers.push(b,Buffer.alloc(pad));
   const view={buffer:0,byteLength:b.length,byteOffset:size};
   size+=b.length+pad;
   return doc.bufferViews.push(view)-1;
 }
 function attr(arr,width){
   const a=width===1?new Uint16Array(arr):new Float32Array(arr);
   const record={bufferView:add(a),count:a.length/width,componentType:width===1?5123:5126,type:width===1?'SCALAR':'VEC'+width};
   if(width===3){
     const vec=Array.from({length:3},(_,k)=>a.filter((v,i)=>i%3===k));
     record.min=vec.map(v=>Math.min(...v));record.max=vec.map(v=>Math.max(...v));
   }
   return doc.accessors.push(record)-1;
 }
 async function part(name,model,file,alpha=false){
   let faces=model.faces;
   if(model===m)faces=faces.filter(face=>face.every(([i])=>{
     const [x,y]=m.pts[i];
     return name==='Hands'?Math.abs(x)>(f?3.53:4.1)&&y<(f?2.04:3.08):top-y<3.48;
   }));
   const pts=[],uv=[],idx=[],ids=new Map(),src=[];
   for(const face of faces){
     const indices=face.map(([i,j])=>{
       const key=i+'/'+j;
       if(!ids.has(key)){
         pts.push(...pose(name,model.pts[i]));
         uv.push(...model.uv[j]);
         src.push(i);
         ids.set(key,src.length-1);
       }
       return ids.get(key);
     });
     for(let i=2;i<indices.length;i++)idx.push(indices[0],indices[i-1],indices[i]);
   }
   assert(pts.every(Number.isFinite)&&uv.every(Number.isFinite)&&src.length<65536);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();
   const normals=[],sums=new Map();
   src.forEach((i,n)=>{
     const sum=sums.get(i)||new T.Vector3();
     sums.set(i,sum.add(new T.Vector3().fromBufferAttribute(g.attributes.normal,n)));
   });
   src.forEach(i=>normals.push(...sums.get(i).normalize().toArray()));
   const tex=sharp(asset(file));
   let encoded;
   if(model===m){
     // Only bake the UV islands used by the head and neck.
     const {width,height}=await tex.metadata();
     let path='';
     for(const face of faces)path+='M'+face.map(([,i])=>model.uv[i].map((v,k)=>Math.round(v*(k?height:width))).join(',')).join('L')+'Z';
     const mask=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><path fill="white" stroke="white" stroke-width="10" d="'+path+'"/></svg>');
     const atlas=await tex.ensureAlpha().composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
     encoded=await sharp(atlas).flatten({background:'#a4745e'}).jpeg({quality:95}).toBuffer();
   }else if(alpha)encoded=await tex.resize({width:name==='Hair'?1024:512,withoutEnlargement:true}).png({palette:true,quality:90}).toBuffer();
   else encoded=await tex.resize({width:name==='Outfit'?1536:768,withoutEnlargement:true}).jpeg({quality:94}).toBuffer();
   const number=doc.nodes.length;
   doc.images.push({bufferView:add(encoded),mimeType:alpha?'image/png':'image/jpeg'});
   doc.textures.push({source:number});
   const mat={name:id+'_'+name,doubleSided:alpha,pbrMetallicRoughness:{baseColorTexture:{index:number},metallicFactor:0,roughnessFactor:name==='Eyes'?.24:.76}};
   if(alpha)Object.assign(mat,{alphaMode:'MASK',alphaCutoff:name==='Hair'?.34:.32});
   if(name==='Hair'&&f)mat.pbrMetallicRoughness.baseColorFactor=[.204,.087,.04,1];
   if(name==='Outfit')mat.doubleSided=true;
   if(name==='Eyes'){
     mat.emissiveTexture={index:number};
     mat.emissiveFactor=[.07,.07,.07];
     mat.pbrMetallicRoughness.baseColorFactor=[.68,.65,.62,1];
   }
   doc.materials.push(mat);
   doc.meshes.push({name,primitives:[{material:number,attributes:{POSITION:attr(pts,3),NORMAL:attr(normals,3),TEXCOORD_0:attr(uv,2)},indices:attr(idx,1)}]});
   doc.nodes.push({mesh:number,name});doc.scenes[0].nodes.push(number);
 }
 const hair=f?'bob02':'short01',brow=f?'eyebrow003':'eyebrow008';
 await part('Skin',m,'skins/young_caucasian_'+sex+'2/young_lightskinned_'+sex+'_diffuse2.png');
 await part('Eyes',fit(m,'eyes/low-poly'),'eyes/materials/'+(f?'green':'blue')+'_eye.png');
 await part('Brow',fit(m,'eyebrows/'+brow),'eyebrows/'+brow+'/'+brow+'.png',true);
 await part('Hair',fit(m,'hair/'+hair),'hair/'+hair+'/'+hair+'_diffuse.png',true);
 await part('Hands',m,'skins/young_caucasian_'+sex+'2/young_lightskinned_'+sex+'_diffuse2.png');
 const outfit=f?'male_casualsuit03':'male_casualsuit01';
 await part('Outfit',fit(m,'clothes/'+outfit),'clothes/'+outfit+'/'+outfit+'_diffuse.png');
 await part('Boots',shoes,'clothes/shoes03/shoes03_diffuse.png');
 doc.buffers=[{byteLength:size}];
 const json=Buffer.from(JSON.stringify(doc)),padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 const ints=(...nums)=>Buffer.from(new Uint32Array(nums).buffer);
 const glb=Buffer.concat([ints(0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a),padded,ints(size,0x004e4942),...buffers]);
 fs.writeFileSync(id+'.glb',glb);console.log(id,glb.length);
}
