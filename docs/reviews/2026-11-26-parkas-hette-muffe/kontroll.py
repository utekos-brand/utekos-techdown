"""Evaluate attachment, clearance and zipper-edge motion on every authored frame."""
import json
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

HERE=Path(__file__).resolve().parent
scene=bpy.context.scene
product=bpy.data.collections['TechDown | product geometry']
panel=product.objects['05 | insulated hand muff']
teeth=product.objects['06 | zipper teeth']
sides=(-1,1)
lips={s:product.objects[f'Muff side opening {s}'] for s in sides}
tapes={s:product.objects[f'06 | V zipper tape {s}'] for s in sides}

def evaluated(obj):
    data=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    a=np.empty((len(data.vertices),3),dtype=np.float32)
    data.vertices.foreach_get('co',a.ravel())
    assert obj.matrix_world.is_identity
    return a

def nearest(src,dst):
    t=KDTree(len(dst))
    for i,p in enumerate(dst): t.insert(p,i)
    t.balance()
    return np.array([t.find(p)[1] for p in src])

def tree(obj):
    return BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())

scene.frame_set(1)
base=evaluated(panel)
matches={}
for s in sides:
    lip=evaluated(lips[s])
    # Each of 29 longitudinal rings has a seam vertex shared spatially
    # with the outer panel. The five intermediate vertices form the facing.
    sew=np.r_[0,np.arange(1,len(lip)-1,6),len(lip)-1]
    ix=nearest(lip[sew],base)
    assert np.linalg.norm(lip[sew]-base[ix],axis=1).max()<1e-6
    t=tapes[s]
    rest=evaluated(t)
    opened=np.array([tuple(p.co) for p in t.data.shape_keys.key_blocks['P3b | glidelås åpning 16/16'].data])
    moving=np.flatnonzero(np.linalg.norm(opened-rest,axis=1)>1e-6)
    anchor=moving[nearest(lip,rest[moving])]
    matches[s]=(lip,sew,ix,anchor,np.linalg.norm(lip-rest[anchor],axis=1))
report=[]
for frame in range(1,274):
    scene.frame_set(frame)
    pb=evaluated(panel)
    panel_tree=tree(panel)
    tooth_tree=tree(teeth)
    for s in sides:
        lip=evaluated(lips[s]); tape=evaluated(tapes[s])
        initial,sew,ix,anchor,rest_gap=matches[s]
        distance=np.linalg.norm(lip-tape[anchor],axis=1)
        lip_tree=tree(lips[s]); tape_tree=tree(tapes[s])
        hits=sum(len(surface.overlap(other)) for surface in (lip_tree,panel_tree)
                 for other in (tape_tree,tooth_tree))
        report.append({'frame':frame,'side':s,'intersections':hits,
            'seam_gap':float(np.linalg.norm(lip[sew]-pb[ix],axis=1).max()),
            'zip_gap_change':float(abs(distance-rest_gap).max()),
            'lip_travel':float(np.linalg.norm(lip-initial,axis=1).max())})
summary={k:max(row[k] for row in report) for k in ['seam_gap','zip_gap_change','lip_travel']}
summary.update(frames=273,edges_per_side=len(matches[1][1]),
    intersections=sum(r['intersections'] for r in report),
    last_frame_displacement=max(row['lip_travel'] for row in report[-2:]))
(HERE/'kontroll.json').write_text(json.dumps({'summary':summary,'samples':report},indent=2)+'\n')
print(summary,flush=True)
assert summary['intersections']==0 and summary['seam_gap']<.00001
assert summary['last_frame_displacement']<.00001 and summary['lip_travel']>.01
