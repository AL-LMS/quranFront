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
      role="switch"
      aria-label="پوستهٔ تیره"
      aria-checked={dark}
      title={dark ? "فعال‌کردن پوستهٔ روشن" : "فعال‌کردن پوستهٔ تیره"}
      onClick={() => setMode(dark ? "light" : "dark")}
    >
      {dark ? <LightModeOutlined aria-hidden="true" fontSize="small" /> : <DarkModeOutlined aria-hidden="true" fontSize="small" />}
      <span className="al-theme-switcher-visually-hidden">{dark ? "روشن" : "تیره"}</span>
    </button>
  </span>;
}
