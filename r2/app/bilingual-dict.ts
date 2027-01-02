export type BilingualMap = Record<string, string>;

const ANATOMY_ROOT_ZH: Array<[RegExp, string]> = [
  [/^vh_f_/i, '女性'],
  [/^vh_m_/i, '男性'],
  [/\bleft\b/i, '左'],
  [/\bright\b/i, '右'],
  [/\bfirst\b/i, '第1'],
  [/\bsecond\b/i, '第2'],
  [/\bthird\b/i, '第3'],
  [/\bfourth\b/i, '第4'],
  [/\bfifth\b/i, '第5'],
  // Compound 12 Cranial Nerves & Major Peripheral Nerves / Plexuses (must precede generic "nerve" / "deep" / "superficial")
  [/\bolfactory\s+nerve\b/i, '嗅神经(CN I)'],
  [/\boptic\s+nerve\b/i, '视神经(CN II)'],
  [/\boculomotor\s+nerve\b/i, '动眼神经(CN III)'],
  [/\btrochlear\s+nerve\b/i, '滑车神经(CN IV)'],
  [/\btrigeminal\s+nerve\b/i, '三叉神经(CN V)'],
  [/\bophthalmic\s+nerve\b/i, '眼神经(V1)'],
  [/\bmaxillary\s+nerve\b/i, '上颌神经(V2)'],
  [/\bmandibular\s+nerve\b/i, '下颌神经(V3)'],
  [/\babducens?\s+nerve\b/i, '展神经(CN VI)'],
  [/\bfacial\s+nerve\b/i, '面神经(CN VII)'],
  [/\bchorda\s+tympani\b/i, '鼓索神经'],
  [/\bvestibulocochlear\s+nerve\b/i, '前庭蜗神经(CN VIII)'],
  [/\bcochlear\s+nerve\b/i, '蜗神经'],
  [/\bvestibular\s+nerve\b/i, '前庭神经'],
  [/\bglossopharyngeal\s+nerve\b/i, '舌咽神经(CN IX)'],
  [/\bvagus\s+nerve\b/i, '迷走神经(CN X)'],
  [/\brecurrent\s+laryngeal\s+nerve\b/i, '喉返神经'],
  [/\brecurrent\s+laryngeal\b/i, '喉返'],
  [/\baccessory\s+nerve\b/i, '副神经(CN XI)'],
  [/\bhypoglossal\s+nerve\b/i, '舌下神经(CN XII)'],
  [/\bphrenic\s+nerve\b/i, '膈神经'],
  [/\bmedian\s+nerve\b/i, '正中神经'],
  [/\bulnar\s+nerve\b/i, '尺神经'],
  [/\bradial\s+nerve\b/i, '桡神经'],
  [/\baxillary\s+nerve\b/i, '腋神经'],
  [/\bmusculocutaneous\s+nerve\b/i, '肌皮神经'],
  [/\bsciatic\s+nerve\b/i, '坐骨神经'],
  [/\bfemoral\s+nerve\b/i, '股神经'],
  [/\btibial\s+nerve\b/i, '胫神经'],
  [/\bcommon\s+(fibular|peroneal)\s+nerve\b/i, '腓总神经'],
  [/\bdeep\s+(fibular|peroneal)\s+nerve\b/i, '腓深神经'],
  [/\bsuperficial\s+(fibular|peroneal)\s+nerve\b/i, '腓浅神经'],
  [/\bsural\s+nerve\b/i, '腓肠神经'],
  [/\bsaphenous\s+nerve\b/i, '隐神经'],
  [/\bobturator\s+nerve\b/i, '闭孔神经'],
  [/\bpudendal\s+nerve\b/i, '阴部神经'],
  [/\bsympath(etic)?\s+trunk\b/i, '交感干'],
  [/\bbrachial\s+plexus\b/i, '臂丛'],
  [/\bcervical\s+plexus\b/i, '颈丛'],
  [/\blumbar\s+plexus\b/i, '腰丛'],
  [/\bsacral\s+plexus\b/i, '骶丛'],
  [/\bspinal\s+cord\b/i, '脊髓'],
  // Compound Inner Ear, Endocrine, Facial Muscles, Ligaments & Tendon Sheaths
  [/\btympanic\s+membrane\b/i, '鼓膜'],
  [/\bauditory\s+tube\b/i, '咽鼓管'],
  [/\bparathyroid\s+gland\b/i, '甲状旁腺'],
  [/\bthyroid\s+gland\b/i, '甲状腺'],
  [/\bmalleus\b/i, '锤骨'],
  [/\bincus\b/i, '砧骨'],
  [/\bstapes\b/i, '镫骨'],
  [/\bcochlea\b/i, '耳蜗'],
  [/\bvestibule\b/i, '前庭'],
  [/\bparathyroid\b/i, '甲状旁腺'],
  [/\borbicularis\s+oculi\b/i, '眼轮匝肌'],
  [/\borbicularis\s+oris\b/i, '口轮匝肌'],
  [/\bzygomaticus\s+major\b/i, '颧大肌'],
  [/\bzygomaticus\s+minor\b/i, '颧小肌'],
  [/\bcorrugator\s+supercilii\b/i, '皱眉肌'],
  [/\bfrontalis\b/i, '额肌'],
  [/\bnasalis\b/i, '鼻肌'],
  [/\bbuc+inator\b/i, '颊肌'],
  [/\bfalx\s+cerebri\b/i, '大脑镰'],
  [/\btentorium\s+cerebelli\b/i, '小脑幕'],
  [/\bspinal\s+dura\b/i, '硬脊膜'],
  [/\bgreater\s+omentum\b/i, '大网膜'],
  [/\bparotid\s+gland\b/i, '腮腺'],
  [/\bpalatine\s+tonsil\b/i, '腭扁桃体'],
  [/\bthoracic\s+duct\b/i, '胸导管'],
  [/\bcisterna\s+chyli\b/i, '乳糜池'],
  [/\bcauda\s+equina\b/i, '马尾神经'],
  [/\bcoraco[\s-]?acromial\b/i, '喙肩'],
  [/\bcruciate\b/i, '交叉'],
  [/\btendon\s+sheath\b/i, '腱鞘'],
  [/\bbroad\s+ligament\b/i, '阔韧带'],
  [/\bround\s+ligament\b/i, '圆韧带'],
  [/\bthoracolumbar\s+fascia\b/i, '胸腰筋膜'],
  [/\bthoracolumbar\b/i, '胸腰'],
  // Compound Bones, Processes & Major Muscles
  [/\bmetatarsal\s+bone\b/i, '跖骨'],
  [/\bmetacarpal\s+bone\b/i, '掌骨'],
  [/\bstyloid\s+process\b/i, '茎突'],
  [/\bcoracoid\s+process\b/i, '喙突'],
  [/\bspinous\s+process\b/i, '棘突'],
  [/\btransverse\s+process\b/i, '横突'],
  [/\bmastoid\s+process\b/i, '乳突'],
  [/\bgluteus\s+maximus\b/i, '臀大肌'],
  [/\bgluteus\s+medius\b/i, '臀中肌'],
  [/\bgluteus\s+minimus\b/i, '臀小肌'],
  [/\bpectoralis\s+major\b/i, '胸大肌'],
  [/\bpectoralis\s+minor\b/i, '胸小肌'],
  [/\blatissimus\s+dorsi\b/i, '背阔肌'],
  [/\brectus\s+abdominis\b/i, '腹直肌'],
  [/\bbiceps\s+brachii\b/i, '肱二头肌'],
  [/\btriceps\s+brachii\b/i, '肱三头肌'],
  [/\blevator\s+ani\b/i, '肛提肌'],
  // Directional & Regional Modifiers
  [/\banterior\b/i, '前'],
  [/\bposterior\b/i, '后'],
  [/\bmedial\b/i, '内侧'],
  [/\blateral\b/i, '外侧'],
  [/\bsuperior\b/i, '上'],
  [/\binferior\b/i, '下'],
  [/\bsuperficial\b/i, '浅'],
  [/\bdeep\b/i, '深'],
  [/\bproximal\b/i, '近端'],
  [/\bdistal\b/i, '远端'],
  // Specific Landmarks, Organs, Regions & Named Muscles
  [/\bacromion\b/i, '肩峰'],
  [/\bolecranon\b/i, '鹰嘴'],
  [/\bepicondyle\b/i, '上髁'],
  [/\bcondyle\b/i, '髁'],
  [/\btrochanter\b/i, '转子'],
  [/\btuberosity\b/i, '粗隆'],
  [/\btubercle\b/i, '结节'],
  [/\bforamen\b/i, '孔'],
  [/\bfossa\b/i, '窝'],
  [/\bsulcus\b/i, '沟'],
  [/\bgroove\b/i, '沟'],
  [/\bcrest\b/i, '嵴'],
  [/\bnotch\b/i, '切迹'],
  [/\bcanal\b/i, '管'],
  [/\bmeatus\b/i, '道'],
  [/\bfacet\b/i, '关节面'],
  [/\blamina\b/i, '椎板'],
  [/\bpedicle\b/i, '椎弓根'],
  [/\bprocess\b/i, '突'],
  [/\bhead\s+of\b/i, '头'],
  [/\bneck\s+of\b/i, '颈'],
  [/\bshaft\s+of\b/i, '干'],
  [/\bbody\s+of\b/i, '体'],
  [/\bgluteus\b/i, '臀肌'],
  [/\bgluteal\b/i, '臀部'],
  [/\bquadriceps\b/i, '股四头肌'],
  [/\bfemoral\b/i, '股'],
  [/\bfemur\b/i, '股骨'],
  [/\btibial\b/i, '胫'],
  [/\btibia\b/i, '胫骨'],
  [/\bfibular\b/i, '腓'],
  [/\bfibula\b/i, '腓骨'],
  [/\buterus\b/i, '子宫'],
  [/\buterine\b/i, '子宫'],
  [/\bovary\b/i, '卵巢'],
  [/\bovarian\b/i, '卵巢'],
  [/\bpelvis\b/i, '骨盆'],
  [/\bpelvic\b/i, '骨盆'],
  [/\biliac\b/i, '髂'],
  [/\bsacral\b/i, '骶'],
  [/\blumbar\b/i, '腰'],
  [/\bthoracic\b/i, '胸'],
  [/\bcervical\b/i, '颈'],
  [/\brectus\b/i, '直肌'],
  [/\bvastus\b/i, '股肌'],
  [/\bsartorius\b/i, '缝匠肌'],
  [/\bgracilis\b/i, '股薄肌'],
  [/\bgastrocnemius\b/i, '腓肠肌'],
  [/\bsoleus\b/i, '比目鱼肌'],
  [/\badductor\b/i, '内收肌'],
  [/\babductor\b/i, '外展肌'],
  [/\bdeltoid\b/i, '三角肌'],
  [/\btrapezius\b/i, '斜方肌'],
  [/\bserratus\b/i, '前锯肌'],
  [/\boblique\b/i, '斜肌'],
  [/\btransversus\b/i, '腹横肌'],
  [/\bsternocleidomastoid\b/i, '胸锁乳突肌'],
  [/\bmasseter\b/i, '咬肌'],
  [/\btemporalis\b/i, '颞肌'],
  [/\bbrachialis\b/i, '肱肌'],
  [/\bbrachioradialis\b/i, '肱桡肌'],
  [/\bpronator\b/i, '旋前肌'],
  [/\bsupinator\b/i, '旋后肌'],
  [/\bdiaphragm\b/i, '膈肌'],
  [/\bintercostal\b/i, '肋间'],
  [/\bfrontal\s+bone\b/i, '额骨'],
  [/\bparietal\s+bone\b/i, '顶骨'],
  [/\boccipital\s+bone\b/i, '枕骨'],
  [/\btemporal\s+bone\b/i, '颞骨'],
  [/\bfrontal\b/i, '额'],
  [/\bparietal\b/i, '顶'],
  [/\boccipital\b/i, '枕'],
  [/\btemporal\b/i, '颞'],
  [/\bsphenoid\b/i, '蝶骨'],
  [/\bethmoid\b/i, '筛骨'],
  [/\bzygomatic\b/i, '颧骨'],
  [/\bmaxilla\b/i, '上颌骨'],
  [/\bcarpal\b/i, '腕骨'],
  [/\bmetacarpal\b/i, '掌骨'],
  [/\btarsal\b/i, '跗骨'],
  [/\bmetatarsal\b/i, '跖骨'],
  [/\bphalanges\b/i, '指(趾)骨'],
  [/\bcalcaneus\b/i, '跟骨'],
  [/\btalus\b/i, '距骨'],
  [/\bnavicular\b/i, '舟骨'],
  [/\bcuboid\b/i, '骰骨'],
  [/\bcuneiform\b/i, '楔骨'],
  [/\bhumerus\b/i, '肱骨'],
  [/\bradius\b/i, '桡骨'],
  [/\bulna\b/i, '尺骨'],
  [/\bclavicle\b/i, '锁骨'],
  [/\bscapula\b/i, '肩胛骨'],
  [/\bsternum\b/i, '胸骨'],
  [/\bpatella\b/i, '髌骨'],
  [/\bscaphoid\b/i, '手舟骨'],
  [/\blunate\b/i, '月骨'],
  [/\btriquetrum\b/i, '三角骨'],
  [/\bpisiform\b/i, '豌豆骨'],
  [/\btrapezium\b/i, '大多角骨'],
  [/\btrapezoid\b/i, '小多角骨'],
  [/\bcapitate\b/i, '头状骨'],
  [/\bhamate\b/i, '钩骨'],
  [/\bphalanx\b/i, '指(趾)骨'],
  [/\bvertebra\b/i, '椎骨'],
  [/\bsacrum\b/i, '骶骨'],
  [/\bcoccyx\b/i, '尾骨'],
  [/\bilium\b/i, '髂骨'],
  [/\bischium\b/i, '坐骨'],
  [/\bpubis\b/i, '耻骨'],
  [/\bmandible\b/i, '下颌骨'],
  [/\brib\b/i, '肋骨'],
  [/\bextensor\b/i, '伸肌'],
  [/\bflexor\b/i, '屈肌'],
  [/\bdorsal\b/i, '背侧'],
  [/\bpalmar\b/i, '掌侧'],
  [/\bplantar\b/i, '足底'],
  [/\bhand\b/i, '手'],
  [/\bfoot\b/i, '足'],
  [/\bwrist\b/i, '腕'],
  [/\bankle\b/i, '踝'],
  [/\bknee\b/i, '膝'],
  [/\belbow\b/i, '肘'],
  [/\bshoulder\b/i, '肩'],
  [/\bhip\b/i, '髋'],
  [/\bmeniscus\b/i, '半月板'],
  [/\bpericardium\b/i, '心包'],
  [/\bpleura\b/i, '胸膜'],
  [/\btrachea\b/i, '气管'],
  [/\bbronchus\b/i, '支气管'],
  [/\besophagus\b/i, '食管'],
  [/\bgallbladder\b/i, '胆囊'],
  [/\bbladder\b/i, '膀胱'],
  [/\bureter\b/i, '输尿管'],
  [/\burethra\b/i, '尿道'],
  [/\bduodenum\b/i, '十二指肠'],
  [/\bjejunum\b/i, '空肠'],
  [/\bileum\b/i, '回肠'],
  [/\bcecum\b/i, '盲肠'],
  [/\bcolon\b/i, '结肠'],
  [/\brectum\b/i, '直肠'],
  [/\bthyroid\b/i, '甲状腺'],
  [/\badrenal\b/i, '肾上腺'],
  [/\bthymus\b/i, '胸腺'],
  [/\bpituitary\b/i, '垂体'],
  [/\bperitoneum\b/i, '腹膜'],
  [/\bsciatic\b/i, '坐骨'],
  [/\bvagus\b/i, '迷走'],
  [/\bphrenic\b/i, '膈'],
  [/\bcarotid\b/i, '颈'],
  [/\binternal\s+jugular\b/i, '颈内静脉'],
  [/\bexternal\s+jugular\b/i, '颈外静脉'],
  [/\bjugular\b/i, '颈静脉'],
  [/\bsubclavian\b/i, '锁骨下'],
  [/\brenal\b/i, '肾'],
  [/\bhepatic\b/i, '肝'],
  [/\bsplenic\b/i, '脾'],
  [/\bcoronary\b/i, '冠状'],
  [/\bpulmonary\b/i, '肺'],
  [/\bpudendal\b/i, '阴部'],
  [/\bcoccygeus\b/i, '尾骨肌'],
  [/\bperineal\b/i, '会阴'],
  [/\bendometrium\b/i, '子宫内膜'],
  [/\bmyometrium\b/i, '子宫肌层'],
  [/\bcervix\b/i, '宫颈'],
  [/\bclitoris\b/i, '阴蒂'],
  [/\blabia\b/i, '阴唇'],
  [/\bareola\b/i, '乳晕'],
  [/\blactiferous\b/i, '输乳'],
  [/\bthenar\b/i, '大鱼际'],
  [/\bhypothenar\b/i, '小鱼际'],
  [/\blumbrical\b/i, '蚓状肌'],
  [/\binterosseous\b/i, '骨间'],
  [/\bsympathetic\b/i, '交感'],
  [/\bbursa\b/i, '滑囊'],
  // Generic Anatomical Structure Suffixes (ALWAYS LAST so modifiers precede the noun!)
  [/\blymph\s+nodes?\b/i, '淋巴结'],
  [/\bnodes?\b/i, '淋巴结'],
  [/\bgangli(on|a)\b/i, '神经节'],
  [/\bplexus\b/i, '丛'],
  [/\bmembrane\b/i, '膜'],
  [/\bmuscle\b/i, '肌'],
  [/\bartery\b/i, '动脉'],
  [/\bvein\b/i, '静脉'],
  [/\bnerve\b/i, '神经'],
  [/\bligament\b/i, '韧带'],
  [/\btendon\b/i, '肌腱'],
  [/\bfascia\b/i, '筋膜'],
  [/\bjoint\b/i, '关节'],
  [/\bbone\b/i, '骨'],
  [/\bskin\b/i, '皮肤'],
  [/\bbranch(es)?\b/i, '支'],
  [/\bramus|rami\b/i, '支'],
];

export async function loadBilingualDict(): Promise<BilingualMap> {
  try {
    const r = await fetch('/data/zh_dict.json');
    if (!r.ok) return {};
    return (await r.json()) as BilingualMap;
  } catch {
    return {};
  }
}

const DIRECTION_ONLY_RE = /^(男性|女性|左|右|前|后|上|下|内侧|外侧|浅|深|近端|远端|第[1-5])+$/;

function lookupDictCore(cleaned: string, dict: BilingualMap): string {
  if (!cleaned) return '';
  if (dict[cleaned]) return dict[cleaned];
  const unparen = cleaned.replace(/^\((.+)\)$/, '$1').trim();
  if (unparen !== cleaned && dict[unparen]) return dict[unparen];
  // Handle leading Left / Right anatomical side prefix cleanly against unpaired dictionary keys
  const lr = unparen.match(/^(left|right)\s+(.+)$/i);
  if (lr) {
    const sideZh = lr[1].toLowerCase() === 'left' ? '左' : '右';
    const base = lr[2].replace(/^\((.+)\)$/, '$1').trim();
    const hit = dict[base];
    if (hit) {
      return hit.startsWith(sideZh) ? hit : `${sideZh}${hit}`;
    }
  }
  return '';
}

export function lookupZhName(enName: string, dict: BilingualMap): string {
  if (!enName) return '';
  const raw = enName.trim();
  const key = raw.toLowerCase();
  if (dict[key]) return dict[key];

  const cleaned = key
    .replace(/^vh_[fm]_/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const exactHit = lookupDictCore(cleaned, dict);
  if (exactHit) return exactHit;

  const normalized = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts: string[] = [];
  if (/^vh_f_/i.test(raw)) parts.push('女性');
  else if (/^vh_m_/i.test(raw)) parts.push('男性');
  let remaining = normalized;
  for (const [pattern, zh] of ANATOMY_ROOT_ZH) {
    if (pattern.source.startsWith('^vh_')) continue;
    if (pattern.test(remaining) && pattern.test(normalized) && !parts.includes(zh)) {
      parts.push(zh);
      remaining = remaining.replace(new RegExp(pattern.source, 'ig'), ' ');
    }
  }

  const joined = parts.join('');
  if (!joined || DIRECTION_ONLY_RE.test(joined)) return '';
  return joined;
}

export function formatBilingualName(enName: string, dict: BilingualMap): string {
  if (!enName) return '';
  const zh = lookupZhName(enName, dict);
  return zh ? `${zh} · ${enName}` : enName;
}

export function matchesBilingualQuery(enName: string, query: string, dict: BilingualMap): boolean {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  if (enName.toLowerCase().includes(q)) return true;
  const zh = lookupZhName(enName, dict);
  return !!zh && zh.toLowerCase().includes(q);
}
