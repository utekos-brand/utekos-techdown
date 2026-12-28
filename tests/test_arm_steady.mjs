import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3} from 'three';
import {STEADY, steadyArms} from '../web/arm-steady.mjs';

// Et klipp som R13: en nøkkel i hvert bilde, og albuen som nappes fram og tilbake i rykk mens nederkanten løftes.
const frames=520, axis=new Vector3(0,0,1);
const jerky=frame=>frame>=63 && frame<70 || frame>=84 && frame<92 ? .14 : 0;
const track=(name,angle)=>new QuaternionKeyframeTrack(name+'.quaternion',Array.from({length:frames},(_,i)=>(i+1)/24),
  Array.from({length:frames},(_,i)=>new Quaternion().setFromAxisAngle(axis,angle(i+1)).toArray()).flat());
const angles=t=>Array.from({length:frames},(_,i)=>2*Math.acos(Math.min(1,Math.abs(t.values[i*4+3]))));
const steps=list=>list.slice(1).map((v,i)=>Math.abs(v-list[i]));

test('armene glattes der de går i rykk, og er urørt ellers',()=>{
  const clip=new AnimationClip('Animation',-1,[track('lowerarm_l',jerky),track('lowerarm_twist_a_r',jerky),track('spine_01',jerky)]);
  const before=clip.tracks.map(angles);
  assert.equal(Math.max(...steps(before[0])).toFixed(2),'0.14');
  steadyArms([clip]);
  const after=clip.tracks.map(angles);
  for (const arm of [0,1]) {
    assert.ok(Math.max(...steps(after[arm]))<.03,'ingen rykk igjen');
    for (let i=0;i<frames;i++) if (i+1<=STEADY.from || i+1>=STEADY.to) assert.equal(after[arm][i],before[arm][i]);
    for (let i=0;i<frames;i++) assert.ok(Math.abs(Math.hypot(...clip.tracks[arm].values.slice(i*4,i*4+4))-1)<1e-6);
  }
  assert.deepEqual(after[2],before[2],'andre ledd enn armene røres ikke');
});
test('et klipp glattes bare én gang',()=>{
  const clip=new AnimationClip('Animation',-1,[track('upperarm_r',jerky)]);
  steadyArms([clip]);
  const once=Array.from(clip.tracks[0].values);
  steadyArms([clip]);
  assert.deepEqual(Array.from(clip.tracks[0].values),once);
});
test('et kort klipp uten en nøkkel i hvert bilde røres ikke',()=>{
  const short=new AnimationClip('Gange',-1,[new QuaternionKeyframeTrack('hand_l.quaternion',[0,1,2],[0,0,0,1,0,0,.6,.8,0,0,0,1])]);
  const before=Array.from(short.tracks[0].values);
  steadyArms([short]);
  assert.deepEqual(Array.from(short.tracks[0].values),before);
});
