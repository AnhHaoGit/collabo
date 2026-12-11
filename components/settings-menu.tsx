"use client";

import { usePreferences } from "@/components/preferences";

/** One-click light/dark switch. Kept under the old name so every header uses it. */
export function SettingsMenu({ className }: { placement?: "down" | "up"; className?: string }) {
  const { theme, t, setTheme } = usePreferences();
  const dark = theme === "dark";
  const label = dark ? t.settings.light : t.settings.dark;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={`theme-toggle ${className ?? ""}`}
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={`Switch to ${label.toLowerCase()} mode`}
      title={`Switch to ${label.toLowerCase()} mode`}
    >
      <span className="theme-toggle-knob" aria-hidden="true">
        {dark ? <MoonIcon /> : <SunIcon />}
      </span>
    </button>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-3 w-3" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3.2v1.6M12 19.2v1.6M4.8 12H3.2M20.8 12h-1.6M6.9 6.9 5.8 5.8M18.2 18.2l-1.1-1.1M17.1 6.9l1.1-1.1M6.9 17.1l-1.1 1.1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
      <path d="M20 14.4A8.2 8.2 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4Z" />
    </svg>
  );
}
