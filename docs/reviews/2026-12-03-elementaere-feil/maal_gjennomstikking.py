"""Radiell gjennomstikking: mannekengens ytterste radius mot plaggets innerste radius per (vinkel, høyde)."""
import bpy
import sys
import json
import math
import numpy as np
a = sys.argv[sys.argv.index('--')+1:]
out = a[0]; frames = [int(x) for x in a[1].split(',')]
sc = bpy.context.scene
NT, DZ, Z0, Z1 = 48, 0.015, 0.20, 1.66
NZ = int((Z1-Z0)/DZ)
GARMENT = ('01 |', 'Hem lining', '10 | rear pocket | unquilted', '05 |')
fig = bpy.data.objects['Mannekeng']
gi = {g.index: g.name for g in fig.vertex_groups}
BN = {b.name for b in bpy.data.objects['Mannekeng | skjelett'].data.bones}
dom = []
for v in fig.data.vertices:
    ws = [(gi[g.group], g.weight) for g in v.groups if gi[g.group] in BN]
    dom.append(max(ws, key=lambda x: x[1])[0] if ws else 'pelvis')
core = np.array([not any(k in d for k in ('arm','hand','thumb','index','middle','ring','pinky','clavicle','head','foot','ball')) for d in dom])
def pts(o, dg):
    e = o.evaluated_get(dg); m = e.to_mesh()
    A = np.empty(len(m.vertices)*3, dtype=np.float32); m.vertices.foreach_get('co', A); e.to_mesh_clear()
    A = A.reshape(-1,3).astype(float); M = np.array(e.matrix_world)
    return A @ M[:3,:3].T + M[:3,3]
def cells(P):
    th = np.arctan2(P[:,0], -P[:,1]); j = np.floor((th+math.pi)/(2*math.pi)*NT).astype(int) % NT
    i = np.floor((P[:,2]-Z0)/DZ).astype(int); ok = (i>=0)&(i<NZ)
    return j[ok], i[ok], np.hypot(P[ok,0], P[ok,1])
rep = {}
for f in frames:
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    G = np.full((NT,NZ), np.inf)
    for o in bpy.data.collections['TechDown | product geometry'].objects:
        if o.type=='MESH' and o.name.startswith(GARMENT):
            j,i,r = cells(pts(o,dg)); np.minimum.at(G,(j,i),r)
    F = pts(fig,dg)[core]; j,i,r = cells(F)
    Mx = np.zeros((NT,NZ)); np.maximum.at(Mx,(j,i),r)
    pen = np.where(np.isfinite(G)&(Mx>0), Mx-G, -np.inf)
    # per høydebånd: største gjennomstikking (cm) og andel vinkelceller med gjennomstikking
    bands = {}
    for z0 in np.arange(0.2,1.65,0.1):
        s = slice(int((z0-Z0)/DZ), int((z0+0.1-Z0)/DZ))
        p = pen[:,s]; val = p[np.isfinite(p)]
        if len(val): bands[f'{z0:.1f}'] = [round(float(val.max()*100),1), round(float((val>0).mean()),2)]
    rep[f] = bands
    print('PEN', f, ' '.join(f"{k}:{v[0]}/{v[1]}" for k,v in bands.items()))
json.dump(rep, open(out,'w'))
