import { useEffect, useState } from "react";
import type { LessonWord } from "../types/dataset";
import { getLessonStageCount, getReferenceMediaPath } from "../utils/referenceMedia";
import { ImageWithFallback } from "./ImageWithFallback";

interface GuessTaskProps {
  word: LessonWord;
  onSuccess: () => void;
  onExit: () => void;
}

export function GuessTask({ word, onSuccess, onExit }: GuessTaskProps) {
  const stageCount = getLessonStageCount(word);
  const [stage, setStage] = useState(0);
  const [guess, setGuess] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (stageCount <= 1) return undefined;
    const interval = window.setInterval(() => {
      setStage((current) => (current + 1) % stageCount);
    }, 1800);
    return () => window.clearInterval(interval);
  }, [stageCount]);

  function checkGuess() {
    if (guess.trim().toLocaleLowerCase("tr-TR") === word.label.toLocaleLowerCase("tr-TR")) {
      onSuccess();
      return;
    }
    setError("Tahmin eşleşmedi. Tekrar dene.");
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2>İşareti tahmin et</h2>
        <p>
          Aşama {stage + 1} / {stageCount}
        </p>
        <ImageWithFallback src={getReferenceMediaPath(word, stage)} alt="Tahmin görseli" className="guess-image" />
      </section>

      <label className="field">
        <span>Kelime</span>
        <input value={guess} onChange={(event) => setGuess(event.target.value)} placeholder="Tahminini yaz" />
      </label>
      {error && <p className="error-banner">{error}</p>}
      <button className="primary-button" onClick={checkGuess}>
        Tahmin et
      </button>
      <button className="secondary-button" onClick={onExit}>
        Çıkış
      </button>
    </div>
  );
}
