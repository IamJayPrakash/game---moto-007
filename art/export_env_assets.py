"""
Export ultra-light Draco-compressed Blender assets for instancing across
the 12 km Sunset Pass:
  1. public/models/house.glb   (from Devosaur_house_1.blend — warm glowing dusk windows!)
  2. public/models/conifer.glb (from Conifers3.obj + real bark & conifer needle alpha textures!)
"""
import os
import sys
import bpy
from mathutils import Vector

out_dir = r"d:\Projects\game\public\models"
os.makedirs(out_dir, exist_ok=True)


def world_bounds(objs):
    b0 = Vector((1e9, 1e9, 1e9))
    b1 = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        for v in bb:
            b0 = Vector((min(b0.x, v.x), min(b0.y, v.y), min(b0.z, v.z)))
            b1 = Vector((max(b1.x, v.x), max(b1.y, v.y), max(b1.z, v.z)))
    return b0, b1


# ==================== 1. HOUSE (Devosaur_house_1.blend -> house.glb) ====================
bpy.ops.wm.open_mainfile(filepath=r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\house_raw\Devosaur_house_1.blend")
# Remove cameras, lights, and flat ground grass plane (we ground into hillside!)
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT"):
        bpy.data.objects.remove(o, do_unlink=True)
    elif o.type == "MESH":
        mat_names = [m.name.lower() for m in o.data.materials if m]
        if mat_names == ["grass"] or (o.name == "Plane" and len(o.data.polygons) <= 6):
            bpy.data.objects.remove(o, do_unlink=True)
        elif "sand" in mat_names or "mailbox" in mat_names:
            bpy.data.objects.remove(o, do_unlink=True)

house_objs = [o for o in bpy.data.objects if o.type == "MESH"]
print(f"[house] kept {len(house_objs)} objects")
for o in house_objs:
    print(f"   {o.name}: {len(o.data.polygons)} polys, mats={[m.name for m in o.data.materials if m]}")

# Tune materials for gorgeous dusk warm-villa aesthetic!
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    ml = m.name.lower()
    if "glass" in ml or "window" in ml:
        # Warm glowing cottage window glow at dusk!
        bsdf.inputs["Base Color"].default_value = (1.0, 0.80, 0.48, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.72, 0.34, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 2.4
        bsdf.inputs["Roughness"].default_value = 0.20
    elif "roof" in ml:
        bsdf.inputs["Base Color"].default_value = (0.48, 0.20, 0.12, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.82
    elif "mainwall" in ml:
        bsdf.inputs["Base Color"].default_value = (0.86, 0.78, 0.66, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.88
    elif "brick" in ml:
        bsdf.inputs["Base Color"].default_value = (0.50, 0.26, 0.18, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.90
    elif "wood" in ml:
        bsdf.inputs["Roughness"].default_value = 0.78

# Normalize house width to ~8.5 m and seat base cleanly at Z = 0
bpy.context.view_layer.update()
hb0, hb1 = world_bounds(house_objs)
h_sz = hb1 - hb0
h_scale = 8.5 / max(1e-3, max(h_sz.x, h_sz.y))
h_root = bpy.data.objects.new("HouseRoot", None)
bpy.context.collection.objects.link(h_root)
h_inner = bpy.data.objects.new("HouseInner", None)
bpy.context.collection.objects.link(h_inner)
for o in house_objs:
    if o.parent is None:
        o.parent = h_inner
h_inner.parent = h_root
h_inner.location = (-(hb0.x + hb1.x) * 0.5, -(hb0.y + hb1.y) * 0.5, -hb0.z)
h_root.scale = (h_scale, h_scale, h_scale)
bpy.context.view_layer.update()
hb_final0, hb_final1 = world_bounds(house_objs)
print(f"[house] final size = {tuple(round(x, 2) for x in (hb_final1 - hb_final0))}, minZ={hb_final0.z:.3f}")

house_out = os.path.join(out_dir, "house.glb")
bpy.ops.export_scene.gltf(
    filepath=house_out,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8,
    export_draco_position_quantization=12,
    export_draco_normal_quantization=8,
)
print(f"[house] Exported {house_out} ({os.path.getsize(house_out)/1024.0:.1f} kB)")


# ==================== 2. CONIFER TREE (Conifers3.obj -> conifer.glb) ====================
bpy.ops.wm.read_factory_settings(use_empty=True)
tree_dir = r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\tree_raw"
bpy.ops.wm.obj_import(filepath=os.path.join(tree_dir, "Conifers3.obj"))
t_obj = [o for o in bpy.data.objects if o.type == "MESH"][0]

# Check material triangle counts to be 100% certain which slot is trunk vs needles!
counts = {}
for p in t_obj.data.polygons:
    mn = t_obj.data.materials[p.material_index].name if p.material_index < len(t_obj.data.materials) else "?"
    counts[mn] = counts.get(mn, 0) + 1
print(f"[conifer] poly counts by material: {counts}")

# Load & resize textures to 256px and bake VB2X4_opas.jpg opacity directly into RGBA alpha!
import numpy as np
bark_img = bpy.data.images.load(os.path.join(tree_dir, "bark_0028.jpg"), check_existing=True)
if max(bark_img.size) > 256:
    sc = 256.0 / max(bark_img.size)
    bark_img.scale(max(1, int(bark_img.size[0] * sc)), max(1, int(bark_img.size[1] * sc)))
bark_img.pack()

leaf_rgb = bpy.data.images.load(os.path.join(tree_dir, "VB2X4_006.png"), check_existing=True)
leaf_op = bpy.data.images.load(os.path.join(tree_dir, "VB2X4_opas.jpg"), check_existing=True)
SZ = 256
leaf_rgb.scale(SZ, SZ)
leaf_op.scale(SZ, SZ)
rgb_px = np.array(leaf_rgb.pixels[:], dtype=np.float32).reshape((SZ, SZ, 4))
op_px = np.array(leaf_op.pixels[:], dtype=np.float32).reshape((SZ, SZ, 4))
# Multiply/assign luminance alpha from opacity map!
rgb_px[:, :, 3] = np.clip(op_px[:, :, 0] * 1.15, 0.0, 1.0)
leaf_img = bpy.data.images.new("ConiferNeedlesRGBA", width=SZ, height=SZ, alpha=True)
leaf_img.pixels[:] = rgb_px.flatten().tolist()
rgba_tmp = os.path.join(tree_dir, "_needles_rgba.png")
leaf_img.filepath_raw = rgba_tmp
leaf_img.file_format = "PNG"
leaf_img.save()
leaf_img = bpy.data.images.load(rgba_tmp, check_existing=False)
leaf_img.pack()

# Identify which material has more polys (needles) vs fewer (trunk) — assign bark & foliage cleanly!
sorted_mats = sorted(counts.items(), key=lambda kv: kv[1])
trunk_mat_name = sorted_mats[0][0]
for m in t_obj.data.materials:
    if not m:
        continue
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if m.name == trunk_mat_name:
        m.name = "ConiferBark"
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = bark_img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.94
        bsdf.inputs["Metallic"].default_value = 0.0
    else:
        m.name = "ConiferNeedles"
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = leaf_img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tn.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Roughness"].default_value = 0.88
        bsdf.inputs["Metallic"].default_value = 0.0
        # glTF alpha mask so needles render razor-sharp without sorting glitches!
        if hasattr(m, "blend_method"):
            m.blend_method = "CLIP"
        if hasattr(m, "alpha_threshold"):
            m.alpha_threshold = 0.35

# Aggressive mobile decimation: 15,712 -> ~1,400 tris so 12 km pass runs silky-smooth at 60+ FPS on low-end phones!
dec = t_obj.modifiers.new("MobileDec", "DECIMATE")
dec.ratio = 0.09
dec.use_collapse_triangulate = True

# Normalize height to 11.2 m rooted at Z = 0
bpy.context.view_layer.update()
tb0, tb1 = world_bounds([t_obj])
t_sz = tb1 - tb0
t_scale = 11.2 / max(1e-3, t_sz.z)
t_root = bpy.data.objects.new("ConiferRoot", None)
bpy.context.collection.objects.link(t_root)
t_obj.parent = t_root
t_obj.location = (-(tb0.x + tb1.x) * 0.5, -(tb0.y + tb1.y) * 0.5, -tb0.z)
t_root.scale = (t_scale, t_scale, t_scale)

tree_out = os.path.join(out_dir, "conifer.glb")
bpy.ops.export_scene.gltf(
    filepath=tree_out,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8,
    export_draco_position_quantization=11,
    export_draco_normal_quantization=8,
    export_draco_texcoord_quantization=10,
)
print(f"[conifer] Exported {tree_out} ({os.path.getsize(tree_out)/1024.0:.1f} kB)")
