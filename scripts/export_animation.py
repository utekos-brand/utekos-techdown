"""Bake the controlled native P3 timeline into a separate morph/transform GLB.

Runs inside Blender; never writes the authoring source. Mesh keys use evaluated
unit displacements; bevelled curves use sampled poses to retain cross sections.
"""
import hashlib
import json
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare, identity_objects  # noqa: E402
from export_materials import ExportMaterials  # noqa: E402

OUT = Path(sys.argv[sys.argv.index('--') + 1])
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = Path(bpy.data.filepath)
CONFIG = json.loads((ROOT / 'product.json').read_text())
scene = bpy.context.scene
# Oppjustert-studien legger bilde 400–520 etter omstillingen, med mannekeng og skjelett (hud).
figure_study = bool(scene.get('oppjustert_figur'))
# En bevegelsesfil (fase B) har én bevegelse i bildene scene['bevegelse_bilder'] = [første, siste]. Den eksporteres
# som egen GLB med bilde 1..n, og grunnformen tas i første bilde med de animerte formnøklene på null.
motion = scene.get('bevegelse')
if motion:
    first_frame, last_frame = (int(v) for v in scene['bevegelse_bilder'])
    assert figure_study and scene.frame_start == 1 and scene.frame_end == last_frame and 1 < first_frame < last_frame, 'Unexpected motion timeline'
else:
    first_frame = 1
    last_frame = 520 if figure_study else 345 if scene.get('liten_back_length') else 273
    assert scene.frame_start == 1 and scene.frame_end == last_frame, 'Unexpected product timeline'


def out(frame):
    """Bildenummer i GLB-en: produktets tidslinje er uendret, en bevegelse starter i bilde 1."""
    return frame - first_frame + 1


assert 'P3b | aktiv' in bpy.data.objects['Utekos TechDown - Havdyp']
original_frame = scene.frame_current
scene.frame_set(1)
protected = snapshot()
for name, expected in identity_objects(ROOT / 'references/identity-lock.json').items():
    assert hashlib.sha256(json.dumps(protected[name], sort_keys=True).encode()).hexdigest() == expected
objects = [o for o in bpy.data.collections[CONFIG['product_collection']].objects if o.type in {'MESH', 'CURVE'}]
figure = [bpy.data.objects['Mannekeng']] if figure_study else []
objects += figure


def armature_of(obj):
    mods = [m for m in obj.modifiers if m.type == 'ARMATURE']
    assert len(mods) <= 1 and (not mods or mods[-1] == obj.modifiers[-1]), ('Armature must be last', obj.name)
    return mods[0].object if mods else None


rigs = {armature_of(o) for o in objects} - {None}
assert len(rigs) <= 1, 'One skeleton expected'
rig = next(iter(rigs), None)
skinned = {o.name for o in objects if armature_of(o)}
assert not rig or figure_study, 'Skins require the explicit figure study'
bone_basis = {}
# Formene samples i hvilestilling: huden i GLB legger kroppsbevegelsen oppå, som i Blender.
skin_modifiers = [m for o in objects for m in o.modifiers if m.type == 'ARMATURE']
for m in skin_modifiers:
    m.show_viewport = False
bpy.context.view_layer.update()
frames = list(range(first_frame, last_frame + 1))
weights, transforms, curve_poses = {}, {}, {}
pose_frames = {}


def evaluated_mesh(obj):
    deps = bpy.context.evaluated_depsgraph_get()
    return bpy.data.meshes.new_from_object(obj.evaluated_get(deps),
        preserve_all_data_layers=True, depsgraph=deps)


def coords(mesh):
    values = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', values)
    return values


def adaptive_frames(poses):
    """Bound linear interpolation error at every native frame, per vertex."""
    tolerance = CONFIG['animation_review']['pose_interpolation_error_model_units']
    selected = {first_frame,last_frame}
    stack = [(first_frame,last_frame)]
    while stack:
        first,last = stack.pop()
        if last-first <= 1:
            continue
        worst,at = 0.,None
        for frame in range(first+1,last):
            linear = poses[first] + (poses[last]-poses[first])*((frame-first)/(last-first))
            delta = (poses[frame]-linear).reshape(-1,3)
            error = float(np.max(np.linalg.norm(delta,axis=1)))
            if error > worst:
                worst,at = error,frame
        if worst > tolerance:
            selected.add(at)
            stack.extend([(first,at),(at,last)])
    return sorted(selected)


for obj in objects:
    transforms[obj.name] = []
    keys = getattr(obj.data, 'shape_keys', None)
    if keys:
        weights[obj.name] = {k.name: [] for k in list(keys.key_blocks)[1:]}
    if keys and (obj.type == 'CURVE' or any(m.type == 'SOLIDIFY' for m in obj.modifiers)):
        curve_poses[obj.name] = {}
for frame in frames:
    scene.frame_set(frame)
    if rig:
        # Evaluert stilling (med IK) som lokale beinmatriser; kopien får rene nøkler uten begrensninger.
        bone_basis[frame] = {pb.name: rig.convert_space(pose_bone=pb, matrix=pb.matrix, from_space='POSE', to_space='LOCAL')
                             for pb in rig.pose.bones}
    for obj in objects:
        transforms[obj.name].append(obj.matrix_world.copy())
        for name in weights.get(obj.name, {}):
            weights[obj.name][name].append(obj.data.shape_keys.key_blocks[name].value)
        if obj.name in curve_poses:
            mesh = evaluated_mesh(obj)
            curve_poses[obj.name][frame] = coords(mesh)
            bpy.data.meshes.remove(mesh)
scene.frame_set(first_frame)
export_scene = bpy.data.scenes.new('P3c | controlled product animation')
export_scene.render.fps = 24
export_scene.frame_start, export_scene.frame_end = 1, out(last_frame)
materials = ExportMaterials()
copies, details = {}, {}
rig_copy = None
if rig:
    rig_copy = bpy.data.objects.new(rig.name + ' | P3c', rig.data.copy())
    export_scene.collection.objects.link(rig_copy)
    rig_copy.matrix_world = rig.matrix_world.copy()
    bpy.context.window.scene = export_scene      # kopien får en stilling først når scenen evalueres
    bpy.context.view_layer.update()
    for pb in rig_copy.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        previous = None
        for frame in frames:
            location, rotation, scale = bone_basis[frame][pb.name].decompose()
            if previous and previous.dot(rotation) < 0:
                rotation.negate()
            previous = rotation.copy()
            pb.location, pb.rotation_quaternion, pb.scale = location, rotation, scale
            for path in ['location', 'rotation_quaternion', 'scale']:
                pb.keyframe_insert(data_path=path, frame=out(frame))
    bpy.context.window.scene = scene


def motion_basis_mesh(obj):
    """Grunnform for en bevegelse: første bilde, med formnøklene som endres i bevegelsen satt til null."""
    keys = obj.data.shape_keys
    animated = {name for name, values in weights.get(obj.name, {}).items() if max(values) != min(values)}
    if not (motion and animated and obj.name not in curve_poses):
        return evaluated_mesh(obj)
    muted = [(fc, fc.mute) for fc in keys.animation_data.drivers] if keys.animation_data else []
    saved = {name: keys.key_blocks[name].value for name in animated}
    for fc, _ in muted:
        fc.mute = True
    for name in animated:
        keys.key_blocks[name].value = 0
    bpy.context.view_layer.update()
    mesh = evaluated_mesh(obj)
    for name, value in saved.items():
        keys.key_blocks[name].value = value
    for fc, value in muted:
        fc.mute = value
    bpy.context.view_layer.update()
    return mesh


for obj in objects:
    mesh = motion_basis_mesh(obj)
    mesh.materials.clear()
    for mat in obj.data.materials:
        mesh.materials.append(materials.copy(mat))
    copy = bpy.data.objects.new(obj.name + ' | P3c', mesh)
    export_scene.collection.objects.link(copy)
    copy.matrix_world = transforms[obj.name][0]
    copy['source_object'] = obj.name
    # Blender-importøren flytter animerte hudmasker til et nytt objekt; navnet følger da maskedataene.
    mesh['source_object'] = obj.name
    if obj in figure:
        copy['figure'] = True
    if obj.name in skinned:
        names = [g.name for g in obj.vertex_groups]
        assert [g.name for g in copy.vertex_groups] == names, ('Vertex groups not carried to export mesh', obj.name)
        # glTF: en hudmaske er en rotnode; foreldretransformasjoner virker ikke på den.
        armature = copy.modifiers.new('Armature', 'ARMATURE')
        armature.object = rig_copy
    if scene.get('liten_back_length') and obj.name == '01 | continuous quilted body':
        copy['back_length_profile'] = 'Liten'
    copies[obj.name] = copy
    # Constant shapes are already present in the evaluated export mesh.
    animated = {name: values for name, values in weights.get(obj.name, {}).items() if max(values) != min(values)}
    if animated:
        basis = copy.shape_key_add(name='Basis')
        basis_coords = coords(mesh)
        if obj.name in curve_poses:
            curve_frames = adaptive_frames(curve_poses[obj.name])
            pose_frames[obj.name] = curve_frames
            unique = {basis_coords.tobytes(): None}
            frame_targets = {}
            targets = []
            for frame in curve_frames:
                pose = curve_poses[obj.name][frame]
                assert len(pose) == len(basis_coords), ('Curve topology changed', obj.name, frame)
                digest = pose.tobytes()
                if digest not in unique:
                    key = copy.shape_key_add(name=f'Pose {frame}')
                    key.data.foreach_set('co', pose)
                    unique[digest] = len(targets)
                    targets.append(key)
                frame_targets[frame] = unique[digest]
            for index, key in enumerate(targets):
                for frame in curve_frames:
                    key.value = float(frame_targets[frame] == index)
                    key.keyframe_insert(data_path='value', frame=out(frame))
                key.value = 0
        else:
            keys = obj.data.shape_keys
            muted = [(fc, fc.mute) for fc in keys.animation_data.drivers] if keys.animation_data else []
            saved = {key.name: key.value for key in list(keys.key_blocks)[1:]}
            for fc, _ in muted:
                fc.mute = True
            for key in list(keys.key_blocks)[1:]:
                key.value = 0
            bpy.context.view_layer.update()
            baseline_mesh = evaluated_mesh(obj)
            baseline = coords(baseline_mesh)
            bpy.data.meshes.remove(baseline_mesh)
            for name, values in animated.items():
                source_key = keys.key_blocks[name]
                source_key.value = 1
                bpy.context.view_layer.update()
                unit = evaluated_mesh(obj)
                displacement = coords(unit) - baseline
                bpy.data.meshes.remove(unit)
                target = copy.shape_key_add(name=name)
                target.data.foreach_set('co', basis_coords + displacement)
                for frame, value in zip(frames, values):
                    target.value = value
                    target.keyframe_insert(data_path='value', frame=out(frame))
                target.value = 0
                source_key.value = 0
            for name, value in saved.items():
                keys.key_blocks[name].value = value
            for fc, value in muted:
                fc.mute = value
            bpy.context.view_layer.update()
        # Blender 5 actions use layered slots. Read their actual channel bags.
        action = copy.data.shape_keys.animation_data.action
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for key in fc.keyframe_points:
                            key.interpolation = 'LINEAR'
    matrices = transforms[obj.name]
    moving = any(np.max(np.abs(np.array(m) - np.array(matrices[0]))) > 1e-7 for m in matrices)
    assert not (moving and obj.name in skinned), ('Skinned object has transform animation', obj.name)
    if moving:
        copy.rotation_mode = 'QUATERNION'
        previous = None
        for frame, matrix in zip(frames, matrices):
            location, rotation, scale = matrix.decompose()
            if previous and previous.dot(rotation) < 0:
                rotation.negate()
            previous = rotation.copy()
            copy.location, copy.rotation_quaternion, copy.scale = location, rotation, scale
            for path in ['location', 'rotation_quaternion', 'scale']:
                copy.keyframe_insert(data_path=path, frame=out(frame))
    details[obj.name] = {'morph_targets': len(copy.data.shape_keys.key_blocks)-1 if copy.data.shape_keys else 0,
                        'transform_animation': moving, 'skinned': obj.name in skinned, 'vertices': len(mesh.vertices)}
    print(obj.name, details[obj.name], flush=True)
for m in skin_modifiers:
    m.show_viewport = True
scene.frame_set(1)
assert not compare(protected, snapshot()), 'Source product changed during bake'
bpy.context.window.scene = export_scene
export_scene.frame_set(1)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = next(iter(export_scene.objects))
bpy.ops.export_scene.gltf(filepath=str(OUT/'techdown.glb'), export_format='GLB',
    use_selection=True, use_active_scene=True, export_apply=False, export_yup=True,
    export_extras=True, export_tangents=True, export_animations=True,
    export_animation_mode='ACTIVE_ACTIONS', export_frame_range=True,
    export_force_sampling=True, export_morph=True, export_morph_normal=True,
    export_morph_tangent=False, export_try_sparse_sk=False,
    export_skins=bool(rig), export_influence_nb=4, export_all_influences=False,
    export_cameras=False, export_lights=False)
bpy.context.window.scene = scene
scene.frame_set(1)
assert not compare(protected, snapshot())
for obj in list(export_scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
bpy.data.scenes.remove(export_scene)
materials.clear()
scene.frame_set(original_frame)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'techdown.blend'), compress=True)
(OUT/'animation-export.json').write_text(json.dumps({'source': str(SOURCE.relative_to(ROOT)),
    'source_sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    'source_protected': True, 'frames': [1,out(last_frame)], 'fps': 24,
    **({'motion': motion, 'source_frames': [first_frame, last_frame], 'floor_z': float(scene['gulv_z']),
        'steps': [[out(f), label] for f, label in json.loads(scene.get('bevegelse_steg', '[]'))]} if motion else {}),
    'adaptive_pose_frames': pose_frames,
    'adaptive_vertex_tolerance': CONFIG['animation_review']['pose_interpolation_error_model_units'], 'objects': details,
    'skeleton': {'source': rig.name, 'bones': len(rig.data.bones), 'skinned_objects': sorted(skinned)} if rig else None,
    'figure': [o.name for o in figure],
    'profile': ('P3c morph targets, rigid transforms and one baked skeleton (skins, max 4 influences)' if rig else
                'P3c morph targets and rigid transforms; no skins')
               + '; no studio, camera or source mutation.'}, indent=2)+'\n')
