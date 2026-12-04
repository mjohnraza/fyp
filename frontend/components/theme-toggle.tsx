"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export type AppTheme = "light" | "dark";
export const THEME_STORAGE_KEY = "agentic_os_theme";

export function applyAppTheme(theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent("agentic-theme-change", { detail: theme }));
}

export function useAppTheme(): [AppTheme, () => void] {
  const [theme, setTheme] = useState<AppTheme>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initial: AppTheme =
        saved === "dark" || saved === "light"
          ? saved
          : document.documentElement.dataset.theme === "dark"
            ? "dark"
            : "light";
      setTheme(initial);
      document.documentElement.dataset.theme = initial;
      document.documentElement.style.colorScheme = initial;
    } catch {
      // Ignore storage errors
    }

    function onThemeEvent(e: Event) {
      const custom = e as CustomEvent<AppTheme>;
      if (custom.detail === "dark" || custom.detail === "light") {
        setTheme(custom.detail);
      }
    }
    window.addEventListener("agentic-theme-change", onThemeEvent);
    return () => window.removeEventListener("agentic-theme-change", onThemeEvent);
  }, []);

  function toggleTheme() {
    const next: AppTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyAppTheme(next);
  }

  return [theme, toggleTheme];
}

export function ThemeToggleButton({ className = "themeToggleBtn" }: { className?: string }) {
  const [theme, toggleTheme] = useAppTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className={className}
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
    >
      {isDark ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
      <span>{isDark ? "☀️ Light" : "🌙 Dark"}</span>
    </button>
  );
}

export function ShinyHeart({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shinyHeartSvg"
      style={{ flex: "none", display: "inline-block" }}
    >
      <defs>
        <linearGradient id="shiny-heart-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff7eb3" />
          <stop offset="48%" stopColor="#ff2d55" />
          <stop offset="100%" stopColor="#b80f3a" />
        </linearGradient>
      </defs>
      <path
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill="url(#shiny-heart-grad)"
        stroke="#ff9ec4"
        strokeWidth="0.9"
      />
      <ellipse cx="7.8" cy="7.4" rx="2.1" ry="1.05" transform="rotate(-28 7.8 7.4)" fill="#ffffff" fillOpacity="0.68" />
    </svg>
  );
}
