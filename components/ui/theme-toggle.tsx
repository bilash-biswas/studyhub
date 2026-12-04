"use client";

import React, { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/lib/context/theme-context";

const subscribeNoop = () => () => {};
const getMounted = () => true;
const getServerMounted = () => false;

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeNoop, getMounted, getServerMounted);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shadow-xs cursor-pointer ${
        className || ""
      }`}
      aria-label="Toggle theme"
      title={
        mounted
          ? resolvedTheme === "dark"
            ? "Switch to light mode"
            : "Switch to dark mode"
          : "Toggle theme"
      }
    >
      {mounted && resolvedTheme === "dark" ? (
        <Sun className="h-4 w-4 text-amber-400 transition-transform active:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 text-indigo-600 dark:text-indigo-400 transition-transform active:-rotate-12" />
      )}
    </button>
  );
}
