// Trinnløs lengde (prosjekteier 22. desember 2026, liste 6 nr. 4: «Jakke eller parkas må ikke være nøyaktig én lengde. Må kunne ha den
// akkurat som man vil»). Klippet har bare tre ferdige lengder, og bildene mellom dem viser plagget åpent midt i et håndgrep. Her brettes
// nederdelen av langformen opp på innsiden ved en valgfri høyde, slik det gjøres på plagget: kanten blir en rund brett, og resten ligger inni.
export const FOLD_R=.03;   // radius på bretten nederst, meter
export const FOLD_UP=.22;  // det som er brettet inn, ligger sammenskjøvet innenfor denne høyden
export const OFF=-10;
// Rygglengde i centimeter mot hvor høyt nederkanten står over nederkanten i langform (meter), målt i klippets tre hvilestillinger.
export const MARKS=[[152,0],[103,.476],[80,.72]];
export const NAMED={152:1,103:273,80:345};
const along=(v,a,b)=>{
  for (let k=1;k<MARKS.length;k++) if (v*Math.sign(MARKS[1][a]-MARKS[0][a])<=MARKS[k][a]*Math.sign(MARKS[1][a]-MARKS[0][a]) || k===MARKS.length-1) {
    const p=MARKS[k-1], q=MARKS[k];return p[b]+(q[b]-p[b])*(v-p[a])/(q[a]-p[a]);
  }
};
export const hemOf=cm=>along(Math.min(152,Math.max(80,cm)),0,1);
export const cmOf=hem=>Math.min(152,Math.max(80,along(Math.min(.72,Math.max(0,hem)),1,0)));
// Slipper man nær en av de tre ferdige lengdene, blir det den.
export const snap=(cm,near=1.5)=>MARKS.map(m=>m[0]).find(m=>Math.abs(m-cm)<=near) ?? null;

// Mannekengen er lavere enn plagget er langt: i langform ligger nederkanten på gulvet, og web/hem-floor.mjs løfter den dit. Bretten trenger
// mindre av det løftet jo høyere den står (keep), og en nederkant som ikke er løftet fra gulvet, er langform.
export const uniforms=()=>({cut:{value:OFF},keep:{value:1}});
// base: nederkanten i langform før løftet, floor: gulvet, begge i meter i verden.
export function createFreeLength(fold, base, floor) {
  let cm=null;
  return {
    get on() {return cm!==null;},
    get cm() {return cm;},
    // Der nederkanten ses.
    get hem() {return Math.max(floor,base+hemOf(cm ?? 152));},
    hemAt:frame=>Math.max(floor,base+hemOf(+Object.keys(NAMED).find(k=>NAMED[k]===frame) || 152)),
    set(value) {
      cm=Math.min(152,Math.max(80,value));
      const low=base+hemOf(cm);
      fold.cut.value=low+FOLD_R;fold.keep.value=Math.min(1,Math.max(0,(floor-low)/(floor-base)));
    },
    // Fingeren har ført nederkanten til denne høyden.
    lift(hem) {this.set(hem<=floor+.004 ? 152 : cmOf(hem-base));},
    off() {cm=null;fold.cut.value=OFF;fold.keep.value=1;},
  };
}

// Settes inn i plaggets vertex-shader rett etter at studioWorld er regnet ut. hemCentre kommer fra web/hem-floor.mjs.
export const FOLD_HEAD='uniform float foldCut;\nuniform float foldKeep;\n';
export const foldBody=normals=>`
      float foldU=foldCut-studioWorld.y;
      if(foldU>0.){
        vec2 foldOut=studioWorld.xz-hemCentre;float foldFar=length(foldOut);foldOut=foldFar>1e-4?foldOut/foldFar:vec2(0.,1.);
        float foldTurn=min(foldU/${FOLD_R},3.14159265),foldIn=max(0.,foldU-3.14159265*${FOLD_R});
        vec3 foldAt=studioWorld;
        foldAt.y=foldCut-${FOLD_R}*sin(foldTurn)+${FOLD_UP}*(1.-exp(-foldIn/${FOLD_UP}));
        foldAt.xz-=foldOut*min(foldFar,${FOLD_R}*(1.-cos(foldTurn))+.012*smoothstep(0.,.1,foldIn));
        transformed+=inverse(mat3(modelMatrix))*(foldAt-studioWorld);studioWorld=foldAt;${normals ? `
        #ifndef FLAT_SHADED
        vec3 foldAxis=vec3(foldOut.y,0.,-foldOut.x),foldN=vNormal*mat3(viewMatrix);
        foldN=foldN*cos(foldTurn)+cross(foldAxis,foldN)*sin(foldTurn)+foldAxis*dot(foldAxis,foldN)*(1.-cos(foldTurn));
        vNormal=normalize(mat3(viewMatrix)*foldN);
        #endif` : ''}
      }`;
