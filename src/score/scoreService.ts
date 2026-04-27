export interface ExamRecord {
  unitId: string;
  score: number;
  date: string;
}

export interface GuestScoreState {
  userId: string | null;
  displayName: string;
  totalScore: number;
  lives: number;
  lastLifeUpdate: number;
  exams: ExamRecord[];
}

const STORAGE_KEY = "tidGuestScoreState";
const MAX_LIVES = 5;
const LIFE_INTERVAL_MS = 5 * 60 * 1000;

export interface ScoreProfile {
  id: string;
  displayName: string;
  totalScore: number;
  lives: number;
  lastLifeUpdate: number;
  exams: ExamRecord[];
}

export function createDefaultScoreState(displayName = "Misafir", userId: string | null = null): GuestScoreState {
  return {
    userId,
    displayName,
    totalScore: 0,
    lives: MAX_LIVES,
    lastLifeUpdate: Date.now(),
    exams: []
  };
}

export function createScoreStateFromProfile(profile: ScoreProfile): GuestScoreState {
  return {
    userId: profile.id,
    displayName: profile.displayName,
    totalScore: profile.totalScore,
    lives: Math.max(0, Math.min(MAX_LIVES, profile.lives)),
    lastLifeUpdate: profile.lastLifeUpdate,
    exams: profile.exams
  };
}

function normalizeScoreState(value: unknown): GuestScoreState {
  const defaults = createDefaultScoreState();
  if (typeof value !== "object" || value === null) return defaults;
  const record = value as Partial<GuestScoreState>;
  const lives = Number.isFinite(record.lives) ? Math.max(0, Math.min(MAX_LIVES, Number(record.lives))) : defaults.lives;
  const totalScore = Number.isFinite(record.totalScore) ? Math.max(0, Number(record.totalScore)) : defaults.totalScore;
  const lastLifeUpdate = Number.isFinite(record.lastLifeUpdate) ? Number(record.lastLifeUpdate) : defaults.lastLifeUpdate;

  return {
    userId: typeof record.userId === "string" ? record.userId : null,
    displayName: typeof record.displayName === "string" && record.displayName.trim() ? record.displayName : defaults.displayName,
    totalScore,
    lives,
    lastLifeUpdate,
    exams: Array.isArray(record.exams) ? record.exams : defaults.exams
  };
}

export function loadScoreState(): GuestScoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultScoreState();
    return normalizeScoreState(JSON.parse(raw));
  } catch {
    return createDefaultScoreState();
  }
}

export function saveScoreState(state: GuestScoreState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function refreshLives(state: GuestScoreState, now = Date.now()): GuestScoreState {
  if (state.lives >= MAX_LIVES) {
    return state.lives === MAX_LIVES ? state : { ...state, lives: MAX_LIVES };
  }
  const elapsed = now - state.lastLifeUpdate;
  const earned = Math.floor(elapsed / LIFE_INTERVAL_MS);
  if (earned <= 0) return state;
  const lives = Math.min(MAX_LIVES, state.lives + earned);
  return {
    ...state,
    lives,
    lastLifeUpdate: lives >= MAX_LIVES ? now : state.lastLifeUpdate + earned * LIFE_INTERVAL_MS
  };
}

export function spendLife(state: GuestScoreState, now = Date.now()): GuestScoreState {
  const lives = Math.max(0, state.lives - 1);
  return {
    ...state,
    lives,
    lastLifeUpdate: state.lives === MAX_LIVES && lives < MAX_LIVES ? now : state.lastLifeUpdate
  };
}

export function spendLifeIfAvailable(state: GuestScoreState, now = Date.now()): { state: GuestScoreState; spent: boolean } {
  const refreshed = refreshLives(state, now);
  if (refreshed.lives <= 0) return { state: refreshed, spent: false };
  return { state: spendLife(refreshed, now), spent: true };
}

export function addLife(state: GuestScoreState): GuestScoreState {
  return {
    ...state,
    lives: Math.min(MAX_LIVES, state.lives + 1)
  };
}

export function addScore(state: GuestScoreState, points: number): GuestScoreState {
  return {
    ...state,
    totalScore: state.totalScore + points
  };
}

export function addExamRecord(state: GuestScoreState, unitId: string, score: number): GuestScoreState {
  return {
    ...addScore(state, score),
    exams: [...state.exams, { unitId, score, date: new Date().toLocaleDateString("tr-TR") }]
  };
}

export function getLifeTimerLabel(state: GuestScoreState, now = Date.now()): string {
  if (state.lives >= MAX_LIVES) return "";
  const remaining = LIFE_INTERVAL_MS - ((now - state.lastLifeUpdate) % LIFE_INTERVAL_MS);
  const minutes = Math.floor(remaining / 60000).toString().padStart(2, "0");
  const seconds = Math.floor((remaining % 60000) / 1000).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}
