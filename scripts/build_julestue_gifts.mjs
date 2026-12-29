// Lager de lette nettleserfilene julestua i filmstudioet laster (assets/studio/julestue-*.glb)
// fra gavekolleksjonens GLB-er (fase 02). Kildene ligger ikke i dette repoet:
//   node scripts/build_julestue_gifts.mjs <mappe med gift_box/, gift_ribbon/, gift_wrapped/, techdown_bag_v04/>
// Teksturene er små (under 0,25 MB hver) og følger med uendret.
// Hver rot beholder navnet sitt og flyttes til origo; alt under en rot slås sammen per materiale.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const source=process.argv[2];
if(!source || !fs.existsSync(source)) throw new Error('Oppgi mappen med gavekolleksjonens GLB-filer.');
const out=path.join(root,'assets/studio');

// ratio: andel trekanter som beholdes. Bagen er modellert for nærbilder (600 000 trekanter).
const kits=[
  {file:'julestue-bag.glb',from:'techdown_bag_v04/techdown_bag.glb',ratio:.08,roots:['TDBag_Root']},
  {file:'julestue-innpakket.glb',from:'gift_wrapped/gift_wrapped.glb',ratio:.3,
    roots:['GW_TechDown_Root','GW_Parkas_Root','GW_Medium_Root','GW_Cube_Root','GW_Small_Root']},
  {file:'julestue-baand.glb',from:'gift_ribbon/gift_ribbon.glb',ratio:.25,roots:['RB_Bag04_Upright_Root','RB_BoxL_Root']},
  {file:'julestue-esker.glb',from:'gift_box/gift_box.glb',ratio:1,
    roots:['GB_L_SignatureGreen_Root','GB_L_QuietLuxury_Root','GB_L_SignatureCopper_Root','GB_L_FrostedChampagne_Root',
      'GB_S_SignatureGreen_Root','GB_S_QuietLuxury_Root','GB_S_SignatureCopper_Root','GB_S_FrostedChampagne_Root']},
];

// Fargene er prosedyrale forløp i Blender og følger ikke med i GLB-eksporten. Her settes
// palettens lyseste trinn (rommet er dunkelt), og to verdier som bare passer i Cycles rettes.
const linear=hex=>[1,3,5].map(i=>{
  const c=parseInt(hex.slice(i,i+2),16)/255;
  return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
});
const base=(hex,alpha=1)=>mat=>{(mat.pbrMetallicRoughness ??= {}).baseColorFactor=[...linear(hex),alpha];};
const LOOKS=[
  [/^GiftBox_Paper_SignatureGreen/,base('#012622')],
  [/^GiftBox_Paper_QuietLuxury/,base('#27293d')],
  [/^GiftBox_Paper_SignatureCopper/,base('#b94700')],
  [/^GiftBox_Paper_FrostedChampagne/,base('#e6e2d9')],
  [/^Gift_Foil_SignatureCopper$/,base('#e4813f')],
  [/^Ribbon_Satin_SignatureCopper$/,base('#c45a1c')],
  [/^GiftWrap_Tape$/,mat=>{   // blank, nesten usynlig tape
    mat.pbrMetallicRoughness={baseColorFactor:[1,1,1,.1],metallicFactor:0,roughnessFactor:.12};
    mat.alphaMode='BLEND';
  }],
  [/^TDBag_Fabric_Nylon_Navy$/,mat=>{   // samme marine som plagget (product.json), matt
    mat.pbrMetallicRoughness.baseColorFactor=[...linear('#27293d'),1];
    mat.extensions.KHR_materials_specular.specularFactor=.25;
    mat.extensions.KHR_materials_sheen.sheenColorFactor=linear('#4a5075');
  }],
  [/^TDBag_Webbing_PP_Black$/,mat=>{   // hvit sheen gjør de svarte stroppene grå i sanntid
    mat.extensions.KHR_materials_sheen.sheenColorFactor=[.03,.03,.035];
  }],
];

function readGlb(file){
  const data=fs.readFileSync(file);
  if(data.readUInt32LE(0)!==0x46546c67) throw new Error(file+' er ikke en GLB-fil');
  const length=data.readUInt32LE(12);
  return {json:JSON.parse(data.subarray(20,20+length).toString('utf8')),rest:data.subarray(20+length)};
}
function writeGlb(file,json,rest){
  let text=Buffer.from(JSON.stringify(json),'utf8');
  text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,0x20)]);
  const head=Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+text.length+rest.length,8);
  head.writeUInt32LE(text.length,12);head.writeUInt32LE(0x4e4f534a,16);
  fs.writeFileSync(file,Buffer.concat([head,text,rest]));
}

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'julestue-gaver-'));
const report=[];
for(const kit of kits){
  const input=path.join(source,kit.from);
  const {json,rest}=readGlb(input);
  const keep=kit.roots.map(name=>{
    const index=json.nodes.findIndex(node=>node.name===name);
    if(index<0) throw new Error(`${kit.from} mangler ${name}`);
    return index;
  });
  const unname=index=>{for(const child of json.nodes[index].children ?? []){delete json.nodes[child].name;unname(child);}};
  for(const index of keep){delete json.nodes[index].translation;unname(index);}
  json.scenes[json.scene ?? 0].nodes=keep;
  // gltfpack tar med alle noder i fila, også de utenfor scenen: tøm variantene som ikke skal med.
  const used=new Set();
  const mark=index=>{used.add(index);for(const child of json.nodes[index].children ?? []) mark(child);};
  keep.forEach(mark);
  json.nodes.forEach((node,index)=>{
    if(!used.has(index)){delete node.mesh;delete node.children;delete node.name;}
  });
  // Eskelokkets preging er prosedyral i Blender og eksporteres med et ugyldig UV-sett (-1).
  // Lokket har ingen UV-er, så teksturen fjernes; wordmarket er egen geometri og beholdes.
  for(const mat of json.materials ?? []) if(mat.normalTexture?.texCoord<0) delete mat.normalTexture;
  for(const mat of json.materials ?? []){
    // Anisotropi uten UV-er eller tangenter gir blanke striper og svarte felt i three.js.
    delete mat.extensions?.KHR_materials_anisotropy;
    const look=LOOKS.find(([pattern])=>pattern.test(mat.name))?.[1];
    if(look) look(mat);
  }
  const staged=path.join(temp,kit.file);
  writeGlb(staged,json,rest);
  const args=['-i',staged,'-o',path.join(out,kit.file),'-kn','-km','-cc'];
  if(kit.ratio<1) args.push('-si',String(kit.ratio));
  execFileSync(path.join(root,'node_modules/.bin/gltfpack'),args,{stdio:'inherit'});
  const made=fs.readFileSync(path.join(out,kit.file));
  report.push({file:kit.file,bytes:made.length,from:kit.from,
    sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex')});
}
fs.rmSync(temp,{recursive:true});
console.log(JSON.stringify(report,null,1));
