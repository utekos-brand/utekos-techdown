"""Transfer the photographed upper shell and bind the new muff to the P3c opening."""
import json
import math
import re
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT/'scripts'))
from garment_state import compare, snapshot

STUDIES = ROOT/'source/studies'
SOURCE = STUDIES/'techdown-parkas-ermeprofil.blend'
DONOR = STUDIES/'techdown-langform-ermeprofil.blend'
DEST = STUDIES/'techdown-parkas-hette-muffe.blend'
assert Path(bpy.data.filepath) == SOURCE and not DEST.exists()
product = bpy.data.collections['TechDown | product geometry']
control = product.objects['Utekos TechDown - Havdyp']
scene = bpy.context.scene
scene.frame_set(1)
before = snapshot()
body = '01 | continuous quilted body'
seam = 'Body seam 1.595'
panel = '05 | insulated hand muff'
mouths = [f'Muff side opening {s}' for s in (-1,1)]
turned = '04 | hood opening | folded nylon return'
hood_pass = json.loads((HERE.parent/'2026-11-26-hette-krage/geometri.json').read_text())
static = set(hood_pass['edited']) - {body,seam}
wanted = sorted(static | {turned,panel,*mouths})
materials = {m.name:m for m in bpy.data.materials}
with bpy.data.libraries.load(str(DONOR),link=False) as (src,dst):
    assert set(wanted)<=set(src.objects)
    dst.objects=list(wanted)
source_objects=dict(zip(wanted,dst.objects))
for name,obj in source_objects.items():
    # Keep the P3c material IDs and texture paths when adopting donor datablocks.
    for idx,mat in enumerate(obj.data.materials):
        original=re.sub(r'\.\d{3}$','',mat.name) if mat not in materials.values() else mat.name
        obj.data.materials[idx]=materials[original]
    current=product.objects.get(name)
    if current and current.type==obj.type:
        current.data=obj.data
        current.matrix_basis=obj.matrix_basis.copy()
    else:
        if current:
            bpy.data.objects.remove(current,do_unlink=True)
        current=bpy.data.objects.new(name,obj.data)
        product.objects.link(current)
        current.parent=control
        current.matrix_basis=obj.matrix_basis.copy()
    bpy.data.objects.remove(obj,do_unlink=True)
    current.name=name

def points(group):
    a=np.empty((len(group),3),np.float32)
    group.foreach_get('co',a.ravel())
    return a

def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)

def yoke(p):
    # Same reference-led shoulder field as the latest closed long form.
    x,y,z=p.T
    side=smooth((abs(x)-.084)/.059)*smooth((y+.085)/.065)
    end=smooth((1.742-z)/.040)
    front=smooth((-y-.068)/.025)*smooth((.068-abs(x))/.020)
    crease=np.zeros_like(z)
    for level,skew,amp in [(1.650,.085,.0035),(1.683,-.11,.005),(1.713,.06,.0038)]:
        line=level+skew*x+.003*np.sin(46*x+level*12)
        crease+=amp*(np.exp(-((z-line)/.006)**2)-.46*np.exp(-((z-line-.009)/.009)**2))
    q=p.copy()
    q[:,0]+=.017*side*np.exp(-((z-1.637)/.044)**2)*end*np.sign(x)
    q[:,1]+=crease*front
    q[:,2]+=.019*side*smooth((z-1.558)/.074)*end
    q[(z<=1.558)|(z>=1.742)]=p[(z<=1.558)|(z>=1.742)]
    return q

OPEN='P3b | glidelås åpning'
def drape(p,j):
    # P3b refine_motion.py's tangent field also drives both inner zipper tapes.
    amt=j/16
    hinge=1.735-(1.735-.9927679)*amt
    x,y,z=p.T
    dist=np.maximum(0.,z-hinge)
    samples=np.linspace(0,max(float(dist.max()),.001),1025)
    angle=math.radians(150)*smooth(amt)*(1-np.exp(-(samples/.20)**2))
    steps=np.diff(samples)
    dy=np.r_[0,np.cumsum(-.5*(np.sin(angle[1:])+np.sin(angle[:-1]))*steps)]
    dz=np.r_[0,np.cumsum(.5*(np.cos(angle[1:])+np.cos(angle[:-1]))*steps)]
    a=np.interp(dist,samples,angle)
    width=np.interp(z,[.992,1.2,1.5,1.735],[.166,.155,.112,.075])
    sag=.008*amt*np.sin(np.pi*np.clip(dist/.75,0,1))**2*np.maximum(0,1-(x/width)**2)
    q=p.copy()
    q[:,1]=-.085+np.interp(dist,samples,dy)+(y+.085)*np.cos(a)
    q[:,2]=hinge+np.interp(dist,samples,dz)+(y+.085)*np.sin(a)-sag
    q[z<=hinge]=p[z<=hinge]
    return q

for name in (body,seam):
    obj=product.objects[name]
    keys=obj.data.shape_keys.key_blocks
    old=points(keys[0].data)
    base=yoke(old)
    changed=np.any(base!=old,axis=1)
    moving=np.linalg.norm(points(keys[f'{OPEN} 16/16'].data)-old,axis=1)>1e-8
    for key in keys:
        q=points(key.data)
        if key.name.startswith(OPEN):
            j=int(key.name.split()[-1][:2])
            q[changed]=base[changed]
            q[moving&changed]=drape(base,j)[moving&changed]
        else:
            q[changed]+=base[changed]-old[changed]
        key.data.foreach_set('co',q.ravel())
    if obj.type=='MESH':
        obj.data.vertices.foreach_set('co',base.ravel())
        obj.data.update()
    else:
        pts=[p for spline in obj.data.splines for p in spline.points]
        assert len(pts)==len(base)
        for p,v in zip(pts,base):
            p.co=(*v,p.co.w)

for name in [panel,*mouths]:
    obj=product.objects[name]
    assert not obj.data.shape_keys
    base=points(obj.shape_key_add(name='Basis').data)
    for j in range(1,17):
        key=obj.shape_key_add(name=f'{OPEN} {j:02d}/16')
        key.data.foreach_set('co',drape(base,j).ravel())
        driver=key.driver_add('value').driver
        for var,prop in [('p',OPEN),('active','P3b | aktiv')]:
            v=driver.variables.new()
            v.name=var
            v.targets[0].id=control
            v.targets[0].data_path=f'[{json.dumps(prop,ensure_ascii=False)}]'
        driver.expression=f'max(0.0,1.0-abs(p*16-{j})) if active else 0.0'
scene.frame_set(1)
after=snapshot()
actual=set(compare(before,after))
expected=set(wanted)|{body,seam}
assert actual==expected, (expected-actual, actual-expected)
assert product.objects['04 | hood dark inner lining'].data.shape_keys.key_blocks[-1].value==1
bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
(HERE/'overforing.json').write_text(json.dumps({'changed_or_added':sorted(actual),'protected':len(set(before)-actual),'source':SOURCE.name,'donor':DONOR.name},indent=2)+'\n')
