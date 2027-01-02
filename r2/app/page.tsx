import { flushSync } from 'react-dom';
import { registerAtlasTools } from './agent-tools';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookMarked,
  BookmarkPlus,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  GraduationCap,
  Heart,
  Info,
  Layers3,
  MapPin,
  Moon,
  Pause,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  ScanSearch,
  Scissors,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import AnatomyScene, { type ClippingConfig } from './scene';
import type { CaliperMeasurement, CutOrganHit } from './r2-scene-core';
import {
  SYSTEMS,
  defaultVisible,
  edition,
  edition_,
  systemName,
  type Atlas,
  type Concept,
  type SceneState,
  type Sex,
  type SystemId,
  type View,
} from './anatomy';
import { say, type Language } from './i18n';
import { toothBySourceName } from './fdi-teeth';
import { TOURS, QUIZ, type Tour } from './study';
import { readProgress, saveProgress } from './study-progress';
import { TcmOverlay, type Point3D } from './tcm-panel';
import { loadBilingualDict, formatBilingualName, matchesBilingualQuery, type BilingualMap } from './bilingual-dict';
import { getChineseAnatomyExplanation } from './r2-bone-landmarks';
import { lookupMuscleClinical } from './muscle-clinical-db';
import { MultiPlanarSliceSyncCard, type SlicePlane } from './slice-sync-viewer';
import { FlashcardsReviewPanel } from './flashcards-panel';
import { INTERNAL_MERIDIAN_DEFS } from './meridian-internal-paths';
import {
  REGIONAL_PRESETS,
  MODEL_QUIZ_BANK,
  matchesModelQuizTarget,
  type RegionalPreset,
} from './regional-presets';
import {
  addFlashcard,
  addSpatialPin,
  deleteSpatialPin,
  loadSpatialPins,
  recordWrongAnswer,
  updateSpatialPin,
  type SpatialPin3D,
} from './study-flashcards';
import {
  applySurfaceTheme,
  loadSavedSurfaceTheme,
  type SurfaceTheme,
} from './plugin-registry';
import {
  matchZangFu,
  saveBookmark,
  speakTerm,
  type NeedleSimulationReport,
  type StudyBookmark,
} from './tcm-engine';

const DrawAnnotationOverlay = lazy(() =>
  import('./draw-overlay').then((m) => ({ default: m.DrawAnnotationOverlay }))
);
const ArPassThroughLayer = lazy(() =>
  import('./ar-mode').then((m) => ({ default: m.ArPassThroughLayer }))
);
const RelatedPlatesStrip = lazy(() =>
  import('./books-library').then((m) => ({ default: m.RelatedPlatesStrip }))
);

const DEFAULT_CLIPPING: ClippingConfig = {
  axial: { enabled: false, value: 0.55, flip: false },
  sagittal: { enabled: false, value: 0.5, flip: false },
  coronal: { enabled: false, value: 0.5, flip: false },
  oblique: { enabled: false, pitch: 30, yaw: 35, value: 0.5, flip: false },
};

const PIN_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7'];
const PEEL_LABELS = ['完整视图', '剥离体表', '剥离肌层', '剥离血管淋巴', '剥离神经感官', '剥离脏腑韧带', '仅保留骨骼'];

interface HistorySnapshot {
  visible: SystemId[];
  hiddenIds: string[];
  fadedIds: string[];
  peelLevel: number;
}

const initialScene = (sex: Sex): SceneState => ({
  explode: 0,
  visible: defaultVisible(sex),
  selected: [],
  isolate: false,
  view: 'three-quarter',
  rotate: false,
  reset: 0,
});

export default function Home() {
  const detailTitle = useRef<HTMLHeadingElement>(null);
  const sex: Sex = 'male';
  const language: Language = 'en';
  const t = (phrase: Parameters<typeof say>[1]) => say(language, phrase);

  // Core Atlas & Scene State
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [state, setState] = useState<SceneState>(() => initialScene('male'));
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<'layers' | 'search' | 'study' | 'clip' | null>(null);
  const [details, setDetails] = useState(false);
  const [about, setAbout] = useState(false);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Concept | null>(null);

  // Pro 3.0 Anatomical Dissection, AR, Oblique Clipping, 3D Pins & Rendering State
  const [surfaceTheme, setSurfaceTheme] = useState<SurfaceTheme>(() => loadSavedSurfaceTheme());
  const [arMode, setArMode] = useState(false);
  const [arXray, setArXray] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [fadedIds, setFadedIds] = useState<string[]>([]);
  const [isolatedExtraId, setIsolatedExtraId] = useState<string>('');
  const [hiddenExtraIds, setHiddenExtraIds] = useState<string[]>([]);
  const [fadedExtraIds, setFadedExtraIds] = useState<string[]>([]);
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [linkedBanner, setLinkedBanner] = useState<string>('');
  const [multiSelect, setMultiSelect] = useState(false);
  const [peelLevel, setPeelLevel] = useState(0);
  const [clipping, setClipping] = useState<ClippingConfig>(DEFAULT_CLIPPING);
  const [scanCutSeq, setScanCutSeq] = useState(0);
  const [cutOrgans, setCutOrgans] = useState<CutOrganHit[]>([]);
  const [drawActive, setDrawActive] = useState(false);
  const [caliperMode, setCaliperMode] = useState(false);
  const [caliperClearSeq, setCaliperClearSeq] = useState(0);
  const [caliperInfo, setCaliperInfo] = useState<CaliperMeasurement>({
    count: 0,
    distMm: 0,
    distCun: 0,
    fromLabel: '',
    toLabel: '',
  });

  // 3D Custom Spatial Text Pins State
  const [pinMode, setPinMode] = useState(false);
  const [customPins, setCustomPins] = useState<SpatialPin3D[]>(() => loadSpatialPins('male'));
  const [pendingPin, setPendingPin] = useState<{
    pos: [number, number, number];
    normal: [number, number, number];
    suggestedTitle: string;
  } | null>(null);
  const [activePin, setActivePin] = useState<SpatialPin3D | null>(null);
  const [pinDraftTitle, setPinDraftTitle] = useState('');
  const [pinDraftNote, setPinDraftNote] = useState('');
  const [pinDraftColor, setPinDraftColor] = useState('#f43f5e');
  const [flashRefresh, setFlashRefresh] = useState(0);
  const [flashToast, setFlashToast] = useState('');

  const pendingBookmarkRef = useRef<StudyBookmark | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // TCM, Z-Anatomy, Internal Meridians, Bone Landmarks & Acupuncture Simulator State
  const [zhDict, setZhDict] = useState<BilingualMap>({});
  const [points3D, setPoints3D] = useState<Point3D[]>([]);
  const [showPoints3D, setShowPoints3D] = useState(false);
  const [showInternalMeridian, setShowInternalMeridian] = useState(false);
  const [showLigaments, setShowLigaments] = useState(false);
  const [showBCun, setShowBCun] = useState(false);
  const [activeMeridian, setActiveMeridian] = useState<string>('全部');
  const [specialPointFilter, setSpecialPointFilter] = useState<string>('');
  const [highlightPointNames, setHighlightPointNames] = useState<string[]>([]);
  const [focusPoint3D, setFocusPoint3D] = useState<Point3D | null>(null);
  const [tappedPoint3D, setTappedPoint3D] = useState<Point3D | null>(null);
  const [needleXray, setNeedleXray] = useState(false);
  const [needleDepthMm, setNeedleDepthMm] = useState(22);
  const [needleAngle, setNeedleAngle] = useState<'perp' | 'oblique' | 'flat'>('perp');
  const [needleReport, setNeedleReport] = useState<NeedleSimulationReport | null>(null);

  const [extraInfo, setExtraInfo] = useState<{
    id?: string;
    name: string;
    en?: string;
    system: string;
    sysKey?: string;
    sub?: string;
    canIsolate?: boolean;
    desc: string;
    clinical?: string;
    isQuizHit?: boolean;
    regionColor?: string;
    regionIndex?: number;
  } | null>(null);
  const [extraCatalog, setExtraCatalog] = useState<any[]>([]);
  const [focusExtraId, setFocusExtraId] = useState('');
  const [bonePins, setBonePins] = useState<any[]>([]);
  const [boneQuiz, setBoneQuiz] = useState<string>('');
  const [showRegionColors, setShowRegionColors] = useState(true);
  const [activeRegionIndex, setActiveRegionIndex] = useState(-1);
  const [showRegionLegend, setShowRegionLegend] = useState(true);
  const pinsRef = useRef<any[]>([]);

  // Pro 4.2 Living Physiology, 8 Regional Presets, Bone O/I Surface Patches & 3D Practical Exam
  const [livePhysio, setLivePhysio] = useState(false);
  const [liveBpm, setLiveBpm] = useState(72);
  const [liveBreathRate, setLiveBreathRate] = useState(14);
  const [liveBloodFlow, setLiveBloodFlow] = useState(true);
  const [showBoneAttachments, setShowBoneAttachments] = useState(true);
  const [activeRegionalId, setActiveRegionalId] = useState('');
  const [regionalCamera, setRegionalCamera] = useState<{
    targetYRatio: number;
    offset: [number, number, number];
    seq: number;
  } | null>(null);
  const [showRegionalList, setShowRegionalList] = useState(false);
  const [modelQuizIdx, setModelQuizIdx] = useState<number | null>(null);
  const [modelQuizScore, setModelQuizScore] = useState(0);
  const [modelQuizFeedback, setModelQuizFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Study Tours, Quizzes & Flashcards State
  const [studyView, setStudyView] = useState<'list' | 'tour' | 'quiz' | 'flashcards'>('list');
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [tourStep, setTourStep] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const source = edition_(sex, language);
  const tooth = chosen ? toothBySourceName(chosen.name) : undefined;

  const notifyFlashSaved = (msg: string) => {
    setFlashRefresh((n) => n + 1);
    setFlashToast(msg);
    setTimeout(() => setFlashToast(''), 1800);
  };

  const applyBookmarkNow = (bm: StudyBookmark) => {
    setState((s) => ({
      ...s,
      visible: bm.visible as SystemId[],
      selected: bm.selected || [],
      isolate: false,
    }));
    setHiddenIds(bm.hiddenIds || []);
    setFadedIds(bm.fadedIds || []);
    setPeelLevel(bm.peelLevel ?? 0);
    setClipping(
      bm.clipping
        ? {
            axial: { ...bm.clipping.axial },
            sagittal: { ...bm.clipping.sagittal },
            coronal: { ...bm.clipping.coronal },
            oblique: bm.clipping.oblique ? { ...bm.clipping.oblique } : { ...DEFAULT_CLIPPING.oblique! },
          }
        : DEFAULT_CLIPPING
    );
    if (typeof bm.showLigaments === 'boolean') setShowLigaments(bm.showLigaments);
    if (typeof bm.showPoints3D === 'boolean') setShowPoints3D(bm.showPoints3D);
    if (typeof bm.showBCun === 'boolean') setShowBCun(bm.showBCun);
    if (bm.activeMeridian) setActiveMeridian(bm.activeMeridian);
    setIsolatedExtraId(bm.isolatedExtraId || '');
    setHiddenExtraIds(bm.hiddenExtraIds || []);
    setFadedExtraIds(bm.fadedExtraIds || []);
  };

  useEffect(() => {
    pinsRef.current = bonePins;
    setActiveRegionIndex(-1);
  }, [bonePins]);

  useEffect(() => {
    applySurfaceTheme(surfaceTheme);
  }, [surfaceTheme]);

  useEffect(() => {
    loadBilingualDict().then(setZhDict);
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    setProgress(0);
    setError('');
    setAtlas(null);
    setChosen(null);
    setDetails(false);
    setPanel(null);
    setQuery('');
    setState(initialScene(sex));
    setHiddenIds([]);
    setFadedIds([]);
    setIsolatedExtraId('');
    setHiddenExtraIds([]);
    setFadedExtraIds([]);
    setExtraInfo(null);
    setLinkedIds([]);
    setLinkedBanner('');
    setPeelLevel(0);
    setCaliperMode(false);
    setPinMode(false);
    setPendingPin(null);
    setActivePin(null);
    setCustomPins(loadSpatialPins(sex));
    setCutOrgans([]);
    setUndoStack([]);
    setRedoStack([]);
    setStudyView('list');
    setActiveTour(null);
    setTourStep(0);
    setLivePhysio(false);
    setActiveRegionalId('');
    setRegionalCamera(null);
    setModelQuizIdx(null);
    setModelQuizFeedback(null);

    fetch(edition(sex).manifest, { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw new Error(t('catalogueError'));
        return r.json();
      })
      .then((data) => {
        if (!abort.signal.aborted) {
          setAtlas(data as Atlas);
          if (pendingBookmarkRef.current && pendingBookmarkRef.current.sex === sex) {
            const bm = pendingBookmarkRef.current;
            pendingBookmarkRef.current = null;
            applyBookmarkNow(bm);
          }
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [sex]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setPanel('search');
        setDetails(false);
      } else if (e.key === 'Escape') {
        setCaliperMode(false);
        setPinMode(false);
        setPendingPin(null);
        setActivePin(null);
        setIsolatedExtraId('');
        setState((s) => (s.isolate ? { ...s, isolate: false } : s));
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const pushHistory = () => {
    setUndoStack((prev) => [
      ...prev.slice(-24),
      { visible: state.visible, hiddenIds, fadedIds, peelLevel },
    ]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { visible: state.visible, hiddenIds, fadedIds, peelLevel }]);
    setUndoStack((u) => u.slice(0, -1));
    setState((s) => ({ ...s, visible: prev.visible }));
    setHiddenIds(prev.hiddenIds);
    setFadedIds(prev.fadedIds);
    setPeelLevel(prev.peelLevel);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { visible: state.visible, hiddenIds, fadedIds, peelLevel }]);
    setRedoStack((r) => r.slice(0, -1));
    setState((s) => ({ ...s, visible: next.visible }));
    setHiddenIds(next.hiddenIds);
    setFadedIds(next.fadedIds);
    setPeelLevel(next.peelLevel);
  };

  const parts = useMemo(() => new Map(atlas?.parts.map((p) => [p.id, p])), [atlas]);
  const counts = useMemo(() => {
    const map: Record<string, number> = Object.fromEntries(
      SYSTEMS.map((s) => [s.id, atlas?.parts.filter((p) => p.system === s.id).length ?? 0])
    );
    for (const ex of extraCatalog) {
      const sk = ex.sysKey || '';
      const sub = ex.sub || '';
      const en = String(ex.en || '').toLowerCase();
      if (sk === 'ligaments') map.connective = (map.connective || 0) + 1;
      else if (sk === 'lymphatic') map.lymphatic = (map.lymphatic || 0) + 1;
      else if (sk === 'nerves') map.nervous = (map.nervous || 0) + 1;
      else if (sk === 'special') {
        if (sub === 'sensory') map.sensory = (map.sensory || 0) + 1;
        else if (sub === 'endocrine') map.endocrine = (map.endocrine || 0) + 1;
        else if (sub === 'fascia') map.connective = (map.connective || 0) + 1;
        else if (sub === 'salivary') map.digestive = (map.digestive || 0) + 1;
        else if (sub === 'lymph_organ') map.lymphatic = (map.lymphatic || 0) + 1;
        else if (sub === 'meninges') map.nervous = (map.nervous || 0) + 1;
        else if (sub === 'integument') map.integumentary = (map.integumentary || 0) + 1;
        else if (sub === 'membrane') {
          if (en.includes('pleura')) map.respiratory = (map.respiratory || 0) + 1;
          else map.digestive = (map.digestive || 0) + 1;
        } else {
          map.muscular = (map.muscular || 0) + 1;
        }
      }
    }
    return map;
  }, [atlas, extraCatalog]);
  const activeSystems = SYSTEMS.filter((s) => counts[s.id] > 0);
  const selectedParts = state.selected.map((id) => parts.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  const selected = selectedParts[0];
  const system = SYSTEMS.find((s) => s.id === selected?.system);
  const zangFuLink = useMemo(() => (chosen ? matchZangFu(chosen.name) : null), [chosen]);
  const isMuscleSystem =
    selected?.system === 'muscular' ||
    selected?.system === 'donor-muscle' ||
    selected?.system === 'pterygoid-reference';
  const muscleClinical = useMemo(
    () =>
      chosen && isMuscleSystem
        ? lookupMuscleClinical(chosen.name, formatBilingualName(chosen.name, zhDict))
        : null,
    [chosen, isMuscleSystem, zhDict]
  );
  const extraMuscleClinical = useMemo(
    () =>
      extraInfo &&
      (extraInfo.sub === 'facial_muscle' || extraInfo.sub === 'mastication')
        ? lookupMuscleClinical(extraInfo.en || extraInfo.name, extraInfo.name)
        : null,
    [extraInfo]
  );

  const visibleCount = useMemo(() => {
    if (!atlas) return 0;
    const hSet = new Set(hiddenIds);
    const baseCount = atlas.parts.filter((p) => {
      if (isolatedExtraId) return false;
      if (state.isolate) return state.selected.includes(p.id);
      if (hSet.has(p.id) && !state.selected.includes(p.id)) return false;
      if (peelLevel > 0 && !state.selected.includes(p.id) && !linkedIds.includes(p.id)) {
        const dMap: Record<string, number> = {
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
        if ((dMap[p.system] ?? 5) <= peelLevel) return false;
      }
      return state.visible.includes(p.system) || state.selected.includes(p.id) || linkedIds.includes(p.id);
    }).length;

    if (isolatedExtraId) return 1;
    if (state.isolate) return baseCount;

    const hExtra = new Set(hiddenExtraIds);
    const anyVis = state.visible.length > 0;
    const sysOn = (id: SystemId) => state.visible.includes(id);
    let extraCount = 0;
    for (const ex of extraCatalog) {
      if (hExtra.has(ex.id)) continue;
      const sk = ex.sysKey || '';
      const sub = ex.sub || '';
      const en = String(ex.en || '').toLowerCase();
      let vis = false;
      if (sk === 'lymphatic') vis = anyVis && sysOn('lymphatic') && peelLevel < 3;
      else if (sk === 'endocrine') vis = anyVis && sysOn('endocrine') && peelLevel < 5;
      else if (sk === 'ligaments') vis = (showLigaments || (anyVis && sysOn('connective'))) && peelLevel < 5;
      else if (sk === 'nerves') vis = anyVis && sysOn('nervous') && peelLevel < 4;
      else if (sk === 'special') {
        if (sub === 'sensory') vis = anyVis && sysOn('sensory') && peelLevel < 4;
        else if (sub === 'endocrine') vis = anyVis && sysOn('endocrine') && peelLevel < 5;
        else if (sub === 'fascia') vis = (showLigaments || (anyVis && sysOn('connective'))) && peelLevel < 2;
        else if (sub === 'salivary') vis = anyVis && sysOn('digestive') && peelLevel < 5;
        else if (sub === 'lymph_organ') vis = anyVis && sysOn('lymphatic') && peelLevel < 3;
        else if (sub === 'meninges') vis = anyVis && sysOn('nervous') && peelLevel < 4;
        else if (sub === 'integument') vis = anyVis && sysOn('integumentary') && peelLevel < 1;
        else if (sub === 'membrane') vis = anyVis && (en.includes('pleura') ? sysOn('respiratory') : sysOn('digestive')) && peelLevel < 5;
        else vis = anyVis && sysOn('muscular') && peelLevel < 2;
      }
      if (vis) extraCount++;
    }
    return baseCount + extraCount;
  }, [atlas, extraCatalog, state.isolate, isolatedExtraId, state.selected, state.visible, hiddenIds, hiddenExtraIds, linkedIds, peelLevel, showLigaments]);

  const results = useMemo(() => {
    if (!atlas) return [];
    const term = query.toLowerCase().trim();
    if (!term) {
      return edition(atlas.sex ?? 'male')
        .suggestions.map((nm) => atlas.concepts.find((c) => c.name.toLowerCase() === nm))
        .filter((x): x is Concept => !!x);
    }
    return atlas.concepts
      .filter((c) => matchesBilingualQuery(c.name, term, zhDict) || c.id.toLowerCase().includes(term))
      .sort((a, b) => a.name.length - b.name.length)
      .slice(0, 60);
  }, [atlas, query, zhDict]);

  const matchedAcupoints = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !points3D.length) return [];
    return points3D
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.code || '').toLowerCase().includes(q) ||
          p.meridian.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, points3D]);

  const matchedExtra = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !extraCatalog.length) return [];
    const scored: Array<{ it: any; score: number }> = [];
    for (const it of extraCatalog) {
      const nameL = String(it.name || '').toLowerCase();
      const enL = String(it.en || '').toLowerCase();
      const descL = String(it.desc || '').toLowerCase();
      let score = 0;
      if (nameL === q || enL === q) score = 100;
      else if (nameL.startsWith(q) || enL.startsWith(q)) score = 80;
      else if (nameL.includes(q) || enL.includes(q)) score = 60;
      else if (descL.includes(q)) score = 10;
      if (score > 0) scored.push({ it, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 15).map((x) => x.it);
  }, [query, extraCatalog]);

  const modelQuizTimerRef = useRef<number | null>(null);
  const clearModelQuizTimer = () => {
    if (modelQuizTimerRef.current !== null) {
      window.clearTimeout(modelQuizTimerRef.current);
      modelQuizTimerRef.current = null;
    }
  };
  useEffect(() => () => clearModelQuizTimer(), []);

  const applyRegionalPreset = (preset: RegionalPreset) => {
    pushHistory();
    setPeelLevel(0);
    setHiddenIds([]);
    setIsolatedExtraId('');
    setExtraInfo(null);
    setActiveRegionalId(preset.id);
    setShowLigaments(preset.showLigaments);
    setState((s) => ({
      ...s,
      visible: preset.visible,
      selected: [],
      isolate: false,
      explode: 0,
      rotate: false,
    }));
    setRegionalCamera((prev) => ({
      targetYRatio: preset.targetYRatio,
      offset: preset.cameraOffset,
      seq: (prev?.seq ?? 0) + 1,
    }));
    setHighlightPointNames(preset.tcmPoints);
    setShowPoints3D(true);
    setLinkedBanner(`局部解剖专场：${preset.name}（重点：${preset.keyStructures.join(' · ')}）`);
    setPanel(null);
  };

  const advanceModelQuiz = (nextIndex: number, currentScore: number) => {
    clearModelQuizTimer();
    if (nextIndex >= MODEL_QUIZ_BANK.length) {
      setModelQuizFeedback({
        ok: true,
        msg: `🎉 全身 3D 实操指认考核完成！共答对 ${currentScore}/${MODEL_QUIZ_BANK.length} 题。`,
      });
      modelQuizTimerRef.current = window.setTimeout(() => {
        setModelQuizIdx(null);
        setModelQuizFeedback(null);
      }, 2400);
      return;
    }
    const nxt = MODEL_QUIZ_BANK[nextIndex];
    setModelQuizIdx(nextIndex);
    setModelQuizFeedback(null);
    setState((s) => ({ ...s, visible: nxt.recommendedSystems, selected: [], isolate: false, explode: 0 }));
  };

  const startModelQuiz = () => {
    clearModelQuizTimer();
    const first = MODEL_QUIZ_BANK[0];
    setModelQuizIdx(0);
    setModelQuizScore(0);
    setModelQuizFeedback(null);
    setPeelLevel(0);
    setHiddenIds([]);
    setIsolatedExtraId('');
    setExtraInfo(null);
    setState((s) => ({ ...s, visible: first.recommendedSystems, selected: [], isolate: false, explode: 0 }));
    setPanel(null);
  };

  const gradeModelQuizTap = (enName: string, zhName: string) => {
    if (modelQuizIdx === null) return;
    const item = MODEL_QUIZ_BANK[modelQuizIdx];
    if (!item) return;
    const hit = matchesModelQuizTarget(item, enName, zhName);
    if (hit) {
      const nextScore = modelQuizScore + 1;
      setModelQuizScore(nextScore);
      setModelQuizFeedback({ ok: true, msg: `✓ 精准定位【${item.targetNameZh}】！${item.explanation}` });
      const nextIdx = modelQuizIdx + 1;
      clearModelQuizTimer();
      modelQuizTimerRef.current = window.setTimeout(() => advanceModelQuiz(nextIdx, nextScore), 1150);
    } else {
      const picked = zhName || enName;
      setModelQuizFeedback({ ok: false, msg: `✕ 点中了「${picked}」· 提示：${item.hint}` });
      recordWrongAnswer({
        source: 'anatomy',
        question: item.promptZh,
        wrongChoice: picked,
        correctAnswer: item.targetNameZh,
        explanation: item.explanation,
      });
      setFlashRefresh((n) => n + 1);
    }
  };

  const choose = (c: Concept) => {
    setExtraInfo(null);
    setChosen(c);
    setState((s) => ({
      ...s,
      selected: multiSelect ? Array.from(new Set([...s.selected, ...c.elements])) : c.elements,
      isolate: false,
      rotate: false,
    }));
    setPanel(null);
  };

  useEffect(() => {
    if (!atlas) return;
    return registerAtlasTools(atlas, (c) => flushSync(() => choose(c)));
  }, [atlas]);

  const choosePart = (id: string) => {
    const p = parts.get(id);
    if (!p) return;
    setExtraInfo(null);
    setChosen({ id: p.conceptId, name: p.name, elements: [id] });
    setState((s) => {
      const nextSel = multiSelect
        ? s.selected.includes(id)
          ? s.selected.filter((x) => x !== id)
          : [...s.selected, id]
        : [id];
      return { ...s, selected: nextSel, isolate: false, rotate: false };
    });
    setPanel(null);
    if (modelQuizIdx !== null) {
      gradeModelQuizTap(p.name, formatBilingualName(p.name, zhDict).split(' · ')[0]);
    }
  };

  const toggleSystem = (id: SystemId) => {
    pushHistory();
    setDetails(false);
    setState((s) => ({
      ...s,
      selected: [],
      isolate: false,
      visible: s.visible.includes(id) ? s.visible.filter((x) => x !== id) : [...s.visible, id],
    }));
  };

  const hideSelected = () => {
    if (!state.selected.length) return;
    pushHistory();
    setHiddenIds((prev) => Array.from(new Set([...prev, ...state.selected])));
    setState((s) => ({ ...s, selected: [], isolate: false }));
    setChosen(null);
    setDetails(false);
  };

  const hideSelectedSystem = () => {
    if (!selected?.system) return;
    pushHistory();
    setState((s) => ({
      ...s,
      selected: [],
      isolate: false,
      visible: s.visible.filter((v) => v !== selected.system),
    }));
    setChosen(null);
    setDetails(false);
  };

  const fadeSelected = () => {
    if (!state.selected.length) return;
    pushHistory();
    const allFaded = state.selected.every((id) => fadedIds.includes(id));
    setFadedIds((prev) =>
      allFaded
        ? prev.filter((id) => !state.selected.includes(id))
        : Array.from(new Set([...prev, ...state.selected]))
    );
  };

  const reset = () => {
    pushHistory();
    setState((s) => ({ ...initialScene(sex), reset: s.reset + 1 }));
    setHiddenIds([]);
    setFadedIds([]);
    setIsolatedExtraId('');
    setHiddenExtraIds([]);
    setFadedExtraIds([]);
    setLinkedIds([]);
    setLinkedBanner('');
    setPeelLevel(0);
    setCaliperMode(false);
    setCaliperInfo({ count: 0, distMm: 0, distCun: 0, fromLabel: '', toLabel: '' });
    setPinMode(false);
    setPendingPin(null);
    setActivePin(null);
    setCutOrgans([]);
    setClipping(DEFAULT_CLIPPING);
    setShowInternalMeridian(false);
    setArMode(false);
    setArXray(false);
    setLivePhysio(false);
    setActiveRegionalId('');
    setRegionalCamera(null);
    setModelQuizIdx(null);
    setModelQuizFeedback(null);
    setChosen(null);
    setDetails(false);
    setExtraInfo(null);
    setBoneQuiz('');
    setNeedleXray(false);
    setNeedleReport(null);
    setHighlightPointNames([]);
    setSpecialPointFilter('');
    setPanel(null);
  };

  const openPanel = (next: 'layers' | 'search' | 'study' | 'clip') => {
    setDetails(false);
    setPanel((p) => (p === next ? null : next));
    if (next === 'study') {
      setStudyView('list');
      setActiveTour(null);
    }
  };

  const handleJumpPlane = (plane: SlicePlane, normPos: number) => {
    setClipping((prev) => ({
      ...prev,
      [plane]: { ...prev[plane], enabled: true, value: normPos },
    }));
  };

  const handleFocusOrganQuery = (organQuery: string, label: string) => {
    const q = organQuery.trim().toLowerCase();
    if (!q) return;
    // 1. Try Z-Anatomy extra structures first for nerves / thyroid / ligaments / inner ear
    const extraHit = extraCatalog.find((it) =>
      [it.en, it.name].some((v) => String(v || '').toLowerCase().includes(q))
    );
    if (extraHit && /nerve|thyroid|ligament|lymph|cochlea|malleus|incus|stapes/.test(q)) {
      const needSys: SystemId[] = [];
      if (extraHit.sysKey === 'nerves') needSys.push('nervous');
      if (extraHit.sysKey === 'lymphatic') needSys.push('lymphatic');
      if (extraHit.sub === 'endocrine') needSys.push('endocrine');
      if (extraHit.sysKey === 'ligaments') setShowLigaments(true);
      if (needSys.length) {
        setState((s) => ({
          ...s,
          isolate: false,
          visible: Array.from(new Set([...s.visible, ...needSys])) as SystemId[],
        }));
      }
      setIsolatedExtraId('');
      setExtraInfo({
        id: extraHit.id,
        name: extraHit.name,
        en: extraHit.en,
        system: extraHit.system,
        sysKey: extraHit.sysKey,
        sub: extraHit.sub,
        desc: extraHit.desc || '',
        canIsolate: true,
      });
      setFocusExtraId(extraHit.id);
      setLinkedBanner(`CT 断层热点定位：${label} → ${extraHit.name}`);
      return;
    }
    // 2. Match base atlas concepts
    if (atlas) {
      const matchedConcept =
        atlas.concepts.find((c) => c.name.toLowerCase() === q) ||
        atlas.concepts.find((c) => c.name.toLowerCase().includes(q)) ||
        atlas.concepts.find((c) => matchesBilingualQuery(c.name, q, zhDict));
      if (matchedConcept) {
        const firstPart = parts.get(matchedConcept.elements[0]);
        if (firstPart) {
          setState((s) => ({
            ...s,
            isolate: false,
            visible: Array.from(new Set([...s.visible, firstPart.system])) as SystemId[],
            selected: matchedConcept.elements,
          }));
        }
        setExtraInfo(null);
        setIsolatedExtraId('');
        setChosen(matchedConcept);
        setLinkedBanner(`CT 断层热点定位：${label} → ${formatBilingualName(matchedConcept.name, zhDict)}`);
        return;
      }
    }
    // Fallback to extra catalog if base atlas didn't have it
    if (extraHit) {
      setFocusExtraId(extraHit.id);
      setExtraInfo({ ...extraHit, canIsolate: true });
      setLinkedBanner(`CT 断层热点定位：${label} → ${extraHit.name}`);
    }
  };

  const triggerZangFuFusion = () => {
    if (!zangFuLink) return;
    setShowPoints3D(true);
    setActiveMeridian(zangFuLink.meridian);
    setHighlightPointNames([zangFuLink.backShu, zangFuLink.frontMu, zangFuLink.yuanPoint, zangFuLink.hePoint]);
    setLinkedBanner(`藏象联动：${zangFuLink.organZh} · 背俞【${zangFuLink.backShu}】 腹募【${zangFuLink.frontMu}】 · ${zangFuLink.spinalSegment}`);
    setDetails(false);
  };

  const handleHighlightSinew = (keywords: string[], label: string, meridian: string, keyPoints: string[]) => {
    if (!atlas) return;
    const matched = atlas.parts
      .filter((p) => keywords.some((kw) => p.name.toLowerCase().includes(kw.toLowerCase())))
      .map((p) => p.id);
    setLinkedIds(matched);
    setLinkedBanner(`经筋肌链高亮：${label}（已点亮 ${matched.length} 块现代肌骨结构与核心穴位）`);
    setShowPoints3D(true);
    setShowLigaments(true);
    setActiveMeridian(meridian);
    setHighlightPointNames(keyPoints);
    setState((s) => ({
      ...s,
      isolate: false,
      visible: Array.from(new Set([...s.visible, 'skeletal', 'muscular', 'connective'])) as SystemId[],
    }));
  };

  // Study tours helpers
  const studyConcepts = useMemo(
    () => new Map(atlas?.concepts.flatMap((c) => [[c.name.toLowerCase(), c], [c.id.toLowerCase(), c]] as const).reverse()),
    [atlas]
  );
  const stepFor = (tour: Tour, index: number) => tour.steps[index];
  const tours = useMemo(
    () => TOURS.map((tour) => ({ ...tour, steps: tour.steps.filter((st) => !st.femaleOnly) })),
    []
  );
  const availableTours = tours.filter((tour) =>
    tour.steps.every((_, idx) => studyConcepts.has(stepFor(tour, idx).concept.toLowerCase()))
  );
  const selectForTour = (conceptName: string) => {
    const c = studyConcepts.get(conceptName.toLowerCase());
    if (!c) return;
    setChosen(c);
    setState((s) => ({ ...s, selected: c.elements, isolate: true, rotate: false }));
  };
  const startTour = (tour: Tour) => {
    const saved = readProgress(sex).tours?.[tour.id];
    const step = typeof saved === 'number' && saved >= 0 && saved < tour.steps.length ? saved : 0;
    setActiveTour(tour);
    setTourStep(step);
    setStudyView('tour');
    selectForTour(stepFor(tour, step).concept);
    saveProgress(sex, 'tours', tour.id, step);
  };
  const tourStepTo = (i: number) => {
    if (!activeTour) return;
    setTourStep(i);
    selectForTour(stepFor(activeTour, i).concept);
    saveProgress(sex, 'tours', activeTour.id, i);
  };
  const exitTour = () => {
    setActiveTour(null);
    setStudyView('list');
    setState((s) => ({ ...s, selected: [], isolate: false }));
    setChosen(null);
  };
  const currentStep = activeTour ? stepFor(activeTour, tourStep) : undefined;
  const tourConcept = currentStep ? studyConcepts.get(currentStep.concept.toLowerCase()) : undefined;

  const clippingActiveCount =
    (clipping.axial.enabled ? 1 : 0) +
    (clipping.sagittal.enabled ? 1 : 0) +
    (clipping.coronal.enabled ? 1 : 0) +
    (clipping.oblique?.enabled ? 1 : 0);

  const activeInternalMeridianName =
    activeMeridian && activeMeridian !== '全部' && activeMeridian !== '经外奇穴' ? activeMeridian : '手太阴肺经';
  const activeInternalDef = INTERNAL_MERIDIAN_DEFS[activeInternalMeridianName];

  return (
    <main className={`studio ${arMode ? 'ar-active' : ''}`}>
      {arMode && (
        <Suspense fallback={null}>
          <ArPassThroughLayer
            active={arMode}
            arXray={arXray}
            showPoints3D={showPoints3D}
            showInternalMeridian={showInternalMeridian}
            onToggleArXray={setArXray}
            onTogglePoints3D={setShowPoints3D}
            onToggleInternalMeridian={(v) => {
              setShowInternalMeridian(v);
              if (v && (activeMeridian === '全部' || activeMeridian === '经外奇穴')) {
                setActiveMeridian('手太阴肺经');
              }
            }}
            onExit={() => {
              setArMode(false);
              setArXray(false);
            }}
          />
        </Suspense>
      )}

      {atlas && (
        <AnatomyScene
          atlas={atlas}
          state={{
            ...state,
            inspectorOpen: (details && selectedParts.length > 0) || panel === 'study',
            surfaceTheme,
            arMode,
            arXray,
            livePhysio,
            liveBpm,
            liveBreathRate,
            liveBloodFlow,
            showBoneAttachments,
            regionalCamera: regionalCamera ?? undefined,
            hiddenIds,
            fadedIds,
            isolatedExtraId,
            hiddenExtraIds,
            fadedExtraIds,
            linkedIds,
            peelLevel,
            clipping,
            scanCutSeq,
            showPoints3D,
            showInternalMeridian,
            showLigaments,
            showBCun,
            caliperMode,
            caliperClearSeq,
            pinMode,
            customPins,
            points3D,
            activeMeridian,
            specialPointFilter,
            highlightPointNames,
            focusPoint3D,
            needleXray,
            needleDepthMm,
            needleAngle,
            zhDict,
            boneQuizMode: !!boneQuiz,
            boneQuizTarget: boneQuiz,
            showRegionColors,
            activeRegionIndex,
            selectedConceptName: chosen?.name || '',
            focusExtraId,
            onAcupointTap: (pt: Point3D) => {
              setTappedPoint3D(pt);
              setFocusPoint3D(pt);
              if (pt.angle) setNeedleAngle(pt.angle);
            },
            onBonePinsLoaded: (pins: any[]) => setBonePins(pins),
            onActiveRegionChange: (idx: number) => setActiveRegionIndex(idx),
            onExtraCatalog: (list: any[]) => setExtraCatalog(list),
            onExtraTap: (info: any) => {
              setExtraInfo(info);
              if (info?.canIsolate) {
                setDetails(false);
                setChosen(null);
                setState((s) => (s.selected.length ? { ...s, selected: [], isolate: false } : s));
              }
              if (modelQuizIdx !== null && info?.name) {
                gradeModelQuizTap(String(info.en || info.name), String(info.name).split(' · ')[0]);
              }
              if (boneQuiz && info && info.isQuizHit === false && info.name) {
                recordWrongAnswer({
                  source: 'bone',
                  question: `请在 3D 孤立骨骼上辨认骨性标志【${boneQuiz}】`,
                  wrongChoice: info.name,
                  correctAnswer: boneQuiz,
                  explanation: info.desc || '结合体表触诊与肌腱附着关系辨认骨性标志。',
                });
                setFlashRefresh((n) => n + 1);
              }
              if (info?.isQuizHit) {
                setTimeout(() => {
                  const ps = pinsRef.current;
                  if (ps.length) setBoneQuiz(ps[Math.floor(Math.random() * ps.length)].name);
                }, 950);
              }
            },
            onCaliperUpdate: (m: CaliperMeasurement) => setCaliperInfo(m),
            onSurfacePinPicked: (hit) => {
              setActivePin(null);
              setPendingPin(hit);
              setPinDraftTitle(hit.suggestedTitle || '解剖标注');
              setPinDraftNote('');
            },
            onCustomPinTap: (pin) => {
              setPendingPin(null);
              setActivePin(pin);
              setPinDraftTitle(pin.title);
              setPinDraftNote(pin.note);
              setPinDraftColor(pin.color);
            },
            onCutOrgansDetected: (hits) => setCutOrgans(hits),
            onBlankTapInIsolate: () => {
              setIsolatedExtraId((curIso) => {
                if (curIso) return '';
                return curIso;
              });
              setExtraInfo((cur) => {
                if (cur && !isolatedExtraId) return null;
                setState((prev) => ({ ...prev, isolate: false, selected: [] }));
                setBoneQuiz('');
                return null;
              });
            },
            onNeedleReport: (rep: NeedleSimulationReport | null) => setNeedleReport(rep),
          }}
          onSelect={(id) => {
            setIsolatedExtraId('');
            choosePart(id);
          }}
          onProgress={(n) => {
            setProgress(n);
            if (n === 100) setError('');
          }}
          onError={setError}
        />
      )}

      {!arMode && <div className="vignette" />}

      {/* Header Identity */}
      <header className="identity">
        <div className="eyebrow">
          <span className="brand-rule" aria-hidden="true" />
          <span>{t('eyebrow')}</span>
        </div>
        <h1>
          {t('title')}
          <Badge variant="outline" className="edition">
            PRO 4.4
          </Badge>
        </h1>
        <div className="identity-meta">
          <strong>{atlas ? (atlas.parts.length + extraCatalog.length).toLocaleString('en') : '—'}</strong> {t('pieces')} <span>·</span> 全离线高精三维解剖
        </div>
      </header>

      {/* Top Action Bar */}
      <nav className="top-actions glass" aria-label={t('explorerPanels')}>
        <Button variant="ghost" className={panel === 'search' ? 'active' : ''} onClick={() => openPanel('search')}>
          <Search size={17} />
          <span>{t('findStructure')}</span>
          <kbd>/</kbd>
        </Button>
        <Button
          variant="ghost"
          onClick={() => window.dispatchEvent(new CustomEvent('r2-open-tcm', { detail: { tab: 'books' } }))}
          title="离线医学典籍与高清图谱馆"
        >
          <BookMarked size={17} />
          <span>典籍图谱</span>
        </Button>
        <Button
          variant="ghost"
          className={livePhysio ? 'active' : ''}
          onClick={() => {
            const next = !livePhysio;
            setLivePhysio(next);
            if (next) {
              setIsolatedExtraId('');
              setPeelLevel(0);
              setState((s) => ({
                ...s,
                isolate: false,
                explode: 0,
                visible: Array.from(new Set([...s.visible, 'skeletal', 'cardiac', 'respiratory', 'arterial', 'venous'])) as SystemId[],
              }));
            }
          }}
          title="活体 3D 心跳搏动、双肺呼吸、肋廓扩张与血流粒子"
        >
          <Heart size={16} />
          <span>活体</span>
        </Button>
        <Button
          variant="ghost"
          className={arMode ? 'active' : ''}
          onClick={() => {
            setArMode((v) => !v);
            if (arMode) setArXray(false);
          }}
          title="AR 实景摄像头解剖透视模式"
        >
          <Camera size={16} />
          <span>AR</span>
        </Button>
        <Button variant="ghost" className={drawActive ? 'active' : ''} onClick={() => setDrawActive((v) => !v)} title="3D教学画笔与导出高清截图">
          <Pencil size={16} />
          <span>画笔</span>
        </Button>
        <Button variant="ghost" className={panel === 'study' ? 'active' : ''} onClick={() => openPanel('study')}>
          <GraduationCap size={17} />
          <span>{t('study')}</span>
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          onClick={() => setSurfaceTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          title={surfaceTheme === 'dark' ? '切换医疗白明亮模式' : '切换碳墨黑暗房模式'}
          aria-label="切换明暗主题"
        >
          {surfaceTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label={t('aboutThisAtlas')}
          onClick={() => {
            setDetails(false);
            setPanel(null);
            setAbout(true);
          }}
        >
          <Info size={17} />
        </Button>
      </nav>

      {/* Left Anatomical Layers & Peel Dissection Panel */}
      <section className={`layers-panel glass ${panel === 'layers' ? 'mobile-open' : ''}`} aria-label={t('anatomicalLayers')}>
        <div className="panel-heading">
          <span>{t('systems')}</span>
          <Button variant="ghost" className="mobile-only icon-button" onClick={() => setPanel(null)} aria-label={t('closeSystems')}>
            <X size={18} />
          </Button>
          <Badge variant="secondary" className="desktop-only small-number">
            {activeSystems.length}
          </Badge>
        </div>

        {/* Complete-Anatomy-Style Layer Peel Slider */}
        <div className="peel-box">
          <div className="peel-head">
            <span>逐层剥离</span>
            <strong>{PEEL_LABELS[peelLevel]}</strong>
          </div>
          <Slider
            min={0}
            max={6}
            step={1}
            value={[peelLevel]}
            onValueChange={(v) => {
              const nv = Array.isArray(v) ? v[0] : v;
              setPeelLevel(nv);
            }}
          />
        </div>

        <div className="layer-presets">
          <Button
            variant="ghost"
            aria-pressed={activeSystems.every((x) => state.visible.includes(x.id)) && peelLevel === 0}
            onClick={() => {
              pushHistory();
              setPeelLevel(0);
              setHiddenIds([]);
              setActiveRegionalId('');
              setState((s) => ({ ...s, selected: [], isolate: false, visible: activeSystems.map((x) => x.id) }));
            }}
          >
            {t('presetAll')}
          </Button>
          <Button
            variant="ghost"
            aria-pressed={state.visible.length === 1 && state.visible[0] === 'skeletal'}
            onClick={() => {
              pushHistory();
              setPeelLevel(0);
              setActiveRegionalId('');
              setState((s) => ({ ...s, selected: [], isolate: false, visible: ['skeletal'] }));
            }}
          >
            {t('presetSkeleton')}
          </Button>
          <Button
            variant="ghost"
            aria-pressed={
              state.visible.length === 6 &&
              ['cardiac', 'respiratory', 'digestive', 'urinary', 'endocrine', 'reproductive'].every((id) =>
                state.visible.includes(id as SystemId)
              )
            }
            onClick={() => {
              pushHistory();
              setPeelLevel(0);
              setActiveRegionalId('');
              setState((s) => ({
                ...s,
                selected: [],
                isolate: false,
                visible: ['cardiac', 'respiratory', 'digestive', 'urinary', 'endocrine', 'reproductive'],
              }));
            }}
          >
            {t('presetOrgans')}
          </Button>
          <Button
            variant="ghost"
            aria-pressed={showLigaments}
            onClick={() => setShowLigaments((v) => !v)}
          >
            韧带507
          </Button>
        </div>

        {/* Pro 4.0: Collapsible 8 Regional Anatomy One-Click Presets */}
        <div style={{ padding: '4px 10px 6px' }}>
          <button
            type="button"
            className={`regional-chip ${showRegionalList ? 'active' : ''}`}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 9px' }}
            onClick={() => setShowRegionalList((v) => !v)}
          >
            <span>🧭 局部解剖专场 ({REGIONAL_PRESETS.length})</span>
            <ChevronDown size={13} style={{ transform: showRegionalList ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />
          </button>
          {showRegionalList && (
            <div className="regional-grid">
              {REGIONAL_PRESETS.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  className={`regional-chip ${activeRegionalId === rp.id ? 'active' : ''}`}
                  title={rp.summary}
                  onClick={() => applyRegionalPreset(rp)}
                >
                  {rp.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="system-list">
          {activeSystems.map((s) => (
            <div className={`system-row ${state.visible.includes(s.id) ? 'enabled' : ''}`} key={s.id}>
              <Button
                variant="ghost"
                className="system-name"
                title={`${t('showOnly')} ${systemName(s.id, language)}`}
                onClick={() => {
                  pushHistory();
                  setPeelLevel(0);
                  setState((v) => ({ ...v, visible: [s.id], isolate: false, selected: [] }));
                }}
              >
                <span className="system-dot" style={{ background: s.color }} />
                {systemName(s.id, language)}
                <span className="system-count">{counts[s.id]}</span>
              </Button>
              <Switch
                checked={state.visible.includes(s.id)}
                onCheckedChange={() => toggleSystem(s.id)}
                aria-label={`${t('show')} ${systemName(s.id, language)}`}
              />
            </div>
          ))}
        </div>

        <div className="panel-foot">
          <span>
            {visibleCount.toLocaleString('en')} {t('piecesVisible')}
          </span>
          <Button
            variant="ghost"
            onClick={() => {
              pushHistory();
              setState((s) => ({ ...s, visible: [], selected: [], isolate: false }));
            }}
          >
            {t('hideAll')}
          </Button>
        </div>
      </section>

      {/* Global Search Panel (Anatomy + 409 Acupoints + 1,048 Z-Anatomy Nerves/Ligaments/Lymph/Inner Ear) */}
      {panel === 'search' && (
        <section className="search-panel glass" aria-label={t('findAnatomy')}>
          <div className="panel-heading">
            <span>{t('findStructure')}（解剖 / 周围神经 / 409穴 / 韧带）</span>
            <Button variant="ghost" className="icon-button" onClick={() => setPanel(null)} aria-label={t('closeSearch')}>
              <X size={18} />
            </Button>
          </div>
          <div className="pro-search-input-wrap">
            <Search size={15} />
            <input
              id="r2-global-search"
              name="r2-global-search"
              type="text"
              className="pro-search-input"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setPanel(null);
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchNamed')}
            />
            {query && (
              <button
                type="button"
                className="pro-search-clear"
                onClick={() => setQuery('')}
                aria-label="清空搜索"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="search-results-scroll">
            {matchedExtra.length > 0 && (
              <div className="search-extra-block">
                <div className="search-extra-title">Z-Anatomy 周围神经 / 韧带 / 淋巴 / 内耳直达 ({matchedExtra.length})</div>
                <div className="search-extra-list">
                  {matchedExtra.map((it) => {
                    const ensureExtraLayerVisible = () => {
                      const sysKey = it.sysKey || '';
                      const sub = it.sub || '';
                      const en = String(it.en || '').toLowerCase();
                      setHiddenExtraIds((prev) => prev.filter((id) => id !== it.id));
                      if (sysKey === 'ligaments' || sub === 'fascia' || it.system.includes('韧带')) setShowLigaments(true);
                      const needSys: SystemId[] = [];
                      if (sysKey === 'lymphatic' || sub === 'lymph_organ' || it.system.includes('淋巴')) needSys.push('lymphatic');
                      if (sysKey === 'nerves' || sub === 'meninges' || it.system.includes('神经') || it.system.includes('脑膜')) needSys.push('nervous');
                      if (sub === 'sensory' || it.system.includes('耳')) needSys.push('sensory');
                      if (sub === 'endocrine' || it.system.includes('内分泌')) needSys.push('endocrine');
                      if (sub === 'facial_muscle' || sub === 'trunk_muscle' || sub === 'mastication' || it.system.includes('肌')) needSys.push('muscular');
                      if (sub === 'salivary' || (sub === 'membrane' && !en.includes('pleura'))) needSys.push('digestive');
                      if (sub === 'membrane' && en.includes('pleura')) needSys.push('respiratory');
                      if (sub === 'integument') needSys.push('integumentary');
                      if (needSys.length) {
                        setState((s) => ({
                          ...s,
                          isolate: false,
                          visible: Array.from(new Set([...s.visible, ...needSys])) as SystemId[],
                        }));
                      }
                    };
                    return (
                      <div key={it.id} className="search-extra-row">
                        <button
                          type="button"
                          className="search-extra-item"
                          onClick={() => {
                            ensureExtraLayerVisible();
                            setIsolatedExtraId('');
                            setExtraInfo({
                              id: it.id,
                              name: it.name,
                              en: it.en,
                              system: it.system,
                              sysKey: it.sysKey,
                              sub: it.sub,
                              desc: it.desc || '',
                              canIsolate: true,
                            });
                            setFocusExtraId(it.id);
                            setPanel(null);
                          }}
                        >
                          <span>{it.name}</span>
                          <span className="search-extra-badge">{it.system}</span>
                        </button>
                        <button
                          type="button"
                          className="search-iso-chip"
                          title="360° 孤立精查该结构"
                          onClick={() => {
                            ensureExtraLayerVisible();
                            setState((s) => ({ ...s, isolate: false, selected: [], explode: 0 }));
                            setDetails(false);
                            setExtraInfo({
                              id: it.id,
                              name: it.name,
                              en: it.en,
                              system: it.system,
                              sysKey: it.sysKey,
                              sub: it.sub,
                              desc: it.desc || '',
                              canIsolate: true,
                            });
                            setIsolatedExtraId(it.id);
                            setPanel(null);
                          }}
                        >
                          <Focus size={11} /> 孤立
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {matchedAcupoints.length > 0 && (
              <div className="search-extra-block">
                <div className="search-extra-title">经穴 / 经外奇穴直达 ({matchedAcupoints.length})</div>
                <div className="search-extra-list">
                  {matchedAcupoints.map((pt) => (
                    <button
                      key={`${pt.code}-${pt.name}`}
                      type="button"
                      className="search-extra-item"
                      onClick={() => {
                        setShowPoints3D(true);
                        setActiveMeridian(pt.meridian);
                        setFocusPoint3D(pt);
                        setTappedPoint3D(pt);
                        setPanel(null);
                      }}
                    >
                      <span>
                        <strong>{pt.name}</strong> ({pt.code}) · {pt.meridian}
                      </span>
                      <span className="search-extra-badge">穴位</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="search-extra-block">
                <div className="search-extra-title">标准解剖图谱结构 ({results.length})</div>
                <div className="search-extra-list">
                  {results.map((c: Concept) => (
                    <button
                      key={c.id}
                      type="button"
                      className="search-extra-item"
                      onClick={() => choose(c)}
                    >
                      <span className="search-result-name">{formatBilingualName(c.name, zhDict)}</span>
                      <span className="small-number">
                        {c.elements.length} {t('piece')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.length === 0 && matchedAcupoints.length === 0 && matchedExtra.length === 0 && (
              <div className="pro-search-empty">{t('noMatches')}</div>
            )}
          </div>
          <p className="search-note">{query ? t('searchHintTyping') : t('searchHintEmpty')}</p>
        </section>
      )}

      {/* Real-Time 4-Plane WebGL Clipping Control Panel (Axial/Sagittal/Coronal + Oblique) + Multi-Planar CT Sync */}
      {panel === 'clip' && (
        <section className="clip-panel glass" aria-label="三维实时剖切控制">
          <div className="panel-heading">
            <span>真·3D 四平面实时剖切（含任意角斜切与切面识别）</span>
            <Button variant="ghost" className="icon-button" onClick={() => setPanel(null)}>
              <X size={17} />
            </Button>
          </div>
          {(
            [
              { key: 'axial', label: '横断面 (Axial · 上下切)' },
              { key: 'sagittal', label: '矢状面 (Sagittal · 左右切)' },
              { key: 'coronal', label: '冠状面 (Coronal · 前后切)' },
            ] as const
          ).map(({ key, label }) => {
            const cfg = clipping[key];
            return (
              <div key={key} className="clip-row">
                <div className="clip-row-head">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600 }}>
                    <Switch
                      checked={cfg.enabled}
                      onCheckedChange={(checked) =>
                        setClipping((prev) => ({ ...prev, [key]: { ...prev[key], enabled: checked } }))
                      }
                    />
                    {label}
                  </label>
                  <button
                    type="button"
                    className={`tcm-theme-pill ${cfg.flip ? 'active' : ''}`}
                    onClick={() =>
                      setClipping((prev) => ({ ...prev, [key]: { ...prev[key], enabled: true, flip: !prev[key].flip } }))
                    }
                  >
                    翻转方向
                  </button>
                </div>
                <Slider
                  min={5}
                  max={95}
                  step={1}
                  value={[Math.round(cfg.value * 100)]}
                  onValueChange={(v) => {
                    const nv = (Array.isArray(v) ? v[0] : v) / 100;
                    setClipping((prev) => ({ ...prev, [key]: { ...prev[key], enabled: true, value: nv } }));
                  }}
                />
              </div>
            );
          })}

          {/* 4th Oblique Free-Angle Clipping Plane */}
          {(() => {
            const ob = clipping.oblique ?? { enabled: false, pitch: 30, yaw: 35, value: 0.5, flip: false };
            return (
              <div className="clip-row clip-oblique-box">
                <div className="clip-row-head">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600 }}>
                    <Switch
                      checked={ob.enabled}
                      onCheckedChange={(checked) =>
                        setClipping((prev) => ({ ...prev, oblique: { ...ob, enabled: checked } }))
                      }
                    />
                    斜切面 (Oblique · 任意角)
                  </label>
                  <button
                    type="button"
                    className={`tcm-theme-pill ${ob.flip ? 'active' : ''}`}
                    onClick={() =>
                      setClipping((prev) => ({ ...prev, oblique: { ...ob, enabled: true, flip: !ob.flip } }))
                    }
                  >
                    翻转方向
                  </button>
                </div>
                <div className="oblique-subgrid">
                  <div>
                    <div className="oblique-lbl">
                      <span>切面偏移</span>
                      <b>{Math.round(ob.value * 100)}%</b>
                    </div>
                    <Slider
                      min={10}
                      max={90}
                      step={1}
                      value={[Math.round(ob.value * 100)]}
                      onValueChange={(v) => {
                        const nv = (Array.isArray(v) ? v[0] : v) / 100;
                        setClipping((prev) => ({ ...prev, oblique: { ...ob, enabled: true, value: nv } }));
                      }}
                    />
                  </div>
                  <div>
                    <div className="oblique-lbl">
                      <span>俯仰角 Pitch</span>
                      <b>{ob.pitch}°</b>
                    </div>
                    <Slider
                      min={-85}
                      max={85}
                      step={1}
                      value={[ob.pitch]}
                      onValueChange={(v) => {
                        const np = Array.isArray(v) ? v[0] : v;
                        setClipping((prev) => ({ ...prev, oblique: { ...ob, enabled: true, pitch: np } }));
                      }}
                    />
                  </div>
                  <div>
                    <div className="oblique-lbl">
                      <span>偏航角 Yaw</span>
                      <b>{ob.yaw}°</b>
                    </div>
                    <Slider
                      min={-180}
                      max={180}
                      step={1}
                      value={[ob.yaw]}
                      onValueChange={(v) => {
                        const ny = Array.isArray(v) ? v[0] : v;
                        setClipping((prev) => ({ ...prev, oblique: { ...ob, enabled: true, yaw: ny } }));
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Active Cut-Plane Organ Auto-Detector */}
          <div className="cut-organs-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="tcm-action-btn"
                style={{ padding: '5px 11px', fontSize: 11.5 }}
                disabled={clippingActiveCount === 0}
                onClick={() => setScanCutSeq((n) => n + 1)}
              >
                <ScanSearch size={13} /> 识别当前切面器官
              </button>
              <span style={{ fontSize: 10.5, opacity: 0.72 }}>
                {clippingActiveCount === 0
                  ? '先开启任一剖切面'
                  : cutOrgans.length > 0
                    ? `检出 ${cutOrgans.length} 个被剖切结构`
                    : '点击扫描切面'}
              </span>
            </div>
            {cutOrgans.length > 0 && (
              <div className="cut-organs-chips">
                {cutOrgans.map((hit) => (
                  <button
                    key={`${hit.isExtra ? 'ex' : 'bp'}-${hit.id}`}
                    type="button"
                    className="cut-organ-chip"
                    onClick={() => {
                      if (hit.isExtra) {
                        const found = extraCatalog.find((e) => e.id === hit.id);
                        setIsolatedExtraId('');
                        setExtraInfo(
                          found
                            ? {
                                id: found.id,
                                name: found.name,
                                en: found.en,
                                system: found.system,
                                sysKey: found.sysKey,
                                sub: found.sub,
                                desc: found.desc || '',
                                canIsolate: true,
                              }
                            : { id: hit.id, name: hit.name, system: hit.system, desc: 'Z-Anatomy 精细结构', canIsolate: true }
                        );
                        setFocusExtraId(hit.id);
                      } else {
                        setIsolatedExtraId('');
                        setExtraInfo(null);
                        choosePart(hit.id);
                      }
                      setPanel(null);
                    }}
                    title={`点击定位被剖切结构：${hit.name} (${hit.system})`}
                  >
                    <span>{hit.name}</span>
                    <em>{hit.system}</em>
                  </button>
                ))}
              </div>
            )}
          </div>

          <MultiPlanarSliceSyncCard
            axialValue={clipping.axial.value}
            axialEnabled={clipping.axial.enabled}
            sagittalValue={clipping.sagittal.value}
            sagittalEnabled={clipping.sagittal.enabled}
            coronalValue={clipping.coronal.value}
            coronalEnabled={clipping.coronal.enabled}
            compact
            onJumpPlane={handleJumpPlane}
            onFocusOrganQuery={(q, lbl) => {
              handleFocusOrganQuery(q, lbl);
              setPanel(null);
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, gap: 8 }}>
            <button
              type="button"
              className="tcm-theme-pill"
              onClick={() => {
                setClipping(DEFAULT_CLIPPING);
                setCutOrgans([]);
              }}
            >
              关闭全部剖切
            </button>
            <button
              type="button"
              className="tcm-theme-pill active"
              onClick={() => {
                setPanel(null);
                window.dispatchEvent(new CustomEvent('r2-open-tcm', { detail: { tab: 'notes' } }));
              }}
            >
              全屏断层图谱馆
            </button>
          </div>
        </section>
      )}

      {/* Study Tours, Quizzes, Spaced-Repetition Flashcards & Wrong-Answer Panel */}
      {panel === 'study' && (
        <section className="study-panel glass" aria-label={t('study')}>
          <div className="panel-heading">
            <span>{t('study')}</span>
            <Button variant="ghost" className="icon-button" onClick={() => setPanel(null)} aria-label={t('closeStudy')}>
              <X size={18} />
            </Button>
          </div>
          {studyView === 'list' && (
            <>
              <p className="search-note">{t('studyIntro')}</p>
              <div className="tour-list">
                <Button
                  variant="ghost"
                  className="tour-card"
                  onClick={startModelQuiz}
                >
                  <strong>🎯 全身 3D 实操指认考核 ({MODEL_QUIZ_BANK.length} 题)</strong>
                  <span>直接在 3D 人体模型上点击指定骨骼/脏腑/神经/肌肉，即时判分并自动收入错题本</span>
                </Button>
                <Button
                  variant="ghost"
                  className="tour-card"
                  onClick={() => setStudyView('flashcards')}
                >
                  <strong>间隔记忆闪卡与错题本 (SM-2)</strong>
                  <span>艾宾浩斯遗忘曲线复习 · 自动收录 OSCE/解剖/骨标错题</span>
                </Button>
                {(['general', 'dental'] as const).map((cat) => (
                  <div className="tour-group" key={cat}>
                    <h3 className="tour-group-label">{t(cat === 'dental' ? 'dentalTours' : 'generalTours')}</h3>
                    {tours
                      .filter((tour) => tour.category === cat)
                      .map((tour) => {
                        const available = availableTours.some((a) => a.id === tour.id);
                        return (
                          <Button
                            key={tour.id}
                            variant="ghost"
                            className={`tour-card ${available ? '' : 'tour-unavailable'}`}
                            disabled={!available}
                            onClick={() => startTour(tour)}
                          >
                            <strong>{tour.title}</strong>
                            <span>{tour.summary}</span>
                          </Button>
                        );
                      })}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  className="tour-card"
                  onClick={() => {
                    setQuizIndex(0);
                    setQuizSelected(null);
                    setQuizScore(0);
                    setQuizDone(false);
                    setStudyView('quiz');
                  }}
                >
                  <strong>{t('selfTest')}</strong>
                  <span>
                    {QUIZ.length} {t('questions')}
                  </span>
                </Button>
              </div>
            </>
          )}
          {studyView === 'flashcards' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <FlashcardsReviewPanel refreshSignal={flashRefresh} />
              <div className="tour-controls">
                <Button variant="ghost" onClick={() => setStudyView('list')}>
                  {t('backToTours')}
                </Button>
              </div>
            </div>
          )}
          {studyView === 'tour' && activeTour && (
            <div className="tour-player">
              <div className="tour-progress">
                <span>{activeTour.title}</span>
                <span>
                  {t('stepOf')} {tourStep + 1}/{activeTour.steps.length}
                </span>
              </div>
              <div className="tour-step-title">
                {formatBilingualName(tourConcept?.name ?? currentStep?.concept ?? '', zhDict)}
              </div>
              <p className="tour-step-note">{currentStep?.note}</p>
              <div className="tour-controls">
                <Button variant="ghost" onClick={exitTour}>
                  {t('backToTours')}
                </Button>
                <div className="tour-controls-side">
                  <Button variant="ghost" disabled={tourStep === 0} onClick={() => tourStepTo(tourStep - 1)}>
                    {t('previous')}
                  </Button>
                  {tourStep < activeTour.steps.length - 1 ? (
                    <Button variant="ghost" onClick={() => tourStepTo(tourStep + 1)}>
                      {t('next')}
                    </Button>
                  ) : (
                    <Button variant="ghost" onClick={exitTour}>
                      {t('finishTour')}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
          {studyView === 'quiz' && (
            <div className="quiz-card">
              {!quizDone ? (
                <>
                  <div className="quiz-progress">
                    <span>
                      {t('questionOf')} {quizIndex + 1}/{QUIZ.length}
                    </span>
                    <span>
                      {t('yourScore')}: {quizScore}
                    </span>
                  </div>
                  <p className="quiz-question">{QUIZ[quizIndex].question}</p>
                  <div className="quiz-options">
                    {QUIZ[quizIndex].options.map((opt, i) => (
                      <Button
                        key={i}
                        variant="ghost"
                        className={`quiz-option ${
                          quizSelected != null ? (i === QUIZ[quizIndex].correct ? 'correct' : i === quizSelected ? 'incorrect' : '') : ''
                        }`}
                        disabled={quizSelected != null}
                        onClick={() => {
                          setQuizSelected(i);
                          if (i === QUIZ[quizIndex].correct) {
                            setQuizScore((s) => s + 1);
                          } else {
                            recordWrongAnswer({
                              source: 'anatomy',
                              question: QUIZ[quizIndex].question,
                              wrongChoice: opt,
                              correctAnswer: QUIZ[quizIndex].options[QUIZ[quizIndex].correct] || '',
                              explanation: QUIZ[quizIndex].explanation || '',
                            });
                            setFlashRefresh((n) => n + 1);
                          }
                        }}
                      >
                        {opt}
                      </Button>
                    ))}
                  </div>
                  {quizSelected != null && <p className="quiz-explanation">{QUIZ[quizIndex].explanation}</p>}
                  <div className="tour-controls">
                    <Button variant="ghost" onClick={() => setStudyView('list')}>
                      {t('backToTours')}
                    </Button>
                    {quizSelected != null && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          if (quizIndex < QUIZ.length - 1) {
                            setQuizIndex((i) => i + 1);
                            setQuizSelected(null);
                          } else {
                            setQuizDone(true);
                          }
                        }}
                      >
                        {quizIndex < QUIZ.length - 1 ? t('nextQuestion') : t('seeResults')}
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="quiz-score">
                    {t('yourScore')}: {quizScore}/{QUIZ.length}
                  </p>
                  <div className="tour-controls">
                    <Button variant="ghost" onClick={() => setStudyView('list')}>
                      {t('backToTours')}
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Unified Top HUD Stack — prevents all top banners from ever overlapping on Desktop or Mobile */}
      <div className="top-hud-stack">
        {/* Living 3D Physiology Control Bar (Heartbeat + Breathing Lungs + Rib Expansion + Blood Flow) */}
        {livePhysio && (
          <div className="live-hud-bar glass" role="region" aria-label="活体3D生理搏动控制">
            <Heart size={14} style={{ color: '#f43f5e' }} />
            <strong>活体生理</strong>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
              心率 <b>{liveBpm}</b> bpm
              <input
                type="range"
                min={50}
                max={140}
                value={liveBpm}
                onChange={(e) => setLiveBpm(Number(e.target.value))}
                style={{ width: 68 }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}>
              呼吸 <b>{liveBreathRate}</b> 次/分
              <input
                type="range"
                min={8}
                max={28}
                value={liveBreathRate}
                onChange={(e) => setLiveBreathRate(Number(e.target.value))}
                style={{ width: 54 }}
              />
            </label>
            <button
              type="button"
              className={`tcm-theme-pill ${liveBloodFlow ? 'active' : ''}`}
              onClick={() => setLiveBloodFlow((v) => !v)}
            >
              体肺循环血流 {liveBloodFlow ? '开' : '关'}
            </button>
            <button
              type="button"
              className="tcm-close"
              style={{ width: 24, height: 24 }}
              onClick={() => setLivePhysio(false)}
              aria-label="关闭活体模式"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Whole-Body 3D Pin-on-Model Practical Exam Bar */}
        {modelQuizIdx !== null && MODEL_QUIZ_BANK[modelQuizIdx] && (
          <div className="internal-meridian-banner glass" role="region" aria-label="全身3D实操指认考核">
            <div className="imb-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="imb-badge belong">
                  实操考核 {modelQuizIdx + 1}/{MODEL_QUIZ_BANK.length} · 得分 {modelQuizScore}
                </span>
                <strong style={{ fontSize: 12.5 }}>{MODEL_QUIZ_BANK[modelQuizIdx].promptZh}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  onClick={() => advanceModelQuiz(modelQuizIdx + 1, modelQuizScore)}
                >
                  跳过
                </button>
                <button
                  type="button"
                  className="tcm-close"
                  style={{ width: 24, height: 24 }}
                  onClick={() => {
                    clearModelQuizTimer();
                    setModelQuizIdx(null);
                    setModelQuizFeedback(null);
                  }}
                  aria-label="退出3D指认考"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            <p className="imb-quote" style={{ color: modelQuizFeedback ? (modelQuizFeedback.ok ? '#34d399' : '#fbbf24') : undefined }}>
              {modelQuizFeedback ? modelQuizFeedback.msg : `提示：${MODEL_QUIZ_BANK[modelQuizIdx].hint}`}
            </p>
          </div>
        )}

        {/* Active Sinew / Zang-Fu / Regional Linked Banner */}
        {linkedBanner && (
          <div className="linked-banner glass">
            <span>
              <Sparkles size={13} style={{ display: 'inline', marginRight: 6 }} />
              {linkedBanner}
            </span>
            <button
              type="button"
              className="tcm-close"
              style={{ width: 24, height: 24 }}
              onClick={() => {
                setLinkedIds([]);
                setLinkedBanner('');
                setHighlightPointNames([]);
                setActiveRegionalId('');
              }}
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* 3D Internal Meridian Organ Pathway Banner (属脏络腑 · 灵枢经脉内景循行) */}
        {showInternalMeridian && activeInternalDef && (
          <div className="internal-meridian-banner glass" role="region" aria-label="3D脏腑内景循行">
            <div className="imb-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Sparkles size={13} style={{ color: '#facc15' }} />
                <strong>内景循行 · {activeInternalDef.meridian}</strong>
                <span className="imb-badge belong">{activeInternalDef.primaryOrgan}</span>
                <span className="imb-badge connect">{activeInternalDef.pairedOrgan}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <select
                  className="imb-select"
                  aria-label="切换内景经脉"
                  value={activeInternalMeridianName}
                  onChange={(e) => setActiveMeridian(e.target.value)}
                >
                  {Object.keys(INTERNAL_MERIDIAN_DEFS).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="tcm-close"
                  style={{ width: 24, height: 24 }}
                  onClick={() => setShowInternalMeridian(false)}
                  aria-label="关闭内景循行"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            <p className="imb-quote">《灵枢·经脉》：{activeInternalDef.classicQuote}</p>
          </div>
        )}

        {/* Isolated Part Multi-Color Regional Surface Painting Bar & Interactive Color Legend */}
        {((state.isolate && selectedParts.length > 0) || !!isolatedExtraId) && (
          <>
            <div className="bone-quiz-bar glass">
              {bonePins.length > 0 && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showRegionColors ? 'active' : ''}`}
                  onClick={() => setShowRegionColors((v) => !v)}
                  title="在孤立器官/骨骼表面以不同颜色直接分区着色标记"
                >
                  🎨 局部色块 {showRegionColors ? '开' : '关'}
                </button>
              )}
              {state.isolate && selectedParts.length > 0 && selectedParts[0]?.system === 'skeletal' && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showBoneAttachments ? 'active' : ''}`}
                  onClick={() => setShowBoneAttachments((v) => !v)}
                  title="在孤立骨骼表面贴合显示红色起点 / 蓝色止点附着面"
                >
                  🔴🔵 肌起止面 {showBoneAttachments ? '开' : '关'}
                </button>
              )}
              {bonePins.length > 0 && showRegionColors && !boneQuiz && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showRegionLegend ? 'active' : ''}`}
                  onClick={() => setShowRegionLegend((v) => !v)}
                >
                  色块图例 {showRegionLegend ? '▾' : '▸'}
                </button>
              )}
              {bonePins.length > 0 &&
                (!boneQuiz ? (
                  <button
                    type="button"
                    className="tcm-action-btn"
                    style={{ borderRadius: 999, padding: '5px 14px' }}
                    onClick={() => {
                      setShowRegionColors(true);
                      setActiveRegionIndex(-1);
                      const p = bonePins[Math.floor(Math.random() * bonePins.length)];
                      setBoneQuiz(p?.name || '');
                    }}
                  >
                    🎯 分区测验 ({bonePins.length})
                  </button>
                ) : (
                  <>
                    <span style={{ fontSize: 12.5, fontWeight: 700 }}>请在 3D 彩色分区上点选：【{boneQuiz}】</span>
                    <button
                      type="button"
                      className="tcm-theme-pill active"
                      onClick={() => {
                        setActiveRegionIndex(-1);
                        const p = bonePins[Math.floor(Math.random() * bonePins.length)];
                        setBoneQuiz(p?.name || '');
                      }}
                    >
                      换一题
                    </button>
                    <button
                      type="button"
                      className="tcm-theme-pill"
                      onClick={() => {
                        setBoneQuiz('');
                        setActiveRegionIndex(-1);
                      }}
                    >
                      退出
                    </button>
                  </>
                ))}
            </div>
            {showRegionColors && showRegionLegend && bonePins.length > 0 && !boneQuiz && (
              <div className="region-legend-strip glass" role="list" aria-label="局部多色解剖分区图例">
                {bonePins.map((rg: any, idx: number) => {
                  const hex = `#${Number(rg.color || 0x38bdf8).toString(16).padStart(6, '0')}`;
                  const active = activeRegionIndex === idx;
                  return (
                    <button
                      key={`${rg.name}-${idx}`}
                      type="button"
                      className={`region-chip ${active ? 'active' : ''}`}
                      onClick={() => {
                        if (active) {
                          setActiveRegionIndex(-1);
                          setExtraInfo(null);
                        } else {
                          setActiveRegionIndex(idx);
                          const zhBase =
                            selectedParts[0]?.name
                              ? formatBilingualName(selectedParts[0].name, zhDict).split(' · ')[0]
                              : '当前孤立结构';
                          setExtraInfo({
                            name: rg.name,
                            en: '',
                            regionColor: hex,
                            regionIndex: idx,
                            system: `${zhBase} · 局部色块分区`,
                            desc: rg.desc || '点击模型表面任意色块即可交互高亮查看解剖详解。',
                            clinical: '支持直接点击 3D 表面彩色区域或图例色块联动高亮。',
                          });
                        }
                      }}
                      title={rg.desc}
                    >
                      <span className="region-swatch" style={{ background: hex }} />
                      <span>{rg.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* 3D Two-Point Free Distance Caliper HUD Bar */}
        {caliperMode && (
          <div className="caliper-hud-bar glass" role="status" aria-label="3D自由测距尺">
            <Crosshair size={14} style={{ color: '#38bdf8' }} />
            {caliperInfo.count === 0 && <span>3D 自由测距 · 请在 3D 人体表面点击第 1 个测量点</span>}
            {caliperInfo.count === 1 && (
              <span>
                起点【{caliperInfo.fromLabel}】已锁定 · 请点击第 2 个测量点
              </span>
            )}
            {caliperInfo.count === 2 && (
              <span>
                {caliperInfo.fromLabel} ↔ {caliperInfo.toLabel}：
                <strong>
                  {caliperInfo.distMm.toFixed(1)} mm ({caliperInfo.distCun.toFixed(2)} 寸)
                </strong>
              </span>
            )}
            {caliperInfo.count > 0 && (
              <button
                type="button"
                className="tcm-theme-pill"
                onClick={() => setCaliperClearSeq((c) => c + 1)}
              >
                重测
              </button>
            )}
            <button
              type="button"
              className="tcm-close"
              style={{ width: 24, height: 24 }}
              onClick={() => setCaliperMode(false)}
              aria-label="退出3D测距"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* 3D Custom Spatial Text Pin Mode HUD Bar */}
        {pinMode && (
          <div className="caliper-hud-bar glass" role="status" aria-label="3D空间文本标注">
            <MapPin size={14} style={{ color: '#f43f5e' }} />
            <span>
              3D 空间图钉模式 · 点击人体表面任意位置放置随模型旋转的离线标注（当前 {customPins.length} 枚）
            </span>
            <button
              type="button"
              className="tcm-close"
              style={{ width: 24, height: 24 }}
              onClick={() => {
                setPinMode(false);
                setPendingPin(null);
              }}
              aria-label="退出3D图钉模式"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Flashcard Saved Toast */}
      {flashToast && (
        <div className="flash-toast glass" role="status">
          <BookmarkPlus size={13} /> {flashToast}
        </div>
      )}

      {/* 3D Acupuncture Needle Depth & Anatomical Danger Radar Panel */}
      {needleXray && focusPoint3D && (
        <aside className="needle-radar-card glass" aria-label="3D 进针解剖层次与高危雷达">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div className="tcm-eyebrow">3D 实时进针解剖层次模拟器</div>
              <strong style={{ fontSize: 15 }}>
                {focusPoint3D.name} {focusPoint3D.code ? `(${focusPoint3D.code})` : ''} · {needleDepthMm}mm ({(needleDepthMm / 25).toFixed(2)}寸)
              </strong>
            </div>
            <button type="button" className="tcm-close" style={{ width: 28, height: 28 }} onClick={() => setNeedleXray(false)}>
              <X size={15} />
            </button>
          </div>

          <div className="tcm-chip-row" style={{ marginTop: 8 }}>
            {(
              [
                ['perp', '直刺 (90°)'],
                ['oblique', '斜刺 (45°)'],
                ['flat', '平刺 (15°)'],
              ] as const
            ).map(([k, lbl]) => (
              <button key={k} type="button" className={needleAngle === k ? 'active' : ''} onClick={() => setNeedleAngle(k)}>
                {lbl}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
              <span>进针深度推演 (5–65 mm)</span>
              <span style={{ color: 'var(--accent-hex)', fontWeight: 700 }}>{needleDepthMm} mm</span>
            </div>
            <Slider
              min={5}
              max={65}
              step={1}
              value={[needleDepthMm]}
              onValueChange={(v) => setNeedleDepthMm(Array.isArray(v) ? v[0] : v)}
            />
          </div>

          {needleReport && (
            <>
              <div className={`needle-alert needle-${needleReport.maxRisk}`}>
                {needleReport.warningBanner}
              </div>
              <div className="needle-layers-list">
                {needleReport.layers.map((ly, i) => (
                  <div key={i} className={`needle-layer-row risk-${ly.risk}`}>
                    <div>
                      <strong>{ly.nameZh}</strong>
                      {ly.riskNote && <div style={{ fontSize: 10.5, opacity: 0.85 }}>{ly.riskNote}</div>}
                    </div>
                    <span className="needle-mm">
                      {ly.depthStartMm}–{ly.depthEndMm}mm
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </aside>
      )}

      {/* 3D Custom Spatial Pin Editor / Viewer Popover */}
      {(pendingPin || activePin) && (
        <aside className="pin-popover glass" role="dialog" aria-label="3D空间图钉标注编辑">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} style={{ color: pinDraftColor }} />
              <strong style={{ fontSize: 13 }}>{pendingPin ? '新增 3D 空间标注图钉' : '编辑 3D 空间标注'}</strong>
            </div>
            <button
              type="button"
              className="tcm-close"
              style={{ width: 24, height: 24 }}
              onClick={() => {
                setPendingPin(null);
                setActivePin(null);
              }}
              aria-label="关闭标注框"
            >
              <X size={13} />
            </button>
          </div>
          <input
            className="pin-input"
            value={pinDraftTitle}
            onChange={(e) => setPinDraftTitle(e.target.value)}
            placeholder="标注标题（如：梨状肌压痛点 / 颈动脉窦）..."
          />
          <textarea
            className="pin-textarea"
            rows={2}
            value={pinDraftNote}
            onChange={(e) => setPinDraftNote(e.target.value)}
            placeholder="临床笔记、进针警示或解剖关系备注（100%本地保存）..."
          />
          <div className="pin-color-row">
            <span style={{ fontSize: 11, opacity: 0.78 }}>图钉色标：</span>
            {PIN_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                className={`pin-color-dot ${pinDraftColor === col ? 'active' : ''}`}
                style={{ background: col }}
                onClick={() => setPinDraftColor(col)}
                aria-label={`选择颜色 ${col}`}
              />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 10 }}>
            {activePin ? (
              <button
                type="button"
                className="tcm-theme-pill"
                style={{ color: '#f43f5e' }}
                onClick={() => {
                  setCustomPins(deleteSpatialPin(activePin.id, sex));
                  setActivePin(null);
                }}
              >
                <Trash2 size={12} /> 删除
              </button>
            ) : (
              <span style={{ fontSize: 10.5, opacity: 0.65, whiteSpace: 'nowrap' }}>本地离线锚定</span>
            )}
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="tcm-theme-pill"
                onClick={() => {
                  setPendingPin(null);
                  setActivePin(null);
                }}
              >
                取消
              </button>
              <button
                type="button"
                className="tcm-action-btn"
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => {
                  const title = pinDraftTitle.trim() || '解剖标注';
                  if (pendingPin) {
                    setCustomPins(
                      addSpatialPin({
                        sex,
                        pos: pendingPin.pos,
                        normal: pendingPin.normal,
                        title,
                        note: pinDraftNote.trim(),
                        color: pinDraftColor,
                      })
                    );
                    setPendingPin(null);
                  } else if (activePin) {
                    setCustomPins(
                      updateSpatialPin(
                        activePin.id,
                        { title, note: pinDraftNote.trim(), color: pinDraftColor },
                        sex
                      )
                    );
                    setActivePin(null);
                  }
                }}
              >
                {pendingPin ? '固定到 3D 模型' : '保存修改'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Right Floating Pro Camera + Clipping + B-Cun + 3D Caliper + 3D Spatial Pin + Undo Controls */}
      <nav className="view-controls glass" aria-label={t('cameraControls')}>
        {(['three-quarter', 'front', 'side', 'back'] as View[]).map((v, i) => (
          <Button
            variant="ghost"
            key={v}
            className={state.view === v ? 'active' : ''}
            aria-pressed={state.view === v}
            disabled={state.explode > 0.8 && v !== 'front'}
            onClick={() => setState((s) => ({ ...s, view: v, reset: s.reset + 1, rotate: false }))}
            title={t((['viewThreeQuarter', 'viewFront', 'viewSide', 'viewBack'] as const)[i])}
          >
            <span>{['¾', '正', '侧', '背'][i]}</span>
          </Button>
        ))}
        <i />
        <Button
          variant="ghost"
          className={panel === 'clip' || clippingActiveCount > 0 ? 'active' : ''}
          onClick={() => openPanel('clip')}
          title="真·3D四平面实时剖切与斜切"
        >
          <Scissors size={16} />
        </Button>
        <Button
          variant="ghost"
          className={showBCun ? 'active' : ''}
          onClick={() => setShowBCun((v) => !v)}
          title="3D骨度分寸同身寸标尺"
        >
          <Ruler size={16} />
        </Button>
        <Button
          variant="ghost"
          className={caliperMode ? 'active' : ''}
          onClick={() => {
            const next = !caliperMode;
            setCaliperMode(next);
            if (next) {
              setPinMode(false);
              setPendingPin(null);
              setCaliperInfo({ count: 0, distMm: 0, distCun: 0, fromLabel: '', toLabel: '' });
            }
          }}
          title="3D两点自由测距尺 (mm / 同身寸)"
        >
          <Crosshair size={16} />
        </Button>
        <Button
          variant="ghost"
          className={pinMode ? 'active' : ''}
          onClick={() => {
            const next = !pinMode;
            setPinMode(next);
            if (next) {
              setCaliperMode(false);
            } else {
              setPendingPin(null);
            }
          }}
          title="3D空间文本图钉标注（随模型旋转）"
        >
          <MapPin size={16} />
        </Button>
        <Button
          variant="ghost"
          disabled={!undoStack.length}
          onClick={handleUndo}
          title="撤销上一步解剖操作"
        >
          <Undo2 size={16} />
        </Button>
        <Button
          variant="ghost"
          disabled={!redoStack.length}
          onClick={handleRedo}
          title="重做"
        >
          <Redo2 size={16} />
        </Button>
        <Button
          variant="ghost"
          disabled={state.explode >= 0.4}
          className={state.rotate ? 'active' : ''}
          onClick={() => setState((s) => ({ ...s, rotate: !s.rotate }))}
          title={t('autoRotate')}
        >
          {state.rotate ? <Pause size={16} /> : <RotateCw size={16} />}
        </Button>
        <Button variant="ghost" onClick={reset} title={t('reset')}>
          <RotateCcw size={16} />
        </Button>
      </nav>

      {/* Single Unified Floating Card for Multi-Color Part Regions / Z-Anatomy Structures */}
      {extraInfo && (
        <div className="extra-landmark-card glass">
          <button
            type="button"
            className="tcm-close"
            onClick={() => {
              if (isolatedExtraId && isolatedExtraId === extraInfo.id) setIsolatedExtraId('');
              setFocusExtraId('');
              setActiveRegionIndex(-1);
              setExtraInfo(null);
            }}
            style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28 }}
          >
            <X size={15} />
          </button>
          <div className="tcm-eyebrow">{extraInfo.system}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 700, marginTop: 2, paddingRight: 30 }}>
            {extraInfo.regionColor && (
              <span
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: 4,
                  background: extraInfo.regionColor,
                  boxShadow: `0 0 10px ${extraInfo.regionColor}`,
                  border: '1.5px solid rgba(255,255,255,0.75)',
                  flexShrink: 0,
                }}
              />
            )}
            <span>{extraInfo.name}</span>
          </div>
          {extraInfo.en && <div style={{ fontSize: 11.5, color: 'var(--accent-hex)', marginTop: 2 }}>{extraInfo.en}</div>}
          <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.5, opacity: 0.92 }}>{extraInfo.desc}</div>
          {extraInfo.clinical && (
            <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(148,163,184,0.22)', fontSize: 12, color: 'var(--accent-text)' }}>
              临床与中医关联：{extraInfo.clinical}
            </div>
          )}
          {extraMuscleClinical && (
            <div style={{ marginTop: 8, padding: '7px 9px', borderRadius: 9, background: 'rgba(16,185,129,0.09)', border: '1px solid rgba(16,185,129,0.25)', fontSize: 11.5, lineHeight: 1.46 }}>
              <div><b>起止点：</b>{extraMuscleClinical.origin} → {extraMuscleClinical.insertion}</div>
              <div><b>神经 / 血供：</b>{extraMuscleClinical.innervation} ｜ {extraMuscleClinical.bloodSupply}</div>
              <div><b>功能与经筋：</b>{extraMuscleClinical.action}（{extraMuscleClinical.meridianSinew}）</div>
            </div>
          )}
          {extraInfo.canIsolate && extraInfo.id && (
            <div className="extra-action-row">
              <button
                type="button"
                className={`sel-btn ${isolatedExtraId === extraInfo.id ? 'primary' : ''}`}
                onClick={() => {
                  const id = extraInfo.id!;
                  if (isolatedExtraId === id) {
                    setIsolatedExtraId('');
                  } else {
                    setState((s) => ({ ...s, isolate: false, selected: [], explode: 0 }));
                    setDetails(false);
                    setIsolatedExtraId(id);
                  }
                }}
              >
                <Focus size={13} /> {isolatedExtraId === extraInfo.id ? '退出孤立' : '孤立独看'}
              </button>
              <button
                type="button"
                className={`sel-btn ${fadedExtraIds.includes(extraInfo.id) ? 'primary' : ''}`}
                onClick={() => {
                  const id = extraInfo.id!;
                  setFadedExtraIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
                }}
              >
                <Eye size={13} /> 淡化
              </button>
              <button
                type="button"
                className="sel-btn"
                onClick={() => {
                  const id = extraInfo.id!;
                  if (isolatedExtraId === id) setIsolatedExtraId('');
                  setHiddenExtraIds((prev) => Array.from(new Set([...prev, id])));
                  setExtraInfo(null);
                }}
              >
                <EyeOff size={13} /> 隐藏
              </button>
              <button
                type="button"
                className="sel-btn"
                onClick={() => speakTerm(extraInfo.name.split(' · ')[0], 'zh-CN')}
              >
                <Volume2 size={13} /> 朗读
              </button>
              <button
                type="button"
                className="sel-btn accent"
                onClick={() => {
                  addFlashcard({
                    category: 'anatomy',
                    front: `${extraInfo.name}${extraInfo.en ? ` (${extraInfo.en})` : ''} 的解剖定位与临床要点？`,
                    back: [extraInfo.desc, extraInfo.clinical].filter(Boolean).join('\n'),
                    hint: extraInfo.system,
                  });
                  notifyFlashSaved(`已加入闪卡：${extraInfo.name}`);
                }}
              >
                <BookmarkPlus size={13} /> +闪卡
              </button>
            </div>
          )}
        </div>
      )}

      {/* Complete-Anatomy-Style Context Action Pill when a structure is selected */}
      {selectedParts.length > 0 && !details && (
        <div className="selection-action-bar glass">
          <div className="sel-bar-title">
            <span className="system-dot" style={{ background: system?.color || 'var(--accent-hex)' }} />
            <strong>{chosen ? formatBilingualName(chosen.name, zhDict).split(' · ')[0] : '已选结构'}</strong>
            {state.selected.length > 1 && <span className="sel-count">×{state.selected.length}</span>}
          </div>
          <div className="sel-bar-actions">
            <button
              type="button"
              className={`sel-btn ${state.isolate ? 'primary' : ''}`}
              onClick={() => setState((s) => ({ ...s, isolate: !s.isolate, explode: 0 }))}
            >
              <Focus size={14} /> {state.isolate ? '退出孤立' : '孤立'}
            </button>
            <button
              type="button"
              className={`sel-btn ${state.selected.every((id) => fadedIds.includes(id)) ? 'primary' : ''}`}
              onClick={fadeSelected}
            >
              <Eye size={14} /> 淡化
            </button>
            <button type="button" className="sel-btn" onClick={hideSelected}>
              <EyeOff size={14} /> 隐藏
            </button>
            <button type="button" className="sel-btn" onClick={hideSelectedSystem}>
              隐同类
            </button>
            <button
              type="button"
              className={`sel-btn ${multiSelect ? 'primary' : ''}`}
              onClick={() => setMultiSelect((v) => !v)}
            >
              <CheckSquare size={14} /> 多选
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => chosen && speakTerm(formatBilingualName(chosen.name, zhDict).split(' · ')[0], 'zh-CN')}
            >
              <Volume2 size={14} /> 朗读
            </button>
            {zangFuLink && (
              <button type="button" className="sel-btn accent" onClick={triggerZangFuFusion}>
                <Sparkles size={14} /> 藏象联动
              </button>
            )}
            <button type="button" className="sel-btn primary" onClick={() => setDetails(true)}>
              详情 <ChevronRight size={14} />
            </button>
            <button
              type="button"
              className="sel-btn"
              onClick={() => {
                setState((s) => ({ ...s, selected: [], isolate: false }));
                setChosen(null);
              }}
              aria-label="取消选中"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Scene Caption — shown only when isolating or exploding to keep idle 3D figure unobstructed */}
      {((isolatedExtraId && extraInfo) || state.isolate || state.explode > 0.05) && (
        <div className="scene-caption glass">
          <span className="caption-line" />
          <span>
            {isolatedExtraId && extraInfo
              ? `孤立精查 · ${extraInfo.name}`
              : state.isolate
                ? chosen
                  ? formatBilingualName(chosen.name, zhDict)
                  : t('selectedStructure')
                : state.explode > 0.95
                  ? t('inventory')
                  : t('separated')}
          </span>
          <span className="caption-line" />
        </div>
      )}

      {/* Bottom Dock */}
      <div className="bottom-dock glass">
        <Button variant="ghost" className="mobile-only dock-layers" onClick={() => openPanel('layers')} aria-label="打开系统图层">
          <Layers3 size={19} />
          <span>{t('systems')}</span>
        </Button>
        <Button
          variant="ghost"
          className="tcm-dock-btn"
          onClick={() => window.dispatchEvent(new CustomEvent('r2-open-tcm'))}
        >
          <Sparkles size={15} />
          <span>经络穴位</span>
        </Button>
        <div className="explode-control">
          <div className="explode-label">
            <label id="explode-label">{t('explode')}</label>
            <output>
              {Math.round(state.explode * 100)}
              <span>%</span>
            </output>
          </div>
          <Slider
            aria-labelledby="explode-label"
            min={0}
            max={100}
            step={1}
            value={[state.explode * 100]}
            onValueChange={(v) =>
              setState((s) => ({
                ...s,
                explode: (Array.isArray(v) ? v[0] : v) / 100,
                view: (Array.isArray(v) ? v[0] : v) > 80 ? 'front' : s.view,
                rotate: false,
              }))
            }
          />
          <div className="slider-endpoints">
            <span>{t('assembled')}</span>
            <span>{t('everyPiece')}</span>
          </div>
        </div>
        <Button variant="ghost" className="dock-reset" onClick={reset} aria-label={t('assembleReset')}>
          <RotateCcw size={17} />
          <span>{t('reset')}</span>
        </Button>
      </div>

      <footer className="studio-footer">
        <span>
          {state.explode > 0.8 ? t('dragToPan') : t('dragToOrbit')} <b>·</b> {t('pinchToZoom')} <b>·</b>{' '}
          {t('tapToInspect')}
        </span>
        <Button
          variant="ghost"
          onClick={() => {
            setDetails(false);
            setPanel(null);
            setAbout(true);
          }}
        >
          {t('sourceCredits')} <ArrowUpRight size={12} />
        </Button>
      </footer>

      {/* Loading & Error */}
      {progress < 100 && !error && (
        <div className="loading glass" role="status">
          <Activity size={18} />
          <div>
            <strong>{t('preparing')}</strong>
            <span>
              {progress}% · {t('loadingBody')} 标准人体 {t('reference')}
            </span>
            <div className="loading-track">
              <i style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      )}
      {error && (
        <div className="loading glass error" role="alert">
          <p>{error}</p>
          <Button variant="ghost" onClick={() => location.reload()}>
            {t('reloadViewer')}
          </Button>
        </div>
      )}

      {/* Detail Sheet (with Offline Books Illustrations + Zang-Fu Fusion + TTS) */}
      <Sheet open={details && selectedParts.length > 0} modal={false} disablePointerDismissal onOpenChange={setDetails}>
        <SheetContent initialFocus={detailTitle} className={`detail-sheet glass ${state.isolate ? 'is-isolated' : ''}`} showCloseButton={true}>
          <div className="detail-header">
            <div className="detail-accent" style={{ background: system?.color }} />
            <div className="eyebrow">{system ? systemName(system.id, language) : t('anatomy')}</div>
            <SheetTitle ref={detailTitle} tabIndex={-1} className="structure-title">
              {chosen ? formatBilingualName(chosen.name, zhDict) : ''}
            </SheetTitle>
            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="tcm-theme-pill"
                onClick={() => chosen && speakTerm(formatBilingualName(chosen.name, zhDict).split(' · ')[0], 'zh-CN')}
              >
                <Volume2 size={12} /> 中文朗读
              </button>
              <button
                type="button"
                className="tcm-theme-pill"
                onClick={() => chosen && speakTerm(chosen.name, 'en-US')}
              >
                <Volume2 size={12} /> English
              </button>
              <button
                type="button"
                className="tcm-theme-pill active"
                onClick={() => {
                  if (!chosen || !selected) return;
                  const titleZh = formatBilingualName(chosen.name, zhDict);
                  const backBody = muscleClinical
                    ? `起点：${muscleClinical.origin}\n止点：${muscleClinical.insertion}\n神经：${muscleClinical.innervation}\n功能：${muscleClinical.action}\n要点：${muscleClinical.clinicalPearl}`
                    : zangFuLink
                      ? `藏象：${zangFuLink.organZh}（${zangFuLink.element}）· 表里经：${zangFuLink.pairedMeridian}\n背俞：${zangFuLink.backShu} ｜ 腹募：${zangFuLink.frontMu} ｜ 原穴：${zangFuLink.yuanPoint}\n节段：${zangFuLink.spinalSegment}`
                      : getChineseAnatomyExplanation(chosen.name, selected.system);
                  addFlashcard({
                    category: muscleClinical ? 'muscle' : 'anatomy',
                    front: `${titleZh} 的核心解剖要点与临床意义？`,
                    back: backBody,
                    hint: system ? systemName(system.id, language) : '解剖结构',
                  });
                  notifyFlashSaved(`已加入闪卡：${titleZh.split(' · ')[0]}`);
                }}
              >
                <BookmarkPlus size={12} /> +闪卡
              </button>
            </div>
          </div>

          <div className="detail-scroll" key={`${chosen?.id}-${state.isolate}`}>
            <SheetDescription className="structure-description" style={{ whiteSpace: 'pre-line' }}>
              {chosen && selected ? getChineseAnatomyExplanation(chosen.name, selected.system) : ''}
            </SheetDescription>

            {/* Structured Clinical Myology Card: Origin / Insertion / Innervation / Blood Supply / Trigger Points */}
            {muscleClinical && (
              <div className="muscle-clinical-card">
                <div className="tcm-eyebrow">临床肌学档案 · 起止点 / 神经支配 / 血供 / 激痛点</div>
                <strong style={{ fontSize: 13.5 }}>
                  {muscleClinical.zh} · {muscleClinical.region}
                </strong>
                <div className="mc-grid">
                  <div>
                    <span>起点</span>
                    <p>{muscleClinical.origin}</p>
                  </div>
                  <div>
                    <span>止点</span>
                    <p>{muscleClinical.insertion}</p>
                  </div>
                  <div>
                    <span>功能</span>
                    <p>{muscleClinical.action}</p>
                  </div>
                  <div>
                    <span>神经支配</span>
                    <p>{muscleClinical.innervation}</p>
                  </div>
                  <div>
                    <span>动脉血供</span>
                    <p>{muscleClinical.bloodSupply}</p>
                  </div>
                  <div>
                    <span>中医经筋</span>
                    <p>{muscleClinical.meridianSinew}</p>
                  </div>
                </div>
                <div className="mc-trigger">
                  <b>激痛点 / 牵涉痛：</b>
                  {muscleClinical.triggerPoints}
                </div>
                <div className="mc-pearl">
                  <b>临床要点：</b>
                  {muscleClinical.clinicalPearl}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  <button
                    type="button"
                    className="tcm-action-btn"
                    onClick={() => {
                      setHighlightPointNames(muscleClinical.acupoints);
                      setShowPoints3D(true);
                      setLinkedBanner(`肌肉-穴位联动：${muscleClinical.zh} → ${muscleClinical.acupoints.join('、')}`);
                      setDetails(false);
                    }}
                  >
                    <Sparkles size={12} /> 3D 点亮本肌穴位 ({muscleClinical.acupoints.join('·')})
                  </button>
                  {(() => {
                    const matchedNerve = extraCatalog.find(
                      (it) =>
                        it.sysKey === 'nerves' &&
                        muscleClinical.nerveKeywords.some((kw) =>
                          String(it.en || it.name || '').toLowerCase().includes(kw.toLowerCase())
                        )
                    );
                    if (!matchedNerve) return null;
                    return (
                      <button
                        type="button"
                        className="tcm-theme-pill active"
                        onClick={() => {
                          setIsolatedExtraId('');
                          setState((s) => ({
                            ...s,
                            isolate: false,
                            visible: Array.from(new Set([...s.visible, 'nervous'])) as SystemId[],
                          }));
                          setFocusExtraId(matchedNerve.id);
                          setDetails(false);
                        }}
                      >
                        ⚡ 3D 定位支配神经
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Zang-Fu TCM Correspondence Card inside Organ Detail */}
            {zangFuLink && (
              <div className="zangfu-inline-card">
                <div className="tcm-eyebrow">中医藏象 · 经络与脊神经节段融合</div>
                <strong style={{ fontSize: 13.5 }}>{zangFuLink.organZh} · {zangFuLink.element}</strong>
                <p style={{ margin: '4px 0', fontSize: 12, lineHeight: 1.48 }}>
                  表里经：{zangFuLink.pairedMeridian} ｜ 背俞：{zangFuLink.backShu} ｜ 腹募：{zangFuLink.frontMu} ｜ 原穴：{zangFuLink.yuanPoint}
                </p>
                <p style={{ margin: '4px 0', fontSize: 11.5, opacity: 0.85 }}>脊神经节段：{zangFuLink.spinalSegment}</p>
                <p style={{ margin: '4px 0 8px', fontSize: 12, lineHeight: 1.48 }}>{zangFuLink.tcmTheory}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button type="button" className="tcm-action-btn" onClick={triggerZangFuFusion}>
                    <Sparkles size={13} /> 3D 联动高亮本经与俞募原合穴
                  </button>
                  {INTERNAL_MERIDIAN_DEFS[zangFuLink.meridian] && (
                    <button
                      type="button"
                      className="tcm-theme-pill active"
                      onClick={() => {
                        setActiveMeridian(zangFuLink.meridian);
                        setShowInternalMeridian(true);
                        setDetails(false);
                      }}
                    >
                      ✨ 3D 内景属脏络腑
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Offline Book Illustrations Matching This Structure */}
            {chosen && (
              <Suspense fallback={null}>
                <RelatedPlatesStrip
                  structureName={chosen.name}
                  onSelectMeridian={(m) => {
                    setShowPoints3D(true);
                    setActiveMeridian(m);
                    setDetails(false);
                  }}
                />
              </Suspense>
            )}

            <div className="structure-meta" style={{ marginTop: 12 }}>
              {tooth && (
                <span>
                  {t('fdiNotation')}
                  <strong>{tooth.fdi}</strong>
                </span>
              )}
              <span>
                {t('atlasReference')}
                <strong>{chosen?.id}</strong>
              </span>
              <span>
                {t('selectedPieces')}
                <strong>{state.selected.length.toLocaleString('en')}</strong>
              </span>
            </div>
          </div>

          <div className="detail-actions">
            <Button variant="ghost" onClick={fadeSelected}>
              <Eye size={15} /> 淡化
            </Button>
            <Button variant="ghost" onClick={hideSelected}>
              <EyeOff size={15} /> 隐藏
            </Button>
            <Button
              className={`primary-action ${state.isolate ? 'active' : ''}`}
              onClick={() => setState((s) => ({ ...s, isolate: !s.isolate, explode: 0 }))}
            >
              <Focus size={16} />
              {state.isolate ? t('showSurrounding') : t('isolate')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* About & Offline License Credits */}
      <Sheet open={about} onOpenChange={setAbout}>
        <SheetContent className="about-sheet glass">
          <div className="eyebrow">{t('sourceScope')}</div>
          <SheetTitle className="structure-title">{t('aboutTitle')}</SheetTitle>
          <SheetDescription>
            {t('aboutIntro')} 标准人体 {t('aboutIntroFrom')} {source.dataset}。
          </SheetDescription>
          <div className="about-copy">
            <p>{t('shared')}</p>
            <p>{t('caveat')}</p>
            <h3>{t('sourceHeading')}</h3>
            <p>
              • BodyParts3D 4.0 高精度标准三维人体模型 (2,238 个独立解剖网格，CC BY 4.0)
              <br />• Z-Anatomy 1,048 项真实三维精细网格（507 韧带、238 周围神经/脊髓/膈神经与 12 对脑神经、154 淋巴结与胸导管/乳糜池、内耳/甲状腺/咀嚼肌/腹直肌/背阔肌/腰方肌/腮腺/扁桃体/胸膜/大网膜/脑脊膜/甲板/深筋膜）(CC BY-SA 4.0)
              <br />• 24 张横/矢/冠三平面正常人体高分辨真实 CT 热点图谱 — Mikael Häggström MD (CC0 Public Domain)
              <br />• 《格氏解剖学》Gray&apos;s Anatomy 20th Ed. (1918, Public Domain)
              <br />• 清代《古今图书集成·博物汇编·艺术典·医部汇考》(1726, Public Domain)
              <br />• 《黄帝内经·灵枢》（含十二正经脏腑内景属脏络腑循行）《针灸大成》及国家标准 GB/T 12346-2021 / GB/T 40997-2021
            </p>
          </div>
        </SheetContent>
      </Sheet>

      {/* 3D Freehand Annotation & PNG Export Overlay (lazy-loaded on demand) */}
      {drawActive && (
        <Suspense fallback={null}>
          <DrawAnnotationOverlay active={drawActive} onClose={() => setDrawActive(false)} />
        </Suspense>
      )}

      {/* 7-Tab Flagship TCM & Offline Books Workbench */}
      <TcmOverlay
        showPoints3D={showPoints3D}
        onTogglePoints3D={setShowPoints3D}
        showInternalMeridian={showInternalMeridian}
        onToggleInternalMeridian={(v) => {
          setShowInternalMeridian(v);
          if (v && (activeMeridian === '全部' || activeMeridian === '经外奇穴')) {
            setActiveMeridian('手太阴肺经');
          }
        }}
        onPointsLoaded={setPoints3D}
        activeMeridian3D={activeMeridian}
        onSelectMeridian3D={(m) => {
          setActiveMeridian(m);
          setShowPoints3D(true);
        }}
        specialPointFilter={specialPointFilter}
        onSelectSpecialFilter={(tag) => {
          setSpecialPointFilter(tag);
          setShowPoints3D(true);
        }}
        onHighlightPointNames={(names) => {
          setHighlightPointNames(names);
          if (names.length) setShowPoints3D(true);
        }}
        onHighlightSinewKeywords={handleHighlightSinew}
        onFocusPoint3D={(pt) => {
          setFocusPoint3D(pt);
          setTappedPoint3D(pt);
          setActiveMeridian(pt.meridian);
          if (pt.angle) setNeedleAngle(pt.angle);
          setShowPoints3D(true);
        }}
        tappedPoint3D={tappedPoint3D}
        onClearTappedPoint3D={() => setTappedPoint3D(null)}
        needleXray={needleXray}
        onToggleNeedleXray={(v) => {
          setNeedleXray(v);
          if (v) setShowPoints3D(true);
        }}
        showLigaments={showLigaments}
        onToggleLigaments={setShowLigaments}
        showBCun={showBCun}
        onToggleBCun={setShowBCun}
        surfaceTheme={surfaceTheme}
        onChangeSurfaceTheme={setSurfaceTheme}
        sex={sex}
        axialValue={clipping.axial.value}
        axialEnabled={clipping.axial.enabled}
        sagittalValue={clipping.sagittal.value}
        sagittalEnabled={clipping.sagittal.enabled}
        coronalValue={clipping.coronal.value}
        coronalEnabled={clipping.coronal.enabled}
        onJumpAxial={(normY) =>
          setClipping((prev) => ({ ...prev, axial: { ...prev.axial, enabled: true, value: normY } }))
        }
        onJumpPlane={handleJumpPlane}
        onFocusOrganQuery={handleFocusOrganQuery}
        flashRefresh={flashRefresh}
        onFlashUpdated={() => setFlashRefresh((n) => n + 1)}
        onSaveCurrentBookmark={(title, note) => {
          saveBookmark({
            id: `bm_${Date.now()}`,
            title,
            createdAt: Date.now(),
            sex: 'male',
            visible: state.visible,
            hiddenIds,
            fadedIds,
            selected: state.selected,
            note,
            peelLevel,
            showLigaments,
            showPoints3D,
            showBCun,
            activeMeridian,
            isolatedExtraId,
            hiddenExtraIds,
            fadedExtraIds,
            clipping: {
              axial: { ...clipping.axial },
              sagittal: { ...clipping.sagittal },
              coronal: { ...clipping.coronal },
              oblique: clipping.oblique ? { ...clipping.oblique } : undefined,
            },
          });
        }}
        onApplyBookmark={(bm: StudyBookmark) => {
          applyBookmarkNow(bm);
        }}
      />
    </main>
  );
}
