import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, X, Layers, ChevronLeft, ChevronRight, Crosshair, Eye, EyeOff } from 'lucide-react';

export type SlicePlane = 'axial' | 'sagittal' | 'coronal';

export interface SliceHotspot {
  label: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  query: string;
}

export interface OfflineSlice {
  id: string;
  plane?: SlicePlane;
  file: string;
  normY: number;
  normPos?: number;
  title: string;
  desc: string;
  license: string;
  source: string;
  hotspots?: SliceHotspot[];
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

export function sliceNormPosition(s: OfflineSlice): number {
  return typeof s.normPos === 'number' ? s.normPos : s.normY;
}

export function findNearestSliceIndex(slices: OfflineSlice[], normVal: number): number {
  if (!slices.length) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < slices.length; i++) {
    const d = Math.abs(sliceNormPosition(slices[i]) - normVal);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

const PLANE_META: Record<
  SlicePlane,
  { label: string; short: string; axisCode: string; prevLabel: string; nextLabel: string }
> = {
  axial: { label: '横断面 Axial', short: '横断', axisCode: 'Y', prevLabel: '上层', nextLabel: '下层' },
  sagittal: { label: '矢状面 Sagittal', short: '矢状', axisCode: 'X', prevLabel: '右移', nextLabel: '左移' },
  coronal: { label: '冠状面 Coronal', short: '冠状', axisCode: 'Z', prevLabel: '后移', nextLabel: '前移' },
};

interface MultiPlanarSyncProps {
  axialValue: number;
  axialEnabled: boolean;
  sagittalValue?: number;
  sagittalEnabled?: boolean;
  coronalValue?: number;
  coronalEnabled?: boolean;
  onJumpPlane?: (plane: SlicePlane, normPos: number) => void;
  onJumpAxial?: (normY: number) => void;
  onFocusOrganQuery?: (query: string, label: string) => void;
  compact?: boolean;
}

export function MultiPlanarSliceSyncCard({
  axialValue,
  axialEnabled,
  sagittalValue = 0.5,
  sagittalEnabled = false,
  coronalValue = 0.5,
  coronalEnabled = false,
  onJumpPlane,
  onJumpAxial,
  onFocusOrganQuery,
  compact = false,
}: MultiPlanarSyncProps) {
  const allSlices = useOfflineSlices();
  const [plane, setPlane] = useState<SlicePlane>('axial');
  const [lightbox, setLightbox] = useState(false);
  const [invertGray, setInvertGray] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);

  // Auto-select whichever single plane was just enabled if the user switched clipping axes
  useEffect(() => {
    if (sagittalEnabled && !axialEnabled && !coronalEnabled) setPlane('sagittal');
    else if (coronalEnabled && !axialEnabled && !sagittalEnabled) setPlane('coronal');
    else if (axialEnabled && !sagittalEnabled && !coronalEnabled) setPlane('axial');
  }, [axialEnabled, sagittalEnabled, coronalEnabled]);

  const byPlane = useMemo(() => {
    const map: Record<SlicePlane, OfflineSlice[]> = { axial: [], sagittal: [], coronal: [] };
    for (const s of allSlices) {
      const p: SlicePlane = s.plane === 'sagittal' || s.plane === 'coronal' ? s.plane : 'axial';
      map[p].push(s);
    }
    return map;
  }, [allSlices]);

  const slices = byPlane[plane].length ? byPlane[plane] : byPlane.axial;
  if (!slices.length) return null;

  const activeVal = plane === 'sagittal' ? sagittalValue : plane === 'coronal' ? coronalValue : axialValue;
  const activeEnabled =
    plane === 'sagittal' ? sagittalEnabled : plane === 'coronal' ? coronalEnabled : axialEnabled;
  const idx = findNearestSliceIndex(slices, activeVal);
  const cur = slices[idx];
  const curPos = sliceNormPosition(cur);
  const meta = PLANE_META[plane];
  const isGrayLineArt = cur.source.includes('Gray');
  const hotspots = cur.hotspots || [];

  const jumpTo = (targetPlane: SlicePlane, pos: number) => {
    if (onJumpPlane) {
      onJumpPlane(targetPlane, pos);
    } else if (targetPlane === 'axial' && onJumpAxial) {
      onJumpAxial(pos);
    }
  };

  const handleHotspotClick = (hs: SliceHotspot) => {
    onFocusOrganQuery?.(hs.query, hs.label);
    setLightbox(false);
  };

  return (
    <div className={`slice-sync-card ${compact ? 'compact' : ''}`}>
      <div className="slice-sync-head">
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 12 }}>
          <Layers size={13} /> 三维多平面 CT / 断层联动 ({idx + 1}/{slices.length})
        </span>
        <span className="slice-sync-badge">
          {activeEnabled
            ? `同步 ${meta.axisCode}=${Math.round(activeVal * 100)}%`
            : `参考 ${meta.axisCode}=${Math.round(curPos * 100)}%`}
        </span>
      </div>

      {/* Multi-planar switcher: Axial / Sagittal / Coronal */}
      <div className="slice-plane-tabs" role="tablist" aria-label="CT断层切面切换">
        {(['axial', 'sagittal', 'coronal'] as SlicePlane[]).map((p) => {
          const count = byPlane[p].length;
          if (!count) return null;
          return (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={plane === p}
              className={`slice-plane-tab ${plane === p ? 'active' : ''}`}
              onClick={() => setPlane(p)}
            >
              {PLANE_META[p].short} ({count})
            </button>
          );
        })}
        {hotspots.length > 0 && (
          <button
            type="button"
            className={`slice-plane-tab ${showHotspots ? 'active' : ''}`}
            onClick={() => setShowHotspots((v) => !v)}
            title={showHotspots ? '隐藏器官热点标注' : '显示器官热点标注'}
            style={{ marginLeft: 'auto' }}
          >
            {showHotspots ? <Eye size={11} /> : <EyeOff size={11} />} 热点
          </button>
        )}
      </div>

      <div
        className="slice-img-wrap"
        onClick={() => setLightbox(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setLightbox(true)}
        title="点击放大高清断层影像，或点击器官热点直达 3D 模型"
      >
        <img
          src={cur.file}
          alt={cur.title}
          style={{
            filter: isGrayLineArt && invertGray ? 'invert(0.92) contrast(1.12)' : 'contrast(1.06)',
          }}
        />
        {showHotspots &&
          hotspots.map((hs) => (
            <button
              key={`${cur.id}-${hs.label}`}
              type="button"
              className="slice-hotspot-pin"
              style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
              onClick={(e) => {
                e.stopPropagation();
                handleHotspotClick(hs);
              }}
              title={`点击在 3D 模型中定位：${hs.label}`}
            >
              <span className="slice-hotspot-dot" />
              <span className="slice-hotspot-lbl">{hs.label}</span>
            </button>
          ))}
        <span className="slice-zoom-pill">
          <ZoomIn size={12} /> 放大
        </span>
      </div>

      {/* Clickable organ hotspot chips for fast mobile jump to 3D organ */}
      {hotspots.length > 0 && onFocusOrganQuery && (
        <div className="slice-hotspot-chips">
          {hotspots.map((hs) => (
            <button
              key={`chip-${cur.id}-${hs.label}`}
              type="button"
              className="slice-hotspot-chip"
              onClick={() => handleHotspotClick(hs)}
              title={`直达 3D 结构：${hs.label}`}
            >
              <Crosshair size={10} /> {hs.label}
            </button>
          ))}
        </div>
      )}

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
              onClick={() => idx > 0 && jumpTo(plane, sliceNormPosition(slices[idx - 1]))}
              title={`切换至${meta.prevLabel}并同步 3D 剖切面`}
            >
              <ChevronLeft size={12} /> {meta.prevLabel}
            </button>
            <button
              type="button"
              className="tcm-theme-pill"
              disabled={idx >= slices.length - 1}
              onClick={() => idx < slices.length - 1 && jumpTo(plane, sliceNormPosition(slices[idx + 1]))}
              title={`切换至${meta.nextLabel}并同步 3D 剖切面`}
            >
              {meta.nextLabel} <ChevronRight size={12} />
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
              onClick={() => jumpTo(plane, sliceNormPosition(s))}
            >
              {s.title.split('：')[0].split(' ')[0].replace(/\(.*\)/, '').slice(0, 6)}
            </button>
          ))}
        </div>
      )}

      {lightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="books-lightbox" onClick={() => setLightbox(false)} role="dialog" aria-label={cur.title}>
            <div className="books-lightbox-inner" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 860 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div className="tcm-eyebrow">
                    多平面离线 CT / 解剖联动 · {meta.label} · {cur.source}
                  </div>
                  <strong style={{ fontSize: 16 }}>{cur.title}</strong>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {hotspots.length > 0 && (
                    <button
                      type="button"
                      className={`tcm-theme-pill ${showHotspots ? 'active' : ''}`}
                      onClick={() => setShowHotspots((v) => !v)}
                    >
                      {showHotspots ? '隐藏热点' : '显示热点'}
                    </button>
                  )}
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
              <div
                style={{
                  marginTop: 10,
                  maxHeight: '64vh',
                  overflow: 'auto',
                  borderRadius: 10,
                  background: '#020409',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
                  <img
                    src={cur.file}
                    alt={cur.title}
                    style={{
                      display: 'block',
                      maxWidth: '100%',
                      maxHeight: '62vh',
                      objectFit: 'contain',
                      filter: isGrayLineArt && invertGray ? 'invert(0.92) contrast(1.12)' : 'contrast(1.06)',
                    }}
                  />
                  {showHotspots &&
                    hotspots.map((hs) => (
                      <button
                        key={`lb-${cur.id}-${hs.label}`}
                        type="button"
                        className="slice-hotspot-pin lb"
                        style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                        onClick={() => handleHotspotClick(hs)}
                        title={`在 3D 人体中高亮定位：${hs.label}`}
                      >
                        <span className="slice-hotspot-dot" />
                        <span className="slice-hotspot-lbl">{hs.label}</span>
                      </button>
                    ))}
                </div>
              </div>
              <p style={{ marginTop: 10, fontSize: 12.5, lineHeight: 1.55, opacity: 0.9 }}>{cur.desc}</p>
              {hotspots.length > 0 && onFocusOrganQuery && (
                <div className="slice-hotspot-chips" style={{ marginTop: 6 }}>
                  {hotspots.map((hs) => (
                    <button
                      key={`lb-chip-${cur.id}-${hs.label}`}
                      type="button"
                      className="slice-hotspot-chip"
                      onClick={() => handleHotspotClick(hs)}
                    >
                      <Crosshair size={11} /> 3D定位：{hs.label}
                    </button>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  disabled={idx <= 0}
                  onClick={() => idx > 0 && jumpTo(plane, sliceNormPosition(slices[idx - 1]))}
                >
                  ← {meta.prevLabel}
                </button>
                <button
                  type="button"
                  className="tcm-theme-pill active"
                  onClick={() => {
                    jumpTo(plane, curPos);
                    setLightbox(false);
                  }}
                >
                  同步 3D {meta.short}剖切到此层面 ({meta.axisCode}={Math.round(curPos * 100)}%)
                </button>
                <button
                  type="button"
                  className="tcm-theme-pill"
                  disabled={idx >= slices.length - 1}
                  onClick={() => idx < slices.length - 1 && jumpTo(plane, sliceNormPosition(slices[idx + 1]))}
                >
                  {meta.nextLabel} →
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export function AxialSliceSyncCard(props: {
  axialValue: number;
  axialEnabled: boolean;
  onJumpAxial: (normY: number) => void;
  compact?: boolean;
}) {
  return <MultiPlanarSliceSyncCard {...props} />;
}
