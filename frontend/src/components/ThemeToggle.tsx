import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { applyTheme, currentTheme } from "../theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme);
  return (
    <div className="modes" role="group" aria-label="Appearance">
      {(["light", "dark"] as const).map((mode) => (
        <button key={mode} title={`Use ${mode} mode`} aria-label={`Use ${mode} mode`} aria-pressed={theme === mode}
          onClick={() => { applyTheme(mode); setTheme(mode); }}>
          {mode === "light" ? <Sun size={17} /> : <Moon size={16} />}
        </button>
      ))}
    </div>
  );
}
