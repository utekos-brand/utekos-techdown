"""Append only new upper-body pocket details; preserve all native P3a keys."""
import importlib.util
import json
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
assert Path(bpy.data.filepath) in {ROOT / 'source/techdown.blend', ROOT / 'source/studies/techdown-parkas-p3a.blend'}
print('Before study open:', bpy.data.filepath, 'dirty', bpy.data.is_dirty)
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'source/studies/techdown-parkas-p3a.blend'))
spec = importlib.util.spec_from_file_location('chest_study_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = gs.snapshot()
assert not gs.compare(json.loads((OUT / 'live-p3a-before.json').read_text()), before)
(OUT / 'p3a-before.json').write_text(json.dumps(before))
main = json.loads((OUT / 'main-after.json').read_text())
names = json.loads((OUT / 'construction.json').read_text())['added']
collection = bpy.data.collections['TechDown | product geometry']
parent = bpy.data.objects['Utekos TechDown - Havdyp']
with bpy.data.libraries.load(str(ROOT / 'source/techdown.blend'), link=False) as (source, target):
    assert set(names) <= set(source.objects)
    target.objects = names.copy()
for obj in target.objects:
    # Keep the stored transform channels: world matrices of unlinked appended
    # objects have not been evaluated yet and can still read as identity.
    obj.parent = parent
    collection.objects.link(obj)
    if 'source_assembly' in obj:
        # Reuse the study's exact original assembly data/materials too.
        obj.data = bpy.data.objects[obj['source_assembly']].data
    else:
        wanted = [entry['name'] for entry in main[obj.name]['materials']]
        obj.data.materials.clear()
        for name in wanted:
            obj.data.materials.append(bpy.data.materials[name])
bpy.context.view_layer.update()
after = gs.snapshot()
assert not gs.compare(before, {k: v for k, v in after.items() if k in before})
assert set(after) - set(before) == set(names)
for name in names:
    assert not gs.compare({name: main[name]}, {name: after[name]}), name
(OUT / 'p3a-after.json').write_text(json.dumps(after))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'source/studies/techdown-parkas-p3a.blend'))
print('Study updated with exact same 14 pockets components; 79 existing objects protected.')
