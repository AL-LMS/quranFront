import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import ThemeSwitcher from "./ThemeSwitcher";
import { readThemePreference, THEME_MODES, THEME_STORAGE_KEY, ThemeProvider } from "./ThemeProvider";

function renderSwitcher() {
  return render(<ThemeProvider><ThemeSwitcher /></ThemeProvider>);
}

describe("AL-LMS theme preference", () => {
  let media;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-al-theme");
    media = {
      matches: false,
      addEventListener: vi.fn(),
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

  it("toggles Light and Dark accessibly and persists each explicit selection", () => {
    renderSwitcher();
    const selector = screen.getByRole("button", { name: "تغییر پوسته به تیره" });
    expect(THEME_MODES).toEqual(["light", "dark"]);
    expect(selector).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("DarkModeOutlinedIcon")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(selector);
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(selector).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("LightModeOutlinedIcon")).toBeInTheDocument();
    fireEvent.click(selector);
    expect(document.documentElement).toHaveAttribute("data-al-theme", "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("migrates the former System preference once to the current resolved theme", () => {
    media.matches = true;
    localStorage.setItem(THEME_STORAGE_KEY, "system");
    renderSwitcher();
    expect(media.addEventListener).not.toHaveBeenCalled();
    expect(media.removeEventListener).not.toHaveBeenCalled();
    expect(media.matches).toBe(true);
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("button", { name: "تغییر پوسته به روشن" })).toHaveAttribute("aria-pressed", "true");
    expect(window.matchMedia).toHaveBeenCalledTimes(1);
  });

  it("migrates the former System preference to explicit Light when the current system appearance is light", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "system");
    renderSwitcher();
    expect(document.documentElement).toHaveAttribute("data-al-theme", "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "تغییر پوسته به تیره" })).toHaveAttribute("aria-pressed", "false");
    expect(media.addEventListener).not.toHaveBeenCalled();
  });

  it("restores the explicit choice after remount without consulting the operating system", () => {
    const view = renderSwitcher();
    fireEvent.click(screen.getByRole("button", { name: "تغییر پوسته به تیره" }));
    view.unmount();
    media.matches = false;
    renderSwitcher();
    expect(screen.getByRole("button", { name: "تغییر پوسته به روشن" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
    expect(window.matchMedia).not.toHaveBeenCalled();
  });

  it("keeps the selected theme while navigating between authentication and dashboard routes", () => {
    render(<MemoryRouter initialEntries={["/login"]}><ThemeProvider><Routes>
      <Route path="/login" element={<><ThemeSwitcher /><Link to="/dashboard">داشبورد</Link></>} />
      <Route path="/dashboard" element={<><ThemeSwitcher /><Link to="/login">ورود</Link></>} />
    </Routes></ThemeProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "تغییر پوسته به تیره" }));
    fireEvent.click(screen.getByRole("link", { name: "داشبورد" }));
    expect(screen.getByRole("button", { name: "تغییر پوسته به روشن" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-al-theme", "dark");
  });

  it("fails safely when browser storage is unavailable", () => {
    expect(readThemePreference({ getItem: () => { throw new Error("storage disabled"); } })).toBe("light");
  });

  it("migrates an unavailable or invalid legacy value to Light", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "invalid-theme");
    expect(readThemePreference()).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });
});
