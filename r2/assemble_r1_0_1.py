#!/usr/bin/env python3
"""
Clean Modular Assembler for 岐黄3D解剖 Pro 2.5 (Anatomy Pro 2.5).
Replaces fragile string-replace patches with direct full-file module overlays,
offline public-domain book illustrations (/public/books), axial CT slices (/public/slices), and enriched 409-point TCM bundle.
"""
import glob
import json
import os
import re
import shutil
import sys

ATLAS_DIR = sys.argv[1] if len(sys.argv) > 1 else "/tmp/atlas-r2"
ZH_DIR = sys.argv[2] if len(sys.argv) > 2 else "/tmp/zh-bp3d"

# 1. Remove duplicate .gz model chunks and strip female model files (Male-only high-precision edition)
for gz in glob.glob(f"{ATLAS_DIR}/public/models/*.gz"):
    os.remove(gz)
for fem in glob.glob(f"{ATLAS_DIR}/public/models/*female*"):
    os.remove(fem)
    print(f"[ok] Removed female model asset: {os.path.basename(fem)}")

# 2. Cleanly tag & fix BodyParts3D / HRA FMA systems (brain ventricles, lymphatic, endocrine, ligaments, fascia)
BRAIN_VENTRICLE_RE = re.compile(r"third ventricle|fourth ventricle|lateral ventricle|interventricular foramen", re.I)
LYMPH_RE = re.compile(r"lymph|thoracic duct|thymus|tonsil|spleen", re.I)
ENDO_RE = re.compile(r"thyroid|parathyroid|adrenal|suprarenal|pituitary|hypophysis|pineal", re.I)
CONN_RE = re.compile(r"ligament|retinaculum|capsule|interosseous membrane|aponeurosis|symphysis|meniscus|fascia", re.I)
TRUE_LIG_RE = re.compile(r"ligament|retinaculum|capsule|interosseous membrane|symphysis|meniscus", re.I)
ILIOTIBIAL_RE = re.compile(r"iliotibial|fascia|aponeurosis|tendon|retinaculum", re.I)

for jp in glob.glob(f"{ATLAS_DIR}/public/models/*.json"):
    data = json.load(open(jp, encoding="utf-8"))
    for ch in data.get("chunks", []):
        ch.pop("gzip", None)
        ch.pop("gzipBytes", None)
    for part in data.get("parts", []):
        if not isinstance(part, dict):
            continue
        nm = str(part.get("name", ""))
        sys_id = part.get("system")
        # Unify dataset-borrowed placeholders seamlessly into standard anatomical systems
        if sys_id == "borrowed":
            part["system"] = "skeletal"
            sys_id = "skeletal"
        elif sys_id in ("donor-muscle", "pterygoid-reference"):
            part["system"] = "muscular"
            sys_id = "muscular"

        if sys_id == "cardiac" and BRAIN_VENTRICLE_RE.search(nm):
            part["system"] = "nervous"
            sys_id = "nervous"
        elif sys_id == "skeletal" and re.search(r"\b(levator scapulae|subscapularis|tibialis|fibularis)\b", nm, re.I):
            part["system"] = "muscular"
            sys_id = "muscular"
        elif sys_id == "skeletal" and re.search(r"\bgingiva\b", nm, re.I):
            part["system"] = "digestive"
            sys_id = "digestive"
        elif sys_id == "sensory" and re.search(r"\bflexor retinaculum\b", nm, re.I):
            part["system"] = "connective"
            sys_id = "connective"
        elif sys_id == "sensory" and re.search(r"\bchoroid plexus\b", nm, re.I):
            part["system"] = "nervous"
            sys_id = "nervous"
        elif sys_id == "sensory" and re.search(r"\blacrimal bone\b", nm, re.I):
            part["system"] = "skeletal"
            sys_id = "skeletal"
        elif sys_id == "muscular" and re.search(r"\bpapillary muscle of (left|right) ventricle\b", nm, re.I):
            part["system"] = "cardiac"
            sys_id = "cardiac"
        elif sys_id == "digestive" and re.search(r"\bpalatine tonsil\b", nm, re.I):
            part["system"] = "lymphatic"
            sys_id = "lymphatic"
        elif sys_id == "connective" and re.search(r"tensor fasciae latae", nm, re.I):
            part["system"] = "muscular"
            sys_id = "muscular"

        # Fix upstream BodyParts3D / donor Left-Right chirality swaps verified by real mesh X bounds (anatomical Left = +X, Right = -X)
        bb = part.get("bounds")
        if isinstance(bb, list) and len(bb) == 2 and len(bb[0]) >= 1 and len(bb[1]) >= 1:
            cx = 0.5 * (float(bb[0][0]) + float(bb[1][0]))
            if re.search(r"flexor pollicis brevis|ascending lumbar vein|lateral pterygoid", nm, re.I):
                if cx < -0.012 and re.search(r"\bleft\b|\(left\)", nm, re.I):
                    part["name"] = re.sub(r"\bLeft\b", "Right", re.sub(r"\(left\)", "(right)", nm, flags=re.I))
                    nm = part["name"]
                elif cx > 0.012 and re.search(r"\bright\b|\(right\)", nm, re.I):
                    part["name"] = re.sub(r"\bRight\b", "Left", re.sub(r"\(right\)", "(left)", nm, flags=re.I))
                    nm = part["name"]
            elif re.search(r"^right fibular vein$", nm, re.I) and cx > 0.04:
                part["name"] = "Left fibular vein"
                nm = part["name"]

        if TRUE_LIG_RE.search(nm) and not re.search(r"internal capsule|external capsule|extreme capsule|bowman", nm, re.I):
            part["isLigament"] = True
        if not part.get("system"):
            if LYMPH_RE.search(nm):
                part["system"] = "lymphatic"
            elif ENDO_RE.search(nm):
                part["system"] = "endocrine"
        elif part.get("system") == "skeletal" and (ILIOTIBIAL_RE.search(nm) or CONN_RE.search(nm)):
            part["system"] = "muscular"
    with open(jp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

# 3. Assemble & upgrade 100% offline TCM bundle (361 meridian + 48 extra = 409 points, classics, sinews, 12 cases)
os.makedirs(f"{ATLAS_DIR}/public/data", exist_ok=True)
d1_path = "www/data/anatomy_tcm_data.json" if os.path.exists("www/data/anatomy_tcm_data.json") else "anatomy_tcm_data.json"
d2_path = "www/data/tcm_medical_kb.json" if os.path.exists("www/data/tcm_medical_kb.json") else "tcm_medical_kb.json"
d1 = json.load(open(d1_path, encoding="utf-8"))
d2 = json.load(open(d2_path, encoding="utf-8"))
bundle = {
    "meridians": d1.get("meridians", []),
    "points": d1.get("points", []),
    "full_acupoints_catalog": d1.get("full_acupoints_catalog", []),
    "acupoint_details": d2.get("acupoint_details", {}),
    "tcm_prescriptions": d1.get("tcm_prescriptions", []),
    "nursing_protocols": d1.get("nursing_protocols", []),
    "nursing_details": d2.get("nursing_details", []),
    "built_in_cases": d2.get("built_in_cases", []),
    "glossary": d1.get("glossary", []),
}
bundle_out = f"{ATLAS_DIR}/public/data/tcm_bundle.json"
with open(bundle_out, "w", encoding="utf-8") as f:
    json.dump(bundle, f, ensure_ascii=False, separators=(",", ":"))

sys.path.insert(0, "r2")
import upgrade_bundle
import pre_snap_acupoints
upgrade_bundle.run(bundle_out)
pre_snap_acupoints.pre_snap_bundle(ATLAS_DIR, bundle_out)

# 4. Build BodyParts3D + Z-Anatomy Chinese-English bilingual dictionary
zh_map = {}


def walk_zh(node):
    if isinstance(node, list):
        for item in node:
            walk_zh(item)
    elif isinstance(node, dict):
        en = (node.get("nameEn") or node.get("en_name") or node.get("english") or node.get("name_en") or "").strip().lower()
        zh = (node.get("nameCn") or node.get("zh_name") or node.get("chinese") or node.get("name_zh") or node.get("cn_name") or "").strip()
        if (not en or not zh) and isinstance(node.get("name"), str) and "|" in node["name"]:
            p0, p1 = [x.strip() for x in node["name"].split("|", 1)]
            if not zh:
                zh = p0
            if not en:
                en = p1.lower()
        if en and zh and en != zh:
            zh_map[en] = zh
            if node.get("id"):
                zh_map[str(node["id"]).strip().lower()] = zh
        for v in node.values():
            if isinstance(v, (dict, list)):
                walk_zh(v)


if os.path.isdir(ZH_DIR):
    for jp in glob.glob(f"{ZH_DIR}/**/*.json", recursive=True):
        try:
            walk_zh(json.load(open(jp, encoding="utf-8")))
        except Exception:
            pass

# Merge curated authoritative Chinese anatomical supplement covering missing BP3D + all Z-Anatomy structures
supp_path = "r2/zh_anatomy_supplement.json"
if os.path.exists(supp_path):
    supp = json.load(open(supp_path, encoding="utf-8"))
    for k, v in supp.items():
        if k and v:
            zh_map[k.strip().lower()] = v.strip()
    print(f"[ok] Merged curated Chinese anatomy supplement: +{len(supp)} entries (total zh_dict={len(zh_map)})")

with open(f"{ATLAS_DIR}/public/data/zh_dict.json", "w", encoding="utf-8") as f:
    json.dump(zh_map, f, ensure_ascii=False, separators=(",", ":"))

# 5. Copy 100% offline public-domain book illustrations & axial CT/Gray cross-section slices
books_src = "r2/assets/books"
books_dst = f"{ATLAS_DIR}/public/books"
if os.path.isdir(books_src):
    if os.path.exists(books_dst):
        shutil.rmtree(books_dst)
    shutil.copytree(books_src, books_dst)
    plate_count = len(glob.glob(f"{books_dst}/*.png"))
    print(f"[ok] Copied {plate_count} offline book plates -> {books_dst}")

slices_src = "r2/assets/slices"
slices_dst = f"{ATLAS_DIR}/public/slices"
if os.path.isdir(slices_src):
    if os.path.exists(slices_dst):
        shutil.rmtree(slices_dst)
    shutil.copytree(slices_src, slices_dst)
    slice_count = len([f for f in os.listdir(slices_dst) if f.endswith((".png", ".jpg", ".jpeg"))])
    print(f"[ok] Copied {slice_count} offline multi-planar CT/anatomy slices -> {slices_dst}")

# 6. Copy complete modular R2 Pro 3.0 TypeScript/React/CSS overlay directly (no brittle regex patching!)
copied = []
for src in sorted(glob.glob("r2/app/*")):
    if os.path.isfile(src):
        base = os.path.basename(src)
        shutil.copy2(src, f"{ATLAS_DIR}/app/{base}")
        copied.append(base)

# Guarantee clean EOF on procedural ligament builder fallback
lig_p = f"{ATLAS_DIR}/app/r2-ligament-builder.ts"
if os.path.exists(lig_p):
    lt = open(lig_p, "r", encoding="utf-8").read()
    idx = lt.rfind("return { group, metas, hitTargets };")
    if idx != -1:
        open(lig_p, "w", encoding="utf-8").write(lt[:idx] + "return { group, metas, hitTargets };\n}\n")

# Clean any legacy @import in globals.css (including external Google Fonts for 100% pure offline APK) and import carbon-theme.css cleanly in web/main.tsx AFTER globals.css
gc_p = f"{ATLAS_DIR}/app/globals.css"
if os.path.exists(gc_p):
    gc_s = open(gc_p, "r", encoding="utf-8").read().replace("@import './carbon-theme.css';", "")
    gc_s = re.sub(r"@import\s+url\(['\"]https?://fonts\.googleapis\.com[^)]+\);\s*", "", gc_s).strip()
    open(gc_p, "w", encoding="utf-8").write(gc_s + "\n")

wm_p = f"{ATLAS_DIR}/web/main.tsx"
if os.path.exists(wm_p):
    wm_s = open(wm_p, "r", encoding="utf-8").read()
    if "carbon-theme.css" not in wm_s:
        wm_s = wm_s.replace(
            "import '../app/globals.css';",
            "import '../app/globals.css';\nimport '../app/carbon-theme.css';",
        )
        open(wm_p, "w", encoding="utf-8").write(wm_s)

# Localize anatomy.ts system labels to Chinese cleanly
an_p = f"{ATLAS_DIR}/app/anatomy.ts"
if os.path.exists(an_p):
    at = open(an_p, "r", encoding="utf-8").read()
    SYS_ZH = {
        "Skeleton": "骨骼系统",
        "Muscles": "肌肉系统",
        "Heart": "心脏系统",
        "Sensory organs": "感觉器官",
        "Arteries": "动脉系统",
        "Veins": "静脉系统",
        "Nervous system": "周围神经",
        "Brain regions": "大脑分区",
        "Respiratory": "呼吸系统",
        "Digestive": "消化系统",
        "Urinary": "泌尿系统",
        "Lymphatic": "淋巴系统",
        "Endocrine": "内分泌系统",
        "Reproductive": "生殖系统",
        "Pregnancy reference": "妊娠解剖参考",
        "Body surface": "体表皮肤",
        "Male-derived bones": "补充骨骼参考",
        "Leg muscles (donor)": "下肢肌群",
        "Lateral pterygoid (reference)": "翼外肌参考",
        "Connective tissue": "结缔组织与韧带",
        "Male": "成年男性",
        "Female": "成年女性",
    }
    for en, zh in SYS_ZH.items():
        at = re.sub(rf"(name|label)\s*:\s*(['\"]){re.escape(en)}\2", rf"\1:'{zh}'", at)
    open(an_p, "w", encoding="utf-8").write(at)

# Update web/index.html title to Chinese Pro 4.4
idx_html = f"{ATLAS_DIR}/web/index.html"
if os.path.exists(idx_html):
    hs = open(idx_html, "r", encoding="utf-8").read()
    hs = re.sub(r"<title>.*?</title>", "<title>岐黄3D解剖 Pro 4.4 · 高精全离线三维人体与中医经穴旗舰版</title>", hs, flags=re.S)
    open(idx_html, "w", encoding="utf-8").write(hs)

print(f"[ok] Assembled 岐黄3D解剖 Pro 4.4 cleanly ({len(copied)} modules, zh_dict={len(zh_map)} entries)")
