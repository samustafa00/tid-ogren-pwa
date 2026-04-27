import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
  type Unsubscribe as AuthUnsubscribe
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Unsubscribe
} from "firebase/firestore";
import type { ExamRecord, GuestScoreState, ScoreProfile } from "../score/scoreService";

export interface PublicUser extends ScoreProfile {
  username: string;
  createdAt?: string;
}

interface FirebaseServices {
  app: FirebaseApp;
  auth: ReturnType<typeof getAuth>;
  db: Firestore;
}

const FIREBASE_REQUIRED_KEYS = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_APP_ID"
] as const;

const USERNAME_DOMAIN = "tid-users.firebase.local";
const MAX_LEADERBOARD_USERS = 50;

let services: FirebaseServices | null = null;

export function isFirebaseConfigured(): boolean {
  return FIREBASE_REQUIRED_KEYS.every((key) => Boolean(import.meta.env[key]));
}

export function getFirebaseSetupMessage(): string {
  return "Firebase ayarları eksik. Vercel ortam değişkenlerine Firebase config değerlerini ekleyince gerçek kullanıcı ve ortak lig aktif olur.";
}

function getServices(): FirebaseServices {
  if (!isFirebaseConfigured()) throw new Error(getFirebaseSetupMessage());
  if (services) return services;

  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID
    });

  services = {
    app,
    auth: getAuth(app),
    db: getFirestore(app)
  };
  return services;
}

function normalizeUsername(username: string): string {
  const clean = username.trim().toLocaleLowerCase("tr-TR");
  if (!/^[a-z0-9._-]{3,24}$/.test(clean)) {
    throw new Error("Kullanıcı adı 3-24 karakter olmalı; sadece a-z, 0-9, nokta, tire ve alt çizgi kullan.");
  }
  return clean;
}

function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${USERNAME_DOMAIN}`;
}

function toDateText(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "toDate" in value && typeof value.toDate === "function") {
    return value.toDate().toISOString();
  }
  return undefined;
}

function normalizeProfile(uid: string, data: Record<string, unknown>): PublicUser {
  return {
    id: uid,
    username: typeof data.username === "string" ? data.username : "kullanici",
    displayName: typeof data.displayName === "string" && data.displayName.trim() ? data.displayName : "Kullanıcı",
    totalScore: Number.isFinite(data.totalScore) ? Math.max(0, Number(data.totalScore)) : 0,
    lives: Number.isFinite(data.lives) ? Math.max(0, Math.min(5, Number(data.lives))) : 5,
    lastLifeUpdate: Number.isFinite(data.lastLifeUpdate) ? Number(data.lastLifeUpdate) : Date.now(),
    exams: Array.isArray(data.exams) ? (data.exams as ExamRecord[]) : [],
    createdAt: toDateText(data.createdAt)
  };
}

function userDoc(uid: string) {
  return doc(getServices().db, "users", uid);
}

async function getPublicUser(uid: string): Promise<PublicUser | null> {
  const snapshot = await getDoc(userDoc(uid));
  if (!snapshot.exists()) return null;
  return normalizeProfile(uid, snapshot.data());
}

function toAuthErrorMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "auth/email-already-in-use") return "Bu kullanıcı adı zaten kayıtlı.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password") return "Kullanıcı adı veya şifre hatalı.";
  if (code === "auth/user-not-found") return "Kullanıcı bulunamadı.";
  if (code === "auth/weak-password") return "Şifre en az 6 karakter olmalı.";
  if (code === "permission-denied") return "Firestore izinleri bu işlem için yeterli değil. Firebase kurallarını kontrol et.";
  return error instanceof Error ? error.message : "İşlem tamamlanamadı.";
}

export async function registerUser(displayName: string, username: string, password: string): Promise<PublicUser> {
  const { auth } = getServices();
  const cleanName = displayName.trim();
  const cleanUsername = normalizeUsername(username);
  if (cleanName.length < 2) throw new Error("Ad soyad en az 2 karakter olmalı.");
  if (password.length < 6) throw new Error("Şifre en az 6 karakter olmalı.");

  try {
    const credential = await createUserWithEmailAndPassword(auth, usernameToEmail(cleanUsername), password);
    await updateProfile(credential.user, { displayName: cleanName });

    const user: PublicUser = {
      id: credential.user.uid,
      username: cleanUsername,
      displayName: cleanName,
      totalScore: 0,
      lives: 5,
      lastLifeUpdate: Date.now(),
      exams: [],
      createdAt: new Date().toISOString()
    };

    await setDoc(userDoc(credential.user.uid), {
      uid: credential.user.uid,
      username: user.username,
      displayName: user.displayName,
      totalScore: user.totalScore,
      lives: user.lives,
      lastLifeUpdate: user.lastLifeUpdate,
      exams: user.exams,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return user;
  } catch (error) {
    throw new Error(toAuthErrorMessage(error));
  }
}

export async function loginUser(username: string, password: string): Promise<PublicUser> {
  const { auth } = getServices();
  try {
    const credential = await signInWithEmailAndPassword(auth, usernameToEmail(username), password);
    const profile = await getPublicUser(credential.user.uid);
    if (!profile) throw new Error("Kullanıcı profili bulunamadı.");
    return profile;
  } catch (error) {
    throw new Error(toAuthErrorMessage(error));
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(getServices().auth);
}

export async function updateUserScore(userId: string, score: GuestScoreState): Promise<void> {
  try {
    await setDoc(
      userDoc(userId),
      {
        displayName: score.displayName,
        totalScore: Math.max(0, score.totalScore),
        lives: Math.max(0, Math.min(5, score.lives)),
        lastLifeUpdate: score.lastLifeUpdate,
        exams: score.exams,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (error) {
    throw new Error(toAuthErrorMessage(error));
  }
}

export function subscribeToCurrentUser(
  onUser: (user: PublicUser | null) => void,
  onError: (message: string) => void
): AuthUnsubscribe {
  if (!isFirebaseConfigured()) {
    onUser(null);
    onError(getFirebaseSetupMessage());
    return () => undefined;
  }

  const { auth } = getServices();
  let profileUnsubscribe: Unsubscribe | null = null;

  const authUnsubscribe = onAuthStateChanged(
    auth,
    (firebaseUser: User | null) => {
      profileUnsubscribe?.();
      profileUnsubscribe = null;

      if (!firebaseUser) {
        onUser(null);
        return;
      }

      profileUnsubscribe = onSnapshot(
        userDoc(firebaseUser.uid),
        (snapshot) => {
          onUser(snapshot.exists() ? normalizeProfile(firebaseUser.uid, snapshot.data()) : null);
        },
        (error) => onError(toAuthErrorMessage(error))
      );
    },
    (error) => onError(toAuthErrorMessage(error))
  );

  return () => {
    profileUnsubscribe?.();
    authUnsubscribe();
  };
}

export function subscribeToLeaderboard(
  onUsers: (users: PublicUser[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured()) {
    onUsers([]);
    return () => undefined;
  }

  const leaderboardQuery = query(
    collection(getServices().db, "users"),
    orderBy("totalScore", "desc"),
    limit(MAX_LEADERBOARD_USERS)
  );

  return onSnapshot(
    leaderboardQuery,
    (snapshot) => {
      onUsers(
        snapshot.docs
          .map((item) => normalizeProfile(item.id, item.data()))
          .sort((a, b) => b.totalScore - a.totalScore || a.displayName.localeCompare(b.displayName, "tr-TR"))
      );
    },
    (error) => onError(toAuthErrorMessage(error))
  );
}
