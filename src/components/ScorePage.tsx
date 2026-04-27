import { LogOut, Medal, UserPlus } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";
import type { PublicUser } from "../auth/authService";
import type { GuestScoreState } from "../score/scoreService";

interface ScorePageProps {
  score: GuestScoreState | null;
  currentUser: PublicUser | null;
  leaderboard: PublicUser[];
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (displayName: string, username: string, password: string) => Promise<void>;
  onLogout: () => void;
  authReady?: boolean;
  authError?: string | null;
  firebaseConfigured?: boolean;
}

export function ScorePage({
  score,
  currentUser,
  leaderboard,
  onLogin,
  onRegister,
  onLogout,
  authReady = true,
  authError,
  firebaseConfigured = true
}: ScorePageProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") await onRegister(displayName, username, password);
      else await onLogin(username, password);
      setPassword("");
      setDisplayName("");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "İşlem tamamlanamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack">
      {currentUser && score ? (
        <section className="score-hero">
          <span>Lig puanın</span>
          <strong>{score.totalScore}</strong>
          <small>{currentUser.displayName} olarak gerçek lige bağlısın.</small>
        </section>
      ) : (
        <section className="login-hero">
          <span className="eyebrow">Hesap gerekli</span>
          <h2>Devam etmek için giriş yap</h2>
          <p>Alıştırmalar, görevler, sınavlar, canlar ve lig puanı Firebase üzerinden ortak hesapla çalışır.</p>
        </section>
      )}

      <section className="auth-panel">
        {currentUser ? (
          <div className="profile-row">
            <span>
              <strong>{currentUser.displayName}</strong>
              <small>@{currentUser.username}</small>
            </span>
            <button className="secondary-button" onClick={onLogout}>
              <LogOut size={18} />
              Çıkış yap
            </button>
          </div>
        ) : (
          <>
            {authError && <p className="error-banner">{authError}</p>}
            {!authReady && <p className="muted">Hesap durumu kontrol ediliyor...</p>}
            <div className="auth-tabs">
              <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>
                Giriş
              </button>
              <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>
                Kayıt
              </button>
            </div>
            <form className="auth-form" onSubmit={submitAuth}>
              {mode === "register" && (
                <label className="field">
                  <span>Ad soyad</span>
                  <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Örn. Deniz Yılmaz" />
                </label>
              )}
              <label className="field">
                <span>Kullanıcı adı</span>
                <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="deniz_01" autoComplete="username" />
              </label>
              <label className="field">
                <span>Şifre</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="En az 6 karakter"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                />
              </label>
              {error && <p className="error-banner">{error}</p>}
              <button className="primary-button" type="submit" disabled={loading || !firebaseConfigured}>
                <UserPlus size={18} />
                {mode === "register" ? "Kayıt ol" : "Giriş yap"}
              </button>
            </form>
          </>
        )}
      </section>

      <section className="panel">
        <div className="panel-title-row">
          <span>
            <h2>Lig sıralaması</h2>
            <p>En yüksek puan en üstte görünür; liste Firestore'dan canlı gelir.</p>
          </span>
          <Medal size={24} />
        </div>
        {leaderboard.length === 0 ? (
          <p>Henüz kayıtlı kullanıcı yok.</p>
        ) : (
          <div className="leaderboard-list">
            {leaderboard.map((user, index) => (
              <div className={`leaderboard-row ${user.id === currentUser?.id ? "current" : ""}`} key={user.id}>
                <b>{index + 1}</b>
                <span>
                  <strong>{user.displayName}</strong>
                  <small>@{user.username}</small>
                </span>
                <strong>{user.totalScore}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {currentUser && score && (
        <section className="panel">
          <h2>Sınav geçmişi</h2>
          {score.exams.length === 0 ? (
            <p>Henüz sınav kaydı yok.</p>
          ) : (
            <div className="stack compact">
              {[...score.exams].reverse().map((exam, index) => (
                <div className="history-row" key={`${exam.unitId}-${exam.date}-${index}`}>
                  <span>
                    <strong>{exam.unitId.replaceAll("_", " ")}</strong>
                    <small>{exam.date}</small>
                  </span>
                  <b>+{exam.score}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
