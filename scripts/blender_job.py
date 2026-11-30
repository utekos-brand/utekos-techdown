"""Run inside Blender: inspect, export, reimport verification, or product renders."""
import hashlib
import json
from pathlib import Path
import sys

import bpy
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import snapshot, compare  # noqa: E402
from fidelity_render import configure, badge_view, render_views  # noqa: E402
from export_materials import ExportMaterials  # noqa: E402

CONFIG = json.loads((ROOT / "product.json").read_text())
ACTION, OUTPUT = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(OUTPUT)
SOURCE_FILE = Path(bpy.data.filepath)


def write(name, value):
    (OUT / name).write_text(json.dumps(value, indent=2) + "\n")


def product():
    collection = bpy.data.collections.get(CONFIG["product_collection"])
    if not collection:
        raise RuntimeError("Missing TechDown product collection")
    if not collection.objects:
        raise RuntimeError("Empty product collection")
    return collection


def metrics(objects):
    deps = bpy.context.evaluated_depsgraph_get()
    low, high = [float("inf")]*3, [float("-inf")]*3
    points, triangles, degenerate = 0, 0, 0
    count = 0
    for obj in objects:
        if obj.type not in {"MESH", "CURVE"}: continue
        evaluated = obj.evaluated_get(deps)
        mesh = bpy.data.meshes.new_from_object(evaluated, depsgraph=deps)
        try:
            count += 1
            mesh.calc_loop_triangles()
            triangles += len(mesh.loop_triangles)
            degenerate += sum(t.area < 1e-14 for t in mesh.loop_triangles)
            for vertex in mesh.vertices:
                point = obj.matrix_world @ vertex.co
                points += 1
                for axis in range(3):
                    low[axis] = min(low[axis], point[axis])
                    high[axis] = max(high[axis], point[axis])
        finally:
            bpy.data.meshes.remove(mesh)
    if not points: raise RuntimeError("No renderable product geometry")
    return {"objects": count, "triangles": triangles, "degenerate_triangles": degenerate,
            "min": low, "max": high}


def image_check():
    missing = []
    for obj in product().objects:
        if obj.type not in {"MESH", "CURVE"}: continue
        for mat in obj.data.materials:
            if mat and mat.node_tree:
                for node in mat.node_tree.nodes:
                    if node.type != "TEX_IMAGE": continue
                    im = node.image
                    if not im or len(im.pixels) == 0:
                        missing.append(f"{obj.name}: {mat.name}: {node.name}")
    if missing: raise RuntimeError("Missing product texture data: " + ", ".join(missing))


def assert_metrics(data):
    if data["triangles"] > CONFIG["limits"]["triangles"]:
        raise RuntimeError("Triangle budget exceeded")
    if data["degenerate_triangles"]:
        raise RuntimeError("Degenerate triangles in product")


def inspect():
    image_check()
    identity = json.loads((ROOT / 'references/identity-lock.json').read_text())
    state = snapshot()
    for name, expected in identity['objects'].items():
        actual = hashlib.sha256(json.dumps(state.get(name), sort_keys=True).encode()).hexdigest()
        if actual != expected:
            raise RuntimeError('Protected original arm identity changed: ' + name)
    data = metrics(product().objects)
    assert_metrics(data)
    write("native-inspection.json", {"blender": bpy.app.version_string, "source": str(SOURCE_FILE),
          "metrics": data, "objects": sorted(o.name for o in product().objects),
          "texture_data": "PASS", "original_arm_identity": "PASS",
          "unit_limitation": CONFIG["units"]})
    return data


def export():
    before = inspect()
    protected = snapshot()
    source_scene = bpy.context.scene
    deps = bpy.context.evaluated_depsgraph_get()
    scene = bpy.data.scenes.new("TechDown web export")
    materials = ExportMaterials()

    for obj in product().objects:
        if obj.type not in {"MESH", "CURVE"}: continue
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps),
                   preserve_all_data_layers=True, depsgraph=deps)
        mesh.materials.clear()
        for mat in obj.data.materials:
            mesh.materials.append(materials.copy(mat))
        copy = bpy.data.objects.new(obj.name, mesh)
        scene.collection.objects.link(copy)
        copy.matrix_world = obj.matrix_world.copy()
        copy["source_object"] = obj.name
    bpy.context.window.scene = scene
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = next(iter(scene.objects))
    bpy.ops.export_scene.gltf(filepath=str(OUT / "techdown.glb"), export_format="GLB",
        use_selection=True, use_active_scene=True, export_apply=True, export_yup=True,
        export_extras=True, export_tangents=True, export_animations=False,
        export_cameras=False, export_lights=False)
    bpy.context.window.scene = source_scene
    changed = compare(protected, snapshot())
    if changed: raise RuntimeError("Export modified source objects: " + str(changed))
    # A delivery copy is saved after discarding temporary objects and image copies.
    for obj in list(scene.objects): bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.scenes.remove(scene)
    materials.clear()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "techdown.blend"), compress=True)
    write("export-validation.json", {"source_sha256": hashlib.sha256(SOURCE_FILE.read_bytes()).hexdigest(),
          "metrics": before, "source_objects_unchanged": True})
    write("source-state.json", protected)


def verify():
    before = inspect()
    native = snapshot()
    # Reopen the native delivery, independently checking persistence and packed textures.
    bpy.ops.wm.open_mainfile(filepath=str(OUT / "techdown.blend"), load_ui=False, use_scripts=False)
    native_changes = compare(native, snapshot())
    if native_changes: raise RuntimeError("Native delivery differs: " + str(native_changes))
    image_check()
    imported = bpy.data.scenes.new("TechDown GLB verification")
    bpy.context.window.scene = imported
    bpy.ops.import_scene.gltf(filepath=str(OUT / "techdown.glb"))
    after = metrics(bpy.context.scene.objects)
    assert_metrics(after)
    error = max(abs(a-b) for key in ["min", "max"] for a,b in zip(before[key], after[key]))
    if before["triangles"] != after["triangles"] or before["objects"] != after["objects"]:
        raise RuntimeError("GLB geometry counts differ from native product")
    if error > CONFIG["limits"]["bounds_error_m"]:
        raise RuntimeError(f"GLB bounds error: {error}")
    write("reimport-validation.json", {"native_reopen": "PASS", "before": before,
          "reimport": after, "max_bounds_error_m": error})


def render():
    inspect()
    scene = bpy.context.scene
    camera_data = bpy.data.cameras.new("Project review")
    camera = bpy.data.objects.new("Project review", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera_data.type = "ORTHO"
    camera_data.clip_start = .001
    configure(scene)
    logo = bpy.data.objects['07 | original SVG logo decal']
    views = [
        ("front", (1.5,-3.5,1.55), (0,0,1.05), 2.36, (3200,4000)),
        ("back", (0,6,1.05), (0,0,1.06), 2.36, (1600,2000)),
        ("shoulder", (.62,-.45,1.98), (.18,-.005,1.58), .29, (1200,1200)),
        ("pocket", (0,1.5,.23), (0,.09,.23), .53, (1200,1200)),
        badge_view(logo),
    ]
    protected = snapshot()
    render_views(scene, camera, views, OUT, 'review', logo)
    if compare(protected, snapshot()):
        raise RuntimeError('Presentation render changed protected product data')


{"inspect": inspect, "export": export, "verify": verify, "render": render}[ACTION]()
