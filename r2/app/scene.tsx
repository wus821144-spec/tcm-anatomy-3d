import { useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createExplosionLayout } from './explosion-layout';
import { decodeModelResponse } from './model-download';
import { PointerTap } from './pointer-tap';
import { SYSTEMS, type Atlas, type SceneState } from './anatomy';
import { createProceduralBump, R2OverlayEngine, type CaliperMeasurement, type CutOrganHit } from './r2-scene-core';
import { formatBilingualName } from './bilingual-dict';
import { computeBreathPhase, computeCardiacPulse } from './live-physiology';
import type { SpatialPin3D } from './study-flashcards';

export interface ObliqueClipConfig {
  enabled: boolean;
  pitch: number; // -85..85 degrees
  yaw: number; // -180..180 degrees
  value: number; // 0..1 offset along normal
  flip: boolean;
}

export interface ClippingConfig {
  axial: { enabled: boolean; value: number; flip: boolean };
  sagittal: { enabled: boolean; value: number; flip: boolean };
  coronal: { enabled: boolean; value: number; flip: boolean };
  oblique?: ObliqueClipConfig;
}

export interface ExtendedSceneState extends SceneState {
  surfaceTheme?: 'dark' | 'light';
  arMode?: boolean;
  arXray?: boolean;
  livePhysio?: boolean;
  liveBpm?: number;
  liveBreathRate?: number;
  liveBloodFlow?: boolean;
  showBoneAttachments?: boolean;
  regionalCamera?: { seq: number; targetYRatio: number; offset: [number, number, number] };
  hiddenIds?: string[];
  fadedIds?: string[];
  linkedIds?: string[];
  isolatedExtraId?: string;
  hiddenExtraIds?: string[];
  fadedExtraIds?: string[];
  peelLevel?: number; // 0 (none) -> 6 (skeleton only)
  clipping?: ClippingConfig;
  scanCutSeq?: number;
  showPoints3D?: boolean;
  showInternalMeridian?: boolean;
  showLigaments?: boolean;
  showBCun?: boolean;
  caliperMode?: boolean;
  caliperClearSeq?: number;
  pinMode?: boolean;
  customPins?: SpatialPin3D[];
  points3D?: any[];
  activeMeridian?: string;
  specialPointFilter?: string;
  highlightPointNames?: string[];
  focusPoint3D?: any;
  needleXray?: boolean;
  needleDepthMm?: number;
  needleAngle?: 'perp' | 'oblique' | 'flat';
  zhDict?: Record<string, string>;
  boneQuizMode?: boolean;
  boneQuizTarget?: string;
  showRegionColors?: boolean;
  activeRegionIndex?: number;
  selectedConceptName?: string;
  focusExtraId?: string;
  onAcupointTap?: (pt: any) => void;
  onExtraTap?: (info: any) => void;
  onExtraCatalog?: (list: any[]) => void;
  onBonePinsLoaded?: (pins: any[]) => void;
  onActiveRegionChange?: (idx: number) => void;
  onBlankTapInIsolate?: () => void;
  onNeedleReport?: (rep: any) => void;
  onCaliperUpdate?: (m: CaliperMeasurement) => void;
  onSurfacePinPicked?: (hit: { pos: [number, number, number]; normal: [number, number, number]; suggestedTitle: string }) => void;
  onCustomPinTap?: (pin: SpatialPin3D) => void;
  onCutOrgansDetected?: (hits: CutOrganHit[]) => void;
}

// Anatomical depth order for Complete-Anatomy-style Peel Slider (0=outermost -> 6=skeleton)
const SYSTEM_PEEL_DEPTH: Record<string, number> = {
  integumentary: 1,
  muscular: 2,
  'donor-muscle': 2,
  'pterygoid-reference': 2,
  arterial: 3,
  venous: 3,
  lymphatic: 3,
  nervous: 4,
  brain: 4,
  sensory: 4,
  connective: 5,
  cardiac: 5,
  respiratory: 5,
  digestive: 5,
  urinary: 5,
  endocrine: 5,
  reproductive: 5,
  pregnancy: 5,
  skeletal: 7,
  borrowed: 7,
};

interface Props {
  atlas: Atlas;
  state: ExtendedSceneState;
  onSelect: (id: string) => void;
  onProgress: (n: number) => void;
  onError: (s: string) => void;
}

export default function AnatomyScene({ atlas, state, onSelect, onProgress, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef<ExtendedSceneState>(state);
  const select = useRef(onSelect);
  latest.current = state;
  select.current = onSelect;

  useEffect(() => {
    const el = host.current!;
    let disposed = false;
    let frame = 0;
    let dirty = true;
    let ready = false;
    let lastView = '';
    let lastReset = -1;
    let lastIsolate = '';
    let lastIsolateExtra = '';
    let layoutKey = '';
    let lastTheme = '';
    let amount = 0;
    let lastState: ExtendedSceneState | null = null;
    const abort = new AbortController();

    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onError('当前设备未能初始化 WebGL 3D 引擎，请检查图形加速设置。');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, el.clientWidth < 768 ? 2 : 2.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);
    renderer.domElement.id = 'anatomy-webgl-canvas';
    renderer.domElement.setAttribute('aria-label', '交互式3D人体解剖视图：单指旋转、双指缩放、点击查看详情');

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.002, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    camera.position.set(1.35, 1.02, 3.45);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.minDistance = 0.07;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI * 0.96;
    controls.addEventListener('change', () => {
      dirty = true;
    });

    // Four real-time WebGL clipping planes (Axial Y, Sagittal X, Coronal Z, Oblique Arbitrary Angle)
    const clipAxial = new T.Plane(new T.Vector3(0, -1, 0), 10);
    const clipSagittal = new T.Plane(new T.Vector3(-1, 0, 0), 10);
    const clipCoronal = new T.Plane(new T.Vector3(0, 0, -1), 10);
    const clipOblique = new T.Plane(new T.Vector3(0, -1, 0), 10);
    const clippingPlanes = [clipAxial, clipSagittal, clipCoronal, clipOblique];

    // Studio IBL + 3-point medical lighting
    const pmrem = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();

    const hemi = new T.HemisphereLight(0xf8fafc, 0x1e293b, 1.12);
    scene.add(hemi);
    const keyLight = new T.DirectionalLight(0xfff9f2, 2.35);
    keyLight.position.set(-2.2, 4.2, 3.2);
    scene.add(keyLight);
    const rimLight = new T.DirectionalLight(0xbae6fd, 1.65);
    rimLight.position.set(2.4, 2.2, -3.2);
    scene.add(rimLight);
    const fillLight = new T.DirectionalLight(0xfde68a, 0.55);
    fillLight.position.set(0.2, -1.6, 2.5);
    scene.add(fillLight);

    // Soft radial-faded studio floor contact shadow (eliminates harsh 30m horizon edge) + refined pedestal
    const makeFloorShadowTex = (rgb: string, peakAlpha: number) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const g = c.getContext('2d');
      if (g) {
        const grad = g.createRadialGradient(128, 128, 14, 128, 128, 126);
        grad.addColorStop(0, `rgba(${rgb}, ${peakAlpha})`);
        grad.addColorStop(0.42, `rgba(${rgb}, ${(peakAlpha * 0.48).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${rgb}, ${(peakAlpha * 0.12).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
      }
      const tex = new T.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    };
    const darkFloorTex = makeFloorShadowTex('2, 6, 14', 0.72);
    const lightFloorTex = makeFloorShadowTex('15, 23, 42', 0.18);
    const groundMat = new T.MeshBasicMaterial({
      map: darkFloorTex,
      transparent: true,
      depthWrite: false,
    });
    const ground = new T.Mesh(new T.CircleGeometry(1.95, 72), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.022;
    scene.add(ground);

    const platMat = new T.MeshStandardMaterial({ color: 0x0d1422, metalness: 0.28, roughness: 0.52 });
    const platform = new T.Mesh(new T.CylinderGeometry(0.62, 0.66, 0.022, 96), platMat);
    platform.position.y = -0.013;
    scene.add(platform);

    const ringMat = new T.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.34, side: T.DoubleSide });
    const ring = new T.Mesh(new T.RingGeometry(0.575, 0.580, 128), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.001;
    scene.add(ring);

    const innerRingMat = new T.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.16, side: T.DoubleSide });
    const innerRing = new T.Mesh(new T.RingGeometry(0.48, 0.483, 128), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.001;
    scene.add(innerRing);

    const applySceneTheme = (theme: 'dark' | 'light', arActive: boolean) => {
      // Transparent WebGL clearColor lets the smooth CSS radial studio cyclorama show seamlessly behind the figure
      renderer.setClearColor(0x000000, 0);
      ground.visible = !arActive;
      platform.visible = !arActive;
      ring.visible = !arActive;
      innerRing.visible = !arActive;
      if (arActive) {
        renderer.toneMappingExposure = 1.2;
        hemi.color.set(0xffffff);
        hemi.groundColor.set(0x475569);
      } else if (theme === 'light') {
        renderer.toneMappingExposure = 1.08;
        groundMat.map = lightFloorTex;
        groundMat.needsUpdate = true;
        platMat.color.set('#f4f7fb');
        platMat.metalness = 0.08;
        platMat.roughness = 0.62;
        ringMat.color.set('#0f766e');
        ringMat.opacity = 0.28;
        innerRingMat.color.set('#64748b');
        innerRingMat.opacity = 0.16;
        hemi.color.set(0xffffff);
        hemi.groundColor.set(0x94a3b8);
      } else {
        renderer.toneMappingExposure = 1.18;
        groundMat.map = darkFloorTex;
        groundMat.needsUpdate = true;
        platMat.color.set('#0e1524');
        platMat.metalness = 0.28;
        platMat.roughness = 0.52;
        ringMat.color.set('#10b981');
        ringMat.opacity = 0.34;
        innerRingMat.color.set('#94a3b8');
        innerRingMat.opacity = 0.16;
        hemi.color.set(0xf8fafc);
        hemi.groundColor.set(0x1e293b);
      }
      dirty = true;
    };

    // GPU DataTextures for zero-overhead per-part explode, hide, fade, select, and TCM-link highlight
    const width = T.MathUtils.ceilPowerOfTwo(Math.max(1, atlas.parts.length));
    const data = new Float32Array(width * 4);
    const partTexture = new T.DataTexture(data, width, 1, T.RGBAFormat, T.FloatType);
    partTexture.needsUpdate = true;

    // selectionData: R = selected (cyan-jade), G = faded (screen-door translucency), B = linked (warm amber TCM/sinew)
    const selectedData = new Uint8Array(width * 4);
    const selectionTexture = new T.DataTexture(selectedData, width, 1);
    selectionTexture.needsUpdate = true;

    const materials: T.Material[] = [];
    const geometries: T.BufferGeometry[] = [];
    const pickers: (T.Mesh | undefined)[] = [];
    const centers = atlas.parts.map((p) =>
      new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(0.5)
    );
    const offsets: T.Vector3[] = [];
    const bounds = atlas.parts.map(
      (p) => new T.Box3(new T.Vector3().fromArray(p.bounds[0]), new T.Vector3().fromArray(p.bounds[1]))
    );
    let packingWidth = 1;
    let packingHeight = 1;

    const markerPositions = new Float32Array(atlas.parts.length * 3);
    const markerGeometry = new T.BufferGeometry();
    markerGeometry.setAttribute('position', new T.BufferAttribute(markerPositions, 3));
    const markerMaterial = new T.PointsMaterial({
      color: 0x38bdf8,
      size: 5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
    });
    markerMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;'
      );
    };
    const markers = new T.Points(markerGeometry, markerMaterial);
    markers.frustumCulled = false;
    markers.renderOrder = 10;
    markers.visible = false;
    scene.add(markers);

    const r2Engine = new R2OverlayEngine({ scene, camera, renderer, controls, clippingPlanes });

    const hover = document.createElement('div');
    hover.className = 'part-hover';
    hover.setAttribute('role', 'tooltip');
    hover.hidden = true;
    el.appendChild(hover);

    type Target = { index: number; x: number; y: number; left: number; right: number; top: number; bottom: number };
    let targets: Target[] = [];
    const projected = new T.Vector3();

    const findTarget = (x: number, y: number, radius: number) => {
      let best = -1;
      let score = Infinity;
      for (const t of targets) {
        const dx = Math.max(t.left - x, 0, x - t.right);
        const dy = Math.max(t.top - y, 0, y - t.bottom);
        const distance = Math.hypot(dx, dy);
        if (distance > radius) continue;
        const candidate = distance + Math.hypot(t.x - x, t.y - y) * 0.025;
        if (candidate < score) {
          score = candidate;
          best = t.index;
        }
      }
      return best;
    };

    const muscleBump = createProceduralBump(true);
    const boneBump = createProceduralBump(false);
    const sysMats: Record<string, T.MeshPhysicalMaterial> = {};

    // Compute exact anatomical heart & thorax centers for GPU living heartbeat & breathing deformation
    const heartBox = new T.Box3();
    const lungBox = new T.Box3();
    const wholeBox = new T.Box3();
    atlas.parts.forEach((p, idx) => {
      wholeBox.union(bounds[idx]);
      if (p.system === 'cardiac') heartBox.union(bounds[idx]);
      else if (p.system === 'respiratory' && /lung|bronch/i.test(p.name)) lungBox.union(bounds[idx]);
    });
    const wholeCenter = wholeBox.isEmpty() ? new T.Vector3(0, 0.85, 0) : wholeBox.getCenter(new T.Vector3());
    const wholeHeight = wholeBox.isEmpty() ? 1.7 : Math.max(0.8, wholeBox.max.y - wholeBox.min.y);
    const heartCenterVec = heartBox.isEmpty()
      ? new T.Vector3(wholeCenter.x + 0.02, wholeBox.min.y + wholeHeight * 0.72, wholeCenter.z + 0.04)
      : heartBox.getCenter(new T.Vector3());
    const thoraxCenterVec = lungBox.isEmpty()
      ? new T.Vector3(wholeCenter.x, wholeBox.min.y + wholeHeight * 0.74, wholeCenter.z)
      : lungBox.getCenter(new T.Vector3());
    // uLivePhysio: x=heartPulse, y=breathPhase, z=heartGlow, w=enabled
    const livePhysioUniform = { value: new T.Vector4(0, 0, 0, 0) };
    const heartOriginUniform = { value: heartCenterVec };
    const thoraxOriginUniform = { value: thoraxCenterVec };

    // Refined anatomical PBR palette + Fresnel rim + Organic Muscle-Tendon Gradation + Tissue-Aware Solid Cross-Section Caps
    const PRO_COLORS: Partial<Record<string, string>> = {
      skeletal: '#ebe3cf',
      muscular: '#a84742',
      'donor-muscle': '#a64d47',
      cardiac: '#b83d3d',
      arterial: '#d13434',
      venous: '#376da8',
      nervous: '#e5be53',
      brain: '#cfa9b6',
      respiratory: '#c98892',
      digestive: '#bd8862',
      urinary: '#a85a47',
      lymphatic: '#34d399',
      endocrine: '#d98a7c',
      reproductive: '#c48f8b',
      connective: '#e5e2d5',
      integumentary: '#c9a68a',
    };

    const materialFor = (system: string) => {
      const baseColor = PRO_COLORS[system] ?? SYSTEMS.find((s) => s.id === system)?.color ?? '#aebbb8';
      const isWetOrgan =
        system === 'arterial' ||
        system === 'venous' ||
        system === 'cardiac' ||
        system === 'digestive' ||
        system === 'urinary' ||
        system === 'respiratory';
      const physioKind =
        system === 'cardiac' ? 1.0 : system === 'respiratory' ? 2.0 : system === 'skeletal' ? 3.0 : system === 'muscular' || system === 'donor-muscle' ? 4.0 : 0.0;
      const m = new T.MeshPhysicalMaterial({
        color: baseColor,
        metalness: system === 'skeletal' ? 0.04 : 0.06,
        roughness: system === 'skeletal' ? 0.56 : isWetOrgan ? 0.30 : 0.44,
        clearcoat: isWetOrgan ? 0.64 : system === 'skeletal' ? 0.16 : 0.20,
        clearcoatRoughness: isWetOrgan ? 0.22 : 0.38,
        bumpMap: system === 'muscular' || system === 'donor-muscle' ? muscleBump : system === 'skeletal' ? boneBump : null,
        bumpScale: system === 'muscular' || system === 'donor-muscle' ? 0.0072 : 0.0034,
        side: T.DoubleSide,
        transparent: system === 'integumentary',
        opacity: system === 'integumentary' ? 0.12 : 1,
        depthWrite: system !== 'integumentary',
        clippingPlanes,
        clipShadows: true,
      });

      m.onBeforeCompile = (shader) => {
        shader.uniforms.partState = { value: partTexture };
        shader.uniforms.selectionState = { value: selectionTexture };
        shader.uniforms.stateWidth = { value: width };
        shader.uniforms.uLivePhysio = livePhysioUniform;
        shader.uniforms.uHeartCenter = heartOriginUniform;
        shader.uniforms.uThoraxCenter = thoraxOriginUniform;
        shader.uniforms.uPhysioKind = { value: physioKind };

        shader.vertexShader =
          'attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; uniform vec4 uLivePhysio; uniform vec3 uHeartCenter; uniform vec3 uThoraxCenter; uniform float uPhysioKind; varying float partVisible; varying vec3 partFlags; varying vec3 vLocalAnatPos;\n' +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5);
vec4 st = texture2D(partState, stateUv);
vLocalAnatPos = transformed;
if (uLivePhysio.w > 0.5 && length(st.xyz) < 0.02) {
  if (abs(uPhysioKind - 1.0) < 0.1) {
    // Living 3D Cardiac Systole/Diastole radial contraction around real heart centroid
    vec3 dh = transformed - uHeartCenter;
    transformed = uHeartCenter + dh * (1.0 - uLivePhysio.x * 0.068);
  } else if (abs(uPhysioKind - 2.0) < 0.1) {
    // Living 3D Pulmonary Expansion during inspiration/expiration
    vec3 dt = transformed - uThoraxCenter;
    float lungBand = smoothstep(0.28, 0.06, abs(dt.y));
    transformed.x += dt.x * uLivePhysio.y * 0.055 * lungBand;
    transformed.z += dt.z * uLivePhysio.y * 0.062 * lungBand;
    transformed.y -= uLivePhysio.y * 0.011 * lungBand;
  } else if (abs(uPhysioKind - 3.0) < 0.1) {
    // Subtle synchronized thoracic rib bucket-handle elevation
    vec3 dr = transformed - uThoraxCenter;
    float ribMask = smoothstep(0.18, 0.04, abs(dr.y)) * smoothstep(0.03, 0.12, length(dr.xz));
    transformed.xz += dr.xz * uLivePhysio.y * 0.022 * ribMask;
    transformed.y += uLivePhysio.y * 0.006 * ribMask;
  }
}
transformed += st.xyz;
partVisible = st.w;
partFlags = texture2D(selectionState, stateUv).rgb;`
        );

        shader.fragmentShader =
          'uniform vec4 uLivePhysio; uniform float uPhysioKind; varying float partVisible; varying vec3 partFlags; varying vec3 vLocalAnatPos;\n' +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
if (partVisible < 0.5) discard;
if (partFlags.g > 0.5) {
  vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
  float pat = px.x + px.y * 4.0;
  if (pat != 0.0 && pat != 5.0 && pat != 10.0 && pat != 15.0) discard;
}`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
// Organic muscle-belly-to-aponeurosis PBR gradation & bone epiphyseal warmth
if (abs(uPhysioKind - 4.0) < 0.1) {
  float tendonShift = smoothstep(0.65, 0.98, abs(sin(vLocalAnatPos.y * 22.0 + vLocalAnatPos.x * 11.0)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.78, 0.74), tendonShift * 0.18);
} else if (abs(uPhysioKind - 1.0) < 0.1 && uLivePhysio.w > 0.5) {
  diffuseColor.rgb += vec3(0.20, 0.04, 0.04) * max(0.0, uLivePhysio.z);
}
if (!gl_FrontFacing) {
  // Tissue-specific solid anatomical cross-section cap shading when sliced by clipping planes
  vec3 capTone = abs(uPhysioKind - 3.0) < 0.1
    ? vec3(0.84, 0.75, 0.58)
    : abs(uPhysioKind - 4.0) < 0.1 || abs(uPhysioKind - 1.0) < 0.1
      ? vec3(0.62, 0.22, 0.22)
      : vec3(0.72, 0.36, 0.34);
  diffuseColor.rgb = mix(diffuseColor.rgb * 0.58, capTone, 0.52);
}
if (partFlags.b > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.64, 0.12), 0.58);
}
if (partFlags.r > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.88, 0.78), 0.62);
}`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `// Subtle medical Fresnel rim highlight for anatomical depth separation
vec3 viewDir = normalize(vViewPosition);
float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0), 3.0);
gl_FragColor.rgb += mix(vec3(0.10, 0.14, 0.18), vec3(0.25, 0.92, 0.85), partFlags.r) * fresnel * (0.22 + partFlags.r * 0.45 + partFlags.b * 0.35);
#include <dithering_fragment>`
        );
      };

      sysMats[system] = m;
      materials.push(m);
      return m;
    };

    const mats = new Map(SYSTEMS.map((s) => [s.id, materialFor(s.id)]));

    let loaded = 0;
    const loadChunk = async (ci: number) => {
      const chunk = atlas.chunks[ci];
      const compressed = !!chunk.gzip && typeof DecompressionStream !== 'undefined';
      let buffer: ArrayBuffer | null = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(compressed ? chunk.gzip! : chunk.url, { signal: abort.signal });
          if (!response.ok) throw new Error(`模型分块 #${ci} 响应异常 (${response.status})`);
          buffer = await decodeModelResponse(response, chunk.bytes, compressed);
          break;
        } catch (err) {
          lastErr = err;
          if (abort.signal.aborted) return;
          await new Promise((res) => setTimeout(res, 180 * (attempt + 1)));
        }
      }
      if (!buffer) throw lastErr instanceof Error ? lastErr : new Error('离线解剖模型分块加载失败');
      if (disposed) return;

      const groups = new Map<string, T.BufferGeometry[]>();
      atlas.parts.forEach((p, i) => {
        if (p.chunk !== ci) return;
        const g = new T.BufferGeometry();
        const pa = new Float32Array(buffer, p.positions, p.vertexCount * 3);
        g.setAttribute('position', new T.BufferAttribute(pa, 3));
        g.setAttribute('normal', new T.BufferAttribute(new Int16Array(buffer, p.normals, p.vertexCount * 3), 3, true));
        g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, p.indices, p.indexCount), 1));
        const uvs = new Float32Array(p.vertexCount * 2);
        for (let ui = 0; ui < p.vertexCount; ui++) {
          uvs[ui * 2] = (pa[ui * 3] + pa[ui * 3 + 2]) * 2.5;
          uvs[ui * 2 + 1] = pa[ui * 3 + 1] * 2.5;
        }
        g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
        g.boundingBox = bounds[i].clone();
        g.computeBoundingSphere();

        const pick = new T.Mesh(g);
        pick.matrixAutoUpdate = false;
        pickers[i] = pick;
        geometries.push(g);

        g.setAttribute('partIndex', new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i), 1));
        const list = groups.get(p.system) ?? [];
        list.push(g);
        groups.set(p.system, list);
      });

      groups.forEach((gs, system) => {
        const geometry = mergeGeometries(gs, false);
        if (!geometry) throw new Error('无法组装解剖网格几何体');
        geometries.push(geometry);
        const mesh = new T.Mesh(geometry, mats.get(system as never));
        mesh.frustumCulled = false;
        mesh.userData.system = system;
        scene.add(mesh);
      });

      lastState = null;
      loaded++;
      onProgress(Math.round((loaded / atlas.chunks.length) * 100));
      dirty = true;
    };

    (async () => {
      try {
        let cursor = 0;
        await Promise.all(
          Array.from({ length: 3 }, async () => {
            while (cursor < atlas.chunks.length) {
              const i = cursor++;
              await loadChunk(i);
            }
          })
        );
        if (!disposed) {
          ready = true;
          dirty = true;
        }
      } catch (e) {
        if (!disposed) onError(e instanceof Error ? e.message : '离线解剖模型加载失败');
      }
    })();

    const fit = (view: string, extent = 0) => {
      const mobile = el.clientWidth < 768;
      const normalDistance = mobile
        ? Math.max(4.3, (1.78 * el.clientHeight) / Math.max(160, el.clientHeight - 310) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))))
        : 3.75;
      const reservedHeight = mobile ? 320 : 240;
      const availableAspect = Math.max(0.35, (el.clientWidth - (mobile ? 40 : 340)) / Math.max(160, el.clientHeight - reservedHeight));
      const atlasDistance =
        (Math.max(packingHeight, packingWidth / availableAspect) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))) *
        (el.clientHeight / Math.max(160, el.clientHeight - reservedHeight)) *
        1.08;
      const distance = T.MathUtils.lerp(normalDistance, Math.max(0.2, atlasDistance), extent);
      if (extent > 0.8) view = 'front';
      const direction =
        view === 'front'
          ? new T.Vector3(0, 0.02, 1)
          : view === 'back'
            ? new T.Vector3(0, 0.02, -1)
            : view === 'side'
              ? new T.Vector3(1, 0.02, 0)
              : new T.Vector3(0.35, 0.06, 1).normalize();
      controls.target.set(extent > 0.1 && el.clientWidth > 767 ? -packingWidth * 0.12 : 0, extent > 0.1 || mobile ? 0.86 : 0.78, 0);
      camera.position.copy(controls.target).addScaledVector(direction, distance);
      controls.update();
      dirty = true;
    };

    const resize = () => {
      layoutKey = '';
      lastState = null;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, el.clientWidth < 768 || el.clientHeight < 600 ? 1.5 : 2.2));
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      fit(latest.current.view, amount);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const raycaster = new T.Raycaster();
    const pointer = new T.Vector2();
    const tap = new PointerTap();
    const worldBox = new T.Box3();
    const hitPoint = new T.Vector3();

    const down = (e: PointerEvent) => {
      hover.hidden = true;
      tap.down(e.pointerId, e.clientX, e.clientY, e.pointerType === 'touch' ? 12 : 5);
    };

    const move = (e: PointerEvent) => {
      tap.move(e.pointerId, e.clientX, e.clientY);
      if (e.buttons || amount < 0.5 || e.pointerType === 'touch') {
        hover.hidden = true;
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const index = findTarget(x, y, 12);
      hover.hidden = index < 0;
      renderer.domElement.style.cursor = index < 0 ? 'grab' : 'pointer';
      if (index >= 0) {
        hover.textContent = formatBilingualName(atlas.parts[index].name, latest.current.zhDict || {});
        hover.style.left = `${Math.max(8, Math.min(x + 14, el.clientWidth - 260))}px`;
        hover.style.top = `${Math.max(8, Math.min(y + 18, el.clientHeight - 55))}px`;
      }
    };

    const cancel = (e: PointerEvent) => tap.cancel(e.pointerId);

    const up = (e: PointerEvent) => {
      const validTap = tap.up(e.pointerId, e.clientX, e.clientY);
      if (!validTap || !ready) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);

      let nearest = Infinity;
      let nearestRawDist = Infinity;
      let nearestPoint: T.Vector3 | null = null;
      let nearestNormal = new T.Vector3(0, 0, 1);
      let found = -1;
      const hasSolid = atlas.parts.some((p, i) => p.system !== 'integumentary' && data[i * 4 + 3] > 0.5);
      const s = latest.current;
      const fadedSet = new Set(s.fadedIds || []);
      const visArrTap = Array.isArray(s.visible) ? s.visible : [];
      const isMuscleXray =
        visArrTap.includes('muscular') &&
        (!!s.needleXray ||
          !!s.showInternalMeridian ||
          !!s.arXray ||
          (!!s.livePhysio && !!s.liveBloodFlow));

      pickers.forEach((mesh, i) => {
        if (!mesh || data[i * 4 + 3] < 0.5 || (hasSolid && atlas.parts[i].system === 'integumentary')) return;
        worldBox.copy(bounds[i]).translate(mesh.position);
        if (!raycaster.ray.intersectBox(worldBox, hitPoint)) return;
        const hits = raycaster.intersectObject(mesh, false);
        if (!hits.length) return;
        // Skip hits clipped out by any active clipping plane (Axial, Sagittal, Coronal, Oblique)
        for (const h of hits) {
          if (clippingPlanes.some((pl) => pl.distanceToPoint(h.point) < 0)) {
            continue;
          }
          // Deprioritize faded structures AND system-level X-Ray translucent muscles so users click right through to deep organs!
          const isXrayMusc = isMuscleXray && (atlas.parts[i].system === 'muscular' || atlas.parts[i].system === 'donor-muscle');
          const effDist = h.distance + (fadedSet.has(atlas.parts[i].id) || isXrayMusc ? 0.35 : 0);
          if (effDist < nearest) {
            nearest = effDist;
            nearestRawDist = effDist;
            nearestPoint = h.point.clone();
            if (h.face?.normal) {
              nearestNormal.copy(h.face.normal).transformDirection(mesh.matrixWorld).normalize();
            } else {
              nearestNormal.set(0, 0, 1);
            }
            found = i;
          }
          break;
        }
      });

      // 3D Two-Point Free Distance Caliper Mode
      if (s.caliperMode) {
        const extraSurf = r2Engine.pickExtraSurfacePoint(raycaster);
        let chosenPt: T.Vector3 | null = null;
        let chosenLabel = '';
        if (extraSurf && (!nearestPoint || extraSurf.distance <= nearestRawDist + 0.006)) {
          chosenPt = extraSurf.point;
          chosenLabel = extraSurf.label;
        } else if (nearestPoint && found >= 0) {
          chosenPt = nearestPoint;
          chosenLabel = formatBilingualName(atlas.parts[found].name, s.zhDict || {}).split(' · ')[0];
        }
        if (chosenPt) {
          r2Engine.addCaliperPoint(chosenPt, chosenLabel, s.onCaliperUpdate);
          dirty = true;
        }
        return;
      }

      // 3D Custom Spatial Text Pin Placement Mode
      if (s.pinMode) {
        const extraSurf = r2Engine.pickExtraSurfacePoint(raycaster);
        let chosenPt: T.Vector3 | null = null;
        let chosenNrm = new T.Vector3(0, 0, 1);
        let suggestedTitle = '解剖标注';
        if (extraSurf && (!nearestPoint || extraSurf.distance <= nearestRawDist + 0.006)) {
          chosenPt = extraSurf.point;
          chosenNrm = extraSurf.normal;
          suggestedTitle = extraSurf.label;
        } else if (nearestPoint && found >= 0) {
          chosenPt = nearestPoint;
          chosenNrm = nearestNormal.clone();
          suggestedTitle = formatBilingualName(atlas.parts[found].name, s.zhDict || {}).split(' · ')[0];
        }
        if (chosenPt) {
          s.onSurfacePinPicked?.({
            pos: [
              Number(chosenPt.x.toFixed(4)),
              Number(chosenPt.y.toFixed(4)),
              Number(chosenPt.z.toFixed(4)),
            ],
            normal: [
              Number(chosenNrm.x.toFixed(4)),
              Number(chosenNrm.y.toFixed(4)),
              Number(chosenNrm.z.toFixed(4)),
            ],
            suggestedTitle,
          });
          dirty = true;
        }
        return;
      }

      // Unified depth-sorted overlay picking (Custom Pins -> Bone Pins -> Acupoints -> Foreground Z-Anatomy -> Blank Isolate Tap)
      const overlayHandled = r2Engine.handleUnifiedTap(e, raycaster, nearestRawDist, found >= 0, isMuscleXray);
      if (overlayHandled) {
        hover.hidden = true;
        dirty = true;
        return;
      }

      if (found < 0 && amount > 0.45) {
        found = findTarget(e.clientX - rect.left, e.clientY - rect.top, e.pointerType === 'touch' ? 24 : 16);
      }
      if (found >= 0) {
        hover.hidden = true;
        select.current(atlas.parts[found].id);
      }
    };

    let regFlyPos: T.Vector3 | null = null;
    let regFlyTarget: T.Vector3 | null = null;
    const cancelRegFly = () => {
      regFlyPos = null;
      regFlyTarget = null;
    };

    renderer.domElement.addEventListener('pointerdown', down);
    renderer.domElement.addEventListener('pointerdown', cancelRegFly);
    renderer.domElement.addEventListener('wheel', cancelRegFly, { passive: true });
    renderer.domElement.addEventListener('pointermove', move);
    renderer.domElement.addEventListener('pointerup', up);
    renderer.domElement.addEventListener('pointercancel', cancel);

    const clock = new T.Clock();
    const glCtx = renderer.getContext();
    const glDbg = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glRendererStr = String(
      (glDbg ? glCtx.getParameter(glDbg.UNMASKED_RENDERER_WEBGL) : '') || glCtx.getParameter(glCtx.RENDERER) || ''
    );
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|software|mesa offscreen|microsoft basic/i.test(glRendererStr);
    let prevRafNow = performance.now();
    let lastPhysioRender = 0;
    let lastLiveEnabled = false;
    let lastRegionalSeq = 0;
    let lastExtent = -1;
    let lastClipKey = '';
    let lastScanCutSeq = 0;

    const animate = () => {
      if (disposed) return;
      frame = requestAnimationFrame(animate);
      const rafNow = performance.now();
      const rafDelta = rafNow - prevRafNow;
      r2Engine.reportFramePacing(rafDelta, isSoftwareGl);
      prevRafNow = rafNow;
      const dt = Math.min(clock.getDelta(), 0.05);
      const s = latest.current;

      // Sync theme (Dark Carbon vs Light Clinical vs Live AR Pass-Through)
      const theme = s.surfaceTheme === 'light' ? 'light' : 'dark';
      const arActive = !!s.arMode;
      const themeKey = `${theme}|${arActive ? 'AR' : 'STD'}`;
      if (themeKey !== lastTheme) {
        lastTheme = themeKey;
        applySceneTheme(theme, arActive);
      }

      // Sync Regional Anatomy Camera Preset framing (smooth damped fly-in on hardware GPU, crisp snap on software GL)
      const regCam = s.regionalCamera;
      if (regCam && regCam.seq !== lastRegionalSeq && ready) {
        lastRegionalSeq = regCam.seq;
        const tgtY = wholeBox.min.y + wholeHeight * regCam.targetYRatio;
        const tgt = new T.Vector3(wholeCenter.x, tgtY, wholeCenter.z);
        const dstPos = new T.Vector3(tgt.x + regCam.offset[0], tgt.y + regCam.offset[1], tgt.z + regCam.offset[2]);
        if (isSoftwareGl) {
          controls.target.copy(tgt);
          camera.position.copy(dstPos);
          controls.update();
          regFlyPos = null;
          regFlyTarget = null;
        } else {
          regFlyTarget = tgt;
          regFlyPos = dstPos;
        }
        dirty = true;
      }
      if (regFlyPos && regFlyTarget) {
        const alpha = 1 - Math.exp(-8.5 * Math.max(0.016, dt));
        camera.position.lerp(regFlyPos, alpha);
        controls.target.lerp(regFlyTarget, alpha);
        controls.update();
        if (camera.position.distanceTo(regFlyPos) < 0.008 && controls.target.distanceTo(regFlyTarget) < 0.008) {
          camera.position.copy(regFlyPos);
          controls.target.copy(regFlyTarget);
          regFlyPos = null;
          regFlyTarget = null;
        }
        dirty = true;
      }

      // Sync Living 3D Heartbeat & Breathing GPU Uniforms
      const liveOn = !!s.livePhysio && ready && amount < 0.08;
      if (liveOn !== lastLiveEnabled) {
        lastLiveEnabled = liveOn;
        if (!liveOn) {
          livePhysioUniform.value.set(0, 0, 0, 0);
        } else {
          livePhysioUniform.value.set(0.65, 0.55, 0.65, 1);
        }
        dirty = true;
      }
      if (liveOn && !isSoftwareGl && rafDelta <= 55 && (typeof document === 'undefined' || !document.hidden)) {
        if (rafNow - lastPhysioRender >= 33) {
          lastPhysioRender = rafNow;
          const tSec = rafNow * 0.001;
          const hp = computeCardiacPulse(tSec, s.liveBpm ?? 72);
          const bp = computeBreathPhase(tSec, s.liveBreathRate ?? 14);
          livePhysioUniform.value.set(hp, bp, Math.max(0, hp), 1);
          dirty = true;
        }
      }

      // Sync Real-Time 4-Plane Clipping (Adaptive to actual Male/Female wholeBox bounds)
      const clip = s.clipping;
      const ob = clip?.oblique;
      const clipKey = clip
        ? `${clip.axial.enabled}:${clip.axial.value}:${clip.axial.flip}|${clip.sagittal.enabled}:${clip.sagittal.value}:${clip.sagittal.flip}|${clip.coronal.enabled}:${clip.coronal.value}:${clip.coronal.flip}|${ob?.enabled ? 1 : 0}:${ob?.pitch ?? 30}:${ob?.yaw ?? 35}:${ob?.value ?? 0.5}:${ob?.flip ? 1 : 0}`
        : 'none';
      if (clipKey !== lastClipKey) {
        lastClipKey = clipKey;
        const bMinY = wholeBox.isEmpty() ? 0.0 : wholeBox.min.y - 0.02;
        const bMaxY = wholeBox.isEmpty() ? 1.72 : wholeBox.max.y + 0.02;
        const bMinX = wholeBox.isEmpty() ? -0.42 : Math.max(-0.48, wholeBox.min.x - 0.02);
        const bMaxX = wholeBox.isEmpty() ? 0.42 : Math.min(0.48, wholeBox.max.x + 0.02);
        const bMinZ = wholeBox.isEmpty() ? -0.22 : wholeBox.min.z - 0.02;
        const bMaxZ = wholeBox.isEmpty() ? 0.22 : wholeBox.max.z + 0.02;
        const obSpan = Math.max(0.55, wholeHeight * 0.46);

        if (clip?.axial.enabled) {
          const y = T.MathUtils.lerp(bMinY, bMaxY, clip.axial.value);
          clipAxial.normal.set(0, clip.axial.flip ? 1 : -1, 0);
          clipAxial.constant = clip.axial.flip ? -y : y;
        } else {
          clipAxial.normal.set(0, -1, 0);
          clipAxial.constant = 10;
        }
        if (clip?.sagittal.enabled) {
          const x = T.MathUtils.lerp(bMinX, bMaxX, clip.sagittal.value);
          clipSagittal.normal.set(clip.sagittal.flip ? 1 : -1, 0, 0);
          clipSagittal.constant = clip.sagittal.flip ? -x : x;
        } else {
          clipSagittal.normal.set(-1, 0, 0);
          clipSagittal.constant = 10;
        }
        if (clip?.coronal.enabled) {
          const z = T.MathUtils.lerp(bMinZ, bMaxZ, clip.coronal.value);
          clipCoronal.normal.set(0, 0, clip.coronal.flip ? 1 : -1);
          clipCoronal.constant = clip.coronal.flip ? -z : z;
        } else {
          clipCoronal.normal.set(0, 0, -1);
          clipCoronal.constant = 10;
        }
        if (ob?.enabled) {
          const pRad = T.MathUtils.degToRad(ob.pitch);
          const yRad = T.MathUtils.degToRad(ob.yaw);
          const sgn = ob.flip ? -1 : 1;
          clipOblique.normal
            .set(Math.cos(pRad) * Math.sin(yRad) * sgn, Math.sin(pRad) * sgn, Math.cos(pRad) * Math.cos(yRad) * sgn)
            .normalize();
          const distOffset = T.MathUtils.lerp(-obSpan, obSpan, ob.value);
          const coplanarPt = wholeCenter.clone().addScaledVector(clipOblique.normal, -distOffset);
          clipOblique.setFromNormalAndCoplanarPoint(clipOblique.normal, coplanarPt);
        } else {
          clipOblique.normal.set(0, -1, 0);
          clipOblique.constant = 10;
        }
        dirty = true;
      }

      // Sliced-Organ Auto-Detector: intersect active clipping planes against all visible 3D organs & Z-Anatomy structures
      const scanSeq = Number(s.scanCutSeq || 0);
      if (ready && scanSeq !== lastScanCutSeq) {
        lastScanCutSeq = scanSeq;
        const activePlanes: T.Plane[] = [];
        if (clip?.axial.enabled) activePlanes.push(clipAxial);
        if (clip?.sagittal.enabled) activePlanes.push(clipSagittal);
        if (clip?.coronal.enabled) activePlanes.push(clipCoronal);
        if (ob?.enabled) activePlanes.push(clipOblique);

        if (!activePlanes.length) {
          s.onCutOrgansDetected?.([]);
        } else {
          const tmpBox = new T.Box3();
          const tmpC = new T.Vector3();
          const seen = new Set<string>();
          const hits: CutOrganHit[] = [];
          const dict = s.zhDict || {};
          atlas.parts.forEach((p, i) => {
            const mesh = pickers[i];
            if (!mesh || data[i * 4 + 3] < 0.5 || p.system === 'integumentary') return;
            tmpBox.copy(bounds[i]).translate(mesh.position);
            let bestDist = Infinity;
            for (const pl of activePlanes) {
              if (pl.intersectsBox(tmpBox)) {
                tmpBox.getCenter(tmpC);
                bestDist = Math.min(bestDist, Math.abs(pl.distanceToPoint(tmpC)));
              }
            }
            if (bestDist < Infinity) {
              const zh = formatBilingualName(p.name, dict);
              const shortKey = zh.split(' · ')[0];
              if (!seen.has(shortKey)) {
                seen.add(shortKey);
                const sysObj = SYSTEMS.find((sys) => sys.id === p.system);
                hits.push({
                  id: p.id,
                  name: zh,
                  system: sysObj?.name || p.system,
                  isExtra: false,
                  distFromPlane: bestDist,
                });
              }
            }
          });
          const extraHits = r2Engine.scanCutExtraOrgans(activePlanes);
          for (const eh of extraHits) {
            const shortKey = eh.name.split(' · ')[0];
            if (!seen.has(shortKey)) {
              seen.add(shortKey);
              hits.push(eh);
            }
          }
          hits.sort((a, b) => a.distFromPlane - b.distFromPlane);
          s.onCutOrgansDetected?.(hits.slice(0, 24));
        }
      }

      const changed =
        lastState?.visible !== s.visible ||
        lastState?.selected !== s.selected ||
        lastState?.isolate !== s.isolate ||
        lastState?.isolatedExtraId !== s.isolatedExtraId ||
        lastState?.hiddenIds !== s.hiddenIds ||
        lastState?.fadedIds !== s.fadedIds ||
        lastState?.linkedIds !== s.linkedIds ||
        lastState?.peelLevel !== s.peelLevel;

      const moving = Math.abs(amount - s.explode) > 0.0001;
      if (moving) {
        amount = T.MathUtils.damp(amount, s.explode, 8, dt);
        dirty = true;
      }

      if (changed || moving || lastExtent < 0) {
        const visible = new Set(s.visible);
        const selection = new Set(s.selected);
        const hiddenSet = new Set(s.hiddenIds || []);
        const fadedSet = new Set(s.fadedIds || []);
        const linkedSet = new Set(s.linkedIds || []);
        const peel = Number(s.peelLevel || 0);
        const hasExtraIso = !!s.isolatedExtraId;

        const isPartVisible = (p: any) => {
          if (hasExtraIso) return false;
          if (s.isolate) return selection.has(p.id);
          if (hiddenSet.has(p.id) && !selection.has(p.id)) return false;
          if (peel > 0 && !selection.has(p.id) && !linkedSet.has(p.id)) {
            const depth = SYSTEM_PEEL_DEPTH[p.system] ?? 5;
            if (depth <= peel) return false;
          }
          return visible.has(p.system) || selection.has(p.id) || linkedSet.has(p.id);
        };

        const visibleParts = atlas.parts.filter(isPartVisible);
        const nextLayoutKey = visibleParts.map((p) => p.id).join(',') + ':' + camera.aspect.toFixed(3);
        if (nextLayoutKey !== layoutKey) {
          const layout = createExplosionLayout(visibleParts, camera.aspect);
          packingWidth = layout.width;
          packingHeight = layout.height;
          atlas.parts.forEach((p, i) => {
            const cell = layout.cells.get(p.id);
            offsets[i] = cell ? new T.Vector3(cell.x, cell.y + 0.85, 0) : centers[i].clone();
          });
          layoutKey = nextLayoutKey;
          if (amount > 0.05 && !s.isolate && !hasExtraIso) fit(s.view, Math.max(0, (amount - 0.3) / 0.7));
        }

        atlas.parts.forEach((p, i) => {
          const c = centers[i];
          const destination = offsets[i];
          let dx = 0;
          let dy = 0;
          let dz = 0;
          if (amount <= 0.45) {
            const t = amount / 0.45;
            const group = SYSTEMS.findIndex((sys) => sys.id === p.system);
            const angle = (group / SYSTEMS.length) * Math.PI * 2;
            dx = Math.sin(angle) * t * 0.48;
            dy = (c.y - 0.85) * t * 0.28;
            dz = Math.cos(angle) * t * 0.48;
          } else {
            const t = (amount - 0.45) / 0.55;
            const group = SYSTEMS.findIndex((sys) => sys.id === p.system);
            const angle = (group / SYSTEMS.length) * Math.PI * 2;
            dx = T.MathUtils.lerp(Math.sin(angle) * 0.48, destination.x - c.x, t);
            dy = T.MathUtils.lerp((c.y - 0.85) * 0.28, destination.y - c.y, t);
            dz = T.MathUtils.lerp(Math.cos(angle) * 0.48, -c.z, t);
          }

          const selected = selection.has(p.id);
          const visFlag = isPartVisible(p) ? 1 : 0;
          data.set([dx, dy, dz, visFlag], i * 4);
          selectedData[i * 4] = selected ? 255 : 0;
          selectedData[i * 4 + 1] = !s.isolate && fadedSet.has(p.id) ? 255 : 0;
          selectedData[i * 4 + 2] = linkedSet.has(p.id) ? 255 : 0;
          selectedData[i * 4 + 3] = 255;

          markerPositions.set(visFlag > 0.5 ? [c.x + dx, c.y + dy, c.z + dz] : [10000, 10000, 10000], i * 3);
          const mesh = pickers[i];
          if (mesh) {
            mesh.position.set(dx, dy, dz);
            mesh.visible = visFlag > 0.5;
            mesh.updateMatrix();
            mesh.updateMatrixWorld(true);
          }
        });

        partTexture.needsUpdate = true;
        selectionTexture.needsUpdate = true;
        markerGeometry.attributes.position.needsUpdate = true;
        lastState = s;
        lastExtent = amount;
        dirty = true;
      }

      if (s.view !== lastView || s.reset !== lastReset) {
        controls.minDistance = 0.07;
        fit(s.view, amount);
        lastView = s.view;
        lastReset = s.reset;
      }
      if (moving && !s.isolate && !s.isolatedExtraId) {
        fit(amount > 0.5 ? 'front' : s.view, Math.max(0, (amount - 0.3) / 0.7));
      }

      const curExtraIso = String(s.isolatedExtraId || '');
      if (curExtraIso !== lastIsolateExtra) {
        if (!curExtraIso && lastIsolateExtra && !s.isolate) {
          controls.minDistance = 0.07;
          fit(s.view, amount);
        }
        lastIsolateExtra = curExtraIso;
        dirty = true;
      }

      const isolateKey = s.isolate ? `${s.selected.join(',')}:${s.reset}:${s.inspectorOpen}:${camera.aspect}` : '';
      if (isolateKey !== lastIsolate || (s.isolate && moving)) {
        if (s.isolate) {
          const box = new T.Box3();
          atlas.parts.forEach((p, i) => {
            if (s.selected.includes(p.id)) {
              box.union(bounds[i].clone().translate(new T.Vector3(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])));
            }
          });
          if (!box.isEmpty()) {
            const center = box.getCenter(new T.Vector3());
            const size = box.getSize(new T.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.01);
            const w = el.clientWidth;
            const h = el.clientHeight;
            const mobile = w < 768;
            const availableWidth = Math.max(180, w - (mobile ? 40 : 380));
            const availableHeight = Math.max(160, h - (mobile ? 330 : 260));
            const distance = Math.max(
              0.025,
              (Math.max((size.y * h) / availableHeight, ((size.x * w) / availableWidth) / camera.aspect, size.z) /
                (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))) *
                1.56
            );
            controls.minDistance = Math.max(0.012, Math.min(0.07, maxDim * 0.45));
            controls.maxDistance = Math.max(36, distance * 2.4);
            controls.target.copy(center);
            camera.position.copy(center).add(new T.Vector3(0.2, 0.1, 1).normalize().multiplyScalar(distance));
            controls.update();
            dirty = true;
          }
        } else if (lastIsolate) {
          controls.minDistance = 0.07;
          camera.clearViewOffset();
          fit(s.view, amount);
        }
        lastIsolate = isolateKey;
      }

      if (
        r2Engine.tick({
          ready,
          sex: 'male',
          state: s,
          amount,
          atlas,
          pickers,
          bounds,
          sysMats,
          requestRender: () => {
            dirty = true;
          },
        })
      ) {
        dirty = true;
      }

      const anyIso = !!s.isolate || !!s.isolatedExtraId;
      controls.enableRotate = amount < 0.8;
      controls.mouseButtons.LEFT = amount < 0.8 ? T.MOUSE.ROTATE : T.MOUSE.PAN;
      controls.touches.ONE = amount < 0.8 ? T.TOUCH.ROTATE : T.TOUCH.PAN;
      ground.visible = platform.visible = ring.visible = innerRing.visible = amount < 0.5 && !anyIso && !arActive;
      markers.visible = amount > 0.75;
      controls.autoRotate = s.rotate && !anyIso && amount < 0.4;
      controls.autoRotateSpeed = 0.65;
      controls.update();
      if (controls.autoRotate) dirty = true;

      if (dirty) {
        renderer.render(scene, camera);
        targets = [];
        if (amount > 0.45) {
          const hasSolid = atlas.parts.some((p, i) => p.system !== 'integumentary' && data[i * 4 + 3] > 0.5);
          atlas.parts.forEach((p, i) => {
            if (data[i * 4 + 3] < 0.5 || (hasSolid && p.system === 'integumentary')) return;
            let left = Infinity;
            let right = -Infinity;
            let top = Infinity;
            let bottom = -Infinity;
            for (let corner = 0; corner < 8; corner++) {
              projected
                .set(
                  p.bounds[corner & 1 ? 1 : 0][0] + data[i * 4],
                  p.bounds[corner & 2 ? 1 : 0][1] + data[i * 4 + 1],
                  p.bounds[corner & 4 ? 1 : 0][2] + data[i * 4 + 2]
                )
                .project(camera);
              const x = ((projected.x + 1) * el.clientWidth) / 2;
              const y = ((1 - projected.y) * el.clientHeight) / 2;
              left = Math.min(left, x);
              right = Math.max(right, x);
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
            }
            projected
              .copy(centers[i])
              .add(new T.Vector3(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]))
              .project(camera);
            if (projected.z < -1 || projected.z > 1) return;
            targets.push({
              index: i,
              x: ((projected.x + 1) * el.clientWidth) / 2,
              y: ((1 - projected.y) * el.clientHeight) / 2,
              left,
              right,
              top,
              bottom,
            });
          });
        }
        dirty = false;
      }
    };
    animate();

    const contextLost = (e: Event) => {
      e.preventDefault();
      onError('设备暂停了 3D 上下文，请点击重新加载恢复视图。');
    };
    renderer.domElement.addEventListener('webglcontextlost', contextLost);

    return () => {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', cancelRegFly);
      renderer.domElement.removeEventListener('wheel', cancelRegFly);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      r2Engine.dispose();
      muscleBump.dispose();
      boneBump.dispose();
      darkFloorTex.dispose();
      lightFloorTex.dispose();
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      env.dispose();
      partTexture.dispose();
      selectionTexture.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
      hover.remove();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [atlas]);

  return <div className="scene" ref={host} />;
}
