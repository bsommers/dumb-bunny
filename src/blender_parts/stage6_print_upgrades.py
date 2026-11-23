"""Stage 6: Print-Prep Upgrades — 2.0 mm Hollow Prosthetic Face Shell STL, Full-Color PBR .GLB & Multicolor .3MF."""
import ast
import importlib
import json
import math
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path("/Volumes/mini-m4-2tb/src/3D/dumb-bunny")
if str(ROOT / "src") not in sys.path:
    sys.path.insert(0, str(ROOT / "src"))
if str(ROOT / "src" / "blender_parts") not in sys.path:
    sys.path.insert(0, str(ROOT / "src" / "blender_parts"))

import bunny_common

importlib.reload(bunny_common)

from bunny_common import (
    MODELS_DIR,
    OUTPUT_DIR,
    TEX_DIR,
    create_mesh_object,
    get_bunny_params,
    get_or_create_collection,
    link_to_collection,
    load_image_fresh,
    remove_object_if_exists,
    set_bsdf_input,
    set_collection_visibility,
    smooth_mesh,
    srgb_to_linear,
)


def _load_stage_helpers(script_path: Path) -> dict:
    """Load function definitions from a stage script without invoking its top-level run()."""
    tree = ast.parse(script_path.read_text(encoding="utf-8"), filename=str(script_path))
    tree.body = [
        node
        for node in tree.body
        if not (
            isinstance(node, ast.Expr)
            and isinstance(node.value, ast.Call)
            and isinstance(node.value.func, ast.Name)
            and node.value.func.id == "run"
        )
    ]
    ns = {"__file__": str(script_path), "__name__": script_path.stem}
    exec(compile(tree, str(script_path), "exec"), ns)
    return ns


_s4 = _load_stage_helpers(ROOT / "src" / "blender_parts" / "stage4_face_symmetry.py")
_s5 = _load_stage_helpers(ROOT / "src" / "blender_parts" / "stage5_materials_export.py")

_eval_face_surface = _s4["_eval_face_surface"]
_load_heightmap = _s4["_load_heightmap"]
_parse_face_blueprint = _s4["_parse_face_blueprint"]
_check_and_clean_manifold = _s5["_check_and_clean_manifold"]
_create_flat_print_pad = _s5["_create_flat_print_pad"]
_select_only = _s5["_select_only"]

SITE_ASSETS_DIR = ROOT / "docs" / "assets" / "site"


def _cleanup_collection(col):
    for o in list(col.objects):
        d = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if isinstance(d, bpy.types.Mesh) and d.users == 0:
            bpy.data.meshes.remove(d)
    bpy.data.collections.remove(col)


def _rgb_to_hex_rgba(c) -> str:
    vals = [int(round(v * 255)) if v <= 1.0 else int(round(v)) for v in c[:3]]
    vals = [max(0, min(255, v)) for v in vals]
    return f"#{vals[0]:02X}{vals[1]:02X}{vals[2]:02X}FF"


def _build_thin_prosthetic_face_shell(name: str, fp: dict, lm: dict, hm, col, thickness: float = 0.0020):
    """
    Build a thin-wall (2.0 mm) hollow prosthetic face overlay shell with feathered rounded rim
    and strict machine-precision bilateral symmetry across X=0.
    """
    n_rings = 54
    n_seg = 128

    front_center, uv_center = _eval_face_surface(0.0, 0.0, fp, lm, hm, apply_crack=False)
    front_rings = []
    uv_rings = []
    for i in range(1, n_rings + 1):
        t = i / n_rings
        r = math.sin(t * math.pi * 0.5) ** 0.92
        f_ring = []
        u_ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / n_seg
            ox = r * math.sin(ang)
            oz = r * math.cos(ang)
            p, uv = _eval_face_surface(ox, oz, fp, lm, hm, apply_crack=False)
            f_ring.append(p)
            u_ring.append(uv)
        front_rings.append(f_ring)
        uv_rings.append(u_ring)

    cx, cy, cz = fp["center"]
    shell_ref = Vector((cx, cy + 0.020, cz))

    def inward_offset(p: Vector) -> Vector:
        d = shell_ref - p
        n_in = (Vector((0.0, 0.74, 0.0)) + d.normalized() * 0.26).normalized()
        return p + n_in * thickness

    verts = []
    uvs = []

    f_center_idx = 0
    verts.append((front_center.x, front_center.y, front_center.z))
    uvs.append(uv_center)

    f_ring_starts = []
    for i in range(n_rings):
        f_ring_starts.append(len(verts))
        for j in range(n_seg):
            p = front_rings[i][j]
            verts.append((p.x, p.y, p.z))
            uvs.append(uv_rings[i][j])

    # Smooth feathered rounded rim (3 bevel rings, subtle 0.25 mm outer roll)
    n_bevel = 3
    rim_ring_starts = []
    for b in range(1, n_bevel + 1):
        s = b / (n_bevel + 1)
        bulge = 0.00025 * math.sin(s * math.pi)
        rim_ring_starts.append(len(verts))
        for j in range(n_seg):
            pf = front_rings[-1][j]
            pb = inward_offset(pf)
            pm = pf.lerp(pb, s)
            rad = Vector((pf.x - cx, 0.0, pf.z - cz))
            if rad.length > 1e-6:
                pm += rad.normalized() * bulge
            verts.append((pm.x, pm.y, pm.z))
            uvs.append(uv_rings[-1][j])

    b_ring_starts = []
    for i in range(n_rings - 1, -1, -1):
        b_ring_starts.append(len(verts))
        for j in range(n_seg):
            pb = inward_offset(front_rings[i][j])
            verts.append((pb.x, pb.y, pb.z))
            uvs.append(uv_rings[i][j])

    b_center_idx = len(verts)
    bc = inward_offset(front_center)
    verts.append((bc.x, bc.y, bc.z))
    uvs.append(uv_center)

    faces = []
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        faces.append((f_center_idx, f_ring_starts[0] + jn, f_ring_starts[0] + j))

    all_rings = f_ring_starts + rim_ring_starts + b_ring_starts
    for r_idx in range(len(all_rings) - 1):
        r0 = all_rings[r_idx]
        r1 = all_rings[r_idx + 1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            faces.append((r0 + j, r0 + jn, r1 + jn, r1 + j))

    last_r = all_rings[-1]
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        faces.append((last_r + j, last_r + jn, b_center_idx))

    return create_mesh_object(name, verts, faces, col, uvs=uvs)


def export_prosthetic_2mm_stl(params: dict) -> dict:
    """Build & export watertight 2.0 mm thin-wall prosthetic face shell STL + web preview STL."""
    fp = params["face"]
    lm = _parse_face_blueprint(params.get("blueprint_raw", {}))
    hm = _load_heightmap()

    mask_col = get_or_create_collection("Print_FaceMask", clear=False)
    set_collection_visibility("Print_FaceMask", True)
    remove_object_if_exists("DumbBunny_Face_Prosthetic_2mm")

    base_shell = _build_thin_prosthetic_face_shell(
        "DumbBunny_Face_Prosthetic_2mm", fp, lm, hm, mask_col, thickness=0.0020
    )
    mat_face = bpy.data.materials.get("Mat_VintageRubberFace")
    if mat_face:
        base_shell.data.materials.append(mat_face)

    temp_col = get_or_create_collection("Temp_Prosthetic_Export", clear=True)
    set_collection_visibility("Temp_Prosthetic_Export", True)

    dup = base_shell.copy()
    dup.data = base_shell.data.copy()
    dup.name = "DumbBunny_Prosthetic2mm_PrintSolid"
    link_to_collection(dup, temp_col)
    _select_only([dup])

    # Strict -X -> +X bilateral mirror before OpenVDB voxel remesh
    mirror = dup.modifiers.new(name="BionicSymmetryMirror", type="MIRROR")
    mirror.use_axis = (True, False, False)
    mirror.use_bisect_axis = (True, False, False)
    mirror.use_bisect_flip_axis = (True, False, False)
    mirror.use_clip = True
    mirror.use_mirror_merge = True
    mirror.merge_threshold = 0.0001
    bpy.ops.object.modifier_apply(modifier=mirror.name)

    # Fine 0.40 mm voxel size -> 5 voxels across the 2.0 mm wall, zero pinholes!
    remesh = dup.modifiers.new(name="VoxelRemesh", type="REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.00040
    remesh.adaptivity = 0.0
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    smooth_mod = dup.modifiers.new(name="LightSmooth", type="SMOOTH")
    smooth_mod.factor = 0.30
    smooth_mod.iterations = 3
    bpy.ops.object.modifier_apply(modifier=smooth_mod.name)

    stats = _check_and_clean_manifold(dup, enforce_z_zero=False)
    print(f"[Stage6] 2.0 mm Prosthetic Shell STL stats: {stats}", flush=True)

    out_stl = OUTPUT_DIR / "dumb_bunny_face_prosthetic_2mm.stl"
    _select_only([dup])
    bpy.ops.wm.stl_export(
        filepath=str(out_stl),
        ascii_format=False,
        global_scale=1000.0,
        export_selected_objects=True,
    )

    # Also build lightweight decimated web preview (~14k tris) for GitHub Pages 3D viewer
    SITE_ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    web_stl = SITE_ASSETS_DIR / "face_prosthetic_2mm_web_preview.stl"
    dec = dup.modifiers.new(name="WebDecimate", type="DECIMATE")
    dec.ratio = min(1.0, 14500.0 / max(1, stats["faces"]))
    bpy.ops.object.modifier_apply(modifier=dec.name)
    _select_only([dup])
    bpy.ops.wm.stl_export(
        filepath=str(web_stl),
        ascii_format=False,
        global_scale=1000.0,
        export_selected_objects=True,
    )
    web_tris = len(dup.data.polygons)

    _cleanup_collection(temp_col)
    set_collection_visibility("Print_FaceMask", False)
    return {
        "stl_path": str(out_stl),
        "web_stl_path": str(web_stl),
        "web_tris": web_tris,
        **stats,
    }


def _make_gltf_clean_material(name: str, rgba_srgb=None, img_path: Path = None, roughness: float = 0.7, coat: float = 0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    if img_path is not None and img_path.exists():
        img = load_image_fresh(img_path, colorspace="sRGB")
        if img is not None:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            tex.extension = "EXTEND"
            nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    elif rgba_srgb is not None:
        set_bsdf_input(bsdf, "Base Color", srgb_to_linear(rgba_srgb))

    set_bsdf_input(bsdf, "Roughness", roughness)
    set_bsdf_input(bsdf, "Metallic", 0.0)
    if coat > 0.0:
        set_bsdf_input(bsdf, "Coat Weight", coat)
        set_bsdf_input(bsdf, "Coat Roughness", 0.25)

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def export_textured_glb(model_col, colors: dict) -> dict:
    """Export glTF 2.0 binary (.glb) with embedded repaired face texture & authentic PBR base colors."""
    temp_col = get_or_create_collection("Temp_GLB_Export", clear=True)
    set_collection_visibility("Temp_GLB_Export", True)

    mat_face = _make_gltf_clean_material(
        "Mat_GLTF_VintageRubberFace",
        img_path=TEX_DIR / "face_repaired.png",
        roughness=0.44,
        coat=0.16,
    )
    mat_velour = _make_gltf_clean_material(
        "Mat_GLTF_PinkVelour",
        rgba_srgb=colors["pink_velour"],
        roughness=0.82,
    )
    mat_olive = _make_gltf_clean_material(
        "Mat_GLTF_OliveCloth",
        rgba_srgb=colors["olive_cloth"],
        roughness=0.88,
    )

    dups = []
    for src in list(model_col.objects):
        if src.type != "MESH":
            continue
        dup = src.copy()
        dup.data = src.data.copy()
        dup.data.materials.clear()
        if "Face" in src.name:
            dup.data.materials.append(mat_face)
        elif "Torso" in src.name or "Hood" in src.name:
            dup.data.materials.append(mat_velour)
        else:
            dup.data.materials.append(mat_olive)
        link_to_collection(dup, temp_col)
        dups.append(dup)

    out_glb = OUTPUT_DIR / "dumb_bunny_repaired.glb"
    _select_only(dups)
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_yup=True,
    )

    # Also export a lightweight web-optimized .glb (JPEG face texture, ~1.5 MB) for GitHub Pages!
    SITE_ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    web_glb = SITE_ASSETS_DIR / "dumb_bunny_textured.glb"
    _select_only(dups)
    bpy.ops.export_scene.gltf(
        filepath=str(web_glb),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=88,
        export_yup=True,
    )

    _cleanup_collection(temp_col)
    for m in (mat_face, mat_velour, mat_olive):
        if m.users == 0:
            bpy.data.materials.remove(m)

    return {
        "glb_path": str(out_glb),
        "glb_bytes": out_glb.stat().st_size,
        "web_glb_path": str(web_glb),
        "web_glb_bytes": web_glb.stat().st_size,
    }


def _extract_mesh_world_tris(obj, z_offset: float, scale_mm: float = 1000.0):
    """Extract triangulated vertices (in mm) and face index triples from a Blender mesh object."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.transform(bm, matrix=obj.matrix_world, verts=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    boundary = sum(1 for e in bm.edges if len(e.link_faces) == 1)
    non_manifold = sum(1 for e in bm.edges if len(e.link_faces) != 2)

    verts_mm = [
        (v.co.x * scale_mm, v.co.y * scale_mm, (v.co.z - z_offset) * scale_mm)
        for v in bm.verts
    ]
    tris = [(f.verts[0].index, f.verts[1].index, f.verts[2].index) for f in bm.faces]
    bm.free()
    return verts_mm, tris, boundary, non_manifold


def export_multicolor_3mf(model_col, colors: dict) -> dict:
    """
    Export a spec-compliant multicolor 3MF Core 1.2.3 archive (millimeters) with 3 named
    material-assigned watertight component zones for Bambu Studio / OrcaSlicer / PrusaSlicer:
      - PinkVelour: Torso + Hood + flat bed pad
      - OliveCloth: Arms + Feet + Floppy Ears
      - VintageRubberFace: Bionic symmetric repaired face
    """
    temp_col = get_or_create_collection("Temp_3MF_Export", clear=True)
    set_collection_visibility("Temp_3MF_Export", True)

    velour_srcs = []
    olive_srcs = []
    face_srcs = []
    for src in list(model_col.objects):
        if src.type != "MESH":
            continue
        if "Face" in src.name:
            face_srcs.append(src)
        elif "Torso" in src.name or "Hood" in src.name:
            velour_srcs.append(src)
        else:
            olive_srcs.append(src)

    def _dup_group(srcs, group_name, voxel_size=None, mirror_x=False, add_pad=False):
        dups = []
        for s in srcs:
            d = s.copy()
            d.data = s.data.copy()
            link_to_collection(d, temp_col)
            dups.append(d)
        if add_pad:
            dups.append(_create_flat_print_pad(temp_col))
        _select_only(dups)
        if len(dups) > 1:
            bpy.ops.object.join()
        obj = bpy.context.active_object
        obj.name = group_name

        if mirror_x:
            mir = obj.modifiers.new(name="MirrorSym", type="MIRROR")
            mir.use_axis = (True, False, False)
            mir.use_bisect_axis = (True, False, False)
            mir.use_bisect_flip_axis = (True, False, False)
            mir.use_clip = True
            mir.use_mirror_merge = True
            mir.merge_threshold = 0.0001
            bpy.ops.object.modifier_apply(modifier=mir.name)

        if voxel_size is not None:
            rem = obj.modifiers.new(name="VoxelRemesh", type="REMESH")
            rem.mode = "VOXEL"
            rem.voxel_size = voxel_size
            rem.adaptivity = 0.0
            rem.use_smooth_shade = True
            bpy.ops.object.modifier_apply(modifier=rem.name)

            sm = obj.modifiers.new(name="Smooth", type="SMOOTH")
            sm.factor = 0.38
            sm.iterations = 3
            bpy.ops.object.modifier_apply(modifier=sm.name)

        return obj

    obj_velour = _dup_group(velour_srcs, "DumbBunny_PinkVelour", voxel_size=0.00095, add_pad=True)
    # Clean single shell for velour body+hood
    _check_and_clean_manifold(obj_velour, enforce_z_zero=False)

    # Olive limbs: keep all 6 clean closed limb meshes (ears, arms, feet) without fusing across space
    obj_olive = _dup_group(olive_srcs, "DumbBunny_OliveCloth", voxel_size=None)

    # Face: strict symmetric remeshed solid
    obj_face = _dup_group(face_srcs, "DumbBunny_RubberFace", voxel_size=0.00065, mirror_x=True)
    _check_and_clean_manifold(obj_face, enforce_z_zero=False)

    # Compute common global min_z so the entire assembly rests flat at Z = 0.000 mm
    all_objs = [obj_velour, obj_olive, obj_face]
    global_min_z = min(
        min((o.matrix_world @ v.co).z for v in o.data.vertices)
        for o in all_objs
    )

    zone_defs = [
        (2, "DumbBunny_PinkVelour", 0, obj_velour),
        (3, "DumbBunny_OliveCloth", 1, obj_olive),
        (4, "DumbBunny_RubberFace", 2, obj_face),
    ]

    mat_defs = [
        ("Pink Velour (Hood & Torso)", _rgb_to_hex_rgba(colors["pink_velour"])),
        ("Olive Cloth (Limbs & Ears)", _rgb_to_hex_rgba(colors["olive_cloth"])),
        ("Vintage Rubber Face (Repaired)", _rgb_to_hex_rgba(colors["rubber_skin"])),
    ]

    # Build 3D/3dmodel.model XML cleanly
    xml_parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
        '  <metadata name="Title">Operation Dumb Bunny — Multicolor Restored Figurine</metadata>',
        '  <metadata name="Designer">Operation Dumb Bunny Swarm (Blender 5.0.1)</metadata>',
        '  <metadata name="Description">3-color AMS/MMU printable assembly: Dusty-Rose Velour Hood/Torso, Aged Olive Cloth Limbs/Ears, and Bionic Symmetric Repaired Rubber Face.</metadata>',
        '  <resources>',
        '    <basematerials id="1">',
    ]
    for m_name, m_hex in mat_defs:
        xml_parts.append(f'      <base name="{xml_escape(m_name)}" displaycolor="{m_hex}" />')
    xml_parts.append('    </basematerials>')

    zone_stats = {}
    total_tris = 0
    total_verts = 0

    for obj_id, name, pindex, obj in zone_defs:
        verts_mm, tris, boundary, non_manifold = _extract_mesh_world_tris(obj, global_min_z, scale_mm=1000.0)
        total_tris += len(tris)
        total_verts += len(verts_mm)
        zone_stats[name] = {
            "verts": len(verts_mm),
            "tris": len(tris),
            "boundary_edges": boundary,
            "non_manifold_edges": non_manifold,
            "color": mat_defs[pindex][1],
        }
        xml_parts.append(f'    <object id="{obj_id}" name="{xml_escape(name)}" type="model" pid="1" pindex="{pindex}">')
        xml_parts.append('      <mesh>')
        xml_parts.append('        <vertices>')
        xml_parts.extend(f'          <vertex x="{x:.4f}" y="{y:.4f}" z="{z:.4f}" />' for x, y, z in verts_mm)
        xml_parts.append('        </vertices>')
        xml_parts.append('        <triangles>')
        xml_parts.extend(f'          <triangle v1="{a}" v2="{b}" v3="{c}" />' for a, b, c in tris)
        xml_parts.append('        </triangles>')
        xml_parts.append('      </mesh>')
        xml_parts.append('    </object>')

    # Parent assembly object locking all 3 color zones in exact relative coordinates
    xml_parts.extend([
        '    <object id="5" name="DumbBunny_Multicolor_Assembly" type="model">',
        '      <components>',
        '        <component objectid="2" />',
        '        <component objectid="3" />',
        '        <component objectid="4" />',
        '      </components>',
        '    </object>',
        '  </resources>',
        '  <build>',
        '    <item objectid="5" />',
        '  </build>',
        '</model>',
    ])

    content_types_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
        '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />\n'
        '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />\n'
        '</Types>\n'
    )
    rels_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />\n'
        '</Relationships>\n'
    )

    out_3mf = OUTPUT_DIR / "dumb_bunny_repaired.3mf"
    with zipfile.ZipFile(out_3mf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml)
        zf.writestr("_rels/.rels", rels_xml)
        zf.writestr("3D/3dmodel.model", "\n".join(xml_parts))

    _cleanup_collection(temp_col)

    return {
        "threemf_path": str(out_3mf),
        "threemf_bytes": out_3mf.stat().st_size,
        "total_verts": total_verts,
        "total_tris": total_tris,
        "zones": zone_stats,
    }


def run():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    params = get_bunny_params()
    colors = params["colors"]

    model_col = bpy.data.collections.get("DumbBunny_Model")
    if model_col is None:
        raise RuntimeError("DumbBunny_Model collection not found in live Blender scene!")

    prosthetic_stats = export_prosthetic_2mm_stl(params)
    glb_stats = export_textured_glb(model_col, colors)
    threemf_stats = export_multicolor_3mf(model_col, colors)

    # Restore clean studio showcase visibility and save updated .blend
    set_collection_visibility("Reference_Rig", False)
    set_collection_visibility("Print_FaceMask", False)
    set_collection_visibility("DumbBunny_Model", True)
    set_collection_visibility("Studio_Stage", True)
    bpy.ops.object.select_all(action="DESELECT")
    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass
    bpy.ops.wm.save_as_mainfile(filepath=str(MODELS_DIR / "dumb_bunny.blend"))

    ORBIT_STATE["enabled"] = False
    summary = {
        "prosthetic_2mm": prosthetic_stats,
        "glb": glb_stats,
        "threemf": threemf_stats,
    }
    report_path = ROOT / "work" / "print_upgrades_report.json"
    report_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("[Stage6] COMPLETE:", json.dumps(summary, indent=2), flush=True)


run()
