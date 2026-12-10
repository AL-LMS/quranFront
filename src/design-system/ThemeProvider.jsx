import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const THEME_STORAGE_KEY = "al-lms-theme-mode";
export const THEME_MODES = Object.freeze(["light", "dark", "system"]);

export function resolveTheme(mode, systemPrefersDark) {
  if (mode === "dark") return "dark";
  if (mode === "system") return systemPrefersDark ? "dark" : "light";
  return "light";
}

export function readThemePreference(storage) {
  try {
    const source = storage === undefined && typeof window !== "undefined" ? window.localStorage : storage;
    const stored = source?.getItem(THEME_STORAGE_KEY);
    return THEME_MODES.includes(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readThemePreference);
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true,
  );
  const resolvedTheme = resolveTheme(mode, systemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const update = (event) => setSystemPrefersDark(event.matches);
    setSystemPrefersDark(media.matches);
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.alTheme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    try { window.localStorage.setItem(THEME_STORAGE_KEY, mode); } catch { /* The in-memory preference still works. */ }
  }, [mode, resolvedTheme]);

  const updateMode = useCallback((nextMode) => {
    if (THEME_MODES.includes(nextMode)) setMode(nextMode);
  }, []);
  const value = useMemo(() => ({ mode, resolvedTheme, setMode: updateMode }), [mode, resolvedTheme, updateMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used within ThemeProvider");
  return theme;
}
