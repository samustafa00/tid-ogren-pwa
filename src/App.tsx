import { useEffect, useMemo, useState } from "react";
import { Heart, LogIn, Star, UserRound } from "lucide-react";
import { useAuth } from "./auth/useAuth";
import { BottomNav, type AppPage } from "./components/BottomNav";
import { DataCollectionPage } from "./components/DataCollectionPage";
import { GuessTask } from "./components/GuessTask";
import { ScorePage } from "./components/ScorePage";
import { StudySession } from "./components/StudySession";
import { TasksPage } from "./components/TasksPage";
import { UnitList } from "./components/UnitList";
import { WordList } from "./components/WordList";
import { loadLessons } from "./lessons/datasetLoader";
import { buildUnitQuiz } from "./quiz/quizService";
import { useScoreState } from "./score/useScoreState";
import type { LessonUnit, LessonWord } from "./types/dataset";

type Session =
  | { type: "practice"; word: LessonWord }
  | { type: "task"; word: LessonWord }
  | { type: "guess"; word: LessonWord }
  | { type: "quiz"; unit: LessonUnit; words: LessonWord[]; index: number; score: number };

function registerServiceWorker() {
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      void navigator.serviceWorker.register("/sw.js");
    });
  }
}

export default function App() {
  const [units, setUnits] = useState<LessonUnit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<LessonUnit | null>(null);
  const [page, setPage] = useState<AppPage>("score");
  const [session, setSession] = useState<Session | null>(null);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const auth = useAuth();
  const score = useScoreState(auth.currentUser, auth.syncScore);
  const candidateWords = useMemo(() => units.flatMap((unit) => unit.words.filter((word) => word.hasValidStages)), [units]);

  useEffect(registerServiceWorker, []);

  useEffect(() => {
    loadLessons()
      .then(({ units: loadedUnits }) => setUnits(loadedUnits))
      .catch((error) => setLoadingError(error instanceof Error ? error.message : "Dersler yüklenemedi."));
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (auth.currentUser) return;
    setSession(null);
    setSelectedUnit(null);
    setPage("score");
  }, [auth.currentUser]);

  const activeTitle = useMemo(() => {
    if (session?.type === "practice") return "Alıştırma";
    if (session?.type === "task") return "Görev";
    if (session?.type === "guess") return "Tahmin";
    if (session?.type === "quiz") return "Sınav";
    if (selectedUnit) return "Kelimeler";
    if (page === "tasks") return "Görevler";
    if (page === "score") return auth.currentUser ? "Lig" : "Giriş";
    if (page === "data") return "Veri";
    return "TİD Öğren";
  }, [auth.currentUser, page, selectedUnit, session]);

  function showMessage(message: string) {
    setToast(message);
  }

  function requireLogin(): boolean {
    if (auth.currentUser) return true;
    showMessage("Devam etmek için giriş yap veya kayıt ol.");
    setSession(null);
    setSelectedUnit(null);
    setPage("score");
    return false;
  }

  function handleQuizStart(unit: LessonUnit) {
    if (!requireLogin()) return;
    const quiz = buildUnitQuiz(unit);
    if (quiz.length === 0) {
      showMessage("Bu ünite için sınav verisi yok.");
      return;
    }
    setSession({ type: "quiz", unit, words: quiz.map((item) => item.word), index: 0, score: 0 });
  }

  function completeStudy(points: number) {
    if (!session) return;
    if (!auth.currentUser) {
      requireLogin();
      return;
    }
    if (session.type === "task") {
      score.rewardLife();
      showMessage("Görev tamamlandı. +1 can");
      setSession(null);
      setPage("tasks");
      return;
    }
    if (session.type === "practice") {
      score.rewardScore(points);
      showMessage(`Tebrikler. +${points} puan`);
      setSession(null);
      return;
    }
    if (session.type === "quiz") {
      const nextScore = session.score + points;
      const nextIndex = session.index + 1;
      if (nextIndex < session.words.length) {
        setSession({ ...session, index: nextIndex, score: nextScore });
      } else {
        score.finishExam(session.unit.id, nextScore);
        showMessage(`Sınav bitti. +${nextScore} puan`);
        setSession(null);
        setSelectedUnit(session.unit);
      }
    }
  }

  function renderAuthOnly() {
    return (
      <ScorePage
        score={null}
        currentUser={auth.currentUser}
        leaderboard={auth.leaderboard}
        onLogin={auth.login}
        onRegister={auth.register}
        onLogout={auth.logout}
        authReady={auth.authReady}
        authError={auth.authError}
        firebaseConfigured={auth.isFirebaseConfigured}
      />
    );
  }

  function renderContent() {
    if (loadingError) return <p className="error-banner">{loadingError}</p>;
    if (units.length === 0) return <p className="muted">Dersler yükleniyor...</p>;
    if (!auth.currentUser) return renderAuthOnly();

    if (session?.type === "guess") {
      return (
        <GuessTask
          word={session.word}
          onSuccess={() => {
            score.rewardLife();
            showMessage("Doğru tahmin. +1 can");
            setSession(null);
            setPage("tasks");
          }}
          onExit={() => setSession(null)}
        />
      );
    }

    if (session?.type === "practice" || session?.type === "task") {
      return (
        <StudySession
          key={`${session.type}-${session.word.id}`}
          word={session.word}
          mode={session.type}
          onComplete={completeStudy}
          onExit={() => setSession(null)}
          onUseHint={score.spendHintLife}
          autoStartCamera
          candidateWords={candidateWords}
        />
      );
    }

    if (session?.type === "quiz") {
      const word = session.words[session.index];
      return (
        <StudySession
          key={`quiz-${session.index}-${word.id}`}
          word={word}
          mode="quiz"
          questionLabel={`Soru ${session.index + 1} / ${session.words.length}`}
          onComplete={completeStudy}
          onExit={() => setSession(null)}
          onUseHint={score.spendHintLife}
          autoStartCamera
          candidateWords={candidateWords}
        />
      );
    }

    if (selectedUnit) {
      return (
        <WordList
          unit={selectedUnit}
          onPractice={(word) => setSession({ type: "practice", word })}
          onQuiz={() => handleQuizStart(selectedUnit)}
          onBack={() => setSelectedUnit(null)}
        />
      );
    }

    if (page === "tasks") {
      return (
        <TasksPage
          units={units}
          lives={score.scoreState.lives}
          onStartPracticeTask={(word) => setSession({ type: "task", word })}
          onStartGuessTask={(word) => setSession({ type: "guess", word })}
          onMessage={showMessage}
        />
      );
    }

    if (page === "score") {
      return (
        <ScorePage
          score={score.scoreState}
          currentUser={auth.currentUser}
          leaderboard={auth.leaderboard}
          onLogin={auth.login}
          onRegister={auth.register}
          onLogout={auth.logout}
          authReady={auth.authReady}
          authError={auth.authError}
          firebaseConfigured={auth.isFirebaseConfigured}
        />
      );
    }
    if (page === "data") return <DataCollectionPage units={units} onMessage={showMessage} />;

    return (
      <div className="stack">
        <section className="hero-panel">
          <span className="eyebrow">Kamera destekli öğrenme</span>
          <h2>Türk İşaret Dili alıştırmalarına başla</h2>
          <p>Üniteler, ipuçları, kamera eşleştirme ve veri toplama tek akışta hazır.</p>
        </section>
        <UnitList units={units} onSelect={setSelectedUnit} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div>
          <span className="eyebrow">PWA prototip</span>
          <h1>{activeTitle}</h1>
        </div>
        <div className="status-pills">
          {auth.currentUser ? (
            <>
              <span className="user-pill">
                <UserRound size={15} /> {score.scoreState.displayName}
              </span>
              <span>
                <Star size={15} /> {score.scoreState.totalScore}
              </span>
              <span>
                <Heart size={15} /> {score.scoreState.lives}
                {score.lifeTimer && <small>{score.lifeTimer}</small>}
              </span>
            </>
          ) : (
            <span className="user-pill">
              <LogIn size={15} /> Giriş yap
            </span>
          )}
        </div>
      </header>

      {toast && <div className="toast">{toast}</div>}

      <main>{renderContent()}</main>

      {auth.currentUser && !session && !selectedUnit && <BottomNav active={page} onNavigate={setPage} />}
    </div>
  );
}
