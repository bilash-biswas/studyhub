"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useSyncExternalStore,
} from "react";

export type Theme = "light" | "dark" | "system";

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const themeListeners = new Set<() => void>();

function notifyThemeListeners() {
  themeListeners.forEach((listener) => listener());
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof window !== "undefined") {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "medhavi_theme" || e.key === "studyhub_theme") {
        listener();
      }
    };
    mediaQuery.addEventListener("change", listener);
    window.addEventListener("storage", handleStorage);
    return () => {
      themeListeners.delete(listener);
      mediaQuery.removeEventListener("change", listener);
      window.removeEventListener("storage", handleStorage);
    };
  }
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") return "system";
  const saved =
    window.localStorage.getItem("medhavi_theme") ||
    window.localStorage.getItem("studyhub_theme");
  if (saved === "light" || saved === "dark" || saved === "system") {
    return saved;
  }
  return "system";
}

function getServerThemeSnapshot(): Theme {
  return "system";
}

function getResolvedThemeSnapshot(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const current = getThemeSnapshot();
  if (current === "dark") return "dark";
  if (current === "light") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getServerResolvedThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const resolvedTheme = useSyncExternalStore(
    subscribeTheme,
    getResolvedThemeSnapshot,
    getServerResolvedThemeSnapshot
  );

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [resolvedTheme]);

  const setTheme = useCallback((newTheme: Theme) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("medhavi_theme", newTheme);
      notifyThemeListeners();
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
