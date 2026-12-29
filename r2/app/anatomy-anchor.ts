import * as T from 'three';

export interface RegionalAnchors {
  body: T.Box3;
  torso: T.Box3;
  head: T.Box3;
  pelvis: T.Box3;
  thorax: T.Box3;
  osteoCore: T.Box3;
  leftArmBox: T.Box3;
  rightArmBox: T.Box3;
  leftLegBox: T.Box3;
  rightLegBox: T.Box3;
  spineZ: number;
  sternumZ: number;
  shoulderL: T.Vector3;
  shoulderR: T.Vector3;
  elbowL: T.Vector3;
  elbowR: T.Vector3;
  wristL: T.Vector3;
  wristR: T.Vector3;
  handTipL: T.Vector3;
  handTipR: T.Vector3;
  hipL: T.Vector3;
  hipR: T.Vector3;
  kneeL: T.Vector3;
  kneeR: T.Vector3;
  ankleL: T.Vector3;
  ankleR: T.Vector3;
  footTipL: T.Vector3;
  footTipR: T.Vector3;
  armRadius: number;
  legRadius: number;
}

function centerOf(b: T.Box3, fallback: T.Vector3): T.Vector3 {
  return b.isEmpty() ? fallback.clone() : b.getCenter(new T.Vector3());
}

/**
 * Computes anatomically accurate bone-anchored reference frames for both
 * male (arms-down BodyParts3D) and female (A-pose HRA) coordinate systems.
 * Prevents arm-spread width distortion and Z-axis drift across sexes.
 */
export function buildRegionalAnchors(atlas: any, bounds: T.Box3[]): RegionalAnchors {
  const body = new T.Box3();
  for (let i = 0; i < bounds.length; i++) {
    const pt = atlas?.parts?.[i];
    if (pt && pt.system !== 'integumentary' && !bounds[i].isEmpty()) {
      body.union(bounds[i]);
    }
  }
  if (body.isEmpty()) {
    body.set(new T.Vector3(-0.32, 0, -0.14), new T.Vector3(0.32, 1.71, 0.14));
  }
  const bMinY = body.min.y;
  const bSpanY = Math.max(0.5, body.max.y - body.min.y);
  const bCenter = body.getCenter(new T.Vector3());

  const head = new T.Box3();
  const thorax = new T.Box3();
  const pelvis = new T.Box3();
  const torso = new T.Box3();
  const sternum = new T.Box3();
  const spine = new T.Box3();
  const osteoCore = new T.Box3();
  const humerusL = new T.Box3();
  const humerusR = new T.Box3();
  const forearmL = new T.Box3();
  const forearmR = new T.Box3();
  const handL = new T.Box3();
  const handR = new T.Box3();
  const femurL = new T.Box3();
  const femurR = new T.Box3();
  const patellaL = new T.Box3();
  const patellaR = new T.Box3();
  const shinL = new T.Box3();
  const shinR = new T.Box3();
  const footL = new T.Box3();
  const footR = new T.Box3();

  const cTmp = new T.Vector3();
  for (let i = 0; i < bounds.length; i++) {
    const pt = atlas?.parts?.[i];
    const b = bounds[i];
    if (!pt || !b || b.isEmpty()) continue;
    const sys = String(pt.system || '');
    if (sys !== 'skeletal' && sys !== 'borrowed' && sys !== 'connective') continue;
    b.getCenter(cTmp);
    const relY = (cTmp.y - bMinY) / bSpanY;
    const nm = String(pt.name || '').toLowerCase();
    const isL = /\bleft\b|\(l\)|\b_l\b/.test(nm) || (!/\bright\b|\(r\)|\b_r\b/.test(nm) && cTmp.x > bCenter.x + 0.015);
    const isR = /\bright\b|\(r\)|\b_r\b/.test(nm) || (!/\bleft\b|\(l\)|\b_l\b/.test(nm) && cTmp.x < bCenter.x - 0.015);

    if (relY > 0.82 && /frontal|parietal|occipital|temporal|cranium|skull|mandible|maxilla|zygomatic/.test(nm)) {
      head.union(b);
      osteoCore.union(b);
    }
    if (/sternum|manubrium|xiphoid/.test(nm)) {
      sternum.union(b);
      thorax.union(b);
      torso.union(b);
      osteoCore.union(b);
    }
    if (/\brib\b|costal|clavicle|scapula/.test(nm) && relY > 0.58) {
      thorax.union(b);
      torso.union(b);
      osteoCore.union(b);
    }
    if (/vertebra|sacrum|coccyx|atlas|axis/.test(nm)) {
      spine.union(b);
      torso.union(b);
      osteoCore.union(b);
    }
    if (/hip bone|ilium|ischium|pubis|pelvis|coxal/.test(nm)) {
      pelvis.union(b);
      torso.union(b);
      osteoCore.union(b);
    }
    if (/humerus/.test(nm)) {
      (isL ? humerusL : humerusR).union(b);
    }
    if (/\bradius\b|\bulna\b/.test(nm)) {
      (isL ? forearmL : forearmR).union(b);
    }
    if (/carpal|metacarpal|phalanx of.*finger|thumb|hand/.test(nm)) {
      (isL ? handL : handR).union(b);
    }
    if (/femur/.test(nm)) {
      (isL ? femurL : femurR).union(b);
      osteoCore.union(b);
    }
    if (/patella/.test(nm)) {
      (isL ? patellaL : patellaR).union(b);
    }
    if (/\btibia\b|\bfibula\b/.test(nm)) {
      (isL ? shinL : shinR).union(b);
      osteoCore.union(b);
    }
    if (/calcaneus|talus|tarsal|metatarsal|phalanx of.*toe|foot/.test(nm)) {
      (isL ? footL : footR).union(b);
      osteoCore.union(b);
    }
  }

  if (head.isEmpty()) {
    head.set(
      new T.Vector3(bCenter.x - 0.08, bMinY + bSpanY * 0.86, bCenter.z - 0.11),
      new T.Vector3(bCenter.x + 0.08, body.max.y, bCenter.z + 0.09)
    );
  }
  if (torso.isEmpty()) {
    torso.set(
      new T.Vector3(bCenter.x - 0.16, bMinY + bSpanY * 0.48, bCenter.z - 0.11),
      new T.Vector3(bCenter.x + 0.16, bMinY + bSpanY * 0.85, bCenter.z + 0.11)
    );
  }
  if (pelvis.isEmpty()) {
    pelvis.set(
      new T.Vector3(torso.min.x, bMinY + bSpanY * 0.47, torso.min.z),
      new T.Vector3(torso.max.x, bMinY + bSpanY * 0.59, torso.max.z)
    );
  }
  if (thorax.isEmpty()) {
    thorax.set(
      new T.Vector3(torso.min.x, bMinY + bSpanY * 0.64, torso.min.z),
      new T.Vector3(torso.max.x, bMinY + bSpanY * 0.84, torso.max.z)
    );
  }
  if (osteoCore.isEmpty()) {
    osteoCore.copy(body);
  }

  const tCenter = torso.getCenter(new T.Vector3());
  const spineZ = !spine.isEmpty() ? spine.min.z : torso.min.z;
  const sternumZ = !sternum.isEmpty() ? sternum.max.z : torso.max.z;

  // Build left/right upper-limb skeletal chains (handles arms-down AND A-pose seamlessly!)
  const makeArmChain = (hum: T.Box3, fore: T.Box3, hand: T.Box3, sign: number) => {
    const sh = !hum.isEmpty()
      ? new T.Vector3(sign > 0 ? hum.min.x + (hum.max.x - hum.min.x) * 0.3 : hum.max.x - (hum.max.x - hum.min.x) * 0.3, hum.max.y, (hum.min.z + hum.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.17, bMinY + bSpanY * 0.81, tCenter.z);
    const el = !hum.isEmpty()
      ? new T.Vector3(sign > 0 ? hum.max.x - (hum.max.x - hum.min.x) * 0.25 : hum.min.x + (hum.max.x - hum.min.x) * 0.25, hum.min.y, (hum.min.z + hum.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.22, bMinY + bSpanY * 0.64, tCenter.z);
    const wr = !fore.isEmpty()
      ? new T.Vector3(sign > 0 ? fore.max.x - (fore.max.x - fore.min.x) * 0.22 : fore.min.x + (fore.max.x - fore.min.x) * 0.22, fore.min.y, (fore.min.z + fore.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.26, bMinY + bSpanY * 0.51, tCenter.z + 0.02);
    const tip = !hand.isEmpty()
      ? new T.Vector3(sign > 0 ? hand.max.x : hand.min.x, hand.min.y, (hand.min.z + hand.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.30, bMinY + bSpanY * 0.42, tCenter.z + 0.04);
    return { sh, el, wr, tip };
  };

  const armL = makeArmChain(humerusL, forearmL, handL, 1);
  const armR = makeArmChain(humerusR, forearmR, handR, -1);

  // Build left/right lower-limb skeletal chains
  const makeLegChain = (fem: T.Box3, pat: T.Box3, shn: T.Box3, ft: T.Box3, sign: number) => {
    const hp = !fem.isEmpty()
      ? new T.Vector3((fem.min.x + fem.max.x) * 0.5, fem.max.y, (fem.min.z + fem.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.10, bMinY + bSpanY * 0.52, tCenter.z);
    const kn = !pat.isEmpty()
      ? centerOf(pat, new T.Vector3(hp.x, bMinY + bSpanY * 0.27, hp.z + 0.03))
      : !fem.isEmpty()
        ? new T.Vector3((fem.min.x + fem.max.x) * 0.5, fem.min.y, fem.max.z)
        : new T.Vector3(tCenter.x + sign * 0.095, bMinY + bSpanY * 0.27, tCenter.z + 0.02);
    const an = !shn.isEmpty()
      ? new T.Vector3((shn.min.x + shn.max.x) * 0.5, shn.min.y, (shn.min.z + shn.max.z) * 0.5)
      : new T.Vector3(tCenter.x + sign * 0.09, bMinY + bSpanY * 0.04, tCenter.z);
    const ftip = !ft.isEmpty()
      ? new T.Vector3((ft.min.x + ft.max.x) * 0.5, ft.min.y + 0.012, ft.max.z)
      : new T.Vector3(an.x, bMinY + 0.015, an.z + 0.11);
    return { hp, kn, an, ftip };
  };

  const legL = makeLegChain(femurL, patellaL, shinL, footL, 1);
  const legR = makeLegChain(femurR, patellaR, shinR, footR, -1);

  const leftArmBox = new T.Box3();
  if (!humerusL.isEmpty()) leftArmBox.union(humerusL);
  if (!forearmL.isEmpty()) leftArmBox.union(forearmL);
  if (!handL.isEmpty()) leftArmBox.union(handL);
  const rightArmBox = new T.Box3();
  if (!humerusR.isEmpty()) rightArmBox.union(humerusR);
  if (!forearmR.isEmpty()) rightArmBox.union(forearmR);
  if (!handR.isEmpty()) rightArmBox.union(handR);
  const leftLegBox = new T.Box3();
  if (!femurL.isEmpty()) leftLegBox.union(femurL);
  if (!shinL.isEmpty()) leftLegBox.union(shinL);
  if (!footL.isEmpty()) leftLegBox.union(footL);
  const rightLegBox = new T.Box3();
  if (!femurR.isEmpty()) rightLegBox.union(femurR);
  if (!shinR.isEmpty()) rightLegBox.union(shinR);
  if (!footR.isEmpty()) rightLegBox.union(footR);

  return {
    body,
    torso,
    head,
    pelvis,
    thorax,
    osteoCore,
    leftArmBox,
    rightArmBox,
    leftLegBox,
    rightLegBox,
    spineZ,
    sternumZ,
    shoulderL: armL.sh,
    shoulderR: armR.sh,
    elbowL: armL.el,
    elbowR: armR.el,
    wristL: armL.wr,
    wristR: armR.wr,
    handTipL: armL.tip,
    handTipR: armR.tip,
    hipL: legL.hp,
    hipR: legL.hp.clone().setX(legR.hp.x).setY(legR.hp.y).setZ(legR.hp.z),
    kneeL: legL.kn,
    kneeR: legR.kn,
    ankleL: legL.an,
    ankleR: legR.an,
    footTipL: legL.ftip,
    footTipR: legR.ftip,
    armRadius: 0.048,
    legRadius: 0.068,
  };
}

/**
 * Solves an anatomically accurate 3D surface position and outward normal for an acupoint
 * on either male or female models using real skeletal chains + targeted surface raycasting.
 */
export function solveAcupointSurface(
  p: { pos: [number, number, number]; zone?: string; name?: string },
  side: 1 | -1,
  anchors: RegionalAnchors,
  solidTargets: T.Object3D[],
  rc: T.Raycaster
): { position: T.Vector3; normal: T.Vector3 } {
  const [rx0, ry0, rz0] = p.pos;
  const zone = p.zone || 'torso_front';
  const tCenter = anchors.torso.getCenter(new T.Vector3());
  const tSize = anchors.torso.getSize(new T.Vector3());
  const hCenter = anchors.head.getCenter(new T.Vector3());
  const hSize = anchors.head.getSize(new T.Vector3());

  const target = new T.Vector3();
  const rayOrigin = new T.Vector3();
  const rayDir = new T.Vector3(0, 0, -1);

  if (zone === 'head') {
    // Reference head range in waypoints: y in [1.46, 1.70], x in [0, 0.08], z in [-0.08, 0.095]
    const ny = T.MathUtils.clamp((ry0 - 1.46) / 0.24, 0, 1);
    const nx = T.MathUtils.clamp(rx0 / 0.078, 0, 1.15) * side;
    const nz = T.MathUtils.clamp((rz0 - 0.005) / 0.095, -1.1, 1.1);
    target.set(
      hCenter.x + nx * (hSize.x * 0.54),
      anchors.head.min.y + ny * hSize.y,
      hCenter.z + nz * (hSize.z * 0.55)
    );
    const hc = new T.Vector3(hCenter.x, target.y, hCenter.z);
    rayDir.copy(hc).sub(target);
    if (ny > 0.92 && Math.abs(rx0) < 0.035) {
      // Vertex (Baihui / Sishencong): cast straight down
      rayDir.set(0, -1, 0);
      rayOrigin.set(target.x, anchors.head.max.y + 0.14, target.z);
    } else {
      if (rayDir.lengthSq() < 1e-5) rayDir.set(0, 0, -1);
      rayDir.normalize();
      rayOrigin.copy(target).addScaledVector(rayDir, -0.18);
    }
  } else if (zone === 'torso_front' || zone === 'torso_back') {
    // Reference torso range: y in [0.80, 1.44], x in [0, 0.165]
    const ny = T.MathUtils.clamp((ry0 - 0.80) / 0.64, 0, 1.04);
    const nx = T.MathUtils.clamp(rx0 / 0.155, 0, 1.15) * side;
    const sy = anchors.pelvis.min.y + ny * (anchors.thorax.max.y - anchors.pelvis.min.y);
    const sx = tCenter.x + nx * (tSize.x * 0.56);
    const isBack = zone === 'torso_back';
    target.set(sx, sy, isBack ? anchors.spineZ - 0.02 : anchors.sternumZ + 0.02);
    rayDir.set(0, 0, isBack ? 1 : -1);
    rayOrigin.set(sx, sy, isBack ? anchors.torso.min.z - 0.25 : anchors.torso.max.z + 0.25);
  } else if (zone === 'arm' || zone === 'hand') {
    const sh = side > 0 ? anchors.shoulderL : anchors.shoulderR;
    const el = side > 0 ? anchors.elbowL : anchors.elbowR;
    const wr = side > 0 ? anchors.wristL : anchors.wristR;
    const tip = side > 0 ? anchors.handTipL : anchors.handTipR;

    // Interpolate along true 3-segment skeletal axis (shoulder -> elbow -> wrist -> fingertips)
    const axisPt = new T.Vector3();
    if (ry0 >= 1.07) {
      const t = T.MathUtils.clamp((1.38 - ry0) / (1.38 - 1.07), 0, 1);
      axisPt.lerpVectors(sh, el, t);
    } else if (ry0 >= 0.84) {
      const t = T.MathUtils.clamp((1.07 - ry0) / (1.07 - 0.84), 0, 1);
      axisPt.lerpVectors(el, wr, t);
    } else {
      const t = T.MathUtils.clamp((0.84 - ry0) / (0.84 - 0.70), 0, 1);
      axisPt.lerpVectors(wr, tip, t);
    }
    // Determine anterior (palmar/flexor) vs posterior (dorsal/extensor) side from rz0
    const isPost = rz0 < 0.005;
    const radialBias = rz0 > 0.028 ? 0.015 : rz0 < -0.012 ? -0.012 : 0;
    target.copy(axisPt);
    target.z += isPost ? -0.035 : 0.035;
    target.x += side * radialBias;
    rayDir.set(0, 0, isPost ? 1 : -1);
    rayOrigin.set(target.x, target.y, axisPt.z + (isPost ? -0.22 : 0.22));
  } else if (zone === 'leg_front' || zone === 'leg_back') {
    const hp = side > 0 ? anchors.hipL : anchors.hipR;
    const kn = side > 0 ? anchors.kneeL : anchors.kneeR;
    const an = side > 0 ? anchors.ankleL : anchors.ankleR;

    const axisPt = new T.Vector3();
    if (ry0 >= 0.48) {
      const t = T.MathUtils.clamp((0.88 - ry0) / (0.88 - 0.48), 0, 1);
      axisPt.lerpVectors(hp, kn, t);
    } else {
      const t = T.MathUtils.clamp((0.48 - ry0) / (0.48 - 0.075), 0, 1);
      axisPt.lerpVectors(kn, an, t);
    }
    // Medial (rx0 <= 0.09) vs anterior/posterior vs lateral (rx0 >= 0.12)
    const isBack = zone === 'leg_back';
    const isLateral = rx0 >= 0.115;
    const isMedial = rx0 <= 0.086 && !isBack;
    target.copy(axisPt);
    if (isLateral) {
      rayDir.set(-side, 0, isBack ? 0.35 : -0.25).normalize();
      rayOrigin.copy(axisPt).addScaledVector(rayDir, -0.24);
    } else if (isMedial) {
      rayDir.set(side, 0, -0.2).normalize();
      rayOrigin.copy(axisPt).addScaledVector(rayDir, -0.18);
    } else {
      rayDir.set(0, 0, isBack ? 1 : -1);
      rayOrigin.set(axisPt.x + side * ((rx0 - 0.098) * 0.45), axisPt.y, axisPt.z + (isBack ? -0.26 : 0.26));
    }
  } else {
    // Foot
    const an = side > 0 ? anchors.ankleL : anchors.ankleR;
    const tip = side > 0 ? anchors.footTipL : anchors.footTipR;
    const t = T.MathUtils.clamp((rz0 + 0.025) / 0.125, 0, 1);
    target.lerpVectors(an, tip, t);
    target.y = anchors.body.min.y + T.MathUtils.clamp(ry0, 0.01, 0.085);
    const isSole = ry0 <= 0.014 && rz0 < 0.06;
    if (isSole) {
      rayDir.set(0, 1, 0);
      rayOrigin.set(target.x, anchors.body.min.y - 0.08, target.z);
    } else {
      rayDir.set(0, -1, 0);
      rayOrigin.set(target.x, anchors.body.min.y + 0.22, target.z);
    }
  }

  let finalPos = target.clone();
  let outwardNormal = rayDir.clone().negate().normalize();

  if (solidTargets.length > 0) {
    rc.set(rayOrigin, rayDir);
    const hits = rc.intersectObjects(solidTargets, false);
    for (const h of hits) {
      // Keep torso hits inside torso width; limb hits away from torso center
      const dxTorso = Math.abs(h.point.x - tCenter.x);
      if ((zone === 'torso_front' || zone === 'torso_back') && dxTorso > tSize.x * 0.65) continue;
      if ((zone === 'arm' || zone === 'hand') && dxTorso < tSize.x * 0.44) continue;
      finalPos.copy(h.point).addScaledVector(rayDir, -0.0035);
      if (h.face?.normal) {
        outwardNormal.copy(h.face.normal).normalize();
        if (outwardNormal.dot(rayDir) > 0) outwardNormal.negate();
      }
      break;
    }
  }

  return { position: finalPos, normal: outwardNormal };
}

/**
 * Builds a 3D B-Cun (骨度分寸) glowing measurement ruler group anchored to true skeletal bounds.
 */
export function buildBCunRulerGroup(anchors: RegionalAnchors): T.Group {
  const grp = new T.Group();
  grp.name = 'r2_bcun_ruler_group';
  const tCenter = anchors.torso.getCenter(new T.Vector3());
  const frontZ = anchors.sternumZ + 0.045;
  const sideX = anchors.torso.max.x + 0.025;

  const segments: Array<{ a: T.Vector3; b: T.Vector3; cun: number; label: string; color: number }> = [
    {
      a: new T.Vector3(tCenter.x, anchors.thorax.max.y - 0.02, frontZ),
      b: new T.Vector3(tCenter.x, (anchors.thorax.min.y + anchors.pelvis.max.y) * 0.5, frontZ),
      cun: 8,
      label: '胸剑-脐 8寸',
      color: 0xf59e0b,
    },
    {
      a: new T.Vector3(tCenter.x, (anchors.thorax.min.y + anchors.pelvis.max.y) * 0.5, frontZ),
      b: new T.Vector3(tCenter.x, anchors.pelvis.min.y + 0.04, frontZ),
      cun: 5,
      label: '脐-耻骨 5寸',
      color: 0x10b981,
    },
    {
      a: new T.Vector3(tCenter.x - anchors.thorax.getSize(new T.Vector3()).x * 0.34, anchors.thorax.min.y + (anchors.thorax.max.y - anchors.thorax.min.y) * 0.56, frontZ + 0.01),
      b: new T.Vector3(tCenter.x + anchors.thorax.getSize(new T.Vector3()).x * 0.34, anchors.thorax.min.y + (anchors.thorax.max.y - anchors.thorax.min.y) * 0.56, frontZ + 0.01),
      cun: 8,
      label: '两乳间 8寸',
      color: 0x38bdf8,
    },
    {
      a: anchors.elbowL.clone().add(new T.Vector3(0, 0, 0.055)),
      b: anchors.wristL.clone().add(new T.Vector3(0, 0, 0.055)),
      cun: 12,
      label: '肘-腕 12寸',
      color: 0xf59e0b,
    },
    {
      a: anchors.kneeL.clone().add(new T.Vector3(0.055, 0, 0.04)),
      b: anchors.ankleL.clone().add(new T.Vector3(0.055, 0, 0.04)),
      cun: 16,
      label: '腘-外踝 16寸',
      color: 0x38bdf8,
    },
    {
      a: anchors.hipR.clone().add(new T.Vector3(-0.07, 0, 0.03)),
      b: anchors.kneeR.clone().add(new T.Vector3(-0.07, 0, 0.03)),
      cun: 19,
      label: '大转子-腘 19寸',
      color: 0xa855f7,
    },
    {
      a: new T.Vector3(sideX, anchors.head.max.y - 0.02, anchors.head.max.z + 0.02),
      b: new T.Vector3(sideX, anchors.head.min.y + 0.04, anchors.head.max.z + 0.02),
      cun: 12,
      label: '头面骨度 12寸',
      color: 0x10b981,
    },
  ];

  const tickGeo = new T.SphereGeometry(0.0038, 8, 8);
  const makeSprite = (txt: string, hex: number) => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 56;
    const cx = cv.getContext('2d')!;
    cx.fillStyle = 'rgba(8, 12, 22, 0.88)';
    cx.beginPath();
    if (typeof (cx as any).roundRect === 'function') (cx as any).roundRect(4, 4, 248, 48, 22);
    else cx.rect(4, 4, 248, 48);
    cx.fill();
    cx.strokeStyle = '#' + hex.toString(16).padStart(6, '0');
    cx.lineWidth = 3;
    cx.stroke();
    cx.fillStyle = '#f8fafc';
    cx.font = 'bold 24px system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(txt, 128, 29, 232);
    const tx = new T.CanvasTexture(cv);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false }));
    sp.scale.set(0.145, 0.032, 1);
    sp.renderOrder = 30;
    return sp;
  };

  for (const seg of segments) {
    const mat = new T.MeshStandardMaterial({ color: seg.color, emissive: seg.color, emissiveIntensity: 0.75, roughness: 0.25 });
    const curve = new T.LineCurve3(seg.a, seg.b);
    const tube = new T.Mesh(new T.TubeGeometry(curve, 12, 0.0022, 6, false), mat);
    tube.renderOrder = 15;
    grp.add(tube);

    for (let i = 0; i <= seg.cun; i++) {
      const p = new T.Vector3().lerpVectors(seg.a, seg.b, i / seg.cun);
      const tick = new T.Mesh(tickGeo, mat);
      tick.position.copy(p);
      const isMajor = i === 0 || i === seg.cun || i % 4 === 0;
      tick.scale.setScalar(isMajor ? 1.45 : 0.78);
      grp.add(tick);
    }

    const mid = new T.Vector3().lerpVectors(seg.a, seg.b, 0.5);
    const lbl = makeSprite(seg.label, seg.color);
    lbl.position.copy(mid).add(new T.Vector3(0, 0.012, 0.02));
    grp.add(lbl);
  }

  return grp;
}
