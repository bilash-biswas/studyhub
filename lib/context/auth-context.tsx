"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  User,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import {
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, googleProvider, getFriendlyAuthErrorMessage } from "@/lib/firebase/auth";
import { userDoc } from "@/lib/firebase/firestore";
import { evaluateActiveStreak } from "@/lib/calculations/streak";
import { getDesktopBridge } from "@/lib/desktop/bridge";
import { UserProfile, getErrorCode } from "@/types";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (name: string, email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

class DeactivatedAccountError extends Error {
  constructor() {
    super("Account is deactivated");
    this.name = "DeactivatedAccountError";
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const inFlightProfilesRef = useRef<Map<string, Promise<UserProfile | null>>>(new Map());
  const pendingDisplayNameRef = useRef<string | undefined>(undefined);
  const latestProfileRef = useRef<UserProfile | null>(null);

  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  const fetchOrCreateProfile = useCallback(
    async (firebaseUser: User, fallbackName?: string): Promise<UserProfile | null> => {
      const existingFlight = inFlightProfilesRef.current.get(firebaseUser.uid);
      if (existingFlight) {
        return existingFlight;
      }

      const task = (async (): Promise<UserProfile | null> => {
        const userRef = userDoc(firebaseUser.uid);
        const snapshot = await getDoc(userRef);

        if (snapshot.exists()) {
          const existingData = snapshot.data() as UserProfile;

          if (existingData.isActive === false) {
            await signOut(auth).catch(() => {});
            throw new DeactivatedAccountError();
          }

          const streakEval = evaluateActiveStreak({
            currentStreak: existingData.currentStreak,
            lastPracticeDate: existingData.lastPracticeDate,
          });

          if (streakEval.isExpired) {
            try {
              await updateDoc(userRef, {
                currentStreak: 0,
                updatedAt: serverTimestamp(),
              });
            } catch (updateErr) {
              console.warn("Could not persist expired streak reset:", updateErr);
            }
            return {
              ...existingData,
              currentStreak: 0,
            };
          }

          return {
            ...existingData,
            currentStreak: streakEval.effectiveStreak,
          };
        }

        const resolvedName =
          fallbackName?.trim() ||
          pendingDisplayNameRef.current?.trim() ||
          firebaseUser.displayName?.trim() ||
          "Student";

        const newProfile: UserProfile = {
          uid: firebaseUser.uid,
          name: resolvedName,
          email: firebaseUser.email || "",
          photoURL: firebaseUser.photoURL || null,
          role: "user",
          isActive: true,
          totalAttempts: 0,
          totalQuestionsAnswered: 0,
          totalCorrect: 0,
          currentStreak: 0,
          longestStreak: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(userRef, newProfile);
        return newProfile;
      })();

      inFlightProfilesRef.current.set(firebaseUser.uid, task);
      try {
        return await task;
      } finally {
        inFlightProfilesRef.current.delete(firebaseUser.uid);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const userProfile = await fetchOrCreateProfile(currentUser);
        setUser(currentUser);
        setProfile(userProfile);
      } catch (err: unknown) {
        if (err instanceof DeactivatedAccountError) {
          setUser(null);
          setProfile(null);
        } else {
          console.error("Error reading or creating user profile:", err);
          setUser(currentUser);
          // Preserve loaded profile on transient reads if matching UID; never downgrade role silently
          if (latestProfileRef.current?.uid !== currentUser.uid) {
            setProfile(null);
          }
        }
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [fetchOrCreateProfile]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    try {
      const userProfile = await fetchOrCreateProfile(user);
      setProfile(userProfile);
    } catch (err: unknown) {
      if (err instanceof DeactivatedAccountError) {
        setUser(null);
        setProfile(null);
      } else {
        console.error("Error refreshing user profile:", err);
      }
    }
  }, [user, fetchOrCreateProfile]);

  const signInWithEmail = async (email: string, pass: string) => {
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), pass);
      const userProfile = await fetchOrCreateProfile(credential.user);
      setUser(credential.user);
      setProfile(userProfile);
      return { success: true };
    } catch (err: unknown) {
      if (err instanceof DeactivatedAccountError) {
        return {
          success: false,
          error: getFriendlyAuthErrorMessage("auth/user-disabled"),
        };
      }
      console.error("signInWithEmail error:", err);
      return { success: false, error: getFriendlyAuthErrorMessage(getErrorCode(err)) };
    }
  };

  const signUpWithEmail = async (name: string, email: string, pass: string) => {
    const cleanName = name.trim();
    pendingDisplayNameRef.current = cleanName;
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      await updateProfile(credential.user, { displayName: cleanName });
      const userProfile = await fetchOrCreateProfile(credential.user, cleanName);
      setUser(credential.user);
      setProfile(userProfile);
      return { success: true };
    } catch (err: unknown) {
      console.error("signUpWithEmail error:", err);
      return { success: false, error: getFriendlyAuthErrorMessage(getErrorCode(err)) };
    } finally {
      pendingDisplayNameRef.current = undefined;
    }
  };

  const signInWithGoogle = async () => {
    try {
      const desktopBridge = getDesktopBridge();
      let credential;

      if (desktopBridge) {
        const desktopRes = await desktopBridge.signInWithGoogle();
        if (!desktopRes.success || (!desktopRes.idToken && !desktopRes.accessToken)) {
          return {
            success: false,
            error: desktopRes.error || "Google sign-in was cancelled or failed.",
          };
        }
        const oauthCred = GoogleAuthProvider.credential(
          desktopRes.idToken ?? null,
          desktopRes.accessToken ?? null
        );
        credential = await signInWithCredential(auth, oauthCred);
      } else {
        credential = await signInWithPopup(auth, googleProvider);
      }

      const userProfile = await fetchOrCreateProfile(credential.user);
      setUser(credential.user);
      setProfile(userProfile);
      return { success: true };
    } catch (err: unknown) {
      if (err instanceof DeactivatedAccountError) {
        return {
          success: false,
          error: getFriendlyAuthErrorMessage("auth/user-disabled"),
        };
      }
      console.error("signInWithGoogle error:", err);
      return { success: false, error: getFriendlyAuthErrorMessage(getErrorCode(err)) };
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: getFriendlyAuthErrorMessage(getErrorCode(err)) };
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  const isAdmin = Boolean(profile?.role === "admin" && profile?.isActive);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
