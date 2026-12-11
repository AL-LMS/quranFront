import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const THEME_STORAGE_KEY = "al-lms-theme-mode";
export const THEME_MODES = Object.freeze(["light", "dark"]);

function migrateSystemPreference() {
  // Resolve the legacy value once during migration; no OS change listener remains.
  const bootstrappedTheme = typeof document !== "undefined" ? document.documentElement.dataset.alTheme : null;
  if (bootstrappedTheme === "dark" || bootstrappedTheme === "light") return bootstrappedTheme;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true
    ? "dark"
    : "light";
}

export function readThemePreference(storage) {
  try {
    const source = storage === undefined && typeof window !== "undefined" ? window.localStorage : storage;
    const stored = source?.getItem(THEME_STORAGE_KEY);
    if (THEME_MODES.includes(stored)) return stored;
    const migrated = stored === "system" ? migrateSystemPreference() : "light";
    source?.setItem(THEME_STORAGE_KEY, migrated);
    return migrated;
  } catch {
    return "light";
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readThemePreference);

  useEffect(() => {
    document.documentElement.dataset.alTheme = mode;
    document.documentElement.style.colorScheme = mode;
    try { window.localStorage.setItem(THEME_STORAGE_KEY, mode); } catch { /* The in-memory preference still works. */ }
  }, [mode]);

  const updateMode = useCallback((nextMode) => {
    if (THEME_MODES.includes(nextMode)) setMode(nextMode);
  }, []);
  const value = useMemo(() => ({ mode, setMode: updateMode }), [mode, updateMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used within ThemeProvider");
  return theme;
}
