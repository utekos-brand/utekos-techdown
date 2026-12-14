// Baked Y-up visitor model, metres. The centre back neck seam is the common fitting anchor.
export const collar=1.745, wrist=1.045;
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
