import { useCallback, useEffect, useRef, useState } from "react";
import { type FacingMode, listVideoInputDevices, requestCameraStream, stopMediaStreamTracks } from "./cameraStream";

export type CameraStatus = "idle" | "starting" | "active" | "error";

export interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  error: string | null;
  stream: MediaStream | null;
  facingMode: FacingMode;
  devices: MediaDeviceInfo[];
  start: () => Promise<void>;
  stop: () => void;
  switchFacingMode: () => Promise<void>;
}

function toCameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Kamera izni reddedildi. Tarayıcı ayarlarından kamera iznini açıp tekrar deneyin.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "Bu cihazda kullanılabilir kamera bulunamadı.";
  }
  return error instanceof Error ? error.message : "Kamera başlatılırken beklenmeyen bir hata oluştu.";
}

export function useCamera(initialFacingMode: FacingMode = "user"): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const statusRef = useRef<CameraStatus>("idle");
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const lifecycleIdRef = useRef(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>(initialFacingMode);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  const setCameraStatus = useCallback((nextStatus: CameraStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const stop = useCallback(() => {
    lifecycleIdRef.current += 1;
    startPromiseRef.current = null;
    stopMediaStreamTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus("idle");
  }, [setCameraStatus]);

  const start = useCallback(
    async (forceRestart = false) => {
      if (startPromiseRef.current) return startPromiseRef.current;
      if (!forceRestart && statusRef.current === "active" && streamRef.current) return Promise.resolve();

      const lifecycleId = lifecycleIdRef.current + 1;
      lifecycleIdRef.current = lifecycleId;
      setCameraStatus("starting");
      setError(null);

      const startPromise = (async () => {
        try {
          stopMediaStreamTracks(streamRef.current);
          const nextStream = await requestCameraStream({ facingMode });
          if (lifecycleId !== lifecycleIdRef.current) {
            stopMediaStreamTracks(nextStream);
            return;
          }
          streamRef.current = nextStream;
          setStream(nextStream);
          if (videoRef.current) {
            videoRef.current.srcObject = nextStream;
            await videoRef.current.play();
          }
          if (lifecycleId !== lifecycleIdRef.current) {
            stopMediaStreamTracks(nextStream);
            return;
          }
          setDevices(await listVideoInputDevices());
          setCameraStatus("active");
        } catch (cameraError) {
          if (lifecycleId !== lifecycleIdRef.current) return;
          stopMediaStreamTracks(streamRef.current);
          streamRef.current = null;
          setStream(null);
          setError(toCameraErrorMessage(cameraError));
          setCameraStatus("error");
        } finally {
          if (lifecycleId === lifecycleIdRef.current) {
            startPromiseRef.current = null;
          }
        }
      })();

      startPromiseRef.current = startPromise;
      return startPromiseRef.current;
    },
    [facingMode, setCameraStatus]
  );

  const switchFacingMode = useCallback(async () => {
    setFacingMode((current) => (current === "user" ? "environment" : "user"));
  }, []);

  useEffect(() => {
    if (status === "active") {
      void start(true);
    }
    // Reconnect only after facingMode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return {
    videoRef,
    status,
    error,
    stream,
    facingMode,
    devices,
    start,
    stop,
    switchFacingMode
  };
}
