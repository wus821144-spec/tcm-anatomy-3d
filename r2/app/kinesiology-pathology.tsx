import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Activity, AlertTriangle, Pause, Play, Sparkles } from 'lucide-react';

export interface KinesiologyDemo {
  id: string;
  title: string;
  en: string;
  joint: string;
  axis: 'x' | 'y' | 'z';
  minDeg: number;
  maxDeg: number;
  agonists: string[];
  antagonists: string[];
  muscleKeywords: string[];
  tcmMeridian: string;
  tcmPoints: string[];
  biomechanics: string;
}

export const KINESIOLOGY_DEMOS: KinesiologyDemo[] = [
  {
    id: 'elbow_flex',
    title: '肘关节屈伸',
    en: 'Elbow Flexion / Extension',
    joint: '肱尺与肱桡关节',
    axis: 'x',
    minDeg: 0,
    maxDeg: 135,
    agonists: ['肱二头肌', '肱肌', '肱桡肌'],
    antagonists: ['肱三头肌', '肘肌'],
    muscleKeywords: ['biceps brachii', 'brachialis', 'triceps', 'brachioradialis'],
    tcmMeridian: '手太阴肺经 / 手厥阴心包经',
    tcmPoints: ['尺泽', '曲泽', '曲池', '天井'],
    biomechanics: '屈肘时前侧肱二头肌/肱肌向心缩短变粗（红色高亮），后侧肱三头肌离心拉长稳定（蓝色高亮）。',
  },
  {
    id: 'shoulder_abd',
    title: '肩关节外展',
    en: 'Shoulder Abduction',
    joint: '盂肱关节与肩胛胸壁关节',
    axis: 'z',
    minDeg: 0,
    maxDeg: 150,
    agonists: ['冈上肌 (0–15°)', '三角肌中束 (15–90°)', '前锯肌/斜方肌 (>90°)'],
    antagonists: ['胸大肌', '背阔肌', '大圆肌'],
    muscleKeywords: ['deltoid', 'supraspinatus', 'pectoralis major', 'latissimus'],
    tcmMeridian: '手阳明大肠经 / 手少阳三焦经',
    tcmPoints: ['肩髃', '肩髎', '巨骨', '天宗'],
    biomechanics: '遵循 2:1 肩肱节律：冈上肌先启动外展并将肱骨头压紧于关节盂，三角肌中束接力上举至水平。',
  },
  {
    id: 'forearm_pro_sup',
    title: '前臂旋前与旋后',
    en: 'Forearm Pronation / Supination',
    joint: '上/下尺桡关节',
    axis: 'y',
    minDeg: -80,
    maxDeg: 85,
    agonists: ['旋前圆肌', '旋前方肌'],
    antagonists: ['旋后肌', '肱二头肌'],
    muscleKeywords: ['pronator', 'supinator', 'biceps brachii'],
    tcmMeridian: '手阳明大肠经 / 手少阳三焦经',
    tcmPoints: ['手三里', '支沟', '外关', '列缺'],
    biomechanics: '桡骨绕尺骨远端做扇形交叉旋转；肱二头肌在屈肘 90° 时产生最强旋后力矩。',
  },
  {
    id: 'wrist_flex_ext',
    title: '腕关节屈伸',
    en: 'Wrist Flexion / Extension',
    joint: '桡腕关节',
    axis: 'x',
    minDeg: -70,
    maxDeg: 75,
    agonists: ['桡侧腕屈肌', '尺侧腕屈肌', '掌长肌'],
    antagonists: ['桡侧腕长/短伸肌', '尺侧腕伸肌'],
    muscleKeywords: ['flexor carpi', 'extensor carpi', 'palmaris'],
    tcmMeridian: '手厥阴心包经 / 手少阴心经',
    tcmPoints: ['大陵', '内关', '神门', '阳溪'],
    biomechanics: '掌屈时屈肌腱经腕管滑动，腕管狭小或过度劳损易卡压正中神经。',
  },
  {
    id: 'hip_flex_ext',
    title: '髋关节屈伸',
    en: 'Hip Flexion / Extension',
    joint: '髋臼股骨球窝关节',
    axis: 'x',
    minDeg: -20,
    maxDeg: 115,
    agonists: ['髂腰肌', '股直肌', '缝匠肌'],
    antagonists: ['臀大肌', '腘绳肌群'],
    muscleKeywords: ['psoas', 'iliacus', 'rectus femoris', 'gluteus maximus', 'biceps femoris'],
    tcmMeridian: '足少阳胆经 / 足太阳膀胱经',
    tcmPoints: ['环跳', '居髎', '承扶', '髀关'],
    biomechanics: '髂腰肌跨腰椎与股骨小转子产生核心屈髋力；久坐致髂腰肌短缩并抑制臀大肌，引发下腰痛。',
  },
  {
    id: 'knee_flex_ext',
    title: '膝关节屈伸',
    en: 'Knee Flexion / Extension',
    joint: '股胫与髌股关节',
    axis: 'x',
    minDeg: 0,
    maxDeg: 135,
    agonists: ['股四头肌 (伸膝)', '阔筋膜张肌'],
    antagonists: ['股二头肌', '半腱肌', '半膜肌', '腓肠肌'],
    muscleKeywords: ['rectus femoris', 'vastus', 'biceps femoris', 'semitendinosus', 'gastrocnemius'],
    tcmMeridian: '足阳明胃经 / 足太阳膀胱经',
    tcmPoints: ['血海', '梁丘', '犊鼻', '委中'],
    biomechanics: '伸膝末期伴随股骨内旋“螺旋归位（Screw-home）”锁定机制，由前交叉韧带与腘肌协同解锁。',
  },
  {
    id: 'ankle_dorsi_plantar',
    title: '踝关节背屈与跖屈',
    en: 'Ankle Dorsiflexion / Plantarflexion',
    joint: '距小腿（踝）关节',
    axis: 'x',
    minDeg: -45,
    maxDeg: 25,
    agonists: ['胫骨前肌 (背屈)', '趾长伸肌'],
    antagonists: ['腓肠肌', '比目鱼肌 (跖屈)'],
    muscleKeywords: ['tibialis anterior', 'gastrocnemius', 'soleus'],
    tcmMeridian: '足阳明胃经 / 足太阳膀胱经',
    tcmPoints: ['足三里', '解溪', '承山', '昆仑', '太溪'],
    biomechanics: '腓总神经受损将导致胫骨前肌瘫痪而出现“足下垂（跨阈步态）”。',
  },
  {
    id: 'cervical_rot',
    title: '颈椎旋转与侧屈',
    en: 'Cervical Rotation & Lateral Flexion',
    joint: '寰枢关节与颈椎小关节',
    axis: 'y',
    minDeg: -70,
    maxDeg: 70,
    agonists: ['对侧胸锁乳突肌', '同侧头夹肌'],
    antagonists: ['同侧胸锁乳突肌', '前/中斜角肌'],
    muscleKeywords: ['sternocleidomastoid', 'splenius', 'scalen'],
    tcmMeridian: '足少阳胆经 / 手太阳小肠经',
    tcmPoints: ['风池', '完骨', '天窗', '后溪'],
    biomechanics: '约 50% 颈部旋转发生于 C1–C2 寰枢关节；胸锁乳突肌单侧收缩使头向同侧屈、面部转向对侧。',
  },
  {
    id: 'lumbar_flex_ext',
    title: '腰椎屈伸稳定',
    en: 'Lumbar Flexion / Extension',
    joint: 'L1–S1 椎间盘与关节突',
    axis: 'x',
    minDeg: -25,
    maxDeg: 60,
    agonists: ['腹直肌', '腹内外斜肌'],
    antagonists: ['竖脊肌', '腰方肌', '多裂肌'],
    muscleKeywords: ['rectus abdominis', 'iliocostalis', 'longissimus', 'semispinalis', 'spinalis', 'quadratus lumborum'],
    tcmMeridian: '督脉 / 足太阳膀胱经',
    tcmPoints: ['命门', '腰阳关', '肾俞', '委中'],
    biomechanics: '弯腰负重时 L4–L5/L5–S1 椎间盘后纤维环承受剪切压力剧增，多裂肌与腹横肌构成深层核心护腰带。',
  },
  {
    id: 'tmj_chew',
    title: '颞下颌咀嚼运动',
    en: 'TMJ Elevation / Depression',
    joint: '颞下颌关节 (TMJ)',
    axis: 'x',
    minDeg: 0,
    maxDeg: 40,
    agonists: ['咬肌', '颞肌', '翼内肌 (闭口)'],
    antagonists: ['翼外肌', '二腹肌 (张口)'],
    muscleKeywords: ['masseter', 'temporalis', 'pterygoid', 'digastric'],
    tcmMeridian: '足阳明胃经 / 手少阳三焦经',
    tcmPoints: ['下关', '颊车', '听宫', '合谷'],
    biomechanics: '翼外肌前拉关节盘实现张口前伸；咬肌与颞肌在三叉神经下颌支（V3）支配下产生强大咬合力。',
  },
];

export interface PathologyDemo {
  id: string;
  title: string;
  en: string;
  region: string;
  normalDesc: string;
  pathoDesc: string;
  symptoms: string;
  tcmProtocol: string;
  tcmPoints: string[];
}

export const PATHOLOGY_DEMOS: PathologyDemo[] = [
  {
    id: 'lumbar_hernia',
    title: '腰椎间盘突出压迫神经根',
    en: 'Lumbar Disc Herniation (L4–L5)',
    region: '腰骶脊柱',
    normalDesc: '正常纤维环完整包绕髓核，椎间孔宽敞，神经根无压迫。',
    pathoDesc: '纤维环后外侧破裂，红色髓核向右后方膨出并直接压迫黄色坐骨神经根，引发神经水肿与放电脉冲。',
    symptoms: '腰痛伴一侧臀部、大腿后外侧至足背放射性麻痛，直腿抬高试验阳性。',
    tcmProtocol: '温经通络、活血化瘀：夹脊配肾俞、大肠俞、环跳、委中、阳陵泉。',
    tcmPoints: ['肾俞', '大肠俞', '环跳', '委中', '阳陵泉'],
  },
  {
    id: 'rotator_tear',
    title: '肩袖冈上肌腱撕裂与撞击',
    en: 'Supraspinatus Rotator Cuff Tear',
    region: '肩关节',
    normalDesc: '冈上肌腱平滑通过肩峰下间隙止于肱骨大结节，外展无摩擦。',
    pathoDesc: '肩峰下骨赘增生导致滑囊挤压，冈上肌腱近止点处出现全层撕裂缺口（红闪烁告警区）。',
    symptoms: '肩外展 60°–120° 疼痛弧、夜间压痛、主动外展无力。',
    tcmProtocol: '舒筋利节：肩髃、肩髎、肩贞、巨骨、条口透承山。',
    tcmPoints: ['肩髃', '肩髎', '肩贞', '天宗'],
  },
  {
    id: 'acl_tear',
    title: '膝前交叉韧带 (ACL) 撕裂',
    en: 'ACL Rupture & Meniscal Injury',
    region: '膝关节',
    normalDesc: '前交叉韧带斜行紧绷于股骨外侧髁与胫骨髁间前区，防止胫骨前移。',
    pathoDesc: '急停变向扭伤致前交叉韧带完全断裂回缩，伴内侧半月板后角撕裂（红色裂隙）。',
    symptoms: '伤时闻及弹响、关节迅速血肿、抽屉试验及 Lachman 试验阳性、打软腿。',
    tcmProtocol: '消肿止痛、濡养筋脉：内外膝眼（犊鼻）、梁丘、血海、阳陵泉、阴陵泉。',
    tcmPoints: ['犊鼻', '阳陵泉', '阴陵泉', '血海', '梁丘'],
  },
  {
    id: 'cervical_kyphosis',
    title: '颈椎曲度变直反弓与椎动脉受压',
    en: 'Cervical Lordosis Loss & Vertebral Artery Compression',
    region: '颈椎',
    normalDesc: '正常颈椎呈温和前凸生理曲度，两侧椎动脉经横突孔顺畅上行入颅。',
    pathoDesc: '长期低头致颈椎曲度变直甚至后凸反弓，钩椎关节增生压迫椎动脉引发后循环缺血。',
    symptoms: '颈项强痛、转头眩晕恶心、上肢麻木（神经根型/椎动脉型颈椎病）。',
    tcmProtocol: '通督醒脑、舒筋解痉：风池、颈夹脊、大椎、天柱、后溪。',
    tcmPoints: ['风池', '大椎', '后溪', '列缺'],
  },
  {
    id: 'coronary_stenosis',
    title: '冠状动脉斑块狭窄',
    en: 'Coronary Atherosclerotic Stenosis',
    region: '心血管',
    normalDesc: '冠脉管腔光滑通畅，红细胞高速层流灌注心肌。',
    pathoDesc: '内膜下黄色脂质斑块隆起使管腔狭窄 >75%，血流受阻湍流减速，远端心肌缺血。',
    symptoms: '劳力性胸骨后压榨样痛（胸痹心痛），可向左肩臂内侧放射。',
    tcmProtocol: '宽胸理气、活血通脉（急症须立即西医介入！）：内关、膻中、心俞、郄门。',
    tcmPoints: ['内关', '膻中', '心俞', '郄门'],
  },
  {
    id: 'gallstones',
    title: '胆囊结石嵌顿与胆管梗阻',
    en: 'Cholelithiasis & Cystic Duct Obstruction',
    region: '肝胆',
    normalDesc: '胆囊壁薄光滑，胆汁经胆囊管与胆总管顺畅排入十二指肠。',
    pathoDesc: '多发胆固醇结石沉积并嵌顿于胆囊颈部，胆囊充血肿大，引发胆绞痛。',
    symptoms: '进食油腻后右上腹阵发性绞痛向右肩背放射，Murphy 征阳性。',
    tcmProtocol: '疏肝利胆、和胃止痛：胆囊穴（奇穴）、阳陵泉、日月、期门、太冲。',
    tcmPoints: ['阳陵泉', '日月', '期门', '太冲', '胆囊'],
  },
];

interface KinesiologyPathologyProps {
  onHighlightMainMuscles?: (keywords: string[], label: string, meridian: string, points: string[]) => void;
  onHighlightPoints?: (points: string[], label: string) => void;
}

export function KinesiologyPathologyPanel({
  onHighlightMainMuscles,
  onHighlightPoints,
}: KinesiologyPathologyProps) {
  const [mode, setMode] = useState<'kinesiology' | 'pathology'>('kinesiology');
  const [kinId, setKinId] = useState<string>(KINESIOLOGY_DEMOS[0].id);
  const [pathId, setPathId] = useState<string>(PATHOLOGY_DEMOS[0].id);
  const [playing, setPlaying] = useState(true);
  const [manualProgress, setManualProgress] = useState(0.5);
  const [isPathological, setIsPathological] = useState(true);
  const hostRef = useRef<HTMLDivElement>(null);
  const playingRef = useRef(playing);
  const manualRef = useRef(manualProgress);
  playingRef.current = playing;
  manualRef.current = manualProgress;

  const activeKin = KINESIOLOGY_DEMOS.find((d) => d.id === kinId) || KINESIOLOGY_DEMOS[0];
  const activePath = PATHOLOGY_DEMOS.find((d) => d.id === pathId) || PATHOLOGY_DEMOS[0];

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    const w = el.clientWidth || 320;
    const h = 228;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const glCtx = renderer.getContext();
    const glDbg = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glStr = String((glDbg ? glCtx.getParameter(glDbg.UNMASKED_RENDERER_WEBGL) : '') || glCtx.getParameter(glCtx.RENDERER) || '');
    const isSoft = /swiftshader|llvmpipe|softpipe|software|mesa offscreen/i.test(glStr);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, w / h, 0.05, 20);
    camera.position.set(0.35, 0.25, 1.55);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new T.HemisphereLight(0xffffff, 0x1e293b, 1.2));
    const dl = new T.DirectionalLight(0xfff9f2, 1.9);
    dl.position.set(1.8, 2.6, 2.2);
    scene.add(dl);
    const rim = new T.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-1.6, -0.8, -2.0);
    scene.add(rim);

    const root = new T.Group();
    scene.add(root);
    let updater: ((t: number) => void) | null = null;

    if (mode === 'kinesiology') {
      const boneMat = new T.MeshPhysicalMaterial({ color: 0xebe3cf, roughness: 0.45, clearcoat: 0.2 });
      const jointMat = new T.MeshPhysicalMaterial({ color: 0xcbd5e1, roughness: 0.28, clearcoat: 0.6 });
      const agonistMat = new T.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.4 });
      const antagonistMat = new T.MeshPhysicalMaterial({ color: 0x3b82f6, emissive: 0x1e3a8a, emissiveIntensity: 0.22, roughness: 0.42 });

      // Proximal bone segment (fixed base)
      const proxBone = new T.Mesh(new T.CylinderGeometry(0.055, 0.048, 0.56, 18), boneMat);
      proxBone.position.set(0, 0.28, 0);
      const proxHead = new T.Mesh(new T.SphereGeometry(0.072, 18, 18), boneMat);
      proxHead.position.set(0, 0.56, 0);
      const jointCap = new T.Mesh(new T.SphereGeometry(0.082, 20, 20), jointMat);
      root.add(proxBone, proxHead, jointCap);

      // Articulating distal pivot & bone lever
      const distalPivot = new T.Group();
      const distBone = new T.Mesh(new T.CylinderGeometry(0.046, 0.04, 0.54, 18), boneMat);
      distBone.position.set(0, -0.27, 0);
      const distEnd = new T.Mesh(new T.SphereGeometry(0.058, 16, 16), boneMat);
      distEnd.position.set(0, -0.54, 0);
      distalPivot.add(distBone, distEnd);
      root.add(distalPivot);

      // Dynamic Agonist (Red - anterior/lateral) & Antagonist (Blue - posterior/medial) muscle bellies
      const agonistBelly = new T.Mesh(new T.CapsuleGeometry(0.048, 0.28, 8, 16), agonistMat);
      const antagonistBelly = new T.Mesh(new T.CapsuleGeometry(0.042, 0.28, 8, 16), antagonistMat);
      root.add(agonistBelly, antagonistBelly);

      const agOrigin = new T.Vector3(activeKin.axis === 'z' ? 0.09 : 0, 0.42, activeKin.axis === 'z' ? 0 : 0.085);
      const antOrigin = new T.Vector3(activeKin.axis === 'z' ? -0.09 : 0, 0.40, activeKin.axis === 'z' ? 0 : -0.085);
      const agInsLocal = new T.Vector3(activeKin.axis === 'z' ? 0.08 : 0, -0.22, activeKin.axis === 'z' ? 0 : 0.065);
      const antInsLocal = new T.Vector3(activeKin.axis === 'z' ? -0.08 : 0, -0.18, activeKin.axis === 'z' ? 0 : -0.07);
      const upVec = new T.Vector3(0, 1, 0);

      const syncMuscleBetween = (mesh: T.Mesh, p0: T.Vector3, p1: T.Vector3, restLen: number, isAgonist: boolean) => {
        const dir = p1.clone().sub(p0);
        const len = Math.max(0.14, dir.length());
        mesh.position.copy(p0).lerp(p1, 0.5);
        mesh.quaternion.setFromUnitVectors(upVec, dir.normalize());
        const stretch = len / restLen;
        // Constant-volume physiological muscle belly bulge when shortened!
        const bulge = Math.sqrt(1 / Math.max(0.45, stretch));
        mesh.scale.set(bulge, stretch, bulge);
        const mat = mesh.material as T.MeshPhysicalMaterial;
        const activation = Math.max(0, Math.min(1, (1.1 - stretch) * 2.2));
        mat.emissiveIntensity = isAgonist ? 0.18 + activation * 0.65 : 0.12 + activation * 0.45;
      };

      updater = (t: number) => {
        const u = playingRef.current ? 0.5 - 0.5 * Math.cos(t * 2.1) : manualRef.current;
        const deg = activeKin.minDeg + (activeKin.maxDeg - activeKin.minDeg) * u;
        const rad = T.MathUtils.degToRad(deg);
        distalPivot.rotation.set(0, 0, 0);
        if (activeKin.axis === 'x') distalPivot.rotation.x = -rad;
        else if (activeKin.axis === 'z') distalPivot.rotation.z = rad;
        else distalPivot.rotation.y = rad;
        distalPivot.updateMatrixWorld(true);

        const agInsWorld = agInsLocal.clone().applyMatrix4(distalPivot.matrixWorld);
        const antInsWorld = antInsLocal.clone().applyMatrix4(distalPivot.matrixWorld);
        syncMuscleBetween(agonistBelly, agOrigin, agInsWorld, 0.60, true);
        syncMuscleBetween(antagonistBelly, antOrigin, antInsWorld, 0.58, false);
      };
    } else {
      // 6 Clinical 3D Pathology Visualizers (Normal vs Pathological)
      const boneMat = new T.MeshPhysicalMaterial({ color: 0xebe3cf, roughness: 0.48 });
      const alertMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.72, roughness: 0.3 });
      const nerveMat = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.45 });

      if (activePath.id === 'lumbar_hernia') {
        const vTop = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.18, 24), boneMat);
        vTop.position.y = 0.20;
        const vBot = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.18, 24), boneMat);
        vBot.position.y = -0.20;
        const disc = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.11, 24), new T.MeshPhysicalMaterial({ color: 0x60a5fa, roughness: 0.32, transparent: true, opacity: 0.85 }));
        const cord = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.72, 16), nerveMat);
        cord.position.set(0, 0, -0.26);
        const rootCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0.04, -0.26), new T.Vector3(0.20, -0.02, -0.24), new T.Vector3(0.36, -0.24, -0.14)]);
        const nerveRoot = new T.Mesh(new T.TubeGeometry(rootCurve, 20, 0.024, 10, false), nerveMat);
        root.add(vTop, vBot, disc, cord, nerveRoot);

        let bulge: T.Mesh | null = null;
        if (isPathological) {
          bulge = new T.Mesh(new T.SphereGeometry(0.085, 18, 18), alertMat);
          bulge.position.set(0.14, 0.0, -0.20);
          bulge.scale.set(1.15, 0.72, 1.3);
          root.add(bulge);
        }
        updater = (t) => {
          root.rotation.y = 0.55 + Math.sin(t * 0.6) * 0.35;
          if (bulge) bulge.scale.setScalar(1 + Math.sin(t * 5) * 0.09);
        };
      } else if (activePath.id === 'coronary_stenosis') {
        const vessel = new T.Mesh(
          new T.CylinderGeometry(0.18, 0.18, 0.95, 28, 1, true),
          new T.MeshPhysicalMaterial({ color: 0xdc2626, transparent: true, opacity: 0.38, side: T.DoubleSide, roughness: 0.25 })
        );
        vessel.rotation.z = Math.PI / 2;
        root.add(vessel);
        if (isPathological) {
          const plaque = new T.Mesh(new T.SphereGeometry(0.145, 20, 20), new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, roughness: 0.55 }));
          plaque.scale.set(1.8, 0.85, 0.95);
          plaque.position.set(0, -0.08, 0);
          root.add(plaque);
        }
        const cells: T.Mesh[] = [];
        for (let i = 0; i < 8; i++) {
          const rbc = new T.Mesh(new T.SphereGeometry(0.028, 12, 12), alertMat);
          rbc.scale.set(1, 0.55, 1);
          root.add(rbc);
          cells.push(rbc);
        }
        updater = (t) => {
          const spd = isPathological ? 0.28 : 0.72;
          cells.forEach((c, idx) => {
            const x = (((t * spd + idx / cells.length) % 1) - 0.5) * 0.88;
            const pinchY = isPathological && Math.abs(x) < 0.22 ? 0.08 : ((idx % 3) - 1) * 0.055;
            c.position.set(x, pinchY, ((idx % 2) - 0.5) * 0.05);
          });
        };
      } else if (activePath.id === 'acl_tear') {
        const femur = new T.Mesh(new T.CylinderGeometry(0.11, 0.15, 0.36, 18), boneMat);
        femur.position.y = 0.24;
        const tibia = new T.Mesh(new T.CylinderGeometry(0.15, 0.11, 0.36, 18), boneMat);
        tibia.position.y = -0.24;
        const menL = new T.Mesh(new T.TorusGeometry(0.11, 0.022, 10, 24, Math.PI), new T.MeshStandardMaterial({ color: 0x94a3b8 }));
        menL.rotation.x = Math.PI / 2;
        menL.position.set(-0.04, -0.05, 0);
        root.add(femur, tibia, menL);
        if (!isPathological) {
          const acl = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.26, 10), new T.MeshStandardMaterial({ color: 0xe2e8f0 }));
          acl.rotation.z = 0.42;
          root.add(acl);
        } else {
          const stump1 = new T.Mesh(new T.CylinderGeometry(0.022, 0.016, 0.10, 10), alertMat);
          stump1.position.set(0.04, 0.06, 0.02);
          stump1.rotation.z = 0.5;
          const stump2 = new T.Mesh(new T.CylinderGeometry(0.016, 0.022, 0.10, 10), alertMat);
          stump2.position.set(-0.04, -0.06, 0.02);
          stump2.rotation.z = 0.3;
          root.add(stump1, stump2);
        }
        updater = (t) => {
          root.rotation.y = Math.sin(t * 0.8) * 0.55;
        };
      } else if (activePath.id === 'cervical_kyphosis') {
        const curveSign = isPathological ? -0.14 : 0.12;
        const artPts: T.Vector3[] = [];
        for (let i = 0; i < 6; i++) {
          const u = i / 5;
          const y = (u - 0.5) * 0.68;
          const z = Math.sin(u * Math.PI) * curveSign;
          const v = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.075, 16), boneMat);
          v.position.set(0, y, z);
          root.add(v);
          artPts.push(new T.Vector3(0.10, y, z - 0.03));
        }
        const artCurve = new T.CatmullRomCurve3(artPts);
        const art = new T.Mesh(new T.TubeGeometry(artCurve, 24, isPathological ? 0.014 : 0.022, 10, false), alertMat);
        root.add(art);
        updater = (t) => {
          root.rotation.y = 0.75 + Math.sin(t * 0.6) * 0.35;
        };
      } else if (activePath.id === 'gallstones') {
        const gb = new T.Mesh(
          new T.SphereGeometry(0.24, 24, 24),
          new T.MeshPhysicalMaterial({ color: isPathological ? 0x84cc16 : 0x22c55e, transparent: true, opacity: 0.45, roughness: 0.25, side: T.DoubleSide })
        );
        gb.scale.set(0.85, 1.35, 0.85);
        const duct = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.35, 12), new T.MeshStandardMaterial({ color: 0x16a34a }));
        duct.position.set(0.16, 0.28, 0);
        duct.rotation.z = -0.65;
        root.add(gb, duct);
        if (isPathological) {
          [[0, -0.12, 0.04], [-0.06, -0.05, -0.03], [0.06, 0.08, 0.02], [0.09, 0.20, 0]].forEach(([x, y, z]) => {
            const st = new T.Mesh(new T.DodecahedronGeometry(0.052, 0), new T.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.3, roughness: 0.6 }));
            st.position.set(x, y, z);
            root.add(st);
          });
        }
        updater = (t) => {
          root.rotation.y = t * 0.45;
        };
      } else {
        // Rotator cuff tear
        const humHead = new T.Mesh(new T.SphereGeometry(0.18, 22, 22), boneMat);
        humHead.position.set(-0.08, -0.08, 0);
        const acromion = new T.Mesh(new T.BoxGeometry(0.42, 0.065, 0.18), boneMat);
        acromion.position.set(0.08, 0.24, 0);
        const tendon = new T.Mesh(
          new T.CapsuleGeometry(0.048, isPathological ? 0.14 : 0.30, 8, 16),
          new T.MeshPhysicalMaterial({ color: isPathological ? 0xef4444 : 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.32 })
        );
        tendon.rotation.z = Math.PI / 2 - 0.18;
        tendon.position.set(isPathological ? 0.12 : 0.04, 0.10, 0);
        root.add(humHead, acromion, tendon);
        if (isPathological) {
          const gap = new T.Mesh(new T.RingGeometry(0.035, 0.055, 20), alertMat);
          gap.position.set(-0.06, 0.09, 0.09);
          root.add(gap);
        }
        updater = (t) => {
          root.rotation.y = Math.sin(t * 0.7) * 0.45;
        };
      }
    }

    // Render initial frame immediately (essential for software WebGL & instant first paint)
    updater?.(0.8);
    controls.update();
    renderer.render(scene, camera);

    let raf = 0;
    const t0 = performance.now();
    let lastDraw = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (isSoft) return;
      const now = performance.now();
      if (now - lastDraw < 33) return;
      lastDraw = now;
      updater?.((now - t0) * 0.001);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      controls.dispose();
      renderer.dispose();
    };
  }, [mode, kinId, pathId, isPathological]);

  const currentDeg = Math.round(activeKin.minDeg + (activeKin.maxDeg - activeKin.minDeg) * manualProgress);

  return (
    <div className="tcm-stack">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`tcm-theme-pill ${mode === 'kinesiology' ? 'active' : ''}`}
          onClick={() => setMode('kinesiology')}
        >
          <Activity size={12} /> 10大关节运动学动画
        </button>
        <button
          type="button"
          className={`tcm-theme-pill ${mode === 'pathology' ? 'active' : ''}`}
          onClick={() => setMode('pathology')}
        >
          <AlertTriangle size={12} /> 6大临床3D病理对照
        </button>
      </div>

      {mode === 'kinesiology' ? (
        <>
          <div className="tcm-chip-row">
            {KINESIOLOGY_DEMOS.map((d) => (
              <button key={d.id} type="button" className={kinId === d.id ? 'active' : ''} onClick={() => setKinId(d.id)}>
                {d.title}
              </button>
            ))}
          </div>

          <div
            ref={hostRef}
            style={{
              width: '100%',
              height: 228,
              borderRadius: 14,
              background: 'rgba(5,8,15,0.90)',
              border: '1px solid var(--border)',
              overflow: 'hidden',
            }}
          />

          <div className="tcm-item-card static">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong>
                {activeKin.title} · {activeKin.joint}
              </strong>
              <button type="button" className="tcm-theme-pill active" onClick={() => setPlaying((p) => !p)}>
                {playing ? <Pause size={11} /> : <Play size={11} />} {playing ? '暂停' : '播放'}
              </button>
            </div>
            {!playing && (
              <div style={{ marginTop: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, opacity: 0.8 }}>
                  <span>手动调节关节活动度</span>
                  <b>{currentDeg}°</b>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(manualProgress * 100)}
                  onChange={(e) => setManualProgress(Number(e.target.value) / 100)}
                  style={{ width: '100%' }}
                />
              </div>
            )}
            <div className="oi-legend">
              <span>
                <i className="oi-dot origin" /> 主动肌：{activeKin.agonists.join(' / ')}
              </span>
              <span>
                <i className="oi-dot insertion" /> 拮抗肌：{activeKin.antagonists.join(' / ')}
              </span>
            </div>
            <p style={{ marginTop: 6 }}>{activeKin.biomechanics}</p>
            <p style={{ fontSize: 11.5, color: 'var(--accent-text)' }}>
              关联经脉：{activeKin.tcmMeridian} · 常用穴位：{activeKin.tcmPoints.join('、')}
            </p>
            {onHighlightMainMuscles && (
              <button
                type="button"
                className="tcm-action-btn"
                style={{ marginTop: 8 }}
                onClick={() =>
                  onHighlightMainMuscles(
                    activeKin.muscleKeywords,
                    `运动学肌群联动：${activeKin.title}`,
                    activeKin.tcmMeridian.split(' / ')[0],
                    activeKin.tcmPoints
                  )
                }
              >
                <Sparkles size={12} /> 在主 3D 人体高亮本动作肌群与穴位
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="tcm-chip-row">
            {PATHOLOGY_DEMOS.map((d) => (
              <button key={d.id} type="button" className={pathId === d.id ? 'active' : ''} onClick={() => setPathId(d.id)}>
                {d.title}
              </button>
            ))}
          </div>

          <div
            ref={hostRef}
            style={{
              width: '100%',
              height: 228,
              borderRadius: 14,
              background: 'rgba(5,8,15,0.90)',
              border: '1px solid var(--border)',
              overflow: 'hidden',
            }}
          />

          <div className="tcm-item-card static">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong>{activePath.title}</strong>
              <div style={{ display: 'flex', gap: 5 }}>
                <button
                  type="button"
                  className={`tcm-theme-pill ${!isPathological ? 'active' : ''}`}
                  onClick={() => setIsPathological(false)}
                >
                  正常解剖
                </button>
                <button
                  type="button"
                  className={`tcm-theme-pill ${isPathological ? 'active' : ''}`}
                  onClick={() => setIsPathological(true)}
                >
                  病理状态
                </button>
              </div>
            </div>
            <p style={{ marginTop: 6 }}>
              <b>{isPathological ? '病理机制：' : '正常对照：'}</b>
              {isPathological ? activePath.pathoDesc : activePath.normalDesc}
            </p>
            <p>
              <b>典型临床表现：</b>
              {activePath.symptoms}
            </p>
            <p style={{ color: 'var(--accent-text)' }}>
              <b>中西医结合 / 针灸配穴：</b>
              {activePath.tcmProtocol}
            </p>
            {onHighlightPoints && (
              <button
                type="button"
                className="tcm-action-btn"
                style={{ marginTop: 8 }}
                onClick={() => onHighlightPoints(activePath.tcmPoints, `临床病理配穴：${activePath.title}`)}
              >
                <Sparkles size={12} /> 在 3D 人体点亮对症配穴 ({activePath.tcmPoints.join('·')})
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
