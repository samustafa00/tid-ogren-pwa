import { Camera, TimerReset } from "lucide-react";
import type { LessonUnit, LessonWord } from "../types/dataset";

interface WordListProps {
  unit: LessonUnit;
  onPractice: (word: LessonWord) => void;
  onQuiz: () => void;
  onBack: () => void;
}

export function WordList({ unit, onPractice, onQuiz, onBack }: WordListProps) {
  const practiceCount = unit.words.filter((word) => word.hasValidStages).length;

  return (
    <div className="stack">
      <section className="section-heading">
        <div>
          <span className="eyebrow">Ünite</span>
          <h2>{unit.title}</h2>
          <p>{practiceCount === 0 ? "Bu ünite için kamera alıştırması yok." : `${practiceCount} kamera alıştırması hazır.`}</p>
        </div>
      </section>

      <button className="wide-action" onClick={onQuiz} disabled={practiceCount === 0}>
        <span>Sınava başla</span>
        <TimerReset size={20} />
      </button>

      <div className="word-grid">
        {unit.words.map((word) => (
          <button key={word.id} className="word-card" onClick={() => onPractice(word)} disabled={!word.hasValidStages}>
            <Camera size={18} />
            <span>{word.label}</span>
            <small>{word.isDynamic ? "Kamera alıştırması · hareketli" : "Kamera alıştırması"}</small>
          </button>
        ))}
      </div>

      <button className="secondary-button" onClick={onBack}>
        Geri dön
      </button>
    </div>
  );
}
