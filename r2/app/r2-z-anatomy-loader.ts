import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ZSystemKey = 'ligaments' | 'lymphatic' | 'nerves' | 'special';
export type ZSpecialSub = 'sensory' | 'endocrine' | 'facial_muscle' | 'fascia' | '';

export interface ZMetaEntry {
  system: ZSystemKey;
  sub?: ZSpecialSub;
  en: string;
  la: string;
  ta2: string;
}

export interface ZMetaFile {
  source: string;
  osteoBounds: {
    min: [number, number, number];
    max: [number, number, number];
    center: [number, number, number];
    size: [number, number, number];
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
  pelvis?: THREE.Box3;
  thorax?: THREE.Box3;
  torso?: THREE.Box3;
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
      color: new THREE.Color('#fef3c7'),
      emissive: new THREE.Color('#78350f'),
      emissiveIntensity: 0.12,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.45,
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
  // facial_muscle
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c85a5a'),
    emissive: new THREE.Color('#3b0a0a'),
    emissiveIntensity: 0.06,
    roughness: 0.56,
    metalness: 0.02,
    clearcoat: 0.14,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

function labelForZSystem(sysKey: ZSystemKey, sub?: ZSpecialSub): string {
  if (sysKey === 'ligaments') return '关节韧带与滑囊';
  if (sysKey === 'lymphatic') return '淋巴系统';
  if (sysKey === 'nerves') return '周围神经与脑神经';
  if (sub === 'sensory') return '内耳听小骨与迷路';
  if (sub === 'endocrine') return '内分泌腺（真实网格）';
  if (sub === 'fascia') return '深筋膜与筋膜鞘';
  return '面部表情肌';
}

function descForZSystem(sysKey: ZSystemKey, sub: ZSpecialSub | undefined, termLabel: string, ta2: string): string {
  const std = `标准术语：${termLabel}${ta2 ? ` (${ta2})` : ''}。`;
  if (sysKey === 'ligaments') {
    return `${std}源自 Z-Anatomy 真实关节韧带/关节囊/滑囊网格，支持单结构 360° 孤立观察与三轴实时剖切。`;
  }
  if (sysKey === 'lymphatic') {
    return `${std}源自 Z-Anatomy 真实淋巴结与淋巴干网格，支持肌肉 X-Ray 自动透视、孤立观察与三轴剖切。`;
  }
  if (sysKey === 'nerves') {
    return `${std}源自 Z-Anatomy 周围神经/脑神经真实 3D 神经干网格，已接入 3D 进针安全雷达——针刺触及时实时预警！`;
  }
  if (sub === 'sensory') {
    return `${std}补齐 BodyParts3D 缺失的内耳听小骨（锤/砧/镫骨）与骨迷路结构，点击「孤立」可超微距 360° 观察。`;
  }
  if (sub === 'endocrine') {
    return `${std}源自 Z-Anatomy 真实甲状腺与甲状旁腺三维网格，与颈前气管、颈动脉鞘及扶突/人迎穴空间对齐。`;
  }
  if (sub === 'fascia') {
    return `${std}源自 Z-Anatomy 深筋膜隔室结构，可与中医十二经筋肌链对照观察。`;
  }
  return `${std}补齐 BodyParts3D 缺失的面部表情肌群，可与面神经（CN VII）分支及面部穴位对照学习。`;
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
    const [ligGltf, lymphGltf, nerveGltf, specialGltf] = await Promise.all([
      loader.loadAsync('/models/z_ligaments.glb').catch(() => null),
      loader.loadAsync('/models/z_lymphatic.glb').catch(() => null),
      loader.loadAsync('/models/z_nerves.glb').catch(() => null),
      loader.loadAsync('/models/z_special.glb').catch(() => null),
    ]);

    if (!ligGltf && !lymphGltf && !nerveGltf && !specialGltf) return null;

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

    const pelvisBox = regionalBoxes?.pelvis && !regionalBoxes.pelvis.isEmpty() ? regionalBoxes.pelvis : null;
    const thoraxBox = regionalBoxes?.thorax && !regionalBoxes.thorax.isEmpty() ? regionalBoxes.thorax : null;
    const pelvisCenter = pelvisBox ? pelvisBox.getCenter(new THREE.Vector3()) : null;
    const thoraxCenter = thoraxBox ? thoraxBox.getCenter(new THREE.Vector3()) : null;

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

    const processGltf = (gltf: any, targetGroup: THREE.Group, sysKey: ZSystemKey) => {
      if (!gltf?.scene) return;
      alignGroup(gltf.scene);

      const meshes: THREE.Mesh[] = [];
      gltf.scene.traverse((c: any) => {
        if (c.isMesh) meshes.push(c);
      });

      for (const child of meshes) {
        targetGroup.attach(child);

        if (sex === 'female') {
          const preBox = new THREE.Box3().setFromObject(child);
          const preC = preBox.getCenter(new THREE.Vector3());
          const relY = (preC.y - targetOsteoCoreBox.min.y) / Math.max(1e-4, tSize.y);
          if (pelvisCenter && relY >= 0.42 && relY <= 0.57) {
            child.position.x += (pelvisCenter.x - tCenter.x) * 0.48;
            child.position.z += (pelvisCenter.z - tCenter.z) * 0.65;
          } else if (thoraxCenter && relY >= 0.60 && relY <= 0.85) {
            child.position.x += (thoraxCenter.x - tCenter.x) * 0.42;
            child.position.z += (thoraxCenter.z - tCenter.z) * 0.65;
          }
          child.updateMatrixWorld(true);
        }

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
          child.material = createSpecialMaterial(sub, clippingPlanes);
          child.renderOrder = sub === 'fascia' ? 1 : 3;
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

    return { ligamentGroup, lymphGroup, nerveGroup, specialGroup, hitTargets, nerveHitTargets, catalog };
  } catch (err) {
    console.warn('[ZAnatomyLoader] Fallback to procedural builders:', err);
    return null;
  }
}
