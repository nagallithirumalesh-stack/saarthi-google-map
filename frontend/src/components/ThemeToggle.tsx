"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("saarthi_theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("saarthi_theme", next ? "dark" : "light");
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      className="inline-flex h-9 items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-2.5 text-slate-600 shadow-sm transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
    >
      <Sun className={`h-3.5 w-3.5 ${!dark ? "text-amber-500" : "opacity-40"}`} />
      <Moon className={`h-3.5 w-3.5 ${dark ? "text-sky-400" : "opacity-40"}`} />
    </button>
  );
}
