import { useEffect, useRef, useState } from 'react';
import { Camera, Eye, RefreshCw, Sparkles, X } from 'lucide-react';

interface ArPassThroughProps {
  active: boolean;
  arXray: boolean;
  showPoints3D: boolean;
  showInternalMeridian: boolean;
  onToggleArXray: (v: boolean) => void;
  onTogglePoints3D: (v: boolean) => void;
  onToggleInternalMeridian: (v: boolean) => void;
  onExit: () => void;
}

type CamStatus = 'starting' | 'live' | 'fallback';

export function ArPassThroughLayer({
  active,
  arXray,
  showPoints3D,
  showInternalMeridian,
  onToggleArXray,
  onTogglePoints3D,
  onToggleInternalMeridian,
  onExit,
}: ArPassThroughProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camStatus, setCamStatus] = useState<CamStatus>('starting');
  const [xrSupported, setXrSupported] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const xr = (navigator as any)?.xr;
    if (xr && typeof xr.isSessionSupported === 'function') {
      xr.isSessionSupported('immersive-ar')
        .then((ok: boolean) => {
          if (!cancelled) setXrSupported(!!ok);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => {
          try {
            tr.stop();
          } catch {}
        });
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!active) {
      stopStream();
      setCamStatus('starting');
      return;
    }

    let cancelled = false;
    setCamStatus('starting');

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setCamStatus('fallback');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCamStatus('live');
      } catch {
        // Graceful fallback to optical AR calibration grid when camera is absent or denied
        if (!cancelled) setCamStatus('fallback');
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [active, facing]);

  useEffect(() => {
    if (active && camStatus === 'live' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      void videoRef.current.play().catch(() => {});
    }
  }, [active, camStatus]);

  if (!active) return null;

  return (
    <>
      {/* Live Rear/Front Camera Feed (always mounted while active so MediaStream binds immediately) + Optical Fallback */}
      <div className="ar-backdrop" aria-hidden="true">
        <video
          ref={videoRef}
          className="ar-video-feed"
          autoPlay
          playsInline
          muted
          style={{ display: camStatus === 'live' ? 'block' : 'none' }}
        />
        {camStatus !== 'live' && (
          <div className="ar-fallback-stage">
            <div className="ar-grid-plane" />
            <div className="ar-reticle" />
          </div>
        )}
      </div>

      {/* Floating AR HUD Control Bar */}
      <div className="ar-hud-bar glass" role="region" aria-label="AR 实景解剖透视控制栏">
        <div className="ar-hud-status">
          <span className={`ar-live-dot ${camStatus === 'live' ? 'live' : 'sim'}`} />
          <strong>
            {camStatus === 'live'
              ? `AR 实景透视 (${facing === 'environment' ? '后置镜头' : '前置镜头'})`
              : camStatus === 'starting'
                ? '正在请求实景摄像头...'
                : 'AR 空间标定网格（无摄像头模拟实景）'}
          </strong>
          {xrSupported && <span className="ar-xr-chip">WebXR 就绪</span>}
        </div>
        <div className="ar-hud-actions">
          {camStatus === 'live' && (
            <button
              type="button"
              className="tcm-theme-pill"
              onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
              title="切换前后置摄像头"
            >
              <RefreshCw size={12} /> 切镜头
            </button>
          )}
          <button
            type="button"
            className={`tcm-theme-pill ${arXray ? 'active' : ''}`}
            onClick={() => onToggleArXray(!arXray)}
          >
            <Eye size={12} /> 肌层透视
          </button>
          <button
            type="button"
            className={`tcm-theme-pill ${showPoints3D ? 'active' : ''}`}
            onClick={() => onTogglePoints3D(!showPoints3D)}
          >
            <Camera size={12} /> 经穴叠加
          </button>
          <button
            type="button"
            className={`tcm-theme-pill ${showInternalMeridian ? 'active' : ''}`}
            onClick={() => onToggleInternalMeridian(!showInternalMeridian)}
          >
            <Sparkles size={12} /> 内景脏腑
          </button>
          <button type="button" className="tcm-action-btn" onClick={onExit} style={{ padding: '5px 12px', fontSize: 12 }}>
            <X size={13} /> 退出 AR
          </button>
        </div>
      </div>
    </>
  );
}
