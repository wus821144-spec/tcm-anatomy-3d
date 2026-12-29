import { useEffect, useRef, useState } from 'react';
import { Camera, Eraser, Undo2, X } from 'lucide-react';

interface Stroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

const PEN_COLORS = [
  { id: 'red', hex: '#ef4444', label: '朱红' },
  { id: 'amber', hex: '#f59e0b', label: '琥珀金' },
  { id: 'cyan', hex: '#38bdf8', label: '天青' },
  { id: 'emerald', hex: '#10b981', label: '翠玉' },
  { id: 'white', hex: '#ffffff', label: '纯白' },
];

export function DrawAnnotationOverlay({
  active,
  onClose,
}: {
  active: boolean;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState('#f59e0b');
  const [lineWidth, setLineWidth] = useState(3.5);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const drawingRef = useRef<Stroke | null>(null);
  const [snapTip, setSnapTip] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const redraw = (list: Stroke[], current?: Stroke | null) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const all = current ? [...list, current] : list;
    for (const s of all) {
      if (s.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!active) {
      setPreviewUrl(null);
      return;
    }
    const cv = canvasRef.current;
    if (!cv) return;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = window.innerWidth * dpr;
      cv.height = window.innerHeight * dpr;
      const ctx = cv.getContext('2d');
      ctx?.scale(dpr, dpr);
      redraw(strokes);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [active]);

  useEffect(() => {
    redraw(strokes);
  }, [strokes]);

  if (!active) return null;

  const exportCompositePng = async () => {
    try {
      const webglCanvas = document.getElementById('anatomy-webgl-canvas') as HTMLCanvasElement | null;
      const drawCanvas = canvasRef.current;
      const out = document.createElement('canvas');
      const w = webglCanvas?.width || window.innerWidth;
      const h = webglCanvas?.height || window.innerHeight;
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return;
      if (webglCanvas) ctx.drawImage(webglCanvas, 0, 0, w, h);
      if (drawCanvas) ctx.drawImage(drawCanvas, 0, 0, w, h);

      // Subtle academic watermark
      ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.font = `bold ${Math.max(14, Math.round(w * 0.014))}px system-ui, sans-serif`;
      ctx.fillText('岐黄3D解剖 Pro 2.5 · 教学标注图', 20, h - 20);

      const url = out.toDataURL('image/png');
      const filename = `anatomy-pro25-note-${Date.now()}.png`;

      // Try native Web Share API on Android / mobile WebView first
      let shared = false;
      if (typeof navigator !== 'undefined' && 'share' in navigator && 'canShare' in navigator) {
        try {
          const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
          if (blob) {
            const file = new File([blob], filename, { type: 'image/png' });
            if ((navigator as any).canShare?.({ files: [file] })) {
              await (navigator as any).share({ files: [file], title: '岐黄3D解剖 Pro 2.5 标注图' });
              shared = true;
            }
          }
        } catch {
          // Fallback to download + in-app preview modal
        }
      }

      if (!shared) {
        try {
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch {}
        setPreviewUrl(url);
      }

      setSnapTip(shared ? '已调起系统分享' : '已生成高清标注图');
      setTimeout(() => setSnapTip(''), 2500);
    } catch {
      setSnapTip('导出失败，请重试');
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 48, pointerEvents: 'none' }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100vw',
          height: '100vh',
          pointerEvents: 'auto',
          touchAction: 'none',
          cursor: 'crosshair',
        }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drawingRef.current = { color, width: lineWidth, points: [{ x: e.clientX, y: e.clientY }] };
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          drawingRef.current.points.push({ x: e.clientX, y: e.clientY });
          redraw(strokes, drawingRef.current);
        }}
        onPointerUp={() => {
          if (drawingRef.current && drawingRef.current.points.length > 1) {
            const done = drawingRef.current;
            setStrokes((prev) => [...prev, done]);
          }
          drawingRef.current = null;
        }}
      />

      <div
        className="glass"
        style={{
          position: 'fixed',
          top: 'max(68px, env(safe-area-inset-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderRadius: 999,
          flexWrap: 'wrap',
          justifyContent: 'center',
          maxWidth: '94vw',
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-hex)' }}>3D 画笔模式</span>
        {PEN_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setColor(c.hex)}
            aria-label={c.label}
            style={{
              width: 20,
              height: 20,
              borderRadius: '50%',
              background: c.hex,
              border: color === c.hex ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.25)',
              boxShadow: color === c.hex ? `0 0 10px ${c.hex}` : 'none',
              cursor: 'pointer',
            }}
          />
        ))}
        <button
          type="button"
          className="tcm-theme-pill"
          onClick={() => setLineWidth((w) => (w >= 6 ? 2 : w + 2))}
        >
          线宽 {lineWidth}px
        </button>
        <button
          type="button"
          className="tcm-theme-pill"
          onClick={() => setStrokes((s) => s.slice(0, -1))}
          title="撤销一笔"
        >
          <Undo2 size={13} /> 撤销
        </button>
        <button type="button" className="tcm-theme-pill" onClick={() => setStrokes([])} title="清空画板">
          <Eraser size={13} /> 清空
        </button>
        <button type="button" className="tcm-theme-pill active" onClick={() => void exportCompositePng()}>
          <Camera size={13} /> 导出高清图
        </button>
        <button type="button" className="tcm-close" style={{ width: 28, height: 28 }} onClick={onClose} aria-label="退出画笔">
          <X size={15} />
        </button>
        {snapTip && <span style={{ fontSize: 11, color: '#34d399', fontWeight: 600 }}>{snapTip}</span>}
      </div>

      {previewUrl && (
        <div
          className="books-lightbox"
          style={{ pointerEvents: 'auto' }}
          onClick={() => setPreviewUrl(null)}
          role="dialog"
          aria-label="教学标注高清图预览"
        >
          <div className="books-lightbox-inner" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 720 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div className="tcm-eyebrow">岐黄3D解剖 Pro 2.5 · 高清标注导出</div>
                <strong style={{ fontSize: 14 }}>桌面端已自动下载；手机端可长按下方图片保存或截图分享</strong>
              </div>
              <button type="button" className="tcm-close" onClick={() => setPreviewUrl(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ marginTop: 10, maxHeight: '64dvh', overflow: 'auto', borderRadius: 10, background: '#020409', textAlign: 'center' }}>
              <img
                src={previewUrl}
                alt="岐黄3D解剖教学标注图"
                style={{ maxWidth: '100%', maxHeight: '62dvh', objectFit: 'contain', userSelect: 'auto' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
              <a
                href={previewUrl}
                download={`anatomy-pro25-note-${Date.now()}.png`}
                className="tcm-action-btn"
                style={{ textDecoration: 'none' }}
              >
                <Camera size={13} /> 重新下载 PNG
              </a>
              <button type="button" className="tcm-theme-pill" onClick={() => setPreviewUrl(null)}>
                关闭预览
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
