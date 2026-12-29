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
    if (!active) return;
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

  const exportCompositePng = () => {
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
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.font = `bold ${Math.max(14, Math.round(w * 0.014))}px system-ui, sans-serif`;
      ctx.fillText('岐黄3D解剖 Pro 2.0 · 教学标注图', 20, h - 20);

      const url = out.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `anatomy-pro-note-${Date.now()}.png`;
      a.click();
      setSnapTip('已导出高清 PNG 截图');
      setTimeout(() => setSnapTip(''), 2200);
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
        <button type="button" className="tcm-theme-pill active" onClick={exportCompositePng}>
          <Camera size={13} /> 导出高清图
        </button>
        <button type="button" className="tcm-close" style={{ width: 28, height: 28 }} onClick={onClose} aria-label="退出画笔">
          <X size={15} />
        </button>
        {snapTip && <span style={{ fontSize: 11, color: '#34d399', fontWeight: 600 }}>{snapTip}</span>}
      </div>
    </div>
  );
}
