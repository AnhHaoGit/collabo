"use client";

import { Bell, BellOff, Mail, MessageSquareText } from "lucide-react";
import {
  MAX_OFFSET_MINUTES,
  REMINDER_PRESETS,
  REMINDER_UNITS,
  splitOffset,
  type Reminder,
  type ReminderUnit,
} from "@/lib/planner-types";

/** JSON request that throws the server's error message. */
export async function api<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const response = await fetch(url, {
    cache: "no-store",
    ...rest,
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

export function errorText(error: unknown, fallback = "Something went wrong. Please try again."): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** "Remind me N minutes/hours/days before" with email and toast switches. */
export function ReminderField({
  value,
  onChange,
  disabled = false,
  disabledHint,
  compact = false,
}: {
  value: Reminder;
  onChange: (next: Reminder) => void;
  disabled?: boolean;
  disabledHint?: string;
  compact?: boolean;
}) {
  const on = value.offsetMinutes !== null && !disabled;
  const split = splitOffset(value.offsetMinutes ?? 15);

  function setOffset(amount: number, unit: ReminderUnit) {
    const factor = REMINDER_UNITS.find((item) => item.value === unit)?.minutes ?? 1;
    const minutes = Math.max(0, Math.min(MAX_OFFSET_MINUTES, Math.round(amount) * factor));
    onChange({ ...value, offsetMinutes: minutes });
  }

  return (
    <div className="rounded-2xl border border-line bg-cream/60 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[13px] font-medium text-ink">
          {on ? <Bell className="h-4 w-4 text-sage" /> : <BellOff className="h-4 w-4 text-ink-faint" />}
          Reminder
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Turn reminder on or off"
          disabled={disabled}
          onClick={() => onChange({ ...value, offsetMinutes: on ? null : 15 })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? "bg-sage" : "bg-mist-deep"}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#ffffff] shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>

      {disabled && disabledHint ? <p className="mt-2 text-[12px] text-ink-faint">{disabledHint}</p> : null}

      {on ? (
        <div className="mt-3 space-y-3">
          {!compact ? (
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_PRESETS.map((preset) => (
                <button
                  key={preset.minutes}
                  type="button"
                  className="chip !px-2.5 !py-1 !text-[11.5px]"
                  data-active={value.offsetMinutes === preset.minutes}
                  onClick={() => onChange({ ...value, offsetMinutes: preset.minutes })}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              className="field !h-10 w-24"
              aria-label="Reminder amount"
              value={split.value}
              onChange={(event) => setOffset(Number(event.target.value) || 0, split.unit)}
            />
            <select
              className="field !h-10 !py-0 flex-1"
              aria-label="Reminder unit"
              value={split.unit}
              onChange={(event) => setOffset(split.value, event.target.value as ReminderUnit)}
            >
              {REMINDER_UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label} before
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="chip cursor-pointer gap-1.5 !py-1.5" data-active={value.email}>
              <input
                type="checkbox"
                className="sr-only"
                checked={value.email}
                onChange={(event) => onChange({ ...value, email: event.target.checked })}
              />
              <Mail className="h-3.5 w-3.5" /> Email
            </label>
            <label className="chip cursor-pointer gap-1.5 !py-1.5" data-active={value.toast}>
              <input
                type="checkbox"
                className="sr-only"
                checked={value.toast}
                onChange={(event) => onChange({ ...value, toast: event.target.checked })}
              />
              <MessageSquareText className="h-3.5 w-3.5" /> In-app pop-up
            </label>
          </div>
          {!value.email && !value.toast ? (
            <p className="text-[12px] text-danger">Pick email, pop-up or both.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Round colour swatches. */
export function SwatchPicker<T extends string>({
  options,
  value,
  onChange,
  label,
  renderSwatch,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
  renderSwatch: (value: T) => React.ReactNode;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          title={option.label}
          onClick={() => onChange(option.value)}
          className={`grid h-8 w-8 place-items-center rounded-full ring-offset-2 ring-offset-[var(--color-white)] transition-all ${
            value === option.value ? "ring-2 ring-sage" : "hover:scale-110"
          }`}
        >
          {renderSwatch(option.value)}
        </button>
      ))}
    </div>
  );
}

/** Small "from chat" marker on items saved from a conversation. */
export function FromChatTag({ conversationId }: { conversationId: string }) {
  return (
    <a
      href={`/app/chats/${conversationId}`}
      onClick={(event) => event.stopPropagation()}
      className="inline-flex items-center gap-1 rounded-full bg-mist px-2 py-0.5 text-[10.5px] font-medium text-sage-dark hover:bg-mist-deep"
    >
      <MessageSquareText className="h-3 w-3" /> From chat
    </a>
  );
}
