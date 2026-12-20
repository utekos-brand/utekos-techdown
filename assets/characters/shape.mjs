import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
// tex/ holds Utekos edits of CC0 textures; everything else comes from the MakeHuman archive.
export const asset=p=>p.startsWith('tex/')?fs.readFileSync(p):execFileSync('unzip',['-p','system.zip',p],{maxBuffer:64*1024*1024});
export function obj(s,body=false){
 const pts=[],uv=[],faces=[];let include=!body;
 for(const line of s.split('\n')){
  const [tag,...a]=line.trim().split(/\s+/);
  if(tag==='g'&&body)include=a[0]==='body';
  if(tag==='v')pts.push(a.map(Number));
  if(tag==='vt')uv.push([+a[0],1-a[1]]);
  if(tag==='f'&&include)faces.push(a.map(pair=>pair.split('/').slice(0,2).map(v=>Number(v)-1)));
 }
 return {pts,uv,faces};
}
export function form(sex){
 const f=sex==='female';
 const m=obj(fs.readFileSync('base.obj','utf8'),true);
 const age=f?.125:.195;
 for(const [key,weight] of [['caucasian-'+sex+'-young',1-age],['caucasian-'+sex+'-old',age],['universal-'+sex+'-young-maxmuscle-averageweight',f?.19:.44]]){
   const rows=gunzipSync(fs.readFileSync(key+'.gz')).toString().split('\n');
   for(const l of rows)if(/^\d/.test(l)){
     const [i,...p]=l.trim().split(/\s+/).map(Number);
     for(let k=0;k<3;k++)m.pts[i][k]+=p[k]*weight;
   }
 }
 return m;
}
export function fit(parent,key){
 const path=key+'/'+key.split('/').at(-1);
 const m=obj(asset(path+'.obj').toString());
 const [head,vertices]=asset(path+'.mhclo').toString().split(/\nverts 0\s*\n/);
 const scale=[...'xyz'].map((axis,k)=>{
   const [i,j,len]=head.split(axis+'_scale ')[1].split('\n')[0].trim().split(/\s+/).map(Number);
   return Math.abs(parent.pts[i][k]-parent.pts[j][k])/len;
 });
 m.pts=vertices.trim().split('\n').filter(l=>/^\s*\d/.test(l)).slice(0,m.pts.length).map(l=>{
   const v=l.trim().split(/\s+/).map(Number);
   if(v.length===1)return parent.pts[v[0]];
   return [0,1,2].map(k=>v[3]*parent.pts[v[0]][k]+v[4]*parent.pts[v[1]][k]+v[5]*parent.pts[v[2]][k]+scale[k]*(v[k+6]||0));
 });
 return m;
}
export function bounds(p){return p[0].map((_,i)=>[Math.min(...p.map(a=>a[i])),Math.max(...p.map(a=>a[i]))].map(v=>+v.toFixed(4)))}
