// Baked Y-up visitor model, metres. The centre back neck seam is the common fitting anchor.
export const collar=1.745, wrist=1.045;

// A5 and A6 are back lengths, measured at the centre back like the Liten master
// (scripts/calibrate_liten.py, scripts/verify_animation.py, web/back-length.mjs):
// from the hood seam to the hem on the vertices of the centre back seam. In parka
// the hem hangs 1.5 cm lower at the sides, so the lowest point is not the hem.
// Centre back seam: |x| < 0.1 mm on the back half (z < -4 cm, the back faces -Z).
export const centreBack={x:1e-4,z:-.04};
// Lowest y of the centre back seam in a flat x,y,z array (Y-up metres). This is `hem` for grading().
export function centreBackHem(xyz) {
  let hem=Infinity;
  for(let i=0;i+2<xyz.length;i+=3) {
    if(Math.abs(xyz[i])<centreBack.x&&xyz[i+2]<centreBack.z&&xyz[i+1]<hem)hem=xyz[i+1];
  }
  if(!Number.isFinite(hem))throw Error('Fant ingen toppunkter midt bak i nedkanten.');
  return hem;
}

// hem is the Liten hem at the centre back (centreBackHem); it lands on collar - A5/A6.
export function grading(base,size,mode,hem) {
  const shoulder=size.arm/base.arm, hood=size.hood/base.hood;
  const end=collar-size[mode]/100, cuff=collar+(wrist-collar)*shoulder;
  const below=(cuff-end)/(wrist-hem);
  const chest=size.width/base.width, bottom=size.bottom/base.bottom;
  function y(h) {
    if (h>=collar) return collar+(h-collar)*hood;
    if (h>=wrist) return collar+(h-collar)*shoulder;
    return cuff+(h-wrist)*below;
  }
  function width(h) {
    const t=Math.max(0,Math.min(1,(wrist-h)/(wrist-hem)));
    return (1-t)*chest+t*bottom;
  }
  return {y,width,cuff,end,chest,shoulder,hood,below};
}

// The original symbol, cord and grip are separate meshes. All share the same pivot at the slider.
export function rigidGroup(name) {
  if (/^07 \||^Badge sewn edge/.test(name)) return 'badge';
  const pull=name.match(/zipper (?:pull(?: cord)?|slider) (-?1)\b/i);
  // Both chest grips are labelled "pull 1". Their parent pocket identifies the side.
  const pocket=name.match(/^Chest pocket (-?1)\b/);
  if(pull) return pocket?'chest'+pocket[1]:'neck'+pull[1];
  return null;
}
export function pivotDelta(pivot,scale) {
  const [x,y,z]=pivot;
  const r=scale.width(y)-1;
  return [x*r,scale.y(y)-y,z*r];
}
export const isMuff = name=>/^05 \| insulated hand muff|^Muff /.test(name);
