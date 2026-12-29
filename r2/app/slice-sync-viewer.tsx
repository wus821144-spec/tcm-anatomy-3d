import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, X, Layers, ChevronLeft, ChevronRight } from 'lucide-react';

export interface OfflineSlice {
  id: string;
  file: string;
  normY: number;
  title: string;
  desc: string;
  license: string;
  source: string;
}

let cachedSlices: OfflineSlice[] | null = null;

export function useOfflineSlices(): OfflineSlice[] {
  const [slices, setSlices] = useState<OfflineSlice[]>(cachedSlices || []);
  useEffect(() => {
    if (cachedSlices) return;
    fetch('/slices/manifest.json')
      .then((r) => (r.ok ? r.json() : { slices: [] }))
      .then((d: any) => {
        const arr: OfflineSlice[] = Array.isArray(d?.slices) ? d.slices : [];
        cachedSlices = arr;
        setSlices(arr);
      })
      .catch(() => {});
  }, []);
  return slices;
}

export function findNearestSliceIndex(slices: OfflineSlice[], normY: number): number {
  if (!slices.length) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < slices.length; i++) {
    const d = Math.abs(slices[i].normY - normY);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

interface SyncCardProps {
  axialValue: number;
  axialEnabled: boolean;
  onJumpAxial: (normY: number) => void;
  compact?: boolean;
}

export function AxialSliceSyncCard({ axialValue, axialEnabled, onJumpAxial, compact = false }: SyncCardProps) {
  const slices = useOfflineSlices();
  const [lightbox, setLightbox] = useState(false);
  const [invertGray, setInvertGray] = useState(true);

  if (!slices.length) return null;

  const idx = findNearestSliceIndex(slices, axialValue);
  const cur = slices[idx];
  const isGrayLineArt = cur.source.includes('Gray');

  return (
    <div className={`slice-sync-card ${compact ? 'compact' : ''}`}>
      <div className="slice-sync-head">
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 12 }}>
          <Layers size={13} /> 真实 CT / 解剖断层联动 ({idx + 1}/{slices.length})
        </span>
        <span className="slice-sync-badge">
          {axialEnabled ? `同步 Y=${Math.round(axialValue * 100)}%` : `参考 Y=${Math.round(cur.normY * 100)}%`}
        </span>
      </div>

      <div
        className="slice-img-wrap"
        onClick={() => setLightbox(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setLightbox(true)}
        title="点击放大高清断层影像"
      >
        <img
          src={cur.file}
          alt={cur.title}
          style={{
            filter: isGrayLineArt && invertGray ? 'invert(0.92) contrast(1.12)' : 'contrast(1.06)',
          }}
        />
        <span className="slice-zoom-pill">
          <ZoomIn size={12} /> 放大
        </span>
      </div>

      <div className="slice-caption">
        <strong>{cur.title}</strong>
        <p>{cur.desc}</p>
        <div className="slice-footer-row">
          <span style={{ fontSize: 10, opacity: 0.65 }}>{cur.source}</span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className="tcm-theme-pill"
              disabled={idx <= 0}
              onClick={() => idx > 0 && onJumpAxial(slices[idx - 1].normY)}
              title="上移至更高断层并同步 3D 剖切面"
            >
              <ChevronLeft size={12} /> 上层
            </button>
            <button
              type="button"
              className="tcm-theme-pill"
              disabled={idx >= slices.length - 1}
              onClick={() => idx < slices.length - 1 && onJumpAxial(slices[idx + 1].normY)}
              title="下移至更低断层并同步 3D 剖切面"
            >
              下层 <ChevronRight size={12} />
            </button>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="slice-strip">
          {slices.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`slice-dot-btn ${i === idx ? 'active' : ''}`}
              onClick={() => onJumpAxial(s.normY)}
            >
              {s.title.split(' ')[0].replace(/\(.*\)/, '').slice(0, 6)}
            </button>
          ))}
        </div>
      )}

      {lightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="books-lightbox" onClick={() => setLightbox(false)} role="dialog" aria-label={cur.title}>
            <div className="books-lightbox-inner" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 820 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div className="tcm-eyebrow">离线断层影像联动 · {cur.source}</div>
                  <strong style={{ fontSize: 16 }}>{cur.title}</strong>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {isGrayLineArt && (
                    <button
                      type="button"
                      className={`tcm-theme-pill ${invertGray ? 'active' : ''}`}
                      onClick={() => setInvertGray((v) => !v)}
                    >
                      {invertGray ? '原色宣纸' : '医学反色'}
                    </button>
                  )}
                  <button type="button" className="tcm-close" onClick={() => setLightbox(false)}>
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div style={{ marginTop: 10, maxHeight: '64vh', overflow: 'auto', borderRadius: 10, background: '#020409', textAlign: 'center' }}>
                <img
                  src={cur.file}
                  alt={cur.title}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '62vh',
                    objectFit: 'contain',
                    filter: isGrayLineArt && invertGray ? 'invert(0.92) contrast(1.12)' : 'contrast(1.06)',
                  }}
                />
              </div>
              <p style={{ marginTop: 10, fontSize: 12.5, lineHeight: 1.55, opacity: 0.9 }}>{cur.desc}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  disabled={idx <= 0}
                  onClick={() => idx > 0 && onJumpAxial(slices[idx - 1].normY)}
                >
                  ← 上一断层（向头侧）
                </button>
                <button
                  type="button"
                  className="tcm-theme-pill active"
                  onClick={() => {
                    onJumpAxial(cur.normY);
                    setLightbox(false);
                  }}
                >
                  同步 3D 剖切到此层面 (Y={Math.round(cur.normY * 100)}%)
                </button>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  disabled={idx >= slices.length - 1}
                  onClick={() => idx < slices.length - 1 && onJumpAxial(slices[idx + 1].normY)}
                >
                  下一断层（向足侧）→
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
