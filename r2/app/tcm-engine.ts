import { formatBilingualName, type BilingualMap } from './bilingual-dict';

/**
 * Pure-offline TCM Algorithms & Clinical Fusion Engine:
 * 1. Ziwu Liuzhu (子午流注纳子法)
 * 2. Linggui Bafa (灵龟八法 · 完整离线干支按时开穴)
 * 3. Zang-Fu ↔ Meridians ↔ Back-Shu/Front-Mu ↔ Spinal Nerve Segments
 * 4. 3D Acupuncture Needle Layer Penetration & Danger Radar Analyzer
 * 5. Offline TTS Speech Synthesis & IndexedDB Study Bookmarks
 */

export interface ZiwuEntry {
  hours: [number, number];
  shichen: string;
  zhi: string;
  meridian: string;
  point: string;
  primaryPointName: string;
  verse: string;
}

export const ZIWU_TABLE: ZiwuEntry[] = [
  { hours: [23, 0], shichen: '子时 (23:00-01:00)', zhi: '子', meridian: '足少阳胆经', point: '足临泣 / 丘墟', primaryPointName: '足临泣', verse: '胆经子时旺，少阳枢机畅，静卧养阴胆气生。' },
  { hours: [1, 2], shichen: '丑时 (01:00-03:00)', zhi: '丑', meridian: '足厥阴肝经', point: '太冲 / 期门', primaryPointName: '太冲', verse: '丑时肝血归，太冲解郁结，深眠养肝护双目。' },
  { hours: [3, 4], shichen: '寅时 (03:00-05:00)', zhi: '寅', meridian: '手太阴肺经', point: '太渊 / 列缺', primaryPointName: '太渊', verse: '肺朝百脉寅，太渊脉之会，宣发肃降气血始。' },
  { hours: [5, 6], shichen: '卯时 (05:00-07:00)', zhi: '卯', meridian: '手阳明大肠经', point: '合谷 / 曲池', primaryPointName: '合谷', verse: '面口合谷收，卯时大肠清，温饮助腑气下行。' },
  { hours: [7, 8], shichen: '辰时 (07:00-09:00)', zhi: '辰', meridian: '足阳明胃经', point: '足三里 / 天枢', primaryPointName: '足三里', verse: '肚腹三里留，辰时脾胃受，温食早餐养后天。' },
  { hours: [9, 10], shichen: '巳时 (09:00-11:00)', zhi: '巳', meridian: '足太阴脾经', point: '三阴交 / 太白', primaryPointName: '三阴交', verse: '妇科三阴交，巳时脾运健，化生气血润四肢。' },
  { hours: [11, 12], shichen: '午时 (11:00-13:00)', zhi: '午', meridian: '手少阴心经', point: '神门 / 少府', primaryPointName: '神门', verse: '午时心经旺，神门安神志，小憩片刻养心阴。' },
  { hours: [13, 14], shichen: '未时 (13:00-15:00)', zhi: '未', meridian: '手太阳小肠经', point: '后溪 / 腕骨', primaryPointName: '后溪', verse: '头项寻列缺，腰背督后溪，分清泌浊助吸收。' },
  { hours: [15, 16], shichen: '申时 (15:00-17:00)', zhi: '申', meridian: '足太阳膀胱经', point: '委中 / 睛明', primaryPointName: '委中', verse: '腰背委中求，申时津液通，多饮温水清膀胱。' },
  { hours: [17, 18], shichen: '酉时 (17:00-19:00)', zhi: '酉', meridian: '足少阴肾经', point: '太溪 / 涌泉', primaryPointName: '太溪', verse: '酉时肾藏精，太溪补元阴，收摄元气蓄精微。' },
  { hours: [19, 20], shichen: '戌时 (19:00-21:00)', zhi: '戌', meridian: '手厥阴心包经', point: '内关 / 劳宫', primaryPointName: '内关', verse: '内关心胸胃，戌时心包舒，畅情怡神护心脉。' },
  { hours: [21, 22], shichen: '亥时 (21:00-23:00)', zhi: '亥', meridian: '手少阳三焦经', point: '外关 / 支沟', primaryPointName: '外关', verse: '胁肋寻支沟，亥时三焦宁，百脉休养迎子时。' },
];

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 灵龟八法标准代数（《针灸大成》）：
// 日干：甲己10, 乙庚9, 丙辛7, 丁壬8, 戊癸7
const DAY_STEM_NUM = [10, 9, 7, 8, 7, 10, 9, 7, 8, 7];
// 日支：辰戌丑未10, 申酉9, 寅卯8, 巳午亥子7
const DAY_BRANCH_NUM = [7, 10, 8, 8, 10, 7, 7, 10, 9, 9, 10, 7];
// 时干：甲己9, 乙庚8, 丙辛7, 丁壬6, 戊癸5
const HOUR_STEM_NUM = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];
// 时支：子午9, 丑未8, 寅申7, 卯酉6, 辰戌5, 巳亥4
const HOUR_BRANCH_NUM = [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4];

const LINGGUI_MAP: Record<number, { gua: string; mainPoint: string; pairPoint: string; meridian: string; indication: string }> = {
  1: { gua: '坎一', mainPoint: '申脉', pairPoint: '后溪', meridian: '足太阳膀胱经', indication: '通阳跷脉，配后溪治头项强痛、目内眦疾、腰背痛、失眠癫痫' },
  2: { gua: '坤二', mainPoint: '照海', pairPoint: '列缺', meridian: '足少阴肾经', indication: '通阴跷脉，配列缺治咽喉肿痛、肺系喘咳、胸膈满闷、失眠' },
  3: { gua: '震三', mainPoint: '外关', pairPoint: '足临泣', meridian: '手少阳三焦经', indication: '通阳维脉，配足临泣治偏头痛、耳鸣耳聋、目外眦痛、胁肋痛' },
  4: { gua: '巽四', mainPoint: '足临泣', pairPoint: '外关', meridian: '足少阳胆经', indication: '通带脉，配外关治少阳偏头痛、胁痛、带下、足跗肿痛' },
  5: { gua: '中五（男照海/女内关）', mainPoint: '照海', pairPoint: '列缺', meridian: '足少阴肾经', indication: '男取照海（寄坤二，配列缺通阴跷与肺咽），女取内关（寄艮八，配公孙通阴维与心胸胃）' },
  6: { gua: '乾六', mainPoint: '公孙', pairPoint: '内关', meridian: '足太阴脾经', indication: '通冲脉，配内关主治胃脘痛、心胸憋闷、呕吐泄泻及妇科经带病' },
  7: { gua: '兑七', mainPoint: '后溪', pairPoint: '申脉', meridian: '手太阳小肠经', indication: '通督脉，配申脉主治颈项腰背强痛、目内眦痛、肩胛酸痛、神志病' },
  8: { gua: '艮八', mainPoint: '内关', pairPoint: '公孙', meridian: '手厥阴心包经', indication: '通阴维脉，配公孙主治心痛心悸、胸闷失眠、胃痛呕逆' },
  9: { gua: '离九', mainPoint: '列缺', pairPoint: '照海', meridian: '手太阴肺经', indication: '通任脉，配照海主治外感咳喘、头项痛、咽痛、口眼歪斜' },
};

export interface LingguiResult {
  dayGanZhi: string;
  hourGanZhi: string;
  isYangDay: boolean;
  remainder: number;
  gua: string;
  mainPoint: string;
  pairPoint: string;
  meridian: string;
  indication: string;
  shichen: ZiwuEntry;
}

/**
 * Pure offline Julian Day based Sexagenary (干支) + Linggui Bafa (灵龟八法) calculator.
 */
export function computeLingguiBafa(date: Date = new Date(), sex: 'male' | 'female' = 'male'): LingguiResult {
  // Reference known day: 2000-01-01 is 戊午日 (stem=4, branch=6 -> index 54 in 60-cycle)
  const h = date.getHours();
  const effDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (h >= 23) effDate.setDate(effDate.getDate() + 1); // 晚子时算次日干支

  const refUtc = Date.UTC(2000, 0, 1);
  const curUtc = Date.UTC(effDate.getFullYear(), effDate.getMonth(), effDate.getDate());
  const diffDays = Math.round((curUtc - refUtc) / 86400000);
  const dayCycle = ((54 + diffDays) % 60 + 60) % 60;
  const dayStemIdx = dayCycle % 10;
  const dayBranchIdx = dayCycle % 12;

  const hourBranchIdx = Math.floor(((h + 1) % 24) / 2); // 23-0 -> 0(子), 1-2 -> 1(丑)...
  // 五鼠遁起时法：甲己还加甲(0)，乙庚丙作初(2)，丙辛从戊起(4)，丁壬庚子居(6)，戊癸何方发，壬子是真途(8)
  const hourStemStart = (dayStemIdx % 5) * 2;
  const hourStemIdx = (hourStemStart + hourBranchIdx) % 10;

  const isYangDay = dayStemIdx % 2 === 0;
  const total =
    DAY_STEM_NUM[dayStemIdx] +
    DAY_BRANCH_NUM[dayBranchIdx] +
    HOUR_STEM_NUM[hourStemIdx] +
    HOUR_BRANCH_NUM[hourBranchIdx];
  const divisor = isYangDay ? 9 : 6;
  let rem = total % divisor;
  if (rem === 0) rem = divisor;

  let entry = LINGGUI_MAP[rem] || LINGGUI_MAP[8];
  if (rem === 5 && sex === 'female') {
    entry = {
      gua: '中五（女寄艮八 · 内关）',
      mainPoint: '内关',
      pairPoint: '公孙',
      meridian: '手厥阴心包经',
      indication: '中五宫女取内关（寄艮八）配公孙，通阴维脉与冲脉，善调心胸胃疾、情绪失眠与妇科经带',
    };
  } else if (rem === 5) {
    entry = {
      gua: '中五（男寄坤二 · 照海）',
      mainPoint: '照海',
      pairPoint: '列缺',
      meridian: '足少阴肾经',
      indication: '中五宫男取照海（寄坤二）配列缺，通阴跷脉与任脉，善调咽喉肺系、失眠与下焦肾气',
    };
  }
  const shichen = ZIWU_TABLE.find((z) => z.hours.includes(h)) || ZIWU_TABLE[0];

  return {
    dayGanZhi: `${STEMS[dayStemIdx]}${BRANCHES[dayBranchIdx]}日`,
    hourGanZhi: `${STEMS[hourStemIdx]}${BRANCHES[hourBranchIdx]}时`,
    isYangDay,
    remainder: rem,
    gua: entry.gua,
    mainPoint: entry.mainPoint,
    pairPoint: entry.pairPoint,
    meridian: entry.meridian,
    indication: entry.indication,
    shichen,
  };
}

export interface ZangFuMapping {
  re: RegExp;
  organZh: string;
  meridian: string;
  pairedMeridian: string;
  backShu: string;
  frontMu: string;
  yuanPoint: string;
  hePoint: string;
  spinalSegment: string;
  element: string;
  tcmTheory: string;
}

export const ZANGFU_MAPPINGS: ZangFuMapping[] = [
  {
    re: /brain|cerebr|cerebell|pons|medulla|midbrain|thalamus|hypothalamus|hippocampus|corpus callosum|optic chiasm|choroid plexus|spinal cord|cauda equina|dura|(lateral|third|fourth|cerebral)\s+ventricle|interventricular\s+foramen/i,
    organZh: '脑髓（督脉 · 奇恒之腑）',
    meridian: '督脉',
    pairedMeridian: '足太阳膀胱经',
    backShu: '肾俞',
    frontMu: '百会',
    yuanPoint: '神门',
    hePoint: '委中',
    spinalSegment: '中枢神经系统（督脉入络脑，贯脊属肾）',
    element: '元神之府',
    tcmTheory: '李时珍云“脑为元神之府”，督脉统领一身阳气上入络脑；中风痴呆失眠常取百会、四神聪、神庭、水沟、风府。',
  },
  {
    re: /heart|ventricle|atrium|pericardium|coronary/i,
    organZh: '心（手少阴心经 / 手厥阴心包经）',
    meridian: '手少阴心经',
    pairedMeridian: '手太阳小肠经',
    backShu: '心俞',
    frontMu: '巨阙',
    yuanPoint: '神门',
    hePoint: '少海',
    spinalSegment: 'T1–T5 交感节段（心交感神经与心俞/厥阴俞高度重合）',
    element: '火 · 君主之官',
    tcmTheory: '心主血脉、藏神，开窍于舌，与小肠相表里；临床心悸胸痹常取内关、神门、膻中、心俞。',
  },
  {
    re: /lung|bronch|trachea|pleura/i,
    organZh: '肺（手太阴肺经）',
    meridian: '手太阴肺经',
    pairedMeridian: '手阳明大肠经',
    backShu: '肺俞',
    frontMu: '中府',
    yuanPoint: '太渊',
    hePoint: '尺泽',
    spinalSegment: 'T2–T5 胸段自主神经（对应肺俞、定喘、风门体表反射区）',
    element: '金 · 相傅之官',
    tcmTheory: '肺主气司呼吸、朝百脉、通调水道，与大肠相表里；针刺肺俞与中府严禁直刺深刺防气胸。',
  },
  {
    re: /liver|hepatic|biliary/i,
    organZh: '肝（足厥阴肝经）',
    meridian: '足厥阴肝经',
    pairedMeridian: '足少阳胆经',
    backShu: '肝俞',
    frontMu: '期门',
    yuanPoint: '太冲',
    hePoint: '曲泉',
    spinalSegment: 'T7–T10 胸段脊神经（与肝俞T9、期门第6肋间神经对应）',
    element: '木 · 将军之官',
    tcmTheory: '肝主疏泄、主藏血、主筋、开窍于目，与胆相表里；情志郁结与胁痛首选太冲、期门、肝俞、阳陵泉。',
  },
  {
    re: /gallbladder/i,
    organZh: '胆（足少阳胆经）',
    meridian: '足少阳胆经',
    pairedMeridian: '足厥阴肝经',
    backShu: '胆俞',
    frontMu: '日月',
    yuanPoint: '丘墟',
    hePoint: '阳陵泉',
    spinalSegment: 'T7–T10 右侧节段反射（对应胆俞T10、日月第7肋间及奇穴胆囊穴）',
    element: '木 · 中正之官',
    tcmTheory: '胆贮藏排泄胆汁、主决断，少阳为枢；胆绞痛常取胆囊穴、阳陵泉、日月、胆俞。',
  },
  {
    re: /stomach|gastric|pylor/i,
    organZh: '胃（足阳明胃经）',
    meridian: '足阳明胃经',
    pairedMeridian: '足太阴脾经',
    backShu: '胃俞',
    frontMu: '中脘',
    yuanPoint: '冲阳',
    hePoint: '足三里',
    spinalSegment: 'T6–T10 内脏大神经节段（对应中脘、梁门、胃俞T12反射弧）',
    element: '土 · 仓廪之官',
    tcmTheory: '胃主受纳腐熟水谷、以降为顺；胃脘痛与呕吐首选“胃病铁三角”中脘、内关、足三里。',
  },
  {
    re: /spleen|pancreas/i,
    organZh: '脾（足太阴脾经）',
    meridian: '足太阴脾经',
    pairedMeridian: '足阳明胃经',
    backShu: '脾俞',
    frontMu: '章门',
    yuanPoint: '太白',
    hePoint: '阴陵泉',
    spinalSegment: 'T6–T11 节段神经（对应脾俞T11、章门第11肋端）',
    element: '土 · 后天之本',
    tcmTheory: '脾主运化水谷水湿、主统血、主肌肉四肢；痰湿腹胀水肿常取阴陵泉、三阴交、脾俞、足三里。',
  },
  {
    re: /kidney|renal|adrenal/i,
    organZh: '肾（足少阴肾经）',
    meridian: '足少阴肾经',
    pairedMeridian: '足太阳膀胱经',
    backShu: '肾俞',
    frontMu: '京门',
    yuanPoint: '太溪',
    hePoint: '阴谷',
    spinalSegment: 'T10–L2 肾丛交感节段（与肾俞L2、命门、京门解剖位置高度吻合）',
    element: '水 · 先天之本',
    tcmTheory: '肾藏精、主水、主纳气、主骨生髓；腰膝酸软耳鸣失眠常取太溪、涌泉、肾俞、关元、命门。',
  },
  {
    re: /bladder|ureter/i,
    organZh: '膀胱（足太阳膀胱经）',
    meridian: '足太阳膀胱经',
    pairedMeridian: '足少阴肾经',
    backShu: '膀胱俞',
    frontMu: '中极',
    yuanPoint: '京骨',
    hePoint: '委中',
    spinalSegment: 'S2–S4 盆内脏副交感节段（与八髎穴次髎、中极、膀胱俞精准对应）',
    element: '水 · 州都之官',
    tcmTheory: '膀胱贮尿排尿依赖肾气气化；尿潴留与遗尿首选次髎、中极、关元、三阴交、阴陵泉。',
  },
  {
    re: /colon|cecum|rectum|appendix/i,
    organZh: '大肠（手阳明大肠经）',
    meridian: '手阳明大肠经',
    pairedMeridian: '手太阴肺经',
    backShu: '大肠俞',
    frontMu: '天枢',
    yuanPoint: '合谷',
    hePoint: '曲池',
    spinalSegment: 'T11–L2 与 S2–S4 支配（对应天枢、大肠俞L4、上巨虚）',
    element: '金 · 传导之官',
    tcmTheory: '大肠主传导糟粕；便秘泄泻必取大肠募穴天枢、下合穴上巨虚、支沟与大肠俞。',
  },
  {
    re: /small intestine|duodenum|jejunum|ileum/i,
    organZh: '小肠（手太阳小肠经）',
    meridian: '手太阳小肠经',
    pairedMeridian: '手少阴心经',
    backShu: '小肠俞',
    frontMu: '关元',
    yuanPoint: '腕骨',
    hePoint: '小海',
    spinalSegment: 'T9–T11 肠系膜上丛（对应关元、小肠俞S1、下巨虚）',
    element: '火 · 受盛之官',
    tcmTheory: '小肠主受盛化物、泌别清浊，与心相表里；临床常配关元、下巨虚、小肠俞调理吸收与泌尿。',
  },
  {
    re: /uterus|ovary|fallopian|cervix/i,
    organZh: '女子胞（任脉 / 冲脉 · 奇恒之腑）',
    meridian: '任脉',
    pairedMeridian: '足太阴脾经',
    backShu: '肾俞',
    frontMu: '关元',
    yuanPoint: '太冲',
    hePoint: '三阴交',
    spinalSegment: 'T10–L2 与 S2–S4 盆腔神经丛（对应关元、中极、子宫奇穴、次髎）',
    element: '冲任血海',
    tcmTheory: '任主胞胎、冲为血海；妇科痛经调经核心组方为关元、子宫、三阴交、血海、次髎、十七椎。',
  },
];

export function matchZangFu(structureName: string): ZangFuMapping | null {
  if (!structureName) return null;
  for (const z of ZANGFU_MAPPINGS) {
    if (z.re.test(structureName)) return z;
  }
  return null;
}

export interface NeedleHitLayer {
  nameZh: string;
  nameEn: string;
  system: string;
  depthStartMm: number;
  depthEndMm: number;
  risk: 'safe' | 'caution' | 'danger';
  riskNote?: string;
}

export interface NeedleSimulationReport {
  pointName: string;
  pointCode?: string;
  depthMm: number;
  depthCun: number;
  angle: 'perp' | 'oblique' | 'flat';
  layers: NeedleHitLayer[];
  maxRisk: 'safe' | 'caution' | 'danger';
  warningBanner: string;
}

const DANGER_RE =
  /lung|pleura|heart|pericardium|aorta|vena cava|carotid|jugular|subclavian|brain|medulla|spinal cord|eye|retina|optic|liver|spleen|kidney|pulmonary artery|femoral artery|popliteal artery|brachial artery|radial artery|sciatic|vagus|phrenic|brachial plexus|recurrent laryngeal|facial nerve|median nerve|ulnar nerve|radial nerve|femoral nerve|common (fibular|peroneal)|tibial nerve|obturator nerve|pudendal nerve|axillary nerve|thyroid|parathyroid|thoracic duct/i;
const CAUTION_RE =
  /artery|vein|nerve|plexus|gangli|trachea|esophagus|bladder|uterus|stomach|colon|intestine|gallbladder|pancreas/i;

export function analyzeNeedleTrajectory(
  pointName: string,
  pointCode: string | undefined,
  depthMm: number,
  angle: 'perp' | 'oblique' | 'flat',
  rawHits: Array<{ nameEn: string; system: string; distMm: number }>,
  zhDict: BilingualMap
): NeedleSimulationReport {
  // Always start with superficial skin/subcutaneous layer
  const layers: NeedleHitLayer[] = [
    {
      nameZh: '皮肤与浅筋膜层',
      nameEn: 'Epidermis / Dermis / Subcutaneous',
      system: 'integumentary',
      depthStartMm: 0,
      depthEndMm: Math.min(depthMm, 3.5),
      risk: 'safe',
    },
  ];

  const grouped = new Map<string, { nameEn: string; system: string; minD: number; maxD: number }>();
  for (const h of rawHits) {
    if (h.distMm > depthMm + 8) continue;
    if (h.system === 'integumentary') continue;
    const key = h.nameEn.toLowerCase();
    const cur = grouped.get(key);
    if (!cur) {
      grouped.set(key, { nameEn: h.nameEn, system: h.system, minD: h.distMm, maxD: h.distMm + 4 });
    } else {
      cur.minD = Math.min(cur.minD, h.distMm);
      cur.maxD = Math.max(cur.maxD, h.distMm);
    }
  }

  let maxRisk: 'safe' | 'caution' | 'danger' = 'safe';
  const dangerNames: string[] = [];

  const sorted = Array.from(grouped.values()).sort((a, b) => a.minD - b.minD).slice(0, 12);
  for (const g of sorted) {
    const isHit = g.minD <= depthMm;
    const isNear = !isHit && g.minD <= depthMm + 6;
    if (!isHit && !isNear) continue;

    let risk: 'safe' | 'caution' | 'danger' = 'safe';
    let riskNote = '';
    if (DANGER_RE.test(g.nameEn)) {
      risk = 'danger';
      riskNote = isHit ? '针尖已触及高危脏器/主干血管神经！须立即退针或改斜/平刺' : '距高危结构不足 6mm，严禁继续加深';
      maxRisk = 'danger';
      dangerNames.push(formatBilingualName(g.nameEn, zhDict).split(' · ')[0]);
    } else if (
      CAUTION_RE.test(g.nameEn) ||
      g.system === 'arterial' ||
      g.system === 'nervous' ||
      g.system === 'nerves'
    ) {
      risk = 'caution';
      riskNote = '邻近血管/神经干或空腔脏器，行针注意避让、防出血或刺激神经';
      if (maxRisk === 'safe') maxRisk = 'caution';
    } else if (g.system === 'skeletal') {
      riskNote = '抵骨面止点（临床常以“抵骨”判断安全极限深度）';
    }

    layers.push({
      nameZh: formatBilingualName(g.nameEn, zhDict).split(' · ')[0],
      nameEn: g.nameEn,
      system: g.system,
      depthStartMm: Math.round(g.minD * 10) / 10,
      depthEndMm: Math.round(Math.min(depthMm, Math.max(g.maxD, g.minD + 2)) * 10) / 10,
      risk,
      riskNote,
    });
  }

  const depthCun = Math.round((depthMm / 25) * 100) / 100; // 1寸 ≈ 25mm 临床换算参考
  let warningBanner = '当前深度位于皮下/肌筋膜安全层，注意观察患者得气针感。';
  if (maxRisk === 'danger') {
    warningBanner = `⚠ 高危解剖警戒：针道已逼近或触及【${Array.from(new Set(dangerNames)).slice(0, 3).join('、')}】，请严格缩短进针深度或调整为斜刺/平刺！`;
  } else if (maxRisk === 'caution') {
    warningBanner = '提示：针道邻近血管/神经或深部脏器，请控制进针力度，避免暴力提插。';
  }

  return {
    pointName,
    pointCode,
    depthMm,
    depthCun,
    angle,
    layers,
    maxRisk,
    warningBanner,
  };
}

/**
 * Offline Web Speech API pronunciation (Chinese & English anatomical terms).
 */
export function speakTerm(text: string, lang: 'zh-CN' | 'en-US' = 'zh-CN'): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

export interface StudyBookmark {
  id: string;
  title: string;
  createdAt: number;
  sex: 'male' | 'female';
  visible: string[];
  hiddenIds: string[];
  fadedIds: string[];
  selected: string[];
  note: string;
  peelLevel?: number;
  showLigaments?: boolean;
  showPoints3D?: boolean;
  showBCun?: boolean;
  activeMeridian?: string;
  isolatedExtraId?: string;
  hiddenExtraIds?: string[];
  fadedExtraIds?: string[];
  clipping?: {
    axial: { enabled: boolean; value: number; flip: boolean };
    sagittal: { enabled: boolean; value: number; flip: boolean };
    coronal: { enabled: boolean; value: number; flip: boolean };
    oblique?: { enabled: boolean; pitch: number; yaw: number; value: number; flip: boolean };
  };
}

const BM_KEY = 'anatomy_pro2_bookmarks_v1';

export function loadBookmarks(): StudyBookmark[] {
  try {
    const raw = localStorage.getItem(BM_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveBookmark(bm: StudyBookmark): StudyBookmark[] {
  const list = [bm, ...loadBookmarks().filter((x) => x.id !== bm.id)].slice(0, 40);
  try {
    localStorage.setItem(BM_KEY, JSON.stringify(list));
  } catch {}
  return list;
}

export function deleteBookmark(id: string): StudyBookmark[] {
  const list = loadBookmarks().filter((x) => x.id !== id);
  try {
    localStorage.setItem(BM_KEY, JSON.stringify(list));
  } catch {}
  return list;
}
