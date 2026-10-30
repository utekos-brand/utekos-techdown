"""Small navigation panel; moving the view never transforms the garment."""
from pathlib import Path

import bpy
from bpy.props import EnumProperty
from mathutils import Vector

bl_info = {"name": "Utekos TechDown", "author": "Utekos", "version": (0, 1, 0),
           "blender": (4, 5, 0), "location": "3D View > Sidebar > Utekos",
           "category": "3D View"}

COLLECTION = "TechDown | product geometry"
PRESETS = [("CENTER", "Sentrer modellen", "Sentrer hele modellen"),
           ("FRONT", "Forfra", "Forfra"), ("BACK", "Bakfra", "Bakfra"),
           ("SHOULDER", "Skulder", "Skulder"), ("POCKET", "Baklomme", "Baklomme")]


def view_settings(objects, preset, aspect=1.0):
    points = [obj.matrix_world @ Vector(corner) for obj in objects
              if obj.type in {"MESH", "CURVE"} for corner in obj.bound_box]
    if not points:
        raise ValueError("Fant ingen TechDown-geometri")
    low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    target = (low + high) / 2
    height = max(high.z-low.z, (high.x-low.x)/max(aspect, .1))
    distance = height * 1.95
    direction = Vector((.4, -1, .12))
    if preset == "FRONT": direction = Vector((0, -1, 0))
    elif preset == "BACK": direction = Vector((0, 1, 0))
    elif preset == "SHOULDER":
        target, direction, distance = Vector((.18,-.005,1.58)), Vector((.44,-.445,.40)), .75
    elif preset == "POCKET":
        target, direction, distance = Vector((0,.09,.25)), Vector((0,1,0)), 1.1
    rotation = (-direction).to_track_quat("-Z", "Y")
    return target, rotation, distance


class UTEKOS_OT_view(bpy.types.Operator):
    bl_idname = "utekos.view"
    bl_label = "Vis TechDown"
    bl_description = "Flytt visningen til produktet uten å flytte geometrien"
    preset: EnumProperty(items=[(key,label,"") for key,label,_ in PRESETS], default="CENTER")

    @classmethod
    def poll(cls, context):
        return context.screen is not None and bpy.data.collections.get(COLLECTION) is not None

    def execute(self, context):
        areas = [a for a in context.screen.areas if a.type == "VIEW_3D"]
        if not areas:
            self.report({"ERROR"}, "Åpne en 3D-visning først")
            return {"CANCELLED"}
        for area in areas:
            space = area.spaces.active
            region = space.region_3d
            target, rotation, distance = view_settings(
                bpy.data.collections[COLLECTION].objects, self.preset,
                area.width / max(area.height, 1))
            region.view_location = target
            region.view_rotation = rotation
            region.view_distance = distance
            region.view_perspective = "PERSP"
            space.clip_start, space.clip_end = .001, 100
            area.tag_redraw()
        return {"FINISHED"}


class UTEKOS_PT_product(bpy.types.Panel):
    bl_label = "Utekos TechDown"
    bl_idname = "UTEKOS_PT_product"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Utekos"

    def draw(self, context):
        layout = self.layout
        for key, _, label in PRESETS:
            layout.operator("utekos.view", text=label).preset = key
        layout.separator()
        layout.label(text="Shift + midtknapp: flytt visningen")
        layout.label(text="Midtknapp: roter · Rull: zoom")
        layout.label(text="På styreflate: Shift + to fingre")
        layout.separator()
        layout.label(text="Lagre før eksport i VS Code")
        layout.label(text=Path(bpy.data.filepath).name or "Ulagret fil")


CLASSES = (UTEKOS_OT_view, UTEKOS_PT_product)


def register():
    for cls in CLASSES: bpy.utils.register_class(cls)


def unregister():
    for cls in reversed(CLASSES): bpy.utils.unregister_class(cls)


if __name__ == "__main__": register()
