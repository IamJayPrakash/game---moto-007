"""
Headless Blender 5.x script to generate an optimized, Draco-compressed
2025/2026 Ducati Panigale V4 (.glb) for Viper R4 in MOTO — Sunset Pass.

Run:
  blender --background --python art/ducati_v4.py -- public/models/viper-v4.glb

Coordinate convention (Blender Z-up -> glTF/Three.js Y-up via export_yup=True):
  Blender +X (right)  -> Three.js +X (right)
  Blender +Y (front)  -> Three.js -Z (front)
  Blender +Z (up)     -> Three.js +Y (up)
  Wheelbase: 1.46 m (front axle Y=+0.73, rear axle Y=-0.73, wheel R=0.315, ground Z=0)
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.0, roughness=0.5, coat=0.0, coat_rough=0.06,
             alpha=1.0, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_materials():
    return {
        "red": make_mat("DucatiCorsaRed", (0.72, 0.025, 0.025), metallic=0.18, roughness=0.18, coat=1.0, coat_rough=0.05),
        "carbon": make_mat("MatteCarbon", (0.045, 0.050, 0.062), metallic=0.35, roughness=0.38),
        "frame_blk": make_mat("FrameBlack", (0.04, 0.045, 0.055), metallic=0.65, roughness=0.36),
        "engine": make_mat("EngineDark", (0.075, 0.080, 0.095), metallic=0.58, roughness=0.46),
        "silver": make_mat("BrushedSilver", (0.58, 0.61, 0.65), metallic=0.88, roughness=0.28),
        "chrome": make_mat("Chrome", (0.88, 0.90, 0.94), metallic=0.98, roughness=0.08),
        "bronze": make_mat("OliveBronzeClutch", (0.34, 0.28, 0.17), metallic=0.78, roughness=0.32),
        "titanium": make_mat("TitaniumExhaust", (0.54, 0.50, 0.44), metallic=0.90, roughness=0.24),
        "ohlins": make_mat("OhlinsGold", (0.86, 0.56, 0.08), metallic=0.94, roughness=0.16),
        "tire": make_mat("TireRubber", (0.028, 0.030, 0.035), metallic=0.03, roughness=0.84),
        "rim": make_mat("RimGlossBlack", (0.035, 0.040, 0.052), metallic=0.72, roughness=0.18, coat=0.6, coat_rough=0.08),
        "rotor": make_mat("RotorSteel", (0.68, 0.72, 0.77), metallic=0.92, roughness=0.24),
        "seat": make_mat("SeatAlcantara", (0.04, 0.042, 0.048), metallic=0.02, roughness=0.88),
        "glass": make_mat("ClearWindscreen", (0.76, 0.84, 0.92), metallic=0.05, roughness=0.04, coat=1.0, coat_rough=0.03, alpha=0.36),
        "drl": make_mat("LED_DRL", (1.0, 0.98, 0.92), metallic=0.0, roughness=0.1, emission=(1.0, 0.97, 0.90), emission_strength=4.5),
        "tail_led": make_mat("LED_Tail", (1.0, 0.08, 0.05), metallic=0.0, roughness=0.1, emission=(1.0, 0.10, 0.06), emission_strength=3.8),
        "amber": make_mat("AmberReflector", (0.95, 0.42, 0.02), metallic=0.1, roughness=0.2, emission=(0.95, 0.42, 0.02), emission_strength=0.6),
    }


def set_smooth(obj):
    if obj.type != "MESH":
        return
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()


def link(obj, parent=None):
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def add_bevel(obj, width=0.008, segments=2):
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(32)
    return m


def add_subsurf(obj, levels=2):
    m = obj.modifiers.new("Subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    return m


def add_mirror(obj):
    m = obj.modifiers.new("Mirror", "MIRROR")
    m.use_axis[0] = True
    m.use_clip = True
    return m


def make_box(name, size, loc, mat, rot=(0, 0, 0), parent=None, bevel=0.004, segs=2):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link(obj, parent)
    if bevel > 0:
        add_bevel(obj, bevel, segs)
    set_smooth(obj)
    return obj


def make_cyl(name, r, depth, loc, mat, rot=(0, 0, 0), segs=20, parent=None, bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link(obj, parent)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    set_smooth(obj)
    return obj


def make_extruded_poly_yz(name, pts_yz, thickness, x_center, mat, parent=None, bevel=0.008, segs=2, mirror=False):
    """Extrude a closed 2D profile in (Y, Z) along the X axis."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new((x_center - thickness * 0.5, y, z)) for (y, z) in pts_yz]
    face = bm.faces.new(verts)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    ext_verts = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=ext_verts, vec=(thickness, 0.0, 0.0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link(obj, parent)
    if bevel > 0:
        add_bevel(obj, bevel, segs)
    if mirror:
        add_mirror(obj)
    set_smooth(obj)
    return obj


def cut_boolean(target, cutter):
    mod = target.modifiers.new("BoolCut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    bpy.context.view_layer.update()
    # Apply right away so we can discard the cutter cleanly
    bpy.ops.object.select_all(action="DESELECT")
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def make_revolved_tire(name, outer_r, width, rim_r, mat, segs_u=32, segs_v=14, parent=None):
    """Sportbike rounded-crown tire profile revolved around the X axis."""
    # Cross-section in (r, x)
    half_w = width * 0.5
    crown_h = outer_r - rim_r
    profile = []
    for i in range(segs_v + 1):
        t = (i / segs_v) * math.pi  # 0 (left bead) -> pi (right bead)
        ang = t - math.pi * 0.5
        x = math.sin(ang) * half_w
        # Real Pirelli sportbike slightly pointy rounded crown!
        r = rim_r + crown_h * (math.cos(ang) ** 0.72)
        profile.append((x, r))
    # Inner lip closing inside rim
    profile.append((half_w * 0.74, rim_r - 0.008))
    profile.append((-half_w * 0.74, rim_r - 0.008))

    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for u in range(segs_u):
        theta = (u / segs_u) * math.pi * 2
        ct, st = math.cos(theta), math.sin(theta)
        ring = [bm.verts.new((px, pr * ct, pr * st)) for (px, pr) in profile]
        rings.append(ring)
    n_p = len(profile)
    for u in range(segs_u):
        r0 = rings[u]
        r1 = rings[(u + 1) % segs_u]
        for v in range(n_p):
            bm.faces.new((r0[v], r1[v], r1[(v + 1) % n_p], r0[(v + 1) % n_p]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link(obj, parent)
    set_smooth(obj)
    return obj


def make_wheel(prefix, width, is_front, mats, parent):
    """Build detailed 5-Y (10-spoke) Marchesini forged wheel + floating rotors."""
    wheel_r = 0.315
    rim_r = wheel_r * 0.695
    grp = bpy.data.objects.new(prefix, None)
    link(grp, parent)

    make_revolved_tire(f"{prefix}_Tire", wheel_r, width, rim_r, mats["tire"], segs_u=34, segs_v=12, parent=grp)

    # Outer forged alloy rim hoop
    rim_mesh = bpy.data.meshes.new(f"{prefix}_RimHoop")
    bm = bmesh.new()
    segs = 28
    hw = width * 0.33
    r_in = rim_r - 0.018
    r_out = rim_r + 0.004
    rings = []
    for u in range(segs):
        a = (u / segs) * math.pi * 2
        c, s = math.cos(a), math.sin(a)
        rings.append([
            bm.verts.new((-hw, r_out * c, r_out * s)),
            bm.verts.new((hw, r_out * c, r_out * s)),
            bm.verts.new((hw, r_in * c, r_in * s)),
            bm.verts.new((-hw, r_in * c, r_in * s)),
        ])
    for u in range(segs):
        a, b = rings[u], rings[(u + 1) % segs]
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(rim_mesh)
    bm.free()
    rim = bpy.data.objects.new(f"{prefix}_Rim", rim_mesh)
    rim.data.materials.append(mats["rim"])
    link(rim, grp)
    set_smooth(rim)

    # Central wheel hub
    make_cyl(f"{prefix}_Hub", 0.048, width * 0.50, (0, 0, 0), mats["rim"], rot=(0, math.pi / 2, 0), segs=18, parent=grp)

    # Iconic 5-Y (10-spoke) Marchesini forged spokes
    for i in range(5):
        base_a = (i / 5.0) * math.pi * 2
        for sgn in (-1, 1):
            a_mid = base_a + sgn * 0.16
            r_mid = wheel_r * 0.38
            loc = (0, math.cos(a_mid) * r_mid, math.sin(a_mid) * r_mid)
            ang_x = -(base_a + sgn * 0.34)
            make_box(f"{prefix}_Spoke_{i}_{sgn}", (0.015, 0.014, wheel_r * 0.55), loc, mats["rim"],
                     rot=(ang_x + math.pi * 0.5, 0, 0), parent=grp, bevel=0.002, segs=1)

    # Brake rotors (hollow outer disc ring + carrier ring + gold bobbins!)
    def make_rotor(rx, r_ext, r_int, r_hub):
        r_obj = bpy.data.meshes.new(f"{prefix}_Disc_{rx:.2f}")
        bm = bmesh.new()
        n = 28
        t = 0.006
        for i in range(n):
            a0 = (i / n) * math.pi * 2
            a1 = ((i + 1) / n) * math.pi * 2
            for side_x in (-t * 0.5, t * 0.5):
                p0 = (side_x, math.cos(a0) * r_ext, math.sin(a0) * r_ext)
                p1 = (side_x, math.cos(a1) * r_ext, math.sin(a1) * r_ext)
                p2 = (side_x, math.cos(a1) * r_int, math.sin(a1) * r_int)
                p3 = (side_x, math.cos(a0) * r_int, math.sin(a0) * r_int)
                bm.faces.new([bm.verts.new(p) for p in (p0, p1, p2, p3)])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(r_obj)
        bm.free()
        disc = bpy.data.objects.new(f"{prefix}_Rotor_{rx:.2f}", r_obj)
        disc.location = (rx, 0, 0)
        disc.data.materials.append(mats["rotor"])
        link(disc, grp)
        set_smooth(disc)
        # Inner dark carrier + gold floating buttons
        make_cyl(f"{prefix}_Carrier_{rx:.2f}", r_hub, 0.008, (rx, 0, 0), mats["rim"],
                 rot=(0, math.pi / 2, 0), segs=18, parent=grp)
        for b in range(8):
            ba = (b / 8.0) * math.pi * 2
            make_cyl(f"{prefix}_Bob_{rx:.2f}_{b}", 0.007, 0.011,
                     (rx, math.cos(ba) * r_int, math.sin(ba) * r_int),
                     mats["ohlins"], rot=(0, math.pi / 2, 0), segs=8, parent=grp)

    if is_front:
        make_rotor(-width * 0.36, 0.162, 0.118, 0.088)
        make_rotor(width * 0.36, 0.162, 0.118, 0.088)
    else:
        make_rotor(width * 0.36, 0.125, 0.088, 0.068)
        # Rear left sprocket
        make_cyl(f"{prefix}_Sprocket", 0.116, 0.010, (-width * 0.43, 0, 0), mats["silver"],
                 rot=(0, math.pi / 2, 0), segs=22, parent=grp)
    return grp


def build_lofted_shell(name, stations, mat, parent=None, segs=16, subsurf=1, mirror_half=False):
    """Build a smooth closed quad surface lofted through Y-stations:
    each station = (y, z_center, rx_width, rz_height, top_sharp, bot_flat)
    """
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for (y, zc, rx, rz, top_s, bot_f) in stations:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            sx, cz = math.sin(a), math.cos(a)
            x = sx * rx
            z_off = math.copysign(abs(cz) ** (top_s if cz > 0 else bot_f), cz) * rz
            ring.append(bm.verts.new((x, y, zc + z_off)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    # Cap both ends smoothly
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link(obj, parent)
    if subsurf > 0:
        add_subsurf(obj, subsurf)
    set_smooth(obj)
    return obj


def build_panigale_v4():
    reset_scene()
    mats = create_materials()

    root = bpy.data.objects.new("PanigaleV4", None)
    link(root)

    chassis = bpy.data.objects.new("Chassis", None)
    link(chassis, root)

    # ==================== 1. CLEAN SCULPTED CRIMSON SIDE FAIRINGS (Photo 1!) ====================
    # Extrude side profile along X with rich bevel, then Mirror so both flanks are identical!
    fairing_yz = [
        (0.98, 0.72),   # razor shark-nose tip
        (0.88, 0.84),   # brow rising to windscreen
        (0.70, 0.90),   # windscreen shoulder
        (0.50, 0.85),   # upper cheek sweeping back
        (0.35, 0.70),   # V-cutout opening around matte-black front frame spar!
        (0.18, 0.56),   # sculpted engine side cheek crease
        (0.09, 0.37),   # sweeping behind olive-bronze clutch cover
        (-0.04, 0.23),  # rear fairing corner meeting titanium belly exhaust
        (0.42, 0.22),   # straight crisp race belly keel
        (0.47, 0.40),   # deep wheel arch clearing front tire & forks!
        (0.56, 0.58),   # swept underside cheek beneath red biplane winglet
        (0.76, 0.64),   # aerodynamic underside chin
        (0.91, 0.66),   # tucks up into twin-eye nose
    ]
    fair = make_extruded_poly_yz("FairingSide", fairing_yz, 0.062, 0.176, mats["red"],
                                 parent=chassis, bevel=0.022, segs=3, mirror=True)
    # Recessed lower belly keel connecting left/right fairings + dark radiator void
    make_box("BellyKeel", (0.31, 0.40, 0.058), (0.0, 0.20, 0.24), mats["carbon"], parent=chassis, bevel=0.008)
    make_box("RadiatorCore", (0.29, 0.05, 0.30), (0.0, 0.42, 0.43), mats["engine"], rot=(0.40, 0, 0), parent=chassis, bevel=0.004)

    # Smooth subdivided front nose cowl bridging cheeks + central ram-air duct
    nose_stations = [
        (0.995, 0.715, 0.068, 0.044, 0.70, 0.90),
        (0.84,  0.755, 0.190, 0.100, 0.72, 0.95),
        (0.64,  0.790, 0.215, 0.112, 0.75, 0.94),
        (0.44,  0.785, 0.172, 0.095, 0.80, 0.90),
    ]
    build_lofted_shell("NoseCowl", nose_stations, mats["red"], parent=chassis, segs=18, subsurf=1)
    make_box("RamAirDuct", (0.145, 0.08, 0.042), (0.0, 0.96, 0.688), mats["carbon"], parent=chassis, bevel=0.004)

    # Fierce slanted twin-eye LED DRL headlights (Photos 2 & 3!)
    for sx in (-1, 1):
        make_box(f"EyeHousing_{sx}", (0.125, 0.032, 0.038), (sx * 0.118, 0.940, 0.735),
                 mats["carbon"], rot=(0.0, sx * 0.30, sx * -0.24), parent=chassis, bevel=0.004)
        make_box(f"EyeDRL_{sx}", (0.110, 0.018, 0.013), (sx * 0.118, 0.952, 0.742),
                 mats["drl"], rot=(0.0, sx * 0.30, sx * -0.24), parent=chassis, bevel=0.002)

    # Integrated ALL-RED glossy biplane Ducati Corse winglets (Photos 1, 2 & 3!)
    for sx in (-1, 1):
        make_box(f"WingUpper_{sx}", (0.185, 0.112, 0.013), (sx * 0.285, 0.80, 0.715),
                 mats["red"], rot=(-0.06, sx * 0.09, sx * -0.28), parent=chassis, bevel=0.004)
        make_box(f"WingLower_{sx}", (0.165, 0.102, 0.012), (sx * 0.270, 0.75, 0.648),
                 mats["red"], rot=(-0.04, sx * 0.05, sx * -0.28), parent=chassis, bevel=0.004)
        make_box(f"WingTip_{sx}", (0.013, 0.108, 0.072), (sx * 0.362, 0.775, 0.680),
                 mats["red"], rot=(0.22, 0.0, sx * -0.28), parent=chassis, bevel=0.003)

    # Sculpted muscular fuel tank with real Subsurf compound curvature (Photo 1!)
    tank_stations = [
        (0.45,  0.80, 0.115, 0.085, 0.75, 0.95),
        (0.28,  0.90, 0.185, 0.132, 0.66, 0.98),
        (0.08,  0.92, 0.195, 0.138, 0.62, 0.96),
        (-0.10, 0.87, 0.155, 0.110, 0.72, 0.92),
        (-0.22, 0.79, 0.110, 0.068, 0.85, 0.90),
    ]
    build_lofted_shell("FuelTank", tank_stations, mats["red"], parent=chassis, segs=18, subsurf=2)
    make_cyl("FuelCap", 0.044, 0.014, (0.0, 0.22, 1.032), mats["silver"], segs=16, parent=chassis)

    # Scooped matte-black Alcantara rider seat flowing smoothly into tail
    seat_yz = [
        (-0.04, 0.79), (-0.22, 0.74), (-0.42, 0.80), (-0.46, 0.86), (-0.34, 0.74), (-0.04, 0.73)
    ]
    make_extruded_poly_yz("Seat", seat_yz, 0.19, 0.0, mats["seat"], parent=chassis, bevel=0.020, segs=3)

    # Razor-sharp floating Panigale V4 hollow red tail section (ZERO pipes underneath!)
    tail_yz = [
        (-0.34, 0.80), (-0.54, 0.91), (-0.96, 1.04), (-0.86, 0.95), (-0.58, 0.84), (-0.34, 0.73)
    ]
    make_extruded_poly_yz("Tail", tail_yz, 0.155, 0.0, mats["red"], parent=chassis, bevel=0.028, segs=3)

    # Twin glowing red LED tail blades tucked under tail lip
    for sx in (-1, 1):
        make_box(f"TailLED_{sx}", (0.056, 0.022, 0.020), (sx * 0.058, -0.92, 0.985),
                 mats["tail_led"], rot=(0, sx * -0.32, 0), parent=chassis, bevel=0.003)

    # Sleek black tail-tidy hanger boom (Photo 1!)
    make_box("TailBoom", (0.036, 0.30, 0.024), (0.0, -0.94, 0.91), mats["carbon"], rot=(0.24, 0, 0), parent=chassis, bevel=0.004)
    make_box("PlateBracket", (0.034, 0.018, 0.14), (0.0, -1.08, 0.81), mats["carbon"], rot=(-0.34, 0, 0), parent=chassis, bevel=0.003)

    # Tall clear swept racing windscreen (exact Photo 1 angle!)
    ws_mesh = bpy.data.meshes.new("Windscreen")
    bm = bmesh.new()
    # Curved dome sheet sweeping straight up & back from nose brow
    nu, nv = 12, 8
    grid = []
    for iv in range(nv + 1):
        vt = iv / nv  # 0 (front nose lip) -> 1 (top edge)
        y = 0.83 - vt * 0.34
        z_base = 0.83 + (vt ** 0.82) * 0.33
        w = 0.175 * (1.0 - 0.18 * vt)
        row = []
        for iu in range(nu + 1):
            ut = (iu / nu) * 2.0 - 1.0  # -1..1
            x = ut * w
            # Double-bubble racing screen curvature
            arch = (1.0 - ut * ut) * (0.055 + 0.022 * vt)
            row.append(bm.verts.new((x, y + arch * 0.45, z_base + arch)))
        grid.append(row)
    for iv in range(nv):
        for iu in range(nu):
            bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ws_mesh)
    bm.free()
    ws = bpy.data.objects.new("Windscreen", ws_mesh)
    ws.data.materials.append(mats["glass"])
    link(ws, chassis)
    sol = ws.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.004
    set_smooth(ws)

    # Sleek matte-black rear-view mirror stalks & aero pods (Photo 1!)
    for sx in (-1, 1):
        make_cyl(f"MirrorStalk_{sx}", 0.008, 0.14, (sx * 0.185, 0.60, 0.92), mats["carbon"],
                 rot=(0.0, sx * 0.50, 0.0), segs=8, parent=chassis)
        make_box(f"MirrorPod_{sx}", (0.095, 0.036, 0.052), (sx * 0.24, 0.60, 0.985),
                 mats["carbon"], parent=chassis, bevel=0.012, segs=3)

    # ==================== 2. ENGINE, OLIVE-BRONZE CLUTCH, BLACK FRAME & SILVER REARSET ====================
    make_box("EngineBlock", (0.26, 0.44, 0.34), (0.0, 0.02, 0.48), mats["engine"], parent=chassis, bevel=0.018)

    # Big iconic round olive-bronze magnesium clutch cover w/ concentric rib & 10 bolts! (Photo 1!)
    make_cyl("ClutchOuter", 0.108, 0.058, (0.145, 0.01, 0.41), mats["bronze"], rot=(0, math.pi / 2, 0), segs=26, parent=chassis, bevel=0.006)
    make_cyl("ClutchInner", 0.056, 0.072, (0.150, 0.01, 0.41), mats["bronze"], rot=(0, math.pi / 2, 0), segs=20, parent=chassis, bevel=0.004)
    make_cyl("ClutchRing", 0.076, 0.016, (0.172, 0.01, 0.41), mats["engine"], rot=(0, math.pi / 2, 0), segs=22, parent=chassis)
    for b in range(10):
        a = (b / 10.0) * math.pi * 2
        make_cyl(f"ClutchBolt_{b}", 0.006, 0.014, (0.178, 0.01 + math.cos(a) * 0.094, 0.41 + math.sin(a) * 0.094),
                 mats["silver"], rot=(0, math.pi / 2, 0), segs=6, parent=chassis)
    make_cyl("StatorCover", 0.092, 0.050, (-0.145, -0.01, 0.41), mats["bronze"], rot=(0, math.pi / 2, 0), segs=22, parent=chassis, bevel=0.006)

    # Sleek matte-black diagonal Front Frame spars
    frame_yz = [(0.48, 0.76), (0.02, 0.63), (-0.16, 0.44), (-0.11, 0.40), (0.05, 0.56), (0.46, 0.68)]
    make_extruded_poly_yz("FrontFrame", frame_yz, 0.028, 0.145, mats["frame_blk"], parent=chassis, bevel=0.005, mirror=True)

    # Machined silver aluminum rearset bracket with real Boolean cutout!
    rs_yz = [(-0.08, 0.36), (-0.28, 0.44), (-0.22, 0.52), (-0.08, 0.43)]
    rs_obj = make_extruded_poly_yz("Rearset", rs_yz, 0.016, 0.165, mats["silver"], parent=chassis, bevel=0.003)
    rs_cut = make_box("RSCut", (0.06, 0.09, 0.045), (0.165, -0.17, 0.44), mats["silver"], rot=(-0.38, 0, 0), bevel=0)
    cut_boolean(rs_obj, rs_cut)
    add_mirror(rs_obj)
    for sx in (-1, 1):
        make_cyl(f"Footpeg_{sx}", 0.011, 0.078, (sx * 0.205, -0.21, 0.41), mats["chrome"],
                 rot=(0, math.pi / 2, 0), segs=10, parent=chassis)

    # ==================== 3. BRUSHED-SILVER HOLLOW SWINGARM (BOOLEAN HOLE — Photo 1!) ====================
    sw_yz = [
        (-0.21, 0.46), (-0.48, 0.49), (-0.77, 0.39), (-0.77, 0.25), (-0.48, 0.24), (-0.21, 0.28)
    ]
    sw_obj = make_extruded_poly_yz("HollowSwingarm", sw_yz, 0.032, 0.128, mats["silver"], parent=chassis, bevel=0.007)
    sw_cut_yz = [(-0.32, 0.40), (-0.63, 0.38), (-0.63, 0.29), (-0.32, 0.31)]
    sw_cutter = make_extruded_poly_yz("SwingCut", sw_cut_yz, 0.12, 0.128, mats["silver"], bevel=0)
    cut_boolean(sw_obj, sw_cutter)
    add_mirror(sw_obj)

    make_box("RearCaliper", (0.036, 0.058, 0.068), (0.098, -0.68, 0.38), mats["silver"], parent=chassis, bevel=0.005)
    make_box("ChainTop", (0.014, 0.56, 0.015), (-0.105, -0.46, 0.405), mats["carbon"], rot=(-0.06, 0, 0), parent=chassis, bevel=0.002)
    make_box("ChainBot", (0.014, 0.55, 0.015), (-0.105, -0.46, 0.245), mats["carbon"], rot=(0.08, 0, 0), parent=chassis, bevel=0.002)

    # Tight curved matte-black rear tire hugger
    hug_mesh = bpy.data.meshes.new("RearHugger")
    bm = bmesh.new()
    hr, hw = 0.338, 0.088
    rows = []
    for i in range(13):
        a = math.radians(15 + i * 7.5)
        y = -0.73 + math.cos(a) * hr
        z = 0.315 + math.sin(a) * hr
        rows.append([bm.verts.new((-hw, y, z)), bm.verts.new((hw, y, z))])
    for i in range(len(rows) - 1):
        bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hug_mesh)
    bm.free()
    hug = bpy.data.objects.new("RearHugger", hug_mesh)
    hug.data.materials.append(mats["carbon"])
    link(hug, chassis)
    hug.modifiers.new("Solidify", "SOLIDIFY").thickness = 0.008
    set_smooth(hug)

    # ==================== 4. TITANIUM UNDERBELLY EXHAUST CHAMBER (Photo 1!) ====================
    ex_yz = [(0.20, 0.22), (0.14, 0.33), (-0.18, 0.31), (-0.25, 0.21), (-0.18, 0.16), (0.14, 0.17)]
    make_extruded_poly_yz("UnderbellyExhaust", ex_yz, 0.27, 0.0, mats["titanium"], parent=chassis, bevel=0.024, segs=3)
    make_cyl("ExhaustTip", 0.036, 0.08, (0.14, -0.26, 0.21), mats["carbon"], rot=(math.pi / 2, 0, 0), segs=14, parent=chassis)

    # ==================== 5. REAR WHEEL (exact local pivot at axle!) ====================
    rear_w = make_wheel("RearWheel", 0.22, False, mats, root)
    rear_w.location = (0.0, -0.73, 0.315)

    # ==================== 6. STEER PIVOT (GOLD ÖHLINS + FENDER + BARS + FRONT WHEEL!) ====================
    steer = bpy.data.objects.new("SteerPivot", None)
    steer.location = (0.0, 0.56, 0.74)
    link(steer, root)

    for sx in (-1, 1):
        make_cyl(f"ForkUpper_{sx}", 0.027, 0.44, (sx * 0.118, 0.055, -0.14), mats["ohlins"], rot=(-0.36, 0, 0), segs=16, parent=steer)
        make_cyl(f"ForkLower_{sx}", 0.021, 0.30, (sx * 0.118, 0.13, -0.35), mats["chrome"], rot=(-0.36, 0, 0), segs=14, parent=steer)
        make_box(f"ForkFoot_{sx}", (0.042, 0.058, 0.068), (sx * 0.118, 0.17, -0.425), mats["carbon"], parent=steer, bevel=0.005)
        make_box(f"BremboCal_{sx}", (0.036, 0.058, 0.092), (sx * 0.092, 0.05, -0.405), mats["silver"], rot=(0.38, 0, 0), parent=steer, bevel=0.006)
        make_cyl(f"AmberReflector_{sx}", 0.024, 0.012, (sx * 0.146, 0.12, -0.325), mats["amber"], rot=(0, math.pi / 2, 0), segs=14, parent=steer)

    make_box("TripleClamp", (0.30, 0.12, 0.028), (0.0, -0.01, 0.07), mats["silver"], parent=steer, bevel=0.005)
    for sx in (-1, 1):
        make_cyl(f"ClipOn_{sx}", 0.013, 0.18, (sx * 0.18, -0.045, 0.076), mats["silver"],
                 rot=(0.15, math.pi / 2, sx * -0.26), segs=10, parent=steer)
        make_cyl(f"Grip_{sx}", 0.018, 0.105, (sx * 0.23, -0.065, 0.080), mats["tire"],
                 rot=(0.0, math.pi / 2, sx * -0.28), segs=10, parent=steer)
        make_box(f"LeverGuard_{sx}", (0.012, 0.088, 0.014), (sx * 0.285, -0.025, 0.082), mats["carbon"], parent=steer, bevel=0.002)

    # Gloss red front mudguard hugging front tire cleanly!
    fm_mesh = bpy.data.meshes.new("FrontFender")
    bm = bmesh.new()
    fr, fhw = 0.336, 0.078
    frows = []
    for i in range(15):
        a = math.radians(42 + i * 7.8)
        y = 0.17 + math.cos(a) * fr
        z = -0.425 + math.sin(a) * fr
        frows.append([bm.verts.new((-fhw, y, z)), bm.verts.new((fhw, y, z))])
    for i in range(len(frows) - 1):
        bm.faces.new((frows[i][0], frows[i][1], frows[i + 1][1], frows[i + 1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(fm_mesh)
    bm.free()
    ff = bpy.data.objects.new("FrontFender", fm_mesh)
    ff.data.materials.append(mats["red"])
    link(ff, steer)
    ff.modifiers.new("Solidify", "SOLIDIFY").thickness = 0.010
    set_smooth(ff)
    for sx in (-1, 1):
        make_box(f"FenderDrop_{sx}", (0.015, 0.115, 0.165), (sx * 0.082, 0.12, -0.345),
                 mats["red"], rot=(-0.24, 0, 0), parent=steer, bevel=0.005)

    # Front wheel (child of SteerPivot, exact local offset!)
    front_w = make_wheel("FrontWheel", 0.145, True, mats, steer)
    front_w.location = (0.0, 0.17, -0.425)


def export_glb(out_path):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"[ducati_v4.py] Exported {out_path} ({size_kb:.1f} kB)")


if __name__ == "__main__":
    out_file = "public/models/viper-v4.glb"
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if args:
            out_file = args[0]
    build_panigale_v4()
    export_glb(out_file)
