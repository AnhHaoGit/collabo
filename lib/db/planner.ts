import { ObjectId, type Collection, type Filter } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import {
  EVENT_COLORS,
  LIMITS,
  MAX_OFFSET_MINUTES,
  NOTE_COLORS,
  type CalendarEvent,
  type DueReminder,
  type EventColor,
  type ItemSource,
  type NoteColor,
  type NoteItem,
  type Reminder,
  type TodoItem,
} from "@/lib/planner-types";

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

type ReminderState = {
  reminder: Reminder;
  /** When the reminder fires. Null when off or not needed any more. */
  remindAt: Date | null;
  emailSentAt: Date | null;
  toastSentAt: Date | null;
};

export type EventDocument = ReminderState & {
  _id?: ObjectId;
  userId: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  location: string;
  notes: string;
  color: EventColor;
  source: ItemSource;
  /** Shown on a campaign dashboard. */
  campaignId?: string | null;
  /** Made on the dashboard, so it is not in the creator's own planner. */
  campaignOnly?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type TodoDocument = ReminderState & {
  _id?: ObjectId;
  userId: string;
  title: string;
  notes: string;
  dueAt: Date | null;
  important: boolean;
  done: boolean;
  doneAt: Date | null;
  source: ItemSource;
  /** Shown on a campaign dashboard. */
  campaignId?: string | null;
  /** Made on the dashboard, so it is not in the creator's own planner. */
  campaignOnly?: boolean;
  /** Campaign to-dos: who should do it and who ticked it. */
  assigneeId?: string | null;
  doneBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type NoteDocument = {
  _id?: ObjectId;
  userId: string;
  title: string;
  body: string;
  color: NoteColor;
  pinned: boolean;
  source: ItemSource;
  /** Shown on a campaign dashboard. */
  campaignId?: string | null;
  /** Made on the dashboard, so it is not in the creator's own planner. */
  campaignOnly?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const EVENTS = "calendar_events";
const TODOS = "todos";
const NOTES = "notes";

let indexes: Promise<void> | undefined;

async function ensureIndexes() {
  if (!indexes) {
    indexes = (async () => {
      const db = await getDatabase();
      await Promise.all([
        db.collection(EVENTS).createIndex({ userId: 1, start: 1 }),
        db.collection(EVENTS).createIndex({ remindAt: 1 }),
        db.collection(TODOS).createIndex({ userId: 1, done: 1, dueAt: 1 }),
        db.collection(TODOS).createIndex({ remindAt: 1 }),
        db.collection(NOTES).createIndex({ userId: 1, updatedAt: -1 }),
      ]);
    })().catch((error) => {
      indexes = undefined;
      throw error;
    });
  }
  await indexes;
}

async function events(): Promise<Collection<EventDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<EventDocument>(EVENTS);
}

async function todos(): Promise<Collection<TodoDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<TodoDocument>(TODOS);
}

async function notes(): Promise<Collection<NoteDocument>> {
  await ensureIndexes();
  return (await getDatabase()).collection<NoteDocument>(NOTES);
}

/** For the campaign dashboard, which shares these collections. */
export const plannerCollections = { events, todos, notes };

/** Personal planner lists leave out items made only for a campaign. */
const PERSONAL = { campaignOnly: { $ne: true } } as const;

function objectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

type Input = Record<string, unknown>;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function date(value: unknown): Date | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseReminder(value: unknown): Reminder {
  const input = (value && typeof value === "object" ? value : {}) as Input;
  const raw = input.offsetMinutes;
  const offset =
    typeof raw === "number" && Number.isFinite(raw) && raw >= 0
      ? Math.min(Math.round(raw), MAX_OFFSET_MINUTES)
      : null;
  return { offsetMinutes: offset, email: bool(input.email, true), toast: bool(input.toast, true) };
}

function parseSource(value: unknown): ItemSource {
  const input = (value && typeof value === "object" ? value : null) as Input | null;
  if (!input) return null;
  const conversationId = text(input.conversationId, 40);
  const messageId = text(input.messageId, 40);
  return ObjectId.isValid(conversationId) && ObjectId.isValid(messageId)
    ? { conversationId, messageId }
    : null;
}

function reminderState(reminder: Reminder, anchor: Date | null, previous?: ReminderState): ReminderState {
  const remindAt =
    anchor && reminder.offsetMinutes !== null && (reminder.email || reminder.toast)
      ? new Date(anchor.getTime() - reminder.offsetMinutes * 60_000)
      : null;
  const same = previous && previous.remindAt?.getTime() === remindAt?.getTime();
  return {
    reminder,
    remindAt,
    emailSentAt: same ? previous.emailSentAt : null,
    toastSentAt: same ? previous.toastSentAt : null,
  };
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseEvent(
  input: Input,
  existing?: EventDocument,
): ParseResult<Omit<EventDocument, "_id" | "userId" | "createdAt" | "updatedAt" | "source">> {
  const title = "title" in input ? text(input.title, LIMITS.title) : existing?.title ?? "";
  if (!title) return { ok: false, error: "Give the event a title." };

  const allDay = "allDay" in input ? bool(input.allDay) : existing?.allDay ?? false;
  const start = "start" in input ? date(input.start) : existing?.start ?? null;
  const end = "end" in input ? date(input.end) : existing?.end ?? null;
  if (!start || !end) return { ok: false, error: "Pick a start and an end." };
  if (end.getTime() < start.getTime()) return { ok: false, error: "The end must be after the start." };
  if (end.getTime() - start.getTime() > 366 * 86_400_000) {
    return { ok: false, error: "An event can last one year at most." };
  }

  const colorRaw = "color" in input ? text(input.color, 20) : existing?.color ?? "sage";
  const color = (EVENT_COLORS.some((item) => item.value === colorRaw) ? colorRaw : "sage") as EventColor;
  const reminder = "reminder" in input ? parseReminder(input.reminder) : existing?.reminder ?? parseReminder(null);

  return {
    ok: true,
    value: {
      title,
      start,
      end,
      allDay,
      location: "location" in input ? text(input.location, LIMITS.location) : existing?.location ?? "",
      notes: "notes" in input ? text(input.notes, LIMITS.notes) : existing?.notes ?? "",
      color,
      ...reminderState(reminder, start, existing),
    },
  };
}

export function parseTodo(
  input: Input,
  existing?: TodoDocument,
): ParseResult<Omit<TodoDocument, "_id" | "userId" | "createdAt" | "updatedAt" | "source">> {
  const title = "title" in input ? text(input.title, LIMITS.title) : existing?.title ?? "";
  if (!title) return { ok: false, error: "Write what needs doing." };

  const dueAt = "dueAt" in input ? date(input.dueAt) : existing?.dueAt ?? null;
  const done = "done" in input ? bool(input.done) : existing?.done ?? false;
  const reminder = "reminder" in input ? parseReminder(input.reminder) : existing?.reminder ?? parseReminder(null);

  if (reminder.offsetMinutes !== null && !dueAt) {
    return { ok: false, error: "Set a due time to get a reminder." };
  }

  return {
    ok: true,
    value: {
      title,
      notes: "notes" in input ? text(input.notes, LIMITS.notes) : existing?.notes ?? "",
      dueAt,
      important: "important" in input ? bool(input.important) : existing?.important ?? false,
      done,
      doneAt: done ? existing?.doneAt ?? new Date() : null,
      ...reminderState(reminder, done ? null : dueAt, existing),
    },
  };
}

export function parseNote(
  input: Input,
  existing?: NoteDocument,
): ParseResult<Omit<NoteDocument, "_id" | "userId" | "createdAt" | "updatedAt" | "source">> {
  const title = "title" in input ? text(input.title, LIMITS.title) : existing?.title ?? "";
  const body = "body" in input ? text(input.body, LIMITS.noteBody) : existing?.body ?? "";
  if (!title && !body) return { ok: false, error: "The note is empty." };

  const colorRaw = "color" in input ? text(input.color, 20) : existing?.color ?? "lemon";
  const color = (NOTE_COLORS.some((item) => item.value === colorRaw) ? colorRaw : "lemon") as NoteColor;

  return {
    ok: true,
    value: {
      title,
      body,
      color,
      pinned: "pinned" in input ? bool(input.pinned) : existing?.pinned ?? false,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export function eventView(doc: EventDocument): CalendarEvent {
  return {
    id: String(doc._id),
    title: doc.title,
    start: doc.start.toISOString(),
    end: doc.end.toISOString(),
    allDay: doc.allDay,
    location: doc.location,
    notes: doc.notes,
    color: doc.color,
    reminder: doc.reminder,
    source: doc.source ?? null,
    campaignId: doc.campaignId ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function todoView(doc: TodoDocument): TodoItem {
  return {
    id: String(doc._id),
    title: doc.title,
    notes: doc.notes,
    dueAt: doc.dueAt ? doc.dueAt.toISOString() : null,
    important: doc.important,
    done: doc.done,
    doneAt: doc.doneAt ? doc.doneAt.toISOString() : null,
    reminder: doc.reminder,
    source: doc.source ?? null,
    campaignId: doc.campaignId ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function noteView(doc: NoteDocument): NoteItem {
  return {
    id: String(doc._id),
    title: doc.title,
    body: doc.body,
    color: doc.color,
    pinned: doc.pinned,
    source: doc.source ?? null,
    campaignId: doc.campaignId ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

export async function listEvents(userId: string, from: Date | null, to: Date | null): Promise<CalendarEvent[]> {
  const filter: Filter<EventDocument> = { userId, ...PERSONAL };
  if (from && to) {
    filter.start = { $lt: to };
    filter.end = { $gte: from };
  }
  const docs = await (await events()).find(filter).sort({ start: 1 }).limit(2000).toArray();
  return docs.map(eventView);
}

export async function upcomingEvents(userId: string, limit = 6): Promise<CalendarEvent[]> {
  const docs = await (await events())
    .find({ userId, end: { $gte: new Date() }, ...PERSONAL })
    .sort({ start: 1 })
    .limit(limit)
    .toArray();
  return docs.map(eventView);
}

export async function createEvent(userId: string, input: Input, source: ItemSource = null) {
  const parsed = parseEvent(input);
  if (!parsed.ok) return parsed;
  const now = new Date();
  const doc: EventDocument = { ...parsed.value, userId, source: source ?? parseSource(input.source), createdAt: now, updatedAt: now };
  const result = await (await events()).insertOne(doc);
  return { ok: true as const, value: eventView({ ...doc, _id: result.insertedId }) };
}

export async function updateEvent(userId: string, id: string, input: Input) {
  const _id = objectId(id);
  if (!_id) return { ok: false as const, error: "We couldn't find this event.", status: 404 };
  const collection = await events();
  const existing = await collection.findOne({ _id, userId });
  if (!existing) return { ok: false as const, error: "We couldn't find this event.", status: 404 };
  const parsed = parseEvent(input, existing);
  if (!parsed.ok) return { ...parsed, status: 422 };
  const next = { ...existing, ...parsed.value, updatedAt: new Date() };
  await collection.replaceOne({ _id, userId }, next);
  return { ok: true as const, value: eventView(next) };
}

export async function deleteEvent(userId: string, id: string): Promise<boolean> {
  const _id = objectId(id);
  if (!_id) return false;
  const result = await (await events()).deleteOne({ _id, userId });
  return result.deletedCount === 1;
}

/* ------------------------------------------------------------------ */
/* To-dos                                                              */
/* ------------------------------------------------------------------ */

export async function listTodos(userId: string): Promise<TodoItem[]> {
  const docs = await (await todos()).find({ userId, ...PERSONAL }).sort({ createdAt: -1 }).limit(2000).toArray();
  return docs.map(todoView);
}

export async function createTodo(userId: string, input: Input, source: ItemSource = null) {
  const parsed = parseTodo(input);
  if (!parsed.ok) return parsed;
  const now = new Date();
  const doc: TodoDocument = { ...parsed.value, userId, source: source ?? parseSource(input.source), createdAt: now, updatedAt: now };
  const result = await (await todos()).insertOne(doc);
  return { ok: true as const, value: todoView({ ...doc, _id: result.insertedId }) };
}

export async function updateTodo(userId: string, id: string, input: Input) {
  const _id = objectId(id);
  if (!_id) return { ok: false as const, error: "We couldn't find this to-do.", status: 404 };
  const collection = await todos();
  const existing = await collection.findOne({ _id, userId });
  if (!existing) return { ok: false as const, error: "We couldn't find this to-do.", status: 404 };
  const parsed = parseTodo(input, existing);
  if (!parsed.ok) return { ...parsed, status: 422 };
  const next = { ...existing, ...parsed.value, updatedAt: new Date() };
  await collection.replaceOne({ _id, userId }, next);
  return { ok: true as const, value: todoView(next) };
}

export async function deleteTodo(userId: string, id: string): Promise<boolean> {
  const _id = objectId(id);
  if (!_id) return false;
  const result = await (await todos()).deleteOne({ _id, userId });
  return result.deletedCount === 1;
}

export async function clearCompletedTodos(userId: string): Promise<number> {
  const result = await (await todos()).deleteMany({ userId, done: true, ...PERSONAL });
  return result.deletedCount;
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

export async function listNotes(userId: string): Promise<NoteItem[]> {
  const docs = await (await notes()).find({ userId, ...PERSONAL }).sort({ pinned: -1, updatedAt: -1 }).limit(2000).toArray();
  return docs.map(noteView);
}

export async function createNote(userId: string, input: Input, source: ItemSource = null) {
  const parsed = parseNote(input);
  if (!parsed.ok) return parsed;
  const now = new Date();
  const doc: NoteDocument = { ...parsed.value, userId, source: source ?? parseSource(input.source), createdAt: now, updatedAt: now };
  const result = await (await notes()).insertOne(doc);
  return { ok: true as const, value: noteView({ ...doc, _id: result.insertedId }) };
}

export async function updateNote(userId: string, id: string, input: Input) {
  const _id = objectId(id);
  if (!_id) return { ok: false as const, error: "We couldn't find this note.", status: 404 };
  const collection = await notes();
  const existing = await collection.findOne({ _id, userId });
  if (!existing) return { ok: false as const, error: "We couldn't find this note.", status: 404 };
  const parsed = parseNote(input, existing);
  if (!parsed.ok) return { ...parsed, status: 422 };
  /* Pinning alone does not move the note to the top of "recent". */
  const onlyPin = Object.keys(input).every((key) => key === "pinned");
  const next = { ...existing, ...parsed.value, updatedAt: onlyPin ? existing.updatedAt : new Date() };
  await collection.replaceOne({ _id, userId }, next);
  return { ok: true as const, value: noteView(next) };
}

export async function deleteNote(userId: string, id: string): Promise<boolean> {
  const _id = objectId(id);
  if (!_id) return false;
  const result = await (await notes()).deleteOne({ _id, userId });
  return result.deletedCount === 1;
}

/* ------------------------------------------------------------------ */
/* Reminders                                                           */
/* ------------------------------------------------------------------ */

/** Reminders older than this are dropped instead of sent late. */
const STALE_MS = 12 * 60 * 60 * 1000;

/** Due toast reminders for one member. Marks them shown. */
export async function takeToastReminders(userId: string): Promise<DueReminder[]> {
  const now = new Date();
  const since = new Date(now.getTime() - STALE_MS);
  const filter = {
    userId,
    remindAt: { $lte: now, $gte: since },
    toastSentAt: null,
    "reminder.toast": true,
  };
  const [eventCollection, todoCollection] = await Promise.all([events(), todos()]);
  const [dueEvents, dueTodos] = await Promise.all([
    eventCollection.find(filter).limit(20).toArray(),
    todoCollection.find({ ...filter, done: false }).limit(20).toArray(),
  ]);

  if (dueEvents.length) {
    await eventCollection.updateMany({ _id: { $in: dueEvents.map((d) => d._id) } }, { $set: { toastSentAt: now } });
  }
  if (dueTodos.length) {
    await todoCollection.updateMany({ _id: { $in: dueTodos.map((d) => d._id) } }, { $set: { toastSentAt: now } });
  }

  return [
    ...dueEvents.map((doc) => ({
      kind: "event" as const,
      id: String(doc._id),
      title: doc.title,
      at: doc.start.toISOString(),
      allDay: doc.allDay,
    })),
    ...dueTodos.map((doc) => ({
      kind: "todo" as const,
      id: String(doc._id),
      title: doc.title,
      at: (doc.dueAt ?? now).toISOString(),
    })),
  ];
}

/** Every due email reminder, for all members. Claims each one before sending. */
export async function claimEmailReminders(limit = 50) {
  const now = new Date();
  const since = new Date(now.getTime() - STALE_MS);
  const filter = { remindAt: { $lte: now, $gte: since }, emailSentAt: null, "reminder.email": true };
  const [eventCollection, todoCollection] = await Promise.all([events(), todos()]);

  const claimed: (
    | { kind: "event"; doc: EventDocument }
    | { kind: "todo"; doc: TodoDocument }
  )[] = [];

  for (let i = 0; i < limit; i += 1) {
    const doc = await eventCollection.findOneAndUpdate(filter, { $set: { emailSentAt: now } });
    if (!doc) break;
    claimed.push({ kind: "event", doc });
  }
  for (let i = 0; i < limit; i += 1) {
    const doc = await todoCollection.findOneAndUpdate({ ...filter, done: false }, { $set: { emailSentAt: now } });
    if (!doc) break;
    claimed.push({ kind: "todo", doc });
  }

  return claimed;
}
