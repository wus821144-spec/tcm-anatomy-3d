import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type ZSystemKey = 'ligaments' | 'lymphatic' | 'nerves' | 'special';
export type ZSpecialSub =
  | 'sensory'
  | 'endocrine'
  | 'facial_muscle'
  | 'trunk_muscle'
  | 'mastication'
  | 'fascia'
  | 'salivary'
  | 'lymph_organ'
  | 'membrane'
  | 'meninges'
  | 'integument'
  | '';

export interface ZMetaEntry {
  system: ZSystemKey;
  sub?: ZSpecialSub;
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
  s = s.replace(/^\((.+)\)$/, '$1').trim();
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
  if (sub === 'sensory') return '耳廓与内耳迷路';
  if (sub === 'endocrine') return '内分泌腺（真实网格）';
  if (sub === 'salivary') return '唾液腺（腮腺）';
  if (sub === 'lymph_organ') return '淋巴器官（扁桃体）';
  if (sub === 'mastication') return '咀嚼肌群';
  if (sub === 'trunk_muscle') return '躯干与核心肌群';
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
  if (sub === 'sensory') {
    return `${std}补齐内耳听小骨（锤/砧/镫骨）及骨迷路结构，点击「孤立」可超微距 360° 精查。`;
  }
  if (sub === 'endocrine') {
    return `${std}源自 Z-Anatomy 真实甲状腺与甲状旁腺三维网格，与血管神经精准对齐。`;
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
  if (sub === 'trunk_muscle') {
    return `${std}补齐 BodyParts3D 缺失的腹直肌、腹内斜肌、腹横肌、背阔肌与腰方肌等核心躯干肌群，支持孤立观察与实时剖切。`;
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
  return `${std}补齐面部表情肌与颅顶肌群，可与面神经（CN VII）分支及头面部穴位对照学习。`;
}

export async function loadZAnatomyMeshes(
  targetOsteoCoreBox: THREE.Box3,
  zhDict: Record<string, string>,
  formatBilingual: (en: string, dict: Record<string, string>) => string,
  registerMesh: (obj: THREE.Object3D, systemKey: string, bodyCenter: THREE.Vector3, meta?: any) => void,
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

    const [metaResp, envResp] = await Promise.all([
      fetch('/data/z_meta.json'),
      fetch('/data/bp3d_envelope.json').catch(() => null),
    ]);
    if (!metaResp.ok) return null;
    const meta: ZMetaFile = await metaResp.json();
    type Env4 = Record<string, [number, number, number, number]>;
    type EnvelopeData = {
      arm?: Env4;
      armL?: Env4;
      armR?: Env4;
      hand?: Env4;
      handL?: Env4;
      handR?: Env4;
      leg?: Env4;
      legL?: Env4;
      legR?: Env4;
      torso?: Record<string, [number, number, number]>;
      shoulderTop?: Record<string, number>;
    };
    const bp3dEnv = (envResp && envResp.ok ? await envResp.json().catch(() => null) : null) as EnvelopeData | null;
    const metaBySanitized = new Map<string, { rawKey: string; entry: ZMetaEntry }>();
    for (const [k, v] of Object.entries(meta.items || {})) {
      const san = k.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      metaBySanitized.set(san, { rawKey: k, entry: v });
    }

    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    loader.setDRACOLoader(dracoLoader);
    let ligGltf: any, lymphGltf: any, nerveGltf: any, specialGltf: any;
    try {
      [ligGltf, lymphGltf, nerveGltf, specialGltf] = await Promise.all([
        loader.loadAsync('/models/z_ligaments.glb').catch(() => null),
        loader.loadAsync('/models/z_lymphatic.glb').catch(() => null),
        loader.loadAsync('/models/z_nerves.glb').catch(() => null),
        loader.loadAsync('/models/z_special.glb').catch(() => null),
      ]);
    } finally {
      dracoLoader.dispose();
    }

    if (!ligGltf && !lymphGltf && !nerveGltf && !specialGltf) return null;

    const tCenter = targetOsteoCoreBox.getCenter(new THREE.Vector3());

    // Exact measured 1:1 per-vertex continuous anatomical warp from RAW Z-Anatomy -> BodyParts3D 4.0 Male (Pro 4.4).
    const smoothstep = (e0: number, e1: number, x: number): number => {
      const denom = e1 - e0;
      const t = THREE.MathUtils.clamp(Math.abs(denom) < 1e-6 ? 0 : (x - e0) / denom, 0, 1);
      return t * t * (3 - 2 * t);
    };

    const AXIAL_KNOTS: Array<[number, number, number]> = [
      // [zY, dy, dz]
      [0.000, 0.000, 0.004],
      [0.060, 0.004, 0.006],
      [0.140, 0.010, 0.002],
      [0.427, 0.021, 0.002],
      [0.850, 0.026, -0.005],
      [0.927, 0.024, -0.006],
      [1.250, 0.018, -0.004],
      [1.472, 0.012, -0.004],
      [1.580, 0.008, -0.003],
      [1.710, 0.009, -0.002],
    ];

    const ARM_KNOTS: Array<[number, number, number, number, number]> = [
      // [zY, dy, dz, xPivotOut, xScaleAround0228]
      [0.680, 0.034, -0.003, 0.223, 0.875],
      [0.770, 0.033, -0.003, 0.223, 0.870],
      [0.810, 0.026, -0.001, 0.224, 0.855],
      [0.855, 0.017, 0.000, 0.226, 0.835],
      [0.960, 0.014, 0.000, 0.220, 0.900],
      [1.107, 0.004, 0.000, 0.224, 0.950],
      [1.260, 0.004, -0.002, 0.222, 0.930],
      [1.380, 0.002, -0.002, 0.222, 0.930],
    ];

    const sampleAxial = (y: number): [number, number] => {
      if (y <= AXIAL_KNOTS[0][0]) return [AXIAL_KNOTS[0][1], AXIAL_KNOTS[0][2]];
      const last = AXIAL_KNOTS[AXIAL_KNOTS.length - 1];
      if (y >= last[0]) return [last[1], last[2]];
      for (let i = 0; i < AXIAL_KNOTS.length - 1; i++) {
        const a = AXIAL_KNOTS[i];
        const b = AXIAL_KNOTS[i + 1];
        if (y >= a[0] && y <= b[0]) {
          const t = (y - a[0]) / Math.max(1e-6, b[0] - a[0]);
          return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        }
      }
      return [0, 0];
    };

    const sampleArm = (y: number): [number, number, number, number] => {
      if (y <= ARM_KNOTS[0][0]) return [ARM_KNOTS[0][1], ARM_KNOTS[0][2], ARM_KNOTS[0][3], ARM_KNOTS[0][4]];
      const last = ARM_KNOTS[ARM_KNOTS.length - 1];
      if (y >= last[0]) return [last[1], last[2], last[3], last[4]];
      for (let i = 0; i < ARM_KNOTS.length - 1; i++) {
        const a = ARM_KNOTS[i];
        const b = ARM_KNOTS[i + 1];
        if (y >= a[0] && y <= b[0]) {
          const t = (y - a[0]) / Math.max(1e-6, b[0] - a[0]);
          return [
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
            a[3] + (b[3] - a[3]) * t,
            a[4] + (b[4] - a[4]) * t,
          ];
        }
      }
      return [0, 0, 0.228, 1];
    };

    const interpEnv4 = (
      tbl: Env4 | undefined,
      keyF: number
    ): [number, number, number, number] | null => {
      if (!tbl) return null;
      const k0 = Math.floor(keyF);
      const k1 = k0 + 1;
      const f = keyF - k0;
      const v0 = tbl[String(k0)];
      const v1 = tbl[String(k1)];
      if (v0 && v1) {
        return [
          v0[0] + (v1[0] - v0[0]) * f,
          v0[1] + (v1[1] - v0[1]) * f,
          v0[2] + (v1[2] - v0[2]) * f,
          v0[3] + (v1[3] - v0[3]) * f,
        ];
      }
      return v0 || v1 || null;
    };

    const interpEnv3 = (
      tbl: Record<string, [number, number, number]> | undefined,
      keyF: number
    ): [number, number, number] | null => {
      if (!tbl) return null;
      const k0 = Math.floor(keyF);
      const k1 = k0 + 1;
      const f = keyF - k0;
      const v0 = tbl[String(k0)];
      const v1 = tbl[String(k1)];
      if (v0 && v1) {
        return [
          v0[0] + (v1[0] - v0[0]) * f,
          v0[1] + (v1[1] - v0[1]) * f,
          v0[2] + (v1[2] - v0[2]) * f,
        ];
      }
      return v0 || v1 || null;
    };

    const interpEnv1 = (
      tbl: Record<string, number> | undefined,
      keyF: number
    ): number | null => {
      if (!tbl) return null;
      const k0 = Math.floor(keyF);
      const k1 = k0 + 1;
      const f = keyF - k0;
      const v0 = tbl[String(k0)];
      const v1 = tbl[String(k1)];
      if (typeof v0 === 'number' && typeof v1 === 'number') return v0 + (v1 - v0) * f;
      if (typeof v0 === 'number') return v0;
      if (typeof v1 === 'number') return v1;
      return null;
    };

    const warpVertexInPlace = (v: THREE.Vector3, sysKey: ZSystemKey): void => {
      const x = v.x;
      const y = v.y;
      const z = v.z;
      const [dyAx, dzAx] = sampleAxial(y);
      let outX = x;
      let outY = y + dyAx;
      let outZ = z + dzAx;

      // Foot/ankle outward toe splay + heel-Z registration (y < 0.14)
      if (y < 0.14) {
        const fw = smoothstep(0.14, 0.06, y);
        if (fw > 0.0001) {
          const sign = x >= 0 ? 1 : -1;
          const zFoot = z * 0.88 + 0.005;
          const xFoot = sign * (Math.abs(x) + Math.max(0, z) * 0.17);
          outX = outX + (xFoot - outX) * fw;
          outZ = outZ + (zFoot - outZ) * fw;
        }
      }

      // Upper limb & 5-digit hand continuous anatomical warp
      if (y >= 0.58 && y <= 1.46) {
        const ax = Math.abs(x);
        const edgeX =
          y >= 1.25
            ? 0.165
            : y >= 1.05
              ? 0.155 + ((y - 1.05) / 0.20) * 0.01
              : y >= 0.88
                ? 0.175 - ((y - 0.88) / 0.17) * 0.02
                : 0.175;
        const armW =
          smoothstep(edgeX - 0.022, edgeX + 0.022, ax) *
          smoothstep(1.46, 1.38, y) *
          smoothstep(0.58, 0.66, y);
        if (armW > 0.0001) {
          const [dyArm, dzArm, xPivotOut, xSc] = sampleArm(y);
          const sign = x >= 0 ? 1 : -1;
          const xArm = sign * (xPivotOut + (ax - 0.228) * xSc);
          const yArm = y + dyArm;
          const zArm = z + dzArm;
          outX = outX + (xArm - outX) * armW;
          outY = outY + (yArm - outY) * armW;
          outZ = outZ + (zArm - outZ) * armW;
        }
      }

      // Smooth BodyParts3D outer muscle+bone surface envelope clamp for superficial cutaneous nerves & ligaments
      if (bp3dEnv && (sysKey === 'nerves' || sysKey === 'ligaments')) {
        const sign = outX >= 0 ? 1 : -1;
        const ax = Math.abs(outX);
        const edgeX = outY >= 1.25 ? 0.165 : outY >= 1.05 ? 0.155 : 0.175;
        const isNerve = sysKey === 'nerves';

        // 1. Shoulder top ceiling (interpolated + smoothstep fade)
        if (outY > 1.30 && ax >= 0.09 && ax <= 0.235 && bp3dEnv.shoulderTop) {
          const topY = interpEnv1(bp3dEnv.shoulderTop, ax * 100);
          if (topY !== null) {
            const cw = smoothstep(0.09, 0.11, ax) * smoothstep(0.235, 0.215, ax);
            const lim = topY - (isNerve ? 0.004 : 0.001);
            if (outY > lim && cw > 0.0001) outY = outY + (lim - outY) * cw;
          }
        }

        // 2. Arm elliptical muscle+bone clamp using side-specific L/R envelope
        if (outY >= 0.84 && outY <= 1.42 && ax > edgeX - 0.005) {
          const armTbl = sign > 0 ? (bp3dEnv.armL || bp3dEnv.arm) : (bp3dEnv.armR || bp3dEnv.arm);
          const b = interpEnv4(armTbl, outY * 100);
          if (b) {
            const cw = smoothstep(0.84, 0.88, outY) * smoothstep(edgeX - 0.005, edgeX + 0.015, ax);
            const cx = 0.5 * (b[0] + b[1]);
            const rx = Math.max(0.012, 0.5 * (b[1] - b[0]));
            const cz = 0.5 * (b[2] + b[3]);
            const rz = Math.max(0.012, 0.5 * (b[3] - b[2]));
            const r = Math.hypot((ax - cx) / rx, (outZ - cz) / rz);
            const lim = isNerve ? 0.94 : 1.01;
            if (r > lim && cw > 0.0001) {
              const sc = lim / r;
              const tx = sign * (cx + (ax - cx) * sc);
              const tz = cz + (outZ - cz) * sc;
              outX = outX + (tx - outX) * cw;
              outZ = outZ + (tz - outZ) * cw;
            }
          }
        }

        // 3. Hand outer box clamp with smoothstep blend & side-specific L/R envelope
        if (outY >= 0.72 && outY < 0.865 && ax > 0.185) {
          const handTbl = sign > 0 ? (bp3dEnv.handL || bp3dEnv.hand) : (bp3dEnv.handR || bp3dEnv.hand);
          const b = interpEnv4(handTbl, outY * 100);
          if (b) {
            const cw = smoothstep(0.72, 0.745, outY) * smoothstep(0.865, 0.84, outY) * smoothstep(0.185, 0.205, ax);
            const pad = isNerve ? -0.002 : 0.002;
            const curAx = Math.abs(outX);
            let tx = outX;
            let tz = outZ;
            if (curAx > b[1] + pad) tx = sign * (b[1] + pad);
            else if (curAx < b[0] - pad) tx = sign * (b[0] - pad);
            if (outZ > b[3] + pad) tz = b[3] + pad;
            else if (outZ < b[2] - pad) tz = b[2] - pad;
            outX = outX + (tx - outX) * cw;
            outZ = outZ + (tz - outZ) * cw;
          }
        }

        // 4. Leg elliptical muscle+bone clamp strictly BELOW pubic symphysis & groin (y <= 0.815, ax > 0.032)
        // with smoothstep fade across top & medial boundaries — eliminates 31mm pubic symphysis & inguinal tear!
        if (outY >= 0.06 && outY <= 0.815 && ax > 0.032 && ax < 0.19) {
          const legTbl = sign > 0 ? (bp3dEnv.legL || bp3dEnv.leg) : (bp3dEnv.legR || bp3dEnv.leg);
          const b = interpEnv4(legTbl, outY * 100);
          if (b) {
            const cw =
              smoothstep(0.055, 0.085, outY) *
              smoothstep(0.815, 0.77, outY) *
              smoothstep(0.032, 0.052, ax);
            const cx = 0.5 * (b[0] + b[1]);
            const rx = Math.max(0.018, 0.5 * (b[1] - b[0]));
            const cz = 0.5 * (b[2] + b[3]);
            const rz = Math.max(0.018, 0.5 * (b[3] - b[2]));
            const r = Math.hypot((ax - cx) / rx, (outZ - cz) / rz);
            const lim = isNerve ? 0.95 : 1.01;
            if (r > lim && cw > 0.0001) {
              const sc = lim / r;
              const tx = sign * (cx + (ax - cx) * sc);
              const tz = cz + (outZ - cz) * sc;
              outX = outX + (tx - outX) * cw;
              outZ = outZ + (tz - outZ) * cw;
            }
          }
        }

        // 5. Torso front/back Z clamp for pectoral & intercostal cutaneous nerves (smoothstep blended)
        if (isNerve && outY >= 0.88 && outY <= 1.44 && ax <= edgeX) {
          const b = interpEnv3(bp3dEnv.torso, outY * 100);
          if (b) {
            const cw =
              smoothstep(0.88, 0.91, outY) *
              smoothstep(1.44, 1.40, outY) *
              smoothstep(edgeX, edgeX - 0.025, ax);
            let tz = outZ;
            if (tz > b[2] - 0.003) tz = b[2] - 0.003;
            if (tz < b[1] + 0.003) tz = b[1] + 0.003;
            outZ = outZ + (tz - outZ) * cw;
          }
        }
      }

      v.set(outX, outY, outZ);
    };

    const ligamentGroup = new THREE.Group();
    ligamentGroup.name = 'z_ligaments_group';
    const lymphGroup = new THREE.Group();
    lymphGroup.name = 'z_lymph_group';
    const nerveGroup = new THREE.Group();
    nerveGroup.name = 'z_nerves_group';
    const specialGroup = new THREE.Group();
    specialGroup.name = 'z_special_group';

    const hitTargets: THREE.Object3D[] = [];
    const nerveHitTargets: THREE.Mesh[] = [];
    const catalog: ZCatalogItem[] = [];
    const tmpV = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const tmpNMat = new THREE.Matrix3();

    const processGltf = (gltf: any, targetGroup: THREE.Group, sysKey: ZSystemKey) => {
      if (!gltf?.scene) return;
      gltf.scene.updateMatrixWorld(true);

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

        const sub: ZSpecialSub = rawEntry.sub || '';
        const cleanEn = normalizeZName(fuzzy?.rawKey || rawEntry.en || child.name);

        // Skip non-ligament placeholder region sheets if present in older GLBs
        if (sysKey === 'ligaments' && /\b(inguinal region|triradiate)\b/i.test(cleanEn)) {
          continue;
        }

        // Bake child's GLTF world transform into geometry and apply continuous per-vertex anatomical warp
        child.updateMatrixWorld(true);
        const mw = child.matrixWorld.clone();
        const geo = child.geometry.clone();
        const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
        if (!posAttr || posAttr.count === 0) continue;

        const nrmAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
        if (nrmAttr) tmpNMat.getNormalMatrix(mw);

        for (let i = 0; i < posAttr.count; i++) {
          tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mw);
          warpVertexInPlace(tmpV, sysKey);
          posAttr.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
          if (nrmAttr) {
            tmpN.fromBufferAttribute(nrmAttr, i).applyMatrix3(tmpNMat).normalize();
            nrmAttr.setXYZ(i, tmpN.x, tmpN.y, tmpN.z);
          }
        }
        posAttr.needsUpdate = true;
        if (nrmAttr) nrmAttr.needsUpdate = true;
        geo.computeBoundingBox();
        geo.computeBoundingSphere();

        // Filter stray origin placeholder mesh (e.g. Z-Anatomy unplaced "Lymph node" sitting on the floor at y=0, x=0)
        if (sysKey === 'lymphatic' && geo.boundingBox) {
          const bc = geo.boundingBox.getCenter(new THREE.Vector3());
          if (bc.y < 0.025 && Math.abs(bc.x) < 0.03) {
            geo.dispose();
            continue;
          }
        }

        child.geometry = geo;
        child.position.set(0, 0, 0);
        child.rotation.set(0, 0, 0);
        child.scale.set(1, 1, 1);
        child.updateMatrix();
        targetGroup.add(child);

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
        } else {
          child.material = /aponeurosis/i.test(cleanEn)
            ? createLigamentMaterial(clippingPlanes)
            : createSpecialMaterial(sub, clippingPlanes);
          child.renderOrder = sub === 'fascia' || sub === 'membrane' ? 1 : 3;
        }

        const zhDisplay = formatBilingual(cleanEn, activeDict);
        const box = geo.boundingBox ? geo.boundingBox.clone() : new THREE.Box3().setFromObject(child);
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

    return {
      ligamentGroup,
      lymphGroup,
      nerveGroup,
      specialGroup,
      hitTargets,
      nerveHitTargets,
      catalog,
    };
  } catch (err) {
    console.warn('[ZAnatomyLoader] Fallback to procedural builders:', err);
    return null;
  }
}
