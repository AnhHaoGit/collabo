"use client";

import { Star } from "lucide-react";
import {
  NO_REMINDER,
  fromInputs,
  toDateInput,
  toTimeInput,
  type Reminder,
  type TodoItem,
} from "@/lib/planner-types";
import { ReminderField } from "@/components/planner/shared";

export type TodoDraft = {
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  important: boolean;
  reminder: Reminder;
};

export function emptyTodo(): TodoDraft {
  return { title: "", notes: "", dueDate: "", dueTime: "", important: false, reminder: { ...NO_REMINDER } };
}

export function draftFromTodo(todo: TodoItem): TodoDraft {
  const due = todo.dueAt ? new Date(todo.dueAt) : null;
  return {
    title: todo.title,
    notes: todo.notes,
    dueDate: due ? toDateInput(due) : "",
    dueTime: due ? toTimeInput(due) : "",
    important: todo.important,
    reminder: todo.reminder,
  };
}

export function todoPayload(draft: TodoDraft): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  if (!draft.title.trim()) return { ok: false, error: "Write what needs doing." };
  const due = draft.dueDate ? fromInputs(draft.dueDate, draft.dueTime || "23:59") : null;
  if (draft.reminder.offsetMinutes !== null && !due) return { ok: false, error: "Set a due date to get a reminder." };
  if (draft.reminder.offsetMinutes !== null && !draft.reminder.email && !draft.reminder.toast) {
    return { ok: false, error: "Pick email, pop-up or both for the reminder." };
  }
  return {
    ok: true,
    body: {
      title: draft.title.trim(),
      notes: draft.notes,
      dueAt: due ? due.toISOString() : null,
      important: draft.important,
      reminder: due ? draft.reminder : { ...draft.reminder, offsetMinutes: null },
    },
  };
}

const QUICK_DUE = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "Next week", days: 7 },
];

export function TodoFields({
  draft,
  onChange,
  compact = false,
  autoFocus = true,
}: {
  draft: TodoDraft;
  onChange: (next: TodoDraft) => void;
  compact?: boolean;
  autoFocus?: boolean;
}) {
  const set = <K extends keyof TodoDraft>(key: K, value: TodoDraft[K]) => onChange({ ...draft, [key]: value });

  function quickDue(days: number) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    onChange({ ...draft, dueDate: toDateInput(date), dueTime: draft.dueTime || (days === 0 ? "18:00" : "09:00") });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <label className="field-label" htmlFor="todo-title">Task</label>
        <div className="flex gap-2">
          <input
            id="todo-title"
            className="field min-w-0 flex-1"
            autoFocus={autoFocus}
            maxLength={160}
            placeholder="Send the brief to the agency…"
            value={draft.title}
            onChange={(event) => set("title", event.target.value)}
          />
          <button
            type="button"
            aria-pressed={draft.important}
            aria-label={draft.important ? "Unmark important" : "Mark important"}
            title="Important"
            onClick={() => set("important", !draft.important)}
            className={`grid h-[50px] w-[50px] shrink-0 place-items-center rounded-2xl border transition-colors ${
              draft.important ? "border-[#f59e0b] bg-[#f59e0b]/15 text-[#d97706]" : "border-line bg-cream text-ink-faint hover:text-[#d97706]"
            }`}
          >
            <Star className={`h-5 w-5 ${draft.important ? "fill-current" : ""}`} />
          </button>
        </div>
      </div>

      <div>
        <span className="field-label">Due <span className="field-optional">optional</span></span>
        <div className="flex flex-wrap gap-2">
          <input type="date" className="field min-w-0 flex-1" aria-label="Due date" value={draft.dueDate} onChange={(event) => set("dueDate", event.target.value)} />
          <input type="time" className="field w-[7.2rem]" aria-label="Due time" value={draft.dueTime} disabled={!draft.dueDate} onChange={(event) => set("dueTime", event.target.value)} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_DUE.map((item) => (
            <button key={item.label} type="button" className="chip !px-2.5 !py-1 !text-[11.5px]" onClick={() => quickDue(item.days)}>
              {item.label}
            </button>
          ))}
          {draft.dueDate ? (
            <button type="button" className="chip !px-2.5 !py-1 !text-[11.5px]" onClick={() => onChange({ ...draft, dueDate: "", dueTime: "", reminder: { ...draft.reminder, offsetMinutes: null } })}>
              No due date
            </button>
          ) : null}
        </div>
      </div>

      {!compact ? (
        <div>
          <label className="field-label" htmlFor="todo-notes">Notes <span className="field-optional">optional</span></label>
          <textarea
            id="todo-notes"
            className="field min-h-[88px] resize-y"
            maxLength={4000}
            placeholder="Links, details, who to ask…"
            value={draft.notes}
            onChange={(event) => set("notes", event.target.value)}
          />
        </div>
      ) : null}

      <ReminderField
        value={draft.reminder}
        onChange={(next) => set("reminder", next)}
        disabled={!draft.dueDate}
        disabledHint="Set a due date first."
        compact={compact}
      />
    </div>
  );
}
