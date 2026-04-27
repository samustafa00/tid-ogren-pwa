import { useEffect, useRef, useState } from "react";
import { drawHandsOverlay } from "../landmark-processing/draw";
import { mediaPipeResultsToFeatures } from "../landmark-processing/normalize";
import type { LiveStageFeatures } from "../types/dataset";
import { createMediaPipeHands } from "./loadMediaPipe";

export interface UseHandTrackerOptions {
  enabled: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  mirrorInput?: boolean;
  onFeatures: (features: LiveStageFeatures) => void;
}

export interface UseHandTrackerResult {
  status: "idle" | "loading" | "active" | "error";
  error: string | null;
}

export function useHandTracker({
  enabled,
  videoRef,
  canvasRef,
  mirrorInput = true,
  onFeatures
}: UseHandTrackerOptions): UseHandTrackerResult {
  const [status, setStatus] = useState<UseHandTrackerResult["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const callbackRef = useRef(onFeatures);
  const processingRef = useRef(false);

  callbackRef.current = onFeatures;

  useEffect(() => {
    if (!enabled) {
      setStatus("idle");
      return;
    }

    let cancelled = false;
    let animationFrame = 0;
    let lastCanvasWidth = 0;
    let lastCanvasHeight = 0;
    let handsInstance: Awaited<ReturnType<typeof createMediaPipeHands>> | null = null;

    async function startTracking() {
      setStatus("loading");
      setError(null);
      try {
        handsInstance = await createMediaPipeHands((results) => {
          if (cancelled) return;
          const features = mediaPipeResultsToFeatures(results, mirrorInput);
          callbackRef.current(features);

          const canvas = canvasRef.current;
          const video = videoRef.current;
          if (!canvas || !video) return;
          const width = video.videoWidth || 640;
          const height = video.videoHeight || 480;
          if (width !== lastCanvasWidth || height !== lastCanvasHeight) {
            canvas.width = width;
            canvas.height = height;
            lastCanvasWidth = width;
            lastCanvasHeight = height;
          }
          const context = canvas.getContext("2d");
          if (context) drawHandsOverlay(context, features.hands, width, height, mirrorInput);
        });
        if (cancelled) return;
        setStatus("active");

        const loop = async () => {
          if (cancelled || !handsInstance) return;
          const video = videoRef.current;
          if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !processingRef.current) {
            processingRef.current = true;
            try {
              await handsInstance.send({ image: video });
            } finally {
              processingRef.current = false;
            }
          }
          animationFrame = requestAnimationFrame(loop);
        };
        animationFrame = requestAnimationFrame(loop);
      } catch (trackerError) {
        setStatus("error");
        setError(trackerError instanceof Error ? trackerError.message : "MediaPipe yüklenirken hata oluştu.");
      }
    }

    void startTracking();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      processingRef.current = false;
      handsInstance?.close?.();
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [canvasRef, enabled, mirrorInput, videoRef]);

  return { status, error };
}
