import { Brain, HeartPulse, Video } from "lucide-react";
import type { LessonUnit, LessonWord } from "../types/dataset";
import { pickGuessWord, pickTaskWord } from "../quiz/quizService";

interface TasksPageProps {
  units: LessonUnit[];
  lives: number;
  onStartPracticeTask: (word: LessonWord) => void;
  onStartGuessTask: (word: LessonWord) => void;
  onMessage: (message: string) => void;
}

export function TasksPage({ units, lives, onStartPracticeTask, onStartGuessTask, onMessage }: TasksPageProps) {
  const canEarnLife = lives < 5;

  function pickOrWarn(action: (word: LessonWord) => void, kind: "practice" | "guess") {
    if (!canEarnLife) {
      onMessage("Canın dolu. Görevleri can kazanmak için saklayabilirsin.");
      return;
    }
    const word = kind === "practice" ? pickTaskWord(units) : pickGuessWord(units);
    if (!word) {
      onMessage("Görev için geçerli veri bulunamadı.");
      return;
    }
    action(word);
  }

  return (
    <div className="stack">
      <section className="task-hero">
        <span className="task-hero-icon">
          <HeartPulse size={24} />
        </span>
        <div>
          <span className="eyebrow">Görev merkezi</span>
          <h2>Canlarını yenile</h2>
          <p>Kısa görevleri tamamla, demo modunda can kazan.</p>
        </div>
        <strong>{lives}/5</strong>
      </section>

      <div className="task-grid">
        <button className="task-card task-card-blue" onClick={() => pickOrWarn(onStartPracticeTask, "practice")}>
          <span className="task-icon">
            <Video size={24} />
          </span>
          <span>
            <strong>İşaret pratiği</strong>
            <small>Rastgele bir işareti kamera karşısında yap.</small>
          </span>
          <b>+1 can</b>
        </button>

        <button className="task-card task-card-teal" onClick={() => pickOrWarn(onStartGuessTask, "guess")}>
          <span className="task-icon">
            <Brain size={24} />
          </span>
          <span>
            <strong>İşareti tahmin et</strong>
            <small>Görseldeki işaretin kelimesini yaz.</small>
          </span>
          <b>+1 can</b>
        </button>
      </div>
    </div>
  );
}
