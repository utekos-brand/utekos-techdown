import test from 'node:test';
import assert from 'node:assert/strict';
import {view} from '../web/fittingroom/camp-camera.mjs';

test('Every preset completes a full orbit and retains its distance on resize',()=>{
  for(const shot of [0,1,2])for(const zoom of [.58,1,1.5,3.4]){
    const state={shot,zoom,pitch:.09,yaw:0};
    const front=view(state,1.8);
    for(let degree=0;degree<=360;degree+=5){
      const yaw=degree*Math.PI/180;
      const v=view({...state,yaw},.5);
      const distance=Math.hypot(v.x,v.depth-v.z);
      assert.ok(Math.abs(distance-(front.depth-front.z))<1e-6);
      assert.ok(Math.abs(v.x/distance-Math.sin(yaw))<1e-6);
      assert.ok(Math.abs((v.depth-v.z)/distance-Math.cos(yaw))<1e-6);
      assert.ok(distance<=4.18&&v.y>0);
    }
  }
});

test('Zoom changes framing monotonically and tilt never takes the camera below ground',()=>{
  for(const aspect of [.5,1,1.83,3])for(const shot of [0,1,2]){
    let previous=Infinity;
    for(const zoom of [.58,.82,1,1.24,1.8,2,2.7,3.4]){
      const v=view({shot,zoom,yaw:0,pitch:-1},aspect);
      const height=Math.tan(v.fov*Math.PI/360)*Math.hypot(v.y-v.focus,v.depth-v.z);
      assert.ok(height<previous&&height>0&&v.y>.2);
      previous=height;
    }
  }
});
