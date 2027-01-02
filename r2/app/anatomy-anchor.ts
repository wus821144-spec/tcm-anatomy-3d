import * as T from 'three';

export interface RegionalAnchors {
  body: T.Box3;
  torso: T.Box3;
  head: T.Box3;
  pelvis: T.Box3;
  thorax: T.Box3;
  sternum: T.Box3;
  osteoCore: T.Box3;
  leftArmBox: T.Box3;
  rightArmBox: T.Box3;
  leftLegBox: T.Box3;
  rightLegBox: T.Box3;
  // Real BodyParts3D visceral organ bounding boxes (empty if absent)
  heartBox: T.Box3;
  lungLBox: T.Box3;
  lungRBox: T.Box3;
  liverBox: T.Box3;
  gallbladderBox: T.Box3;
  stomachBox: T.Box3;
  spleenBox: T.Box3;
  kidneyLBox: T.Box3;
  kidneyRBox: T.Box3;
  bladderBox: T.Box3;
  tracheaBox: T.Box3;
  diaphragmBox: T.Box3;
  smallIntestineBox: T.Box3;
  largeIntestineBox: T.Box3;
  eyeLBox: T.Box3;
  brainBox: T.Box3;
  aorticArchBox: T.Box3;
  svcBox: T.Box3;
  abdAortaBox: T.Box3;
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

  // Real visceral organ bounding boxes directly measured from BodyParts3D meshes
  const heartBox = new T.Box3();
  const lungLBox = new T.Box3();
  const lungRBox = new T.Box3();
  const liverBox = new T.Box3();
  const gallbladderBox = new T.Box3();
  const stomachBox = new T.Box3();
  const spleenBox = new T.Box3();
  const kidneyLBox = new T.Box3();
  const kidneyRBox = new T.Box3();
  const bladderBox = new T.Box3();
  const tracheaBox = new T.Box3();
  const diaphragmBox = new T.Box3();
  const smallIntestineBox = new T.Box3();
  const largeIntestineBox = new T.Box3();
  const eyeLBox = new T.Box3();
  const brainBox = new T.Box3();
  const aorticArchBox = new T.Box3();
  const svcBox = new T.Box3();
  const abdAortaBox = new T.Box3();

  const cTmp = new T.Vector3();
  for (let i = 0; i < bounds.length; i++) {
    const pt = atlas?.parts?.[i];
    const b = bounds[i];
    if (!pt || !b || b.isEmpty()) continue;
    const sys = String(pt.system || '');
    b.getCenter(cTmp);
    const relY = (cTmp.y - bMinY) / bSpanY;
    const nm = String(pt.name || '').toLowerCase();

    // Collect real visceral organ bounding boxes before filtering to skeletal
    if (sys === 'cardiac' && !/(?:third|fourth|lateral)\s+ventricle/.test(nm)) {
      heartBox.union(b);
    } else if (sys === 'respiratory') {
      if (nm === 'trachea') tracheaBox.union(b);
      else if (/bronch|lung/.test(nm) && relY > 0.65 && relY < 0.88) {
        if (cTmp.x >= bCenter.x) lungLBox.union(b);
        else lungRBox.union(b);
      }
    } else if (sys === 'digestive') {
      if (/liver|hepatic biliary|hepatic duct/.test(nm)) liverBox.union(b);
      else if (nm === 'gallbladder') gallbladderBox.union(b);
      else if (nm === 'stomach') stomachBox.union(b);
      else if (/duodenum|jejunum|ileum|small intestine/.test(nm)) smallIntestineBox.union(b);
      else if (/ascending colon|transverse colon|descending colon|cecum|rectum/.test(nm)) largeIntestineBox.union(b);
    } else if (sys === 'lymphatic' && nm === 'spleen') {
      spleenBox.union(b);
    } else if (sys === 'urinary') {
      if (nm === 'left kidney') kidneyLBox.union(b);
      else if (nm === 'right kidney') kidneyRBox.union(b);
      else if (nm === 'urinary bladder') bladderBox.union(b);
    } else if (sys === 'muscular' && nm === 'diaphragm') {
      diaphragmBox.union(b);
    } else if (sys === 'sensory' && /left eyeball/.test(nm)) {
      eyeLBox.union(b);
    } else if ((sys === 'nervous' || sys === 'brain') && relY > 0.86 && /cerebr|cerebell|lobe|fornix|midbrain|pons|thalamus|ventricle|corpus callosum/.test(nm)) {
      brainBox.union(b);
    } else if (sys === 'arterial') {
      if (nm === 'arch of aorta') aorticArchBox.union(b);
      else if (nm === 'abdominal aorta') abdAortaBox.union(b);
    } else if (sys === 'venous' && nm === 'superior vena cava') {
      svcBox.union(b);
    }

    if (sys !== 'skeletal' && sys !== 'borrowed' && sys !== 'connective') continue;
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
    // Use strict word boundary \bscapula\b so "levator scapulae" muscle never inflates thorax.max.y!
    if (/\brib\b|costal|\bclavicle\b|\bscapula\b/.test(nm) && !/levator|muscle/.test(nm) && relY > 0.58) {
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
    sternum,
    osteoCore,
    leftArmBox,
    rightArmBox,
    leftLegBox,
    rightLegBox,
    heartBox,
    lungLBox,
    lungRBox,
    liverBox,
    gallbladderBox,
    stomachBox,
    spleenBox,
    kidneyLBox,
    kidneyRBox,
    bladderBox,
    tracheaBox,
    diaphragmBox,
    smallIntestineBox,
    largeIntestineBox,
    eyeLBox,
    brainBox,
    aorticArchBox,
    svcBox,
    abdAortaBox,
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
 * Solves an anatomically exact 3D surface position and outward normal for an acupoint
 * on the BodyParts3D Male model using exact metric coordinates + constrained short-range
 * directional surface raycasting onto solid body meshes (with Skin mesh fallback for soft-tissue
 * gaps like intercostal spaces, palm/sole, ears, nose) — zero linear stretching, zero cross-limb jumps.
 */
export function solveAcupointSurface(
  p: { pos: [number, number, number]; zone?: string; name?: string; snapped?: number[]; side?: 1 | -1 },
  side: 1 | -1,
  anchors: RegionalAnchors,
  solidTargets: T.Object3D[],
  rc: T.Raycaster,
  skinTargets: T.Object3D[] = [],
  solidBounds?: T.Box3[],
  skinBounds?: T.Box3[]
): { position: T.Vector3; normal: T.Vector3 } {
  // Fast O(1) path: use build-time pre-snapped BodyParts3D surface coordinates (0ms runtime raycasting!)
  if (Array.isArray(p.snapped) && p.snapped.length >= 6) {
    if (p.side === -1 || p.side === 1) {
      return {
        position: new T.Vector3(p.snapped[0], p.snapped[1], p.snapped[2]),
        normal: new T.Vector3(p.snapped[3], p.snapped[4], p.snapped[5]).normalize(),
      };
    }
    if (side === -1 && p.snapped.length >= 12) {
      return {
        position: new T.Vector3(p.snapped[6], p.snapped[7], p.snapped[8]),
        normal: new T.Vector3(p.snapped[9], p.snapped[10], p.snapped[11]).normalize(),
      };
    }
    const sx = side === -1 ? -p.snapped[0] : p.snapped[0];
    const snx = side === -1 ? -p.snapped[3] : p.snapped[3];
    return {
      position: new T.Vector3(sx, p.snapped[1], p.snapped[2]),
      normal: new T.Vector3(snx, p.snapped[4], p.snapped[5]).normalize(),
    };
  }

  const [rx0, ry0, rz0] = p.pos;
  const zone = p.zone || 'torso_front';
  const isMidline = Math.abs(rx0) < 0.001 && !p.side;

  // Coordinates in WAYPOINTS & EXTRA_48_POINTS are directly calibrated to Male BodyParts3D world space (left x >= 0)
  const target = new T.Vector3(rx0 * side, ry0, rz0);

  // Compute local anatomical outward normal for this zone so raycast approaches strictly from outside the surface
  const outDir = new T.Vector3(0, 0, 1);

  if (zone === 'head') {
    const hCenter = new T.Vector3(0, 1.595, -0.022);
    if (ry0 >= 1.698 && Math.abs(rx0) < 0.045) {
      outDir.set(rx0 * side * 0.6, 1, (rz0 + 0.022) * 0.8).normalize();
    } else {
      outDir.copy(target).sub(hCenter);
      outDir.y *= 0.45;
      if (outDir.lengthSq() < 1e-5) outDir.set(0, 0, 1);
      outDir.normalize();
    }
  } else if (zone === 'neck') {
    const nCenter = new T.Vector3(0, ry0, -0.028);
    outDir.copy(target).sub(nCenter);
    outDir.y = 0;
    if (outDir.lengthSq() < 1e-5) outDir.set(0, 0, 1);
    outDir.normalize();
  } else if (zone === 'perineum') {
    outDir.set(0, -1, 0);
  } else if (zone === 'torso_top') {
    outDir.set(side * 0.25, 0.92, rz0 >= 0 ? 0.25 : -0.25).normalize();
  } else if (zone === 'torso_front') {
    outDir.set(side * Math.min(0.45, rx0 * 2.2), 0, 1).normalize();
  } else if (zone === 'torso_back') {
    outDir.set(side * Math.min(0.35, rx0 * 2.0), 0, -1).normalize();
  } else if (zone === 'torso_side') {
    outDir.set(side, 0, rz0 >= 0 ? 0.18 : -0.18).normalize();
  } else if (zone === 'arm_front' || zone === 'arm_back' || zone === 'arm') {
    const sh = side >= 0 ? anchors.shoulderL : anchors.shoulderR;
    const el = side >= 0 ? anchors.elbowL : anchors.elbowR;
    const wr = side >= 0 ? anchors.wristL : anchors.wristR;
    const axisPt = new T.Vector3();
    if (target.y >= el.y) {
      const t = T.MathUtils.clamp((sh.y - target.y) / Math.max(0.05, sh.y - el.y), 0, 1);
      axisPt.lerpVectors(sh, el, t);
    } else {
      const t = T.MathUtils.clamp((el.y - target.y) / Math.max(0.05, el.y - wr.y), 0, 1);
      axisPt.lerpVectors(el, wr, t);
    }
    outDir.set(target.x - axisPt.x, 0, target.z - axisPt.z);
    if (outDir.lengthSq() < 1e-5) {
      const isBack = zone === 'arm_back' || (zone === 'arm' && rz0 < -0.015);
      outDir.set(side * 0.3, 0, isBack ? -1 : 1);
    }
    outDir.normalize();
  } else if (zone === 'hand_palm' || zone === 'hand') {
    const isBackLegacy = zone === 'hand' && rz0 < 0.02;
    outDir.set(side * 0.12, 0, isBackLegacy ? -1 : 1).normalize();
  } else if (zone === 'hand_back') {
    outDir.set(side * 0.18, 0, -1).normalize();
  } else if (zone === 'leg_front' || zone === 'leg_back' || zone === 'leg_medial' || zone === 'leg_lateral') {
    const hp = side >= 0 ? anchors.hipL : anchors.hipR;
    const kn = side >= 0 ? anchors.kneeL : anchors.kneeR;
    const ak = side >= 0 ? anchors.ankleL : anchors.ankleR;
    const axisPt = new T.Vector3();
    if (target.y >= kn.y) {
      const t = T.MathUtils.clamp((hp.y - target.y) / Math.max(0.05, hp.y - kn.y), 0, 1);
      axisPt.lerpVectors(hp, kn, t);
    } else {
      const t = T.MathUtils.clamp((kn.y - target.y) / Math.max(0.05, kn.y - ak.y), 0, 1);
      axisPt.lerpVectors(kn, ak, t);
    }
    outDir.set(target.x - axisPt.x, 0, target.z - axisPt.z);
    if (outDir.lengthSq() < 1e-5) {
      if (zone === 'leg_back') outDir.set(side * 0.12, 0, -1);
      else if (zone === 'leg_medial') outDir.set(-side, 0, 0.1);
      else if (zone === 'leg_lateral') outDir.set(side, 0, 0.1);
      else outDir.set(side * 0.18, 0, 1);
    }
    outDir.normalize();
  } else if (zone === 'foot_sole') {
    outDir.set(0, -1, 0);
  } else if (zone === 'foot_medial') {
    outDir.set(-side, 0.22, 0.12).normalize();
  } else if (zone === 'foot_lateral') {
    outDir.set(side, 0.22, -0.08).normalize();
  } else {
    outDir.set(side * 0.08, 1, 0.22).normalize();
  }

  const rayDir = outDir.clone().negate();
  const isLimb =
    zone.startsWith('arm') ||
    zone.startsWith('hand') ||
    zone.startsWith('leg') ||
    zone.startsWith('foot');
  const castBackDist = zone.startsWith('hand') || zone.startsWith('foot') ? 0.045 : 0.085;
  const maxSnapDist = zone.startsWith('hand') || zone.startsWith('foot') ? 0.032 : zone.startsWith('arm') ? 0.072 : 0.055;
  const rayOrigin = target.clone().addScaledVector(outDir, castBackDist);

  // Precompute leg axis X for leg_medial guard
  let legAxisX = side * 0.078;
  if (zone === 'leg_medial') {
    const hp = side >= 0 ? anchors.hipL : anchors.hipR;
    const kn = side >= 0 ? anchors.kneeL : anchors.kneeR;
    const ak = side >= 0 ? anchors.ankleL : anchors.ankleR;
    if (target.y >= kn.y) {
      const t = T.MathUtils.clamp((hp.y - target.y) / Math.max(0.05, hp.y - kn.y), 0, 1);
      legAxisX = hp.x + (kn.x - hp.x) * t;
    } else {
      const t = T.MathUtils.clamp((kn.y - target.y) / Math.max(0.05, kn.y - ak.y), 0, 1);
      legAxisX = kn.x + (ak.x - kn.x) * t;
    }
  }

  const trySnap = (
    targets: T.Object3D[],
    boundsArr?: T.Box3[],
    proudOffset = 0.0028
  ): { position: T.Vector3; normal: T.Vector3 } | null => {
    if (!targets.length) return null;
    rc.set(rayOrigin, rayDir);
    let candidates = targets;
    if (boundsArr && boundsArr.length === targets.length) {
      candidates = [];
      for (let i = 0; i < targets.length; i++) {
        const b = boundsArr[i];
        if (!b || rc.ray.intersectsBox(b)) {
          candidates.push(targets[i]);
        }
      }
      if (!candidates.length) return null;
    }
    const hits = rc.intersectObjects(candidates, false);
    for (const h of hits) {
      if (isLimb && Math.abs(rx0) > 0.02 && h.point.x * side < 0.005) continue;
      const absX = Math.abs(h.point.x);
      if ((zone === 'torso_front' || zone === 'torso_back') && absX > 0.195) continue;
      if (zone === 'torso_side' && absX > 0.168) continue;
      if (zone === 'neck' && rz0 > 0.02 && h.point.z > 0.055) continue;
      if (zone === 'leg_medial' && (h.point.x - legAxisX) * side > 0.008) continue;
      if ((zone === 'arm_front' || zone === 'arm_back' || zone === 'arm') && absX < 0.145) continue;
      if (h.point.distanceTo(target) > maxSnapDist) continue;
      const nrm = outDir.clone();
      if (h.face?.normal) {
        nrm.copy(h.face.normal).normalize();
        if (nrm.dot(rayDir) > 0) nrm.negate();
      }
      const pos = h.point.clone().addScaledVector(outDir, proudOffset);
      if (isMidline) pos.x = 0;
      return { position: pos, normal: nrm };
    }
    return null;
  };

  const hitSolid = trySnap(solidTargets, solidBounds, zone === 'torso_front' ? 0.0042 : 0.0028);
  if (hitSolid) return hitSolid;

  const hitSkin = trySnap(skinTargets, skinBounds, 0.0025);
  if (hitSkin) return hitSkin;

  const fallbackPos = target.clone().addScaledVector(outDir, 0.0025);
  if (isMidline) fallbackPos.x = 0;
  return { position: fallbackPos, normal: outDir };
}

/**
 * Builds a 3D B-Cun (骨度分寸) glowing measurement ruler group anchored to true skeletal bounds.
 */
export function buildBCunRulerGroup(anchors: RegionalAnchors): T.Group {
  const grp = new T.Group();
  grp.name = 'r2_bcun_ruler_group';
  const tCenter = anchors.torso.getCenter(new T.Vector3());
  const frontZ = anchors.sternumZ + 0.045;
  const hCenter = anchors.head.getCenter(new T.Vector3());
  const hSize = anchors.head.getSize(new T.Vector3());

  // Exact anatomical landmarks for midline torso B-Cun (GB/T 12346-2021):
  // Xiphisternal junction (岐骨/中庭) ≈ sternum.min.y + 0.015 (1.258m),
  // Umbilicus (神阙/L4/iliac crest) ≈ pelvis.max.y (1.039m),
  // Upper border of pubic symphysis (曲骨) ≈ bladderBox.max.y or pelvis.min.y + 0.48 * pelvisSpan (0.900m).
  const xiphoidY = !anchors.sternum.isEmpty()
    ? anchors.sternum.min.y + 0.015
    : anchors.thorax.min.y + (anchors.thorax.max.y - anchors.thorax.min.y) * 0.45;
  const pubisTopY = !anchors.bladderBox.isEmpty()
    ? anchors.bladderBox.max.y - 0.006
    : anchors.pelvis.min.y + (anchors.pelvis.max.y - anchors.pelvis.min.y) * 0.48;
  const umbilicusY = pubisTopY + (xiphoidY - pubisTopY) * (5 / 13);
  const nippleY = !anchors.sternum.isEmpty()
    ? anchors.sternum.min.y + (anchors.sternum.max.y - anchors.sternum.min.y) * 0.48
    : anchors.thorax.min.y + (anchors.thorax.max.y - anchors.thorax.min.y) * 0.56;

  const segments: Array<{
    pts: T.Vector3[];
    cun: number;
    label: string;
    color: number;
    labelOffset?: T.Vector3;
  }> = [
    {
      pts: [
        new T.Vector3(tCenter.x, xiphoidY, frontZ),
        new T.Vector3(tCenter.x, umbilicusY, frontZ),
      ],
      cun: 8,
      label: '胸剑-脐 8寸',
      color: 0xf59e0b,
    },
    {
      pts: [
        new T.Vector3(tCenter.x, umbilicusY, frontZ),
        new T.Vector3(tCenter.x, pubisTopY, frontZ),
      ],
      cun: 5,
      label: '脐-耻骨 5寸',
      color: 0x10b981,
    },
    {
      pts: [
        new T.Vector3(tCenter.x - anchors.thorax.getSize(new T.Vector3()).x * 0.34, nippleY, frontZ + 0.01),
        new T.Vector3(tCenter.x + anchors.thorax.getSize(new T.Vector3()).x * 0.34, nippleY, frontZ + 0.01),
      ],
      cun: 8,
      label: '两乳间 8寸',
      color: 0x38bdf8,
    },
    {
      pts: [
        anchors.elbowL.clone().add(new T.Vector3(0, 0, 0.055)),
        anchors.wristL.clone().add(new T.Vector3(0, 0, 0.055)),
      ],
      cun: 12,
      label: '肘-腕 12寸',
      color: 0xf59e0b,
    },
    {
      pts: [
        anchors.kneeL.clone().add(new T.Vector3(0.055, 0, 0.04)),
        anchors.ankleL.clone().add(new T.Vector3(0.055, 0, 0.04)),
      ],
      cun: 16,
      label: '腘-外踝 16寸',
      color: 0x38bdf8,
    },
    {
      pts: [
        anchors.hipR.clone().add(new T.Vector3(-0.07, 0, 0.03)),
        anchors.kneeR.clone().add(new T.Vector3(-0.07, 0, 0.03)),
      ],
      cun: 19,
      label: '大转子-腘 19寸',
      color: 0xa855f7,
    },
    {
      // Sagittal cranial arc from anterior hairline (神庭) over vertex (百会) to posterior hairline (哑门) = 12 B-Cun
      pts: [
        new T.Vector3(hCenter.x, anchors.head.min.y + hSize.y * 0.72, anchors.head.max.z + 0.015),
        new T.Vector3(hCenter.x, anchors.head.max.y + 0.016, hCenter.z + hSize.z * 0.08),
        new T.Vector3(hCenter.x, anchors.head.min.y + hSize.y * 0.70, anchors.head.min.z - 0.018),
        new T.Vector3(hCenter.x, anchors.head.min.y + hSize.y * 0.24, anchors.head.min.z - 0.012),
      ],
      cun: 12,
      label: '前后发际 12寸',
      color: 0x10b981,
      labelOffset: new T.Vector3(0, 0.035, 0.01),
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
    const curve: T.Curve<T.Vector3> =
      seg.pts.length === 2
        ? new T.LineCurve3(seg.pts[0], seg.pts[1])
        : new T.CatmullRomCurve3(seg.pts);
    const tube = new T.Mesh(new T.TubeGeometry(curve, seg.pts.length === 2 ? 12 : 28, 0.0022, 6, false), mat);
    tube.renderOrder = 15;
    grp.add(tube);

    for (let i = 0; i <= seg.cun; i++) {
      const p = curve.getPointAt(i / seg.cun);
      const tick = new T.Mesh(tickGeo, mat);
      tick.position.copy(p);
      const isMajor = i === 0 || i === seg.cun || i % 4 === 0;
      tick.scale.setScalar(isMajor ? 1.45 : 0.78);
      grp.add(tick);
    }

    const mid = curve.getPointAt(0.5);
    const lbl = makeSprite(seg.label, seg.color);
    lbl.position.copy(mid).add(seg.labelOffset || new T.Vector3(0, 0.012, 0.02));
    grp.add(lbl);
  }

  return grp;
}
