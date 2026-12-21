"""
Optimize and Draco-compress Dieselpunk Motorbike (by TheAlex) from FBX + PBR textures
into public/models/dieselpunk.glb for MOTO — Sunset Pass.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

out_file = "public/models/dieselpunk.glb"
if "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1:]
    if args:
        out_file = args[0]

fbx_path = r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\dieselpunk_raw\source\bike.fbx"
tex_dir = r"C:\Users\iammr\.gemini\antigravity\brain\c05f5ade-7457-49f6-8abf-5965a26c9a32\scratch\dieselpunk_raw\textures"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx_path)

# Build one crisp shared PBR material from the author's original textures, scaled to 512px max!
mat = bpy.data.materials.new("DieselpunkPBR")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")

def load_tex(fname, colorspace="sRGB", max_sz=512):
    p = os.path.join(tex_dir, fname)
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = colorspace
    if img.size[0] > max_sz or img.size[1] > max_sz:
        sc = max_sz / float(max(img.size[0], img.size[1]))
        img.scale(max(1, int(img.size[0] * sc)), max(1, int(img.size[1] * sc)))
    img.pack()
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    return node

bc = load_tex("bike_DefaultMaterial_BaseColor.png", "sRGB", 512)
mt = load_tex("bike_DefaultMaterial_Metallic.png", "Non-Color", 512)
rg = load_tex("bike_DefaultMaterial_Roughness.png", "Non-Color", 512)
nm = load_tex("bike_DefaultMaterial_Normal.png", "Non-Color", 512)
if bc:
    nt.links.new(bc.outputs["Color"], bsdf.inputs["Base Color"])
if mt:
    nt.links.new(mt.outputs["Color"], bsdf.inputs["Metallic"])
if rg:
    nt.links.new(rg.outputs["Color"], bsdf.inputs["Roughness"])
if nm:
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.85
    nt.links.new(nm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

# Assign material & warm glow headlight
hl_mat = bpy.data.materials.new("DieselHeadlight")
hl_mat.use_nodes = True
hbs = hl_mat.node_tree.nodes.get("Principled BSDF")
hbs.inputs["Base Color"].default_value = (1.0, 0.90, 0.65, 1.0)
if "Emission Color" in hbs.inputs:
    hbs.inputs["Emission Color"].default_value = (1.0, 0.88, 0.58, 1.0)
    hbs.inputs["Emission Strength"].default_value = 4.0

for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    o.data.materials.clear()
    if "headlight" in o.name.lower():
        o.data.materials.append(mat)
    else:
        o.data.materials.append(mat)

# Rotate -X front -> +Y front (-90 deg around Z -> Three.js -Z front!)
def wbounds(obj):
    bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    bmin = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    bmax = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    return bmin, bmax

hf = bpy.data.objects.get("hub_front")
hr = bpy.data.objects.get("hub_rear")
wh = bpy.data.objects.get("wheel")
hb = bpy.data.objects.get("handlebars")
hf0, hf1 = wbounds(hf)
hr0, hr1 = wbounds(hr)
wb_raw = abs(((hf0.x + hf1.x) * 0.5) - ((hr0.x + hr1.x) * 0.5))
mid_x = ((hf0.x + hf1.x) * 0.5 + (hr0.x + hr1.x) * 0.5) * 0.5
w0, w1 = wbounds(wh)
min_z_raw = w0.z
scale = 1.54 / wb_raw  # slightly longer beefy cruiser/dieselpunk stance!

root = bpy.data.objects.new("DieselRoot", None)
bpy.context.collection.objects.link(root)
for o in list(bpy.data.objects):
    if o != root and o.parent is None:
        o.parent = root

# Center bike along X=mid_x, ground at Z=min_z_raw, then rotate -90 deg around Z so -X becomes +Y (front!)
inner = bpy.data.objects.new("DieselInner", None)
bpy.context.collection.objects.link(inner)
for o in list(root.children):
    o.parent = inner
inner.parent = root
inner.location = (-mid_x, 0.0, -min_z_raw)
root.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
root.scale = (scale, scale, scale)

# Log exact grip + seat positions in Three.js coordinates (x, z, -y) after transform!
bpy.context.view_layer.update()
def to_three(o):
    b0, b1 = wbounds(o)
    c = (b0 + b1) * 0.5
    s = b1 - b0
    return (round(c.x, 3), round(c.z, 3), round(-c.y, 3)), (round(s.x, 3), round(s.z, 3), round(s.y, 3))

print("Dieselpunk normalized metrics (Three.js coords):")
for n in ("handlebars", "seat", "hub_front", "hub_rear", "wheel"):
    if n in bpy.data.objects:
        print(f"  {n:12s} center={to_three(bpy.data.objects[n])[0]} sz={to_three(bpy.data.objects[n])[1]}")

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
    export_image_quality=80,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
    export_draco_position_quantization=12,
    export_draco_normal_quantization=9,
    export_draco_texcoord_quantization=11,
)
print(f"[optimize_dieselpunk.py] Exported {out_file} ({os.path.getsize(out_file)/1024.0:.1f} kB)")
