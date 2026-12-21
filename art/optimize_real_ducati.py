"""
Optimize and Draco-compress ROY's real Ducati Panigale V4 .blend into
public/models/viper-v4.glb for MOTO — Sunset Pass.

Run:
  blender --background "<path>/Ducati Panigale V4.blend" --python art/optimize_real_ducati.py -- public/models/viper-v4.glb
"""
import os
import sys
import bpy
from mathutils import Vector

out_file = "public/models/viper-v4.glb"
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1:]
    if args:
        out_file = args[0]

# Remove cameras/lights if any
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT"):
        bpy.data.objects.remove(o, do_unlink=True)

# Cleanly remove unused watermark image if unreferenced
for img in list(bpy.data.images):
    if "roy sign" in img.name.lower() or img.name == "Render Result":
        if img.users == 0:
            bpy.data.images.remove(img)
    elif img.size[0] > 512 or img.size[1] > 512:
        # Cap textures at 512px max for ultra-fast mobile load
        w, h = img.size[0], img.size[1]
        scale = 512.0 / max(w, h)
        try:
            img.scale(max(1, int(w * scale)), max(1, int(h * scale)))
            img.pack()
        except Exception:
            pass

# Selective smart Decimate ONLY on ultra-dense parts so glossy exterior curves stay 100% razor-sharp!
deps = bpy.context.evaluated_depsgraph_get()
total_before = 0
total_after = 0
decimate_targets = {
    "Cilindro.046": 0.045,            # 119,857 -> ~5,400 (internal engine ribs/fins)
    "Círculo.002": 0.11,              # 40,926  -> ~4,500 (tiny drive chain links)
    " CAUCHO DE ADELANTE.005": 0.24,  # 23,620  -> ~5,600 (front brake disc holes)
    "Plano.023": 0.35,                # 7,200   -> ~2,500 (internal radiator/duct)
    "Círculo.003": 0.35,              # 7,008   -> ~2,450 (rear disc)
    "CHASIS.018": 0.45,               # 6,944   -> ~3,100 (subframe metal)
    "Plano.017": 0.40,                # 6,890   -> ~2,750
    "CHASIS.013": 0.50,               # 5,328   -> ~2,650
    "Plano.028": 0.45,
    "Plano.029": 0.45,
    "Plano.032": 0.45,
}
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    tris = sum(max(1, len(p.vertices) - 2) for p in me.polygons)
    ev.to_mesh_clear()
    total_before += tris
    ratio = decimate_targets.get(o.name)
    if ratio is None:
        mat_names = " ".join(m.name.lower() for m in o.data.materials if m)
        is_red_hero = "red paint" in mat_names or "glass" in mat_names
        if not is_red_hero and tris > 1000:
            ratio = 0.28
        elif is_red_hero and tris > 3200:
            ratio = 0.58
    if ratio is not None:
        m = o.modifiers.new("OptDec", "DECIMATE")
        m.ratio = ratio
        m.use_collapse_triangulate = True

# Compute exact scale to match game's 1.46 m wheelbase and ground tires at Z=0
front_w = bpy.data.objects.get("caucho.001")
rear_w = bpy.data.objects.get("caucho.003")
def world_bounds(obj):
    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    bmin = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    bmax = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    return bmin, bmax

fb0, fb1 = world_bounds(front_w)
rb0, rb1 = world_bounds(rear_w)
fy = (fb0.y + fb1.y) * 0.5
ry = (rb0.y + rb1.y) * 0.5
wb_raw = abs(fy - ry)
# Measure lowest wheel vertex across BOTH tire meshes
min_z_raw = min(
    world_bounds(bpy.data.objects[n])[0].z
    for n in ["caucho.001", "caucho.003", "CAUCHO DE ATRAS .002", "CAUCHO DE ATRAS .007"]
    if n in bpy.data.objects
)
scale = 1.46 / wb_raw
mid_y = (fy + ry) * 0.5
print(f"Raw wheelbase={wb_raw:.3f}, midY={mid_y:.3f}, minZ={min_z_raw:.3f} -> uniform scale={scale:.5f}")

# Wrap existing root Empty inside a cleanly normalized "DucatiRoot"
old_root = bpy.data.objects.get("Ducati panigale v4")
wrap = bpy.data.objects.new("DucatiRoot", None)
bpy.context.collection.objects.link(wrap)
if old_root is not None:
    old_root.parent = wrap
wrap.scale = (scale, scale, scale)
wrap.location = (0.0, -mid_y * scale, -min_z_raw * scale)

# Rename animated pivot empties so bikeMesh.js binds steering & spinning automatically!
rename_map = {
    "Empty.026": "SteerPivot",
    "Empty.029": "FrontWheel",
    "Empty.028": "RearWheel",
}
for old_n, new_n in rename_map.items():
    o = bpy.data.objects.get(old_n)
    if o:
        o.name = new_n
        print(f"Renamed {old_n} -> {new_n}")

# Verify triangle count after optimization
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
for o in bpy.data.objects:
    if o.type == "MESH":
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        total_after += sum(max(1, len(p.vertices) - 2) for p in me.polygons)
        ev.to_mesh_clear()
print(f"Triangles: {total_before:,} -> {total_after:,} ({100.0*(1.0-total_after/max(1,total_before)):.1f}% reduced!)")

# Enhance Ducati Corsa Red clearcoat sheen for sunset reflections!
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    ml = m.name.lower()
    if "red paint" in ml:
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 1.0
            bsdf.inputs["Coat Roughness"].default_value = 0.05
    elif "black paint" in ml:
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.85
            bsdf.inputs["Coat Roughness"].default_value = 0.08
    elif "glass" in ml:
        bsdf.inputs["Alpha"].default_value = 0.36

os.makedirs(os.path.dirname(os.path.abspath(out_file)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_file,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_image_quality=82,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8,
    export_draco_position_quantization=12,
    export_draco_normal_quantization=8,
    export_draco_texcoord_quantization=10,
)
print(f"[optimize_real_ducati.py] Exported {out_file} ({os.path.getsize(out_file)/1024.0:.1f} kB)")
