import * as T from 'three';
import type { RegionalAnchors } from './anatomy-anchor';

export type OrganNodeKey =
  | 'brain'
  | 'eye'
  | 'throat'
  | 'supraclav'
  | 'lung'
  | 'heart'
  | 'pericardium'
  | 'diaphragm'
  | 'liver'
  | 'gallbladder'
  | 'stomach'
  | 'spleen'
  | 'kidney'
  | 'smallIntestine'
  | 'largeIntestine'
  | 'bladder'
  | 'sanJiaoUpper'
  | 'sanJiaoMid'
  | 'sanJiaoLower'
  | 'axilla'
  | 'groin';

export interface InternalMeridianDef {
  meridian: string;
  primaryOrgan: string;
  pairedOrgan: string;
  classicQuote: string;
  /** Primary cavity pathway (属脏/属腑) rendered in luminous jade-gold */
  primaryPath: OrganNodeKey[];
  /** Paired Zang-Fu connecting branch (络腑/络脏) rendered in cyan */
  pairedBranch: OrganNodeKey[];
  /** Key labeled cavity junctions */
  labels: Array<{ node: OrganNodeKey; text: string; kind: 'belong' | 'connect' | 'pass' }>;
}

export const INTERNAL_MERIDIAN_DEFS: Record<string, InternalMeridianDef> = {
  手太阴肺经: {
    meridian: '手太阴肺经',
    primaryOrgan: '属肺',
    pairedOrgan: '络大肠',
    classicQuote: '起于中焦，下络大肠，还循胃口，上膈属肺，从肺系横出腋下。',
    primaryPath: ['stomach', 'diaphragm', 'lung', 'throat', 'axilla'],
    pairedBranch: ['stomach', 'largeIntestine'],
    labels: [
      { node: 'stomach', text: '起于中焦', kind: 'pass' },
      { node: 'largeIntestine', text: '下络大肠', kind: 'connect' },
      { node: 'lung', text: '上膈属肺', kind: 'belong' },
      { node: 'throat', text: '肺系(气管)', kind: 'pass' },
    ],
  },
  手阳明大肠经: {
    meridian: '手阳明大肠经',
    primaryOrgan: '属大肠',
    pairedOrgan: '络肺',
    classicQuote: '下入缺盆，络肺，下膈，属大肠。',
    primaryPath: ['supraclav', 'lung', 'diaphragm', 'largeIntestine'],
    pairedBranch: ['supraclav', 'throat'],
    labels: [
      { node: 'supraclav', text: '入缺盆', kind: 'pass' },
      { node: 'lung', text: '络肺', kind: 'connect' },
      { node: 'largeIntestine', text: '下膈属大肠', kind: 'belong' },
    ],
  },
  足阳明胃经: {
    meridian: '足阳明胃经',
    primaryOrgan: '属胃',
    pairedOrgan: '络脾',
    classicQuote: '入缺盆，下膈，属胃，络脾，下循腹里至气街中。',
    primaryPath: ['supraclav', 'diaphragm', 'stomach', 'groin'],
    pairedBranch: ['stomach', 'spleen'],
    labels: [
      { node: 'supraclav', text: '下缺盆', kind: 'pass' },
      { node: 'stomach', text: '属胃', kind: 'belong' },
      { node: 'spleen', text: '络脾', kind: 'connect' },
    ],
  },
  足太阴脾经: {
    meridian: '足太阴脾经',
    primaryOrgan: '属脾',
    pairedOrgan: '络胃 · 注心中',
    classicQuote: '入腹，属脾，络胃，上膈，挟咽，连舌本；支者复从胃别上膈，注心中。',
    primaryPath: ['groin', 'spleen', 'diaphragm', 'throat'],
    pairedBranch: ['spleen', 'stomach', 'heart'],
    labels: [
      { node: 'spleen', text: '入腹属脾', kind: 'belong' },
      { node: 'stomach', text: '络胃', kind: 'connect' },
      { node: 'heart', text: '上注心中', kind: 'pass' },
    ],
  },
  手少阴心经: {
    meridian: '手少阴心经',
    primaryOrgan: '属心系',
    pairedOrgan: '下膈络小肠',
    classicQuote: '起于心中，出属心系，下膈，络小肠；支者从心系上挟咽系目系；直者复上肺出腋下。',
    primaryPath: ['heart', 'lung', 'axilla'],
    pairedBranch: ['heart', 'diaphragm', 'smallIntestine'],
    labels: [
      { node: 'heart', text: '起心中·属心系', kind: 'belong' },
      { node: 'smallIntestine', text: '下膈络小肠', kind: 'connect' },
      { node: 'lung', text: '却上肺出腋', kind: 'pass' },
    ],
  },
  手太阳小肠经: {
    meridian: '手太阳小肠经',
    primaryOrgan: '属小肠',
    pairedOrgan: '络心',
    classicQuote: '入缺盆，络心，循咽，下膈，抵胃，属小肠。',
    primaryPath: ['supraclav', 'heart', 'diaphragm', 'stomach', 'smallIntestine'],
    pairedBranch: ['supraclav', 'throat'],
    labels: [
      { node: 'heart', text: '络心', kind: 'connect' },
      { node: 'stomach', text: '抵胃', kind: 'pass' },
      { node: 'smallIntestine', text: '属小肠', kind: 'belong' },
    ],
  },
  足太阳膀胱经: {
    meridian: '足太阳膀胱经',
    primaryOrgan: '属膀胱',
    pairedOrgan: '络肾 · 络脑',
    classicQuote: '从巅入络脑，还出别下项，挟脊抵腰中，入循膂，络肾，属膀胱。',
    primaryPath: ['brain', 'kidney', 'bladder'],
    pairedBranch: ['eye', 'brain'],
    labels: [
      { node: 'brain', text: '从巅入络脑', kind: 'pass' },
      { node: 'kidney', text: '入膂络肾', kind: 'connect' },
      { node: 'bladder', text: '属膀胱', kind: 'belong' },
    ],
  },
  足少阴肾经: {
    meridian: '足少阴肾经',
    primaryOrgan: '属肾',
    pairedOrgan: '络膀胱 · 贯肝入肺注胸中',
    classicQuote: '贯脊属肾，络膀胱；其直者，从肾上贯肝膈，入肺中，循喉咙；支者从肺出络心注胸中。',
    primaryPath: ['kidney', 'liver', 'diaphragm', 'lung', 'throat'],
    pairedBranch: ['kidney', 'bladder'],
    labels: [
      { node: 'kidney', text: '贯脊属肾', kind: 'belong' },
      { node: 'bladder', text: '络膀胱', kind: 'connect' },
      { node: 'liver', text: '上贯肝膈', kind: 'pass' },
      { node: 'lung', text: '入肺循喉', kind: 'pass' },
    ],
  },
  手厥阴心包经: {
    meridian: '手厥阴心包经',
    primaryOrgan: '属心包络',
    pairedOrgan: '历络三焦',
    classicQuote: '起于胸中，出属心包络，下膈，历络三焦。',
    primaryPath: ['pericardium', 'diaphragm', 'sanJiaoUpper', 'sanJiaoMid', 'sanJiaoLower'],
    pairedBranch: ['pericardium', 'axilla'],
    labels: [
      { node: 'pericardium', text: '属心包络', kind: 'belong' },
      { node: 'sanJiaoMid', text: '下膈历络中焦', kind: 'connect' },
      { node: 'sanJiaoLower', text: '历络下焦', kind: 'connect' },
    ],
  },
  手少阳三焦经: {
    meridian: '手少阳三焦经',
    primaryOrgan: '循属三焦',
    pairedOrgan: '散络心包',
    classicQuote: '入缺盆，布膻中，散络心包，下膈，循属三焦。',
    primaryPath: ['supraclav', 'sanJiaoUpper', 'diaphragm', 'sanJiaoMid', 'sanJiaoLower'],
    pairedBranch: ['sanJiaoUpper', 'pericardium'],
    labels: [
      { node: 'pericardium', text: '散络心包', kind: 'connect' },
      { node: 'sanJiaoUpper', text: '布膻中(上焦)', kind: 'belong' },
      { node: 'sanJiaoMid', text: '属中焦', kind: 'belong' },
      { node: 'sanJiaoLower', text: '属下焦', kind: 'belong' },
    ],
  },
  足少阳胆经: {
    meridian: '足少阳胆经',
    primaryOrgan: '属胆',
    pairedOrgan: '络肝',
    classicQuote: '下胸中，贯膈，络肝，属胆，循胁里，出气街。',
    primaryPath: ['supraclav', 'diaphragm', 'liver', 'gallbladder', 'groin'],
    pairedBranch: ['liver', 'gallbladder'],
    labels: [
      { node: 'liver', text: '贯膈络肝', kind: 'connect' },
      { node: 'gallbladder', text: '属胆', kind: 'belong' },
      { node: 'groin', text: '出气街', kind: 'pass' },
    ],
  },
  足厥阴肝经: {
    meridian: '足厥阴肝经',
    primaryOrgan: '属肝',
    pairedOrgan: '络胆 · 挟胃注肺',
    classicQuote: '抵小腹，挟胃，属肝，络胆，上贯膈，布胁肋，循喉咙之后，连目系，与督脉会于巅；支者从肝别贯膈，上注肺。',
    primaryPath: ['groin', 'stomach', 'liver', 'diaphragm', 'throat', 'eye', 'brain'],
    pairedBranch: ['liver', 'gallbladder'],
    labels: [
      { node: 'liver', text: '挟胃属肝', kind: 'belong' },
      { node: 'gallbladder', text: '络胆', kind: 'connect' },
      { node: 'eye', text: '连目系上巅', kind: 'pass' },
    ],
  },
  督脉: {
    meridian: '督脉',
    primaryOrgan: '贯脊属肾',
    pairedOrgan: '上入络脑',
    classicQuote: '起于胞中，下出会阴，并脊里上行，贯脊属肾，上至风府，入属于脑，上巅。',
    primaryPath: ['bladder', 'kidney', 'diaphragm', 'brain'],
    pairedBranch: ['bladder', 'groin'],
    labels: [
      { node: 'bladder', text: '起于胞中', kind: 'pass' },
      { node: 'kidney', text: '贯脊属肾', kind: 'connect' },
      { node: 'brain', text: '入属于脑', kind: 'belong' },
    ],
  },
  任脉: {
    meridian: '任脉',
    primaryOrgan: '起于胞中',
    pairedOrgan: '贯腹胸上咽系目',
    classicQuote: '起于中极之下（胞中），循腹里，上关元，至咽喉，上颐循面入目。',
    primaryPath: ['bladder', 'sanJiaoLower', 'sanJiaoMid', 'sanJiaoUpper', 'throat', 'eye'],
    pairedBranch: ['sanJiaoUpper', 'heart'],
    labels: [
      { node: 'bladder', text: '起于胞中', kind: 'belong' },
      { node: 'sanJiaoMid', text: '循腹里', kind: 'pass' },
      { node: 'throat', text: '上至咽喉', kind: 'pass' },
    ],
  },
};

function boxCenter(box: T.Box3 | undefined, fallback: T.Vector3): T.Vector3 {
  return box && !box.isEmpty() ? box.getCenter(new T.Vector3()) : fallback;
}

function computeOrganNodes(anchors: RegionalAnchors): Record<OrganNodeKey, T.Vector3> {
  const hc = anchors.head.getCenter(new T.Vector3());
  const hs = anchors.head.getSize(new T.Vector3());
  const tc = anchors.torso.getCenter(new T.Vector3());
  const ts = anchors.torso.getSize(new T.Vector3());
  const thMinY = anchors.thorax.min.y;
  const thMaxY = anchors.thorax.max.y;
  const thSpan = Math.max(0.18, thMaxY - thMinY);
  const pMinY = anchors.pelvis.min.y;
  const pMaxY = anchors.pelvis.max.y;
  const pSpan = Math.max(0.12, pMaxY - pMinY);
  const midZ = (anchors.spineZ + anchors.sternumZ) * 0.5;
  const depthZ = Math.max(0.12, anchors.sternumZ - anchors.spineZ);

  const heartPos = boxCenter(
    anchors.heartBox,
    new T.Vector3(tc.x + ts.x * 0.06, thMinY + thSpan * 0.48, midZ + depthZ * 0.16)
  );
  const lungPos = boxCenter(
    anchors.lungLBox,
    new T.Vector3(tc.x + ts.x * 0.20, thMinY + thSpan * 0.62, midZ)
  );
  const throatPos = !anchors.tracheaBox.isEmpty()
    ? new T.Vector3(
        (anchors.tracheaBox.min.x + anchors.tracheaBox.max.x) * 0.5,
        anchors.tracheaBox.max.y - 0.01,
        (anchors.tracheaBox.min.z + anchors.tracheaBox.max.z) * 0.5
      )
    : new T.Vector3(tc.x, thMaxY + 0.02, midZ + depthZ * 0.04);
  const diaphPos = !anchors.diaphragmBox.isEmpty()
    ? new T.Vector3(
        (anchors.diaphragmBox.min.x + anchors.diaphragmBox.max.x) * 0.5,
        anchors.diaphragmBox.max.y - 0.025,
        (anchors.diaphragmBox.min.z + anchors.diaphragmBox.max.z) * 0.5
      )
    : new T.Vector3(tc.x, thMinY + 0.08, midZ + depthZ * 0.08);
  const stomachPos = boxCenter(
    anchors.stomachBox,
    new T.Vector3(tc.x + ts.x * 0.12, thMinY + 0.03, midZ + depthZ * 0.16)
  );
  const liverPos = boxCenter(
    anchors.liverBox,
    new T.Vector3(tc.x - ts.x * 0.18, thMinY + 0.05, midZ + depthZ * 0.14)
  );
  const gallbladderPos = boxCenter(
    anchors.gallbladderBox,
    new T.Vector3(tc.x - ts.x * 0.15, thMinY + 0.01, midZ + depthZ * 0.22)
  );
  const spleenPos = boxCenter(
    anchors.spleenBox,
    new T.Vector3(tc.x + ts.x * 0.28, thMinY + 0.02, midZ - depthZ * 0.06)
  );
  const kidneyPos = boxCenter(
    anchors.kidneyLBox,
    new T.Vector3(tc.x + ts.x * 0.18, pMaxY + 0.07, anchors.spineZ + depthZ * 0.26)
  );
  const smallIntPos = boxCenter(
    anchors.smallIntestineBox,
    new T.Vector3(tc.x, pMaxY - 0.02, midZ + depthZ * 0.20)
  );
  const largeIntPos = boxCenter(
    anchors.largeIntestineBox,
    new T.Vector3(tc.x - ts.x * 0.20, pMaxY - 0.01, midZ + depthZ * 0.14)
  );
  const bladderPos = boxCenter(
    anchors.bladderBox,
    new T.Vector3(tc.x, pMinY + pSpan * 0.42, midZ + depthZ * 0.04)
  );
  const eyePos = boxCenter(
    anchors.eyeLBox,
    new T.Vector3(hc.x + hs.x * 0.16, hc.y - hs.y * 0.02, anchors.head.max.z - 0.025)
  );
  const brainPos = boxCenter(
    anchors.brainBox,
    new T.Vector3(hc.x, hc.y + hs.y * 0.12, hc.z - hs.z * 0.05)
  );

  return {
    brain: brainPos,
    eye: eyePos,
    throat: throatPos,
    supraclav: new T.Vector3(tc.x + ts.x * 0.22, thMaxY - 0.015, midZ + depthZ * 0.10),
    lung: lungPos,
    heart: heartPos,
    pericardium: heartPos.clone().add(new T.Vector3(-0.004, -0.004, 0.018)),
    diaphragm: diaphPos,
    liver: liverPos,
    gallbladder: gallbladderPos,
    stomach: stomachPos,
    spleen: spleenPos,
    kidney: kidneyPos,
    smallIntestine: smallIntPos,
    largeIntestine: largeIntPos,
    bladder: bladderPos,
    sanJiaoUpper: new T.Vector3(tc.x, heartPos.y, heartPos.z + 0.01),
    sanJiaoMid: new T.Vector3(tc.x, stomachPos.y, stomachPos.z),
    sanJiaoLower: new T.Vector3(tc.x, (smallIntPos.y + bladderPos.y) * 0.5, (smallIntPos.z + bladderPos.z) * 0.5),
    axilla: anchors.shoulderL.clone().lerp(new T.Vector3(tc.x + ts.x * 0.35, thMaxY - 0.06, midZ), 0.45),
    groin: new T.Vector3(tc.x + ts.x * 0.18, bladderPos.y, bladderPos.z + 0.045),
  };
}

function makeOrganBadgeSprite(text: string, bgHex: string, borderHex: string): T.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 60;
  const cx = cv.getContext('2d')!;
  cx.clearRect(0, 0, 256, 60);
  cx.fillStyle = bgHex;
  cx.strokeStyle = borderHex;
  cx.lineWidth = 3;
  cx.beginPath();
  if (typeof (cx as any).roundRect === 'function') (cx as any).roundRect(6, 6, 244, 48, 22);
  else cx.rect(6, 6, 244, 48);
  cx.fill();
  cx.stroke();
  cx.fillStyle = '#ffffff';
  cx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(text.slice(0, 9), 128, 31, 224);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  const sp = new T.Sprite(
    new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
  );
  sp.scale.set(0.115, 0.027, 1);
  sp.renderOrder = 55;
  return sp;
}

export interface InternalPathBuildResult {
  group: T.Group;
  flows: Array<{ curve: T.CatmullRomCurve3; bead: T.Mesh; offset: number }>;
  def: InternalMeridianDef;
}

export function buildInternalMeridianPathway(
  meridianName: string,
  anchors: RegionalAnchors,
  clippingPlanes: T.Plane[] = []
): InternalPathBuildResult | null {
  const def = INTERNAL_MERIDIAN_DEFS[meridianName];
  if (!def) return null;

  const nodes = computeOrganNodes(anchors);
  const group = new T.Group();
  group.name = `r2_internal_meridian_${meridianName}`;
  const flows: Array<{ curve: T.CatmullRomCurve3; bead: T.Mesh; offset: number }> = [];

  const buildBranch = (keys: OrganNodeKey[], colorHex: number, emissiveHex: number, radius: number, beadColor: number, beadCount: number) => {
    const pts = keys.map((k) => nodes[k].clone());
    if (pts.length < 2) return;
    const curve = new T.CatmullRomCurve3(pts);
    const tubeMat = new T.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: 0.92,
      roughness: 0.22,
      transparent: true,
      opacity: 0.94,
      depthTest: false,
      clippingPlanes,
    });
    const tube = new T.Mesh(new T.TubeGeometry(curve, Math.max(24, pts.length * 10), radius, 10, false), tubeMat);
    tube.renderOrder = 44;
    group.add(tube);

    const beadGeo = new T.SphereGeometry(radius * 1.95, 12, 12);
    for (let i = 0; i < beadCount; i++) {
      const offset = i / beadCount;
      const bead = new T.Mesh(
        beadGeo,
        new T.MeshBasicMaterial({ color: beadColor, transparent: true, opacity: 0.96, depthTest: false })
      );
      curve.getPointAt(offset, bead.position);
      bead.renderOrder = 48;
      group.add(bead);
      flows.push({ curve, bead, offset });
    }
  };

  // Primary "属脏/属腑" luminous gold-jade conduit
  buildBranch(def.primaryPath, 0x10b981, 0x059669, 0.0044, 0xfef08a, 4);
  // Paired "络腑/络脏" connecting branch in cyan
  buildBranch(def.pairedBranch, 0x38bdf8, 0x0284c7, 0.0031, 0xe0f2fe, 2);

  // Organ anchor glow orbs + floating Chinese classical route labels
  for (const lbl of def.labels) {
    const pos = nodes[lbl.node];
    if (!pos) continue;
    const isBelong = lbl.kind === 'belong';
    const isConnect = lbl.kind === 'connect';
    const orbColor = isBelong ? 0xf59e0b : isConnect ? 0x38bdf8 : 0x34d399;

    const orb = new T.Mesh(
      new T.SphereGeometry(isBelong ? 0.011 : 0.0082, 14, 14),
      new T.MeshBasicMaterial({ color: orbColor, transparent: true, opacity: 0.92, depthTest: false })
    );
    orb.position.copy(pos);
    orb.renderOrder = 50;
    group.add(orb);

    const ring = new T.Mesh(
      new T.TorusGeometry(isBelong ? 0.017 : 0.013, 0.0016, 8, 24),
      new T.MeshBasicMaterial({ color: orbColor, transparent: true, opacity: 0.72, depthTest: false })
    );
    ring.position.copy(pos);
    ring.renderOrder = 49;
    group.add(ring);

    const sprite = makeOrganBadgeSprite(
      lbl.text,
      isBelong ? 'rgba(180, 83, 9, 0.92)' : isConnect ? 'rgba(3, 105, 161, 0.90)' : 'rgba(6, 95, 70, 0.90)',
      isBelong ? '#fbbf24' : isConnect ? '#38bdf8' : '#34d399'
    );
    sprite.position.copy(pos).add(new T.Vector3(0.032, 0.022, 0.025));
    group.add(sprite);
  }

  return { group, flows, def };
}
