import { useCallback, useEffect, useState } from "react";
import type { GuestScoreState } from "../score/scoreService";
import {
  getFirebaseSetupMessage,
  isFirebaseConfigured,
  loginUser,
  logoutUser,
  registerUser,
  subscribeToCurrentUser,
  subscribeToLeaderboard,
  updateUserScore,
  type PublicUser
} from "./authService";

export function useAuth() {
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [leaderboard, setLeaderboard] = useState<PublicUser[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(() =>
    isFirebaseConfigured() ? null : getFirebaseSetupMessage()
  );
  const configured = isFirebaseConfigured();

  useEffect(() => {
    setAuthError(configured ? null : getFirebaseSetupMessage());
    setAuthReady(!configured);
    if (!configured) {
      setCurrentUser(null);
      setLeaderboard([]);
      return undefined;
    }

    const unsubscribeUser = subscribeToCurrentUser(
      (user) => {
        setCurrentUser(user);
        setAuthReady(true);
      },
      (message) => {
        setAuthError(message);
        setAuthReady(true);
      }
    );

    const unsubscribeLeaderboard = subscribeToLeaderboard(setLeaderboard, (message) => setAuthError(message));

    return () => {
      unsubscribeUser();
      unsubscribeLeaderboard();
    };
  }, [configured]);

  const login = useCallback(async (username: string, password: string) => {
    setAuthError(null);
    const user = await loginUser(username, password);
    setCurrentUser(user);
  }, []);

  const register = useCallback(async (displayName: string, username: string, password: string) => {
    setAuthError(null);
    const user = await registerUser(displayName, username, password);
    setCurrentUser(user);
  }, []);

  const logout = useCallback(() => {
    void logoutUser();
    setCurrentUser(null);
  }, []);

  const syncScore = useCallback(async (score: GuestScoreState) => {
    if (!score.userId) return;
    await updateUserScore(score.userId, score);
  }, []);

  return {
    currentUser,
    leaderboard,
    authReady,
    authError,
    isFirebaseConfigured: configured,
    login,
    register,
    logout,
    syncScore
  };
}
