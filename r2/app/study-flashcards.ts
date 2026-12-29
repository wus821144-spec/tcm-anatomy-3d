/**
 * 100% Offline Wrong-Answer Notebook, SM-2 Spaced-Repetition Flashcard Engine,
 * and 3D Custom Spatial Text Pin Store for 岐黄3D解剖 Pro 3.0.
 */

export interface WrongAnswerEntry {
  id: string;
  source: 'osce' | 'anatomy' | 'bone';
  question: string;
  wrongChoice: string;
  correctAnswer: string;
  explanation: string;
  createdAt: number;
  reviewCount: number;
  mastered: boolean;
}

export interface FlashcardEntry {
  id: string;
  category: 'anatomy' | 'acupoint' | 'muscle' | 'osce' | 'custom';
  front: string;
  back: string;
  hint?: string;
  intervalDays: number;
  ease: number;
  reps: number;
  lapses: number;
  dueAt: number;
  createdAt: number;
}

export interface SpatialPin3D {
  id: string;
  sex: 'male' | 'female';
  pos: [number, number, number];
  normal: [number, number, number];
  title: string;
  note: string;
  color: string;
  createdAt: number;
}

const WRONG_KEY = 'anatomy_pro3_wrong_answers_v1';
const FLASH_KEY = 'anatomy_pro3_flashcards_v1';
const FLASH_SEEDED_KEY = 'anatomy_pro3_flashcards_seeded_v1';
const PINS_KEY = 'anatomy_pro3_spatial_pins_v1';

const DAY_MS = 86400000;

const STARTER_FLASHCARDS: Array<Pick<FlashcardEntry, 'id' | 'category' | 'front' | 'back' | 'hint'>> = [
  {
    id: 'seed_fengchi',
    category: 'acupoint',
    front: '风池穴（GB20）标准进针方向与最大安全禁忌？',
    back: '针尖微下向鼻尖方向斜刺 0.8–1.2 寸；严禁向对侧眼眶/枕骨大孔深刺，以免伤及延髓生命中枢与椎动脉！',
    hint: '足少阳胆经 · 枕下三角',
  },
  {
    id: 'seed_feishu',
    category: 'acupoint',
    front: '肺俞穴（BL13）定位及防气胸操作要点？',
    back: '第 3 胸椎棘突下旁开 1.5 寸；须向脊柱方向斜刺 0.5–0.8 寸，严禁垂直深刺以防刺破胸膜腔致外伤性气胸。',
    hint: '足太阳膀胱经 · 肺背俞穴',
  },
  {
    id: 'seed_sciatic',
    category: 'anatomy',
    front: '坐骨神经（Sciatic nerve）经梨状肌何处出盆腔？临床关联穴位？',
    back: '经梨状肌下孔出盆腔行于臀大肌深面，对应足少阳胆经「环跳」与足太阳膀胱经「秩边」深层，梨状肌痉挛可引发坐骨神经痛。',
    hint: '周围神经 · 骶丛最大分支',
  },
  {
    id: 'seed_zusanli',
    category: 'muscle',
    front: '足三里（ST36）所在的深层主肌与支配神经？',
    back: '位于胫骨前肌肌腹上（犊鼻下 3 寸、胫骨前嵴外一横指），由腓深神经（L4–L5）支配，深面沿骨间膜下行胫前动脉。',
    hint: '胃经合穴 · 下合穴',
  },
  {
    id: 'seed_neiguan',
    category: 'acupoint',
    front: '内关穴（PC6）解剖定位及深层需避让的神经主干？',
    back: '腕掌侧远端横纹上 2 寸，掌长肌腱与桡侧腕屈肌腱之间；正下方即为正中神经主干，直刺 0.5–1.0 寸应避开粗暴提插。',
    hint: '心包经络穴 · 八脉交会通阴维',
  },
  {
    id: 'seed_tiantu',
    category: 'acupoint',
    front: '天突穴（CV22）两段式安全进针法及深部高危血管？',
    back: '先直刺 0.2–0.3 寸，再针尖沿胸骨柄后缘向下平刺 0.5–1.0 寸；严禁向后下方深刺，防伤及气管、无名静脉及主动脉弓。',
    hint: '任脉 · 胸骨上窝',
  },
  {
    id: 'seed_yanglingquan',
    category: 'anatomy',
    front: '阳陵泉（GB34）作为「筋会」紧邻哪条表浅高危神经？',
    back: '位于腓骨小头前下方凹陷中，紧邻绕行腓骨颈的腓总神经，过度强刺激或外伤易致足下垂与小腿前外侧麻木。',
    hint: '八会穴 · 胆经合穴',
  },
  {
    id: 'seed_scalene',
    category: 'muscle',
    front: '前、中斜角肌间隙穿行哪些致命/高危神经血管结构？',
    back: '臂丛神经干与锁骨下动脉穿行于前、中斜角肌之间，膈神经沿前斜角肌前面下行；对应「缺盆」「扶突」禁深刺高危区。',
    hint: '胸廓出口解剖',
  },
];

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
  } catch {}
}

// === Wrong-Answer Notebook ===

export function loadWrongAnswers(): WrongAnswerEntry[] {
  const raw = safeGet(WRONG_KEY);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function recordWrongAnswer(entry: Omit<WrongAnswerEntry, 'id' | 'createdAt' | 'reviewCount' | 'mastered'>): WrongAnswerEntry[] {
  const list = loadWrongAnswers();
  const keyQ = entry.question.trim();
  const existingIdx = list.findIndex((x) => x.question.trim() === keyQ);
  if (existingIdx >= 0) {
    const updated = {
      ...list[existingIdx],
      wrongChoice: entry.wrongChoice,
      correctAnswer: entry.correctAnswer,
      explanation: entry.explanation,
      mastered: false,
      reviewCount: list[existingIdx].reviewCount + 1,
      createdAt: Date.now(),
    };
    list.splice(existingIdx, 1);
    list.unshift(updated);
  } else {
    list.unshift({
      ...entry,
      id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      reviewCount: 1,
      mastered: false,
    });
  }
  const trimmed = list.slice(0, 80);
  safeSet(WRONG_KEY, JSON.stringify(trimmed));
  return trimmed;
}

export function toggleWrongAnswerMastered(id: string): WrongAnswerEntry[] {
  const list = loadWrongAnswers().map((x) => (x.id === id ? { ...x, mastered: !x.mastered } : x));
  safeSet(WRONG_KEY, JSON.stringify(list));
  return list;
}

export function deleteWrongAnswer(id: string): WrongAnswerEntry[] {
  const list = loadWrongAnswers().filter((x) => x.id !== id);
  safeSet(WRONG_KEY, JSON.stringify(list));
  return list;
}

// === Spaced-Repetition Flashcard Deck (SM-2-lite) ===

export function loadFlashcards(): FlashcardEntry[] {
  const raw = safeGet(FLASH_KEY);
  if (raw) {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr;
    } catch {}
  }
  if (!safeGet(FLASH_SEEDED_KEY)) {
    const now = Date.now();
    const seeded: FlashcardEntry[] = STARTER_FLASHCARDS.map((s, idx) => ({
      ...s,
      intervalDays: 0,
      ease: 2.5,
      reps: 0,
      lapses: 0,
      dueAt: now - (STARTER_FLASHCARDS.length - idx) * 1000,
      createdAt: now - (STARTER_FLASHCARDS.length - idx) * 1000,
    }));
    safeSet(FLASH_KEY, JSON.stringify(seeded));
    safeSet(FLASH_SEEDED_KEY, '1');
    return seeded;
  }
  return [];
}

export function addFlashcard(card: {
  category: FlashcardEntry['category'];
  front: string;
  back: string;
  hint?: string;
}): FlashcardEntry[] {
  const list = loadFlashcards();
  const normFront = card.front.trim();
  if (!normFront) return list;
  const exists = list.find((c) => c.front.trim() === normFront);
  if (exists) {
    exists.back = card.back;
    if (card.hint) exists.hint = card.hint;
    exists.dueAt = Date.now();
    safeSet(FLASH_KEY, JSON.stringify(list));
    return [...list];
  }
  const next: FlashcardEntry = {
    id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category: card.category,
    front: normFront,
    back: card.back.trim(),
    hint: card.hint?.trim(),
    intervalDays: 0,
    ease: 2.5,
    reps: 0,
    lapses: 0,
    dueAt: Date.now(),
    createdAt: Date.now(),
  };
  const updated = [next, ...list].slice(0, 200);
  safeSet(FLASH_KEY, JSON.stringify(updated));
  return updated;
}

export function reviewFlashcard(id: string, grade: 'again' | 'hard' | 'good', now = Date.now()): FlashcardEntry[] {
  const list = loadFlashcards().map((c) => {
    if (c.id !== id) return c;
    if (grade === 'again') {
      return {
        ...c,
        reps: 0,
        lapses: c.lapses + 1,
        intervalDays: 0,
        ease: Math.max(1.3, Number((c.ease - 0.2).toFixed(2))),
        dueAt: now + 10 * 60 * 1000, // 10 minutes
      };
    }
    if (grade === 'hard') {
      const nextInt = c.intervalDays <= 0 ? 1 : Math.max(1, Math.round(c.intervalDays * 1.25));
      return {
        ...c,
        reps: c.reps + 1,
        intervalDays: nextInt,
        ease: Math.max(1.4, Number((c.ease - 0.08).toFixed(2))),
        dueAt: now + nextInt * DAY_MS,
      };
    }
    // good
    const nextInt = c.reps === 0 ? 1 : c.reps === 1 ? 3 : Math.max(4, Math.round(c.intervalDays * c.ease));
    return {
      ...c,
      reps: c.reps + 1,
      intervalDays: nextInt,
      ease: Math.min(3.0, Number((c.ease + 0.08).toFixed(2))),
      dueAt: now + nextInt * DAY_MS,
    };
  });
  safeSet(FLASH_KEY, JSON.stringify(list));
  return list;
}

export function deleteFlashcard(id: string): FlashcardEntry[] {
  const list = loadFlashcards().filter((c) => c.id !== id);
  safeSet(FLASH_KEY, JSON.stringify(list));
  return list;
}

export function getDueFlashcards(cards: FlashcardEntry[], now = Date.now()): FlashcardEntry[] {
  return cards.filter((c) => c.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
}

// === 3D Custom Spatial Text Pins ===

export function loadSpatialPins(sex?: 'male' | 'female'): SpatialPin3D[] {
  const raw = safeGet(PINS_KEY);
  if (!raw) return [];
  try {
    const arr: SpatialPin3D[] = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return sex ? arr.filter((p) => p.sex === sex) : arr;
  } catch {
    return [];
  }
}

export function addSpatialPin(pin: Omit<SpatialPin3D, 'id' | 'createdAt'>): SpatialPin3D[] {
  const all = loadSpatialPins();
  const item: SpatialPin3D = {
    ...pin,
    id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  const updated = [item, ...all].slice(0, 120);
  safeSet(PINS_KEY, JSON.stringify(updated));
  return updated.filter((p) => p.sex === pin.sex);
}

export function updateSpatialPin(id: string, patch: Partial<Pick<SpatialPin3D, 'title' | 'note' | 'color'>>, sex: 'male' | 'female'): SpatialPin3D[] {
  const updated = loadSpatialPins().map((p) => (p.id === id ? { ...p, ...patch } : p));
  safeSet(PINS_KEY, JSON.stringify(updated));
  return updated.filter((p) => p.sex === sex);
}

export function deleteSpatialPin(id: string, sex: 'male' | 'female'): SpatialPin3D[] {
  const updated = loadSpatialPins().filter((p) => p.id !== id);
  safeSet(PINS_KEY, JSON.stringify(updated));
  return updated.filter((p) => p.sex === sex);
}
