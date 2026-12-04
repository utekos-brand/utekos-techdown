"""Fase 1: lag nøytral MPFB-mannekeng med game_engine-skjelett i en tom scene.

  BLENDER_USER_RESOURCES=.tools/blender-user Blender --background --factory-startup \
    --python docs/reviews/2026-12-02-figur-oppjustert/figur_lag.py -- RÅFIGUR.blend RAPPORT.json gender=0.5 weight=0.2 muscle=0.3

MPFB 2.0.18 er installert i prosjektets egen Blender-konfigurasjon (.tools/, utenfor git).
Egne kroppsmål gir riktig skala bare i en tom scene, derfor to faser.
"""
import bpy
import addon_utils
import bmesh
import json
import sys
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST, REPORT = ARGS[0], ARGS[1]
P = dict(a.split('=') for a in ARGS[2:])
GENDER = float(P.get('gender', 0.5))
Z_C7 = float(P.get('z_c7', 1.685))
Z_ANKLE = float(P.get('z_ankle', 0.20))
WEIGHT = float(P.get('weight', 0.45))

addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402

scene = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
report = {}
coll = bpy.data.collections.new('Figur | nøytral mannekeng')
scene.collection.children.link(coll)
lc = bpy.context.view_layer.layer_collection.children[coll.name]
bpy.context.view_layer.active_layer_collection = lc

macros = {'gender': GENDER, 'age': 0.5, 'muscle': float(P.get('muscle', 0.5)), 'weight': WEIGHT, 'proportions': 0.5, 'height': 0.5,
          'cupsize': 0.0, 'firmness': 0.5, 'race': {'asian': 0.33, 'caucasian': 0.33, 'african': 0.33}}
human = HumanService.create_human(mask_helpers=True, detailed_helpers=False, extra_vertex_groups=True,
                                  feet_on_ground=False, scale=0.1, macro_detail_dict=macros)
rig = HumanService.add_builtin_rig(human, 'game_engine', import_weights=True)
human.name, rig.name = 'Mannekeng', 'Mannekeng | skjelett'
rig.data.name = 'Mannekeng | skjelett'


def activate(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


# 1. Formnøkler fra MPFB bakes inn; hjelpegeometri fjernes.
me = human.data
# MPFB holder grunnmesh i desimeter og skalerer ved evaluering. Les den evaluerte formen
# (formnøkler, uten armatur og maske) i verdenskoordinater og gjør den til ny grunnform.
for m in human.modifiers:
    m.show_viewport = False
bpy.context.view_layer.update()
ev = human.evaluated_get(bpy.context.evaluated_depsgraph_get())
em = ev.to_mesh()
mix = np.array([ev.matrix_world @ v.co for v in em.vertices])
ev.to_mesh_clear()
assert len(mix) == len(me.vertices)
report['mpfb_delta_scale'] = list(human.delta_scale)
human.shape_key_clear()
me.vertices.foreach_set('co', mix.astype(np.float32).ravel())
human.matrix_world.identity()
human.delta_scale = (1, 1, 1)
human.delta_location = (0, 0, 0)
for m in human.modifiers:
    m.show_viewport = True
body_idx = human.vertex_groups['body'].index
bm = bmesh.new()
bm.from_mesh(me)
dl = bm.verts.layers.deform.active
bm.verts.ensure_lookup_table()
drop = [v for v in bm.verts if body_idx not in v[dl] or v[dl][body_idx] < 0.5]
bmesh.ops.delete(bm, geom=drop, context='VERTS')
bm.to_mesh(me)
bm.free()
for m in list(human.modifiers):
    if m.type == 'MASK':
        human.modifiers.remove(m)
report['verts'] = len(me.vertices)


report['bones'] = len(rig.data.bones)
json.dump(report, open(REPORT, 'w'), indent=1, default=float)
bpy.ops.wm.save_as_mainfile(filepath=DEST)
print('FIGUR1_OK')
