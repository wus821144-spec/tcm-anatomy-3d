export interface BoneLandmarkGuide {
  title: string;
  overview: string;
  landmarks: string[];
}

/**
 * High-contrast 12-color medical atlas palette for regional 3D surface painting
 * (Complete-Anatomy-style multi-color anatomical zones on isolated bones, organs & muscles).
 */
export const REGION_PALETTE: number[] = [
  0xf43f5e, // 0: Rose Coral (珊瑚红)
  0x38bdf8, // 1: Sky Blue (天空蓝)
  0xf59e0b, // 2: Amber Gold (琥珀金)
  0x10b981, // 3: Emerald Green (翠绿)
  0xa855f7, // 4: Violet Purple (紫罗兰)
  0x06b6d4, // 5: Cyan Teal (青碧)
  0xfb923c, // 6: Tangerine Orange (橘橙)
  0xec4899, // 7: Magenta Pink (玫红)
  0x84cc16, // 8: Lime Green (嫩绿)
  0x6366f1, // 9: Indigo (靛蓝)
  0xeab308, // 10: Bright Yellow (明黄)
  0x14b8a6, // 11: Seafoam Teal (蓝绿)
];

const BONE_LANDMARK_DB: Array<{ re: RegExp; guide: BoneLandmarkGuide }> = [
  {
    re: /humerus/i,
    guide: {
      title: '肱骨 · 上臂长骨',
      overview: '位于上臂，上接肩胛骨关节盂构成肩关节，下接尺骨与桡骨构成肘关节。',
      landmarks: [
        '上端：肱骨头、解剖颈、外科颈（易骨折且紧邻腋神经）、大结节、小结节、结节间沟（肱二头肌长头腱通过）',
        '骨体：三角肌粗隆（外侧）、桡神经沟（后面斜行，紧贴桡神经）',
        '下端：肱骨滑车、肱骨小头、内上髁（后下方有尺神经沟）、外上髁、冠突窝、桡窝、鹰嘴窝',
      ],
    },
  },
  {
    re: /scapula/i,
    guide: {
      title: '肩胛骨 · 三角形扁骨',
      overview: '位于胸廓后外上方第2–7肋间，为上肢带骨核心支点。',
      landmarks: [
        '前面：肩胛下窝',
        '后面：肩胛冈（向外出为肩峰）、冈上窝、冈下窝',
        '外侧角与缘：关节盂、盂上/盂下结节、喙突、肩胛切迹、肩胛下角（平第7肋/第7胸椎棘突）',
      ],
    },
  },
  {
    re: /clavicle/i,
    guide: {
      title: '锁骨 · S形长骨',
      overview: '横架于胸骨柄与肩峰之间，唯一连接上肢与躯干的骨性支架。',
      landmarks: ['胸骨端、肩峰端、锁骨下肌沟、喙锁韧带粗隆（锥状结节与斜方线）'],
    },
  },
  {
    re: /radius/i,
    guide: {
      title: '桡骨 · 前臂外侧长骨',
      overview: '位于前臂外侧（拇指侧），主导前臂旋前与旋后运动。',
      landmarks: ['上端：桡骨头、关节凹、环状关节面、桡骨颈、桡骨粗隆（肱二头肌止点）', '下端：桡骨茎突（列缺/阳溪定位标志）、尺切迹、腕关节面、背侧结节（Lister结节）'],
    },
  },
  {
    re: /ulna/i,
    guide: {
      title: '尺骨 · 前臂内侧长骨',
      overview: '位于前臂内侧（小指侧），上端粗大构成肘关节主要屈伸铰链。',
      landmarks: ['上端：鹰嘴、滑车切迹、冠突、尺骨粗隆、桡切迹、旋后肌嵴', '下端：尺骨头、尺骨茎突（养老/腕骨定位标志）'],
    },
  },
  {
    re: /femur/i,
    guide: {
      title: '股骨 · 人体最长最粗长骨',
      overview: '位于大腿，上接髋臼构成髋关节，下接胫骨与髌骨构成膝关节。',
      landmarks: [
        '上端：股骨头、股骨头凹、股骨颈、大转子（环跳穴定位标志）、小转子、转子间线、转子间嵴、转子窝',
        '骨体：粗线（内/外侧唇）、臀肌粗隆、耻骨肌线、腘面',
        '下端：内侧髁、外侧髁、内上髁、外上髁、收肌结节、髁间窝、髌面',
      ],
    },
  },
  {
    re: /tibia/i,
    guide: {
      title: '胫骨 · 小腿内侧主要承重骨',
      overview: '位于小腿内侧，承重并传导下肢力线。',
      landmarks: [
        '上端：内侧髁、外侧髁、髁间隆起、腓关节面、胫骨粗隆（髌韧带止点）',
        '骨体：前缘（胫骨前嵴，足三里定位标志）、骨间缘、比目鱼肌线',
        '下端：内踝（三阴交/太溪定位标志）、内踝沟、腓切迹、下关节面',
      ],
    },
  },
  {
    re: /fibula/i,
    guide: {
      title: '腓骨 · 小腿外侧细长骨',
      overview: '位于小腿外侧，不直接承重但稳定踝关节外侧并为肌肉提供附着。',
      landmarks: ['上端：腓骨头（阳陵泉定位标志）、腓骨颈（紧邻腓总神经）', '下端：外踝（昆仑/申脉/悬钟定位标志）、外踝窝'],
    },
  },
  {
    re: /pelvis|hip bone|ilium|ischium|pubis/i,
    guide: {
      title: '髋骨 / 骨盆 · 髂骨、坐骨与耻骨融合而成',
      overview: '连接脊柱与下肢，保护盆腔脏器并承受躯干重量。',
      landmarks: [
        '髂骨：髂嵴、髂前上棘、髂前下棘、髂后上棘、髂后下棘、髂窝、耳状面、弓状线、坐骨大切迹',
        '坐骨：坐骨棘、坐骨小切迹、坐骨结节、坐骨支',
        '耻骨：耻骨结节、耻骨梳、耻骨联合面、闭孔、髋臼（月状面与髋臼切迹）',
      ],
    },
  },
  {
    re: /sacrum|coccyx/i,
    guide: {
      title: '骶骨与尾骨 · 脊柱下端融合骨',
      overview: '构成骨盆后壁，八髎穴（上/次/中/下髎）即正对第1–4骶后孔。',
      landmarks: ['岬、骶前孔、骶后孔（第1–4对）、骶正中嵴、骶中间嵴、骶外侧嵴、骶管裂孔、骶角、耳状面'],
    },
  },
  {
    re: /vertebra|atlas|axis|spine/i,
    guide: {
      title: '椎骨 · 脊柱节段骨',
      overview: '由椎体与椎弓围成椎孔（连成椎管容纳脊髓），棘突为督脉与背俞穴核心定位标志。',
      landmarks: ['椎体、椎弓根、椎弓板、椎孔、椎间孔（脊神经穿出）、棘突、横突（颈椎含横突孔）、上/下关节突、椎上/下切迹'],
    },
  },
  {
    re: /sternum|manubrium|xiphoid/i,
    guide: {
      title: '胸骨 · 胸前正中扁骨',
      overview: '位于胸前壁正中，连接第1–7肋软骨保护心肺，任脉天突至膻中循行其上。',
      landmarks: ['颈静脉切迹（天突穴）、锁切迹、胸骨柄、胸骨角（平第2肋软骨与第4胸椎下缘）、胸骨体、肋切迹、剑突'],
    },
  },
  {
    re: /rib|costal/i,
    guide: {
      title: '肋骨 · 胸廓弓形扁骨',
      overview: '共12对，后端接胸椎，前端经肋软骨连胸骨，围成胸廓保护心肺肝脾。',
      landmarks: ['肋头、肋颈、肋结节、肋角、肋体、肋沟（下缘内面，走行肋间动静脉与神经，针刺须避让）'],
    },
  },
  {
    re: /skull|cranium|frontal|parietal|occipital|temporal|sphenoid|maxilla|mandible|zygomatic/i,
    guide: {
      title: '颅骨 · 脑颅与面颅骨',
      overview: '保护脑组织与感觉器官，分布丰富血管神经穿行孔裂。',
      landmarks: [
        '主要突起与嵴：枕外隆凸、乳突（翳风/完骨标志）、颧弓、眉弓、冠突、髁突、下颌角（颊车标志）',
        '主要孔、窝与切迹：眶上切迹/孔、眶下孔（四白）、颏孔、枕骨大孔、颈静脉孔、垂体窝（蝶鞍）、翼点、外耳门',
      ],
    },
  },
  {
    re: /metatarsal|tarsal|calcaneus|talus|patella|carpal|metacarpal|phalanx/i,
    guide: {
      title: '手足短骨与籽骨',
      overview: '构成腕掌指与跗跖趾关节，承担精细抓握与足弓缓冲。',
      landmarks: ['骨底、骨体、骨头、关节面、跟骨结节、载距突、第5跖骨粗隆、腕骨沟、髌底与髌尖'],
    },
  },
];

const VISCERA_AND_MUSCLE_DB: Array<{ re: RegExp; guide: BoneLandmarkGuide }> = [
  { re: /colon|cecum|appendix|rectum|large intestine|sigmoid/i, guide: { title: '大肠分段与特征结构', overview: '大肠起于右髂窝回盲瓣，终于肛门，全长约1.5m，主要吸收水分与形成粪便。', landmarks: ['盲肠与阑尾：位于右下腹，回盲瓣防反流；阑尾根部体表投影为麦氏点', '结肠四部两曲：升结肠→结肠右曲（肝曲）→横结肠→结肠左曲（脾曲）→降结肠→乙状结肠', '结肠三大特征：结肠带、结肠袋、肠脂垂', '直肠与肛管：骶曲与会阴曲，下部膨大为直肠壶腹'] } },
  { re: /small intestine|duodenum|jejunum|ileum/i, guide: { title: '小肠分段与解剖特征', overview: '小肠为消化吸收主要场所，全长5-7m，自幽门至回盲瓣依次分为十二指肠、空肠与回肠。', landmarks: ['十二指肠：分上部、降部（含十二指肠大乳头）、水平部及升部（Treitz 韧带固定）', '空肠：占近侧 2/5，位于左上腹，环状皱襞高而密', '回肠：占远侧 3/5，位于右下腹及盆腔，含丰富 Peyer 斑'] } },
  { re: /stomach|gastric/i, guide: { title: '胃的形态分部与壁层结构', overview: '胃为消化管最膨大部，上接食管、下续十二指肠，具受纳腐熟与初步消化功能。', landmarks: ['四部：贲门部、胃底、胃体、幽门部（幽门窦与幽门管）', '两弯两壁：胃小弯（角切迹）、胃大弯；前壁与后壁', '胃壁四层：黏膜层、黏膜下层、三层平滑肌层、浆膜层'] } },
  { re: /liver|hepatic/i, guide: { title: '肝脏分叶与肝门韧带', overview: '肝为人体最大实质性腺体，主要位于右季肋区与腹上区，承担代谢、解毒与胆汁分泌。', landmarks: ['分叶：肝左叶、肝右叶、方叶与尾状叶', '第一肝门（横沟）：肝门静脉、肝固有动脉、肝总管出入处', '韧带固定：镰状韧带、冠状韧带、三角韧带与肝胃/肝十二指肠韧带'] } },
  { re: /gallbladder|bile/i, guide: { title: '胆囊分部与胆道三角', overview: '胆囊位于肝右叶下面胆囊窝内，储存与浓缩胆汁，经胆囊管汇入胆总管。', landmarks: ['四部：胆囊底（Murphy点）、胆囊体、胆囊颈（Hartmann囊）、胆囊管', 'Calot 三角：胆囊管、肝总管与肝下面围成，内行胆囊动脉'] } },
  { re: /pancreas/i, guide: { title: '胰腺分部与导管系统', overview: '胰为腹膜后器官，横卧于第1-2腰椎前方，兼有外分泌与内分泌功能。', landmarks: ['四部：胰头（含钩突）、胰颈、胰体、胰尾（抵脾门）', '主胰管（Wirsung管）与胆总管汇合为肝胰壶腹开口于十二指肠大乳头'] } },
  { re: /spleen/i, guide: { title: '脾脏形态与脾门切迹', overview: '脾为人体最大外周免疫器官，位于左季肋区深部第9-11肋深面。', landmarks: ['两面：膈面（光滑隆凸）与脏面（贴胃底、左肾及结肠左曲）', '脾门：位于脏面中央，脾动静脉出入处', '脾切迹：上缘前部2-3个切迹，为临床触诊重要标志'] } },
  { re: /brain|cerebr|cerebell|brainstem|spinal cord|pons|medulla|third ventricle|fourth ventricle|lateral ventricle|choroid plexus/i, guide: { title: '中枢神经系统分区与核心结构', overview: '中枢神经系统由脑（端脑、间脑、小脑、脑干）与脊髓组成，司理感觉、运动与高级整合功能。', landmarks: ['大脑皮质：额叶、顶叶、颞叶、枕叶与岛叶', '深部灰白质：基底核、内囊、海马与丘脑', '小脑与脑干：小脑半球/蚓部；中脑、脑桥、延髓', '脑室与脊髓：侧脑室、第三/四脑室；脊髓圆锥与马尾'] } },
  { re: /heart|atrium|myocardium|wall of ventricle|left ventricle|right ventricle|interventricular/i, guide: { title: '心脏四腔、瓣膜与传导系统', overview: '心位于中纵隔心包内，为体循环与肺循环的动力泵。', landmarks: ['四腔与瓣膜：右心房→三尖瓣→右心室→肺动脉瓣；左心房→二尖瓣→左心室→主动脉瓣', '表面沟纹：冠状沟、前室间沟与后室间沟', '传导系统：窦房结→房室结→His束→左右束支→浦肯野纤维'] } },
  { re: /lung|bronch|trachea/i, guide: { title: '肺叶分段、肺门与气道结构', overview: '气管于胸骨角平面分叉为左右主支气管，入肺门后分支形成支气管肺段。', landmarks: ['右肺三叶：上叶、中叶、下叶（水平裂与斜裂分隔）', '左肺二叶：上叶、下叶，前缘下部有心切迹与左肺小舌', '肺门与肺根：主支气管、肺动静脉及神经淋巴管出入处（肺尖高出锁骨2-3cm）'] } },
  { re: /kidney|renal/i, guide: { title: '肾脏内部结构与肾门', overview: '肾为腹膜外位器官，左肾高于右肾半个椎体，滤过生成尿液并调节水盐平衡。', landmarks: ['皮质与髓质：外层肾皮质（含肾柱），内层肾髓质（15-20个肾锥体）', '集尿管道：肾乳头→肾小盏→肾大盏→肾盂→输尿管', '肾门排列：自前向后依次为肾静脉（V）、肾动脉（A）、肾盂（P）'] } },
  { re: /ureter/i, guide: { title: '输尿管分段与三处生理狭窄', overview: '输尿管为腹膜外位肌性管道，全长25-30cm，分腹部、盆部与壁内部三段。', landmarks: ['第一狭窄：肾盂与输尿管移行处', '第二狭窄：跨过髂血管处', '第三狭窄：斜穿膀胱壁的壁内部（结石最易嵌顿）'] } },
  { re: /bladder/i, guide: { title: '膀胱分部与膀胱三角', overview: '膀胱为储存尿液的肌性囊状器官，空虚时位于小骨盆腔内。', landmarks: ['四部：膀胱尖、膀胱体、膀胱底、膀胱颈', '膀胱三角：位于膀胱底内面，黏膜平滑无皱襞，为肿瘤与结核好发部位'] } },
  { re: /prostate/i, guide: { title: '前列腺分叶与尿道前列腺部', overview: '前列腺位于膀胱颈下方、尿生殖膈上方，环绕尿道起始部。', landmarks: ['分叶：前叶、中叶（易增生压迫尿道）、后叶（癌好发）、左/右侧叶', '内部通道：尿道前列腺部纵贯其中，后壁有精阜'] } },
];

const SYSTEM_ZH_DESC: Record<string, string> = {
  skeletal: '骨骼系统构成人体支架与保护腔室，表面具有突、棘、嵴、粗隆、结节、髁、窝、沟、孔、管等骨性标志，是体表触诊与骨度分寸取穴的核心解剖基准。',
  muscular: '肌肉系统通过肌腱起止于骨骼与深筋膜，收缩牵引关节产生运动并维持姿势；肌间隔与深筋膜层是神经血管束与中医经筋、腠理的重要走行层次。',
  heart: '心脏位于中纵隔，由左/右心房与心室构成双循环泵血中枢，表面冠状沟与前/后室间沟走行冠状动静脉。',
  cardiac: '心脏位于中纵隔，由左/右心房与心室构成双循环泵血中枢，表面冠状沟与前/后室间沟走行冠状动静脉。',
  arterial: '动脉系统将含氧血自心脏输送至全身脏腑与肢体，主干多伴行于骨沟与肌间隔，深刺穴位时需严格避让。',
  venous: '静脉系统将静脉血回流至右心房，由浅静脉网与深伴行静脉共同构成，含静脉瓣防止血液逆流。',
  nervous: '神经系统由脑、脊髓、脑神经、脊神经及自主神经节构成，支配躯体感觉运动与内脏功能调节。',
  respiratory: '呼吸系统由鼻腔、咽喉、气管、支气管与双肺构成，实现气体交换；肺尖高出锁骨内侧端，肩井/缺盆等穴严禁深刺防气胸。',
  digestive: '消化系统由消化管与肝、胆、胰等消化腺组成，主导食物摄取、消化吸收与代谢解毒。',
  urinary: '泌尿系统由双肾、输尿管、膀胱与尿道组成，负责滤过代谢废物、维持水电解质与酸碱平衡。',
  reproductive: '生殖系统包含内/外生殖器官与性腺，承担生殖细胞生成与性激素分泌功能。',
  lymphatic: '淋巴系统由毛细淋巴管、淋巴管、胸导管、乳糜池及颈/腋/腹股沟淋巴结群与胸腺/脾构成，承担组织液回流与免疫防御。',
  endocrine: '内分泌系统由垂体、松果体、甲状腺、甲状旁腺、肾上腺与胰岛等无管腺体组成，通过激素体液调节全身代谢与节律。',
  sensory: '感觉器官包含视器（眼球及附属器）、前庭蜗器（外/中/内耳）及嗅/味觉感受器。',
  integumentary: '体被系统由表皮、真皮与皮下浅筋膜构成，对应中医“十二皮部”与卫气护表防线。',
  articular: '关节韧带与结缔组织由关节囊、韧带、半月板、胸腰筋膜、髂胫束、项韧带及腕横韧带组成，维系关节稳定与力学传导。',
};

export function getChineseAnatomyExplanation(rawName: string, systemId: string): string {
  for (const item of BONE_LANDMARK_DB) {
    if (item.re.test(rawName)) {
      return `${item.guide.overview}\n【核心骨性标志（沟/棘/嵴/突/窝/孔）】\n· ${item.guide.landmarks.join('\n· ')}`;
    }
  }
  for (const item of VISCERA_AND_MUSCLE_DB) {
    if (item.re.test(rawName)) {
      return `${item.guide.overview}\n【${item.guide.title}】\n· ${item.guide.landmarks.join('\n· ')}`;
    }
  }
  const key = (systemId || '').toLowerCase();
  return SYSTEM_ZH_DESC[key] || '人体标准解剖结构，可结合孤立观察与局部不同色分区精查各表面结构与临床定位。';
}

export interface BonePin3D {
  name: string;
  desc: string;
  /** Normalized anchor inside the isolated part's bounding box: x in [-0.5..0.5], y in [0..1], z in [-0.5..0.5] */
  rel: [number, number, number];
  /** Distinct high-contrast color hex for this anatomical region */
  color: number;
  /** Optional axis stretch weights [wx, wy, wz] (>1 shrinks influence along that axis, <1 elongates) */
  weight?: [number, number, number];
  /** When true on unpaired midline bones/organs, mirrors across X so both left (+X) and right (-X) halves share this landmark zone */
  symX?: boolean;
}

export type PartColorRegion = BonePin3D;

function assignDistinctColors(items: Array<Omit<BonePin3D, 'color'> & { color?: number }>): BonePin3D[] {
  return items.map((it, idx) => ({
    ...it,
    color: REGION_PALETTE[idx % REGION_PALETTE.length],
  }));
}

const BONE_3D_REGIONS_DB: Array<{ re: RegExp; category: string; pins: BonePin3D[] }> = [
  {
    re: /femur/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '股骨头', desc: '与髋臼构成髋关节，球形关节面，内侧中央有股骨头凹', rel: [-0.36, 0.95, 0.04] },
      { name: '股骨颈', desc: '连接股骨头与骨干，颈干角约127°，老年易骨折部位', rel: [-0.18, 0.89, 0.03] },
      { name: '大转子', desc: '股骨颈外上方粗大隆起，臀中/小肌止点，环跳穴骨标', rel: [0.34, 0.90, -0.05] },
      { name: '小转子', desc: '股骨颈后内下方锥状隆起，髂腰肌止点', rel: [-0.12, 0.79, -0.22] },
      { name: '转子间线/嵴', desc: '前面转子间线附着髂股韧带，后面转子间嵴附着股方肌', rel: [0.08, 0.83, 0.16] },
      { name: '股骨干前外侧面', desc: '股中间肌起点，骨干微向前弓承重', rel: [0.04, 0.50, 0.22], weight: [1.0, 0.55, 1.0] },
      { name: '粗线（骨干后面）', desc: '骨干后面纵行骨嵴，内收肌群与股二头肌附着', rel: [0.0, 0.50, -0.24], weight: [1.0, 0.55, 1.0] },
      { name: '髌面', desc: '下端前面滑车状关节面，与髌骨构成髌股关节', rel: [0.0, 0.09, 0.30] },
      { name: '内侧髁与内上髁', desc: '下端内侧膨大，上方有收肌结节，构成膝关节内侧部', rel: [-0.32, 0.06, -0.05] },
      { name: '外侧髁与外上髁', desc: '下端外侧膨大，腓侧副韧带与腘肌附着', rel: [0.32, 0.06, -0.05] },
      { name: '髁间窝', desc: '内外侧髁间后面深窝，前后交叉韧带附着区', rel: [0.0, 0.05, -0.28] },
    ]),
  },
  {
    re: /humerus/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '肱骨头与解剖颈', desc: '半球形关节面，与肩胛骨关节盂构成肩关节，周缘为解剖颈', rel: [-0.28, 0.94, 0.0] },
      { name: '大结节', desc: '上端外侧隆起，冈上肌、冈下肌与小圆肌止点', rel: [0.32, 0.92, 0.08] },
      { name: '小结节与结节间沟', desc: '上端前面隆起（肩胛下肌止点），沟内行肱二头肌长头腱', rel: [-0.02, 0.89, 0.28] },
      { name: '外科颈', desc: '上端与骨干移行部，紧邻腋神经与旋肱后血管，极易骨折', rel: [0.02, 0.82, 0.0] },
      { name: '三角肌粗隆', desc: '骨干外侧中部V形粗糙面，三角肌止点（臂臑穴骨标）', rel: [0.26, 0.56, 0.08], weight: [1.0, 0.7, 1.0] },
      { name: '桡神经沟（后面）', desc: '骨干后面斜行浅沟，紧贴桡神经与肱深动脉，骨折易致垂腕', rel: [0.02, 0.48, -0.26], weight: [1.0, 0.65, 1.0] },
      { name: '骨干前下部', desc: '肱肌起点，向下移行至冠突窝与桡窝', rel: [0.0, 0.30, 0.22] },
      { name: '内上髁与尺神经沟', desc: '下端内侧突出部（屈肌总腱起点），后下方尺神经沟行尺神经', rel: [-0.38, 0.09, -0.04] },
      { name: '外上髁', desc: '下端外侧突出部，伸肌总腱起点（网球肘/曲池痛点）', rel: [0.36, 0.10, 0.02] },
      { name: '肱骨滑车与小头', desc: '下端前面关节面，内侧滑车接尺骨、外侧小头接桡骨头', rel: [0.0, 0.05, 0.22] },
      { name: '鹰嘴窝', desc: '下端后面深窝，伸肘时容纳尺骨鹰嘴', rel: [0.0, 0.07, -0.24] },
    ]),
  },
  {
    re: /tibia/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '内侧髁', desc: '上端内侧膨大，与股骨内侧髁关节（阴陵泉骨标）', rel: [-0.28, 0.94, 0.0] },
      { name: '外侧髁与腓关节面', desc: '上端外侧膨大，后下方有关节面接腓骨头', rel: [0.28, 0.94, 0.0] },
      { name: '髁间隆起', desc: '胫骨平台中央突起，前后交叉韧带附着', rel: [0.0, 0.98, 0.0] },
      { name: '胫骨粗隆', desc: '上端前面明显隆起，股四头肌髌韧带止点', rel: [0.0, 0.84, 0.30] },
      { name: '胫骨前嵴与内侧面', desc: '骨干前面锐利骨嵴，全长皮下可触及（足三里定位参照）', rel: [-0.04, 0.50, 0.24], weight: [1.0, 0.55, 1.0] },
      { name: '比目鱼肌线（后面）', desc: '骨干后面斜行骨线，比目鱼肌起点', rel: [0.0, 0.56, -0.24], weight: [1.0, 0.55, 1.0] },
      { name: '内踝', desc: '下端内侧向下突出，参与构成踝穴（三阴交/太溪定位标志）', rel: [-0.28, 0.05, 0.04] },
      { name: '腓切迹与下关节面', desc: '下端外侧腓切迹接腓骨，下面与距骨滑车构成踝关节', rel: [0.22, 0.06, -0.02] },
    ]),
  },
  {
    re: /fibula/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '腓骨头', desc: '上端膨大，与胫骨外侧髁关节（阳陵泉骨性标志）', rel: [0.05, 0.95, 0.0] },
      { name: '腓骨颈', desc: '腓骨头下方缩窄部，外侧紧贴腓总神经极易受损', rel: [0.0, 0.86, 0.0] },
      { name: '腓骨体', desc: '细长骨干，供腓骨长短肌及小腿后群肌附着', rel: [0.0, 0.48, 0.0], weight: [1.0, 0.5, 1.0] },
      { name: '外踝', desc: '下端膨大扁平，低于内踝且稍靠后（昆仑/申脉/悬钟标志）', rel: [0.10, 0.06, -0.04] },
    ]),
  },
  {
    re: /patella/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '髌底', desc: '上缘宽大钝圆，股四头肌腱附着处（鹤顶穴定位标志）', rel: [0.0, 0.88, 0.0] },
      { name: '髌尖', desc: '下端尖锐，髌韧带起点（犊鼻/内外膝眼参照）', rel: [0.0, 0.12, 0.06] },
      { name: '前面（粗糙面）', desc: '皮下可触及，纵行血管沟与腱膜纤维附着', rel: [0.0, 0.52, 0.34] },
      { name: '关节面（后面）', desc: '光滑软骨面，与股骨髌面构成髌股关节', rel: [0.0, 0.52, -0.34] },
    ]),
  },
  {
    re: /scapula/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '肩峰', desc: '肩胛冈外侧端扁平突起，肩部最高点（肩髃/肩髎定位标志）', rel: [0.38, 0.90, 0.14] },
      { name: '肩胛冈', desc: '背面横行高嵴，分隔冈上窝与冈下窝', rel: [0.04, 0.78, -0.28] },
      { name: '冈上窝', desc: '肩胛冈上方凹陷，冈上肌起点（秉风穴定位区）', rel: [-0.04, 0.88, -0.18] },
      { name: '冈下窝', desc: '肩胛冈下方宽阔凹陷，冈下肌起点（天宗穴正对中央）', rel: [-0.04, 0.48, -0.24] },
      { name: '肩胛下窝（前面）', desc: '前面（肋面）大而浅的凹陷，肩胛下肌起点', rel: [0.0, 0.52, 0.24] },
      { name: '喙突', desc: '上缘外侧向前外突出的钩状骨突，胸小肌/肱二头肌短头附着', rel: [0.26, 0.82, 0.30] },
      { name: '关节盂', desc: '外侧角浅梨形关节面，与肱骨头构成肩关节', rel: [0.38, 0.70, 0.06] },
      { name: '肩胛下角', desc: '下端钝尖，平第7胸椎棘突（膈俞/至阳定位标志）', rel: [-0.14, 0.08, -0.06] },
    ]),
  },
  {
    re: /clavicle/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '胸骨端', desc: '内侧端粗大，与胸骨柄锁切迹构成胸锁关节', rel: [-0.42, 0.46, 0.14] },
      { name: '锁骨体中段', desc: '呈S形弯曲，中1/3交界处最薄弱，临床骨折最高发区', rel: [0.0, 0.50, 0.06] },
      { name: '锥状结节与锁骨下沟', desc: '外侧下面喙锁韧带附着结节与锁骨下肌止点沟（缺盆深层）', rel: [0.22, 0.42, -0.12] },
      { name: '肩峰端', desc: '外侧端扁平，与肩胛骨肩峰构成肩锁关节（巨骨穴标志）', rel: [0.42, 0.56, -0.08] },
    ]),
  },
  {
    re: /ulna/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '鹰嘴', desc: '上端后面粗大突起，肱三头肌止点（肘尖/天井定位标志）', rel: [0.0, 0.95, -0.22] },
      { name: '滑车切迹', desc: '上端前面半月形深凹，与肱骨滑车构成肱尺关节', rel: [0.0, 0.90, 0.20] },
      { name: '冠突与尺骨粗隆', desc: '滑车切迹下前方突起，下方尺骨粗隆为肱肌止点', rel: [0.0, 0.80, 0.26] },
      { name: '尺骨干', desc: '三棱柱形骨干，后缘皮下全长可触及', rel: [0.0, 0.46, 0.0], weight: [1.0, 0.55, 1.0] },
      { name: '尺骨头', desc: '下端小而圆，周缘环状关节面与桡骨尺切迹关节', rel: [0.02, 0.07, 0.08] },
      { name: '尺骨茎突', desc: '尺骨头后内侧向下细小突起（养老/阳谷定位标志）', rel: [-0.20, 0.03, -0.12] },
    ]),
  },
  {
    re: /radius/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '桡骨头', desc: '上端扁圆形，上面与肱骨小头关节，周缘为环状关节面', rel: [0.0, 0.95, 0.0] },
      { name: '桡骨颈', desc: '桡骨头下方缩窄部，小儿易发桡骨头半脱位', rel: [0.0, 0.88, 0.0] },
      { name: '桡骨粗隆', desc: '颈下方内前侧隆起，肱二头肌腱止点', rel: [-0.18, 0.80, 0.18] },
      { name: '桡骨干', desc: '中部外侧面有旋前圆肌粗隆，主导前臂旋前旋后', rel: [0.06, 0.48, 0.0], weight: [1.0, 0.55, 1.0] },
      { name: '桡骨茎突与腕关节面', desc: '下端外侧向下尖突（列缺/阳溪标志），下面接舟月骨', rel: [0.24, 0.05, 0.04] },
    ]),
  },
  {
    re: /pelvis|hip bone|ilium|ischium|pubis/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '髂嵴', desc: '髂骨上缘肥厚弓形骨嵴，最高点平第4腰椎棘突', rel: [0.20, 0.95, 0.0] },
      { name: '髂前上棘 (ASIS)', desc: '髂嵴前端突出，腹股沟韧带与缝匠肌起点（五枢/维道标志）', rel: [0.36, 0.82, 0.34] },
      { name: '髂后上棘 (PSIS)', desc: '髂嵴后端突出，平第2骶椎，表面常有腰窝（骶凹）', rel: [0.16, 0.84, -0.34] },
      { name: '髂窝与耳状面', desc: '髂骨内面光滑浅窝（髂肌起点），后下方耳状面接骶骨', rel: [0.08, 0.70, 0.10] },
      { name: '髂骨臀面', desc: '髂骨外面宽阔骨面，臀大/中/小肌起点', rel: [0.34, 0.70, -0.14] },
      { name: '坐骨大切迹与坐骨棘', desc: '髂骨后缘深切迹，梨状肌与坐骨神经经此穿出盆腔', rel: [0.04, 0.44, -0.30] },
      { name: '髋臼', desc: '髂/坐/耻三骨融合而成的半球深窝，与股骨头构成髋关节', rel: [0.38, 0.42, 0.05] },
      { name: '坐骨结节', desc: '坐骨下后部粗糙大隆起，坐位承重支点与腘绳肌起点', rel: [0.14, 0.10, -0.22] },
      { name: '耻骨支与闭孔', desc: '前下方耻骨联合面（曲骨穴标志）及坐耻骨围成的闭孔', rel: [-0.20, 0.22, 0.26] },
    ]),
  },
  {
    re: /sacrum|coccyx/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '骶岬与骶底', desc: '第1骶椎前缘向前突出，骨盆上口后界核心标志', rel: [0.0, 0.92, 0.30] },
      { name: '骶前孔（盆面）', desc: '前面左右各4对孔，骶神经前支穿出构成骶丛', rel: [0.16, 0.60, 0.24], symX: true },
      { name: '骶后孔（八髎穴基准）', desc: '背面左右各4对孔，精准对应中医上/次/中/下髎八髎穴', rel: [0.20, 0.60, -0.24], symX: true },
      { name: '骶正中嵴', desc: '背面正中由骶椎棘突融合而成的纵行骨嵴', rel: [0.0, 0.62, -0.34] },
      { name: '耳状面', desc: '骶骨外侧部耳廓形关节面，与髂骨构成骶髂关节', rel: [0.38, 0.72, -0.04], symX: true },
      { name: '骶管裂孔与骶角', desc: '骶管下端三角形开口（腰俞/腰奇穴基准），硬膜外阻滞标志', rel: [0.0, 0.16, -0.26] },
    ]),
  },
  {
    re: /vertebra|atlas|axis/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '椎体', desc: '前方短圆柱状负重部，上下缘附着椎间盘', rel: [0.0, 0.50, 0.32] },
      { name: '棘突', desc: '椎弓板后正中向后下方伸出，督脉与背俞穴计数基准', rel: [0.0, 0.42, -0.40] },
      { name: '左侧横突', desc: '椎弓左侧向外伸出，竖脊肌与横突间韧带附着', rel: [0.38, 0.55, -0.06] },
      { name: '右侧横突', desc: '椎弓右侧向外伸出，颈椎含横突孔行椎动脉', rel: [-0.38, 0.55, -0.06] },
      { name: '椎弓板与椎孔', desc: '椎体与椎弓围成椎孔，上下连成椎管容纳脊髓', rel: [0.0, 0.52, -0.04] },
      { name: '上下关节突', desc: '椎弓根与椎弓板交界处突起，构成椎间关节与椎间孔', rel: [0.20, 0.84, -0.10], symX: true },
    ]),
  },
  {
    re: /sternum|manubrium|xiphoid/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '颈静脉切迹（天突）', desc: '胸骨柄上缘正中凹陷，平第2胸椎下缘，对应任脉天突穴', rel: [0.0, 0.94, 0.18] },
      { name: '胸骨柄', desc: '胸骨上部宽扁梯形，两侧接锁骨与第1肋软骨', rel: [0.0, 0.82, 0.22] },
      { name: '胸骨角（平第2肋）', desc: '柄与体交界向前微凸，平第2肋软骨与T4下缘（华盖穴）', rel: [0.0, 0.70, 0.28] },
      { name: '胸骨体（膻中区）', desc: '胸骨中部扁长方形，两侧接第2–7肋软骨，第4肋间平膻中', rel: [0.0, 0.42, 0.22], weight: [1.0, 0.65, 1.0] },
      { name: '剑突（鸠尾基准）', desc: '胸骨下端扁薄突起，平第9胸椎，对应中庭/鸠尾穴', rel: [0.0, 0.10, 0.16] },
    ]),
  },
  {
    re: /\bribs?\b|\bcostal\b/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '肋头', desc: '后端膨大，与胸椎椎体肋凹构成肋头关节', rel: [-0.40, 0.76, -0.30] },
      { name: '肋颈', desc: '肋头外侧缩窄部，连接肋头与肋结节', rel: [-0.26, 0.78, -0.34] },
      { name: '肋结节', desc: '肋颈外侧向后突起，与胸椎横突肋凹关节', rel: [-0.12, 0.80, -0.38] },
      { name: '肋角', desc: '肋骨后外侧急剧转弯处，竖脊肌外侧缘标志', rel: [0.22, 0.70, -0.32] },
      { name: '肋体与肋沟', desc: '下缘内面肋沟走行肋间血管神经，穿刺宜经肋骨上缘', rel: [0.30, 0.40, 0.08], weight: [0.7, 0.7, 0.7] },
    ]),
  },
  {
    re: /frontal/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '眶上缘与眶上切迹', desc: '眶上缘内中1/3切迹/孔，眶上神经血管穿出（攒竹/鱼腰）', rel: [0.16, 0.22, 0.38], symX: true },
      { name: '眉弓与眉间（印堂）', desc: '眶上缘上方横行弓状隆起，中央眉间对应印堂穴', rel: [0.0, 0.36, 0.42] },
      { name: '额结节', desc: '额鳞左右最突出隆起，对应阳白穴上方骨面', rel: [0.26, 0.65, 0.34], symX: true },
      { name: '额鳞顶部', desc: '额骨前上部宽大骨板，构成前额与颅前窝前壁（神庭/头维）', rel: [0.0, 0.82, 0.14] },
    ]),
  },
  {
    re: /occipital/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '枕鳞上部', desc: '后顶至枕外隆凸上方骨板，构成后颅壁（强间/脑户）', rel: [0.0, 0.80, -0.30] },
      { name: '枕外隆凸与上项线', desc: '外面正中明显隆起及向两侧延伸的弓形骨嵴（脑户/玉枕/风池）', rel: [0.0, 0.54, -0.40] },
      { name: '枕骨大孔', desc: '颅底中央大孔，延髓与脊髓移行并有椎动脉穿入（风府深层）', rel: [0.0, 0.16, 0.02] },
      { name: '枕髁', desc: '枕骨大孔两侧椭圆形关节面，与寰椎构成寰枕关节', rel: [0.20, 0.12, 0.10], symX: true },
    ]),
  },
  {
    re: /temporal/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '颞鳞', desc: '颞骨上部薄鳞状骨板，颞肌起点（率谷/曲鬓深层）', rel: [0.18, 0.78, 0.04] },
      { name: '颧突与下颌窝', desc: '向前伸出构成颧弓（上关/下关标志），根部下方为下颌窝', rel: [0.30, 0.42, 0.28] },
      { name: '外耳门', desc: '外耳道外侧骨性开口（听宫/耳门/听会深层骨标）', rel: [0.26, 0.38, -0.04] },
      { name: '乳突', desc: '外耳门后下方锥状隆起，胸锁乳突肌止点（翳风/完骨标志）', rel: [0.24, 0.20, -0.24] },
      { name: '岩部与茎突', desc: '内含内耳骨迷路，下方细长茎突附着舌骨肌群', rel: [-0.14, 0.20, -0.06] },
    ]),
  },
  {
    re: /mandible/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '下颌头（髁突）', desc: '下颌支后上端膨大关节面，与颞骨构成颞下颌关节', rel: [0.36, 0.88, -0.24], symX: true },
      { name: '冠突', desc: '下颌支上缘前部扁三角形突起，颞肌止点', rel: [0.34, 0.84, 0.06], symX: true },
      { name: '下颌支', desc: '后方垂直扁方形骨板，内外侧附着咬肌与翼内肌', rel: [0.36, 0.56, -0.14], symX: true },
      { name: '下颌角', desc: '下颌体与下颌支后缘交界钝角，咬肌附着（颊车穴骨标）', rel: [0.38, 0.26, -0.24], symX: true },
      { name: '下颌体与颏孔', desc: '马蹄形水平骨体（大迎/承浆标志），第2前磨牙下方为颏孔', rel: [0.0, 0.24, 0.34] },
    ]),
  },
  {
    re: /maxilla/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '额突', desc: '向上伸至额骨鼻部，参与构成鼻外侧壁与眶内侧壁（睛明参照）', rel: [0.12, 0.86, 0.26] },
      { name: '眶下缘与眶下孔', desc: '眶下缘下方约1cm处孔，眶下神经穿出（四白穴定位标志）', rel: [0.22, 0.62, 0.36] },
      { name: '颧突', desc: '向外上方伸出与颧骨相连，承托面部颧区力量（颧髎参照）', rel: [0.38, 0.54, 0.16] },
      { name: '牙槽突与腭突', desc: '下缘容纳上颌牙根，水平腭突构成硬腭前2/3', rel: [0.16, 0.16, 0.34] },
    ]),
  },
  {
    re: /sphenoid|ethmoid|vomer|hyoid|skull|cranium/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '顶部 / 上部骨板', desc: '颅顶或骨体上部隆凸区', rel: [0.0, 0.82, 0.0] },
      { name: '大翼 / 侧方翼突区', desc: '向两侧展开的对称骨翼（翼点与颞下窝骨标）', rel: [0.36, 0.52, 0.12], symX: true },
      { name: '前部 / 眶面与鼻面', desc: '面向眼眶与鼻腔前部骨壁', rel: [0.14, 0.42, 0.36], symX: true },
      { name: '蝶鞍 / 颅底深部', desc: '正中蝶鞍垂体窝及颅底孔裂穿行区', rel: [0.0, 0.16, -0.10] },
    ]),
  },
  {
    re: /parietal|zygomatic|nasal|lacrimal|palatine/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '顶结节 / 上部骨板', desc: '颅顶隆凸或骨板主体区（百会/通天/四神聪区）', rel: [0.20, 0.78, 0.0] },
      { name: '翼点 / 颧弓侧缘', desc: '额顶颞蝶四骨汇合翼点（太阳穴深层）或颧弓突起', rel: [0.36, 0.52, 0.16] },
      { name: '眶缘 / 前面部', desc: '骨性眼眶边界或鼻梨状孔前缘', rel: [0.14, 0.38, 0.38] },
      { name: '颅底面 / 后下部', desc: '颅底关节连接面或下缘深层区', rel: [0.14, 0.14, -0.14] },
    ]),
  },
  {
    re: /calcaneus/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '跟骨结节', desc: '后端向下突出部，跟腱止点与足跟负重支点（水泉/仆参标志）', rel: [0.0, 0.28, -0.42] },
      { name: '载距突', desc: '内侧面水平突出，承托距骨头（照海穴深层骨标）', rel: [-0.32, 0.62, 0.10] },
      { name: '距骨关节面', desc: '上面前中后关节面，与距骨构成距下关节', rel: [0.0, 0.86, 0.04] },
      { name: '跟骨前部与跟骨沟', desc: '前接骰骨，上面跟骨沟参与构成跗骨窦（申脉/金门参照）', rel: [0.10, 0.54, 0.34] },
    ]),
  },
  {
    re: /talus/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '距骨滑车', desc: '距骨体上面鞍状关节面，与胫腓骨下端构成踝关节', rel: [0.0, 0.90, -0.05] },
      { name: '距骨头', desc: '前端半球形关节面，与足舟骨构成距舟关节', rel: [-0.08, 0.48, 0.42] },
      { name: '距骨颈', desc: '距骨头与体之间缩窄部，血供薄弱易缺血坏死', rel: [-0.04, 0.56, 0.18] },
      { name: '距骨后突', desc: '距骨体后方突起，内有拇长屈肌腱沟', rel: [0.0, 0.36, -0.40] },
    ]),
  },
  {
    re: /metatarsal|tarsal|cuneiform|cuboid|navicular|phalanx of.*(toe|big toe|little toe)|pedal/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '近端跖/趾骨底（后端）', desc: '后方近端膨大关节面，与跗骨构成跗跖关节（太冲/公孙/京骨区）', rel: [0.0, 0.48, -0.38] },
      { name: '骨体骨干', desc: '水平向前延伸的微弓骨干，承托足纵弓与骨间肌附着', rel: [0.0, 0.52, 0.0] },
      { name: '远端跖/趾骨头（前端）', desc: '前方远端球形关节面，构成跖趾或趾间关节（大都/束骨区）', rel: [0.0, 0.46, 0.38] },
      { name: '侧副韧带结节', desc: '远端侧方副韧带附着结节', rel: [0.28, 0.48, 0.24] },
    ]),
  },
  {
    re: /metacarpal|carpal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|phalanx|phalanges/i,
    category: '骨性分区',
    pins: assignDistinctColors([
      { name: '近端骨底（上端）', desc: '近腕侧膨大部，与腕骨或近侧指骨构成关节（合谷/中渚近端）', rel: [0.0, 0.88, 0.0] },
      { name: '骨体骨干', desc: '中间微弓骨干，供骨间肌与屈伸肌腱附着', rel: [0.0, 0.50, 0.10] },
      { name: '远端骨头（下端关节面）', desc: '远端球形或滑车状关节面，构成掌指或指间关节', rel: [0.0, 0.14, 0.0] },
      { name: '侧副韧带结节', desc: '骨端侧方副韧带附着结节', rel: [0.26, 0.22, -0.06] },
    ]),
  },
];

const ORGAN_3D_REGIONS_DB: Array<{ re: RegExp; category: string; pins: BonePin3D[] }> = [
  {
    re: /brain|cerebr|frontal lobe|parietal lobe|temporal lobe|occipital lobe|cerebell|brainstem|pons|medulla|(?:third|fourth|lateral)\s+ventricle/i,
    category: '中枢分区',
    pins: assignDistinctColors([
      { name: '额叶（运动与执行中枢）', desc: '中央沟前方，含中央前回躯体运动区、Broca语言中枢与前额叶', rel: [0.0, 0.66, 0.34] },
      { name: '顶叶（躯体感觉中枢）', desc: '中央沟后方，含中央后回躯体感觉区与空间整合皮质（百会深层）', rel: [0.0, 0.84, -0.12] },
      { name: '颞叶（听觉与记忆中枢）', desc: '外侧沟下方，含听觉皮质、Wernicke区与深部海马体', rel: [0.36, 0.44, 0.04], symX: true },
      { name: '枕叶（视觉中枢）', desc: '大脑半球后端，距状沟两侧为初级视觉皮质（玉枕/脑户深层）', rel: [0.0, 0.50, -0.40] },
      { name: '小脑（平衡协调中枢）', desc: '位于颅后窝，分左右小脑半球与蚓部，精准调控肌张力与共济运动', rel: [0.0, 0.24, -0.32] },
      { name: '脑干（中脑/脑桥/延髓）', desc: '生命中枢，调控呼吸心跳并发出第III–XII对脑神经（风府/哑门严防深刺）', rel: [0.0, 0.14, 0.04] },
    ]),
  },
  {
    re: /heart|(?:left|right)\s+ventricle|wall of ventricle|atrium|myocardium|pericardium/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '右心房（含窦房结）', desc: '位于心右上方，接收上下腔静脉及冠状窦静脉血，含正常起搏点窦房结', rel: [-0.28, 0.74, 0.06] },
      { name: '左心房', desc: '构成心底大部，位于心后上方，接收左右四条肺静脉动脉血', rel: [0.18, 0.76, -0.26] },
      { name: '右心室', desc: '构成心胸肋面（前面）大部，经肺动脉瓣将静脉血泵入肺动脉', rel: [-0.14, 0.36, 0.28] },
      { name: '左心室', desc: '心壁最厚，构成心左缘与心尖，经主动脉瓣泵血至全身动脉系统', rel: [0.24, 0.38, -0.06] },
      { name: '心尖', desc: '由左心室构成，朝向左前下方，体表搏动位于左第5肋间锁骨中线内1-2cm', rel: [0.30, 0.10, 0.26] },
      { name: '心底与大血管根部', desc: '主动脉、肺动脉干与上腔静脉出入心基部，周围绕冠状沟', rel: [0.0, 0.90, 0.0] },
    ]),
  },
  {
    re: /lung|bronch/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '肺尖', desc: '钝圆向上突入颈根部，高出锁骨内侧1/3上方2-3cm（肩井/缺盆禁深刺）', rel: [0.0, 0.94, 0.0] },
      { name: '肺上叶', desc: '位于斜裂/水平裂上方，含尖、后、前等支气管肺段', rel: [0.06, 0.70, 0.18] },
      { name: '中叶 / 左肺舌叶区', desc: '右肺水平裂与斜裂之间为中叶，左肺前下缘心切迹旁为肺小舌', rel: [0.10, 0.42, 0.28] },
      { name: '肺下叶', desc: '位于斜裂后下方，构成肺后下大部，对应肺俞/膈俞深层', rel: [0.04, 0.24, -0.24] },
      { name: '肺门与纵隔面', desc: '肺内侧面中央凹陷，主支气管、肺动静脉及淋巴神经出入肺根', rel: [-0.30, 0.54, -0.02] },
      { name: '肺底（膈面）', desc: '半月形凹陷紧贴膈穹隆，右肺底下方隔膈相邻肝脏', rel: [0.0, 0.08, 0.02] },
    ]),
  },
  {
    re: /liver|hepatic/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '肝右叶膈面', desc: '肝脏最大叶，位于右季肋区膈下，外侧紧贴第7–11肋（期门深层）', rel: [-0.28, 0.62, 0.16] },
      { name: '肝左叶', desc: '位于镰状韧带左侧，伸入腹上区覆盖胃前壁（巨阙/中脘深层）', rel: [0.34, 0.68, 0.18] },
      { name: '肝下缘与方叶', desc: '脏面前部介于胆囊窝与肝圆韧带裂之间，邻近幽门与横结肠', rel: [0.04, 0.26, 0.24] },
      { name: '尾状叶', desc: '脏面后部介于下腔静脉沟与静脉韧带裂之间，血供独立', rel: [0.02, 0.64, -0.28] },
      { name: '第一肝门（横沟）', desc: '脏面中央横沟，肝总管、肝固有动脉、肝门静脉及神经淋巴管出入', rel: [-0.04, 0.34, -0.18] },
      { name: '肝裸区与后上缘', desc: '膈面后部无腹膜覆盖区，借冠状韧带直接连于膈肌', rel: [-0.22, 0.80, -0.24] },
    ]),
  },
  {
    re: /stomach|gastric/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '贲门部', desc: '食管与胃连接处，位于第11胸椎左侧，防胃酸反流', rel: [-0.24, 0.88, -0.06] },
      { name: '胃底', desc: '贲门切迹水平线以上膨隆部，直立时含气体（胃泡），紧贴左膈穹', rel: [0.22, 0.90, -0.08] },
      { name: '胃体', desc: '胃底与角切迹之间最大主体部，富含分泌胃酸与胃蛋白酶的胃腺', rel: [0.08, 0.52, 0.22] },
      { name: '胃小弯与角切迹', desc: '凹向右上方，最弯处为角切迹，为胃溃疡最高发部位', rel: [-0.22, 0.54, 0.04] },
      { name: '胃大弯', desc: '凸向左下方，附着大网膜与胃网膜左右动脉弓', rel: [0.30, 0.34, 0.14] },
      { name: '幽门窦与幽门管', desc: '角切迹至幽门瓣，幽门括约肌精准调控食糜排入十二指肠', rel: [-0.30, 0.16, 0.14] },
    ]),
  },
  {
    re: /kidney|renal/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '肾上极', desc: '宽而薄，内上方紧贴肾上腺，左肾上极平第11胸椎下缘', rel: [0.0, 0.90, 0.0] },
      { name: '肾下极', desc: '窄而厚，平第2–3腰椎（肾俞/命门深层解剖定位）', rel: [0.0, 0.10, 0.0] },
      { name: '肾门与肾盂区', desc: '内侧缘中央凹陷，自前向后依次为肾静脉(V)、肾动脉(A)、肾盂(P)', rel: [-0.32, 0.50, 0.0] },
      { name: '肾外侧缘（皮质隆凸）', desc: '光滑隆凸朝向后外侧，外层为富含肾小球的肾皮质', rel: [0.32, 0.52, 0.0] },
      { name: '肾前面与后面', desc: '前面覆腹膜邻接腹腔脏器，后面贴腰大肌与腰方肌', rel: [0.0, 0.50, 0.28] },
    ]),
  },
  {
    re: /spleen/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '脾膈面', desc: '外侧面光滑隆凸，隔膈肌与左第9–11肋相对（章门深层）', rel: [0.30, 0.54, -0.10] },
      { name: '脾脏面（胃/肾压迹）', desc: '内侧面凹陷，前贴胃底、后贴左肾、下贴结肠左曲', rel: [-0.26, 0.56, 0.10] },
      { name: '脾门', desc: '脏面中央凹陷，脾动脉、脾静脉与神经淋巴出入处', rel: [-0.28, 0.42, -0.04] },
      { name: '脾上缘（脾切迹）', desc: '前上缘锐利具2–3个切迹，为临床触诊脾肿大的重要特征', rel: [0.06, 0.78, 0.26] },
      { name: '脾后端与前端', desc: '后端圆钝靠近脊柱，前端宽阔向前下抵腋中线', rel: [0.04, 0.18, 0.24] },
    ]),
  },
  {
    re: /pancreas/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '胰头与钩突', desc: '右端膨大嵌于十二指肠“C”形袢内，下左突为钩突包绕肠系膜上血管', rel: [-0.36, 0.34, 0.10] },
      { name: '胰颈', desc: '连接胰头与胰体的狭窄部，后方为门静脉汇合处', rel: [-0.14, 0.48, 0.12] },
      { name: '胰体', desc: '三棱柱形横跨第1–2腰椎及腹主动脉前方（中脘深层）', rel: [0.12, 0.60, 0.04] },
      { name: '胰尾', desc: '左端变细行于脾肾韧带内直抵脾门，胰岛分布最密集', rel: [0.38, 0.78, -0.16] },
    ]),
  },
  {
    re: /gallbladder|bile/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '胆囊底', desc: '盲端膨大常突出肝下缘，体表投影位于右锁骨中线与右肋弓交点（Murphy点）', rel: [-0.22, 0.20, 0.30] },
      { name: '胆囊体', desc: '主体部分，紧贴肝下面胆囊窝，浓缩并储存胆汁', rel: [0.0, 0.52, 0.08] },
      { name: '胆囊颈（Hartmann囊）', desc: '缩窄弯曲部，下壁囊状膨出易嵌顿胆结石', rel: [0.20, 0.78, -0.16] },
      { name: '胆囊管', desc: '内含螺旋襞（Heister瓣），汇入肝总管构成胆总管（Calot三角）', rel: [0.34, 0.90, -0.26] },
    ]),
  },
  {
    re: /colon|cecum|rectum|large intestine|sigmoid/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '盲肠与升结肠', desc: '位于右下腹与右外侧腹，接回盲瓣与阑尾，向上至肝曲', rel: [-0.36, 0.44, 0.06] },
      { name: '横结肠与肝/脾曲', desc: '横跨上腹部（中脘/天枢深层），具典型结肠带、结肠袋与肠脂垂', rel: [0.0, 0.84, 0.24] },
      { name: '降结肠与乙状结肠', desc: '沿左腹外侧下行入左髂窝呈“S”形弯曲进入盆腔', rel: [0.36, 0.46, 0.02] },
      { name: '直肠与直肠壶腹', desc: '贴骶骨前面下行，下部膨大为直肠壶腹，下续肛管', rel: [0.0, 0.12, -0.18] },
    ]),
  },
  {
    re: /small intestine|duodenum|jejunum|ileum/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '十二指肠与空肠上段', desc: '吸收营养核心区，位于左上腹及脐上，管径粗、环状皱襞密', rel: [0.16, 0.82, 0.08] },
      { name: '空肠中下段', desc: '盘曲于脐周及左腹（天枢/神阙深层），血供丰富', rel: [0.22, 0.50, 0.20] },
      { name: '回肠上段', desc: '位于脐下及右中腹，管壁渐薄', rel: [-0.18, 0.42, 0.18] },
      { name: '回肠末端（盆腔段）', desc: '位于右下腹及盆腔，富含集合淋巴滤泡（Peyer斑），汇入回盲瓣', rel: [-0.16, 0.14, 0.04] },
    ]),
  },
  {
    re: /bladder/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '膀胱尖', desc: '朝向前上方，经脐正中韧带连于脐（中极/关元深层）', rel: [0.0, 0.86, 0.26] },
      { name: '膀胱体', desc: '介于膀胱尖与膀胱底之间，由逼尿肌构成，充盈时弹性扩张', rel: [0.0, 0.54, 0.16] },
      { name: '膀胱底与膀胱三角', desc: '朝向后下方，内面由两输尿管口与尿道内口围成平滑膀胱三角', rel: [0.0, 0.36, -0.32] },
      { name: '膀胱颈', desc: '最下部缩窄接尿道内口，周围有尿道内括约肌控制排尿', rel: [0.0, 0.10, 0.0] },
    ]),
  },
  {
    re: /prostate/i,
    category: '脏腑分区',
    pins: assignDistinctColors([
      { name: '前叶', desc: '位于尿道前方，主要由纤维肌基质构成', rel: [0.0, 0.52, 0.36] },
      { name: '中叶', desc: '位于尿道与射精管之间，老年易增生向膀胱突入致排尿困难', rel: [0.0, 0.82, -0.06] },
      { name: '后叶', desc: '位于射精管后方，紧邻直肠前壁（直肠指检可触及，前列腺癌好发）', rel: [0.0, 0.44, -0.36] },
      { name: '左/右侧叶', desc: '构成前列腺主体两侧隆凸，围绕尿道前列腺部', rel: [0.34, 0.50, 0.0], symX: true },
    ]),
  },
];

const GENERIC_SKELETAL_REGIONS: BonePin3D[] = assignDistinctColors([
  { name: '近端关节面区', desc: '骨骼近端光滑软骨关节面，与相邻骨骼构成关节', rel: [0.0, 0.90, 0.0] },
  { name: '骨体前面区', desc: '骨骼主体前侧面，皮质骨厚实承重并供肌腱附着', rel: [0.0, 0.50, 0.24] },
  { name: '骨体后外侧嵴/粗隆', desc: '骨骼后外侧肌肉或韧带附着粗糙面与骨嵴', rel: [0.22, 0.54, -0.22] },
  { name: '远端关节面区', desc: '骨骼远端关节连接面，传导力学应力并稳定关节', rel: [0.0, 0.10, 0.0] },
]);

const GENERIC_MUSCLE_REGIONS: BonePin3D[] = assignDistinctColors([
  { name: '近心起端（起点肌腱）', desc: '肌肉近心固定附着端，收缩时作为力学支点', rel: [0.0, 0.90, 0.0] },
  { name: '肌腹上段（运动点）', desc: '肌纤维最丰厚部，常为神经入肌运动点及临床激痛点所在', rel: [0.0, 0.62, 0.14] },
  { name: '肌腹下段（肌腱移行）', desc: '肌腹向远端肌腱移行区，张力传导与筋膜滑动关键带', rel: [0.0, 0.34, -0.10] },
  { name: '远心止端（止点肌腱）', desc: '肌肉远心活动附着端，收缩牵引骨杠杆产生关节运动', rel: [0.0, 0.08, 0.0] },
]);

const GENERIC_ORGAN_REGIONS: BonePin3D[] = assignDistinctColors([
  { name: '上部 / 顶部区', desc: '结构上极或近心端解剖分区，毗邻上位脏器或血管', rel: [0.0, 0.88, 0.0] },
  { name: '前外侧主体区', desc: '结构前侧面主要功能区域，供临床体表投影与触诊定位', rel: [0.16, 0.52, 0.26] },
  { name: '后内侧门户/深面区', desc: '结构后面或内侧血管神经出入区，毗邻脊柱或深层大血管', rel: [-0.16, 0.48, -0.26] },
  { name: '下部 / 远端区', desc: '结构下极或远端出口区，衔接下位解剖通道', rel: [0.0, 0.12, 0.0] },
]);

export function getBone3DPins(rawName: string, systemId?: string): BonePin3D[] {
  const name = (rawName || '').trim();
  if (!name) return [];
  // Region coordinates in BONE_3D_REGIONS_DB / paired organs use LEFT-side anatomical convention (-X = medial, +X = lateral),
  // so mirror X only when inspecting RIGHT-sided paired structures!
  const isRight = /\bright\b|_r\b|\(r\)|右侧|^右/i.test(name);
  const mirror = (pins: BonePin3D[]): BonePin3D[] =>
    pins.map((p) => ({
      ...p,
      rel: [isRight ? -p.rel[0] : p.rel[0], p.rel[1], p.rel[2]],
    }));

  const sys = (systemId || '').toLowerCase();
  const isSkeletalSys = !sys || sys === 'skeletal' || sys === 'borrowed';
  const isOrganSys =
    sys === 'cardiac' ||
    sys === 'respiratory' ||
    sys === 'digestive' ||
    sys === 'urinary' ||
    sys === 'brain' ||
    sys === 'endocrine' ||
    sys === 'reproductive' ||
    sys === 'lymphatic' ||
    sys === 'sensory';

  const tryOrgans = (): BonePin3D[] | null => {
    for (const entry of ORGAN_3D_REGIONS_DB) {
      if (entry.re.test(name)) {
        const paired = /\blung\b|\bkidney\b|\brenal\b|bronch/i.test(name);
        return paired ? mirror(entry.pins) : entry.pins.map((p) => ({ ...p }));
      }
    }
    return null;
  };

  const tryBones = (): BonePin3D[] | null => {
    for (const entry of BONE_3D_REGIONS_DB) {
      if (entry.re.test(name)) {
        return mirror(entry.pins);
      }
    }
    return null;
  };

  // Prioritize organ regions for visceral systems so bone tokens (e.g. "costal") never hijack organs
  if (isOrganSys) {
    const org = tryOrgans();
    if (org) return org;
  } else {
    const bone = tryBones();
    if (bone) return bone;
    const org = tryOrgans();
    if (org) return org;
  }

  // System-specific intelligent fallback so EVERY isolated bone, organ, or muscle gets multi-color regional zones
  if (isSkeletalSys) {
    return mirror(GENERIC_SKELETAL_REGIONS);
  }
  if (sys === 'muscular' || sys === 'donor-muscle' || sys === 'pterygoid-reference' || sys === 'facial_muscle' || sys === 'mastication') {
    return mirror(GENERIC_MUSCLE_REGIONS);
  }
  return GENERIC_ORGAN_REGIONS.map((p) => ({ ...p }));
}

export function getPartRegionCategory(rawName: string, systemId?: string): string {
  const name = (rawName || '').trim();
  const sys = (systemId || '').toLowerCase();
  const isOrganSys =
    sys === 'cardiac' ||
    sys === 'respiratory' ||
    sys === 'digestive' ||
    sys === 'urinary' ||
    sys === 'brain' ||
    sys === 'endocrine' ||
    sys === 'reproductive' ||
    sys === 'lymphatic' ||
    sys === 'sensory';
  if (isOrganSys) {
    for (const entry of ORGAN_3D_REGIONS_DB) {
      if (entry.re.test(name)) return entry.category;
    }
    return '脏腑分区';
  }
  for (const entry of BONE_3D_REGIONS_DB) {
    if (entry.re.test(name)) return entry.category;
  }
  for (const entry of ORGAN_3D_REGIONS_DB) {
    if (entry.re.test(name)) return entry.category;
  }
  if (sys === 'skeletal') return '骨性分区';
  if (sys === 'muscular') return '肌学分区';
  return '局部解剖分区';
}
