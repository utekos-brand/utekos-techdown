import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {tuckHair,slimNeck,clearThumbs} from '../web/fittingroom/figure.mjs';
import {seatHoodTab} from '../web/fittingroom/garment.mjs';
import {waitText,mayPreload} from '../web/fittingroom/motion.mjs';

const points=list=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(list.flat(),3));
  return g;
};
const at=(g,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).toArray().map(n=>+n.toFixed(4));

test('hair is pressed in behind the head and left alone at the fringe',()=>{
  const g=tuckHair(points([[.09,1.6,.1],[.09,1.6,0],[.09,1.6,-.1],[0,1.6,-.1]]));
  assert.deepEqual(at(g,0),[.09,1.6,.1]);
  assert.deepEqual(at(g,1),[.09,1.6,0]);
  assert.deepEqual(at(g,2),[.0774,1.6,-.077]);
  assert.deepEqual(at(g,3),[0,1.6,-.077]);
});

test('long hair below the jaw is drawn in towards the neck under the hood',()=>{
  const g=tuckHair(points([[.1,1.42,.02],[.1,1.53,.02]]));
  assert.deepEqual(at(g,0),[.062,1.42,.0124]);
  assert.deepEqual(at(g,1),[.1,1.53,.02]);
});

test('hair behind the ears is drawn in where the hood narrows towards the neck',()=>{
  const g=tuckHair(points([[.092,1.53,-.06],[.092,1.53,.06],[.092,1.6,-.06]]));
  assert.deepEqual(at(g,0),[.0699,1.53,-.0496]);
  assert.deepEqual(at(g,1),[.092,1.53,.06]);
  assert.deepEqual(at(g,2),[.0823,1.6,-.0496]);
});

test('only the hidden shoulder slope behind the collar seam is narrowed',()=>{
  const seam=1.554;
  const g=slimNeck(points([[.1,1.48,-.05],[.1,1.48,.06],[.06,1.7,-.05]]),seam);
  assert.deepEqual(at(g,0),[.07,1.48,-.035]);
  assert.deepEqual(at(g,1),[.1,1.48,.06]);
  assert.deepEqual(at(g,2),[.06,1.7,-.05]);
});

test('the rear hood tab follows the shell it is sewn to',()=>{
  // A shell that leans 10 mm forward over the 60 mm tab, and a flat plate behind it.
  const shell=[];
  for(let y=0;y<=.08;y+=.002)for(const x of [-.01,0,.01])shell.push([x,1.8+y,-.12+.1667*Math.max(0,.07-y)]);
  const tab=points([[-.01,1.81,-.125],[.01,1.81,-.129],[-.01,1.87,-.125],[.01,1.87,-.129]]);
  assert.equal(seatHoodTab(tab,points(shell)),true);
  const surface=y=>-.12+.1667*Math.max(0,.07-(y-1.8));
  for(const i of [0,2])assert.ok(Math.abs(at(tab,i)[2]-(surface(at(tab,i)[1])-.0012))<.0012,'front face rests on the shell');
  assert.ok(Math.abs((at(tab,0)[2]-at(tab,1)[2])-.004)<1e-4,'thickness is kept');
  // Seating twice, as two actors sharing one master do, changes nothing more.
  const before=at(tab,0);
  seatHoodTab(tab,points(shell));
  assert.ok(Math.abs(at(tab,0)[2]-before[2])<1e-4);
});

test('a quantised master is moved in its own units',()=>{
  const scale=.0000258604287,matrix=new THREE.Matrix4().makeScale(scale,scale,scale);
  const q=list=>points(list.map(p=>p.map(n=>n/scale)));
  const shell=[];
  for(let y=0;y<=.08;y+=.002)for(const x of [-.01,0,.01])shell.push([x,1.8+y,-.11]);
  const tab=q([[-.01,1.81,-.125],[.01,1.87,-.129]]);
  assert.equal(seatHoodTab(tab,q(shell),matrix,matrix),true);
  assert.ok(Math.abs(at(tab,0)[2]*scale-(-.1112))<1e-4);
  assert.equal(seatHoodTab(tab,q(shell),new THREE.Matrix4().makeRotationX(1),matrix),false);
});

test('the wait names its progress and preloading respects data saving',()=>{
  assert.equal(waitText(),'Henter bevegelsen …');
  assert.equal(waitText(15e6,30e6),'Henter bevegelsen … 50 %');
  assert.equal(waitText(30e6,30e6),'Henter bevegelsen … 99 %');
  assert.equal(waitText(12.4e6,0),'Henter bevegelsen … 12 MB');
  assert.equal(mayPreload(undefined),true);
  assert.equal(mayPreload({effectiveType:'4g'}),true);
  assert.equal(mayPreload({saveData:true,effectiveType:'4g'}),false);
  for(const effectiveType of ['slow-2g','2g','3g'])assert.equal(mayPreload({effectiveType}),false);
});

test('the thumb opening is pushed clear of the thumb, even with inward mannequin normals',()=>{
  const ring=[],normals=[];
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a);
    ring.push([.2+.01*dx,1,.01*dz]);normals.push([-dx,0,-dz]);
  }
  const figure=points(ring);
  figure.setAttribute('normal',new THREE.Float32BufferAttribute(normals.flat(),3));
  const cuff=clearThumbs(points([[.209,1,0],[.26,1,0],[.214,1,0]]),figure);
  assert.deepEqual(at(cuff,0),[.213,1,0]);
  assert.deepEqual(at(cuff,1),[.26,1,0]);
  assert.deepEqual(at(cuff,2),[.214,1,0]);
});
