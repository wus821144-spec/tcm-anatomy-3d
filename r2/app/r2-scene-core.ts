import * as T from 'three';
import { formatBilingualName, type BilingualMap } from './bilingual-dict';
import { buildRegionalAnchors, buildBCunRulerGroup, solveAcupointSurface, type RegionalAnchors } from './anatomy-anchor';
import { getBone3DPins, getPartRegionCategory, type PartColorRegion } from './r2-bone-landmarks';
import { buildFullLymphaticSystem, type ExtraAnatMeta } from './r2-lymphatic-builder';
import { buildFullLigamentSystem } from './r2-ligament-builder';
import { loadZAnatomyMeshes } from './r2-z-anatomy-loader';
import { analyzeNeedleTrajectory, type NeedleSimulationReport } from './tcm-engine';
import { buildInternalMeridianPathway } from './meridian-internal-paths';
import type { SpatialPin3D } from './study-flashcards';
import { buildHemodynamicFlowGroup, type BloodFlowParticle } from './live-physiology';
import { getBoneAttachmentPatches } from './regional-presets';

function makePinLabel(text: string, hexColor: number): T.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const cx = cv.getContext('2d')!;
  cx.clearRect(0, 0, 256, 64);
  cx.fillStyle = 'rgba(8, 13, 24, 0.90)';
  cx.beginPath();
  if (typeof (cx as any).roundRect === 'function') (cx as any).roundRect(4, 6, 248, 52, 26);
  else cx.rect(4, 6, 248, 52);
  cx.fill();
  cx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  cx.lineWidth = 2;
  cx.stroke();
  cx.fillStyle = '#' + hexColor.toString(16).padStart(6, '0');
  cx.beginPath();
  cx.arc(30, 32, 8, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#ffffff';
  cx.font = 'bold 25px system-ui, sans-serif';
  cx.textBaseline = 'middle';
  cx.fillText(text.slice(0, 9), 48, 33, 196);
  const tex = new T.CanvasTexture(cv);
  tex.needsUpdate = true;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sp.renderOrder = 22;
  return sp;
}

function buildSurfacePatchGeometry(
  srcMesh: T.Mesh,
  hitPtWorld: T.Vector3,
  hitNormalWorld: T.Vector3,
  radiusWorld: number,
  normalOffset = 0.0008
): T.BufferGeometry | null {
  const srcGeo = srcMesh.geometry;
  const posAttr = srcGeo?.getAttribute?.('position') as T.BufferAttribute | undefined;
  if (!posAttr || posAttr.count < 3) return null;
  srcMesh.updateWorldMatrix(true, false);
  const mw = srcMesh.matrixWorld;
  const idxAttr = srcGeo.getIndex();
  const nrmAttr = srcGeo.getAttribute('normal') as T.BufferAttribute | undefined;
  const normalMat = new T.Matrix3().getNormalMatrix(mw);

  const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
  const vA = new T.Vector3();
  const vB = new T.Vector3();
  const vC = new T.Vector3();
  const nA = new T.Vector3();
  const nB = new T.Vector3();
  const nC = new T.Vector3();
  const edge1 = new T.Vector3();
  const edge2 = new T.Vector3();
  const fNrm = new T.Vector3();
  const centroid = new T.Vector3();

  const r2 = radiusWorld * radiusWorld;
  const outPos: number[] = [];
  const outNrm: number[] = [];
  const fallbackTris: Array<{ d2: number; a: number; b: number; c: number }> = [];

  const pushTri = (ia: number, ib: number, ic: number) => {
    vA.fromBufferAttribute(posAttr, ia).applyMatrix4(mw);
    vB.fromBufferAttribute(posAttr, ib).applyMatrix4(mw);
    vC.fromBufferAttribute(posAttr, ic).applyMatrix4(mw);
    if (nrmAttr) {
      nA.fromBufferAttribute(nrmAttr, ia).applyMatrix3(normalMat).normalize();
      nB.fromBufferAttribute(nrmAttr, ib).applyMatrix3(normalMat).normalize();
      nC.fromBufferAttribute(nrmAttr, ic).applyMatrix3(normalMat).normalize();
    } else {
      edge1.subVectors(vB, vA);
      edge2.subVectors(vC, vA);
      fNrm.crossVectors(edge1, edge2).normalize();
      nA.copy(fNrm);
      nB.copy(fNrm);
      nC.copy(fNrm);
    }
    vA.addScaledVector(nA, normalOffset);
    vB.addScaledVector(nB, normalOffset);
    vC.addScaledVector(nC, normalOffset);
    outPos.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
    outNrm.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);
  };

  for (let t = 0; t < triCount; t++) {
    const ia = idxAttr ? idxAttr.getX(t * 3) : t * 3;
    const ib = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
    const ic = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
    vA.fromBufferAttribute(posAttr, ia).applyMatrix4(mw);
    vB.fromBufferAttribute(posAttr, ib).applyMatrix4(mw);
    vC.fromBufferAttribute(posAttr, ic).applyMatrix4(mw);
    centroid.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3);
    const d2 = centroid.distanceToSquared(hitPtWorld);
    if (d2 <= r2 * 2.5) {
      edge1.subVectors(vB, vA);
      edge2.subVectors(vC, vA);
      fNrm.crossVectors(edge1, edge2);
      if (fNrm.lengthSq() > 1e-12) {
        fNrm.normalize();
        const dot = fNrm.dot(hitNormalWorld);
        if (dot > 0.12) {
          if (d2 <= r2) {
            pushTri(ia, ib, ic);
          } else {
            fallbackTris.push({ d2, a: ia, b: ib, c: ic });
          }
        }
      }
    }
  }

  // Ensure coarse meshes still show a clean surface patch
  if (outPos.length < 9 && fallbackTris.length > 0) {
    fallbackTris.sort((x, y) => x.d2 - y.d2);
    const take = Math.min(8, fallbackTris.length);
    for (let k = 0; k < take; k++) {
      const ft = fallbackTris[k];
      pushTri(ft.a, ft.b, ft.c);
    }
  }

  if (outPos.length < 9) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(outNrm, 3));
  return geo;
}

export interface R2SceneHandles {
  scene: T.Scene;
  camera: T.Camera;
  renderer: T.WebGLRenderer;
  controls: any;
  clippingPlanes: T.Plane[];
}

export function createProceduralBump(fibrous: boolean): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const cx = cv.getContext('2d')!;
  const im = cx.createImageData(512, 512);
  const TWO_PI = Math.PI * 2;
  for (let y = 0; y < 512; y++) {
    const ny = (y / 512) * TWO_PI;
    for (let x = 0; x < 512; x++) {
      const nx = (x / 512) * TWO_PI;
      const i = (y * 512 + x) * 4;
      let delta: number;
      if (fibrous) {
        // Tileable multi-harmonic striated pennate muscle fascicle & endomysium texture
        const wave = Math.sin(ny * 3) * 0.45 + Math.sin(ny * 7 + 1.1) * 0.18;
        const primaryBundle = Math.sin(nx * 24 + wave * 3.8) * 34;
        const fineFibril = Math.sin(nx * 72 + wave * 6.0) * 16;
        const perimysium = Math.pow(0.5 + 0.5 * Math.cos(nx * 8 + wave * 1.4), 6) * -28;
        const sarcomere = Math.sin(ny * 48) * 6;
        delta = primaryBundle + fineFibril + perimysium + sarcomere;
      } else {
        // Tileable Haversian cortical bone grain & periosteal micro-porosity texture
        const grain = Math.sin(nx * 14 + Math.sin(ny * 6) * 0.8) * 16 + Math.cos(ny * 22 + nx * 8) * 11;
        const lamella = Math.sin((nx * 5 - ny * 9)) * 10 + Math.cos((nx * 19 + ny * 17)) * 7;
        const pore = Math.sin(nx * 37) * Math.sin(ny * 41) * 8;
        delta = grain + lamella + pore;
      }
      const v = Math.max(0, Math.min(255, Math.floor(128 + delta)));
      im.data[i] = v;
      im.data[i + 1] = v;
      im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0);
  const tx = new T.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.repeat.set(fibrous ? 10 : 8, fibrous ? 10 : 8);
  return tx;
}

function specialTagColor(tags?: string[], isExtra?: boolean): number {
  if (isExtra) return 0xe879f9; // 经外奇穴: 霓虹紫
  if (!tags || tags.length === 0) return 0x22d3ee; // 普通经穴: 青蓝
  if (tags.some((t) => t.includes('背俞') || t.includes('腹募'))) return 0xf97316; // 俞募: 琥珀橙
  if (tags.some((t) => t.includes('原穴') || t.includes('八脉交会'))) return 0xfacc15; // 原/八脉: 黄金
  if (tags.some((t) => t.includes('八会') || t.includes('下合'))) return 0x34d399; // 八会/下合: 翡翠绿
  if (tags.some((t) => t.includes('郄穴') || t.includes('络穴'))) return 0xf43f5e; // 郄/络: 朱红
  if (tags.some((t) => t.includes('五输'))) return 0x38bdf8; // 五输: 天蓝
  return 0x22d3ee;
}

export class LayerBlendingManager {
  private lastKey = '';

  syncLayerBlending(
    sysMats: Record<string, any>,
    lymphGroup: T.Group,
    showLymph: boolean,
    showMuscle: boolean,
    needleXray: boolean,
    internalMeridian = false,
    arXray = false,
    liveBloodFlow = false
  ): boolean {
    const xrayMuscle = needleXray || internalMeridian || arXray || (liveBloodFlow && showMuscle);
    const nextKey = `${xrayMuscle ? 1 : 0}|${needleXray ? 1 : 0}|${showLymph ? 1 : 0}|${internalMeridian ? 1 : 0}|${arXray ? 1 : 0}|${liveBloodFlow ? 1 : 0}`;
    if (nextKey === this.lastKey) return false;
    this.lastKey = nextKey;

    const applyMatState = (mat: any, xray: boolean, alpha = 0.22) => {
      if (!mat) return;
      if (xray) {
        mat.transparent = true;
        mat.opacity = alpha;
        mat.depthWrite = false;
        mat.needsUpdate = true;
      } else {
        mat.transparent = false;
        mat.opacity = 1.0;
        mat.depthWrite = true;
        mat.needsUpdate = true;
      }
    };

    const mAlpha = arXray ? 0.28 : internalMeridian ? 0.20 : liveBloodFlow ? 0.25 : needleXray ? 0.26 : 0.22;
    if (sysMats['muscular']) applyMatState(sysMats['muscular'], xrayMuscle, mAlpha);
    if (sysMats['donor-muscle']) applyMatState(sysMats['donor-muscle'], xrayMuscle, mAlpha);
    if (sysMats['integumentary']) {
      const mat = sysMats['integumentary'];
      mat.transparent = true;
      mat.opacity = needleXray ? 0.14 : 0.12;
      mat.depthWrite = false;
      mat.needsUpdate = true;
    }

    lymphGroup.traverse((o: any) => {
      if (o.isMesh && !o.isSprite) {
        o.renderOrder = 3;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (typeof mat.emissiveIntensity === 'number') {
            mat.emissiveIntensity = xrayMuscle ? 0.42 : 0.2;
            mat.needsUpdate = true;
          }
        }
      }
    });

    return true;
  }
}

export interface CaliperMeasurement {
  count: 0 | 1 | 2;
  distMm: number;
  distCun: number;
  fromLabel: string;
  toLabel: string;
}

export interface CutOrganHit {
  id: string;
  name: string;
  system: string;
  isExtra: boolean;
  distFromPlane: number;
}

function makeCaliperLabel(text: string): T.Sprite {
  const cv = document.createElement('canvas');
  cv.width = 360;
  cv.height = 84;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = 'rgba(5, 10, 20, 0.90)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 10, cv.width - 12, cv.height - 20, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cv.width / 2, cv.height / 2 + 1);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sp.scale.set(0.18, 0.042, 1);
  sp.renderOrder = 65;
  return sp;
}

function disposeObjectTree(root: T.Object3D): void {
  root.traverse((obj: any) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mt of mats) {
        if (mt?.map && typeof mt.map.dispose === 'function') mt.map.dispose();
        if (mt?.bumpMap && typeof mt.bumpMap.dispose === 'function') mt.bumpMap.dispose();
        if (mt?.normalMap && typeof mt.normalMap.dispose === 'function') mt.normalMap.dispose();
        if (mt && typeof mt.dispose === 'function') mt.dispose();
      }
    }
  });
}

export class R2OverlayEngine {
  acuGroup = new T.Group();
  internalMeridianGroup = new T.Group();
  bcunGroup = new T.Group();
  extraGroup = new T.Group();
  lymphGroup = new T.Group();
  endoGroup = new T.Group();
  connGroup = new T.Group();
  nerveGroup = new T.Group();
  specialGroup = new T.Group();
  bonePinGroup = new T.Group();
  boneAttachGroup = new T.Group();
  liveBloodGroup = new T.Group();
  customPinGroup = new T.Group();
  needleGroup = new T.Group();
  caliperGroup = new T.Group();

  registeredMeshes: T.Object3D[] = [];
  extraHitTargets: T.Object3D[] = [];
  nerveHitTargets: T.Mesh[] = [];
  extraMeshById = new Map<string, T.Object3D>();
  extraCatalog: ExtraAnatMeta[] = [];
  tubeMats: T.MeshStandardMaterial[] = [];
  qiFlows: Array<{ curve: T.CatmullRomCurve3; bead: T.Mesh; offset: number }> = [];
  internalQiFlows: Array<{ curve: T.CatmullRomCurve3; bead: T.Mesh; offset: number }> = [];
  bloodParticles: BloodFlowParticle[] = [];

  private anchors: RegionalAnchors | null = null;
  private lastAnchorKey = '';
  private lastAcuKey = '';
  private lastInternalKey = '';
  private lastBloodKey = '';
  private lastAttachKey = '';
  private lastCustomPinsKey = '';
  private lastPinKey = '';
  private lastNeedleKey = '';
  private lastFocusKey = '';
  private lastFocusExtraId = '';
  private lastIsoExtraId = '';
  private lastExtraVisKey = '';
  private lastExplode = -1;
  private extraCatalogSent = false;
  private zLoadedSex: string | null = null;
  private zLoading = false;
  private activeRegionIdx = -1;
  private lastExternalRegionIdx = -2;
  private currentRegions: PartColorRegion[] = [];
  private currentRegionBox: T.Box3 | null = null;
  private currentRegionPartName = '';
  private currentRegionCategory = '局部解剖分区';
  private regionOverlayMeshes: T.Mesh[] = [];
  private boneQuizMode = false;
  private quizTargetName = '';
  private lastIsolateBone: T.Object3D | null = null;
  private flyCamPos: T.Vector3 | null = null;
  private flyCamTarget: T.Vector3 | null = null;
  private highlightMesh: T.Mesh | null = null;
  private lastPulse = 0;
  private avgRafMs = 16;
  private lastRafMs = 16;
  private isSoftwareGl = false;
  private isUserOrbiting = false;
  private solvedAcuCache = new Map<string, { position: T.Vector3; normal: T.Vector3 }>();
  private acuInstMesh: T.InstancedMesh | null = null;
  private acuTubeGroup = new T.Group();
  private lastAcuTubeKey = '';
  private acuInstanceMeta: Array<{ acupoint: any; pos: T.Vector3; normal: T.Vector3; side: 1 | -1 }> = [];

  reportFramePacing(rafDeltaMs: number, softwareGl: boolean) {
    this.isSoftwareGl = softwareGl;
    const clamped = Math.min(2000, Math.max(4, rafDeltaMs));
    this.lastRafMs = clamped;
    this.avgRafMs = this.avgRafMs * 0.7 + clamped * 0.3;
  }

  private caliperPts: Array<{ pos: T.Vector3; label: string }> = [];
  private lastCaliperClear = 0;

  private tapCb: ((pt: any) => void) | null = null;
  private extraCb: ((info: any) => void) | null = null;
  private customPinCb: ((pin: SpatialPin3D) => void) | null = null;
  private latestState: any = null;
  private latestPickers: any[] = [];
  private layerBlender = new LayerBlendingManager();

  private handles: R2SceneHandles;

  constructor(handles: R2SceneHandles) {
    this.handles = handles;
    this.acuGroup.name = 'r2_acupoint_group';
    this.acuTubeGroup.name = 'r2_acupoint_tube_group';
    this.acuGroup.add(this.acuTubeGroup);
    this.internalMeridianGroup.name = 'r2_internal_meridian_group';
    this.bcunGroup.name = 'r2_bcun_group';
    this.needleGroup.name = 'r2_needle_group';
    this.extraGroup.name = 'r2_extra_anatomy_group';
    this.lymphGroup.name = 'r2_lymph_group';
    this.endoGroup.name = 'r2_endo_group';
    this.connGroup.name = 'r2_conn_group';
    this.nerveGroup.name = 'r2_nerve_group';
    this.specialGroup.name = 'r2_special_group';
    this.bonePinGroup.name = 'r2_bone_pin_group';
    this.boneAttachGroup.name = 'r2_bone_attach_group';
    this.liveBloodGroup.name = 'r2_live_blood_group';
    this.customPinGroup.name = 'r2_custom_pin_group';
    this.caliperGroup.name = 'r2_caliper_group';

    this.extraGroup.add(
      this.lymphGroup,
      this.endoGroup,
      this.connGroup,
      this.nerveGroup,
      this.specialGroup
    );
    handles.scene.add(
      this.acuGroup,
      this.internalMeridianGroup,
      this.bcunGroup,
      this.needleGroup,
      this.extraGroup,
      this.bonePinGroup,
      this.boneAttachGroup,
      this.liveBloodGroup,
      this.customPinGroup,
      this.caliperGroup
    );
    handles.renderer.domElement.style.touchAction = 'none';
    if (handles.controls?.addEventListener) {
      handles.controls.addEventListener('start', () => {
        this.isUserOrbiting = true;
      });
      handles.controls.addEventListener('end', () => {
        this.isUserOrbiting = false;
      });
    }
  }

  private isTrulyVisible(o: T.Object3D | null): boolean {
    let c: T.Object3D | null = o;
    while (c) {
      if (!c.visible) return false;
      c = c.parent;
    }
    return true;
  }

  private isPointClipped(pt: T.Vector3): boolean {
    for (const pl of this.handles.clippingPlanes) {
      if (pl.distanceToPoint(pt) < -0.0005) return true;
    }
    return false;
  }

  public pickExtraSurfacePoint(tr: T.Raycaster): { point: T.Vector3; normal: T.Vector3; distance: number; label: string } | null {
    if (!this.extraGroup.visible || !this.extraGroup.children.length) return null;
    const hs = tr.intersectObjects(this.extraGroup.children, true);
    for (const h of hs) {
      if (!this.isTrulyVisible(h.object) || this.isPointClipped(h.point)) continue;
      let cur: any = h.object;
      let label = '解剖结构';
      while (cur && cur !== this.extraGroup) {
        if (cur.userData?.extraInfo?.name) {
          label = String(cur.userData.extraInfo.name).split(' · ')[0];
          break;
        }
        cur = cur.parent;
      }
      const nrm = h.face?.normal
        ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize()
        : new T.Vector3(0, 0, 1);
      return { point: h.point.clone(), normal: nrm, distance: h.distance, label };
    }
    return null;
  }

  public scanCutExtraOrgans(activePlanes: T.Plane[]): CutOrganHit[] {
    if (!activePlanes.length || !this.extraGroup.visible) return [];
    const hits: CutOrganHit[] = [];
    const seen = new Set<string>();
    const tmpBox = new T.Box3();
    const tmpCenter = new T.Vector3();
    this.extraMeshById.forEach((mesh, id) => {
      if (!this.isTrulyVisible(mesh)) return;
      const info = mesh.userData?.extraInfo;
      if (!info?.name) return;
      tmpBox.setFromObject(mesh);
      if (tmpBox.isEmpty()) return;
      let bestDist = Infinity;
      for (const pl of activePlanes) {
        if (pl.intersectsBox(tmpBox)) {
          tmpBox.getCenter(tmpCenter);
          bestDist = Math.min(bestDist, Math.abs(pl.distanceToPoint(tmpCenter)));
        }
      }
      if (bestDist < Infinity) {
        const cleanName = String(info.name).split(' · ')[0];
        if (!seen.has(cleanName)) {
          seen.add(cleanName);
          hits.push({
            id,
            name: String(info.name),
            system: String(info.system || '精细解剖'),
            isExtra: true,
            distFromPlane: bestDist,
          });
        }
      }
    });
    return hits.sort((a, b) => a.distFromPlane - b.distFromPlane);
  }

  public clearCaliper(onUpdate?: (m: CaliperMeasurement) => void): void {
    disposeObjectTree(this.caliperGroup);
    this.caliperGroup.clear();
    this.caliperPts = [];
    onUpdate?.({ count: 0, distMm: 0, distCun: 0, fromLabel: '', toLabel: '' });
  }

  public addCaliperPoint(pos: T.Vector3, label: string, onUpdate?: (m: CaliperMeasurement) => void): void {
    if (this.caliperPts.length >= 2) {
      disposeObjectTree(this.caliperGroup);
      this.caliperGroup.clear();
      this.caliperPts = [];
    }
    this.caliperPts.push({ pos: pos.clone(), label: label || '体表点' });

    const pinGeo = new T.SphereGeometry(0.0065, 16, 16);
    const pinMat = new T.MeshBasicMaterial({
      color: this.caliperPts.length === 1 ? 0x38bdf8 : 0x10b981,
      depthTest: false,
    });
    const pin = new T.Mesh(pinGeo, pinMat);
    pin.position.copy(pos);
    pin.renderOrder = 60;
    this.caliperGroup.add(pin);

    const ring = new T.Mesh(
      new T.TorusGeometry(0.011, 0.0014, 8, 24),
      new T.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9, depthTest: false })
    );
    ring.position.copy(pos);
    ring.renderOrder = 59;
    this.caliperGroup.add(ring);

    if (this.caliperPts.length === 1) {
      onUpdate?.({
        count: 1,
        distMm: 0,
        distCun: 0,
        fromLabel: this.caliperPts[0].label,
        toLabel: '',
      });
      return;
    }

    const p0 = this.caliperPts[0].pos;
    const p1 = this.caliperPts[1].pos;
    const distM = p0.distanceTo(p1);
    const distMm = Math.round(distM * 10000) / 10;
    const distCun = Math.round((distMm / 25) * 100) / 100;

    const dir = p1.clone().sub(p0);
    const len = Math.max(0.0001, dir.length());
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const rod = new T.Mesh(
      new T.CylinderGeometry(0.0018, 0.0018, len, 10),
      new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.94, depthTest: false })
    );
    rod.position.copy(mid);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    rod.renderOrder = 58;
    this.caliperGroup.add(rod);

    const sp = makeCaliperLabel(`${distMm.toFixed(1)} mm (${distCun.toFixed(2)}寸)`);
    sp.position.copy(mid).add(new T.Vector3(0, 0.028, 0.02));
    this.caliperGroup.add(sp);

    onUpdate?.({
      count: 2,
      distMm,
      distCun,
      fromLabel: this.caliperPts[0].label,
      toLabel: this.caliperPts[1].label,
    });
  }

  /**
   * Unified depth-sorted tap picker called directly from scene.tsx so base atlas meshes
   * and Z-Anatomy structures NEVER double-popup or pierce through foreground organs,
   * and clipped-out regions are strictly ignored.
   */
  public handleUnifiedTap(
    ev: PointerEvent,
    tr: T.Raycaster,
    baseHitDist: number,
    hasBaseHit: boolean,
    muscleXray = false
  ): boolean {
    const dom = this.handles.renderer.domElement;
    try {
      const r = dom.getBoundingClientRect();

      // 0. Custom 3D Spatial Text Pins
      if (this.customPinGroup.visible && this.customPinGroup.children.length) {
        const hs = tr.intersectObjects(this.customPinGroup.children, true);
        const hPin = hs.find((h) => h.object?.userData?.customPin);
        if (hPin) {
          this.customPinCb?.(hPin.object.userData.customPin);
          return true;
        }
      }

      // 1. Isolated Part Multi-Color Regional Surface Picking (tap directly on any colored surface zone!)
      if (this.bonePinGroup.visible && this.regionOverlayMeshes.length > 0 && this.currentRegionBox && this.currentRegions.length > 0) {
        // Check muscle origin/insertion patches first if active & hit closely
        if (this.boneAttachGroup.visible && this.boneAttachGroup.children.length) {
          const ahs = tr.intersectObjects(this.boneAttachGroup.children, true);
          const ah = ahs.find((h) => h.object?.userData?.attachInfo && !this.isPointClipped(h.point));
          if (ah) {
            ev.stopPropagation();
            this.extraCb?.(ah.object.userData.attachInfo);
            return true;
          }
        }
        const rhs = tr.intersectObjects(this.regionOverlayMeshes, false);
        const rh = rhs.find((h) => !this.isPointClipped(h.point));
        if (rh) {
          ev.stopPropagation();
          const { idx } = this.computeRegionAtWorldPos(rh.point, this.currentRegionBox, this.currentRegions);
          this.selectRegionByIndex(idx);
          return true;
        }
      }

      // 1b. Isolated Bone 3D Muscle Origin (Red) / Insertion (Blue) Surface Patches
      if (this.boneAttachGroup.visible && this.boneAttachGroup.children.length) {
        const ahs = tr.intersectObjects(this.boneAttachGroup.children, true);
        const ah = ahs.find((h) => h.object?.userData?.attachInfo && !this.isPointClipped(h.point));
        if (ah) {
          ev.stopPropagation();
          this.extraCb?.(ah.object.userData.attachInfo);
          return true;
        }
      }

      // 2. 3D Acupoints (single InstancedMesh raycast + fast 24px screen-space proximity over flat metadata array)
      if (this.acuGroup.visible && this.acuInstMesh && this.acuInstanceMeta.length > 0) {
        const hs = tr.intersectObject(this.acuInstMesh, false);
        const ha = hs.find(
          (h) =>
            typeof h.instanceId === 'number' &&
            h.instanceId < this.acuInstanceMeta.length &&
            !this.isPointClipped(h.point)
        );
        if (ha && typeof ha.instanceId === 'number') {
          this.tapCb?.(this.acuInstanceMeta[ha.instanceId].acupoint);
          return true;
        }
        const proj = new T.Vector3();
        let bestAcu: any = null;
        let bestAcuDist = 24;
        for (let i = 0; i < this.acuInstanceMeta.length; i++) {
          const item = this.acuInstanceMeta[i];
          if (this.isPointClipped(item.pos)) continue;
          proj.copy(item.pos).project(this.handles.camera);
          if (proj.z > 1 || proj.z < -1) continue;
          const sx = r.left + (proj.x * 0.5 + 0.5) * r.width;
          const sy = r.top + (-proj.y * 0.5 + 0.5) * r.height;
          const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
          if (dist < bestAcuDist) {
            bestAcuDist = dist;
            bestAcu = item.acupoint;
          }
        }
        if (bestAcu) {
          this.tapCb?.(bestAcu);
          return true;
        }
      }

      // 3. Z-Anatomy Nerves / Ligaments / Lymphatics / Inner Ear / Endocrine / Fine Structures
      if (this.extraGroup.visible && this.extraGroup.children.length) {
        const hs = tr.intersectObjects(this.extraGroup.children, true);
        let bestInfo: any = null;
        let bestEff = Infinity;
        for (const h of hs) {
          if (!this.isTrulyVisible(h.object) || this.isPointClipped(h.point)) continue;
          let cur: any = h.object;
          let info: any = null;
          while (cur && cur !== this.extraGroup) {
            if (cur.userData?.extraInfo) {
              info = cur.userData.extraInfo;
              break;
            }
            cur = cur.parent;
          }
          if (!info) continue;
          const eff = h.distance;
          if (eff < bestEff) {
            bestEff = eff;
            bestInfo = info;
          }
        }
        if (bestInfo && (!hasBaseHit || bestEff <= baseHitDist + 0.006)) {
          this.extraCb?.(bestInfo);
          return true;
        }
      }

      // 4. Blank tap in isolate mode (only when no base part or extra part was hit)
      if (!hasBaseHit && (this.latestState?.isolate || this.latestState?.isolatedExtraId)) {
        this.clearActiveBonePin();
        (this.latestState as any).onBlankTapInIsolate?.();
        return true;
      }

      return false;
    } catch (err) {
      console.warn('[R2OverlayEngine tap]', err);
      return false;
    } finally {
      if (this.handles?.controls) this.handles.controls.enabled = true;
    }
  }

  public dispose(): void {
    const groups: T.Object3D[] = [
      this.acuGroup,
      this.internalMeridianGroup,
      this.bcunGroup,
      this.needleGroup,
      this.extraGroup,
      this.bonePinGroup,
      this.boneAttachGroup,
      this.liveBloodGroup,
      this.customPinGroup,
      this.caliperGroup,
    ];
    for (const g of groups) {
      disposeObjectTree(g);
      g.clear();
      this.handles.scene.remove(g);
    }
    if (this.highlightMesh) {
      disposeObjectTree(this.highlightMesh);
      this.handles.scene.remove(this.highlightMesh);
      this.highlightMesh = null;
    }
    this.regionOverlayMeshes = [];
    this.currentRegions = [];
    this.currentRegionBox = null;
    this.registeredMeshes = [];
    this.extraHitTargets = [];
    this.nerveHitTargets = [];
    this.extraMeshById.clear();
    this.extraCatalog = [];
    this.tubeMats = [];
    this.qiFlows = [];
    this.internalQiFlows = [];
    this.bloodParticles = [];
    this.caliperPts = [];
  }

  private computeRegionAtWorldPos(
    worldPos: T.Vector3,
    box: T.Box3,
    regions: PartColorRegion[]
  ): { idx: number; margin: number } {
    const szX = Math.max(1e-4, box.max.x - box.min.x);
    const szY = Math.max(1e-4, box.max.y - box.min.y);
    const szZ = Math.max(1e-4, box.max.z - box.min.z);
    const nx = (worldPos.x - box.min.x) / szX - 0.5;
    const ny = (worldPos.y - box.min.y) / szY;
    const nz = (worldPos.z - box.min.z) / szZ - 0.5;

    let bestIdx = 0;
    let bestD2 = Infinity;
    let secondD2 = Infinity;
    for (let k = 0; k < regions.length; k++) {
      const r = regions[k];
      const wx = r.weight ? r.weight[0] : 1.0;
      const wy = r.weight ? r.weight[1] : 1.0;
      const wz = r.weight ? r.weight[2] : 1.0;
      const effNx = r.symX ? Math.abs(nx) : nx;
      const effRelX = r.symX ? Math.abs(r.rel[0]) : r.rel[0];
      const dx = (effNx - effRelX) * wx;
      const dy = (ny - r.rel[1]) * wy;
      const dz = (nz - r.rel[2]) * wz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        secondD2 = bestD2;
        bestD2 = d2;
        bestIdx = k;
      } else if (d2 < secondD2) {
        secondD2 = d2;
      }
    }
    const d1 = Math.sqrt(bestD2);
    const d2 = Math.sqrt(secondD2);
    const margin = d2 > 1e-4 ? (d2 - d1) / d2 : 1.0;
    return { idx: bestIdx, margin };
  }

  private applyRegionHighlight(highlightIdx: number): void {
    this.activeRegionIdx = highlightIdx;
    for (const mesh of this.regionOverlayMeshes) {
      const vReg: Uint8Array | undefined = mesh.userData?.vertexRegions;
      const baseCols: Float32Array | undefined = mesh.userData?.baseColors;
      const colAttr = mesh.geometry?.getAttribute?.('color') as T.BufferAttribute | undefined;
      if (!vReg || !baseCols || !colAttr) continue;
      const arr = colAttr.array as Float32Array;
      const n = vReg.length;
      if (highlightIdx < 0) {
        arr.set(baseCols);
      } else {
        for (let i = 0; i < n; i++) {
          const i3 = i * 3;
          const r = baseCols[i3];
          const g = baseCols[i3 + 1];
          const b = baseCols[i3 + 2];
          if (vReg[i] === highlightIdx) {
            arr[i3] = Math.min(1, r * 1.18 + 0.06);
            arr[i3 + 1] = Math.min(1, g * 1.18 + 0.06);
            arr[i3 + 2] = Math.min(1, b * 1.18 + 0.06);
          } else {
            // Softly mute non-selected regions so active anatomical color zone pops cleanly
            arr[i3] = r * 0.44 + 0.14;
            arr[i3 + 1] = g * 0.44 + 0.16;
            arr[i3 + 2] = b * 0.44 + 0.19;
          }
        }
      }
      colAttr.needsUpdate = true;
    }
  }

  private clearActiveBonePin(): void {
    if (this.activeRegionIdx !== -1) {
      this.applyRegionHighlight(-1);
      this.latestState?.onActiveRegionChange?.(-1);
    }
  }

  private selectRegionByIndex(idx: number): void {
    if (idx < 0 || idx >= this.currentRegions.length) {
      this.clearActiveBonePin();
      return;
    }
    const region = this.currentRegions[idx];
    this.applyRegionHighlight(idx);
    this.latestState?.onActiveRegionChange?.(idx);
    const hexStr = `#${region.color.toString(16).padStart(6, '0')}`;

    if (this.boneQuizMode && this.quizTargetName) {
      const hit = region.name === this.quizTargetName;
      this.extraCb?.({
        name: region.name,
        en: '',
        regionColor: hexStr,
        regionIndex: idx,
        system: hit ? '测验正确 ✓' : `测验提示 · 请点选【${this.quizTargetName}】`,
        desc: region.desc,
        clinical: hit ? '色块分区辨认精准！即将自动切换下一题。' : '请直接在 3D 模型的彩色分区表面点选目标解剖区。',
        isQuizHit: hit,
      });
    } else {
      this.extraCb?.({
        name: region.name,
        en: '',
        regionColor: hexStr,
        regionIndex: idx,
        system: `${this.currentRegionPartName} · ${this.currentRegionCategory}`,
        desc: region.desc,
        clinical: '局部不同色解剖分区：不同颜色代表不同解剖亚区，点击任意色块或下方图例可联动高亮精查。',
      });
    }
  }

  registerAnatomicalMesh(obj: T.Object3D, systemKey: string, bodyCenter: T.Vector3, meta?: any): void {
    if (!obj) return;
    obj.userData = obj.userData || {};
    obj.userData.systemKey = systemKey;
    if (meta) Object.assign(obj.userData, meta);
    const originPos = obj.position.clone();
    obj.userData.originPos = originPos;
    const worldCenter = new T.Vector3();
    try {
      const box = new T.Box3().setFromObject(obj);
      if (!box.isEmpty()) box.getCenter(worldCenter);
      else worldCenter.copy(originPos);
    } catch {
      worldCenter.copy(originPos);
    }
    const dir = worldCenter.clone().sub(bodyCenter);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    else dir.normalize();
    obj.userData.explodeDir = dir;
    if (!this.registeredMeshes.includes(obj)) this.registeredMeshes.push(obj);
  }

  private buildEndocrineAndFallback(anchors: RegionalAnchors, sex: 'male' | 'female', atlas?: any): void {
    this.endoGroup.clear();
    this.lymphGroup.clear();
    this.connGroup.clear();
    this.nerveGroup.clear();
    this.specialGroup.clear();
    this.registeredMeshes = [];
    this.extraHitTargets = [];
    this.nerveHitTargets = [];
    this.extraMeshById.clear();
    this.extraCatalog = [];
    this.extraCatalogSent = false;
    this.lastExtraVisKey = '';

    const clips = this.handles.clippingPlanes;
    const c = anchors.torso.getCenter(new T.Vector3());
    const minY = anchors.body.min.y;
    const spanY = Math.max(0.5, anchors.body.max.y - minY);
    const tsz = anchors.torso.getSize(new T.Vector3());

    // Check which real endocrine meshes BodyParts3D already supplies so we never spawn duplicate procedural placeholders
    const parts: any[] = Array.isArray(atlas?.parts) ? atlas.parts : [];
    const hasPituitary = parts.some((pt) => /pituitary|hypophysis/i.test(String(pt?.name || '')));
    const hasPineal = parts.some((pt) => /\bpineal\b/i.test(String(pt?.name || '')));
    const hasAdrenal = parts.some(
      (pt) => pt?.system === 'endocrine' && /\b(adrenal|suprarenal)\b/i.test(String(pt?.name || ''))
    );

    let endoSeq = 0;
    const addEndo = (geo: T.BufferGeometry, color: number, p: T.Vector3, info: any) => {
      const id = `r2_endo_${++endoSeq}`;
      const m = new T.Mesh(
        geo,
        new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.45, clippingPlanes: clips, side: T.DoubleSide })
      );
      m.position.copy(p);
      const fullInfo = { ...info, id, canIsolate: true, sysKey: 'endocrine' };
      m.userData = { id, extraInfo: fullInfo, baseOpacity: 1.0, baseTransparent: false };
      this.endoGroup.add(m);
      this.extraMeshById.set(id, m);
      this.registerAnatomicalMesh(m, 'endocrine', c, fullInfo);
    };

    const hC = anchors.head.getCenter(new T.Vector3());
    if (!hasPituitary) {
      addEndo(new T.SphereGeometry(0.0042, 14, 14), 0xf43f5e, new T.Vector3(hC.x, hC.y + 0.004, hC.z + 0.012), {
        name: '脑垂体 · Pituitary Gland',
        system: '内分泌系统',
        desc: '位于蝶骨蝶鞍垂体窝内，分泌生长激素、促甲状腺素与促性腺激素，为人体的内分泌中枢。',
      });
    }
    if (!hasPineal) {
      addEndo(new T.SphereGeometry(0.0032, 12, 12), 0xfb7185, new T.Vector3(hC.x, hC.y + 0.016, hC.z - 0.018), {
        name: '松果体 · Pineal Gland',
        system: '内分泌系统',
        desc: '位于背侧丘脑后上方，分泌褪黑素调控昼夜节律与睡眠-觉醒周期。',
      });
    }
    if (!hasAdrenal) {
      for (const sgn of [-1, 1]) {
        const side = sgn > 0 ? '左' : '右';
        const kBox = sgn > 0 ? anchors.kidneyLBox : anchors.kidneyRBox;
        const pos =
          kBox && !kBox.isEmpty()
            ? new T.Vector3(
                (kBox.min.x + kBox.max.x) * 0.5 - sgn * 0.008,
                kBox.max.y + 0.005,
                (kBox.min.z + kBox.max.z) * 0.5
              )
            : new T.Vector3(c.x + sgn * (tsz.x * 0.20), minY + spanY * 0.67, anchors.spineZ + 0.05);
        addEndo(new T.ConeGeometry(0.0075, 0.012, 12), 0xf97316, pos, {
          name: `${side}侧肾上腺 · Adrenal Gland`,
          system: '内分泌系统',
          desc: '坐落于肾脏上极，皮质分泌皮质醇与醛固酮，髓质分泌肾上腺素，主导应激与血压调节。',
        });
      }
    }

    // Build light procedural lymphatic fallback (replaced automatically if Z-Anatomy lymph loads >= 25 meshes)
    const lymph = buildFullLymphaticSystem(anchors.torso, sex);
    lymph.group.traverse((o: any) => {
      if (o?.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of mats) {
          mt.clippingPlanes = clips;
          mt.depthTest = true;
          mt.depthWrite = true;
        }
        const eid = o.userData?.extraInfo?.id || o.userData?.id;
        const isHitbox = String(o.name || '').toLowerCase().includes('hitbox');
        if (eid && !isHitbox) {
          o.userData.id = eid;
          if (o.userData.extraInfo) o.userData.extraInfo.canIsolate = true;
          this.extraMeshById.set(eid, o);
        }
        if (!isHitbox) {
          this.registerAnatomicalMesh(o, 'lymphatic', c, o.userData?.extraInfo);
        }
      }
    });
    this.lymphGroup.add(lymph.group);
    this.extraHitTargets.push(...lymph.hitTargets);
    this.extraCatalog.push(...lymph.metas);
  }

  /**
   * Builds high-accuracy anatomically anchored 3D structures that are absent from both
   * BodyParts3D and Z-Anatomy Startup.blend: Thoracic duct, Cisterna chyli, Right lymphatic duct,
   * Bilateral Phrenic nerves (C3-C5 -> diaphragm), and Bilateral Recurrent laryngeal nerves.
   */
  private buildKeySupplementalConduits(anchors: RegionalAnchors): void {
    const clips = this.handles.clippingPlanes;
    const tCenter = anchors.osteoCore.getCenter(new T.Vector3());
    const spineFrontZ = anchors.spineZ + 0.048;
    const trachC = !anchors.tracheaBox.isEmpty()
      ? anchors.tracheaBox.getCenter(new T.Vector3())
      : new T.Vector3(0, 1.418, -0.006);
    const trachTopY = !anchors.tracheaBox.isEmpty() ? anchors.tracheaBox.max.y : 1.474;
    const archC = !anchors.aorticArchBox.isEmpty()
      ? anchors.aorticArchBox.getCenter(new T.Vector3())
      : new T.Vector3(0.014, 1.378, -0.006);
    const archMinY = !anchors.aorticArchBox.isEmpty() ? anchors.aorticArchBox.min.y : 1.360;
    const heartC = !anchors.heartBox.isEmpty()
      ? anchors.heartBox.getCenter(new T.Vector3())
      : new T.Vector3(0.018, 1.305, 0.025);
    const diaphTopY = !anchors.diaphragmBox.isEmpty() ? anchors.diaphragmBox.max.y : 1.271;
    const kidL = !anchors.kidneyLBox.isEmpty()
      ? anchors.kidneyLBox.getCenter(new T.Vector3())
      : new T.Vector3(0.062, 1.116, -0.020);

    const addSupp = (
      id: string,
      geo: T.BufferGeometry,
      mat: T.MeshPhysicalMaterial,
      targetGroup: T.Group,
      sysKey: 'lymphatic' | 'nerves',
      info: { name: string; en: string; system: string; desc: string }
    ) => {
      const m = new T.Mesh(geo, mat);
      m.name = id;
      m.renderOrder = sysKey === 'nerves' ? 5 : 4;
      const fullInfo = { ...info, id, sysKey, sub: '', canIsolate: true };
      m.userData = {
        id,
        r2Extra: true,
        system: sysKey,
        systemKey: sysKey,
        enName: info.en,
        name: info.name,
        extraInfo: fullInfo,
        baseOpacity: mat.opacity ?? 1.0,
        baseTransparent: mat.transparent ?? false,
      };
      targetGroup.add(m);
      this.extraMeshById.set(id, m);
      this.registerAnatomicalMesh(m, sysKey, tCenter, fullInfo);
      this.extraHitTargets.push(m);
      if (sysKey === 'nerves') this.nerveHitTargets.push(m);
      if (!this.extraCatalog.some((e) => e.id === id)) {
        this.extraCatalog.push({ ...fullInfo, region: '' } as any);
      }
    };

    const lymphMat = () =>
      new T.MeshPhysicalMaterial({
        color: new T.Color('#2dd4bf'),
        emissive: new T.Color('#059669'),
        emissiveIntensity: 0.24,
        roughness: 0.30,
        metalness: 0.05,
        clearcoat: 0.58,
        side: T.DoubleSide,
        clippingPlanes: clips,
        clipShadows: true,
      });

    const nerveMat = () =>
      new T.MeshPhysicalMaterial({
        color: new T.Color('#fde047'),
        emissive: new T.Color('#b45309'),
        emissiveIntensity: 0.26,
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.45,
        side: T.DoubleSide,
        clippingPlanes: clips,
        clipShadows: true,
      });

    // 1. Cisterna chyli (乳糜池, L1-L2 anterior vertebral body)
    const chyliPos = new T.Vector3(-0.004, kidL.y + 0.012, spineFrontZ + 0.008);
    const chyliGeo = new T.SphereGeometry(0.0085, 16, 12);
    chyliGeo.scale(0.85, 2.2, 0.78);
    chyliGeo.translate(chyliPos.x, chyliPos.y, chyliPos.z);
    addSupp('z_lymphatic_cisterna_chyli', chyliGeo, lymphMat(), this.lymphGroup, 'lymphatic', {
      name: '乳糜池 · Cisterna chyli',
      en: 'Cisterna chyli',
      system: '淋巴系统',
      desc: '标准术语：Cisterna chyli (TA2-5148)。位于第1–2腰椎体前方、腹主动脉右后方的囊状膨大，汇集左右腰干与肠干淋巴液并向上延续为胸导管。',
    });

    // 2. Thoracic duct (胸导管, L1 -> aortic hiatus T12 -> crosses midline at T5 -> arches to left venous angle)
    const tdCurve = new T.CatmullRomCurve3([
      chyliPos.clone().add(new T.Vector3(0, 0.016, 0)),
      new T.Vector3(-0.006, diaphTopY - 0.055, spineFrontZ + 0.004),
      new T.Vector3(-0.008, heartC.y - 0.02, spineFrontZ - 0.002),
      new T.Vector3(0.006, heartC.y + 0.04, spineFrontZ + 0.002),
      new T.Vector3(0.016, archC.y + 0.025, trachC.z - 0.014),
      new T.Vector3(0.032, trachTopY - 0.025, trachC.z + 0.002),
      new T.Vector3(0.038, trachTopY - 0.052, trachC.z + 0.018),
    ]);
    addSupp('z_lymphatic_thoracic_duct', new T.TubeGeometry(tdCurve, 44, 0.0024, 10, false), lymphMat(), this.lymphGroup, 'lymphatic', {
      name: '胸导管 · Thoracic duct',
      en: 'Thoracic duct',
      system: '淋巴系统',
      desc: '标准术语：Ductus thoracicus (TA2-5147)。人体最粗大的淋巴主干，起自L1–L2前方乳糜池，经膈肌主动脉裂孔入胸腔，在T5平面斜向左行最终注入左静脉角，收集全身约3/4淋巴液。',
    });

    // 3. Right lymphatic duct (右淋巴导管, drains right head/neck, upper limb & right hemithorax to right venous angle)
    const rldCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.042, trachTopY - 0.018, trachC.z + 0.006),
      new T.Vector3(-0.034, trachTopY - 0.038, trachC.z + 0.014),
      new T.Vector3(-0.028, trachTopY - 0.052, trachC.z + 0.018),
    ]);
    addSupp('z_lymphatic_right_duct', new T.TubeGeometry(rldCurve, 16, 0.0020, 8, false), lymphMat(), this.lymphGroup, 'lymphatic', {
      name: '右淋巴导管 · Right lymphatic duct',
      en: 'Right lymphatic duct',
      system: '淋巴系统',
      desc: '标准术语：Ductus lymphaticus dexter (TA2-5143)。短干长约1–1.5cm，由右颈干、右锁骨下干和右支气管纵隔干汇合而成，注入右静脉角。',
    });

    // 4. Bilateral Phrenic nerves (左/右膈神经, C3-C5 -> anterior scalene -> lateral pericardium -> diaphragm domes)
    for (const sgn of [1, -1] as const) {
      const sideZh = sgn > 0 ? '左' : '右';
      const sideEn = sgn > 0 ? 'Left' : 'Right';
      const id = sgn > 0 ? 'z_nerves_left_phrenic' : 'z_nerves_right_phrenic';
      const phCurve = new T.CatmullRomCurve3([
        new T.Vector3(sgn * 0.036, trachTopY + 0.040, spineFrontZ + 0.006),
        new T.Vector3(sgn * 0.034, trachTopY - 0.005, trachC.z + 0.012),
        new T.Vector3(sgn * 0.032, archC.y + 0.015, trachC.z + 0.018),
        new T.Vector3(sgn > 0 ? heartC.x + 0.055 : heartC.x - 0.056, heartC.y + 0.015, heartC.z + 0.006),
        new T.Vector3(sgn > 0 ? heartC.x + 0.062 : heartC.x - 0.052, diaphTopY - 0.012, heartC.z + 0.008),
      ]);
      addSupp(id, new T.TubeGeometry(phCurve, 36, 0.0017, 8, false), nerveMat(), this.nerveGroup, 'nerves', {
        name: `${sideZh}膈神经 · ${sideEn} phrenic nerve`,
        en: `${sideEn} phrenic nerve`,
        system: '周围神经与脑神经',
        desc: `标准术语：Nervus phrenicus (TA2-6406)。起自颈丛 C3–C5 前支（“C3, 4, 5 keeps the diaphragm alive”），沿前斜角肌表面下降入纵隔贴心包两侧下行支配膈肌运动与胸膜/心包感觉。`,
      });
    }

    // 5. Bilateral Recurrent laryngeal nerves (左/右喉返神经)
    const lrlCurve = new T.CatmullRomCurve3([
      new T.Vector3(0.026, archC.y + 0.032, archC.z + 0.012),
      new T.Vector3(0.024, archMinY - 0.004, archC.z + 0.002),
      new T.Vector3(0.015, archMinY - 0.003, archC.z - 0.012),
      new T.Vector3(0.011, trachC.y + 0.015, trachC.z - 0.010),
      new T.Vector3(0.011, trachTopY + 0.006, trachC.z - 0.006),
    ]);
    addSupp('z_nerves_left_recurrent_laryngeal', new T.TubeGeometry(lrlCurve, 32, 0.0014, 8, false), nerveMat(), this.nerveGroup, 'nerves', {
      name: '左喉返神经 · Left recurrent laryngeal nerve',
      en: 'Left recurrent laryngeal nerve',
      system: '周围神经与脑神经',
      desc: '标准术语：Nervus laryngeus recurrens sinister (TA2-6323)。发自左迷走神经，于主动脉弓下方绕行后沿气管食管沟上行入喉，支配除环甲肌外的全部喉肌。',
    });

    const rrlCurve = new T.CatmullRomCurve3([
      new T.Vector3(-0.028, trachTopY - 0.036, trachC.z + 0.012),
      new T.Vector3(-0.028, trachTopY - 0.056, trachC.z + 0.002),
      new T.Vector3(-0.018, trachTopY - 0.052, trachC.z - 0.010),
      new T.Vector3(-0.011, trachTopY - 0.020, trachC.z - 0.009),
      new T.Vector3(-0.011, trachTopY + 0.006, trachC.z - 0.006),
    ]);
    addSupp('z_nerves_right_recurrent_laryngeal', new T.TubeGeometry(rrlCurve, 28, 0.0014, 8, false), nerveMat(), this.nerveGroup, 'nerves', {
      name: '右喉返神经 · Right recurrent laryngeal nerve',
      en: 'Right recurrent laryngeal nerve',
      system: '周围神经与脑神经',
      desc: '标准术语：Nervus laryngeus recurrens dexter (TA2-6323)。发自右迷走神经，绕右锁骨下动脉后沿右侧气管食管沟上行入喉，甲状腺手术及人迎/水突区针刺需严防损伤。',
    });
  }

  private async ensureZAnatomyLoaded(
    sex: 'male' | 'female',
    anchors: RegionalAnchors,
    zhDict: BilingualMap,
    onCatalogReady?: (items: any[]) => void,
    onLoaded?: () => void
  ): Promise<void> {
    if (this.zLoading || this.zLoadedSex === sex) return;
    this.zLoading = true;
    try {
      const res = await loadZAnatomyMeshes(
        anchors.osteoCore,
        zhDict,
        formatBilingualName,
        (obj, sysKey, center, meta) => this.registerAnatomicalMesh(obj, sysKey, center, meta),
        {
          head: anchors.head,
          pelvis: anchors.pelvis,
          thorax: anchors.thorax,
          torso: anchors.torso,
          leftArmBox: anchors.leftArmBox,
          rightArmBox: anchors.rightArmBox,
          leftLegBox: anchors.leftLegBox,
          rightLegBox: anchors.rightLegBox,
          shoulderL: anchors.shoulderL,
          wristL: anchors.wristL,
          shoulderR: anchors.shoulderR,
          wristR: anchors.wristR,
          hipL: anchors.hipL,
          ankleL: anchors.ankleL,
          hipR: anchors.hipR,
          ankleR: anchors.ankleR,
        },
        this.handles.clippingPlanes
      );

      if (!res) {
        const lig = buildFullLigamentSystem(anchors.osteoCore, sex);
        lig.group.traverse((o: any) => {
          if (o?.isMesh && o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const mt of mats) mt.clippingPlanes = this.handles.clippingPlanes;
            const eid = o.userData?.extraInfo?.id || o.userData?.id;
            const isHitbox = String(o.name || '').toLowerCase().includes('hitbox');
            if (eid && !isHitbox) {
              o.userData.id = eid;
              if (o.userData.extraInfo) o.userData.extraInfo.canIsolate = true;
              this.extraMeshById.set(eid, o);
            }
          }
        });
        this.connGroup.add(lig.group);
        this.extraHitTargets.push(...lig.hitTargets);
        this.extraCatalog.push(...lig.metas);
        onCatalogReady?.(this.extraCatalog);
        this.zLoadedSex = sex;
        this.lastExtraVisKey = '';
        onLoaded?.();
        return;
      }

      const replaceProceduralLymph = res.lymphGroup.children.length >= 25;
      this.extraHitTargets = this.extraHitTargets.filter(
        (o: any) =>
          !o?.userData?.r2Extra &&
          o?.userData?.systemKey !== 'ligaments' &&
          o?.userData?.systemKey !== 'lymphatic' &&
          o?.userData?.systemKey !== 'nerves' &&
          o?.userData?.systemKey !== 'special' &&
          (!replaceProceduralLymph || !String(o?.userData?.extraInfo?.id || o?.userData?.id || '').startsWith('lymph_'))
      );
      this.registeredMeshes = this.registeredMeshes.filter(
        (o: any) =>
          !o?.userData?.r2Extra &&
          (!replaceProceduralLymph || o?.userData?.systemKey !== 'lymphatic')
      );
      this.extraCatalog = this.extraCatalog.filter(
        (e: any) =>
          !String(e.id || '').startsWith('z_') &&
          (!replaceProceduralLymph || !String(e.id || '').startsWith('lymph_'))
      );
      if (replaceProceduralLymph) {
        for (const k of Array.from(this.extraMeshById.keys())) {
          if (k.startsWith('lymph_')) this.extraMeshById.delete(k);
        }
      }
      this.nerveHitTargets = [...res.nerveHitTargets];

      if (res.ligamentGroup.children.length > 0) {
        this.connGroup.clear();
        this.connGroup.add(res.ligamentGroup);
      }
      if (res.lymphGroup.children.length > 0) {
        if (replaceProceduralLymph) this.lymphGroup.clear();
        this.lymphGroup.add(res.lymphGroup);
      }
      if (res.nerveGroup.children.length > 0) {
        this.nerveGroup.clear();
        this.nerveGroup.add(res.nerveGroup);
      }
      if (res.specialGroup.children.length > 0) {
        this.specialGroup.clear();
        this.specialGroup.add(res.specialGroup);
      }

      for (const item of res.catalog) {
        const info = {
          id: item.id,
          name: item.name,
          en: item.enName,
          system: item.systemLabel,
          sysKey: item.system,
          sub: item.sub || '',
          canIsolate: true,
          desc: item.mesh.userData?.desc || '',
        };
        item.mesh.userData.extraInfo = info;
        this.extraMeshById.set(item.id, item.mesh);
        if (!this.extraCatalog.some((e) => e.id === item.id)) {
          this.extraCatalog.push({ ...info, region: '' } as any);
        }
      }
      this.extraHitTargets.push(...res.hitTargets);
      this.buildKeySupplementalConduits(anchors);
      onCatalogReady?.([...this.extraCatalog]);
      this.zLoadedSex = sex;
      this.lastExtraVisKey = '';
      onLoaded?.();
    } finally {
      this.zLoading = false;
    }
  }

  private rebuildNeedleAndSimulate(
    focusPos: T.Vector3,
    focusOut: T.Vector3,
    fpt: any,
    depthMm: number,
    angleOverride: 'perp' | 'oblique' | 'flat' | undefined,
    atlas: any,
    pickers: any[],
    zhDict: BilingualMap,
    onNeedleReport?: (rep: NeedleSimulationReport | null) => void
  ): void {
    this.needleGroup.clear();
    const ang: 'perp' | 'oblique' | 'flat' = angleOverride || fpt?.angle || 'perp';

    // Outward shaft direction
    const outDir = focusOut.clone().normalize();
    if (ang === 'flat') outDir.lerp(new T.Vector3(0, 1, 0), 0.76).normalize();
    else if (ang === 'oblique') outDir.lerp(new T.Vector3(0, 1, 0), 0.44).normalize();
    const inDir = outDir.clone().negate();

    // Multi-hit penetration raycast from 2mm outside surface inward along needle axis
    const rayStart = focusPos.clone().addScaledVector(outDir, 0.002);
    const rc = new T.Raycaster(rayStart, inDir, 0, 0.11);
    const rawHits: Array<{ nameEn: string; system: string; distMm: number }> = [];
    for (let i = 0; i < pickers.length; i++) {
      const m = pickers[i];
      const pt = atlas?.parts?.[i];
      if (!m || !pt) continue;
      const hs = rc.intersectObject(m, false);
      if (hs.length > 0) {
        for (const h of hs) {
          const dMm = Math.max(0, (h.distance - 0.002) * 1000);
          rawHits.push({ nameEn: pt.name || pt.id, system: pt.system || 'anatomy', distMm: dMm });
        }
      }
    }
    // ALSO raycast Z-Anatomy REAL peripheral & cranial nerves + thyroid/ligaments for true clinical safety radar!
    for (const nm of this.nerveHitTargets) {
      const hs = rc.intersectObject(nm, false);
      if (hs.length > 0) {
        const en = nm.userData?.enName || nm.name || 'Peripheral nerve';
        for (const h of hs) {
          const dMm = Math.max(0, (h.distance - 0.002) * 1000);
          rawHits.push({ nameEn: en, system: 'nervous', distMm: dMm });
        }
      }
    }
    for (const em of this.extraHitTargets) {
      if ((em as any)?.userData?.system === 'nerves') continue;
      const hs = rc.intersectObject(em, false);
      if (hs.length > 0) {
        const en = em.userData?.enName || em.name || '';
        const sys = em.userData?.sub === 'endocrine' ? 'endocrine' : em.userData?.system || 'connective';
        if (en) {
          for (const h of hs) {
            const dMm = Math.max(0, (h.distance - 0.002) * 1000);
            rawHits.push({ nameEn: en, system: sys, distMm: dMm });
          }
        }
      }
    }

    const report = analyzeNeedleTrajectory(fpt?.name || '选中穴位', fpt?.code, depthMm, ang, rawHits, zhDict);
    onNeedleReport?.(report);

    // Visual 3D Acupuncture Needle (handle + stainless shaft + depth rings + danger halo)
    const depthM = Math.max(0.003, Math.min(0.068, depthMm / 1000));
    const totalShaft = 0.072;
    const nd = new T.Group();

    const shaftColor = report.maxRisk === 'danger' ? 0xf87171 : 0xe2e8f0;
    const sh = new T.Mesh(
      new T.CylinderGeometry(0.0009, 0.00035, totalShaft, 10),
      new T.MeshStandardMaterial({ color: shaftColor, metalness: 0.92, roughness: 0.14 })
    );
    sh.position.y = totalShaft * 0.5 - depthM;

    const hd = new T.Mesh(
      new T.CylinderGeometry(0.0022, 0.0022, 0.022, 10),
      new T.MeshStandardMaterial({
        color: report.maxRisk === 'danger' ? 0xef4444 : 0xf59e0b,
        emissive: report.maxRisk === 'danger' ? 0xdc2626 : 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.82,
        roughness: 0.22,
      })
    );
    hd.position.y = totalShaft - depthM + 0.011;

    // Tip glow indicator inside body (depthTest: false so user sees needle tip through translucent tissue!)
    const tipGlow = new T.Mesh(
      new T.SphereGeometry(0.0032, 12, 12),
      new T.MeshBasicMaterial({
        color: report.maxRisk === 'danger' ? 0xef4444 : report.maxRisk === 'caution' ? 0xf59e0b : 0x10b981,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      })
    );
    tipGlow.position.y = -depthM;
    tipGlow.renderOrder = 40;

    // Skin entry ring
    const entryRing = new T.Mesh(
      new T.TorusGeometry(0.0055, 0.0008, 8, 24),
      new T.MeshBasicMaterial({
        color: report.maxRisk === 'danger' ? 0xef4444 : 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      })
    );
    entryRing.rotation.x = Math.PI / 2;
    entryRing.renderOrder = 35;

    nd.add(sh, hd, tipGlow, entryRing);
    nd.position.copy(focusPos);
    nd.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), outDir);
    this.needleGroup.add(nd);
  }

  tick(opts: {
    ready: boolean;
    sex: 'male' | 'female';
    state: any;
    amount: number;
    atlas: any;
    pickers: any[];
    bounds: T.Box3[];
    sysMats: Record<string, any>;
    requestRender: () => void;
  }): boolean {
    let dirty = false;
    const { ready, sex, state: s, amount, atlas, pickers, bounds, sysMats, requestRender } = opts;
    this.latestState = s;
    this.latestPickers = pickers;
    this.tapCb = s.onAcupointTap || null;
    this.extraCb = s.onExtraTap || null;
    this.customPinCb = s.onCustomPinTap || null;
    this.boneQuizMode = !!s.boneQuizMode;
    this.quizTargetName = String(s.boneQuizTarget || '');

    const cClear = Number(s.caliperClearSeq || 0);
    if ((!s.caliperMode && this.caliperPts.length > 0) || (cClear !== this.lastCaliperClear && this.caliperPts.length > 0)) {
      this.lastCaliperClear = cClear;
      this.clearCaliper(s.onCaliperUpdate);
      dirty = true;
    } else if (cClear !== this.lastCaliperClear) {
      this.lastCaliperClear = cClear;
    }

    if (!this.extraCatalogSent && this.extraCatalog.length && s.onExtraCatalog) {
      this.extraCatalogSent = true;
      s.onExtraCatalog(this.extraCatalog);
    }

    // 1. Build bone-based regional anchors & trigger Z-Anatomy GLB loading once per sex
    const anchorKey = `${ready ? 'R' : 'W'}|${sex}`;
    if (ready && anchorKey !== this.lastAnchorKey) {
      this.lastAnchorKey = anchorKey;
      this.anchors = buildRegionalAnchors(atlas, bounds);
      this.buildEndocrineAndFallback(this.anchors, sex, atlas);
      this.bcunGroup.clear();
      this.bcunGroup.add(buildBCunRulerGroup(this.anchors));
      void this.ensureZAnatomyLoaded(
        sex,
        this.anchors,
        (s as any).zhDict || {},
        s.onExtraCatalog,
        requestRender
      );
      dirty = true;
    }

    // 2. Sync explode transform on Z-Anatomy & endocrine ONLY when explode changes
    if (Math.abs(amount - this.lastExplode) > 0.0005) {
      this.lastExplode = amount;
      for (const obj of this.registeredMeshes) {
        const originPos = obj.userData?.originPos as T.Vector3 | undefined;
        const explodeDir = obj.userData?.explodeDir as T.Vector3 | undefined;
        if (originPos && explodeDir) {
          obj.position.copy(originPos).addScaledVector(explodeDir, amount * 0.45);
        }
      }
      dirty = true;
    }

    // 3. Extra search focus camera flight (skipped while actively isolating)
    const isoExtraId = String(s.isolatedExtraId || '');
    const fid = String(s.focusExtraId || '');
    if (!fid) {
      this.lastFocusExtraId = '';
    } else if (fid !== this.lastFocusExtraId && !isoExtraId) {
      this.lastFocusExtraId = fid;
      let targetObj: any =
        this.extraMeshById.get(fid) ||
        this.extraHitTargets.find((o: any) => o.userData?.extraInfo?.id === fid || o.userData?.id === fid);
      if (!targetObj) {
        this.extraGroup.traverse((o: any) => {
          if (!targetObj && (o.userData?.extraInfo?.id === fid || o.userData?.id === fid)) targetObj = o;
        });
      }
      if (targetObj) {
        const tb = new T.Box3().setFromObject(targetObj);
        const centerPt = tb.isEmpty() ? targetObj.getWorldPosition(new T.Vector3()) : tb.getCenter(new T.Vector3());
        const tSizeLen = tb.isEmpty() ? 0.16 : tb.getSize(new T.Vector3()).length();
        const focusDist = Math.max(0.36, Math.min(0.88, tSizeLen * 2.15));
        if (this.handles.controls?.target) {
          this.handles.controls.target.copy(centerPt);
        }
        this.handles.camera.position.copy(centerPt).add(new T.Vector3(0.14, focusDist * 0.14, focusDist));
        this.handles.controls?.update?.();
        this.flyCamPos = null;
        this.flyCamTarget = null;
        if (!this.highlightMesh) {
          this.highlightMesh = new T.Mesh(
            new T.SphereGeometry(0.014, 16, 16),
            new T.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78, depthTest: false })
          );
          this.highlightMesh.renderOrder = 99;
          this.handles.scene.add(this.highlightMesh);
        }
        this.highlightMesh.position.copy(centerPt);
        this.highlightMesh.visible = true;
        const info = targetObj.userData?.extraInfo || this.extraCatalog.find((m) => m.id === fid);
        if (info) this.extraCb?.(info);
        dirty = true;
      }
    }

    // 3b. Universal Isolation Camera Framing for ANY Z-Anatomy mesh (ligament, lymph, nerve, inner ear, thyroid, fascia)
    if (isoExtraId !== this.lastIsoExtraId) {
      this.lastIsoExtraId = isoExtraId;
      if (this.highlightMesh) this.highlightMesh.visible = false;
      if (isoExtraId) {
        const targetObj = this.extraMeshById.get(isoExtraId);
        if (targetObj) {
          targetObj.visible = true;
          targetObj.updateMatrixWorld(true);
          const tb = new T.Box3().setFromObject(targetObj);
          if (!tb.isEmpty()) {
            const centerPt = tb.getCenter(new T.Vector3());
            const sz = tb.getSize(new T.Vector3());
            const sizeLen = Math.max(0.008, sz.length());
            const focusDist = Math.max(0.032, Math.min(0.95, sizeLen * 1.95));
            if (this.handles.controls) {
              this.handles.controls.minDistance = Math.max(0.01, Math.min(0.05, sizeLen * 0.35));
              this.handles.controls.maxDistance = Math.max(24, focusDist * 4);
              this.handles.controls.target.copy(centerPt);
            }
            this.handles.camera.position
              .copy(centerPt)
              .add(new T.Vector3(0.22, 0.12, 1).normalize().multiplyScalar(focusDist));
            this.handles.controls?.update?.();
            this.flyCamPos = null;
            this.flyCamTarget = null;
          }
        }
      }
      this.lastExtraVisKey = '';
      dirty = true;
    }

    if (this.flyCamTarget && this.flyCamPos) {
      this.handles.camera.position.lerp(this.flyCamPos, 0.14);
      if (this.handles.controls?.target) this.handles.controls.target.lerp(this.flyCamTarget, 0.14);
      if (this.handles.camera.position.distanceTo(this.flyCamPos) < 0.005) {
        this.flyCamPos = null;
        this.flyCamTarget = null;
      }
      dirty = true;
    }

    // 4. Universal Visibility / Peel / Hide / Fade / Isolate for ALL Z-Anatomy & Fallback Structures
    const visArr = Array.isArray(s.visible) ? (s.visible as string[]) : null;
    const anyVis = visArr ? visArr.length > 0 : true;
    const sysOn = (id: string) => (visArr ? visArr.includes(id) : true);
    const peel = Number(s.peelLevel || 0);
    const hiddenExtra: string[] = Array.isArray(s.hiddenExtraIds) ? s.hiddenExtraIds : [];
    const fadedExtra: string[] = Array.isArray(s.fadedExtraIds) ? s.fadedExtraIds : [];
    const baseVis = ready && !s.isolate && !isoExtraId;

    const nextLymphVis = baseVis && anyVis && sysOn('lymphatic') && peel < 3;
    const nextEndoVis = baseVis && anyVis && sysOn('endocrine') && peel < 5;
    const nextConnVis = baseVis && (!!s.showLigaments || (anyVis && (sysOn('connective') || sysOn('ligaments')))) && peel < 5;
    const nextNerveVis = baseVis && anyVis && sysOn('nervous') && peel < 4;
    const showSensory = baseVis && anyVis && sysOn('sensory') && peel < 4;
    const showMuscleExtra = baseVis && anyVis && sysOn('muscular') && peel < 2;
    const showArterialExtra = baseVis && anyVis && sysOn('arterial') && peel < 3;
    const showVenousExtra = baseVis && anyVis && sysOn('venous') && peel < 3;
    const showDigestiveExtra = baseVis && anyVis && sysOn('digestive') && peel < 5;
    const showRespExtra = baseVis && anyVis && sysOn('respiratory') && peel < 5;
    const showIntegExtra = baseVis && anyVis && sysOn('integumentary') && peel < 1;
    // Keep giant outer body-sock fascia sheets (Deltoid/Brachial/Fascia lata) out of full-body view so ligaments & muscles stay crystal-clear;
    // every fascia remains 100% searchable and individually isolatable via Search -> 孤立独看.
    const showFascia = false;
    const nextSpecialVis =
      showSensory ||
      nextEndoVis ||
      showMuscleExtra ||
      showFascia ||
      showDigestiveExtra ||
      showRespExtra ||
      nextLymphVis ||
      nextNerveVis ||
      showIntegExtra;
    const nextBCunVis = baseVis && !!s.showBCun && amount < 0.08;

    const extraVisKey = `${ready ? 1 : 0}|${s.isolate ? 1 : 0}|${isoExtraId}|${nextLymphVis ? 1 : 0}${nextEndoVis ? 1 : 0}${nextConnVis ? 1 : 0}${nextNerveVis ? 1 : 0}${showSensory ? 1 : 0}${showMuscleExtra ? 1 : 0}${showArterialExtra ? 1 : 0}${showVenousExtra ? 1 : 0}${showDigestiveExtra ? 1 : 0}${showRespExtra ? 1 : 0}${showIntegExtra ? 1 : 0}${showFascia ? 1 : 0}|${hiddenExtra.join(',')}|${fadedExtra.join(',')}`;
    if (extraVisKey !== this.lastExtraVisKey) {
      this.lastExtraVisKey = extraVisKey;
      const hiddenSet = new Set(hiddenExtra);
      const fadedSet = new Set(fadedExtra);

      if (isoExtraId) {
        this.extraGroup.visible = true;
        this.lymphGroup.visible = false;
        this.endoGroup.visible = false;
        this.connGroup.visible = false;
        this.nerveGroup.visible = false;
        this.specialGroup.visible = false;

        this.extraMeshById.forEach((mesh, id) => {
          const isTarget = id === isoExtraId;
          mesh.visible = isTarget;
          if (isTarget) {
            let p: T.Object3D | null = mesh.parent;
            while (p && p !== this.handles.scene) {
              p.visible = true;
              p = p.parent;
            }
            const mt = (mesh as any).material;
            if (mt && typeof mt.opacity === 'number') {
              mt.opacity = 1.0;
              mt.transparent = false;
              mt.depthWrite = true;
              mt.needsUpdate = true;
            }
          }
        });
      } else {
        this.lymphGroup.visible = nextLymphVis;
        this.endoGroup.visible = nextEndoVis;
        this.connGroup.visible = nextConnVis;
        this.nerveGroup.visible = nextNerveVis;
        this.specialGroup.visible = nextSpecialVis;
        this.extraGroup.visible =
          nextLymphVis ||
          nextEndoVis ||
          nextConnVis ||
          nextNerveVis ||
          nextSpecialVis;

        this.extraMeshById.forEach((mesh, id) => {
          const sub = mesh.userData?.sub || '';
          const sysKey = mesh.userData?.system || mesh.userData?.systemKey || '';
          const enName = String(mesh.userData?.enName || '').toLowerCase();
          let allowed = !hiddenSet.has(id);
          if (allowed && sysKey === 'special') {
            if (sub === 'sensory') allowed = showSensory;
            else if (sub === 'endocrine') allowed = nextEndoVis;
            else if (sub === 'fascia') allowed = showFascia;
            else if (sub === 'salivary') allowed = showDigestiveExtra;
            else if (sub === 'lymph_organ') allowed = nextLymphVis;
            else if (sub === 'meninges') allowed = nextNerveVis;
            else if (sub === 'integument') allowed = showIntegExtra;
            else if (sub === 'membrane') allowed = enName.includes('pleura') ? showRespExtra : showDigestiveExtra;
            else allowed = showMuscleExtra; // facial_muscle & mastication
          }
          mesh.visible = allowed;
          const mt = (mesh as any).material;
          if (mt && typeof mt.opacity === 'number') {
            const faded = fadedSet.has(id);
            const baseOp = typeof mesh.userData?.baseOpacity === 'number' ? mesh.userData.baseOpacity : 1.0;
            const baseTr = !!mesh.userData?.baseTransparent;
            const nextOp = faded ? Math.min(0.22, baseOp) : baseOp;
            const nextTr = faded ? true : baseTr;
            if (mt.opacity !== nextOp || mt.transparent !== nextTr) {
              mt.opacity = nextOp;
              mt.transparent = nextTr;
              mt.depthWrite = !nextTr;
              mt.needsUpdate = true;
            }
          }
        });
      }
      dirty = true;
    }

    if (this.bcunGroup.visible !== nextBCunVis) {
      this.bcunGroup.visible = nextBCunVis;
      dirty = true;
    }

    const nx = !!s.needleXray;
    const showIntMer = !!s.showInternalMeridian && ready && amount < 0.08 && !s.isolate && !isoExtraId;
    const arXray = !!s.arXray;
    const showLiveBlood = !!s.livePhysio && !!s.liveBloodFlow && ready && amount < 0.08 && !s.isolate && !isoExtraId;
    if (
      this.layerBlender.syncLayerBlending(
        sysMats,
        this.lymphGroup,
        nextLymphVis,
        sysOn('muscular'),
        nx,
        showIntMer,
        arXray,
        showLiveBlood
      )
    ) {
      dirty = true;
    }

    // 4b. 3D Internal Meridian Organ Pathways (属脏络腑深层脏腑循行)
    const intMerName =
      s.activeMeridian && s.activeMeridian !== '全部' && s.activeMeridian !== '经外奇穴'
        ? String(s.activeMeridian)
        : '手太阴肺经';
    const intKey = showIntMer ? `${sex}|${intMerName}` : '';
    if (intKey !== this.lastInternalKey && this.anchors) {
      this.lastInternalKey = intKey;
      disposeObjectTree(this.internalMeridianGroup);
      this.internalMeridianGroup.clear();
      this.internalQiFlows = [];
      if (intKey) {
        const built = buildInternalMeridianPathway(intMerName, this.anchors, this.handles.clippingPlanes);
        if (built) {
          this.internalMeridianGroup.add(built.group);
          this.internalQiFlows = built.flows;
        }
      }
      dirty = true;
    }
    this.internalMeridianGroup.visible = showIntMer && this.internalMeridianGroup.children.length > 0;

    // 4c. 3D Custom Spatial Text Pins (user-placed annotations)
    const customPins: SpatialPin3D[] = Array.isArray(s.customPins) ? s.customPins : [];
    const customPinsVis = ready && amount < 0.08 && !s.isolate && !isoExtraId;
    const cpKey = customPinsVis
      ? customPins.map((p) => `${p.id}:${p.title}:${p.color}:${p.pos.join(',')}`).join('|')
      : '';
    if (cpKey !== this.lastCustomPinsKey) {
      this.lastCustomPinsKey = cpKey;
      disposeObjectTree(this.customPinGroup);
      this.customPinGroup.clear();
      if (customPinsVis && customPins.length > 0) {
        for (const pin of customPins) {
          const hexNum = parseInt(String(pin.color || '#f43f5e').replace('#', ''), 16) || 0xf43f5e;
          const pos = new T.Vector3(pin.pos[0], pin.pos[1], pin.pos[2]);
          const nrm = new T.Vector3(pin.normal[0], pin.normal[1], pin.normal[2]);
          if (nrm.lengthSq() < 1e-4) nrm.set(0, 0, 1);
          nrm.normalize();
          const tipPos = pos.clone().addScaledVector(nrm, 0.022);

          const stemDir = tipPos.clone().sub(pos);
          const stemLen = Math.max(0.005, stemDir.length());
          const stem = new T.Mesh(
            new T.CylinderGeometry(0.0012, 0.0012, stemLen, 8),
            new T.MeshBasicMaterial({ color: hexNum, depthTest: false })
          );
          stem.position.copy(pos).lerp(tipPos, 0.5);
          stem.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), stemDir.normalize());
          stem.renderOrder = 54;
          stem.userData = { customPin: pin };

          const head = new T.Mesh(
            new T.SphereGeometry(0.0068, 14, 14),
            new T.MeshStandardMaterial({
              color: hexNum,
              emissive: hexNum,
              emissiveIntensity: 0.72,
              roughness: 0.25,
              depthTest: false,
            })
          );
          head.position.copy(tipPos);
          head.renderOrder = 56;
          head.userData = { customPin: pin };

          const lbl = makePinLabel(pin.title || '空间标注', hexNum);
          lbl.scale.set(0.115, 0.029, 1);
          lbl.position.copy(tipPos).addScaledVector(nrm, 0.018).add(new T.Vector3(0, 0.016, 0));
          lbl.renderOrder = 58;
          lbl.userData = { customPin: pin };

          this.customPinGroup.add(stem, head, lbl);
        }
      }
      dirty = true;
    }
    this.customPinGroup.visible = customPinsVis && this.customPinGroup.children.length > 0;

    // 4d. Living 3D Systemic & Pulmonary Hemodynamic Blood Flow Particles
    const bloodKey = showLiveBlood ? `${sex}|BLOOD` : '';
    if (bloodKey !== this.lastBloodKey && this.anchors) {
      this.lastBloodKey = bloodKey;
      disposeObjectTree(this.liveBloodGroup);
      this.liveBloodGroup.clear();
      this.bloodParticles = [];
      if (bloodKey) {
        const built = buildHemodynamicFlowGroup(this.anchors, this.handles.clippingPlanes);
        this.liveBloodGroup.add(built.group);
        this.bloodParticles = built.particles;
      }
      dirty = true;
    }
    this.liveBloodGroup.visible = showLiveBlood && this.liveBloodGroup.children.length > 0;

    // 5. Isolated Part Multi-Color Regional Surface Painting (replaces floating dot sprites!)
    const sel = Array.isArray(s.selected) ? s.selected : [];
    const hasIsolatedBase = ready && anyVis && sel.length > 0 && amount <= 0.08 && !!s.isolate;
    const hasIsolatedExtra = ready && amount <= 0.08 && !!isoExtraId;
    const pinKey = hasIsolatedBase
      ? `B:${sel.map(String).join(',')}`
      : hasIsolatedExtra
      ? `E:${isoExtraId}`
      : '';

    if (pinKey !== this.lastPinKey) {
      this.lastPinKey = pinKey;
      disposeObjectTree(this.bonePinGroup);
      this.bonePinGroup.clear();
      this.regionOverlayMeshes = [];
      this.currentRegions = [];
      this.currentRegionBox = null;
      this.currentRegionPartName = '';
      this.currentRegionCategory = '局部解剖分区';
      this.activeRegionIdx = -1;
      this.lastExternalRegionIdx = -1;
      this.lastIsolateBone = null;

      if (pinKey) {
        const targetMeshes: T.Mesh[] = [];
        const unionBox = new T.Box3();
        let matchName = '';
        let matchSystem = '';
        let zhPartName = '';

        if (hasIsolatedBase) {
          let primaryPart: any = null;
          for (const rawSel of sel) {
            const pIdx =
              typeof rawSel === 'number'
                ? rawSel
                : atlas.parts.findIndex((pt: any) => pt.id === rawSel || pt.conceptId === rawSel || pt.name === rawSel);
            if (pIdx < 0) continue;
            const pt = atlas.parts[pIdx];
            const mesh = pickers[pIdx] as T.Mesh | undefined;
            const box = bounds[pIdx] as T.Box3 | undefined;
            if (!primaryPart && pt) primaryPart = pt;
            if (mesh && (mesh as any).isMesh) {
              targetMeshes.push(mesh);
              if (box && !box.isEmpty()) unionBox.union(box);
              else unionBox.expandByObject(mesh);
            }
          }
          if (primaryPart) {
            this.lastIsolateBone = targetMeshes[0] || null;
            const conceptFromAtlas = Array.isArray((atlas as any).concepts)
              ? (atlas as any).concepts.find(
                  (c: any) =>
                    c.id === primaryPart.conceptId ||
                    (Array.isArray(c.parts) && c.parts.includes(primaryPart.id))
                )
              : null;
            const resolvedConceptName = String(s.selectedConceptName || conceptFromAtlas?.name || '').trim();
            matchName = [resolvedConceptName, primaryPart.name].filter(Boolean).join(' ');
            // When selecting a multi-mesh visceral concept like Heart (includes coronary vessels), prefer visceral system over vessel sub-part system
            const sysCounts = new Map<string, number>();
            for (const rawSel of sel) {
              const idx = atlas.parts.findIndex((pt: any) => pt.id === rawSel);
              if (idx >= 0 && atlas.parts[idx]?.system) {
                const sysId = String(atlas.parts[idx].system);
                sysCounts.set(sysId, (sysCounts.get(sysId) || 0) + 1);
              }
            }
            const visceralPriority = ['cardiac', 'digestive', 'respiratory', 'urinary', 'brain', 'endocrine', 'reproductive', 'skeletal'];
            const foundVisceral = visceralPriority.find((vs) => sysCounts.has(vs));
            matchSystem = foundVisceral || String(primaryPart.system || '');
            zhPartName = formatBilingualName(resolvedConceptName || primaryPart.name, s.zhDict || {}).split(' · ')[0];
          }
        } else if (hasIsolatedExtra) {
          const extraObj = this.extraMeshById.get(isoExtraId);
          if (extraObj) {
            this.lastIsolateBone = extraObj;
            const info = extraObj.userData?.extraInfo || {};
            matchName = [info.en, info.name, isoExtraId].filter(Boolean).join(' ');
            matchSystem = String(info.sysKey || 'connective');
            zhPartName = String(info.name || '孤立结构').split(' · ')[0];
            extraObj.updateWorldMatrix(true, true);
            extraObj.traverse((ch: any) => {
              if (ch.isMesh && ch.geometry?.attributes?.position) {
                targetMeshes.push(ch as T.Mesh);
              }
            });
            unionBox.setFromObject(extraObj);
          }
        }

        if (targetMeshes.length > 0 && !unionBox.isEmpty()) {
          const regions = getBone3DPins(matchName, matchSystem);
          if (regions.length > 0) {
            this.currentRegions = regions;
            this.currentRegionBox = unionBox.clone();
            this.currentRegionPartName = zhPartName || '当前结构';
            this.currentRegionCategory = getPartRegionCategory(matchName, matchSystem);

            const tmpColor = new T.Color();
            const paletteRGB = regions.map((rg) => {
              tmpColor.setHex(rg.color);
              return [tmpColor.r, tmpColor.g, tmpColor.b] as [number, number, number];
            });

            const wPos = new T.Vector3();
            const wNrm = new T.Vector3();
            const normalMat = new T.Matrix3();
            const bSize = unionBox.getSize(new T.Vector3());
            const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 0.03);
            const surfOffset = Math.max(0.00018, Math.min(0.00045, maxDim * 0.0009));

            for (const srcMesh of targetMeshes) {
              const srcGeo = srcMesh.geometry;
              const srcPos = srcGeo?.getAttribute?.('position') as T.BufferAttribute | undefined;
              if (!srcPos || srcPos.count < 3) continue;

              srcMesh.updateWorldMatrix(true, false);
              const mw = srcMesh.matrixWorld;
              normalMat.getNormalMatrix(mw);

              const geo = srcGeo.clone();
              if (!geo.getAttribute('normal')) {
                geo.computeVertexNormals();
              }
              const posAttr = geo.getAttribute('position') as T.BufferAttribute;
              const nrmAttr = geo.getAttribute('normal') as T.BufferAttribute;
              const count = posAttr.count;
              const colors = new Float32Array(count * 3);
              const vRegions = new Uint8Array(count);

              for (let i = 0; i < count; i++) {
                wPos.fromBufferAttribute(posAttr, i).applyMatrix4(mw);
                wNrm.fromBufferAttribute(nrmAttr, i).applyMatrix3(normalMat).normalize();

                const { idx, margin } = this.computeRegionAtWorldPos(wPos, unionBox, regions);
                vRegions[i] = idx;
                const rgb = paletteRGB[idx];
                // Subtle crisp ink-tinted boundary seam between adjacent anatomical color zones
                const seamFactor = margin < 0.072 ? 0.42 + (margin / 0.072) * 0.58 : 1.0;
                const i3 = i * 3;
                colors[i3] = rgb[0] * seamFactor;
                colors[i3 + 1] = rgb[1] * seamFactor;
                colors[i3 + 2] = rgb[2] * seamFactor;

                // Write world-space displaced position & normal so zero Z-fighting on mobile WebGL
                wPos.addScaledVector(wNrm, surfOffset);
                posAttr.setXYZ(i, wPos.x, wPos.y, wPos.z);
                nrmAttr.setXYZ(i, wNrm.x, wNrm.y, wNrm.z);
              }
              posAttr.needsUpdate = true;
              nrmAttr.needsUpdate = true;
              geo.setAttribute('color', new T.BufferAttribute(colors, 3));
              geo.computeBoundingSphere();
              geo.computeBoundingBox();

              const mat = new T.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.44,
                metalness: 0.04,
                transparent: true,
                opacity: 0.90,
                depthWrite: true,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2,
                clippingPlanes: this.handles.clippingPlanes,
              });
              const overlay = new T.Mesh(geo, mat);
              overlay.renderOrder = 16;
              overlay.userData = {
                vertexRegions: vRegions,
                baseColors: new Float32Array(colors),
              };
              this.bonePinGroup.add(overlay);
              this.regionOverlayMeshes.push(overlay);
            }
            s.onBonePinsLoaded?.(regions);
          } else {
            s.onBonePinsLoaded?.([]);
          }
        } else {
          s.onBonePinsLoaded?.([]);
        }
      } else {
        s.onBonePinsLoaded?.([]);
      }
      dirty = true;
    }

    // Sync external legend selection highlight (from UI color swatch strip)
    if (
      this.regionOverlayMeshes.length > 0 &&
      typeof s.activeRegionIndex === 'number' &&
      s.activeRegionIndex !== this.lastExternalRegionIdx
    ) {
      this.lastExternalRegionIdx = s.activeRegionIndex;
      if (s.activeRegionIndex !== this.activeRegionIdx) {
        this.applyRegionHighlight(s.activeRegionIndex);
        dirty = true;
      }
    }
    const nextRegionVis = !!pinKey && s.showRegionColors !== false && this.regionOverlayMeshes.length > 0;
    if (this.bonePinGroup.visible !== nextRegionVis) {
      this.bonePinGroup.visible = nextRegionVis;
      dirty = true;
    }

    // 5b. Isolated Bone 3D Red (Origin) / Blue (Insertion) Mesh-Conforming Surface Patches
    const attachKey =
      ready && anyVis && sel.length > 0 && amount <= 0.08 && s.isolate && !!s.showBoneAttachments && !s.boneQuizMode
        ? sel.map(String).join(',')
        : '';
    if (attachKey !== this.lastAttachKey) {
      this.lastAttachKey = attachKey;
      disposeObjectTree(this.boneAttachGroup);
      this.boneAttachGroup.clear();
      if (attachKey) {
        const rawSel = sel[0];
        const partIdx =
          typeof rawSel === 'number'
            ? rawSel
            : atlas.parts.findIndex((pt: any) => pt.id === rawSel || pt.conceptId === rawSel || pt.name === rawSel);
        const part = atlas.parts[partIdx];
        const mesh = pickers[partIdx] as T.Mesh | undefined;
        const box = bounds[partIdx] as T.Box3 | undefined;
        if (part && mesh && box && !box.isEmpty()) {
          const patches = getBoneAttachmentPatches(part.name);
          if (patches.length > 0) {
            const bMin = box.min;
            const bSize = box.getSize(new T.Vector3());
            const bCenter = box.getCenter(new T.Vector3());
            const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 0.05);
            const patchRadius = Math.max(0.008, Math.min(0.022, maxDim * 0.048));
            const rcAttach = new T.Raycaster();
            const zhBoneName = formatBilingualName(part.name, s.zhDict || {}).split(' · ')[0];
            const isRightBone = /\bright\b|_r\b|\(r\)|右侧|^右/i.test(part.name);
            for (const patch of patches) {
              const rxPatch = isRightBone ? -patch.rel[0] : patch.rel[0];
              const rawPos = new T.Vector3(
                bMin.x + (0.5 + rxPatch) * bSize.x,
                bMin.y + patch.rel[1] * bSize.y,
                bMin.z + (0.5 + patch.rel[2]) * bSize.z
              );
              const dirToCenter = bCenter.clone().sub(rawPos);
              if (dirToCenter.lengthSq() < 1e-6) dirToCenter.set(0, 0, -1);
              dirToCenter.normalize();
              const origin = rawPos.clone().sub(dirToCenter.clone().multiplyScalar(maxDim * 0.65));
              rcAttach.set(origin, dirToCenter);
              const hits = rcAttach.intersectObject(mesh, false);
              const hitPt = hits.length > 0 ? hits[0].point.clone() : rawPos;
              const hitNormal =
                hits.length > 0 && hits[0].face?.normal
                  ? hits[0].face.normal.clone().transformDirection(mesh.matrixWorld).normalize()
                  : dirToCenter.clone().negate();
              const colHex = patch.kind === 'origin' ? 0xef4444 : 0x2563eb;
              const hexStr = patch.kind === 'origin' ? '#ef4444' : '#2563eb';
              const attachInfo = {
                name: patch.muscle,
                en: patch.en,
                regionColor: hexStr,
                system: `${zhBoneName} · ${patch.kind === 'origin' ? '🔴 肌肉起点 (Origin)' : '🔵 肌肉止点 (Insertion)'}`,
                desc: patch.note,
                clinical: '临床肌骨附着面标测：红色贴合区代表肌肉起点（近心固定端），蓝色贴合区代表肌肉止点（远心活动端）。',
              };
              const patchGeo = buildSurfacePatchGeometry(mesh, hitPt, hitNormal, patchRadius, 0.00085);
              if (patchGeo) {
                const patchMesh = new T.Mesh(
                  patchGeo,
                  new T.MeshStandardMaterial({
                    color: colHex,
                    emissive: colHex,
                    emissiveIntensity: 0.36,
                    roughness: 0.36,
                    metalness: 0.04,
                    transparent: true,
                    opacity: 0.92,
                    side: T.DoubleSide,
                    polygonOffset: true,
                    polygonOffsetFactor: -4,
                    polygonOffsetUnits: -4,
                    clippingPlanes: this.handles.clippingPlanes,
                  })
                );
                patchMesh.renderOrder = 21;
                patchMesh.userData.attachInfo = attachInfo;
                this.boneAttachGroup.add(patchMesh);
              }
            }
          }
        }
      }
      dirty = true;
    }
    this.boneAttachGroup.visible = !!attachKey && this.boneAttachGroup.children.length > 0;

    // 6. 3D Acupoints — Single InstancedMesh (1 draw call for all 750 bilateral points) + Box3-culled persistent surface cache
    const fpt = s.focusPoint3D;
    const fKey = fpt ? fpt.code || fpt.name || '' : '';
    const specialFilter = String(s.specialPointFilter || '');
    const casePointsKey = Array.isArray(s.highlightPointNames) ? s.highlightPointNames.join(',') : '';
    const acuKey = `${ready ? 'R' : 'W'}|${sex}|${s.showPoints3D ? 1 : 0}|${s.activeMeridian || ''}|${specialFilter}|${casePointsKey}|${s.points3D?.length || 0}|${fKey}`;

    let focusWorldPos: T.Vector3 | null = null;
    let focusWorldNormal = new T.Vector3(0, 0, 1);

    if (acuKey !== this.lastAcuKey && this.anchors) {
      this.lastAcuKey = acuKey;
      this.acuInstanceMeta.length = 0;

      if (ready && s.showPoints3D && Array.isArray(s.points3D) && s.points3D.length > 0) {
        if (!this.acuInstMesh) {
          const sg = new T.SphereGeometry(0.0052, 8, 6);
          const sm = new T.MeshBasicMaterial({
            color: 0xffffff,
            clippingPlanes: this.handles.clippingPlanes,
          });
          this.acuInstMesh = new T.InstancedMesh(sg, sm, 960);
          this.acuInstMesh.name = 'r2_acupoints_instanced';
          this.acuInstMesh.frustumCulled = false;
          this.acuInstMesh.renderOrder = 24;
          this.acuGroup.add(this.acuInstMesh);
        }

        const hlSet = new Set<string>(Array.isArray(s.highlightPointNames) ? s.highlightPointNames : []);
        const pts = s.points3D.filter((p: any) => {
          if (fpt && (p.name === fpt.name || (fpt.code && p.code === fpt.code))) return true;
          if (hlSet.size > 0) return hlSet.has(p.name);
          if (specialFilter) {
            if (specialFilter === '经外奇穴') return !!p.isExtra;
            return Array.isArray(p.specialTags) && p.specialTags.includes(specialFilter);
          }
          return !s.activeMeridian || s.activeMeridian === '全部' || p.meridian === s.activeMeridian;
        });

        // Lazily prepare Box3-culled raycast targets ONLY if any point is not yet cached
        let solidTargets: T.Object3D[] | null = null;
        let solidBounds: T.Box3[] | null = null;
        let skinTargets: T.Object3D[] | null = null;
        let skinBounds: T.Box3[] | null = null;
        let rc: T.Raycaster | null = null;

        const ensureTargets = () => {
          if (solidTargets) return;
          solidTargets = [];
          solidBounds = [];
          skinTargets = [];
          skinBounds = [];
          for (let i = 0; i < pickers.length; i++) {
            const m = pickers[i];
            if (!m) continue;
            const ptPart = atlas.parts[i];
            const b = bounds[i];
            if (ptPart?.system !== 'integumentary') {
              solidTargets.push(m);
              solidBounds.push(b);
            } else if (ptPart?.name === 'Skin') {
              skinTargets.push(m);
              skinBounds.push(b);
            }
          }
          rc = new T.Raycaster();
        };

        const byMer = new Map<string, Array<{ code: string; num: number; pos: T.Vector3 }>>();
        const dummy = new T.Object3D();
        const tmpCol = new T.Color();
        let instCount = 0;

        for (const p of pts) {
          const sides: Array<1 | -1> =
            p.side === 1 || p.side === -1
              ? [p.side]
              : Math.abs(p.pos[0]) > 0.008
                ? [1, -1]
                : [1];
          for (const side of sides) {
            if (instCount >= 960) break;
            const cacheKey = `${p.code || p.name}:${side}`;
            let solved = this.solvedAcuCache.get(cacheKey);
            if (!solved) {
              if (Array.isArray(p.snapped) && p.snapped.length >= 6) {
                solved = solveAcupointSurface(p, side, this.anchors, [], rc as any);
              } else {
                ensureTargets();
                solved = solveAcupointSurface(
                  p,
                  side,
                  this.anchors,
                  solidTargets!,
                  rc!,
                  skinTargets!,
                  solidBounds!,
                  skinBounds!
                );
              }
              this.solvedAcuCache.set(cacheKey, solved);
            }

            const isFocus = !!(fpt && side === sides[0] && (p.name === fpt.name || (fpt.code && p.code === fpt.code)));
            const isCaseHit = hlSet.has(p.name);
            const baseColor = isFocus
              ? 0xfbbf24
              : isCaseHit
                ? 0x10b981
                : specialTagColor(p.specialTags, p.isExtra);

            dummy.position.copy(solved.position);
            dummy.scale.setScalar(isFocus ? 1.95 : isCaseHit || specialFilter ? 1.32 : 1.0);
            dummy.updateMatrix();
            this.acuInstMesh.setMatrixAt(instCount, dummy.matrix);
            tmpCol.setHex(baseColor);
            this.acuInstMesh.setColorAt(instCount, tmpCol);
            this.acuInstanceMeta.push({
              acupoint: p,
              pos: solved.position,
              normal: solved.normal,
              side,
            });
            instCount++;

            if (isFocus) {
              focusWorldPos = solved.position.clone();
              focusWorldNormal = solved.normal.clone();
              this.acuGroup.userData.focusPos = focusWorldPos.clone();
              this.acuGroup.userData.focusNormal = focusWorldNormal.clone();
            }

            if (!p.isExtra) {
              const key = `${p.meridian}:${side}`;
              const arr = byMer.get(key) || [];
              const numMatch = String(p.code || '').match(/(\d+)$/);
              arr.push({
                code: String(p.code || ''),
                num: numMatch ? parseInt(numMatch[1], 10) : arr.length + 1,
                pos: solved.position,
              });
              byMer.set(key, arr);
            }
          }
        }

        this.acuInstMesh.count = instCount;
        this.acuInstMesh.visible = instCount > 0;
        this.acuInstMesh.instanceMatrix.needsUpdate = true;
        if (this.acuInstMesh.instanceColor) this.acuInstMesh.instanceColor.needsUpdate = true;

        // Rebuild Meridian Pathway Tubes ONLY when activeMeridian actually changes (never on single-point tap!)
        const nextTubeKey =
          s.activeMeridian && s.activeMeridian !== '全部' && s.activeMeridian !== '经外奇穴'
            ? `${sex}|${s.activeMeridian}`
            : '';
        if (nextTubeKey !== this.lastAcuTubeKey) {
          this.lastAcuTubeKey = nextTubeKey;
          disposeObjectTree(this.acuTubeGroup);
          this.acuTubeGroup.clear();
          this.tubeMats.length = 0;
          this.qiFlows.length = 0;

          if (nextTubeKey) {
            const beadGeo = new T.SphereGeometry(0.0044, 8, 6);
            const sharedBeadMat = new T.MeshBasicMaterial({ color: 0xfef08a });
            const sharedTubeMat = new T.MeshStandardMaterial({
              color: 0xf59e0b,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.72,
              roughness: 0.2,
              clippingPlanes: this.handles.clippingPlanes,
            });
            this.tubeMats.push(sharedTubeMat);

            const emitBranchTube = (ptsArr: T.Vector3[]) => {
              if (ptsArr.length < 2) return;
              const segments: T.Vector3[][] = [];
              let cur: T.Vector3[] = [ptsArr[0]];
              for (let i = 1; i < ptsArr.length; i++) {
                if (ptsArr[i].distanceTo(ptsArr[i - 1]) > 0.28) {
                  if (cur.length >= 2) segments.push(cur);
                  cur = [ptsArr[i]];
                } else {
                  cur.push(ptsArr[i]);
                }
              }
              if (cur.length >= 2) segments.push(cur);

              for (const seg of segments) {
                const curve = new T.CatmullRomCurve3(seg, false, 'centripetal', 0.5);
                this.acuTubeGroup.add(
                  new T.Mesh(new T.TubeGeometry(curve, Math.max(14, seg.length * 4), 0.0019, 6, false), sharedTubeMat)
                );
                const nBeads = seg.length >= 6 ? 3 : 1;
                for (let k = 0; k < nBeads; k++) {
                  const offset = k / nBeads;
                  const bead = new T.Mesh(beadGeo, sharedBeadMat);
                  curve.getPointAt(offset, bead.position);
                  bead.renderOrder = 25;
                  this.acuTubeGroup.add(bead);
                  this.qiFlows.push({ curve, bead, offset });
                }
              }
            };

            byMer.forEach((rawArr) => {
              const arr = [...rawArr].sort((a, b) => a.num - b.num);
              const isBL = arr.length > 0 && arr[0].code.startsWith('BL');
              if (isBL) {
                // True Bladder Meridian anatomy: Inner back line (BL1..BL40), Outer back line (BL41..BL54), Lower leg (BL40 -> BL55..BL67)
                const bl40 = arr.find((x) => x.num === 40);
                const inner = arr.filter((x) => x.num <= 40).map((x) => x.pos);
                const outer = arr.filter((x) => x.num >= 41 && x.num <= 54).map((x) => x.pos);
                const lower = arr.filter((x) => x.num >= 55).map((x) => x.pos);
                if (bl40 && lower.length > 0) lower.unshift(bl40.pos);
                emitBranchTube(inner);
                emitBranchTube(outer);
                emitBranchTube(lower);
              } else {
                emitBranchTube(arr.map((x) => x.pos));
              }
            });
          }
        }

        if (focusWorldPos && fKey && fKey !== this.lastFocusKey) {
          this.lastFocusKey = fKey;
          this.flyCamTarget = focusWorldPos.clone();
          this.flyCamPos = focusWorldPos.clone().addScaledVector(focusWorldNormal, 0.48);
        }
      } else {
        if (this.acuInstMesh) {
          this.acuInstMesh.count = 0;
          this.acuInstMesh.visible = false;
        }
        if (this.lastAcuTubeKey) {
          this.lastAcuTubeKey = '';
          disposeObjectTree(this.acuTubeGroup);
          this.acuTubeGroup.clear();
          this.tubeMats.length = 0;
          this.qiFlows.length = 0;
        }
      }
      dirty = true;
    }

    // 7. 3D Acupuncture Needle Depth Simulator (updates smoothly when depthMm or angle changes!)
    const depthMm = Number(s.needleDepthMm ?? 22);
    const angleOverride = s.needleAngle as 'perp' | 'oblique' | 'flat' | undefined;
    const savedPos = this.acuGroup.userData.focusPos as T.Vector3 | undefined;
    const savedNorm = this.acuGroup.userData.focusNormal as T.Vector3 | undefined;
    const needleKey = nx && fpt && savedPos ? `${fKey}|${depthMm}|${angleOverride || ''}|${sex}|N${this.nerveHitTargets.length}` : '';
    if (needleKey !== this.lastNeedleKey) {
      this.lastNeedleKey = needleKey;
      if (needleKey && savedPos && savedNorm) {
        this.rebuildNeedleAndSimulate(
          savedPos,
          savedNorm,
          fpt,
          depthMm,
          angleOverride,
          atlas,
          pickers,
          s.zhDict || {},
          s.onNeedleReport
        );
      } else {
        this.needleGroup.clear();
        if (!nx) s.onNeedleReport?.(null);
      }
      dirty = true;
    }

    const nextAcuVis = !!s.showPoints3D && amount < 0.08 && !s.isolate && !isoExtraId;
    if (this.acuGroup.visible !== nextAcuVis || this.needleGroup.visible !== (nextAcuVis && nx)) {
      this.acuGroup.visible = nextAcuVis;
      this.needleGroup.visible = nextAcuVis && nx;
      dirty = true;
    }

    // 8. Animate surface Qi, deep internal Qi, and Living Hemodynamic blood particles ONLY on responsive hardware WebGL
    // and NEVER while the user is actively rotating/pinching the 3D view.
    const animateSurface = this.acuGroup.visible && (this.tubeMats.length > 0 || this.qiFlows.length > 0);
    const animateInternal = this.internalMeridianGroup.visible && this.internalQiFlows.length > 0;
    const animateBlood = this.liveBloodGroup.visible && this.bloodParticles.length > 0;
    const canAmbientAnimate =
      !this.isSoftwareGl &&
      !this.isUserOrbiting &&
      this.lastRafMs <= 55 &&
      this.avgRafMs <= 50 &&
      (typeof document === 'undefined' || !document.hidden);
    if ((animateSurface || animateInternal || animateBlood) && !dirty && canAmbientAnimate) {
      const now = performance.now();
      const isCompact = typeof window !== 'undefined' && window.innerWidth < 900;
      const restMs = isCompact ? 110 : this.avgRafMs <= 24 ? 55 : 120;
      if (now - this.lastPulse >= restMs) {
        this.lastPulse = now;
        const pulse = 0.62 + 0.4 * Math.sin(now * 0.0042);
        if (animateSurface) {
          for (const tm of this.tubeMats) tm.emissiveIntensity = pulse;
          const baseT = (now * 0.00018) % 1;
          for (const qf of this.qiFlows) {
            const u = (baseT + qf.offset) % 1;
            qf.curve.getPointAt(u, qf.bead.position);
          }
        }
        if (animateInternal) {
          const intT = (now * 0.00024) % 1;
          for (const qf of this.internalQiFlows) {
            const u = (intT + qf.offset) % 1;
            qf.curve.getPointAt(u, qf.bead.position);
          }
        }
        if (animateBlood) {
          const bpmScale = Math.max(0.55, Math.min(2.2, Number(s.liveBpm ?? 72) / 72));
          const sec = now * 0.001 * bpmScale;
          for (const bp of this.bloodParticles) {
            const u = (sec * bp.speed + bp.offset) % 1;
            bp.curve.getPointAt(u, bp.bead.position);
          }
        }
        dirty = true;
      }
    }

    return dirty;
  }
}
