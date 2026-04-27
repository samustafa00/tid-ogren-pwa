import { useCallback, useEffect, useRef, useState } from "react";
import {
  addExamRecord,
  addLife,
  addScore,
  createScoreStateFromProfile,
  getLifeTimerLabel,
  refreshLives,
  spendLifeIfAvailable,
  type GuestScoreState,
  type ScoreProfile
} from "./scoreService";

function createLoggedOutScoreState(): GuestScoreState {
  return {
    userId: null,
    displayName: "Giriş yap",
    totalScore: 0,
    lives: 0,
    lastLifeUpdate: Date.now(),
    exams: []
  };
}

export function useScoreState(profile: ScoreProfile | null = null, onScoreChange?: (score: GuestScoreState) => void) {
  const [scoreState, setScoreState] = useState<GuestScoreState>(() => {
    if (profile) return createScoreStateFromProfile(profile);
    return createLoggedOutScoreState();
  });
  const scoreRef = useRef(scoreState);
  const [now, setNow] = useState(Date.now());
  const ownerId = profile?.id ?? null;

  const commitScore = useCallback(
    (next: GuestScoreState) => {
      scoreRef.current = next;
      if (ownerId) void onScoreChange?.(next);
      return next;
    },
    [onScoreChange, ownerId]
  );

  useEffect(() => {
    const next = profile ? createScoreStateFromProfile(profile) : createLoggedOutScoreState();
    scoreRef.current = next;
    setScoreState(next);
  }, [profile?.id, profile?.totalScore, profile?.lives, profile?.lastLifeUpdate, profile?.exams]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
      if (!ownerId) return;
      setScoreState((current) => {
        const refreshed = refreshLives(current);
        return refreshed === current ? current : commitScore(refreshed);
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [commitScore, ownerId]);

  const spendHintLife = useCallback(() => {
    if (!ownerId) return false;
    const result = spendLifeIfAvailable(scoreRef.current);
    if (result.spent) commitScore(result.state);
    else scoreRef.current = result.state;
    setScoreState(result.state);
    return result.spent;
  }, [commitScore, ownerId]);

  const rewardLife = useCallback(() => {
    if (!ownerId) return;
    setScoreState((current) => {
      const next = addLife(current);
      return commitScore(next);
    });
  }, [commitScore, ownerId]);

  const rewardScore = useCallback((points: number) => {
    if (!ownerId) return;
    setScoreState((current) => {
      const next = addScore(current, points);
      return commitScore(next);
    });
  }, [commitScore, ownerId]);

  const finishExam = useCallback((unitId: string, score: number) => {
    if (!ownerId) return;
    setScoreState((current) => {
      const next = addExamRecord(current, unitId, score);
      return commitScore(next);
    });
  }, [commitScore, ownerId]);

  return {
    scoreState,
    lifeTimer: getLifeTimerLabel(scoreState, now),
    spendHintLife,
    rewardLife,
    rewardScore,
    finishExam
  };
}
