"""Kontroll av gangen i bevegelsesfilen (kjøres i Blender, endrer ikke filen).

  Blender --background --factory-startup --disable-autoexec FIL.blend --python kontroll_gange.py -- RAPPORT.json

- Standfoten sklir ikke: en fot med sålen innen 5 mm fra gulvet i to bilder på rad flytter seg < 2 mm vannrett.
- Ingenting går gjennom gulvet: laveste punkt på figur og plagg i hvert bilde 400–611.
- Nederkantens høyde over sålene (gulvet) etter løftet og under gangen.
"""
import json
import sys

import bpy
import numpy as np

OUT = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
first, last = (int(v) for v in scene['bevegelse_bilder'])
floor = float(scene['gulv_z'])
fig = bpy.data.objects['Mannekeng']
body = bpy.data.objects['01 | continuous quilted body']
meshes = [o for o in scene.objects if o.type == 'MESH' and o.visible_get() and not o.hide_render]
gi = {g.index: g.name for g in fig.vertex_groups}
foot = {s: np.array([v.index for v in fig.data.vertices
                     if any(gi[g.group] in (f'foot_{s}', f'ball_{s}') and g.weight > .5 for g in v.groups)]) for s in 'lr'}


def world(o, dg):
    e = o.evaluated_get(dg); m = e.to_mesh()
    co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co)
    M = np.array(e.matrix_world); e.to_mesh_clear()
    return co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]


prev, slip, lowest, hem = {}, {'l': 0.0, 'r': 0.0}, [], {}
for f in range(first, last + 1):
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    F = world(fig, dg)
    low = min(float(F[:, 2].min()), min(float(world(o, dg)[:, 2].min()) for o in meshes if o is not fig))
    lowest.append((f, round((low - floor) * 1000, 2)))
    Bw = world(body, dg)
    hem[f] = round((float(Bw[:, 2].min()) - floor) * 100, 1)
    for s in 'lr':
        P = F[foot[s]]
        planted = float(P[:, 2].min()) - floor < 0.005
        if planted and s in prev:
            slip[s] = max(slip[s], float(np.abs(P[:, :2] - prev[s]).max()) * 1000)
        prev[s] = P[:, :2].copy() if planted else None
        if prev[s] is None:
            del prev[s]
worst = min(lowest, key=lambda x: x[1])
report = {'blend': bpy.data.filepath, 'floor_z': floor, 'frames': [first, last],
          'stance_foot_max_slip_mm': {s: round(v, 2) for s, v in slip.items()},
          'lowest_point_above_floor_mm': {'worst_frame': worst[0], 'mm': worst[1]},
          'hem_above_floor_cm': {str(f): hem[f] for f in (first, 520, 533, 548, 563, 578, 593, last) if f in hem},
          'requirement': 'slip < 2 mm per frame; nothing below the floor (> -1 mm)'}
json.dump(report, open(OUT, 'w'), indent=1, ensure_ascii=False)
print('GANGE_OK', json.dumps(report, ensure_ascii=False))
