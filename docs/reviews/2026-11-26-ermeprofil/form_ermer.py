"""Reshape the forearms and their stitch lines with a continuous spatial map."""
from bisect import bisect_left
from math import atan2, cos, exp, sin
from pathlib import Path
import json
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import compare, snapshot

# Measured native stitch-ring centres. The mesh and its sewn trim use the same map.
stations = [(0.876, .234, -.020), (.940, .234, -.020), (1.056, .231, -.017),
            (1.160, .223, -.0145), (1.270, .210, -.0115), (1.380, .194, -.009)]
def ease(t):
    t = max(0., min(1., t))
    return t*t*(3-2*t)

def deform(co):
    x,y,z = co
    if z >= 1.294:
        return Vector(co)
    top = min(len(stations)-1, max(1, bisect_left([s[0] for s in stations], z)))
    a,b = stations[top-1:top+1]
    mix = max(0., min(1., (z-a[0])/(b[0]-a[0])))
    side = 1 if x>0 else -1
    xc = a[1]+(b[1]-a[1])*mix
    yc = a[2]+(b[2]-a[2])*mix
    dx,dy = side*x-xc,y-yc
    u = ease((1.294-z)/.309)
    # Lower chamber tapers, while the knit cuff keeps its section below the hem.
    cuff = ease((z-.936)/.039)
    chamber = exp(-((z-1.010)/.040)**2)
    taper = u*(.086+.085*cuff+.060*chamber)
    theta = atan2(dy,dx)
    fold = exp(-((z-1.145-.018*cos(theta+.45))/.024)**2)
    pinch = fold*(.026+.036*cos(3*theta+.8)) + .035*chamber*cos(2*theta-.4)
    seam = exp(-((z-1.058)/.044)**2)+.75*exp(-((z-1.16)/.048)**2)
    return Vector((side*(xc-.0075*u+dx*(1-taper-pinch*cuff)),
                   yc+.003*u+dy*(1-.75*taper-1.42*pinch*cuff),
                   z + .0058*seam*cos(theta+.65)*u + .0018*u*cos(theta)*cuff))

def change(obj):
    if obj.data.shape_keys or any(m.type != 'SOLIDIFY' for m in obj.modifiers) or obj.data.users != 1:
        raise ValueError(obj.name)
    if obj.type == 'MESH':
        for v in obj.data.vertices:
            if v.co.z<1.294:
                v.co=deform(v.co)
        obj.data.update()
    else:
        for spline in obj.data.splines:
            for p in spline.points:
                p.co=(*deform(p.co.xyz),p.co.w)
            for p in spline.bezier_points:
                handles=[deform(q) for q in (p.handle_left,p.co,p.handle_right)]
                p.co=handles[1]
                p.handle_left,p.handle_right=handles[0],handles[2]

def widths(obj):
    return {str(z):round(max(xs)-min(xs),6) for z in (1.29,1.21,1.105,1.007,.95)
            if (xs:=[v.co.x for v in obj.data.vertices if abs(v.co.z-z)<.005])}

source=ROOT/'source/studies/techdown-langform-handmuffe.blend'
destination=ROOT/'source/studies/techdown-langform-ermeprofil.blend'
animated = Path(bpy.data.filepath).name == 'techdown-parkas-p3c.blend'
if animated:
    source=ROOT/'source/studies/techdown-parkas-p3c.blend'
    destination=ROOT/'source/studies/techdown-parkas-ermeprofil.blend'
    bpy.context.scene.frame_set(1)
assert Path(bpy.data.filepath)==source and not destination.exists()
before=snapshot()
changed=set()
measures={}
for obj in bpy.data.collections['TechDown | product geometry'].objects:
    name=obj.name
    shell='quilted sleeve' in name
    if shell or 'cuff with thumb opening' in name or name.startswith(('Sleeve stitch','Cuff edge')):
        if min((obj.matrix_world @ Vector(p)).z for p in obj.bound_box)>=1.294:
            continue
        if shell:
            measures[name]={'before':widths(obj)}
        change(obj)
        changed.add(name)
        if shell:
            measures[name]['after']=widths(obj)
bpy.context.view_layer.update()
after=snapshot()
assert set(compare(before,after))==changed
for name in changed:
    if 'source' in before[name]:
        for k in before[name]['source']:
            if k!='vertices':
                assert before[name]['source'][k]==after[name]['source'][k], (name,k)
    assert before[name]['materials']==after[name]['materials']
assert all(m['after']['1.007']<m['before']['1.007']*.90 for m in measures.values())
bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)
(HERE/('parkas-ermeprofil.json' if animated else 'ermeprofil.json')).write_text(json.dumps({'changed':sorted(changed),'protected':len(before)-len(changed),'width_model_units':measures},indent=2)+'\n')
