import * as T from 'three';

// Orthographic web adaptation of FittingRoom-concept.blend. Draw the room
// behind each viewport in one pass, without importing its two static figures.
// Use the source spacing, warm insert, timber returns and recessed copper.
// Leave the centre of the insert clear so ribs do not cut through the figure.
const room={
  wall:5.8, linen:4, copper:1.48, strip:.022, pitch:.153, fin:.033
};
export function createStudio(scene){
  const cameraFrame=new T.Vector4(),sole=new T.Vector3();
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{
      frame:{value:cameraFrame},
      wall:{value:new T.Vector3(room.wall,room.linen,room.copper)},
      trim:{value:new T.Vector3(room.strip,room.pitch,room.fin)}
    },
    vertexShader:`varying vec2 v;
    void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
    varying vec2 v;
    uniform vec4 frame;
    uniform vec3 wall,trim;
    float sq(float x){return x*x;}
    float grain(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z)-.5;
    }
    float inside(float d){
      float aa=max(fwidth(d),.0001);
      return 1.-smoothstep(-aa,aa,d);
    }
    void main(){
      // The foreground shares the camera's floor, including at close range.
      vec2 p=vec2((v.x-.5)*frame.x,(v.y-frame.y))*frame.z;
      float x=abs(p.x), y=p.y;
      float w=clamp(.31*frame.x*frame.z,.57,1.18);
      float u=x/w, h=y/2.16;
      float a=u*wall.z;
      float noise=grain(gl_FragCoord.xy);
      float light=exp(-sq((h-.61)*1.55));
      float shade=.64+.36*light;
      vec3 warm=vec3(1.,.64,.32);
      vec3 colour=vec3(.069,.09,.13);
      // Slatted side walls and a softly bevelled edge on each return.
      float pitch=trim.y;
      float fluting=fract((a-wall.z)/pitch);
      float fin=trim.z/pitch;
      vec3 oak=mix(vec3(.075,.078,.102),vec3(.22,.18,.154),.5+.5*cos((fluting-.16)*6.283));
      oak+=vec3(.06,.044,.028)*(1.-smoothstep(0.,.06,abs(fluting-fin)));
      oak*=.62+.38*exp(-sq((a-wall.z)*1.4));
      colour=mix(colour,oak,inside(a-wall.x*.5));
      colour*=shade;
      // Round the upper corners of the fabric niche. The vertical strips
      // carry the same highlight over the return.
      vec2 corner=vec2(x-w+.27,y-2.07);
      float edge=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.27;
      float band=trim.x*w/wall.z;
      vec3 linen=mix(vec3(.33,.31,.305),vec3(.83,.779,.697),
          exp(-sq((p.x/w+.09)*.89)-sq((h-.58)*1.16)));
      linen+=.065*light*vec3(.53,.69,.88);
      linen+=.012*grain(vec2(floor(a*822.),floor(y*52.)));
      linen-=.09*exp(-abs(edge)*18.);
      colour=mix(colour,linen,inside(edge));
      colour+=warm*(.32*exp(-abs(edge)*26.)+.087*exp(-abs(edge)*5.));
      colour=mix(colour,vec3(.96,.67,.42)*(.54+.45*light),inside(abs(edge)-band*.53));
      colour+=vec3(.53,.44,.29)*exp(-abs(edge+band*.28)*400.);
      // Recessed lighting at the baseboard and soft reflections on the oak.
      float rear=.093;
      float z=rear-y;
      float glow=exp(-abs(z)*28.);
      vec3 floorCol=mix(vec3(.067,.077,.1),vec3(.445,.388,.333),exp(-sq(u*.94)-max(z,0.)*2.8));
      floorCol+=warm*(.25*exp(-abs(x-w)*24.)+.045)*exp(-abs(z)*3.);
      floorCol+=grain(vec2(floor(p.x*7.),floor(y*600.)))*.022;
      colour=mix(colour,floorCol,inside(-z));
      colour+=warm*glow*(.11+.16*inside(u-1.));
      // Low oval platform, a copper lip and contact shadows at the boots.
      float rx=min(w*.91,.82);
      float ellipse=length(vec2(x/rx,y/.094));
      float rim=length(vec2(x/rx,(y+.018)/.094));
      colour*=1.-.52*exp(-sq(rim*.79));
      colour=mix(colour,vec3(.1,.097,.104)+warm*.27*exp(-abs(rim-.97)*39.),inside(rim-1.));
      vec3 top=mix(vec3(.26,.23,.215),vec3(.59,.525,.46),exp(-sq(u*1.2)-sq((y-.04)*7.)));
      top+=vec3(.14,.12,.09)*exp(-abs(ellipse-.98)*46.);
      top*=1.-.55*exp(-sq(p.x/.305)-sq(y/.043));
      colour=mix(colour,top,inside(ellipse-1.));
      colour+=noise*.018;
      colour+=frame.w*vec3(.068,.015,-.078)*light;
      colour*=1.-.26*smoothstep(.22,.59,length((v-.5)*vec2(.8,1.)));
      gl_FragColor=vec4(colour,1.);
    }`
  });
  const plate=new T.Mesh(new T.PlaneGeometry(2,2),material);
  plate.renderOrder=-100;plate.frustumCulled=false;scene.add(plate);
  return {
    frame(camera,aspect,floor,look){
      camera.updateMatrixWorld();
      sole.set(0,floor,0).project(camera);
      cameraFrame.set(aspect,.5+.5*sole.y,camera.top-camera.bottom,look==='sunset'?1:look==='daylight'?-.7:0);
    },
    dispose(){scene.remove(plate);plate.geometry.dispose();material.dispose();}
  };
}
