"""
Optimize & Draco-compress:
  1. Mustang Shelby GT500 Eleanor 1967 (000.FBX) -> public/models/mustang-gt6.glb
  2. Velocity 90 Sci-Fi Hover Bike (hover.fbx)     -> public/models/velocity-90.glb
"""
import math
import os
import bpy
from mathutils import Vector

out_dir = r"d:\Projects\game\public\models"
os.makedirs(out_dir, exist_ok=True)


def wbounds(objs):
    b0 = Vector((1e9, 1e9, 1e9))
    b1 = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        for v in bb:
            b0 = Vector((min(b0.x, v.x), min(b0.y, v.y), min(b0.z, v.z)))
            b1 = Vector((max(b1.x, v.x), max(b1.y, v.y), max(b1.z, v.z)))
    return b0, b1


# ==================== 1. MUSTANG SHELBY GT500 ELEANOR -> mustang-gt6.glb ====================
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(
    filepath=r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\mustang_raw\source\000.FBX"
)
objs = [o for o in bpy.data.objects if o.type == "MESH"]
deps = bpy.context.evaluated_depsgraph_get()
tris_before = 0
for o in objs:
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    t = sum(max(1, len(p.vertices) - 2) for p in me.polygons)
    ev.to_mesh_clear()
    tris_before += t
    # Aggressive selective mobile decimation: exterior carpaint stays smooth, dense badges/wipers/rims drop 90%+!
    mat_names = " ".join(m.name.lower() for m in o.data.materials if m)
    nm = o.name.lower()
    if "logo" in nm or "wipe" in nm or "anker" in nm:
        r = 0.08
    elif "carpaint" in mat_names:
        r = 0.16 if t > 14000 else 0.28
    elif "disk" in nm or "rim" in mat_names or "chrome" in mat_names:
        r = 0.10 if t > 8000 else 0.22
    elif "interior" in mat_names:
        r = 0.12
    else:
        r = 0.15 if t > 4000 else 0.35
    if t > 500:
        m = o.modifiers.new("MobileDec", "DECIMATE")
        m.ratio = r
        m.use_collapse_triangulate = True

# Detect forward axis (+Y vs -Y) using headlights vs taillights!
fl = bpy.data.objects.get("lights_front_1")
tl = bpy.data.objects.get("taillight_4")
fl_y = sum(wbounds([fl])[i].y for i in (0, 1)) * 0.5 if fl else 0.0
tl_y = sum(wbounds([tl])[i].y for i in (0, 1)) * 0.5 if tl else 0.0
print(f"[Mustang] lights_front_1.y={fl_y:.2f} taillight_4.y={tl_y:.2f}")
flip_z = fl_y < tl_y  # in Blender we want FRONT facing +Y (so glTF/Three.js faces -Z!)

b0, b1 = wbounds(objs)
mid_x = (b0.x + b1.x) * 0.5
mid_y = (b0.y + b1.y) * 0.5
scale = 4.55 / max(1e-4, (b1.y - b0.y))
root = bpy.data.objects.new("MustangRoot", None)
bpy.context.collection.objects.link(root)
inner = bpy.data.objects.new("MustangInner", None)
bpy.context.collection.objects.link(inner)
for o in list(bpy.data.objects):
    if o not in (root, inner) and o.parent is None:
        o.parent = inner
inner.parent = root
inner.location = (-mid_x, -mid_y, -b0.z)
root.scale = (scale, scale, scale)
if flip_z:
    root.rotation_euler = (0.0, 0.0, math.pi)

# Authentic Eleanor Pepper Grey Metallic clearcoat + polished chrome + warm headlights & red taillights!
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    ml = m.name.lower()
    if "carpaint" in ml:
        bsdf.inputs["Base Color"].default_value = (0.28, 0.30, 0.33, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.78
        bsdf.inputs["Roughness"].default_value = 0.16
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 1.0
            bsdf.inputs["Coat Roughness"].default_value = 0.04
    elif "chrome" in ml or "rim" in ml or "brakedisk" in ml:
        bsdf.inputs["Base Color"].default_value = (0.86, 0.88, 0.92, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.96
        bsdf.inputs["Roughness"].default_value = 0.12
    elif "gold" in ml:
        bsdf.inputs["Base Color"].default_value = (0.88, 0.66, 0.20, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.94
        bsdf.inputs["Roughness"].default_value = 0.20
    elif "tire" in ml:
        bsdf.inputs["Base Color"].default_value = (0.035, 0.035, 0.04, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.88
    elif "redglass" in ml:
        bsdf.inputs["Base Color"].default_value = (0.95, 0.06, 0.04, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.10, 0.05, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 3.5
    elif "clearglass" in ml:
        bsdf.inputs["Base Color"].default_value = (1.0, 0.94, 0.80, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.92, 0.72, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 2.0
    elif "windowglass" in ml:
        bsdf.inputs["Base Color"].default_value = (0.06, 0.09, 0.14, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.5
        bsdf.inputs["Roughness"].default_value = 0.05
        bsdf.inputs["Alpha"].default_value = 0.55

bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
tris_after = sum(
    sum(max(1, len(p.vertices) - 2) for p in o.evaluated_get(deps).to_mesh().polygons)
    for o in objs
)
print(f"[Mustang] tris: {tris_before:,} -> {tris_after:,} ({100*(1-tris_after/max(1,tris_before)):.1f}% reduced!)")

m_out = os.path.join(out_dir, "mustang-gt6.glb")
bpy.ops.export_scene.gltf(
    filepath=m_out,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=False,
    export_normals=True,
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8,
    export_draco_position_quantization=12,
    export_draco_normal_quantization=8,
)
print(f"[Mustang] Exported {m_out} ({os.path.getsize(m_out)/1024.0:.1f} kB)")


# ==================== 2. VELOCITY 90 SCI-FI HOVER BIKE -> velocity-90.glb ====================
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(
    filepath=r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\velocity_raw\source\hover.fbx"
)
v_objs = [o for o in bpy.data.objects if o.type == "MESH"]
vb0, vb1 = wbounds(v_objs)
v_sz = vb1 - vb0
# Longer dimension is X (13.59); rotate +90 or -90 around Z so nose faces +Y (Three.js -Z!)
v_scale = 2.65 / max(1e-4, v_sz.x)
v_mid_x = (vb0.x + vb1.x) * 0.5
v_mid_y = (vb0.y + vb1.y) * 0.5
v_root = bpy.data.objects.new("VelocityRoot", None)
bpy.context.collection.objects.link(v_root)
v_inner = bpy.data.objects.new("VelocityInner", None)
bpy.context.collection.objects.link(v_inner)
for o in v_objs:
    if o.parent is None:
        o.parent = v_inner
v_inner.parent = v_root
# Hover cleanly 0.24 m above asphalt!
v_inner.location = (-v_mid_x, -v_mid_y, -vb0.z + 0.24 / v_scale)
v_root.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
v_root.scale = (v_scale, v_scale, v_scale)

for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    ml = m.name.lower()
    if "white" in ml:
        bsdf.inputs["Base Color"].default_value = (0.90, 0.92, 0.96, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.28
        bsdf.inputs["Roughness"].default_value = 0.14
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 1.0
    elif "red" in ml:
        bsdf.inputs["Base Color"].default_value = (0.88, 0.10, 0.08, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.35
        bsdf.inputs["Roughness"].default_value = 0.16
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.20, 0.10, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 0.9
    elif "black" in ml:
        bsdf.inputs["Base Color"].default_value = (0.05, 0.055, 0.068, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.58
        bsdf.inputs["Roughness"].default_value = 0.32
    elif "material.002" in ml:
        # Glowing cyan sci-fi hover repulsor accent!
        bsdf.inputs["Base Color"].default_value = (0.12, 0.78, 1.0, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (0.18, 0.85, 1.0, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 3.2

v_out = os.path.join(out_dir, "velocity-90.glb")
bpy.ops.export_scene.gltf(
    filepath=v_out,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=False,
    export_normals=True,
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8,
    export_draco_position_quantization=12,
    export_draco_normal_quantization=8,
)
print(f"[Velocity 90] Exported {v_out} ({os.path.getsize(v_out)/1024.0:.1f} kB)")
