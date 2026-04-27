import { useEffect, useState } from "react";
import { Camera, CameraOff, RefreshCw, RotateCcw } from "lucide-react";
import type { UseCameraResult } from "../camera/useCamera";

interface CameraPanelProps {
  camera: UseCameraResult;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  trackerStatus: string;
  trackerError: string | null;
  autoStart?: boolean;
}

function trackerStatusLabel(status: string): string {
  if (status === "loading") return "Model yükleniyor";
  if (status === "active") return "Algılama aktif";
  if (status === "error") return "Model hatası";
  return "Hazır değil";
}

export function CameraPanel({ camera, canvasRef, trackerStatus, trackerError, autoStart = false }: CameraPanelProps) {
  const [autoStartStuck, setAutoStartStuck] = useState(false);
  const isActive = camera.status === "active";
  const isStarting = camera.status === "starting";
  const showRetry = autoStart && (camera.status === "error" || autoStartStuck);
  const showManualStart = (!autoStart && !isStarting) || showRetry;

  useEffect(() => {
    setAutoStartStuck(false);
    if (!autoStart || isActive || camera.status === "error") return undefined;

    const timeout = window.setTimeout(() => setAutoStartStuck(true), 4500);
    return () => window.clearTimeout(timeout);
  }, [autoStart, camera.status, isActive]);

  function handleStart() {
    setAutoStartStuck(false);
    void camera.start();
  }

  return (
    <section className="camera-shell" aria-label="Kamera alanı">
      {!isActive && (
        <div className="camera-instructions">
          <h2>{showRetry ? "Kamera bekliyor" : isStarting || autoStart ? "Kamera açılıyor" : "Kamera hazırlanıyor"}</h2>
          <p>İyi ışıkta yüz/omuz hizan görünsün; işareti ipucundaki konum ve hareketle yap.</p>
          {showManualStart ? (
            <button className="primary-button" onClick={handleStart}>
              <Camera size={18} />
              {showRetry ? "Tekrar dene" : "Kamerayı başlat"}
            </button>
          ) : (
            <RefreshCw className="spin" size={22} />
          )}
        </div>
      )}

      <video ref={camera.videoRef} className="camera-video" playsInline muted autoPlay aria-hidden={!isActive} />
      <canvas ref={canvasRef} className="camera-canvas" />

      <div className="camera-toolbar">
        {isActive ? (
          <button className="icon-button" onClick={camera.stop} title="Kamerayı kapat">
            <CameraOff size={18} />
          </button>
        ) : autoStart && !showRetry ? (
          <span className="icon-button is-passive" title="Kamera otomatik açılıyor">
            <RefreshCw className="spin" size={18} />
          </span>
        ) : (
          <button className="icon-button" onClick={handleStart} title={showRetry ? "Tekrar dene" : "Kamerayı başlat"} disabled={isStarting}>
            <Camera size={18} />
          </button>
        )}
        <button className="icon-button" onClick={() => void camera.switchFacingMode()} title="Ön/arka kamerayı değiştir">
          <RotateCcw size={18} />
        </button>
        <span className="camera-status">
          {camera.facingMode === "user" ? "Ön kamera" : "Arka kamera"} · {trackerStatusLabel(trackerStatus)}
        </span>
        {isStarting && <RefreshCw className="spin" size={16} />}
      </div>

      {(camera.error || trackerError) && <p className="error-banner">{camera.error ?? trackerError}</p>}
    </section>
  );
}
