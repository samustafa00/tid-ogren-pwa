import { useEffect, useMemo, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { useCamera } from "../camera/useCamera";
import { evaluateWordStageWithCompetition } from "../classifier/templateClassifier";
import { PredictionSmoother } from "../classifier/predictionSmoother";
import { recognitionConfig } from "../config/recognition";
import { useHandTracker } from "../mediapipe/useHandTracker";
import type { LessonWord, LiveStageFeatures } from "../types/dataset";
import { getLessonStageCount, getReferenceMediaPath, getReferenceQualityLabel, hasUsableReferenceMedia } from "../utils/referenceMedia";
import { CameraPanel } from "./CameraPanel";
import { ImageWithFallback } from "./ImageWithFallback";

interface StudySessionProps {
  word: LessonWord;
  mode: "practice" | "task" | "quiz" | "collect-preview";
  questionLabel?: string;
  onComplete: (points: number) => void;
  onExit: () => void;
  onFeatures?: (features: LiveStageFeatures) => void;
  onUseHint?: () => boolean;
  autoStartCamera?: boolean;
  candidateWords: LessonWord[];
}

export function StudySession({
  word,
  mode,
  questionLabel,
  onComplete,
  onExit,
  onFeatures,
  onUseHint,
  autoStartCamera = false,
  candidateWords
}: StudySessionProps) {
  const camera = useCamera("user");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentStageRef = useRef(0);
  const completedRef = useRef(false);
  const wordStartRef = useRef(Date.now());
  const featureHistoryRef = useRef<LiveStageFeatures[]>([]);
  const stageCount = getLessonStageCount(word);
  const [currentStage, setCurrentStage] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [message, setMessage] = useState("Kamerayı aç ve işareti GIF'teki konum ve hareketle yap.");
  const [showHint, setShowHint] = useState(false);
  const smoother = useMemo(() => new PredictionSmoother(), [word.id, mode]);

  useEffect(() => {
    if (!autoStartCamera || camera.status !== "idle") return;
    void camera.start();
  }, [autoStartCamera, camera.status, camera.start]);

  function completeStage(stageIndex: number) {
    smoother.reset();
    featureHistoryRef.current = [];
    if (stageIndex < stageCount - 1) {
      const nextStage = stageIndex + 1;
      currentStageRef.current = nextStage;
      setCurrentStage(nextStage);
      setConfidence(0);
      setShowHint(false);
      setMessage("Harika. Sıradaki aşamaya geç.");
      return;
    }

    completedRef.current = true;
    const seconds = (Date.now() - wordStartRef.current) / 1000;
    const points = mode === "task" ? 0 : stageCount * 50 + Math.max(0, Math.floor(15 - seconds)) * 5;
    setMessage(mode === "task" ? "Görev tamamlandı." : "İşaret tamamlandı.");
    camera.stop();
    window.setTimeout(() => onComplete(points), 700);
  }

  const tracker = useHandTracker({
    enabled: camera.status === "active",
    videoRef: camera.videoRef,
    canvasRef,
    mirrorInput: true,
    onFeatures: (features) => {
      onFeatures?.(features);
      if (completedRef.current) return;

      featureHistoryRef.current.push(features);
      while (featureHistoryRef.current.length > recognitionConfig.liveHistoryWindow) {
        featureHistoryRef.current.shift();
      }

      const stageIndex = currentStageRef.current;
      const prediction = evaluateWordStageWithCompetition(
        word,
        stageIndex,
        features,
        candidateWords,
        featureHistoryRef.current
      );
      const smoothed = smoother.add(prediction);
      setConfidence(smoothed.confidence);
      setMessage(smoothed.message);

      if (!smoothed.accepted) return;
      completeStage(stageIndex);
    }
  });

  const hintPath = getReferenceMediaPath(word, currentStage);
  const hintQuality = getReferenceQualityLabel(word, currentStage);

  function handleHint() {
    if (showHint) {
      setShowHint(false);
      return;
    }
    if (!hasUsableReferenceMedia(word, currentStage)) {
      setMessage("Bu aşama için ipucu görseli yok; can harcanmadı.");
      return;
    }
    if (onUseHint && !onUseHint()) {
      setMessage("İpucu için yeterli can yok.");
      return;
    }
    setShowHint(true);
  }

  function exit() {
    featureHistoryRef.current = [];
    camera.stop();
    onExit();
  }

  return (
    <div className="stack">
      <section className="session-header">
        <span>{questionLabel ?? (mode === "quiz" ? "Sınav modu" : mode === "task" ? "Görev modu" : "Alıştırma")}</span>
        <strong>{word.label}</strong>
        <small>
          Aşama {currentStage + 1} / {stageCount}
        </small>
      </section>

      <CameraPanel
        camera={camera}
        canvasRef={canvasRef}
        trackerStatus={tracker.status}
        trackerError={tracker.error}
        autoStart={autoStartCamera}
      />

      <section className="feedback-panel">
        <div className="confidence">
          <span style={{ width: `${Math.round(confidence * 100)}%` }} />
        </div>
        <p>{message}</p>
        {confidence > 0 && <small>Güven: %{Math.round(confidence * 100)}</small>}
      </section>

      {showHint && (
        <section className="hint-panel">
          <span>İpucu · Aşama {currentStage + 1}</span>
          <small>{hintQuality}</small>
          <ImageWithFallback src={hintPath} alt={`${word.label} işareti ipucu`} className="hint-image" />
        </section>
      )}

      <div className="action-row">
        <button className="secondary-button" onClick={handleHint}>
          <HelpCircle size={18} />
          İpucu
        </button>
        <button className="danger-button" onClick={exit}>
          Çıkış
        </button>
      </div>
    </div>
  );
}
