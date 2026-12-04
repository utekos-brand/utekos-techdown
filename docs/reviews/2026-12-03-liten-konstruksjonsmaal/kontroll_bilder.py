import bpy, bmesh, json, sys, numpy as np
out = sys.argv[sys.argv.index('--')+1]
dg = bpy.context.evaluated_depsgraph_get()
bpy.context.scene.frame_set(1)
def wpts(o):
    e = o.evaluated_get(dg); m = e.to_mesh()
    a = np.array([e.matrix_world @ v.co for v in m.vertices]); return a, m, e
res = {}
for o in bpy.data.objects:
    if 'cuff with thumb opening' in o.name and o.type == 'MESH':
        m = o.data; e = None
        a = np.array([o.matrix_world @ v.co for v in m.vertices])
        bm = bmesh.new(); bm.from_mesh(m)
        bm.verts.ensure_lookup_table()
        be = [ed for ed in bm.edges if len(ed.link_faces) == 1]
        # boundary loops
        adj = {}
        for ed in be:
            i, j = ed.verts[0].index, ed.verts[1].index
            adj.setdefault(i, []).append(j); adj.setdefault(j, []).append(i)
        seen = set(); loops = []
        for s in adj:
            if s in seen: continue
            st = [s]; comp = []
            while st:
                v = st.pop()
                if v in seen: continue
                seen.add(v); comp.append(v); st.extend(adj[v])
            loops.append(comp)
        # cuff axis by PCA of all verts
        c = a.mean(0); U, S, Vt = np.linalg.svd(a - c, full_matrices=False)
        ax = Vt[0]
        if ax[2] > 0: ax = -ax   # point toward hand (down)
        t = (a - c) @ ax
        info = []
        for comp in loops:
            p = a[comp]; tc = (p - c) @ ax
            info.append({'n': len(comp), 't_min': float(tc.min()), 't_max': float(tc.max()), 'centre': p.mean(0).round(4).tolist()})
        info.sort(key=lambda d: d['n'])
        hole = info[0]
        comp = min(loops, key=len); p = a[comp]
        pc = p.mean(0); _, s2, v2 = np.linalg.svd(p - pc, full_matrices=False)
        long_axis = v2[0]
        ang = float(np.degrees(np.arccos(min(1.0, abs(long_axis @ ax)))))
        res[o.name] = {
            'cuff_axis': ax.round(3).tolist(), 'cuff_len_along_axis_cm': float((t.max()-t.min())*100),
            'loops': info,
            'hole_long_axis_vs_sleeve_axis_deg': ang,
            'hole_len_cm': float(np.ptp((p-pc)@long_axis)*100),
            'hole_from_free_edge_cm': float((t.max()-hole['t_max'])*100),
            'hole_from_sleeve_end_cm': float((hole['t_min']-t.min())*100),
            'hole_centre_xyz': pc.round(4).tolist(), 'cuff_centre_xyz': c.round(4).tolist(),
        }
        bm.free()
# zip separation near the top
o = bpy.data.objects.get('06 | zipper teeth')
a, m, e = wpts(o)
ztop = a[:,2].max(); rows = []
for d in (0.0, 0.02, 0.04, 0.06, 0.08, 0.10, 0.12, 0.15, 0.20, 0.25, 0.30, 0.40, 0.50, 0.60):
    z = ztop - d; sel = a[np.abs(a[:,2]-z) < 0.006]
    L = sel[sel[:,0] < 0]; R = sel[sel[:,0] > 0]
    if len(L) and len(R):
        rows.append({'below_top_cm': d*100, 'z': round(float(z),3), 'chord_cm': round(float(R[:,0].mean()-L[:,0].mean())*100,1)})
res['zip_top_z'] = float(ztop); res['zip_separation_from_top'] = rows
e.to_mesh_clear()
# hood outer width profile
h = [o for o in bpy.data.objects if o.type=='MESH' and 'hood' in o.name.lower()]
res['hood_objects'] = {}
allp = []
for o in h:
    a, m, e = wpts(o); allp.append(a); res['hood_objects'][o.name] = [round(float(a[:,2].min()),3), round(float(a[:,2].max()),3)]; e.to_mesh_clear()
P = np.vstack(allp); prof = []
for z in np.arange(1.80, 2.08, 0.03):
    s = P[np.abs(P[:,2]-z) < 0.008]
    if len(s): prof.append({'z': round(float(z),2), 'outer_width_cm': round(float(np.ptp(s[:,0]))*100,1), 'front_y': round(float(s[:,1].min()),3)})
res['hood_width_profile'] = prof
json.dump(res, open(out,'w'), indent=1, ensure_ascii=False)
