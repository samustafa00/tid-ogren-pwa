import { Download, Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useCamera } from "../camera/useCamera";
import {
  appendCollectedSample,
  clearCollectedSamples,
  countSamplesByLabel,
  createDatasetExport,
  createSampleFromFeatures,
  deleteCollectedSample,
  loadCollectedSamples
} from "../dataset-tools/sampleRecorder";
import { useHandTracker } from "../mediapipe/useHandTracker";
import type { LessonUnit, LessonWord, LiveStageFeatures } from "../types/dataset";
import { getLessonStageCount } from "../utils/referenceMedia";
import { CameraPanel } from "./CameraPanel";

interface DataCollectionPageProps {
  units: LessonUnit[];
  onMessage: (message: string) => void;
}

export function DataCollectionPage({ units, onMessage }: DataCollectionPageProps) {
  const validUnits = units.filter((unit) => unit.words.length > 0);
  const [unitId, setUnitId] = useState(validUnits[0]?.id ?? "");
  const activeUnit = validUnits.find((unit) => unit.id === unitId) ?? validUnits[0];
  const [wordId, setWordId] = useState(activeUnit?.words[0]?.id ?? "");
  const activeWord: LessonWord | undefined = activeUnit?.words.find((word) => word.id === wordId) ?? activeUnit?.words[0];
  const stageCount = activeWord ? getLessonStageCount(activeWord) : 1;
  const [stageId, setStageId] = useState(0);
  const [samples, setSamples] = useState(() => loadCollectedSamples());
  const sampleCounts = countSamplesByLabel(samples);
  const latestFeatures = useRef<LiveStageFeatures | null>(null);
  const camera = useCamera("user");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tracker = useHandTracker({
    enabled: camera.status === "active",
    videoRef: camera.videoRef,
    canvasRef,
    mirrorInput: true,
    onFeatures: (features) => {
      latestFeatures.current = features;
    }
  });

  function handleUnitChange(nextUnitId: string) {
    setUnitId(nextUnitId);
    const nextUnit = validUnits.find((unit) => unit.id === nextUnitId);
    setWordId(nextUnit?.words[0]?.id ?? "");
    setStageId(0);
  }

  function captureSample() {
    if (!activeWord || !latestFeatures.current || latestFeatures.current.handCount === 0) {
      onMessage("Örnek kaydetmek için önce el landmark verisi görülmeli.");
      return;
    }
    const sample = createSampleFromFeatures(activeWord, stageId, latestFeatures.current);
    setSamples(appendCollectedSample(sample));
    onMessage("Landmark örneği kaydedildi.");
  }

  function downloadSamples() {
    const blob = new Blob([createDatasetExport(samples)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tid-landmark-samples-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function clearSamples() {
    clearCollectedSamples();
    setSamples([]);
    onMessage("Yerel örnekler temizlendi.");
  }

  function deleteSample(sampleId: string) {
    setSamples(deleteCollectedSample(sampleId));
    onMessage("Örnek silindi.");
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>Veri toplama modu</h2>
        <p>Bu mod görüntü kaydetmez; yalnızca MediaPipe landmark ve normalize feature JSON verisi kaydeder.</p>
      </section>

      {validUnits.length === 0 ? (
        <p className="error-banner">Veri toplanacak geçerli ünite bulunamadı.</p>
      ) : (
        <>
          <div className="form-grid">
            <label className="field">
              <span>Ünite</span>
              <select value={activeUnit?.id ?? ""} onChange={(event) => handleUnitChange(event.target.value)}>
                {validUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Kelime</span>
              <select
                value={activeWord?.id ?? ""}
                onChange={(event) => {
                  setWordId(event.target.value);
                  setStageId(0);
                }}
              >
                {activeUnit?.words.map((word) => (
                  <option key={word.id} value={word.id}>
                    {word.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Aşama</span>
              <select value={stageId} onChange={(event) => setStageId(Number(event.target.value))}>
                {Array.from({ length: stageCount }, (_, index) => (
                  <option key={index} value={index}>
                    {index + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <CameraPanel camera={camera} canvasRef={canvasRef} trackerStatus={tracker.status} trackerError={tracker.error} />

          <div className="action-row">
            <button className="primary-button" onClick={captureSample}>
              <Save size={18} />
              Örnek kaydet
            </button>
            <button className="secondary-button" onClick={downloadSamples} disabled={samples.length === 0}>
              <Download size={18} />
              JSON indir
            </button>
            <button className="danger-button" onClick={clearSamples} disabled={samples.length === 0}>
              <Trash2 size={18} />
            </button>
          </div>
          <section className="panel">
            <h2>Toplanan örnekler</h2>
            <p>{samples.length} yerel landmark örneği kayıtlı.</p>
            <div className="label-counts">
              {Object.entries(sampleCounts).length === 0 ? (
                <span>Henüz örnek yok.</span>
              ) : (
                Object.entries(sampleCounts).map(([label, count]) => (
                  <span key={label}>
                    {label}: <b>{count}</b>
                  </span>
                ))
              )}
            </div>
          </section>
          {samples.length > 0 && (
            <section className="panel">
              <h2>Son kayıtlar</h2>
              <div className="stack compact">
                {[...samples].reverse().slice(0, 8).map((sample) => (
                  <div className="sample-row" key={sample.id}>
                    <span>
                      <strong>{sample.label}</strong>
                      <small>
                        Aşama {sample.stageId + 1} · {new Date(sample.timestamp).toLocaleString("tr-TR")}
                      </small>
                    </span>
                    <button className="icon-button danger-icon" onClick={() => deleteSample(sample.id)} title="Hatalı örneği sil">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
