#!/usr/bin/env python3
"""
Build-time 3D acupoint surface pre-snapper for BodyParts3D 4.0 Male.
Pre-computes exact snapped surface coordinates & outward normals for all 409 acupoints
(both left and right sides) directly against the real BodyParts3D solid + Skin meshes,
eliminating all runtime raycasting on Android devices (0.0 ms toggle latency!).
"""
import array
import json
import math
import os


def _vec_norm(x, y, z):
    d = math.sqrt(x * x + y * y + z * z)
    if d < 1e-8:
        return (0.0, 0.0, 1.0)
    return (x / d, y / d, z / d)


def _out_dir(rx0, ry0, rz0, zone, side, arm_anchors, leg_anchors):
    tx, ty, tz = rx0 * side, ry0, rz0
    if zone == "head":
        if ry0 >= 1.698 and abs(rx0) < 0.045:
            return _vec_norm(tx * 0.6, 1.0, (rz0 + 0.022) * 0.8)
        return _vec_norm(tx, (ty - 1.595) * 0.45, tz + 0.022)
    if zone == "neck":
        return _vec_norm(tx, 0.0, tz + 0.028)
    if zone == "perineum":
        return (0.0, -1.0, 0.0)
    if zone == "oral":
        return (0.0, 0.0, 1.0)
    if zone == "torso_top":
        return _vec_norm(side * 0.25, 0.92, 0.25 if rz0 >= 0 else -0.25)
    if zone == "torso_front":
        return _vec_norm(side * min(0.45, rx0 * 2.2), 0.0, 1.0)
    if zone == "torso_back":
        return _vec_norm(side * min(0.35, rx0 * 2.0), 0.0, -1.0)
    if zone == "torso_side":
        return _vec_norm(side, 0.0, 0.18 if rz0 >= 0 else -0.18)
    if zone in ("arm_front", "arm_back", "arm"):
        sh, el, wr = arm_anchors[side]
        if ty >= el[1]:
            t = max(0.0, min(1.0, (sh[1] - ty) / max(0.05, sh[1] - el[1])))
            ax = sh[0] + (el[0] - sh[0]) * t
            az = sh[2] + (el[2] - sh[2]) * t
        else:
            t = max(0.0, min(1.0, (el[1] - ty) / max(0.05, el[1] - wr[1])))
            ax = el[0] + (wr[0] - el[0]) * t
            az = el[2] + (wr[2] - el[2]) * t
        dx, dz = tx - ax, tz - az
        if dx * dx + dz * dz < 1e-5:
            is_back = zone == "arm_back" or (zone == "arm" and rz0 < -0.015)
            return _vec_norm(side * 0.3, 0.0, -1.0 if is_back else 1.0)
        return _vec_norm(dx, 0.0, dz)
    if zone in ("hand_palm", "hand"):
        is_back = zone == "hand" and rz0 < 0.02
        return _vec_norm(side * 0.12, 0.0, -1.0 if is_back else 1.0)
    if zone == "hand_back":
        return _vec_norm(side * 0.18, 0.0, -1.0)
    if zone in ("leg_front", "leg_back", "leg_medial", "leg_lateral"):
        hp, kn, ak = leg_anchors[side]
        if ty >= kn[1]:
            t = max(0.0, min(1.0, (hp[1] - ty) / max(0.05, hp[1] - kn[1])))
            ax = hp[0] + (kn[0] - hp[0]) * t
            az = hp[2] + (kn[2] - hp[2]) * t
        else:
            t = max(0.0, min(1.0, (kn[1] - ty) / max(0.05, kn[1] - ak[1])))
            ax = kn[0] + (ak[0] - kn[0]) * t
            az = kn[2] + (ak[2] - kn[2]) * t
        dx, dz = tx - ax, tz - az
        if dx * dx + dz * dz < 1e-5:
            if zone == "leg_back":
                return _vec_norm(side * 0.12, 0.0, -1.0)
            if zone == "leg_medial":
                return _vec_norm(-side, 0.0, 0.1)
            if zone == "leg_lateral":
                return _vec_norm(side, 0.0, 0.1)
            return _vec_norm(side * 0.18, 0.0, 1.0)
        return _vec_norm(dx, 0.0, dz)
    if zone == "foot_sole":
        return (0.0, -1.0, 0.0)
    if zone == "foot_medial":
        return _vec_norm(-side, 0.22, 0.12)
    if zone == "foot_lateral":
        return _vec_norm(side, 0.22, -0.08)
    return _vec_norm(side * 0.08, 1.0, 0.22)


def _ray_aabb_hit(ox, oy, oz, dx, dy, dz, b0, b1):
    tmin = 0.0
    tmax = 1.0
    for o, d, mn, mx in ((ox, dx, b0[0], b1[0]), (oy, dy, b0[1], b1[1]), (oz, dz, b0[2], b1[2])):
        if abs(d) < 1e-9:
            if o < mn or o > mx:
                return False
        else:
            inv = 1.0 / d
            t1 = (mn - o) * inv
            t2 = (mx - o) * inv
            if t1 > t2:
                t1, t2 = t2, t1
            if t1 > tmin:
                tmin = t1
            if t2 < tmax:
                tmax = t2
            if tmin > tmax:
                return False
    return True


def pre_snap_bundle(atlas_dir: str, bundle_path: str) -> None:
    import re as _re

    atlas_json = os.path.join(atlas_dir, "public", "models", "atlas.json")
    if not os.path.exists(atlas_json) or not os.path.exists(bundle_path):
        return

    atlas = json.load(open(atlas_json, encoding="utf-8"))
    bundle = json.load(open(bundle_path, encoding="utf-8"))
    pts = bundle.get("points", [])
    if not pts:
        return

    # Load all binary chunks into memory once (~60 MB)
    chunks_raw = []
    for ch in atlas.get("chunks", []):
        rel = ch["url"].lstrip("/")
        fp = os.path.join(atlas_dir, "public", rel)
        chunks_raw.append(open(fp, "rb").read() if os.path.exists(fp) else b"")

    def find_bounds(name_exact):
        for p in atlas["parts"]:
            if p.get("name") == name_exact:
                return p["bounds"]
        return None

    hl = find_bounds("Left humerus")
    rl = find_bounds("Left radius")
    fl = find_bounds("Left femur")
    tl = find_bounds("Left tibia")

    shL = ((hl[0][0] + hl[1][0]) * 0.5, hl[1][1] - 0.03, (hl[0][2] + hl[1][2]) * 0.5) if hl else (0.19, 1.385, -0.024)
    elL = ((hl[0][0] + hl[1][0]) * 0.5 + 0.02, hl[0][1], (hl[0][2] + hl[1][2]) * 0.5) if hl else (0.215, 1.107, -0.032)
    wrL = ((rl[0][0] + rl[1][0]) * 0.5 + 0.01, rl[0][1], (rl[0][2] + rl[1][2]) * 0.5 + 0.01) if rl else (0.26, 0.884, 0.01)
    hpL = ((fl[0][0] + fl[1][0]) * 0.5, fl[1][1] - 0.04, (fl[0][2] + fl[1][2]) * 0.5) if fl else (0.091, 0.872, -0.019)
    knL = ((fl[0][0] + fl[1][0]) * 0.5 - 0.01, fl[0][1], (fl[0][2] + fl[1][2]) * 0.5) if fl else (0.081, 0.446, -0.015)
    akL = ((tl[0][0] + tl[1][0]) * 0.5, tl[0][1] + 0.02, (tl[0][2] + tl[1][2]) * 0.5) if tl else (0.070, 0.064, -0.020)

    arm_anchors = {
        1: (shL, elL, wrL),
        -1: ((-shL[0], shL[1], shL[2]), (-elL[0], elL[1], elL[2]), (-wrL[0], wrL[1], wrL[2])),
    }
    leg_anchors = {
        1: (hpL, knL, akL),
        -1: ((-hpL[0], hpL[1], hpL[2]), (-knL[0], knL[1], knL[2]), (-akL[0], akL[1], akL[2])),
    }

    CELL = 0.015
    inv_cell = 1.0 / CELL
    EYEBALL_RE = _re.compile(r"\b(eyeball|cornea|lens|iris|pupil|retina|sclera|vitreous|anterior chamber|posterior chamber)\b", _re.I)

    def build_grid(part_filter):
        grid = {}
        for p in atlas["parts"]:
            if not part_filter(p):
                continue
            ci = p["chunk"]
            raw = chunks_raw[ci]
            if not raw:
                continue
            vc = p["vertexCount"]
            poff = p["positions"]
            pa = array.array("f")
            pa.frombytes(raw[poff : poff + vc * 12])
            for i in range(0, vc * 3, 3):
                vx, vy, vz = pa[i], pa[i + 1], pa[i + 2]
                key = (int(math.floor(vx * inv_cell)), int(math.floor(vy * inv_cell)), int(math.floor(vz * inv_cell)))
                lst = grid.get(key)
                if lst is None:
                    grid[key] = [(vx, vy, vz)]
                elif len(lst) < 28:
                    lst.append((vx, vy, vz))
        return grid

    OUTER_SOLID_SYS = {"muscular", "skeletal", "sensory", "connective"}
    # Exclude eyeball/cornea meshes from solid surface snap so infraorbital ST1/EX-HN7 anchor to orbital rim, not eyeball!
    solid_grid = build_grid(lambda p: p.get("system") in OUTER_SOLID_SYS and not EYEBALL_RE.search(str(p.get("name", ""))))
    skin_grid = build_grid(lambda p: p.get("name") == "Skin")

    def leg_axis_x(ty, side):
        hp, kn, ak = leg_anchors[side]
        if ty >= kn[1]:
            t = max(0.0, min(1.0, (hp[1] - ty) / max(0.05, hp[1] - kn[1])))
            return hp[0] + (kn[0] - hp[0]) * t
        t = max(0.0, min(1.0, (kn[1] - ty) / max(0.05, kn[1] - ak[1])))
        return kn[0] + (ak[0] - kn[0]) * t

    def snap_one(pt, side):
        rx0, ry0, rz0 = float(pt["pos"][0]), float(pt["pos"][1]), float(pt["pos"][2])
        zone = str(pt.get("zone") or "torso_front")
        is_midline = abs(rx0) < 0.001 and pt.get("side") not in (1, -1)
        tx, ty, tz = rx0 * side, ry0, rz0
        ox, oy, oz = _out_dir(rx0, ry0, rz0, zone, side, arm_anchors, leg_anchors)

        # Intraoral points (GV28, EX-HN10..13) sit inside oral cavity on tongue/frenulum — do NOT project onto outer teeth/lips!
        if zone == "oral":
            return [round(tx, 4), round(ty, 4), round(tz, 4), round(ox, 3), round(oy, 3), round(oz, 3)]

        dx, dy, dz = -ox, -oy, -oz
        is_limb = zone.startswith(("arm", "hand", "leg", "foot"))
        is_fine = zone.startswith(("hand", "foot")) or zone == "head"
        cast_back = 0.045 if zone.startswith(("hand", "foot")) else 0.085
        max_snap = 0.032 if zone.startswith(("hand", "foot")) else (0.072 if zone.startswith("arm") else 0.055)
        sx, sy, sz = tx + ox * cast_back, ty + oy * cast_back, tz + oz * cast_back
        ray_len = cast_back + max_snap
        leg_ax = leg_axis_x(ty, side) if zone == "leg_medial" else 0.0

        def query_grid(grid, proud_offset):
            best_t = 1e9
            found = False
            seen_cells = set()
            steps = int(ray_len / 0.010) + 2
            # Tighter search cylinder + projecting hit depth onto the exact ray avoids vertex-clustering collisions
            # and guarantees zero X-zigzag on midline (CV/GV) points!
            cyl_r = 0.0060 if is_fine else 0.0080
            cyl_r2 = cyl_r * cyl_r
            for st in range(steps):
                t_sample = (st / max(1, steps - 1)) * ray_len
                px = sx + dx * t_sample
                py = sy + dy * t_sample
                pz = sz + dz * t_sample
                cx = int(math.floor(px * inv_cell))
                cy = int(math.floor(py * inv_cell))
                cz = int(math.floor(pz * inv_cell))
                for ix in (cx - 1, cx, cx + 1):
                    for iy in (cy - 1, cy, cy + 1):
                        for iz in (cz - 1, cz, cz + 1):
                            ck = (ix, iy, iz)
                            if ck in seen_cells:
                                continue
                            seen_cells.add(ck)
                            verts = grid.get(ck)
                            if not verts:
                                continue
                            for vx, vy, vz in verts:
                                if is_limb and abs(rx0) > 0.02 and vx * side < 0.005:
                                    continue
                                abs_x = abs(vx)
                                if zone in ("torso_front", "torso_back") and abs_x > 0.195:
                                    continue
                                # Prevent torso_side (SP21/GB25/GB26) from jumping onto hanging arms!
                                if zone == "torso_side" and abs_x > 0.168:
                                    continue
                                # Prevent anterior neck (CV23) from jumping forward onto chin tip!
                                if zone == "neck" and rz0 > 0.02 and vz > 0.055:
                                    continue
                                # Prevent medial shin (LR5) from jumping laterally across tibia onto lateral calf!
                                if zone == "leg_medial" and (vx - leg_ax) * side > 0.008:
                                    continue
                                if zone in ("arm_front", "arm_back", "arm") and abs_x < 0.145:
                                    continue
                                qx, qy, qz = vx - sx, vy - sy, vz - sz
                                proj = qx * dx + qy * dy + qz * dz
                                if proj < 0.0 or proj > ray_len or proj >= best_t:
                                    continue
                                perp_x = qx - dx * proj
                                perp_y = qy - dy * proj
                                perp_z = qz - dz * proj
                                if perp_x * perp_x + perp_y * perp_y + perp_z * perp_z > cyl_r2:
                                    continue
                                # Ray-projected surface point (eliminates discrete vertex snapping jitter!)
                                hx = sx + dx * proj
                                hy = sy + dy * proj
                                hz = sz + dz * proj
                                dtx, dty, dtz = hx - tx, hy - ty, hz - tz
                                if dtx * dtx + dty * dty + dtz * dtz > max_snap * max_snap:
                                    continue
                                best_t = proj
                                found = True
            if found:
                hx = sx + dx * best_t + ox * proud_offset
                hy = sy + dy * best_t + oy * proud_offset
                hz = sz + dz * best_t + oz * proud_offset
                if is_midline:
                    hx = 0.0
                return (hx, hy, hz, ox, oy, oz)
            return None

        res = query_grid(solid_grid, 0.0042 if zone == "torso_front" else 0.0030)
        if res is None:
            res = query_grid(skin_grid, 0.0028)
        if res is None:
            hx = 0.0 if is_midline else tx + ox * 0.0025
            res = (hx, ty + oy * 0.0025, tz + oz * 0.0025, ox, oy, oz)
        return [round(res[0], 4), round(res[1], 4), round(res[2], 4), round(res[3], 3), round(res[4], 3), round(res[5], 3)]

    snapped_count = 0
    for pt in pts:
        explicit_side = pt.get("side")
        if explicit_side in (1, -1):
            pt["snapped"] = snap_one(pt, int(explicit_side))
        elif abs(float(pt["pos"][0])) > 0.008:
            sl = snap_one(pt, 1)
            sr = snap_one(pt, -1)
            pt["snapped"] = sl + sr
        else:
            pt["snapped"] = snap_one(pt, 1)
        snapped_count += 1

    with open(bundle_path, "w", encoding="utf-8") as f:
        json.dump(bundle, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[ok] Pre-snapped {snapped_count} 3D acupoints (L+R) against BodyParts3D solid+Skin meshes -> 0ms runtime toggle")

    # Export exact 1cm-Y BodyParts3D outer muscle+bone envelopes (separate Left & Right!) for Z-Anatomy surface clamping (~9 KB)
    arm_l, arm_r = {}, {}
    hand_l, hand_r = {}, {}
    leg_l, leg_r = {}, {}
    torso_env, sh_top = {}, {}

    def upd4(tbl, yb, ax, vz):
        b = tbl.get(yb)
        if b is None:
            tbl[yb] = [ax, ax, vz, vz]
        else:
            if ax < b[0]: b[0] = ax
            if ax > b[1]: b[1] = ax
            if vz < b[2]: b[2] = vz
            if vz > b[3]: b[3] = vz

    for p in atlas["parts"]:
        if p.get("system") not in OUTER_SOLID_SYS:
            continue
        raw = chunks_raw[p["chunk"]]
        if not raw:
            continue
        vc = p["vertexCount"]
        poff = p["positions"]
        pa = array.array("f")
        pa.frombytes(raw[poff : poff + vc * 12])
        for i in range(0, vc * 3, 3):
            vx, vy, vz = pa[i], pa[i + 1], pa[i + 2]
            ax = abs(vx)
            yb = int(math.floor(vy * 100.0))
            edge = 0.165 if vy >= 1.25 else (0.155 if vy >= 1.05 else 0.175)
            if vy > 1.25 and 0.09 <= ax <= 0.24:
                xb = int(math.floor(ax * 100.0))
                if vy > sh_top.get(xb, 0.0):
                    sh_top[xb] = vy
            if 0.85 <= vy <= 1.43 and ax > edge:
                upd4(arm_l if vx >= 0 else arm_r, yb, ax, vz)
            elif 0.72 <= vy < 0.86 and ax > 0.19:
                upd4(hand_l if vx >= 0 else hand_r, yb, ax, vz)
            elif 0.06 <= vy <= 0.83 and 0.025 < ax < 0.20:
                upd4(leg_l if vx >= 0 else leg_r, yb, ax, vz)
            elif 0.86 <= vy <= 1.46 and ax <= edge:
                b = torso_env.get(yb)
                if b is None:
                    torso_env[yb] = [ax, vz, vz]
                else:
                    if ax > b[0]: b[0] = ax
                    if vz < b[1]: b[1] = vz
                    if vz > b[2]: b[2] = vz

    fmt4 = lambda d: {str(k): [round(x, 4) for x in v] for k, v in sorted(d.items())}
    env_out = {
        "arm": fmt4(arm_l),
        "armL": fmt4(arm_l),
        "armR": fmt4(arm_r),
        "hand": fmt4(hand_l),
        "handL": fmt4(hand_l),
        "handR": fmt4(hand_r),
        "leg": fmt4(leg_l),
        "legL": fmt4(leg_l),
        "legR": fmt4(leg_r),
        "torso": {str(k): [round(x, 4) for x in v] for k, v in sorted(torso_env.items())},
        "shoulderTop": {str(k): round(v, 4) for k, v in sorted(sh_top.items())},
    }
    env_path = os.path.join(atlas_dir, "public", "data", "bp3d_envelope.json")
    os.makedirs(os.path.dirname(env_path), exist_ok=True)
    with open(env_path, "w", encoding="utf-8") as ef:
        json.dump(env_out, ef, separators=(",", ":"))
    print(f"[ok] Exported BP3D outer muscle+bone envelope (L+R) -> {env_path} ({len(arm_l)}/{len(arm_r)} arm, {len(hand_l)}/{len(hand_r)} hand, {len(leg_l)}/{len(leg_r)} leg slices)")


if __name__ == "__main__":
    import sys
    a_dir = sys.argv[1] if len(sys.argv) > 1 else "/tmp/atlas-r2"
    b_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(a_dir, "public", "data", "tcm_bundle.json")
    pre_snap_bundle(a_dir, b_path)
