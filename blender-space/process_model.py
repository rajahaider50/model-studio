"""Headless Blender cleanup script run via:
    blender --background --python process_model.py -- <input> <output.glb> <decimate_ratio> <merge_vertices> <ground_model> <recalc_normals>
"""

import os
import sys

import bpy
from mathutils import Vector


def parse_args():
    if "--" not in sys.argv:
        raise RuntimeError("Missing '--' argument separator.")
    args = sys.argv[sys.argv.index("--") + 1:]
    if len(args) < 6:
        raise RuntimeError("Expected 6 arguments after '--'.")
    return {
        "input_path": args[0],
        "output_path": args[1],
        "decimate_ratio": max(0.05, min(1.0, float(args[2]))),
        "merge_vertices": args[3].lower() == "true",
        "ground_model": args[4].lower() == "true",
        "recalc_normals": args[5].lower() == "true",
    }


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(path: str):
    ext = os.path.splitext(path)[1].lower()
    if ext in {".glb", ".gltf"}:
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=path)
        else:
            bpy.ops.import_scene.obj(filepath=path)
    else:
        raise RuntimeError(f"Unsupported input format: {ext}")


def clean_meshes(decimate_ratio: float, merge_vertices: bool, recalc_normals: bool):
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    for obj in meshes:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        if merge_vertices or recalc_normals:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            if merge_vertices:
                bpy.ops.mesh.remove_doubles(threshold=0.0001)
            if recalc_normals:
                bpy.ops.mesh.normals_make_consistent(inside=False)
            bpy.ops.object.mode_set(mode="OBJECT")

        if decimate_ratio < 0.999:
            mod = obj.modifiers.new(name="MS_Decimate", type="DECIMATE")
            mod.ratio = decimate_ratio
            bpy.ops.object.modifier_apply(modifier=mod.name)


def ground_scene():
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        return
    min_x = min_y = min_z = float("inf")
    max_x = max_y = float("-inf")

    for obj in meshes:
        for corner in obj.bound_box:
            world = obj.matrix_world @ Vector(corner)
            min_x = min(min_x, world.x)
            max_x = max(max_x, world.x)
            min_y = min(min_y, world.y)
            max_y = max(max_y, world.y)
            min_z = min(min_z, world.z)

    offset = Vector((-(min_x + max_x) / 2.0, -(min_y + max_y) / 2.0, -min_z))
    roots = [obj for obj in bpy.context.scene.objects if obj.parent is None]
    for obj in roots:
        obj.location += offset


def main():
    opts = parse_args()
    clear_scene()
    import_model(opts["input_path"])
    clean_meshes(opts["decimate_ratio"], opts["merge_vertices"], opts["recalc_normals"])
    if opts["ground_model"]:
        ground_scene()
    bpy.ops.export_scene.gltf(
        filepath=opts["output_path"],
        export_format="GLB",
        export_yup=True,
        export_apply=False,
    )


if __name__ == "__main__":
    main()
