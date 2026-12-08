"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useSyncExternalStore,
} from "react";
import { formatNumberByLang } from "@/lib/constants/bcs-batches";

export type Language = "bn" | "en";

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (bnText: string, enText: string) => string;
  n: (value: number | string | null | undefined) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const langListeners = new Set<() => void>();

function notifyLangListeners() {
  langListeners.forEach((listener) => listener());
}

function subscribeLang(listener: () => void): () => void {
  langListeners.add(listener);
  if (typeof window !== "undefined") {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "medhavi_lang") listener();
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      langListeners.delete(listener);
      window.removeEventListener("storage", handleStorage);
    };
  }
  return () => {
    langListeners.delete(listener);
  };
}

function getLangSnapshot(): Language {
  if (typeof window === "undefined") return "bn";
  const saved = window.localStorage.getItem("medhavi_lang");
  return saved === "en" ? "en" : "bn";
}

function getServerLangSnapshot(): Language {
  return "bn";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getServerLangSnapshot
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((newLang: Language) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("medhavi_lang", newLang);
      notifyLangListeners();
    }
  }, []);

  const toggleLang = useCallback(() => {
    const next: Language = getLangSnapshot() === "bn" ? "en" : "bn";
    if (typeof window !== "undefined") {
      window.localStorage.setItem("medhavi_lang", next);
      notifyLangListeners();
    }
  }, []);

  const t = useCallback(
    (bnText: string, enText: string) => (lang === "bn" ? bnText : enText),
    [lang]
  );

  const n = useCallback(
    (value: number | string | null | undefined) => {
      if (
        value === null ||
        value === undefined ||
        (typeof value === "number" && !Number.isFinite(value))
      ) {
        return formatNumberByLang(0, lang);
      }
      return formatNumberByLang(value, lang);
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t, n }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
