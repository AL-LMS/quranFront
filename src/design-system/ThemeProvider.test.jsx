import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ThemeSwitcher from "./ThemeSwitcher";
import { readThemePreference, resolveTheme, THEME_STORAGE_KEY, ThemeProvider } from "./ThemeProvider";

function renderSwitcher() {
  return render(<ThemeProvider><ThemeSwitcher /></ThemeProvider>);
}

describe("AL-LMS theme preference", () => {
  let mediaListener;
  let media;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-al-theme");
    mediaListener = null;
    media = {
      matches: false,
      addEventListener: vi.fn((event, listener) => { if (event === "change") mediaListener = listener; }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", vi.fn(() => media));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    document.documentElement.removeAttribute("data-al-theme");
    document.documentElement.style.removeProperty("color-scheme");
  });

  it("offers Light, Dark and System and persists an explicit selection", () => {
    renderSwitcher();
    const selector = screen.getByRole("combobox", { name: "انتخاب پوسته" });
    expect(selector).toHaveValue("system");
    expect(screen.getByRole("option", { name: "روشن" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "تیره" })).toBeInTheDocument();
    fireEvent.change(selector, { target: { value: "dark" } });
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    fireEvent.change(selector, { target: { value: "light" } });
    expect(document.documentElement).toHaveAttribute("data-al-theme", "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("resolves System and follows operating-system changes", () => {
    media.matches = true;
    renderSwitcher();
    expect(resolveTheme("system", true)).toBe("dark");
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
    act(() => mediaListener?.({ matches: false }));
    expect(document.documentElement).toHaveAttribute("data-al-theme", "light");
    act(() => mediaListener?.({ matches: true }));
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
  });

  it("restores the saved preference on mount", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    renderSwitcher();
    expect(screen.getByRole("combobox", { name: "انتخاب پوسته" })).toHaveValue("dark");
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
  });

  it("fails safely when browser storage is unavailable", () => {
    expect(readThemePreference({ getItem: () => { throw new Error("storage disabled"); } })).toBe("system");
  });
});
