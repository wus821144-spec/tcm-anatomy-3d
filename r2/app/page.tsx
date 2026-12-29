import { flushSync } from 'react-dom';
import { registerAtlasTools } from './agent-tools';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookMarked,
  CheckSquare,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  GraduationCap,
  Info,
  Layers3,
  Moon,
  Pause,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Scissors,
  Search,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import AnatomyScene, { type ClippingConfig } from './scene';
import type { CaliperMeasurement } from './r2-scene-core';
import {
  EDITIONS,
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
import { femaleStudySteps } from './study-female';
import { readProgress, saveProgress } from './study-progress';
import { TcmOverlay, type Point3D } from './tcm-panel';
import { loadBilingualDict, formatBilingualName, matchesBilingualQuery, type BilingualMap } from './bilingual-dict';
import { getChineseAnatomyExplanation } from './r2-bone-landmarks';
import { RelatedPlatesStrip } from './books-library';
import { DrawAnnotationOverlay } from './draw-overlay';
import { lookupMuscleClinical } from './muscle-clinical-db';
import { AxialSliceSyncCard } from './slice-sync-viewer';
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

const DEFAULT_CLIPPING: ClippingConfig = {
  axial: { enabled: false, value: 0.55, flip: false },
  sagittal: { enabled: false, value: 0.5, flip: false },
  coronal: { enabled: false, value: 0.5, flip: false },
};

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
  const [entry] = useState(() => new URLSearchParams(location.search));
  const [sex, setSex] = useState<Sex>(entry.get('body') === 'female' ? 'female' : 'male');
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

  // Pro 2.5 Anatomical Dissection & Rendering State
  const [surfaceTheme, setSurfaceTheme] = useState<SurfaceTheme>(() => loadSavedSurfaceTheme());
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
  const pendingBookmarkRef = useRef<StudyBookmark | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // TCM, Z-Anatomy, Bone Landmarks & Acupuncture Simulator State
  const [zhDict, setZhDict] = useState<BilingualMap>({});
  const [points3D, setPoints3D] = useState<Point3D[]>([]);
  const [showPoints3D, setShowPoints3D] = useState(false);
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
  } | null>(null);
  const [extraCatalog, setExtraCatalog] = useState<any[]>([]);
  const [focusExtraId, setFocusExtraId] = useState('');
  const [bonePins, setBonePins] = useState<any[]>([]);
  const [boneQuiz, setBoneQuiz] = useState<string>('');
  const pinsRef = useRef<any[]>([]);

  // Study Tours & Quiz State
  const [studyView, setStudyView] = useState<'list' | 'tour' | 'quiz'>('list');
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [tourStep, setTourStep] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const source = edition_(sex, language);
  const tooth = chosen ? toothBySourceName(chosen.name) : undefined;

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
    setClipping(bm.clipping ? { ...bm.clipping } : DEFAULT_CLIPPING);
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
    setUndoStack([]);
    setRedoStack([]);
    setStudyView('list');
    setActiveTour(null);
    setTourStep(0);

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
  const counts = useMemo(
    () => Object.fromEntries(SYSTEMS.map((s) => [s.id, atlas?.parts.filter((p) => p.system === s.id).length ?? 0])),
    [atlas]
  );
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

  const visibleCount = useMemo(() => {
    if (!atlas) return 0;
    const hSet = new Set(hiddenIds);
    return atlas.parts.filter((p) =>
      state.isolate
        ? state.selected.includes(p.id)
        : !hSet.has(p.id) && (state.visible.includes(p.system) || state.selected.includes(p.id))
    ).length;
  }, [atlas, state.isolate, state.selected, state.visible, hiddenIds]);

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
    return extraCatalog
      .filter((it) => [it.name, it.en, it.desc].some((v) => String(v || '').toLowerCase().includes(q)))
      .slice(0, 15);
  }, [query, extraCatalog]);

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
    setClipping(DEFAULT_CLIPPING);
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
  const femaleStep = (tour: Tour, index: number) => (sex === 'female' ? femaleStudySteps[tour.id]?.[index] : undefined);
  const stepFor = (tour: Tour, index: number) => femaleStep(tour, index) ?? tour.steps[index];
  const tours = useMemo(
    () => (sex === 'female' ? TOURS : TOURS.map((tour) => ({ ...tour, steps: tour.steps.filter((st) => !st.femaleOnly) }))),
    [sex]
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
    (clipping.axial.enabled ? 1 : 0) + (clipping.sagittal.enabled ? 1 : 0) + (clipping.coronal.enabled ? 1 : 0);

  return (
    <main className="studio">
      {atlas && (
        <AnatomyScene
          atlas={atlas}
          state={{
            ...state,
            inspectorOpen: (details && selectedParts.length > 0) || panel === 'study',
            surfaceTheme,
            hiddenIds,
            fadedIds,
            isolatedExtraId,
            hiddenExtraIds,
            fadedExtraIds,
            linkedIds,
            peelLevel,
            clipping,
            showPoints3D,
            showLigaments,
            showBCun,
            caliperMode,
            caliperClearSeq,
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
            focusExtraId,
            onAcupointTap: (pt: Point3D) => {
              setTappedPoint3D(pt);
              setFocusPoint3D(pt);
              if (pt.angle) setNeedleAngle(pt.angle);
            },
            onBonePinsLoaded: (pins: any[]) => setBonePins(pins),
            onExtraCatalog: (list: any[]) => setExtraCatalog(list),
            onExtraTap: (info: any) => {
              setExtraInfo(info);
              if (info?.canIsolate) {
                setDetails(false);
                setChosen(null);
                setState((s) => (s.selected.length ? { ...s, selected: [], isolate: false } : s));
              }
              if (info?.isQuizHit) {
                setTimeout(() => {
                  const ps = pinsRef.current;
                  if (ps.length) setBoneQuiz(ps[Math.floor(Math.random() * ps.length)].name);
                }, 950);
              }
            },
            onCaliperUpdate: (m: CaliperMeasurement) => setCaliperInfo(m),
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

      <div className="vignette" />

      {/* Header Identity & Sex Switcher */}
      <header className="identity">
        <div className="eyebrow">
          <span className="status-dot" /> {t('eyebrow')}
        </div>
        <h1>
          {t('title')}
          <Badge variant="outline" className="edition">
            PRO 2.5
          </Badge>
        </h1>
        <div className="identity-meta">
          {atlas ? (atlas.parts.length + extraCatalog.length).toLocaleString('en') : '—'} {t('pieces')} <span>·</span> 全离线双性别
        </div>
        <div className="anatomy-choice">
          <Select value={sex} onValueChange={(value) => setSex(value as Sex)}>
            <SelectTrigger aria-label={t('referenceBodyLabel')}>
              <span>{sex === 'female' ? '成年女性标准体' : '成年男性标准体'}</span>
            </SelectTrigger>
            <SelectContent className="anatomy-choice-menu">
              {EDITIONS.map((e) => (
                <SelectItem key={e.sex} value={e.sex}>
                  {e.sex === 'female' ? '成年女性标准体 (HRA)' : '成年男性标准体 (BP3D)'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      {/* Top Action Bar */}
      <nav className="top-actions" aria-label={t('explorerPanels')}>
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
            韧带521
          </Button>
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

      {/* Global Search Panel (Anatomy + 409 Acupoints + 1,019 Z-Anatomy Nerves/Ligaments/Lymph/Inner Ear) */}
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
                      setHiddenExtraIds((prev) => prev.filter((id) => id !== it.id));
                      if (sysKey === 'ligaments' || sub === 'fascia' || it.system.includes('韧带')) setShowLigaments(true);
                      const needSys: SystemId[] = [];
                      if (sysKey === 'lymphatic' || it.system.includes('淋巴')) needSys.push('lymphatic');
                      if (sysKey === 'nerves' || it.system.includes('神经')) needSys.push('nervous');
                      if (sub === 'sensory' || it.system.includes('内耳')) needSys.push('sensory');
                      if (sub === 'endocrine' || it.system.includes('内分泌')) needSys.push('endocrine');
                      if (sub === 'facial_muscle' || it.system.includes('表情肌')) needSys.push('muscular');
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

      {/* Real-Time 3-Axis WebGL Clipping Control Panel + Synced Offline CT Cross-Section */}
      {panel === 'clip' && (
        <section className="clip-panel glass" aria-label="三维实时剖切控制">
          <div className="panel-heading">
            <span>真·3D 三轴实时剖切（含截面封口）</span>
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
          <AxialSliceSyncCard
            axialValue={clipping.axial.value}
            axialEnabled={clipping.axial.enabled}
            compact
            onJumpAxial={(normY) =>
              setClipping((prev) => ({ ...prev, axial: { ...prev.axial, enabled: true, value: normY } }))
            }
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, gap: 8 }}>
            <button type="button" className="tcm-theme-pill" onClick={() => setClipping(DEFAULT_CLIPPING)}>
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

      {/* Study Tours & Quizzes Panel */}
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
                          if (i === QUIZ[quizIndex].correct) setQuizScore((s) => s + 1);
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

      {/* Active Sinew / Zang-Fu Linked Banner */}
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
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Isolated Bone 3D Landmark Quiz Bar */}
      {bonePins.length > 0 && state.isolate && (
        <div className="bone-quiz-bar glass">
          {!boneQuiz ? (
            <button
              type="button"
              className="tcm-action-btn"
              style={{ borderRadius: 999, padding: '5px 14px' }}
              onClick={() => {
                const p = bonePins[Math.floor(Math.random() * bonePins.length)];
                setBoneQuiz(p?.name || '');
              }}
            >
              🎯 开始 3D 骨性标志测验 ({bonePins.length} 标点)
            </button>
          ) : (
            <>
              <span style={{ fontSize: 12.5, fontWeight: 700 }}>请在 3D 骨骼上点出：【{boneQuiz}】</span>
              <button
                type="button"
                className="tcm-theme-pill active"
                onClick={() => {
                  const p = bonePins[Math.floor(Math.random() * bonePins.length)];
                  setBoneQuiz(p?.name || '');
                }}
              >
                换一题
              </button>
              <button type="button" className="tcm-theme-pill" onClick={() => setBoneQuiz('')}>
                退出
              </button>
            </>
          )}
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

      {/* Right Floating Pro Camera + Clipping + B-Cun + 3D Caliper + Undo Controls */}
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
          title="真·3D三轴实时剖切"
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
            setCaliperMode((v) => !v);
            if (!caliperMode) {
              setCaliperInfo({ count: 0, distMm: 0, distCun: 0, fromLabel: '', toLabel: '' });
            }
          }}
          title="3D两点自由测距尺 (mm / 同身寸)"
        >
          <Crosshair size={16} />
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

      {/* Single Unified Floating Card for Bone Pins / Z-Anatomy Nerves, Ligaments, Lymph & Special Organs */}
      {extraInfo && (
        <div className="extra-landmark-card glass">
          <button
            type="button"
            className="tcm-close"
            onClick={() => {
              if (isolatedExtraId && isolatedExtraId === extraInfo.id) setIsolatedExtraId('');
              setFocusExtraId('');
              setExtraInfo(null);
            }}
            style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28 }}
          >
            <X size={15} />
          </button>
          <div className="tcm-eyebrow">{extraInfo.system}</div>
          <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2, paddingRight: 30 }}>{extraInfo.name}</div>
          {extraInfo.en && <div style={{ fontSize: 11.5, color: 'var(--accent-hex)', marginTop: 2 }}>{extraInfo.en}</div>}
          <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.5, opacity: 0.92 }}>{extraInfo.desc}</div>
          {extraInfo.clinical && (
            <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(148,163,184,0.22)', fontSize: 12, color: 'var(--accent-text)' }}>
              临床与中医关联：{extraInfo.clinical}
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

      {/* Scene Caption */}
      <div className="scene-caption">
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
                : state.explode > 0.05
                ? t('separated')
                : sex === 'female'
                  ? '成年女性 · 3D 中西医解剖图谱'
                  : '成年男性 · 3D 中西医解剖图谱'}
        </span>
        <span className="caption-line" />
      </div>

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
              {progress}% · {t('loadingBody')} {sex === 'female' ? '女性' : '男性'} {t('reference')}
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
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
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
                <button type="button" className="tcm-action-btn" onClick={triggerZangFuFusion}>
                  <Sparkles size={13} /> 在 3D 人体联动高亮本经与俞募原合穴
                </button>
              </div>
            )}

            {/* Offline Book Illustrations Matching This Structure */}
            {chosen && (
              <RelatedPlatesStrip
                structureName={chosen.name}
                onSelectMeridian={(m) => {
                  setShowPoints3D(true);
                  setActiveMeridian(m);
                  setDetails(false);
                }}
              />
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
            {t('aboutIntro')} {sex === 'female' ? '女性' : '男性'} {t('aboutIntroFrom')} {source.dataset}。
          </SheetDescription>
          <div className="about-copy">
            <p>{t('shared')}</p>
            <p>{t('caveat')}</p>
            <h3>{t('sourceHeading')}</h3>
            <p>
              • BodyParts3D 4.0 (CC BY 4.0) & NIH HuBMAP Human Reference Atlas (CC BY 4.0)
              <br />• Z-Anatomy 真实周围神经/12对脑神经/关节韧带/淋巴/内耳/甲状腺/表情肌/深筋膜 (CC BY-SA 4.0)
              <br />• 正常人体头颈胸腹盆高分辨 CT 横断面图谱 — Mikael Häggström MD (CC0 Public Domain)
              <br />• 《格氏解剖学》Gray&apos;s Anatomy 20th Ed. (1918, Public Domain)
              <br />• 清代《古今图书集成·博物汇编·艺术典·医部汇考》(1726, Public Domain)
              <br />• 《黄帝内经·灵枢》《针灸大成》及国家标准 GB/T 12346-2021 / GB/T 40997-2021
            </p>
          </div>
        </SheetContent>
      </Sheet>

      {/* 3D Freehand Annotation & PNG Export Overlay */}
      <DrawAnnotationOverlay active={drawActive} onClose={() => setDrawActive(false)} />

      {/* 7-Tab Flagship TCM & Offline Books Workbench */}
      <TcmOverlay
        showPoints3D={showPoints3D}
        onTogglePoints3D={setShowPoints3D}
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
        onJumpAxial={(normY) =>
          setClipping((prev) => ({ ...prev, axial: { ...prev.axial, enabled: true, value: normY } }))
        }
        onSaveCurrentBookmark={(title, note) => {
          saveBookmark({
            id: `bm_${Date.now()}`,
            title,
            createdAt: Date.now(),
            sex,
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
            },
          });
        }}
        onApplyBookmark={(bm: StudyBookmark) => {
          if (bm.sex !== sex) {
            pendingBookmarkRef.current = bm;
            setSex(bm.sex);
          } else {
            applyBookmarkNow(bm);
          }
        }}
      />
    </main>
  );
}
