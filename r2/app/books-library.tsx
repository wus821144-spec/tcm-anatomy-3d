import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Contrast, Maximize2, Search, Sparkles, X } from 'lucide-react';

export interface BookPlate {
  id: string;
  file: string;
  category: 'tcm' | 'grays';
  title: string;
  book: string;
  license: string;
  desc: string;
  keywords: string[];
  meridian?: string;
}

export interface ClassicChapter {
  title: string;
  meridian?: string;
  original: string;
  plain: string;
  pathology: string;
  points: string[];
}

export interface ClassicBook {
  id: string;
  book: string;
  era: string;
  category: string;
  summary: string;
  chapters: ClassicChapter[];
}

let cachedPlates: BookPlate[] | null = null;

export function useOfflineBookPlates(): BookPlate[] {
  const [plates, setPlates] = useState<BookPlate[]>(cachedPlates || []);
  useEffect(() => {
    if (cachedPlates) return;
    fetch('/books/manifest.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          cachedPlates = list;
          setPlates(list);
        }
      })
      .catch(() => {});
  }, []);
  return plates;
}

export function PlateLightbox({
  plate,
  onClose,
  onOpenMeridian,
}: {
  plate: BookPlate;
  onClose: () => void;
  onOpenMeridian?: (meridian: string) => void;
}) {
  const [invertDark, setInvertDark] = useState(false);
  const [zoom, setZoom] = useState(1);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="book-lightbox-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(3, 6, 12, 0.88)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="glass"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(94vw, 760px)',
          maxHeight: '90dvh',
          borderRadius: 20,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div className="tcm-eyebrow">
              {plate.book} · {plate.license}
            </div>
            <h3 style={{ margin: '4px 0 0', fontSize: 17 }}>{plate.title}</h3>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className={`tcm-theme-pill ${invertDark ? 'active' : ''}`}
              onClick={() => setInvertDark((v) => !v)}
              title="切换古籍宣纸原色 / 暗夜护眼反相"
            >
              <Contrast size={13} /> {invertDark ? '暗夜反相' : '原版宣纸'}
            </button>
            <button
              type="button"
              className="tcm-theme-pill"
              onClick={() => setZoom((z) => (z >= 2 ? 1 : Number((z + 0.5).toFixed(1))))}
            >
              <Maximize2 size={13} /> {Math.round(zoom * 100)}%
            </button>
            <button type="button" className="tcm-close" onClick={onClose} aria-label="关闭大图">
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 220,
            overflow: 'auto',
            borderRadius: 14,
            background: invertDark ? '#090d16' : '#f6f1e6',
            border: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
          }}
        >
          <img
            src={plate.file}
            alt={plate.title}
            style={{
              maxWidth: zoom === 1 ? '100%' : 'none',
              width: zoom === 1 ? 'auto' : `${zoom * 100}%`,
              maxHeight: zoom === 1 ? '56dvh' : 'none',
              objectFit: 'contain',
              borderRadius: 6,
              filter: invertDark ? 'invert(0.92) hue-rotate(180deg) contrast(1.08)' : 'sepia(0.12) contrast(1.04)',
              transition: 'width 0.18s ease',
            }}
          />
        </div>

        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, opacity: 0.9 }}>{plate.desc}</p>

        {plate.meridian && plate.meridian !== 'ALL' && onOpenMeridian && (
          <button
            type="button"
            className="tcm-action-btn"
            onClick={() => {
              onOpenMeridian(plate.meridian!);
              onClose();
            }}
          >
            <Sparkles size={13} /> 在 3D 人体高亮「{plate.meridian}」与全部经穴
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Compact strip embedded inside the 3D Structure Detail Sheet to show matching offline book plates.
 */
export function RelatedPlatesStrip({
  structureName,
  onSelectMeridian,
}: {
  structureName: string;
  onSelectMeridian?: (m: string) => void;
}) {
  const plates = useOfflineBookPlates();
  const [preview, setPreview] = useState<BookPlate | null>(null);

  const matched = useMemo(() => {
    if (!structureName || !plates.length) return [];
    const low = structureName.toLowerCase();
    return plates
      .filter((p) => p.keywords.some((kw) => low.includes(kw.toLowerCase())))
      .slice(0, 4);
  }, [plates, structureName]);

  if (!matched.length) return null;

  return (
    <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(148,163,184,0.18)' }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-hex)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <BookOpen size={13} /> 离线经典书籍对照插图（{matched.length}）
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
        {matched.map((pl) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => setPreview(pl)}
            style={{
              textAlign: 'left',
              padding: 6,
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--panel-item-bg)',
              color: 'var(--text-strong)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div
              style={{
                width: '100%',
                height: 82,
                borderRadius: 6,
                background: '#f5efe2',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img src={pl.file} alt={pl.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} loading="lazy" />
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>{pl.title}</div>
            <div style={{ fontSize: 10, opacity: 0.7 }}>{pl.category === 'tcm' ? '古今图书集成' : '格氏解剖学 1918'}</div>
          </button>
        ))}
      </div>
      {preview && <PlateLightbox plate={preview} onClose={() => setPreview(null)} onOpenMeridian={onSelectMeridian} />}
    </div>
  );
}

/**
 * Full Offline Medical & TCM Books + Illustrations Library inside the TCM Workbench.
 */
export function BooksLibraryPanel({
  classics,
  onFocusPointName,
  onSelectMeridian,
}: {
  classics: ClassicBook[];
  onFocusPointName?: (name: string) => void;
  onSelectMeridian?: (meridian: string) => void;
}) {
  const plates = useOfflineBookPlates();
  const [subTab, setSubTab] = useState<'plates' | 'classics'>('plates');
  const [catFilter, setCatFilter] = useState<'all' | 'tcm' | 'grays'>('all');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<BookPlate | null>(null);
  const [activeBookId, setActiveBookId] = useState<string>(classics[0]?.id || 'lingshu_jingmai');

  const filteredPlates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plates.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.book.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        (p.meridian || '').toLowerCase().includes(q)
      );
    });
  }, [plates, catFilter, query]);

  const activeBook = classics.find((b) => b.id === activeBookId) || classics[0];

  return (
    <div className="tcm-stack">
      <div className="tcm-chip-row">
        <button type="button" className={subTab === 'plates' ? 'active' : ''} onClick={() => setSubTab('plates')}>
          高清离线典籍插图 ({plates.length})
        </button>
        <button type="button" className={subTab === 'classics' ? 'active' : ''} onClick={() => setSubTab('classics')}>
          中医经典原文与歌赋 ({classics.length})
        </button>
      </div>

      {subTab === 'plates' && (
        <>
          <div className="tcm-search-bar">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索古籍经脉图（如肺经/明堂）或格氏解剖图（心脏/颅骨/臂丛）..."
            />
          </div>
          <div className="tcm-chip-row">
            <button type="button" className={catFilter === 'all' ? 'active' : ''} onClick={() => setCatFilter('all')}>
              全部图谱 ({plates.length})
            </button>
            <button type="button" className={catFilter === 'tcm' ? 'active' : ''} onClick={() => setCatFilter('tcm')}>
              古今图书集成 · 十四经明堂 ({plates.filter((p) => p.category === 'tcm').length})
            </button>
            <button type="button" className={catFilter === 'grays' ? 'active' : ''} onClick={() => setCatFilter('grays')}>
              格氏解剖学 1918 ({plates.filter((p) => p.category === 'grays').length})
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {filteredPlates.map((pl) => (
              <div
                key={pl.id}
                className="tcm-item-card"
                onClick={() => setPreview(pl)}
                style={{ cursor: 'pointer', padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div
                  style={{
                    width: '100%',
                    height: 128,
                    borderRadius: 8,
                    background: '#f6f1e6',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 4,
                  }}
                >
                  <img
                    src={pl.file}
                    alt={pl.title}
                    loading="lazy"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
                <strong style={{ fontSize: 12.5, lineHeight: 1.3 }}>{pl.title}</strong>
                <span style={{ fontSize: 10.5, opacity: 0.72 }}>{pl.book}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {subTab === 'classics' && (
        <>
          <div className="tcm-chip-row">
            {classics.map((bk) => (
              <button
                key={bk.id}
                type="button"
                className={activeBook?.id === bk.id ? 'active' : ''}
                onClick={() => setActiveBookId(bk.id)}
              >
                {bk.category} · {bk.book.replace(/《|》/g, '').slice(0, 10)}
              </button>
            ))}
          </div>

          {activeBook && (
            <div className="tcm-stack">
              <div className="tcm-hero-card">
                <div className="tcm-badge">{activeBook.era}</div>
                <h3 style={{ fontSize: 16 }}>{activeBook.book}</h3>
                <p className="tcm-verse" style={{ marginBottom: 0 }}>{activeBook.summary}</p>
              </div>

              {activeBook.chapters.map((ch, idx) => (
                <div key={idx} className="tcm-item-card static">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{ch.title}</strong>
                    {ch.meridian && ch.meridian !== '全部' && onSelectMeridian && (
                      <button
                        type="button"
                        className="tcm-theme-pill active"
                        onClick={() => onSelectMeridian(ch.meridian!)}
                      >
                        3D 经脉
                      </button>
                    )}
                  </div>
                  <p style={{ color: 'var(--accent-text)', fontStyle: 'italic', marginTop: 6 }}>「原文」{ch.original}</p>
                  <p><b>白话循行/释义：</b>{ch.plain}</p>
                  <p><b>临床病候/要旨：</b>{ch.pathology}</p>
                  {ch.points.length > 0 && (
                    <div className="tcm-chip-row" style={{ marginTop: 8 }}>
                      {ch.points.map((ptName) => (
                        <button
                          key={ptName}
                          type="button"
                          className="active"
                          onClick={() => onFocusPointName?.(ptName)}
                          title={`点击在 3D 人体定位「${ptName}」`}
                        >
                          📍 {ptName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {preview && (
        <PlateLightbox
          plate={preview}
          onClose={() => setPreview(null)}
          onOpenMeridian={onSelectMeridian}
        />
      )}
    </div>
  );
}
