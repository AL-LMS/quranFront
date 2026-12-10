import { useId } from "react";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import { useTheme } from "./ThemeProvider";

const labels = { light: "روشن", dark: "تیره", system: "سیستم" };

export default function ThemeSwitcher({ compact = false }) {
  const id = useId();
  const { mode, setMode } = useTheme();
  return <label className={`al-theme-switcher${compact ? " al-theme-switcher-compact" : ""}`} htmlFor={id}>
    <DarkModeOutlined aria-hidden="true" fontSize="small" />
    <span className={compact ? "al-theme-switcher-visually-hidden" : ""}>پوسته</span>
    <select id={id} aria-label="انتخاب پوسته" value={mode} onChange={(event) => setMode(event.target.value)}>
      {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  </label>;
}
