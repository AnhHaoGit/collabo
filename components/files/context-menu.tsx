"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

export type MenuAction = {
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  /** Drawn instead of the plain label, which stays as the accessible name. */
  content?: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
};
export type MenuSwatches = { swatches: string[]; label: string; current?: string; onPick: (color: string | null) => void };
export type MenuChips = { chips: { text: string; title?: string }[]; label: string; onPick: (text: string) => void };
export type MenuEntry = MenuAction | MenuSwatches | MenuChips | "divider" | { heading: string };
export type MenuState = { x: number; y: number; items: MenuEntry[] } | null;

const EDGE = 8;

/** One menu state per screen. Open it from a right-click or from a button. */
export function useMenu() {
  const [menu, setMenu] = useState<MenuState>(null);
  const close = useCallback(() => setMenu(null), []);
  const openAt = useCallback((x: number, y: number, items: MenuEntry[]) => setMenu({ x, y, items: tidy(items) }), []);
  const fromEvent = useCallback(
    (event: React.MouseEvent, items: MenuEntry[]) => {
      event.preventDefault();
      event.stopPropagation();
      openAt(event.clientX, event.clientY, items);
    },
    [openAt],
  );
  const fromButton = useCallback(
    (element: HTMLElement, items: MenuEntry[]) => {
      const rect = element.getBoundingClientRect();
      openAt(rect.right, rect.bottom + 6, items);
    },
    [openAt],
  );
  return { menu, close, openAt, fromEvent, fromButton };
}

/* Drops leading, trailing and doubled dividers left behind by hidden items. */
function tidy(items: MenuEntry[]): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const item of items) {
    if (item === "divider" && (!out.length || out[out.length - 1] === "divider")) continue;
    out.push(item);
  }
  while (out[out.length - 1] === "divider") out.pop();
  return out;
}

function isAction(entry: MenuEntry): entry is MenuAction {
  return typeof entry === "object" && "onSelect" in entry;
}

export function ContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [focus, setFocus] = useState(-1);

  /* Keep the menu inside the window: flip left or up when it would overflow. */
  useLayoutEffect(() => {
    const element = ref.current;
    if (!menu || !element) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    let left = menu.x;
    let top = menu.y;
    if (left + width > window.innerWidth - EDGE) left = Math.max(EDGE, menu.x - width);
    if (top + height > window.innerHeight - EDGE) top = Math.max(EDGE, window.innerHeight - height - EDGE);
    setPosition({ left, top });
    setFocus(-1);
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const actions = menu.items.map((item, index) => (isAction(item) && !item.disabled ? index : -1)).filter((index) => index >= 0);
    function onPointer(event: Event) {
      if (!ref.current?.contains(event.target as Node)) onClose();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setFocus((current) => {
          const at = actions.indexOf(current);
          const next = event.key === "ArrowDown" ? actions[(at + 1) % actions.length] : actions[(at - 1 + actions.length) % actions.length];
          return next ?? -1;
        });
      } else if (event.key === "Enter") {
        const item = ref.current?.querySelector<HTMLButtonElement>("[data-focused='true']");
        if (item) {
          event.preventDefault();
          item.click();
        }
      }
    }
    const timer = setTimeout(() => {
      document.addEventListener("mousedown", onPointer, true);
      document.addEventListener("touchstart", onPointer, true);
      document.addEventListener("contextmenu", onPointer, true);
    }, 0);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    document.addEventListener("scroll", onClose, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", onPointer, true);
      document.removeEventListener("touchstart", onPointer, true);
      document.removeEventListener("contextmenu", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
      document.removeEventListener("scroll", onClose, true);
    };
  }, [menu, onClose]);

  if (!menu || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={ref}
      role="menu"
      className="ctx-menu"
      style={{ left: position?.left ?? menu.x, top: position?.top ?? menu.y, visibility: position ? "visible" : "hidden" }}
      onContextMenu={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
    >
      {menu.items.map((item, index) => {
        if (item === "divider") return <span key={index} className="ctx-divider" role="separator" />;
        if ("heading" in item) return <span key={index} className="ctx-heading">{item.heading}</span>;
        if ("chips" in item) {
          return (
            <div key={index} className="px-2.5 py-1.5">
              <span className="ctx-heading !px-0">{item.label}</span>
              <div className="mt-1 grid grid-cols-8 gap-1">
                {item.chips.map((chip) => (
                  <button
                    key={chip.text}
                    type="button"
                    className="ctx-chip"
                    title={chip.title ?? chip.text}
                    aria-label={chip.title ?? chip.text}
                    onClick={() => {
                      item.onPick(chip.text);
                      onClose();
                    }}
                  >
                    {chip.text}
                  </button>
                ))}
              </div>
            </div>
          );
        }
        if ("swatches" in item) {
          return (
            <div key={index} className="px-2.5 py-1.5">
              <span className="ctx-heading !px-0">{item.label}</span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="ctx-swatch ctx-swatch-none"
                  aria-label="No colour"
                  title="No colour"
                  onClick={() => {
                    item.onPick(null);
                    onClose();
                  }}
                />
                {item.swatches.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="ctx-swatch"
                    data-active={item.current === color}
                    style={{ backgroundColor: color }}
                    aria-label={color}
                    title={color}
                    onClick={() => {
                      item.onPick(color);
                      onClose();
                    }}
                  />
                ))}
              </div>
            </div>
          );
        }
        return (
          <button
            key={index}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            data-focused={focus === index}
            data-danger={item.danger ? "true" : undefined}
            className="ctx-item"
            onMouseEnter={() => setFocus(index)}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span className="ctx-icon" aria-hidden>{item.checked ? <Check className="h-3.5 w-3.5" /> : item.icon}</span>
            <span className="min-w-0 flex-1 truncate" aria-label={item.content ? item.label : undefined}>{item.content ?? item.label}</span>
            {item.shortcut ? <kbd className="ctx-kbd">{item.shortcut}</kbd> : null}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

/** "⌘" on Mac, "Ctrl" elsewhere, for shortcut hints. */
export function modKey(): string {
  if (typeof navigator === "undefined") return "Ctrl";
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
}
