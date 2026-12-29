import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookMarked,
  BookOpen,
  Clock,
  Compass,
  Eye,
  FileText,
  Flame,
  Layers,
  Ruler,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  applyCarbonAccent,
  applySurfaceTheme,
  CARBON_ACCENTS,
  loadSavedCarbonAccent,
  loadSavedSurfaceTheme,
  r2Plugins,
  type CarbonAccent,
  type SurfaceTheme,
} from './plugin-registry';
import type { ClassicBook } from './books-library';
import { MultiPlanarSliceSyncCard, type SlicePlane } from './slice-sync-viewer';
import { FlashcardsReviewPanel } from './flashcards-panel';
import { addFlashcard, recordWrongAnswer } from './study-flashcards';
import {
  computeLingguiBafa,
  deleteBookmark,
  loadBookmarks,
  speakTerm,
  ZANGFU_MAPPINGS,
  ZIWU_TABLE,
  type StudyBookmark,
} from './tcm-engine';

const BooksLibraryPanel = lazy(() => import('./books-library').then((m) => ({ default: m.BooksLibraryPanel })));
const MicroEarViewer = lazy(() => import('./micro-ear-plugin').then((m) => ({ default: m.MicroEarViewer })));
const CtAndNotesPanel = lazy(() => import('./micro-ear-plugin').then((m) => ({ default: m.CtAndNotesPanel })));
const KinesiologyPathologyPanel = lazy(() =>
  import('./kinesiology-pathology').then((m) => ({ default: m.KinesiologyPathologyPanel }))
);

r2Plugins.register({ id: 'tcm-ziwu-linggui', name: '子午流注与灵龟八法实时开穴', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'tcm-409-acupoints', name: '国标361经穴+48经外奇穴体系', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'tcm-internal-meridians', name: '十二正经3D脏腑内景循行（属脏络腑）', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'tcm-needle-radar', name: '3D进针解剖层次与周围神经高危雷达', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'tcm-bcun-ruler', name: '3D骨度分寸同身寸标尺', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'tcm-sinews-zangfu', name: '十二经筋筋膜链与83项临床肌学库', version: '4.0.0', category: 'tcm' });
r2Plugins.register({ id: 'complete-female-anatomy', name: '男女双完整解剖（Z-Anatomy 1,905网格含女性全肌/血管/脏器）', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'live-physiology', name: '活体3D心动搏动、双肺呼吸、肋廓扩张与血流粒子', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'kinesiology-pathology', name: '10关节3D运动学主/拮抗肌动态与6项临床病理对照', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'regional-oi-exam', name: '8大局部解剖专场、骨起止点红蓝贴标与16题全身3D指认考', version: '4.0.0', category: 'tool' });
r2Plugins.register({ id: 'offline-books-plates', name: '格氏解剖与古今图书集成离线书库', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'realtime-clipping', name: '4平面任意角斜切、切面器官识别与24层三平面CT联动', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'ar-passthrough', name: 'AR实景摄像头解剖透视与Android真机权限适配', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'micro-ear-3d', name: '3D动态显微解剖与25穴耳穴图谱', version: '4.0.0', category: 'anatomy' });
r2Plugins.register({ id: 'flashcards-pins', name: '间隔记忆闪卡、自动错题本与3D空间自定义标注', version: '4.0.0', category: 'tool' });
r2Plugins.register({ id: 'dual-theme-carbon', name: '碳墨黑/医疗白双模旗舰视觉', version: '4.0.0', category: 'theme' });

export interface Point3D {
  name: string;
  code?: string;
  meridian: string;
  pos: [number, number, number];
  zone?: string;
  angle?: 'perp' | 'oblique' | 'flat';
  specialTags?: string[];
  isExtra?: boolean;
}

interface AcupointItem {
  code?: string;
  name: string;
  meridian?: string;
  ontology?: string;
  specialTags?: string[];
  isExtra?: boolean;
}

interface AcupointDetail {
  simple?: string;
  detailed?: string;
  specialTags?: string[];
}

interface MeridianItem {
  name: string;
  code?: string;
  id?: string;
  pathway?: string;
  flow?: string;
  indications?: string;
}

interface PrescriptionItem {
  disease?: string;
  mainPoints?: string;
  adjunct?: string;
  care?: string;
}

interface NursingItem {
  name?: string;
  indications?: string;
  params?: string;
  cautions?: string;
  detailed?: string;
}

interface ClinicalCase {
  title: string;
  syndrome?: string;
  presentation?: string;
  acupoints: string[];
  nursing: string;
  quiz?: { question: string; options: string[]; answer: number; explain: string };
}

interface MeridianSinew {
  id: string;
  name: string;
  meridian: string;
  classic: string;
  modernChain: string;
  muscleKeywords: string[];
  triggerPoints: string[];
  indications: string;
  keyPoints: string[];
}

interface TcmBundle {
  meridians: MeridianItem[];
  points?: Point3D[];
  full_acupoints_catalog: AcupointItem[];
  acupoint_details: Record<string, AcupointDetail>;
  tcm_prescriptions: PrescriptionItem[];
  nursing_protocols: NursingItem[];
  nursing_details: NursingItem[];
  built_in_cases?: ClinicalCase[];
  glossary?: Array<{ term?: string; name?: string; desc?: string; def?: string; definition?: string }>;
  special_point_groups?: Record<string, string[]>;
  classics?: ClassicBook[];
  sinews?: MeridianSinew[];
}

export type TcmTabId = 'ziwu' | 'points' | 'sinews' | 'books' | 'cases' | 'micro' | 'notes';

interface TcmOverlayProps {
  showPoints3D?: boolean;
  onTogglePoints3D?: (next: boolean) => void;
  showInternalMeridian?: boolean;
  onToggleInternalMeridian?: (next: boolean) => void;
  onPointsLoaded?: (pts: Point3D[]) => void;
  activeMeridian3D?: string;
  onSelectMeridian3D?: (meridian: string) => void;
  specialPointFilter?: string;
  onSelectSpecialFilter?: (tag: string) => void;
  onHighlightPointNames?: (names: string[]) => void;
  onHighlightSinewKeywords?: (keywords: string[], label: string, meridian: string, keyPoints: string[]) => void;
  onFocusPoint3D?: (pt: Point3D) => void;
  tappedPoint3D?: Point3D | null;
  onClearTappedPoint3D?: () => void;
  needleXray?: boolean;
  onToggleNeedleXray?: (next: boolean) => void;
  showLigaments?: boolean;
  onToggleLigaments?: (next: boolean) => void;
  showBCun?: boolean;
  onToggleBCun?: (next: boolean) => void;
  surfaceTheme?: SurfaceTheme;
  onChangeSurfaceTheme?: (t: SurfaceTheme) => void;
  sex?: 'male' | 'female';
  axialValue?: number;
  axialEnabled?: boolean;
  sagittalValue?: number;
  sagittalEnabled?: boolean;
  coronalValue?: number;
  coronalEnabled?: boolean;
  onJumpAxial?: (normY: number) => void;
  onJumpPlane?: (plane: SlicePlane, normPos: number) => void;
  onFocusOrganQuery?: (query: string, label: string) => void;
  flashRefresh?: number;
  onFlashUpdated?: () => void;
  onSaveCurrentBookmark?: (title: string, note: string) => void;
  onApplyBookmark?: (bm: StudyBookmark) => void;
}

export function TcmOverlay({
  showPoints3D = true,
  onTogglePoints3D,
  showInternalMeridian = false,
  onToggleInternalMeridian,
  onPointsLoaded,
  onSelectMeridian3D,
  specialPointFilter = '',
  onSelectSpecialFilter,
  onHighlightPointNames,
  onHighlightSinewKeywords,
  onFocusPoint3D,
  tappedPoint3D,
  onClearTappedPoint3D,
  needleXray = false,
  onToggleNeedleXray,
  showLigaments = false,
  onToggleLigaments,
  showBCun = false,
  onToggleBCun,
  surfaceTheme,
  onChangeSurfaceTheme,
  sex = 'male',
  axialValue = 0.55,
  axialEnabled = false,
  sagittalValue = 0.5,
  sagittalEnabled = false,
  coronalValue = 0.5,
  coronalEnabled = false,
  onJumpAxial,
  onJumpPlane,
  onFocusOrganQuery,
  flashRefresh = 0,
  onFlashUpdated,
  onSaveCurrentBookmark,
  onApplyBookmark,
}: TcmOverlayProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TcmTabId>('ziwu');
  const [microSubMode, setMicroSubMode] = useState<'micro' | 'kinesiology'>('micro');
  const [accent, setAccent] = useState<CarbonAccent>(() => loadSavedCarbonAccent());
  const [localTheme, setLocalTheme] = useState<SurfaceTheme>(() => surfaceTheme || loadSavedSurfaceTheme());
  const [bundle, setBundle] = useState<TcmBundle | null>(null);
  const [query, setQuery] = useState('');
  const [meridianFilter, setMeridianFilter] = useState('全部');
  const [expandedPoint, setExpandedPoint] = useState<string | null>(null);
  const [quizPt, setQuizPt] = useState<Point3D | null>(null);
  const [quizReveal, setQuizReveal] = useState(false);
  const [caseQuizChoice, setCaseQuizChoice] = useState<Record<number, number>>({});
  const [localFlashTick, setLocalFlashTick] = useState(0);
  const [flashSavedKey, setFlashSavedKey] = useState('');
  const [bookmarks, setBookmarks] = useState<StudyBookmark[]>(() => loadBookmarks());
  const [bmTitle, setBmTitle] = useState('');

  useEffect(() => {
    applyCarbonAccent(accent);
  }, [accent]);

  useEffect(() => {
    if (surfaceTheme && surfaceTheme !== localTheme) setLocalTheme(surfaceTheme);
  }, [surfaceTheme]);

  useEffect(() => {
    applySurfaceTheme(localTheme);
  }, [localTheme]);

  useEffect(() => {
    fetch('/data/tcm_bundle.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          const tb = d as TcmBundle;
          setBundle(tb);
          if (tb.points && onPointsLoaded) onPointsLoaded(tb.points);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.tab) {
        setTab(detail.tab);
        setOpen(true);
      } else {
        setOpen((v) => !v);
      }
    };
    window.addEventListener('r2-open-tcm', onOpen);
    return () => window.removeEventListener('r2-open-tcm', onOpen);
  }, []);

  const linggui = useMemo(() => computeLingguiBafa(new Date(), sex), [open, sex]);

  const findPointByName = (name: string): Point3D | undefined =>
    (bundle?.points ?? []).find((p) => p.name === name);

  const focusPointByName = (name: string) => {
    const pt = findPointByName(name);
    if (pt) {
      onHighlightPointNames?.([]);
      onSelectSpecialFilter?.('');
      onFocusPoint3D?.(pt);
      onSelectMeridian3D?.(pt.meridian);
      setOpen(false);
    }
  };

  const filteredPoints = useMemo(() => {
    if (!bundle) return [];
    const q = query.trim().toLowerCase();
    return bundle.full_acupoints_catalog.filter((p) => {
      if (specialPointFilter) {
        if (specialPointFilter === '经外奇穴' && !p.isExtra) return false;
        if (specialPointFilter !== '经外奇穴' && !(p.specialTags || []).includes(specialPointFilter)) return false;
      } else if (meridianFilter !== '全部' && p.meridian !== meridianFilter) {
        return false;
      }
      if (!q) return true;
      const det = bundle.acupoint_details?.[p.name];
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.meridian || '').toLowerCase().includes(q) ||
        (p.specialTags || []).join(' ').toLowerCase().includes(q) ||
        (det?.detailed || '').toLowerCase().includes(q)
      );
    });
  }, [bundle, query, meridianFilter, specialPointFilter]);

  const selectMeridian = (m: string) => {
    setMeridianFilter(m);
    onHighlightPointNames?.([]);
    onSelectSpecialFilter?.('');
    onSelectMeridian3D?.(m);
  };

  const specialTagsList = useMemo(() => {
    const keys = Object.keys(bundle?.special_point_groups || {});
    return ['经外奇穴', ...keys];
  }, [bundle]);

  return (
    <>
      {/* Compact 3D Tapped Acupoint Floating Card */}
      {!open && tappedPoint3D && (
        <div
          className="tcm-floating-point glass"
          style={{
            position: 'fixed',
            right: 16,
            bottom: 92,
            zIndex: 42,
            width: 340,
            maxWidth: 'calc(100vw - 32px)',
            padding: 14,
            borderRadius: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <div className="tcm-eyebrow">
                {tappedPoint3D.meridian || '经络穴位'} · {tappedPoint3D.code}
                {tappedPoint3D.specialTags?.length ? ` · ${tappedPoint3D.specialTags.join('/')}` : ''}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>{tappedPoint3D.name}</h3>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  onClick={() =>
                    speakTerm(
                      `${tappedPoint3D.name}，${bundle?.acupoint_details?.[tappedPoint3D.name]?.simple || ''}`,
                      'zh-CN'
                    )
                  }
                  title="语音朗读"
                >
                  <Volume2 size={12} /> 朗读
                </button>
              </div>
            </div>
            <button type="button" className="tcm-close" onClick={() => onClearTappedPoint3D?.()} aria-label="关闭">
              <X size={16} />
            </button>
          </div>
          {bundle?.acupoint_details?.[tappedPoint3D.name]?.simple && (
            <p style={{ margin: '8px 0 4px', fontSize: 12.5, lineHeight: 1.5 }}>
              {bundle.acupoint_details[tappedPoint3D.name].simple}
            </p>
          )}
          {bundle?.acupoint_details?.[tappedPoint3D.name]?.detailed && (
            <p style={{ margin: '4px 0 10px', fontSize: 11.5, opacity: 0.82, lineHeight: 1.48 }}>
              {bundle.acupoint_details[tappedPoint3D.name].detailed}
            </p>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="tcm-action-btn"
              onClick={() => onToggleNeedleXray?.(!needleXray)}
            >
              {needleXray ? '退出进针模拟' : '🎯 3D进针解剖模拟'}
            </button>
            <button
              type="button"
              className="tcm-theme-pill"
              style={{ justifyContent: 'center', padding: '8px 10px', borderRadius: 10 }}
              onClick={() => {
                const det = bundle?.acupoint_details?.[tappedPoint3D.name];
                addFlashcard({
                  category: 'acupoint',
                  front: `${tappedPoint3D.name}（${tappedPoint3D.code || tappedPoint3D.meridian}）精准定位与临床主治？`,
                  back: det?.detailed || det?.simple || `${tappedPoint3D.meridian}要穴`,
                  hint: tappedPoint3D.meridian,
                });
                setFlashSavedKey(tappedPoint3D.name);
                setLocalFlashTick((n) => n + 1);
                onFlashUpdated?.();
                setTimeout(() => setFlashSavedKey(''), 1600);
              }}
            >
              {flashSavedKey === tappedPoint3D.name ? '✓ 已入闪卡' : '+ 加入闪卡'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button
              type="button"
              className="tcm-theme-pill"
              style={{ flex: 1, justifyContent: 'center', padding: '6px 10px', borderRadius: 10 }}
              onClick={() => {
                selectMeridian(tappedPoint3D.meridian || '全部');
                setExpandedPoint(tappedPoint3D.name);
                setTab('points');
                setOpen(true);
              }}
            >
              所属经脉全表
            </button>
            {onToggleInternalMeridian && (
              <button
                type="button"
                className={`tcm-theme-pill ${showInternalMeridian ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center', padding: '6px 10px', borderRadius: 10 }}
                onClick={() => {
                  if (tappedPoint3D.meridian && tappedPoint3D.meridian !== '经外奇穴') {
                    onSelectMeridian3D?.(tappedPoint3D.meridian);
                  }
                  onToggleInternalMeridian(!showInternalMeridian);
                }}
              >
                {showInternalMeridian ? '关闭内景循行' : '✨ 内景属脏络腑'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Flagship 7-Tab TCM & Classics Workbench Sheet */}
      {open && (
        <div className="tcm-modal-backdrop" onClick={() => setOpen(false)}>
          <aside className="tcm-sheet glass" onClick={(e) => e.stopPropagation()}>
            <div className="tcm-sheet-head">
              <div>
                <div className="tcm-eyebrow">岐黄3D解剖 Pro 4.0 · 纯离线 {r2Plugins.list().length} 引擎</div>
                <h2>中医经络 · 409穴 · 典籍与临床工作台</h2>
              </div>
              <button type="button" className="tcm-close" onClick={() => setOpen(false)} aria-label="关闭">
                <X size={18} />
              </button>
            </div>

            <div className="tcm-theme-row" aria-label="主题与3D叠加快捷控制">
              <button
                type="button"
                className={`tcm-theme-pill ${localTheme === 'light' ? 'active' : ''}`}
                onClick={() => {
                  const next = localTheme === 'dark' ? 'light' : 'dark';
                  setLocalTheme(next);
                  onChangeSurfaceTheme?.(next);
                }}
              >
                {localTheme === 'dark' ? '🌙 碳墨黑' : '☀️ 医疗白'}
              </button>
              {CARBON_ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`tcm-theme-pill ${accent === a.id ? 'active' : ''}`}
                  onClick={() => setAccent(a.id)}
                >
                  <span className="tcm-theme-dot" style={{ background: a.hex }} />
                  {a.label}
                </button>
              ))}
              {onTogglePoints3D && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showPoints3D ? 'active' : ''}`}
                  onClick={() => onTogglePoints3D(!showPoints3D)}
                >
                  <Eye size={12} /> 3D穴位{showPoints3D ? '开' : '关'}
                </button>
              )}
              {onToggleInternalMeridian && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showInternalMeridian ? 'active' : ''}`}
                  onClick={() => onToggleInternalMeridian(!showInternalMeridian)}
                >
                  <Sparkles size={12} /> 内景脏腑{showInternalMeridian ? '开' : '关'}
                </button>
              )}
              {onToggleBCun && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showBCun ? 'active' : ''}`}
                  onClick={() => onToggleBCun(!showBCun)}
                >
                  <Ruler size={12} /> 骨度尺{showBCun ? '开' : '关'}
                </button>
              )}
              {onToggleLigaments && (
                <button
                  type="button"
                  className={`tcm-theme-pill ${showLigaments ? 'active' : ''}`}
                  onClick={() => onToggleLigaments(!showLigaments)}
                >
                  韧带{showLigaments ? '开' : '关'}
                </button>
              )}
            </div>

            <div className="tcm-tabs">
              <button type="button" className={tab === 'ziwu' ? 'active' : ''} onClick={() => setTab('ziwu')}>
                <Clock size={13} /> 时辰八法
              </button>
              <button type="button" className={tab === 'points' ? 'active' : ''} onClick={() => setTab('points')}>
                <Compass size={13} /> 经穴409
              </button>
              <button type="button" className={tab === 'sinews' ? 'active' : ''} onClick={() => setTab('sinews')}>
                <Flame size={13} /> 经筋藏象
              </button>
              <button type="button" className={tab === 'books' ? 'active' : ''} onClick={() => setTab('books')}>
                <BookMarked size={13} /> 典籍图谱
              </button>
              <button type="button" className={tab === 'cases' ? 'active' : ''} onClick={() => setTab('cases')}>
                <BookOpen size={13} /> 病案闪卡
              </button>
              <button type="button" className={tab === 'micro' ? 'active' : ''} onClick={() => setTab('micro')}>
                <Activity size={13} /> 运动显微
              </button>
              <button type="button" className={tab === 'notes' ? 'active' : ''} onClick={() => setTab('notes')}>
                <FileText size={13} /> 影像书签
              </button>
            </div>

            <div className="tcm-body">
              {/* TAB 1: Ziwu Liuzhu + Linggui Bafa Real-Time Open Points */}
              {tab === 'ziwu' && (
                <div className="tcm-stack">
                  <div className="tcm-hero-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <span className="tcm-badge">子午流注 · {linggui.shichen.shichen}</span>
                      <span className="tcm-badge">离线干支 · {linggui.dayGanZhi} {linggui.hourGanZhi}</span>
                    </div>
                    <h3>{linggui.shichen.meridian} · 气血当令</h3>
                    <p className="tcm-meta">当令要穴：<strong>{linggui.shichen.point}</strong></p>
                    <p className="tcm-verse">{linggui.shichen.verse}</p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="tcm-action-btn"
                        onClick={() => {
                          selectMeridian(linggui.shichen.meridian);
                          setOpen(false);
                        }}
                      >
                        <Sparkles size={13} /> 3D 开启本经动态气血流注
                      </button>
                      {onToggleInternalMeridian && (
                        <button
                          type="button"
                          className="tcm-theme-pill active"
                          onClick={() => {
                            selectMeridian(linggui.shichen.meridian);
                            onToggleInternalMeridian(true);
                            setOpen(false);
                          }}
                        >
                          内景属脏络腑
                        </button>
                      )}
                      <button
                        type="button"
                        className="tcm-theme-pill active"
                        onClick={() => focusPointByName(linggui.shichen.primaryPointName)}
                      >
                        定位 {linggui.shichen.primaryPointName}
                      </button>
                    </div>
                  </div>

                  {/* Linggui Bafa Card */}
                  <div className="tcm-item-card static" style={{ borderColor: 'var(--accent-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ color: 'var(--accent-hex)', fontSize: 14 }}>
                        灵龟八法 · 实时按时开穴（{linggui.gua}）
                      </strong>
                      <span style={{ fontSize: 11, opacity: 0.78 }}>{linggui.isYangDay ? '阳日除九' : '阴日除六'} · 余 {linggui.remainder}</span>
                    </div>
                    <p style={{ marginTop: 6 }}>
                      <b>主开奇经八脉交会穴：</b>
                      <strong style={{ color: 'var(--accent-text)' }}>{linggui.mainPoint}</strong>
                      {' '}（配穴：<strong>{linggui.pairPoint}</strong>）
                    </p>
                    <p>{linggui.indication}</p>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button
                        type="button"
                        className="tcm-action-btn"
                        onClick={() => {
                          onHighlightPointNames?.([linggui.mainPoint, linggui.pairPoint]);
                          const pt = findPointByName(linggui.mainPoint);
                          if (pt) onFocusPoint3D?.(pt);
                          setOpen(false);
                        }}
                      >
                        在 3D 人体同屏点亮「{linggui.mainPoint} + {linggui.pairPoint}」
                      </button>
                    </div>
                  </div>

                  <div className="tcm-grid">
                    {ZIWU_TABLE.map((z) => (
                      <button
                        type="button"
                        key={z.shichen}
                        className={`tcm-mini-card ${z.shichen === linggui.shichen.shichen ? 'now' : ''}`}
                        onClick={() => {
                          selectMeridian(z.meridian);
                          setTab('points');
                        }}
                      >
                        <strong>{z.shichen.split(' ')[0]} · {z.meridian}</strong>
                        <span>{z.point}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: 409 Acupoints (361 Meridian + 48 Extra) + Special Categories + Quiz */}
              {tab === 'points' && (
                <div className="tcm-stack">
                  <div className="tcm-item-card static" style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>随机抽穴 3D 考核（409 穴全库）</strong>
                      <button
                        type="button"
                        className="tcm-theme-pill active"
                        onClick={() => {
                          const pts = bundle?.points ?? [];
                          if (pts.length > 0) {
                            setQuizPt(pts[Math.floor(Math.random() * pts.length)]);
                            setQuizReveal(false);
                          }
                        }}
                      >
                        随机抽一穴
                      </button>
                    </div>
                    {quizPt && (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span>
                            <strong>{quizPt.name}</strong> {quizPt.code ? `(${quizPt.code})` : ''}
                          </span>
                          <button
                            type="button"
                            className="tcm-action-btn"
                            onClick={() => {
                              setQuizReveal(true);
                              onFocusPoint3D?.(quizPt);
                            }}
                          >
                            揭晓并 3D 定位
                          </button>
                        </div>
                        {quizReveal && (
                          <div className="tcm-meta" style={{ marginTop: 6 }}>
                            <div>归经：{quizPt.meridian}</div>
                            <div>定位：{bundle?.acupoint_details?.[quizPt.name]?.simple || '见国标定位'}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="tcm-search-bar">
                    <Search size={15} />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="搜索穴位、编码(LU1/EX-HN5)、特定穴(原穴/背俞)或主治..."
                    />
                  </div>

                  {/* Special Point Category Filter Bar */}
                  <div style={{ fontSize: 11, color: 'var(--accent-hex)', fontWeight: 700 }}>特定穴与经外奇穴 3D 彩色筛选：</div>
                  <div className="tcm-chip-row">
                    <button
                      type="button"
                      className={!specialPointFilter ? 'active' : ''}
                      onClick={() => onSelectSpecialFilter?.('')}
                    >
                      不限特定穴
                    </button>
                    {specialTagsList.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={specialPointFilter === tag ? 'active' : ''}
                        onClick={() => {
                          onHighlightPointNames?.([]);
                          onSelectSpecialFilter?.(specialPointFilter === tag ? '' : tag);
                        }}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  {/* Meridian Filter Bar */}
                  <div className="tcm-chip-row">
                    <button type="button" className={meridianFilter === '全部' && !specialPointFilter ? 'active' : ''} onClick={() => selectMeridian('全部')}>
                      全部 ({bundle?.full_acupoints_catalog.length ?? 0})
                    </button>
                    <button type="button" className={meridianFilter === '经外奇穴' ? 'active' : ''} onClick={() => selectMeridian('经外奇穴')}>
                      经外奇穴 (48)
                    </button>
                    {(bundle?.meridians ?? []).map((m) => (
                      <button
                        type="button"
                        key={m.name}
                        className={meridianFilter === m.name && !specialPointFilter ? 'active' : ''}
                        onClick={() => selectMeridian(m.name)}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>

                  <div className="tcm-list">
                    {filteredPoints.slice(0, 140).map((pt) => {
                      const detail = bundle?.acupoint_details?.[pt.name];
                      const isExp = expandedPoint === pt.name;
                      return (
                        <div key={`${pt.code || ''}-${pt.name}`} className="tcm-item-card">
                          <button type="button" className="tcm-item-trigger" onClick={() => setExpandedPoint(isExp ? null : pt.name)}>
                            <span>
                              <strong>{pt.name}</strong> {pt.code ? `(${pt.code})` : ''}
                              {pt.specialTags && pt.specialTags.length > 0 && (
                                <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 99, background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                                  {pt.specialTags[0]}
                                </span>
                              )}
                            </span>
                            <small>{pt.meridian || '经外奇穴'}</small>
                          </button>
                          {isExp && (
                            <div className="tcm-item-detail">
                              {pt.ontology && <p><b>国标：</b>{pt.ontology}</p>}
                              {detail?.simple && <p><b>概要：</b>{detail.simple}</p>}
                              {detail?.detailed && <p><b>详解：</b>{detail.detailed}</p>}
                              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                                <button type="button" className="tcm-action-btn" onClick={() => focusPointByName(pt.name)}>
                                  3D 飞镜定位
                                </button>
                                <button
                                  type="button"
                                  className="tcm-theme-pill active"
                                  onClick={() => {
                                    const found = findPointByName(pt.name);
                                    if (found) {
                                      onFocusPoint3D?.(found);
                                      onSelectMeridian3D?.(found.meridian);
                                      onToggleNeedleXray?.(true);
                                      setOpen(false);
                                    }
                                  }}
                                >
                                  🎯 3D 进针模拟
                                </button>
                                <button
                                  type="button"
                                  className="tcm-theme-pill"
                                  onClick={() => speakTerm(`${pt.name}，${detail?.simple || ''}`, 'zh-CN')}
                                >
                                  <Volume2 size={12} /> 朗读
                                </button>
                                <button
                                  type="button"
                                  className="tcm-theme-pill"
                                  onClick={() => {
                                    addFlashcard({
                                      category: 'acupoint',
                                      front: `${pt.name}（${pt.code || pt.meridian}）精准定位与临床主治？`,
                                      back: detail?.detailed || detail?.simple || `${pt.meridian || '经外奇穴'}要穴`,
                                      hint: pt.meridian || '经外奇穴',
                                    });
                                    setFlashSavedKey(pt.name);
                                    setLocalFlashTick((n) => n + 1);
                                    onFlashUpdated?.();
                                    setTimeout(() => setFlashSavedKey(''), 1600);
                                  }}
                                >
                                  {flashSavedKey === pt.name ? '✓ 已入闪卡' : '+ 闪卡'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {filteredPoints.length > 140 && (
                      <p style={{ fontSize: 11.5, opacity: 0.72, textAlign: 'center' }}>
                        共匹配 {filteredPoints.length} 穴，输入更精准名称或选择经脉缩小范围。
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: Twelve Meridian Sinews × Fascia + Zang-Fu ↔ Spinal Segments */}
              {tab === 'sinews' && (
                <div className="tcm-stack">
                  <h4 className="tcm-sec-title">十二经筋 × 现代筋膜链与肌骨痛点（点击在 3D 高亮整条肌链）</h4>
                  {(bundle?.sinews ?? []).map((sn) => (
                    <div key={sn.id} className="tcm-item-card static">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{sn.name}</strong>
                        <button
                          type="button"
                          className="tcm-action-btn"
                          onClick={() => {
                            onHighlightSinewKeywords?.(sn.muscleKeywords, sn.name, sn.meridian, sn.keyPoints);
                            setOpen(false);
                          }}
                        >
                          3D 高亮肌链
                        </button>
                      </div>
                      <p style={{ color: 'var(--accent-text)', marginTop: 6 }}><b>现代解剖链：</b>{sn.modernChain}</p>
                      <p><b>《灵枢·经筋》：</b>{sn.classic}</p>
                      <p><b>高发筋结/激痛点：</b>{sn.triggerPoints.join('；')}</p>
                      <p><b>临床主治：</b>{sn.indications}</p>
                    </div>
                  ))}

                  <h4 className="tcm-sec-title">藏象脏腑 ↔ 表里经络 ↔ 俞募特定穴 ↔ 脊神经节段</h4>
                  {ZANGFU_MAPPINGS.map((zf, i) => (
                    <div key={i} className="tcm-item-card static">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{zf.organZh} · <span style={{ color: 'var(--accent-hex)' }}>{zf.element}</span></strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="tcm-theme-pill active"
                            onClick={() => {
                              onHighlightPointNames?.([zf.backShu, zf.frontMu, zf.yuanPoint, zf.hePoint]);
                              onSelectMeridian3D?.(zf.meridian);
                              setOpen(false);
                            }}
                          >
                            3D 点亮俞募原合
                          </button>
                          {onToggleInternalMeridian && (
                            <button
                              type="button"
                              className="tcm-action-btn"
                              style={{ padding: '4px 10px', fontSize: 11.5 }}
                              onClick={() => {
                                onSelectMeridian3D?.(zf.meridian);
                                onToggleInternalMeridian(true);
                                setOpen(false);
                              }}
                            >
                              内景属脏络腑
                            </button>
                          )}
                        </div>
                      </div>
                      <p><b>表里经：</b>{zf.pairedMeridian} ｜ <b>背俞：</b>{zf.backShu} · <b>腹募：</b>{zf.frontMu} · <b>原穴：</b>{zf.yuanPoint} · <b>合穴：</b>{zf.hePoint}</p>
                      <p><b>脊神经节段对照：</b>{zf.spinalSegment}</p>
                      <p>{zf.tcmTheory}</p>
                    </div>
                  ))}

                  <h4 className="tcm-sec-title">二十脉循行与主治全览 ({bundle?.meridians.length ?? 0})</h4>
                  {(bundle?.meridians ?? []).map((m, i) => (
                    <div key={i} className="tcm-item-card static">
                      <strong>{m.name} {m.code || m.id ? `(${m.code || m.id})` : ''}</strong>
                      {(m.pathway || m.flow) && <p><b>循行：</b>{m.pathway || m.flow}</p>}
                      {m.indications && <p><b>主治：</b>{m.indications}</p>}
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 4: Offline Books & 30 Public-Domain Plates Library */}
              {tab === 'books' && (
                <Suspense fallback={<div className="tcm-item-card static">正在载入离线医学典籍与高清图谱...</div>}>
                  <BooksLibraryPanel
                    classics={bundle?.classics || []}
                    onFocusPointName={focusPointByName}
                    onSelectMeridian={(m) => {
                      selectMeridian(m);
                      setOpen(false);
                    }}
                  />
                </Suspense>
              )}

              {/* TAB 5: Flashcards & Wrong-Answer Notebook + 12 Interactive Clinical OSCE Cases + Prescriptions */}
              {tab === 'cases' && (
                <div className="tcm-stack">
                  <FlashcardsReviewPanel refreshSignal={flashRefresh + localFlashTick} />

                  <h4 className="tcm-sec-title">临床辨证实战病案与随堂考核 ({bundle?.built_in_cases?.length ?? 0})</h4>
                  {(bundle?.built_in_cases ?? []).map((cs, idx) => {
                    const chosen = caseQuizChoice[idx];
                    return (
                      <div key={idx} className="tcm-item-card static">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 14 }}>{cs.title}</strong>
                          <button
                            type="button"
                            className="tcm-action-btn"
                            onClick={() => {
                              onHighlightPointNames?.(cs.acupoints);
                              const firstPt = findPointByName(cs.acupoints[0]);
                              if (firstPt) onFocusPoint3D?.(firstPt);
                              setOpen(false);
                            }}
                          >
                            3D 展示处方穴组
                          </button>
                        </div>
                        {cs.syndrome && <p style={{ color: 'var(--accent-hex)' }}><b>辨证分型：</b>{cs.syndrome}</p>}
                        {cs.presentation && <p><b>临床表现：</b>{cs.presentation}</p>}
                        <p><b>核心配穴：</b>{cs.acupoints.join('、')}</p>
                        <p><b>中医护理与安全：</b>{cs.nursing}</p>
                        {cs.quiz && (
                          <div style={{ marginTop: 8, padding: 10, borderRadius: 10, background: 'rgba(148,163,184,0.08)', border: '1px solid rgba(148,163,184,0.16)' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>📝 OSCE 随堂考：{cs.quiz.question}</div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                              {cs.quiz.options.map((opt, oi) => {
                                const isPicked = chosen === oi;
                                const isRight = chosen !== undefined && oi === cs.quiz!.answer;
                                const isWrong = isPicked && oi !== cs.quiz!.answer;
                                return (
                                  <button
                                    key={oi}
                                    type="button"
                                    onClick={() => {
                                      setCaseQuizChoice((prev) => ({ ...prev, [idx]: oi }));
                                      if (oi !== cs.quiz!.answer) {
                                        recordWrongAnswer({
                                          source: 'osce',
                                          question: `[${cs.title}] ${cs.quiz!.question}`,
                                          wrongChoice: opt,
                                          correctAnswer: cs.quiz!.options[cs.quiz!.answer] || '',
                                          explanation: cs.quiz!.explain,
                                        });
                                        setLocalFlashTick((n) => n + 1);
                                        onFlashUpdated?.();
                                      }
                                    }}
                                    style={{
                                      textAlign: 'left',
                                      padding: '6px 8px',
                                      borderRadius: 8,
                                      fontSize: 11.5,
                                      cursor: 'pointer',
                                      border: isRight
                                        ? '1px solid #10b981'
                                        : isWrong
                                          ? '1px solid #ef4444'
                                          : '1px solid var(--border)',
                                      background: isRight
                                        ? 'rgba(16,185,129,0.2)'
                                        : isWrong
                                          ? 'rgba(239,68,68,0.2)'
                                          : 'var(--panel-item-bg)',
                                      color: 'var(--text-strong)',
                                    }}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {chosen !== undefined && (
                              <p style={{ marginTop: 6, fontSize: 11.5, color: chosen === cs.quiz.answer ? 'var(--accent-hex)' : '#d97706', fontWeight: 600 }}>
                                {chosen === cs.quiz.answer ? '✓ 回答正确！' : '✕ 已自动收入错题本 · '}{cs.quiz.explain}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <h4 className="tcm-sec-title">常见病证辨证配穴处方 ({bundle?.tcm_prescriptions.length ?? 0})</h4>
                  {(bundle?.tcm_prescriptions ?? []).map((rx, i) => (
                    <div key={i} className="tcm-item-card static">
                      <strong>{rx.disease || `处方 ${i + 1}`}</strong>
                      {rx.mainPoints && <p><b>主穴：</b>{rx.mainPoints}</p>}
                      {rx.adjunct && <p><b>配穴：</b>{rx.adjunct}</p>}
                      {rx.care && <p><b>护理：</b>{rx.care}</p>}
                    </div>
                  ))}

                  <h4 className="tcm-sec-title">中医护理操作规范 ({(bundle?.nursing_protocols.length ?? 0) + (bundle?.nursing_details.length ?? 0)})</h4>
                  {[...(bundle?.nursing_protocols ?? []), ...(bundle?.nursing_details ?? [])].map((n, i) => (
                    <div key={i} className="tcm-item-card static">
                      <strong>{n.name || `护理规范 ${i + 1}`}</strong>
                      {n.indications && <p><b>适应症：</b>{n.indications}</p>}
                      {n.params && <p><b>参数：</b>{n.params}</p>}
                      {n.cautions && <p><b>注意：</b>{n.cautions}</p>}
                      {n.detailed && <p><b>详解：</b>{n.detailed}</p>}
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 6: Upgraded 3D Micro-Anatomy & 25-Point Ear Atlas + 10-Joint Kinesiology & 6 Clinical Pathologies */}
              {tab === 'micro' && (
                <div className="tcm-stack">
                  <div className="tcm-chip-row">
                    <button
                      type="button"
                      className={microSubMode === 'kinesiology' ? 'active' : ''}
                      onClick={() => setMicroSubMode('kinesiology')}
                    >
                      🏃 10关节运动学与6项临床病理
                    </button>
                    <button
                      type="button"
                      className={microSubMode === 'micro' ? 'active' : ''}
                      onClick={() => setMicroSubMode('micro')}
                    >
                      🔬 3D显微解剖与25穴耳穴
                    </button>
                  </div>
                  <Suspense fallback={<div className="tcm-item-card static">正在初始化 3D 动态解剖模型...</div>}>
                    {microSubMode === 'kinesiology' ? (
                      <KinesiologyPathologyPanel
                        onHighlightMainMuscles={(keywords, label, meridian, points) => {
                          onHighlightSinewKeywords?.(keywords, label, meridian, points);
                          setOpen(false);
                        }}
                        onHighlightPoints={(points) => {
                          onHighlightPointNames?.(points);
                          setOpen(false);
                        }}
                      />
                    ) : (
                      <MicroEarViewer />
                    )}
                  </Suspense>
                </div>
              )}

              {/* TAB 7: Multi-Planar CT Atlas + Offline Scene Bookmarks + Notes */}
              {tab === 'notes' && (
                <div className="tcm-stack">
                  <div className="tcm-item-card static">
                    <strong style={{ color: 'var(--accent-hex)' }}>离线 3D 场景快照书签 ({bookmarks.length})</strong>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <input
                        value={bmTitle}
                        onChange={(e) => setBmTitle(e.target.value)}
                        placeholder="输入书签名称（如：膝关节韧带剖切复习）..."
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: 'var(--panel-item-bg)',
                          color: 'var(--text-strong)',
                          fontSize: 12,
                        }}
                      />
                      <button
                        type="button"
                        className="tcm-action-btn"
                        onClick={() => {
                          const title = bmTitle.trim() || `解剖书签 ${new Date().toLocaleTimeString()}`;
                          onSaveCurrentBookmark?.(title, '');
                          setBmTitle('');
                          setTimeout(() => setBookmarks(loadBookmarks()), 80);
                        }}
                      >
                        存当前视图
                      </button>
                    </div>
                    {bookmarks.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                        {bookmarks.map((bm) => {
                          const clipCount =
                            (bm.clipping?.axial.enabled ? 1 : 0) +
                            (bm.clipping?.sagittal.enabled ? 1 : 0) +
                            (bm.clipping?.coronal.enabled ? 1 : 0) +
                            (bm.clipping?.oblique?.enabled ? 1 : 0);
                          return (
                            <div
                              key={bm.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                                padding: '6px 10px',
                                borderRadius: 8,
                                background: 'var(--panel-item-bg)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              <button
                                type="button"
                                style={{ background: 'none', border: 'none', color: 'var(--text-strong)', textAlign: 'left', cursor: 'pointer', flex: 1, fontSize: 12 }}
                                onClick={() => {
                                  onApplyBookmark?.(bm);
                                  setOpen(false);
                                }}
                              >
                                <strong>{bm.title}</strong>
                                <span style={{ display: 'block', fontSize: 10.5, color: 'var(--text-muted)' }}>
                                  {bm.sex === 'female' ? '女性' : '男性'} · {bm.visible.length}系统 · 隐藏{bm.hiddenIds.length + (bm.hiddenExtraIds?.length || 0)} · 淡化{bm.fadedIds.length + (bm.fadedExtraIds?.length || 0)}
                                  {clipCount > 0 ? ` · ${clipCount}平面剖切` : ''}
                                  {bm.peelLevel ? ` · 剥离L${bm.peelLevel}` : ''}
                                  {bm.isolatedExtraId ? ' · Z孤立' : ''}
                                </span>
                              </button>
                              <button
                                type="button"
                                className="tcm-theme-pill"
                                onClick={() => setBookmarks(deleteBookmark(bm.id))}
                              >
                                删除
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <MultiPlanarSliceSyncCard
                    axialValue={axialValue}
                    axialEnabled={axialEnabled}
                    sagittalValue={sagittalValue}
                    sagittalEnabled={sagittalEnabled}
                    coronalValue={coronalValue}
                    coronalEnabled={coronalEnabled}
                    onJumpAxial={onJumpAxial}
                    onJumpPlane={onJumpPlane}
                    onFocusOrganQuery={(q, lbl) => {
                      onFocusOrganQuery?.(q, lbl);
                      setOpen(false);
                    }}
                  />
                  <Suspense fallback={null}>
                    <CtAndNotesPanel />
                  </Suspense>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
