"""Bygger Atelier-mannekengen: skulpturert hode, ullundertøy med høy hals og støvler på den publiserte figuren.

Kroppen, hendene og alle vekter kommer fra nettmodellen (scripts/figur/extract_figure.mjs), så figuren følger de samme
bevegelsene som i dag. Hodet og støvlene er formet etter MakeHuman-delene i assets/characters (CC0). Produktmasteren
åpnes ikke og endres ikke.

Bruk:
  Blender --background --factory-startup --python-exit-code 1 --python scripts/figur/build_atelier.py -- \
      <figur-kilde.glb> assets/characters/Eira.glb assets/characters/Atelier.glb [mappe for kontrollbilder]
"""
import json
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

SKIN, WOOL, BOOT = "Atelier | hud", "Atelier | ull", "Atelier | støvel"
# Dagens hode er et egg som hetten er formet rundt. Det nye hodet holder seg innenfor samme bakside og innenfor
# klaringen hettebevegelsen regner med (web/studio/hood.js), og øynene havner midt i hetteåpningen.
HEAD_SCALE = 0.97
HEAD_CUT = 0.228        # donorhodet kuttes så langt under issen, rett under haken (før skalering)
BACK_MARGIN = 0.0035    # bakhodet får stikke så langt bak eggets bakside
JUNCTION = 1.777        # høyden på kanten øverst i trøyas hals, rett under haken
RIM = 0.004             # radius på den rullede kanten øverst på halsen
SEGMENTS = 64
SHAFT_FROM, SHAFT_FULL = 0.11, 0.16   # støvelskaftet legges inntil leggen mellom disse høydene over sålen (donormål)
SHAFT_GAP = 0.0035      # skaftets tykkelse utenpå leggen
LEG_INSIDE = 0.02       # leggen slutter så langt nede i skaftet
LEG_BELOW = 0.9         # under denne høyden er alt i kroppen bein (skrittet ligger høyere)
RIM_BAND = 0.06         # skaftets øvre kant ligger innenfor dette båndet under støvelens topp


def bounds(points):
    return (Vector([min(p[i] for p in points) for i in range(3)]),
            Vector([max(p[i] for p in points) for i in range(3)]))


def weld(obj, matrix=None):
    """Sveiser punktene glTF har delt i sømmer, og flytter eventuelt nettet."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.transform(bm, matrix=(matrix or Matrix.Identity(4)) @ obj.matrix_world, verts=bm.verts[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.00002)
    bm.to_mesh(obj.data)
    bm.free()
    obj.matrix_world = Matrix.Identity(4)
    obj.data.update()


def dominant_groups(obj):
    names = {g.index: g.name for g in obj.vertex_groups}
    return [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else "" for v in obj.data.vertices]


class Weights:
    """Vekter fra den opprinnelige figuren, lest på nærmeste punkt på overflaten."""

    def __init__(self, obj):
        mesh = obj.data
        self.names = {g.index: g.name for g in obj.vertex_groups}
        self.points = [v.co.copy() for v in mesh.vertices]
        self.polygons = [tuple(p.vertices) for p in mesh.polygons]
        self.weights = [{self.names[g.group]: g.weight for g in v.groups} for v in mesh.vertices]
        self.tree = BVHTree.FromPolygons(self.points, self.polygons)

    def at(self, point):
        location, _normal, index, _distance = self.tree.find_nearest(point)
        corners = self.polygons[index]
        share = poly_3d_calc([self.points[i] for i in corners], location)
        total = {}
        for corner, amount in zip(corners, share):
            for name, weight in self.weights[corner].items():
                total[name] = total.get(name, 0.0) + amount * weight
        strongest = sorted(total.items(), key=lambda item: -item[1])[:4]
        scale = sum(weight for _name, weight in strongest) or 1.0
        return {name: weight / scale for name, weight in strongest if weight / scale > 1e-4}

    def assign(self, obj):
        for group in list(obj.vertex_groups):
            obj.vertex_groups.remove(group)
        groups = {}
        for vertex in obj.data.vertices:
            for name, weight in self.at(vertex.co).items():
                group = groups.get(name) or groups.setdefault(name, obj.vertex_groups.new(name=name))
                group.add([vertex.index], weight, "REPLACE")


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1.0)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = 0.0
    mat.diffuse_color = (*color, 1.0)
    return mat


def smooth_shading(obj):
    for polygon in obj.data.polygons:
        polygon.use_smooth = True


def new_object(name, vertices, faces, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in vertices], [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    smooth_shading(obj)
    return obj


def ring(points):
    """Punktene i et snitt, jevnet ut til SEGMENTS punkter med lik vinkelavstand rundt snittets midte."""
    centre = sum(points, Vector()) / len(points)
    polar = sorted(((math.atan2(p.y - centre.y, p.x - centre.x), p) for p in points), key=lambda item: item[0])
    out = []
    for step in range(SEGMENTS):
        angle = -math.pi + 2 * math.pi * step / SEGMENTS
        after = next((i for i, (a, _p) in enumerate(polar) if a >= angle), 0)
        (a0, p0), (a1, p1) = polar[after - 1], polar[after]
        if a1 < a0:
            a1 += 2 * math.pi
        if angle < a0:
            angle += 2 * math.pi
        share = 0.0 if a1 == a0 else (angle - a0) / (a1 - a0)
        out.append(p0.lerp(p1, min(max(share, 0.0), 1.0)))
    return out, centre


def smoothstep(low, high, value):
    t = min(max((value - low) / (high - low), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    source, donor, target = args[:3]
    review = args[3] if len(args) > 3 else None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    bpy.ops.import_scene.gltf(filepath=source)
    body = next(o for o in scene.objects if o.type == "MESH")
    rig = next(o for o in scene.objects if o.type == "ARMATURE")
    body.name = "Atelier"
    weld(body)
    original = Weights(body)
    region = dominant_groups(body)
    egg_low, egg_high = bounds([p for p, name in zip(original.points, region) if name == "head"])
    report = {"egg": [[round(c, 4) for c in egg_low], [round(c, 4) for c in egg_high]]}

    bpy.ops.import_scene.gltf(filepath=donor)
    parts = {o.name: o for o in bpy.context.selected_objects if o.type == "MESH"}
    for name, obj in list(parts.items()):
        if name not in ("Skin", "Eyes", "Boots"):
            bpy.data.objects.remove(obj)
            del parts[name]
    for obj in parts.values():
        obj.parent = None

    skin_mat = material(SKIN, (0.33, 0.33, 0.345), 0.62)
    wool_mat = material(WOOL, (0.035, 0.037, 0.043), 0.9)
    boot_mat = material(BOOT, (0.022, 0.021, 0.02), 0.55)

    # --- Hode ---------------------------------------------------------------------------------------------------
    head = parts["Skin"]
    with bpy.context.temp_override(active_object=head, selected_editable_objects=[head, parts["Eyes"]], object=head):
        bpy.ops.object.join()
    points = [head.matrix_world @ v.co for v in head.data.vertices]
    crown = max(p.z for p in points)
    skull = [p for p in points if p.z > crown - 0.16]
    skull_low, skull_high = bounds(skull)
    junction = JUNCTION
    place = Matrix.Translation((0.0, egg_high.y + BACK_MARGIN, junction + HEAD_CUT * HEAD_SCALE)) \
        @ Matrix.Scale(HEAD_SCALE, 4) @ Matrix.Translation((-(skull_low.x + skull_high.x) / 2, -skull_high.y, -crown))
    weld(head, place)
    head.data.materials.clear()
    head.data.materials.append(skin_mat)
    bm = bmesh.new()
    bm.from_mesh(head.data)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, junction),
                                 plane_no=(0, 0, 1), clear_inner=True)
    head_loop = [v.co.copy() for v in cut["geom_cut"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5,
                          use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(head.data)
    bm.free()
    smooth_shading(head)
    low, high = bounds([v.co for v in head.data.vertices])
    report["head"] = {"low": [round(c, 4) for c in low], "high": [round(c, 4) for c in high], "loop": len(head_loop)}

    # --- Kropp: egget fjernes ved halsen, overkroppen glattes -----------------------------------------------------
    hands = {i for i, name in enumerate(region)
             if name.startswith(("hand", "lowerarm", "index", "middle", "ring", "pinky", "thumb"))}
    for name, chosen in (("hand", hands), ("egg", {i for i, group in enumerate(region) if group == "head"})):
        marks = body.data.attributes.new(name, "BOOLEAN", "POINT")
        marks.data.foreach_set("value", [i in chosen for i in range(len(body.data.vertices))])
    bm = bmesh.new()
    bm.from_mesh(body.data)
    hand_layer, egg_layer = bm.verts.layers.bool["hand"], bm.verts.layers.bool["egg"]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[egg_layer]], context="VERTS")
    # Halsen kuttes rett under den ujevne kanten egget etterlater, så trøya får en ren kant å gå ut fra.
    stub = [v for v in bm.verts if v.is_boundary and v.co.z > 1.68 and abs(v.co.x) < 0.1]
    neck_cut = min(v.co.z for v in stub) - 0.001
    inside = {v for v in bm.verts if v.co.z > neck_cut - 0.03 and abs(v.co.x) < 0.1}
    geom = list(inside) + [e for e in bm.edges if all(v in inside for v in e.verts)] \
        + [f for f in bm.faces if all(v in inside for v in f.verts)]
    cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, neck_cut), plane_no=(0, 0, 1), clear_outer=True)
    body_loop = [v.co.copy() for v in cut["geom_cut"] if isinstance(v, bmesh.types.BMVert)]
    report["neck_cut"] = round(neck_cut, 4)
    torso = [v for v in bm.verts if not v[hand_layer] and not v.is_boundary and 1.10 < v.co.z < 1.69
             and not any(o.is_boundary for e in v.link_edges for o in e.verts)]
    for _ in range(4):
        bmesh.ops.smooth_vert(bm, verts=torso, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    chest = [v for v in torso if 1.36 < v.co.z < 1.64 and v.co.y < 0.0]
    for _ in range(14):
        bmesh.ops.smooth_vert(bm, verts=chest, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.faces.ensure_lookup_table()
    hand_faces = [f.index for f in bm.faces if all(v[hand_layer] for v in f.verts)]
    bm.to_mesh(body.data)
    bm.free()
    body.data.materials.clear()
    body.data.materials.append(wool_mat)
    body.data.materials.append(skin_mat)
    for index in hand_faces:
        body.data.polygons[index].material_index = 1
    body.data.update()

    # --- Halsen i trøya: fra figurens hals opp til en rullet kant under haken ----------------------------------------
    bottom, bottom_centre = ring(body_loop)
    top, top_centre = ring(head_loop)
    top = [p + Vector((p.x - top_centre.x, p.y - top_centre.y, 0)).normalized() * 0.003 for p in top]
    report["neck"] = {"body": [round(c, 4) for c in bottom_centre], "head": [round(c, 4) for c in top_centre],
                      "body_width": round(max(p.x for p in bottom) - min(p.x for p in bottom), 4),
                      "head_width": round(max(p.x for p in top) - min(p.x for p in top), 4)}
    rings = 4
    vertices, faces = [], []
    for level in range(rings + 1):
        t = level / rings
        vertices.extend(a.lerp(b, t * t * (3 - 2 * t)) for a, b in zip(bottom, top))
    for level in range(rings):
        for step in range(SEGMENTS):
            a, b = level * SEGMENTS + step, level * SEGMENTS + (step + 1) % SEGMENTS
            faces.append((a, b, b + SEGMENTS, a + SEGMENTS))
    start, turns = len(vertices), 10
    for p in top:
        out = Vector((p.x - top_centre.x, p.y - top_centre.y, 0)).normalized()
        for turn in range(turns):
            angle = 2 * math.pi * turn / turns
            vertices.append(p + out * RIM * (0.35 + math.cos(angle)) + Vector((0, 0, RIM * math.sin(angle))))
    for step in range(SEGMENTS):
        for turn in range(turns):
            a = start + step * turns + turn
            b = start + step * turns + (turn + 1) % turns
            c = start + ((step + 1) % SEGMENTS) * turns + (turn + 1) % turns
            d = start + ((step + 1) % SEGMENTS) * turns + turn
            faces.append((a, d, c, b))
    collar = new_object("hals", vertices, faces, wool_mat)

    # --- Støvler -------------------------------------------------------------------------------------------------
    boots = parts["Boots"]
    weld(boots)
    boot_points = [v.co.copy() for v in boots.data.vertices]
    made, tops, rims = [], [], []
    for side, sign in (("l", 1), ("r", -1)):
        foot = [p for p, name in zip(original.points, region) if name in (f"foot_{side}", f"ball_{side}")]
        leg = [p for p, name in zip(original.points, region) if name in (f"foot_{side}", f"calf_{side}")]
        foot_low, foot_high = bounds(foot)
        donor_index = {i for i, p in enumerate(boot_points) if p.x * sign > 0}
        donor_low, donor_high = bounds([boot_points[i] for i in donor_index])
        grow = (foot_high.y - foot_low.y + 0.024) / (donor_high.y - donor_low.y)
        toes = [p for p in foot if p.y < foot_low.y + 0.03]
        back = [p for p in foot if p.y > foot_high.y - 0.03]
        toe_x, heel_x = sum(p.x for p in toes) / len(toes), sum(p.x for p in back) / len(back)
        turn = math.atan2(toe_x - heel_x, foot_high.y - foot_low.y)     # føttene peker litt utover
        donor_centre = Vector(((donor_low.x + donor_high.x) / 2, (donor_low.y + donor_high.y) / 2, donor_low.z))
        foot_centre = Vector(((heel_x + toe_x) / 2, (foot_low.y + foot_high.y) / 2 - 0.004, foot_low.z))
        matrix = Matrix.Translation(foot_centre) @ Matrix.Rotation(-turn, 4, "Z") @ Matrix.Scale(grow, 4) \
            @ Matrix.Translation(-donor_centre)

        def axis(height, leg=leg):
            near = [p for p in leg if abs(p.z - height) < 0.03] or leg
            return sum(near, Vector()) / len(near)

        bm = bmesh.new()
        bm.from_mesh(boots.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in donor_index], context="VERTS")
        bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts[:])
        for v in bm.verts:
            amount = smoothstep(SHAFT_FROM, SHAFT_FULL, (v.co.z - foot_low.z) / grow)
            if not amount:
                continue
            location, _normal, _index, _distance = original.tree.find_nearest(v.co)
            centre = axis(location.z)
            out = Vector((location.x - centre.x, location.y - centre.y, 0)).normalized()
            v.co = v.co.lerp(Vector((location.x, location.y, v.co.z)) + out * SHAFT_GAP, amount)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        top = max(v.co.z for v in bm.verts)
        rims.append(min(v.co.z for e in bm.edges if e.is_boundary for v in e.verts if v.co.z > top - RIM_BAND))
        mesh = bpy.data.meshes.new(f"støvel_{side}")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(mesh.name, mesh)
        scene.collection.objects.link(obj)
        mesh.materials.append(boot_mat)
        smooth_shading(obj)
        made.append(obj)
        tops.append(max(v.co.z for v in mesh.vertices))
        report[f"boot_{side}"] = {"scale": round(grow, 4), "turn_deg": round(math.degrees(turn), 2), "top": round(tops[-1], 4)}
    bpy.data.objects.remove(boots)
    # Leggen slutter nede i skaftet, så den åpne enden aldri vises. Skaftet er høyere bak enn foran, så leggen måles
    # fra det laveste punktet på kanten og skjæres rett av der; å slette hele ringer lot den slutte over kanten.
    leg_end = min(rims) - LEG_INSIDE
    bm = bmesh.new()
    bm.from_mesh(body.data)
    legs = [f for f in bm.faces if all(v.co.z < LEG_BELOW for v in f.verts)]
    geom = legs + list({e for f in legs for e in f.edges}) + list({v for f in legs for v in f.verts})
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, leg_end), plane_no=(0, 0, 1), clear_inner=True)
    bm.to_mesh(body.data)
    report["leg_end"] = round(leg_end, 4)
    bm.free()
    body.data.update()

    # --- Vekter, sammenføyning og eksport ---------------------------------------------------------------------------
    for obj in (head, collar, *made):
        original.assign(obj)
    everything = [body, head, collar, *made]
    with bpy.context.temp_override(active_object=body, selected_editable_objects=everything, object=body):
        bpy.ops.object.join()
    for name in ("hand", "egg"):
        attribute = body.data.attributes.get(name)
        if attribute:
            body.data.attributes.remove(attribute)
    for layer in list(body.data.uv_layers):
        body.data.uv_layers.remove(layer)
    for attribute in list(body.data.color_attributes):
        body.data.color_attributes.remove(attribute)
    smooth_shading(body)
    body.data.update()
    modifier = next((m for m in body.modifiers if m.type == "ARMATURE"), None) or body.modifiers.new("Armature", "ARMATURE")
    modifier.object = rig
    body.parent = rig
    report["vertices"] = len(body.data.vertices)
    report["triangles"] = sum(len(p.vertices) - 2 for p in body.data.polygons)
    report["materials"] = [m.name for m in body.data.materials]

    for obj in scene.objects:
        obj.select_set(obj in (body, rig))
    bpy.context.view_layer.objects.active = body
    bpy.ops.export_scene.gltf(filepath=target, export_format="GLB", use_selection=True, export_animations=False,
                              export_skins=True, export_yup=True, export_apply=False, export_materials="EXPORT",
                              export_tangents=False, export_texcoords=False, export_cameras=False, export_lights=False,
                              export_extras=False, export_morph=False, export_all_influences=False)
    print("ATELIER " + json.dumps(report))

    if review:
        scene.render.engine = "BLENDER_WORKBENCH"
        shading = scene.display.shading
        shading.light = "STUDIO"
        shading.color_type = "MATERIAL"
        shading.show_cavity = True
        shading.cavity_type = "BOTH"
        shading.show_shadows = False
        scene.render.resolution_x, scene.render.resolution_y = 700, 900
        scene.render.image_settings.file_format = "JPEG"
        scene.world = bpy.data.worlds.new("w")
        camera_data = bpy.data.cameras.new("kontroll")
        camera = bpy.data.objects.new("kontroll", camera_data)
        scene.collection.objects.link(camera)
        scene.camera = camera
        for mat, color in ((skin_mat, (0.5, 0.5, 0.52)), (wool_mat, (0.12, 0.125, 0.14)), (boot_mat, (0.07, 0.065, 0.06))):
            mat.diffuse_color = (*color, 1.0)
            mat.roughness = 0.9

        def shoot(name, aim, distance, yaw, pitch=0.0, lens=85):
            camera_data.lens = lens
            aim = Vector(aim)
            camera.location = aim + Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch),
                                            math.sin(pitch))) * distance
            camera.rotation_euler = (aim - camera.location).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = f"{review}/{name}.jpg"
            bpy.ops.render.render(write_still=True)

        shoot("hel-front", (0, 0, 1.18), 5.4, 0)
        shoot("hel-side", (0, 0, 1.18), 5.4, math.pi / 2)
        shoot("hode-front", (0, 0, 1.82), 1.5, 0)
        shoot("hode-34", (0, 0, 1.82), 1.5, 0.65)
        shoot("hode-side", (0, 0, 1.82), 1.5, math.pi / 2)
        shoot("hode-bak", (0, 0, 1.82), 1.5, math.pi * 0.85)
        shoot("stovler", (0, 0, 0.56), 1.7, 0.5, pitch=0.25)
        shoot("stovler-side", (0, 0, 0.56), 1.7, math.pi / 2, pitch=0.05)


main()
