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
from garment_state import snapshot, compare  # noqa: E402
from export_materials import ExportMaterials  # noqa: E402

OUT = Path(sys.argv[sys.argv.index('--') + 1])
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = Path(bpy.data.filepath)
CONFIG = json.loads((ROOT / 'product.json').read_text())
scene = bpy.context.scene
last_frame = 345 if scene.get('liten_back_length') else 273
assert scene.frame_start == 1 and scene.frame_end == last_frame, 'Unexpected product timeline'
assert 'P3b | aktiv' in bpy.data.objects['Utekos TechDown - Havdyp']
original_frame = scene.frame_current
scene.frame_set(1)
protected = snapshot()
for name, expected in json.loads((ROOT / 'references/identity-lock.json').read_text())['objects'].items():
    assert hashlib.sha256(json.dumps(protected[name], sort_keys=True).encode()).hexdigest() == expected
objects = [o for o in bpy.data.collections[CONFIG['product_collection']].objects if o.type in {'MESH', 'CURVE'}]
frames = list(range(1, last_frame + 1))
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
    selected = {1,last_frame}
    stack = [(1,last_frame)]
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
    for obj in objects:
        transforms[obj.name].append(obj.matrix_world.copy())
        for name in weights.get(obj.name, {}):
            weights[obj.name][name].append(obj.data.shape_keys.key_blocks[name].value)
        if obj.name in curve_poses:
            mesh = evaluated_mesh(obj)
            curve_poses[obj.name][frame] = coords(mesh)
            bpy.data.meshes.remove(mesh)
scene.frame_set(1)
export_scene = bpy.data.scenes.new('P3c | controlled product animation')
export_scene.render.fps = 24
export_scene.frame_start, export_scene.frame_end = 1, last_frame
materials = ExportMaterials()
copies, details = {}, {}
for obj in objects:
    mesh = evaluated_mesh(obj)
    mesh.materials.clear()
    for mat in obj.data.materials:
        mesh.materials.append(materials.copy(mat))
    copy = bpy.data.objects.new(obj.name + ' | P3c', mesh)
    export_scene.collection.objects.link(copy)
    copy.matrix_world = transforms[obj.name][0]
    copy['source_object'] = obj.name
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
                    key.keyframe_insert(data_path='value', frame=frame)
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
                    target.keyframe_insert(data_path='value', frame=frame)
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
                copy.keyframe_insert(data_path=path, frame=frame)
    details[obj.name] = {'morph_targets': len(copy.data.shape_keys.key_blocks)-1 if copy.data.shape_keys else 0,
                        'transform_animation': moving, 'vertices': len(mesh.vertices)}
    print(obj.name, details[obj.name], flush=True)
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
    'source_protected': True, 'frames': [1,last_frame], 'fps': 24,
    'adaptive_pose_frames': pose_frames,
    'adaptive_vertex_tolerance': CONFIG['animation_review']['pose_interpolation_error_model_units'], 'objects': details,
    'profile': 'P3c morph targets and rigid transforms; no skins, studio, camera or source mutation.'}, indent=2)+'\n')
