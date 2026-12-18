"""Lager native .blend-studier per størrelse (Middels, Stor, Større) fra R13-masteren.

Legger en Geometry Nodes-modifikator («Utekos | størrelsesgradering») sist i stakken på
ikke-stive mesh-objekter i «TechDown | product geometry», og gir de 19 stive delene
(armmerke og glidelåshemper/snorer/glidere) ren translasjon uten skalering.
Kilde-masteren (techdown-parkas-liten-r13-hemper.blend) endres aldri.

Bruk:
  /Applications/Blender.app/Contents/MacOS/Blender -b -Y --factory-startup \\
    source/studies/techdown-parkas-liten-r13-hemper.blend \\
    --python scripts/grade_blend_sizes.py -- [--outdir source/studies] [--report ...]
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
PRODUCT = json.loads((ROOT / "product.json").read_text(encoding="utf-8"))
SPEC = json.loads((ROOT / PRODUCT["size_specification"]).read_text(encoding="utf-8"))
COLLAR = 1.745
WRIST = 1.045
MOD_NAME = "Utekos | størrelsesgradering"
GROUP_NAME = "Utekos | Størrelsesgradering GN"


def rigid_group(name: str):
    if re.match(r"^07 \||^Badge sewn edge", name):
        return "badge"
    pull = re.search(r"zipper (?:pull(?: cord)?|slider) (-?1)\b", name, re.I)
    pocket = re.match(r"^Chest pocket (-?1)\b", name)
    if pull:
        return ("chest" + pocket.group(1)) if pocket else ("neck" + pull.group(1))
    return None


def is_muff(name: str) -> bool:
    return bool(re.match(r"^05 \| insulated hand muff|^Muff ", name))


def eval_bounds(obj_name: str, frame: int):
    scene = bpy.context.scene
    scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    obj = bpy.data.objects[obj_name].evaluated_get(dg)
    mesh = obj.to_mesh()
    try:
        pts = [obj.matrix_world @ v.co for v in mesh.vertices]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        return mn, mx, (mn + mx) * 0.5
    finally:
        obj.to_mesh_clear()


# A5/A6 er rygglengder målt midt bak, som i masteren (scripts/calibrate_liten.py og
# scripts/verify_animation.py): fra hettesømmen til nedkanten på toppunktene i midtsømmen bak,
# |x| < 0,1 mm og Blender-y > 4 cm (ryggen vender mot +Y). I parkas henger sidene ca. 1,5 cm lavere
# enn midt bak, så laveste punkt er ikke nedkanten. Graderingen bruker derfor nedkanten midt bak
# som hem_z, slik at den havner på COLLAR - A5/A6 (likt web/fittingroom/grade.mjs centreBackHem).
CENTRE_BACK_X = 1e-4
CENTRE_BACK_Y = 0.04


def centre_back_hem(obj_name: str, frame: int) -> float:
    scene = bpy.context.scene
    scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    obj = bpy.data.objects[obj_name].evaluated_get(dg)
    mesh = obj.to_mesh()
    try:
        zs = [w.z for w in (obj.matrix_world @ v.co for v in mesh.vertices)
              if abs(w.x) < CENTRE_BACK_X and w.y > CENTRE_BACK_Y]
    finally:
        obj.to_mesh_clear()
    if not zs:
        raise RuntimeError(f"Fant ingen toppunkter midt bak i {obj_name} (bilde {frame})")
    return min(zs)


def build_gn_group():
    if GROUP_NAME in bpy.data.node_groups:
        bpy.data.node_groups.remove(bpy.data.node_groups[GROUP_NAME])
    ng = bpy.data.node_groups.new(GROUP_NAME, "GeometryNodeTree")
    iface = ng.interface

    iface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    sockets_meta = [
        ("r_hood", "NodeSocketFloat", 1.0),
        ("r_arm", "NodeSocketFloat", 1.0),
        ("r_below", "NodeSocketFloat", 1.0),
        ("r_chest", "NodeSocketFloat", 1.0),
        ("r_hem", "NodeSocketFloat", 1.0),
        ("hem_z", "NodeSocketFloat", 0.225),
        ("is_muff", "NodeSocketBool", False),
        ("muff_width", "NodeSocketFloat", 1.0),
        ("muff_mid_z", "NodeSocketFloat", 1.2575),
        ("muff_seam_ratio", "NodeSocketFloat", 1.0),
        ("muff_min_z", "NodeSocketFloat", 1.14),
    ]
    socket_ids = {}
    for name, stype, default in sockets_meta:
        s = iface.new_socket(name, in_out="INPUT", socket_type=stype)
        s.default_value = default
        socket_ids[name] = s.identifier
    iface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")

    nodes = ng.nodes
    links = ng.links

    def add(bl_idname, x, y, **props):
        n = nodes.new(bl_idname)
        n.location = (x, y)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def math_op(op, x, y, a=None, b=None, clamp=False):
        n = add("ShaderNodeMath", x, y, operation=op, use_clamp=clamp)
        if a is not None:
            if isinstance(a, (int, float)):
                n.inputs[0].default_value = a
            else:
                links.new(a, n.inputs[0])
        if b is not None:
            if isinstance(b, (int, float)):
                n.inputs[1].default_value = b
            else:
                links.new(b, n.inputs[1])
        return n.outputs[0]

    def switch_f(cond, false_val, true_val, x, y):
        n = add("GeometryNodeSwitch", x, y, input_type="FLOAT")
        links.new(cond, n.inputs[0])
        if isinstance(false_val, (int, float)):
            n.inputs[1].default_value = false_val
        else:
            links.new(false_val, n.inputs[1])
        if isinstance(true_val, (int, float)):
            n.inputs[2].default_value = true_val
        else:
            links.new(true_val, n.inputs[2])
        return n.outputs[0]

    gin = add("NodeGroupInput", -1200, 0)
    gout = add("NodeGroupOutput", 1200, 0)

    # Verdensrom-transformasjon via Self Object -> Object Info (Original)
    self_obj = add("GeometryNodeSelfObject", -1200, 350)
    obj_info = add("GeometryNodeObjectInfo", -1000, 350, transform_space="ORIGINAL")
    links.new(self_obj.outputs["Self Object"], obj_info.inputs["Object"])

    to_world = add("GeometryNodeTransform", -750, 200)
    to_world.inputs["Mode"].default_value = "Matrix"
    links.new(gin.outputs["Geometry"], to_world.inputs["Geometry"])
    links.new(obj_info.outputs["Transform"], to_world.inputs["Transform"])

    pos = add("GeometryNodeInputPosition", -750, -100)
    sep = add("ShaderNodeSeparateXYZ", -550, -100)
    links.new(pos.outputs["Position"], sep.inputs["Vector"])
    px, py, pz = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]

    # t = clamp((WRIST - z) / (WRIST - hem_z), 0, 1)
    t_num = math_op("SUBTRACT", -350, -250, WRIST, pz)
    t_den = math_op("SUBTRACT", -350, -380, WRIST, gin.outputs["hem_z"])
    t_val = math_op("DIVIDE", -150, -300, t_num, t_den, clamp=True)
    # w_z = r_chest + (r_hem - r_chest) * t
    w_diff = math_op("SUBTRACT", -150, -430, gin.outputs["r_hem"], gin.outputs["r_chest"])
    w_prod = math_op("MULTIPLY", 30, -360, w_diff, t_val)
    w_z = math_op("ADD", 200, -360, gin.outputs["r_chest"], w_prod)

    # sx = is_muff ? muff_width : w_z
    sx = switch_f(gin.outputs["is_muff"], w_z, gin.outputs["muff_width"], 400, -220)
    x_new = math_op("MULTIPLY", 600, -120, px, sx)

    # lift = is_muff ? 0.009 * max(0, 1 - (z - muff_min_z) / 0.07) : 0
    # Merk: glTF +Z er Blender -Y, så +lift i glTF er -lift i Blender-Y
    dz_muff = math_op("SUBTRACT", -350, -560, pz, gin.outputs["muff_min_z"])
    dz_norm = math_op("DIVIDE", -150, -560, dz_muff, 0.07)
    lift_t = math_op("SUBTRACT", 30, -560, 1.0, dz_norm, clamp=True)
    lift_raw = math_op("MULTIPLY", 200, -560, 0.009, lift_t)
    lift = switch_f(gin.outputs["is_muff"], 0.0, lift_raw, 400, -500)
    y_scaled = math_op("MULTIPLY", 400, -360, py, w_z)
    y_new = math_op("SUBTRACT", 600, -360, y_scaled, lift)

    # 3-sone Z-funksjon (tilsvarende grade.mjs yfunc):
    # cuff_new = COLLAR - (COLLAR - WRIST) * r_arm
    arm_span = math_op("MULTIPLY", -350, 260, COLLAR - WRIST, gin.outputs["r_arm"])
    cuff_new = math_op("SUBTRACT", -150, 260, COLLAR, arm_span)

    def build_yfunc(z_sock, x_off, y_off):
        # zone_hood: COLLAR + (z - COLLAR) * r_hood
        zh = math_op("ADD", x_off, y_off + 180, COLLAR,
                     math_op("MULTIPLY", x_off - 160, y_off + 180,
                             math_op("SUBTRACT", x_off - 320, y_off + 180, z_sock, COLLAR),
                             gin.outputs["r_hood"]))
        # zone_arm: COLLAR - (COLLAR - z) * r_arm
        za = math_op("SUBTRACT", x_off, y_off + 40, COLLAR,
                     math_op("MULTIPLY", x_off - 160, y_off + 40,
                             math_op("SUBTRACT", x_off - 320, y_off + 40, COLLAR, z_sock),
                             gin.outputs["r_arm"]))
        # zone_low: cuff_new - (WRIST - z) * r_below
        zl = math_op("SUBTRACT", x_off, y_off - 100, cuff_new,
                     math_op("MULTIPLY", x_off - 160, y_off - 100,
                             math_op("SUBTRACT", x_off - 320, y_off - 100, WRIST, z_sock),
                             gin.outputs["r_below"]))
        lt_wrist = math_op("LESS_THAN", x_off, y_off - 220, z_sock, WRIST)
        body_mid_low = switch_f(lt_wrist, za, zl, x_off + 180, y_off)
        lt_collar = math_op("LESS_THAN", x_off, y_off + 280, z_sock, COLLAR)
        return switch_f(lt_collar, zh, body_mid_low, x_off + 360, y_off + 80)

    z_body = build_yfunc(pz, 200, 420)
    z_mid_scaled = build_yfunc(gin.outputs["muff_mid_z"], 200, 820)
    z_muff_off = math_op("MULTIPLY", 420, 760,
                         math_op("SUBTRACT", 240, 760, pz, gin.outputs["muff_mid_z"]),
                         gin.outputs["muff_seam_ratio"])
    z_muff = math_op("ADD", 600, 760, z_mid_scaled, z_muff_off)
    z_new = switch_f(gin.outputs["is_muff"], z_body, z_muff, 760, 420)

    comb = add("ShaderNodeCombineXYZ", 800, 0)
    links.new(x_new, comb.inputs["X"])
    links.new(y_new, comb.inputs["Y"])
    links.new(z_new, comb.inputs["Z"])

    set_pos = add("GeometryNodeSetPosition", 960, 200)
    links.new(to_world.outputs["Geometry"], set_pos.inputs["Geometry"])
    links.new(comb.outputs["Vector"], set_pos.inputs["Position"])

    inv = add("FunctionNodeInvertMatrix", 760, 320)
    links.new(obj_info.outputs["Transform"], inv.inputs["Matrix"])

    to_local = add("GeometryNodeTransform", 1080, 200)
    to_local.inputs["Mode"].default_value = "Matrix"
    links.new(set_pos.outputs["Geometry"], to_local.inputs["Geometry"])
    links.new(inv.outputs["Matrix"], to_local.inputs["Transform"])
    links.new(to_local.outputs["Geometry"], gout.inputs["Geometry"])

    return ng, socket_ids


def yfunc_py(z, r_hood, r_arm, r_below):
    cuff_new = COLLAR - (COLLAR - WRIST) * r_arm
    if z >= COLLAR:
        return COLLAR + (z - COLLAR) * r_hood
    if z >= WRIST:
        return COLLAR - (COLLAR - z) * r_arm
    return cuff_new - (WRIST - z) * r_below


def compute_params(size_code: str, hem_full: float, hem_parka: float, muff_mn: float, muff_mx: float):
    L = SPEC["storrelser"]["liten"]["plaggmaal_cm"]
    S = SPEC["storrelser"][size_code]["plaggmaal_cm"]
    r_hood = S["B5"] / L["B5"]
    r_arm = S["A3"] / L["A3"]
    r_chest = S["A1"] / L["A1"]
    r_hem = S["B9"] / L["B9"]
    cuff_new = COLLAR - (COLLAR - WRIST) * r_arm
    target_full = S["A5"] / 100.0
    target_parka = S["A6"] / 100.0
    r_below_full = (cuff_new - (COLLAR - target_full)) / (WRIST - hem_full)
    r_below_parka = (cuff_new - (COLLAR - target_parka)) / (WRIST - hem_parka)

    muff_width_cm = SPEC["storrelser"]["stor"]["plaggmaal_cm"]["A1"] if size_code == "storre" else S["A1"]
    muff_width = muff_width_cm / L["A1"]
    muff_seam_cm = SPEC["storrelser"][size_code]["muffehoyde_langs_som_cm"]
    muff_seam_ratio = (muff_seam_cm / 100.0) / (muff_mx - muff_mn)
    return {
        "r_hood": r_hood,
        "r_arm": r_arm,
        "r_below_full": r_below_full,
        "r_below_parka": r_below_parka,
        "r_chest": r_chest,
        "r_hem": r_hem,
        "hem_full": hem_full,
        "hem_parka": hem_parka,
        "muff_width": muff_width,
        "muff_mid_z": (muff_mn + muff_mx) * 0.5,
        "muff_seam_ratio": muff_seam_ratio,
        "muff_min_z": muff_mn,
    }


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--outdir", default=str(ROOT / "source/studies"))
    ap.add_argument("--sizes", nargs="+", default=["middels", "stor", "storre"])
    ap.add_argument("--report", default=None)
    args = ap.parse_args(argv)

    source_path = Path(bpy.data.filepath).resolve()
    outdir = Path(args.outdir)
    if not outdir.is_absolute():
        outdir = (ROOT / outdir).resolve()
    outdir.mkdir(parents=True, exist_ok=True)

    # Mål Liten-masteren før endring: nedkanten midt bak (ikke laveste punkt) per modus
    BODY = "01 | continuous quilted body"
    hem_full = centre_back_hem(BODY, 1)
    hem_parka = centre_back_hem(BODY, 273)
    lowest_full = eval_bounds(BODY, 1)[0].z
    lowest_parka = eval_bounds(BODY, 273)[0].z
    muff_mn, muff_mx, _ = eval_bounds("05 | insulated hand muff", 1)

    pivot_objs = {
        "badge": "07 | oval sleeve badge | ORIGINAL logo and wordmark",
        "neck1": "Zipper slider 1",
        "neck-1": "Zipper slider -1",
        "chest1": "Chest pocket 1 | Zipper slider 1",
        "chest-1": "Chest pocket -1 | Zipper slider 1",
    }
    pivots = {k: eval_bounds(v, 1)[2] for k, v in pivot_objs.items()}

    report = {
        "source": str(source_path),
        "hemMethod": "nedkanten midt bak (|x| < 0,1 mm, y > 4 cm)",
        "hem_full": round(hem_full, 6),
        "hem_parka": round(hem_parka, 6),
        "lowest_full": round(lowest_full, 6),
        "lowest_parka": round(lowest_parka, 6),
        "muff_z": [round(muff_mn.z, 6), round(muff_mx.z, 6)],
        "studies": [],
    }

    for size_code in args.sizes:
        # Gjenåpne ren R13-kilde for hver størrelse
        bpy.ops.wm.open_mainfile(filepath=str(source_path))
        params = compute_params(size_code, hem_full, hem_parka, muff_mn.z, muff_mx.z)
        ng, sids = build_gn_group()

        col = bpy.data.collections[PRODUCT["product_collection"]]
        graded_meshes = 0
        rigid_objs = []
        rigid_deltas = {}

        for grp, p in pivots.items():
            # Alle 5 pivotene har p.z > WRIST = 1.045, så w_z == r_chest og z_new er uavhengig av mode
            t = max(0.0, min(1.0, (WRIST - p.z) / (WRIST - hem_full)))
            w = params["r_chest"] + (params["r_hem"] - params["r_chest"]) * t
            z_new = yfunc_py(p.z, params["r_hood"], params["r_arm"], params["r_below_full"])
            rigid_deltas[grp] = Vector((p.x * (w - 1.0), p.y * (w - 1.0), z_new - p.z))

        # Flytt neck±1 via parent carriage (bevarer animerte keyframes på carriage og barn)
        moved_carriages = set()
        for obj in col.objects:
            if obj.type not in {"MESH", "CURVE"}:
                continue
            grp = rigid_group(obj.name)
            if grp:
                rigid_objs.append(obj.name)
                if grp in ("neck1", "neck-1"):
                    parent = obj.parent
                    if parent and parent.name not in moved_carriages:
                        parent.delta_location = Vector(parent.delta_location) + rigid_deltas[grp]
                        moved_carriages.add(parent.name)
                else:
                    obj.delta_location = Vector(obj.delta_location) + rigid_deltas[grp]
                continue

            if obj.type != "MESH":
                continue
            mod = obj.modifiers.new(MOD_NAME, "NODES")
            mod.node_group = ng
            inputs = mod.properties.inputs
            getattr(inputs, sids["r_hood"]).value = params["r_hood"]
            getattr(inputs, sids["r_arm"]).value = params["r_arm"]
            getattr(inputs, sids["r_chest"]).value = params["r_chest"]
            getattr(inputs, sids["r_hem"]).value = params["r_hem"]
            getattr(inputs, sids["is_muff"]).value = is_muff(obj.name)
            getattr(inputs, sids["muff_width"]).value = params["muff_width"]
            getattr(inputs, sids["muff_mid_z"]).value = params["muff_mid_z"]
            getattr(inputs, sids["muff_seam_ratio"]).value = params["muff_seam_ratio"]
            getattr(inputs, sids["muff_min_z"]).value = params["muff_min_z"]

            # Keyframe r_below og hem_z for bilde 1 (full) og 273 (parka)
            for frame, rb, hz in ((1, params["r_below_full"], params["hem_full"]),
                                  (273, params["r_below_parka"], params["hem_parka"])):
                getattr(inputs, sids["r_below"]).value = rb
                getattr(inputs, sids["hem_z"]).value = hz
                obj.keyframe_insert(data_path=f'modifiers["{mod.name}"].properties.inputs.{sids["r_below"]}.value', frame=frame)
                obj.keyframe_insert(data_path=f'modifiers["{mod.name}"].properties.inputs.{sids["hem_z"]}.value', frame=frame)
            graded_meshes += 1

        assert len(rigid_objs) == 19, f"Forventet 19 stive deler, fant {len(rigid_objs)}"

        # Sett CONSTANT eller LINEAR på de nye fcurves? LINEAR sørger for at frame 1 og 273 er eksakte,
        # og mellomliggende frames følger en glatt overgang. Sett scene-tittel for sporing.
        bpy.context.scene.frame_set(1)
        out_file = outdir / f"techdown-parkas-{size_code}-r13-gradert.blend"
        bpy.ops.wm.save_as_mainfile(filepath=str(out_file))
        sha = hashlib.sha256(out_file.read_bytes()).hexdigest()

        # Verifiser umiddelbart rygglengde og muffe i bilde 1 og 273
        b1_mn, _ = eval_bounds(BODY, 1)[:2]
        b273_mn, _ = eval_bounds(BODY, 273)[:2]
        cb1, cb273 = centre_back_hem(BODY, 1), centre_back_hem(BODY, 273)
        m1_mn, m1_mx, _ = eval_bounds("05 | insulated hand muff", 1)
        report["studies"].append({
            "size": size_code,
            "file": str(out_file.relative_to(ROOT)),
            "sha256": sha,
            "bytes": out_file.stat().st_size,
            "gradedMeshes": graded_meshes,
            "rigidObjects": len(rigid_objs),
            "fullBackLengthCm": round((COLLAR - cb1) * 100, 4),
            "parkaBackLengthCm": round((COLLAR - cb273) * 100, 4),
            "fullLowestPointCm": round((COLLAR - b1_mn.z) * 100, 4),
            "parkaLowestPointCm": round((COLLAR - b273_mn.z) * 100, 4),
            "muffHeightCm": round((m1_mx.z - m1_mn.z) * 100, 4),
        })

    if args.report:
        Path(args.report).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("GRADED_BLEND_SUMMARY", json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
