import { recognitionConfig } from "../config/recognition";
import type { MediaPipeHandsInstance } from "./types";

const CDN_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/hands";
const SCRIPT_URL = `${CDN_BASE}/hands.js`;

let loadingPromise: Promise<void> | null = null;

function loadScript(src: string): Promise<void> {
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existing?.dataset.loaded === "true") return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = existing ?? document.createElement("script");
    script.src = src;
    script.crossOrigin = "anonymous";
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => reject(new Error("MediaPipe modeli CDN üzerinden yüklenemedi."));
    if (!existing) document.head.appendChild(script);
  });
}

export async function ensureMediaPipeHands(): Promise<void> {
  if (window.Hands) return;
  loadingPromise ??= loadScript(SCRIPT_URL);
  await loadingPromise;
  if (!window.Hands) {
    throw new Error("MediaPipe Hands başlatılamadı.");
  }
}

export async function createMediaPipeHands(
  onResults: MediaPipeHandsInstance["onResults"] extends (callback: infer Callback) => void ? Callback : never
): Promise<MediaPipeHandsInstance> {
  await ensureMediaPipeHands();
  const Hands = window.Hands;
  if (!Hands) throw new Error("MediaPipe Hands hazır değil.");

  const hands = new Hands({
    locateFile: (file) => `${CDN_BASE}/${file}`
  });
  hands.setOptions(recognitionConfig.mediaPipe);
  hands.onResults(onResults as Parameters<MediaPipeHandsInstance["onResults"]>[0]);
  return hands;
}
