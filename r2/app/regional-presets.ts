import type { SystemId } from './anatomy';

/**
 * 8 Regional Anatomy One-Click Presets, Bone 3D Origin/Insertion Red-Blue Attachment Maps,
 * and 20-Item Whole-Body 3D Pin-on-Model Practical Exam Bank (100% Offline).
 */

export interface RegionalPreset {
  id: string;
  name: string;
  en: string;
  summary: string;
  visible: SystemId[];
  showLigaments: boolean;
  targetYRatio: number; // 0 = feet, 1 = crown
  cameraOffset: [number, number, number];
  keyStructures: string[];
  tcmPoints: string[];
}

export const REGIONAL_PRESETS: RegionalPreset[] = [
  {
    id: 'head_neck',
    name: '头颈与脑神经',
    en: 'Head, Neck & Cranial Nerves',
    summary: '颅骨、大脑分区、12对脑神经、腮腺、甲状腺、表情肌与咀嚼肌。',
    visible: ['skeletal', 'brain', 'nervous', 'arterial', 'venous', 'endocrine', 'sensory', 'muscular'],
    showLigaments: false,
    targetYRatio: 0.90,
    cameraOffset: [0.32, 0.08, 0.72],
    keyStructures: ['三叉神经', '面神经', '迷走神经', '甲状腺', '腮腺', '咬肌'],
    tcmPoints: ['风池', '百会', '下关', '颊车', '人迎'],
  },
  {
    id: 'thorax_mediastinum',
    name: '胸廓与纵隔',
    en: 'Thorax & Mediastinum',
    summary: '心肺、主动脉弓、腔静脉、胸膜、膈神经、迷走神经与肋骨笼。',
    visible: ['skeletal', 'cardiac', 'respiratory', 'arterial', 'venous', 'nervous', 'lymphatic'],
    showLigaments: false,
    targetYRatio: 0.73,
    cameraOffset: [0.28, 0.06, 0.88],
    keyStructures: ['心脏', '双肺', '主动脉弓', '胸膜', '膈神经', '胸导管'],
    tcmPoints: ['膻中', '中府', '肺俞', '心俞', '天突'],
  },
  {
    id: 'abdomen_portal',
    name: '腹腔与门脉',
    en: 'Abdomen & Portal System',
    summary: '肝胆胰脾胃肠、腹主动脉、门静脉、肾与肾上腺及腹腔淋巴结。',
    visible: ['skeletal', 'digestive', 'urinary', 'endocrine', 'arterial', 'venous', 'lymphatic'],
    showLigaments: false,
    targetYRatio: 0.59,
    cameraOffset: [0.24, 0.05, 0.92],
    keyStructures: ['肝', '胆囊', '胃', '胰腺', '脾', '肾与肾上腺'],
    tcmPoints: ['中脘', '天枢', '关元', '期门', '肾俞'],
  },
  {
    id: 'pelvis_perineum',
    name: '骨盆与会阴',
    en: 'Pelvis & Perineum',
    summary: '髋骨骶骨、盆底肌、膀胱、生殖脏器、髂内外动静脉与骶丛。',
    visible: ['skeletal', 'reproductive', 'urinary', 'arterial', 'venous', 'nervous', 'muscular'],
    showLigaments: true,
    targetYRatio: 0.49,
    cameraOffset: [0.26, 0.08, 0.88],
    keyStructures: ['膀胱', '前列腺', '精囊', '肛提肌', '骶丛', '髂内动脉'],
    tcmPoints: ['次髎', '中极', '秩边', '环跳', '会阴'],
  },
  {
    id: 'shoulder_plexus',
    name: '肩袖与臂丛',
    en: 'Rotator Cuff & Brachial Plexus',
    summary: '肩胛骨肱骨、肩关节囊与盂唇韧带、肩袖四肌、臂丛神经与腋动脉。',
    visible: ['skeletal', 'muscular', 'nervous', 'arterial', 'connective'],
    showLigaments: true,
    targetYRatio: 0.79,
    cameraOffset: [0.58, 0.08, 0.76],
    keyStructures: ['冈上肌', '冈下肌', '肩胛下肌', '臂丛', '腋神经', '喙肩韧带'],
    tcmPoints: ['肩髃', '肩髎', '肩贞', '天宗', '缺盆'],
  },
  {
    id: 'carpal_hand',
    name: '腕管与手部',
    en: 'Carpal Tunnel & Hand',
    summary: '腕掌指骨、屈肌支持带（腕横韧带）、正中/尺/桡神经与掌动脉弓。',
    visible: ['skeletal', 'muscular', 'nervous', 'arterial', 'connective'],
    showLigaments: true,
    targetYRatio: 0.50,
    cameraOffset: [0.62, 0.04, 0.62],
    keyStructures: ['正中神经', '尺神经', '桡动脉', '屈肌支持带', '大鱼际肌'],
    tcmPoints: ['内关', '大陵', '神门', '合谷', '劳宫'],
  },
  {
    id: 'knee_popliteal',
    name: '膝关节与腘窝',
    en: 'Knee Joint & Popliteal Fossa',
    summary: '股胫腓髌骨、前后交叉韧带、内外侧半月板、胫神经/腓总神经与腘动脉。',
    visible: ['skeletal', 'nervous', 'arterial', 'venous', 'connective'],
    showLigaments: true,
    targetYRatio: 0.27,
    cameraOffset: [0.36, 0.04, 0.78],
    keyStructures: ['前交叉韧带', '后交叉韧带', '半月板', '腓总神经', '腘动脉'],
    tcmPoints: ['犊鼻', '阳陵泉', '阴陵泉', '委中', '足三里'],
  },
  {
    id: 'spine_canal',
    name: '脊柱与椎管',
    en: 'Spine & Vertebral Canal',
    summary: '颈胸腰骶椎、椎间盘、前后纵韧带、黄韧带、脊髓、硬脊膜与脊神经根。',
    visible: ['skeletal', 'nervous', 'connective'],
    showLigaments: true,
    targetYRatio: 0.64,
    cameraOffset: [-0.28, 0.08, -1.12],
    keyStructures: ['脊髓', '硬脊膜', '椎间盘', '黄韧带', '交感干', '坐骨神经'],
    tcmPoints: ['大椎', '命门', '华佗夹脊', '肾俞', '八髎'],
  },
];

export interface BoneAttachmentPatch {
  muscle: string;
  en: string;
  kind: 'origin' | 'insertion'; // origin = red, insertion = blue
  rel: [number, number, number]; // relative inside bone bounding box: x in [-0.5..0.5], y in [0..1], z in [-0.5..0.5]
  note: string;
}

const BONE_ATTACHMENTS_DB: Array<{ re: RegExp; patches: BoneAttachmentPatch[] }> = [
  {
    re: /humerus/i,
    patches: [
      { muscle: '冈上肌 (止点)', en: 'Supraspinatus', kind: 'insertion', rel: [0.22, 0.94, 0.05], note: '止于肱骨大结节上部，启动肩外展 0–15°。' },
      { muscle: '肩胛下肌 (止点)', en: 'Subscapularis', kind: 'insertion', rel: [-0.14, 0.90, 0.22], note: '止于肱骨小结节，主导肩关节内旋。' },
      { muscle: '胸大肌 (止点)', en: 'Pectoralis major', kind: 'insertion', rel: [0.06, 0.78, 0.24], note: '止于大结节嵴，强力内收、内旋并屈曲肩关节。' },
      { muscle: '三角肌 (止点)', en: 'Deltoid', kind: 'insertion', rel: [0.26, 0.56, 0.05], note: '止于肱骨外侧三角肌粗隆，主导肩外展。' },
      { muscle: '肱肌 (起点)', en: 'Brachialis', kind: 'origin', rel: [0.0, 0.34, 0.22], note: '起于肱骨前面下半部，肘关节最纯正屈肌。' },
      { muscle: '肱三头肌外侧/内侧头 (起点)', en: 'Triceps brachii', kind: 'origin', rel: [0.0, 0.44, -0.24], note: '起于桡神经沟上外侧及下内侧，伸直肘关节。' },
      { muscle: '前臂屈肌总腱 (起点)', en: 'Common flexor origin', kind: 'origin', rel: [-0.34, 0.09, 0.06], note: '起于肱骨内上髁，过度牵拉致“高尔夫球肘”。' },
      { muscle: '前臂伸肌总腱 (起点)', en: 'Common extensor origin', kind: 'origin', rel: [0.34, 0.10, 0.04], note: '起于肱骨外上髁，劳损致“网球肘”（曲池/肘髎痛点）。' },
    ],
  },
  {
    re: /scapula/i,
    patches: [
      { muscle: '斜方肌 (止点)', en: 'Trapezius', kind: 'insertion', rel: [0.10, 0.80, -0.22], note: '止于肩胛冈上缘及肩峰，上提与回缩肩胛骨。' },
      { muscle: '冈上肌 (起点)', en: 'Supraspinatus', kind: 'origin', rel: [0.0, 0.86, -0.18], note: '起于冈上窝，肌腹对应秉风穴。' },
      { muscle: '冈下肌 (起点)', en: 'Infraspinatus', kind: 'origin', rel: [-0.04, 0.46, -0.20], note: '起于冈下窝，激痛点正对天宗穴。' },
      { muscle: '肩胛提肌 (止点)', en: 'Levator scapulae', kind: 'insertion', rel: [-0.26, 0.90, -0.05], note: '止于肩胛骨上角，落枕与颈肩痛核心附着点。' },
      { muscle: '菱形肌 (止点)', en: 'Rhomboids', kind: 'insertion', rel: [-0.36, 0.48, -0.12], note: '止于肩胛骨内侧缘，紧邻膏肓/魄户线。' },
      { muscle: '肱二头肌短头/喙肱肌 (起点)', en: 'Biceps short head', kind: 'origin', rel: [0.28, 0.82, 0.24], note: '起于喙突尖端，前屈肩关节。' },
    ],
  },
  {
    re: /femur/i,
    patches: [
      { muscle: '臀中肌/臀小肌 (止点)', en: 'Gluteus medius/minimus', kind: 'insertion', rel: [0.28, 0.90, 0.02], note: '止于股骨大转子外侧面，步态稳定核心。' },
      { muscle: '髂腰肌 (止点)', en: 'Iliopsoas', kind: 'insertion', rel: [-0.18, 0.82, -0.06], note: '止于股骨小转子，最强髋关节屈肌。' },
      { muscle: '臀大肌 (止点)', en: 'Gluteus maximus', kind: 'insertion', rel: [0.08, 0.72, -0.22], note: '止于臀肌粗隆，主导伸髋与起立。' },
      { muscle: '股中间肌/内收肌群 (起止)', en: 'Vastus intermedius & Adductors', kind: 'origin', rel: [0.0, 0.50, 0.16], note: '包绕股骨干前面与粗线，构成股四头肌与内收力线。' },
      { muscle: '腓肠肌内/外侧头 (起点)', en: 'Gastrocnemius', kind: 'origin', rel: [0.0, 0.10, -0.24], note: '起于股骨内、外侧髁后面，跨膝与踝双关节肌。' },
    ],
  },
  {
    re: /tibia/i,
    patches: [
      { muscle: '股四头肌髌韧带 (止点)', en: 'Quadriceps via patellar lig.', kind: 'insertion', rel: [0.0, 0.88, 0.28], note: '止于胫骨粗隆，青少年过度牵拉致 Osgood-Schlatter 病。' },
      { muscle: '鹅足肌腱 (止点)', en: 'Pes anserinus (Sartorius/Gracilis/ST)', kind: 'insertion', rel: [-0.22, 0.82, 0.12], note: '缝匠肌、股薄肌与半腱肌共止于胫骨上端内侧（阴陵泉附近）。' },
      { muscle: '胫骨前肌 (起点)', en: 'Tibialis anterior', kind: 'origin', rel: [0.16, 0.62, 0.18], note: '起于胫骨外侧面上 2/3，足三里即位于此肌腹。' },
      { muscle: '比目鱼肌 (起点)', en: 'Soleus', kind: 'origin', rel: [0.0, 0.68, -0.22], note: '起于胫骨后面比目鱼肌线，小腿“第二心脏”静脉泵。' },
    ],
  },
  {
    re: /pelvis|hip bone|ilium|ischium|pubis/i,
    patches: [
      { muscle: '臀大肌/臀中肌 (起点)', en: 'Gluteus maximus & medius', kind: 'origin', rel: [-0.14, 0.74, -0.26], note: '起于髂骨臀面及髂嵴后部，对应居髎/环跳深层。' },
      { muscle: '缝匠肌 (起点)', en: 'Sartorius', kind: 'origin', rel: [0.24, 0.72, 0.28], note: '起于髂前上棘（ASIS），人体最长带状肌。' },
      { muscle: '股直肌 (起点)', en: 'Rectus femoris', kind: 'origin', rel: [0.18, 0.56, 0.24], note: '起于髂前下棘（AIIS），兼屈髋与伸膝。' },
      { muscle: '腘绳肌群 (起点)', en: 'Hamstrings', kind: 'origin', rel: [0.06, 0.18, -0.24], note: '半腱、半膜与股二头肌长头共起于坐骨结节（承扶穴深层）。' },
      { muscle: '腹直肌 (起点)', en: 'Rectus abdominis', kind: 'origin', rel: [-0.24, 0.24, 0.28], note: '起于耻骨嵴与耻骨联合（曲骨穴）。' },
    ],
  },
  {
    re: /radius/i,
    patches: [
      { muscle: '肱二头肌 (止点)', en: 'Biceps brachii', kind: 'insertion', rel: [-0.18, 0.84, 0.14], note: '止于桡骨粗隆，同时产生强力旋后与屈肘力矩。' },
      { muscle: '旋前圆肌 (止点)', en: 'Pronator teres', kind: 'insertion', rel: [0.22, 0.54, 0.08], note: '止于桡骨干外侧面中部，主导前臂旋前。' },
      { muscle: '肱桡肌 (止点)', en: 'Brachioradialis', kind: 'insertion', rel: [0.20, 0.08, 0.06], note: '止于桡骨茎突基底部（列缺穴邻近）。' },
    ],
  },
  {
    re: /ulna/i,
    patches: [
      { muscle: '肱三头肌 (止点)', en: 'Triceps brachii', kind: 'insertion', rel: [0.0, 0.94, -0.24], note: '止于尺骨鹰嘴（天井穴紧邻其上方）。' },
      { muscle: '肱肌 (止点)', en: 'Brachialis', kind: 'insertion', rel: [0.0, 0.82, 0.22], note: '止于尺骨粗隆及冠突前面。' },
      { muscle: '旋前方肌 (起点)', en: 'Pronator quadratus', kind: 'origin', rel: [0.0, 0.14, 0.18], note: '起于尺骨下 1/4 前面，横向止于桡骨远端。' },
    ],
  },
  {
    re: /clavicle/i,
    patches: [
      { muscle: '胸锁乳突肌锁骨头 (起点)', en: 'Sternocleidomastoid', kind: 'origin', rel: [-0.24, 0.55, 0.12], note: '起于锁骨内侧 1/3 上面。' },
      { muscle: '胸大肌锁骨部 (起点)', en: 'Pectoralis major', kind: 'origin', rel: [-0.14, 0.44, 0.24], note: '起于锁骨内侧半前面。' },
      { muscle: '三角肌前束 (起点)', en: 'Anterior deltoid', kind: 'origin', rel: [0.26, 0.48, 0.22], note: '起于锁骨外侧 1/3 前缘。' },
      { muscle: '斜方肌上部 (止点)', en: 'Upper trapezius', kind: 'insertion', rel: [0.24, 0.62, -0.20], note: '止于锁骨外侧 1/3 后缘（肩井穴前缘）。' },
    ],
  },
  {
    re: /sternum/i,
    patches: [
      { muscle: '胸锁乳突肌胸骨头 (起点)', en: 'SCM sternal head', kind: 'origin', rel: [0.0, 0.90, 0.24], note: '起于胸骨柄前面上部，两侧夹成天突穴（胸骨上窝）。' },
      { muscle: '胸大肌胸肋部 (起点)', en: 'Pectoralis major', kind: 'origin', rel: [0.16, 0.56, 0.24], note: '起于胸骨体前面及第 1–6 肋软骨（膻中穴两旁）。' },
      { muscle: '腹直肌/膈肌剑突部', en: 'Rectus & Diaphragm', kind: 'origin', rel: [0.0, 0.10, 0.08], note: '剑突（鸠尾穴）后接膈肌前缘、下接白线。' },
    ],
  },
  {
    re: /mandible/i,
    patches: [
      { muscle: '颞肌 (止点)', en: 'Temporalis', kind: 'insertion', rel: [0.34, 0.86, 0.04], note: '止于下颌骨冠突及下颌支前缘，强力闭口。' },
      { muscle: '咬肌 (止点)', en: 'Masseter', kind: 'insertion', rel: [0.38, 0.36, -0.14], note: '止于下颌角外侧面咬肌粗隆（颊车穴正对肌腹）。' },
      { muscle: '翼外肌 (止点)', en: 'Lateral pterygoid', kind: 'insertion', rel: [0.36, 0.88, -0.24], note: '止于下颌颈翼肌凹与颞下颌关节盘，主导张口与前伸。' },
    ],
  },
];

export function getBoneAttachmentPatches(boneName: string): BoneAttachmentPatch[] {
  const nm = String(boneName || '');
  for (const row of BONE_ATTACHMENTS_DB) {
    if (row.re.test(nm)) return row.patches;
  }
  return [];
}

export interface ModelQuizItem {
  id: string;
  promptZh: string;
  targetNameZh: string;
  matchKeywords: string[];
  excludeKeywords?: string[];
  hint: string;
  explanation: string;
  recommendedSystems: SystemId[];
}

export const MODEL_QUIZ_BANK: ModelQuizItem[] = [
  {
    id: 'mq_sternum',
    promptZh: '请在 3D 人体胸前正中点出【胸骨】',
    targetNameZh: '胸骨 (Sternum)',
    matchKeywords: ['sternum', 'manubrium', 'xiphoid', '胸骨'],
    hint: '位于胸廓正中，任脉天突至膻中循行于此。',
    explanation: '胸骨分柄、体、剑突三部，胸骨角平对第 2 肋软骨（膻中定位参考）。',
    recommendedSystems: ['skeletal'],
  },
  {
    id: 'mq_clavicle',
    promptZh: '请在 3D 骨骼上点出连接胸骨与肩峰的【锁骨】',
    targetNameZh: '锁骨 (Clavicle)',
    matchKeywords: ['clavicle', '锁骨'],
    hint: '呈 S 形横架于颈根与肩部之间，其上窝为缺盆穴。',
    explanation: '锁骨深面紧邻锁骨下动静脉与臂丛神经干，针刺缺盆严禁直刺深刺。',
    recommendedSystems: ['skeletal'],
  },
  {
    id: 'mq_femur',
    promptZh: '请在 3D 骨骼上点出人体最长的长骨【股骨】',
    targetNameZh: '股骨 (Femur)',
    matchKeywords: ['femur', '股骨'],
    hint: '位于大腿，大转子为足少阳胆经环跳穴骨标。',
    explanation: '股骨上端与髋臼构成髋关节，股骨颈为老年人骨折高发部位。',
    recommendedSystems: ['skeletal'],
  },
  {
    id: 'mq_humerus',
    promptZh: '请在 3D 骨骼上点出上臂长骨【肱骨】',
    targetNameZh: '肱骨 (Humerus)',
    matchKeywords: ['humerus', '肱骨'],
    hint: '位于上臂，外科颈紧邻腋神经，中段后有桡神经沟。',
    explanation: '肱骨中段骨折易损伤紧贴桡神经沟的桡神经导致“垂腕”。',
    recommendedSystems: ['skeletal'],
  },
  {
    id: 'mq_scapula',
    promptZh: '请旋转至背面并点出三角形扁骨【肩胛骨】',
    targetNameZh: '肩胛骨 (Scapula)',
    matchKeywords: ['scapula', '肩胛骨'],
    hint: '位于背部第 2–7 肋之间，冈下窝中央对应天宗穴。',
    explanation: '肩胛下角平对第 7 胸椎棘突，是背部取穴（膈俞/至阳）的重要体表标志。',
    recommendedSystems: ['skeletal'],
  },
  {
    id: 'mq_heart',
    promptZh: '请在 3D 胸腔中点出血液循环动力中枢【心脏】',
    targetNameZh: '心脏 (Heart)',
    matchKeywords: ['heart', 'ventricle', 'atrium', 'myocardium', '心'],
    excludeKeywords: ['lateral ventricle', 'third ventricle', 'fourth ventricle', 'brain', 'cerebr', '脑室', '心包膈'],
    hint: '位于中纵隔偏左，居两肺之间。',
    explanation: '心主血脉、藏神，背俞为心俞（T5旁开1.5寸），腹募为巨阙。',
    recommendedSystems: ['cardiac', 'skeletal', 'respiratory'],
  },
  {
    id: 'mq_liver',
    promptZh: '请在 3D 腹腔右季肋区点出人体最大腺体【肝脏】',
    targetNameZh: '肝脏 (Liver)',
    matchKeywords: ['liver', 'hepatic', '肝'],
    hint: '位于右上腹膈肌下方，深藏于右季肋缘内侧。',
    explanation: '肝主疏泄、藏血，体表投影对应期门穴（第6肋间），针刺须沿肋间隙斜刺防伤肝实质。',
    recommendedSystems: ['digestive', 'skeletal'],
  },
  {
    id: 'mq_stomach',
    promptZh: '请在 3D 左上腹点出消化道膨大囊状脏器【胃】',
    targetNameZh: '胃 (Stomach)',
    matchKeywords: ['stomach', 'gastric', 'pylorus', 'fundus', '胃'],
    hint: '位于左上腹中焦，腹募穴为中脘。',
    explanation: '胃为“水谷之海”，与脾相表里，足阳明胃经合穴为足三里。',
    recommendedSystems: ['digestive', 'skeletal'],
  },
  {
    id: 'mq_kidney',
    promptZh: '请在 3D 脊柱腰段两侧点出腹膜后泌尿器官【肾脏】',
    targetNameZh: '肾脏 (Kidney)',
    matchKeywords: ['kidney', 'renal', '肾'],
    excludeKeywords: ['adrenal', 'suprarenal', '肾上腺', 'artery', 'vein', '动脉', '静脉'],
    hint: '位于脊柱两侧 T12–L3 水平，右肾略低于左肾。',
    explanation: '肾主藏精纳气，肾俞（L2旁开1.5寸）与京门深层即邻近肾实质，深刺须控深。',
    recommendedSystems: ['urinary', 'skeletal'],
  },
  {
    id: 'mq_lung',
    promptZh: '请在 3D 胸腔内点出气体交换主器官【肺】',
    targetNameZh: '肺 (Lung)',
    matchKeywords: ['lung', 'pulmonary', 'bronchus', 'bronchial', '肺'],
    excludeKeywords: ['artery', 'vein', 'valve', 'trunk', '动脉', '静脉', '瓣'],
    hint: '左二叶、右三叶，肺尖高出锁骨内侧 2–3cm。',
    explanation: '胸背部（肺俞、肩井、缺盆、中府）针刺过深易刺破胸膜腔及肺实质引发气胸！',
    recommendedSystems: ['respiratory', 'skeletal'],
  },
  {
    id: 'mq_spleen',
    promptZh: '请在 3D 左季肋深部点出最大周围淋巴器官【脾脏】',
    targetNameZh: '脾脏 (Spleen)',
    matchKeywords: ['spleen', 'splenic', '脾'],
    excludeKeywords: ['artery', 'vein', '动脉', '静脉', 'node', '淋巴结'],
    hint: '位于左上腹胃底后外侧，平第 9–11 肋。',
    explanation: '脾质脆血运丰富，左侧章门/脾俞区严禁粗暴深刺。',
    recommendedSystems: ['lymphatic', 'digestive', 'skeletal'],
  },
  {
    id: 'mq_sciatic',
    promptZh: '请在 3D 臀部与大腿后侧点出人体最粗周围神经【坐骨神经】',
    targetNameZh: '坐骨神经 (Sciatic nerve)',
    matchKeywords: ['sciatic', '坐骨神经'],
    excludeKeywords: ['bursa', '滑囊'],
    hint: '经梨状肌下孔出盆腔，深行于环跳与殷门穴下方。',
    explanation: '腰椎间盘突出或梨状肌综合征常卡压坐骨神经引发沿胆经/膀胱经放射痛。',
    recommendedSystems: ['nervous', 'skeletal'],
  },
  {
    id: 'mq_median',
    promptZh: '请在上肢前臂正中点出穿行腕管的【正中神经】',
    targetNameZh: '正中神经 (Median nerve)',
    matchKeywords: ['median nerve', '正中神经'],
    hint: '行于前臂正中内关穴与大陵穴正深面。',
    explanation: '正中神经支配鱼际肌与桡侧三指半感觉，腕管综合征即正中神经受压。',
    recommendedSystems: ['nervous', 'skeletal'],
  },
  {
    id: 'mq_thyroid',
    promptZh: '请在颈前气管两侧点出蝴蝶形内分泌腺【甲状腺】',
    targetNameZh: '甲状腺 (Thyroid gland)',
    matchKeywords: ['thyroid gland', 'thyroid', '甲状腺'],
    excludeKeywords: ['cartilage', 'sternothyroid', 'thyrohyoid', 'cricothyroid', 'parathyroid', 'artery', 'vein', 'ligament', 'muscle', 'membrane', '软骨', '甲状旁腺', '肌', '动脉', '静脉', '韧带', '膜'],
    hint: '位于甲状软骨下方、气管第 2–4 软骨环前外侧。',
    explanation: '甲状腺血运极丰富，两侧紧邻颈动脉鞘与喉返神经（人迎/水突区高危）。',
    recommendedSystems: ['endocrine', 'skeletal', 'respiratory'],
  },
  {
    id: 'mq_deltoid',
    promptZh: '请在肩部外侧点出倒三角形外展主肌【三角肌】',
    targetNameZh: '三角肌 (Deltoid)',
    matchKeywords: ['deltoid', '三角肌'],
    excludeKeywords: ['ligament', 'bursa', '韧带', '滑囊'],
    hint: '覆盖肩关节外侧，臂臑穴位于其止点下缘。',
    explanation: '三角肌由腋神经（C5–C6）支配，中束主导肩关节外展。',
    recommendedSystems: ['muscular', 'skeletal'],
  },
  {
    id: 'mq_biceps',
    promptZh: '请在上臂前面点出屈肘并强力旋后的【肱二头肌】',
    targetNameZh: '肱二头肌 (Biceps brachii)',
    matchKeywords: ['biceps brachii', '肱二头肌'],
    hint: '止于桡骨粗隆，尺泽穴即在其肌腱桡侧缘。',
    explanation: '由肌皮神经（C5–C6）支配，长头腱行于肱骨结节间沟内易发腱鞘炎。',
    recommendedSystems: ['muscular', 'skeletal'],
  },
];

export function matchesModelQuizTarget(item: ModelQuizItem, tappedNameEn: string, tappedNameZh = ''): boolean {
  const hay = `${tappedNameEn} ${tappedNameZh}`.toLowerCase();
  if (item.excludeKeywords?.some((ex) => hay.includes(ex.toLowerCase()))) {
    return false;
  }
  return item.matchKeywords.some((kw) => hay.includes(kw.toLowerCase()));
}
