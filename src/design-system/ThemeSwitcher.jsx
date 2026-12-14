import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import { useTheme } from "./ThemeProvider";

export default function ThemeSwitcher({ compact = false }) {
  const { mode, setMode } = useTheme();
  const dark = mode === "dark";
  return <span className={`al-theme-switcher${compact ? " al-theme-switcher-compact" : ""}`}>
    <button
      type="button"
      className="al-theme-toggle"
      aria-pressed={dark}
      aria-label={dark ? "تغییر پوسته به روشن" : "تغییر پوسته به تیره"}
      title={dark ? "تغییر پوسته به روشن" : "تغییر پوسته به تیره"}
      onClick={() => setMode(dark ? "light" : "dark")}
    >
      {dark ? <LightModeOutlined aria-hidden="true" fontSize="small" /> : <DarkModeOutlined aria-hidden="true" fontSize="small" />}
      <span className="al-theme-switcher-visually-hidden">{dark ? "پوستهٔ تیره" : "پوستهٔ روشن"}</span>
    </button>
  </span>;
}
