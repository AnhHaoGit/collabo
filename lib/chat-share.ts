import { parseEvent, parseNote, parseTodo, createEvent, createNote, createTodo } from "@/lib/db/planner";
import type { SharedItem, ShareKind } from "@/lib/chat-types";
import type { ItemSource } from "@/lib/planner-types";

type Input = Record<string, unknown>;

/** Checks a planner item and turns it into the snapshot a chat card shows. */
export function shareSnapshot(kind: ShareKind, item: Input): { ok: true; data: SharedItem["data"] } | { ok: false; error: string } {
  if (kind === "event") {
    const parsed = parseEvent(item);
    if (!parsed.ok) return parsed;
    const value = parsed.value;
    return {
      ok: true,
      data: {
        title: value.title,
        start: value.start.toISOString(),
        end: value.end.toISOString(),
        allDay: value.allDay,
        location: value.location,
        notes: value.notes,
        color: value.color,
        reminderMinutes: value.reminder.offsetMinutes,
      },
    };
  }
  if (kind === "todo") {
    const parsed = parseTodo(item);
    if (!parsed.ok) return parsed;
    const value = parsed.value;
    return {
      ok: true,
      data: {
        title: value.title,
        notes: value.notes,
        dueAt: value.dueAt ? value.dueAt.toISOString() : null,
        important: value.important,
        reminderMinutes: value.reminder.offsetMinutes,
      },
    };
  }
  const parsed = parseNote(item);
  if (!parsed.ok) return parsed;
  return { ok: true, data: { title: parsed.value.title, body: parsed.value.body, color: parsed.value.color } };
}

/** Saves a shared card into one member's own calendar, to-dos or notes. */
export async function saveShared(
  userId: string,
  share: SharedItem,
  source: ItemSource,
  reminder: { offsetMinutes: number | null; email: boolean; toast: boolean } | null,
) {
  const data = share.data;
  const remind = reminder ?? { offsetMinutes: data.reminderMinutes ?? null, email: true, toast: true };
  if (share.kind === "event") {
    return createEvent(
      userId,
      {
        title: data.title,
        start: data.start,
        end: data.end,
        allDay: data.allDay ?? false,
        location: data.location ?? "",
        notes: data.notes ?? "",
        color: data.color ?? "sage",
        reminder: remind,
      },
      source,
    );
  }
  if (share.kind === "todo") {
    return createTodo(
      userId,
      {
        title: data.title,
        notes: data.notes ?? "",
        dueAt: data.dueAt ?? null,
        important: data.important ?? false,
        reminder: data.dueAt ? remind : { ...remind, offsetMinutes: null },
      },
      source,
    );
  }
  return createNote(userId, { title: data.title, body: data.body ?? "", color: data.color ?? "lemon" }, source);
}
