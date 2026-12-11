"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import {
  EVENT_COLORS,
  NO_REMINDER,
  addDays,
  eventSwatch,
  fromInputs,
  toDateInput,
  toTimeInput,
  type CalendarEvent,
  type EventColor,
  type Reminder,
} from "@/lib/planner-types";
import { ReminderField, SwatchPicker } from "@/components/planner/shared";

export type EventDraft = {
  title: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  location: string;
  notes: string;
  color: EventColor;
  reminder: Reminder;
};

/** Empty draft for a day, 09:00–10:00 by default. */
export function draftForDay(day: Date): EventDraft {
  const start = new Date(day);
  const now = new Date();
  if (toDateInput(start) === toDateInput(now)) {
    start.setHours(now.getHours() + 1, 0, 0, 0);
  } else {
    start.setHours(9, 0, 0, 0);
  }
  const end = new Date(start.getTime() + 60 * 60_000);
  return {
    title: "",
    allDay: false,
    startDate: toDateInput(start),
    startTime: toTimeInput(start),
    endDate: toDateInput(end),
    endTime: toTimeInput(end),
    location: "",
    notes: "",
    color: "sage",
    reminder: { ...NO_REMINDER, offsetMinutes: 15 },
  };
}

export function draftFromEvent(event: CalendarEvent): EventDraft {
  const start = new Date(event.start);
  const end = new Date(event.end);
  return {
    title: event.title,
    allDay: event.allDay,
    startDate: toDateInput(start),
    startTime: toTimeInput(start),
    endDate: toDateInput(end),
    endTime: toTimeInput(end),
    location: event.location,
    notes: event.notes,
    color: event.color,
    reminder: event.reminder,
  };
}

/** API body from a draft, or an error to show. */
export function draftToPayload(draft: EventDraft): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  if (!draft.title.trim()) return { ok: false, error: "Give the event a title." };
  const start = fromInputs(draft.startDate, draft.allDay ? "00:00" : draft.startTime);
  let end = fromInputs(draft.endDate || draft.startDate, draft.allDay ? "23:59" : draft.endTime);
  if (!start || !end) return { ok: false, error: "Pick a start and an end." };
  if (draft.allDay) end = new Date(end.getTime() + 59_000);
  if (end < start) return { ok: false, error: "The end must be after the start." };
  if (draft.reminder.offsetMinutes !== null && !draft.reminder.email && !draft.reminder.toast) {
    return { ok: false, error: "Pick email, pop-up or both for the reminder." };
  }
  return {
    ok: true,
    body: {
      title: draft.title.trim(),
      allDay: draft.allDay,
      start: start.toISOString(),
      end: end.toISOString(),
      location: draft.location,
      notes: draft.notes,
      color: draft.color,
      reminder: draft.reminder,
    },
  };
}

/** Fields of one event. `compact` hides notes and colours, for the chat. */
export function EventFields({
  draft,
  onChange,
  compact = false,
  autoFocus = true,
}: {
  draft: EventDraft;
  onChange: (next: EventDraft) => void;
  compact?: boolean;
  autoFocus?: boolean;
}) {
  const [titleTouched, setTitleTouched] = useState(false);
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => onChange({ ...draft, [key]: value });

  function setStartDate(value: string) {
    /* Keep the end on or after the start. */
    const next = { ...draft, startDate: value };
    if (!draft.endDate || draft.endDate < value) next.endDate = value;
    onChange(next);
  }

  function setStartTime(value: string) {
    const start = fromInputs(draft.startDate, value);
    const prevStart = fromInputs(draft.startDate, draft.startTime);
    const prevEnd = fromInputs(draft.endDate, draft.endTime);
    if (start && prevStart && prevEnd) {
      const length = Math.max(15 * 60_000, prevEnd.getTime() - prevStart.getTime());
      const end = new Date(start.getTime() + length);
      onChange({ ...draft, startTime: value, endDate: toDateInput(end), endTime: toTimeInput(end) });
    } else {
      set("startTime", value);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <label className="field-label" htmlFor="event-title">Title</label>
        <input
          id="event-title"
          className="field"
          autoFocus={autoFocus}
          maxLength={160}
          placeholder="Shoot day with Linh, brief call…"
          value={draft.title}
          aria-invalid={titleTouched && !draft.title.trim()}
          onBlur={() => setTitleTouched(true)}
          onChange={(event) => set("title", event.target.value)}
        />
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-2.5">
        <span className="text-[13px] font-medium text-ink">All day</span>
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--color-sage)]"
          checked={draft.allDay}
          onChange={(event) => set("allDay", event.target.checked)}
        />
      </label>

      <div className="grid gap-3">
        <div>
          <span className="field-label">Starts</span>
          <div className="flex gap-2">
            <input type="date" className="field min-w-0 flex-1" aria-label="Start date" value={draft.startDate} onChange={(event) => setStartDate(event.target.value)} />
            {!draft.allDay ? (
              <input type="time" className="field w-[7.2rem]" aria-label="Start time" value={draft.startTime} onChange={(event) => setStartTime(event.target.value)} />
            ) : null}
          </div>
        </div>
        <div>
          <span className="field-label">Ends</span>
          <div className="flex gap-2">
            <input type="date" className="field min-w-0 flex-1" aria-label="End date" min={draft.startDate} value={draft.endDate} onChange={(event) => set("endDate", event.target.value)} />
            {!draft.allDay ? (
              <input type="time" className="field w-[7.2rem]" aria-label="End time" value={draft.endTime} onChange={(event) => set("endTime", event.target.value)} />
            ) : null}
          </div>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="event-location">Location <span className="field-optional">optional</span></label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input
            id="event-location"
            className="field !pl-10"
            maxLength={200}
            placeholder="Studio, office, Google Meet link…"
            value={draft.location}
            onChange={(event) => set("location", event.target.value)}
          />
        </div>
      </div>

      {!compact ? (
        <div>
          <label className="field-label" htmlFor="event-notes">Notes <span className="field-optional">optional</span></label>
          <textarea
            id="event-notes"
            className="field min-h-[96px] resize-y"
            maxLength={4000}
            placeholder="Agenda, what to bring, links…"
            value={draft.notes}
            onChange={(event) => set("notes", event.target.value)}
          />
        </div>
      ) : null}

      <ReminderField value={draft.reminder} onChange={(next) => set("reminder", next)} compact={compact} />

      {!compact ? (
        <div>
          <span className="field-label">Colour</span>
          <SwatchPicker
            label="Event colour"
            options={EVENT_COLORS}
            value={draft.color}
            onChange={(next) => set("color", next)}
            renderSwatch={(value) => <span className="h-6 w-6 rounded-full" style={{ backgroundColor: eventSwatch(value) }} />}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Duplicate keeps the time of day, one week later. */
export function duplicateDraft(event: CalendarEvent): EventDraft {
  const draft = draftFromEvent(event);
  const start = addDays(new Date(event.start), 7);
  const end = addDays(new Date(event.end), 7);
  return { ...draft, title: `${event.title} (copy)`, startDate: toDateInput(start), endDate: toDateInput(end) };
}
