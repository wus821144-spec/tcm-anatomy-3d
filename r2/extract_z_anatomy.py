"""Headless Blender script to extract Z-Anatomy real 3D anatomical meshes:
1. z_ligaments.glb  - Arthrology (joint ligaments, capsules, menisci, discs, bursae, tendon sheaths)
2. z_lymphatic.glb  - Lymphatic system (lymph nodes, thoracic duct, lymphatic trunks)
3. z_nerves.glb     - Peripheral nervous system (12 cranial nerves CN I-XII, spinal nerves, plexuses, sympathetic trunk)
4. z_special.glb    - Missing fine structures (inner ear ossicles/labyrinth, thyroid/parathyroids, facial muscles, deep fascia)
Plus TA2 bilingual metadata in z_meta.json.
"""
import csv
import json
import os
import re
import sys
import bpy
from mathutils import Vector

argv = sys.argv
args = argv[argv.index("--") + 1 :] if "--" in argv else []

OUT_MODELS_DIR = args[0] if len(args) > 0 else "/tmp/atlas-r2/public/models"
TA2_CSV_PATH = args[1] if len(args) > 1 else "/tmp/z-anatomy/TA2.csv"
OUT_DATA_DIR = args[2] if len(args) > 2 else "/tmp/atlas-r2/public/data"

os.makedirs(OUT_MODELS_DIR, exist_ok=True)
os.makedirs(OUT_DATA_DIR, exist_ok=True)

JUNK_NAME_RE = re.compile(
    r"^(joints|lymphoid organs|lymphatic|arthrology|osteology|myology|angiology|"
    r"neurology|splanchnology|cardiovascular|nervous|muscular|skeletal|digestive|"
    r"respiratory|urinary|reproductive|endocrine|integumentary|regions|overview|"
    r"text|label|title|legend|header|arrow|line|plane|axis|camera|light|empty|cube|profile)",
    re.I,
)
JUNK_PART_RE = re.compile(r"\b(label|text|legend|header|title|arrow|pointer|callout|profile)\b", re.I)
AUX_SUFFIX_RE = re.compile(r"\.(t|g|j|ol|or|el|er|o|e|o\d+[lr]?|i\d+[lr]?)(\.\d{3})?$", re.I)

NERVE_NAME_RE = re.compile(
    r"\b(nerve|nerves|nervus|nervi|plexus|ganglion|ganglia|ramus|rami|chorda tympani|"
    r"sympathetic|ansa cervicalis|cauda equina|filum terminale|spinal cord|root of|"
    r"trunk of brachial|trunks of brachial|cords of brachial|sciatic|median|ulnar|radial|"
    r"femoral|tibial|fibular|peroneal|vagus|phrenic|trigeminal|oculomotor|trochlear|"
    r"abducens|glossopharyngeal|hypoglossal|olfactory|vestibulocochlear|cochlear|"
    r"vestibular|sural|saphenous|obturator|pudendal|intercostal|subcostal|ilioinguinal|"
    r"iliohypogastric|genitofemoral|axillary|musculocutaneous|suprascapular|thoracodorsal|"
    r"dorsal scapular|greater occipital|lesser occipital|recurrent laryngeal|ciliary ganglion|"
    r"pterygopalatine|otic ganglion|submandibular ganglion|stellate|celiac ganglion)\b",
    re.I,
)
NERVE_EXCLUDE_RE = re.compile(
    r"\b(muscle|musculus|artery|arteria|vein|vena|ligament|bone|fascia|bursa|tendon|cartilage|"
    r"nucleus|nuclei|sulcus|gyrus|fossa|foramen|canal|groove|notch|line|node|nodes|"
    r"abductor|adductor|flexor|extensor|rectus|vastus|biceps|triceps|gluteus|deltoid|"
    r"trapezius|zygomaticus|orbicularis|masseter|temporalis|gastrocnemius|soleus|sartorius|"
    r"gracilis|pectoralis|latissimus|rhomboid|serratus|sternocleidomastoid|piriformis|"
    r"pronator|supinator|brachialis|brachioradialis|coracobrachialis|anconeus|platysma|"
    r"digastric|mylohyoid|stylohyoid|scalene|splenius|erector|multifidus|psoas|iliacus|"
    r"quadratus|oblique|transversus|levator|depressor|corrugator|frontalis|occipitalis|"
    r"epicranial|nasalis|buccinator|bucinator|mentalis|risorius|procerus|popliteus|plantaris|"
    r"lumbrical|interosseous|opponens|palmaris|diaphragm|sphincter|coccygeus|"
    r"obturator internus|obturator externus|gemellus|"
    r"optic tract|optic chiasm|optic disc|cochlea|vestibule|tympanic|malleus|incus|stapes|auditory tube)\b",
    re.I,
)
LYMPH_NAME_RE = re.compile(
    r"lymph|nodus|nodi|\bnode\b|\bnodes\b|thoracic duct|cisterna chyli|"
    r"tonsil|waldeyer|jugular trunk|subclavian trunk|bronchomediastinal|lumbar trunk|"
    r"intestinal trunk|splenic|chyle|peyer",
    re.I,
)
LYMPH_EXCLUDE_RE = re.compile(
    r"joint|ligament|lig\.|capsule|cartilage|suture|disc|skull|cranium|hand|foot|"
    r"knee|hip|rib|vertebra|spine|tendon|bursa|meniscus|fascia|aponeurosis|"
    r"retinaculum|membrane|labrum|symphysis|interosseous|sinus node|atrioventricular node|"
    r"sinoatrial node|ranvier|bone|muscle|spleen|thymus|cerebell|cerebr|sulcus|gyrus",
    re.I,
)
LIG_NAME_RE = re.compile(
    r"ligament|lig\.|capsule|retinaculum|meniscus|symphysis|interosseous|"
    r"aponeurosis|labrum|bursa|annular|cruciate|collateral|deltoid lig|inguinal|"
    r"sacrotuberous|sacrospinous|flava|nuchal|longitudinal|supraspinous|"
    r"intervertebral disc|articular disc|joint capsule|membrane of|tendon sheath",
    re.I,
)
LIG_EXCLUDE_RE = re.compile(
    r"\b(muscle|musculus|bone|node|nodes|sulcus|gyrus|cerebr|cerebell|ventricle|nerve|artery|vein|region|triradiate|epicranial)\b",
    re.I,
)
INNER_EAR_RE = re.compile(
    r"\b(malleus|incus|stapes|cochlea|vestibule|semicircular|tympanic membrane|auditory tube|ossicle)\b",
    re.I,
)
ENDOCRINE_SPECIAL_RE = re.compile(
    r"\b(thyroid gland|parathyroid gland|inferior parathyroid|superior parathyroid)\b",
    re.I,
)
MASTICATION_RE = re.compile(
    r"\b(masseter|temporalis|temporal muscle|medial pterygoid)\b",
    re.I,
)
TRUNK_MUSCLE_RE = re.compile(
    r"^(rectus abdominis muscle|internal abdominal oblique muscle|transversus abdominis muscle|"
    r"latissimus dorsi muscle|quadratus lumborum muscle)(\.[lr])?$",
    re.I,
)
SCALP_MUSCLE_RE = re.compile(
    r"^(frontalis muscle|occipitalis muscle|epicranial aponeurosis)(\.[lr])?$",
    re.I,
)
SPINAL_CORD_RE = re.compile(r"^(white matter of spinal cord|cauda equina)(\.[lr])?$", re.I)
SALIVARY_MALE_RE = re.compile(r"\bparotid gland\b", re.I)
TONSIL_MALE_RE = re.compile(r"\bpalatine tonsil\b", re.I)
MEMBRANE_RE = re.compile(r"^(pleura|greater omentum)$", re.I)
MENINGES_RE = re.compile(r"\b(falx cerebri|tentorium cerebelli|spinal dura)\b", re.I)
NAIL_RE = re.compile(r"\bnail plate\b", re.I)
CORE_BONE_RE = re.compile(
    r"\b(parietal|frontal|occipital|temporal|femur|humerus|tibia|fibula|radius|ulna|"
    r"sternum|sacrum|clavicle|scapula|hip bone|ilium|ischium|pubis|cranium|skull|"
    r"mandible|patella|talus|calcaneus|metatarsal|proximal phalanx of)\b",
    re.I,
)


def is_junk_obj(obj, allow_curve: bool = False) -> bool:
    if allow_curve:
        if obj.type not in ("MESH", "CURVE") or not obj.data:
            return True
        if obj.type == "MESH" and len(obj.data.polygons) == 0:
            return True
        if obj.type == "CURVE" and len(obj.data.splines) == 0:
            return True
    else:
        if obj.type != "MESH" or not obj.data or len(obj.data.polygons) == 0:
            return True
    nm = obj.name.strip()
    if AUX_SUFFIX_RE.search(nm):
        return True
    alpha = re.sub(r"[^A-Za-z]", "", nm)
    if len(alpha) >= 4 and alpha.isupper():
        return True
    if JUNK_NAME_RE.search(nm) or JUNK_PART_RE.search(nm):
        return True
    return False


def _ta2_norm_key(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"\.\d{3}$", "", s)
    s = re.sub(r"\.(l|r)$", "", s)
    s = s.replace("'", "").replace("*", "").replace("’", "")
    s = re.sub(r"^\((.*)\)$", r"\1", s).strip()
    s = re.sub(r"[_-]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def parse_ta2(csv_path: str) -> dict:
    """Parse Z-Anatomy TA2.csv (UTF-8 BOM + blank lines + outer-quoted semicolon-delimited rows)."""
    ta2_map = {}
    if not os.path.exists(csv_path):
        return ta2_map
    with open(csv_path, "r", encoding="utf-8-sig", errors="ignore") as f:
        header = None
        for raw_line in f:
            line = raw_line.strip()
            if not line:
                continue
            # Z-Anatomy TA2.csv wraps every full semicolon-delimited line in one outer pair of quotes
            if len(line) >= 2 and line[0] == '"' and line[-1] == '"' and ";" in line:
                line = line[1:-1]
            cols = next(csv.reader([line], delimiter=";"))
            cols = [c.strip().strip('"') for c in cols]
            if header is None:
                header = [c.lower() for c in cols]
                continue
            row = {header[i]: cols[i] for i in range(min(len(header), len(cols)))}
            en = (row.get("english") or row.get("en") or row.get("name") or "").strip()
            la = (row.get("latin") or row.get("la") or "").strip()
            code = (row.get("ta2id") or row.get("id") or row.get("code") or row.get("ta2_id") or "").strip()
            if code and code.isdigit():
                code = f"TA2-{code}"
            entry = {"en": en or la, "la": la, "ta2": code}
            for term in (en, la):
                if not term:
                    continue
                k_raw = term.lower().strip()
                k_norm = _ta2_norm_key(term)
                ta2_map.setdefault(k_raw, entry)
                if k_norm:
                    ta2_map.setdefault(k_norm, entry)
                # Also index without parenthetical suffix e.g. "Trigeminal nerve (V)" -> "trigeminal nerve"
                k_noparen = _ta2_norm_key(re.sub(r"\s*\([^)]*\)", "", term))
                if k_noparen:
                    ta2_map.setdefault(k_noparen, entry)
    print(f"[extract_z_anatomy] Loaded TA2 dictionary: {len(ta2_map)} lookup keys from {csv_path}")
    return ta2_map


def lookup_ta2(raw_name: str, clean: str, ta2_map: dict) -> dict:
    candidates = [
        clean.lower(),
        raw_name.lower(),
        _ta2_norm_key(clean),
        _ta2_norm_key(raw_name),
    ]
    base = _ta2_norm_key(clean)
    # Try stripping trailing "muscle" / common Z-Anatomy spelling quirks (e.g. bucinator, ophtalmic, lig.)
    if base.endswith(" muscle"):
        candidates.append(base[:-7].strip())
    else:
        candidates.append(base + " muscle")
    if base.endswith("s"):
        candidates.append(base[:-1])
    else:
        candidates.append(base + "s")
    if "bucinator" in base:
        candidates.append(base.replace("bucinator", "buccinator"))
    if "ophtalmic" in base:
        candidates.append(base.replace("ophtalmic", "ophthalmic"))
    if "lig." in base:
        candidates.append(base.replace("lig.", "ligament"))
    if "lymph nodes" in base:
        candidates.append(base.replace("lymph nodes", "nodes"))
    elif base.endswith(" nodes"):
        candidates.append(base[:-6] + " lymph nodes")
    for c in candidates:
        if c and c in ta2_map:
            return ta2_map[c]
    return {}


def get_collection_ancestry() -> dict:
    obj_anc = {}

    def walk_coll(coll, chain):
        cur_chain = chain + [coll.name.lower()]
        for obj in coll.objects:
            obj_anc.setdefault(obj.name, set()).update(cur_chain)
        for child in coll.children:
            walk_coll(child, cur_chain)

    walk_coll(bpy.context.scene.collection, [])
    return obj_anc


def obj_center_yup(obj) -> list:
    mw = obj.matrix_world
    pts = [mw @ Vector(c) for c in obj.bound_box]
    cx = sum(p.x for p in pts) / len(pts)
    cy = sum(p.z for p in pts) / len(pts)
    cz = sum(-p.y for p in pts) / len(pts)
    return [cx, cy, cz]


def compute_bounds_yup(objs: list) -> dict:
    if not objs:
        return {"min": [-0.3, 0.0, -0.2], "max": [0.3, 1.7, 0.2], "center": [0, 0.85, 0], "size": [0.6, 1.7, 0.4]}
    centers = [obj_center_yup(o) for o in objs]
    xs = sorted(c[0] for c in centers)
    zs = sorted(c[2] for c in centers)
    med_x = xs[len(xs) // 2]
    med_z = zs[len(zs) // 2]

    min_v = [1e9, 1e9, 1e9]
    max_v = [-1e9, -1e9, -1e9]
    count = 0
    for obj, c in zip(objs, centers):
        if abs(c[0] - med_x) > 0.65 or abs(c[2] - med_z) > 0.45:
            continue
        mw = obj.matrix_world
        for corner in obj.bound_box:
            wp = mw @ Vector(corner)
            yp = [wp.x, wp.z, -wp.y]
            for i in range(3):
                if yp[i] < min_v[i]:
                    min_v[i] = yp[i]
                if yp[i] > max_v[i]:
                    max_v[i] = yp[i]
            count += 1
    if count == 0:
        return {"min": [-0.3, 0.0, -0.2], "max": [0.3, 1.7, 0.2], "center": [0, 0.85, 0], "size": [0.6, 1.7, 0.4]}
    center = [(min_v[i] + max_v[i]) * 0.5 for i in range(3)]
    size = [max(1e-4, max_v[i] - min_v[i]) for i in range(3)]
    return {
        "min": [round(x, 6) for x in min_v],
        "max": [round(x, 6) for x in max_v],
        "center": [round(x, 6) for x in center],
        "size": [round(x, 6) for x in size],
    }


def in_body_envelope(obj, osteo_bounds: dict) -> bool:
    c = obj_center_yup(obj)
    bmin = osteo_bounds["min"]
    bmax = osteo_bounds["max"]
    bsize = osteo_bounds["size"]
    pad_x = bsize[0] * 0.20
    pad_y = bsize[1] * 0.06
    pad_z = bsize[2] * 0.35
    return (
        (bmin[0] - pad_x) <= c[0] <= (bmax[0] + pad_x)
        and (bmin[1] - pad_y) <= c[1] <= (bmax[1] + pad_y)
        and (bmin[2] - pad_z) <= c[2] <= (bmax[2] + pad_z)
    )


def optimize_modifiers_and_decimate(objs: list, max_faces: int = 8000):
    """Cap runaway Subsurf/Solidify bloat on transparent membranes & decimate heavy meshes cleanly."""
    for obj in objs:
        if obj.type != "MESH" or not obj.data:
            continue
        # Repair any invalid mesh geometry (e.g. Falx cerebri Blender validation warning)
        try:
            obj.data.validate(verbose=False)
        except Exception:
            pass
        # Cap Subdivision & redundant double-Solidify on thin membranes (Pleura 112k->~7k, Greater omentum 78k->~5k)
        if MEMBRANE_RE.search(obj.name):
            solidify_seen = 0
            for mod in list(obj.modifiers):
                if mod.type == "SUBSURF":
                    mod.levels = 0
                    mod.render_levels = 0
                elif mod.type == "SOLIDIFY":
                    solidify_seen += 1
                    if solidify_seen > 1 or obj.name.lower() == "greater omentum":
                        obj.modifiers.remove(mod)
        else:
            for mod in obj.modifiers:
                if mod.type == "SUBSURF":
                    mod.levels = min(getattr(mod, "levels", 1), 1)
                    mod.render_levels = min(getattr(mod, "render_levels", 1), 1)

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in objs:
        if obj.type != "MESH" or not obj.data:
            continue
        try:
            eval_obj = obj.evaluated_get(depsgraph)
            eval_mesh = eval_obj.to_mesh()
            faces = len(eval_mesh.polygons)
            eval_obj.to_mesh_clear()
        except Exception:
            faces = len(obj.data.polygons)
        if faces > max_faces:
            ratio = max(0.10, float(max_faces) / float(faces))
            mod = obj.modifiers.new(name="R2Decimate", type="DECIMATE")
            mod.ratio = ratio


def enable_all_collections(layer_coll):
    layer_coll.exclude = False
    for child in layer_coll.children:
        enable_all_collections(child)


def deselect_everything():
    for o in bpy.data.objects:
        try:
            o.select_set(False)
        except RuntimeError:
            pass


def export_group(objs: list, filepath: str, allow_curve: bool = False, max_faces: int = 8000) -> list:
    valid = [o for o in objs if not is_junk_obj(o, allow_curve=allow_curve)]
    if not valid:
        print(f"[extract_z_anatomy] WARNING: 0 objects for {filepath}")
        return []

    temp_coll = bpy.data.collections.new("R2_Temp_Export")
    bpy.context.scene.collection.children.link(temp_coll)
    created_objs = []
    created_meshes = []
    export_targets = []
    orig_name_map = {}

    try:
        # Prepare curves with compact bevels before evaluating depsgraph
        if allow_curve:
            for obj in valid:
                if obj.type == "CURVE" and obj.data:
                    cd = obj.data
                    cd.dimensions = "3D"
                    cd.resolution_u = min(getattr(cd, "resolution_u", 6), 4)
                    cd.bevel_resolution = min(getattr(cd, "bevel_resolution", 2), 1)
                    if cd.bevel_object is None and getattr(cd, "bevel_depth", 0.0) <= 1e-6:
                        cd.bevel_depth = 0.0014
                    elif cd.bevel_object is None and cd.bevel_depth < 0.0008:
                        cd.bevel_depth = 0.0010

        bpy.context.view_layer.update()
        depsgraph = bpy.context.evaluated_depsgraph_get()

        for obj in valid:
            if obj.type == "CURVE":
                try:
                    eval_obj = obj.evaluated_get(depsgraph)
                    me = bpy.data.meshes.new_from_object(eval_obj, preserve_all_data_layers=False, depsgraph=depsgraph)
                    if me and len(me.polygons) > 0:
                        me.validate(verbose=False)
                        orig_name = obj.name
                        obj.name = f"__orig_curve_{orig_name}"
                        new_obj = bpy.data.objects.new(orig_name, me)
                        new_obj.matrix_world = obj.matrix_world.copy()
                        temp_coll.objects.link(new_obj)
                        created_objs.append(new_obj)
                        created_meshes.append(me)
                        export_targets.append(new_obj)
                        orig_name_map[new_obj.name] = orig_name
                    elif me:
                        bpy.data.meshes.remove(me)
                except Exception as e:
                    print(f"[extract_z_anatomy] curve bake skip {obj.name}: {e}")
            elif obj.type == "MESH" and obj.data and len(obj.data.polygons) > 0:
                if obj.name not in bpy.context.view_layer.objects:
                    temp_coll.objects.link(obj)
                obj.hide_set(False)
                obj.hide_viewport = False
                obj.hide_render = False
                export_targets.append(obj)
                orig_name_map[obj.name] = obj.name

        if not export_targets:
            print(f"[extract_z_anatomy] WARNING: 0 baked meshes for {filepath}")
            return []

        optimize_modifiers_and_decimate(export_targets, max_faces=max_faces)
        deselect_everything()
        for obj in export_targets:
            try:
                obj.select_set(True)
            except RuntimeError:
                pass
        sel = [o for o in export_targets if o.select_get()]
        exported_names = []
        if sel:
            bpy.context.view_layer.objects.active = sel[0]
            # Export uncompressed float32 GLB here; CI/build pipeline runs gltf-transform draco with
            # --quantization-volume mesh --quantize-position 15 so tiny 3mm ear ossicles retain sub-micron fidelity!
            gltf_kwargs = dict(
                filepath=filepath,
                export_format="GLB",
                use_selection=True,
                export_yup=True,
                export_apply=True,
                export_normals=True,
                export_materials="NONE",
                export_animations=False,
                export_cameras=False,
                export_lights=False,
                export_draco_mesh_compression_enable=False,
            )
            try:
                bpy.ops.export_scene.gltf(**gltf_kwargs)
            except TypeError:
                gltf_kwargs.pop("export_draco_mesh_compression_enable", None)
                bpy.ops.export_scene.gltf(**gltf_kwargs)
            exported_names = [orig_name_map.get(o.name, o.name) for o in sel]
            sz_mb = os.path.getsize(filepath) / (1024 * 1024)
            print(f"[extract_z_anatomy] Exported {len(sel)} meshes ({sz_mb:.2f} MB) -> {filepath}")
        return exported_names
    finally:
        deselect_everything()
        for o in created_objs:
            bpy.data.objects.remove(o, do_unlink=True)
        for m in created_meshes:
            if m.users == 0:
                bpy.data.meshes.remove(m)
        bpy.context.scene.collection.children.unlink(temp_coll)
        bpy.data.collections.remove(temp_coll)


def clean_struct_name(raw_name: str) -> str:
    name = re.sub(r"\.\d{3}$", "", raw_name)
    return name.replace("_", " ").strip()


def main():
    enable_all_collections(bpy.context.view_layer.layer_collection)
    ta2_map = parse_ta2(TA2_CSV_PATH)
    obj_anc = get_collection_ancestry()

    osteo_objs = []
    for obj in bpy.data.objects:
        if is_junk_obj(obj, allow_curve=False):
            continue
        nm = obj.name
        if CORE_BONE_RE.search(nm) and not LIG_NAME_RE.search(nm) and not re.search(r"\b(muscle|artery|vein|nerve|ligament|suture|cartilage)\b", nm, re.I):
            osteo_objs.append(obj)

    osteo_bounds = compute_bounds_yup(osteo_objs)
    print(f"[extract_z_anatomy] Core osteo ref: {len(osteo_objs)} meshes, bounds={osteo_bounds}")

    lig_objs = []
    lymph_objs = []
    nerve_objs = []
    special_objs = []

    for obj in bpy.data.objects:
        if obj.type not in ("MESH", "CURVE"):
            continue
        if is_junk_obj(obj, allow_curve=(obj.type == "CURVE")):
            continue
        if not in_body_envelope(obj, osteo_bounds):
            continue

        nm = obj.name
        anc = obj_anc.get(nm, set())
        anc_str = " | ".join(anc)
        is_muscle_coll = "4: muscular system" in anc or "muscular system" in anc or "muscles" in anc

        # 1. Peripheral Nervous System + 12 Cranial Nerves + Autonomic Sympathetic Trunk + Spinal Cord / Cauda Equina
        # Strictly exclude objects in Muscular system collections (Z-Anatomy links innervated muscles into nerve collections!)
        is_pns_coll = (
            "peripheral nervous system" in anc
            or "cranial nerves" in anc
            or "automatic division of peripheral nervous system" in anc
        )
        if not is_muscle_coll and (
            SPINAL_CORD_RE.search(nm)
            or (obj.type == "CURVE" and is_pns_coll and not NERVE_EXCLUDE_RE.search(nm))
            or (is_pns_coll and NERVE_NAME_RE.search(nm) and not NERVE_EXCLUDE_RE.search(nm))
        ):
            nerve_objs.append(obj)
            continue

        if obj.type != "MESH":
            continue

        # 2. Special Fine Structures (Inner ear, Thyroid/Parathyroids, Missing Core Trunk & Scalp Muscles,
        # Facial muscles, Deep fascia, Mastication, Parotid, Tonsils, Pleura, Omentum, Meninges, Nails)
        if (
            (INNER_EAR_RE.search(nm) and not re.search(r"nucleus|nuclei|nerve", nm, re.I))
            or ENDOCRINE_SPECIAL_RE.search(nm)
            or (MASTICATION_RE.search(nm) and is_muscle_coll)
            or (TRUNK_MUSCLE_RE.search(nm) and is_muscle_coll)
            or (SCALP_MUSCLE_RE.search(nm) and is_muscle_coll)
            or (SALIVARY_MALE_RE.search(nm) and not re.search(r"node|nodes|duct|nerve|artery|vein|region", nm, re.I))
            or TONSIL_MALE_RE.search(nm)
            or MEMBRANE_RE.search(nm)
            or MENINGES_RE.search(nm)
            or NAIL_RE.search(nm)
            or "facial muscles" in anc
            or "fascia" in anc
        ):
            special_objs.append(obj)
            continue

        # 3. Lymphatic system (nodes, trunks; exclude unplaced origin placeholder "Lymph node" & cerebellar tonsils)
        if LYMPH_NAME_RE.search(nm) and not LYMPH_EXCLUDE_RE.search(nm) and nm.strip().lower() != "lymph node":
            lymph_objs.append(obj)
            continue

        # 4. Joint ligaments, capsules, menisci, intervertebral discs, bursae, tendon sheaths
        if (
            (LIG_NAME_RE.search(nm) or "bursae" in anc or "tendon sheaths" in anc or re.search(r"ligament|arthrolog|joint", anc_str, re.I))
            and not LYMPH_NAME_RE.search(nm)
            and not LIG_EXCLUDE_RE.search(nm)
        ):
            lig_objs.append(obj)

    print("[extract_z_anatomy] Counts raw:", {
        "ligaments": len(lig_objs),
        "lymphatic": len(lymph_objs),
        "nerves": len(nerve_objs),
        "nerves_curves": sum(1 for o in nerve_objs if o.type == "CURVE"),
        "nerves_meshes": sum(1 for o in nerve_objs if o.type == "MESH"),
        "special": len(special_objs),
    })

    exp_lig = set(export_group(lig_objs, os.path.join(OUT_MODELS_DIR, "z_ligaments.glb"), allow_curve=False, max_faces=8000))
    exp_lymph = set(export_group(lymph_objs, os.path.join(OUT_MODELS_DIR, "z_lymphatic.glb"), allow_curve=False, max_faces=6000))
    exp_nerves = set(export_group(nerve_objs, os.path.join(OUT_MODELS_DIR, "z_nerves.glb"), allow_curve=True, max_faces=3500))
    exp_special = set(export_group(special_objs, os.path.join(OUT_MODELS_DIR, "z_special.glb"), allow_curve=False, max_faces=4500))

    meta_items = {}
    ta2_matched = 0
    for sys_key, names_set in [
        ("ligaments", exp_lig),
        ("lymphatic", exp_lymph),
        ("nerves", exp_nerves),
        ("special", exp_special),
    ]:
        for raw_name in sorted(names_set):
            clean = clean_struct_name(raw_name)
            lookup = lookup_ta2(raw_name, clean, ta2_map)
            if lookup.get("la") or lookup.get("ta2"):
                ta2_matched += 1
            sub = ""
            if sys_key == "special":
                if INNER_EAR_RE.search(raw_name):
                    sub = "sensory"
                elif ENDOCRINE_SPECIAL_RE.search(raw_name):
                    sub = "endocrine"
                elif MASTICATION_RE.search(raw_name):
                    sub = "mastication"
                elif TRUNK_MUSCLE_RE.search(raw_name):
                    sub = "trunk_muscle"
                elif SALIVARY_MALE_RE.search(raw_name):
                    sub = "salivary"
                elif TONSIL_MALE_RE.search(raw_name):
                    sub = "lymph_organ"
                elif MEMBRANE_RE.search(raw_name):
                    sub = "membrane"
                elif MENINGES_RE.search(raw_name):
                    sub = "meninges"
                elif NAIL_RE.search(raw_name):
                    sub = "integument"
                elif "fascia" in obj_anc.get(raw_name, set()):
                    sub = "fascia"
                else:
                    sub = "facial_muscle"

            meta_items[raw_name] = {
                "system": sys_key,
                "sub": sub,
                "en": lookup.get("en") or clean,
                "la": lookup.get("la") or "",
                "ta2": lookup.get("ta2") or "",
            }
    print(f"[extract_z_anatomy] TA2/Latin matched: {ta2_matched}/{len(meta_items)} ({100.0 * ta2_matched / max(1, len(meta_items)):.1f}%)")

    def match_bones(pat):
        return [
            o for o in bpy.data.objects
            if o.type == "MESH" and o.data and len(o.data.polygons) > 0
            and not is_junk_obj(o, allow_curve=False)
            and re.match(pat, o.name, re.I)
        ]

    def simple_bounds_yup(objs_list):
        if not objs_list:
            return None
        mn = [1e9, 1e9, 1e9]
        mx = [-1e9, -1e9, -1e9]
        for o in objs_list:
            mw = o.matrix_world
            for corner in o.bound_box:
                wp = mw @ Vector(corner)
                yp = [wp.x, wp.z, -wp.y]
                for idx in range(3):
                    if yp[idx] < mn[idx]:
                        mn[idx] = yp[idx]
                    if yp[idx] > mx[idx]:
                        mx[idx] = yp[idx]
        return {
            "min": [round(v, 5) for v in mn],
            "max": [round(v, 5) for v in mx],
            "center": [round((mn[i] + mx[i]) * 0.5, 5) for i in range(3)],
            "size": [round(max(1e-4, mx[i] - mn[i]), 5) for i in range(3)],
        }

    reg_head = simple_bounds_yup(match_bones(r"^(frontal|parietal|occipital|temporal|mandible|maxilla)( bone)?(\.[lr])?$"))
    reg_thorax = simple_bounds_yup(match_bones(r"^(body of sternum|manubrium of sternum|clavicle|scapula|.*rib)(\.[lr])?$"))
    reg_pelvis = simple_bounds_yup(match_bones(r"^(hip bone|sacrum|coccyx)(\.[lr])?$"))
    hum_l = simple_bounds_yup(match_bones(r"^humerus\.l$"))
    hum_r = simple_bounds_yup(match_bones(r"^humerus\.r$"))
    fore_l = simple_bounds_yup(match_bones(r"^(radius|ulna)\.l$"))
    fore_r = simple_bounds_yup(match_bones(r"^(radius|ulna)\.r$"))
    fem_l = simple_bounds_yup(match_bones(r"^femur\.l$"))
    fem_r = simple_bounds_yup(match_bones(r"^femur\.r$"))
    shin_l = simple_bounds_yup(match_bones(r"^(tibia|fibula)\.l$"))
    shin_r = simple_bounds_yup(match_bones(r"^(tibia|fibula)\.r$"))
    reg_left_arm = simple_bounds_yup(match_bones(r"^(humerus|radius|ulna)\.l$"))
    reg_right_arm = simple_bounds_yup(match_bones(r"^(humerus|radius|ulna)\.r$"))
    reg_left_leg = simple_bounds_yup(match_bones(r"^(femur|tibia|fibula)\.l$"))
    reg_right_leg = simple_bounds_yup(match_bones(r"^(femur|tibia|fibula)\.r$"))

    limb_anchors = {}
    if hum_l and fore_l:
        limb_anchors["shoulderL"] = [round(hum_l["min"][0] + hum_l["size"][0] * 0.3, 5), hum_l["max"][1], hum_l["center"][2]]
        limb_anchors["wristL"] = [round(fore_l["max"][0] - fore_l["size"][0] * 0.22, 5), fore_l["min"][1], fore_l["center"][2]]
    if hum_r and fore_r:
        limb_anchors["shoulderR"] = [round(hum_r["max"][0] - hum_r["size"][0] * 0.3, 5), hum_r["max"][1], hum_r["center"][2]]
        limb_anchors["wristR"] = [round(fore_r["min"][0] + fore_r["size"][0] * 0.22, 5), fore_r["min"][1], fore_r["center"][2]]
    if fem_l and shin_l:
        limb_anchors["hipL"] = [fem_l["center"][0], fem_l["max"][1], fem_l["center"][2]]
        limb_anchors["ankleL"] = [shin_l["center"][0], shin_l["min"][1], shin_l["center"][2]]
    if fem_r and shin_r:
        limb_anchors["hipR"] = [fem_r["center"][0], fem_r["max"][1], fem_r["center"][2]]
        limb_anchors["ankleR"] = [shin_r["center"][0], shin_r["min"][1], shin_r["center"][2]]

    regional_bounds = {
        k: v for k, v in {
            "head": reg_head,
            "thorax": reg_thorax,
            "pelvis": reg_pelvis,
            "leftArm": reg_left_arm,
            "rightArm": reg_right_arm,
            "leftLeg": reg_left_leg,
            "rightLeg": reg_right_leg,
        }.items() if v is not None
    }

    meta_out = {
        "source": "Z-Anatomy (CC BY-SA 4.0)",
        "osteoBounds": osteo_bounds,
        "regionalBounds": regional_bounds,
        "limbAnchors": limb_anchors,
        "counts": {
            "ligaments": len(exp_lig),
            "lymphatic": len(exp_lymph),
            "nerves": len(exp_nerves),
            "special": len(exp_special),
            "osteologyRef": len(osteo_objs),
        },
        "items": meta_items,
    }
    meta_path = os.path.join(OUT_DATA_DIR, "z_meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta_out, f, ensure_ascii=False)
    print(f"[extract_z_anatomy] Wrote metadata -> {meta_path} ({meta_out['counts']}, zones={len(regional_bounds)})")


if __name__ == "__main__":
    main()
