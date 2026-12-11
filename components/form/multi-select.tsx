"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

/**
 * Compact multi-choice dropdown: shows the picks as one line and opens a
 * searchable checklist. Used where a wall of chips would be too long.
 */
export function MultiSelectDropdown({
  options,
  value,
  onChange,
  placeholder = "Any",
  label,
}: {
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const needle = query.trim().toLowerCase();
  const visible = needle ? options.filter((option) => option.toLowerCase().includes(needle)) : options;

  function toggle(option: string) {
    onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);
  }

  const summary = !value.length
    ? placeholder
    : value.length <= 2
      ? value.join(", ")
      : `${value.slice(0, 2).join(", ")} +${value.length - 2}`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="field flex items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        onClick={() => {
          setOpen((current) => !current);
          setQuery("");
        }}
      >
        <span className={`min-w-0 flex-1 truncate ${value.length ? "text-ink" : "text-ink-faint"}`}>{summary}</span>
        {value.length ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear"
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-mist hover:text-ink"
            onClick={(event) => {
              event.stopPropagation();
              onChange([]);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onChange([]);
              }
            }}
          >
            <X className="h-3.5 w-3.5" />
          </span>
        ) : null}
        <ChevronDown className={`h-4 w-4 shrink-0 text-ink-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="rise absolute inset-x-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-line bg-white p-2 shadow-lift">
          {options.length > 8 ? (
            <div className="relative mb-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <input
                autoFocus
                className="field !h-9 !rounded-xl !py-1.5 !pl-8 !text-[12.5px]"
                placeholder="Search…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          ) : null}
          <ul id={listId} role="listbox" aria-multiselectable="true" className="chat-scroll max-h-60 overflow-y-auto">
            {visible.map((option) => {
              const checked = value.includes(option);
              return (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={checked}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-cream ${checked ? "text-ink" : "text-ink-soft"}`}
                    onClick={() => toggle(option)}
                  >
                    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border ${checked ? "border-sage bg-sage text-white" : "border-line bg-white"}`}>
                      {checked ? <Check className="h-3 w-3" /> : null}
                    </span>
                    <span className="truncate">{option}</span>
                  </button>
                </li>
              );
            })}
            {!visible.length ? <li className="px-2.5 py-3 text-[12px] text-ink-faint">No match.</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
