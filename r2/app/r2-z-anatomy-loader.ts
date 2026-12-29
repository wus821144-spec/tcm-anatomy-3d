import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type ZSystemKey = 'ligaments' | 'lymphatic' | 'nerves' | 'special' | 'female_muscles' | 'female_vessels';
export type ZSpecialSub =
  | 'sensory'
  | 'endocrine'
  | 'facial_muscle'
  | 'mastication'
  | 'fascia'
  | 'salivary'
  | 'lymph_organ'
  | 'membrane'
  | 'meninges'
  | 'integument'
  | 'female_muscle'
  | 'arterial'
  | 'venous'
  | '';

export interface ZMetaEntry {
  system: ZSystemKey;
  sub?: ZSpecialSub;
  sexOnly?: 'male' | 'female';
  en: string;
  la: string;
  ta2: string;
}

export interface ZBoxData {
  min: [number, number, number];
  max: [number, number, number];
  center: [number, number, number];
  size: [number, number, number];
}

export interface ZMetaFile {
  source: string;
  osteoBounds: ZBoxData;
  regionalBounds?: {
    head?: ZBoxData;
    thorax?: ZBoxData;
    pelvis?: ZBoxData;
    leftArm?: ZBoxData;
    rightArm?: ZBoxData;
    leftLeg?: ZBoxData;
    rightLeg?: ZBoxData;
  };
  limbAnchors?: {
    shoulderL?: [number, number, number];
    wristL?: [number, number, number];
    shoulderR?: [number, number, number];
    wristR?: [number, number, number];
    hipL?: [number, number, number];
    ankleL?: [number, number, number];
    hipR?: [number, number, number];
    ankleR?: [number, number, number];
  };
  counts: {
    ligaments: number;
    lymphatic: number;
    nerves?: number;
    special?: number;
    female_muscles?: number;
    female_vessels?: number;
    osteologyRef: number;
  };
  items: Record<string, ZMetaEntry>;
}

export interface RegionalBoneBoxes {
  head?: THREE.Box3;
  pelvis?: THREE.Box3;
  thorax?: THREE.Box3;
  torso?: THREE.Box3;
  leftArmBox?: THREE.Box3;
  rightArmBox?: THREE.Box3;
  leftLegBox?: THREE.Box3;
  rightLegBox?: THREE.Box3;
  shoulderL?: THREE.Vector3;
  wristL?: THREE.Vector3;
  shoulderR?: THREE.Vector3;
  wristR?: THREE.Vector3;
  hipL?: THREE.Vector3;
  ankleL?: THREE.Vector3;
  hipR?: THREE.Vector3;
  ankleR?: THREE.Vector3;
}

export interface ZCatalogItem {
  id: string;
  name: string;
  enName: string;
  laName: string;
  system: ZSystemKey;
  sub?: ZSpecialSub;
  systemLabel: string;
  center: THREE.Vector3;
  mesh: THREE.Mesh;
}

export interface ZAnatomyLoadResult {
  ligamentGroup: THREE.Group;
  lymphGroup: THREE.Group;
  nerveGroup: THREE.Group;
  specialGroup: THREE.Group;
  femaleMuscleGroup: THREE.Group;
  femaleVesselGroup: THREE.Group;
  hitTargets: THREE.Object3D[];
  nerveHitTargets: THREE.Mesh[];
  catalog: ZCatalogItem[];
}

let cachedZhDict: Record<string, string> | null = null;

function normalizeZName(raw: string): string {
  let s = raw.replace(/\.\d{3}$/, '').trim();
  const isRight = /\.r\b|\b_r$/i.test(s);
  const isLeft = /\.l\b|\b_l$/i.test(s);
  s = s.replace(/\.(r|l|el|ol|er|or|e|o)\b/gi, '').replace(/[_-]+/g, ' ').trim();
  if (isRight && !/^right\b/i.test(s)) s = `Right ${s}`;
  if (isLeft && !/^left\b/i.test(s)) s = `Left ${s}`;
  return s;
}

function createLigamentMaterial(clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eae6d9'),
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
    roughness: 0.48,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function createLymphMaterial(isNode: boolean, clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isNode ? '#34d399' : '#2dd4bf'),
    emissive: new THREE.Color('#059669'),
    emissiveIntensity: isNode ? 0.28 : 0.18,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.55,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function createNerveMaterial(isGanglion: boolean, clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isGanglion ? '#fbbf24' : '#fde047'),
    emissive: new THREE.Color('#b45309'),
    emissiveIntensity: isGanglion ? 0.36 : 0.22,
    roughness: 0.36,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.32,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function createVesselMaterial(isVein: boolean, clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isVein ? '#3b82f6' : '#dc2626'),
    emissive: new THREE.Color(isVein ? '#1e3a8a' : '#7f1d1d'),
    emissiveIntensity: 0.16,
    roughness: 0.26,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function createMuscleMaterial(clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b94e4c'),
    emissive: new THREE.Color('#3b0a0a'),
    emissiveIntensity: 0.06,
    roughness: 0.54,
    metalness: 0.02,
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function createSpecialMaterial(sub: ZSpecialSub, clippingPlanes: THREE.Plane[]): THREE.MeshPhysicalMaterial {
  if (sub === 'endocrine') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f472b6'),
      emissive: new THREE.Color('#9d174d'),
      emissiveIntensity: 0.16,
      roughness: 0.38,
      metalness: 0.04,
      clearcoat: 0.48,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'sensory') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f3d5b5'),
      emissive: new THREE.Color('#78350f'),
      emissiveIntensity: 0.1,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.32,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'salivary') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e9c46a'),
      emissive: new THREE.Color('#78350f'),
      emissiveIntensity: 0.08,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.26,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'lymph_organ') {
    return createLymphMaterial(true, clippingPlanes);
  }
  if (sub === 'membrane') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e2e8f0'),
      emissive: new THREE.Color('#334155'),
      emissiveIntensity: 0.06,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.65,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'meninges') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#cbd5e1'),
      emissive: new THREE.Color('#475569'),
      emissiveIntensity: 0.08,
      roughness: 0.44,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'integument') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f8e8dc'),
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.72,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  if (sub === 'fascia') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#cbd5e1'),
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      roughness: 0.52,
      metalness: 0.02,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
      clippingPlanes,
      clipShadows: true,
    });
  }
  // facial_muscle / mastication
  return createMuscleMaterial(clippingPlanes);
}

function labelForZSystem(sysKey: ZSystemKey, sub?: ZSpecialSub): string {
  if (sysKey === 'ligaments') return '关节韧带与滑囊';
  if (sysKey === 'lymphatic') return '淋巴系统';
  if (sysKey === 'nerves') return '周围神经与脑神经';
  if (sysKey === 'female_muscles') return '肌肉系统（全完整女性肌群）';
  if (sysKey === 'female_vessels') return sub === 'venous' ? '静脉系统（全完整女性）' : '动脉系统（全完整女性）';
  if (sub === 'sensory') return '耳廓与内耳迷路';
  if (sub === 'endocrine') return '内分泌腺（真实网格）';
  if (sub === 'salivary') return '唾液腺（腮腺）';
  if (sub === 'lymph_organ') return '淋巴器官（扁桃体）';
  if (sub === 'mastication') return '咀嚼肌群';
  if (sub === 'membrane') return '浆膜囊（胸膜/网膜）';
  if (sub === 'meninges') return '脑膜与硬脊膜';
  if (sub === 'integument') return '皮肤附属器（指/趾甲）';
  if (sub === 'fascia') return '深筋膜与筋膜鞘';
  return '面部表情肌';
}

function descForZSystem(sysKey: ZSystemKey, sub: ZSpecialSub | undefined, termLabel: string, ta2: string): string {
  const std = `标准术语：${termLabel}${ta2 ? ` (${ta2})` : ''}。`;
  if (sysKey === 'ligaments') {
    return `${std}源自 Z-Anatomy 真实关节韧带/关节囊/滑囊网格，支持单结构 360° 孤立观察与四平面实时剖切。`;
  }
  if (sysKey === 'lymphatic') {
    return `${std}源自 Z-Anatomy 真实淋巴结与淋巴干网格，支持肌肉 X-Ray 自动透视、孤立观察与实时剖切。`;
  }
  if (sysKey === 'nerves') {
    return `${std}源自 Z-Anatomy 周围神经/脑神经真实 3D 神经干网格，已接入 3D 进针安全雷达——针刺触及时实时预警！`;
  }
  if (sysKey === 'female_muscles') {
    return `${std}补齐女性模型躯干、胸腹背、颈项、上肢、手足固有肌、膈肌及盆底肌，经 7 区 A-pose 骨骼精准配准。`;
  }
  if (sysKey === 'female_vessels') {
    return `${std}补齐女性模型头颈大脑动脉环、胸腹及四肢动静脉分支，与女性骨骼及脏腑空间精准对齐。`;
  }
  if (sub === 'sensory') {
    return `${std}补齐耳廓外耳与内耳听小骨（锤/砧/镫骨）及骨迷路结构，点击「孤立」可超微距 360° 精查。`;
  }
  if (sub === 'endocrine') {
    return `${std}源自 Z-Anatomy 真实甲状腺、甲状旁腺、肾上腺与脑垂体三维网格，与血管神经精准对齐。`;
  }
  if (sub === 'salivary') {
    return `${std}补齐人体三大唾液腺之一的腮腺三维结构，紧邻面神经（CN VII）腮腺丛及颊车/下关穴。`;
  }
  if (sub === 'lymph_organ') {
    return `${std}补齐咽淋巴环核心免疫器官腭扁桃体，位于腭舌弓与腭咽弓之间。`;
  }
  if (sub === 'mastication') {
    return `${std}补齐完整咀嚼肌群（咬肌/颞肌/翼内肌），由下颌神经（V3）支配，关联下关/颊车/头维穴。`;
  }
  if (sub === 'membrane') {
    return `${std}补齐胸膜与大网膜等浆膜囊结构，是胸腔气胸防线及腹腔分区教学的关键层次。`;
  }
  if (sub === 'meninges') {
    return `${std}补齐大脑镰、小脑幕与硬脊膜囊，构成颅腔与椎管内重要的脑脊液与中枢保护屏障。`;
  }
  if (sub === 'integument') {
    return `${std}补齐手足指（趾）甲板皮肤附属器，对应十二经井穴末端体表定位标志。`;
  }
  if (sub === 'fascia') {
    return `${std}源自 Z-Anatomy 深筋膜隔室结构，可与中医十二经筋肌链对照观察。`;
  }
  return `${std}补齐面部表情肌群，可与面神经（CN VII）分支及面部穴位对照学习。`;
}

export async function loadZAnatomyMeshes(
  targetOsteoCoreBox: THREE.Box3,
  zhDict: Record<string, string>,
  formatBilingual: (en: string, dict: Record<string, string>) => string,
  registerMesh: (obj: THREE.Object3D, systemKey: string, bodyCenter: THREE.Vector3, meta?: any) => void,
  sex: 'male' | 'female' = 'male',
  regionalBoxes?: RegionalBoneBoxes,
  clippingPlanes: THREE.Plane[] = []
): Promise<ZAnatomyLoadResult | null> {
  try {
    let activeDict = zhDict && Object.keys(zhDict).length > 0 ? zhDict : cachedZhDict || {};
    if (Object.keys(activeDict).length === 0) {
      const dictResp = await fetch('/data/zh_dict.json').catch(() => null);
      if (dictResp && dictResp.ok) {
        activeDict = await dictResp.json();
        cachedZhDict = activeDict;
      }
    }

    const metaResp = await fetch('/data/z_meta.json');
    if (!metaResp.ok) return null;
    const meta: ZMetaFile = await metaResp.json();
    const metaBySanitized = new Map<string, { rawKey: string; entry: ZMetaEntry }>();
    for (const [k, v] of Object.entries(meta.items || {})) {
      const san = k.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      metaBySanitized.set(san, { rawKey: k, entry: v });
    }

    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    loader.setDRACOLoader(dracoLoader);
    let ligGltf: any, lymphGltf: any, nerveGltf: any, specialGltf: any, fMuscleGltf: any, fVesselGltf: any;
    try {
      [ligGltf, lymphGltf, nerveGltf, specialGltf, fMuscleGltf, fVesselGltf] = await Promise.all([
        loader.loadAsync('/models/z_ligaments.glb').catch(() => null),
        loader.loadAsync('/models/z_lymphatic.glb').catch(() => null),
        loader.loadAsync('/models/z_nerves.glb').catch(() => null),
        loader.loadAsync('/models/z_special.glb').catch(() => null),
        sex === 'female' ? loader.loadAsync('/models/z_female_muscles.glb').catch(() => null) : Promise.resolve(null),
        sex === 'female' ? loader.loadAsync('/models/z_female_vessels.glb').catch(() => null) : Promise.resolve(null),
      ]);
    } finally {
      dracoLoader.dispose();
    }

    if (!ligGltf && !lymphGltf && !nerveGltf && !specialGltf && !fMuscleGltf && !fVesselGltf) return null;

    const zCenter = new THREE.Vector3(...meta.osteoBounds.center);
    const zSize = new THREE.Vector3(...meta.osteoBounds.size);
    const tCenter = targetOsteoCoreBox.getCenter(new THREE.Vector3());
    const tSize = targetOsteoCoreBox.getSize(new THREE.Vector3());

    // Use true core skeletal height (Y) and clamped X/Z so female A-pose arms never stretch torso structures
    const scaleY = tSize.y / Math.max(1e-4, zSize.y);
    const rawScaleX = tSize.x / Math.max(1e-4, zSize.x);
    const rawScaleZ = tSize.z / Math.max(1e-4, zSize.z);
    const clampedScaleX = THREE.MathUtils.clamp(rawScaleX, scaleY * 0.86, scaleY * 1.12);
    const clampedScaleZ = THREE.MathUtils.clamp(rawScaleZ, scaleY * 0.85, scaleY * 1.12);
    const alignScale = new THREE.Vector3(
      THREE.MathUtils.lerp(scaleY, clampedScaleX, 0.45),
      scaleY,
      THREE.MathUtils.lerp(scaleY, clampedScaleZ, 0.45)
    );

    const alignGroup = (root: THREE.Group) => {
      root.scale.copy(alignScale);
      root.position.set(
        tCenter.x - zCenter.x * alignScale.x,
        tCenter.y - zCenter.y * alignScale.y,
        tCenter.z - zCenter.z * alignScale.z
      );
      root.updateMatrixWorld(true);
      return root;
    };

    const mapZPoint = (pt: [number, number, number]) =>
      new THREE.Vector3(
        tCenter.x + (pt[0] - zCenter.x) * alignScale.x,
        tCenter.y + (pt[1] - zCenter.y) * alignScale.y,
        tCenter.z + (pt[2] - zCenter.z) * alignScale.z
      );

    const headBox = regionalBoxes?.head && !regionalBoxes.head.isEmpty() ? regionalBoxes.head : null;
    const pelvisBox = regionalBoxes?.pelvis && !regionalBoxes.pelvis.isEmpty() ? regionalBoxes.pelvis : null;
    const thoraxBox = regionalBoxes?.thorax && !regionalBoxes.thorax.isEmpty() ? regionalBoxes.thorax : null;
    const headCenter = headBox ? headBox.getCenter(new THREE.Vector3()) : null;
    const pelvisCenter = pelvisBox ? pelvisBox.getCenter(new THREE.Vector3()) : null;
    const thoraxCenter = thoraxBox ? thoraxBox.getCenter(new THREE.Vector3()) : null;
    const thoraxHalfX = thoraxBox ? Math.max(0.14, thoraxBox.getSize(new THREE.Vector3()).x * 0.49) : 0.165;

    const zReg = meta.regionalBounds || {};
    const zLimb = meta.limbAnchors || {};
    const zHeadMapped = zReg.head ? mapZPoint(zReg.head.center) : null;
    const zThoraxMapped = zReg.thorax ? mapZPoint(zReg.thorax.center) : null;
    const zPelvisMapped = zReg.pelvis ? mapZPoint(zReg.pelvis.center) : null;

    const buildArmPivotMatrix = (
      zShRaw?: [number, number, number],
      zWrRaw?: [number, number, number],
      tSh?: THREE.Vector3,
      tWr?: THREE.Vector3
    ): THREE.Matrix4 | null => {
      if (!zShRaw || !zWrRaw || !tSh || !tWr) return null;
      const zSh = mapZPoint(zShRaw);
      const zWr = mapZPoint(zWrRaw);
      const zVec = zWr.clone().sub(zSh);
      const tVec = tWr.clone().sub(tSh);
      const zLen = zVec.length();
      const tLen = tVec.length();
      if (zLen < 0.15 || tLen < 0.15) return null;
      const zDir = zVec.clone().normalize();
      const tDir = tVec.clone().normalize();
      const angle = zDir.angleTo(tDir);
      if (angle > Math.PI * 0.4) return null;
      const rotQ = new THREE.Quaternion().setFromUnitVectors(zDir, tDir);
      const sRatio = THREE.MathUtils.clamp(tLen / zLen, 0.84, 1.16);
      const t1 = new THREE.Matrix4().makeTranslation(-zSh.x, -zSh.y, -zSh.z);
      const rot = new THREE.Matrix4().makeRotationFromQuaternion(rotQ);
      const scl = new THREE.Matrix4().makeScale(sRatio, sRatio, sRatio);
      const t2 = new THREE.Matrix4().makeTranslation(tSh.x, tSh.y, tSh.z);
      return new THREE.Matrix4().multiplyMatrices(t2, rot).multiply(scl).multiply(t1);
    };

    const leftArmMat =
      sex === 'female' ? buildArmPivotMatrix(zLimb.shoulderL, zLimb.wristL, regionalBoxes?.shoulderL, regionalBoxes?.wristL) : null;
    const rightArmMat =
      sex === 'female' ? buildArmPivotMatrix(zLimb.shoulderR, zLimb.wristR, regionalBoxes?.shoulderR, regionalBoxes?.wristR) : null;

    const zHipL = zLimb.hipL ? mapZPoint(zLimb.hipL) : null;
    const zAnkleL = zLimb.ankleL ? mapZPoint(zLimb.ankleL) : null;
    const zHipR = zLimb.hipR ? mapZPoint(zLimb.hipR) : null;
    const zAnkleR = zLimb.ankleR ? mapZPoint(zLimb.ankleR) : null;

    const clampDelta = (v: THREE.Vector3, maxAbs = 0.085) => {
      v.x = THREE.MathUtils.clamp(v.x, -maxAbs, maxAbs);
      v.y = THREE.MathUtils.clamp(v.y, -maxAbs, maxAbs);
      v.z = THREE.MathUtils.clamp(v.z, -maxAbs, maxAbs);
      return v;
    };

    const ligamentGroup = new THREE.Group();
    ligamentGroup.name = 'z_ligaments_group';
    const lymphGroup = new THREE.Group();
    lymphGroup.name = 'z_lymph_group';
    const nerveGroup = new THREE.Group();
    nerveGroup.name = 'z_nerves_group';
    const specialGroup = new THREE.Group();
    specialGroup.name = 'z_special_group';
    const femaleMuscleGroup = new THREE.Group();
    femaleMuscleGroup.name = 'z_female_muscles_group';
    const femaleVesselGroup = new THREE.Group();
    femaleVesselGroup.name = 'z_female_vessels_group';

    const hitTargets: THREE.Object3D[] = [];
    const nerveHitTargets: THREE.Mesh[] = [];
    const catalog: ZCatalogItem[] = [];

    const processGltf = (gltf: any, targetGroup: THREE.Group, sysKey: ZSystemKey) => {
      if (!gltf?.scene) return;
      alignGroup(gltf.scene);

      const meshes: THREE.Mesh[] = [];
      gltf.scene.traverse((c: any) => {
        if (c.isMesh) meshes.push(c);
      });

      for (const child of meshes) {
        const direct = meta.items[child.name];
        const fuzzy = !direct
          ? metaBySanitized.get(child.name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase())
          : undefined;
        const rawEntry: ZMetaEntry = direct || fuzzy?.entry || {
          system: sysKey,
          sub: '',
          en: child.name,
          la: '',
          ta2: '',
        };
        if (rawEntry.sexOnly && rawEntry.sexOnly !== sex) {
          child.geometry?.dispose?.();
          continue;
        }

        targetGroup.attach(child);

        // 7-Zone Regional Skeletal Registration (Head, Thorax, Pelvis, Left/Right Arm A-Pose, Left/Right Leg)
        const preBox = new THREE.Box3().setFromObject(child);
        const preC = preBox.getCenter(new THREE.Vector3());
        const relY = (preC.y - targetOsteoCoreBox.min.y) / Math.max(1e-4, tSize.y);
        const dxFromMid = preC.x - tCenter.x;

        if (sex === 'female') {
          if (relY >= 0.36 && relY <= 0.87 && Math.abs(dxFromMid) > thoraxHalfX) {
            const armMat = dxFromMid > 0 ? leftArmMat : rightArmMat;
            if (armMat) {
              child.applyMatrix4(armMat);
            }
          } else if (relY >= 0.84 && headCenter) {
            const ref = zHeadMapped || new THREE.Vector3(tCenter.x, preC.y, tCenter.z);
            const delta = clampDelta(headCenter.clone().sub(ref).multiplyScalar(0.75), 0.065);
            child.position.add(delta);
          } else if (relY >= 0.60 && relY < 0.84 && thoraxCenter) {
            const ref = zThoraxMapped || new THREE.Vector3(tCenter.x, thoraxCenter.y, tCenter.z);
            const delta = clampDelta(thoraxCenter.clone().sub(ref).multiplyScalar(0.78), 0.075);
            child.position.add(delta);
          } else if (relY >= 0.45 && relY < 0.60 && pelvisCenter) {
            const ref = zPelvisMapped || new THREE.Vector3(tCenter.x, pelvisCenter.y, tCenter.z);
            const delta = clampDelta(pelvisCenter.clone().sub(ref).multiplyScalar(0.82), 0.075);
            child.position.add(delta);
          } else if (relY < 0.45 && Math.abs(dxFromMid) > 0.015) {
            const isLeft = dxFromMid > 0;
            const zH = isLeft ? zHipL : zHipR;
            const zA = isLeft ? zAnkleL : zAnkleR;
            const tH = isLeft ? regionalBoxes?.hipL : regionalBoxes?.hipR;
            const tA = isLeft ? regionalBoxes?.ankleL : regionalBoxes?.ankleR;
            if (zH && zA && tH && tA && zH.y - zA.y > 0.2) {
              const u = THREE.MathUtils.clamp((zH.y - preC.y) / (zH.y - zA.y), 0, 1);
              const zOnAxis = zH.clone().lerp(zA, u);
              const tOnAxis = tH.clone().lerp(tA, u);
              const delta = clampDelta(tOnAxis.sub(zOnAxis).multiplyScalar(0.85), 0.085);
              child.position.add(delta);
            }
          }
          child.updateMatrixWorld(true);
        } else if (zHeadMapped && zThoraxMapped && zPelvisMapped) {
          // Subtle micro-refinement for Male Z-depth accuracy across head/thorax/pelvis
          if (relY >= 0.85 && headCenter) {
            child.position.add(clampDelta(headCenter.clone().sub(zHeadMapped).multiplyScalar(0.45), 0.035));
            child.updateMatrixWorld(true);
          } else if (relY >= 0.61 && relY < 0.85 && Math.abs(dxFromMid) <= thoraxHalfX && thoraxCenter) {
            child.position.add(clampDelta(thoraxCenter.clone().sub(zThoraxMapped).multiplyScalar(0.45), 0.035));
            child.updateMatrixWorld(true);
          } else if (relY >= 0.45 && relY < 0.61 && Math.abs(dxFromMid) <= thoraxHalfX && pelvisCenter) {
            child.position.add(clampDelta(pelvisCenter.clone().sub(zPelvisMapped).multiplyScalar(0.45), 0.035));
            child.updateMatrixWorld(true);
          }
        }

        const sub: ZSpecialSub = rawEntry.sub || '';
        const cleanEn = normalizeZName(fuzzy?.rawKey || rawEntry.en || child.name);

        if (sysKey === 'ligaments') {
          child.material = createLigamentMaterial(clippingPlanes);
          child.renderOrder = 2;
        } else if (sysKey === 'lymphatic') {
          const isNode = /nod|tonsil|thymus|spleen/i.test(cleanEn);
          child.material = createLymphMaterial(isNode, clippingPlanes);
          child.renderOrder = 4;
        } else if (sysKey === 'nerves') {
          const isGanglion = /gangli|plexus/i.test(cleanEn);
          child.material = createNerveMaterial(isGanglion, clippingPlanes);
          child.renderOrder = 5;
          nerveHitTargets.push(child);
        } else if (sysKey === 'female_muscles') {
          child.material = createMuscleMaterial(clippingPlanes);
          child.renderOrder = 2;
        } else if (sysKey === 'female_vessels') {
          const isVein = sub === 'venous' || /\b(vein|vena|sinus)\b/i.test(cleanEn);
          child.material = createVesselMaterial(isVein, clippingPlanes);
          child.renderOrder = 3;
        } else {
          child.material = createSpecialMaterial(sub, clippingPlanes);
          child.renderOrder = sub === 'fascia' || sub === 'membrane' ? 1 : 3;
        }

        const zhDisplay = formatBilingual(cleanEn, activeDict);
        const box = new THREE.Box3().setFromObject(child);
        const center = box.getCenter(new THREE.Vector3());
        const systemLabel = labelForZSystem(sysKey, sub);
        const id = `z_${sysKey}_${child.name}`;

        child.userData = {
          ...child.userData,
          id,
          r2Extra: true,
          system: sysKey,
          sub,
          systemLabel,
          name: zhDisplay,
          enName: cleanEn,
          laName: rawEntry.la,
          ta2: rawEntry.ta2,
          baseOpacity: (child.material as THREE.MeshPhysicalMaterial).opacity ?? 1.0,
          baseTransparent: (child.material as THREE.MeshPhysicalMaterial).transparent ?? false,
          desc: descForZSystem(sysKey, sub, rawEntry.la || cleanEn, rawEntry.ta2),
        };

        registerMesh(child, sysKey, tCenter, child.userData);
        hitTargets.push(child);
        catalog.push({
          id,
          name: zhDisplay,
          enName: cleanEn,
          laName: rawEntry.la,
          system: sysKey,
          sub,
          systemLabel,
          center,
          mesh: child,
        });
      }
    };

    processGltf(ligGltf, ligamentGroup, 'ligaments');
    processGltf(lymphGltf, lymphGroup, 'lymphatic');
    processGltf(nerveGltf, nerveGroup, 'nerves');
    processGltf(specialGltf, specialGroup, 'special');
    processGltf(fMuscleGltf, femaleMuscleGroup, 'female_muscles');
    processGltf(fVesselGltf, femaleVesselGroup, 'female_vessels');

    return {
      ligamentGroup,
      lymphGroup,
      nerveGroup,
      specialGroup,
      femaleMuscleGroup,
      femaleVesselGroup,
      hitTargets,
      nerveHitTargets,
      catalog,
    };
  } catch (err) {
    console.warn('[ZAnatomyLoader] Fallback to procedural builders:', err);
    return null;
  }
}
