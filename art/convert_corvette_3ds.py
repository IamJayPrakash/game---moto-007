"""
Pure-Python .3ds importer + material merger + Draco GLB exporter for
Corvette 427 Carmageddon Tuning (by Vyacheslav) -> public/models/corvette-427.glb.

Run:
  blender --background --python art/convert_corvette_3ds.py -- "<path>/427.3ds" "<tex_dir>" public/models/corvette-427.glb
"""
import math
import os
import struct
import sys
import bpy
import bmesh

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
src_3ds = args[0] if len(args) > 0 else "427.3ds"
tex_dir = args[1] if len(args) > 1 else os.path.dirname(src_3ds)
out_glb = args[2] if len(args) > 2 else "public/models/corvette-427.glb"

data = open(src_3ds, "rb").read()
total_len = len(data)


def read_cstr(pos):
    end = data.index(b"\x00", pos)
    return data[pos:end].decode("latin1", "ignore"), end + 1


def read_color(pos, end):
    while pos + 6 <= end:
        cid, clen = struct.unpack_from("<HI", data, pos)
        if cid == 0x0011:
            r, g, b = struct.unpack_from("<BBB", data, pos + 6)
            return (r / 255.0, g / 255.0, b / 255.0)
        if cid == 0x0010:
            return struct.unpack_from("<fff", data, pos + 6)
        pos += max(6, clen)
    return (0.65, 0.65, 0.65)


raw_mats = {}
raw_meshes = []


def parse_chunks(pos, end, ctx):
    while pos + 6 <= end:
        cid, clen = struct.unpack_from("<HI", data, pos)
        if clen < 6 or pos + clen > end:
            break
        cs, ce = pos + 6, pos + clen
        if cid in (0x4D4D, 0x3D3D):
            parse_chunks(cs, ce, ctx)
        elif cid == 0xAFFF:
            m = {"name": "", "color": (0.65, 0.65, 0.65), "tex": None}
            parse_chunks(cs, ce, {"mat": m})
            if m["name"]:
                raw_mats[m["name"]] = m
        elif cid == 0xA000 and "mat" in ctx:
            ctx["mat"]["name"], _ = read_cstr(cs)
        elif cid == 0xA020 and "mat" in ctx:
            ctx["mat"]["color"] = read_color(cs, ce)
        elif cid == 0xA200 and "mat" in ctx:
            parse_chunks(cs, ce, ctx)
        elif cid == 0xA300 and "mat" in ctx:
            ctx["mat"]["tex"], _ = read_cstr(cs)
        elif cid == 0x4000:
            name, nxt = read_cstr(cs)
            parse_chunks(nxt, ce, {"obj_name": name})
        elif cid == 0x4100 and "obj_name" in ctx:
            obj = {"name": ctx["obj_name"], "verts": [], "faces": [], "uvs": [], "mat_groups": []}
            parse_chunks(cs, ce, {"mesh": obj})
            if obj["verts"] and obj["faces"]:
                raw_meshes.append(obj)
        elif cid == 0x4110 and "mesh" in ctx:
            cnt = struct.unpack_from("<H", data, cs)[0]
            ctx["mesh"]["verts"] = [struct.unpack_from("<fff", data, cs + 2 + i * 12) for i in range(cnt)]
        elif cid == 0x4120 and "mesh" in ctx:
            cnt = struct.unpack_from("<H", data, cs)[0]
            p = cs + 2
            ctx["mesh"]["faces"] = [struct.unpack_from("<HHH", data, p + i * 8) for i in range(cnt)]
            parse_chunks(p + cnt * 8, ce, ctx)
        elif cid == 0x4130 and "mesh" in ctx:
            mname, p = read_cstr(cs)
            cnt = struct.unpack_from("<H", data, p)[0]
            fidxs = [struct.unpack_from("<H", data, p + 2 + i * 2)[0] for i in range(cnt)]
            ctx["mesh"]["mat_groups"].append((mname, fidxs))
        elif cid == 0x4140 and "mesh" in ctx:
            cnt = struct.unpack_from("<H", data, cs)[0]
            ctx["mesh"]["uvs"] = [struct.unpack_from("<ff", data, cs + 2 + i * 8) for i in range(cnt)]
        pos = ce


parse_chunks(0, total_len, {})
print(f"Parsed {len(raw_meshes)} meshes, {len(raw_mats)} materials, {sum(len(m['faces']) for m in raw_meshes):,} tris")

# Compute global bounds for uniform normalization (length ~4.25m, bottom at Z=0, centered X/Y)
xs = [v[0] for m in raw_meshes for v in m["verts"]]
ys = [v[1] for m in raw_meshes for v in m["verts"]]
zs = [v[2] for m in raw_meshes for v in m["verts"]]
min_x, max_x = min(xs), max(xs)
min_y, max_y = min(ys), max(ys)
min_z = min(zs)
mid_x = (min_x + max_x) * 0.5
mid_y = (min_y + max_y) * 0.5
scale = 4.25 / max(1e-4, (max_y - min_y))
print(f"Normalizing: scale={scale:.4f}, mid=({mid_x:.2f},{mid_y:.2f}), minZ={min_z:.3f}")

# Build Blender scene merging all faces by material name -> ~20 draw calls instead of 1,276!
bpy.ops.wm.read_factory_settings(use_empty=True)
tex_files = {f.lower(): os.path.join(tex_dir, f) for f in os.listdir(tex_dir) if f.lower().endswith((".png", ".jpg", ".jpeg"))}


def make_material(mname):
    info = raw_mats.get(mname, {"color": (0.45, 0.45, 0.48), "tex": None})
    ml = mname.lower()
    mat = bpy.data.materials.new(mname)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    col = info["color"]
    tex_file = tex_files.get((info["tex"] or "").lower())

    if tex_file and os.path.exists(tex_file):
        img = bpy.data.images.load(tex_file, check_existing=True)
        if img.size[0] > 256 or img.size[1] > 256:
            sc = 256.0 / float(max(img.size[0], img.size[1]))
            img.scale(max(1, int(img.size[0] * sc)), max(1, int(img.size[1] * sc)))
        img.pack()
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = img
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        # Sensible automotive PBR tuning for untextured .3ds colors (which often default black for chrome/rubber!)
        if "chrome" in ml:
            bsdf.inputs["Base Color"].default_value = (0.85, 0.87, 0.90, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.96
            bsdf.inputs["Roughness"].default_value = 0.14
        elif "rubber" in ml:
            bsdf.inputs["Base Color"].default_value = (0.04, 0.04, 0.045, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.88
        elif "window" in ml or "glass" in ml:
            bsdf.inputs["Base Color"].default_value = (0.08, 0.11, 0.16, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.65
            bsdf.inputs["Roughness"].default_value = 0.06
            bsdf.inputs["Alpha"].default_value = 0.52
        elif "frontcol" in ml or "body" in ml:
            # Iconic Carmageddon dark charcoal / satin crimson-accented muscle paint!
            bsdf.inputs["Base Color"].default_value = (0.14, 0.15, 0.18, 1.0) if "frontcol" in ml else (*col, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.62
            bsdf.inputs["Roughness"].default_value = 0.22
            if "Coat Weight" in bsdf.inputs:
                bsdf.inputs["Coat Weight"].default_value = 1.0
                bsdf.inputs["Coat Roughness"].default_value = 0.06
        elif "carbon" in ml:
            bsdf.inputs["Base Color"].default_value = (0.05, 0.055, 0.065, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.35
            bsdf.inputs["Roughness"].default_value = 0.32
        elif "black" in ml:
            bsdf.inputs["Base Color"].default_value = (0.04, 0.045, 0.055, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.42
        else:
            bsdf.inputs["Base Color"].default_value = (*col, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.45
            bsdf.inputs["Roughness"].default_value = 0.36

    if "tail" in ml:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.12, 0.06, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 3.2
    elif "indica" in ml:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.65, 0.12, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 1.6
    return mat


# Group vertex/face buffers by material name
buckets = {}
for m in raw_meshes:
    # Skip microscopic 5,200-tri emblem Mesh622 (0.18x0.08x0.03)
    if m["name"] == "Mesh622":
        continue
    verts = m["verts"]
    uvs = m["uvs"]
    faces = m["faces"]
    has_uv = len(uvs) == len(verts)

    # Map each face index to its material
    f_mat = ["Default"] * len(faces)
    for mname, fidxs in m["mat_groups"]:
        for fi in fidxs:
            if 0 <= fi < len(faces):
                f_mat[fi] = mname

    for fi, (a, b, c) in enumerate(faces):
        if a >= len(verts) or b >= len(verts) or c >= len(verts):
            continue
        mn = f_mat[fi]
        if mn not in buckets:
            buckets[mn] = {"verts": [], "uvs": [], "faces": []}
        bk = buckets[mn]
        base = len(bk["verts"])
        for vi in (a, b, c):
            vx, vy, vz = verts[vi]
            # Normalize & rotate 180 deg around Z so -Y front becomes +Y (Three.js -Z front!)
            nx = -(vx - mid_x) * scale
            ny = -(vy - mid_y) * scale
            nz = (vz - min_z) * scale
            bk["verts"].append((nx, ny, nz))
            bk["uvs"].append(uvs[vi] if has_uv else (0.0, 0.0))
        bk["faces"].append((base, base + 1, base + 2))

created = 0
for mname, bk in buckets.items():
    if not bk["faces"]:
        continue
    me = bpy.data.meshes.new(f"C427_{mname}")
    me.from_pydata(bk["verts"], [], bk["faces"])
    uv_layer = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uv_layer.data[li].uv = bk["uvs"][vi]
    # Weld shared vertices for true smooth normals + ~60% smaller Draco .glb!
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    ob = bpy.data.objects.new(f"C427_{mname}", me)
    ob.data.materials.append(make_material(mname))
    bpy.context.collection.objects.link(ob)
    if len(me.polygons) > 2200:
        mod = ob.modifiers.new("Dec", "DECIMATE")
        mod.ratio = 0.36
        mod.use_collapse_triangulate = True
    created += 1

print(f"Merged into {created} material draw-call objects!")

# Export Draco-compressed GLB!
os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_image_quality=72,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=9,
    export_draco_position_quantization=11,
    export_draco_normal_quantization=8,
    export_draco_texcoord_quantization=10,
)
print(f"[convert_corvette_3ds.py] Exported {out_glb} ({os.path.getsize(out_glb)/1024.0:.1f} kB)")
