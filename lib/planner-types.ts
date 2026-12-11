/* Shared types and helpers for the personal planner: calendar, to-dos and notes. */

export const REMINDER_UNITS = [
  { value: "minutes", label: "minutes", minutes: 1 },
  { value: "hours", label: "hours", minutes: 60 },
  { value: "days", label: "days", minutes: 1440 },
] as const;

export type ReminderUnit = (typeof REMINDER_UNITS)[number]["value"];

/** "Remind me N units before". Off when `offsetMinutes` is null. */
export type Reminder = {
  offsetMinutes: number | null;
  email: boolean;
  toast: boolean;
};

export const NO_REMINDER: Reminder = { offsetMinutes: null, email: true, toast: true };

export const REMINDER_PRESETS = [
  { label: "At the time", minutes: 0 },
  { label: "5 min before", minutes: 5 },
  { label: "15 min before", minutes: 15 },
  { label: "30 min before", minutes: 30 },
  { label: "1 hour before", minutes: 60 },
  { label: "1 day before", minutes: 1440 },
] as const;

/** Largest unit that divides the offset, for the picker. */
export function splitOffset(minutes: number): { value: number; unit: ReminderUnit } {
  if (minutes > 0 && minutes % 1440 === 0) return { value: minutes / 1440, unit: "days" };
  if (minutes > 0 && minutes % 60 === 0) return { value: minutes / 60, unit: "hours" };
  return { value: minutes, unit: "minutes" };
}

export function describeOffset(minutes: number | null): string {
  if (minutes === null) return "No reminder";
  if (minutes === 0) return "At the time";
  const { value, unit } = splitOffset(minutes);
  const word = value === 1 ? unit.slice(0, -1) : unit;
  return `${value} ${word} before`;
}

/** Max offset: 30 days. */
export const MAX_OFFSET_MINUTES = 30 * 1440;

/* ------------------------------------------------------------------ */
/* Colours                                                             */
/* ------------------------------------------------------------------ */

export const EVENT_COLORS = [
  { value: "sage", label: "Sage", swatch: "#6b7f6e" },
  { value: "sky", label: "Sky", swatch: "#0ea5e9" },
  { value: "violet", label: "Violet", swatch: "#8b5cf6" },
  { value: "rose", label: "Rose", swatch: "#f43f5e" },
  { value: "amber", label: "Amber", swatch: "#f59e0b" },
  { value: "teal", label: "Teal", swatch: "#14b8a6" },
] as const;

export type EventColor = (typeof EVENT_COLORS)[number]["value"];

export function eventSwatch(color: string): string {
  return EVENT_COLORS.find((item) => item.value === color)?.swatch ?? EVENT_COLORS[0].swatch;
}

export const NOTE_COLORS = [
  { value: "lemon", label: "Lemon" },
  { value: "peach", label: "Peach" },
  { value: "rose", label: "Rose" },
  { value: "lilac", label: "Lilac" },
  { value: "sky", label: "Sky" },
  { value: "mint", label: "Mint" },
  { value: "sand", label: "Sand" },
  { value: "paper", label: "Paper" },
] as const;

export type NoteColor = (typeof NOTE_COLORS)[number]["value"];

/* ------------------------------------------------------------------ */
/* Records as the API returns them                                     */
/* ------------------------------------------------------------------ */

/** Where an item came from when it was made or saved from a chat. */
export type ItemSource = {
  conversationId: string;
  messageId: string;
} | null;

export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  notes: string;
  color: EventColor;
  reminder: Reminder;
  source: ItemSource;
  /** Posted to this campaign's dashboard. */
  campaignId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TodoItem = {
  id: string;
  title: string;
  notes: string;
  dueAt: string | null;
  important: boolean;
  done: boolean;
  doneAt: string | null;
  reminder: Reminder;
  source: ItemSource;
  /** Posted to this campaign's dashboard. */
  campaignId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NoteItem = {
  id: string;
  title: string;
  body: string;
  color: NoteColor;
  pinned: boolean;
  source: ItemSource;
  /** Posted to this campaign's dashboard. */
  campaignId?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** What the browser shows as a toast once a reminder is due. */
export type DueReminder = {
  kind: "event" | "todo";
  id: string;
  title: string;
  at: string;
  allDay?: boolean;
};

export const LIMITS = {
  title: 160,
  location: 200,
  notes: 4000,
  noteBody: 20000,
} as const;

/* ------------------------------------------------------------------ */
/* Date helpers (browser local time)                                    */
/* ------------------------------------------------------------------ */

export function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** yyyy-mm-dd in local time. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function sameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

/** Value for <input type="date">. */
export function toDateInput(date: Date): string {
  return dayKey(date);
}

/** Value for <input type="time">. */
export function toTimeInput(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Joins date and time inputs into a local Date. */
export function fromInputs(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = /^\d{2}:\d{2}$/.test(time) ? time.split(":").map(Number) : [0, 0];
  const value = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return Number.isNaN(value.getTime()) ? null : value;
}

export function formatTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(value: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...options });
}

/** "Today, 14:30", "Tomorrow", "Mon 12 Jan, 09:00". */
export function formatWhen(value: string, allDay = false): string {
  const date = new Date(value);
  const today = startOfDay(new Date());
  const diff = Math.round((startOfDay(date).getTime() - today.getTime()) / 86_400_000);
  const day =
    diff === 0
      ? "Today"
      : diff === 1
        ? "Tomorrow"
        : diff === -1
          ? "Yesterday"
          : date.toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              ...(date.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
            });
  return allDay ? day : `${day}, ${formatTime(date)}`;
}

/** "in 2h", "3d ago". */
export function relativeTime(value: string, now = Date.now()): string {
  const diff = new Date(value).getTime() - now;
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60_000);
  const text =
    minutes < 1
      ? "now"
      : minutes < 60
        ? `${minutes}m`
        : minutes < 2880
          ? `${Math.round(minutes / 60)}h`
          : `${Math.floor(minutes / 1440)}d`;
  if (text === "now") return "now";
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

/** iCalendar file for one event, so it can go to Google or Apple Calendar. */
export function eventToIcs(event: CalendarEvent): string {
  const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const dateOnly = (value: string) => dayKey(new Date(value)).replace(/-/g, "");
  const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Collabo//Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@collabo`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    event.allDay
      ? `DTSTART;VALUE=DATE:${dateOnly(event.start)}`
      : `DTSTART:${stamp(event.start)}`,
    event.allDay
      ? `DTEND;VALUE=DATE:${dateOnly(addDays(new Date(event.end), 1).toISOString())}`
      : `DTEND:${stamp(event.end)}`,
    `SUMMARY:${escape(event.title)}`,
    event.location ? `LOCATION:${escape(event.location)}` : "",
    event.notes ? `DESCRIPTION:${escape(event.notes)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return lines.join("\r\n");
}
