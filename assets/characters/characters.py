"""Build two independent poseable, clothed character collections from the Web GLBs."""
from pathlib import Path
import sys
import math

import bpy
from mathutils import Vector

ROOT = Path(__file__).parent
OUT = Path(sys.argv[-1]).resolve()
assert OUT.name == "Utekos-karakterer.blend"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"


def blend(value, low, high):
    t = max(0, min(1, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def character(name, height, offset):
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    coll.asset_mark()
    coll.asset_data.description = name + " | Utekos 01 | grunnrigg i meter"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.import_scene.gltf(filepath=str(ROOT / (name + ".glb")))
    parts = [m for m in bpy.context.selected_objects if m.type == "MESH"]
    assert len(parts) == 7
    rig = bpy.data.objects.new(name + ".Rig", bpy.data.armatures.new(name))
    coll.objects.link(rig)
    rig.show_in_front = False
    rig.data.display_type = "STICK"
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bones = rig.data.edit_bones

    def bone(key, a, b, parent=None):
        ob = bones.new(key)
        ob.head, ob.tail = Vector(a) * height, Vector(b) * height
        if parent:
            ob.parent = bones[parent]

    bone("Root", (0, 0, 0), (0, 0, .08))
    bone("Hips", (0, 0, .46), (0, 0, .57), "Root")
    bone("Spine", (0, 0, .57), (0, 0, .7), "Hips")
    bone("Chest", (0, 0, .7), (0, 0, .82), "Spine")
    bone("Neck", (0, 0, .82), (0, 0, .89), "Chest")
    bone("Head", (0, 0, .89), (0, 0, .99), "Neck")
    for side, s in [(".L", 1), (".R", -1)]:
        shoulder = (.106*s, 0, .79)
        elbow = (.141*s, 0, .633)
        wrist = (.157*s, -.05, .495)
        hip, knee, ankle = (.059*s, 0, .48), (.083*s, -.022, .258), (.104*s, 0, .06)
        bone("Arm"+side, shoulder, elbow, "Chest")
        bone("Forearm"+side, elbow, wrist, "Arm"+side)
        bone("Hand"+side, wrist, (.162*s, -.09, .422), "Forearm"+side)
        bone("Thigh"+side, hip, knee, "Hips")
        bone("Shin"+side, knee, ankle, "Thigh"+side)
        bone("Foot"+side, ankle, (.105*s, -.094, .022), "Shin"+side)
    bpy.ops.object.mode_set(mode="OBJECT")
    for mesh in parts:
        part = mesh.name.split(".")[0]
        mesh.name = name + "." + part
        for owner in list(mesh.users_collection):
            owner.objects.unlink(mesh)
        coll.objects.link(mesh)
        groups = {b.name: mesh.vertex_groups.new(name=b.name) for b in rig.data.bones}
        for v in mesh.data.vertices:
            x, y, z = mesh.matrix_world @ v.co / height
            side = ".L" if x > 0 else ".R"
            a = abs(x)
            if part in {"Hair", "Eyes", "Brow"}:
                weights = {"Head": 1}
            elif part == "Skin":
                h = blend(z, .85, .896)
                weights = {"Head": h, "Neck": 1-h}
            elif part == "Boots":
                t = blend(z, .039, .088)
                weights = {"Foot"+side: 1-t, "Shin"+side: t}
            elif part == "Hands" and z < .51:
                t = blend(z, .47, .51)
                weights = {"Hand"+side: 1-t, "Forearm"+side: t}
            else:
                leg = 1-blend(z, .408, .507)
                arm = blend(a, .091, .136) * blend(z, .398, .47) * (1-blend(z, .77, .846))
                leg *= 1-arm
                trunk = 1-leg-arm
                upper = blend(z, .602, .663)
                wrist = 1-blend(z, .47, .51)
                thigh = blend(z, .21, .29)
                spine, chest = blend(z, .525, .62), blend(z, .65, .76)
                weights = {"Hips": trunk*(1-spine), "Spine": trunk*(spine-chest),
                           "Chest": trunk*chest, "Arm"+side: arm*upper,
                           "Hand"+side: arm*wrist, "Forearm"+side: arm*(1-upper-wrist),
                           "Thigh"+side: leg*thigh, "Shin"+side: leg*(1-thigh)}
            assert abs(sum(weights.values())-1) < .0001
            for key, weight in weights.items():
                if weight > 0:
                    groups[key].add([v.index], weight, "REPLACE")
        mesh.parent = rig
        mod = mesh.modifiers.new("Pose", "ARMATURE")
        mod.object = rig
        mod.use_deform_preserve_volume = True
    rig.location.x = offset
    rig.rotation_euler.z = -.12 if offset < 0 else .12
    print(name, len(parts), "meshes", len(rig.data.bones), "bones")


character("Eira", 1.68, -.43)
character("Ask", 1.82, .43)
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT))
bpy.ops.wm.open_mainfile(filepath=str(OUT))
assert all(i.packed_file for i in bpy.data.images if i.source == "FILE")
for name in ["Eira", "Ask"]:
    rig = bpy.data.objects[name+".Rig"]
    assert len(rig.data.bones) == 18
    head = rig.pose.bones["Head"]
    head.rotation_mode = "XYZ"
    head.rotation_euler.y = math.radians(18)
    bpy.context.view_layer.update()
    eye = bpy.data.objects[name+".Eyes"]
    moved = eye.evaluated_get(bpy.context.evaluated_depsgraph_get())
    assert (moved.data.vertices[0].co - eye.data.vertices[0].co).length > .001
    head.rotation_euler.y = 0
    print(name, "verified pose and packed textures")
