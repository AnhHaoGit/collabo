"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePreferences } from "@/components/preferences";
import { SettingsIcon } from "@/components/icons";
import type { Theme } from "@/components/preferences";

const THEMES: { value: Theme; key: "light" | "dark" }[] = [
  { value: "light", key: "light" },
  { value: "dark", key: "dark" },
];

const PANEL_WIDTH = 288;
const GAP = 10;
const EDGE = 12;

type Position = { top: number; left: number };

export function SettingsMenu({
  placement = "down",
  className,
}: {
  placement?: "down" | "up";
  className?: string;
}) {
  const { theme, t, setTheme } = usePreferences();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const button = wrapRef.current;
    const panel = panelRef.current;

    if (!button) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const height = panel?.offsetHeight ?? 230;
    const width = Math.min(PANEL_WIDTH, window.innerWidth - EDGE * 2);

    let left = rect.right - width;
    left = Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE));

    let top =
      placement === "up" ? rect.top - height - GAP : rect.bottom + GAP;

    if (top + height > window.innerHeight - EDGE) {
      top = Math.max(EDGE, window.innerHeight - height - EDGE);
    }

    if (top < EDGE) {
      top = EDGE;
    }

    setPosition({ top, left });
  }, [placement]);

  const close = useCallback(() => {
    setPosition(null);
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    place();

    function handlePointer(event: MouseEvent | TouchEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setPosition(null);
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPosition(null);
        setOpen(false);
      }
    }

    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, place, close]);

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        className="icon-button"
        onClick={() => {
          if (open) {
            close();
            return;
          }

          setOpen(true);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.settings.open}
        title={t.settings.title}
      >
        <SettingsIcon className="h-4 w-4" />
      </button>

      {open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t.settings.title}
          className="fixed z-[70] rounded-[22px] border border-line bg-cream p-4 shadow-lift"
          style={{
            top: position?.top ?? -9999,
            left: position?.left ?? -9999,
            width: `min(${PANEL_WIDTH}px, calc(100vw - ${EDGE * 2}px))`,
            visibility: position ? "visible" : "hidden",
          }}
        >
          <div className="flex items-center justify-between">
            <p className="eyebrow">{t.settings.title}</p>
            <button
              type="button"
              className="text-[11px] uppercase tracking-[0.14em] text-ink-faint transition-colors hover:text-sage"
              onClick={close}
              aria-label={t.settings.close}
            >
              ✕
            </button>
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-medium tracking-[0.14em] text-ink-faint uppercase">
              {t.settings.appearance}
            </p>
            <div className="seg-group mt-2">
              {THEMES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className="seg"
                  data-active={theme === item.value}
                  onClick={() => setTheme(item.value)}
                >
                  {item.value === "light" ? <SunIcon /> : <MoonIcon />}
                  {t.settings[item.key]}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3.2v1.6M12 19.2v1.6M4.8 12H3.2M20.8 12h-1.6M6.9 6.9 5.8 5.8M18.2 18.2l-1.1-1.1M17.1 6.9l1.1-1.1M6.9 17.1l-1.1 1.1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path d="M20 14.4A8.2 8.2 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4Z" />
    </svg>
  );
}
